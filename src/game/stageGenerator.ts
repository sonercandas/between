export type Frequency = 'lucid' | 'hyperspace';
export type PlatformKind = 'solid' | 'lucid_bridge' | 'hyper_bridge';
export type StageArchetype =
  | 'twin_islands'
  | 'ring_coliseum'
  | 'forked_terraces'
  | 'mirror_crucible'
  | 'boss_sanctuary';

export interface PlatformRect {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: PlatformKind;
  label?: string;
}

export interface PrismMirror {
  id: string;
  x: number;
  y: number;
  r: number;
  angle: number;
  pulse: number;
}

export interface CoverPillar {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
}

export interface ResonanceZone {
  id: string;
  x: number;
  y: number;
  r: number;
  freq: Frequency;
}

export interface EnemySpawnPoint {
  x: number;
  y: number;
  preferredFreq?: Frequency;
}

export interface ResonantCanister {
  id: string;
  x: number;
  y: number;
  r: number;
  hp: number;
  maxHp: number;
  fuseTimer: number;
  detonated: boolean;
  kind: 'volatile' | 'cryo';
}

export interface StageLayout {
  seed: number;
  archetype: StageArchetype;
  name: string;
  subtitle: string;
  worldW: number;
  worldH: number;
  platforms: PlatformRect[];
  mirrors: PrismMirror[];
  pillars: CoverPillar[];
  zones: ResonanceZone[];
  canisters: ResonantCanister[];
  playerSpawn: { x: number; y: number };
  enemySpawns: EnemySpawnPoint[];
}

export const WORLD_W = 2200;
export const WORLD_H = 1350;

const NORMAL_ARCHETYPES: readonly StageArchetype[] = [
  'twin_islands',
  'ring_coliseum',
  'forked_terraces',
  'mirror_crucible',
];

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randRange(rng: () => number, min: number, max: number): number {
  return min + rng() * (max - min);
}

function randInt(rng: () => number, min: number, max: number): number {
  return Math.round(randRange(rng, min, max));
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function pickArchetype(chamberIndex: number, runSeed: number, isBoss: boolean): StageArchetype {
  if (isBoss) {
    return 'boss_sanctuary';
  }
  const order = [...NORMAL_ARCHETYPES];
  const orderRng = mulberry32((runSeed ^ 0x9e3779b9) >>> 0);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(orderRng() * (i + 1));
    const tmp = order[i];
    order[i] = order[j];
    order[j] = tmp;
  }
  const idx = ((chamberIndex % order.length) + order.length) % order.length;
  return order[idx];
}

