export type PortraitId = 0 | 1 | 2 | 3; // 0=Mantis, 1=MachineElf, 2=ThresholdLog, 3=DefaultMode

export type BoonId =
  | 'synaptic_edge'
  | 'ego_cascade'
  | 'surgical_excision'
  | 'breakthrough_nova'
  | 'void_step'
  | 'serotonin_surge'
  | 'lucid_anchor';

export interface DialogueChoice {
  label: string;
  tag: string;
  alignmentDelta: number; // negative = Skeptic/Lucid Chemistry, positive = Open/Hyperspace Contact
  /** Valid Boon IDs: 'synaptic_edge' | 'ego_cascade' | 'surgical_excision' | 'breakthrough_nova' | 'void_step' | 'serotonin_surge' | 'lucid_anchor' */
  grantBoonId?: BoonId;
  grantTraces?: number;
  healHp?: number;
  resonanceBoost?: number;
  followup: string;
}

export interface EntityEncounter {
  id: string;
  speaker: string;
  subtitle: string;
  portrait: PortraitId;
  accent: string;
  ignored?: boolean; // Machine Elves sometimes downright ignore you!
  lines: string[];
  choices: DialogueChoice[];
}

export interface ChapterDef {
  num: number;
  roman: string;
  name: string;
  realm: string;
  desc: string;
  bossName: string;
  implemented: boolean;
}

export const CHAPTERS: ChapterDef[] = [
  {
    num: 1, roman: 'I', name: 'THE THRESHOLD', realm: 'BASELINE · THE CROSSING · BREAKTHROUGH',
    desc: 'Serotonergic cascade surging through Baseline, The Crossing, and Breakthrough inside your own Default Mode Network.',
    bossName: 'THE DEFAULT MODE', implemented: true
  },
  {
    num: 2, roman: 'II', name: 'THE CHRYSANTHEMUM', realm: 'THE CROSSING · MEMBRANE',
    desc: 'Geometry tessellates. Translucent observation slits open along the clinical chamber walls.',
    bossName: 'THE OBSERVER’S LENS', implemented: false
  },
  {
    num: 3, roman: 'III', name: 'THE FOLD', realm: 'HYPERSPACE · CONTACT',
    desc: 'Impossible cosmic cathedrals where Machine Elves laugh in the ultraviolet parallax void.',
    bossName: 'THE JESTER OF THE FOLD', implemented: false
  },
  {
    num: 4, roman: 'IV', name: 'BEYOND', realm: 'THE OUTSIDE · UNBOUND',
    desc: 'Where neurochemistry ends—and whatever has been recording behind the glass steps forward.',
    bossName: 'THE ARCHITECT OF BETWEEN', implemented: false
  }
];

export interface ChamberNode {
  id: number;
  type: 'combat' | 'mantis' | 'elf' | 'miniboss' | 'sanctum' | 'boss';
  title: string;
  subtitle: string;
  waves?: number;
}

export const CHAPTER_1_PATH: ChamberNode[] = [
  { id: 0, type: 'combat',   title: 'SYNAPTIC ANTECHAMBER', subtitle: 'Baseline Warm-Up · Cortisol Loops', waves: 2 },
  { id: 1, type: 'combat',   title: 'BIPOLAR PARALLAX',     subtitle: 'Twin Floating Slabs · Solid Causeways', waves: 3 },
  { id: 2, type: 'mantis',   title: 'OBSERVATION SLIT 04',  subtitle: 'Clinical Anomaly — Mantis Lab Observer' },
  { id: 3, type: 'combat',   title: 'REFRACTION CRUCIBLE',  subtitle: 'Prism Obelisks & Threshold Sentinels', waves: 3 },
  { id: 4, type: 'miniboss', title: 'THE CALIBRATOR',       subtitle: 'Mid-Biome Sentinel · Surgical Containment', waves: 1 },
  { id: 5, type: 'elf',      title: 'CHRYSANTHEMUM FOLD',   subtitle: 'Hyperspace Signal — Machine Elves' },
  { id: 6, type: 'combat',   title: 'CORTICAL CAUSEWAY',    subtitle: 'Forked Terraces · Elevated Resonance', waves: 3 },
  { id: 7, type: 'combat',   title: 'MEMBRANE CONCOURSE',   subtitle: 'Ring Coliseum · Breakthrough Convergence', waves: 3 },
  { id: 8, type: 'sanctum',  title: 'THRESHOLD SANCTUM',    subtitle: 'Quiet Before the Guardian · Recovery & Boon' },
  { id: 9, type: 'boss',     title: 'THE DEFAULT MODE',     subtitle: 'Chapter I Guardian · Ego Dissolution', waves: 1 }
];

