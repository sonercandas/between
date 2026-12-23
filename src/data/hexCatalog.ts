export type HexCategory = 'chemistry' | 'entity' | 'paradox';
export type PortKind = 'melee' | 'cast' | 'dash';

export interface HexDef {
  id: string;
  name: string;
  short: string;
  glyph: string;
  category: HexCategory;
  color: string;
  desc: string;
  /** Port-specific adaptive effects so every Hex works on SLASH, CAST, and DASH */
  portEffects: {
    melee: string;
    cast: string;
    dash: string;
  };
  /** Modifiers accumulated when energy flows through this Hex from a Port */
  mods: {
    dmgMult?: number;      // e.g. 0.45 adds +45% dmg to this port's chain
    splitCount?: number;   // splits projectiles or fires extra blade waves
    echoDelay?: boolean;   // replays the attack 0.45s later as a spectral echo
    chainArc?: number;     // jumps lightning to N nearby enemies
    sporeInfect?: boolean; // plants exploding mycelial spores on hit
    bladeWave?: boolean;   // melee swings emit piercing cosmic crescent waves
    gravityPull?: boolean; // pulls nearby foes inward on hit
    orbitBlades?: number;  // spawns N spinning ophanim eye-blades around player
    resonanceGain?: number;// bonus Breakthrough Resonance per hit
    dashClone?: boolean;   // dash leaves a detonating afterimage clone
    pierce?: number;       // extra projectile pierce
    critBonus?: number;    // flat crit chance bonus
    wormhole?: boolean;    // Entity Hex: jumps pulse to all other Wormholes / opposite edge!
    recurse?: boolean;     // Entity Hex: re-triggers adjacent upstream hexes at 65% power
    exciseAmp?: boolean;   // Mantis Hex: amplifies all neighbors by +70%
    breakthroughX2?: boolean; // doubles chain power during Breakthrough Surge!
    paranoiaThorns?: boolean; // Bad-Trip Hex: fires retaliatory shards when grazed/hit
    egoCrit?: boolean;     // Bad-Trip Hex: +110% dmg when below 50% Integrity
    deflectAmp?: boolean;  // Deflecting bullets fires this branch at 2x power!
    vampShield?: boolean;  // Restores Integrity shards on Lucid kills
  };
}