function buildTwinIslands(seed: number, rng: () => number): Omit<StageLayout, 'canisters'> {
  const upperBridgeY = randInt(rng, 330, 365);
  const centerBridgeY = randInt(rng, 595, 625);
  const lowerBridgeY = randInt(rng, 855, 890);
  const outcropShiftW = randInt(rng, -24, 24);
  const outcropShiftE = randInt(rng, -24, 24);

  const platforms: PlatformRect[] = [
    { id: 'slab_west', x: 280, y: 285, w: 660, h: 780, kind: 'solid', label: 'COURTYARD-W' },
    { id: 'slab_east', x: 1260, y: 285, w: 660, h: 780, kind: 'solid', label: 'COURTYARD-E' },
    {
      id: 'outcrop_nw',
      x: 420 + outcropShiftW,
      y: 148,
      w: 360,
      h: 180,
      kind: 'solid',
      label: 'FLANK-NW',
    },
    {
      id: 'outcrop_sw',
      x: 420 - outcropShiftW,
      y: 1022,
      w: 360,
      h: 180,
      kind: 'solid',
      label: 'FLANK-SW',
    },
    {
      id: 'outcrop_ne',
      x: 1420 + outcropShiftE,
      y: 148,
      w: 360,
      h: 180,
      kind: 'solid',
      label: 'FLANK-NE',
    },
    {
      id: 'outcrop_se',
      x: 1420 - outcropShiftE,
      y: 1022,
      w: 360,
      h: 180,
      kind: 'solid',
      label: 'FLANK-SE',
    },
    {
      id: 'bridge_upper',
      x: 896,
      y: upperBridgeY,
      w: 408,
      h: 140,
      kind: 'lucid_bridge',
      label: 'CAUSEWAY-L1',
    },
    {
      id: 'bridge_center',
      x: 896,
      y: centerBridgeY,
      w: 408,
      h: 150,
      kind: 'hyper_bridge',
      label: 'CAUSEWAY-H2',
    },
    {
      id: 'bridge_lower',
      x: 896,
      y: lowerBridgeY,
      w: 408,
      h: 140,
      kind: 'lucid_bridge',
      label: 'CAUSEWAY-L3',
    },
  ];

  const mirrors: PrismMirror[] = [
    {
      id: 'mirror_nw',
      x: 755 + randInt(rng, -16, 16),
      y: 375 + randInt(rng, -14, 14),
      r: 26,
      angle: 0.44 + randRange(rng, -0.08, 0.08),
      pulse: 0,
    },
    {
      id: 'mirror_sw',
      x: 755 + randInt(rng, -16, 16),
      y: 975 + randInt(rng, -14, 14),
      r: 26,
      angle: -0.44 + randRange(rng, -0.08, 0.08),
      pulse: Math.PI * 0.35,
    },
    {
      id: 'mirror_ne',
      x: 1445 + randInt(rng, -16, 16),
      y: 375 + randInt(rng, -14, 14),
      r: 26,
      angle: 2.7 + randRange(rng, -0.08, 0.08),
      pulse: Math.PI * 0.7,
    },
    {
      id: 'mirror_se',
      x: 1445 + randInt(rng, -16, 16),
      y: 975 + randInt(rng, -14, 14),
      r: 26,
      angle: -2.7 + randRange(rng, -0.08, 0.08),
      pulse: Math.PI * 1.05,
    },
  ];

  const pillars: CoverPillar[] = [
    {
      id: 'pillar_w_n',
      x: 615 + randInt(rng, -16, 16),
      y: 470 + randInt(rng, -16, 16),
      w: 58,
      h: 58,
      hp: 110,
      maxHp: 110,
    },
    {
      id: 'pillar_w_s',
      x: 615 + randInt(rng, -16, 16),
      y: 822 + randInt(rng, -16, 16),
      w: 58,
      h: 58,
      hp: 110,
      maxHp: 110,
    },
    {
      id: 'pillar_w_back',
      x: 365 + randInt(rng, -14, 14),
      y: 646 + randInt(rng, -16, 16),
      w: 58,
      h: 58,
      hp: 110,
      maxHp: 110,
    },
    {
      id: 'pillar_e_n',
      x: 1525 + randInt(rng, -16, 16),
      y: 470 + randInt(rng, -16, 16),
      w: 58,
      h: 58,
      hp: 110,
      maxHp: 110,
    },
    {
      id: 'pillar_e_s',
      x: 1525 + randInt(rng, -16, 16),
      y: 822 + randInt(rng, -16, 16),
      w: 58,
      h: 58,
      hp: 110,
      maxHp: 110,
    },
    {
      id: 'pillar_e_back',
      x: 1775 + randInt(rng, -14, 14),
      y: 646 + randInt(rng, -16, 16),
      w: 58,
      h: 58,
      hp: 110,
      maxHp: 110,
    },
  ];

  const zones: ResonanceZone[] = [
    { id: 'zone_w', x: 420 + randInt(rng, -14, 14), y: 425, r: 90, freq: 'lucid' },
    { id: 'zone_e_n', x: 1690 + randInt(rng, -14, 14), y: 425, r: 92, freq: 'hyperspace' },
    { id: 'zone_e_s', x: 1690 + randInt(rng, -14, 14), y: 925, r: 92, freq: 'lucid' },
  ];

  return {
    seed,
    archetype: 'twin_islands',
    name: 'BIPOLAR PARALLAX',
    subtitle: 'DUAL CONTAINMENT COURTYARDS // TRIPLE CAUSEWAYS',
    worldW: WORLD_W,
    worldH: WORLD_H,
    platforms,
    mirrors,
    pillars,
    zones,
    playerSpawn: { x: 540, y: 675 },
    enemySpawns: [
      { x: 600 + outcropShiftW, y: 222, preferredFreq: 'lucid' },
      { x: 600 - outcropShiftW, y: 1128, preferredFreq: 'hyperspace' },
      { x: 840, y: 475, preferredFreq: 'lucid' },
      { x: 840, y: 875, preferredFreq: 'lucid' },
      { x: 1365, y: 505, preferredFreq: 'lucid' },
      { x: 1365, y: 675, preferredFreq: 'hyperspace' },
      { x: 1365, y: 845, preferredFreq: 'lucid' },
      { x: 1600 + outcropShiftE, y: 222, preferredFreq: 'hyperspace' },
      { x: 1730, y: 675, preferredFreq: 'hyperspace' },
      { x: 1600 - outcropShiftE, y: 1128, preferredFreq: 'lucid' },
    ],
  };
}

