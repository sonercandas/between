import './styles.css';
import { audio } from './audio/synth';
import {
  CHAPTERS,
  CHAPTER_1_PATH,
  DialogueChoice,
  buildIntroLog,
  buildMachineElfEncounter,
  buildMantisEncounter,
} from './data/entities';
import {
  BoonDef,
  BoonSlot,
  MetaSave,
  PatronId,
  RunBuild,
  computeCombatModifiers,
  createInitialRunBuild,
  getBoonById,
  grantBoon,
  loadMetaSave,
  saveMetaSave,
} from './data/roguelikeProgression';
import { CombatEngine, HudState } from './game/combatEngine';
import { openBoonModal } from './ui/boonModal';
import { openDialogueModal } from './ui/dialogueModal';
import { openSanctuaryModal } from './ui/sanctuaryModal';

// DOM references
const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const hudTop = document.getElementById('hud-top')!;
const hudBottom = document.getElementById('hud-bottom')!;
const bossBar = document.getElementById('boss-bar')!;
const bossNameEl = document.getElementById('boss-name')!;
const bossFillEl = document.getElementById('boss-fill')!;

const barHp = document.getElementById('bar-hp')!;
const valHp = document.getElementById('val-hp')!;
const hudChap = document.getElementById('hud-chap')!;
const hudRoom = document.getElementById('hud-room')!;
const hudWave = document.getElementById('hud-wave')!;
const hudSync = document.getElementById('hud-sync')!;
const hudFreq = document.getElementById('hud-freq')!;
const hudTraces = document.getElementById('hud-traces')!;
const flipCdMask = document.getElementById('flip-cd-mask')!;
const hudFlipChip = document.getElementById('hud-flip-chip')!;

const titleOverlay = document.getElementById('title-overlay')!;
const titleTracesEl = document.getElementById('title-traces')!;
const modalOverlay = document.getElementById('modal-overlay')!;
const touchLayer = document.getElementById('touch-layer')!;

const btnStart = document.getElementById('btn-start')!;
const btnTitleSanctuary = document.getElementById('btn-title-sanctuary')!;
const btnTitleChapters = document.getElementById('btn-title-chapters')!;
const btnBuild = document.getElementById('btn-build')!;
const btnChapters = document.getElementById('btn-chapters')!;
const btnTouch = document.getElementById('btn-touch')!;
const btnVoice = document.getElementById('btn-voice')!;
const btnMute = document.getElementById('btn-mute')!;

// Persistent Meta & Active Run state
let meta: MetaSave = loadMetaSave();
let runBuild: RunBuild = createInitialRunBuild(meta);
let runSeed = Date.now() & 0xffffff;
let pathIndex = 0;
let runTraces = 0;
let runDrops = 0;
let inRun = false;
let touchEnabled = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

function refreshTitleTraces(): void {
  titleTracesEl.textContent = `◈ ${meta.traces} TRACES`;
}

function renderLoadoutPips(): void {
  const slots: BoonSlot[] = ['slash', 'cast', 'flip', 'dash'];
  for (const slot of slots) {
    const el = document.getElementById(`pips-${slot}`);
    if (!el) continue;
    let totalRanks = 0;
    for (const [id, rank] of Object.entries(runBuild.boons)) {
      const def = getBoonById(id);
      if (def && def.slot === slot) totalRanks += rank;
    }
    el.innerHTML = '';
    const cap = Math.min(6, totalRanks);
    for (let i = 0; i < cap; i++) {
      const pip = document.createElement('span');
      pip.className = slot === 'flip' ? 'vc-pip hyper' : 'vc-pip';
      el.appendChild(pip);
    }
  }
}

