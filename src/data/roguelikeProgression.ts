export type PatronId = 'log' | 'mantis' | 'elf';

export type BoonSlot = 'slash' | 'cast' | 'dash' | 'ego' | 'passive';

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
    tag: 'BALANCED · 3-HIT CLEAVE',
    accent: '#00e5ff',
    unlockCost: 0,
    summary: 'Balanced 3-hit energy glaive. Swift dual slashes into a heavy lunging crescent finisher.',
    comboSpeedMult: 1.0,
    damageMult: 1.0,
    reachMult: 1.0,
    thresholdMult: 1.0,
    finisherMult: 1.75,
  },
  {
    id: 'daggers',
    name: 'SYNAPSE TWIN-DAGGERS',
    tag: 'RAPID · SURGE ENGINE',
    accent: '#c6ff00',
    unlockCost: 0,
    summary: 'Blistering twin plasma blades. Faster strikes and +35% faster Threshold Surge buildup at closer range.',
    comboSpeedMult: 1.38,
    damageMult: 0.76,
    reachMult: 0.82,
    thresholdMult: 1.35,
    finisherMult: 1.55,
  },
  {
    id: 'scythe',
    name: 'REFRACTION SCYTHE',
    tag: 'HEAVY · WIDE SWEEP',
    accent: '#ff168a',
    unlockCost: 40,
    summary: 'Massive long-reach Hyperspace scythe. Slower swings with huge sweeping arcs and devastating 2.1× finishers.',
    comboSpeedMult: 0.76,
    damageMult: 1.38,
    reachMult: 1.38,
    thresholdMult: 1.15,
    finisherMult: 2.1,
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
  thresholdGainMult: number;     // Scales how fast attacks charge Threshold Surge (base 1.0)
  thresholdDecayMult: number;    // Scales how fast Threshold cools down when spacing out (base 1.0)
  deathDefiance: number;
  egoDamage: number;             // Base Ego Death shockwave damage (base 145)
  egoRadius: number;             // Base Ego Death shockwave radius (base 340)
  egoHeal: number;               // Heal on Ego Death (base 0)
  egoRefundPct: number;          // Threshold refunded if Ego Death hits 3+ foes (base 0)
  slashDamageMult: number;
  slashArcBonus: number;
  slashThresholdBonus: number;   // Extra Threshold % per slash hit
  slashBreakthroughWave: boolean;// Slashes during Breakthrough fire a piercing shockwave
  crossingCritMult: number;      // Crit multiplier during Crossing/Breakthrough (base 1.0)
  castBurstCount: number;
  castPierce: number;
  mirrorExtraRays: number;
  mirrorDamageMult: number;
  castFractalOrbs: boolean;
  dashTrailDamage: number;
  dashIFrameBonus: number;
  dashPerfectSlowMo: boolean;
  dashBlinkGap: boolean;
  breakthroughShards: number;    // Homing shards launched when entering Breakthrough (75%)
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
    summary: 'Widens your Prism Blade sweep and surges extra Threshold on every slash hit.',
    rankDetails: [
      '+22% Slash arc width & +3% Threshold Surge per hit.',
      '+38% Slash arc width & +5% Threshold Surge per hit.',
      '+56% Slash arc width & +8% Threshold Surge per hit.',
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
    slot: 'ego',
    accent: '#00e5ff',
    maxRank: 3,
    summary: 'Ego Death shockwaves restore integrity and chill surviving foes in clinical stasis.',
    rankDetails: [
      'Ego Death heals +14 HP & slows surviving foes.',
      'Ego Death heals +24 HP & deeply slows surviving foes.',
      'Ego Death heals +36 HP & locks surviving foes in stasis.',
    ],
  },

  // =========================================================================
  // MANTIS SURGEONS (Emerald-White)
  // =========================================================================
  {
    id: 'ego_cascade',
    name: 'EGO CASCADE',
    patron: 'mantis',
    slot: 'ego',
    accent: '#34f5a8',
    maxRank: 3,
    summary: 'Supercharges Ego Death damage and radius while refunding Threshold on multi-hits.',
    rankDetails: [
      '+45 Ego Death DMG, +60px radius & 20% Threshold refund on 3+ hits.',
      '+95 Ego Death DMG, +110px radius & 35% Threshold refund on 3+ hits.',
      '+155 Ego Death DMG, +170px radius & 50% Threshold refund on 3+ hits.',
    ],
  },
  {
    id: 'surgical_excision',
    name: 'SURGICAL EXCISION',
    patron: 'mantis',
    slot: 'slash',
    accent: '#e8fff6',
    maxRank: 3,
    summary: 'Delivers massive critical multipliers during THE CROSSING and BREAKTHROUGH.',
    rankDetails: [
      '1.45x Slash crit multiplier during Crossing & Breakthrough.',
      '1.80x Slash crit multiplier during Crossing & Breakthrough.',
      '2.25x Slash crit multiplier during Crossing & Breakthrough.',
    ],
  },
  {
    id: 'mantis_calm',
    name: 'MANTIS CALM',
    patron: 'mantis',
    slot: 'passive',
    accent: '#34f5a8',
    maxRank: 3,
    summary: 'Accelerates Threshold cool-down when spacing out attacks and sharpens base Slash damage.',
    rankDetails: [
      '+25% Threshold cool-down control & +15% base Slash damage.',
      '+50% Threshold cool-down control & +30% base Slash damage.',
      '+80% Threshold cool-down control & +48% base Slash damage.',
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
    summary: 'Perfect-dashing through enemy fire triggers slow-mo and surges +20% Threshold.',
    rankDetails: [
      'Bullet-dash slow-mo, +20% Threshold surge & +0.06s i-frames.',
      'Bullet-dash slow-mo, +20% Threshold surge & +0.12s i-frames.',
      'Bullet-dash slow-mo, +20% Threshold surge & +0.18s i-frames.',
    ],
  },

  // =========================================================================
  // MACHINE ELVES (Magenta-Gold)
  // =========================================================================
  {
    id: 'breakthrough_nova',
    name: 'BREAKTHROUGH NOVA',
    patron: 'elf',
    slot: 'ego',
    accent: '#ff168a',
    maxRank: 3,
    summary: 'Crossing 75% into BREAKTHROUGH launches homing geometric shards and amplifies Ego Death.',
    rankDetails: [
      'Breakthrough fires 3 homing shards & +35 Ego Death DMG.',
      'Breakthrough fires 5 homing shards & +65 Ego Death DMG.',
      'Breakthrough fires 7 homing shards & +100 Ego Death DMG.',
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
    summary: 'Extends dash into a phase-blink across abyss chasms with an arrival shock-ring.',
    rankDetails: [
      'Blink across abyss chasms, arrival shock-ring & +0.05s i-frames.',
      'Blink across abyss chasms, wider shock-ring & +0.10s i-frames.',
      'Blink across abyss chasms, amplified shock-ring & +0.16s i-frames.',
    ],
  },
  {
    id: 'fold_cleave',
    name: 'FOLD CLEAVE',
    patron: 'elf',
    slot: 'slash',
    accent: '#ffd447',
    maxRank: 3,
    summary: 'Slashes during BREAKTHROUGH hurl a piercing magenta crescent shockwave.',
    rankDetails: [
      'Breakthrough slashes fire a piercing magenta crescent wave.',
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
    summary: 'Sync and Breakthrough states scale all weapon damage and boost Trace harvests.',
    rankDetails: [
      '+22% Sync/Breakthrough damage scaling & +20% Trace drops.',
      '+42% Sync/Breakthrough damage scaling & +42% Trace drops.',
      '+66% Sync/Breakthrough damage scaling & +70% Trace drops.',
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
    desc: '+15% Threshold Surge charge rate & sharper cooldown control per rank.',
    maxRank: 4,
    costs: [30, 60, 105, 160],
    accent: '#c6ff00',
  },
  {
    id: 'second_threshold',
    name: 'SECOND THRESHOLD',
    desc: '1x Death Defiance per run — erupt in an emergency Ego Death shockwave at 1 HP.',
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
    desc: '+25% Ego Death shockwave damage & Prism Mirror beam power per rank.',
    maxRank: 4,
    costs: [30, 65, 110, 165],
    accent: '#34f5a8',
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

  const egoCascade = getRank(build, 'ego_cascade');
  const surgicalExcision = getRank(build, 'surgical_excision');
  const mantisCalm = getRank(build, 'mantis_calm');
  const opticalRefract = getRank(build, 'optical_refract');
  const temporalSuture = getRank(build, 'temporal_suture');

  const breakthroughNova = getRank(build, 'breakthrough_nova');
  const jesterSplit = getRank(build, 'jester_split');
  const voidStep = getRank(build, 'void_step');
  const foldCleave = getRank(build, 'fold_cleave');
  const syncCascade = getRank(build, 'sync_cascade');

  const maxHp = 75 + cortexRank * 12;
  const thresholdGainMult = Number((1.0 + tempoRank * 0.15).toFixed(3));
  const thresholdDecayMult = Number(
    (1.0 + tempoRank * 0.12 + [0, 0.25, 0.5, 0.8][mantisCalm]).toFixed(3)
  );
  const deathDefiance = secondThresholdRank >= 1 ? 1 : 0;

  const egoDamage = Math.round(
    (145 + [0, 45, 95, 155][egoCascade] + [0, 35, 65, 100][breakthroughNova]) *
      (1 + fractureRank * 0.25)
  );
  const egoRadius = 340 + [0, 60, 110, 170][egoCascade];
  const egoHeal = [0, 14, 24, 36][lucidAnchor];
  const egoRefundPct = [0, 20, 35, 50][egoCascade];

  const slashDamageMult = Number(
    (1.0 + [0, 0.15, 0.3, 0.48][mantisCalm] + [0, 0, 0.15, 0.32][foldCleave]).toFixed(3)
  );
  const slashArcBonus = [0, 0.22, 0.38, 0.56][synapticEdge];
  const slashThresholdBonus = [0, 3, 5, 8][synapticEdge];
  const slashBreakthroughWave = foldCleave > 0;
  const crossingCritMult = [1.0, 1.45, 1.8, 2.25][surgicalExcision];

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
    (
      [0, 0.08, 0.16, 0.24][cortisolDash] +
      [0, 0.06, 0.12, 0.18][temporalSuture] +
      [0, 0.05, 0.1, 0.16][voidStep]
    ).toFixed(3)
  );
  const dashPerfectSlowMo = temporalSuture > 0;
  const dashBlinkGap = voidStep > 0;

  const breakthroughShards = [0, 3, 5, 7][breakthroughNova];
  const waveClearHeal = [0, 8, 14, 22][serotoninSurge];

  const syncDamageScale = Number(
    ([0, 0.1, 0.2, 0.32][serotoninSurge] + [0, 0.22, 0.42, 0.66][syncCascade]).toFixed(3)
  );
  const traceDropMult = Number(
    (1.0 + [0, 0.2, 0.42, 0.7][syncCascade]).toFixed(3)
  );

  const weapon = getWeaponById(meta?.selectedWeapon ?? 'blade');

  return {
    weapon,
    maxHp,
    thresholdGainMult,
    thresholdDecayMult,
    deathDefiance,
    egoDamage,
    egoRadius,
    egoHeal,
    egoRefundPct,
    slashDamageMult,
    slashArcBonus,
    slashThresholdBonus,
    slashBreakthroughWave,
    crossingCritMult,
    castBurstCount,
    castPierce,
    mirrorExtraRays,
    mirrorDamageMult,
    castFractalOrbs,
    dashTrailDamage,
    dashIFrameBonus,
    dashPerfectSlowMo,
    dashBlinkGap,
    breakthroughShards,
    waveClearHeal,
    syncDamageScale,
    traceDropMult,
  };
}