function buildRingColiseum(seed: number, rng: () => number): Omit<StageLayout, 'canisters'> {
  const horizBridgeY = randInt(rng, 595, 615);
  const vertBridgeX = randInt(rng, 1020, 1040);

  const platforms: PlatformRect[] = [
    { id: 'ring_n', x: 450, y: 170, w: 1300, h: 290, kind: 'solid', label: 'PROMENADE-N' },
    { id: 'ring_s', x: 450, y: 890, w: 1300, h: 290, kind: 'solid', label: 'PROMENADE-S' },
    { id: 'ring_w', x: 450, y: 240, w: 310, h: 870, kind: 'solid', label: 'PROMENADE-W' },
    { id: 'ring_e', x: 1440, y: 240, w: 310, h: 870, kind: 'solid', label: 'PROMENADE-E' },
    { id: 'ring_core', x: 990, y: 565, w: 220, h: 220, kind: 'solid', label: 'CORE-DAIS' },
    {
      id: 'bridge_cross_h',
      x: 716,
      y: horizBridgeY,
      w: 768,
      h: 144,
      kind: 'lucid_bridge',
      label: 'SPAN-L',
    },
    {
      id: 'bridge_cross_v',
      x: vertBridgeX,
      y: 416,
      w: 144,
      h: 518,
      kind: 'hyper_bridge',
      label: 'SPAN-H',
    },
  ];

  const mirrors: PrismMirror[] = [
    {
      id: 'mirror_nw',
      x: 545 + randInt(rng, -16, 16),
      y: 295 + randInt(rng, -14, 14),
      r: 26,
      angle: 0.78 + randRange(rng, -0.08, 0.08),
      pulse: 0,
    },
    {
      id: 'mirror_ne',
      x: 1655 + randInt(rng, -16, 16),
      y: 295 + randInt(rng, -14, 14),
      r: 26,
      angle: 2.35 + randRange(rng, -0.08, 0.08),
      pulse: Math.PI * 0.4,
    },
    {
      id: 'mirror_sw',
      x: 545 + randInt(rng, -16, 16),
      y: 1055 + randInt(rng, -14, 14),
      r: 26,
      angle: -0.78 + randRange(rng, -0.08, 0.08),
      pulse: Math.PI * 0.8,
    },
    {
      id: 'mirror_se',
      x: 1655 + randInt(rng, -16, 16),
      y: 1055 + randInt(rng, -14, 14),
      r: 26,
      angle: -2.35 + randRange(rng, -0.08, 0.08),
      pulse: Math.PI * 1.2,
    },
  ];

  const pillars: CoverPillar[] = [
    {
      id: 'pillar_n_w',
      x: 840 + randInt(rng, -16, 16),
      y: 285 + randInt(rng, -14, 14),
      w: 58,
      h: 58,
      hp: 110,
      maxHp: 110,
    },
    {
      id: 'pillar_n_e',
      x: 1300 + randInt(rng, -16, 16),
      y: 285 + randInt(rng, -14, 14),
      w: 58,
      h: 58,
      hp: 110,
      maxHp: 110,
    },
    {
      id: 'pillar_s_w',
      x: 840 + randInt(rng, -16, 16),
      y: 1005 + randInt(rng, -14, 14),
      w: 58,
      h: 58,
      hp: 110,
      maxHp: 110,
    },
    {
      id: 'pillar_s_e',
      x: 1300 + randInt(rng, -16, 16),
      y: 1005 + randInt(rng, -14, 14),
      w: 58,
      h: 58,
      hp: 110,
      maxHp: 110,
    },
    {
      id: 'pillar_w_n',
      x: 576 + randInt(rng, -14, 14),
      y: 495 + randInt(rng, -14, 14),
      w: 58,
      h: 58,
      hp: 110,
      maxHp: 110,
    },
    {
      id: 'pillar_e_s',
      x: 1566 + randInt(rng, -14, 14),
      y: 795 + randInt(rng, -14, 14),
      w: 58,
      h: 58,
      hp: 110,
      maxHp: 110,
    },
  ];

  const zones: ResonanceZone[] = [
    { id: 'zone_n', x: 1100 + randInt(rng, -24, 24), y: 310, r: 90, freq: 'lucid' },
    { id: 'zone_core', x: 1100, y: 675, r: 94, freq: 'hyperspace' },
    { id: 'zone_s', x: 1100 + randInt(rng, -24, 24), y: 1040, r: 90, freq: 'lucid' },
  ];

  return {
    seed,
    archetype: 'ring_coliseum',
    name: 'NULL APERTURE RING',
    subtitle: 'GRAND PROMENADE // CENTRAL VOID & CORE DAIS',
    worldW: WORLD_W,
    worldH: WORLD_H,
    platforms,
    mirrors,
    pillars,
    zones,
    playerSpawn: { x: 605, y: 675 },
    enemySpawns: [
      { x: 745, y: 315, preferredFreq: 'lucid' },
      { x: 1015, y: 315, preferredFreq: 'lucid' },
      { x: 1455, y: 315, preferredFreq: 'hyperspace' },
      { x: 1595, y: 505, preferredFreq: 'lucid' },
      { x: 1595, y: 675, preferredFreq: 'hyperspace' },
      { x: 1595, y: 905, preferredFreq: 'lucid' },
      { x: 1455, y: 1035, preferredFreq: 'hyperspace' },
      { x: 1015, y: 1035, preferredFreq: 'hyperspace' },
      { x: 745, y: 1035, preferredFreq: 'lucid' },
      { x: 1100, y: 675, preferredFreq: 'hyperspace' },
    ],
  };
}

