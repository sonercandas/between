export type CompoundFamily = 'psychedelic' | 'dissociative' | 'stimulant' | 'empathogen';
export type PatronId = CompoundFamily | 'dmt';

export type OrganId = 'slash' | 'cast' | 'dash';
export const ORGAN_IDS: OrganId[] = ['slash', 'cast', 'dash'];
export const MAX_ORGAN_SLOTS = 3;
export const MAX_SET_SETTING_SLOTS = 5;

export interface ActionOrganDef {
  id: OrganId;
  name: string;
  shortName: string;
  actionLabel: string;
  accent: string;
  dmtTitle: string;
  dmtSummary: string;
}

export const ACTION_ORGANS: Record<OrganId, ActionOrganDef> = {
  slash: {
    id: 'slash',
    name: 'BLADE CORTEX',
    shortName: 'SLASH',
    actionLabel: 'MELEE COMBO & FINISHER',
    accent: '#00e5ff',
    dmtTitle: 'FOLDED GEOMETRY BLADE',
    dmtSummary: 'Warps melee reach & unleashes a radial geometric shard fan on every finisher.',
  },
  cast: {
    id: 'cast',
    name: 'PRISM CORTEX',
    shortName: 'CAST',
    actionLabel: 'CRYSTAL SIDEARM & CRYSTALS',
    accent: '#ffd447',
    dmtTitle: 'HYPER-PRISM RAILGUN',
    dmtSummary: 'Unlocks full multi-ray Prism Splits, piercing rails, and amplified crystal beams.',
  },
  dash: {
    id: 'dash',
    name: 'KINETIC CORTEX',
    shortName: 'DASH',
    actionLabel: 'EVASION & MOVEMENT',
    accent: '#ff2a9d',
    dmtTitle: 'HYPERSPACE BLINK',
    dmtSummary: 'Phase-blinks across gaps with long i-frames and triggers a Chromatic Nova on arrival.',
  },
};

export const PATRON_META: Record<
  PatronId,
  { label: string; shortLabel: string; symbol: string; accent: string; secondary: string }
> = {
  psychedelic: {
    label: 'PSYCHEDELIC',
    shortLabel: 'PSYCH',
    symbol: '◈',
    accent: '#ff2a9d',
    secondary: '#ffd447',
  },
  dissociative: {
    label: 'DISSOCIATIVE',
    shortLabel: 'DISSO',
    symbol: '◇',
    accent: '#00e5ff',
    secondary: '#e8fff6',
  },
  stimulant: {
    label: 'STIMULANT',
    shortLabel: 'STIM',
    symbol: '⚡',
    accent: '#c6ff00',
    secondary: '#ffffff',
  },
  empathogen: {
    label: 'EMPATHOGEN',
    shortLabel: 'EMPATH',
    symbol: '♥',
    accent: '#ff7a45',
    secondary: '#ffd2b8',
  },
  dmt: {
    label: 'DMT',
    shortLabel: 'DMT',
    symbol: '✦',
    accent: '#ffd54f',
    secondary: '#ff2a9d',
  },
};

export interface CompoundOrganEffectDef {
  family: CompoundFamily;
  organ: OrganId;
  name: string;
  summary: string;
  stackDetails: [string, string, string];
}

export const COMPOUND_EFFECTS: Record<OrganId, Record<CompoundFamily, CompoundOrganEffectDef>> = {
  slash: {
    psychedelic: {
      family: 'psychedelic',
      organ: 'slash',
      name: 'BLOOM · WIDE WAVE',
      summary: 'Psychedelic (Bloom): widens slash arc and fires a piercing psychic wave on hit 3.',
      stackDetails: [
        '+24px reach & finisher shoots a piercing wave',
        '+44px reach, +16% Slash dmg & wider wave',
        'OVERDOSE: +68px reach, +38% Slash dmg & twin waves',
      ],
    },
    dissociative: {
      family: 'dissociative',
      organ: 'slash',
      name: 'DETACH · ARMOR CRIT',
      summary: 'Dissociative (Detach): sharpens crit strikes and shreds enemy Aegis armor.',
      stackDetails: [
        '+32% crit dmg, +8% crit chance & +25% armor shred',
        '+62% crit dmg, +16% crit chance & +50% armor shred',
        'OVERDOSE: +105% crit dmg, +28% crit & +90% shred',
      ],
    },
    stimulant: {
      family: 'stimulant',
      organ: 'slash',
      name: 'RUSH · RAPID EDGE',
      summary: 'Stimulant (Rush): boosts slash damage, Surge buildup, and combat speed.',
      stackDetails: [
        '+16% Slash dmg & +3 Surge per hit',
        '+32% Slash dmg, +5 Surge & +10% move speed',
        'OVERDOSE: +56% Slash dmg, +9 Surge & +20% speed',
      ],
    },
    empathogen: {
      family: 'empathogen',
      organ: 'slash',
      name: 'BOND · HARMONIC DRAIN',
      summary: 'Empathogen (Bond): finisher Links nearby foes; hitting Linked foes drains HP & boosts dmg.',
      stackDetails: [
        'Finisher Links foes (165px, 5s); +2 HP per swing vs Linked',
        '+3 HP drain, +15% dmg vs Linked & +16% Slash dmg',
        'OVERDOSE: +5 HP drain, +30% vs Linked & +34% Slash dmg',
      ],
    },
  },
  cast: {
    psychedelic: {
      family: 'psychedelic',
      organ: 'cast',
      name: 'BLOOM · CRYSTAL NOVA',
      summary: 'Psychedelic (Bloom): crystals erupt in shock-rings & shots split fractal scatter orbs.',
      stackDetails: [
        'Crystals pulse a 190px shock-ring + fractal orbs',
        '250px shock-ring, +25% Crystal dmg & +1 pierce',
        'OVERDOSE: 330px shock-ring, +60% Crystal dmg & +2 pierce',
      ],
    },
    dissociative: {
      family: 'dissociative',
      organ: 'cast',
      name: 'DETACH · GRAVITY PIERCE',
      summary: 'Dissociative (Detach): crystals pull foes into a gravity well & bullets pierce.',
      stackDetails: [
        '280px crystal pull well & +1 Cast pierce',
        '340px crystal pull well, +2 pierce & +22% dmg',
        'OVERDOSE: 420px pull well, +3 pierce & +50% dmg',
      ],
    },
    stimulant: {
      family: 'stimulant',
      organ: 'cast',
      name: 'RUSH · RAPID CHAMBER',
      summary: 'Stimulant (Rush): turns your crystal gun into a rapid multi-round burst.',
      stackDetails: [
        '2-round rapid gun burst & +12% Cast dmg',
        '3-round rapid gun burst & +24% Cast dmg',
        'OVERDOSE: 4-round rapid gun burst & +46% Cast dmg',
      ],
    },
    empathogen: {
      family: 'empathogen',
      organ: 'cast',
      name: 'BOND · EMPATHY LINK',
      summary: 'Empathogen (Bond): Cast & Prisms tag hit + nearby foes — all Linked foes share damage!',
      stackDetails: [
        'Tags 190px (6s): 32% shared dmg + Empathy Prism (4 foes)',
        'Tags 250px (7.5s): 48% shared dmg + 18% Cast dmg (5 foes)',
        'OVERDOSE: 320px (9s): 68% shared dmg + 38% Cast dmg (6 foes)',
      ],
    },
  },
  dash: {
    psychedelic: {
      family: 'psychedelic',
      organ: 'dash',
      name: 'BLOOM · WAKE TRAIL',
      summary: 'Psychedelic (Bloom): leaves burning iridescent wake embers behind your Dash.',
      stackDetails: [
        '24 wake trail dmg behind every Dash',
        '42 wake trail dmg & wider trail burn',
        'OVERDOSE: 64 wake trail dmg & huge trail burn',
      ],
    },
    dissociative: {
      family: 'dissociative',
      organ: 'dash',
      name: 'DETACH · PHASE DRIFT',
      summary: 'Dissociative (Detach): extends i-frames and triggers slow-mo on bullet grazes.',
      stackDetails: [
        '+0.06s i-frames & bullet-graze slow-motion',
        '+0.12s i-frames, slow-mo & +15% crit bonus',
        'OVERDOSE: +0.18s i-frames, slow-mo & +30% crit',
      ],
    },
    stimulant: {
      family: 'stimulant',
      organ: 'dash',
      name: 'RUSH · KINETIC SNAP',
      summary: 'Stimulant (Rush): sharply cuts Dash cooldown and increases sprint speed.',
      stackDetails: [
        '-14% Dash cooldown & +12% move speed',
        '-24% Dash cooldown & +22% move speed',
        'OVERDOSE: -34% Dash cooldown & +32% move speed',
      ],
    },
    empathogen: {
      family: 'empathogen',
      organ: 'dash',
      name: 'BOND · SHARED PULSE',
      summary: 'Empathogen (Bond): Dashing Links nearby foes and grants brief damage reduction.',
      stackDetails: [
        'Links foes (135px, 5.5s) & 12% dmg reduction (1.8s)',
        '175px Link, 20% dmg reduction & +6 HP Phase Dodge heal',
        'OVERDOSE: 220px Link, 28% DR & +10 HP Phase Dodge heal',
      ],
    },
  },
};

