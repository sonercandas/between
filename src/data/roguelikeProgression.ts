export type PatronId = 'log' | 'mantis' | 'elf';

export type BrainRegionId = 'motor' | 'visual' | 'limbic';

export type BoonSlot = 'slash' | 'cast' | 'dash' | 'ego' | 'passive';

export interface BrainRegionDef {
  id: BrainRegionId;
  name: string;
  shortName: string;
  focus: string;
  accent: string;
}

export const BRAIN_REGIONS: Record<BrainRegionId, BrainRegionDef> = {
  motor: {
    id: 'motor',
    name: 'MOTOR CORTEX',
    shortName: 'MOTOR',
    focus: 'SLASH & JUMP',
    accent: '#00e5ff',
  },
  visual: {
    id: 'visual',
    name: 'VISUAL CORTEX',
    shortName: 'VISUAL',
    focus: 'CAST & CRYSTALS',
    accent: '#ffd447',
  },
  limbic: {
    id: 'limbic',
    name: 'LIMBIC CORE',
    shortName: 'LIMBIC',
    focus: 'SURGE & EGO',
    accent: '#ff168a',
  },
};

export interface SynapseLinkDef {
  id: 'hand_eye' | 'vision' | 'adrenal' | 'coherence';
  name: string;
  regions: BrainRegionId[];
  desc: string;
  accent: string;
}

export const SYNAPSE_LINKS: SynapseLinkDef[] = [
  {
    id: 'hand_eye',
    name: 'HAND-EYE LINK',
    regions: ['motor', 'visual'],
    desc: '+15% Slash & Cast damage',
    accent: '#00e5ff',
  },
  {
    id: 'vision',
    name: 'VISION LINK',
    regions: ['visual', 'limbic'],
    desc: '+20% Crystal power & +15% Surge gain',
    accent: '#ffd447',
  },
  {
    id: 'adrenal',
    name: 'ADRENAL LINK',
    regions: ['motor', 'limbic'],
    desc: '-15% Dash cooldown & +12% Move speed',
    accent: '#ff168a',
  },
  {
    id: 'coherence',
    name: 'FULL COHERENCE',
    regions: ['motor', 'visual', 'limbic'],
    desc: '+20% all damage & +15 Max HP',
    accent: '#c6ff00',
  },
];

export interface BoonDef {
  id: string;
  name: string;
  patron: PatronId;
  region: BrainRegionId;
  slot: BoonSlot;
  accent: string;
  maxRank: number;
  summary: string;
  rankDetails: [string, string, string];
}

export interface RunBuild {
  boons: Record<string, number>;
  rerollsLeft: number;
  /** < 0 = Skeptic / Lucid, > 0 = Open / Hyperspace */
  alignment: number;
}

export type MetaUpgradeId =
  | 'cortex_stability'
  | 'synaptic_tempo'
  | 'second_threshold'
  | 'deep_recall'
  | 'fracture_mastery'
  | 'kinetic_edge'
  | 'aegis_breaker'
  | 'cellular_recovery'
  | 'phase_reflex'
  | 'trace_harvest'
  | 'ego_mending'
  | 'crystal_tuning';

export interface MetaUpgradeDef {
  id: MetaUpgradeId;
  name: string;
  desc: string;
  maxRank: number;
  costs: number[];
  accent: string;
}

export type WeaponId = 'blade' | 'daggers' | 'scythe';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  tag: string;
  accent: string;
  unlockCost: number;
  summary: string;
  comboSpeedMult: number;
  damageMult: number;
  reachMult: number;
  thresholdMult: number;
  finisherMult: number;
}