function updateHud(hud: HudState): void {
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  barHp.style.width = `${hpPct}%`;
  valHp.textContent = `HP ${hud.hp} / ${hud.maxHp}${hud.deathDefianceLeft > 0 ? ' · ✦' : ''}`;
  hudChap.textContent = 'CH. I';
  hudRoom.textContent = hud.stageName;
  hudWave.textContent = hud.bossName ? 'BOSS' : `WAVE ${hud.waveIndex}/${hud.waveCount}`;
  hudSync.textContent = `SYNC ×${hud.syncMult.toFixed(1)}`;
  hudFreq.textContent = hud.freq === 'lucid' ? 'LUCID' : 'HYPERSPACE';
  hudTraces.textContent = `◈ ${meta.traces + runTraces + hud.traces}`;
  flipCdMask.style.height = `${Math.round(hud.flipCooldownRatio * 100)}%`;

  document.body.classList.toggle('freq-lucid', hud.freq === 'lucid');
  document.body.classList.toggle('freq-hyperspace', hud.freq === 'hyperspace');

  if (hud.bossName) {
    bossBar.classList.remove('hidden');
    bossNameEl.textContent = hud.bossName;
    bossFillEl.style.width = `${Math.round(hud.bossHpRatio * 100)}%`;
  } else {
    bossBar.classList.add('hidden');
  }
}

const engine = new CombatEngine(canvas, {
  onHudUpdate: updateHud,
  onChamberCleared: ({ tracesEarned, realityDrops }) => {
    runTraces += tracesEarned;
    runDrops += realityDrops;
    meta.traces += tracesEarned;
    meta.totalRealityDrops += realityDrops;
    meta.bestChamber = Math.max(meta.bestChamber, pathIndex + 1);
    saveMetaSave(meta);
    refreshTitleTraces();

    const node = CHAPTER_1_PATH[pathIndex];
    if (node.type === 'boss') {
      meta.victories += 1;
      saveMetaSave(meta);
      showRunSummary(true);
      return;
    }

    // Within-Run Roguelike Boon Draft after clearing a combat chamber!
    engine.setPaused(true);
    audio.setMusicMode('explore');
    const patronBias: PatronId = pathIndex === 0 ? 'log' : 'mantis';
    openBoonModal({
      build: runBuild,
      title: 'CHAMBER CLEARED · SELECT A BOON',
      subtitle: `+${tracesEarned} TRACES COLLECTED · CHOOSE ONE UPGRADE FOR THIS RUN`,
      patronBias,
      onPick: (boon: BoonDef) => {
        audio.sfxUi(true);
        grantBoon(runBuild, boon.id);
        renderLoadoutPips();
        engine.applyModifiers(computeCombatModifiers(runBuild, meta));
        advancePath();
      },
    });
  },
  onPlayerDefeated: ({ tracesEarned, realityDrops }) => {
    runTraces += tracesEarned;
    runDrops += realityDrops;
    meta.traces += tracesEarned;
    meta.totalRealityDrops += realityDrops;
    saveMetaSave(meta);
    refreshTitleTraces();
    audio.setMusicMode('title');
    showRunSummary(false);
  },
});

engine.startLoop();

function startNewRun(): void {
  audio.unlock();
  audio.sfxUi(true);
  inRun = true;
  runSeed = (Date.now() ^ Math.floor(Math.random() * 1e6)) >>> 0;
  pathIndex = 0;
  runTraces = 0;
  runDrops = 0;
  runBuild = createInitialRunBuild(meta);
  meta.runsPlayed += 1;
  saveMetaSave(meta);
  refreshTitleTraces();

  titleOverlay.classList.add('hidden');
  modalOverlay.classList.add('hidden');
  hudTop.classList.remove('hidden');
  hudBottom.classList.remove('hidden');
  syncTouchUI();

  const mods = computeCombatModifiers(runBuild, meta);
  engine.initRun(mods);
  renderLoadoutPips();

  // Brief intro log on first run, otherwise jump straight into Chamber 1!
  if (meta.runsPlayed === 1) {
    engine.setPaused(true);
    audio.setMusicMode('entity');
    // Load chamber backdrop immediately so the live arena renders behind dialogue!
    const first = CHAPTER_1_PATH[0];
    engine.loadChamber(0, runSeed, false, first.waves ?? 2, mods);
    engine.setPaused(true);
    openDialogueModal(buildIntroLog(), (choice) => {
      applyDialogueChoice(choice);
      audio.setMusicMode('combat');
      engine.setPaused(false);
    });
  } else {
    enterCurrentChamber();
  }
}

function advancePath(): void {
  pathIndex++;
  if (pathIndex >= CHAPTER_1_PATH.length) {
    showRunSummary(true);
    return;
  }
  enterCurrentChamber();
}

