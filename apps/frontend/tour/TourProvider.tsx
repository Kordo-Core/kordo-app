import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { BackHandler, LayoutChangeEvent, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AnchorProvider, AnchorRegistry, useToast } from 'kordo-ui';
import { CommonActions } from '@react-navigation/native';
import { useSharedValue } from 'react-native-reanimated';
import { TOUR_STEPS, TourEvent } from './tourSteps';
import { currentRouteName, navigationRef } from './navigationRef';
import { TourOverlay, TourRect } from './TourOverlay';
import { TourIntro } from './TourIntro';

/** Liste défilante enregistrée par un écran (voir useTourScroller) */
export type TourScroller = {
  scrollTo: (y: number) => void;
  getY: () => number;
  /** Défilement maximal connu (Infinity tant que la taille du contenu est inconnue) */
  getMax: () => number;
  /** Défilement doux joué côté natif (Animated.ScrollView / FlatList de reanimated) */
  animateTo?: (y: number, duration: number) => Promise<void>;
  /** Zone qui défile à l'écran : sous un en-tête fixe, au-dessus d'une barre fixe éventuels */
  viewport?: () => Promise<{ top: number; bottom: number } | null>;
};

type TourApi = {
  /** Visite en cours (intro comprise) */
  active: boolean;
  /** Propose la visite (carte d'accueil « Le tour de Kordo ») */
  showIntro: () => void;
  /** Lance directement la visite depuis l'accueil */
  start: () => void;
  /** Un écran signale une action attendue par une étape (« bloc ouvert », « publié ») */
  emit: (event: TourEvent) => void;
  registerScroller: (key: string, scroller: TourScroller | null) => void;
};

const TourContext = createContext<TourApi | null>(null);

const NOOP: TourApi = {
  active: false,
  showIntro: () => {},
  start: () => {},
  emit: () => {},
  registerScroller: () => {},
};

export const useTour = () => useContext(TourContext) ?? NOOP;

// Onglets : la barre du bas flotte par-dessus, la bulle ne doit pas la couvrir
const TAB_ROUTES = new Set(['Home', 'Search', 'Stats', 'Gyms']);
const NAV_BAR_SPACE = 96;
// Hauteur réservée à la bulle sous la cible avant de faire défiler
const BUBBLE_SPACE = 200;
// La cible remonte à 110 px sous la zone sûre quand la liste défile
const SCROLL_TARGET_TOP = 110;

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

const sameRect = (a: TourRect | null, b: TourRect | null) =>
  !!a &&
  !!b &&
  Math.abs(a.x - b.x) < 1 &&
  Math.abs(a.y - b.y) < 1 &&
  Math.abs(a.w - b.w) < 1 &&
  Math.abs(a.h - b.h) < 1;

