export type PortraitId = 0 | 1 | 2 | 3; // 0=Mantis, 1=MachineElf, 2=FieldLog, 3=DefaultMode

export type BoonId =
  | 'psych_bloom'
  | 'crystal_nova'
  | 'psych_resonance'
  | 'disso_float'
  | 'crystal_siphon'
  | 'calm_reset'
  | 'stim_rush'
  | 'stim_barrage'
  | 'stim_surge'
  | 'dmt_fold'
  | 'prism_split'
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
    bossName: 'THE OBSERVER’S LENS', implemented: true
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

export type DosePhase = 'comeup' | 'peak' | 'afterglow';

export interface DosePhaseMeta {
  id: DosePhase;
  label: string;
  accent: string;
  summary: string;
}

export const DOSE_PHASE_META: Record<DosePhase, DosePhaseMeta> = {
  comeup: {
    id: 'comeup',
    label: '▲ COME-UP',
    accent: '#00e5ff',
    summary: 'Onset · +20% Surge gain · -8% foe speed',
  },
  peak: {
    id: 'peak',
    label: '◆ PEAK',
    accent: '#ff2a9d',
    summary: 'Apex · -28% Surge decay · +12% Surge · +18% Traces · +10% foe speed',
  },
  afterglow: {
    id: 'afterglow',
    label: '☀ AFTERGLOW',
    accent: '#34f5a8',
    summary: 'Clarity · +8% Crit · +15% Healing',
  },
};

export function getDosePhaseForRoom(pathIndex: number): DosePhase {
  if (pathIndex <= 2) return 'comeup';
  if (pathIndex <= 6) return 'peak';
  return 'afterglow';
}

export interface ChamberNode {
  id: number;
  type: 'combat' | 'mantis' | 'elf' | 'miniboss' | 'sanctum' | 'boss';
  title: string;
  subtitle: string;
  waves?: number;
}

export const CHAPTER_1_PATH: ChamberNode[] = [
  { id: 0, type: 'combat',   title: 'THE WAITING ROOM',   subtitle: 'Come-Up · Count to Ten · Carrier Wave Hum', waves: 2 },
  { id: 1, type: 'combat',   title: 'PEELING WALLPAPER',  subtitle: 'Come-Up · Twin Floating Slabs · Wide Bridges', waves: 2 },
  { id: 2, type: 'mantis',   title: 'BEHIND THE GLASS',   subtitle: 'Come-Up · Observation Slit — Mantis Observer' },
  { id: 3, type: 'combat',   title: 'CRYSTAL GALLERY',    subtitle: 'Peak · Arena Crystals & Laser Sentinels', waves: 3 },
  { id: 4, type: 'combat',   title: 'CHRYSANTHEMUM EDGE', subtitle: 'Peak · Split Bridges · Patterns Blooming Below', waves: 3 },
  { id: 5, type: 'combat',   title: 'THE MEMBRANE RING',  subtitle: 'Peak · Open Floor · Almost Through', waves: 3 },
  { id: 6, type: 'miniboss', title: 'THE CALIBRATOR',     subtitle: 'Peak · Mid-Boss Gatekeeper of the Waiting Room', waves: 1 },
  { id: 7, type: 'elf',      title: 'FOLDING RAFTERS',    subtitle: 'Afterglow · Impossible Origami — Machine Elves' },
  { id: 8, type: 'sanctum',  title: 'THE STILLNESS',      subtitle: 'Afterglow · Quiet Before Your Own Ego Fights Back' },
  { id: 9, type: 'boss',     title: 'THE DEFAULT MODE',   subtitle: 'Afterglow · Chapter I Boss · Holding Onto Waking', waves: 1 }
];

export function buildMantisEncounter(loopIndex = 1): EntityEncounter {
  const isLoop = loopIndex > 1;
  return {
    id: 'mantis_01',
    speaker: 'MANTIS OBSERVER // #409',
    subtitle: isLoop
      ? `LOOP ${loopIndex} · BACK ON THE OBSERVATION TABLE`
      : 'BEHIND THE GLASS · STRANGELY FAMILIAR',
    portrait: 0,
    accent: '#2ef2ff',
    lines: isLoop
      ? [
          `The tall, pale-green figure taps the glass twice as you step back into the hall. "Loop ${loopIndex}. Your Default Mode got louder, didn’t it?"`,
          '"Hold still—I can sharpen your optics, cut a clean resonance slit into your finisher, or steady your nervous system. Pick what you need."',
        ]
      : [
          'A tall, pale-green figure leans close to a narrow strip of glass. You get a sudden, weird jolt of déjà vu—like you’ve been on this exact table before.',
          '"You didn’t forget to breathe. You’re fine. Welcome back—you usually don’t make it this far before panicking."',
          '"Hold still a second. Let me make one surgical adjustment before your Default Mode tries to pull you home."',
        ],
    choices: [
      {
        label: 'Lean closer to the glass and inspect its surgical gifts.',
        tag: 'OPEN MANTIS BLESSINGS (3 UNIQUE)',
        alignmentDelta: 1,
        grantTraces: 20,
        followup: '',
      },
    ],
  };
}

