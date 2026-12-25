export type PortraitId = 0 | 1 | 2 | 3; // 0=Mantis, 1=MachineElf, 2=FieldLog, 3=DefaultMode

export type BoonId =
  | 'kinetic_sweep'
  | 'crystal_siphon'
  | 'calm_reset'
  | 'precision_cut'
  | 'prism_split'
  | 'ego_surge'
  | 'blink_step'
  | 'crystal_nova'
  | 'breakthrough_shards';

export interface DialogueChoice {
  label: string;
  tag: string;
  alignmentDelta: number; // negative = Skeptic/Lucid, positive = Open/Contact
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
    num: 1, roman: 'I', name: 'THE WAITING ROOM', realm: 'BASELINE · CARRIER WAVE · BREAKTHROUGH',
    desc: 'Your bedroom peels back like wallpaper. Past the rising high-pitched hum sits a clean, impossible hall—and your own Default Mode trying to pull you back.',
    bossName: 'THE DEFAULT MODE', implemented: true
  },
  {
    num: 2, roman: 'II', name: 'THE CHRYSANTHEMUM', realm: 'MEMBRANE · STAINED-GLASS DOME',
    desc: 'The spinning floral mandala opens wide. The Mantis step out from behind the glass and greet you like an old friend.',
    bossName: 'THE OBSERVER’S LENS', implemented: false
  },
  {
    num: 3, roman: 'III', name: 'THE PLAYROOM', realm: 'JEWEL CATHEDRAL · MACHINE ELVES',
    desc: 'A sunlit hall of impossible folding origami where Machine Elves sing shapes into existence and gravity is optional.',
    bossName: 'THE JESTER OF THE FOLD', implemented: false
  },
  {
    num: 4, roman: 'IV', name: 'THE OTHER SIDE', realm: 'BEYOND THE GLASS · UNBOUND',
    desc: 'Where "is this just my brain?" stops mattering—and you finally meet whoever left the door open.',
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
  { id: 0, type: 'combat',   title: 'THE WAITING ROOM',   subtitle: 'Count to Ten · Carrier Wave Hum', waves: 2 },
  { id: 1, type: 'combat',   title: 'PEELING WALLPAPER',  subtitle: 'Twin Floating Slabs · Wide Bridges', waves: 3 },
  { id: 2, type: 'mantis',   title: 'BEHIND THE GLASS',   subtitle: 'Observation Slit — Mantis Observer' },
  { id: 3, type: 'combat',   title: 'CRYSTAL GALLERY',    subtitle: 'Arena Crystals & Laser Sentinels', waves: 3 },
  { id: 4, type: 'miniboss', title: 'THE CALIBRATOR',     subtitle: 'Mid-Boss · Gatekeeper of the Waiting Room', waves: 1 },
  { id: 5, type: 'elf',      title: 'FOLDING RAFTERS',    subtitle: 'Impossible Origami — Machine Elves' },
  { id: 6, type: 'combat',   title: 'CHRYSANTHEMUM EDGE', subtitle: 'Split Bridges · Patterns Blooming Below', waves: 3 },
  { id: 7, type: 'combat',   title: 'THE MEMBRANE RING',  subtitle: 'Open Floor · Almost Through', waves: 3 },
  { id: 8, type: 'sanctum',  title: 'THE STILLNESS',      subtitle: 'Quiet Before Your Own Ego Fights Back' },
  { id: 9, type: 'boss',     title: 'THE DEFAULT MODE',   subtitle: 'Chapter I Boss · Holding Onto Waking', waves: 1 }
];

export function buildMantisEncounter(): EntityEncounter {
  return {
    id: 'mantis_01',
    speaker: 'MANTIS OBSERVER // #409',
    subtitle: 'BEHIND THE GLASS · STRANGELY FAMILIAR',
    portrait: 0,
    accent: '#2ef2ff',
    lines: [
      'A tall, pale-green figure leans close to a narrow strip of glass. You get a sudden, weird jolt of déjà vu—like you’ve been on this exact table before.',
      '"You didn’t forget to breathe. You’re fine. Welcome back—you usually don’t make it this far before panicking."',
      '"Hold still a second. Look at the crystals in the next room and tell me what you see."'
    ],
    choices: [
      {
        label: '"Wait—I’ve never been here. You’re just my own brain."',
        tag: 'SKEPTIC · LUCID',
        alignmentDelta: -1,
        grantBoonId: 'kinetic_sweep',
        grantTraces: 20,
        healHp: 25,
        followup: 'Its head tilts with gentle amusement. "You say that every time. Keep your swing steady—your Default Mode is waiting ahead to drag you home." (+Steady Sweep, +20 Traces, +25 HP)'
      },
      {
        label: 'Relax your shoulders and let it tap the glass.',
        tag: 'OPEN · CONTACT',
        alignmentDelta: 2,
        grantBoonId: 'prism_split',
        grantTraces: 30,
        resonanceBoost: 25,
        followup: 'A cool golden flash ripples behind your eyes. "Good. Shoot any crystal now—watch the light split into beams." (+Prism Split, +30 Traces)'
      }
    ]
  };
}