export const WEAPONS: WeaponDef[] = [
  {
    id: 'blade',
    name: 'PRISM BLADE',
    tag: 'PARRY · WAVE FINISHER',
    accent: '#00e5ff',
    unlockCost: 0,
    summary: 'Balanced 3-hit blade. Wide bullet-deflect arc and a piercing energy wave on hit 3.',
    comboSpeedMult: 1.0,
    damageMult: 1.0,
    reachMult: 1.0,
    thresholdMult: 1.0,
    finisherMult: 1.65,
  },
  {
    id: 'daggers',
    name: 'TWIN DAGGERS',
    tag: 'STEP-IN · MARK DETONATE',
    accent: '#c6ff00',
    unlockCost: 0,
    summary: 'Rapid lunging daggers that stack Marks on hit. Hit 3 or Dashing nearby detonates all Marks.',
    comboSpeedMult: 1.42,
    damageMult: 0.72,
    reachMult: 0.84,
    thresholdMult: 1.32,
    finisherMult: 1.45,
  },
  {
    id: 'scythe',
    name: 'VOID SCYTHE',
    tag: '240° PULL · 360° SLAM',
    accent: '#ff168a',
    unlockCost: 40,
    summary: 'Huge sweeping scythe that pulls foes inward on hits 1–2 and slams a 360° shockwave on hit 3.',
    comboSpeedMult: 0.74,
    damageMult: 1.36,
    reachMult: 1.38,
    thresholdMult: 1.15,
    finisherMult: 1.95,
  },
];

export function getWeaponById(id: WeaponId): WeaponDef {
  return WEAPONS.find((w) => w.id === id) ?? WEAPONS[0];
}

export interface MetaSave {
  traces: number;
  upgrades: Record<MetaUpgradeId, number>;
  runsPlayed: number;
  bestChamber: number;
  victories: number;
  totalEgoDeaths: number;
  selectedWeapon: WeaponId;
  unlockedWeapons: WeaponId[];
}

export interface CombatModifiers {
  weapon: WeaponDef;
  maxHp: number;
  moveSpeedMult: number;
  thresholdGainMult: number;
  thresholdDecayMult: number;
  deathDefiance: number;
  egoDamage: number;
  egoRadius: number;
  egoHeal: number;
  egoSlowDuration: number;
  egoRefundPct: number;
  slashDamageMult: number;
  slashArcBonus: number;
  slashThresholdBonus: number;
  slashBreakthroughWave: boolean;
  crossingCritMult: number;
  castBurstCount: number;
  castDamageMult: number;
  castPierce: number;
  crystalPrismRank: number;      // Mantis: Prism Split laser beams
  crystalNovaRank: number;       // Elves: AoE shock-ring pulse
  crystalSiphonRank: number;     // Log: Gravity pull + Cast charge refund
  mirrorExtraRays: number;
  mirrorDamageMult: number;
  castFractalOrbs: boolean;
  dashTrailDamage: number;
  dashIFrameBonus: number;
  dashCooldownMult: number;
  dashPerfectSlowMo: boolean;
  dashBlinkGap: boolean;
  armorShredMult: number;
  staggerBonusMult: number;
  breakthroughShards: number;
  waveClearHeal: number;
  syncDamageScale: number;
  traceDropMult: number;
  activeLinks: SynapseLinkDef[];
}

export const PATRON_META: Record<
  PatronId,
  { label: string; shortLabel: string; accent: string; secondary: string }
> = {
  log: {
    label: 'FIELD LOG',
    shortLabel: 'LOG',
    accent: '#00e5ff',
    secondary: '#c6ff00',
  },
  mantis: {
    label: 'MANTIS OBSERVERS',
    shortLabel: 'MANTIS',
    accent: '#34f5a8',
    secondary: '#f2fff9',
  },
  elf: {
    label: 'MACHINE ELVES',
    shortLabel: 'ELVES',
    accent: '#ff168a',
    secondary: '#ffd447',
  },
};

