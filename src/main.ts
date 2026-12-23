import './styles.css';
import diffUrl from './assets/sprites_diffuse.png';
import emiUrl from './assets/sprites_emissive.png';
import portraitUrl from './assets/portraits.png';

import { WebGLPixelPipeline } from './engine/webglPost';
import { CombatEngine, InputState } from './game/combatEngine';
import { compileLattice, HEX_CATALOG, LATTICE_SLOTS } from './data/hexCatalog';
import {
  buildIntroLog,
  buildMachineElfEncounter,
  buildMantisEncounter,
  CHAPTER_1_PATH,
  CHAPTERS
} from './data/entities';
import { HexWorkbench } from './ui/hexWorkbench';
import { DialogueModal } from './ui/dialogueModal';
import { SFX } from './audio/synth';

type GameScreen = 'title' | 'play' | 'workbench' | 'dialogue' | 'draft' | 'map' | 'end';

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = src;
  });
}

async function boot() {
  const [diffImg, emiImg] = await Promise.all([loadImg(diffUrl), loadImg(emiUrl)]);
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const pipe = new WebGLPixelPipeline(canvas);

  let screen: GameScreen = 'title';
  let chamberIdx = 0;
  let alignment = 0; // <0 Chemistry/Skeptic, >0 Contact/DMT
  let touchMode = ('ontouchstart' in window || navigator.maxTouchPoints > 0) && window.innerWidth <= 1180;

  // 19-Hex Lattice State (starts with 2 wired starter hexes + 1 in satchel so build-crafting shines immediately!)
  const board: (string | null)[] = LATTICE_SLOTS.map(() => null);
  let satchel: string[] = [];

  function resetRunState() {
    chamberIdx = 0;
    alignment = 0;
    for (let i = 0; i < board.length; i++) board[i] = null;
    // Wire starter Kinetic Blade Wave next to SLASH port (q=0, r=-2) & Prism Splitter next to CAST port (q=2, r=0)
    const slashNb = LATTICE_SLOTS.find(s => s.q === 0 && s.r === -2);
    const castNb = LATTICE_SLOTS.find(s => s.q === 2 && s.r === 0);
    if (slashNb) board[slashNb.idx] = 'blade_wave';
    if (castNb) board[castNb.idx] = 'prism_split';
    satchel = ['ht2a_amp', 'void_clone'];
  }
  resetRunState();

  const dialogue = new DialogueModal(document.getElementById('dialogue-overlay')!, portraitUrl);

  const engine = new CombatEngine(diffImg, emiImg, compileLattice(board), {
    onChamberCleared: () => {
      if (chamberIdx === CHAPTER_1_PATH.length - 1) {
        setTimeout(() => showEndScreen(true), 950);
      } else {
        setTimeout(() => openHexDraft(), 550);
      }
    },
    onPlayerDefeated: () => {
      showEndScreen(false);
    },
    onEnterPortal: () => {
      advanceChamber();
    }
  });

  // Start background live temple scene right behind Title Screen!
  engine.startChamber(0, false, 1);

  const workbenchEl = document.getElementById('workbench-overlay')!;
  const workbench = new HexWorkbench(
    workbenchEl,
    board,
    satchel,
    () => engine.setCompiledChains(compileLattice(board)),
    () => closeOverlays()
  );

  // =========================================================================
  // INPUT HANDLING (Desktop WASD+Mouse + Android Landscape Virtual Stick)
  // =========================================================================
  const keys = new Set<string>();
  const input: InputState = {
    moveX: 0, moveY: 0,
    aimX: 240, aimY: 135,
    usingTouchAim: false,
    slashQueued: false,
    castQueued: false,
    dashQueued: false,
    slowMoHeld: false,
    breakthroughQueued: false
  };

  window.addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if (k === 'tab') {
      e.preventDefault();
      if (screen === 'play') openWorkbench();
      else if (screen === 'workbench') closeOverlays();
      return;
    }
    if (k === 'escape' && (screen === 'workbench' || screen === 'map')) {
      closeOverlays();
      return;
    }
    keys.add(k);
    if (screen !== 'play') return;
    if (k === ' ' || k === 'shift') { e.preventDefault(); input.dashQueued = true; }
    if (k === 'j') input.slashQueued = true;
    if (k === 'k') input.castQueued = true;
    if (k === 'e') input.breakthroughQueued = true;
  });

  window.addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));

  canvas.addEventListener('mousemove', e => {
    const r = canvas.getBoundingClientRect();
    input.usingTouchAim = false;
    input.aimX = ((e.clientX - r.left) / r.width) * 480;
    input.aimY = ((e.clientY - r.top) / r.height) * 270;
  });

  canvas.addEventListener('mousedown', e => {
    SFX.unlock();
    if (screen !== 'play') return;
    if (e.button === 0) input.slashQueued = true;
    else if (e.button === 2) input.castQueued = true;
  });
  canvas.addEventListener('contextmenu', e => e.preventDefault());

  // Touch Virtual Stick + Buttons
  const touchLayer = document.getElementById('touch-layer')!;
  const stickZone = document.getElementById('stick-zone')!;
  const stickKnob = document.getElementById('stick-knob')!;
  let stickId: number | null = null;
  let touchMoveX = 0, touchMoveY = 0;

  function syncTouchUI() {
    touchLayer.classList.toggle('hidden', !touchMode || screen !== 'play');
    document.getElementById('hud-tip')!.classList.toggle('hidden', touchMode || screen !== 'play');
  }

  stickZone.addEventListener('pointerdown', e => {
    SFX.unlock();
    stickId = e.pointerId;
    stickZone.setPointerCapture(e.pointerId);
    updateStick(e);
  });
  stickZone.addEventListener('pointermove', e => { if (e.pointerId === stickId) updateStick(e); });
  stickZone.addEventListener('pointerup', e => {
    if (e.pointerId !== stickId) return;
    stickId = null; touchMoveX = 0; touchMoveY = 0;
    stickKnob.style.transform = 'translate(0px, 0px)';
  });
  function updateStick(e: PointerEvent) {
    const r = stickZone.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    const dist = Math.hypot(dx, dy);
    const maxR = 38;
    const clamped = Math.min(maxR, dist);
    const ang = Math.atan2(dy, dx);
    touchMoveX = dist > 5 ? (Math.cos(ang) * clamped) / maxR : 0;
    touchMoveY = dist > 5 ? (Math.sin(ang) * clamped) / maxR : 0;
    stickKnob.style.transform = `translate(${Math.cos(ang) * clamped}px, ${Math.sin(ang) * clamped}px)`;
    if (dist > 8) {
      input.usingTouchAim = true;
      input.aimX = Math.cos(ang);
      input.aimY = Math.sin(ang);
    }
  }

  function aimAtNearestEnemyIfTouch() {
    if (!touchMode || engine.enemies.length === 0) return;
    let best = engine.enemies[0];
    let bestD = Infinity;
    for (const e of engine.enemies) {
      const d = Math.hypot(e.x - engine.player.x, e.y - engine.player.y);
      if (d < bestD) { bestD = d; best = e; }
    }
    if (best && bestD < 260) {
      input.usingTouchAim = true;
      input.aimX = best.x - engine.player.x;
      input.aimY = best.y - engine.player.y;
    }
  }

  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch' || screen !== 'play') return;
    SFX.unlock();
    const r = canvas.getBoundingClientRect();
    const sx = ((e.clientX - r.left) / r.width) * 480;
    const sy = ((e.clientY - r.top) / r.height) * 270;
    input.usingTouchAim = true;
    input.aimX = (sx + engine.camX) - engine.player.x;
    input.aimY = (sy + engine.camY) - engine.player.y;
  });

  document.getElementById('t-slash')!.addEventListener('pointerdown', e => {
    e.preventDefault(); SFX.unlock();
    if (Math.hypot(touchMoveX, touchMoveY) < 0.2) aimAtNearestEnemyIfTouch();
    input.slashQueued = true;
  });
  document.getElementById('t-cast')!.addEventListener('pointerdown', e => {
    e.preventDefault(); SFX.unlock();
    aimAtNearestEnemyIfTouch();
    input.castQueued = true;
  });
  document.getElementById('t-dash')!.addEventListener('pointerdown', e => {
    e.preventDefault(); SFX.unlock(); input.dashQueued = true;
  });
  const tEye = document.getElementById('t-eye')!;
  tEye.addEventListener('pointerdown', e => {
    e.preventDefault(); SFX.unlock();
    if (engine.player.resonance >= 100) input.breakthroughQueued = true;
    else input.slowMoHeld = true;
  });
  tEye.addEventListener('pointerup', () => { input.slowMoHeld = false; });
  tEye.addEventListener('pointercancel', () => { input.slowMoHeld = false; });

  // =========================================================================
  // SCREEN & PROGRESSION FLOW
  // =========================================================================
  const modalEl = document.getElementById('modal-overlay')!;

  function closeOverlays() {
    workbenchEl.classList.add('hidden');
    modalEl.classList.add('hidden');
    document.getElementById('title-overlay')!.classList.add('hidden');
    screen = 'play';
    syncTouchUI();
  }

  function openWorkbench() {
    screen = 'workbench';
    workbench.sync(board, satchel);
    workbenchEl.classList.remove('hidden');
    syncTouchUI();
  }

  function openHexDraft() {
    screen = 'draft';
    const allIds = Object.keys(HEX_CATALOG);
    const picks: string[] = [];
    const shuffled = allIds.slice().sort(() => Math.random() - 0.5);
    for (const id of shuffled) {
      if (picks.length < 3) picks.push(id);
    }

    modalEl.innerHTML = `
      <div class="draft-shell">
        <div class="wb-kicker">CHAMBER CLEARED · SYNTHESIZE A NEW HEX</div>
        <div class="wb-title">CHOOSE 1 HEX FOR YOUR 19-HEX LATTICE</div>
        <div class="draft-grid">
          ${picks.map(id => {
            const d = HEX_CATALOG[id];
            return `<button class="draft-card" data-pick="${id}" style="border-color:${d.color}">
              <div class="dc-glyph" style="color:${d.color}">${d.glyph}</div>
              <div class="dc-name">${d.name}</div>
              <div class="dc-cat">${d.category.toUpperCase()}</div>
              <div class="dc-desc">${d.desc}</div>
            </button>`;
          }).join('')}
        </div>
      </div>
    `;
    modalEl.classList.remove('hidden');
    modalEl.querySelectorAll<HTMLElement>('[data-pick]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.pick!;
        satchel.push(id);
        SFX.hexClick(true);
        modalEl.classList.add('hidden');
        openWorkbench(); // Open Lattice right away so player can wire their new Hex!
      });
    });
  }

  function openChaptersModal(fromTitle = false) {
    const prevScreen = screen;
    screen = 'map';
    const alignTxt = alignment <= -1 ? 'SKEPTIC (NEUROCHEMISTRY)' : (alignment >= 2 ? 'OPEN (EXTRADIMENSIONAL CONTACT)' : 'UNCERTAIN (ON THE THRESHOLD)');
    modalEl.innerHTML = `
      <div class="draft-shell" style="max-width:720px;">
        <div class="wb-kicker">BETWEEN · 4-CHAPTER RUN STRUCTURE (~20 MIN TARGET)</div>
        <div class="wb-title">ALIGNMENT: ${alignTxt}</div>
        <div class="chap-grid">
          ${CHAPTERS.map(ch => `
            <div class="chap-card ${ch.implemented ? 'active' : 'locked'}">
              <div class="cc-num">CHAPTER ${ch.roman} ${ch.implemented ? '· PLAYABLE' : '· MILESTONE 2'}</div>
              <div class="cc-name">${ch.name}</div>
              <div class="cc-desc" style="color:#58e8ff;margin-bottom:4px;">${ch.realm}</div>
              <div class="cc-desc">${ch.desc}<br/><b style="color:#f0b84c">Boss: ${ch.bossName}</b></div>
            </div>
          `).join('')}
        </div>
        <div style="font-size:10.5px;color:#b4c2e6;">
          Chapter I Progress: ${CHAPTER_1_PATH.map((n, i) => `<span style="color:${i === chamberIdx ? '#58e8ff' : (i < chamberIdx ? '#5effb0' : '#7280a6')};font-weight:800;">${i + 1}. ${n.title}</span>`).join('  ›  ')}
        </div>
        <div><button class="bw-btn primary" id="map-close">CLOSE</button></div>
      </div>
    `;
    modalEl.classList.remove('hidden');
    modalEl.querySelector('#map-close')?.addEventListener('click', () => {
      modalEl.classList.add('hidden');
      screen = fromTitle ? 'title' : prevScreen;
      syncTouchUI();
    });
  }

  function showEndScreen(won: boolean) {
    screen = 'end';
    const alignNote = alignment >= 2
      ? 'You leaned into Contact. Behind the glass, the Mantis Observers marked your file: READY FOR CHAPTER II.'
      : 'You clung to Neurochemistry—yet the Machine Elves’ humming Wormhole still sits warm in your satchel.';
    modalEl.innerHTML = `
      <div class="draft-shell" style="max-width:500px;">
        <div class="wb-kicker">${won ? 'CHAPTER I CLEARED · VERTICAL SLICE COMPLETE' : 'SIGNAL SEVERED'}</div>
        <div class="wb-title">${won ? 'THE DEFAULT MODE SHATTERED' : 'PULLED BACK TO WAKING'}</div>
        <p class="title-sub">${won ? alignNote : 'Deflect crimson needles with your Prism Blade, slow time with [Q], and wire stronger Hex combos on your 19-Hex Lattice.'}</p>
        <div style="display:flex;gap:10px;justify-content:center;margin-top:6px;">
          <button class="bw-btn primary" id="end-retry">NEW CHAPTER I RUN</button>
          <button class="bw-btn" id="end-map">VIEW 4 CHAPTERS</button>
        </div>
      </div>
    `;
    modalEl.classList.remove('hidden');
    modalEl.querySelector('#end-retry')?.addEventListener('click', () => {
      modalEl.classList.add('hidden');
      startNewRun();
    });
    modalEl.querySelector('#end-map')?.addEventListener('click', () => openChaptersModal(false));
  }

  function enterChamber(idx: number) {
    chamberIdx = idx;
    const node = CHAPTER_1_PATH[idx];
    document.getElementById('hud-chap')!.textContent = `CH. I · ROOM ${idx + 1}/${CHAPTER_1_PATH.length}`;
    document.getElementById('hud-room')!.textContent = node.title;
    engine.setCompiledChains(compileLattice(board));

    if (node.type === 'mantis' || node.type === 'elf') {
      engine.startChamber(idx, false, 0, node.type);
      engine.chamberCleared = true;
      engine.portalOpen = true;
      SFX.setMusicMode('entity');
      screen = 'dialogue';
      syncTouchUI();
      const enc = node.type === 'mantis' ? buildMantisEncounter() : buildMachineElfEncounter(Math.random() < 0.5);
      dialogue.show(enc, choice => {
        alignment += choice.alignmentDelta;
        if (choice.grantHexId) satchel.push(choice.grantHexId);
        if (choice.healHp) engine.player.hp = Math.min(engine.player.maxHp, engine.player.hp + choice.healHp);
        if (choice.resonanceBoost) engine.player.resonance = Math.min(100, engine.player.resonance + choice.resonanceBoost);
        openWorkbench();
      });
    } else {
      engine.startChamber(idx, node.type === 'boss', node.waves ?? 2, 'none');
      SFX.setMusicMode(node.type === 'boss' ? 'boss' : 'combat');
      screen = 'play';
      syncTouchUI();
    }
  }

  function advanceChamber() {
    if (chamberIdx + 1 < CHAPTER_1_PATH.length) {
      enterChamber(chamberIdx + 1);
    } else {
      showEndScreen(true);
    }
  }

  function startNewRun() {
    SFX.unlock();
    SFX.setMusicMode('explore');
    resetRunState();
    engine.player.hp = 100;
    engine.player.resonance = 20;
    engine.player.breakthroughTimer = 0;
    engine.setCompiledChains(compileLattice(board));
    document.getElementById('title-overlay')!.classList.add('hidden');
    document.getElementById('hud-top')!.classList.remove('hidden');
    enterChamber(0);
    // Show brief atmospheric Threshold Log intro on first room!
    SFX.setMusicMode('entity');
    screen = 'dialogue';
    syncTouchUI();
    dialogue.show(buildIntroLog(), () => {
      SFX.setMusicMode('combat');
      screen = 'play';
      syncTouchUI();
    });
  }

  // Top buttons
  document.getElementById('btn-start')!.addEventListener('click', startNewRun);
  document.getElementById('btn-title-chapters')!.addEventListener('click', () => openChaptersModal(true));
  document.getElementById('btn-lattice')!.addEventListener('click', () => {
    SFX.unlock();
    if (screen === 'play') openWorkbench();
    else if (screen === 'workbench') closeOverlays();
  });
  document.getElementById('btn-map')!.addEventListener('click', () => openChaptersModal(false));
  document.getElementById('btn-touch')!.addEventListener('click', () => { touchMode = !touchMode; syncTouchUI(); });
  document.getElementById('btn-mute')!.addEventListener('click', () => {
    const m = SFX.toggleMute();
    document.getElementById('btn-mute')!.textContent = m ? '×' : '♪';
  });

  // =========================================================================
  // MAIN 60FPS GAME LOOP
  // =========================================================================
  let lastTs = performance.now();
  function frame(ts: number) {
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    if (screen === 'play') {
      const kx = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
      const ky = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0);
      input.moveX = Math.abs(touchMoveX) > 0.05 ? touchMoveX : kx;
      input.moveY = Math.abs(touchMoveY) > 0.05 ? touchMoveY : ky;
      if (!touchMode) input.slowMoHeld = keys.has('q') || keys.has('alt');

      engine.update(dt, input, chamberIdx);
      input.slashQueued = false;
      input.castQueued = false;
      input.dashQueued = false;
      input.breakthroughQueued = false;

      // Update HUD bars cleanly
      const p = engine.player;
      (document.getElementById('bar-hp') as HTMLElement).style.width = `${(p.hp / p.maxHp) * 100}%`;
      document.getElementById('val-hp')!.textContent = `${Math.ceil(p.hp)}`;
      (document.getElementById('bar-res') as HTMLElement).style.width = `${p.resonance}%`;
      document.getElementById('val-res')!.textContent = p.breakthroughTimer > 0 ? 'VEIL!' : `${Math.floor(p.resonance)}%`;
      (document.getElementById('bar-foc') as HTMLElement).style.width = `${p.focus}%`;
      document.getElementById('val-foc')!.textContent = `${Math.floor(p.focus)}`;

      const latBtn = document.getElementById('btn-lattice')!;
      latBtn.classList.toggle('pulse', satchel.length > 0);
      latBtn.textContent = satchel.length > 0 ? `LATTICE (${satchel.length} NEW)` : 'LATTICE [TAB]';

      const boss = engine.enemies.find(e => e.kind === 'boss_default');
      const bossWrap = document.getElementById('boss-bar')!;
      if (boss) {
        bossWrap.classList.remove('hidden');
        (document.getElementById('boss-fill') as HTMLElement).style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
      } else {
        bossWrap.classList.add('hidden');
      }
    } else {
      // Gentle living cosmic ambiance while Title / Workbench / Dialogue is open!
      engine.time += dt;
    }

    engine.render(pipe, screen === 'play' && input.slowMoHeld);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

boot();
