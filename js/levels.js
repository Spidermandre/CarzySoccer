// Dati della campagna e delle modalità. Per creare un livello nuovo basta aggiungere una voce qui.
import { keeperStats } from './physics.js';

export const PAGES = [
  { scene: 'corso', title: 'Il corso dei carri', color: '#7FC4FF' },
  { scene: 'porto', title: 'Il porto dei polpi', color: '#FF8FB8' },
  { scene: 'cucina', title: 'La cucina gigante', color: '#35C98B' },
  { scene: 'luna', title: 'La luna di gesso', color: '#FF7A3D' },
];

const MOON = 3.0;
const polpetta = (z, period, phase) => ({ kind: 'polpetta', z, w: 1.5, h: 1.5, amp: 3, period, phase });

// goal: quanti centri servono per attaccare la figurina. perfect: quanti per la luccicante.
export const LEVELS = [
  {
    name: 'Rompighiaccio', keeperName: 'Gino Saponetta', hat: null, page: 0,
    type: 'rigore', ball: [0, 11], goal: 2, perfect: 5, keeper: [-0.4, { G: 0.25 }],
    brief: 'Segna due rigori. Il portiere è gentile.',
  },
  {
    name: 'Il portiere è in ferie', keeperName: 'Gino in ciabatte', hat: 'paglia', page: 0,
    type: 'rigore', ball: [0, 11], goal: 3, perfect: 4, score: 'bersagli', keeper: null,
    targets: [{ x: -2.9, y: 1.85, r: 0.5 }, { x: 2.9, y: 1.85, r: 0.5 }, { x: -2.9, y: 0.6, r: 0.5 }, { x: 2.9, y: 0.6, r: 0.5 }],
    brief: 'Porta vuota: colpisci tre bersagli diversi.',
  },
  {
    name: 'Tip tap tra i pali', keeperName: 'Fred Astuto', hat: 'cilindro', page: 0,
    type: 'rigore', ball: [0, 11], goal: 3, perfect: 5, keeper: [0.3, { sway: 1.5, period: 2.4, G: 0.62 }],
    brief: 'Il portiere balla. Tira quando è dall’altra parte.',
  },
  {
    name: 'Scavalca il condominio', keeperName: 'I signori del terzo piano', hat: 'capitano', page: 1,
    type: 'punizione', ball: [0, 18], goal: 2, perfect: 5, keeper: [0.9, {}],
    wall: { n: 6, side: 0 },
    brief: 'Barriera larga e ferma: passaci sopra con un tocco morbido.',
  },
  {
    name: 'Banana per cestisti', keeperName: 'I Lunghi', hat: 'capitano', page: 1,
    type: 'punizione', ball: [0, 21], goal: 2, perfect: 4, score: 'bersagli', keeper: [-0.6, {}],
    wall: { n: 4, side: 1, height: 2.6 }, targets: [{ x: 2.6, y: 0.9, r: 0.8 }], keepTargets: true,
    brief: 'Barriera di giganti: aggirala con l’effetto e centra il bersaglio.',
  },
  {
    name: 'Chi ha steso i panni?', keeperName: 'Capitan Raffica', hat: 'capitano', page: 1,
    type: 'punizione', ball: [0, 20], goal: 2, perfect: 5, keeper: [1.0, {}],
    shots: [{ wind: 4 }, { wind: -5 }, { wind: 7 }, { wind: -8 }, { wind: 9 }],
    brief: 'Il vento sposta il pallone. Guarda i puntini e correggi la mira.',
  },
  {
    name: 'Traffico di polpette', keeperName: 'Chef Paratutto', hat: 'cuoco', page: 2,
    type: 'rigore', ball: [0, 11], goal: 3, perfect: 5, keeper: [-0.3, {}],
    obstacles: [polpetta(5.5, 3.2, 0), polpetta(3, 4, Math.PI)],
    brief: 'Aspetta il varco fra le polpette, poi tira.',
  },
  {
    name: 'Barriera ai popcorn', keeperName: 'I Popcorn', hat: 'cuoco', page: 2,
    type: 'punizione', ball: [-3, 21], goal: 2, perfect: 5, keeper: [0.8, {}],
    wall: { n: 4, side: -1, jump: 0.45 },
    brief: 'La barriera salta: girale attorno o passale sotto.',
  },
  {
    name: 'L’acqua sta bollendo', keeperName: 'Chef Paratutto', hat: 'cuoco', page: 2,
    type: 'rigore', ball: [0, 11], goal: 3, perfect: 5, keeper: [0.3, {}], timeLimit: 6,
    brief: 'Sei secondi per tiro, poi il pallone parte da solo.',
  },
  {
    name: 'Luna storta', keeperName: 'Astro Gino', hat: 'casco', page: 3,
    type: 'punizione', ball: [0, 20], g: MOON, goal: 2, perfect: 5, keeper: [1.2, {}],
    wall: { n: 6, side: 0, jump: 1.3, jumpPeak: 0.46, jumpHalf: 0.55 },
    brief: 'Qui si pesa poco: la barriera vola via. Tira basso, passale sotto.',
  },
  {
    name: 'Armadio a due ante', keeperName: 'Armando Due Ante', hat: 'casco', page: 3,
    type: 'rigore', ball: [0, 11], g: MOON, goal: 3, perfect: 5,
    keeper: [0.5, { scale: 1.65, G: 1, Gmax: 1, V: 5.2, R: 0.36, A: 2.9, s: 0.12 }],
    brief: 'Enorme, ma lento. Restano solo gli angoli.',
  },
  {
    name: 'La finale dei matti', keeperName: 'Re Saponetta', hat: 'corona', page: 3,
    type: 'rigore', ball: [0, 11], g: MOON, goal: 3, perfect: 5, keeper: [0.6, {}],
    shots: [
      {},
      { type: 'punizione', ball: [-5, 20], keeper: [0.9, {}], wall: { n: 4, side: -1, jump: 0.45 } },
      { type: 'punizione', ball: [5, 18], keeper: [0.9, {}], wind: 5 },
      { obstacles: [polpetta(5.5, 3.2, 0)] },
      { keeper: [0.8, { sway: 1.2, period: 2 }] },
    ],
    brief: 'Cinque tiri, cinque problemi diversi. È la finale.',
  },
].map((l, i) => ({ id: i + 1, shotsTotal: 5, ...l }));