// 9 distinct, build-defining boons: 3 per Entity, 1 per Brain Region (Motor, Visual, Limbic)
export const BOON_CATALOG: BoonDef[] = [
  // =========================================================================
  // FIELD LOG (Cyan-Lime — Steady, Tempo, Survival)
  // =========================================================================
  {
    id: 'kinetic_sweep',
    name: 'STEADY SWEEP',
    patron: 'log',
    region: 'motor',
    slot: 'slash',
    accent: '#00e5ff',
    maxRank: 3,
    summary: 'Widens your melee swing, builds extra Surge per hit, and heals you after every wave.',
    rankDetails: [
      '+20% Slash reach, +3% Surge per hit & +8 HP per wave clear.',
      '+35% Slash reach, +5% Surge per hit & +14 HP per wave clear.',
      '+52% Slash reach, +8% Surge per hit & +22 HP per wave clear.',
    ],
  },
  {
    id: 'crystal_siphon',
    name: 'CRYSTAL SIPHON',
    patron: 'log',
    region: 'visual',
    slot: 'cast',
    accent: '#00e5ff',
    maxRank: 3,
    summary: 'Shooting a crystal creates a wide gravity vortex that vacuums enemies inward and crushes them.',
    rankDetails: [
      'Crystal hits vacuum foes in (285px) & deal 1.1x Cast DMG.',
      'Huge vortex (340px), 1.45x Cast DMG & +1 Cast pierce.',
      'Room-wide vortex (395px), 1.8x Cast DMG & +2 Cast pierce.',
    ],
  },
  {
    id: 'calm_reset',
    name: 'CALM RESET',
    patron: 'log',
    region: 'limbic',
    slot: 'ego',
    accent: '#c6ff00',
    maxRank: 3,
    summary: 'Ego Death heals you and slows every surviving enemy in the room.',
    rankDetails: [
      'Ego Death heals +14 HP & slows surviving foes for 2.2s.',
      'Ego Death heals +24 HP & slows surviving foes for 3.2s.',
      'Ego Death heals +36 HP & slows surviving foes for 4.2s.',
    ],
  },

  // =========================================================================
  // MANTIS OBSERVERS (Emerald-White — Precision, Lasers, Control)
  // =========================================================================
  {
    id: 'precision_cut',
    name: 'CLEAN CUT',
    patron: 'mantis',
    region: 'motor',
    slot: 'slash',
    accent: '#34f5a8',
    maxRank: 3,
    summary: 'Heavy crits during Crossing & Breakthrough, plus slow-mo when dodging through bullets.',
    rankDetails: [
      '1.38x crit multiplier in Crossing/Breakthrough & bullet-dodge slow-mo.',
      '1.68x crit multiplier, +0.08s Dash i-frames & bullet-dodge slow-mo.',
      '2.05x crit multiplier, +0.16s Dash i-frames & bullet-dodge slow-mo.',
    ],
  },
  {
    id: 'prism_split',
    name: 'PRISM SPLIT',
    patron: 'mantis',
    region: 'visual',
    slot: 'cast',
    accent: '#e8fff6',
    maxRank: 3,
    summary: 'Unlocks Prism Split: shooting a crystal refracts your Cast into homing laser beams.',
    rankDetails: [
      'Crystal hits split into 3 homing laser beams (1.15x Cast DMG).',
      'Crystal hits split into 4 laser beams (1.4x DMG) & +1 Cast pierce.',
      'Crystal hits split into 5 laser beams (1.7x DMG) & +2 Cast pierce.',
    ],
  },
  {
    id: 'ego_surge',
    name: 'SHOCKWAVE AMP',
    patron: 'mantis',
    region: 'limbic',
    slot: 'ego',
    accent: '#34f5a8',
    maxRank: 3,
    summary: 'Boosts Ego Death blast radius & damage, and refunds Surge when hitting 3+ enemies.',
    rankDetails: [
      '+25 Ego Death DMG, +55px radius & 20% Surge refund on 3+ hits.',
      '+55 Ego Death DMG, +105px radius & 35% Surge refund on 3+ hits.',
      '+90 Ego Death DMG, +160px radius & 50% Surge refund on 3+ hits.',
    ],
  },

  // =========================================================================
  // MACHINE ELVES (Magenta-Gold — Chaos, Fractals, Mobility)
  // =========================================================================
  {
    id: 'blink_step',
    name: 'FOLD STEP',
    patron: 'elf',
    region: 'motor',
    slot: 'dash',
    accent: '#ff168a',
    maxRank: 3,
    summary: 'Dash blinks gaps with a shock trail, and Breakthrough slashes fire a crescent wave.',
    rankDetails: [
      'Gap-blink Dash with 20 trail DPS & Breakthrough slashes fire a wave.',
      '32 trail DPS, +0.08s Dash i-frames & +15% all Slash damage.',
      '46 trail DPS, +0.16s Dash i-frames & +30% all Slash damage.',
    ],
  },
  {
    id: 'crystal_nova',
    name: 'CRYSTAL NOVA',
    patron: 'elf',
    region: 'visual',
    slot: 'cast',
    accent: '#ffd447',
    maxRank: 3,
    summary: 'Shooting a crystal triggers an exploding shock-ring, and Cast hits burst into mini-orbs.',
    rankDetails: [
      'Crystal hits detonate a 175px shock-ring (1.25x DMG) & Cast bursts into orbs.',
      '210px shock-ring (1.55x DMG), 2-bolt Cast burst & bouncing mini-orbs.',
      '245px shock-ring (1.9x DMG), 3-bolt Cast burst & bouncing mini-orbs.',
    ],
  },
  {
    id: 'breakthrough_shards',
    name: 'BREAKTHROUGH NOVA',
    patron: 'elf',
    region: 'limbic',
    slot: 'ego',
    accent: '#ff168a',
    maxRank: 3,
    summary: 'Hitting 75% Breakthrough launches homing shards and boosts Sync damage & Trace drops.',
    rankDetails: [
      'Breakthrough fires 3 homing shards, +20% Sync power & +20% Traces.',
      'Breakthrough fires 5 homing shards, +40% Sync power & +40% Traces.',
      'Breakthrough fires 7 homing shards, +62% Sync power & +65% Traces.',
    ],
  },
];