function enterCurrentChamber(): void {
  const node = CHAPTER_1_PATH[pathIndex];
  const mods = computeCombatModifiers(runBuild, meta);

  if (node.type === 'mantis' || node.type === 'elf') {
    engine.setPaused(true);
    audio.setMusicMode('entity');
    const enc =
      node.type === 'mantis'
        ? buildMantisEncounter()
        : buildMachineElfEncounter(Math.random() < 0.45);
    openDialogueModal(enc, (choice) => {
      applyDialogueChoice(choice);
      advancePath();
    });
    return;
  }

  const isBoss = node.type === 'boss';
  audio.setMusicMode(isBoss ? 'boss' : 'combat');
  engine.loadChamber(pathIndex, runSeed, isBoss, node.waves ?? 2, mods);
}

function applyDialogueChoice(choice: DialogueChoice): void {
  runBuild.alignment += choice.alignmentDelta;
  if (choice.grantBoonId) {
    grantBoon(runBuild, choice.grantBoonId);
    renderLoadoutPips();
    engine.applyModifiers(computeCombatModifiers(runBuild, meta));
  }
  if (choice.healHp) {
    engine.healPlayer(choice.healHp);
  }
  if (choice.grantTraces) {
    runTraces += choice.grantTraces;
    meta.traces += choice.grantTraces;
    saveMetaSave(meta);
    refreshTitleTraces();
  }
}

function showRunSummary(victory: boolean): void {
  inRun = false;
  engine.setPaused(true);
  const boonCount = Object.values(runBuild.boons).reduce((a, b) => a + b, 0);
  const lean =
    runBuild.alignment < 0
      ? 'NEUROCHEMISTRY (LUCID)'
      : runBuild.alignment > 0
      ? 'EXTRADIMENSIONAL (CONTACT)'
      : 'BALANCED THRESHOLD';

  modalOverlay.innerHTML = `
    <div class="zine-modal">
      <div class="zm-head">
        <div class="zm-title">${victory ? 'CHAPTER I CLEARED · THE DEFAULT MODE SHATTERED' : 'SIGNAL LOST · RETURNED TO THRESHOLD'}</div>
      </div>
      <p style="font-size:13px;line-height:1.5;font-weight:700;margin-bottom:8px;">
        ${
          victory
            ? 'The monolithic guardian fractures into prism glass. Beyond the observation slit, Chapter II: The Chrysanthemum hums in waiting.'
            : 'Your consciousness snaps back to baseline—but every Resonance Trace you harvested stays permanently etched into the Threshold Sanctuary.'
        }
      </p>
      <div class="zm-stats">
        <div class="zm-stat"><small>TRACES BANKED</small><b>+${runTraces} (◈ ${meta.traces})</b></div>
        <div class="zm-stat"><small>REALITY DROPS</small><b>${runDrops}</b></div>
        <div class="zm-stat"><small>BOON RANKS</small><b>${boonCount}</b></div>
        <div class="zm-stat"><small>THESIS LEAN</small><b style="font-size:13px">${lean}</b></div>
      </div>
      <div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap;">
        <button class="zine-btn accent big" id="sum-sanctuary">SPEND TRACES (SANCTUARY)</button>
        <button class="zine-btn primary big" id="sum-retry">NEW RUN</button>
        <button class="zine-btn big" id="sum-title">TITLE</button>
      </div>
    </div>
  `;
  modalOverlay.classList.remove('hidden');

  document.getElementById('sum-sanctuary')!.addEventListener('click', () => {
    audio.sfxUi(true);
    modalOverlay.classList.add('hidden');
    openSanctuaryModal({
      meta,
      onUpdate: (updated) => {
        meta = updated;
        refreshTitleTraces();
      },
      onClose: () => showRunSummary(victory),
    });
  });
  document.getElementById('sum-retry')!.addEventListener('click', () => {
    modalOverlay.classList.add('hidden');
    startNewRun();
  });
  document.getElementById('sum-title')!.addEventListener('click', () => {
    modalOverlay.classList.add('hidden');
    hudTop.classList.add('hidden');
    hudBottom.classList.add('hidden');
    bossBar.classList.add('hidden');
    touchLayer.classList.add('hidden');
    titleOverlay.classList.remove('hidden');
  });
}