export type ReactionKey =
  | 'psy_dis'
  | 'psy_stim'
  | 'dis_stim'
  | 'psy_emp'
  | 'dis_emp'
  | 'stim_emp'
  | 'tri_mix'
  | 'overdose';

export interface ChemicalReactionDef {
  id: string;
  organ: OrganId;
  key: ReactionKey;
  families: CompoundFamily[];
  name: string;
  desc: string;
  accent: string;
}

export const CHEMICAL_REACTIONS: ChemicalReactionDef[] = [
  // SLASH universal reactions
  {
    id: 'slash_psy_dis',
    organ: 'slash',
    key: 'psy_dis',
    families: ['psychedelic', 'dissociative'],
    name: 'LUCID DREAM',
    desc: 'Slow + Refract: finishers crack a slowing shock-ring & +45% armor shred.',
    accent: '#6cf2ff',
  },
  {
    id: 'slash_psy_stim',
    organ: 'slash',
    key: 'psy_stim',
    families: ['psychedelic', 'stimulant'],
    name: 'SYNESTHESIA',
    desc: 'Chain Sparks: +22% Slash dmg & finishers fire bonus diagonal wave shards.',
    accent: '#ff8a3d',
  },
  {
    id: 'slash_dis_stim',
    organ: 'slash',
    key: 'dis_stim',
    families: ['dissociative', 'stimulant'],
    name: 'TUNNEL VISION',
    desc: 'Precision Snap: +30% crit multiplier & +24px lunge arc.',
    accent: '#5effb8',
  },
  {
    id: 'slash_tri_mix',
    organ: 'slash',
    key: 'tri_mix',
    families: ['psychedelic', 'dissociative', 'stimulant'],
    name: 'POLY-SYNTHESIS',
    desc: 'Tri-Mix Resonance: +28% Slash, +20px arc, +20% armor shred & 2 homing bolts on Hit-3.',
    accent: '#ffd54f',
  },
  {
    id: 'slash_overdose',
    organ: 'slash',
    key: 'overdose',
    families: [],
    name: 'PURE OVERDOSE',
    desc: '3× pure Compound stack: +25% bonus Slash power & amplified effect.',
    accent: '#ff2a9d',
  },
  // CAST universal reactions
  {
    id: 'cast_psy_dis',
    organ: 'cast',
    key: 'psy_dis',
    families: ['psychedelic', 'dissociative'],
    name: 'LUCID DREAM',
    desc: 'Slow + Refract: unlocks Prism Split laser refraction on crystals!',
    accent: '#6cf2ff',
  },
  {
    id: 'cast_psy_stim',
    organ: 'cast',
    key: 'psy_stim',
    families: ['psychedelic', 'stimulant'],
    name: 'SYNESTHESIA',
    desc: 'Chain Sparks: +1 Cast pierce & impacts splash 2 ricochet sparks.',
    accent: '#ff8a3d',
  },
  {
    id: 'cast_dis_stim',
    organ: 'cast',
    key: 'dis_stim',
    families: ['dissociative', 'stimulant'],
    name: 'TUNNEL VISION',
    desc: 'Precision Snap: +38% Cast dmg & heavy stagger vs. unarmored foes.',
    accent: '#5effb8',
  },
  {
    id: 'cast_tri_mix',
    organ: 'cast',
    key: 'tri_mix',
    families: ['psychedelic', 'dissociative', 'stimulant'],
    name: 'POLY-SYNTHESIS',
    desc: 'Tri-Mix Resonance: +1 max Cast, +28% Cast dmg, +1 pierce & Prism Split I.',
    accent: '#ffd54f',
  },
  {
    id: 'cast_overdose',
    organ: 'cast',
    key: 'overdose',
    families: [],
    name: 'PURE OVERDOSE',
    desc: '3× pure Compound stack: +25% bonus Cast power & amplified effect.',
    accent: '#ff2a9d',
  },
  // DASH universal reactions
  {
    id: 'dash_psy_dis',
    organ: 'dash',
    key: 'psy_dis',
    families: ['psychedelic', 'dissociative'],
    name: 'LUCID DREAM',
    desc: 'Slow + Refract: Dash leaves a 45-dmg crystal pulse at origin that slows foes.',
    accent: '#6cf2ff',
  },
  {
    id: 'dash_psy_stim',
    organ: 'dash',
    key: 'psy_stim',
    families: ['psychedelic', 'stimulant'],
    name: 'SYNESTHESIA',
    desc: 'Chain Sparks: Dash wake dmg ×1.7 and +14% bonus move speed.',
    accent: '#ff8a3d',
  },
  {
    id: 'dash_dis_stim',
    organ: 'dash',
    key: 'dis_stim',
    families: ['dissociative', 'stimulant'],
    name: 'TUNNEL VISION',
    desc: 'Precision Snap: blink over gaps & perfect dodges refund 1 Cast charge.',
    accent: '#5effb8',
  },
  {
    id: 'dash_tri_mix',
    organ: 'dash',
    key: 'tri_mix',
    families: ['psychedelic', 'dissociative', 'stimulant'],
    name: 'POLY-SYNTHESIS',
    desc: 'Tri-Mix Resonance: Gap-Blink, -16% CD & 75-dmg shockwave on arrival.',
    accent: '#ffd54f',
  },
  {
    id: 'dash_overdose',
    organ: 'dash',
    key: 'overdose',
    families: [],
    name: 'PURE OVERDOSE',
    desc: '3× pure Compound stack: +25% bonus Dash trail/speed & -8% CD.',
    accent: '#ff2a9d',
  },
  // EMPATHOGEN reactions (SLASH)
  {
    id: 'slash_psy_emp',
    organ: 'slash',
    key: 'psy_emp',
    families: ['psychedelic', 'empathogen'],
    name: 'EGO MERGE',
    desc: 'Shared Bloom: finishers detonate coral Empathy Novas (65 dmg) on every Linked foe.',
    accent: '#ff7a45',
  },
  {
    id: 'slash_dis_emp',
    organ: 'slash',
    key: 'dis_emp',
    families: ['dissociative', 'empathogen'],
    name: 'PHANTOM BOND',
    desc: 'Shatter Link: +18% Crit chance & +35% armor shred vs Linked foes.',
    accent: '#7ef9ff',
  },
  {
    id: 'slash_stim_emp',
    organ: 'slash',
    key: 'stim_emp',
    families: ['stimulant', 'empathogen'],
    name: 'HEARTBEAT RUSH',
    desc: 'Pulse Harvest: killing a Linked foe grants +8 Surge & +4 HP.',
    accent: '#ffba52',
  },
  // EMPATHOGEN reactions (CAST)
  {
    id: 'cast_psy_emp',
    organ: 'cast',
    key: 'psy_emp',
    families: ['psychedelic', 'empathogen'],
    name: 'HIVEMIND PRISM',
    desc: 'All-Link Prism: crystals tag EVERY foe within 420px & +1 Prism Split rank!',
    accent: '#ff66a3',
  },
  {
    id: 'cast_dis_emp',
    organ: 'cast',
    key: 'dis_emp',
    families: ['dissociative', 'empathogen'],
    name: 'SYMPATHETIC WELL',
    desc: 'Empathy Tether: Linked foes are slowed 30% & share +18% bonus sympathetic dmg.',
    accent: '#4de8ff',
  },
  {
    id: 'cast_stim_emp',
    organ: 'cast',
    key: 'stim_emp',
    families: ['stimulant', 'empathogen'],
    name: 'CHAIN RESONANCE',
    desc: 'Kinetic Share: killing a Linked foe refunds +1 Cast charge (1.2s CD) & +15% Cast dmg.',
    accent: '#ffd54f',
  },
  // EMPATHOGEN reactions (DASH)
  {
    id: 'dash_psy_emp',
    organ: 'dash',
    key: 'psy_emp',
    families: ['psychedelic', 'empathogen'],
    name: 'AFTERGLOW',
    desc: 'Warm Wake: Dash arrival pulses a coral Empathy ring (55 dmg) that Links nearby foes.',
    accent: '#ff7a45',
  },
  {
    id: 'dash_dis_emp',
    organ: 'dash',
    key: 'dis_emp',
    families: ['dissociative', 'empathogen'],
    name: 'COLLECTIVE DRIFT',
    desc: 'Shared Dodge: Perfect Phase Dodge Links & slows every foe within 280px.',
    accent: '#6cf2ff',
  },
  {
    id: 'dash_stim_emp',
    organ: 'dash',
    key: 'stim_emp',
    families: ['stimulant', 'empathogen'],
    name: 'PULSE SYNC',
    desc: 'Bond Momentum: passing near a Linked foe refunds 25% Dash cooldown.',
    accent: '#c6ff00',
  },
];