// 12 Sanctuary upgrades (6 clean rows of 2)
export const META_UPGRADES: MetaUpgradeDef[] = [
  {
    id: 'cortex_stability',
    name: 'MAX HEALTH',
    desc: '+15 Max HP per rank.',
    maxRank: 6,
    costs: [20, 40, 70, 110, 160, 220],
    accent: '#00e5ff',
  },
  {
    id: 'ego_mending',
    name: 'EGO MENDING',
    desc: 'Heal +8 HP every time you trigger Ego Death per rank.',
    maxRank: 5,
    costs: [25, 55, 95, 145, 200],
    accent: '#34f5a8',
  },
  {
    id: 'second_threshold',
    name: 'SECOND CHANCE',
    desc: '+1 Death Defiance per run — revive with an Ego Death blast at 1 HP.',
    maxRank: 3,
    costs: [60, 140, 240],
    accent: '#ff168a',
  },
  {
    id: 'cellular_recovery',
    name: 'WAVE RECOVERY',
    desc: 'Restore +6 HP after every cleared wave per rank.',
    maxRank: 5,
    costs: [25, 50, 85, 130, 185],
    accent: '#34f5a8',
  },
  {
    id: 'kinetic_edge',
    name: 'SHARPER EDGE',
    desc: '+12% base Slash & Cast damage per rank.',
    maxRank: 5,
    costs: [25, 55, 95, 145, 210],
    accent: '#ff5a36',
  },
  {
    id: 'aegis_breaker',
    name: 'ARMOR BREAKER',
    desc: '+25% Aegis armor shred & +15% bonus damage to staggered foes per rank.',
    maxRank: 4,
    costs: [30, 65, 115, 175],
    accent: '#ffd500',
  },
  {
    id: 'synaptic_tempo',
    name: 'SURGE TEMPO',
    desc: '+15% faster Surge buildup & smoother cooldown control per rank.',
    maxRank: 6,
    costs: [25, 50, 85, 130, 185, 250],
    accent: '#c6ff00',
  },
  {
    id: 'fracture_mastery',
    name: 'EGO POWER',
    desc: '+20% Ego Death shockwave damage per rank.',
    maxRank: 6,
    costs: [25, 55, 95, 145, 205, 275],
    accent: '#ff168a',
  },
  {
    id: 'crystal_tuning',
    name: 'CRYSTAL TUNING',
    desc: '+20% Crystal ricochet, Prism Split, Nova & Siphon damage per rank.',
    maxRank: 4,
    costs: [25, 55, 100, 155],
    accent: '#ffd447',
  },
  {
    id: 'phase_reflex',
    name: 'QUICK DASH',
    desc: '-10% Dash cooldown & +0.05s Dash invulnerability per rank.',
    maxRank: 4,
    costs: [30, 65, 110, 165],
    accent: '#00e5ff',
  },
  {
    id: 'deep_recall',
    name: 'EXTRA REROLLS',
    desc: '+1 Boon Reroll per run.',
    maxRank: 5,
    costs: [25, 55, 95, 145, 200],
    accent: '#ffd447',
  },
  {
    id: 'trace_harvest',
    name: 'TRACE HARVEST',
    desc: '+20% more Traces earned from enemies & chambers per rank.',
    maxRank: 5,
    costs: [20, 45, 80, 125, 180],
    accent: '#c6ff00',
  },
];

