import React, { createContext, useCallback, useContext, useRef } from 'react';
import { View } from 'react-native';

/**
 * Registre de repères : un composant de la bibliothèque peut exposer un de ses éléments
 * (bouton, carte…) sous un identifiant, pour qu'une couche posée au-dessus de l'app
 * (visite guidée, aide contextuelle) le retrouve et le mesure.
 * Sans fournisseur, les repères ne font rien.
 */
export type AnchorRegistry = {
  register: (id: string, node: View) => void;
  /** Retire le repère seulement s'il désigne encore ce nœud (un autre écran a pu le reprendre) */
  unregister: (id: string, node: View) => void;
};

const AnchorContext = createContext<AnchorRegistry | null>(null);

export const AnchorProvider: React.FC<{ registry: AnchorRegistry; children: React.ReactNode }> = ({
  registry,
  children,
}) => <AnchorContext.Provider value={registry}>{children}</AnchorContext.Provider>;

/**
 * Renvoie un `ref` à poser sur la vue à exposer sous `id`. Sans `id` (ou sans fournisseur),
 * le `ref` ne fait rien.
 */
export function useAnchor(id?: string | false | null) {
  const registry = useContext(AnchorContext);
  const last = useRef<View | null>(null);
  return useCallback(
    (node: View | null) => {
      if (!id || !registry) return;
      if (node) {
        last.current = node;
        registry.register(id, node);
      } else if (last.current) {
        registry.unregister(id, last.current);
        last.current = null;
      }
    },
    [id, registry],
  );
}