export interface DmtTierInfo {
  emptySlots: number;
  tier: 1 | 2 | 3 | 4;
  label: string;
  mult: number;
  slashPreview: string;
  castPreview: string;
  dashPreview: string;
}

export const DMT_TIERS: DmtTierInfo[] = [
  {
    emptySlots: 0,
    tier: 1,
    label: 'THRESHOLD SEAL',
    mult: 1.0,
    slashPreview: '+28px arc, +28% Slash dmg, 2 finisher shards',
    castPreview: 'Prism Split I, +1 pierce, +28% Cast & Crystal dmg',
    dashPreview: 'Gap-Blink, -16% CD, 45-dmg arrival Nova',
  },
  {
    emptySlots: 1,
    tier: 2,
    label: 'SUB-BREAKTHROUGH',
    mult: 1.45,
    slashPreview: '+46px arc, +52% Slash dmg, 3 finisher shards',
    castPreview: 'Prism Split II, +2 pierce, +52% Cast & Crystal dmg',
    dashPreview: 'Gap-Blink, -24% CD, 75-dmg arrival Nova',
  },
  {
    emptySlots: 2,
    tier: 3,
    label: 'WAITING ROOM SEAL',
    mult: 2.0,
    slashPreview: '+66px arc, +78% Slash dmg, 5 finisher shards',
    castPreview: 'Twin Hyper-Rail, Prism Split III, +3 pierce, +75% Cast dmg',
    dashPreview: 'Gap-Blink, -30% CD, 110-dmg arrival Nova',
  },
  {
    emptySlots: 3,
    tier: 4,
    label: 'FULL BREAKTHROUGH',
    mult: 2.8,
    slashPreview: '+88px arc, +108% Slash dmg, 7 finisher shards',
    castPreview: '3-Ray Hyper-Rail, Prism Split IV, +4 pierce, +95% Cast dmg',
    dashPreview: 'Gap-Blink, -36% CD, 145-dmg arrival Nova + crisp i-frames',
  },
];

export function getDmtTierForEmptySlots(emptySlots: number): DmtTierInfo {
  const clamped = Math.max(0, Math.min(MAX_ORGAN_SLOTS, Math.floor(emptySlots)));
  return DMT_TIERS[clamped] ?? DMT_TIERS[0];
}

export type RelicCategory = 'set' | 'setting';

export type SetSettingId =
  | 'beginners_mind'
  | 'letting_go'
  | 'hyper_fixation'
  | 'deja_vu'
  | 'white_knuckling'
  | 'lucid_curiosity'
  | 'ticking_clock'
  | 'box_fan'
  | 'bedroom_tapestry'
  | 'nightstand_water'
  | 'incense_smoke'
  | 'dimmer_switch';

export interface SetSettingItemDef {
  id: SetSettingId;
  category: RelicCategory;
  name: string;
  tagline: string;
  desc: string;
  accent: string;
  symbol: string;
}

export const SET_SETTING_CATALOG: SetSettingItemDef[] = [
  // SET (Mindset)
  {
    id: 'beginners_mind',
    category: 'set',
    name: "BEGINNER'S MIND",
    tagline: 'EMPTY VESSEL',
    desc: '+6% Crit chance & +3% Move speed for EVERY empty Compound slot (including DMT-crystallized empty slots).',
    accent: '#ffd54f',
    symbol: '◯',
  },
  {
    id: 'letting_go',
    category: 'set',
    name: 'LETTING GO',
    tagline: 'SURRENDER THE GRIP',
    desc: 'Standing still for 0.65s builds a Phase Shield that absorbs the next hit and heals 12 HP (10s CD).',
    accent: '#00e5ff',
    symbol: '≈',
  },
  {
    id: 'hyper_fixation',
    category: 'set',
    name: 'HYPER-FIXATION',
    tagline: 'TUNNEL FOCUS',
    desc: 'Hitting the same foe 3× locks a tether on them: your Cast bullets home toward them for +30% dmg.',
    accent: '#ff2a9d',
    symbol: '◎',
  },
  {
    id: 'deja_vu',
    category: 'set',
    name: 'DEJA VU',
    tagline: 'LOOPING MEMORY',
    desc: 'Every 3rd Dash fires a free phantom Cast bolt from where you left toward the nearest enemy.',
    accent: '#b388ff',
    symbol: '↺',
  },
  {
    id: 'white_knuckling',
    category: 'set',
    name: 'WHITE KNUCKLING',
    tagline: 'HOLDING ON TOO TIGHT',
    desc: 'Below 45% HP: +35% all damage & +18% speed, but healing is 30% weaker.',
    accent: '#ff5a36',
    symbol: '⚡',
  },
  {
    id: 'lucid_curiosity',
    category: 'set',
    name: 'LUCID CURIOSITY',
    tagline: 'OPEN SYNTHESIS',
    desc: 'Each reacting Action Organ grants +18% all damage & +12 Max HP (up to 3 organs).',
    accent: '#c6ff00',
    symbol: '✳',
  },
  // SETTING (Physical Room Around You)
  {
    id: 'ticking_clock',
    category: 'setting',
    name: 'TICKING WALL CLOCK',
    tagline: 'TWO-SECOND PULSE',
    desc: 'Every 2.0s a pulse ticks — Slashing or Casting near the beat guarantees a Crit with a chime.',
    accent: '#ffd447',
    symbol: '◷',
  },
  {
    id: 'box_fan',
    category: 'setting',
    name: 'BOX FAN WHITE NOISE',
    tagline: 'STEADY HUM',
    desc: 'Continuous ambient field slows enemy bullets near you by 30% and gently curves them off-line.',
    accent: '#7ce8ff',
    symbol: '✺',
  },
  {
    id: 'bedroom_tapestry',
    category: 'setting',
    name: 'BEDROOM TAPESTRY',
    tagline: 'RIPPLING WALLS',
    desc: 'Dashing near an arena edge bounces you inward, instantly resets Dash cooldown, and adds +12% Surge.',
    accent: '#ff6ec7',
    symbol: '≋',
  },
  {
    id: 'nightstand_water',
    category: 'setting',
    name: 'GLASS OF WATER',
    tagline: 'NIGHTSTAND ANCHOR',
    desc: 'Once per chamber, dropping below 30% HP splashes a calm wave: slows foes 2.5s & heals 18 HP.',
    accent: '#34f5a8',
    symbol: '💧',
  },
  {
    id: 'incense_smoke',
    category: 'setting',
    name: 'INCENSE SMOKE',
    tagline: 'CURLING DRIFT',
    desc: 'Dashing trails calming smoke that boosts Psychedelic damage +30% and briefly breaks enemy aim.',
    accent: '#d9a7ff',
    symbol: '☁',
  },
  {
    id: 'dimmer_switch',
    category: 'setting',
    name: 'DIMMER SWITCH',
    tagline: 'ROOM LIGHTING',
    desc: 'Chambers alternate DIM (foes 16% slower, +25% crit dmg) and BRIGHT (+15% speed, +1 max Cast).',
    accent: '#ffe082',
    symbol: '◐',
  },
];

export function getSetSettingById(id: SetSettingId): SetSettingItemDef | undefined {
  return SET_SETTING_CATALOG.find((item) => item.id === id);
}

export type EntityPatron = 'mantis' | 'elf';

export type EntityBoonId =
  | 'mantis_lens'
  | 'mantis_scalpel'
  | 'mantis_calm'
  | 'elf_origami'
  | 'elf_giggle'
  | 'elf_hyper';

