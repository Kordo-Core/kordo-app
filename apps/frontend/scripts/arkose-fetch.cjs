/* global WebSocket, setTimeout, console */
// Récupère les salles Arkose et leurs blocs ouverts depuis SocialBoulder (DDP Meteor), pour un
// usage strictement personnel de test. Ne garde AUCUNE donnée d'utilisateur (listes de
// validations, j'aime, commentaires, profils) : seulement les infos des blocs et des salles.
//
// Le fichier produit (fake_data/real/arkose.json) n'est jamais versionné : il reste local, et
// l'app retombe sur les données fictives quand il est absent. Si Kordo devient public ou
// commercial, supprimer ces données ou obtenir l'accord d'Arkose / SocialBoulder.
//
// Usage (Node 22+, WebSocket natif), depuis apps/frontend :
//   node scripts/arkose-fetch.cjs [fichier-sortie.json]
const fs = require('fs');
const path = require('path');
const OUT = process.argv[2] || path.join(__dirname, '..', 'fake_data', 'real', 'arkose.json');
fs.mkdirSync(path.dirname(OUT), { recursive: true });
const S3 = 'https://socialboulder.s3-eu-west-1.amazonaws.com';
// Salles de bloc Arkose d'Île-de-France (pas de salles de voie)
const PARIS = [
  'arkose/nation',
  'arkose/montreuil',
  'arkose/pantin/blocs',
  'arkose/saint-denis',
  'arkose/chevaleret',
  'arkose/didot',
  'arkose/issy-les-moulineaux-bloc',
  'arkose/massy',
  'arkose/montmartre',
  'arkose/nanterre-arboretum',
  'arkose/sevres',
];
// La moitié des blocs de chaque couleur, répartis régulièrement dans le temps
const half = (list) => {
  const byLabel = new Map();
  for (const b of list) byLabel.set(b.label, [...(byLabel.get(b.label) || []), b]);
  return [...byLabel.values()].flatMap((l) =>
    l.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).filter((_, i) => i % 2 === 0),
  );
};

const ws = new WebSocket('wss://www.sboulder.com/websocket');
let n = 0;
const docs = { gyms: new Map(), boulders: new Map() };
const waiters = new Map();
const send = (m) => ws.send(JSON.stringify(m));
const sub = (name, params) =>
  new Promise((resolve) => {
    const id = 's' + ++n;
    waiters.set(id, resolve);
    send({ msg: 'sub', id, name, params });
    setTimeout(() => waiters.has(id) && (waiters.delete(id), resolve('timeout')), 30000);
  }).then((r) => r);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.msg === 'ping') return send({ msg: 'pong', id: m.id });
  if (m.msg === 'added' || m.msg === 'changed') {
    const map = docs[m.collection];
    if (map) map.set(m.id, { ...(map.get(m.id) || {}), ...m.fields });
  }
  if (m.msg === 'ready')
    for (const id of m.subs) {
      const r = waiters.get(id);
      if (r) {
        waiters.delete(id);
        r('ready');
      }
    }
  if (m.msg === 'nosub') {
    const r = waiters.get(m.id);
    if (r) {
      waiters.delete(m.id);
      r('nosub');
    }
  }
};

const date = (d) => (d && d.$date ? new Date(d.$date).toISOString() : null);

ws.onopen = async () => {
  send({ msg: 'connect', version: '1', support: ['1', 'pre2', 'pre1'] });
  await sleep(1500);
  console.log('salles :', await sub('_gyms.info', ['arkose']));
  const gyms = PARIS.map(
    (slug) => [...docs.gyms.values()].find((g) => g.slug === slug) || { slug },
  );
  console.log(gyms.length, 'salles parisiennes');
  const result = [];
  for (const g of gyms) {
    // Détails complets de la salle (zones, couleurs, types de mouvements…)
    await sub('_gyms.info', [g.slug]);
    const gym = [...docs.gyms.values()].find((x) => x.slug === g.slug) || g;
    const before = docs.boulders.size;
    const st = await sub('_boulders.list', [
      { gym: g.slug, isClosed: null },
      { isClosed: 1, createdAt: -1, boulderNum: -1, label: -1, holdsColor: -1 },
      2000,
      null,
    ]);
    const all = [...docs.boulders.values()]
      .filter((b) => b.gym === g.slug && !b.hidden)
      .map((b) => ({
        num: b.boulderNum,
        zone: b.zone,
        grade: b.grade,
        label: b.label,
        holdsColor: b.holdsColor,
        points: b.arbitraryPoints ?? null,
        routeTypes: b.routeTypes || [],
        setters: (b.routeSetter || []).map((s) => String(s).split(' ')[0]), // prénom seulement
        createdAt: date(b.createdAt),
        closedAt: date(b.closedAt),
        sentsCount: b.sentsCount ?? 0,
        flashesCount: b.flashesCount ?? 0,
        likesCount: b.likesCount ?? 0,
        photo: b.picture && b.picture.zoom ? `${S3}/bouldersZooms/${b.picture.zoom}.jpg` : null,
        // Photo complète du mur (1500 px de large) pour la fiche du bloc
        photoFull: b.picture && b.picture.id ? `${S3}/bouldersPics/${b.picture.id}.jpg` : null,
      }));
    const boulders = half(all);
    // Tags de la salle : id → nom (et famille parente quand il y en a une)
    const routeTypes = Object.fromEntries(
      (gym.routeTypes || []).map(([id, v]) => [id, { name: v[0], parent: v[6] || null }]),
    );
    result.push({
      slug: gym.slug,
      name: gym.name,
      city: gym.city,
      address: gym.adress,
      gps: gym.gps,
      country: gym.country,
      website: gym.website,
      phone: gym.phone,
      openingHours: gym.openingHours,
      services: gym.services,
      logo: `${S3}/gyms/${gym.slug}/logo.webp${gym.logoVersion ? `?v=${gym.logoVersion}` : ''}`,
      appType: gym.appType,
      labels: gym.labels,
      labelsHexa: gym.labelsHexa,
      holdsColors: gym.holdsColors,
      holdsColorsHexa: gym.holdsColorsHexa,
      zones: gym.zones ? Object.keys(gym.zones).length : 0,
      routeTypes,
      boulders,
    });
    console.log(
      gym.slug,
      st,
      all.length,
      'ouverts →',
      boulders.length,
      'gardés',
      `(+${docs.boulders.size - before})`,
    );
    await sleep(2500); // récupération douce
  }
  fs.writeFileSync(
    OUT,
    JSON.stringify(
      {
        fetchedAt: new Date().toISOString(),
        source: 'sboulder.com (usage personnel de test)',
        gyms: result,
      },
      null,
      1,
    ),
  );
  console.log(
    'écrit',
    OUT,
    result.reduce((a, g) => a + g.boulders.length, 0),
    'blocs',
  );
  ws.close();
  process.exit(0);
};
ws.onerror = (e) => {
  console.error('erreur websocket', e.message || e);
  process.exit(1);
};