function buildForkedTerraces(seed: number, rng: () => number): Omit<StageLayout, 'canisters'> {
  const upperBridgeY = randInt(rng, 385, 408);
  const lowerBridgeY = randInt(rng, 812, 835);
  const eastUpperY = randInt(rng, 385, 408);
  const eastLowerY = randInt(rng, 812, 835);
  const centerLinkX = randInt(rng, 975, 1055);

  const platforms: PlatformRect[] = [
    { id: 'terrace_w', x: 160, y: 365, w: 420, h: 620, kind: 'solid', label: 'COURTYARD-W' },
    { id: 'terrace_nc', x: 750, y: 160, w: 640, h: 400, kind: 'solid', label: 'TERRACE-NC' },
    { id: 'terrace_sc', x: 750, y: 790, w: 640, h: 400, kind: 'solid', label: 'TERRACE-SC' },
    { id: 'terrace_e', x: 1560, y: 365, w: 470, h: 620, kind: 'solid', label: 'SANCTUARY-E' },
    {
      id: 'bridge_w_nc',
      x: 534,
      y: upperBridgeY,
      w: 262,
      h: 140,
      kind: 'lucid_bridge',
      label: 'SPAN-WN',
    },
    {
      id: 'bridge_w_sc',
      x: 534,
      y: lowerBridgeY,
      w: 262,
      h: 140,
      kind: 'hyper_bridge',
      label: 'SPAN-WS',
    },
    {
      id: 'bridge_center_link',
      x: centerLinkX,
      y: 516,
      w: 144,
      h: 318,
      kind: 'lucid_bridge',
      label: 'TIE-C',
    },
    {
      id: 'bridge_nc_e',
      x: 1344,
      y: eastUpperY,
      w: 262,
      h: 140,
      kind: 'hyper_bridge',
      label: 'SPAN-NE',
    },
    {
      id: 'bridge_sc_e',
      x: 1344,
      y: eastLowerY,
      w: 262,
      h: 140,
      kind: 'lucid_bridge',
      label: 'SPAN-SE',
    },
  ];

  const mirrors: PrismMirror[] = [
    {
      id: 'mirror_w',
      x: 495 + randInt(rng, -14, 14),
      y: 675 + randInt(rng, -18, 18),
      r: 26,
      angle: 0.0 + randRange(rng, -0.08, 0.08),
      pulse: 0,
    },
    {
      id: 'mirror_nc',
      x: 860 + randInt(rng, -16, 16),
      y: 255 + randInt(rng, -14, 14),
      r: 26,
      angle: 0.78 + randRange(rng, -0.08, 0.08),
      pulse: Math.PI * 0.4,
    },
    {
      id: 'mirror_sc',
      x: 860 + randInt(rng, -16, 16),
      y: 1095 + randInt(rng, -14, 14),
      r: 26,
      angle: -0.78 + randRange(rng, -0.08, 0.08),
      pulse: Math.PI * 0.8,
    },
    {
      id: 'mirror_e',
      x: 1660 + randInt(rng, -14, 14),
      y: 675 + randInt(rng, -18, 18),
      r: 26,
      angle: Math.PI + randRange(rng, -0.08, 0.08),
      pulse: Math.PI * 1.2,
    },
  ];

  const pillars: CoverPillar[] = [
    {
      id: 'pillar_w_n',
      x: 405 + randInt(rng, -14, 14),
      y: 470 + randInt(rng, -16, 16),
      w: 58,
      h: 58,
      hp: 110,
      maxHp: 110,
    },
    {
      id: 'pillar_w_s',
      x: 405 + randInt(rng, -14, 14),
      y: 822 + randInt(rng, -16, 16),
      w: 58,
      h: 58,
      hp: 110,
      maxHp: 110,
    },
    {
      id: 'pillar_nc',
      x: 1045 + randInt(rng, -18, 18),
      y: 325 + randInt(rng, -16, 16),
      w: 58,
      h: 58,
      hp: 110,
      maxHp: 110,
    },
    {
      id: 'pillar_sc',
      x: 1045 + randInt(rng, -18, 18),
      y: 965 + randInt(rng, -16, 16),
      w: 58,
      h: 58,
      hp: 110,
      maxHp: 110,
    },
    {
      id: 'pillar_e',
      x: 1785 + randInt(rng, -16, 16),
      y: 646 + randInt(rng, -18, 18),
      w: 58,
      h: 58,
      hp: 110,
      maxHp: 110,
    },
  ];

  const zones: ResonanceZone[] = [
    { id: 'zone_nc', x: 1235 + randInt(rng, -16, 16), y: 295, r: 90, freq: 'lucid' },
    { id: 'zone_sc', x: 1235 + randInt(rng, -16, 16), y: 1055, r: 90, freq: 'hyperspace' },
    { id: 'zone_e', x: 1900, y: 675, r: 94, freq: 'lucid' },
  ];

  return {
    seed,
    archetype: 'forked_terraces',
    name: 'BIFURCATION DECK',
    subtitle: 'STEPPED FOUR-ISLAND CASCADE // GLOWING CAUSEWAYS',
    worldW: WORLD_W,
    worldH: WORLD_H,
    platforms,
    mirrors,
    pillars,
    zones,
    playerSpawn: { x: 340, y: 675 },
    enemySpawns: [
      { x: 865, y: 430, preferredFreq: 'lucid' },
      { x: 1090, y: 235, preferredFreq: 'hyperspace' },
      { x: 1295, y: 440, preferredFreq: 'lucid' },
      { x: 865, y: 920, preferredFreq: 'hyperspace' },
      { x: 1090, y: 1115, preferredFreq: 'lucid' },
      { x: 1295, y: 910, preferredFreq: 'hyperspace' },
      { x: 1680, y: 460, preferredFreq: 'lucid' },
      { x: 1680, y: 890, preferredFreq: 'hyperspace' },
      { x: 1930, y: 520, preferredFreq: 'lucid' },
      { x: 1930, y: 830, preferredFreq: 'hyperspace' },
    ],
  };
}