export interface EntityBoonDef {
  id: EntityBoonId;
  patron: EntityPatron;
  name: string;
  tagline: string;
  summary: string;
  effectPerStack: string;
  accent: string;
  symbol: string;
}

export const ENTITY_BOONS: EntityBoonDef[] = [
  // MANTIS OBSERVER (3 unique surgical blessings — never take organ or relic slots!)
  {
    id: 'mantis_lens',
    patron: 'mantis',
    name: 'COMPOUND EYE',
    tagline: 'SURGICAL CALIBRATION',
    summary: 'Precision mantis optics lock onto weak points and peel golden Aegis shields clean off.',
    effectPerStack: '+16% Crit chance, +45% Aegis armor shred, and breaking armor heals +6 HP.',
    accent: '#2ef2ff',
    symbol: '◉',
  },
  {
    id: 'mantis_scalpel',
    patron: 'mantis',
    name: 'OBSERVATION SLIT',
    tagline: 'RESONANCE INCISION',
    summary: 'Your 3rd Slash cuts a bright golden surgical beam straight through the room behind your swing.',
    effectPerStack: 'Hit-3 fires a piercing 42-dmg surgical beam & boosts finisher damage +25%.',
    accent: '#34f5a8',
    symbol: '☤',
  },
  {
    id: 'mantis_calm',
    patron: 'mantis',
    name: 'STEADY BREATH',
    tagline: 'ANESTHESIA FIELD',
    summary: 'Clinical stillness cushions impacts so a single mistake never snowballs into a chain-hit.',
    effectPerStack: '+25 Max HP (+30 heal on pick) & taking damage triggers brief slow-mo + extra grace i-frames.',
    accent: '#7ce8ff',
    symbol: '✚',
  },
  // MACHINE ELVES (3 unique hyper-geometry toy blessings — never take organ or relic slots!)
  {
    id: 'elf_origami',
    patron: 'elf',
    name: 'SELF-FOLDING TOY',
    tagline: 'GEOMETRIC RICOCHET',
    summary: 'Your Cast rounds bounce off arena edges and pillars as homing jewel bolts.',
    effectPerStack: '+1 wall/pillar homing bounce, +22% Cast & Crystal dmg (+1 Max Cast on first stack).',
    accent: '#ff33b8',
    symbol: '❖',
  },
  {
    id: 'elf_giggle',
    patron: 'elf',
    name: 'SINGING CUBE',
    tagline: 'KINETIC TRICKSTER',
    summary: 'Dashing tosses a humming neon prism cube behind you that pops into a slowing jewel blast.',
    effectPerStack: 'Every Dash drops a Singing Cube: detonates after 0.5s for 65 AoE dmg & 2s slow.',
    accent: '#ffd447',
    symbol: '⬡',
  },
  {
    id: 'elf_hyper',
    patron: 'elf',
    name: 'INSIDE-OUT GRIN',
    tagline: 'BREAKTHROUGH CARNIVAL',
    summary: 'Turns every phase shift into a confetti storm of homing jewel darts and supercharges Ego Death.',
    effectPerStack: '+30% Surge gain, +25% Ego Death dmg, and crossing Threshold/Breakthrough bursts homing darts.',
    accent: '#ff70e8',
    symbol: '✦',
  },
];

export function getEntityBoonsByPatron(patron: EntityPatron): EntityBoonDef[] {
  return ENTITY_BOONS.filter((b) => b.patron === patron);
}

export function getEntityBoonById(id: EntityBoonId): EntityBoonDef | undefined {
  return ENTITY_BOONS.find((b) => b.id === id);
}

export interface DmtSealState {
  emptySlots: number; // 0..3 empty slots crystallized at seal time
  tier: 1 | 2 | 3 | 4;
  resonance: number; // Chapter IV / Loop 4+ bonus stacks
}

export interface OrganState {
  slots: CompoundFamily[]; // max 3
  potencyBonus: number; // overflow distillation stacks
  dmtSeal: DmtSealState | null;
}

export interface CompoundOffer {
  organ: OrganId;
  family: CompoundFamily;
  isDistill: boolean; // true if organ already has 3 compounds (unsealed)
  isResonance?: boolean; // true in Ch. IV / Loop 4+ when all organs are sealed
}

export interface RunBuild {
  organs: Record<OrganId, OrganState>;
  items: SetSettingId[]; // permanent, max 5
  entityBoons: Partial<Record<EntityBoonId, number>>; // Mantis & Machine Elf stackable blessings
  rerollsLeft: number;
  salvageBonusTraces: number;
  /** < 0 = Skeptic / Lucid, > 0 = Open / Hyperspace */
  alignment: number;
  /** Chamber counter used by Dimmer Switch (even = DIM, odd = BRIGHT) */
  chamberCounter: number;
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
    id: 'scythe',
    name: 'VOID SCYTHE',
    tag: 'WIDE ARC · PULL & 360° SLAM',
    accent: '#ff168a',
    unlockCost: 0,
    summary: 'Wide 240° sweeping crescent around you. Pulls foes in on hits 1–2 and slams 360° on hit 3.',
    comboSpeedMult: 0.90,
    damageMult: 1.24,
    reachMult: 1.25,
    thresholdMult: 1.08,
    finisherMult: 1.78,
  },
  {
    id: 'blade',
    name: 'TUNING ROD',
    tag: 'LONG RECTANGLE · TIP CRIT',
    accent: '#00e5ff',
    unlockCost: 0,
    summary: 'Long narrow corridor thrust that skewers lined-up enemies. Outer tip deals guaranteed Crit!',
    comboSpeedMult: 1.04,
    damageMult: 0.90,
    reachMult: 1.0,
    thresholdMult: 1.05,
    finisherMult: 1.55,
  },
  {
    id: 'daggers',
    name: 'ASTRAL PENDULUM',
    tag: 'DISTANT CIRCLE · NO POINT-BLANK',
    accent: '#c6ff00',
    unlockCost: 0,
    summary: 'Snaps a glowing mandala circle at range (dead-zone point-blank!). Bullseye crits & hit-3 collapse.',
    comboSpeedMult: 0.86,
    damageMult: 0.78,
    reachMult: 1.0,
    thresholdMult: 0.92,
    finisherMult: 1.45,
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
  bestLoop: number;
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
  /** Progressive unlock cap based on DMT seals: 33 -> 66 -> 100 -> 100 (Dissolution) */
  thresholdCap: number;
  dmtSealedCount: number;
  egoDeathUnlocked: boolean;
  fullDissolution: boolean;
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
  slashWaveCount: number;
  slashDmtShards: number;
  slashFinisherRing: boolean;
  slashHomingBolts: number;
  crossingCritMult: number;
  critChance: number;
  castBurstCount: number;
  castDmtDirectRays: number;
  castDamageMult: number;
  castPierce: number;
  maxCastCharges: number;
  castCascadeShards: boolean;
  castHeavyStagger: boolean;
  crystalPrismRank: number;
  crystalNovaRank: number;
  crystalSiphonRank: number;
  mirrorExtraRays: number;
  mirrorDamageMult: number;
  castFractalOrbs: boolean;
  dashTrailDamage: number;
  dashIFrameBonus: number;
  dashCooldownMult: number;
  dashPerfectSlowMo: boolean;
  dashPerfectCastRefund: boolean;
  dashBlinkGap: boolean;
  dashOriginDecoyDamage: number;
  dashArrivalNovaDamage: number;
  // Empathogen (Bond / Shared Damage) modifiers
  castEmpathyRadius: number;
  castEmpathyDuration: number;
  castEmpathyShare: number;
  castEmpathyPrismTargets: number;
  castEmpathySlow: boolean;
  castLinkedKillRefund: boolean;
  castHivemindRadius: number;
  slashEmpathyLinkRadius: number;
  slashEmpathyHeal: number;
  slashLinkedDmgMult: number;
  slashLinkedCritBonus: number;
  slashLinkedArmorShred: number;
  slashLinkedKillSurge: number;
  slashEmpathyNovaDmg: number;
  dashEmpathyRadius: number;
  dashEmpathyDr: number;
  dashEmpathyDodgeHeal: number;
  dashAfterglowDmg: number;
  dashDodgeLinkRadius: number;
  dashLinkedCdCut: boolean;
  armorShredMult: number;
  staggerBonusMult: number;
  breakthroughShards: number;
  waveClearHeal: number;
  healMult: number;
  syncDamageScale: number;
  traceDropMult: number;
  enemySpeedMult: number;
  // Set & Setting relic flags
  hasLettingGo: boolean;
  hasHyperFixation: boolean;
  hasDejaVu: boolean;
  hasWhiteKnuckling: boolean;
  hasTickingClock: boolean;
  hasBoxFan: boolean;
  hasBedroomTapestry: boolean;
  hasNightstandWater: boolean;
  hasIncenseSmoke: boolean;
  dimmerState: 'none' | 'dim' | 'bright';
  // Mantis & Machine Elf Entity Blessings
  mantisArmorHeal: number;
  mantisScalpelRank: number;
  mantisCalmRank: number;
  elfOrigamiBounces: number;
  elfCubeDamage: number;
  elfHyperDarts: number;
  activeReactions: ChemicalReactionDef[];
}

