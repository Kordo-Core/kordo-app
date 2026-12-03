// Visite guidée « Le tour de Kordo » : 8 thèmes, plusieurs infos à la suite par thème.
// Chaque thème qui change d'écran commence par une étape « À toi » : l'utilisateur touche
// lui-même l'élément entouré, la visite reprend quand l'écran attendu est affiché.

export const CHAPTERS = [
  'Bien démarrer',
  'Rester en contact',
  'Profil et stats',
  'Publier',
  'Trouver',
  'Les salles',
  'Ta salle',
  'Un bloc',
] as const;

/** Écran (nom de route) sur lequel l'étape s'affiche */
export type TourRoute = 'Home' | 'UserProfile' | 'Stats' | 'Add' | 'Search' | 'Gyms' | 'Gym';

/** Événements envoyés par les écrans pour faire avancer une étape d'action */
export type TourEvent = 'bloc-open' | 'published';

export type TourStep = {
  /** Index du thème dans CHAPTERS */
  ch: number;
  route: TourRoute;
  /** Repères à entourer (le cadre englobe tous ceux qui sont affichés) */
  anchors: string[];
  title: string;
  text: string;
  /** Liste défilante de l'écran, pour amener la cible dans la zone visible */
  scroller?: string;
  /** Marge du cadre autour de la cible (8 par défaut) : réduite quand les éléments sont serrés */
  pad?: number;
  /** Remonte la liste tout en haut avant de mesurer (repères de l'en-tête masquable) */
  scrollTop?: boolean;
  /**
   * Étape d'action : « tap » = toucher l'élément entouré, « slide » = le faire glisser.
   * La visite continue quand la route `untilRoute` est affichée ou que `untilEvent` arrive.
   */
  action?: 'tap' | 'slide';
  untilRoute?: TourRoute;
  untilEvent?: TourEvent;
};

const S = (step: TourStep) => step;

