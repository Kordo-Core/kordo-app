import { useCallback, useEffect, useMemo, useRef } from 'react';
import { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import {
  Easing,
  scrollTo,
  useAnimatedReaction,
  useAnimatedRef,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useTour } from './TourProvider';

type ScrollableInstance = {
  scrollTo?: (o: { y: number; animated: boolean }) => void;
  scrollToOffset?: (o: { offset: number; animated: boolean }) => void;
  getNativeScrollRef?: () => unknown;
  measureInWindow?: (cb: (x: number, y: number, w: number, h: number) => void) => void;
};

/**
 * Inscrit la liste défilante d'un écran auprès de la visite guidée, qui peut alors amener une
 * cible dans la zone visible. Les props renvoyées sont à étaler sur un `Animated.ScrollView` /
 * `Animated.FlatList` (react-native-reanimated) : le défilement automatique tourne alors sur le
 * fil d'interface, image par image, sans aller-retour avec le JavaScript (fluide sur mobile).
 * `onScroll` existant de l'écran : le passer en paramètre pour qu'il reste appelé.
 */
export function useTourScroller(
  key: string,
  onScroll?: (e: NativeSyntheticEvent<NativeScrollEvent>) => void,
  /** bottomInset : hauteur d'une barre fixe posée par-dessus le bas de la liste (bouton…) */
  options?: { bottomInset?: number },
) {
  const { registerScroller, active } = useTour();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- ScrollView ou FlatList animés
  const ref = useAnimatedRef<any>();
  const y = useRef(0);
  const content = useRef(0);
  const viewport = useRef(0);
  const onScrollRef = useRef(onScroll);
  onScrollRef.current = onScroll;
  const bottomInset = useRef(0);
  bottomInset.current = options?.bottomInset ?? 0;

  // Position demandée par la visite (-1 = aucune) : suivie sur le fil d'interface
  const target = useSharedValue(-1);
  useAnimatedReaction(
    () => target.value,
    (to) => {
      if (to >= 0) scrollTo(ref, 0, to, false);
    },
  );

  useEffect(() => {
    const instance = () => ref.current as ScrollableInstance | null;
    registerScroller(key, {
      getY: () => y.current,
      getMax: () =>
        content.current && viewport.current
          ? Math.max(0, content.current - viewport.current)
          : Infinity,
      scrollTo: (to) => {
        const list = instance();
        if (list?.scrollToOffset) list.scrollToOffset({ offset: to, animated: false });
        else list?.scrollTo?.({ y: to, animated: false });
      },
      // Défilement doux joué sur le fil d'interface (durée et courbe choisies par la visite)
      animateTo: (to, duration) =>
        new Promise<void>((resolve) => {
          target.value = y.current;
          target.value = withTiming(to, { duration, easing: Easing.inOut(Easing.cubic) });
          setTimeout(() => {
            target.value = -1;
            // Position d'arrivée connue tout de suite : le dernier évènement de défilement peut
            // être en retard d'une image, et fausser le calcul de l'étape suivante
            const max =
              content.current && viewport.current ? content.current - viewport.current : to;
            y.current = Math.max(0, Math.min(to, max));
            resolve();
          }, duration + 20);
        }),
      // Zone qui défile, en coordonnées écran : sous un en-tête fixe éventuel, au-dessus d'une
      // barre fixe éventuelle (bouton « Glisser pour publier »…)
      viewport: () =>
        new Promise<{ top: number; bottom: number } | null>((resolve) => {
          const list = instance();
          const node = (list?.getNativeScrollRef?.() ?? list) as ScrollableInstance | null;
          if (!node?.measureInWindow) return resolve(null);
          node.measureInWindow((_x, top, _w, h) =>
            resolve(h ? { top: top || 0, bottom: (top || 0) + h - bottomInset.current } : null),
          );
        }),
    });
    return () => registerScroller(key, null);
  }, [key, registerScroller, ref, target]);

  const handleScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    y.current = contentOffset.y;
    // Tailles exactes au moment du défilement (onContentSizeChange peut rester en retard)
    if (contentSize?.height) content.current = contentSize.height;
    if (layoutMeasurement?.height) viewport.current = layoutMeasurement.height;
    onScrollRef.current?.(e);
  }, []);

  return useMemo(
    () => ({
      ref,
      // Pendant la visite, seul le tuto fait défiler l'écran : le doigt ne peut plus déplacer
      // la cible sous le cadre (le défilement programmé, lui, reste possible)
      scrollEnabled: !active,
      onScroll: handleScroll,
      scrollEventThrottle: 16,
      onLayout: (e: LayoutChangeEvent) => {
        viewport.current = e.nativeEvent.layout.height;
      },
      onContentSizeChange: (_w: number, h: number) => {
        content.current = h;
      },
    }),
    [handleScroll, ref, active],
  );
}