function showChaptersModal(): void {
  const wasPaused = inRun;
  if (inRun) engine.setPaused(true);
  modalOverlay.innerHTML = `
    <div class="zine-modal">
      <div class="zm-head">
        <div class="zm-title">BETWEEN · 4-CHAPTER JOURNEY</div>
        <button class="zine-btn" id="close-ch-modal">CLOSE</button>
      </div>
      <div class="zm-grid">
        ${CHAPTERS.map(
          (c) => `
          <div class="zm-card ${c.implemented ? 'active' : 'locked'}">
            <div style="font-weight:900;font-size:10px;letter-spacing:1.2px;color:#ff168a;">CHAPTER ${c.roman} · ${c.realm}</div>
            <div style="font-weight:900;font-size:15px;margin:2px 0;">${c.name}</div>
            <p style="margin-bottom:6px;">${c.desc}</p>
            <div style="font-weight:900;font-size:10.5px;">GUARDIAN: ${c.bossName} ${
              c.implemented ? '· [PLAYABLE NOW]' : '· [COMING NEXT]'
            }</div>
          </div>`
        ).join('')}
      </div>
    </div>
  `;
  modalOverlay.classList.remove('hidden');
  document.getElementById('close-ch-modal')!.addEventListener('click', () => {
    audio.sfxUi(false);
    modalOverlay.classList.add('hidden');
    if (wasPaused && inRun) engine.setPaused(false);
  });
}

function showBuildInspectorModal(): void {
  if (!inRun) return;
  engine.setPaused(true);
  const entries = Object.entries(runBuild.boons);
  modalOverlay.innerHTML = `
    <div class="zine-modal">
      <div class="zm-head">
        <div class="zm-title">ACTIVE RUN BOONS (${entries.length}) · REROLLS: ${runBuild.rerollsLeft}</div>
        <button class="zine-btn" id="close-boon-list">RESUME</button>
      </div>
      ${
        entries.length === 0
          ? `<p style="font-size:13px;font-weight:700;padding:12px 0;">No Boons drafted yet. Clear this chamber or speak with an Entity to draft your first Boon!</p>`
          : `<div class="zm-grid">${entries
              .map(([id, rank]) => {
                const b = getBoonById(id);
                if (!b) return '';
                return `<div class="zm-card">
                  <div style="display:flex;justify-content:space-between;font-weight:900;font-size:10px;letter-spacing:1px;">
                    <span style="color:#ff168a;">${b.slot.toUpperCase()}</span>
                    <span>RANK ${rank}/${b.maxRank}</span>
                  </div>
                  <div style="font-weight:900;font-size:14px;margin:2px 0;">${b.name}</div>
                  <div>${b.rankDetails[Math.min(rank - 1, 2)]}</div>
                </div>`;
              })
              .join('')}</div>`
      }
    </div>
  `;
  modalOverlay.classList.remove('hidden');
  document.getElementById('close-boon-list')!.addEventListener('click', () => {
    audio.sfxUi(false);
    modalOverlay.classList.add('hidden');
    engine.setPaused(false);
  });
}

// Button event bindings
btnStart.addEventListener('click', startNewRun);

btnTitleSanctuary.addEventListener('click', () => {
  audio.unlock();
  audio.sfxUi(true);
  openSanctuaryModal({
    meta,
    onUpdate: (updated) => {
      meta = updated;
      refreshTitleTraces();
    },
    onClose: () => {},
  });
});

btnTitleChapters.addEventListener('click', () => {
  audio.unlock();
  audio.sfxUi(true);
  showChaptersModal();
});

btnBuild.addEventListener('click', () => {
  audio.sfxUi(true);
  showBuildInspectorModal();
});

btnChapters.addEventListener('click', () => {
  audio.sfxUi(true);
  showChaptersModal();
});

function syncTouchUI(): void {
  touchLayer.classList.toggle('hidden', !touchEnabled || !inRun);
  document.body.classList.toggle('touch-active', touchEnabled);
}

