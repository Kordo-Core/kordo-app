import { StyleProp, View, ViewStyle } from 'react-native';
import { useAnchor } from 'kordo-ui';

/**
 * Enveloppe un élément pour que la visite guidée puisse l'entourer.
 * Sans `id`, rend simplement ses enfants dans une vue neutre.
 */
export function Anchor({
  id,
  style,
  children,
}: {
  id?: string | false;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const ref = useAnchor(id);
  return (
    <View ref={ref} collapsable={false} style={style}>
      {children}
    </View>
  );
}
