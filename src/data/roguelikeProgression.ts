export type PatronId = 'log' | 'mantis' | 'elf';

export type BoonSlot = 'slash' | 'cast' | 'dash' | 'flip' | 'passive';

export interface BoonDef {
  id: string;
  name: string;
  patron: PatronId;
  slot: BoonSlot;
  accent: string;
  maxRank: number;
  summary: string;
  rankDetails: [string, string, string];
}

export interface RunBuild {
  boons: Record<string, number>;
  rerollsLeft: number;
  /** < 0 = Chemistry / Lucid, > 0 = Contact / Hyperspace */
  alignment: number;
}

export type MetaUpgradeId =
  | 'cortex_stability'
  | 'synaptic_tempo'
  | 'second_threshold'
  | 'deep_recall'
  | 'fracture_mastery';

export interface MetaUpgradeDef {
  id: MetaUpgradeId;
  name: string;
  desc: string;
  maxRank: number;
  costs: number[];
  accent: string;
}

export interface MetaSave {
  traces: number;
  upgrades: Record<MetaUpgradeId, number>;
  runsPlayed: number;
  bestChamber: number;
  victories: number;
  totalRealityDrops: number;
}

export interface CombatModifiers {
  maxHp: number;
  flipCooldown: number;
  coyoteGrace: number;
  deathDefiance: number;
  slashDamageMult: number;
  slashArcBonus: number;
  slashAppliesTag: number;
  slashHyperWave: boolean;
  bridgeCritMult: number;
  castBurstCount: number;
  castPierce: number;
  mirrorExtraRays: number;
  mirrorDamageMult: number;
  castFractalOrbs: boolean;
  dashTrailDamage: number;
  dashIFrameBonus: number;
  dashPerfectSlowMo: boolean;
  dashHyperBlink: boolean;
  flipLucidShove: number;
  flipDetonateDamage: number;
  flipHyperShards: number;
  dropBlastDamage: number;
  dropHeal: number;
  waveClearHeal: number;
  syncDamageScale: number;
  traceDropMult: number;
}

export const PATRON_META: Record<
  PatronId,
  { label: string; shortLabel: string; accent: string; secondary: string }