export const META_UPGRADES: MetaUpgradeDef[] = [
  {
    id: 'cortex_stability',
    name: 'MIND RESILIENCE',
    desc: '+15 Max HP per rank (base 75).',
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
    desc: '+1 Death Defiance per run — revive with a shockwave at 1 HP.',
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
    desc: '+18% Crystal ricochet, Prism Split, Nova & Siphon damage per rank.',
    maxRank: 4,
    costs: [25, 55, 100, 155],
    accent: '#ffd447',
  },
  {
    id: 'phase_reflex',
    name: 'QUICK DASH',
    desc: '-7% Dash cooldown & +0.04s Dash invulnerability per rank.',
    maxRank: 4,
    costs: [30, 65, 110, 165],
    accent: '#00e5ff',
  },
  {
    id: 'deep_recall',
    name: 'REROLL & SALVAGE',
    desc: '+1 Reroll / Salvage charge per run for Compounds & Set/Setting offers.',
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
    bestLoop: 0,
    victories: 0,
    totalEgoDeaths: 0,
    selectedWeapon: 'scythe',
    unlockedWeapons: ['scythe', 'blade', 'daggers'],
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
    base.bestLoop = clampInt(parsed.bestLoop, 0, 999);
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

    const unlockedSet = new Set<WeaponId>(['scythe', 'blade', 'daggers']);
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
      base.selectedWeapon = 'scythe';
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

export interface ActiveRunSnapshot {
  version: 1;
  chapterIndex?: 1 | 2;
  loopIndex: number;
  pathIndex: number;
  runSeed: number;
  runTraces: number;
  runEgoDeaths: number;
  playerHp: number;
  deathDefianceLeft: number;
  runBuild: RunBuild;
  pendingRouteBonus: 'none' | 'heal' | 'traces' | 'relic' | 'vault';
  activeChamberRewardRelic: boolean;
  breathChain?: number;
  savedAt: number;
}

const ACTIVE_RUN_STORAGE_KEY = 'between_active_run_v1';

export function saveActiveRun(snap: ActiveRunSnapshot): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(ACTIVE_RUN_STORAGE_KEY, JSON.stringify(snap));
  } catch {
    // Ignore storage quota / privacy mode errors safely
  }
}