btnTouch.addEventListener('click', () => {
  touchEnabled = !touchEnabled;
  syncTouchUI();
  audio.sfxUi(true);
});

btnVoice.addEventListener('click', () => {
  const mode = audio.cycleVoiceMode();
  btnVoice.textContent = `AUDIO: ${mode.toUpperCase()}`;
  audio.sfxUi(true);
});

btnMute.addEventListener('click', () => {
  audio.unlock();
  const m = audio.toggleMute();
  btnMute.textContent = m ? '✕' : '♪';
});

hudFlipChip.addEventListener('click', () => {
  engine.triggerFlip();
});

// Touch Controls Wiring (Twin-input virtual stick + Hold-to-attack Slash/Cast + Flip/Dash)
const stickZone = document.getElementById('stick-zone')!;
const stickKnob = document.getElementById('stick-knob')!;
let stickPointerId: number | null = null;

function handleStick(clientX: number, clientY: number): void {
  const rect = stickZone.getBoundingClientRect();
  const cx = rect.left + rect.width * 0.5;
  const cy = rect.top + rect.height * 0.5;
  const maxR = rect.width * 0.38;
  let dx = clientX - cx;
  let dy = clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > maxR) {
    dx = (dx / dist) * maxR;
    dy = (dy / dist) * maxR;
  }
  stickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  engine.setTouchMove(dx / maxR, dy / maxR);
}

stickZone.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  audio.unlock();
  stickPointerId = e.pointerId;
  stickZone.setPointerCapture(e.pointerId);
  handleStick(e.clientX, e.clientY);
});
stickZone.addEventListener('pointermove', (e) => {
  if (e.pointerId !== stickPointerId) return;
  handleStick(e.clientX, e.clientY);
});
const resetStick = (e: PointerEvent) => {
  if (e.pointerId !== stickPointerId) return;
  stickPointerId = null;
  stickKnob.style.transform = 'translate(0px, 0px)';
  engine.setTouchMove(0, 0);
};
stickZone.addEventListener('pointerup', resetStick);
stickZone.addEventListener('pointercancel', resetStick);

function bindHoldButton(id: string, fn: () => void, intervalMs = 110): void {
  const el = document.getElementById(id)!;
  let timer: number | null = null;
  const stop = () => {
    if (timer !== null) {
      window.clearInterval(timer);
      timer = null;
    }
    el.classList.remove('pressed');
  };
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    audio.unlock();
    el.classList.add('pressed');
    fn();
    if (intervalMs > 0) {
      stop();
      el.classList.add('pressed');
      timer = window.setInterval(fn, intervalMs);
    }
  });
  el.addEventListener('pointerup', stop);
  el.addEventListener('pointercancel', stop);
  el.addEventListener('pointerleave', stop);
}

bindHoldButton('t-flip', () => engine.triggerFlip(), 0);
bindHoldButton('t-slash', () => engine.triggerSlash(), 110);
bindHoldButton('t-cast', () => engine.triggerCast(), 140);
bindHoldButton('t-dash', () => engine.triggerDash(), 0);
syncTouchUI();

// Expose debug/inspection hooks on window for automated Playwright verification
(window as unknown as Record<string, unknown>).__BETWEEN__ = {
  flip: () => engine.triggerFlip(),
  openBoonDemo: () =>
    openBoonModal({
      build: runBuild,
      title: 'CHAMBER CLEARED · SELECT A BOON',
      subtitle: 'CHOOSE ONE UPGRADE FOR THIS RUN',
      onPick: (b) => {
        grantBoon(runBuild, b.id);
        renderLoadoutPips();
      },
    }),
  openMantisDemo: () => openDialogueModal(buildMantisEncounter(), () => {}),
  openElfDemo: () => openDialogueModal(buildMachineElfEncounter(false), () => {}),
  openSanctuaryDemo: () =>
    openSanctuaryModal({
      meta,
      onUpdate: (u) => {
        meta = u;
        refreshTitleTraces();
      },
      onClose: () => {},
    }),
  loadArchetype: (idx: number, isBoss = false) => {
    engine.loadChamber(idx, 4242, isBoss, 2, computeCombatModifiers(runBuild, meta));
  },
};

refreshTitleTraces();