export const HEX_CATALOG: Record<string, HexDef> = {
  ht2a_amp: {
    id: 'ht2a_amp', name: '5-HT2A Amplifier', short: '5-HT2A', glyph: '◈', category: 'chemistry', color: '#3ec6e8',
    desc: 'Amplifies raw signal damage (+45%) and Breakthrough Resonance (+6).',
    portEffects: {
      melee: 'Slashes deal +45% damage & charge +6 Resonance.',
      cast: 'Cast bolts deal +45% damage & charge +6 Resonance.',
      dash: 'Dash bursts deal +45% damage & charge +6 Resonance.'
    },
    mods: { dmgMult: 0.45, resonanceGain: 6 }
  },
  prism_split: {
    id: 'prism_split', name: 'Prism Splitter', short: 'PRISM', glyph: '❖', category: 'chemistry', color: '#58e2ff',
    desc: 'Refracts any wired action into extra multi-angle prism bolts & shards.',
    portEffects: {
      melee: 'Slashes burst +2 extra prism shards outward.',
      cast: 'Splits your Cast into +2 extra fan bolts.',
      dash: 'Dashing scatters 3 prism shards in your wake.'
    },
    mods: { splitCount: 2 }
  },
  blade_wave: {
    id: 'blade_wave', name: 'Kinetic Crescent', short: 'WAVE', glyph: '☽', category: 'chemistry', color: '#f0b84c',
    desc: 'Channels kinetic energy into piercing cosmic crescent waves (+20% DMG).',
    portEffects: {
      melee: 'Slashes launch piercing cosmic crescent waves.',
      cast: 'Bolts widen into piercing crescent waves (+20% DMG).',
      dash: 'Dashing fires twin crescent waves behind you.'
    },
    mods: { bladeWave: true, dmgMult: 0.2 }
  },
  time_echo: {
    id: 'time_echo', name: 'Time Echo', short: 'ECHO', glyph: '◎', category: 'chemistry', color: '#7a8bff',
    desc: 'Replays the wired Port action 0.45s later as a phantom temporal echo.',
    portEffects: {
      melee: 'Replays your slash 0.45s later as a phantom strike.',
      cast: 'Replays your Cast volley 0.45s later from a phantom echo.',
      dash: 'Replays your Dash pulse & wake 0.45s later.'
    },
    mods: { echoDelay: true }
  },
  mycelial_spore: {
    id: 'mycelial_spore', name: 'Mycelial Bloom', short: 'SPORE', glyph: '✿', category: 'chemistry', color: '#4cd99b',
    desc: 'Infects struck foes with bioluminescent spores that detonate on death.',
    portEffects: {
      melee: 'Slashes infect foes with exploding spores (+15% DMG).',
      cast: 'Cast bolts plant exploding spores on hit (+15% DMG).',
      dash: 'Dash shockwaves seed nearby foes with spores (+15% DMG).'
    },
    mods: { sporeInfect: true, dmgMult: 0.15 }
  },
  serotonin_arc: {
    id: 'serotonin_arc', name: 'Synaptic Arc', short: 'ARC', glyph: '⚡', category: 'chemistry', color: '#6ae0ff',
    desc: 'Snaps bio-electric chain lightning across up to 2 nearby enemies.',
    portEffects: {
      melee: 'Slashes arc chain lightning across 2 nearby foes.',
      cast: 'Cast impacts jump lightning to 2 nearby foes.',
      dash: 'Dashing zaps nearby enemies with chain lightning.'
    },
    mods: { chainArc: 2 }
  },
  gravity_well: {
    id: 'gravity_well', name: 'Gravity Fold', short: 'WELL', glyph: '◉', category: 'chemistry', color: '#b474ff',
    desc: 'Folds local space to vacuum-pull enemies inward (+1 Pierce).',
    portEffects: {
      melee: 'Slashes vacuum-pull nearby enemies inward.',
      cast: 'Bolts pierce +1 and pull foes together on impact.',
      dash: 'Dashing pulls nearby foes into your wake.'
    },
    mods: { gravityPull: true, pierce: 1 }
  },
  void_clone: {
    id: 'void_clone', name: 'Dissociative Echo', short: 'CLONE', glyph: '✦', category: 'chemistry', color: '#d866c4',
    desc: 'Leaves unstable void phantoms that detonate for +25% bonus power.',
    portEffects: {
      melee: 'Every 3rd combo hit leaves an exploding phantom.',
      cast: 'Cast bolts leave a detonating void echo on impact.',
      dash: 'Phase Dash leaves a shimmering clone that explodes.'
    },
    mods: { dashClone: true, dmgMult: 0.25 }
  },
  deflect_cap: {
    id: 'deflect_cap', name: 'Reflex Capacitor', short: 'PARRY', glyph: '⬡', category: 'chemistry', color: '#ffd978',
    desc: 'Turns incoming danger into supercharged counter-strikes (+15% Crit).',
    portEffects: {
      melee: 'Bullet deflects deal 2x damage & +15% Crit.',
      cast: 'Cast bolts accelerate & gain +15% Crit +1 Pierce.',
      dash: 'Grazing bullets while dashing fires a counter-bolt.'
    },
    mods: { deflectAmp: true, critBonus: 0.15 }
  },
  microdose_calm: {
    id: 'microdose_calm', name: 'Lucid Stabilizer', short: 'LUCID', glyph: '✧', category: 'chemistry', color: '#7ef2c2',
    desc: 'Restores Integrity on Lucid kills and sharpens strikes (+20% Crit).',
    portEffects: {
      melee: 'Slash kills restore Integrity & grant +20% Crit.',
      cast: 'Cast kills restore Integrity & grant +20% Crit.',
      dash: 'Dash kills restore Integrity & grant +20% Crit.'
    },
    mods: { vampShield: true, critBonus: 0.2 }
  },

  // EXTRADIMENSIONAL ENTITY HEXES (Mantis Surgeons & Machine Elves!)
  elf_wormhole: {
    id: 'elf_wormhole', name: 'Machine Elf Wormhole', short: 'WORM', glyph: '∞', category: 'entity', color: '#ff6ae6',
    desc: 'Teleports Lattice energy to any other Wormhole or opposite Hex (+8 Resonance).',
    portEffects: {
      melee: 'Bridges Slash energy across the Lattice (+8 Resonance).',
      cast: 'Bridges Cast energy across the Lattice (+8 Resonance).',
      dash: 'Bridges Dash energy across the Lattice (+8 Resonance).'
    },
    mods: { wormhole: true, resonanceGain: 8 }
  },
  mantis_excision: {
    id: 'mantis_excision', name: 'Mantis Surgical Lens', short: 'LENS', glyph: '⟐', category: 'entity', color: '#5effb0',
    desc: 'Amplifies every touching Hex by +70% power, +35% DMG, and +2 Pierce.',
    portEffects: {
      melee: 'Boosts touching Hexes +70% on Slash (+35% DMG, +2 Pierce).',
      cast: 'Boosts touching Hexes +70% on Cast (+35% DMG, +2 Pierce).',
      dash: 'Boosts touching Hexes +70% on Dash (+35% DMG, +2 Pierce).'
    },
    mods: { exciseAmp: true, pierce: 2, dmgMult: 0.35 }
  },
  ophanim_orbit: {
    id: 'ophanim_orbit', name: 'Ophanim Halo', short: 'HALO', glyph: '❂', category: 'entity', color: '#ffe184',
    desc: 'Manifests 2 orbiting golden eye-blades whenever the wired Port triggers.',
    portEffects: {
      melee: 'Slashes summon 2 orbiting sacred eye-blades.',
      cast: 'Casting summons 2 orbiting sacred eye-blades.',
      dash: 'Dashing summons 2 orbiting sacred eye-blades.'
    },
    mods: { orbitBlades: 2 }
  },
  recursive_mirror: {
    id: 'recursive_mirror', name: 'Recursive Mirror', short: 'LOOP', glyph: '⧖', category: 'entity', color: '#c484ff',
    desc: 'Multiplies this Port branch by 1.45x total power (+65% base DMG).',
    portEffects: {
      melee: 'Multiplies Slash chain 1.45x (+65% base DMG).',
      cast: 'Multiplies Cast chain 1.45x (+65% base DMG).',
      dash: 'Multiplies Dash chain 1.45x (+65% base DMG).'
    },
    mods: { recurse: true, dmgMult: 0.65 }
  },
  dmt_catalyst: {
    id: 'dmt_catalyst', name: 'DMT Breakthrough Seed', short: 'VEIL', glyph: '✴', category: 'entity', color: '#ff90f0',
    desc: 'Doubles (2x) branch power & shots during Breakthrough Surge (+12 Resonance).',
    portEffects: {
      melee: 'Doubles Slash power in Breakthrough (+12 Resonance).',
      cast: 'Doubles Cast bolts & power in Breakthrough (+12 Resonance).',
      dash: 'Doubles Dash power in Breakthrough (+12 Resonance).'
    },
    mods: { breakthroughX2: true, resonanceGain: 12 }
  },

  // BAD-TRIP / PARADOX HEXES (High Risk, Huge Scaling!)
  paranoia_spike: {
    id: 'paranoia_spike', name: 'Paranoia Thorns', short: 'THORN', glyph: '✹', category: 'paradox', color: '#ff5274',
    desc: 'Fires 6 retaliatory jagged shards when grazed or hit (+35% DMG).',
    portEffects: {
      melee: 'Slashes gain +35% DMG & burst 6 thorns when hit.',
      cast: 'Bolts gain +35% DMG & burst 6 thorns when hit.',
      dash: 'Dash bursts gain +35% DMG & fire 6 thorns if grazed.'
    },
    mods: { paranoiaThorns: true, dmgMult: 0.35 }
  },
  ego_fracture: {
    id: 'ego_fracture', name: 'Ego Fracture', short: 'EGO', glyph: '☍', category: 'paradox', color: '#ff7052',
    desc: 'Grants +30% Crit always and +110% power below 50% Integrity.',
    portEffects: {
      melee: 'Slashes gain +30% Crit & +110% DMG under 50% HP.',
      cast: 'Bolts gain +30% Crit & +110% DMG under 50% HP.',
      dash: 'Dash bursts gain +30% Crit & +110% DMG under 50% HP.'
    },
    mods: { egoCrit: true, critBonus: 0.3 }
  }
};