function buildMirrorCrucible(seed: number, rng: () => number): Omit<StageLayout, 'canisters'> {
  const spokeOffsetH = randInt(rng, -12, 12);
  const spokeOffsetV = randInt(rng, -14, 14);

  const platforms: PlatformRect[] = [
    { id: 'plaza_core', x: 830, y: 465, w: 540, h: 420, kind: 'solid', label: 'PLAZA-CORE' },
    { id: 'sat_w', x: 240, y: 545, w: 340, h: 260, kind: 'solid', label: 'NODE-W' },
    { id: 'sat_e', x: 1620, y: 545, w: 340, h: 260, kind: 'solid', label: 'NODE-E' },
    { id: 'sat_n', x: 930, y: 140, w: 340, h: 260, kind: 'solid', label: 'NODE-N' },
    { id: 'sat_s', x: 930, y: 950, w: 340, h: 260, kind: 'solid', label: 'NODE-S' },
    {
      id: 'spoke_w',
      x: 536,
      y: 603 + spokeOffsetH,
      w: 338,
      h: 144,
      kind: 'lucid_bridge',
      label: 'SPOKE-L1',
    },
    {
      id: 'spoke_e',
      x: 1326,
      y: 603 - spokeOffsetH,
      w: 338,
      h: 144,
      kind: 'lucid_bridge',
      label: 'SPOKE-L2',
    },
    {
      id: 'spoke_n',
      x: 1028 + spokeOffsetV,
      y: 360,
      w: 144,
      h: 145,
      kind: 'hyper_bridge',
      label: 'SPOKE-H1',
    },
    {
      id: 'spoke_s',
      x: 1028 - spokeOffsetV,
      y: 845,
      w: 144,
      h: 145,
      kind: 'hyper_bridge',
      label: 'SPOKE-H2',
    },
  ];

  const mirrors: PrismMirror[] = [
    {
      id: 'mirror_nw',
      x: 905 + randInt(rng, -12, 12),
      y: 535 + randInt(rng, -12, 12),
      r: 26,
      angle: 0.78 + randRange(rng, -0.08, 0.08),
      pulse: 0,
    },
    {
      id: 'mirror_ne',
      x: 1295 + randInt(rng, -12, 12),
      y: 535 + randInt(rng, -12, 12),
      r: 26,
      angle: 2.35 + randRange(rng, -0.08, 0.08),
      pulse: Math.PI * 0.4,
    },
    {
      id: 'mirror_sw',
      x: 905 + randInt(rng, -12, 12),
      y: 815 + randInt(rng, -12, 12),
      r: 26,
      angle: -0.78 + randRange(rng, -0.08, 0.08),
      pulse: Math.PI * 0.8,
    },
    {
      id: 'mirror_se',
      x: 1295 + randInt(rng, -12, 12),
      y: 815 + randInt(rng, -12, 12),
      r: 26,
      angle: -2.35 + randRange(rng, -0.08, 0.08),
      pulse: Math.PI * 1.2,
    },
  ];

  const pillars: CoverPillar[] = [
    {
      id: 'pillar_core_w',
      x: 945 + randInt(rng, -12, 12),
      y: 646 + randInt(rng, -14, 14),
      w: 58,
      h: 58,
      hp: 110,
      maxHp: 110,
    },
    {
      id: 'pillar_core_e',
      x: 1197 + randInt(rng, -12, 12),
      y: 646 + randInt(rng, -14, 14),
      w: 58,
      h: 58,
      hp: 110,
      maxHp: 110,
    },
    {
      id: 'pillar_n',
      x: 1071 + randInt(rng, -14, 14),
      y: 262 + randInt(rng, -12, 12),
      w: 58,
      h: 58,
      hp: 110,
      maxHp: 110,
    },
    {
      id: 'pillar_s',
      x: 1071 + randInt(rng, -14, 14),
      y: 1030 + randInt(rng, -12, 12),
      w: 58,
      h: 58,
      hp: 110,
      maxHp: 110,
    },
    {
      id: 'pillar_e',
      x: 1680 + randInt(rng, -12, 12),
      y: 646 + randInt(rng, -14, 14),
      w: 58,
      h: 58,
      hp: 110,
      maxHp: 110,
    },
  ];

  const zones: ResonanceZone[] = [
    { id: 'zone_core', x: 1100, y: 675, r: 96, freq: 'lucid' },
    { id: 'zone_n', x: 1100, y: 205, r: 86, freq: 'hyperspace' },
    { id: 'zone_e', x: 1865, y: 675, r: 88, freq: 'hyperspace' },
  ];

  return {
    seed,
    archetype: 'mirror_crucible',
    name: 'REFRACTION CRUCIBLE',
    subtitle: 'SANCTUARY PLAZA // FOUR CARDINAL CAUSEWAYS',
    worldW: WORLD_W,
    worldH: WORLD_H,
    platforms,
    mirrors,
    pillars,
    zones,
    playerSpawn: { x: 400, y: 675 },
    enemySpawns: [
      { x: 990, y: 565, preferredFreq: 'lucid' },
      { x: 1210, y: 565, preferredFreq: 'hyperspace' },
      { x: 1100, y: 675, preferredFreq: 'lucid' },
      { x: 990, y: 785, preferredFreq: 'hyperspace' },
      { x: 1210, y: 785, preferredFreq: 'lucid' },
      { x: 1005, y: 215, preferredFreq: 'hyperspace' },
      { x: 1195, y: 215, preferredFreq: 'lucid' },
      { x: 1005, y: 1135, preferredFreq: 'lucid' },
      { x: 1195, y: 1135, preferredFreq: 'hyperspace' },
      { x: 1845, y: 605, preferredFreq: 'lucid' },
      { x: 1845, y: 745, preferredFreq: 'hyperspace' },
    ],
  };
}

