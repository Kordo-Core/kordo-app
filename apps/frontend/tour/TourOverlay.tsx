import { useEffect, useRef, useState } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import { useTheme } from '@emotion/react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  SharedValue,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Icon, Text } from 'kordo-ui';
import { CHAPTERS, TOUR_STEPS, TourStep } from './tourSteps';
import { TouchBlocker } from './TouchBlocker';

export type TourRect = { x: number; y: number; w: number; h: number };

// Couleurs de la maquette du tuto : encre vert-noir et vert néon
const INK = '#0B1410';
const NEON = '#3DFFA8';
const DIM = 'rgba(11, 20, 16, 0.82)';
const EZ = Easing.bezier(0.2, 0.8, 0.2, 1);
// Durées adaptées à chaque transition : ouverture sur un nouvel écran, fermeture, et glissement
// d'une cible à l'autre selon la distance parcourue (court trajet = rapide)
const OPEN = 360;
const CLOSE = { duration: 180, easing: Easing.in(Easing.quad) };
const moveDuration = (dist: number) => Math.round(Math.min(480, 220 + dist * 0.35));
const RADIUS = 12;

type Props = {
  index: number;
  step: TourStep;
  /** Cible mesurée ; null pendant la mesure ou le changement d'écran */
  rect: TourRect | null;
  swap: boolean;
  /** La liste défile vers la cible : cadre refermé pendant le trajet */
  scrolling: boolean;
  /** 1 dès que l'utilisateur quitte l'étape (toucher sur la cible) : fermeture immédiate */
  leaving: SharedValue<number>;
  canGoBack: boolean;
  onNext: () => void;
  onPrev: () => void;
  onSkip: () => void;
};