export interface AxialSlot {
  idx: number;
  q: number;
  r: number;
  ring: 0 | 1 | 2;
  fixedPort?: PortKind; // 3 fixed Origin Ports on ring 1!
}

/** 19-Hex Sacred Geometry Lattice (Radius 2: 1 Core + 6 Inner + 12 Outer) */
export const LATTICE_SLOTS: AxialSlot[] = (() => {
  const slots: AxialSlot[] = [];
  let idx = 0;
  for (let q = -2; q <= 2; q++) {
    for (let r = -2; r <= 2; r++) {
      const s = -q - r;
      const dist = Math.max(Math.abs(q), Math.abs(r), Math.abs(s));
      if (dist <= 2) {
        let fixedPort: PortKind | undefined;
        // Symmetric triad of Action Origin Ports around the Core:
        if (q === 0 && r === -1) fixedPort = 'melee';
        if (q === 1 && r === 0) fixedPort = 'cast';
        if (q === -1 && r === 1) fixedPort = 'dash';
        slots.push({ idx: idx++, q, r, ring: dist as 0 | 1 | 2, fixedPort });
      }
    }
  }
  return slots;
})();

const DIRS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]];

export function hexNeighbors(slotIdx: number): number[] {
  const s = LATTICE_SLOTS[slotIdx];
  const res: number[] = [];
  for (const [dq, dr] of DIRS) {
    const found = LATTICE_SLOTS.find(x => x.q === s.q + dq && x.r === s.r + dr);
    if (found) res.push(found.idx);
  }
  return res;
}