export const TOUR_STEPS: TourStep[] = [
  // 1 · Bien démarrer
  S({
    ch: 0,
    route: 'Home',
    anchors: ['home.firststeps'],
    scroller: 'home',
    title: 'Tes premiers pas',
    text: '5 actions pour lancer ta saison. Elles se cochent toutes seules au fil de tes séances.',
  }),

  // 2 · Rester en contact
  S({
    ch: 1,
    route: 'Home',
    anchors: ['home.messages'],
    scroller: 'home',
    scrollTop: true,
    title: 'La messagerie',
    text: 'Discute avec tes partenaires de grimpe et organisez vos séances.',
  }),
  S({
    ch: 1,
    route: 'Home',
    anchors: ['home.notifs'],
    scroller: 'home',
    scrollTop: true,
    title: 'Les notifications',
    text: 'J’aime, commentaires, nouveaux abonnés et nouveaux blocs dans ta salle.',
  }),
  S({
    ch: 1,
    route: 'Home',
    anchors: ['home.live'],
    scroller: 'home',
    title: 'Qui grimpe maintenant',
    text: 'Les grimpeurs que tu suis qui sont en salle en ce moment.',
  }),
  S({
    ch: 1,
    route: 'Home',
    anchors: ['home.activity'],
    scroller: 'home',
    title: 'Ton fil',
    text: 'Les séances des grimpeurs que tu suis, les plus récentes en premier.',
  }),
  S({
    ch: 1,
    route: 'Home',
    anchors: ['home.sugg'],
    scroller: 'home',
    title: 'Les suggestions',
    text: 'Les grimpeurs croisés récemment en séance. Fais défiler et suis-les en un toucher.',
  }),

  // 3 · Profil et stats
  S({
    ch: 2,
    route: 'Home',
    anchors: ['home.profile'],
    scroller: 'home',
    scrollTop: true,
    title: 'À toi : ton profil',
    text: 'Touche ta photo, en haut à droite.',
    action: 'tap',
    untilRoute: 'UserProfile',
  }),
  S({
    ch: 2,
    route: 'UserProfile',
    anchors: ['profile.summary'],
    scroller: 'profile',
    title: 'Ton profil',
    text: 'Tes abonnements, tes abonnés, tes activités et tes salles.',
  }),
  S({
    ch: 2,
    route: 'UserProfile',
    anchors: ['profile.week'],
    scroller: 'profile',
    title: 'À toi : tes stats',
    text: 'Touche ton résumé de la semaine pour ouvrir tes stats.',
    action: 'tap',
    untilRoute: 'Stats',
  }),
  S({
    ch: 2,
    route: 'Stats',
    anchors: ['stats.periods', 'stats.chart'],
    scroller: 'stats',
    scrollTop: true,
    title: 'Tes séances',
    text: 'Tes blocs validés par semaine, mois ou année. Touche une barre pour le détail.',
  }),
  S({
    ch: 2,
    route: 'Stats',
    anchors: ['stats.regular'],
    scroller: 'stats',
    title: 'Ta régularité',
    text: '15 semaines d’un coup d’œil : plus la case est foncée, plus tu as grimpé.',
  }),
  S({
    ch: 2,
    route: 'Stats',
    anchors: ['stats.pyramid'],
    scroller: 'stats',
    title: 'Ta pyramide',
    text: 'Combien de blocs tu as validés à chaque niveau.',
  }),
  S({
    ch: 2,
    route: 'Stats',
    anchors: ['stats.trophies'],
    scroller: 'stats',
    title: 'Tes trophées',
    text: 'Ils se débloquent en grimpant : nouvelles salles, couleurs, régularité.',
  }),

  // 4 · Publier
  S({
    ch: 3,
    route: 'Stats',
    anchors: ['nav.Add'],
    title: 'À toi : publier',
    text: 'Touche le bouton orange, présent sur tous les écrans.',
    action: 'tap',
    untilRoute: 'Add',
  }),
  S({
    ch: 3,
    route: 'Add',
    anchors: ['post.type'],
    scroller: 'post',
    title: 'Le type de post',
    text: 'Activité pour une séance, Poste pour une photo ou une vidéo, Message pour un mot, Now pour dire que tu es en salle.',
  }),
  S({
    ch: 3,
    route: 'Add',
    anchors: ['post.gym', 'post.blocs'],
    scroller: 'post',
    title: 'Ta séance, déjà remplie',
    text: 'Kordo retrouve ta dernière séance : la salle et les blocs validés sont sélectionnés tout seuls.',
  }),
  S({
    ch: 3,
    route: 'Add',
    anchors: ['post.videos'],
    scroller: 'post',
    title: 'Tes méthodes',
    text: 'Les vidéos de méthode que tu as postées sur ces blocs sont récupérées automatiquement.',
  }),
  S({
    ch: 3,
    route: 'Add',
    anchors: ['post.meets'],
    scroller: 'post',
    title: 'Les personnes rencontrées',
    text: 'Avec Meet, les grimpeurs croisés pendant la séance sont identifiés et ajoutés.',
  }),
  S({
    ch: 3,
    route: 'Add',
    anchors: ['post.publish'],
    title: 'À toi : publie',
    text: 'Fais glisser le bouton jusqu’au bout pour publier ta séance.',
    action: 'slide',
    untilEvent: 'published',
  }),
  S({
    ch: 3,
    route: 'Home',
    anchors: ['home.activity'],
    scroller: 'home',
    title: 'Une activité dans le fil',
    text: 'Voilà comment une séance apparaît chez tes abonnés.',
  }),
  S({
    ch: 3,
    route: 'Home',
    anchors: ['home.activity.like', 'home.activity.comments'],
    scroller: 'home',
    title: 'J’aime et commentaires',
    text: 'Double-tape la photo ou touche le cœur pour aimer. La bulle ouvre les commentaires.',
  }),
  S({
    ch: 3,
    route: 'Home',
    anchors: ['home.activity.meets'],
    scroller: 'home',
    title: 'Meet',
    text: 'Les grimpeurs croisés pendant la séance. Touche pour les retrouver et les suivre.',
  }),

  // 5 · Trouver
  S({
    ch: 4,
    route: 'Home',
    anchors: ['nav.Search'],
    title: 'À toi : rechercher',
    text: 'Touche la loupe dans la barre du bas.',
    action: 'tap',
    untilRoute: 'Search',
  }),
  S({
    ch: 4,
    route: 'Search',
    anchors: ['search.bar', 'search.recent'],
    scroller: 'search',
    title: 'La recherche',
    text: 'Un grimpeur, une salle, un bloc. Tes recherches récentes restent juste en dessous.',
  }),
  S({
    ch: 4,
    route: 'Search',
    anchors: ['search.near'],
    scroller: 'search',
    title: 'Les salles autour de toi',
    text: 'Les salles les plus proches, accessibles en un toucher.',
  }),

  // 6 · Les salles
  S({
    ch: 5,
    route: 'Search',
    anchors: ['nav.Gyms'],
    title: 'À toi : les salles',
    text: 'Touche le chausson dans la barre du bas.',
    action: 'tap',
    untilRoute: 'Gyms',
  }),
  S({
    ch: 5,
    route: 'Gyms',
    anchors: ['gyms.main'],
    scroller: 'gyms',
    scrollTop: true,
    title: 'Ta salle principale',
    text: 'En direct : affluence, amis sur place, ta place au classement.',
  }),
  S({
    ch: 5,
    route: 'Gyms',
    anchors: ['gyms.passport'],
    scroller: 'gyms',
    title: 'Ton passeport',
    text: 'Chaque nouvelle salle visitée tamponne ton passeport.',
  }),
  S({
    ch: 5,
    route: 'Gyms',
    anchors: ['gyms.favs'],
    scroller: 'gyms',
    title: 'Tes favorites',
    text: 'Tes autres salles, accessibles en un toucher.',
  }),
  S({
    ch: 5,
    route: 'Gyms',
    anchors: ['gyms.all'],
    scroller: 'gyms',
    title: 'Toutes les salles',
    text: 'Toutes les salles partenaires, rangées par franchise.',
  }),

  // 7 · Ta salle
  S({
    ch: 6,
    route: 'Gyms',
    anchors: ['gyms.blocs'],
    scroller: 'gyms',
    scrollTop: true,
    title: 'À toi : ta salle',
    text: 'Touche le bouton des blocs sur la carte de ta salle.',
    action: 'tap',
    untilRoute: 'Gym',
  }),
  S({
    ch: 6,
    route: 'Gym',
    anchors: ['gym.tabs'],
    scroller: 'gym',
    scrollTop: true,
    title: 'Le classement',
    text: 'Chaque bloc validé rapporte des points. Passe d’un onglet à l’autre pour voir ta place.',
  }),
  S({
    ch: 6,
    route: 'Gym',
    anchors: ['gym.progress'],
    scroller: 'gym',
    title: 'Les blocs de la salle',
    text: 'Rangés par couleur, avec ton avancement. Touche une couleur pour filtrer la liste.',
  }),
  S({
    ch: 6,
    route: 'Gym',
    anchors: ['gym.filters'],
    scroller: 'gym',
    title: 'Filtre par niveau',
    text: 'Garde seulement les niveaux qui te correspondent, les nouveaux blocs ou un secteur.',
  }),
  S({
    ch: 6,
    route: 'Gym',
    anchors: ['gym.map'],
    scroller: 'gym',
    title: 'La map',
    text: 'Repère les secteurs et retrouve un bloc sur le plan de la salle.',
  }),

  // 8 · Un bloc
  S({
    ch: 7,
    route: 'Gym',
    anchors: ['gym.firstbloc'],
    pad: 0,
    scroller: 'gym',
    title: 'À toi : un bloc',
    text: 'Touche le premier bloc de la liste.',
    action: 'tap',
    untilEvent: 'bloc-open',
  }),
  S({
    ch: 7,
    route: 'Gym',
    anchors: ['bloc.info', 'bloc.stats'],
    scroller: 'bloc',
    title: 'Les infos du bloc',
    text: 'Couleur, secteur, ouvreur, points et nombre de grimpeurs qui l’ont réussi.',
  }),
  S({
    ch: 7,
    route: 'Gym',
    anchors: ['bloc.videos'],
    scroller: 'bloc',
    title: 'Les méthodes',
    text: 'Les vidéos des autres grimpeurs pour sortir le bloc. Ajoute la tienne.',
  }),
];