export function TourOverlay({
  index,
  step,
  rect,
  swap,
  scrolling,
  leaving,
  canGoBack,
  onNext,
  onPrev,
  onSkip,
}: Props) {
  const theme = useTheme();
  const { width: W, height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  // La bulle garde le texte de l'étape affichée tant que le cadre n'est pas posé sur la cible
  // suivante : le nouveau texte n'apparaît jamais à côté de l'ancien élément
  const shown = useRef({ index, step, canGoBack });
  if (rect) shown.current = { index, step, canGoBack };
  const bubble = shown.current;

  const [bubH, setBubH] = useState(190);
  // Cadre (trou dans le voile) : agrandi de quelques pixels autour de la cible
  const pad = step.pad ?? (step.anchors[0].startsWith('nav.') ? 6 : 8);
  const hole =
    rect && rect.w > 0
      ? (() => {
          // Marge de 8 px avec les bords de l'écran : le liseré vert reste entièrement visible
          const x = Math.max(8, rect.x - pad);
          const y = Math.max(8, rect.y - pad);
          const r = Math.min(W - 8, rect.x + rect.w + pad);
          // La cible est toujours entourée en entier ; si elle est grande, la bulle passe par-dessus
          const b = Math.min(H - 4, rect.y + rect.h + pad);
          return { x, y, w: Math.max(0, r - x), h: Math.max(0, b - y) };
        })()
      : null;

  const hx = useSharedValue(W / 2);
  const hy = useSharedValue(H / 2);
  const hw = useSharedValue(0);
  const hh = useSharedValue(0);
  const ring = useSharedValue(0);
  const bubOpacity = useSharedValue(0);
  const closed = useRef(true);
  // Dernier cadre posé et durée du dernier mouvement (reprise par la bulle)
  const lastHole = useRef<TourRect | null>(null);
  const lastDur = useRef(OPEN);

  // Toucher sur la cible d'une étape « À toi » : le cadre, le liseré et la bulle quittent l'ancien
  // élément tout de suite, côté natif, pendant que le JavaScript dessine l'écran suivant
  useAnimatedReaction(
    () => leaving.value,
    (v, prev) => {
      if (v !== 1 || prev === 1) return;
      hx.value = withTiming(hx.value + hw.value / 2, CLOSE);
      hy.value = withTiming(hy.value + hh.value / 2, CLOSE);
      hw.value = withTiming(0, CLOSE);
      hh.value = withTiming(0, CLOSE);
      ring.value = withTiming(0, { duration: 120 });
      bubOpacity.value = withTiming(0, { duration: 120 });
    },
  );

  useEffect(() => {
    if (!hole) {
      if (swap || scrolling) {
        // Changement d'écran ou défilement : le cadre se referme sur son centre (déjà fait si
        // l'utilisateur vient de toucher la cible). Pas de voile opaque : le nouvel écran apparaît
        // sous l'assombrissement, le cadre se rouvre ensuite sur la nouvelle cible.
        if (leaving.value !== 1 && !closed.current) {
          hx.value = withTiming(hx.value + hw.value / 2, CLOSE);
          hy.value = withTiming(hy.value + hh.value / 2, CLOSE);
          hw.value = withTiming(0, CLOSE);
          hh.value = withTiming(0, CLOSE);
        }
        closed.current = true;
        ring.value = withTiming(0, { duration: 120 });
      } else if (rect) {
        // Cible introuvable : voile simple, cadre refermé, bulle seule en bas
        hw.value = withTiming(0, CLOSE);
        hh.value = withTiming(0, CLOSE);
        closed.current = true;
        ring.value = withTiming(0, { duration: 120 });
      }
      // Sinon (étape suivante sur le même écran, en cours de mesure) : le cadre reste où il est,
      // sans clignoter, et glissera directement vers la nouvelle cible
      return;
    }
    // Cadre refermé par un toucher sur la cible (l'écran suivant a pu arriver si vite que l'état
    // « changement d'écran » n'a jamais été vu ici) : il se rouvre depuis la nouvelle cible
    if (leaving.value === 1) closed.current = true;
    leaving.value = 0;
    let dur: number;
    if (closed.current) {
      // Ouverture en iris depuis le centre de la cible
      hx.value = hole.x + hole.w / 2;
      hy.value = hole.y + hole.h / 2;
      hw.value = 0;
      hh.value = 0;
      closed.current = false;
      dur = OPEN;
    } else {
      // Glissement d'une cible à l'autre : durée selon le chemin parcouru
      const p = lastHole.current ?? hole;
      dur = moveDuration(
        Math.max(
          Math.abs(p.x - hole.x),
          Math.abs(p.y - hole.y),
          Math.abs(p.x + p.w - hole.x - hole.w),
          Math.abs(p.y + p.h - hole.y - hole.h),
        ),
      );
    }
    lastHole.current = hole;
    lastDur.current = dur;
    const cfg = { duration: dur, easing: EZ };
    hx.value = withTiming(hole.x, cfg);
    hy.value = withTiming(hole.y, cfg);
    hw.value = withTiming(hole.w, cfg);
    hh.value = withTiming(hole.h, cfg);
    ring.value = withTiming(1, { duration: Math.min(260, dur) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hole?.x, hole?.y, hole?.w, hole?.h, swap, scrolling, rect]);

  // Voile : une seule vue bordée d'une très large bordure sombre ; l'intérieur (transparent)
  // forme le cadre, arrondi grâce au rayon de la bordure. Animée par taille et position sur le
  // fil d'interface, bien plus légère qu'un tracé vectoriel redessiné à chaque image.
  const B = Math.max(W, H) * 1.5;
  const dimStyle = useAnimatedStyle(() => {
    const r = Math.max(0, Math.min(RADIUS, hw.value / 2, hh.value / 2));
    return {
      left: hx.value - B,
      top: hy.value - B,
      width: hw.value + B * 2,
      height: hh.value + B * 2,
      borderRadius: B + r,
    };
  });
  const ringStyle = useAnimatedStyle(() => ({
    left: hx.value - 4,
    top: hy.value - 4,
    width: hw.value + 8,
    height: hh.value + 8,
    opacity: ring.value,
  }));

  // --- bulle -------------------------------------------------------------------------------
  const placement = (() => {
    if (!hole) return { top: H - bubH - 24, arrow: null as null | { x: number; up: boolean } };
    const gap = 14;
    const below = hole.y + hole.h + gap;
    const above = hole.y - gap - bubH;
    const fitsBelow = below + bubH <= H - 16;
    const fitsAbove = above >= 16;
    const preferBelow = hole.y + hole.h / 2 < H / 2;
    const ax = Math.max(16, Math.min(W - 14 * 2 - 34, hole.x + hole.w / 2 - 14 - 9));
    if ((preferBelow && fitsBelow) || (!fitsAbove && fitsBelow))
      return { top: below, arrow: { x: ax, up: true } };
    if (fitsAbove) return { top: above, arrow: { x: ax, up: false } };
    // Grande cible : la bulle se pose par-dessus, du côté où la cible laisse le plus de place
    const spaceBelow = H - (hole.y + hole.h);
    return { top: spaceBelow >= hole.y ? H - bubH - 16 : insets.top + 12, arrow: null };
  })();
  const bubTop = useSharedValue(placement.top);
  useEffect(() => {
    if (rect) {
      bubTop.value =
        bubOpacity.value < 0.05
          ? placement.top
          : withTiming(placement.top, { duration: lastDur.current, easing: EZ });
      bubOpacity.value = withTiming(1, { duration: 240 });
    } else {
      bubOpacity.value = withTiming(0, { duration: 150 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rect, placement.top]);
  const bubStyle = useAnimatedStyle(() => ({
    top: bubTop.value,
    opacity: bubOpacity.value,
    transform: [{ translateY: (1 - bubOpacity.value) * 10 }],
  }));

  // --- zones bloquées ----------------------------------------------------------------------
  // Étapes d'action : seul le cadre laisse passer le toucher. Sinon, tout l'écran est bloqué.
  // Zone qui laisse passer le toucher (étapes « À toi ») : la cible exacte, sans la marge du
  // cadre, pour qu'aucun autre bouton voisin ne réagisse
  const touch =
    step.action && hole && rect
      ? {
          x: Math.max(hole.x, rect.x),
          y: Math.max(hole.y, rect.y),
          w: Math.min(hole.x + hole.w, rect.x + rect.w) - Math.max(hole.x, rect.x),
          h: Math.min(hole.y + hole.h, rect.y + rect.h) - Math.max(hole.y, rect.y),
        }
      : null;

  const inChapter = TOUR_STEPS.map((s, i) => ({ s, i })).filter((o) => o.s.ch === bubble.step.ch);
  const last = bubble.index === TOUR_STEPS.length - 1;

  return (
    <View
      pointerEvents="box-none"
      style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
    >
      <Animated.View
        pointerEvents="none"
        style={[{ position: 'absolute', borderWidth: B, borderColor: DIM }, dimStyle]}
      />
      <Animated.View
        pointerEvents="none"
        style={[
          { position: 'absolute', borderRadius: RADIUS + 4, borderWidth: 3, borderColor: NEON },
          ringStyle,
        ]}
      />

      {touch ? (
        <>
          <TouchBlocker style={{ left: 0, right: 0, top: 0, height: touch.y }} />
          <TouchBlocker style={{ left: 0, right: 0, top: touch.y + touch.h, bottom: 0 }} />
          <TouchBlocker style={{ left: 0, width: touch.x, top: touch.y, height: touch.h }} />
          <TouchBlocker
            style={{ left: touch.x + touch.w, right: 0, top: touch.y, height: touch.h }}
          />
        </>
      ) : (
        <TouchBlocker style={{ top: 0, left: 0, right: 0, bottom: 0 }} />
      )}

      <Animated.View
        pointerEvents={rect ? 'auto' : 'none'}
        onLayout={(e) => {
          const h = Math.round(e.nativeEvent.layout.height);
          if (Math.abs(h - bubH) > 2) setBubH(h);
        }}
        style={[
          {
            position: 'absolute',
            left: 14,
            right: 14,
            borderRadius: 12,
            backgroundColor: theme.colors.surface,
            paddingTop: 16,
            paddingHorizontal: 18,
            paddingBottom: 12,
            gap: 8,
            boxShadow: '0px 18px 40px rgba(0, 0, 0, 0.35)',
          },
          bubStyle,
        ]}
      >
        {placement.arrow && (
          <View
            style={{
              position: 'absolute',
              left: placement.arrow.x,
              [placement.arrow.up ? 'top' : 'bottom']: -8,
              width: 18,
              height: 18,
              borderRadius: 3,
              backgroundColor: theme.colors.surface,
              transform: [{ rotate: '45deg' }],
            }}
          />
        )}

        {/* Thème : numéro, nom, petits points des infos du thème */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View
            style={{
              height: 24,
              paddingHorizontal: 8,
              borderRadius: 4,
              backgroundColor: INK,
              justifyContent: 'center',
            }}
          >
            <Text size={12} extraBold style={{ color: NEON, letterSpacing: 1.2 }}>
              {bubble.step.ch + 1} / {CHAPTERS.length}
            </Text>
          </View>
          <Text
            variant="eyebrow"
            size={12}
            numberOfLines={1}
            style={{ flex: 1, color: theme.colors.textMuted }}
          >
            {CHAPTERS[bubble.step.ch]}
          </Text>
          <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
            {inChapter.map((o) => (
              <View
                key={o.i}
                style={{
                  width: o.i === bubble.index ? 16 : 6,
                  height: 6,
                  borderRadius: 3,
                  backgroundColor:
                    o.i <= bubble.index ? theme.colors.secondary.base : theme.colors.border,
                }}
              />
            ))}
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 3 }}>
          {CHAPTERS.map((c, i) => (
            <View
              key={c}
              style={{
                flex: 1,
                height: 4,
                borderRadius: 2,
                backgroundColor:
                  i < bubble.step.ch
                    ? theme.colors.secondary.base
                    : i === bubble.step.ch
                      ? NEON
                      : theme.colors.border,
              }}
            />
          ))}
        </View>

        <Animated.View key={bubble.index} entering={FadeInDown.duration(380)} style={{ gap: 6 }}>
          <Text variant="display" size={32} style={{ marginTop: 2 }}>
            {bubble.step.title}
          </Text>
          <Text size={14} style={{ lineHeight: 20, color: theme.colors.textMuted }}>
            {bubble.step.text}
          </Text>
        </Animated.View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 }}>
          <Pressable
            onPress={onSkip}
            hitSlop={6}
            style={{ height: 44, justifyContent: 'center', paddingHorizontal: 6 }}
          >
            <Text size={14} bold style={{ color: theme.colors.textMuted }}>
              Passer
            </Text>
          </Pressable>
          <View style={{ flex: 1 }} />
          {bubble.canGoBack && (
            <Pressable
              onPress={onPrev}
              accessibilityLabel="Étape précédente"
              style={{
                width: 44,
                height: 44,
                borderRadius: 6,
                backgroundColor: theme.colors.surfaceAlt,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icon name="ChevronLeftRegular" size={18} color={theme.colors.text} />
            </Pressable>
          )}
          {bubble.step.action ? (
            <Animated.View
              entering={FadeIn.duration(300)}
              style={{
                height: 44,
                paddingHorizontal: 14,
                borderRadius: 6,
                backgroundColor: INK,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <Icon
                name={
                  bubble.step.action === 'slide' ? 'ArrowRightRegular' : 'CheckmarkCircleRegular'
                }
                size={16}
                color={NEON}
              />
              <Text size={13} extraBold style={{ color: NEON }}>
                {bubble.step.action === 'slide'
                  ? 'Glisse le bouton entouré'
                  : 'Touche la zone entourée'}
              </Text>
            </Animated.View>
          ) : (
            <Pressable
              onPress={onNext}
              style={{
                height: 44,
                paddingHorizontal: 20,
                borderRadius: 6,
                backgroundColor: theme.colors.secondary.base,
                justifyContent: 'center',
              }}
            >
              <Text size={15} extraBold appearance="white">
                {last ? 'C’est parti' : 'Suivant'}
              </Text>
            </Pressable>
          )}
        </View>
      </Animated.View>
    </View>
  );
}