function buildBossSanctuary(seed: number, rng: () => number): Omit<StageLayout, 'canisters'> {
  const upperY = randInt(rng, 525, 545);
  const lowerY = randInt(rng, 845, 865);
  const overlookBridgeX = randInt(rng, 1015, 1035);

  const platforms: PlatformRect[] = [
    { id: 'dais_core', x: 710, y: 485, w: 780, h: 560, kind: 'solid', label: 'CORE-DAIS' },
    { id: 'wing_w', x: 170, y: 445, w: 360, h: 640, kind: 'solid', label: 'PRISM-WING-W' },
    { id: 'wing_e', x: 1670, y: 445, w: 360, h: 640, kind: 'solid', label: 'PRISM-WING-E' },
    { id: 'overlook_n', x: 880, y: 150, w: 440, h: 220, kind: 'solid', label: 'OVERLOOK-N' },
    {
      id: 'bridge_wl',
      x: 486,
      y: upperY,
      w: 268,
      h: 140,
      kind: 'lucid_bridge',
      label: 'CAUSEWAY-WL',
    },
    {
      id: 'bridge_wh',
      x: 486,
      y: lowerY,
      w: 268,
      h: 140,
      kind: 'hyper_bridge',
      label: 'CAUSEWAY-WH',
    },
    {
      id: 'bridge_eh',
      x: 1446,
      y: upperY,
      w: 268,
      h: 140,
      kind: 'hyper_bridge',
      label: 'CAUSEWAY-EH',
    },
    {
      id: 'bridge_el',
      x: 1446,
      y: lowerY,
      w: 268,
      h: 140,
      kind: 'lucid_bridge',
      label: 'CAUSEWAY-EL',
    },
    {
      id: 'bridge_overlook',
      x: overlookBridgeX,
      y: 330,
      w: 150,
      h: 195,
      kind: 'lucid_bridge',
      label: 'CAUSEWAY-N',
    },
  ];

  const mirrors: PrismMirror[] = [
    {
      id: 'mirror_wing_w',
      x: 345 + randInt(rng, -14, 14),
      y: 765 + randInt(rng, -16, 16),
      r: 28,
      angle: 0.0,
      pulse: 0,
    },
    {
      id: 'mirror_wing_e',
      x: 1855 + randInt(rng, -14, 14),
      y: 765 + randInt(rng, -16, 16),
      r: 28,
      angle: Math.PI,
      pulse: Math.PI * 0.5,
    },
    {
      id: 'mirror_dais_nw',
      x: 805 + randInt(rng, -12, 12),
      y: 575 + randInt(rng, -12, 12),
      r: 26,
      angle: 0.78 + randRange(rng, -0.06, 0.06),
      pulse: Math.PI,
    },
    {
      id: 'mirror_dais_ne',
      x: 1395 + randInt(rng, -12, 12),
      y: 575 + randInt(rng, -12, 12),
      r: 26,
      angle: 2.35 + randRange(rng, -0.06, 0.06),
      pulse: Math.PI * 1.5,
    },
  ];

  const pillars: CoverPillar[] = [
    {
      id: 'pillar_dais_nw',
      x: 895 + randInt(rng, -12, 12),
      y: 650 + randInt(rng, -12, 12),
      w: 58,
      h: 58,
      hp: 110,
      maxHp: 110,
    },
    {
      id: 'pillar_dais_ne',
      x: 1247 + randInt(rng, -12, 12),
      y: 650 + randInt(rng, -12, 12),
      w: 58,
      h: 58,
      hp: 110,
      maxHp: 110,
    },
    {
      id: 'pillar_dais_sw',
      x: 895 + randInt(rng, -12, 12),
      y: 830 + randInt(rng, -12, 12),
      w: 58,
      h: 58,
      hp: 110,
      maxHp: 110,
    },
    {
      id: 'pillar_dais_se',
      x: 1247 + randInt(rng, -12, 12),
      y: 830 + randInt(rng, -12, 12),
      w: 58,
      h: 58,
      hp: 110,
      maxHp: 110,
    },
    {
      id: 'pillar_wing_w',
      x: 410 + randInt(rng, -12, 12),
      y: 736 + randInt(rng, -14, 14),
      w: 58,
      h: 58,
      hp: 110,
      maxHp: 110,
    },
    {
      id: 'pillar_wing_e',
      x: 1732 + randInt(rng, -12, 12),
      y: 736 + randInt(rng, -14, 14),
      w: 58,
      h: 58,
      hp: 110,
      maxHp: 110,
    },
  ];

  const zones: ResonanceZone[] = [
    { id: 'zone_dais_c', x: 1100, y: 745, r: 95, freq: 'lucid' },
    { id: 'zone_overlook', x: 1100, y: 255, r: 88, freq: 'hyperspace' },
    { id: 'zone_wing_e', x: 1920, y: 765, r: 88, freq: 'lucid' },
  ];

  return {
    seed,
    archetype: 'boss_sanctuary',
    name: 'THE DEFAULT SANCTUARY',
    subtitle: 'CHAPTER I APEX // MONUMENTAL DUAL-PHASE CITADEL',
    worldW: WORLD_W,
    worldH: WORLD_H,
    platforms,
    mirrors,
    pillars,
    zones,
    playerSpawn: { x: 1100, y: 915 },
    enemySpawns: [
      { x: 960, y: 560, preferredFreq: 'lucid' },
      { x: 1240, y: 560, preferredFreq: 'hyperspace' },
      { x: 1390, y: 765, preferredFreq: 'lucid' },
      { x: 810, y: 765, preferredFreq: 'hyperspace' },
      { x: 980, y: 245, preferredFreq: 'lucid' },
      { x: 1220, y: 245, preferredFreq: 'hyperspace' },
      { x: 350, y: 595, preferredFreq: 'lucid' },
      { x: 350, y: 935, preferredFreq: 'hyperspace' },
      { x: 1850, y: 595, preferredFreq: 'hyperspace' },
      { x: 1850, y: 935, preferredFreq: 'lucid' },
    ],
  };
}