export function buildMachineElfEncounter(ignoreRoll: boolean): EntityEncounter {
  if (ignoreRoll) {
    return {
      id: 'elf_ignore',
      speaker: 'MACHINE ELVES // [IGNORING YOU]',
      subtitle: 'FOLDING RAFTERS · TOO BUSY PLAYING',
      portrait: 1,
      accent: '#ff33b8',
      ignored: true,
      lines: [
        'Three flickering, jeweled little figures are tossing self-folding golden toys back and forth up on the ceiling. They spot you walk in, pause for half a second—and go right back to ignoring you.',
        '"...oh look, the tourist is back—no, don’t show it the singing cube yet, it’s still carrying a sword around like it’s a video game—"',
        'They giggle silently and fold themselves straight through a wall that wasn’t there a second ago. One bright shard falls off their ledge by your boots.'
      ],
      choices: [
        {
          label: 'Pick up the impossibly folded shard they dropped.',
          tag: 'OPEN · CONTACT',
          alignmentDelta: 2,
          grantBoonId: 'blink_step',
          grantTraces: 30,
          resonanceBoost: 30,
          followup: 'It hums in your palm and snaps into your dash. For a split second, you can see the back of your own head. (+Fold Step, +30 Traces)'
        },
        {
          label: 'Leave their weird toy alone and steady your breathing.',
          tag: 'SKEPTIC · LUCID',
          alignmentDelta: -1,
          grantBoonId: 'calm_reset',
          grantTraces: 20,
          healHp: 35,
          followup: 'The room stops spinning. Up in the rafters, they’re gone—except for a tiny smiling eye blinking from the tile. (+Calm Reset, +20 Traces, +35 HP)'
        }
      ]
    };
  }

  return {
    id: 'elf_jester',
    speaker: 'MACHINE ELF // THE JESTER',
    subtitle: 'FOLDING RAFTERS · "LOOK AT THIS!"',
    portrait: 1,
    accent: '#ffd447',
    lines: [
      'A spinning, jewel-faceted mask pops up two inches from your face—grinning with way too much excitement.',
      '"LOOK! Look what I made! No, don’t blink—look at it again, it’s already something else! Why are you holding a blade in the waiting room?!"',
      '"Here, catch! Want crystals that explode into rings, or shards that sing when you break through?"'
    ],
    choices: [
      {
        label: 'Catch the exploding Crystal Nova toy.',
        tag: 'OPEN · VISUAL CORTEX',
        alignmentDelta: 2,
        grantBoonId: 'crystal_nova',
        grantTraces: 35,
        resonanceBoost: 25,
        followup: '"YES! Shoot a crystal and watch the whole floor light up! Pay attention, don’t miss it!" It flips inside-out through its own grin and pops away. (+Crystal Nova, +35 Traces)'
      },
      {
        label: 'Catch the humming Breakthrough Nova core.',
        tag: 'OPEN · LIMBIC CORE',
        alignmentDelta: 1,
        grantBoonId: 'breakthrough_shards',
        grantTraces: 30,
        resonanceBoost: 35,
        followup: '"OOH, good one! Push past 75%, let the carrier wave snap, and watch the shapes fly!" Its laugh echoes from every corner at once. (+Breakthrough Nova, +30 Traces)'
      }
    ]
  };
}

export function buildIntroLog(): EntityEncounter {
  return {
    id: 'intro_log',
    speaker: 'MEMORY NOTE // 00:00:10',
    subtitle: 'THIRD BREATH · CARRIER WAVE',
    portrait: 2,
    accent: '#a8ff3e',
    lines: [
      'You remember taking a deep breath, counting to ten, and hearing a faint high-pitched ring—the carrier wave.',
      'Then your room peeled back like wallpaper and dropped you here. Strangely, it feels more real than where you just came from.',
      'Fight fast to ride the wave into BREAKTHROUGH (75%+). At 100%, let go with EGO DEATH to blast the room, wipe bullets, and reset to 0%.'
    ],
    choices: [
      {
        label: 'Step into the Waiting Room.',
        tag: 'START CHAPTER I',
        alignmentDelta: 0,
        followup: ''
      }
    ]
  };
}

export function buildSanctumEncounter(): EntityEncounter {
  return {
    id: 'sanctum_01',
    speaker: 'MEMORY NOTE // STILLNESS',
    subtitle: 'THE QUIET BEFORE THE DOOR',
    portrait: 2,
    accent: '#a8ff3e',
    lines: [
      'The carrier wave drops into pure, crystal stillness. Just a quiet white room and a warm gold glow humming under the tiles.',
      'Right behind the next door is The Default Mode—the part of your own mind trying to yank you back awake. Pick how you want to face it:'
    ],
    choices: [
      {
        label: 'Take a slow breath and let the stillness heal you.',
        tag: 'RECOVERY · +50 HP',
        alignmentDelta: -1,
        grantTraces: 25,
        healHp: 50,
        followup: 'Your heartbeat steadies. Everything in the room looks razor-sharp—more real than real. (+50 HP, +25 Traces)'
      },
      {
        label: 'Wire your Visual Cortex with Crystal Siphon.',
        tag: 'VISUAL · GRAVITY VORTEX',
        alignmentDelta: 1,
        grantBoonId: 'crystal_siphon',
        grantTraces: 30,
        resonanceBoost: 25,
        followup: 'Now shooting a crystal creates a wide gravity vortex that vacuums enemies right into the center. (+Crystal Siphon, +30 Traces)'
      },
      {
        label: 'Boost your Limbic Core with Shockwave Amp.',
        tag: 'LIMBIC · EGO DEATH',
        alignmentDelta: 2,
        grantBoonId: 'ego_surge',
        grantTraces: 30,
        resonanceBoost: 35,
        followup: 'Your Ego Death blast feels deeper and wider—ready to crack The Default Mode open. (+Shockwave Amp, +30 Traces)'
      }
    ]
  };
}
