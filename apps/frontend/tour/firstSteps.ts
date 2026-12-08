import { useSyncExternalStore } from 'react';

// « Premiers pas » : 5 actions pour lancer la saison, cochées au fil de l'utilisation.
// État en mémoire tant que l'app n'a pas de stockage persistant ni d'API.

export type FirstStepsState = {
  /** Carte affichée en haut de l'accueil (masquable, réactivable dans Aide & guides) */
  visible: boolean;
  meet: boolean;
  /** Grimpeurs suivis depuis l'arrivée */
  follows: number;
  bloc: boolean;
  published: boolean;
  /** La visite doit se proposer à la prochaine arrivée sur l'accueil (fin de l'inscription) */
  introPending: boolean;
};

export const FOLLOWS_GOAL = 3;

let state: FirstStepsState = {
  visible: true,
  meet: false,
  follows: 0,
  bloc: false,
  published: false,
  // Sans stockage persistant, la visite se propose à la première arrivée sur l'accueil de
  // chaque lancement (compte considéré comme neuf). À brancher sur le profil quand l'API existera.
  introPending: true,
};
const listeners = new Set<() => void>();

const set = (patch: Partial<FirstStepsState>) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};

export const firstSteps = {
  get: () => state,
  subscribe: (l: () => void) => {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
  setVisible: (visible: boolean) => set({ visible }),
  activateMeet: () => set({ meet: true }),
  followed: (delta: 1 | -1) => set({ follows: Math.max(0, state.follows + delta) }),
  blocValidated: () => !state.bloc && set({ bloc: true }),
  published: () => !state.published && set({ published: true }),
  requestIntro: () => set({ introPending: true }),
  consumeIntro: () => {
    const pending = state.introPending;
    if (pending) set({ introPending: false });
    return pending;
  },
};

/** Les 5 étapes, dans l'ordre de la carte : la salle est choisie à l'inscription */
export const doneList = (s: FirstStepsState) => [
  true,
  s.meet,
  s.follows >= FOLLOWS_GOAL,
  s.bloc,
  s.published,
];

export const doneCount = (s: FirstStepsState) => doneList(s).filter(Boolean).length;

export function useFirstSteps() {
  return useSyncExternalStore(firstSteps.subscribe, firstSteps.get, firstSteps.get);
}