function populateResonantCanisters(
  layout: Omit<StageLayout, 'canisters'>,
  rng: () => number,
  isBoss: boolean
): ResonantCanister[] {
  const result: ResonantCanister[] = [];
  const solids = layout.platforms.filter((p) => p.kind === 'solid' && p.w >= 260 && p.h >= 240);
  if (solids.length === 0) return result;
  const targetCount = isBoss ? 4 : 3;
  const margin = 84;

  for (let attempt = 0; attempt < 48 && result.length < targetCount; attempt++) {
    const plat = solids[(attempt + Math.floor(rng() * solids.length)) % solids.length];
    const x = Math.round(randRange(rng, plat.x + margin, plat.x + plat.w - margin));
    const y = Math.round(randRange(rng, plat.y + margin, plat.y + plat.h - margin));
    if (Math.hypot(x - layout.playerSpawn.x, y - layout.playerSpawn.y) < 190) continue;
    let blocked = false;
    for (const m of layout.mirrors) {
      if (Math.hypot(x - m.x, y - m.y) < 95) { blocked = true; break; }
    }
    if (blocked) continue;
    for (const pil of layout.pillars) {
      if (Math.hypot(x - (pil.x + pil.w * 0.5), y - (pil.y + pil.h * 0.5)) < 95) { blocked = true; break; }
    }
    if (blocked) continue;
    for (const c of result) {
      if (Math.hypot(x - c.x, y - c.y) < 130) { blocked = true; break; }
    }
    if (blocked) continue;
    result.push({
      id: `can_${result.length + 1}`,
      x,
      y,
      r: 20,
      hp: 1,
      maxHp: 1,
      fuseTimer: 0,
      detonated: false,
      kind: result.length % 2 === 0 ? 'volatile' : 'cryo',
    });
  }
  return result;
}

