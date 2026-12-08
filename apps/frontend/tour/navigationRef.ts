import { createNavigationContainerRef } from '@react-navigation/native';
import type { RootStackParamList } from '../App';

// Référence au conteneur de navigation : la visite guidée lit l'écran affiché et peut y revenir
// sans être elle-même un écran.
export const navigationRef = createNavigationContainerRef<RootStackParamList>();

/** Nom de l'écran réellement affiché (onglet compris : « Home », « Stats »…) */
export const currentRouteName = (): string | undefined =>
  navigationRef.isReady() ? navigationRef.getCurrentRoute()?.name : undefined;
