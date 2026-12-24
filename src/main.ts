import './styles.css';
import { audio } from './audio/synth';
import {
  CHAPTERS,
  CHAPTER_1_PATH,
  DialogueChoice,
  buildIntroLog,
  buildMachineElfEncounter,
  buildMantisEncounter,
  buildSanctumEncounter,
} from './data/entities';
import {
  BoonDef,
  BoonSlot,
  MetaSave,
  PatronId,
  RunBuild,
  WEAPONS,
  WeaponId,
  computeCombatModifiers,
  createInitialRunBuild,
  getBoonById,
  grantBoon,
  loadMetaSave,
  saveMetaSave,
} from './data/roguelikeProgression';
import { ChamberMode, CombatEngine, ExitPortalSpec, HudState } from './game/combatEngine';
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
const barThresh = document.getElementById('bar-thresh')!;
const valThresh = document.getElementById('val-thresh')!;
const hudChap = document.getElementById('hud-chap')!;
const hudRoom = document.getElementById('hud-room')!;
const hudWave = document.getElementById('hud-wave')!;
const hudSync = document.getElementById('hud-sync')!;
const hudTraces = document.getElementById('hud-traces')!;
const hudSlashChip = document.getElementById('hud-slash-chip')!;
const comboPipsEl = document.getElementById('combo-pips')!;
const slashWeaponLabelEl = document.getElementById('slash-weapon-label')!;
const egoChargeFill = document.getElementById('ego-charge-fill')!;
const egoChipLabel = document.getElementById('ego-chip-label')!;
const hudEgoChip = document.getElementById('hud-ego-chip')!;
const hudCastChip = document.getElementById('hud-cast-chip')!;
const castChargesEl = document.getElementById('cast-charges')!;
const tCastBtn = document.getElementById('t-cast')!;
const tCastChargesEl = document.getElementById('t-cast-charges')!;
const tEgoBtn = document.getElementById('t-ego')!;
const tEgoFill = document.getElementById('t-ego-fill')!;
const tEgoLabel = document.getElementById('t-ego-label')!;

const chamberCurtain = document.getElementById('chamber-curtain')!;
const ccKicker = document.getElementById('cc-kicker')!;
const ccTitle = document.getElementById('cc-title')!;
const ccSub = document.getElementById('cc-sub')!;

const titleOverlay = document.getElementById('title-overlay')!;
const titleTracesEl = document.getElementById('title-traces')!;
const titleWeaponStrip = document.getElementById('title-weapon-strip')!;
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
let runEgoDeaths = 0;
let inRun = false;
let transitioning = false;
let pendingRouteBonus: 'none' | 'heal' | 'traces' = 'none';
let touchEnabled = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

function renderTitleWeaponStrip(): void {
  if (!titleWeaponStrip) return;
  titleWeaponStrip.innerHTML = '';
  for (const w of WEAPONS) {
    const unlocked = meta.unlockedWeapons.includes(w.id);
    const active = meta.selectedWeapon === w.id;
    const btn = document.createElement('button');
    btn.className = `tw-btn${active ? ' active' : ''}${!unlocked ? ' locked' : ''}`;
    btn.innerHTML = `
      <span class="tw-head">
        <span>${w.name}</span>
        <span class="tw-tag">${active ? 'EQUIPPED' : unlocked ? 'READY' : `◈ ${w.unlockCost}`}</span>
      </span>
      <span class="tw-sub">${w.tag}</span>
    `;
    btn.addEventListener('click', () => {
      audio.unlock();
      if (unlocked) {
        meta.selectedWeapon = w.id;
        saveMetaSave(meta);
        audio.sfxWeaponEquip();
        refreshTitleTraces();
      } else if (meta.traces >= w.unlockCost) {
        meta.traces -= w.unlockCost;
        meta.unlockedWeapons.push(w.id);
        meta.selectedWeapon = w.id;
        saveMetaSave(meta);
        audio.sfxWeaponEquip();
        refreshTitleTraces();
      } else {
        audio.sfxUi(false);
      }
    });
    titleWeaponStrip.appendChild(btn);
  }
}

function refreshTitleTraces(): void {
  titleTracesEl.textContent = `◈ ${meta.traces} TRACES`;
  renderTitleWeaponStrip();
}

function renderLoadoutPips(): void {
  const slots: BoonSlot[] = ['slash', 'cast', 'ego', 'dash'];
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
      pip.className = slot === 'ego' ? 'vc-pip hyper' : 'vc-pip';
      el.appendChild(pip);
    }
  }
}