const META_STORAGE_KEY = 'between_meta_v2';

function isWeaponId(val: unknown): val is WeaponId {
  return val === 'blade' || val === 'daggers' || val === 'scythe';
}

export function createDefaultMetaSave(): MetaSave {
  return {
    traces: 0,
    upgrades: {
      cortex_stability: 0,
      synaptic_tempo: 0,
      second_threshold: 0,
      deep_recall: 0,
      fracture_mastery: 0,
      kinetic_edge: 0,
      aegis_breaker: 0,
      cellular_recovery: 0,
      phase_reflex: 0,
      trace_harvest: 0,
      ego_mending: 0,
      crystal_tuning: 0,
    },
    runsPlayed: 0,
    bestChamber: 0,
    victories: 0,
    totalEgoDeaths: 0,
    selectedWeapon: 'blade',
    unlockedWeapons: ['blade', 'daggers'],
  };
}

function clampInt(val: unknown, min: number, max: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, Math.floor(val)));
}

export function loadMetaSave(): MetaSave {
  const base = createDefaultMetaSave();
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return base;
    }
    const raw = window.localStorage.getItem(META_STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as (Partial<MetaSave> & { totalRealityDrops?: unknown }) | null;
    if (!parsed || typeof parsed !== 'object') return base;

    base.traces = clampInt(parsed.traces, 0, 9999999);
    base.runsPlayed = clampInt(parsed.runsPlayed, 0, 999999);
    base.bestChamber = clampInt(parsed.bestChamber, 0, 999);
    base.victories = clampInt(parsed.victories, 0, 999999);
    base.totalEgoDeaths = clampInt(
      parsed.totalEgoDeaths ?? parsed.totalRealityDrops,
      0,
      9999999
    );

    if (parsed.upgrades && typeof parsed.upgrades === 'object') {
      for (const def of META_UPGRADES) {
        base.upgrades[def.id] = clampInt(
          (parsed.upgrades as Record<string, unknown>)[def.id],
          0,
          def.maxRank
        );
      }
    }

    const unlockedSet = new Set<WeaponId>(['blade', 'daggers']);
    if (Array.isArray(parsed.unlockedWeapons)) {
      for (const entry of parsed.unlockedWeapons) {
        if (isWeaponId(entry)) {
          unlockedSet.add(entry);
        }
      }
    }
    base.unlockedWeapons = Array.from(unlockedSet);

    if (isWeaponId(parsed.selectedWeapon) && unlockedSet.has(parsed.selectedWeapon)) {
      base.selectedWeapon = parsed.selectedWeapon;
    } else {
      base.selectedWeapon = 'blade';
    }
  } catch {
    return base;
  }
  return base;
}