export interface CompiledPortChain {
  port: PortKind;
  visitedSlots: number[];
  edges: [number, number][];
  dmgMult: number;
  splitCount: number;
  echoDelay: boolean;
  chainArc: number;
  sporeInfect: boolean;
  bladeWave: boolean;
  gravityPull: boolean;
  orbitBlades: number;
  resonanceGain: number;
  dashClone: boolean;
  pierce: number;
  critChance: number;
  breakthroughX2: boolean;
  paranoiaThorns: boolean;
  egoCrit: boolean;
  deflectAmp: boolean;
  vampShield: boolean;
}

/**
 * Evaluates energy pulse flow outward from MELEE, CAST, and DASH ports through wired Hexes!
 * Supports adjacency chains, Mantis Lens neighbor amps, and Machine Elf Wormhole jumps.
 */
export function compileLattice(board: (string | null)[]): Record<PortKind, CompiledPortChain> {
  const result = {} as Record<PortKind, CompiledPortChain>;

  for (const port of ['melee', 'cast', 'dash'] as PortKind[]) {
    const origin = LATTICE_SLOTS.find(s => s.fixedPort === port)!;
    const visited = new Set<number>([origin.idx]);
    const queue: number[] = [origin.idx];
    const edges: [number, number][] = [];
    const activeHexIds: { slot: number; def: HexDef }[] = [];

    while (queue.length > 0) {
      const cur = queue.shift()!;
      const curDef = board[cur] ? HEX_CATALOG[board[cur]!] : null;

      // Normal adjacent neighbors (never cross into another fixed Port directly)
      for (const nb of hexNeighbors(cur)) {
        if (visited.has(nb)) continue;
        const nbSlot = LATTICE_SLOTS[nb];
        if (nbSlot.fixedPort) continue;
        const hid = board[nb];
        if (!hid || !HEX_CATALOG[hid]) continue;
        visited.add(nb);
        edges.push([cur, nb]);
        activeHexIds.push({ slot: nb, def: HEX_CATALOG[hid] });
        queue.push(nb);
      }

      // Machine Elf Wormhole: teleports energy to opposite hex (-q, -r) OR any other Wormhole!
      if (curDef?.mods.wormhole) {
        const s = LATTICE_SLOTS[cur];
        for (const other of LATTICE_SLOTS) {
          if (visited.has(other.idx) || other.fixedPort) continue;
          const ohid = board[other.idx];
          if (!ohid || !HEX_CATALOG[ohid]) continue;
          const isOpp = other.q === -s.q && other.r === -s.r;
          const isOtherWorm = HEX_CATALOG[ohid].mods.wormhole;
          if (isOpp || isOtherWorm) {
            visited.add(other.idx);
            edges.push([cur, other.idx]);
            activeHexIds.push({ slot: other.idx, def: HEX_CATALOG[ohid] });
            queue.push(other.idx);
          }
        }
      }
    }

    const chain: CompiledPortChain = {
      port,
      visitedSlots: Array.from(visited),
      edges,
      dmgMult: 1.0,
      splitCount: 0,
      echoDelay: false,
      chainArc: 0,
      sporeInfect: false,
      bladeWave: false,
      gravityPull: false,
      orbitBlades: 0,
      resonanceGain: 0,
      dashClone: false,
      pierce: 0,
      critChance: 0.08,
      breakthroughX2: false,
      paranoiaThorns: false,
      egoCrit: false,
      deflectAmp: false,
      vampShield: false
    };

    // Check Mantis Surgical Lens adjacency bonuses
    const lensBoostSlots = new Set<number>();
    for (const item of activeHexIds) {
      if (item.def.mods.exciseAmp) {
        for (const nb of hexNeighbors(item.slot)) lensBoostSlots.add(nb);
      }
    }

    for (const item of activeHexIds) {
      const m = item.def.mods;
      const mult = lensBoostSlots.has(item.slot) ? 1.7 : 1.0;
      if (m.dmgMult) chain.dmgMult += m.dmgMult * mult;
      if (m.splitCount) chain.splitCount += m.splitCount;
      if (m.echoDelay) chain.echoDelay = true;
      if (m.chainArc) chain.chainArc += m.chainArc;
      if (m.sporeInfect) chain.sporeInfect = true;
      if (m.bladeWave) chain.bladeWave = true;
      if (m.gravityPull) chain.gravityPull = true;
      if (m.orbitBlades) chain.orbitBlades += m.orbitBlades;
      if (m.resonanceGain) chain.resonanceGain += m.resonanceGain * mult;
      if (m.dashClone) chain.dashClone = true;
      if (m.pierce) chain.pierce += m.pierce;
      if (m.critBonus) chain.critChance += m.critBonus;
      if (m.breakthroughX2) chain.breakthroughX2 = true;
      if (m.paranoiaThorns) chain.paranoiaThorns = true;
      if (m.egoCrit) chain.egoCrit = true;
      if (m.deflectAmp) chain.deflectAmp = true;
      if (m.vampShield) chain.vampShield = true;
    }

    // Recursive Mirror amplifies accumulated dmgMult by another +45%!
    if (activeHexIds.some(i => i.def.mods.recurse)) {
      chain.dmgMult *= 1.45;
    }

    result[port] = chain;
  }

  return result;
}
