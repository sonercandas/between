import './styles.css';
import { audio } from './audio/synth';
import {
  CHAPTERS,
  DialogueChoice,
  buildCh2ArrivalLog,
  buildCh2ElfEncounter,
  buildCh2MantisEncounter,
  buildIntroLog,
  buildMachineElfEncounter,
  buildMantisEncounter,
  DOSE_PHASE_META,
  getChapterPath,
  getDosePhaseForRoom,
} from './data/entities';
import {
  ACTION_ORGANS,
  CHEMICAL_REACTIONS,
  CompoundFamily,
  CompoundOffer,
  EntityBoonDef,
  MAX_ORGAN_SLOTS,
  MAX_SET_SETTING_SLOTS,
  MetaSave,
  ORGAN_IDS,
  OrganId,
  PATRON_META,
  RunBuild,
  SetSettingItemDef,
  WEAPONS,
  WeaponId,
  attachCompound,
  attachDmtSeal,
  attachSetSettingItem,
  clearActiveRun,
  computeCombatModifiers,
  createInitialRunBuild,
  getAllActiveReactions,
  getDmtSealedCount,
  getDmtTierForEmptySlots,
  getEntityBoonById,
  getOrganReactions,
  getSetSettingById,
  getUnsealedOrgans,
  grantEntityBoon,
  loadActiveRun,
  loadMetaSave,
  saveActiveRun,
  saveMetaSave,
} from './data/roguelikeProgression';
import {
  GameSettings,
  applySettingsToDom,
  loadGameSettings,
  saveGameSettings,
} from './data/settings';
import { CarryMomentum, ChamberMode, CombatEngine, ExitPortalSpec, HudState } from './game/combatEngine';
import {
  openBoonModal,
  openDmtSealModal,
  openEntityBoonModal,
  openSetSettingModal,
  openStillnessModal,
} from './ui/boonModal';
import { openDialogueModal } from './ui/dialogueModal';
import { createNeuroLabPanel } from './ui/neuroLabPanel';
import { openSanctuaryModal } from './ui/sanctuaryModal';
import { hapticPulse, setHapticsEnabled } from './utils/haptics';

// DOM references
const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const hudTop = document.getElementById('hud-top')!;
const hudBottom = document.getElementById('hud-bottom')!;
const bossBar = document.getElementById('boss-bar')!;
const bossNameEl = document.getElementById('boss-name')!;
const bossFillTrailEl = document.getElementById('boss-fill-trail')!;
const bossFillEl = document.getElementById('boss-fill')!;
const hudPathRail = document.getElementById('hud-path-rail')!;

const barHp = document.getElementById('bar-hp')!;
const valHp = document.getElementById('val-hp')!;
const barThresh = document.getElementById('bar-thresh')!;
const valThresh = document.getElementById('val-thresh')!;
const hudChap = document.getElementById('hud-chap')!;
const hudRoom = document.getElementById('hud-room')!;
const hudWave = document.getElementById('hud-wave')!;
const hudDosePhase = document.getElementById('hud-dose-phase')!;
const hudSync = document.getElementById('hud-sync')!;
const hudChain = document.getElementById('hud-chain')!;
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

const btnContinue = document.getElementById('btn-continue')!;
const btnStart = document.getElementById('btn-start')!;
const btnTitleDemo = document.getElementById('btn-title-demo')!;
const btnTitleSanctuary = document.getElementById('btn-title-sanctuary')!;
const btnTitleChapters = document.getElementById('btn-title-chapters')!;
const btnTitleSettings = document.getElementById('btn-title-settings')!;
const btnBuild = document.getElementById('btn-build')!;
const btnChapters = document.getElementById('btn-chapters')!;
const btnTouch = document.getElementById('btn-touch')!;
const btnVoice = document.getElementById('btn-voice')!;
const btnMute = document.getElementById('btn-mute')!;
const btnPause = document.getElementById('btn-pause')!;

// Persistent Meta, Settings & Active Run state
let meta: MetaSave = loadMetaSave();
let gameSettings: GameSettings = loadGameSettings();
applySettingsToDom(gameSettings);
setHapticsEnabled(gameSettings.hapticsEnabled);

let runBuild: RunBuild = createInitialRunBuild(meta);
let runSeed = Date.now() & 0xffffff;
let loopIndex = 1;
let chapterIndex: 1 | 2 = 1;
let pathIndex = 0;
let runTraces = 0;
let runEgoDeaths = 0;
let lastExtractionBonus = 0;
let inRun = false;
let inSandbox = false;
let transitioning = false;
let activeModalKind: 'none' | 'pause' | 'build' | 'chapters' | 'summary' | 'settings' = 'none';
let pendingRouteBonus: 'none' | 'heal' | 'traces' | 'relic' | 'vault' = 'none';
let activeChamberRewardRelic = false;
let breathChain = 0;
let maxBreathChainRun = 0;
let pendingCarryMomentum: CarryMomentum | null = null;
let touchEnabled = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

