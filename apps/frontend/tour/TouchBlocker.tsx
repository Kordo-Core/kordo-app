import { StyleProp, View, ViewStyle } from 'react-native';

// Fond presque invisible mais non nul : sur Android, react-native-gesture-handler ne s'arrête
// qu'aux vues qui ont un fond (une vue sans fond laisse passer le toucher aux gestes situés
// dessous : glisser, double tap, curseurs…). Sur iOS et le web, la vue du dessus reçoit déjà tout.
const ALMOST_TRANSPARENT = 'rgba(0, 0, 0, 0.004)';

/**
 * Zone qui avale tous les touchers pendant la visite guidée : boutons React Native (la zone
 * prend le « responder » et ne le rend jamais) comme gestes natifs. Les boutons de la bulle,
 * posés au-dessus, restent utilisables.
 */
export function TouchBlocker({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <View
      collapsable={false}
      style={[{ position: 'absolute', backgroundColor: ALMOST_TRANSPARENT }, style]}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
    />
  );
}