// Completa una configurazione di tiro con i valori predefiniti.
export function buildShot(raw, over = {}) {
  const c = { g: 9.81, wind: 0, goalScale: 1, targets: [], obstacles: [], wall: null, keeper: null, ...raw, ...over };
  if (Array.isArray(c.keeper)) c.keeper = keeperStats(c.keeper[0], c.keeper[1]);
  return c;
}

export const levelShot = (level, i) => buildShot(level, level.shots?.[i] ?? {});

// ---------- Serie infinita ----------

const pick = (rng, a) => a[Math.floor(rng() * a.length)];

export function endlessShot(n, turn, rng) {
  const penalty = turn % 2 === 0;
  const k = -0.4 + n * 0.055;
  const base = penalty
    ? { type: 'rigore', ball: [0, 11], keeper: [Math.min(k, 1.15), {}] }
    : { type: 'punizione', ball: [Math.round(rng() * 10 - 5), 18 + Math.round(rng() * 5)], keeper: [Math.min(k + 0.9, 1.6), {}] };
  if (!penalty) base.wall = { n: 3 + (n > 8 ? 1 : 0), side: base.ball[0] > 1 ? 1 : base.ball[0] < -1 ? -1 : pick(rng, [-1, 1]) };
  let twist = null;
  if (n >= 5) {
    const options = penalty
      ? ['polpetta', 'bersaglio', 'porta piccola', 'balla']
      : ['vento', 'salto', 'barriera mobile', 'vento'];
    twist = pick(rng, options);
    if (twist === 'polpetta') base.obstacles = [polpetta(4.5, 3.4, 0)];
    if (twist === 'bersaglio') base.targets = [{ x: 0, y: 1.2, r: 0.5, amp: 2.5, period: 4 }];
    if (twist === 'porta piccola') base.goalScale = 0.8;
    if (twist === 'balla') base.keeper = [base.keeper[0], { sway: 1.2, period: 2.2 }];
    if (twist === 'vento') base.wind = pick(rng, [-1, 1]) * (4 + Math.round(rng() * 4));
    if (twist === 'salto') base.wall.jump = 0.45;
    if (twist === 'barriera mobile') { base.wall.sway = 1; base.wall.period = 3; }
  }
  return { cfg: buildShot(base), twist };
}

export const TWIST_TEXT = {
  polpetta: 'Occhio alla polpetta', bersaglio: 'Bersaglio mobile: 100 punti in più', 'porta piccola': 'Porta ristretta in lavatrice',
  balla: 'Il portiere balla', vento: 'Si alza il vento', salto: 'La barriera salta', 'barriera mobile': 'La barriera passeggia',
};

// ---------- Sfida ai rigori ----------

export const RIVALS = [
  { id: 'dopolavoro', name: 'Dopolavoro FC', scene: 'porto', hint: 1.3, accuracy: 0.75, power: [0.35, 0.6], keeper: [0, {}], hat: 'paglia', text: 'Tirano piano e si vede dove.' },
  { id: 'condominio', name: 'Real Condominio', scene: 'corso', hint: 1.0, accuracy: 0.85, power: [0.45, 0.75], keeper: [0.35, {}], hat: 'cilindro', text: 'Litigano, ma segnano.' },
  { id: 'zanzara', name: 'Atletico Zanzara', scene: 'cucina', hint: 0.75, accuracy: 0.92, power: [0.55, 0.85], keeper: [0.7, {}], hat: 'corona', text: 'Pungono da qualunque distanza.' },
];

// ---------- Premi estetici ----------

export const REWARDS = [
  { id: 'classico', kind: 'pallone', name: 'Pallone di carta', need: 'Sempre tuo', test: () => true },
  { id: 'anguria', kind: 'pallone', name: 'Pallone anguria', need: 'Attacca 3 figurine', test: (s) => s.got >= 3 },
  { id: 'discoteca', kind: 'pallone', name: 'Pallone discoteca', need: 'Attacca 6 figurine', test: (s) => s.got >= 6 },
  { id: 'pianeta', kind: 'pallone', name: 'Pallone pianeta', need: 'Attacca 9 figurine', test: (s) => s.got >= 9 },
  { id: 'oro', kind: 'pallone', name: 'Pallone d’oro', need: 'Completa l’album', test: (s) => s.got >= 12 },
  { id: 'fuoco', kind: 'scia', name: 'Scia di fuoco', need: 'Segna 15 gol in una serie infinita', test: (s) => s.bestStreakGoals >= 15 },
  { id: 'ciabatte', kind: 'guanti', name: 'Guanti-ciabatta', need: 'Batti l’Atletico Zanzara', test: (s) => s.beaten.includes('zanzara') },
];