export function TourProvider({ children }: { children: React.ReactNode }) {
  const { addToast } = useToast();
  const insets = useSafeAreaInsets();
  const { height: screenH, width: screenW } = useWindowDimensions();

  const [phase, setPhase] = useState<'off' | 'intro' | 'run'>('off');
  const [index, setIndex] = useState(-1);
  // Cible mesurée de l'étape (null = en cours de mesure / de changement d'écran)
  const [rect, setRect] = useState<TourRect | null>(null);
  // Changement d'écran en cours : voile plein, cadre refermé
  const [swap, setSwap] = useState(false);
  // Défilement automatique en cours : le cadre se referme (il ne doit pas rester sur un contenu
  // qui glisse en dessous) puis se rouvre sur la cible
  const [scrolling, setScrolling] = useState(false);
  // Départ de l'étape en cours (1) : le cadre se referme tout de suite, sur le fil d'interface,
  // sans attendre que le JavaScript ait fini de dessiner l'écran suivant
  const leaving = useSharedValue(0);

  const anchors = useRef(new Map<string, View>());
  const scrollers = useRef(new Map<string, TourScroller>());
  const rootRef = useRef<View>(null);
  // Jeton de l'étape en cours : toute attente devenue obsolète s'arrête
  const token = useRef(0);
  const indexRef = useRef(-1);
  const finishRef = useRef<(skipped: boolean, lost?: boolean) => void>(() => {});
  indexRef.current = phase === 'run' ? index : -1;

  const registry = useMemo<AnchorRegistry>(
    () => ({
      register: (id, node) => {
        anchors.current.set(id, node);
      },
      unregister: (id, node) => {
        if (anchors.current.get(id) === node) anchors.current.delete(id);
      },
    }),
    [],
  );

  const registerScroller = useCallback((key: string, s: TourScroller | null) => {
    if (s) scrollers.current.set(key, s);
    else scrollers.current.delete(key);
  }, []);

  // --- mesure -------------------------------------------------------------------------------
  const measureNode = (node: View) =>
    new Promise<TourRect | null>((resolve) => {
      try {
        node.measureInWindow((x, y, w, h) => resolve(w > 0 && h > 0 ? { x, y, w, h } : null));
      } catch {
        resolve(null);
      }
    });

  const measure = useCallback(async (ids: string[]): Promise<TourRect | null> => {
    const origin = rootRef.current ? await measureNode(rootRef.current) : null;
    const rects = (
      await Promise.all(
        ids.map((id) => {
          const node = anchors.current.get(id);
          return node ? measureNode(node) : Promise.resolve(null);
        }),
      )
    ).filter((r): r is TourRect => !!r);
    if (!rects.length) return null;
    const x = Math.min(...rects.map((r) => r.x));
    const y = Math.min(...rects.map((r) => r.y));
    const right = Math.max(...rects.map((r) => r.x + r.w));
    const bottom = Math.max(...rects.map((r) => r.y + r.h));
    const ox = origin?.x ?? 0;
    const oy = origin?.y ?? 0;
    return { x: x - ox, y: y - oy, w: right - x, h: bottom - y };
  }, []);

  // Mesure jusqu'à ce que la cible ne bouge plus (écran qui arrive en fondu, liste qui se pose)
  const measureStable = useCallback(
    // interval : écart entre deux mesures ; deux mesures identiques de suite suffisent
    async (ids: string[], t: number, interval = 50, timeout = 2500) => {
      const t0 = Date.now();
      let last: TourRect | null = null;
      while (Date.now() - t0 < timeout) {
        if (token.current !== t) return null;
        const r = await measure(ids);
        // Cible encore hors de l'écran sur les côtés : l'écran est en train d'arriver
        const inside =
          !!r && r.x > -2 && r.x + r.w < screenW + 2 && r.y < screenH - 10 && r.y + r.h > 10;
        if (r && inside && sameRect(r, last)) return r;
        last = r;
        await wait(interval);
      }
      return last;
    },
    [measure, screenW, screenH],
  );

  // Défilement doux : 550 ms pour un petit trajet, jusqu'à 1 s pour un long ; départ et arrivée
  // en douceur. Une durée fixe rendait les petits défilements brusques.
  const glide = useCallback((s: TourScroller, to: number, t: number) => {
    const from = s.getY();
    const max = s.getMax();
    const end = Math.max(0, Math.min(Number.isFinite(max) ? max : to, to));
    const d = end - from;
    if (Math.abs(d) < 2) return Promise.resolve();
    // Durée selon la distance : ~300 ms pour un petit trajet, 700 ms au plus pour un long
    const dur = Math.min(700, 280 + Math.abs(d) * 0.45);
    // Liste animée : défilement joué sur le fil d'interface (fluide sur mobile)
    if (s.animateTo) return s.animateTo(end, dur);
    const ez = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
    const t0 = Date.now();
    return new Promise<void>((resolve) => {
      const step = () => {
        if (token.current !== t) return resolve();
        const p = Math.min(1, (Date.now() - t0) / dur);
        s.scrollTo(from + d * ez(p));
        if (p < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
  }, []);

  // --- déroulé d'une étape -------------------------------------------------------------------
  const settle = useCallback(
    async (i: number, changedScreen: boolean) => {
      const t = ++token.current;
      const step = TOUR_STEPS[i];
      setRect(null);
      setSwap(changedScreen);

      // 1. attendre que l'écran de l'étape soit affiché
      const t0 = Date.now();
      while (currentRouteName() !== step.route && Date.now() - t0 < 6000) {
        if (token.current !== t) return;
        await wait(30);
      }
      if (token.current !== t) return;
      // L'écran attendu n'est jamais venu (app rechargée, navigation ailleurs) : fin de visite
      if (currentRouteName() !== step.route) return finishRef.current(true, true);
      setSwap(false);

      const scroller = step.scroller ? scrollers.current.get(step.scroller) : undefined;
      const move = async (s: TourScroller, to: number) => {
        const max = s.getMax();
        const end = Math.max(0, Math.min(Number.isFinite(max) ? max : to, to));
        if (Math.abs(end - s.getY()) < 2) return;
        setScrolling(true);
        await glide(s, to, t);
      };
      if (scroller && step.scrollTop) await move(scroller, 0);

      // 2. mesurer. Même écran, rien n'a bougé (le défilement est bloqué) : une seule mesure,
      // tout de suite. Nouvel écran : on attend qu'il soit posé (durée réelle de sa transition).
      let r =
        changedScreen || step.scrollTop
          ? await measureStable(step.anchors, t)
          : ((await measure(step.anchors)) ?? (await measureStable(step.anchors, t)));
      if (token.current !== t) return;

      // 3. amener la cible ENTIÈRE dans la zone visible, d'un seul défilement
      const vp = scroller?.viewport ? await scroller.viewport() : null;
      // Bas de la zone visible : au-dessus de la barre d'onglets, ou d'une barre fixe de l'écran
      const bottomLimit = Math.min(
        screenH - insets.bottom - (TAB_ROUTES.has(step.route) ? NAV_BAR_SPACE : 16),
        vp ? vp.bottom - 8 : Infinity,
      );
      // Haut de la zone visible : sous l'en-tête fixe de l'écran s'il y en a un (Stats, Recherche…)
      const vt = vp?.top ?? 0;
      const fixedHeader = vt > insets.top + 40;
      const top = fixedHeader ? vt + 8 : insets.top + 8;
      const room = bottomLimit - top;
      // Cible assez petite pour laisser aussi la place à la bulle ? Sinon la bulle pourra la couvrir
      const fitsWithBubble = (q: TourRect) => q.h + BUBBLE_SPACE <= room;
      const ok = (q: TourRect) =>
        q.y >= top - 1 &&
        q.y + q.h <= bottomLimit + 1 &&
        (!fitsWithBubble(q) ||
          q.y + q.h + BUBBLE_SPACE <= bottomLimit ||
          q.y - BUBBLE_SPACE >= top);
      // Où poser le haut de la cible : un peu sous le haut (bulle dessous) ; une grande cible est
      // calée en haut pour être vue en entier
      const dest = (q: TourRect) => {
        if (!fitsWithBubble(q)) return top + Math.max(0, Math.min(8, room - q.h));
        const pref = fixedHeader ? vt + 16 : insets.top + SCROLL_TARGET_TOP;
        return Math.max(top, Math.min(pref, bottomLimit - BUBBLE_SPACE - q.h));
      };
      // Une seconde passe seulement si la première a été arrêtée trop tôt (taille du contenu
      // connue en retard) : elle continue alors dans le même sens, jamais de retour en arrière
      let dir = 0;
      // Cible dans l'en-tête fixe (au-dessus de la liste) : elle ne défile pas, rien à faire
      const inFixedHeader = !!r && fixedHeader && r.y + r.h <= vt + 1;
      for (
        let pass = 0;
        pass < 2 && r && scroller && !step.scrollTop && !inFixedHeader && !ok(r);
        pass++
      ) {
        const delta = r.y - dest(r);
        if (Math.abs(delta) < 3 || (dir && Math.sign(delta) !== dir)) break;
        dir = Math.sign(delta);
        const before = scroller.getY();
        await move(scroller, before + delta);
        if (token.current !== t) return;
        await nextFrame();
        const prevY = r.y;
        r = await measureStable(step.anchors, t, 30);
        // La liste n'a pas bougé, ou la cible n'en fait pas partie : inutile d'insister
        if (Math.abs(scroller.getY() - before) < 2 || !r || Math.abs(r.y - prevY) < 2) break;
      }
      if (token.current !== t) return;
      setSwap(false);
      setScrolling(false);
      // Cible introuvable : bulle seule en bas de l'écran (rect vide)
      setRect(r ?? { x: 0, y: 0, w: 0, h: 0 });
    },
    [glide, measure, measureStable, screenH, insets.top, insets.bottom],
  );

  const finish = useCallback(
    // lost : l'écran de l'étape n'est jamais venu (app rechargée…) → arrêt discret, sans navigation
    (skipped: boolean, lost = false) => {
      token.current += 1;
      setPhase('off');
      setIndex(-1);
      setRect(null);
      setSwap(false);
      setScrolling(false);
      if (lost) return;
      if (navigationRef.isReady() && currentRouteName() !== 'Home') {
        navigationRef.dispatch(
          CommonActions.navigate({ name: 'MainTabs', params: { screen: 'Home' } }),
        );
      }
      addToast({
        message: skipped
          ? 'Visite à revoir dans Paramètres › Aide & guides'
          : 'Visite terminée · commence par tes premiers pas',
        type: 'success',
        showLoader: false,
        isClosable: true,
        duration: 2800,
      });
    },
    [addToast],
  );

  finishRef.current = finish;

  const goTo = useCallback(
    (i: number) => {
      if (i >= TOUR_STEPS.length) return finish(false);
      const prev = TOUR_STEPS[indexRef.current];
      // Après une étape « À toi », l'écran a changé (autre page, ou fiche de bloc ouverte par-dessus)
      // même si la route reste la même : le cadre se referme puis se rouvre sur la nouvelle cible
      const changed = !prev || prev.route !== TOUR_STEPS[i].route || !!prev.action;
      if (prev && changed) leaving.value = 1;
      indexRef.current = i;
      setPhase('run');
      setIndex(i);
      settle(i, changed);
    },
    [finish, settle, leaving],
  );

  const start = useCallback(() => {
    leaving.value = 0;
    if (navigationRef.isReady() && currentRouteName() !== 'Home') {
      navigationRef.dispatch(
        CommonActions.navigate({ name: 'MainTabs', params: { screen: 'Home' } }),
      );
    }
    indexRef.current = -1;
    goTo(0);
  }, [goTo, leaving]);

  const showIntro = useCallback(() => {
    token.current += 1;
    setIndex(-1);
    setPhase('intro');
  }, []);

  // Cadre posé : une seule vérification un peu plus tard, pour rattraper la fin d'une animation
  // d'arrivée d'écran. Pas de suivi continu : pendant la visite, l'utilisateur ne peut pas faire
  // défiler les écrans (voir useTourScroller), la cible ne bouge donc plus.
  const checked = useRef(-1);
  useEffect(() => {
    if (phase !== 'run' || !rect || rect.w === 0) return;
    const t = token.current;
    if (checked.current === t) return;
    checked.current = t;
    const ids = TOUR_STEPS[index].anchors;
    const timer = setTimeout(async () => {
      const r = await measure(ids);
      if (token.current !== t || !r) return;
      setRect((cur) =>
        cur &&
        cur.w > 0 &&
        (Math.abs(cur.x - r.x) > 1.5 ||
          Math.abs(cur.y - r.y) > 1.5 ||
          Math.abs(cur.w - r.w) > 1.5 ||
          Math.abs(cur.h - r.h) > 1.5)
          ? r
          : cur,
      );
    }, 450);
    return () => clearTimeout(timer);
  }, [phase, index, rect, measure]);

  // Pendant la visite, le bouton retour d'Android ne quitte pas l'écran (la visite le pilote)
  useEffect(() => {
    if (phase === 'off') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, [phase]);

  // Étapes « À toi » : dès que la navigation est demandée (toucher sur la cible), le cadre quitte
  // l'ancien élément. Cet évènement part au moment même du toucher, avant le dessin du nouvel
  // écran (alors que « state » n'arrive qu'après : le cadre restait affiché sur l'élément d'avant)
  useEffect(() => {
    if (phase !== 'run') return;
    return navigationRef.addListener('__unsafe_action__', (e) => {
      const step = TOUR_STEPS[indexRef.current];
      if (step?.action && step.untilRoute && !e.data.noop) leaving.value = 1;
    });
  }, [phase, leaving]);

  // Étapes « À toi » : l'écran attendu s'affiche → étape suivante
  useEffect(() => {
    if (phase !== 'run') return;
    const unsub = navigationRef.addListener('state', () => {
      const step = TOUR_STEPS[indexRef.current];
      if (step?.action && step.untilRoute && currentRouteName() === step.untilRoute) {
        goTo(indexRef.current + 1);
      }
    });
    return unsub;
  }, [phase, goTo]);

  const emit = useCallback(
    (event: TourEvent) => {
      const step = TOUR_STEPS[indexRef.current];
      if (step?.untilEvent === event) goTo(indexRef.current + 1);
    },
    [goTo],
  );

  // Re-mesure si la fenêtre change (rotation, clavier, web redimensionné)
  const onRootLayout = useCallback(
    (_: LayoutChangeEvent) => {
      if (indexRef.current >= 0) settle(indexRef.current, false);
    },
    [settle],
  );

  // Valeur du contexte : ne change qu'au début et à la fin de la visite. Les écrans abonnés
  // (accueil, stats, publier…) ne sont donc pas redessinés à chaque étape : les fonctions
  // passent par des refs pour rester stables.
  const fns = useRef({ showIntro, start, emit });
  fns.current = { showIntro, start, emit };
  const active = phase !== 'off';
  const api = useMemo<TourApi>(
    () => ({
      active,
      showIntro: () => fns.current.showIntro(),
      start: () => fns.current.start(),
      emit: (e) => fns.current.emit(e),
      registerScroller,
    }),
    [active, registerScroller],
  );

  const step = phase === 'run' ? TOUR_STEPS[index] : undefined;
  const prev = phase === 'run' ? TOUR_STEPS[index - 1] : undefined;
  const canGoBack = !!step && !!prev && prev.route === step.route && !prev.action;

  return (
    <TourContext.Provider value={api}>
      <AnchorProvider registry={registry}>
        <View ref={rootRef} onLayout={onRootLayout} style={{ flex: 1 }} collapsable={false}>
          {children}
          {step && (
            <TourOverlay
              index={index}
              step={step}
              rect={rect}
              swap={swap}
              scrolling={scrolling}
              leaving={leaving}
              canGoBack={canGoBack}
              onNext={() => goTo(index + 1)}
              onPrev={() => goTo(index - 1)}
              onSkip={() => finish(true)}
            />
          )}
          {phase === 'intro' && (
            <TourIntro
              onStart={start}
              onLater={() => {
                setPhase('off');
                addToast({
                  message: 'Visite à revoir dans Paramètres › Aide & guides',
                  type: 'success',
                  showLoader: false,
                  isClosable: true,
                  duration: 2800,
                });
              }}
            />
          )}
        </View>
      </AnchorProvider>
    </TourContext.Provider>
  );
}
