// Données réelles de salles Arkose parisiennes (blocs ouverts, logos, photos), récupérées sur
// SocialBoulder pour des tests personnels. Le fichier source `real/arkose.json` n'est jamais
// versionné : sans lui, l'app retombe sur les données entièrement fictives.
//
// Ce module traduit leurs données vers celles de Kordo :
//  - couleur (label 2..8) + sous-niveau (1..5)  →  cotation Kordo 1..30, par paliers de 5
//  - secteur 1..30                               →  un des 15 secteurs du plan de l'app
//  - types de mouvements                         →  tags Kordo
//  - prénoms des ouvreurs                        →  utilisateurs « ouvreurs » fictifs

export interface ArkoseBoulder {
  num: number;
  zone: number;
  grade: string | null;
  label?: number;
  holdsColor?: number;
  points: number | null;
  routeTypes: number[];
  setters: string[];
  createdAt: string | null;
  sentsCount: number;
  flashesCount: number;
  photo: string | null;
  photoFull?: string | null;
}

export interface ArkoseGym {
  slug: string;
  name: string;
  city: string;
  address: string;
  gps?: [number, number];
  logo: string;
  labels?: Record<string, string>;
  /** Types de mouvements : parent = id de la famille, liste des enfants pour une famille, null sinon */
  routeTypes: Record<string, { name: string; parent: number | number[] | null }>;
  boulders: ArkoseBoulder[];
}

let dump: { gyms: ArkoseGym[] } | null = null;
try {
  // Dépendance facultative : absente sur une copie du dépôt
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  dump = require('./real/arkose.json');
} catch {
  dump = null;
}

/** Salles Arkose réelles, ou liste vide si le fichier source est absent */
export const ARKOSE_GYMS: ArkoseGym[] = dump?.gyms ?? [];

/** Identifiant Kordo d'une salle à partir de son slug SocialBoulder */
export const kordoGymId = (slug: string): string => {
  const tail = slug.replace(/^arkose\//, '');
  const SPECIAL: Record<string, string> = {
    'pantin/blocs': 'pantin',
    'nanterre-arboretum': 'nanterre',
    'issy-les-moulineaux-bloc': 'issy',
  };
  return `arkose-${SPECIAL[tail] ?? tail}`;
};

/** Palier de couleur Kordo (0 jaune … 5 violet) depuis le label Arkose (2 blanc … 8 violet) */
const tierOfLabel = (label: number) => Math.max(0, Math.min(5, label - 3));

/** Cotation Kordo 1..30 : palier de la couleur × 5 + sous-niveau 1..5 */
export const kordoGrade = (b: ArkoseBoulder): number => {
  const sub = Math.max(1, Math.min(5, Number(b.grade) || 3));
  return tierOfLabel(b.label ?? 3) * 5 + sub;
};

/**
 * Nom affiché du bloc (les blocs Arkose n'ont pas de nom, leur numéro n'est unique que dans
 * son secteur) : « Violet 12.3 » = bloc n°3 du secteur 12
 */
export const kordoBlocName = (gym: ArkoseGym, b: ArkoseBoulder): string => {
  const color = gym.labels?.[String(b.label)] ?? 'bloc';
  const label = `${color.charAt(0).toUpperCase()}${color.slice(1)}`;
  // Le plus souvent, le numéro du bloc est celui de son secteur : « Violet 14 »
  return b.num === b.zone ? `${label} ${b.num}` : `${label} ${b.zone}.${b.num}`;
};

/** Secteur Kordo (1..15) : le plan de l'app a 15 pans, les salles en ont jusqu'à 30 */
export const kordoSector = (b: ArkoseBoulder): number => ((Math.max(1, b.zone || 1) - 1) % 15) + 1;

// Types de mouvements Arkose → tags Kordo (les familles parentes ne sont pas reprises)
const TAG_BY_ROUTE_TYPE: Record<string, string> = {
  'Arquée/Semi-arquée/Tendu': 't-arched',
  Pince: 't-pinch',
  'Plat sans pouce': 't-sloper',
  'Angle de volume': 't-pinch',
  'Mono/Bidoigt/Coincement/Pommeau': 't-pocket',
  'Petit pied': 't-smear-foot',
  Adhérence: 't-smear',
  'Crochet talon/pointe': 't-heel',
  'Haut du corps': 't-upper',
  'Bas du corps': 't-lower',
  Gainage: 't-core',
  Souplesse: 't-flex',
  'Placement/Sensation': 't-placement',
  'Complexe/À méthode': 't-method',
  'Engagement/Prise de décision': 't-commit',
  'Coordination/Synchronisation': 't-coord',
};

/** Tags Kordo d'un bloc, sans doublon */
export const kordoTags = (gym: ArkoseGym, b: ArkoseBoulder): string[] => [
  ...new Set(
    b.routeTypes
      .map((id) => TAG_BY_ROUTE_TYPE[gym.routeTypes[String(id)]?.name ?? ''])
      .filter((t): t is string => !!t),
  ),
];

/** Noms des types de mouvements d'un bloc (pour sa description) */
export const routeTypeNames = (gym: ArkoseGym, b: ArkoseBoulder): string[] => {
  // Familles (« Tenue de prise de main », « Physique »…) : les types dont d'autres dépendent
  const families = new Set(
    Object.values(gym.routeTypes)
      .map((r) => r.parent)
      .filter((p): p is number => typeof p === 'number'),
  );
  return b.routeTypes
    .filter((id) => !families.has(id))
    .map((id) => gym.routeTypes[String(id)])
    .filter((r) => r && r.name !== 'Mystère')
    .map((r) => r.name);
};

/** Prénoms des ouvreurs, toutes salles confondues */
export const ARKOSE_SETTER_NAMES: string[] = [
  ...new Set(ARKOSE_GYMS.flatMap((g) => g.boulders.flatMap((b) => b.setters)).filter(Boolean)),
].sort();

/** Identifiant de l'utilisateur fictif qui porte un prénom d'ouvreur */
export const setterUserId = (firstName: string) =>
  `u-setter-${firstName
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')}`;