function updateHud(hud: HudState): void {
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  barHp.style.width = `${hpPct}%`;
  valHp.textContent = `HP ${hud.hp} / ${hud.maxHp}${hud.deathDefianceLeft > 0 ? ' · ✦' : ''}`;

  // 3-Hit Combo Pips + Active Weapon Name on LMB chip!
  comboPipsEl.textContent = hud.comboStep === 3 ? '●●★' : hud.comboStep === 2 ? '●●○' : '●○○';
  slashWeaponLabelEl.textContent =
    hud.weaponId === 'daggers'
      ? 'TWIN-DAGGERS'
      : hud.weaponId === 'scythe'
      ? 'SCYTHE'
      : 'PRISM BLADE';
  hudSlashChip.classList.toggle('combo-finisher', hud.comboStep === 3);

  const castDots =
    '◈'.repeat(Math.max(0, hud.castCharges)) +
    '◇'.repeat(Math.max(0, hud.maxCastCharges - hud.castCharges));
  castChargesEl.textContent = castDots;
  tCastChargesEl.textContent = castDots;
  hudCastChip.classList.toggle('cast-empty', hud.castCharges <= 0);
  tCastBtn.classList.toggle('cast-empty', hud.castCharges <= 0);

  const tPct = Math.max(0, Math.min(100, Math.round(hud.threshold)));
  barThresh.style.width = `${tPct}%`;
  const holdSecs = (hud.egoHoldRatio * 5.5).toFixed(1);
  const phaseLabel = hud.egoReady
    ? `✦ EGO DEATH · ${holdSecs}s`
    : hud.phase === 'breakthrough'
    ? `BREAKTHROUGH · ${tPct}%`
    : hud.phase === 'crossing'
    ? `CROSSING · ${tPct}%`
    : `BASELINE · ${tPct}%`;
  valThresh.textContent = phaseLabel;

  egoChargeFill.style.height = `${tPct}%`;
  egoChipLabel.textContent = hud.egoReady ? `✦ EGO (${holdSecs}s)` : `✦ EGO ${tPct}%`;
  hudEgoChip.classList.toggle('ready', hud.egoReady);

  tEgoFill.style.width = `${tPct}%`;
  tEgoLabel.textContent = hud.egoReady ? '✦ EGO DEATH!!' : `✦ EGO ${tPct}%`;
  tEgoBtn.classList.toggle('ready', hud.egoReady);

  const curNode = CHAPTER_1_PATH[pathIndex];
  hudChap.textContent = `CH. I · ${pathIndex + 1}/${CHAPTER_1_PATH.length}`;
  hudRoom.textContent = curNode ? curNode.title : hud.stageName;
  hudWave.textContent = hud.bossName
    ? curNode?.type === 'miniboss'
      ? 'MID-BOSS'
      : 'GUARDIAN'
    : hud.waveCount === 0
    ? 'SANCTUM'
    : `WAVE ${hud.waveIndex}/${hud.waveCount}`;
  hudSync.textContent = `SYNC ×${hud.syncMult.toFixed(1)}`;
  hudTraces.textContent = `◈ ${meta.traces + runTraces + hud.traces}`;

  document.body.classList.toggle('freq-lucid', hud.freq === 'lucid');
  document.body.classList.toggle('freq-hyperspace', hud.freq === 'hyperspace');
  document.body.classList.toggle('phase-baseline', hud.phase === 'baseline');
  document.body.classList.toggle('phase-crossing', hud.phase === 'crossing');
  document.body.classList.toggle('phase-breakthrough', hud.phase === 'breakthrough');
  document.body.classList.toggle('ego-ready', hud.egoReady);

  if (hud.bossName) {
    bossBar.classList.remove('hidden');
    bossNameEl.textContent = hud.bossName;
    bossFillEl.style.width = `${Math.round(hud.bossHpRatio * 100)}%`;
  } else {
    bossBar.classList.add('hidden');
  }
}

function transitionWithCurtain(
  kicker: string,
  title: string,
  subtitle: string,
  onMidpoint: () => void,
  onFinished?: () => void
): void {
  if (transitioning) return;
  transitioning = true;
  engine.setPaused(true);

  ccKicker.textContent = kicker;
  ccTitle.textContent = title;
  ccSub.textContent = subtitle;
  chamberCurtain.classList.add('visible');

  window.setTimeout(() => {
    onMidpoint();
    window.setTimeout(() => {
      chamberCurtain.classList.remove('visible');
      window.setTimeout(() => {
        transitioning = false;
        if (onFinished) onFinished();
      }, 360);
    }, 620);
  }, 420);
}