export function buildMantisEncounter(): EntityEncounter {
  return {
    id: 'mantis_01',
    speaker: 'MANTIS LAB OBSERVER // SPECIMEN 409',
    subtitle: 'OBSERVATION SLIT 04 · BEHIND THE MEMBRANE GLASS',
    portrait: 0,
    accent: '#2ef2ff',
    lines: [
      'Behind a hairline seam of bleached observation glass, a tall emerald-mint silhouette tilts its triangular head. Dark compound visor-goggles click into focus as a lime stylus ticks against a clipboard.',
      '"Cortical coherence is holding at 68% even as your Threshold surges past The Crossing. Unusual. Most carbon vessels dissolve before noticing the glass."',
      '"Remain still. We are logging your Threshold Surge climb and Ego Death shockwave output before the Outer Corridor."'
    ],
    choices: [
      {
        label: '"You’re an endogenous artifact. Just 5-HT2A receptors firing."',
        tag: 'LUCID · CHEMISTRY',
        alignmentDelta: -1,
        grantBoonId: 'synaptic_edge',
        grantTraces: 20,
        healHp: 25,
        followup: 'Its mandibles vibrate—a dry, clinical note of amusement—while its stylus underlines a row on the glass. "A comforting hypothesis. Let us measure how fast your blade drives the Threshold surge." (+Synaptic Edge, +20 Traces, +25 HP)'
      },
      {
        label: 'Hold still and let the lime optical needle touch your forehead.',
        tag: 'HYPERSPACE · CONTACT',
        alignmentDelta: 2,
        grantBoonId: 'surgical_excision',
        grantTraces: 30,
        resonanceBoost: 30,
        followup: 'Cold surgical precision threads straight through your lattice without pain. "Clean incision. Push into Crossing and Breakthrough—we will keep recording." (+Surgical Excision, +30 Traces)'
      }
    ]
  };
}

export function buildMachineElfEncounter(ignoreRoll: boolean): EntityEncounter {
  if (ignoreRoll) {
    return {
      id: 'elf_ignore',
      speaker: 'MACHINE ELVES // [SIGNAL IGNORED]',
      subtitle: 'CHRYSANTHEMUM FOLD · UNTRANSLATED CHATTER',
      portrait: 1,
      accent: '#ff33b8',
      ignored: true,
      lines: [
        'Three flickering, polyhedral figures are tossing impossible origami stars back and forth in the ultraviolet rafters. They notice you step in—pause for half a heartbeat—and then completely ignore you.',
        '"...krr-tla-veth, look at the little wet antenna climbing past The Crossing—no, don’t hand it the seventh torus, it’ll detonate Ego Death right on the carpet—"',
        'They dissolve into silent geometric laughter, turning their backs to fold space inside-out. Two glowing shards tumble off their ledge and clatter onto the floor by your boots.'
      ],
      choices: [
        {
          label: 'Pocket the chasm-blinking Void Step shard they dropped.',
          tag: 'HYPERSPACE · CONTACT',
          alignmentDelta: 2,
          grantBoonId: 'void_step',
          grantTraces: 30,
          resonanceBoost: 35,
          followup: 'They don’t even look back as the impossible crystal snaps into your dash lattice. For a full second, you swear the chamber had six walls instead of four. (+Void Step, +30 Traces)'
        },
        {
          label: 'Leave their toys alone—stabilize your Lucid serotonin tether.',
          tag: 'LUCID · CHEMISTRY',
          alignmentDelta: -1,
          grantBoonId: 'serotonin_surge',
          grantTraces: 20,
          healHp: 35,
          followup: 'Your pulse steadies into crisp clinical clarity. Behind you, the polyhedra vanish without a sound—though one tiny painted spiral eye stays etched on your visor. (+Serotonin Surge, +20 Traces, +35 HP)'
        }
      ]
    };
  }

  return {
    id: 'elf_jester',
    speaker: 'MACHINE ELF // JESTER OF THE FOLD',
    subtitle: 'CHRYSANTHEMUM FOLD · PERIPHERAL PARALLAX',
    portrait: 1,
    accent: '#ffd447',
    lines: [
      'A split-mask diamond visage snaps inches from your visor—bleach-white and pitch-violet halves rotating in directions your optic nerve aches to track.',
      '"OH! You brought a little Prism Blade into the waiting room! How adorable—it still thinks Baseline and Breakthrough are two different rooms!"',
      '"Catch, little traveler! Want a nova core that erupts at 75% Breakthrough, or a cascade that blows Ego Death wide across the whole chamber?"'
    ],
    choices: [
      {
        label: 'Catch the blazing Breakthrough Nova prism core.',
        tag: 'HYPERSPACE · CONTACT',
        alignmentDelta: 2,
        grantBoonId: 'breakthrough_nova',
        grantTraces: 35,
        resonanceBoost: 30,
        followup: '"YES! Surge past 75% into Breakthrough and watch the homing shards sing—then let Ego Death wipe the slate clean!" The jester flips inside-out through its own grin and vanishes. (+Breakthrough Nova, +35 Traces)'
      },
      {
        label: 'Snatch the crackling Ego Cascade core.',
        tag: 'PARADOX · OVERCLOCK',
        alignmentDelta: 1,
        grantBoonId: 'ego_cascade',
        grantTraces: 25,
        resonanceBoost: 45,
        followup: '"Ooh, spicy! Hit 100% Threshold and watch Ego Death ring like a cosmic bell—and refund your surge when a crowd eats the blast!" Its laughter splits into twelve echoing facets. (+Ego Cascade, +25 Traces)'
      }
    ]
  };
}

