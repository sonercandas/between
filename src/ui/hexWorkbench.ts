import './workbench.css';
import { compileLattice, CompiledPortChain, HEX_CATALOG, HexDef, hexNeighbors, LATTICE_SLOTS, PortKind } from '../data/hexCatalog';
import { SFX } from '../audio/synth';

const PORT_COLORS: Record<PortKind, string> = {
  melee: '#f0b84c',
  cast: '#44dcff',
  dash: '#e664d8'
};

const PORT_LABELS: Record<PortKind, string> = {
  melee: 'SLASH',
  cast: 'CAST',
  dash: 'DASH'
};

const GUIDE_STORAGE_KEY = 'between_wb_guide_seen_v1';
const CORE_SLOT_IDX = 9; // q=0, r=0 — touches SLASH, CAST, and DASH simultaneously

function readGuideSeen(): boolean {
  try {
    return window.localStorage.getItem(GUIDE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function writeGuideSeen(): void {
  try {
    window.localStorage.setItem(GUIDE_STORAGE_KEY, '1');
  } catch {
    // Ignore storage errors in restricted environments
  }
}

interface ArenaSlash {
  x: number;
  y: number;
  r: number;
  angle: number;
  spread: number;
  life: number;
  maxLife: number;
  color: string;
  isEcho?: boolean;
}

interface ArenaBolt {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  pierceLeft: number;
  hitSet: Set<number>;
  isWave: boolean;
  isEcho: boolean;
  isShard?: boolean;
  spawnedVoid?: boolean;
  dmg: number;
  chain: CompiledPortChain;
  life: number;
}

interface ArenaArc {
  pts: { x: number; y: number }[];
  life: number;
  maxLife: number;
  color: string;
}

interface ArenaRing {
  x: number;
  y: number;
  r: number;
  maxR: number;
  life: number;
  maxLife: number;
  color: string;
}

interface ArenaClone {
  x: number;
  y: number;
  timer: number;
  maxTimer: number;
  chain: CompiledPortChain;
  label?: string;
}

interface ArenaOrbit {
  angle: number;
  life: number;
  maxLife: number;
}

interface ArenaEcho {
  timer: number;
  fn: () => void;
}

interface ArenaAfterimage {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  color: string;
}

interface ArenaParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface ArenaFloater {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface ArenaDummy {
  idx: number;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  hitFlash: number;
  jiggle: number;
  spores: number;
  sporeTimer: number;
}

interface MiniArenaState {
  time: number;
  shake: number;
  heroX: number;
  heroY: number;
  heroHomeX: number;
  slashAnim: number;
  castAnim: number;
  dashAnim: number;
  meleeCombo: number;
  echoGhostTimer: number;
  echoGhostX: number;
  dummies: ArenaDummy[];
  slashes: ArenaSlash[];
  bolts: ArenaBolt[];
  arcs: ArenaArc[];
  rings: ArenaRing[];
  clones: ArenaClone[];
  orbits: ArenaOrbit[];
  echoes: ArenaEcho[];
  afterimages: ArenaAfterimage[];
  particles: ArenaParticle[];
  floaters: ArenaFloater[];
  stars: { x: number; y: number; ph: number; col: string }[];
  lastStatus: string;
}

export class HexWorkbench {
  private container: HTMLElement;
  private board: (string | null)[];
  private satchel: string[];
  private selectedHexId: string | null = null;
  private selectedFromSlot: number | null = null;
  private onChanged: () => void;
  private onClose: () => void;

  private guideStep: 0 | 1 | 2 | 3 = 0;
  private animId: number | null = null;
  private arena: MiniArenaState;

  constructor(
    container: HTMLElement,
    board: (string | null)[],
    satchel: string[],
    onChanged: () => void,
    onClose: () => void
  ) {
    this.container = container;
    this.board = board;
    this.satchel = satchel;
    this.onChanged = onChanged;
    this.onClose = onClose;
    this.guideStep = readGuideSeen() ? 0 : 1;
    this.arena = this.createArenaState();
  }

  private createArenaState(): MiniArenaState {
    const stars: { x: number; y: number; ph: number; col: string }[] = [];
    const cols = ['#58e8ff', '#e664d8', '#f0b84c', '#7a8bff'];
    for (let i = 0; i < 22; i++) {
      stars.push({
        x: (i * 53 + 17) % 240,
        y: (i * 31 + 9) % 102,
        ph: i * 0.7,
        col: cols[i % cols.length]
      });
    }
    return {
      time: 0,
      shake: 0,
      heroX: 44,
      heroY: 66,
      heroHomeX: 44,
      slashAnim: 0,
      castAnim: 0,
      dashAnim: 0,
      meleeCombo: 2,
      echoGhostTimer: 0,
      echoGhostX: 44,
      dummies: [
        { idx: 0, x: 162, y: 65, homeX: 162, homeY: 65, hitFlash: 0, jiggle: 0, spores: 0, sporeTimer: 0 },
        { idx: 1, x: 208, y: 58, homeX: 208, homeY: 58, hitFlash: 0, jiggle: 0, spores: 0, sporeTimer: 0 }
      ],
      slashes: [],
      bolts: [],
      arcs: [],
      rings: [],
      clones: [],
      orbits: [],
      echoes: [],
      afterimages: [],
      particles: [],
      floaters: [],
      stars,
      lastStatus: 'READY — TAP TEST BUTTON'
    };
  }

  public sync(board: (string | null)[], satchel: string[]) {
    this.board = board;
    this.satchel = satchel;
    this.selectedHexId = null;
    this.selectedFromSlot = null;
    this.render();
  }

  private stopAnim() {
    if (this.animId !== null) {
      cancelAnimationFrame(this.animId);
      this.animId = null;
    }
  }

  private axialToPixel(q: number, r: number, cx: number, cy: number, size: number) {
    const x = cx + size * Math.sqrt(3) * (q + r / 2);
    const y = cy + size * 1.5 * r;
    return { x, y };
  }

  private hexPoints(cx: number, cy: number, r: number): string {
    const pts: string[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 180) * (60 * i - 30);
      pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
    }
    return pts.join(' ');
  }

  private getSlotPorts(compiled: Record<PortKind, CompiledPortChain>, slotIdx: number): PortKind[] {
    return (['melee', 'cast', 'dash'] as PortKind[]).filter(p => compiled[p].visitedSlots.includes(slotIdx));
  }

  private canSlotWire(compiled: Record<PortKind, CompiledPortChain>, slotIdx: number, hexId: string | null): boolean {
    const slot = LATTICE_SLOTS[slotIdx];
    if (!slot || slot.fixedPort) return false;
    // Check adjacent slots for a fixed port or already-wired slot
    for (const nb of hexNeighbors(slotIdx)) {
      const nbSlot = LATTICE_SLOTS[nb];
      if (nbSlot.fixedPort) return true;
      if ((['melee', 'cast', 'dash'] as PortKind[]).some(p => compiled[p].visitedSlots.includes(nb))) {
        return true;
      }
    }
    // Check Wormhole reachability
    if (hexId && HEX_CATALOG[hexId]?.mods.wormhole) {
      for (const other of LATTICE_SLOTS) {
        if (other.fixedPort) continue;
        const ohid = this.board[other.idx];
        if (!ohid || !HEX_CATALOG[ohid]) continue;
        const isWired = (['melee', 'cast', 'dash'] as PortKind[]).some(p => compiled[p].visitedSlots.includes(other.idx));
        if (!isWired) continue;
        if ((other.q === -slot.q && other.r === -slot.r) || HEX_CATALOG[ohid].mods.wormhole) {
          return true;
        }
      }
    }
    return false;
  }

  private simulatePlacementPorts(hexId: string, targetSlotIdx: number, fromSlotIdx: number | null): PortKind[] {
    const sim = this.board.slice();
    if (fromSlotIdx !== null) sim[fromSlotIdx] = sim[targetSlotIdx] ?? null;
    sim[targetSlotIdx] = hexId;
    const simCompiled = compileLattice(sim);
    return this.getSlotPorts(simCompiled, targetSlotIdx);
  }

  private buildAdaptiveCardHtml(def: HexDef, activePorts: PortKind[]): string {
    return `
      <div class="wb-adaptive-card">
        ${(['melee', 'cast', 'dash'] as PortKind[])
          .map(p => {
            const isActive = activePorts.includes(p);
            return `
              <div class="wb-adapt-row port-${p} ${isActive ? 'is-active' : 'is-dim'}">
                <span class="wb-adapt-port">${PORT_LABELS[p]}</span>
                <span class="wb-adapt-text">${def.portEffects[p]}</span>
                <span class="wb-adapt-state">${isActive ? 'ACTIVE' : 'IDLE'}</span>
              </div>
            `;
          })
          .join('')}
      </div>
    `;
  }

  private buildInspectHtml(
    compiled: Record<PortKind, CompiledPortChain>,
    hexId: string | null,
    slotIdx: number | null,
    hoverTargetSlot: number | null
  ): string {
    // Hovering an open/target slot while a Hex is selected
    if (this.selectedHexId && hoverTargetSlot !== null && !LATTICE_SLOTS[hoverTargetSlot].fixedPort) {
      const selDef = HEX_CATALOG[this.selectedHexId];
      if (selDef) {
        const previewPorts = this.simulatePlacementPorts(this.selectedHexId, hoverTargetSlot, this.selectedFromSlot);
        const slotLabel = hoverTargetSlot === CORE_SLOT_IDX ? 'CORE' : `SLOT #${hoverTargetSlot + 1}`;
        const statusBadge =
          previewPorts.length === 3
            ? `<span class="ins-status all-3">ALL 3 PORTS ACTIVE</span>`
            : previewPorts.length > 0
              ? `<span class="ins-status wired">${previewPorts.length}/3 PORTS ACTIVE</span>`
              : `<span class="ins-status unwired">UNWIRED HERE</span>`;
        return `
          <div class="ins-head">
            <span class="ins-title" style="color:${selDef.color}">${selDef.glyph} ${selDef.name} → ${slotLabel}</span>
            <span class="ins-badges">${statusBadge}<span class="ins-cat">${selDef.category.toUpperCase()}</span></span>
          </div>
          <div class="ins-desc">${selDef.desc}</div>
          ${this.buildAdaptiveCardHtml(selDef, previewPorts)}
        `;
      }
    }

    if (hexId && HEX_CATALOG[hexId]) {
      const d = HEX_CATALOG[hexId];
      if (slotIdx !== null) {
        const activePorts = this.getSlotPorts(compiled, slotIdx);
        const isSelOnBoard = this.selectedFromSlot === slotIdx;
        const slotLabel = slotIdx === CORE_SLOT_IDX ? 'CORE' : `SLOT #${slotIdx + 1}`;
        const statusBadge = isSelOnBoard
          ? `<span class="ins-status selected">SELECTED · TAP TO UNEQUIP</span>`
          : activePorts.length === 3
            ? `<span class="ins-status all-3">ALL 3 PORTS ACTIVE</span>`
            : activePorts.length > 0
              ? `<span class="ins-status wired">${activePorts.length}/3 ACTIVE · ${slotLabel}</span>`
              : `<span class="ins-status unwired">UNWIRED · MOVE NEAR PORT</span>`;
        return `
          <div class="ins-head">
            <span class="ins-title" style="color:${d.color}">${d.glyph} ${d.name}</span>
            <span class="ins-badges">${statusBadge}<span class="ins-cat">${d.category.toUpperCase()}</span></span>
          </div>
          <div class="ins-desc">${d.desc}</div>
          ${this.buildAdaptiveCardHtml(d, activePorts)}
        `;
      }
      // Satchel Hex inspection
      const touchesCore = !this.board[CORE_SLOT_IDX];
      const tipBadge = touchesCore
        ? `<span class="ins-status hint">PLACE ON CORE FOR ALL 3</span>`
        : `<span class="ins-status hint">HOVER SLOT TO PREVIEW</span>`;
      return `
        <div class="ins-head">
          <span class="ins-title" style="color:${d.color}">${d.glyph} ${d.name}</span>
          <span class="ins-badges">${tipBadge}<span class="ins-cat">${d.category.toUpperCase()}</span></span>
        </div>
        <div class="ins-desc">${d.desc}</div>
        ${this.buildAdaptiveCardHtml(d, [])}
      `;
    }

    return `
      <div class="ins-head">
        <span class="ins-title" style="color:#58e8ff">◈ ADAPTIVE 19-HEX LATTICE</span>
        <span class="ins-cat">NO WRONG SLOTS</span>
      </div>
      <div class="ins-desc">Every Hex adapts to whichever Port powers it (<b>SLASH</b>, <b>CAST</b>, or <b>DASH</b>)—no wrong slots! Hover or tap any Hex to inspect all 3 Port behaviors, or wire into <b>CORE</b> to light up all three.</div>
    `;
  }

  private updateInspectPanel(
    compiled: Record<PortKind, CompiledPortChain>,
    hexId: string | null,
    slotIdx: number | null,
    hoverTargetSlot: number | null
  ) {
    const el = this.container.querySelector('#wb-inspect');
    if (el) {
      el.innerHTML = this.buildInspectHtml(compiled, hexId, slotIdx, hoverTargetSlot);
    }
  }

  private buildGuideBannerHtml(): string {
    if (this.guideStep === 0) return '';
    if (this.guideStep === 1) {
      return `
        <div class="wb-guide-banner" id="wb-guide-banner">
          <div class="wb-guide-copy">
            <span class="wb-guide-badge">STEP 1/3 · ADAPTIVE PORTS</span>
            <span class="wb-guide-text">Every Hex adapts to whichever Port powers it (<b>SLASH</b>, <b>CAST</b>, or <b>DASH</b>)—no wrong slots! Place one in the center <b>CORE</b> to trigger all three.</span>
          </div>
          <div class="wb-guide-btns">
            <button class="bw-btn primary wb-guide-next" id="wb-guide-next">NEXT STEP →</button>
            <button class="bw-btn wb-guide-skip" id="wb-guide-skip">SKIP</button>
          </div>
        </div>
      `;
    }
    if (this.guideStep === 2) {
      return `
        <div class="wb-guide-banner" id="wb-guide-banner">
          <div class="wb-guide-copy">
            <span class="wb-guide-badge">STEP 2/3 · WIRE THE CENTER CORE</span>
            <span class="wb-guide-text">Tap the glowing Hex in your Satchel, then tap the pulsing <b>CORE</b> slot to power <b>SLASH</b>, <b>CAST</b>, and <b>DASH</b> all at once!</span>
          </div>
          <div class="wb-guide-btns">
            ${this.satchel.length === 0 ? '<button class="bw-btn primary wb-guide-next" id="wb-guide-next">NEXT STEP →</button>' : ''}
            <button class="bw-btn wb-guide-skip" id="wb-guide-skip">SKIP</button>
          </div>
        </div>
      `;
    }
    return `
      <div class="wb-guide-banner" id="wb-guide-banner">
        <div class="wb-guide-copy">
          <span class="wb-guide-badge">STEP 3/3 · TEST YOUR ENGINE</span>
          <span class="wb-guide-text">Click <b>TEST SLASH</b> or <b>TEST CAST</b> below to watch your wired Hex combo fire live on the target dummy!</span>
        </div>
        <div class="wb-guide-btns">
          <button class="bw-btn primary wb-guide-next" id="wb-guide-finish">GOT IT — FINISH GUIDE</button>
        </div>
      </div>
    `;
  }

  public render() {
    this.stopAnim();

    const compiled = compileLattice(this.board);
    const cx = 185, cy = 148, hexR = 26;

    // Group edges so shared edges across multiple ports render cleanly side-by-side
    const edgePortMap = new Map<string, PortKind[]>();
    for (const port of ['melee', 'cast', 'dash'] as PortKind[]) {
      for (const [a, b] of compiled[port].edges) {
        const key = `${a}-${b}`;
        const list = edgePortMap.get(key) ?? [];
        list.push(port);
        edgePortMap.set(key, list);
      }
    }

    let edgesSvg = '';
    for (const port of ['melee', 'cast', 'dash'] as PortKind[]) {
      const col = PORT_COLORS[port];
      for (const [a, b] of compiled[port].edges) {
        const sa = LATTICE_SLOTS[a], sb = LATTICE_SLOTS[b];
        const pa = this.axialToPixel(sa.q, sa.r, cx, cy, hexR + 2);
        const pb = this.axialToPixel(sb.q, sb.r, cx, cy, hexR + 2);
        const dx = pb.x - pa.x;
        const dy = pb.y - pa.y;
        const dist = Math.hypot(dx, dy) || 1;
        const nx = -dy / dist;
        const ny = dx / dist;
        const isWormhole = dist > hexR * 2.6;

        const group = edgePortMap.get(`${a}-${b}`) ?? [port];
        const idxInGroup = group.indexOf(port);
        const offsetAmt = (idxInGroup - (group.length - 1) / 2) * 3.0;
        const x1 = pa.x + nx * offsetAmt;
        const y1 = pa.y + ny * offsetAmt;
        const x2 = pb.x + nx * offsetAmt;
        const y2 = pb.y + ny * offsetAmt;

        if (isWormhole) {
          const mx = (x1 + x2) / 2 + nx * 24;
          const my = (y1 + y2) / 2 + ny * 24;
          const dPath = `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
          edgesSvg += `
            <path d="${dPath}" fill="none" stroke="#ff6ae6" stroke-width="4" stroke-opacity="0.28" class="energy-wire-glow"/>
            <path d="${dPath}" fill="none" stroke="#ff6ae6" stroke-width="2.2" stroke-opacity="0.92" stroke-linecap="round" class="energy-wormhole-beads"/>
          `;
        } else {
          edgesSvg += `
            <line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${col}" stroke-width="5" stroke-opacity="0.28" class="energy-wire-glow"/>
            <line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${col}" stroke-width="2.6" stroke-opacity="0.95" stroke-linecap="round" class="energy-wire-beads"/>
          `;
        }
      }
    }

    let hexesSvg = '';
    let spotlightsSvg = '';
    for (const slot of LATTICE_SLOTS) {
      const { x, y } = this.axialToPixel(slot.q, slot.r, cx, cy, hexR + 2);
      const hid = this.board[slot.idx];
      const def = hid ? HEX_CATALOG[hid] : null;
      const isSelected = this.selectedFromSlot === slot.idx;
      const slotPorts = this.getSlotPorts(compiled, slot.idx);
      const isWired = Boolean(slot.fixedPort) || slotPorts.length > 0;
      const isUnwiredPlaced = Boolean(def && !slot.fixedPort && !isWired);
      const canWireHere = Boolean(this.selectedHexId && !slot.fixedPort && this.canSlotWire(compiled, slot.idx, this.selectedHexId));

      let fill = slot.ring === 0 ? 'rgba(34,38,72,0.92)' : 'rgba(15,18,35,0.9)';
      let stroke = 'rgba(110,126,178,0.42)';
      let inner = '';

      if (slot.fixedPort) {
        const pc = PORT_COLORS[slot.fixedPort];
        fill = 'rgba(18,22,44,0.97)';
        stroke = pc;
        inner = `
          <text x="${x}" y="${y - 1}" text-anchor="middle" fill="${pc}" font-size="9.5" font-weight="900" letter-spacing="1">${PORT_LABELS[slot.fixedPort]}</text>
          <text x="${x}" y="${y + 10}" text-anchor="middle" fill="rgba(255,255,255,0.62)" font-size="6.8" font-weight="800">PORT</text>
        `;
      } else if (def) {
        fill = isUnwiredPlaced ? 'rgba(20,22,36,0.88)' : 'rgba(24,28,56,0.96)';
        stroke = isSelected ? '#ffffff' : (isUnwiredPlaced ? 'rgba(255,122,138,0.65)' : def.color);

        const portDots = slotPorts
          .map((p, idx) => {
            const dx = (idx - (slotPorts.length - 1) / 2) * 6.5;
            return `<circle cx="${(x + dx).toFixed(1)}" cy="${(y - 14.5).toFixed(1)}" r="2.2" fill="${PORT_COLORS[p]}" />`;
          })
          .join('');

        const unwiredBadge = isUnwiredPlaced
          ? `<g class="unwired-badge">
               <rect x="${(x - 19).toFixed(1)}" y="${(y + 13).toFixed(1)}" width="38" height="9.5" rx="3" fill="#26101b" stroke="#ff7a8a" stroke-width="0.9"/>
               <text x="${x}" y="${(y + 20).toFixed(1)}" text-anchor="middle" fill="#ff94a2" font-size="6.2" font-weight="900" letter-spacing="0.4">UNWIRED</text>
             </g>`
          : '';

        inner = `
          ${portDots}
          <text x="${x}" y="${y + 1}" text-anchor="middle" fill="${def.color}" font-size="14" class="hex-glyph">${def.glyph}</text>
          <text x="${x}" y="${y + 12}" text-anchor="middle" fill="#eef4ff" font-size="6.8" font-weight="800" letter-spacing="0.4" class="hex-short">${def.short}</text>
          ${unwiredBadge}
        `;
      } else if (slot.ring === 0) {
        inner = `
          <text x="${x}" y="${y + 1}" text-anchor="middle" fill="rgba(240,184,76,0.82)" font-size="7.5" font-weight="900" letter-spacing="0.8">CORE</text>
          <text x="${x}" y="${y + 10}" text-anchor="middle" fill="rgba(240,184,76,0.48)" font-size="5.8" font-weight="800">ALL 3</text>
        `;
      }

      const sw = isSelected ? 3 : (slot.fixedPort || (def && isWired) ? 2.2 : 1.15);
      const dimGuide = this.guideStep === 1 && !slot.fixedPort ? 'guide-dim-slot' : '';
      const classes = [
        'hex-slot',
        slot.fixedPort ? 'is-port' : '',
        isUnwiredPlaced ? 'is-unwired' : '',
        canWireHere && !def ? 'can-wire' : '',
        dimGuide
      ]
        .filter(Boolean)
        .join(' ');

      hexesSvg += `
        <g class="${classes}" data-slot="${slot.idx}">
          <polygon points="${this.hexPoints(x, y, hexR - 1)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" class="hex-poly" />
          ${inner}
        </g>`;

      // Tutorial Spotlights rendered above all hexes
      if (this.guideStep === 1 && slot.fixedPort) {
        const pc = PORT_COLORS[slot.fixedPort];
        spotlightsSvg += `
          <polygon points="${this.hexPoints(x, y, hexR + 3.5)}" fill="none" stroke="${pc}" stroke-width="2.4" class="hex-spotlight-ring"/>
        `;
      } else if (this.guideStep === 2 && slot.idx === CORE_SLOT_IDX) {
        spotlightsSvg += `
          <polygon points="${this.hexPoints(x, y, hexR + 4)}" fill="none" stroke="#ffe184" stroke-width="2.8" class="hex-spotlight-ring"/>
          <circle cx="${x}" cy="${y}" r="${hexR + 7}" fill="none" stroke="rgba(255,225,132,0.55)" stroke-dasharray="4 3" stroke-width="1.6" class="hex-spotlight-ring"/>
        `;
      }
    }

    // Determine which satchel item gets the Step 2 tutorial glow
    let guideSatchelIdx = -1;
    if (this.guideStep === 2 && this.satchel.length > 0) {
      const pref = this.satchel.indexOf('ht2a_amp');
      guideSatchelIdx = pref >= 0 ? pref : 0;
    }

    const portSummary = (port: PortKind) => {
      const c = compiled[port];
      const tags: string[] = [`${Math.round(c.dmgMult * 100)}% PWR`];
      if (c.bladeWave) tags.push('WAVE');
      if (c.splitCount > 0) tags.push(`+${c.splitCount} SPLIT`);
      if (c.echoDelay) tags.push('ECHO');
      if (c.chainArc > 0) tags.push(`ARC×${c.chainArc}`);
      if (c.sporeInfect) tags.push('SPORE');
      if (c.gravityPull) tags.push('GRAV');
      if (c.orbitBlades > 0) tags.push(`HALO×${c.orbitBlades}`);
      if (c.dashClone) tags.push('CLONE');
      if (c.deflectAmp) tags.push('2× PARRY');
      if (c.vampShield) tags.push('LUCID');
      if (c.paranoiaThorns) tags.push('THORNS');
      if (c.egoCrit) tags.push('EGO');
      if (c.pierce > 0) tags.push(`+${c.pierce} PRC`);
      if (c.critChance > 0.085) tags.push(`+${Math.round((c.critChance - 0.08) * 100)}% CRIT`);
      if (c.breakthroughX2) tags.push('2× VEIL');
      return `<div class="port-stat"><span class="p-dot" style="background:${PORT_COLORS[port]}"></span><b>${PORT_LABELS[port]}</b>: ${tags.join(' · ')}</div>`;
    };

    const initialInspectHtml = this.buildInspectHtml(compiled, this.selectedHexId, this.selectedFromSlot, null);

    this.container.innerHTML = `
      <div class="wb-shell wb-v2">
        <div class="wb-head">
          <div>
            <div class="wb-kicker">19-HEX SACRED GEOMETRY LATTICE</div>
            <div class="wb-title">WIRE NEUROCHEMISTRY &amp; ENTITY HEXES</div>
          </div>
          <div class="wb-head-actions">
            <button class="bw-btn wb-guide-btn ${this.guideStep > 0 ? 'active' : ''}" id="wb-guide">? GUIDE</button>
            <button class="bw-btn primary" id="wb-close">RETURN TO CHAMBER [TAB]</button>
          </div>
        </div>

        ${this.buildGuideBannerHtml()}

        <div class="wb-body">
          <div class="wb-left">
            <svg viewBox="45 20 280 256" class="hex-svg">
              <circle cx="${cx}" cy="${cy}" r="126" fill="none" stroke="rgba(96,224,255,0.14)" stroke-dasharray="3 6"/>
              <circle cx="${cx}" cy="${cy}" r="74" fill="none" stroke="rgba(240,184,76,0.18)" />
              ${edgesSvg}
              ${hexesSvg}
              ${spotlightsSvg}
            </svg>
            <div class="wb-hint">${this.selectedHexId
              ? `SELECTED: <b>${HEX_CATALOG[this.selectedHexId].name}</b> — Tap a dashed slot to wire${this.selectedFromSlot !== null ? ' (or tap same slot to unequip)' : ''}`
              : 'Tap a Hex in your Satchel or on the Lattice to wire next to SLASH, CAST, or DASH'}</div>
          </div>

          <div class="wb-right">
            <div class="wb-section-lbl">COMPILED SIGNAL OUTPUT</div>
            <div class="port-stats">
              ${portSummary('melee')}
              ${portSummary('cast')}
              ${portSummary('dash')}
            </div>

            <div class="wb-section-lbl">HEX SATCHEL (${this.satchel.length})</div>
            <div class="satchel-grid">
              ${this.satchel.length === 0
                ? '<div class="satchel-empty">All acquired Hexes are wired onto the Lattice.</div>'
                : this.satchel.map((id, i) => {
                    const d = HEX_CATALOG[id];
                    const sel = this.selectedHexId === id && this.selectedFromSlot === null;
                    const guideGlow = i === guideSatchelIdx && !sel ? 'guide-satchel-glow' : '';
                    return `<button class="satchel-chip ${sel ? 'sel' : ''} ${guideGlow} cat-${d.category}" data-sat="${i}" style="border-color:${sel ? '#fff' : d.color}">
                      <span class="s-glyph" style="color:${d.color}">${d.glyph}</span>
                      <span class="s-name">${d.short}</span>
                    </button>`;
                  }).join('')}
            </div>

            <div class="wb-inspect" id="wb-inspect">
              ${initialInspectHtml}
            </div>

            <div class="wb-arena-box">
              <div class="wb-arena-head">
                <span>LIVE TEST-FIRE MINI-ARENA</span>
                <span class="wb-arena-status" id="wb-arena-status">${this.arena.lastStatus}</span>
              </div>
              <div class="wb-arena-row">
                <canvas id="wb-arena-canvas" class="wb-arena-canvas" width="240" height="110"></canvas>
                <div class="wb-test-btns ${this.guideStep === 3 ? 'guide-test-spotlight' : ''}">
                  <button class="wb-test-btn t-slash" id="wb-test-slash">TEST SLASH</button>
                  <button class="wb-test-btn t-cast" id="wb-test-cast">TEST CAST</button>
                  <button class="wb-test-btn t-dash" id="wb-test-dash">TEST DASH</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    // Close button
    this.container.querySelector('#wb-close')?.addEventListener('click', () => {
      this.stopAnim();
      this.onClose();
    });

    // Guide controls
    this.container.querySelector('#wb-guide')?.addEventListener('click', () => {
      SFX.unlock();
      SFX.hexClick(true);
      this.guideStep = 1;
      this.render();
    });

    this.container.querySelector('#wb-guide-next')?.addEventListener('click', () => {
      SFX.unlock();
      SFX.hexClick(true);
      if (this.guideStep === 1) this.guideStep = 2;
      else if (this.guideStep === 2) this.guideStep = 3;
      this.render();
    });

    this.container.querySelector('#wb-guide-skip')?.addEventListener('click', () => {
      SFX.unlock();
      SFX.hexClick(false);
      this.guideStep = 0;
      writeGuideSeen();
      this.render();
    });

    this.container.querySelector('#wb-guide-finish')?.addEventListener('click', () => {
      SFX.unlock();
      SFX.hexClick(true);
      this.guideStep = 0;
      writeGuideSeen();
      this.render();
    });

    // Satchel chip events (click + hover inspect without full re-render)
    this.container.querySelectorAll<HTMLElement>('[data-sat]').forEach(el => {
      const idx = Number(el.dataset.sat);
      const hid = this.satchel[idx];
      if (!hid) return;

      el.addEventListener('mouseenter', () => {
        this.updateInspectPanel(compiled, hid, null, null);
      });
      el.addEventListener('mouseleave', () => {
        this.updateInspectPanel(compiled, this.selectedHexId, this.selectedFromSlot, null);
      });
      el.addEventListener('click', () => {
        SFX.unlock();
        SFX.hexClick(true);
        if (this.selectedHexId === hid && this.selectedFromSlot === null) {
          this.selectedHexId = null;
        } else {
          this.selectedHexId = hid;
          this.selectedFromSlot = null;
        }
        this.render();
      });
    });

    // Lattice slot events (click + hover concrete impact/port preview)
    this.container.querySelectorAll<SVGElement>('[data-slot]').forEach(el => {
      const slotIdx = Number(el.dataset.slot);
      const slot = LATTICE_SLOTS[slotIdx];
      const existing = this.board[slotIdx];

      el.addEventListener('mouseenter', () => {
        if (slot.fixedPort) return;
        if (this.selectedHexId && this.selectedFromSlot !== slotIdx) {
          this.updateInspectPanel(compiled, this.selectedHexId, null, slotIdx);
        } else if (existing) {
          this.updateInspectPanel(compiled, existing, slotIdx, null);
        }
      });

      el.addEventListener('mouseleave', () => {
        this.updateInspectPanel(compiled, this.selectedHexId, this.selectedFromSlot, null);
      });

      el.addEventListener('click', () => {
        if (slot.fixedPort) return;
        SFX.unlock();

        if (this.selectedHexId) {
          let placedOnLattice = false;
          if (this.selectedFromSlot !== null) {
            if (this.selectedFromSlot === slotIdx) {
              // Clicking same slot again un-equips back to satchel
              this.board[slotIdx] = null;
              this.satchel.push(this.selectedHexId);
              this.selectedHexId = null;
              this.selectedFromSlot = null;
              SFX.hexClick(false);
            } else {
              this.board[this.selectedFromSlot] = existing;
              this.board[slotIdx] = this.selectedHexId;
              this.selectedHexId = null;
              this.selectedFromSlot = null;
              placedOnLattice = true;
              SFX.hexClick(true);
            }
          } else {
            // From satchel onto Lattice
            const satIdx = this.satchel.indexOf(this.selectedHexId);
            if (satIdx >= 0) this.satchel.splice(satIdx, 1);
            if (existing) this.satchel.push(existing);
            this.board[slotIdx] = this.selectedHexId;
            this.selectedHexId = null;
            placedOnLattice = true;
            SFX.hexClick(true);
          }

          if (placedOnLattice && this.guideStep === 2) {
            this.guideStep = 3;
          }
          this.onChanged();
          this.render();
        } else if (existing) {
          this.selectedHexId = existing;
          this.selectedFromSlot = slotIdx;
          SFX.hexClick(true);
          this.render();
        }
      });
    });

    // Live Test-Fire buttons
    this.container.querySelector('#wb-test-slash')?.addEventListener('click', () => this.triggerTest('melee'));
    this.container.querySelector('#wb-test-cast')?.addEventListener('click', () => this.triggerTest('cast'));
    this.container.querySelector('#wb-test-dash')?.addEventListener('click', () => this.triggerTest('dash'));

    // Start Live Test-Fire Mini-Canvas loop
    this.startArenaLoop();
  }

  // =========================================================================
  // LIVE TEST-FIRE MINI-ARENA SIMULATION & PIXEL RENDERER (240x110)
  // =========================================================================
  private triggerTest(port: PortKind) {
    SFX.unlock();
    const chain = compileLattice(this.board)[port];
    const pwrPct = Math.round(chain.dmgMult * 100);
    this.arena.lastStatus = `${PORT_LABELS[port]} · ${pwrPct}% PWR`;
    const statusEl = this.container.querySelector('#wb-arena-status');
    if (statusEl) statusEl.textContent = this.arena.lastStatus;

    this.firePortAction(port, chain, false);
    if (chain.echoDelay) {
      this.arena.echoes.push({
        timer: 0.45,
        fn: () => this.firePortAction(port, chain, true)
      });
    }
  }

  private firePortAction(port: PortKind, chain: CompiledPortChain, isEcho: boolean) {
    const a = this.arena;
    const baseColor = isEcho ? '#9a84ff' : PORT_COLORS[port];
    const mult = (isEcho ? 0.65 : 1.0) * chain.dmgMult * (chain.breakthroughX2 ? 1.5 : 1.0);

    if (chain.orbitBlades > 0 && !isEcho) {
      a.orbits = [];
      const count = Math.min(6, chain.orbitBlades);
      for (let i = 0; i < count; i++) {
        a.orbits.push({
          angle: (Math.PI * 2 * i) / count,
          life: 2.8,
          maxLife: 2.8
        });
      }
    }

    if (isEcho) {
      a.echoGhostTimer = 0.28;
      a.echoGhostX = a.heroX;
    }

    if (port === 'melee') {
      if (!isEcho) {
        a.meleeCombo = (a.meleeCombo + 1) % 3;
        SFX.slash(a.meleeCombo);
      }
      a.slashAnim = 0.22;
      a.heroX = Math.min(118, a.heroHomeX + (isEcho ? 24 : 52));
      a.shake = Math.max(a.shake, isEcho ? 1.2 : 2.6);

      const arcR = 34 + Math.min(18, (chain.dmgMult - 1) * 14);
      a.slashes.push({
        x: a.heroX + 8,
        y: a.heroY - 2,
        r: arcR,
        angle: 0,
        spread: 1.55,
        life: 0.22,
        maxLife: 0.22,
        color: isEcho ? '#9a84ff' : '#f0b84c',
        isEcho
      });

      if (chain.gravityPull) {
        const pullCenter = a.dummies[0].x;
        a.rings.push({ x: pullCenter, y: a.heroY - 2, r: 30, maxR: 6, life: 0.26, maxLife: 0.26, color: '#b474ff' });
        for (const d of a.dummies) {
          d.x += (a.heroX + 34 - d.x) * 0.22;
        }
      }

      if (chain.deflectAmp && !isEcho) {
        a.rings.push({ x: a.heroX + 18, y: a.heroY - 4, r: 4, maxR: 18, life: 0.22, maxLife: 0.22, color: '#ffd978' });
      }

      // Melee cleave hits Dummy 0 (and Dummy 1 if arc reaches)
      let hitAny = false;
      for (const d of a.dummies) {
        if (Math.abs(d.x - (a.heroX + 10)) <= arcR + 18) {
          hitAny = true;
          this.damageDummy(d, Math.round(24 * mult), chain, isEcho ? 'ECHO' : undefined, isEcho);
        }
      }

      // Void Clone on SLASH: every 3rd combo hit leaves an exploding phantom
      if (chain.dashClone && !isEcho) {
        if (a.meleeCombo === 2 || hitAny && a.meleeCombo === 0) {
          if (a.meleeCombo === 0) {
            a.clones.push({
              x: a.heroX + 20,
              y: a.heroY,
              timer: 0.4,
              maxTimer: 0.4,
              chain,
              label: 'PHANTOM'
            });
          } else {
            a.floaters.push({
              x: a.heroX,
              y: a.heroY - 18,
              text: `COMBO ${a.meleeCombo}/3`,
              color: '#d866c4',
              life: 0.5,
              maxLife: 0.5
            });
          }
        }
      }

      // Prism Splitter on SLASH: bursts +2 extra prism shards outward
      if (chain.splitCount > 0) {
        const shardCount = chain.splitCount;
        for (let i = 0; i < shardCount; i++) {
          const ang = (i - (shardCount - 1) / 2) * 0.24;
          a.bolts.push({
            x: a.heroX + 14,
            y: a.heroY - 3,
            vx: Math.cos(ang) * 245,
            vy: Math.sin(ang) * 245,
            r: 4,
            color: i % 2 === 0 ? '#58e2ff' : '#ff90f0',
            pierceLeft: 1 + chain.pierce,
            hitSet: new Set(),
            isWave: false,
            isShard: true,
            isEcho,
            dmg: Math.round(13 * mult),
            chain,
            life: 0.85
          });
        }
      }

      if (chain.bladeWave) {
        const waveCount = 1 + (chain.splitCount > 0 ? 1 : 0);
        for (let i = 0; i < waveCount; i++) {
          const ang = (i - (waveCount - 1) / 2) * 0.16;
          a.bolts.push({
            x: a.heroX + 14,
            y: a.heroY - 3,
            vx: Math.cos(ang) * 230,
            vy: Math.sin(ang) * 230,
            r: 9,
            color: isEcho ? '#b09aff' : '#ffd86b',
            pierceLeft: 4 + chain.pierce,
            hitSet: new Set(),
            isWave: true,
            isEcho,
            dmg: Math.round(18 * mult),
            chain,
            life: 0.95
          });
        }
      }
    } else if (port === 'cast') {
      if (!isEcho) SFX.cast();
      a.castAnim = 0.18;
      a.heroX = Math.max(24, a.heroHomeX - 6);
      const count = 1 + Math.min(5, chain.splitCount);
      const boltSpd = chain.deflectAmp ? 310 : 255;
      const castWave = chain.bladeWave;
      for (let i = 0; i < count; i++) {
        const ang = (i - (count - 1) / 2) * 0.12;
        a.bolts.push({
          x: a.heroX + 12,
          y: a.heroY - 4,
          vx: Math.cos(ang) * boltSpd,
          vy: Math.sin(ang) * boltSpd,
          r: castWave ? 8 : 4,
          color: isEcho ? '#9a84ff' : (castWave ? '#ffd86b' : (i % 2 === 0 ? '#44dcff' : '#ff90f0')),
          pierceLeft: 1 + chain.pierce + (chain.splitCount > 0 ? 1 : 0) + (chain.deflectAmp ? 1 : 0) + (castWave ? 2 : 0),
          hitSet: new Set(),
          isWave: castWave,
          isEcho,
          dmg: Math.round(16 * mult),
          chain,
          life: 1.0
        });
      }
    } else {
      // DASH port
      if (!isEcho) SFX.dash();
      a.dashAnim = 0.24;
      const startX = a.heroX;
      const endX = 128;
      for (let i = 0; i < 5; i++) {
        a.afterimages.push({
          x: startX + ((endX - startX) * i) / 5,
          y: a.heroY,
          life: 0.26 + i * 0.03,
          maxLife: 0.4,
          color: baseColor
        });
      }
      a.heroX = endX;
      a.rings.push({
        x: endX,
        y: a.heroY,
        r: 4,
        maxR: 26,
        life: 0.28,
        maxLife: 0.28,
        color: baseColor
      });

      if (chain.gravityPull) {
        const wakeX = (startX + endX) / 2 + 18;
        a.rings.push({ x: wakeX, y: a.heroY - 2, r: 34, maxR: 6, life: 0.3, maxLife: 0.3, color: '#b474ff' });
        for (const d of a.dummies) {
          d.x += (endX + 20 - d.x) * 0.28;
        }
        a.floaters.push({ x: wakeX, y: a.heroY - 20, text: 'GRAV PULL', color: '#b474ff', life: 0.55, maxLife: 0.55 });
      }

      if (chain.dashClone) {
        a.clones.push({
          x: startX + 18,
          y: a.heroY,
          timer: 0.55,
          maxTimer: 0.55,
          chain,
          label: 'CLONE'
        });
      }

      // Kinetic Crescent on DASH: fires twin crescent waves from wake
      if (chain.bladeWave) {
        for (const ang of [-0.12, 0.12]) {
          a.bolts.push({
            x: startX + 24,
            y: a.heroY - 2,
            vx: Math.cos(ang) * 235,
            vy: Math.sin(ang) * 235,
            r: 8,
            color: '#ff90f0',
            pierceLeft: 3 + chain.pierce,
            hitSet: new Set(),
            isWave: true,
            isEcho,
            dmg: Math.round(16 * mult),
            chain,
            life: 0.9
          });
        }
      }

      // Prism Splitter on DASH: scatters 3 prism shards from dash wake
      if (chain.splitCount > 0) {
        const shardCount = 1 + chain.splitCount; // 3 shards
        for (let i = 0; i < shardCount; i++) {
          const ang = (i - (shardCount - 1) / 2) * 0.16;
          a.bolts.push({
            x: startX + 26,
            y: a.heroY - 3,
            vx: Math.cos(ang) * 245,
            vy: Math.sin(ang) * 245,
            r: 4,
            color: i % 2 === 0 ? '#58e2ff' : '#ff90f0',
            pierceLeft: 1 + chain.pierce,
            hitSet: new Set(),
            isWave: false,
            isShard: true,
            isEcho,
            dmg: Math.round(12 * mult),
            chain,
            life: 0.9
          });
        }
      }

      // Reflex Capacitor on DASH: fires a golden counter-bolt
      if (chain.deflectAmp) {
        a.bolts.push({
          x: endX + 8,
          y: a.heroY - 3,
          vx: 295,
          vy: 0,
          r: 4,
          color: '#ffd978',
          pierceLeft: 2 + chain.pierce,
          hitSet: new Set(),
          isWave: false,
          isEcho,
          dmg: Math.round(18 * mult),
          chain,
          life: 0.85
        });
      }

      if (chain.vampShield && !isEcho) {
        a.rings.push({ x: endX, y: a.heroY - 3, r: 5, maxR: 22, life: 0.3, maxLife: 0.3, color: '#7ef2c2' });
        a.floaters.push({ x: endX, y: a.heroY - 20, text: '+LUCID', color: '#7ef2c2', life: 0.6, maxLife: 0.6 });
      }

      if (chain.chainArc > 0) {
        const d0 = a.dummies[0];
        this.spawnArcLightning(endX, a.heroY - 4, d0.x, d0.y - 4, '#6ae0ff');
        this.damageDummy(d0, Math.round(14 * mult), chain, 'ARC', isEcho);
      } else if (
        (chain.dmgMult > 1.05 || chain.resonanceGain > 0) &&
        !chain.dashClone &&
        !chain.bladeWave &&
        chain.splitCount === 0 &&
        !chain.deflectAmp
      ) {
        // Show dash shockwave impact if wired with damage or resonance modifiers
        this.damageDummy(a.dummies[0], Math.round(12 * mult), chain, undefined, isEcho);
      }
    }

    if (chain.paranoiaThorns && !isEcho) {
      for (let i = 0; i < 6; i++) {
        const th = (Math.PI * 2 * i) / 6;
        a.particles.push({
          x: a.heroX,
          y: a.heroY - 4,
          vx: Math.cos(th) * 95,
          vy: Math.sin(th) * 95,
          size: 2,
          color: '#ff5274',
          life: 0.35,
          maxLife: 0.35
        });
      }
    }
  }

  private damageDummy(
    d: ArenaDummy,
    dmg: number,
    chain: CompiledPortChain,
    tag: string | undefined,
    isEcho: boolean,
    suppressChainArc = false
  ) {
    const a = this.arena;
    const isCrit = Math.random() < chain.critChance + (chain.egoCrit ? 0.15 : 0);
    const finalDmg = Math.max(1, Math.round(dmg * (isCrit ? 1.55 : 1)));
    d.hitFlash = 0.16;
    d.jiggle = 4.5;
    a.shake = Math.max(a.shake, isCrit ? 2.8 : 1.5);
    SFX.hit(isCrit);

    const label = tag ? `${tag} -${finalDmg}` : (isCrit ? `CRIT -${finalDmg}!` : `-${finalDmg}`);
    const col = tag === 'ECHO' ? '#b09aff' : (tag === 'ARC' ? '#6ae0ff' : (tag === 'CLONE' || tag === 'PHANTOM' || tag === 'VOID' ? '#ff90f0' : (isCrit ? '#ffe184' : '#ffffff')));
    a.floaters.push({
      x: d.x + (Math.random() - 0.5) * 12,
      y: d.y - 18,
      text: label,
      color: col,
      life: 0.78,
      maxLife: 0.78
    });

    for (let i = 0; i < 6; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 25 + Math.random() * 55;
      a.particles.push({
        x: d.x,
        y: d.y - 4,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 12,
        size: 2,
        color: isEcho ? '#9a84ff' : col,
        life: 0.28 + Math.random() * 0.18,
        maxLife: 0.46
      });
    }

    if (chain.gravityPull) {
      a.rings.push({ x: d.x, y: d.y - 2, r: 22, maxR: 4, life: 0.25, maxLife: 0.25, color: '#b474ff' });
      const other = a.dummies[d.idx === 0 ? 1 : 0];
      other.x += (d.x - other.x) * 0.35;
    }

    if (chain.sporeInfect) {
      d.spores = Math.min(3, d.spores + 1);
      d.sporeTimer = 0.55;
    }

    if (chain.chainArc > 0 && !suppressChainArc) {
      const other = a.dummies[d.idx === 0 ? 1 : 0];
      this.spawnArcLightning(d.x, d.y - 4, other.x, other.y - 4, '#6ae0ff');
      this.damageDummy(other, Math.round(finalDmg * 0.55), chain, 'ARC', isEcho, true);
    }
  }

  private spawnArcLightning(x1: number, y1: number, x2: number, y2: number, color: string) {
    const pts: { x: number; y: number }[] = [{ x: x1, y: y1 }];
    const segs = 5;
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      pts.push({
        x: x1 + (x2 - x1) * t + (Math.random() - 0.5) * 8,
        y: y1 + (y2 - y1) * t + (Math.random() - 0.5) * 14
      });
    }
    pts.push({ x: x2, y: y2 });
    this.arena.arcs.push({ pts, life: 0.22, maxLife: 0.22, color });
  }

  private startArenaLoop() {
    const canvas = this.container.querySelector('#wb-arena-canvas') as HTMLCanvasElement | null;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let lastTs = performance.now();
    const tick = (ts: number) => {
      if (!this.container.contains(canvas) || this.container.classList.contains('hidden')) {
        this.stopAnim();
        return;
      }
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      this.stepArena(dt);
      this.drawArena(ctx);
      this.animId = requestAnimationFrame(tick);
    };
    this.animId = requestAnimationFrame(tick);
  }

  private stepArena(dt: number) {
    const a = this.arena;
    a.time += dt;
    a.shake = Math.max(0, a.shake - dt * 12);
    a.slashAnim = Math.max(0, a.slashAnim - dt);
    a.castAnim = Math.max(0, a.castAnim - dt);
    a.dashAnim = Math.max(0, a.dashAnim - dt);
    a.echoGhostTimer = Math.max(0, a.echoGhostTimer - dt);

    // Smooth hero return to home position
    a.heroX += (a.heroHomeX - a.heroX) * Math.min(1, dt * 8);

    // Scheduled Time Echoes
    for (let i = a.echoes.length - 1; i >= 0; i--) {
      a.echoes[i].timer -= dt;
      if (a.echoes[i].timer <= 0) {
        const fn = a.echoes[i].fn;
        a.echoes.splice(i, 1);
        fn();
      }
    }

    // Dissociative Dash / Void Clones
    for (let i = a.clones.length - 1; i >= 0; i--) {
      const c = a.clones[i];
      c.timer -= dt;
      if (c.timer <= 0) {
        SFX.hit(true);
        a.shake = Math.max(a.shake, 3.2);
        a.rings.push({ x: c.x, y: c.y - 4, r: 4, maxR: 54, life: 0.34, maxLife: 0.34, color: '#e664d8' });
        for (const d of a.dummies) {
          this.damageDummy(d, Math.round(28 * c.chain.dmgMult), c.chain, c.label ?? 'CLONE', false, true);
        }
        a.clones.splice(i, 1);
      }
    }

    // Orbiting Ophanim Eye-Blades
    for (let i = a.orbits.length - 1; i >= 0; i--) {
      a.orbits[i].angle += dt * 6.5;
      a.orbits[i].life -= dt;
      if (a.orbits[i].life <= 0) a.orbits.splice(i, 1);
    }

    // Bolts & Blade Waves
    for (let i = a.bolts.length - 1; i >= 0; i--) {
      const b = a.bolts[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;

      if (Math.random() < 0.65) {
        a.particles.push({
          x: b.x,
          y: b.y,
          vx: -b.vx * 0.12,
          vy: (Math.random() - 0.5) * 18,
          size: b.isWave ? 2 : 1.5,
          color: b.color,
          life: 0.16,
          maxLife: 0.16
        });
      }

      for (const d of a.dummies) {
        if (b.hitSet.has(d.idx)) continue;
        if (Math.hypot(b.x - d.x, b.y - (d.y - 3)) <= b.r + 11) {
          b.hitSet.add(d.idx);
          this.damageDummy(d, b.dmg, b.chain, b.isEcho ? 'ECHO' : undefined, b.isEcho);
          if (b.chain.dashClone && !b.isEcho && !b.isShard && !b.spawnedVoid) {
            b.spawnedVoid = true;
            a.clones.push({
              x: d.x - 6,
              y: d.y,
              timer: 0.34,
              maxTimer: 0.34,
              chain: b.chain,
              label: 'VOID'
            });
          }
          if (b.pierceLeft > 0) {
            b.pierceLeft--;
          } else {
            b.life = 0;
            break;
          }
        }
      }

      if (b.life <= 0 || b.x > 256 || b.x < -16) {
        a.bolts.splice(i, 1);
      }
    }

    // Dummies jiggle, return home, and spore bloom
    for (const d of a.dummies) {
      d.hitFlash = Math.max(0, d.hitFlash - dt);
      d.jiggle = Math.max(0, d.jiggle - dt * 18);
      d.x += (d.homeX - d.x) * Math.min(1, dt * 6);
      if (d.spores > 0) {
        d.sporeTimer -= dt;
        if (d.sporeTimer <= 0) {
          d.spores = 0;
          a.rings.push({ x: d.x, y: d.y - 4, r: 3, maxR: 20, life: 0.28, maxLife: 0.28, color: '#4cd99b' });
          a.floaters.push({ x: d.x, y: d.y - 22, text: 'BLOOM -12', color: '#4cd99b', life: 0.65, maxLife: 0.65 });
        }
      }
    }

    // Decay transient VFX
    for (let i = a.slashes.length - 1; i >= 0; i--) {
      a.slashes[i].life -= dt;
      if (a.slashes[i].life <= 0) a.slashes.splice(i, 1);
    }
    for (let i = a.arcs.length - 1; i >= 0; i--) {
      a.arcs[i].life -= dt;
      if (a.arcs[i].life <= 0) a.arcs.splice(i, 1);
    }
    for (let i = a.rings.length - 1; i >= 0; i--) {
      a.rings[i].life -= dt;
      if (a.rings[i].life <= 0) a.rings.splice(i, 1);
    }
    for (let i = a.afterimages.length - 1; i >= 0; i--) {
      a.afterimages[i].life -= dt;
      if (a.afterimages[i].life <= 0) a.afterimages.splice(i, 1);
    }
    for (let i = a.particles.length - 1; i >= 0; i--) {
      const p = a.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) a.particles.splice(i, 1);
    }
    for (let i = a.floaters.length - 1; i >= 0; i--) {
      const f = a.floaters[i];
      f.y -= dt * 22;
      f.life -= dt;
      if (f.life <= 0) a.floaters.splice(i, 1);
    }
  }

  private drawArena(ctx: CanvasRenderingContext2D) {
    const a = this.arena;
    const W = 240, H = 110;
    ctx.imageSmoothingEnabled = false;

    const sx = a.shake > 0.1 ? Math.round((Math.random() - 0.5) * a.shake * 2) : 0;
    const sy = a.shake > 0.1 ? Math.round((Math.random() - 0.5) * a.shake * 2) : 0;

    ctx.save();
    ctx.clearRect(0, 0, W, H);

    // Deep cosmic temple backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#060814');
    bg.addColorStop(0.68, '#0c1026');
    bg.addColorStop(1, '#14122d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.translate(sx, sy);

    // Drifting stars
    for (const s of a.stars) {
      const alpha = 0.25 + 0.35 * Math.sin(a.time * 2.2 + s.ph);
      ctx.globalAlpha = Math.max(0.1, alpha);
      ctx.fillStyle = s.col;
      ctx.fillRect(s.x, s.y, 1, 1);
    }
    ctx.globalAlpha = 1;

    // Perspective temple floor grid
    ctx.strokeStyle = 'rgba(88, 232, 255, 0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 74);
    ctx.lineTo(W, 74);
    for (let x = -20; x <= 260; x += 28) {
      ctx.moveTo(x, 74);
      ctx.lineTo(120 + (x - 120) * 1.65, H);
    }
    ctx.moveTo(0, 88);
    ctx.lineTo(W, 88);
    ctx.stroke();

    // Floor aura pads under hero & dummies
    ctx.fillStyle = 'rgba(88, 232, 255, 0.14)';
    ctx.beginPath();
    ctx.ellipse(a.heroX, a.heroY + 12, 13, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    for (const d of a.dummies) {
      ctx.fillStyle = 'rgba(240, 184, 76, 0.14)';
      ctx.beginPath();
      ctx.ellipse(d.x, d.y + 13, 12, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Afterimages
    for (const im of a.afterimages) {
      ctx.globalAlpha = Math.max(0, (im.life / im.maxLife) * 0.65);
      this.drawPsychonautPixel(ctx, im.x, im.y, a.time, im.color, true);
    }
    ctx.globalAlpha = 1;

    // Echo ghost Psychonaut
    if (a.echoGhostTimer > 0) {
      ctx.globalAlpha = 0.55;
      this.drawPsychonautPixel(ctx, a.echoGhostX, a.heroY, a.time, '#9a84ff', true);
      ctx.globalAlpha = 1;
    }

    // Dissociative Dash Clones
    for (const c of a.clones) {
      const pulse = 0.5 + 0.5 * Math.sin(a.time * 24);
      ctx.globalAlpha = 0.55 + pulse * 0.35;
      this.drawPsychonautPixel(ctx, c.x, c.y, a.time, '#e664d8', true);
      ctx.globalAlpha = 1;
      const frac = Math.max(0, c.timer / c.maxTimer);
      ctx.strokeStyle = '#ff90f0';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(Math.round(c.x), Math.round(c.y - 2), 6 + frac * 10, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Target Dummies
    for (const d of a.dummies) {
      this.drawResonanceDummy(ctx, d, a.time);
    }

    // Main Psychonaut
    this.drawPsychonautPixel(ctx, a.heroX, a.heroY, a.time, '#58e8ff', false);

    // Orbiting Ophanim Eye-Blades
    for (const ob of a.orbits) {
      const ox = Math.round(a.heroX + Math.cos(ob.angle) * 20);
      const oy = Math.round(a.heroY - 4 + Math.sin(ob.angle) * 11);
      ctx.globalAlpha = Math.min(1, ob.life * 2);
      ctx.fillStyle = '#ffe184';
      ctx.fillRect(ox - 3, oy - 1, 6, 2);
      ctx.fillRect(ox - 1, oy - 3, 2, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ox - 1, oy - 1, 2, 2);
    }
    ctx.globalAlpha = 1;

    // Expanding/Imploding Rings
    for (const r of a.rings) {
      const t = 1 - r.life / r.maxLife;
      const curR = r.r + (r.maxR - r.r) * t;
      ctx.globalAlpha = Math.max(0, r.life / r.maxLife);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(Math.round(r.x), Math.round(r.y), Math.max(1, curR), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Slash Arcs
    for (const sl of a.slashes) {
      const p = sl.life / sl.maxLife;
      ctx.globalAlpha = Math.max(0, p);
      ctx.strokeStyle = sl.color;
      ctx.lineWidth = sl.isEcho ? 3.5 : 5;
      ctx.beginPath();
      ctx.arc(sl.x, sl.y, sl.r, sl.angle - sl.spread / 2, sl.angle + sl.spread / 2);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(sl.x, sl.y, sl.r - 1, sl.angle - sl.spread * 0.42, sl.angle + sl.spread * 0.42);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Bolts, Prism Shards & Blade Waves
    for (const b of a.bolts) {
      if (b.isWave) {
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(Math.round(b.x - 4), Math.round(b.y), b.r + 3, -0.85, 0.85);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(Math.round(b.x - 4), Math.round(b.y), b.r + 3, -0.6, 0.6);
        ctx.stroke();
      } else if (b.isShard) {
        const bx = Math.round(b.x);
        const by = Math.round(b.y);
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.moveTo(bx + 5, by);
        ctx.lineTo(bx, by - 3);
        ctx.lineTo(bx - 5, by);
        ctx.lineTo(bx, by + 3);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(bx - 1, by - 1, 3, 2);
      } else {
        ctx.fillStyle = b.color;
        ctx.fillRect(Math.round(b.x - 4), Math.round(b.y - 2), 8, 4);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(b.x - 1), Math.round(b.y - 1), 4, 2);
      }
    }

    // Chain Arc Lightning
    for (const arc of a.arcs) {
      ctx.globalAlpha = Math.max(0, arc.life / arc.maxLife);
      ctx.strokeStyle = arc.color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      arc.pts.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Particles
    for (const pt of a.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    // Floating DMG numbers
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    for (const f of a.floaters) {
      ctx.globalAlpha = Math.min(1, (f.life / f.maxLife) * 1.6);
      ctx.fillStyle = '#05060d';
      ctx.fillText(f.text, Math.round(f.x) + 1, Math.round(f.y) + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, Math.round(f.x), Math.round(f.y));
    }
    ctx.globalAlpha = 1;

    ctx.restore();
  }

  private drawPsychonautPixel(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    t: number,
    tint: string,
    ghost: boolean
  ) {
    const bob = Math.round(Math.sin(t * 5) * 1.2);
    const px = Math.round(x);
    const py = Math.round(y) + bob;
    const scarfWave = Math.round(Math.sin(t * 10) * 2);

    // Flowing cosmic scarf
    ctx.fillStyle = ghost ? tint : '#e664d8';
    ctx.fillRect(px - 11, py - 5 + scarfWave, 6, 3);
    ctx.fillRect(px - 14, py - 3 - scarfWave, 4, 2);

    // Cloak / torso
    ctx.fillStyle = ghost ? tint : '#1f2854';
    ctx.fillRect(px - 5, py - 4, 10, 11);

    // Legs
    ctx.fillStyle = ghost ? tint : '#121630';
    ctx.fillRect(px - 4, py + 7, 3, 5);
    ctx.fillRect(px + 1, py + 7, 3, 5);

    // Helmet & glowing 3rd-eye visor
    ctx.fillStyle = ghost ? tint : '#2b386e';
    ctx.fillRect(px - 5, py - 12, 10, 8);
    ctx.fillStyle = ghost ? '#ffffff' : tint;
    ctx.fillRect(px - 1, py - 9, 6, 2);
    ctx.fillStyle = '#ffe184';
    ctx.fillRect(px + 1, py - 11, 2, 1);

    // Prism Blade held forward
    if (!ghost) {
      ctx.fillStyle = '#f0b84c';
      ctx.fillRect(px + 5, py - 3, 3, 3);
      ctx.fillStyle = '#a8f8ff';
      ctx.fillRect(px + 8, py - 5, 8, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(px + 10, py - 5, 5, 1);
    }
  }

  private drawResonanceDummy(ctx: CanvasRenderingContext2D, d: ArenaDummy, t: number) {
    const hover = Math.round(Math.sin(t * 3.4 + d.idx * 1.9) * 2);
    const jx = d.jiggle > 0 ? Math.round((Math.random() - 0.5) * d.jiggle) : 0;
    const dx = Math.round(d.x) + jx;
    const dy = Math.round(d.y) + hover;
    const flash = d.hitFlash > 0;

    // Outer resonance ring
    ctx.strokeStyle = flash ? '#ffffff' : 'rgba(88, 232, 255, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(dx, dy - 3, 12, 0, Math.PI * 2);
    ctx.stroke();

    // Octahedron body
    ctx.fillStyle = flash ? '#ffffff' : '#1b2248';
    ctx.strokeStyle = flash ? '#ffe184' : '#58e8ff';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(dx, dy - 14);
    ctx.lineTo(dx + 8, dy - 3);
    ctx.lineTo(dx, dy + 8);
    ctx.lineTo(dx - 8, dy - 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing inner core
    ctx.fillStyle = flash ? '#ffffff' : (d.spores > 0 ? '#4cd99b' : '#f0b84c');
    ctx.fillRect(dx - 2, dy - 5, 4, 4);

    // Infected spores visual
    for (let s = 0; s < d.spores; s++) {
      const sa = t * 5 + s * 2.1;
      ctx.fillStyle = '#4cd99b';
      ctx.fillRect(Math.round(dx + Math.cos(sa) * 9), Math.round(dy - 3 + Math.sin(sa) * 7), 2, 2);
    }
  }
}
