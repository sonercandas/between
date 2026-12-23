export type PortraitId = 0 | 1 | 2 | 3; // 0=Mantis, 1=MachineElf, 2=ThresholdLog, 3=DefaultMode

export interface DialogueChoice {
  label: string;
  tag: string;
  alignmentDelta: number; // negative = Skeptic/Chemistry, positive = Open/Contact
  grantHexId?: string;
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
    num: 1, roman: 'I', name: 'THE THRESHOLD', realm: 'NEUROCHEMISTRY · INSIDE',
    desc: 'Serotonergic cascade. Deep basalt temple of your own Default Mode Network.',
    bossName: 'THE DEFAULT MODE', implemented: true
  },
  {
    num: 2, roman: 'II', name: 'THE CHRYSANTHEMUM', realm: 'THE CROSSING · MEMBRANE',
    desc: 'Geometry tessellates. Translucent observation slits open along the chamber walls.',
    bossName: 'THE OBSERVER’S LENS', implemented: false
  },
  {
    num: 3, roman: 'III', name: 'THE FOLD', realm: 'HYPERSPACE · CONTACT',
    desc: 'Impossible cosmic cathedrals where Machine Elves laugh in the parallax void.',
    bossName: 'THE JESTER OF THE FOLD', implemented: false
  },
  {
    num: 4, roman: 'IV', name: 'BEYOND', realm: 'THE OUTSIDE · UNBOUND',
    desc: 'Where chemistry ends—and whatever has been watching finally steps forward.',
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
  { id: 0, type: 'combat', title: 'SYNAPTIC ANTECHAMBER', subtitle: 'Thought Loops & Cortisol Spikes', waves: 2 },
  { id: 1, type: 'mantis', title: 'OBSERVATION SLIT 04', subtitle: 'Clinical Anomaly — Mantis Surgeon' },
  { id: 2, type: 'combat', title: 'RECEPTOR VAULT', subtitle: 'Static Weavers & Ego Sentinels', waves: 2 },
  { id: 3, type: 'elf',    title: 'CHRYSANTHEMUM FOLD', subtitle: 'Extradimensional Signal — Machine Elves' },
  { id: 4, type: 'boss',   title: 'THE DEFAULT MODE', subtitle: 'Chapter I Guardian', waves: 1 }
];

export function buildMantisEncounter(): EntityEncounter {
  return {
    id: 'mantis_01',
    speaker: 'MANTIS OBSERVER // SPECIMEN LOG 409',
    subtitle: 'BEHIND THE MEMBRANE GLASS',
    portrait: 0,
    accent: '#5effb0',
    lines: [
      'A tall emerald silhouette tilts its triangular head behind a hairline seam in the temple wall. Brass optics click into focus over one dark compound eye.',
      '"Cortical coherence is holding at 68%. Unusual. Most carbon-based vessels dissolve before noticing the glass."',
      '"Remain still. We are calibrating the aperture between your serotonin lattice and the Outer Corridor."'
    ],
    choices: [
      {
        label: '"You’re a hallucination. Just 5-HT2A receptors firing."',
        tag: 'CHEMISTRY · +5-HT2A / +SYNAPTIC ARC',
        alignmentDelta: -1,
        grantHexId: 'serotonin_arc',
        healHp: 25,
        followup: 'Its mandibles vibrate—a dry, clinical note of amusement. "A comforting hypothesis. Let us measure how long you keep it." (+Synaptic Arc & +25 Integrity)'
      },
      {
        label: 'Hold still and let the optical needle touch your lattice.',
        tag: 'CONTACT · MANTIS SURGICAL LENS',
        alignmentDelta: 2,
        grantHexId: 'mantis_excision',
        resonanceBoost: 30,
        followup: 'Cold precision threads straight through your forehead without pain. "Clean incision. Proceed to the Guardian. We will keep recording." (+Mantis Surgical Lens)'
      }
    ]
  };
}

export function buildMachineElfEncounter(ignoreRoll: boolean): EntityEncounter {
  if (ignoreRoll) {
    return {
      id: 'elf_ignore',
      speaker: 'MACHINE ELVES // [UNTRANSLATED]',
      subtitle: 'THE FOLDING CORNER',
      portrait: 1,
      accent: '#ff6ae6',
      ignored: true,
      lines: [
        'Three flickering, four-eyed polyhedral figures are tossing impossible origami stars back and forth in the rafters. They notice you step in—pause for half a heartbeat—and then completely ignore you.',
        '"...krr-tla-veth, look at the little wet antenna blinking again—no, don’t hand it the seventh torus, it dropped the last one—"',
        'They dissolve into silent geometric laughter, turning their backs to fold space into itself. Something warm and singing rolls off their ledge and lands at your boots.'
      ],
      choices: [
        {
          label: 'Pick up the discarded humming Wormhole Hex.',
          tag: 'CONTACT · MACHINE ELF WORMHOLE',
          alignmentDelta: 2,
          grantHexId: 'elf_wormhole',
          resonanceBoost: 35,
          followup: 'They don’t even look back as the impossible hex snaps into your satchel. For a second, you swear the room had six walls instead of four.'
        },
        {
          label: 'Leave it alone—focus on breathing & your chemical tether.',
          tag: 'CHEMISTRY · LUCID STABILIZER + HEAL',
          alignmentDelta: -1,
          grantHexId: 'microdose_calm',
          healHp: 35,
          followup: 'Your heartbeat steadies. Behind you, the polyhedra vanish without a sound—though one faintly drawn eye stays etched on your visor.'
        }
      ]
    };
  }

  return {
    id: 'elf_jester',
    speaker: 'MACHINE ELF // JESTER OF THE FOLD',
    subtitle: 'SPINNING INSIDE YOUR PERIPHERAL VISION',
    portrait: 1,
    accent: '#ff6ae6',
    lines: [
      'A faceted diamond visage snaps inches from your visor—somehow rotating in directions your eyes ache to track.',
      '"OH! You brought a little blade into the waiting room! How adorable—it thinks this is still inside its skull!"',
      '"Catch, little traveler! Want something that breaks your neat little hexagon rules, or something that bites back?"'
    ],
    choices: [
      {
        label: 'Catch the impossible shifting Wormhole Hex.',
        tag: 'CONTACT · MACHINE ELF WORMHOLE',
        alignmentDelta: 2,
        grantHexId: 'elf_wormhole',
        resonanceBoost: 30,
        followup: '"YES! Wire it across the void! Watch what happens when your dash jumps straight into your sword!" It flips inside-out and vanishes.'
      },
      {
        label: 'Grab the crackling crimson Paradox Shard.',
        tag: 'BAD TRIP · PARANOIA THORNS',
        alignmentDelta: 1,
        grantHexId: 'paranoia_spike',
        resonanceBoost: 45,
        followup: '"Ooh, spicy! Afraid of your own shadow? Good—let it bleed shards!" The jester splits into twelve laughing echoes.'
      }
    ]
  };
}

export function buildIntroLog(): EntityEncounter {
  return {
    id: 'intro_log',
    speaker: 'THRESHOLD LOG // 00:04:12',
    subtitle: 'DEFAULT MODE NETWORK — DISSOLUTION INITIATED',
    portrait: 2,
    accent: '#f0b84c',
    lines: [
      'Pulse: 88 BPM. Tryptamine uptake accelerating. Remind yourself: the temple floor, the blade, the voices—all neurochemistry.',
      'Probably.',
      'Clear the chamber ahead, deflect incoming fire with your Prism Blade, and wire your 19-Hex Lattice between rooms.'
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