function toRoman(n: number): string {
  const romans: [number, string][] = [
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let rem = Math.max(1, Math.floor(n));
  let out = '';
  for (const [val, sym] of romans) {
    while (rem >= val) {
      out += sym;
      rem -= val;
    }
  }
  return out;
}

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

function refreshContinueButton(): void {
  const saved = loadActiveRun();
  if (saved) {
    const ch = saved.chapterIndex ?? 1;
    btnContinue.textContent = `▶ CONTINUE RUN (L${saved.loopIndex} · C${ch} · R${saved.pathIndex + 1})`;
    btnContinue.classList.remove('hidden');
  } else {
    btnContinue.classList.add('hidden');
  }
}

function persistActiveRun(): void {
  if (!inRun || inSandbox) return;
  saveActiveRun({
    version: 1,
    loopIndex,
    chapterIndex,
    pathIndex,
    runSeed,
    runTraces,
    runEgoDeaths,
    playerHp: engine.getPlayerHp(),
    deathDefianceLeft: engine.getDeathDefianceLeft(),
    runBuild,
    pendingRouteBonus,
    activeChamberRewardRelic,
    breathChain,
    savedAt: Date.now(),
  });
  refreshContinueButton();
}

function refreshTitleTraces(): void {
  const bestTag = meta.bestLoop > 0 ? ` · BEST LOOP ${toRoman(meta.bestLoop)}` : '';
  titleTracesEl.textContent = `◈ ${meta.traces} TRACES${bestTag}`;
  renderTitleWeaponStrip();
  refreshContinueButton();
}

function renderLoadoutPips(): void {
  for (const organId of ORGAN_IDS) {
    const el = document.getElementById(`pips-${organId}`);
    if (!el) continue;
    const org = runBuild.organs[organId];
    el.innerHTML = '';
    for (const fam of org.slots) {
      const pip = document.createElement('span');
      pip.className = 'vc-pip';
      pip.style.background = PATRON_META[fam].accent;
      el.appendChild(pip);
    }
    if (org.dmtSeal) {
      const sealPip = document.createElement('span');
      sealPip.className = 'vc-pip hyper';
      sealPip.style.background = '#ffd54f';
      el.appendChild(sealPip);
    }
  }
  const egoEl = document.getElementById('pips-ego');
  if (egoEl) {
    egoEl.innerHTML = '';
    const sealed = getDmtSealedCount(runBuild);
    for (let i = 0; i < sealed; i++) {
      const pip = document.createElement('span');
      pip.className = 'vc-pip hyper';
      pip.style.background = '#ffd54f';
      egoEl.appendChild(pip);
    }
  }
}

let runStartMs = Date.now();
let lastPathRailKey = '';

function renderPathRail(isSandbox: boolean): void {
  const key = `${isSandbox}:${chapterIndex}:${loopIndex}:${pathIndex}`;
  if (key === lastPathRailKey) return;
  lastPathRailKey = key;
  if (isSandbox) {
    hudPathRail.classList.add('hidden');
    hudPathRail.innerHTML = '';
    return;
  }
  const path = getChapterPath(chapterIndex);
  hudPathRail.classList.remove('hidden');
  hudPathRail.innerHTML = path.map((node, i) => {
    const sep = i === 3 || i === 7 ? '<span class="rail-sep" aria-hidden="true"></span>' : '';
    const stateCls = i < pathIndex ? ' done' : i === pathIndex ? ' current' : '';
    const sym =
      node.type === 'mantis'
        ? '☤'
        : node.type === 'elf'
          ? '✦'
          : node.type === 'miniboss'
            ? '◈'
            : node.type === 'sanctum'
              ? '♥'
              : node.type === 'boss'
                ? '♛'
                : String(i + 1);
    return `${sep}<span class="path-pip kind-${node.type}${stateCls}" title="${i + 1}. ${node.title}">${sym}</span>`;
  }).join('');
}

function updateHud(hud: HudState): void {
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  barHp.style.width = `${hpPct}%`;
  valHp.textContent = `HP ${hud.hp} / ${hud.maxHp}${hud.deathDefianceLeft > 0 ? ' · ✦' : ''}`;

  // 3-Hit Combo Pips + Active Weapon Name on LMB chip!
  comboPipsEl.textContent = hud.comboStep === 3 ? '●●★' : hud.comboStep === 2 ? '●●○' : '●○○';
  slashWeaponLabelEl.textContent =
    hud.weaponId === 'daggers'
      ? 'ASTRAL PENDULUM'
      : hud.weaponId === 'scythe'
      ? 'VOID SCYTHE'
      : 'TUNING ROD';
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
    ? `${hud.fullDissolution ? '✦ DISSOLUTION' : '✦ EGO DEATH'} · ${holdSecs}s`
    : hud.phase === 'breakthrough'
    ? `BREAKTHROUGH · ${tPct}%`
    : hud.phase === 'crossing'
    ? `THRESHOLD · ${tPct}%/${hud.thresholdCap}%`
    : `CARRIER · ${tPct}%/${hud.thresholdCap}%`;
  valThresh.textContent = phaseLabel;

  egoChargeFill.style.height = `${tPct}%`;
  egoChipLabel.textContent = !hud.egoDeathUnlocked
    ? `✦ LOCKED (${hud.dmtSealedCount}/2 DMT)`
    : hud.egoReady
      ? `✦ ${hud.fullDissolution ? 'DISSOLVE' : 'EGO'} (${holdSecs}s)`
      : `✦ EGO ${tPct}%`;
  hudEgoChip.classList.toggle('ready', hud.egoReady);

  tEgoFill.style.width = `${tPct}%`;
  tEgoLabel.textContent = !hud.egoDeathUnlocked
    ? `✦ ${hud.dmtSealedCount}/2 DMT`
    : hud.egoReady
      ? '✦ EGO DEATH!!'
      : `✦ EGO ${tPct}%`;
  tEgoBtn.classList.toggle('ready', hud.egoReady);

  if (hud.isSandbox) {
    hudChap.textContent = 'NEURO-LAB';
    hudRoom.textContent = 'INFINITE-HP DUMMY SANDBOX';
    hudWave.textContent = `DPS ${hud.sandboxDps}`;
    hudDosePhase.classList.add('hidden');
    hudChain.classList.add('hidden');
    neuroLab.updateHudMetrics(hud);
  } else {
    const path = getChapterPath(chapterIndex);
    const curNode = path[pathIndex];
    hudChap.textContent = `CH ${toRoman(chapterIndex)} · LOOP ${loopIndex} · ${pathIndex + 1}/${path.length}`;
    hudRoom.textContent = curNode ? curNode.title : hud.stageName;
    hudWave.textContent = hud.bossName
      ? curNode?.type === 'miniboss'
        ? 'MID-BOSS'
        : 'GUARDIAN'
      : hud.vaultTimeLeft !== null
      ? `⚡ VAULT ${Math.ceil(hud.vaultTimeLeft)}s`
      : hud.waveCount === 0
      ? 'SANCTUM'
      : `WAVE ${hud.waveIndex}/${hud.waveCount}`;
    const dpMeta = DOSE_PHASE_META[hud.dosePhase];
    hudDosePhase.classList.remove('hidden', 'phase-comeup', 'phase-peak', 'phase-afterglow');
    hudDosePhase.classList.add(`phase-${hud.dosePhase}`);
    hudDosePhase.textContent = dpMeta.label;
    hudDosePhase.title = dpMeta.summary;
    if (hud.breathChain > 0) {
      hudChain.classList.remove('hidden');
      hudChain.textContent = `⚡ CHAIN ×${hud.breathChain}`;
      hudChain.title = `Breath Held: +${hud.breathChain * 16}% next relic purity · +${hud.breathChain * 25}% Traces · +${hud.breathChain * 35}◈ & +${hud.breathChain * 8} HP on exhale`;
    } else {
      hudChain.classList.add('hidden');
    }
  }
  hudSync.textContent = `SYNC ×${hud.syncMult.toFixed(1)}`;
  hudTraces.textContent = `◈ ${meta.traces + runTraces + hud.traces}`;

  document.body.classList.toggle('freq-lucid', hud.freq === 'lucid');
  document.body.classList.toggle('freq-hyperspace', hud.freq === 'hyperspace');
  document.body.classList.toggle('phase-baseline', hud.phase === 'baseline');
  document.body.classList.toggle('phase-crossing', hud.phase === 'crossing');
  document.body.classList.toggle('phase-breakthrough', hud.phase === 'breakthrough');
  document.body.classList.toggle('ego-ready', hud.egoReady);

  renderPathRail(hud.isSandbox);
  if (hud.bossName) {
    bossBar.classList.remove('hidden');
    bossNameEl.textContent = hud.bossName;
    const wPct = `${Math.round(hud.bossHpRatio * 100)}%`;
    bossFillEl.style.width = wPct;
    bossFillTrailEl.style.width = wPct;
  } else {
    bossBar.classList.add('hidden');
    bossFillEl.style.width = '100%';
    bossFillTrailEl.style.width = '100%';
  }
}

function transitionWithCurtain(
  kicker: string,
  title: string,
  subtitle: string,
  onMidpoint: () => void,
  onFinished?: () => void,
  fast = false
): void {
  if (transitioning) return;
  transitioning = true;
  engine.setPaused(true);

  ccKicker.textContent = kicker;
  ccTitle.textContent = title;
  ccSub.textContent = subtitle;
  chamberCurtain.classList.add('visible');

  const tMid = fast ? 120 : 420;
  const tHold = fast ? 160 : 620;
  const tOut = fast ? 100 : 360;

  window.setTimeout(() => {
    onMidpoint();
    window.setTimeout(() => {
      chamberCurtain.classList.remove('visible');
      window.setTimeout(() => {
        transitioning = false;
        if (onFinished) onFinished();
      }, tOut);
    }, tHold);
  }, tMid);
}

function getExtractionBonusRate(): number {
  // +50% after Loop I, +65% after Loop II, +80% after Loop III, etc.
  return 0.5 + (loopIndex - 1) * 0.15;
}

function openPostBossPortals(): void {
  const nextRoman = toRoman(loopIndex + 1);
  const bonusRate = getExtractionBonusRate();
  const bonusPct = Math.round(bonusRate * 100);
  const bonusTraces = Math.max(30, Math.round(runTraces * bonusRate));

  const specs: ExitPortalSpec[] =
    chapterIndex === 1
      ? [
          {
            id: 'portal_next_chapter',
            label: '→ ENTER CHAPTER II: THE CHRYSANTHEMUM',
            sublabel: 'EMERALD CATHEDRAL · +45% HP BREATHER · STRONGER FOES',
            accent: '#52ffca',
          },
          {
            id: 'portal_extract',
            label: `✦ EXTRACT & BANK (+${bonusPct}%)`,
            sublabel: `SAFE EXTRACTION · +${bonusTraces} BONUS TRACES`,
            accent: '#34f5a8',
          },
        ]
      : [
          {
            id: 'portal_next_loop',
            label: `→ ENTER LOOP ${nextRoman}`,
            sublabel: 'STRONGER FOES · +35% TRACES · +45% HP BREATHER',
            accent: '#ff168a',
          },
          {
            id: 'portal_extract',
            label: `✦ EXTRACT & BANK (+${bonusPct}%)`,
            sublabel: `SAFE EXTRACTION · +${bonusTraces} BONUS TRACES`,
            accent: '#34f5a8',
          },
        ];

  engine.setPaused(false);
  audio.setMusicMode('explore');
  engine.openExitPortals(specs);
}

function openNextPortals(): void {
  const next = getChapterPath(chapterIndex)[pathIndex + 1];
  if (!next) {
    openPostBossPortals();
    return;
  }

  const specs: ExitPortalSpec[] = [];
  if (next.type === 'combat') {
    const mods = computeCombatModifiers(runBuild, meta);
    const injured = engine.getPlayerHp() < mods.maxHp * 0.78;
    const allSealed = getUnsealedOrgans(runBuild).length === 0;
    const canOfferRelic = runBuild.items.length < MAX_SET_SETTING_SLOTS && pathIndex % 2 === 0;
    const offerVault = !injured && pathIndex % 2 === 1;

    specs.push({
      id: 'route_standard',
      label: `✦ ${next.title}`,
      sublabel: allSealed ? 'DMT RESONANCE CHAMBER' : 'COMPOUND CHAMBER',
      accent: '#00e5ff',
    });
    if (injured) {
      specs.push({
        id: 'route_heal',
        label: `♥ RECOVERY ROUTE`,
        sublabel: `${next.title} · +35 HP ON ENTRY`,
        accent: '#34f5a8',
      });
    } else if (offerVault) {
      specs.push({
        id: 'route_vault',
        label: `⚡ SURGE VAULT`,
        sublabel: `CLEAR IN 35s · +85◈ +20 HP`,
        accent: '#ffd500',
      });
    } else if (canOfferRelic) {
      specs.push({
        id: 'route_relic',
        label: `◯ SET & SETTING ROUTE`,
        sublabel: `${next.title} · RELIC SHRINE ON CLEAR`,
        accent: '#ffd54f',
      });
    } else {
      specs.push({
        id: 'route_traces',
        label: `◈ ELITE TRACE VAULT`,
        sublabel: `${next.title} · +45 TRACES · +1 ELITE`,
        accent: '#ffd500',
      });
    }
  } else if (next.type === 'mantis') {
    specs.push({
      id: 'route_standard',
      label: '☤ OBSERVATION SLIT 04',
      sublabel: 'MANTIS OBSERVER · 3 UNIQUE BLESSINGS',
      accent: '#2ef2ff',
    });
  } else if (next.type === 'elf') {
    specs.push({
      id: 'route_standard',
      label: '✦ FOLDING RAFTERS',
      sublabel: 'MACHINE ELVES · 3 UNIQUE TOYS',
      accent: '#ff33b8',
    });
  } else if (next.type === 'miniboss') {
    specs.push({
      id: 'route_standard',
      label: '⚠ MID-BOSS GATE',
      sublabel: `THE CALIBRATOR · SET & SETTING RELIC`,
      accent: '#ffd500',
    });
  } else if (next.type === 'sanctum') {
    specs.push({
      id: 'route_standard',
      label: '♥ THE STILLNESS',
      sublabel: 'HEAL, RELIC OR COMPOUND BEFORE GUARDIAN',
      accent: '#34f5a8',
    });
  } else if (next.type === 'boss') {
    specs.push({
      id: 'route_standard',
      label: '⚠ GUARDIAN GATE',
      sublabel: `THE DEFAULT MODE (LOOP ${toRoman(loopIndex)}) · DROPS DMT`,
      accent: '#ff168a',
    });
  }

  engine.setPaused(false);
  audio.setMusicMode('explore');
  engine.openExitPortals(specs);
}

function openCompoundDraftFlow(tracesEarned: number, titleOverride?: string, purityBonus = 0): void {
  const families: CompoundFamily[] = ['psychedelic', 'dissociative', 'stimulant', 'empathogen'];
  const familyBias: CompoundFamily = families[(pathIndex + loopIndex) % families.length];
  const allSealed = getUnsealedOrgans(runBuild).length === 0;

  openBoonModal({
    build: runBuild,
    purityBonus,
    title:
      titleOverride ??
      (allSealed ? '✦ DMT RESONANCE · AMPLIFY SEALED ORGAN' : 'RELIC CLAIMED · ATTACH A COMPOUND'),
    subtitle: allSealed
      ? `+${tracesEarned} TRACES BANKED · BOOST A SEALED ORGAN BY +20% (OR SALVAGE)`
      : `+${tracesEarned} TRACES BANKED · SLOT INTO AN ORGAN OR SALVAGE TO KEEP SLOTS EMPTY FOR DMT`,
    familyBias,
    onPick: (offer: CompoundOffer) => {
      audio.sfxUi(true);
      attachCompound(runBuild, offer.organ, offer.family);
      if (purityBonus > 0) {
        const org = runBuild.organs[offer.organ];
        if (org.dmtSeal) {
          org.dmtSeal.resonance += purityBonus;
        } else {
          org.potencyBonus += purityBonus;
        }
        const bonusTraces = purityBonus * 35;
        runTraces += bonusTraces;
        meta.traces += bonusTraces;
        saveMetaSave(meta);
        refreshTitleTraces();
        engine.healPlayer(purityBonus * 8);
      }
      renderLoadoutPips();
      engine.applyModifiers(computeCombatModifiers(runBuild, meta));
      persistActiveRun();
      openNextPortals();
    },
    onSalvage: (bonusTraces: number, healHp: number) => {
      const totalTraces = bonusTraces + purityBonus * 35;
      const totalHeal = healHp + purityBonus * 8;
      runTraces += totalTraces;
      meta.traces += totalTraces;
      saveMetaSave(meta);
      refreshTitleTraces();
      engine.healPlayer(totalHeal);
      persistActiveRun();
      openNextPortals();
    },
  });
}

function openRelicDraftFlow(title: string, subtitle: string): void {
  openSetSettingModal({
    build: runBuild,
    title,
    subtitle,
    onPick: (item: SetSettingItemDef) => {
      audio.sfxUi(true);
      attachSetSettingItem(runBuild, item.id);
      renderLoadoutPips();
      engine.applyModifiers(computeCombatModifiers(runBuild, meta));
      persistActiveRun();
      openNextPortals();
    },
    onSalvage: (bonusTraces: number) => {
      runTraces += bonusTraces;
      meta.traces += bonusTraces;
      saveMetaSave(meta);
      refreshTitleTraces();
      persistActiveRun();
      openNextPortals();
    },
  });
}

const engine = new CombatEngine(canvas, {
  onHudUpdate: updateHud,
  onChamberReadyForRelic: () => {
    if (inSandbox || breathChain >= 3) return null;
    const path = getChapterPath(chapterIndex);
    const cur = path[pathIndex];
    const next = path[pathIndex + 1];
    if (!cur || !next) return null;
    if (cur.type !== 'combat' || (next.type !== 'combat' && next.type !== 'miniboss')) {
      return null;
    }
    return { canChain: true, nextChain: breathChain + 1, nextRoomTitle: next.title };
  },
  onRelicClaimed: ({ tracesEarned, egoDeaths, kind }) => {
    runTraces += tracesEarned;
    runEgoDeaths += egoDeaths;
    meta.traces += tracesEarned;
    meta.totalEgoDeaths += egoDeaths;
    const pathLen = getChapterPath(chapterIndex).length;
    meta.bestChamber = Math.max(
      meta.bestChamber,
      (loopIndex - 1) * 20 + (chapterIndex - 1) * 10 + pathIndex + 1
    );
    saveMetaSave(meta);
    refreshTitleTraces();

    engine.setPaused(true);

    if (kind === 'fountain') {
      if (breathChain > 0) {
        breathChain = 0;
        engine.clearBreathChain();
      }
      // Calm Sanctum Pre-Boss Preparation (Boon-style 3-card window!)
      audio.setMusicMode('entity');
      const mods = computeCombatModifiers(runBuild, meta);
      openStillnessModal({
        build: runBuild,
        maxHp: mods.maxHp,
        curHp: engine.getPlayerHp(),
        allSealed: getUnsealedOrgans(runBuild).length === 0,
        onHeal: (healHp, bonusTraces) => {
          engine.healPlayer(healHp);
          runTraces += bonusTraces;
          meta.traces += bonusTraces;
          saveMetaSave(meta);
          refreshTitleTraces();
          persistActiveRun();
          openNextPortals();
        },
        onPickRelic: () => {
          openRelicDraftFlow(
            'THE STILLNESS · SET & SETTING SHRINE',
            'PERMANENTLY LOCK 1 RELIC INTO YOUR 5 SLOTS (OR SALVAGE)'
          );
        },
        onPickCompound: () => {
          openCompoundDraftFlow(0, 'THE STILLNESS · FINAL DOSE');
        },
      });
      return;
    }

    const exhaleChain = breathChain;
    if (breathChain > 0) {
      breathChain = 0;
      engine.clearBreathChain();
    }

    audio.setMusicMode('explore');
    const node = getChapterPath(chapterIndex)[pathIndex];
    if (node?.type === 'miniboss' || activeChamberRewardRelic) {
      activeChamberRewardRelic = false;
      let exhalePrefix = '';
      if (exhaleChain > 0) {
        const unsealed = getUnsealedOrgans(runBuild);
        const targetId: OrganId = unsealed.length > 0 ? unsealed[0] : 'slash';
        const org = runBuild.organs[targetId];
        if (org.dmtSeal) {
          org.dmtSeal.resonance += exhaleChain;
        } else {
          org.potencyBonus += exhaleChain;
        }
        const bonusTraces = exhaleChain * 35;
        runTraces += bonusTraces;
        meta.traces += bonusTraces;
        saveMetaSave(meta);
        refreshTitleTraces();
        engine.healPlayer(exhaleChain * 8);
        engine.applyModifiers(computeCombatModifiers(runBuild, meta));
        exhalePrefix = `⚡ BREATH EXHALED (CHAIN ×${exhaleChain}: +${exhaleChain * 16}% POWER · +${exhaleChain * 35}◈ · +${exhaleChain * 8} HP) · `;
      }
      openRelicDraftFlow(
        node?.type === 'miniboss'
          ? 'MID-BOSS DEFEATED · SET & SETTING RELIC'
          : 'RELIC SHRINE CLEARED · SET & SETTING RELIC',
        `${exhalePrefix}+${tracesEarned} TRACES BANKED · PERMANENTLY LOCK 1 RELIC INTO YOUR 5 SLOTS (OR SALVAGE)`
      );
      return;
    }
    void pathLen;
    openCompoundDraftFlow(tracesEarned, undefined, exhaleChain);
  },
  onPortalEntered: (portalId: string) => {
    if (portalId === 'portal_chain_breath') {
      const tel = engine.getChamberTelemetry();
      runTraces += tel.tracesEarned;
      runEgoDeaths += tel.egoDeaths;
      meta.traces += tel.tracesEarned;
      meta.totalEgoDeaths += tel.egoDeaths;
      meta.bestChamber = Math.max(
        meta.bestChamber,
        (loopIndex - 1) * 20 + (chapterIndex - 1) * 10 + pathIndex + 1
      );
      saveMetaSave(meta);
      refreshTitleTraces();
      breathChain = Math.min(3, breathChain + 1);
      maxBreathChainRun = Math.max(maxBreathChainRun, breathChain);
      pendingCarryMomentum = engine.getCarryMomentum();
      pendingRouteBonus = 'none';
      activeChamberRewardRelic = false;
      pathIndex += 1;
      enterCurrentChamber(true, undefined, true);
      return;
    }

    if (portalId === 'portal_extract') {
      const bonusRate = getExtractionBonusRate();
      lastExtractionBonus = Math.max(30, Math.round(runTraces * bonusRate));
      runTraces += lastExtractionBonus;
      meta.traces += lastExtractionBonus;
      meta.victories += 1;
      meta.bestLoop = Math.max(meta.bestLoop, loopIndex);
      saveMetaSave(meta);
      clearActiveRun();
      refreshTitleTraces();
      audio.setMusicMode('title');
      showRunSummary(true);
      return;
    }

    if (portalId === 'portal_next_chapter') {
      // Advance from Chapter I into Chapter II: THE CHRYSANTHEMUM with +45% HP breather!
      chapterIndex = 2;
      pathIndex = 0;
      breathChain = 0;
      pendingCarryMomentum = null;
      pendingRouteBonus = 'none';
      activeChamberRewardRelic = false;
      const mods = computeCombatModifiers(runBuild, meta);
      engine.healPlayer(Math.round(mods.maxHp * 0.45));
      engine.setPaused(true);
      audio.setMusicMode('entity');
      openDialogueModal(buildCh2ArrivalLog(), (choice) => {
        applyDialogueChoice(choice);
        enterCurrentChamber(true);
      });
      return;
    }

    if (portalId === 'portal_next_loop') {
      // Advance into the next Endless Loop (back to Chapter I) with scaled enemies & a 45% HP breather!
      loopIndex += 1;
      chapterIndex = 1;
      pathIndex = 0;
      breathChain = 0;
      pendingCarryMomentum = null;
      runSeed = (Date.now() ^ Math.floor(Math.random() * 1e6) ^ (loopIndex * 7919)) >>> 0;
      pendingRouteBonus = 'none';
      activeChamberRewardRelic = false;
      const mods = computeCombatModifiers(runBuild, meta);
      engine.healPlayer(Math.round(mods.maxHp * 0.45));
      enterCurrentChamber(true);
      return;
    }

    pendingRouteBonus =
      portalId === 'route_heal'
        ? 'heal'
        : portalId === 'route_traces'
          ? 'traces'
          : portalId === 'route_relic'
            ? 'relic'
            : portalId === 'route_vault'
              ? 'vault'
              : 'none';
    advancePath();
  },
  onBossDefeated: ({ tracesEarned, egoDeaths }) => {
    runTraces += tracesEarned;
    runEgoDeaths += egoDeaths;
    meta.traces += tracesEarned;
    meta.totalEgoDeaths += egoDeaths;
    meta.bestLoop = Math.max(meta.bestLoop, loopIndex);
    meta.bestChamber = Math.max(
      meta.bestChamber,
      (loopIndex - 1) * 20 + chapterIndex * getChapterPath(chapterIndex).length
    );
    saveMetaSave(meta);
    refreshTitleTraces();
    audio.setMusicMode('explore');
    engine.setPaused(true);

    const unsealed = getUnsealedOrgans(runBuild);
    const nextHint =
      chapterIndex === 1
        ? 'THEN CHOOSE: ENTER CHAPTER II OR EXTRACT WITH BONUS TRACES'
        : 'THEN CHOOSE: ENTER NEXT LOOP OR EXTRACT WITH BONUS TRACES';
    if (unsealed.length > 0) {
      openDmtSealModal({
        build: runBuild,
        title: `✦ CH ${toRoman(chapterIndex)} · LOOP ${toRoman(loopIndex)} GUARDIAN SHATTERED · DMT SEAL`,
        subtitle: `SEAL AN ACTION ORGAN WITH DMT · ${nextHint}`,
        onSeal: (organId: OrganId) => {
          attachDmtSeal(runBuild, organId);
          renderLoadoutPips();
          engine.applyModifiers(computeCombatModifiers(runBuild, meta));
          persistActiveRun();
          openPostBossPortals();
        },
      });
    } else {
      openBoonModal({
        build: runBuild,
        title: `✦ CH ${toRoman(chapterIndex)} · LOOP ${toRoman(loopIndex)} GUARDIAN SHATTERED · DMT RESONANCE`,
        subtitle: `ALL 3 ORGANS SEALED · AMPLIFY A SEALED ORGAN (+20%) · ${nextHint}`,
        onPick: (offer: CompoundOffer) => {
          audio.sfxParry();
          attachCompound(runBuild, offer.organ, offer.family);
          renderLoadoutPips();
          engine.applyModifiers(computeCombatModifiers(runBuild, meta));
          persistActiveRun();
          openPostBossPortals();
        },
        onSalvage: (bonusTraces: number, healHp: number) => {
          runTraces += bonusTraces;
          meta.traces += bonusTraces;
          saveMetaSave(meta);
          refreshTitleTraces();
          engine.healPlayer(healHp);
          persistActiveRun();
          openPostBossPortals();
        },
      });
    }
  },
  onPlayerDefeated: ({ tracesEarned, egoDeaths }) => {
    runTraces += tracesEarned;
    runEgoDeaths += egoDeaths;
    meta.traces += tracesEarned;
    meta.totalEgoDeaths += egoDeaths;
    saveMetaSave(meta);
    clearActiveRun();
    refreshTitleTraces();
    audio.setMusicMode('title');
    lastExtractionBonus = 0;
    showRunSummary(false);
  },
});

const neuroLab = createNeuroLabPanel({
  onBuildChanged: (updatedBuild) => {
    runBuild = updatedBuild;
    renderLoadoutPips();
    engine.applyModifiers(computeCombatModifiers(runBuild, meta), false);
  },
  onWeaponChanged: (weaponId) => {
    meta.selectedWeapon = weaponId;
    engine.applyModifiers(computeCombatModifiers(runBuild, meta), false);
  },
  onTargetOptsChanged: (opts) => {
    engine.configureSandboxTargets(opts);
  },
  onFillSurge: () => {
    const mods = computeCombatModifiers(runBuild, meta);
    engine.debugSetThreshold(mods.thresholdCap);
  },
  onSelfDamage: () => {
    engine.sandboxDamageSelf(40);
  },
  onFlipDimmer: () => {
    runBuild.chamberCounter += 1;
    engine.applyModifiers(computeCombatModifiers(runBuild, meta), false);
  },
  onResetDps: () => {
    engine.sandboxResetDps();
  },
  onOpenCodex: () => {
    showBuildInspectorModal('codex');
  },
  onExit: () => {
    exitNeuroLabToTitle();
  },
});

engine.setQualityMode(gameSettings.qualityMode);
engine.startLoop();

function exitNeuroLabToTitle(): void {
  inSandbox = false;
  inRun = false;
  neuroLab.close();
  engine.setPaused(true);
  hudTop.classList.add('hidden');
  hudBottom.classList.add('hidden');
  bossBar.classList.add('hidden');
  touchLayer.classList.add('hidden');
  modalOverlay.classList.add('hidden');
  titleOverlay.classList.remove('hidden');
  audio.setMusicMode('title');
}

function startNeuroLabDemo(): void {
  audio.unlock();
  audio.sfxUi(true);
  inSandbox = true;
  inRun = true;
  loopIndex = 1;
  runTraces = 0;
  runEgoDeaths = 0;
  breathChain = 0;
  maxBreathChainRun = 0;
  pendingCarryMomentum = null;
  runBuild = createInitialRunBuild(meta);

  titleOverlay.classList.add('hidden');
  modalOverlay.classList.add('hidden');
  bossBar.classList.add('hidden');
  hudTop.classList.remove('hidden');
  hudBottom.classList.remove('hidden');
  syncTouchUI();

  const mods = computeCombatModifiers(runBuild, meta);
  engine.loadSandbox(mods, { armored: false, cluster: false, turret: false, crystals: true });
  engine.setPaused(false);
  audio.setMusicMode('explore');
  renderLoadoutPips();
  neuroLab.open(runBuild, meta.selectedWeapon);
}

function continueSavedRun(): void {
  const snap = loadActiveRun();
  if (!snap) {
    refreshContinueButton();
    return;
  }
  audio.unlock();
  audio.sfxUi(true);
  inSandbox = false;
  neuroLab.close();
  inRun = true;
  runSeed = snap.runSeed;
  loopIndex = snap.loopIndex;
  chapterIndex = snap.chapterIndex === 2 ? 2 : 1;
  pathIndex = Math.max(0, Math.min(getChapterPath(chapterIndex).length - 1, snap.pathIndex));
  runTraces = snap.runTraces;
  runEgoDeaths = snap.runEgoDeaths;
  runStartMs = Date.now();
  lastExtractionBonus = 0;
  pendingRouteBonus = snap.pendingRouteBonus;
  activeChamberRewardRelic = snap.activeChamberRewardRelic;
  breathChain = snap.breathChain ?? 0;
  maxBreathChainRun = breathChain;
  pendingCarryMomentum = null;
  runBuild = snap.runBuild;

  titleOverlay.classList.add('hidden');
  modalOverlay.classList.add('hidden');
  hudTop.classList.remove('hidden');
  hudBottom.classList.remove('hidden');
  syncTouchUI();

  const mods = computeCombatModifiers(runBuild, meta);
  engine.initRun(mods);
  renderLoadoutPips();
  enterCurrentChamber(true, { hp: snap.playerHp, dd: snap.deathDefianceLeft });
}

function startNewRun(): void {
  audio.unlock();
  audio.sfxUi(true);
  clearActiveRun();
  inSandbox = false;
  neuroLab.close();
  inRun = true;
  runSeed = (Date.now() ^ Math.floor(Math.random() * 1e6)) >>> 0;
  loopIndex = 1;
  chapterIndex = 1;
  pathIndex = 0;
  runTraces = 0;
  runEgoDeaths = 0;
  runStartMs = Date.now();
  lastExtractionBonus = 0;
  pendingRouteBonus = 'none';
  activeChamberRewardRelic = false;
  breathChain = 0;
  maxBreathChainRun = 0;
  pendingCarryMomentum = null;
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

  const first = getChapterPath(chapterIndex)[0];
  if (meta.runsPlayed === 1) {
    engine.loadChamber(0, runSeed, 'combat', first.waves ?? 2, mods, 1, 0, false, chapterIndex, {
      dosePhase: 'comeup',
      breathChain: 0,
    });
    persistActiveRun();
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
  if (pathIndex >= getChapterPath(chapterIndex).length) {
    openPostBossPortals();
    return;
  }
  enterCurrentChamber(true);
}

function enterCurrentChamber(
  withCurtain = true,
  restoreVitals?: { hp: number; dd: number },
  fastChain = false
): void {
  const path = getChapterPath(chapterIndex);
  const node = path[pathIndex];
  if (!restoreVitals) {
    runBuild.chamberCounter += 1; // Alternates Dimmer Switch DIM/BRIGHT every room!
  }
  const dosePhase = getDosePhaseForRoom(pathIndex);
  const mods = computeCombatModifiers(runBuild, meta);
  const kicker = fastChain
    ? `⚡ BREATH HELD · CHAIN ×${breathChain}`
    : `CH ${toRoman(chapterIndex)} · LOOP ${toRoman(loopIndex)} · CHAMBER ${pathIndex + 1} OF ${path.length}`;
  const subText = fastChain
    ? `MOMENTUM CARRIED · +${breathChain * 16}% NEXT RELIC PURITY · +${breathChain * 25}% TRACES`
    : loopIndex > 1 && node.type === 'boss'
      ? `Loop ${toRoman(loopIndex)} Guardian · Escalating Resonance`
      : node.subtitle;

  const loadNow = () => {
    const isVault = pendingRouteBonus === 'vault';
    activeChamberRewardRelic = pendingRouteBonus === 'relic';
    const bonusElites = pendingRouteBonus === 'traces' ? 1 : 0;

    if (node.type === 'mantis' || node.type === 'elf') {
      breathChain = 0;
      pendingCarryMomentum = null;
      engine.loadChamber(pathIndex, runSeed, 'calm', 0, mods, loopIndex, 0, false, chapterIndex, {
        dosePhase,
        breathChain: 0,
      });
      if (restoreVitals) {
        engine.restorePlayerVitals(restoreVitals.hp, restoreVitals.dd);
      }
      engine.setPaused(true);
      audio.setMusicMode('entity');
      pendingRouteBonus = 'none';
      persistActiveRun();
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

    const carry = pendingCarryMomentum;
    pendingCarryMomentum = null;

    audio.setMusicMode(mode === 'boss' || mode === 'miniboss' ? 'boss' : mode === 'sanctum' ? 'explore' : 'combat');
    engine.loadChamber(
      pathIndex,
      runSeed,
      mode,
      node.waves ?? 3,
      mods,
      loopIndex,
      bonusElites,
      isVault,
      chapterIndex,
      { dosePhase, breathChain, carryMomentum: carry }
    );
    if (restoreVitals) {
      engine.restorePlayerVitals(restoreVitals.hp, restoreVitals.dd);
    }
    engine.setPaused(true);

    if (!restoreVitals) {
      if (pendingRouteBonus === 'heal') {
        engine.healPlayer(35);
      } else if (pendingRouteBonus === 'traces') {
        const vaultBonus = Math.round(45 * (1 + (loopIndex - 1) * 0.35));
        runTraces += vaultBonus;
        meta.traces += vaultBonus;
        saveMetaSave(meta);
        refreshTitleTraces();
      }
    }
    pendingRouteBonus = 'none';
    persistActiveRun();
  };

  const afterCurtain = () => {
    if (node.type === 'mantis' || node.type === 'elf') {
      const patron = node.type;
      const enc =
        chapterIndex === 2
          ? patron === 'mantis'
            ? buildCh2MantisEncounter(loopIndex)
            : buildCh2ElfEncounter(Math.random() < 0.45, loopIndex)
          : patron === 'mantis'
            ? buildMantisEncounter(loopIndex)
            : buildMachineElfEncounter(Math.random() < 0.45, loopIndex);
      openDialogueModal(enc, (choice) => {
        applyDialogueChoice(choice);
        openEntityBoonModal({
          build: runBuild,
          patron,
          onPick: (boon: EntityBoonDef) => {
            grantEntityBoon(runBuild, boon.id);
            renderLoadoutPips();
            engine.applyModifiers(computeCombatModifiers(runBuild, meta));
            if (boon.id === 'mantis_calm') {
              engine.healPlayer(30);
            }
            persistActiveRun();
            openNextPortals();
          },
          onSalvage: (bonusTraces: number, healHp: number) => {
            runTraces += bonusTraces;
            meta.traces += bonusTraces;
            saveMetaSave(meta);
            refreshTitleTraces();
            engine.healPlayer(healHp);
            persistActiveRun();
            openNextPortals();
          },
        });
      });
    } else {
      engine.setPaused(false);
    }
  };

  if (withCurtain) {
    transitionWithCurtain(kicker, node.title, subText, loadNow, afterCurtain, fastChain);
  } else {
    loadNow();
    afterCurtain();
  }
}

function applyDialogueChoice(choice: DialogueChoice): void {
  runBuild.alignment += choice.alignmentDelta;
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

function isProgressionOverlayOpen(): boolean {
  const ids = ['boon-overlay', 'sanctuary-overlay', 'dialogue-overlay'];
  return ids.some((id) => {
    const el = document.getElementById(id);
    return !!el && !el.classList.contains('hidden');
  });
}

function closeGeneralModal(): void {
  modalOverlay.classList.add('hidden');
  activeModalKind = 'none';
}

function showPauseModal(): void {
  if (!inRun) return;
  engine.setPaused(true);
  activeModalKind = 'pause';
  const path = getChapterPath(chapterIndex);
  const curNode = path[pathIndex];
  const compCount = ORGAN_IDS.reduce((acc, id) => acc + runBuild.organs[id].slots.length, 0);
  const dmtCount = getDmtSealedCount(runBuild);
  const chamberTel = engine.getChamberTelemetry();
  const roomLabel = inSandbox
    ? 'NEURO-LAB SANDBOX'
    : `CH ${toRoman(chapterIndex)} · LOOP ${toRoman(loopIndex)} · ${pathIndex + 1}/${path.length} (${curNode?.title ?? 'CHAMBER'})`;

  modalOverlay.innerHTML = `
    <div class="zine-modal" style="max-width:440px;">
      <div class="zm-head">
        <div class="zm-title">❚❚ PAUSED</div>
        <button class="zine-btn" id="pause-close-x">✕</button>
      </div>
      <p style="font-size:12.5px;font-weight:800;margin-bottom:10px;color:#0b0b10;">
        ${roomLabel}
      </p>
      <div class="zm-stats" style="grid-template-columns:repeat(2,1fr);margin-bottom:12px;">
        <div class="zm-stat"><small>RUN TRACES</small><b>◈ ${runTraces + chamberTel.tracesEarned}</b></div>
        <div class="zm-stat"><small>COMPOUNDS / DMT</small><b>${compCount} / ${dmtCount}✦</b></div>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        <button class="zine-btn primary big" id="pause-resume">RESUME</button>
        <button class="zine-btn big" id="pause-build">${inSandbox ? 'TOGGLE LAB BUILDER' : 'INSPECT BUILD'}</button>
        <button class="zine-btn big" id="pause-settings">⚙ SETTINGS</button>
        ${
          inSandbox
            ? `<button class="zine-btn big" id="pause-exit-sandbox">RETURN TO TITLE</button>`
            : `<button class="zine-btn big" id="pause-abandon" style="background:#ff2a6d;color:#fff;">ABANDON RUN (BANK TRACES)</button>`
        }
      </div>
    </div>
  `;
  modalOverlay.classList.remove('hidden');

  const resume = () => {
    audio.sfxUi(false);
    closeGeneralModal();
    if (inRun) engine.setPaused(false);
  };
  document.getElementById('pause-close-x')!.addEventListener('click', resume);
  document.getElementById('pause-resume')!.addEventListener('click', resume);
  document.getElementById('pause-build')!.addEventListener('click', () => {
    audio.sfxUi(true);
    closeGeneralModal();
    if (inSandbox) {
      neuroLab.toggleDrawer();
      engine.setPaused(false);
    } else {
      showBuildInspectorModal('build');
    }
  });
  document.getElementById('pause-settings')!.addEventListener('click', () => {
    audio.sfxUi(true);
    showSettingsModal(true);
  });
  document.getElementById('pause-exit-sandbox')?.addEventListener('click', () => {
    audio.sfxUi(false);
    closeGeneralModal();
    exitNeuroLabToTitle();
  });
  document.getElementById('pause-abandon')?.addEventListener('click', () => {
    audio.sfxUi(false);
    closeGeneralModal();
    runTraces += chamberTel.tracesEarned;
    runEgoDeaths += chamberTel.egoDeaths;
    meta.traces += chamberTel.tracesEarned;
    meta.totalEgoDeaths += chamberTel.egoDeaths;
    saveMetaSave(meta);
    clearActiveRun();
    refreshTitleTraces();
    audio.setMusicMode('title');
    lastExtractionBonus = 0;
    showRunSummary(false);
  });
}

function showSettingsModal(returnToPause = false): void {
  const wasPaused = inRun;
  if (inRun) engine.setPaused(true);
  activeModalKind = 'settings';

  const pill = (key: string, val: string, label: string, active: boolean) =>
    `<button type="button" class="settings-pill${active ? ' active' : ''}" data-set="${key}" data-val="${val}">${label}</button>`;

  const render = () => {
    modalOverlay.innerHTML = `
      <div class="zine-modal" style="max-width:520px;">
        <div class="zm-head">
          <div class="zm-title">⚙ SETTINGS &amp; MOBILE CONTROLS</div>
          <button class="zine-btn" id="settings-close-btn">${returnToPause ? 'BACK' : 'CLOSE'}</button>
        </div>
        <div class="settings-list">
          <div class="settings-row">
            <div>
              <div class="settings-label">RENDER QUALITY</div>
              <div class="settings-sub">PERF caps DPR &amp; bloom for cooler/faster mobile play.</div>
            </div>
            <div class="settings-pills">
              ${pill('quality', 'high', 'HIGH', gameSettings.qualityMode === 'high')}
              ${pill('quality', 'perf', 'PERF', gameSettings.qualityMode === 'perf')}
            </div>
          </div>
          <div class="settings-row">
            <div>
              <div class="settings-label">HAPTIC FEEDBACK</div>
              <div class="settings-sub">Subtle vibrations on Dash, Parry, Crit, Canisters &amp; Ego Death.</div>
            </div>
            <div class="settings-pills">
              ${pill('haptics', 'on', 'ON', gameSettings.hapticsEnabled)}
              ${pill('haptics', 'off', 'OFF', !gameSettings.hapticsEnabled)}
            </div>
          </div>
          <div class="settings-row">
            <div>
              <div class="settings-label">JOYSTICK SCALE</div>
              <div class="settings-sub">Adjust floating thumbstick radius.</div>
            </div>
            <div class="settings-pills">
              ${pill('stick', '0.85', '0.85×', Math.abs(gameSettings.stickScale - 0.85) < 0.02)}
              ${pill('stick', '1', '1.0×', Math.abs(gameSettings.stickScale - 1.0) < 0.02)}
              ${pill('stick', '1.2', '1.2×', Math.abs(gameSettings.stickScale - 1.2) < 0.02)}
            </div>
          </div>
          <div class="settings-row">
            <div>
              <div class="settings-label">ACTION BUTTON SCALE</div>
              <div class="settings-sub">Adjust right-hand Slash, Cast, Dash &amp; Ego buttons.</div>
            </div>
            <div class="settings-pills">
              ${pill('btn', '0.85', '0.85×', Math.abs(gameSettings.btnScale - 0.85) < 0.02)}
              ${pill('btn', '1', '1.0×', Math.abs(gameSettings.btnScale - 1.0) < 0.02)}
              ${pill('btn', '1.15', '1.15×', Math.abs(gameSettings.btnScale - 1.15) < 0.02)}
            </div>
          </div>
          <div class="settings-row">
            <div>
              <div class="settings-label">TOUCH OPACITY</div>
              <div class="settings-sub">Fade on-screen mobile controls over the arena.</div>
            </div>
            <div class="settings-pills">
              ${pill('opacity', '0.55', '55%', Math.abs(gameSettings.touchOpacity - 0.55) < 0.03)}
              ${pill('opacity', '0.8', '80%', Math.abs(gameSettings.touchOpacity - 0.8) < 0.03)}
              ${pill('opacity', '1', '100%', gameSettings.touchOpacity >= 0.96)}
            </div>
          </div>
        </div>
      </div>
    `;
    modalOverlay.classList.remove('hidden');

    document.getElementById('settings-close-btn')!.addEventListener('click', () => {
      audio.sfxUi(false);
      closeGeneralModal();
      if (returnToPause && inRun) {
        showPauseModal();
      } else if (wasPaused && inRun) {
        engine.setPaused(false);
      }
    });

    modalOverlay.querySelectorAll<HTMLButtonElement>('[data-set]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.set;
        const val = btn.dataset.val ?? '';
        if (key === 'quality') {
          gameSettings.qualityMode = val === 'perf' ? 'perf' : 'high';
          engine.setQualityMode(gameSettings.qualityMode);
        } else if (key === 'haptics') {
          gameSettings.hapticsEnabled = val === 'on';
          setHapticsEnabled(gameSettings.hapticsEnabled);
          if (gameSettings.hapticsEnabled) hapticPulse('parry');
        } else if (key === 'stick') {
          gameSettings.stickScale = Number(val) || 1.0;
        } else if (key === 'btn') {
          gameSettings.btnScale = Number(val) || 1.0;
        } else if (key === 'opacity') {
          gameSettings.touchOpacity = Number(val) || 0.8;
        }
        applySettingsToDom(gameSettings);
        saveGameSettings(gameSettings);
        audio.sfxUi(true);
        render();
      });
    });
  };

  render();
}

function showRunSummary(extracted: boolean): void {
  inRun = false;
  inSandbox = false;
  activeModalKind = 'summary';
  neuroLab.close();
  engine.setPaused(true);
  const compCount = ORGAN_IDS.reduce((acc, id) => acc + runBuild.organs[id].slots.length, 0);
  const dmtCount = getDmtSealedCount(runBuild);
  const blessingCount = Object.values(runBuild.entityBoons ?? {}).reduce((a, b) => a + (b ?? 0), 0);
  const loopLabel = `CH ${toRoman(chapterIndex)} · LOOP ${toRoman(loopIndex)} · ROOM ${pathIndex + 1}/${getChapterPath(chapterIndex).length}`;
  const tel = engine.getRunTelemetry();
  const elapsedSec = Math.max(0, Math.floor((Date.now() - runStartMs) / 1000));
  const mm = Math.floor(elapsedSec / 60);
  const ss = String(elapsedSec % 60).padStart(2, '0');
  const activeWeapon = WEAPONS.find((w) => w.id === meta.selectedWeapon)?.name ?? 'VOID SCYTHE';
  const activeRxs = getAllActiveReactions(runBuild);
  const organChips = ORGAN_IDS.map((id) => {
    const def = ACTION_ORGANS[id];
    const org = runBuild.organs[id];
    const chain = org.slots.length > 0 ? org.slots.map((f) => PATRON_META[f].shortLabel).join('+') : 'EMPTY';
    const sealTag = org.dmtSeal ? ` · ✦T${org.dmtSeal.tier}` : '';
    return `<span class="sum-chip"><b>${def.shortName}</b>${chain}${sealTag}</span>`;
  }).join('');
  const rxChips = activeRxs
    .map((r) => `<span class="sum-chip is-rx">⚡ ${r.name}</span>`)
    .join('');

  modalOverlay.innerHTML = `
    <div class="zine-modal">
      <div class="zm-head">
        <div class="zm-title">${
          extracted
            ? `✦ EXTRACTED AFTER LOOP ${toRoman(loopIndex)} · TRACES BANKED`
            : `SIGNAL LOST · ${loopLabel}`
        }</div>
      </div>
      <p style="font-size:12.5px;line-height:1.45;font-weight:700;margin-bottom:8px;">
        ${
          extracted
            ? `You pulled cleanly out of ${chapterIndex === 2 ? 'The Chrysanthemum' : 'the Waiting Room'} after shattering ${chapterIndex === 2 ? "The Observer's Lens" : 'The Default Mode'} (Loop ${toRoman(loopIndex)}), banking +${lastExtractionBonus} Bonus Extraction Traces into the Sanctuary.`
            : 'Your consciousness snaps back to baseline—every Resonance Trace you harvested stays permanently etched into the Threshold Sanctuary.'
        }
      </p>
      <div class="zm-stats" style="display:grid;grid-template-columns:repeat(3,1fr);margin-bottom:10px;">
        <div class="zm-stat"><small>TRACES BANKED</small><b>+${runTraces} (◈ ${meta.traces})</b></div>
        <div class="zm-stat"><small>LOOP REACHED</small><b>LOOP ${toRoman(loopIndex)} (BEST ${toRoman(Math.max(1, meta.bestLoop || loopIndex))})</b></div>
        <div class="zm-stat"><small>KILLS / PEAK HIT</small><b>${tel.kills} / ${tel.peakHit}</b></div>
        <div class="zm-stat"><small>TIME / DODGES</small><b>${mm}:${ss} / ${tel.perfectDodges}</b></div>
        <div class="zm-stat"><small>COMPOUNDS / DMT</small><b>${compCount} / ${dmtCount}✦</b></div>
        <div class="zm-stat"><small>RELICS / BLESSINGS</small><b>${runBuild.items.length}/5 · ${blessingCount}★</b></div>
      </div>
      <div class="sum-build-strip">
        <span class="sum-chip"><b>WEAPON</b>${activeWeapon}</span>
        ${organChips}
        <span class="sum-chip"><b>CANISTERS</b>${tel.canisters}</span>
        ${maxBreathChainRun > 0 ? `<span class="sum-chip is-rx">⚡ MAX CHAIN ×${maxBreathChainRun}</span>` : ''}
        ${rxChips}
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
    closeGeneralModal();
    openSanctuaryModal({
      meta,
      onUpdate: (updated) => {
        meta = updated;
        refreshTitleTraces();
      },
      onClose: () => showRunSummary(extracted),
    });
  });
  document.getElementById('sum-retry')!.addEventListener('click', () => {
    closeGeneralModal();
    startNewRun();
  });
  document.getElementById('sum-title')!.addEventListener('click', () => {
    closeGeneralModal();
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
  activeModalKind = 'chapters';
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
    closeGeneralModal();
    if (wasPaused && inRun) engine.setPaused(false);
  });
}

function showBuildInspectorModal(initialTab: 'build' | 'codex' = 'build'): void {
  if (!inRun && initialTab !== 'codex') return;
  if (inSandbox && initialTab === 'build') {
    neuroLab.toggleDrawer();
    return;
  }
  if (inRun) engine.setPaused(true);
  activeModalKind = 'build';
  let activeTab: 'build' | 'codex' = initialTab;

  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const render = () => {
    const reactions = getAllActiveReactions(runBuild);
    const activeRxIds = new Set(reactions.map((r) => r.id));

    const tabsHtml = `
      <div class="zm-tabs">
        ${!inSandbox && inRun ? `<button type="button" class="zm-tab${activeTab === 'build' ? ' active' : ''}" data-btab="build">ACTIVE BUILD</button>` : ''}
        <button type="button" class="zm-tab${activeTab === 'codex' ? ' active' : ''}" data-btab="codex">⚡ REACTION CODEX (${reactions.length}/${CHEMICAL_REACTIONS.length})</button>
      </div>
    `;

    let bodyHtml = '';
    if (activeTab === 'codex') {
      const tiersSummary = [0, 1, 2, 3]
        .map((e) => {
          const info = getDmtTierForEmptySlots(e);
          return `<b>${e}E→T${info.tier}</b> (${info.mult.toFixed(2).replace(/\.00$/, '')}×)`;
        })
        .join(' · ');

      const orgSections = ORGAN_IDS.map((id) => {
        const def = ACTION_ORGANS[id];
        const list = CHEMICAL_REACTIONS.filter((r) => r.organ === id);
        const rows = list
          .map((r) => {
            const formula =
              r.key === 'overdose'
                ? `3× SAME`
                : r.families.map((f) => PATRON_META[f].shortLabel).join(' + ');
            const isAct = activeRxIds.has(r.id);
            return `
              <div class="codex-row${isAct ? ' is-active' : ''}">
                <div class="codex-row-top">
                  <span style="color:${isAct ? '#c6ff00' : r.accent};">${isAct ? '★ ' : ''}${esc(r.name)}</span>
                  <span class="codex-formula">${esc(formula)}</span>
                </div>
                <div>${esc(r.desc)}</div>
              </div>
            `;
          })
          .join('');
        return `
          <div class="codex-organ" style="--org-accent:${def.accent};">
            <div class="codex-organ-hdr">
              <span>${def.shortName} · ${def.name}</span>
              <span>${list.length} RECIPES</span>
            </div>
            <div class="codex-grid">${rows}</div>
          </div>
        `;
      }).join('');

      bodyHtml = `
        <div class="codex-dmt-bar">✦ DMT SEAL SCALING BY EMPTY SLOTS: ${tiersSummary} · Seal 2 DMT to unlock Ego Death, 3 for Full Dissolution.</div>
        ${orgSections}
      `;
    } else {
      const organCards = ORGAN_IDS.map((id) => {
        const def = ACTION_ORGANS[id];
        const org = runBuild.organs[id];
        const rxs = getOrganReactions(id, org);
        const slotText =
          org.slots.length > 0
            ? org.slots.map((f) => PATRON_META[f].shortLabel).join(' + ')
            : 'EMPTY';
        return `<div class="zm-card">
          <div style="display:flex;justify-content:space-between;font-weight:900;font-size:10px;">
            <span style="color:${def.accent};">${def.shortName} · ${def.name}</span>
            <span>${org.dmtSeal ? `✦ DMT T${org.dmtSeal.tier}` : `${org.slots.length}/${MAX_ORGAN_SLOTS}`}</span>
          </div>
          <div style="font-weight:900;font-size:13px;margin:3px 0;">${slotText}</div>
          <div style="font-size:11px;">${rxs.length > 0 ? rxs.map((r) => `⚡ ${r.name}: ${r.desc}`).join('<br/>') : 'Mix 2+ families for a Reaction, or leave slots empty for DMT.'}</div>
        </div>`;
      }).join('');

      const itemCards = runBuild.items
        .map((id) => {
          const it = getSetSettingById(id);
          if (!it) return '';
          return `<div class="zm-card">
            <div style="font-weight:900;font-size:10px;color:${it.accent};">${it.category.toUpperCase()} · ${it.tagline}</div>
            <div style="font-weight:900;font-size:13px;margin:2px 0;">${it.symbol} ${it.name}</div>
            <div style="font-size:11px;">${it.desc}</div>
          </div>`;
        })
        .join('');

      const entityEntries = Object.entries(runBuild.entityBoons ?? {}).filter(([, r]) => (r ?? 0) > 0);
      const entityCards = entityEntries
        .map(([id, rank]) => {
          const def = getEntityBoonById(id as EntityBoonDef['id']);
          if (!def) return '';
          return `<div class="zm-card">
            <div style="font-weight:900;font-size:10px;color:${def.accent};">${def.patron.toUpperCase()} BLESSING · RANK ${rank}</div>
            <div style="font-weight:900;font-size:13px;margin:2px 0;">${def.symbol} ${def.name}</div>
            <div style="font-size:11px;">${def.effectPerStack}</div>
          </div>`;
        })
        .join('');

      bodyHtml = `<div class="zm-grid">${organCards}${entityCards}${itemCards}</div>`;
    }

    const titleText =
      activeTab === 'codex'
        ? `⚡ REACTION CODEX · ${reactions.length} ACTIVE`
        : `LOOP ${toRoman(loopIndex)} BUILD · REACTIONS: ${reactions.length} · RELICS: ${runBuild.items.length}/5`;

    modalOverlay.innerHTML = `
      <div class="zine-modal" style="max-width:760px;">
        <div class="zm-head">
          <div class="zm-title">${titleText}</div>
          <button class="zine-btn" id="close-boon-list">${inRun ? 'RESUME' : 'CLOSE'}</button>
        </div>
        ${tabsHtml}
        <div style="max-height:66vh;overflow-y:auto;padding-right:2px;">
          ${bodyHtml}
        </div>
      </div>
    `;
    modalOverlay.classList.remove('hidden');

    modalOverlay.querySelectorAll<HTMLButtonElement>('[data-btab]').forEach((tabBtn) => {
      tabBtn.addEventListener('click', () => {
        const next = tabBtn.dataset.btab as 'build' | 'codex';
        if (next === activeTab) return;
        audio.sfxUi(true);
        activeTab = next;
        render();
      });
    });

    document.getElementById('close-boon-list')!.addEventListener('click', () => {
      audio.sfxUi(false);
      closeGeneralModal();
      if (inRun) engine.setPaused(false);
    });
  };

  render();
}

function handleBackOrEscape(): 'handled' | 'exit' {
  // 1. Let progression/sanctuary/dialogue modals handle their own Escape or close cleanly
  const sancEl = document.getElementById('sanctuary-overlay');
  if (sancEl && !sancEl.classList.contains('hidden')) {
    const closeBtn = sancEl.querySelector<HTMLButtonElement>('#sanc-close-btn');
    if (closeBtn) closeBtn.click();
    return 'handled';
  }
  if (isProgressionOverlayOpen()) {
    return 'handled';
  }
  // 2. General modal open (Pause / Build / Chapters / Settings / Summary)
  if (!modalOverlay.classList.contains('hidden')) {
    if (activeModalKind === 'pause') {
      closeGeneralModal();
      if (inRun) engine.setPaused(false);
      return 'handled';
    }
    if (activeModalKind === 'build' || activeModalKind === 'chapters' || activeModalKind === 'settings') {
      closeGeneralModal();
      if (inRun) engine.setPaused(false);
      return 'handled';
    }
    return 'handled';
  }
  // 3. Inside Neuro-Lab or Active Run
  if (inSandbox) {
    if (neuroLab.isDrawerVisible()) {
      neuroLab.toggleDrawer();
      return 'handled';
    }
    showPauseModal();
    return 'handled';
  }
  if (inRun) {
    showPauseModal();
    return 'handled';
  }
  return 'exit';
}

// Button event bindings
btnContinue.addEventListener('click', continueSavedRun);
btnStart.addEventListener('click', startNewRun);
btnTitleDemo.addEventListener('click', startNeuroLabDemo);
btnTitleSettings.addEventListener('click', () => {
  audio.unlock();
  audio.sfxUi(true);
  showSettingsModal(false);
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Tab' && inSandbox) {
    e.preventDefault();
    neuroLab.toggleDrawer();
  } else if (e.code === 'Escape') {
    if (isProgressionOverlayOpen()) return;
    e.preventDefault();
    handleBackOrEscape();
  }
});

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
  showBuildInspectorModal('build');
});

btnChapters.addEventListener('click', () => {
  audio.sfxUi(true);
  showChaptersModal();
});

btnPause.addEventListener('click', () => {
  audio.sfxUi(true);
  if (activeModalKind === 'pause') {
    closeGeneralModal();
    if (inRun) engine.setPaused(false);
  } else {
    showPauseModal();
  }
});

// App background auto-pause & Android hardware back button hooks
const handleAppPause = () => {
  persistActiveRun();
  audio.suspendForBackground();
  if (inRun && !inSandbox && modalOverlay.classList.contains('hidden') && !isProgressionOverlayOpen()) {
    showPauseModal();
  }
};
const handleAppResume = () => {
  audio.resumeFromBackground();
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden) handleAppPause();
  else handleAppResume();
});
(window as unknown as Record<string, unknown>).__BETWEEN_BACK__ = handleBackOrEscape;
(window as unknown as Record<string, unknown>).__BETWEEN_APP_PAUSE__ = handleAppPause;
(window as unknown as Record<string, unknown>).__BETWEEN_APP_RESUME__ = handleAppResume;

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

function bindHoldButton(id: string, fn: () => void, intervalMs = 110, activatesTouchAim = false): void {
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
    if (activatesTouchAim && e.pointerType === 'touch') {
      engine.setTouchAimActive(true);
    }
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

bindHoldButton('t-ego', () => engine.triggerEgoDeath(), 0, false);
bindHoldButton('t-slash', () => engine.triggerSlash(), 110, true);
bindHoldButton('t-cast', () => engine.triggerCast(), 140, true);
bindHoldButton('t-dash', () => engine.triggerDash(), 0, false);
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
  openPostBossPortalsDemo: () => openPostBossPortals(),
  openPauseDemo: () => showPauseModal(),
  getMemoryInfo: () => engine.getDebugMemoryInfo(),
  openMantisBoonDemo: () =>
    openEntityBoonModal({
      build: runBuild,
      patron: 'mantis',
      onPick: (b) => {
        grantEntityBoon(runBuild, b.id);
        engine.applyModifiers(computeCombatModifiers(runBuild, meta));
      },
      onSalvage: () => {},
    }),
  openElfBoonDemo: () =>
    openEntityBoonModal({
      build: runBuild,
      patron: 'elf',
      onPick: (b) => {
        grantEntityBoon(runBuild, b.id);
        engine.applyModifiers(computeCombatModifiers(runBuild, meta));
      },
      onSalvage: () => {},
    }),
  showCurtainDemo: () => {
    ccKicker.textContent = 'LOOP I · CHAMBER 5 OF 10';
    ccTitle.textContent = 'THE CALIBRATOR';
    ccSub.textContent = 'Mid-Biome Sentinel · Surgical Containment';
    chamberCurtain.classList.add('visible');
  },
  hideCurtainDemo: () => {
    chamberCurtain.classList.remove('visible');
  },
  openNeuroLabDemo: () => startNeuroLabDemo(),
  openBoonDemo: () =>
    openBoonModal({
      build: runBuild,
      title: 'RELIC CLAIMED · ATTACH A COMPOUND',
      subtitle: 'CHOOSE ONE COMPOUND, THEN STEP THROUGH A GATE',
      onPick: (offer) => {
        attachCompound(runBuild, offer.organ, offer.family);
        renderLoadoutPips();
      },
      onSalvage: () => {},
    }),
  openMantisDemo: () => openDialogueModal(buildMantisEncounter(loopIndex), () => {}),
  openElfDemo: () => openDialogueModal(buildMachineElfEncounter(false, loopIndex), () => {}),
  openSanctuaryDemo: () =>
    openSanctuaryModal({
      meta,
      onUpdate: (u) => {
        meta = u;
        refreshTitleTraces();
      },
      onClose: () => {},
    }),
  loadArchetype: (idx: number, mode: ChamberMode = 'combat', ch: 1 | 2 = 1) => {
    chapterIndex = ch;
    engine.loadChamber(idx, 4242, mode, 3, computeCombatModifiers(runBuild, meta), loopIndex, 0, false, ch);
  },
  openSummaryDemo: (extracted = true) => showRunSummary(extracted),
  loadChapter2Demo: (idx = 0) => {
    inRun = true;
    inSandbox = false;
    chapterIndex = 2;
    pathIndex = idx;
    titleOverlay.classList.add('hidden');
    modalOverlay.classList.add('hidden');
    hudTop.classList.remove('hidden');
    hudBottom.classList.remove('hidden');
    syncTouchUI();
    engine.loadChamber(idx, 4242, 'combat', 2, computeCombatModifiers(runBuild, meta), loopIndex, 0, false, 2);
    engine.setPaused(false);
    engine.debugSpawnImmediateWave();
  },
  loadCh2MinibossDemo: () => {
    inRun = true;
    inSandbox = false;
    chapterIndex = 2;
    pathIndex = 6;
    titleOverlay.classList.add('hidden');
    modalOverlay.classList.add('hidden');
    hudTop.classList.remove('hidden');
    hudBottom.classList.remove('hidden');
    syncTouchUI();
    engine.loadChamber(6, 4242, 'miniboss', 1, computeCombatModifiers(runBuild, meta), loopIndex, 0, false, 2, {
      dosePhase: 'peak',
      breathChain: 0,
    });
    engine.setPaused(false);
    engine.debugSpawnImmediateWave();
  },
  loadCh2BossDemo: () => {
    inRun = true;
    inSandbox = false;
    chapterIndex = 2;
    pathIndex = 9;
    titleOverlay.classList.add('hidden');
    modalOverlay.classList.add('hidden');
    hudTop.classList.remove('hidden');
    hudBottom.classList.remove('hidden');
    syncTouchUI();
    engine.loadChamber(9, 4242, 'boss', 1, computeCombatModifiers(runBuild, meta), loopIndex, 0, false, 2);
    engine.setPaused(false);
    engine.debugSpawnImmediateWave();
  },
  loadCh1BossDemo: () => {
    inRun = true;
    inSandbox = false;
    chapterIndex = 1;
    pathIndex = 9;
    titleOverlay.classList.add('hidden');
    modalOverlay.classList.add('hidden');
    hudTop.classList.remove('hidden');
    hudBottom.classList.remove('hidden');
    syncTouchUI();
    engine.loadChamber(9, 4242, 'boss', 1, computeCombatModifiers(runBuild, meta), loopIndex, 0, false, 1);
    engine.setPaused(false);
    engine.debugSpawnImmediateWave();
  },
  addCompoundDemo: (organ: OrganId, family: CompoundFamily) => {
    attachCompound(runBuild, organ, family);
    renderLoadoutPips();
    engine.applyModifiers(computeCombatModifiers(runBuild, meta));
  },
  getEnemyStates: () => engine.getEnemyStates(),
  tagEnemyEmpathyDemo: (idx = 0, dur = 6.0, radius = 420) => engine.debugTagEnemyEmpathy(idx, dur, radius),
  damageEnemyDemo: (idx = 0, dmg = 100) => engine.debugDamageEnemy(idx, dmg),
  spawnImmediateWaveDemo: () => engine.debugSpawnImmediateWave(),
  openSettingsDemo: () => showSettingsModal(false),
  openCodexDemo: () => showBuildInspectorModal('codex'),
  getSavedRun: () => loadActiveRun(),
  detonateCanisterDemo: () => engine.debugDetonateCanister(),
  getPlayerState: () => engine.getPlayerDebugState(),
  dashDemo: () => engine.triggerDash(),
  slashDemo: () => engine.triggerSlash(),
  loadVaultDemo: () => {
    inRun = true;
    inSandbox = false;
    chapterIndex = 1;
    pathIndex = 2;
    titleOverlay.classList.add('hidden');
    hudTop.classList.remove('hidden');
    hudBottom.classList.remove('hidden');
    syncTouchUI();
    engine.loadChamber(2, 4242, 'combat', 2, computeCombatModifiers(runBuild, meta), loopIndex, 0, true, 1);
    engine.setPaused(false);
  },
  loadRoomDemo: (pIdx: number, ch: 1 | 2 = 1, chain = 0, carryThresh = 0, carrySync = 1.0) => {
    inRun = true;
    inSandbox = false;
    chapterIndex = ch;
    const path = getChapterPath(ch);
    pathIndex = Math.max(0, Math.min(path.length - 1, Math.floor(pIdx)));
    const node = path[pathIndex];
    const clampedChain = Math.max(0, Math.min(3, Math.floor(chain)));
    breathChain = clampedChain;
    maxBreathChainRun = Math.max(maxBreathChainRun, clampedChain);
    pendingCarryMomentum = null;
    titleOverlay.classList.add('hidden');
    modalOverlay.classList.add('hidden');
    hudTop.classList.remove('hidden');
    hudBottom.classList.remove('hidden');
    syncTouchUI();
    const mode: ChamberMode =
      node.type === 'boss'
        ? 'boss'
        : node.type === 'miniboss'
          ? 'miniboss'
          : node.type === 'sanctum'
            ? 'sanctum'
            : node.type === 'mantis' || node.type === 'elf'
              ? 'calm'
              : 'combat';
    const dosePhase = getDosePhaseForRoom(pathIndex);
    const carry: CarryMomentum | null =
      clampedChain > 0 ? { threshold: carryThresh, syncMult: carrySync } : null;
    engine.loadChamber(
      pathIndex,
      4242,
      mode,
      node.waves ?? 2,
      computeCombatModifiers(runBuild, meta),
      loopIndex,
      0,
      false,
      ch,
      { dosePhase, breathChain: clampedChain, carryMomentum: carry }
    );
    engine.setPaused(false);
    if (mode === 'combat' || mode === 'miniboss' || mode === 'boss') {
      engine.debugSpawnImmediateWave();
    }
  },
  triggerClearWithChainPortalDemo: () => {
    engine.debugTriggerClearWithRelic();
  },
  enterChainPortalDemo: () => {
    const tel = engine.getChamberTelemetry();
    runTraces += tel.tracesEarned;
    runEgoDeaths += tel.egoDeaths;
    meta.traces += tel.tracesEarned;
    meta.totalEgoDeaths += tel.egoDeaths;
    meta.bestChamber = Math.max(
      meta.bestChamber,
      (loopIndex - 1) * 20 + (chapterIndex - 1) * 10 + pathIndex + 1
    );
    saveMetaSave(meta);
    refreshTitleTraces();
    breathChain = Math.min(3, breathChain + 1);
    maxBreathChainRun = Math.max(maxBreathChainRun, breathChain);
    pendingCarryMomentum = engine.getCarryMomentum();
    pendingRouteBonus = 'none';
    activeChamberRewardRelic = false;
    pathIndex += 1;
    enterCurrentChamber(false, undefined, true);
    engine.debugSpawnImmediateWave();
  },
  exhaleChainDemo: () => {
    const c = breathChain;
    breathChain = 0;
    engine.clearBreathChain();
    openCompoundDraftFlow(40, undefined, c);
  },
  getFlowState: () => {
    const eng = engine.getFlowDebugState();
    return {
      ...eng,
      chapterIndex,
      pathIndex,
      breathChain,
      engineBreathChain: eng.breathChain,
      maxBreathChainRun,
      organPotencies: {
        slash: runBuild.organs.slash.potencyBonus,
        cast: runBuild.organs.cast.potencyBonus,
        dash: runBuild.organs.dash.potencyBonus,
      },
    };
  },
};

refreshTitleTraces();
