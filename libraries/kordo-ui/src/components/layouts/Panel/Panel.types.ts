import type React from 'react';

export interface PanelProps {
  /** Content rendered inside the panel */
  children: React.ReactNode;
  /** Title displayed in the panel header */
  title?: string;
  /** Controls whether the panel is open */
  isOpen?: boolean;
  /** Callback fired when the panel is closed (overlay click or close button) */
  onClose?: () => void;
  /** Fond du panneau : blanc (défaut) ou gris clair de l'écran (fiche d'un bloc, filtres) */
  tone?: 'surface' | 'background';
  /**
   * Expose le défilement du contenu quand le panneau est plus haut que l'écran (le bloc entier
   * glisse vers le haut) : `y` = distance parcourue depuis la position de repos.
   * Sert à la visite guidée pour amener une partie basse de la fiche à l'écran.
   */
  scrollerRef?: React.MutableRefObject<PanelScroller | null>;
}

export type PanelScroller = {
  getY: () => number;
  getMax: () => number;
  scrollTo: (y: number) => void;
  /** Même déplacement, animé côté natif */
  animateTo: (y: number, duration: number) => Promise<void>;
};