export function buildMachineElfEncounter(ignoreRoll: boolean, loopIndex = 1): EntityEncounter {
  if (ignoreRoll) {
    return {
      id: 'elf_ignore',
      speaker: 'MACHINE ELVES // [IGNORING YOU]',
      subtitle:
        loopIndex > 1
          ? `LOOP ${loopIndex} · FOLDING RAFTERS`
          : 'FOLDING RAFTERS · TOO BUSY PLAYING',
      portrait: 1,
      accent: '#ff33b8',
      ignored: true,
      lines: [
        'Three flickering, jeweled little figures are tossing self-folding golden toys back and forth up on the ceiling. They spot you walk in, pause for half a second—and go right back to ignoring you.',
        '"...oh look, the tourist is back—no, don’t show it the singing cube yet, it’s still carrying a weapon around like it’s a video game—"',
        'They giggle silently and fold straight through a wall that wasn’t there a second ago, leaving three glowing toys humming by your boots.',
      ],
      choices: [
        {
          label: 'Inspect the three impossible toys they left on the floor.',
          tag: 'OPEN MACHINE ELF BLESSINGS (3 UNIQUE)',
          alignmentDelta: 1,
          grantTraces: 25,
          followup: '',
        },
      ],
    };
  }

  return {
    id: 'elf_jester',
    speaker: 'MACHINE ELF // THE JESTER',
    subtitle:
      loopIndex > 1
        ? `LOOP ${loopIndex} · "OH! YOU CAME BACK!"`
        : 'FOLDING RAFTERS · "LOOK AT THIS!"',
    portrait: 1,
    accent: '#ffd447',
    lines: [
      'A spinning, jewel-faceted mask pops up two inches from your face—grinning with way too much excitement.',
      '"LOOK! Look what I made! No, don’t blink—look at it again, it’s already something else! Why are you holding a blade in the waiting room?!"',
      '"Here, catch! Pick ONE of my toys—bouncing origami shots, a singing dash-cube, or a full breakthrough carnival!"',
    ],
    choices: [
      {
        label: 'Hold out your hand and pick one of its glowing toys.',
        tag: 'OPEN MACHINE ELF BLESSINGS (3 UNIQUE)',
        alignmentDelta: 2,
        grantTraces: 25,
        followup: '',
      },
    ],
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
      'Then your room peeled back like wallpaper and dropped you here. Slot Compounds into Slash, Cast & Dash, or leave slots empty to fuel a stronger DMT Seal after beating The Default Mode.',
      'Beat the Guardian to seal an organ with DMT, then choose: step deeper into the next Endless Loop, or Extract & bank a +50% Trace bonus.',
    ],
    choices: [
      {
        label: 'Step into the Waiting Room.',
        tag: 'START LOOP I',
        alignmentDelta: 0,
        followup: '',
      },
    ],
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
      'Right behind the next door is The Default Mode—the part of your own mind trying to yank you back awake.',
    ],
    choices: [
      {
        label: 'Step up to the Clinical Fountain and prepare.',
        tag: 'OPEN PREPARATION CHOICES',
        alignmentDelta: 0,
        followup: '',
      },
    ],
  };
}