export function saveMetaSave(save: MetaSave): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(META_STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota / privacy mode errors safely
  }
}

export function createInitialRunBuild(meta: MetaSave): RunBuild {
  const rerolls = clampInt(meta?.upgrades?.deep_recall ?? 0, 0, 5);
  return {
    boons: {},
    rerollsLeft: rerolls,
    alignment: 0,
  };
}

export function getBoonById(id: string): BoonDef | undefined {
  return BOON_CATALOG.find((b) => b.id === id);
}

export function grantBoon(build: RunBuild, boonId: string): number {
  const def = getBoonById(boonId);
  if (!def) return 0;
  const current = clampInt(build.boons[boonId] ?? 0, 0, def.maxRank);
  const next = Math.min(def.maxRank, current + 1);
  build.boons[boonId] = next;
  return next;
}

export function getBrainRegionRanks(build: RunBuild): Record<BrainRegionId, number> {
  const counts: Record<BrainRegionId, number> = { motor: 0, visual: 0, limbic: 0 };
  for (const boon of BOON_CATALOG) {
    const r = build?.boons?.[boon.id] ?? 0;
    if (r > 0) counts[boon.region] += r;
  }
  return counts;
}

export function getActiveSynapseLinks(build: RunBuild): SynapseLinkDef[] {
  const ranks = getBrainRegionRanks(build);
  return SYNAPSE_LINKS.filter((link) => link.regions.every((reg) => ranks[reg] > 0));
}

export function rollBoonChoices(
  build: RunBuild,
  count = 3,
  patronBias?: PatronId
): BoonDef[] {
  const targetCount = Math.max(0, Math.floor(count));
  if (targetCount === 0) return [];

  const pool = BOON_CATALOG.filter((b) => (build.boons[b.id] ?? 0) < b.maxRank);
  if (pool.length <= targetCount) {
    return [...pool];
  }

  // Prefer offering 1 boon from each Brain Region when possible so the player chooses which part of the brain to upgrade!
  const remaining = [...pool];
  const picked: BoonDef[] = [];
  const regions: BrainRegionId[] = ['motor', 'visual', 'limbic'];

  if (patronBias) {
    const biasedPool = remaining.filter((b) => b.patron === patronBias);
    if (biasedPool.length > 0) {
      const chosen = biasedPool[Math.floor(Math.random() * biasedPool.length)];
      picked.push(chosen);
      const idx = remaining.indexOf(chosen);
      if (idx >= 0) remaining.splice(idx, 1);
    }
  }

  for (const reg of regions) {
    if (picked.length >= targetCount) break;
    if (picked.some((p) => p.region === reg)) continue;
    const regPool = remaining.filter((b) => b.region === reg);
    if (regPool.length === 0) continue;
    const weights = regPool.map((b) => (patronBias && b.patron === patronBias ? 2.6 : 1.0));
    const total = weights.reduce((a, w) => a + w, 0);
    let roll = Math.random() * total;
    let chosen = regPool[regPool.length - 1];
    for (let i = 0; i < regPool.length; i++) {
      roll -= weights[i];
      if (roll <= 0) {
        chosen = regPool[i];
        break;
      }
    }
    picked.push(chosen);
    const idx = remaining.indexOf(chosen);
    if (idx >= 0) remaining.splice(idx, 1);
  }

  while (picked.length < targetCount && remaining.length > 0) {
    const chosenIdx = Math.floor(Math.random() * remaining.length);
    picked.push(remaining[chosenIdx]);
    remaining.splice(chosenIdx, 1);
  }

  return picked;
}