function openNextPortals(): void {
  const next = CHAPTER_1_PATH[pathIndex + 1];
  if (!next) {
    showRunSummary(true);
    return;
  }

  const specs: ExitPortalSpec[] = [];
  if (next.type === 'combat') {
    const mods = computeCombatModifiers(runBuild, meta);
    const injured = engine.getPlayerHp() < mods.maxHp * 0.85;
    specs.push({
      id: 'route_standard',
      label: `✦ ${next.title}`,
      sublabel: 'STANDARD THRESHOLD · +PATRON BOON',
      accent: '#00e5ff',
    });
    specs.push(
      injured
        ? {
            id: 'route_heal',
            label: `♥ RECOVERY ROUTE`,
            sublabel: `${next.title} · +30 HP ON ENTRY`,
            accent: '#34f5a8',
          }
        : {
            id: 'route_traces',
            label: `◈ TRACE VAULT ROUTE`,
            sublabel: `${next.title} · +35 TRACES ON ENTRY`,
            accent: '#ffd500',
          }
    );
  } else if (next.type === 'mantis') {
    specs.push({
      id: 'route_standard',
      label: '☤ OBSERVATION SLIT 04',
      sublabel: 'MANTIS LAB OBSERVER ENCOUNTER',
      accent: '#34f5a8',
    });
  } else if (next.type === 'elf') {
    specs.push({
      id: 'route_standard',
      label: '✦ CHRYSANTHEMUM FOLD',
      sublabel: 'MACHINE ELF SIGNAL DETECTED',
      accent: '#ff168a',
    });
  } else if (next.type === 'miniboss') {
    specs.push({
      id: 'route_standard',
      label: '⚠ MID-BOSS GATE',
      sublabel: 'THE CALIBRATOR · HIGH-TIER BOON',
      accent: '#ffd500',
    });
  } else if (next.type === 'sanctum') {
    specs.push({
      id: 'route_standard',
      label: '♥ THRESHOLD SANCTUM',
      sublabel: 'RESTORE & PREPARE BEFORE GUARDIAN',
      accent: '#34f5a8',
    });
  } else if (next.type === 'boss') {
    specs.push({
      id: 'route_standard',
      label: '⚠ GUARDIAN GATE',
      sublabel: 'CHAPTER I BOSS · THE DEFAULT MODE',
      accent: '#ff168a',
    });
  }

  engine.setPaused(false);
  audio.setMusicMode('explore');
  engine.openExitPortals(specs);
}