> = {
  log: {
    label: 'THRESHOLD LOG',
    shortLabel: 'LOG',
    accent: '#00e5ff',
    secondary: '#c6ff00',
  },
  mantis: {
    label: 'MANTIS SURGEONS',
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

export const BOON_CATALOG: BoonDef[] = [
  // =========================================================================
  // THRESHOLD LOG (Cyan-Lime)
  // =========================================================================
  {
    id: 'synaptic_edge',
    name: 'SYNAPTIC EDGE',
    patron: 'log',
    slot: 'slash',
    accent: '#00e5ff',
    maxRank: 3,
    summary: 'Widens your Prism Blade sweep and brands foes with Lucid Tags on hit.',
    rankDetails: [
      '+22% Slash arc width & applies Rank I Lucid Tag.',
      '+38% Slash arc width & applies Rank II Lucid Tag.',
      '+56% Slash arc width & applies Rank III Lucid Tag.',
    ],
  },
  {
    id: 'cortisol_dash',
    name: 'CORTISOL DASH',
    patron: 'log',
    slot: 'dash',
    accent: '#c6ff00',
    maxRank: 3,
    summary: 'Leaves a crackling neuro-electric wake and extends dodge invulnerability.',
    rankDetails: [
      '18 trail DPS & +0.08s dash i-frames.',
      '30 trail DPS & +0.16s dash i-frames.',
      '45 trail DPS & +0.24s dash i-frames.',
    ],
  },
  {
    id: 'prism_lens',
    name: 'PRISM LENS',
    patron: 'log',
    slot: 'cast',
    accent: '#00e5ff',
    maxRank: 3,
    summary: 'Cast bolts pierce targets and split Prism Mirrors into extra beam rays.',
    rankDetails: [
      '+1 Cast pierce & +1 Prism Mirror split ray.',
      '+2 Cast pierce & +2 Prism Mirror split rays.',
      '+3 Cast pierce & +3 Prism Mirror split rays.',
    ],
  },
  {
    id: 'serotonin_surge',
    name: 'SEROTONIN SURGE',
    patron: 'log',
    slot: 'passive',
    accent: '#c6ff00',
    maxRank: 3,
    summary: 'Restores integrity on every wave clear while accelerating Sync buildup.',
    rankDetails: [
      '+8 HP per wave clear & +10% Sync power.',
      '+14 HP per wave clear & +20% Sync power.',
      '+22 HP per wave clear & +32% Sync power.',
    ],
  },
  {
    id: 'lucid_anchor',
    name: 'LUCID ANCHOR',
    patron: 'log',
    slot: 'flip',
    accent: '#00e5ff',
    maxRank: 3,
    summary: 'Flipping into Lucid unleashes a shockwave that shoves foes onto phase bridges.',
    rankDetails: [
      'Lucid Flip emits a 120-force bridge shove pulse.',
      'Lucid Flip emits a 175-force bridge shove pulse.',
      'Lucid Flip emits a 240-force bridge shove pulse.',
    ],
  },

  // =========================================================================
  // MANTIS SURGEONS (Emerald-White)
  // =========================================================================
  {
    id: 'phase_detonation',
    name: 'PHASE DETONATION',
    patron: 'mantis',
    slot: 'flip',
    accent: '#34f5a8',
    maxRank: 3,
    summary: 'Flipping planes ruptures every active Lucid Tag for heavy surgical burst damage.',
    rankDetails: [
      'Flip detonates Lucid Tags for 38 burst damage.',
      'Flip detonates Lucid Tags for 64 burst damage.',
      'Flip detonates Lucid Tags for 96 burst damage.',
    ],
  },
  {
    id: 'surgical_excision',
    name: 'SURGICAL EXCISION',
    patron: 'mantis',
    slot: 'slash',
    accent: '#e8fff6',
    maxRank: 3,
    summary: 'Delivers massive critical multipliers against Tagged foes or targets on phase bridges.',
    rankDetails: [
      '1.45x crit multiplier vs. bridge or Tagged targets.',
      '1.80x crit multiplier vs. bridge or Tagged targets.',
      '2.25x crit multiplier vs. bridge or Tagged targets.',
    ],
  },
  {
    id: 'gravity_scalpel',
    name: 'GRAVITY SCALPEL',
    patron: 'mantis',
    slot: 'flip',
    accent: '#34f5a8',
    maxRank: 3,
    summary: 'REALITY DROP!! kills rupture in an area shockwave and siphon integrity back to you.',
    rankDetails: [
      'Reality Drops blast for 40 DMG & heal +5 HP.',
      'Reality Drops blast for 68 DMG & heal +9 HP.',
      'Reality Drops blast for 102 DMG & heal +14 HP.',
    ],
  },
  {
    id: 'optical_refract',
    name: 'OPTICAL REFRACT',
    patron: 'mantis',
    slot: 'cast',
    accent: '#e8fff6',
    maxRank: 3,
    summary: 'Splits Cast into a 3-bolt clinical burst and sharpens Prism Mirror beam damage.',
    rankDetails: [
      '3-bolt Cast burst & +25% Prism Mirror damage.',
      '3-bolt Cast burst & +55% Prism Mirror damage.',
      '4-bolt Cast burst & +90% Prism Mirror damage.',
    ],
  },
  {
    id: 'temporal_suture',
    name: 'TEMPORAL SUTURE',
    patron: 'mantis',
    slot: 'dash',
    accent: '#34f5a8',
    maxRank: 3,
    summary: 'Dashing through live enemy fire triggers clinical slow-mo and resets Flip cooldown.',
    rankDetails: [
      'Bullet-dash slow-mo + Flip reset & +0.06s grace.',
      'Bullet-dash slow-mo + Flip reset & +0.12s grace.',
      'Bullet-dash slow-mo + Flip reset & +0.18s grace.',
    ],
  },

  // =========================================================================
  // MACHINE ELVES (Magenta-Gold)
  // =========================================================================
  {
    id: 'hyper_nova',
    name: 'HYPER NOVA',
    patron: 'elf',
    slot: 'flip',
    accent: '#ff168a',
    maxRank: 3,
    summary: 'Flipping to Hyperspace launches a volley of homing polyhedral shards.',
    rankDetails: [
      'Hyperspace Flip fires 3 homing geometric shards.',
      'Hyperspace Flip fires 5 homing geometric shards.',
      'Hyperspace Flip fires 7 homing geometric shards.',
    ],
  },
  {
    id: 'jester_split',
    name: 'JESTER SPLIT',
    patron: 'elf',
    slot: 'cast',
    accent: '#ffd447',
    maxRank: 3,
    summary: 'Cast impacts shatter into ricocheting fractal mini-orbs across the chamber.',
    rankDetails: [
      'Cast impacts burst into bouncing fractal mini-orbs.',
      'Fractal mini-orbs +1 pierce & sharper Mirror bounce.',
      'Fractal mini-orbs +2 pierce & amplified Mirror bounce.',
    ],
  },
  {
    id: 'void_step',
    name: 'VOID STEP',
    patron: 'elf',
    slot: 'dash',
    accent: '#ff168a',
    maxRank: 3,
    summary: 'Hyperspace dashes phase-blink cleanly across abyssal chasms without falling.',
    rankDetails: [
      'Hyperspace dash blinks over gaps & +0.05s i-frames.',
      'Hyperspace dash blinks over gaps & +0.10s i-frames.',
      'Hyperspace dash blinks over gaps & +0.16s i-frames.',
    ],
  },
  {
    id: 'fold_cleave',
    name: 'FOLD CLEAVE',
    patron: 'elf',
    slot: 'slash',
    accent: '#ffd447',
    maxRank: 3,
    summary: 'Hyperspace slashes hurl a piercing crescent wave across phase gaps.',
    rankDetails: [
      'Hyperspace slashes fire a piercing crescent wave.',
      'Crescent wave + +15% all Slash damage.',
      'Crescent wave + +32% all Slash damage.',
    ],
  },
  {
    id: 'sync_cascade',
    name: 'SYNC CASCADE',
    patron: 'elf',
    slot: 'passive',
    accent: '#ff168a',
    maxRank: 3,
    summary: 'Your Sync multiplier amplifies all weapon damage and boosts Trace harvests.',
    rankDetails: [
      '+22% Sync damage scaling & +20% Trace drops.',
      '+42% Sync damage scaling & +42% Trace drops.',
      '+66% Sync damage scaling & +70% Trace drops.',
    ],
  },
];

export const META_UPGRADES: MetaUpgradeDef[] = [
  {
    id: 'cortex_stability',
    name: 'CORTEX STABILITY',
    desc: '+15 Max Integrity per rank.',
    maxRank: 4,
    costs: [25, 50, 90, 140],
    accent: '#00e5ff',
  },
  {
    id: 'synaptic_tempo',
    name: 'SYNAPTIC TEMPO',
    desc: '-12% Flip cooldown & +0.14s bridge coyote grace per rank.',
    maxRank: 4,
    costs: [30, 60, 105, 160],
    accent: '#c6ff00',
  },
  {
    id: 'second_threshold',
    name: 'SECOND THRESHOLD',
    desc: '1x Death Defiance per run — shatter reality at 1 HP & auto-flip.',
    maxRank: 1,
    costs: [75],
    accent: '#ff168a',
  },
  {
    id: 'deep_recall',
    name: 'DEEP RECALL',
    desc: '+1 Boon Reroll per run.',
    maxRank: 3,
    costs: [35, 75, 130],
    accent: '#ffd447',
  },
  {
    id: 'fracture_mastery',
    name: 'FRACTURE MASTERY',
    desc: '+25% Reality Drop Trace bonus & Prism Mirror beam damage per rank.',
    maxRank: 4,
    costs: [30, 65, 110, 165],
    accent: '#34f5a8',
  },
];

const META_STORAGE_KEY = 'between_meta_v2';

export function createDefaultMetaSave(): MetaSave {
  return {
    traces: 0,
    upgrades: {
      cortex_stability: 0,
      synaptic_tempo: 0,
      second_threshold: 0,
      deep_recall: 0,
      fracture_mastery: 0,
    },
    runsPlayed: 0,
    bestChamber: 0,
    victories: 0,
    totalRealityDrops: 0,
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
    const parsed = JSON.parse(raw) as Partial<MetaSave> | null;
    if (!parsed || typeof parsed !== 'object') return base;

    base.traces = clampInt(parsed.traces, 0, 9999999);
    base.runsPlayed = clampInt(parsed.runsPlayed, 0, 999999);
    base.bestChamber = clampInt(parsed.bestChamber, 0, 999);
    base.victories = clampInt(parsed.victories, 0, 999999);
    base.totalRealityDrops = clampInt(parsed.totalRealityDrops, 0, 9999999);

    if (parsed.upgrades && typeof parsed.upgrades === 'object') {
      for (const def of META_UPGRADES) {
        base.upgrades[def.id] = clampInt(
          (parsed.upgrades as Record<string, unknown>)[def.id],
          0,
          def.maxRank
        );
      }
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
  const rerolls = clampInt(meta?.upgrades?.deep_recall ?? 0, 0, 3);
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

  const remaining = [...pool];
  const picked: BoonDef[] = [];

  // Guarantee at least one patron-aligned boon when patronBias is specified & available
  if (patronBias) {
    const biasedPool = remaining.filter((b) => b.patron === patronBias);
    if (biasedPool.length > 0) {
      const chosen = biasedPool[Math.floor(Math.random() * biasedPool.length)];
      picked.push(chosen);
      const idx = remaining.indexOf(chosen);
      if (idx >= 0) remaining.splice(idx, 1);
    }
  }

  while (picked.length < targetCount && remaining.length > 0) {
    const weights = remaining.map((b) => {
      if (patronBias && b.patron === patronBias) return 2.8;
      return 1.0;
    });
    const totalWeight = weights.reduce((acc, w) => acc + w, 0);
    let roll = Math.random() * totalWeight;
    let chosenIdx = remaining.length - 1;
    for (let i = 0; i < remaining.length; i++) {
      roll -= weights[i];
      if (roll <= 0) {
        chosenIdx = i;
        break;
      }
    }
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
  const cortexRank = clampInt(meta?.upgrades?.cortex_stability ?? 0, 0, 4);
  const tempoRank = clampInt(meta?.upgrades?.synaptic_tempo ?? 0, 0, 4);
  const secondThresholdRank = clampInt(meta?.upgrades?.second_threshold ?? 0, 0, 1);
  const fractureRank = clampInt(meta?.upgrades?.fracture_mastery ?? 0, 0, 4);

  const synapticEdge = getRank(build, 'synaptic_edge');
  const cortisolDash = getRank(build, 'cortisol_dash');
  const prismLens = getRank(build, 'prism_lens');
  const serotoninSurge = getRank(build, 'serotonin_surge');
  const lucidAnchor = getRank(build, 'lucid_anchor');

  const phaseDetonation = getRank(build, 'phase_detonation');
  const surgicalExcision = getRank(build, 'surgical_excision');
  const gravityScalpel = getRank(build, 'gravity_scalpel');
  const opticalRefract = getRank(build, 'optical_refract');
  const temporalSuture = getRank(build, 'temporal_suture');

  const hyperNova = getRank(build, 'hyper_nova');
  const jesterSplit = getRank(build, 'jester_split');
  const voidStep = getRank(build, 'void_step');
  const foldCleave = getRank(build, 'fold_cleave');
  const syncCascade = getRank(build, 'sync_cascade');

  const maxHp = 100 + cortexRank * 15;
  const flipCooldown = Number((1.15 * Math.max(0.4, 1 - 0.12 * tempoRank)).toFixed(3));
  const coyoteGrace = Number(
    (0.18 + tempoRank * 0.14 + temporalSuture * 0.06).toFixed(3)
  );
  const deathDefiance = secondThresholdRank >= 1 ? 1 : 0;

  const slashDamageMult = Number(
    (1.0 + [0, 0, 0.15, 0.32][foldCleave]).toFixed(3)
  );
  const slashArcBonus = [0, 0.22, 0.38, 0.56][synapticEdge];
  const slashAppliesTag = synapticEdge;
  const slashHyperWave = foldCleave > 0;
  const bridgeCritMult = [1.0, 1.45, 1.8, 2.25][surgicalExcision];

  const castBurstCount = opticalRefract === 0 ? 1 : opticalRefract < 3 ? 3 : 4;
  const castPierce = prismLens + (jesterSplit > 1 ? jesterSplit - 1 : 0);
  const mirrorExtraRays = prismLens;
  const mirrorDamageMult = Number(
    (
      1.0 +
      fractureRank * 0.25 +
      [0, 0.25, 0.55, 0.9][opticalRefract] +
      [0, 0, 0.15, 0.3][jesterSplit]
    ).toFixed(3)
  );
  const castFractalOrbs = jesterSplit > 0;

  const dashTrailDamage = [0, 18, 30, 45][cortisolDash];
  const dashIFrameBonus = Number(
    ([0, 0.08, 0.16, 0.24][cortisolDash] + [0, 0.05, 0.1, 0.16][voidStep]).toFixed(3)
  );
  const dashPerfectSlowMo = temporalSuture > 0;
  const dashHyperBlink = voidStep > 0;

  const flipLucidShove = [0, 120, 175, 240][lucidAnchor];
  const flipDetonateDamage = [0, 38, 64, 96][phaseDetonation];
  const flipHyperShards = [0, 3, 5, 7][hyperNova];

  const dropBlastDamage = [0, 40, 68, 102][gravityScalpel];
  const dropHeal = [0, 5, 9, 14][gravityScalpel];
  const waveClearHeal = [0, 8, 14, 22][serotoninSurge];

  const syncDamageScale = Number(
    ([0, 0.1, 0.2, 0.32][serotoninSurge] + [0, 0.22, 0.42, 0.66][syncCascade]).toFixed(3)
  );
  const traceDropMult = Number(
    (1.0 + fractureRank * 0.25 + [0, 0.2, 0.42, 0.7][syncCascade]).toFixed(3)
  );

  return {
    maxHp,
    flipCooldown,
    coyoteGrace,
    deathDefiance,
    slashDamageMult,
    slashArcBonus,
    slashAppliesTag,
    slashHyperWave,
    bridgeCritMult,
    castBurstCount,
    castPierce,
    mirrorExtraRays,
    mirrorDamageMult,
    castFractalOrbs,
    dashTrailDamage,
    dashIFrameBonus,
    dashPerfectSlowMo,
    dashHyperBlink,
    flipLucidShove,
    flipDetonateDamage,
    flipHyperShards,
    dropBlastDamage,
    dropHeal,
    waveClearHeal,
    syncDamageScale,
    traceDropMult,
  };
}