export const CHAPTER_2_PATH: ChamberNode[] = [
  { id: 0, type: 'combat',   title: 'THE STAINED MEMBRANE',     subtitle: 'Come-Up · Jade Glass & Blooming Petals', waves: 2 },
  { id: 1, type: 'combat',   title: 'PETAL CLOISTER',           subtitle: 'Come-Up · Chromatic Lotuses & Glass Lancers', waves: 2 },
  { id: 2, type: 'mantis',   title: 'BEYOND THE GLASS',         subtitle: 'Come-Up · Observation Dome — Mantis Observer' },
  { id: 3, type: 'combat',   title: 'REFRACTORY NAVE',          subtitle: 'Peak · Cathedral Prism Corridors', waves: 3 },
  { id: 4, type: 'combat',   title: 'CHRYSANTHEMUM GARDEN',     subtitle: 'Peak · Living Mandala Courtyards', waves: 3 },
  { id: 5, type: 'combat',   title: 'APEX GALLERY',             subtitle: 'Peak · High Dome · Final Trial', waves: 3 },
  { id: 6, type: 'miniboss', title: 'THE KALEIDOSCOPE WARDEN',  subtitle: 'Peak · Mid-Boss Six-Vane Rose Gatekeeper', waves: 1 },
  { id: 7, type: 'elf',      title: 'ORIGAMI BELFRY',           subtitle: 'Afterglow · Stained Belfry — Machine Elves' },
  { id: 8, type: 'sanctum',  title: 'THE BLOOMING STILLNESS',   subtitle: 'Afterglow · Quiet Before The Observer Opens' },
  { id: 9, type: 'boss',     title: 'THE OBSERVER’S LENS',      subtitle: 'Afterglow · Chapter II Boss · Living Cathedral Iris', waves: 1 },
];

export function getChapterPath(chapter: 1 | 2): ChamberNode[] {
  return chapter === 2 ? CHAPTER_2_PATH : CHAPTER_1_PATH;
}

export function buildCh2ArrivalLog(): EntityEncounter {
  return {
    id: 'ch2_arrival',
    speaker: 'MEMORY NOTE // CHRYSANTHEMUM',
    subtitle: 'CHAPTER II · THROUGH THE MEMBRANE',
    portrait: 2,
    accent: '#34f5a8',
    lines: [
      'The white Waiting Room peels open like stained glass. Beneath your boots, a massive jade-and-gold chrysanthemum turns slowly in the dark.',
      'The monsters here hit harder and move in tighter mandalas—try linking packs with Empathogen Cast shots and Prism crystals so every strike echoes through the room.',
      'At the top of the dome waits The Observer’s Lens. Break through its iris phases to seal another organ or extract with a massive bonus.',
    ],
    choices: [
      {
        label: 'Step into the Stained Membrane.',
        tag: 'ENTER CHAPTER II',
        alignmentDelta: 1,
        followup: '',
      },
    ],
  };
}

export function buildCh2MantisEncounter(loopIndex = 1): EntityEncounter {
  return {
    id: 'mantis_ch2',
    speaker: 'MANTIS OBSERVER // #409',
    subtitle:
      loopIndex > 1
        ? `CH. II · LOOP ${loopIndex} · DOME OBSERVATION`
        : 'CH. II · OUT FROM BEHIND THE GLASS',
    portrait: 0,
    accent: '#34f5a8',
    lines: [
      'There is no glass separating you now. The tall green Mantis stands calmly under the emerald stained-glass arch, clicking softly as rose-gold light washes over its arms.',
      '"Good. You made it past your own Default Mode. That part of you hates letting go."',
      '"The Observer’s Lens watches everything in here. Let me make one more calibration before you climb to the dome."',
    ],
    choices: [
      {
        label: 'Accept another calibration from the Mantis.',
        tag: 'OPEN MANTIS BLESSINGS (3 UNIQUE)',
        alignmentDelta: 1,
        grantTraces: 35,
        followup: '',
      },
    ],
  };
}

export function buildCh2ElfEncounter(ignoreRoll: boolean, loopIndex = 1): EntityEncounter {
  return {
    id: ignoreRoll ? 'elf_ch2_quiet' : 'elf_ch2_belfry',
    speaker: ignoreRoll ? 'MACHINE ELVES // BELFRY CHOIR' : 'MACHINE ELF // BELFRY JESTER',
    subtitle:
      loopIndex > 1
        ? `CH. II · LOOP ${loopIndex} · ORIGAMI BELFRY`
        : 'CH. II · ORIGAMI BELFRY',
    portrait: 1,
    accent: '#ffd447',
    ignored: ignoreRoll,
    lines: ignoreRoll
      ? [
          'High up among the stained-glass ribs, the Machine Elves are weaving gold light into impossible humming flowers. They drop three glowing toys down to your ledge without missing a note.',
        ]
      : [
          '"OH! You broke the white room! We LOVE when someone breaks the white room!" The jeweled mask does a joyful flip inside a ring of emerald glass.',
          '"Grab a bigger toy—the big eye upstairs blinks lasers if you stare straight at it!"',
        ],
    choices: [
      {
        label: 'Claim one of the glowing belfry gifts.',
        tag: 'OPEN MACHINE ELF BLESSINGS (3 UNIQUE)',
        alignmentDelta: 2,
        grantTraces: 40,
        followup: '',
      },
    ],
  };
}