function expandStageLayout(
  layout: Omit<StageLayout, 'canisters'>,
  scale = 1.32,
  rng: () => number,
  isBoss = false
): StageLayout {
  const worldW = Math.round(layout.worldW * scale);
  const worldH = Math.round(layout.worldH * scale);

  const platforms: PlatformRect[] = layout.platforms.map((p) => {
    let x = Math.round(p.x * scale);
    let y = Math.round(p.y * scale);
    let w = Math.round(p.w * scale);
    let h = Math.round(p.h * scale);

    // Extra widening on walkways/bridges so crossing between slabs feels generous, never cramped
    if (p.kind !== 'solid') {
      const extra = 38;
      if (w >= h) {
        y -= Math.round(extra * 0.5);
        h += extra;
      } else {
        x -= Math.round(extra * 0.5);
        w += extra;
      }
    }
    return { ...p, x, y, w, h };
  });

  const mirrors: PrismMirror[] = layout.mirrors.map((m) => ({
    ...m,
    x: Math.round(m.x * scale),
    y: Math.round(m.y * scale),
  }));

  // Keep pillars crisp 58x58 so expanding the arena gives noticeably more open fighting room!
  const pillars: CoverPillar[] = layout.pillars.map((pil) => ({
    ...pil,
    x: Math.round((pil.x + pil.w * 0.5) * scale - pil.w * 0.5),
    y: Math.round((pil.y + pil.h * 0.5) * scale - pil.h * 0.5),
  }));

  const zones: ResonanceZone[] = layout.zones.map((z) => ({
    ...z,
    x: Math.round(z.x * scale),
    y: Math.round(z.y * scale),
    r: Math.round(z.r * 1.15),
  }));

  const expandedBase: Omit<StageLayout, 'canisters'> = {
    ...layout,
    worldW,
    worldH,
    platforms,
    mirrors,
    pillars,
    zones,
    playerSpawn: {
      x: Math.round(layout.playerSpawn.x * scale),
      y: Math.round(layout.playerSpawn.y * scale),
    },
    enemySpawns: layout.enemySpawns.map((s) => ({
      ...s,
      x: Math.round(s.x * scale),
      y: Math.round(s.y * scale),
    })),
  };

  return {
    ...expandedBase,
    canisters: populateResonantCanisters(expandedBase, rng, isBoss),
  };
}

export function generateStage(chamberIndex: number, runSeed: number, isBoss: boolean): StageLayout {
  const stageSeed = (runSeed ^ Math.imul(chamberIndex + 1, 0x85ebca6b) ^ (isBoss ? 0xc2b2ae35 : 0)) >>> 0;
  const rng = mulberry32(stageSeed);
  const archetype = pickArchetype(chamberIndex, runSeed, isBoss);

  let layout: Omit<StageLayout, 'canisters'>;
  switch (archetype) {
    case 'twin_islands':
      layout = buildTwinIslands(stageSeed, rng);
      break;
    case 'ring_coliseum':
      layout = buildRingColiseum(stageSeed, rng);
      break;
    case 'forked_terraces':
      layout = buildForkedTerraces(stageSeed, rng);
      break;
    case 'mirror_crucible':
      layout = buildMirrorCrucible(stageSeed, rng);
      break;
    case 'boss_sanctuary':
      layout = buildBossSanctuary(stageSeed, rng);
      break;
  }
  return expandStageLayout(layout, 1.32, rng, isBoss);
}

export function isPlatformActive(_kind: PlatformKind, _freq: Frequency): boolean {
  return true;
}

function pointInRect(x: number, y: number, r: PlatformRect, pad = 0): boolean {
  return x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;
}

export function isPointSupported(
  layout: StageLayout,
  x: number,
  y: number,
  freq: Frequency,
  pad = 10,
): boolean {
  for (const platform of layout.platforms) {
    if (isPlatformActive(platform.kind, freq) && pointInRect(x, y, platform, pad)) {
      return true;
    }
  }
  return false;
}

export function isOnPhaseBridge(
  layout: StageLayout,
  x: number,
  y: number,
  freq: Frequency,
): boolean {
  let onBridge = false;
  for (const platform of layout.platforms) {
    if (platform.kind === 'solid') {
      if (pointInRect(x, y, platform, 0)) {
        return false;
      }
    } else if (isPlatformActive(platform.kind, freq) && pointInRect(x, y, platform, 0)) {
      onBridge = true;
    }
  }
  return onBridge;
}

export function findNearestSolidPoint(
  layout: StageLayout,
  x: number,
  y: number,
): { x: number; y: number } {
  const inset = 28;
  let bestX = clamp(x, 140, layout.worldW - 140);
  let bestY = clamp(y, 140, layout.worldH - 140);
  let bestDistSq = Number.POSITIVE_INFINITY;

  for (const platform of layout.platforms) {
    if (platform.kind !== 'solid') continue;
    const minX = platform.w > inset * 2 ? platform.x + inset : platform.x + platform.w * 0.5;
    const maxX = platform.w > inset * 2 ? platform.x + platform.w - inset : platform.x + platform.w * 0.5;
    const minY = platform.h > inset * 2 ? platform.y + inset : platform.y + platform.h * 0.5;
    const maxY = platform.h > inset * 2 ? platform.y + platform.h - inset : platform.y + platform.h * 0.5;

    const cx = clamp(x, minX, maxX);
    const cy = clamp(y, minY, maxY);
    const dx = cx - x;
    const dy = cy - y;
    const distSq = dx * dx + dy * dy;
    if (distSq < bestDistSq) {
      bestDistSq = distSq;
      bestX = cx;
      bestY = cy;
    }
  }

  return { x: bestX, y: bestY };
}