export function buildIntroLog(): EntityEncounter {
  return {
    id: 'intro_log',
    speaker: 'THRESHOLD LOG // 00:04:12',
    subtitle: 'THRESHOLD SURGE CASCADE INITIATED',
    portrait: 2,
    accent: '#a8ff3e',
    lines: [
      'Pulse: 88 BPM. Tryptamine uptake accelerating. Remind yourself: the clinic floor, the blade, the glass voices—all neurochemistry.',
      'Probably.',
      'Strike fast to surge your Threshold meter from BASELINE through THE CROSSING into BREAKTHROUGH (75%+)—then unleash EGO DEATH at 100% to shatter enemies, clear bullets, and reset to 0% before facing The Default Mode.'
    ],
    choices: [
      {
        label: 'Step into the Synaptic Antechamber.',
        tag: 'BEGIN CHAPTER I',
        alignmentDelta: 0,
        followup: ''
      }
    ]
  };
}

export function buildSanctumEncounter(): EntityEncounter {
  return {
    id: 'sanctum_01',
    speaker: 'THRESHOLD LOG // 00:08:47',
    subtitle: 'THRESHOLD SANCTUM · QUIET BEFORE THE GUARDIAN',
    portrait: 2,
    accent: '#a8ff3e',
    lines: [
      'The corridor noise drops away into a still, salt-white antechamber. No cortisol static. No observation slits—only the slow, steady hum of your own neural lattice before the final door.',
      'Beyond the membrane seal ahead, The Default Mode is already coalescing around your sense of self. One breath to choose how you cross into the guardian chamber:',
      'Recenter your somatic baseline for sustained endurance, or prime the Threshold meter for an immediate Breakthrough assault.'
    ],
    choices: [
      {
        label: 'Anchor your breath and flush cortisol for full-focus recovery.',
        tag: 'LUCID · RECOVERY',
        alignmentDelta: -1,
        grantTraces: 25,
        healHp: 50,
        followup: 'Your heartbeat slows to a measured cadence. Vision sharpens along every edge of the room as damaged pathways knit back together. (+50 HP, +25 Traces)'
      },
      {
        label: 'Overclock the Threshold prism with Breakthrough Nova.',
        tag: 'HIGH RISK · BREAKTHROUGH',
        alignmentDelta: 2,
        grantBoonId: 'breakthrough_nova',
        grantTraces: 30,
        resonanceBoost: 35,
        followup: 'Volatile luminescence floods your blade lattice, priming homing nova shards for 75%+ Breakthrough against the Guardian. (+Breakthrough Nova, +30 Traces)'
      },
      {
        label: 'Saturate the Ego Death capacitor with Ego Cascade.',
        tag: 'HIGH RISK · OVERCLOCK',
        alignmentDelta: 2,
        grantBoonId: 'ego_cascade',
        grantTraces: 30,
        resonanceBoost: 45,
        followup: 'The Threshold meter hums on a knife-edge, primed to detonate an amplified Ego Death shockwave the moment you reach 100%. (+Ego Cascade, +30 Traces)'
      }
    ]
  };
}