function getRank(build: RunBuild, id: string): number {
  const def = getBoonById(id);
  const max = def ? def.maxRank : 3;
  return clampInt(build?.boons?.[id] ?? 0, 0, max);
}

export function computeCombatModifiers(build: RunBuild, meta: MetaSave): CombatModifiers {
  const cortexRank = clampInt(meta?.upgrades?.cortex_stability ?? 0, 0, 6);
  const tempoRank = clampInt(meta?.upgrades?.synaptic_tempo ?? 0, 0, 6);
  const secondThresholdRank = clampInt(meta?.upgrades?.second_threshold ?? 0, 0, 3);
  const fractureRank = clampInt(meta?.upgrades?.fracture_mastery ?? 0, 0, 6);
  const kineticRank = clampInt(meta?.upgrades?.kinetic_edge ?? 0, 0, 5);
  const aegisRank = clampInt(meta?.upgrades?.aegis_breaker ?? 0, 0, 4);
  const recoveryRank = clampInt(meta?.upgrades?.cellular_recovery ?? 0, 0, 5);
  const reflexRank = clampInt(meta?.upgrades?.phase_reflex ?? 0, 0, 4);
  const harvestRank = clampInt(meta?.upgrades?.trace_harvest ?? 0, 0, 5);
  const egoMendRank = clampInt(meta?.upgrades?.ego_mending ?? 0, 0, 5);
  const crystalTuneRank = clampInt(meta?.upgrades?.crystal_tuning ?? 0, 0, 4);

  // 9 Brain-Region Boons
  const kineticSweep = getRank(build, 'kinetic_sweep');
  const crystalSiphon = getRank(build, 'crystal_siphon');
  const calmReset = getRank(build, 'calm_reset');

  const precisionCut = getRank(build, 'precision_cut');
  const prismSplit = getRank(build, 'prism_split');
  const egoSurge = getRank(build, 'ego_surge');

  const blinkStep = getRank(build, 'blink_step');
  const crystalNova = getRank(build, 'crystal_nova');
  const breakthroughShardsRank = getRank(build, 'breakthrough_shards');

  // Active Synapse Links across Brain Regions
  const activeLinks = getActiveSynapseLinks(build);
  const hasHandEye = activeLinks.some((l) => l.id === 'hand_eye');
  const hasVision = activeLinks.some((l) => l.id === 'vision');
  const hasAdrenal = activeLinks.some((l) => l.id === 'adrenal');
  const hasCoherence = activeLinks.some((l) => l.id === 'coherence');

  const maxHp = 75 + cortexRank * 15 + (hasCoherence ? 15 : 0);
  const moveSpeedMult = Number((1.0 + (hasAdrenal ? 0.12 : 0)).toFixed(3));
  const thresholdGainMult = Number((1.0 + tempoRank * 0.15 + (hasVision ? 0.15 : 0)).toFixed(3));
  const thresholdDecayMult = Number((1.0 + tempoRank * 0.12).toFixed(3));
  const deathDefiance = secondThresholdRank;

  // Rebalanced Ego Death: impactful clear & momentum reset, never a boss one-shot
  const egoDamage = Math.round(
    (85 + [0, 25, 55, 90][egoSurge]) *
      (1 + fractureRank * 0.2 + (hasCoherence ? 0.2 : 0))
  );
  const egoRadius = 330 + [0, 55, 105, 160][egoSurge];
  const egoHeal = egoMendRank * 8 + [0, 14, 24, 36][calmReset];
  const egoSlowDuration = [0, 2.2, 3.2, 4.2][calmReset];
  const egoRefundPct = [0, 20, 35, 50][egoSurge];

  const slashDamageMult = Number(
    (
      1.0 +
      kineticRank * 0.12 +
      [0, 0, 0.15, 0.3][blinkStep] +
      (hasHandEye ? 0.15 : 0) +
      (hasCoherence ? 0.2 : 0)
    ).toFixed(3)
  );
  const slashArcBonus = [0, 14, 25, 38][kineticSweep];
  const slashThresholdBonus = [0, 3, 5, 8][kineticSweep];
  const slashBreakthroughWave = blinkStep > 0;
  const crossingCritMult = [1.0, 1.38, 1.68, 2.05][precisionCut];

  const castBurstCount = crystalNova >= 3 ? 3 : crystalNova >= 2 ? 2 : 1;
  const castDamageMult = Number(
    (
      1.0 +
      kineticRank * 0.12 +
      (hasHandEye ? 0.15 : 0) +
      (hasCoherence ? 0.2 : 0)
    ).toFixed(3)
  );
  const castPierce =
    (prismSplit > 1 ? prismSplit - 1 : 0) +
    (crystalSiphon > 1 ? crystalSiphon - 1 : 0);

  const mirrorExtraRays = prismSplit > 0 ? prismSplit - 1 : 0;
  const mirrorDamageMult = Number(
    (
      1.0 +
      crystalTuneRank * 0.2 +
      (hasVision ? 0.2 : 0) +
      [0, 0.15, 0.4, 0.7][prismSplit]
    ).toFixed(3)
  );
  const castFractalOrbs = crystalNova > 0;

  const dashTrailDamage = [0, 20, 32, 46][blinkStep];
  const dashIFrameBonus = Number(
    (
      reflexRank * 0.05 +
      [0, 0, 0.08, 0.16][precisionCut] +
      [0, 0, 0.08, 0.16][blinkStep]
    ).toFixed(3)
  );
  const dashCooldownMult = Number(
    Math.max(0.5, 1.0 - reflexRank * 0.1 - (hasAdrenal ? 0.15 : 0)).toFixed(3)
  );
  const dashPerfectSlowMo = precisionCut > 0;
  const dashBlinkGap = blinkStep > 0;

  const armorShredMult = Number((1.0 + aegisRank * 0.25).toFixed(3));
  const staggerBonusMult = Number((1.35 + aegisRank * 0.15).toFixed(3));

  const breakthroughShards = [0, 3, 5, 7][breakthroughShardsRank];
  const waveClearHeal = recoveryRank * 6 + [0, 8, 14, 22][kineticSweep];

  const syncDamageScale = Number([0, 0.2, 0.4, 0.62][breakthroughShardsRank].toFixed(3));
  const traceDropMult = Number(
    (1.0 + harvestRank * 0.2 + [0, 0.2, 0.4, 0.65][breakthroughShardsRank]).toFixed(3)
  );

  const weapon = getWeaponById(meta?.selectedWeapon ?? 'blade');

  return {
    weapon,
    maxHp,
    moveSpeedMult,
    thresholdGainMult,
    thresholdDecayMult,
    deathDefiance,
    egoDamage,
    egoRadius,
    egoHeal,
    egoSlowDuration,
    egoRefundPct,
    slashDamageMult,
    slashArcBonus,
    slashThresholdBonus,
    slashBreakthroughWave,
    crossingCritMult,
    castBurstCount,
    castDamageMult,
    castPierce,
    crystalPrismRank: prismSplit,
    crystalNovaRank: crystalNova,
    crystalSiphonRank: crystalSiphon,
    mirrorExtraRays,
    mirrorDamageMult,
    castFractalOrbs,
    dashTrailDamage,
    dashIFrameBonus,
    dashCooldownMult,
    dashPerfectSlowMo,
    dashBlinkGap,
    armorShredMult,
    staggerBonusMult,
    breakthroughShards,
    waveClearHeal,
    syncDamageScale,
    traceDropMult,
    activeLinks,
  };
}
