export type PortraitId = 0 | 1 | 2 | 3; // 0=Mantis, 1=MachineElf, 2=ThresholdLog, 3=DefaultMode

export type BoonId =
  | 'synaptic_edge'
  | 'phase_detonation'
  | 'surgical_excision'
  | 'hyper_nova'
  | 'void_step'
  | 'serotonin_surge'
  | 'gravity_scalpel';

export interface DialogueChoice {
  label: string;
  tag: string;
  alignmentDelta: number; // negative = Skeptic/Lucid Chemistry, positive = Open/Hyperspace Contact
  /** Valid Boon IDs: 'synaptic_edge' | 'phase_detonation' | 'surgical_excision' | 'hyper_nova' | 'void_step' | 'serotonin_surge' | 'gravity_scalpel' */
  grantBoonId?: string;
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
    num: 1, roman: 'I', name: 'THE THRESHOLD', realm: 'LUCID / HYPERSPACE · INSIDE',
    desc: 'Serotonergic cascade across two overlapping frequencies inside your own Default Mode Network.',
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
  type: 'combat' | 'mantis' | 'elf' | 'boss';
  title: string;
  subtitle: string;
  waves?: number;
}

export const CHAPTER_1_PATH: ChamberNode[] = [
  { id: 0, type: 'combat', title: 'SYNAPTIC ANTECHAMBER', subtitle: 'Lucid Cortisol Loops & Static Nodes', waves: 2 },
  { id: 1, type: 'mantis', title: 'OBSERVATION SLIT 04', subtitle: 'Clinical Anomaly — Mantis Lab Observer' },
  { id: 2, type: 'combat', title: 'PRISM VAULT', subtitle: 'Refractive Mirrors & Dual-Frequency Sentinels', waves: 2 },
  { id: 3, type: 'elf',    title: 'CHRYSANTHEMUM FOLD', subtitle: 'Hyperspace Signal — Machine Elves' },
  { id: 4, type: 'boss',   title: 'THE DEFAULT MODE', subtitle: 'Chapter I Guardian · Frequency Convergence', waves: 1 }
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
      '"Cortical coherence is holding at 68% across both Lucid and Hyperspace bands. Unusual. Most carbon vessels dissolve before noticing the glass."',
      '"Remain still. We are logging your phase-inversion rate between the synaptic chamber and the Outer Corridor."'
    ],
    choices: [
      {
        label: '"You’re an endogenous artifact. Just 5-HT2A receptors firing."',
        tag: 'LUCID · CHEMISTRY',
        alignmentDelta: -1,
        grantBoonId: 'synaptic_edge',
        grantTraces: 20,
        healHp: 25,
        followup: 'Its mandibles vibrate—a dry, clinical note of amusement—while its stylus underlines a row on the glass. "A comforting hypothesis. Let us measure how sharp your Lucid edge remains." (+Synaptic Edge, +20 Traces, +25 HP)'
      },
      {
        label: 'Hold still and let the lime optical needle touch your forehead.',
        tag: 'HYPERSPACE · CONTACT',
        alignmentDelta: 2,
        grantBoonId: 'surgical_excision',
        grantTraces: 30,
        resonanceBoost: 30,
        followup: 'Cold surgical precision threads straight through your lattice without pain. "Clean incision. Proceed to the Prism Vault. We will keep recording." (+Surgical Excision, +30 Traces)'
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
        '"...krr-tla-veth, look at the little wet antenna blinking between frequencies—no, don’t hand it the seventh torus, it dropped the last one—"',
        'They dissolve into silent geometric laughter, turning their backs to fold space inside-out. Two glowing shards tumble off their ledge and clatter onto the floor by your boots.'
      ],
      choices: [
        {
          label: 'Pocket the phase-warping Void Step shard they dropped.',
          tag: 'HYPERSPACE · CONTACT',
          alignmentDelta: 2,
          grantBoonId: 'void_step',
          grantTraces: 30,
          resonanceBoost: 35,
          followup: 'They don’t even look back as the impossible crystal snaps into your frequency band. For a full second, you swear the chamber had six walls instead of four.'
        },
        {
          label: 'Leave their toys alone—stabilize your Lucid serotonin tether.',
          tag: 'LUCID · CHEMISTRY',
          alignmentDelta: -1,
          grantBoonId: 'serotonin_surge',
          grantTraces: 20,
          healHp: 35,
          followup: 'Your pulse steadies into crisp clinical clarity. Behind you, the polyhedra vanish without a sound—though one tiny painted spiral eye stays etched on your visor.'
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
      '"OH! You brought a little Prism Blade into the waiting room! How adorable—it still thinks Lucid and Hyperspace are two different rooms!"',
      '"Catch, little traveler! Want a starburst that blows the membrane wide open, or a scalpel that bends gravity until it screams?"'
    ],
    choices: [
      {
        label: 'Catch the blazing Hyper Nova prism core.',
        tag: 'HYPERSPACE · CONTACT',
        alignmentDelta: 2,
        grantBoonId: 'hyper_nova',
        grantTraces: 35,
        resonanceBoost: 30,
        followup: '"YES! Shatter it through a Prism Mirror and watch both frequencies light up!" The jester flips inside-out through its own grin and vanishes.'
      },
      {
        label: 'Snatch the crackling Gravity Scalpel shard.',
        tag: 'PARADOX · OVERCLOCK',
        alignmentDelta: 1,
        grantBoonId: 'gravity_scalpel',
        grantTraces: 25,
        resonanceBoost: 45,
        followup: '"Ooh, spicy! A blade that folds gravity like wet paper—good, let the static bleed!" Its laughter splits into twelve echoing facets.'
      }
    ]
  };
}

export function buildIntroLog(): EntityEncounter {
  return {
    id: 'intro_log',
    speaker: 'THRESHOLD LOG // 00:04:12',
    subtitle: 'TWO-FREQUENCY DISSOLUTION INITIATED',
    portrait: 2,
    accent: '#a8ff3e',
    lines: [
      'Pulse: 88 BPM. Tryptamine uptake accelerating. Remind yourself: the clinic floor, the blade, the glass voices—all neurochemistry.',
      'Probably.',
      'Flip between Lucid and Hyperspace frequencies to breach matched shields, refract Cast bolts through Prism Mirrors, and claim Boons before facing The Default Mode.'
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