const engine = new CombatEngine(canvas, {
  onHudUpdate: updateHud,
  onRelicClaimed: ({ tracesEarned, egoDeaths, kind }) => {
    runTraces += tracesEarned;
    runEgoDeaths += egoDeaths;
    meta.traces += tracesEarned;
    meta.totalEgoDeaths += egoDeaths;
    meta.bestChamber = Math.max(meta.bestChamber, pathIndex + 1);
    saveMetaSave(meta);
    refreshTitleTraces();

    engine.setPaused(true);

    if (kind === 'fountain') {
      // Calm Sanctum Healing Fountain + Pre-Boss Threshold Log
      audio.setMusicMode('entity');
      openDialogueModal(buildSanctumEncounter(), (choice) => {
        applyDialogueChoice(choice);
        openNextPortals();
      });
      return;
    }

    // Physical Boon Relic Claimed -> Draft a Boon, then open physical 3D Exit Portals!
    audio.setMusicMode('explore');
    const node = CHAPTER_1_PATH[pathIndex];
    const patronBias: PatronId =
      node?.type === 'miniboss' ? 'elf' : pathIndex % 2 === 0 ? 'log' : 'mantis';
    openBoonModal({
      build: runBuild,
      title:
        node?.type === 'miniboss'
          ? 'SENTINEL DEFEATED · SELECT RARE BOON'
          : 'RELIC CLAIMED · SELECT A BOON',
      subtitle: `+${tracesEarned} TRACES BANKED · CHOOSE ONE UPGRADE, THEN STEP THROUGH A GATE`,
      patronBias,
      onPick: (boon: BoonDef) => {
        audio.sfxUi(true);
        grantBoon(runBuild, boon.id);
        renderLoadoutPips();
        engine.applyModifiers(computeCombatModifiers(runBuild, meta));
        openNextPortals();
      },
    });
  },
  onPortalEntered: (portalId: string) => {
    pendingRouteBonus =
      portalId === 'route_heal' ? 'heal' : portalId === 'route_traces' ? 'traces' : 'none';
    advancePath();
  },
  onBossDefeated: ({ tracesEarned, egoDeaths }) => {
    runTraces += tracesEarned;
    runEgoDeaths += egoDeaths;
    meta.traces += tracesEarned;
    meta.totalEgoDeaths += egoDeaths;
    meta.bestChamber = CHAPTER_1_PATH.length;
    meta.victories += 1;
    saveMetaSave(meta);
    refreshTitleTraces();
    audio.setMusicMode('explore');
    showRunSummary(true);
  },
  onPlayerDefeated: ({ tracesEarned, egoDeaths }) => {
    runTraces += tracesEarned;
    runEgoDeaths += egoDeaths;
    meta.traces += tracesEarned;
    meta.totalEgoDeaths += egoDeaths;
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
  runEgoDeaths = 0;
  pendingRouteBonus = 'none';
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

  const first = CHAPTER_1_PATH[0];
  if (meta.runsPlayed === 1) {
    engine.loadChamber(0, runSeed, 'combat', first.waves ?? 2, mods);
    engine.setPaused(true);
    audio.setMusicMode('entity');
    openDialogueModal(buildIntroLog(), (choice) => {
      applyDialogueChoice(choice);
      audio.setMusicMode('combat');
      engine.setPaused(false);
    });
  } else {
    enterCurrentChamber(true);
  }
}

function advancePath(): void {
  pathIndex++;
  if (pathIndex >= CHAPTER_1_PATH.length) {
    showRunSummary(true);
    return;
  }
  enterCurrentChamber(true);
}

function enterCurrentChamber(withCurtain = true): void {
  const node = CHAPTER_1_PATH[pathIndex];
  const mods = computeCombatModifiers(runBuild, meta);
  const kicker = `CHAPTER I · CHAMBER ${pathIndex + 1} OF ${CHAPTER_1_PATH.length}`;

  const loadNow = () => {
    if (node.type === 'mantis' || node.type === 'elf') {
      // Load calm quiet arena backdrop underneath the entity encounter!
      engine.loadChamber(pathIndex, runSeed, 'calm', 0, mods);
      engine.setPaused(true);
      audio.setMusicMode('entity');
      return;
    }

    const mode: ChamberMode =
      node.type === 'boss'
        ? 'boss'
        : node.type === 'miniboss'
        ? 'miniboss'
        : node.type === 'sanctum'
        ? 'sanctum'
        : 'combat';

    audio.setMusicMode(mode === 'boss' || mode === 'miniboss' ? 'boss' : mode === 'sanctum' ? 'explore' : 'combat');
    engine.loadChamber(pathIndex, runSeed, mode, node.waves ?? 3, mods);
    engine.setPaused(true);

    // Apply chosen portal route entry reward cleanly!
    if (pendingRouteBonus === 'heal') {
      engine.healPlayer(30);
    } else if (pendingRouteBonus === 'traces') {
      runTraces += 35;
      meta.traces += 35;
      saveMetaSave(meta);
      refreshTitleTraces();
    }
    pendingRouteBonus = 'none';
  };

  const afterCurtain = () => {
    if (node.type === 'mantis' || node.type === 'elf') {
      const enc =
        node.type === 'mantis'
          ? buildMantisEncounter()
          : buildMachineElfEncounter(Math.random() < 0.45);
      openDialogueModal(enc, (choice) => {
        applyDialogueChoice(choice);
        openNextPortals();
      });
    } else {
      engine.setPaused(false);
    }
  };

  if (withCurtain) {
    transitionWithCurtain(kicker, node.title, node.subtitle, loadNow, afterCurtain);
  } else {
    loadNow();
    afterCurtain();
  }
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
        <div class="zm-stat"><small>EGO DEATHS</small><b>${runEgoDeaths}</b></div>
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

hudEgoChip.addEventListener('click', () => {
  engine.triggerEgoDeath();
});

// Touch Controls Wiring (Twin-input virtual stick + Hold-to-attack Slash/Cast + Ego Death/Dash)
// Floating stick: base spawns where the thumb lands inside the left move-zone.
const moveZone = document.getElementById('move-zone')!;
const stickZone = document.getElementById('stick-zone')!;
const stickKnob = document.getElementById('stick-knob')!;
let stickPointerId: number | null = null;
let stickCx = 0; // base center, in move-zone local px
let stickCy = 0;

function placeStickBase(localX: number, localY: number): void {
  const size = stickZone.offsetWidth || 126;
  stickCx = localX;
  stickCy = localY;
  stickZone.style.left = `${localX - size * 0.5}px`;
  stickZone.style.top = `${localY - size * 0.5}px`;
}

function handleStick(clientX: number, clientY: number): void {
  const zr = moveZone.getBoundingClientRect();
  const lx = clientX - zr.left;
  const ly = clientY - zr.top;
  const maxR = (stickZone.offsetWidth || 126) * 0.38;
  const deadR = maxR * 0.24; // ~11.5px center dead circle
  let dx = lx - stickCx;
  let dy = ly - stickCy;
  const dist = Math.hypot(dx, dy);
  if (dist > maxR) {
    // Drag the base along so the thumb never "falls off" the stick
    const over = dist - maxR;
    placeStickBase(stickCx + (dx / dist) * over, stickCy + (dy / dist) * over);
    dx = (dx / dist) * maxR;
    dy = (dy / dist) * maxR;
  }
  stickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  if (dist <= deadR) {
    engine.setTouchMove(0, 0);
  } else {
    const clamped = Math.min(dist, maxR);
    const norm = (clamped - deadR) / (maxR - deadR);
    engine.setTouchMove((dx / clamped) * norm, (dy / clamped) * norm);
  }
}

moveZone.addEventListener('pointerdown', (e) => {
  if (stickPointerId !== null) return;
  e.preventDefault();
  audio.unlock();
  stickPointerId = e.pointerId;
  try { moveZone.setPointerCapture(e.pointerId); } catch { /* ignore if pointer inactive */ }
  const zr = moveZone.getBoundingClientRect();
  stickZone.classList.add('floating');
  placeStickBase(e.clientX - zr.left, e.clientY - zr.top);
  handleStick(e.clientX, e.clientY);
});
moveZone.addEventListener('pointermove', (e) => {
  if (e.pointerId !== stickPointerId) return;
  handleStick(e.clientX, e.clientY);
});
const resetStick = (e: PointerEvent) => {
  if (e.pointerId !== stickPointerId) return;
  stickPointerId = null;
  stickKnob.style.transform = 'translate(0px, 0px)';
  stickZone.classList.remove('floating');
  stickZone.style.left = '';
  stickZone.style.top = '';
  engine.setTouchMove(0, 0);
};
moveZone.addEventListener('pointerup', resetStick);
moveZone.addEventListener('pointercancel', resetStick);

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

bindHoldButton('t-ego', () => engine.triggerEgoDeath(), 0);
bindHoldButton('t-slash', () => engine.triggerSlash(), 110);
bindHoldButton('t-cast', () => engine.triggerCast(), 140);
bindHoldButton('t-dash', () => engine.triggerDash(), 0);
syncTouchUI();

// Expose debug/inspection hooks on window for automated Playwright verification
(window as unknown as Record<string, unknown>).__BETWEEN__ = {
  setThreshold: (val: number) => engine.debugSetThreshold(val),
  egoDeath: () => engine.triggerEgoDeath(),
  spawnRelicDemo: () => engine.debugClearAndSpawnRelic(),
  showcasePremium: () => engine.debugShowcasePremium(),
  setWeapon: (id: WeaponId) => {
    if (!meta.unlockedWeapons.includes(id)) {
      meta.unlockedWeapons.push(id);
    }
    meta.selectedWeapon = id;
    engine.debugSetWeapon(id);
  },
  triggerFinisher: () => engine.debugTriggerFinisher(),
  openPortalsDemo: () => openNextPortals(),
  showCurtainDemo: () => {
    ccKicker.textContent = 'CHAPTER I · CHAMBER 5 OF 10';
    ccTitle.textContent = 'THE CALIBRATOR';
    ccSub.textContent = 'Mid-Biome Sentinel · Surgical Containment';
    chamberCurtain.classList.add('visible');
  },
  hideCurtainDemo: () => {
    chamberCurtain.classList.remove('visible');
  },
  openBoonDemo: () =>
    openBoonModal({
      build: runBuild,
      title: 'RELIC CLAIMED · SELECT A BOON',
      subtitle: 'CHOOSE ONE UPGRADE, THEN STEP THROUGH A GATE',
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
  loadArchetype: (idx: number, mode: ChamberMode = 'combat') => {
    engine.loadChamber(idx, 4242, mode, 3, computeCombatModifiers(runBuild, meta));
  },
};

refreshTitleTraces();