export function loadActiveRun(): ActiveRunSnapshot | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(ACTIVE_RUN_STORAGE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<ActiveRunSnapshot> | null;
    if (!p || typeof p !== 'object' || p.version !== 1) return null;
    if (
      typeof p.loopIndex !== 'number' || !Number.isFinite(p.loopIndex) || p.loopIndex < 1 ||
      typeof p.pathIndex !== 'number' || !Number.isFinite(p.pathIndex) || p.pathIndex < 0 ||
      typeof p.runSeed !== 'number' || !Number.isFinite(p.runSeed) ||
      typeof p.playerHp !== 'number' || !Number.isFinite(p.playerHp) || p.playerHp <= 0 ||
      !p.runBuild || typeof p.runBuild !== 'object' || !p.runBuild.organs
    ) {
      return null;
    }
    const organs = p.runBuild.organs;
    if (!organs.slash || !organs.cast || !organs.dash) return null;
    const isValidFam = (v: unknown): v is CompoundFamily =>
      v === 'psychedelic' || v === 'dissociative' || v === 'stimulant' || v === 'empathogen';
    for (const oid of ORGAN_IDS) {
      if (!Array.isArray(organs[oid].slots)) organs[oid].slots = [];
      organs[oid].slots = organs[oid].slots.filter(isValidFam).slice(0, MAX_ORGAN_SLOTS);
    }
    const validBonus =
      p.pendingRouteBonus === 'heal' ||
      p.pendingRouteBonus === 'traces' ||
      p.pendingRouteBonus === 'relic' ||
      p.pendingRouteBonus === 'vault'
        ? p.pendingRouteBonus
        : 'none';
    const chapterIndex: 1 | 2 = p.chapterIndex === 2 ? 2 : 1;
    const breathChain =
      typeof p.breathChain === 'number' && Number.isFinite(p.breathChain)
        ? Math.max(0, Math.min(3, Math.floor(p.breathChain)))
        : 0;
    return {
      version: 1,
      chapterIndex,
      loopIndex: Math.floor(p.loopIndex),
      pathIndex: Math.floor(p.pathIndex),
      runSeed: p.runSeed >>> 0,
      runTraces: typeof p.runTraces === 'number' && Number.isFinite(p.runTraces) ? Math.max(0, Math.floor(p.runTraces)) : 0,
      runEgoDeaths: typeof p.runEgoDeaths === 'number' && Number.isFinite(p.runEgoDeaths) ? Math.max(0, Math.floor(p.runEgoDeaths)) : 0,
      playerHp: Math.max(1, Math.floor(p.playerHp)),
      deathDefianceLeft: typeof p.deathDefianceLeft === 'number' && Number.isFinite(p.deathDefianceLeft) ? Math.max(0, Math.floor(p.deathDefianceLeft)) : 0,
      runBuild: {
        ...p.runBuild,
        items: Array.isArray(p.runBuild.items) ? p.runBuild.items : [],
        entityBoons: p.runBuild.entityBoons && typeof p.runBuild.entityBoons === 'object' ? p.runBuild.entityBoons : {},
      },
      pendingRouteBonus: validBonus,
      activeChamberRewardRelic: Boolean(p.activeChamberRewardRelic),
      breathChain,
      savedAt: typeof p.savedAt === 'number' && Number.isFinite(p.savedAt) ? p.savedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function clearActiveRun(): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(ACTIVE_RUN_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function createInitialRunBuild(meta: MetaSave): RunBuild {
  const rerolls = clampInt(meta?.upgrades?.deep_recall ?? 0, 0, 5);
  return {
    organs: {
      slash: { slots: [], potencyBonus: 0, dmtSeal: null },
      cast: { slots: [], potencyBonus: 0, dmtSeal: null },
      dash: { slots: [], potencyBonus: 0, dmtSeal: null },
    },
    items: [],
    entityBoons: {},
    rerollsLeft: rerolls,
    salvageBonusTraces: 0,
    alignment: 0,
    chamberCounter: 0,
  };
}

export function grantEntityBoon(build: RunBuild, id: EntityBoonId): number {
  if (!build.entityBoons) build.entityBoons = {};
  const next = (build.entityBoons[id] ?? 0) + 1;
  build.entityBoons[id] = next;
  return next;
}

export function getDmtSealedCount(build: RunBuild): number {
  let n = 0;
  for (const id of ORGAN_IDS) {
    if (build.organs[id].dmtSeal) n++;
  }
  return n;
}

export function getUnsealedOrgans(build: RunBuild): OrganId[] {
  return ORGAN_IDS.filter((id) => !build.organs[id].dmtSeal);
}

export function getTotalEmptyCompoundSlots(build: RunBuild): number {
  let empty = 0;
  for (const id of ORGAN_IDS) {
    const org = build.organs[id];
    empty += Math.max(0, MAX_ORGAN_SLOTS - org.slots.length);
  }
  return empty;
}

export function countFamilyInOrgan(org: OrganState, fam: CompoundFamily): number {
  let c = 0;
  for (const s of org.slots) if (s === fam) c++;
  return c;
}

export function getOrganReactions(organId: OrganId, org: OrganState): ChemicalReactionDef[] {
  const hasPsy = org.slots.includes('psychedelic');
  const hasDis = org.slots.includes('dissociative');
  const hasStim = org.slots.includes('stimulant');
  const hasEmp = org.slots.includes('empathogen');
  const isTriMix = new Set(org.slots).size >= 3;
  const isOverdose =
    org.slots.length === MAX_ORGAN_SLOTS &&
    org.slots[0] === org.slots[1] &&
    org.slots[1] === org.slots[2];

  // Exclusive 1-reaction-per-organ rule so 3x Overdose, 2+1 Pair, and 1+1+1 Tri-Mix stay balanced!
  const out: ChemicalReactionDef[] = [];
  for (const r of CHEMICAL_REACTIONS) {
    if (r.organ !== organId) continue;
    if (isTriMix) {
      if (r.key === 'tri_mix') out.push(r);
    } else if (isOverdose) {
      if (r.key === 'overdose') out.push(r);
    } else {
      if (r.key === 'psy_dis' && hasPsy && hasDis) out.push(r);
      else if (r.key === 'psy_stim' && hasPsy && hasStim) out.push(r);
      else if (r.key === 'dis_stim' && hasDis && hasStim) out.push(r);
      else if (r.key === 'psy_emp' && hasPsy && hasEmp) out.push(r);
      else if (r.key === 'dis_emp' && hasDis && hasEmp) out.push(r);
      else if (r.key === 'stim_emp' && hasStim && hasEmp) out.push(r);
    }
  }
  return out;
}

export function getAllActiveReactions(build: RunBuild): ChemicalReactionDef[] {
  const all: ChemicalReactionDef[] = [];
  for (const id of ORGAN_IDS) {
    all.push(...getOrganReactions(id, build.organs[id]));
  }
  return all;
}

export function previewNewReactions(
  build: RunBuild,
  organId: OrganId,
  family: CompoundFamily
): ChemicalReactionDef[] {
  const org = build.organs[organId];
  if (org.dmtSeal || org.slots.length >= MAX_ORGAN_SLOTS) return [];
  const before = new Set(getOrganReactions(organId, org).map((r) => r.id));
  const simulated: OrganState = {
    ...org,
    slots: [...org.slots, family],
  };
  return getOrganReactions(organId, simulated).filter((r) => !before.has(r.id));
}

export function attachCompound(
  build: RunBuild,
  organId: OrganId,
  family: CompoundFamily
): { distilled: boolean; resonance: boolean; newReactions: ChemicalReactionDef[] } {
  const org = build.organs[organId];
  if (org.dmtSeal) {
    // Chapter IV DMT Resonance amplification when all organs are sealed
    org.dmtSeal.resonance += 1;
    return { distilled: false, resonance: true, newReactions: [] };
  }
  if (org.slots.length >= MAX_ORGAN_SLOTS) {
    org.potencyBonus += 1;
    return { distilled: true, resonance: false, newReactions: [] };
  }
  const newReactions = previewNewReactions(build, organId, family);
  org.slots.push(family);
  return { distilled: false, resonance: false, newReactions };
}

export function attachDmtSeal(build: RunBuild, organId: OrganId): DmtSealState | null {
  const org = build.organs[organId];
  if (org.dmtSeal) return null;
  const emptySlots = Math.max(0, MAX_ORGAN_SLOTS - org.slots.length);
  const tierInfo = getDmtTierForEmptySlots(emptySlots);
  org.dmtSeal = {
    emptySlots,
    tier: tierInfo.tier,
    resonance: 0,
  };
  return org.dmtSeal;
}

export function attachSetSettingItem(build: RunBuild, itemId: SetSettingId): boolean {
  if (build.items.length >= MAX_SET_SETTING_SLOTS) return false;
  if (build.items.includes(itemId)) return false;
  build.items.push(itemId);
  return true;
}

const ALL_FAMILIES: CompoundFamily[] = ['psychedelic', 'dissociative', 'stimulant', 'empathogen'];

/**
 * Roll 3 organ-bound Compound offers across unsealed organs so starving an organ
 * for a stronger DMT Seal is a genuine tactical choice!
 * If all 3 organs are already sealed (Chapter IV), rolls DMT Resonance boosters.
 */
export function rollCompoundOffers(
  build: RunBuild,
  count = 3,
  familyBias?: CompoundFamily
): CompoundOffer[] {
  const unsealed = getUnsealedOrgans(build);
  const offers: CompoundOffer[] = [];

  if (unsealed.length === 0) {
    // Chapter IV: all 3 organs sealed -> offer DMT Resonance boosters for each organ!
    const shuffledOrgans = [...ORGAN_IDS].sort(() => Math.random() - 0.5);
    for (let i = 0; i < Math.min(count, shuffledOrgans.length); i++) {
      const fam = ALL_FAMILIES[Math.floor(Math.random() * ALL_FAMILIES.length)];
      offers.push({
        organ: shuffledOrgans[i],
        family: fam,
        isDistill: false,
        isResonance: true,
      });
    }
    return offers;
  }

  // Spread offers across distinct unsealed organs first so player chooses which organ to invest in vs. starve
  const shuffledOrgans = [...unsealed].sort(() => Math.random() - 0.5);
  const shuffledFams = [...ALL_FAMILIES].sort(() => Math.random() - 0.5);
  if (familyBias) {
    const idx = shuffledFams.indexOf(familyBias);
    if (idx > 0) {
      shuffledFams.splice(idx, 1);
      shuffledFams.unshift(familyBias);
    }
  }

  const usedPairs = new Set<string>();
  for (let i = 0; i < count; i++) {
    const organ = shuffledOrgans[i % shuffledOrgans.length];
    let family = shuffledFams[i % shuffledFams.length];
    let tries = 0;
    while (usedPairs.has(`${organ}:${family}`) && tries < 6) {
      family = ALL_FAMILIES[Math.floor(Math.random() * ALL_FAMILIES.length)];
      tries++;
    }
    usedPairs.add(`${organ}:${family}`);
    offers.push({
      organ,
      family,
      isDistill: build.organs[organ].slots.length >= MAX_ORGAN_SLOTS,
    });
  }
  return offers;
}

export function rollSetSettingChoices(build: RunBuild, count = 3): SetSettingItemDef[] {
  const owned = new Set(build.items);
  const pool = SET_SETTING_CATALOG.filter((item) => !owned.has(item.id));
  if (pool.length <= count) return [...pool];

  // Try to include at least 1 SET and 1 SETTING in every 3-card offer
  const sets = pool.filter((i) => i.category === 'set').sort(() => Math.random() - 0.5);
  const settings = pool.filter((i) => i.category === 'setting').sort(() => Math.random() - 0.5);
  const picked: SetSettingItemDef[] = [];
  if (sets.length > 0 && picked.length < count) picked.push(sets.shift()!);
  if (settings.length > 0 && picked.length < count) picked.push(settings.shift()!);
  const rest = [...sets, ...settings].sort(() => Math.random() - 0.5);
  while (picked.length < count && rest.length > 0) {
    picked.push(rest.shift()!);
  }
  return picked.sort(() => Math.random() - 0.5);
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

  const slashOrg = build.organs.slash;
  const castOrg = build.organs.cast;
  const dashOrg = build.organs.dash;

  const sPsy = countFamilyInOrgan(slashOrg, 'psychedelic');
  const sDis = countFamilyInOrgan(slashOrg, 'dissociative');
  const sStim = countFamilyInOrgan(slashOrg, 'stimulant');
  const sEmp = countFamilyInOrgan(slashOrg, 'empathogen');
  const sPot = 1 + slashOrg.potencyBonus * 0.16;

  const cPsy = countFamilyInOrgan(castOrg, 'psychedelic');
  const cDis = countFamilyInOrgan(castOrg, 'dissociative');
  const cStim = countFamilyInOrgan(castOrg, 'stimulant');
  const cEmp = countFamilyInOrgan(castOrg, 'empathogen');
  const cPot = 1 + castOrg.potencyBonus * 0.16;

  const dPsy = countFamilyInOrgan(dashOrg, 'psychedelic');
  const dDis = countFamilyInOrgan(dashOrg, 'dissociative');
  const dStim = countFamilyInOrgan(dashOrg, 'stimulant');
  const dEmp = countFamilyInOrgan(dashOrg, 'empathogen');
  const dPot = 1 + dashOrg.potencyBonus * 0.16;

  const activeReactions = getAllActiveReactions(build);
  const hasR = (id: string) => activeReactions.some((r) => r.id === id);

  // Set & Setting relics
  const hasItem = (id: SetSettingId) => build.items.includes(id);
  const hasBeginnersMind = hasItem('beginners_mind');
  const hasLettingGo = hasItem('letting_go');
  const hasHyperFixation = hasItem('hyper_fixation');
  const hasDejaVu = hasItem('deja_vu');
  const hasWhiteKnuckling = hasItem('white_knuckling');
  const hasLucidCuriosity = hasItem('lucid_curiosity');
  const hasTickingClock = hasItem('ticking_clock');
  const hasBoxFan = hasItem('box_fan');
  const hasBedroomTapestry = hasItem('bedroom_tapestry');
  const hasNightstandWater = hasItem('nightstand_water');
  const hasIncenseSmoke = hasItem('incense_smoke');
  const hasDimmerSwitch = hasItem('dimmer_switch');

  const dimmerState: 'none' | 'dim' | 'bright' = !hasDimmerSwitch
    ? 'none'
    : build.chamberCounter % 2 === 0
      ? 'dim'
      : 'bright';

  const emptyTotal = getTotalEmptyCompoundSlots(build);
  const curiosityMult = hasLucidCuriosity ? activeReactions.length * 0.18 : 0;
  const incensePsyMult = hasIncenseSmoke ? 1.3 : 1.0;

  // Mantis & Machine Elf stackable Entity Blessings
  const eb = build.entityBoons ?? {};
  const mantisLensRank = eb.mantis_lens ?? 0;
  const mantisScalpelRank = eb.mantis_scalpel ?? 0;
  const mantisCalmRank = eb.mantis_calm ?? 0;
  const elfOrigamiRank = eb.elf_origami ?? 0;
  const elfGiggleRank = eb.elf_giggle ?? 0;
  const elfHyperRank = eb.elf_hyper ?? 0;

  // DMT seals & progressive meter unlock
  const dmtSealedCount = getDmtSealedCount(build);
  const thresholdCap = dmtSealedCount === 0 ? 33 : dmtSealedCount === 1 ? 66 : 100;
  const egoDeathUnlocked = dmtSealedCount >= 2;
  const fullDissolution = dmtSealedCount >= 3;

  const slashDmt = slashOrg.dmtSeal;
  const castDmt = castOrg.dmtSeal;
  const dashDmt = dashOrg.dmtSeal;

  const slashDmtTier = slashDmt ? getDmtTierForEmptySlots(slashDmt.emptySlots) : null;
  const castDmtTier = castDmt ? getDmtTierForEmptySlots(castDmt.emptySlots) : null;
  const dashDmtTier = dashDmt ? getDmtTierForEmptySlots(dashDmt.emptySlots) : null;

  const slashResMult = slashDmt ? 1 + slashDmt.resonance * 0.2 : 1;
  const castResMult = castDmt ? 1 + castDmt.resonance * 0.2 : 1;
  const dashResMult = dashDmt ? 1 + dashDmt.resonance * 0.2 : 1;

  const maxHp =
    75 +
    cortexRank * 15 +
    (hasLucidCuriosity ? activeReactions.length * 12 : 0) +
    mantisCalmRank * 25;

  const moveSpeedMult = Number(
    (
      1.0 +
      [0, 0.12, 0.22, 0.32][dStim] +
      [0, 0, 0.1, 0.18][sStim] +
      (hasR('dash_psy_stim') ? 0.14 : 0) +
      (hasBeginnersMind ? emptyTotal * 0.03 : 0) +
      (dimmerState === 'bright' ? 0.15 : 0)
    ).toFixed(3)
  );

  const thresholdGainMult = Number(
    (1.0 + tempoRank * 0.15 + sStim * 0.08 + dmtSealedCount * 0.08 + elfHyperRank * 0.3).toFixed(3)
  );
  const thresholdDecayMult = Number((1.0 + tempoRank * 0.12).toFixed(3));
  const deathDefiance = secondThresholdRank;

  const egoDamage = Math.round(
    (95 + dmtSealedCount * 28 + (fullDissolution ? 65 : 0)) *
      (1 + fractureRank * 0.2 + curiosityMult + elfHyperRank * 0.25)
  );
  const egoRadius = 340 + (fullDissolution ? 115 : dmtSealedCount >= 2 ? 40 : 0);
  const egoHeal = egoMendRank * 8 + (fullDissolution ? 16 : 0);
  const egoSlowDuration = fullDissolution ? 3.2 : dmtSealedCount >= 2 ? 1.8 : 0;
  const egoRefundPct = fullDissolution ? 30 : 0;

  // SLASH CORTEX
  const slashDmtDmgBonus = slashDmtTier ? [0, 0.28, 0.52, 0.78, 1.08][slashDmtTier.tier] : 0;
  const slashDamageMult = Number(
    (
      (1.0 +
        kineticRank * 0.12 +
        [0, 0, 0.16, 0.38][sPsy] * incensePsyMult +
        [0, 0.16, 0.32, 0.56][sStim] +
        [0, 0, 0.16, 0.34][sEmp] +
        (hasR('slash_psy_stim') ? 0.22 : 0) +
        (hasR('slash_tri_mix') ? 0.28 : 0) +
        (hasR('slash_overdose') ? 0.25 : 0) +
        slashDmtDmgBonus +
        curiosityMult) *
      sPot *
      slashResMult
    ).toFixed(3)
  );
  const slashArcBonus =
    [0, 24, 44, 68][sPsy] +
    (hasR('slash_dis_stim') ? 24 : 0) +
    (hasR('slash_tri_mix') ? 20 : 0) +
    (slashDmtTier ? [0, 28, 46, 66, 88][slashDmtTier.tier] : 0);
  const slashThresholdBonus = [0, 3, 5, 9][sStim];
  const slashBreakthroughWave = sPsy > 0 || Boolean(slashDmt);
  const slashWaveCount = sPsy >= 3 ? 2 : slashBreakthroughWave ? 1 : 0;
  const slashDmtShards =
    (slashDmtTier ? [0, 2, 3, 5, 7][slashDmtTier.tier] : 0) +
    (hasR('slash_psy_stim') ? 2 : 0);
  const slashFinisherRing = hasR('slash_psy_dis');
  const slashHomingBolts = hasR('slash_tri_mix') ? 2 : 0;

  // Unified crit multiplier starting at 1.35x so 1x Disso (+0.25 -> 1.60x) immediately scales!
  const crossingCritMult = Number(
    (
      1.35 +
      [0, 0.25, 0.5, 0.85][sDis] +
      [0, 0, 0.15, 0.3][dDis] +
      (hasR('slash_dis_stim') ? 0.3 : 0) +
      (dimmerState === 'dim' ? 0.25 : 0)
    ).toFixed(3)
  );
  const critChance = Math.min(
    0.85,
    Number(
      (
        0.08 +
        sDis * 0.09 +
        mantisLensRank * 0.16 +
        (hasBeginnersMind ? emptyTotal * 0.06 : 0)
      ).toFixed(3)
    )
  );

  // CAST CORTEX
  const castDmtDmgBonus = castDmtTier ? [0, 0.28, 0.52, 0.75, 0.95][castDmtTier.tier] : 0;
  const castDmtDirectRays = castDmtTier ? [1, 1, 1, 2, 3][castDmtTier.tier] : 1;
  const castBurstCount = [1, 2, 3, 4][cStim];
  const castDamageMult = Number(
    (
      (1.0 +
        kineticRank * 0.12 +
        [0, 0.12, 0.24, 0.46][cStim] +
        [0, 0, 0.22, 0.5][cDis] +
        [0, 0, 0.18, 0.38][cEmp] +
        (hasR('cast_dis_stim') ? 0.38 : 0) +
        (hasR('cast_stim_emp') ? 0.15 : 0) +
        (hasR('cast_tri_mix') ? 0.28 : 0) +
        (hasR('cast_overdose') ? 0.25 : 0) +
        elfOrigamiRank * 0.22 +
        castDmtDmgBonus +
        curiosityMult) *
      cPot *
      castResMult
    ).toFixed(3)
  );
  const castPierce =
    cDis +
    (cPsy >= 2 ? cPsy - 1 : 0) +
    (hasR('cast_psy_stim') ? 1 : 0) +
    (hasR('cast_tri_mix') ? 1 : 0) +
    (castDmtTier ? castDmtTier.tier : 0);

  const maxCastCharges =
    3 +
    (hasR('cast_tri_mix') ? 1 : 0) +
    (dimmerState === 'bright' ? 1 : 0) +
    (elfOrigamiRank > 0 ? 1 : 0);

  const crystalPrismRank = Math.min(
    4,
    (castDmtTier ? castDmtTier.tier : 0) +
      (hasR('cast_psy_dis') ? 1 : 0) +
      (hasR('cast_psy_emp') ? 1 : 0) +
      (hasR('cast_tri_mix') ? 1 : 0)
  );
  const crystalNovaRank = Math.min(3, cPsy);
  const crystalSiphonRank = Math.min(3, cDis);

  const mirrorExtraRays = crystalPrismRank > 0 ? crystalPrismRank - 1 : 0;
  // Crystal-only resonance multiplier (inBullet.dmg already includes castDamageMult, avoiding quadratic double-dip!)
  const mirrorDamageMult = Number(
    (
      1.0 +
      crystalTuneRank * 0.18 +
      [0, 0, 0.2, 0.42][cPsy] * incensePsyMult +
      (hasR('cast_tri_mix') ? 0.18 : 0) +
      (hasR('cast_overdose') ? 0.15 : 0)
    ).toFixed(3)
  );
  const castFractalOrbs = cPsy > 0;
  const castCascadeShards = hasR('cast_psy_stim');
  const castHeavyStagger = hasR('cast_dis_stim');

  // DASH CORTEX
  const dashTrailBase = [0, 24, 42, 64][dPsy];
  const dashTrailDamage = Math.round(
    dashTrailBase *
      incensePsyMult *
      (hasR('dash_psy_stim') ? 1.7 : 1.0) *
      (hasR('dash_overdose') ? 1.25 : 1.0) *
      dPot *
      dashResMult
  );
  const dashIFrameBonus = Number(
    (
      reflexRank * 0.04 +
      [0, 0.06, 0.12, 0.18][dDis] +
      (dashDmtTier ? [0, 0.03, 0.06, 0.1, 0.14][dashDmtTier.tier] : 0)
    ).toFixed(3)
  );
  // Floor at 0.56 (~0.30s min CD) so Dash cannot grant permanent invulnerability!
  const dashCooldownMult = Number(
    Math.max(
      0.56,
      1.0 -
        reflexRank * 0.07 -
        [0, 0.14, 0.24, 0.34][dStim] -
        (hasR('dash_tri_mix') ? 0.16 : 0) -
        (hasR('dash_overdose') ? 0.08 : 0) -
        (dashDmtTier ? [0, 0.16, 0.24, 0.3, 0.36][dashDmtTier.tier] : 0)
    ).toFixed(3)
  );
  const dashPerfectSlowMo = dDis > 0 || Boolean(dashDmt);
  const dashPerfectCastRefund = hasR('dash_dis_stim');
  const dashBlinkGap = hasR('dash_dis_stim') || hasR('dash_tri_mix') || Boolean(dashDmt);
  const dashOriginDecoyDamage = hasR('dash_psy_dis')
    ? Math.round(45 * incensePsyMult * dPot)
    : 0;
  const dashArrivalNovaDamage = Math.round(
    ((dashDmtTier ? [0, 45, 75, 110, 145][dashDmtTier.tier] : 0) +
      (hasR('dash_tri_mix') ? 75 : 0)) *
      dashResMult
  );

  // EMPATHOGEN (Bond / Shared Sympathetic Damage)
  const castEmpathyRadius = [0, 190, 250, 320][cEmp];
  const castEmpathyDuration = [0, 6.0, 7.5, 9.0][cEmp];
  const castEmpathyShare = Number(
    (
      [0, 0.32, 0.48, 0.68][cEmp] +
      (hasR('cast_dis_emp') ? 0.18 : 0)
    ).toFixed(3)
  );
  const castEmpathyPrismTargets = cEmp; // Base 3 + 1/2/3 => 4/5/6 foes!
  const castEmpathySlow = hasR('cast_dis_emp');
  const castLinkedKillRefund = hasR('cast_stim_emp');
  const castHivemindRadius = hasR('cast_psy_emp') ? 420 : 0;

  const slashEmpathyLinkRadius = sEmp > 0 ? 165 : 0;
  const slashEmpathyHeal = [0, 2, 3, 5][sEmp];
  const slashLinkedDmgMult = Number((1.0 + [0, 0, 0.15, 0.3][sEmp]).toFixed(3));
  const slashLinkedCritBonus = hasR('slash_dis_emp') ? 0.18 : 0;
  const slashLinkedArmorShred = hasR('slash_dis_emp') ? 0.35 : 0;
  const slashLinkedKillSurge = hasR('slash_stim_emp') ? 8 : 0;
  const slashEmpathyNovaDmg = hasR('slash_psy_emp') ? Math.round(65 * sPot * slashResMult) : 0;

  const dashEmpathyRadius = [0, 135, 175, 220][dEmp];
  const dashEmpathyDr = [0, 0.12, 0.2, 0.28][dEmp];
  const dashEmpathyDodgeHeal = [0, 0, 6, 10][dEmp];
  const dashAfterglowDmg = hasR('dash_psy_emp') ? Math.round(55 * dPot * dashResMult) : 0;
  const dashDodgeLinkRadius = hasR('dash_dis_emp') ? 280 : 0;
  const dashLinkedCdCut = hasR('dash_stim_emp');

  const armorShredMult = Number(
    (
      1.0 +
      aegisRank * 0.25 +
      [0, 0.25, 0.5, 0.8][sDis] +
      mantisLensRank * 0.45 +
      (hasR('slash_psy_dis') ? 0.45 : 0) +
      (hasR('slash_tri_mix') ? 0.2 : 0) +
      (slashDmtTier ? slashDmtTier.tier * 0.2 : 0)
    ).toFixed(3)
  );
  const staggerBonusMult = Number(
    (1.35 + aegisRank * 0.15 + (castHeavyStagger ? 0.3 : 0)).toFixed(3)
  );

  const breakthroughShards = dmtSealedCount >= 1 ? 2 + dmtSealedCount * 2 : 0;
  const waveClearHeal = recoveryRank * 6;
  const healMult = hasWhiteKnuckling ? 0.7 : 1.0;

  const syncDamageScale = Number((0.1 + sStim * 0.08 + dmtSealedCount * 0.08).toFixed(3));
  const traceDropMult = Number((1.0 + harvestRank * 0.2).toFixed(3));
  const enemySpeedMult = dimmerState === 'dim' ? 0.84 : 1.0;

  const mantisArmorHeal = mantisLensRank * 6;
  const elfOrigamiBounces = elfOrigamiRank;
  const elfCubeDamage = elfGiggleRank * 65;
  const elfHyperDarts = elfHyperRank > 0 ? 4 + elfHyperRank * 2 : 0;

  const weapon = getWeaponById(meta?.selectedWeapon ?? 'scythe');

  return {
    weapon,
    maxHp,
    moveSpeedMult,
    thresholdGainMult,
    thresholdDecayMult,
    thresholdCap,
    dmtSealedCount,
    egoDeathUnlocked,
    fullDissolution,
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
    slashWaveCount,
    slashDmtShards,
    slashFinisherRing,
    slashHomingBolts,
    crossingCritMult,
    critChance,
    castBurstCount,
    castDmtDirectRays,
    castDamageMult,
    castPierce,
    maxCastCharges,
    castCascadeShards,
    castHeavyStagger,
    crystalPrismRank,
    crystalNovaRank,
    crystalSiphonRank,
    mirrorExtraRays,
    mirrorDamageMult,
    castFractalOrbs,
    dashTrailDamage,
    dashIFrameBonus,
    dashCooldownMult,
    dashPerfectSlowMo,
    dashPerfectCastRefund,
    dashBlinkGap,
    dashOriginDecoyDamage,
    dashArrivalNovaDamage,
    castEmpathyRadius,
    castEmpathyDuration,
    castEmpathyShare,
    castEmpathyPrismTargets,
    castEmpathySlow,
    castLinkedKillRefund,
    castHivemindRadius,
    slashEmpathyLinkRadius,
    slashEmpathyHeal,
    slashLinkedDmgMult,
    slashLinkedCritBonus,
    slashLinkedArmorShred,
    slashLinkedKillSurge,
    slashEmpathyNovaDmg,
    dashEmpathyRadius,
    dashEmpathyDr,
    dashEmpathyDodgeHeal,
    dashAfterglowDmg,
    dashDodgeLinkRadius,
    dashLinkedCdCut,
    armorShredMult,
    staggerBonusMult,
    breakthroughShards,
    waveClearHeal,
    healMult,
    syncDamageScale,
    traceDropMult,
    enemySpeedMult,
    hasLettingGo,
    hasHyperFixation,
    hasDejaVu,
    hasWhiteKnuckling,
    hasTickingClock,
    hasBoxFan,
    hasBedroomTapestry,
    hasNightstandWater,
    hasIncenseSmoke,
    dimmerState,
    mantisArmorHeal,
    mantisScalpelRank,
    mantisCalmRank,
    elfOrigamiBounces,
    elfCubeDamage,
    elfHyperDarts,
    activeReactions,
  };
}
