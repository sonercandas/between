import { audio } from '../audio/synth';
import type { DosePhase } from '../data/entities';
import { CombatModifiers, WeaponId, getWeaponById } from '../data/roguelikeProgression';
import { hapticPulse } from '../utils/haptics';
import { BossVariant } from './models3d';
import {
  EnemyKind,
  GraphicRenderer,
  RenderAttackZone,
  RenderBeam,
  RenderBullet,
  RenderCallout,
  RenderDamageNumber,
  RenderDashGhost,
  RenderEgoWave,
  RenderEnemy,
  RenderExitPortal,
  RenderFallingUnit,
  RenderFloorDecal,
  RenderHazard,
  RenderLaser,
  RenderParticle,
  RenderPlayer,
  RenderRewardRelic,
  RenderSnapshot,
  RenderSpawnTelegraph,
  ThresholdPhase,
} from './graphicRenderer';
import {
  Frequency,
  ResonantCanister,
  StageLayout,
  findNearestSolidPoint,
  generateStage,
  isPointSupported,
} from './stageGenerator';

export type ChamberMode = 'combat' | 'miniboss' | 'boss' | 'sanctum' | 'calm' | 'sandbox';

export interface CarryMomentum {
  threshold: number;
  syncMult: number;
}

export interface SandboxTargetOptions {
  armored: boolean;
  cluster: boolean;
  turret: boolean;
  crystals: boolean;
}

export interface HudState {
  hp: number;
  maxHp: number;
  castCharges: number;
  maxCastCharges: number;
  comboStep: 1 | 2 | 3;
  weaponId: WeaponId;
  weaponName: string;
  freq: Frequency;
  phase: ThresholdPhase;
  dosePhase: DosePhase;
  breathChain: number;
  threshold: number; // 0..100
  thresholdCap: number; // 33 / 66 / 100
  dmtSealedCount: number;
  egoDeathUnlocked: boolean;
  fullDissolution: boolean;
  egoReady: boolean;
  egoHoldRatio: number; // 0..1 remaining generous hold window at 100%
  syncMult: number;
  traces: number;
  waveIndex: number;
  waveCount: number;
  enemiesAlive: number;
  stageName: string;
  stageSubtitle: string;
  bossName: string | null;
  bossHpRatio: number;
  deathDefianceLeft: number;
  egoDeathsRun: number;
  isSandbox: boolean;
  sandboxDps: number;
  sandboxTotalDmg: number;
  sandboxLastHit: number;
  clockBeatWindow: boolean;
  lettingGoReady: boolean;
  dimmerState: 'none' | 'dim' | 'bright';
  vaultTimeLeft: number | null;
}

export interface CombatCallbacks {
  onHudUpdate: (hud: HudState) => void;
  onChamberReadyForRelic?: () => { canChain: boolean; nextChain: number; nextRoomTitle: string } | null;
  onRelicClaimed: (stats: {
    tracesEarned: number;
    egoDeaths: number;
    kind: 'boon' | 'fountain' | 'traces';
  }) => void;
  onPortalEntered: (portalId: string) => void;
  onBossDefeated: (stats: { tracesEarned: number; egoDeaths: number }) => void;
  onPlayerDefeated: (stats: { tracesEarned: number; egoDeaths: number }) => void;
}

export interface ExitPortalSpec {
  id: string;
  label: string;
  sublabel: string;
  accent: string;
}

interface PendingSpawn {
  kind: EnemyKind;
  x: number;
  y: number;
  freq: Frequency;
  hpOverride?: number;
  isElite?: boolean;
  timer: number;
  duration: number;
}

interface InternalEnemy extends RenderEnemy {
  aiTimer: number;
  dashVx: number;
  dashVy: number;
  dashTime: number;
  laserPhase?: 'idle' | 'charge' | 'lock' | 'fire';
  laserTimer?: number;
  laserAngle?: number;
  blinkTargetX?: number;
  blinkTargetY?: number;
  blinkWindup?: number;
  flinchTimer: number;
  slowTimer: number;
  empathyTimer: number;
  phaseInvulnTimer: number;
  bossVariant?: BossVariant;
  wardenChargeTimer?: number;
  isDummy?: boolean;
  dummyTurret?: boolean;
  dummyHomeX?: number;
  dummyHomeY?: number;
  dummyArmorRegenTimer?: number;
}

interface InternalHazard {
  x: number;
  y: number;
  r: number;
  timer: number;
  duration: number;
  dmg: number;
  color: string;
  kind: 'mortar' | 'blink';
}

interface InternalLaser extends RenderLaser {
  ownerId: number;
  life: number;
  dmg: number;
  hitPlayer: boolean;
}

interface InternalBullet extends RenderBullet {
  dmg: number;
  life: number;
  bouncesLeft?: number;
  hitIds: Set<number>;
  hitMirrors: Set<string>;
}

const EGO_HOLD_MAX = 5.5; // Generous 5.5s Ego Death window!

export class CombatEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private renderer = new GraphicRenderer();
  private callbacks: CombatCallbacks;

  private rafId = 0;
  private lastTs = 0;
  private running = false;
  private paused = false;

  // Input state
  private keys = new Set<string>();
  private mouseDownL = false;
  private mouseDownR = false;
  private pointerScreen = { x: 480, y: 270 };
  private aimWorld = { x: 520, y: 300 };
  private touchMove = { x: 0, y: 0 };
  private touchAimActive = false;

  // Combat & Stage state
  private time = 0;
  private loopIndex = 1;
  private bonusElitesChamber = 0;
  private mods!: CombatModifiers;
  private stage!: StageLayout;
  private freq: Frequency = 'lucid';
  private prevFreq: Frequency = 'lucid';
  private flipAnim = 0;
  private flipDir = 1;

  // Threshold Surge + Ego Death state
  private threshold = 0; // 0..100 continuous meter
  private phase: ThresholdPhase = 'baseline';
  private lastSurgeTime = -10;
  private egoHoldGrace = 0;
  private egoReadyAnnounced = false;
  private egoWave: RenderEgoWave | null = null;

  private hitStop = 0;
  private slowMoTimer = 0;
  private shakeMag = 0;
  private shakeX = 0;
  private shakeY = 0;

  private player!: RenderPlayer;
  private slashCooldown = 0;
  private comboStep: 1 | 2 | 3 = 1;
  private comboResetTimer = 0;
  private activeSlashIsFinisher = false;
  private castCooldown = 0;
  private castWindupTimer = 0;
  private castWindupAngle = 0;
  private castCharges = 3;
  private maxCastCharges = 3;
  private bossSlashHits = 0;
  private emptyCastWarnTimer = 0;
  private dashCooldown = 0;
  private attackLockTimer = 0;
  private dashWasActive = false;
  private dashTrailHitSet = new Set<number>();
  private slashHitSet = new Set<number>();
  private slashShape: 'arc' | 'rect' | 'circle' = 'arc';
  private slashRectLength = 220;
  private slashRectHalfW = 26;
  private slashCircleX = 0;
  private slashCircleY = 0;
  private slashCircleR = 66;
  private deathDefianceLeft = 0;

  // Set & Setting + Chapter + Empathogen runtime states
  private chapterIndex: 1 | 2 = 1;
  private dosePhase: DosePhase = 'comeup';
  private breathChain = 0;
  private postClearGraceTimer = 0;
  private dashDrTimer = 0;
  private linkedKillRefundCd = 0;
  private dashLinkedCutUsed = false;
  private swingEmpathyHealUsed = false;
  private stillTimer = 0;
  private lettingGoShield = false;
  private lettingGoCooldown = 0;
  private fixationTargetId = -1;
  private fixationHits = 0;
  private dashCount = 0;
  private clockPhase = 0;
  private clockLastBeatIdx = -1;
  private waterUsedChamber = false;

  // Neuro-Lab Sandbox telemetry & config
  private sandboxOpts: SandboxTargetOptions = {
    armored: false,
    cluster: false,
    turret: false,
    crystals: true,
  };
  private sandboxHits: { t: number; dmg: number }[] = [];
  private sandboxTotalDmg = 0;
  private sandboxLastHit = 0;
  private sandboxCastRegen = 0;

  private enemies: InternalEnemy[] = [];
  private pendingSpawns: PendingSpawn[] = [];
  private falling: RenderFallingUnit[] = [];
  private bullets: InternalBullet[] = [];
  private beams: RenderBeam[] = [];
  private hazards: InternalHazard[] = [];
  private lasers: InternalLaser[] = [];
  private singingCubes: { x: number; y: number; timer: number; dmg: number }[] = [];
  private bossPatternIdx = 0;
  private bossSpiralOffset = 0;
  private bossLaserSeqs: Array<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    warnTimer: number;
    width: number;
    dmg: number;
    color: string;
  }> = [];
  private vaultTimer: number | null = null;
  private vaultBonusClaimed = false;
  private actionFlash: { x: number; y: number; color: string; strength: number } | null = null;
  private sandboxCanisterRespawns: Array<{ id: string; timer: number }> = [];
  private dashGhosts: RenderDashGhost[] = [];
  private dashGhostTick = 0;
  private dmgNumbers: RenderDamageNumber[] = [];
  private playerHurtFlash = 0;
  private killsRun = 0;
  private peakHitRun = 0;
  private canistersRun = 0;
  private perfectDodgesRun = 0;
  private decals: RenderFloorDecal[] = [];
  private particles: RenderParticle[] = [];
  private callouts: RenderCallout[] = [];
  private nextEnemyId = 1;

  // Physical In-Arena Rewards & Exit Portals (Hades-style room flow!)
  private rewardRelic: RenderRewardRelic | null = null;
  private exitPortals: RenderExitPortal[] = [];
  private portalTriggered = false;
  private clearBreathTimer = 0;
  private clearPendingKind: 'relic' | 'boss' | null = null;

  private waveIndex = 0;
  private waveCount = 2;
  private chamberMode: ChamberMode = 'combat';
  private chamberIndex = 0;
  private chamberClearedFlag = false;
  private waveDelayTimer = 0;
  private initialWaveQueued = false;

  private syncMult = 1.0;
  private syncDecayTimer = 0;
  private tracesEarnedChamber = 0;
  private egoDeathsChamber = 0;
  private egoDeathsTotal = 0;
  private hudEmitAccum = 0;

  constructor(canvas: HTMLCanvasElement, callbacks: CombatCallbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.callbacks = callbacks;
    this.bindInputs();
  }

  public startLoop(): void {
    if (this.running) return;
    this.running = true;
    this.lastTs = performance.now();
    const tick = (now: number) => {
      if (!this.running) return;
      const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
      this.lastTs = now;
      if (!this.paused && this.stage) {
        this.update(rawDt);
      }
      if (this.stage) {
        this.draw();
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public setPaused(p: boolean): void {
    this.paused = p;
    if (p) {
      this.keys.clear();
      this.mouseDownL = false;
      this.mouseDownR = false;
      this.touchMove.x = 0;
      this.touchMove.y = 0;
    }
  }

  public applyModifiers(mods: CombatModifiers, preserveHpRatio = true): void {
    const oldRatio = this.player ? this.player.hp / Math.max(1, this.player.maxHp) : 1;
    this.mods = mods;
    this.maxCastCharges = mods.maxCastCharges;
    this.castCharges = Math.min(this.maxCastCharges, Math.max(this.castCharges, this.chamberMode === 'sandbox' ? this.maxCastCharges : this.castCharges));
    if (this.threshold > mods.thresholdCap) {
      this.threshold = mods.thresholdCap;
      this.syncThresholdPhase(false, true);
    }
    if (this.player) {
      this.player.maxHp = mods.maxHp;
      if (preserveHpRatio) {
        this.player.hp = Math.min(mods.maxHp, Math.max(this.player.hp, Math.round(oldRatio * mods.maxHp)));
      } else {
        this.player.hp = Math.min(mods.maxHp, this.player.hp);
      }
    }
    if (this.stage && this.player) {
      this.emitHud();
    }
  }

  public healPlayer(amount: number): void {
    if (!this.player) return;
    const prevHp = this.player.hp;
    const doseHealMult = this.dosePhase === 'afterglow' ? 1.15 : 1.0;
    const scaled = Math.max(1, Math.round(amount * (this.mods?.healMult ?? 1) * doseHealMult));
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + scaled);
    const healed = Math.round(this.player.hp - prevHp);
    if (healed > 0) {
      this.spawnDamageNumber(this.player.x, this.player.y - 24, `+${healed}`, '#34f5a8', 1.05, false);
    }
    this.spawnCallout(`+${scaled} HP`, this.player.x, this.player.y - 36, '#34f5a8', '#0b0b10', '#ffffff', 0.88);
    this.emitHud();
  }

  public getPlayerHp(): number {
    return this.player ? Math.ceil(this.player.hp) : 100;
  }

  public debugSetThreshold(val: number): void {
    const cap = this.mods?.thresholdCap ?? 100;
    const clamped = Math.max(0, Math.min(cap, val));
    const rising = clamped >= this.threshold;
    this.threshold = clamped;
    this.lastSurgeTime = this.time;
    this.egoHoldGrace = clamped >= 99.5 && this.mods?.egoDeathUnlocked ? EGO_HOLD_MAX : 0;
    this.egoReadyAnnounced = clamped >= 99.5 && !!this.mods?.egoDeathUnlocked;
    this.syncThresholdPhase(rising, false);
    this.emitHud();
  }

  public loadSandbox(mods: CombatModifiers, targetOpts?: Partial<SandboxTargetOptions>): void {
    this.sandboxOpts = {
      armored: targetOpts?.armored ?? false,
      cluster: targetOpts?.cluster ?? false,
      turret: targetOpts?.turret ?? false,
      crystals: targetOpts?.crystals ?? true,
    };
    this.initRun(mods);
    this.mods = mods;
    this.maxCastCharges = mods.maxCastCharges;
    this.chamberIndex = 0;
    this.chamberMode = 'sandbox';
    this.waveCount = 0;
    this.waveIndex = 0;
    this.chamberClearedFlag = true;
    this.initialWaveQueued = true;
    this.tracesEarnedChamber = 0;
    this.egoDeathsChamber = 0;
    this.sandboxHits = [];
    this.sandboxTotalDmg = 0;
    this.sandboxLastHit = 0;
    this.sandboxCastRegen = 0;
    this.stillTimer = 0;
    this.lettingGoShield = false;
    this.lettingGoCooldown = 0;
    this.fixationTargetId = -1;
    this.fixationHits = 0;
    this.dashCount = 0;
    this.attackLockTimer = 0;
    this.dashGhosts = [];
    this.dashGhostTick = 0;
    this.dmgNumbers = [];
    this.playerHurtFlash = 0;
    this.clockPhase = 0;
    this.clockLastBeatIdx = -1;
    this.waterUsedChamber = false;

    // Wide open arena (boss-style open monolith floor) so every weapon/cast/dash combo shines!
    this.stage = generateStage(4, 9050, true);
    this.stage.name = 'NEURO-LAB SANDBOX';
    this.stage.subtitle = 'INFINITE-HP TARGET DUMMY · TEST COMPOUNDS, DMT & SET/SETTING';
    this.stage.pillars = [];

    this.threshold = 0;
    this.phase = 'baseline';
    this.egoHoldGrace = 0;
    this.egoReadyAnnounced = false;
    this.egoWave = null;
    this.castCharges = this.maxCastCharges;
    this.comboStep = 1;
    this.comboResetTimer = 0;
    this.freq = 'lucid';
    this.prevFreq = 'lucid';
    this.flipAnim = 0;
    audio.setFrequency('lucid');

    this.enemies = [];
    this.pendingSpawns = [];
    this.falling = [];
    this.bullets = [];
    this.beams = [];
    this.hazards = [];
    this.lasers = [];
    this.bossLaserSeqs = [];
    this.singingCubes = [];
    this.decals = [];
    this.particles = [];
    this.callouts = [];
    this.rewardRelic = null;
    this.exitPortals = [];
    this.portalTriggered = false;
    this.vaultTimer = null;
    this.vaultBonusClaimed = false;
    this.actionFlash = null;
    this.sandboxCanisterRespawns = [];

    const cx = this.stage.worldW * 0.5;
    const cy = this.stage.worldH * 0.5;
    // Place 2 interactive test canisters (volatile + cryo) in Neuro-Lab!
    this.stage.canisters = [
      {
        id: 'sandbox_can_vol',
        x: cx - 220,
        y: cy - 170,
        r: 20,
        hp: 1,
        maxHp: 1,
        fuseTimer: 0,
        detonated: false,
        kind: 'volatile',
      },
      {
        id: 'sandbox_can_cryo',
        x: cx + 150,
        y: cy - 190,
        r: 20,
        hp: 1,
        maxHp: 1,
        fuseTimer: 0,
        detonated: false,
        kind: 'cryo',
      },
    ];
    this.player.x = cx - 180;
    this.player.y = cy + 60;
    this.player.hp = mods.maxHp;
    this.player.maxHp = mods.maxHp;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.fallingTimer = 0;

    this.rebuildSandboxTargets();
    this.emitHud();
  }

  public configureSandboxTargets(opts: Partial<SandboxTargetOptions>): void {
    this.sandboxOpts = { ...this.sandboxOpts, ...opts };
    if (this.chamberMode === 'sandbox') {
      this.rebuildSandboxTargets();
      this.emitHud();
    }
  }

  public sandboxDamageSelf(amount = 40): void {
    if (!this.player) return;
    const prevInvuln = this.player.invulnTimer;
    this.player.invulnTimer = 0;
    this.damagePlayer(amount, 'SELF TEST');
    this.player.invulnTimer = Math.max(0.25, prevInvuln);
  }

  public sandboxResetDps(): void {
    this.sandboxHits = [];
    this.sandboxTotalDmg = 0;
    this.sandboxLastHit = 0;
    if (this.player) {
      this.player.hp = this.player.maxHp;
      this.waterUsedChamber = false;
      this.castCharges = this.maxCastCharges;
    }
    this.emitHud();
  }

  private rebuildSandboxTargets(): void {
    if (!this.stage) return;
    const cx = this.stage.worldW * 0.5;
    const cy = this.stage.worldH * 0.5;
    this.enemies = [];
    this.bullets = [];

    const makeDummy = (
      x: number,
      y: number,
      kind: EnemyKind,
      armored: boolean,
      turret: boolean
    ): InternalEnemy => ({
      id: this.nextEnemyId++,
      kind,
      x,
      y,
      vx: 0,
      vy: 0,
      r: armored ? 28 : 24,
      hp: 999999,
      maxHp: 999999,
      armor: armored ? 140 : 0,
      maxArmor: armored ? 140 : 0,
      isElite: armored,
      staggerTimer: 0,
      freq: 'lucid',
      tags: 0,
      hitFlash: 0,
      telegraph: 0,
      telegraphAngle: Math.PI,
      phase: 0,
      aiTimer: 1.2,
      dashVx: 0,
      dashVy: 0,
      dashTime: 0,
      flinchTimer: 0,
      slowTimer: 0,
      empathyTimer: 0,
      phaseInvulnTimer: 0,
      isDummy: true,
      dummyTurret: turret,
      dummyHomeX: x,
      dummyHomeY: y,
      dummyArmorRegenTimer: 0,
    });

    // Primary Infinite-HP Dummy positioned cleanly in front of hero (never hidden behind right drawer!)
    this.enemies.push(
      makeDummy(
        cx - 35,
        cy - 85,
        this.sandboxOpts.armored ? 'jester' : 'acolyte',
        this.sandboxOpts.armored,
        false
      )
    );

    // Optional Cluster of 2 extra Dummies right beside primary dummy for AoE / Nova / Siphon / Pierce testing
    if (this.sandboxOpts.cluster) {
      this.enemies.push(makeDummy(cx + 65, cy - 175, 'hound', this.sandboxOpts.armored, false));
      this.enemies.push(makeDummy(cx - 140, cy - 175, 'acolyte', false, false));
    }

    // Optional Firing Turret Dummy to test Deflect, Phase Drift Slow-Mo, Box Fan & Letting Go!
    if (this.sandboxOpts.turret) {
      this.enemies.push(makeDummy(cx + 80, cy - 10, 'weaver', false, true));
    }

    // Optional Crystal Pillars right near the Dummies so Cast crystal combos are effortless to test!
    this.stage.mirrors = this.sandboxOpts.crystals
      ? [
          { id: 'sandbox_m1', x: cx - 150, y: cy - 85, r: 22, angle: 0, pulse: 0 },
          { id: 'sandbox_m2', x: cx + 75, y: cy - 85, r: 22, angle: 0.7, pulse: 0 },
        ]
      : [];
  }

  public debugClearAndSpawnRelic(): void {
    this.enemies = [];
    this.pendingSpawns = [];
    this.bullets = [];
    this.hazards = [];
    this.lasers = [];
    this.bossLaserSeqs = [];
    this.chamberClearedFlag = true;
    this.clearPendingKind = null;
    this.spawnBoonRelicNearPlayer('boon');
    this.emitHud();
  }

  public debugTriggerClearWithRelic(): void {
    this.enemies = [];
    this.pendingSpawns = [];
    this.bullets = [];
    this.hazards = [];
    this.lasers = [];
    this.bossLaserSeqs = [];
    this.chamberClearedFlag = true;
    this.clearPendingKind = null;
    this.spawnClearRelicAndChainPortal();
    this.emitHud();
  }

  public getCarryMomentum(): CarryMomentum {
    return {
      threshold: this.threshold,
      syncMult: this.syncMult,
    };
  }

  public getFlowDebugState(): {
    dosePhase: DosePhase;
    breathChain: number;
    threshold: number;
    syncMult: number;
    hasRelic: boolean;
    portalIds: string[];
    postClearGraceTimer: number;
  } {
    return {
      dosePhase: this.dosePhase,
      breathChain: this.breathChain,
      threshold: this.threshold,
      syncMult: this.syncMult,
      hasRelic: this.rewardRelic !== null,
      portalIds: this.exitPortals.map((ep) => ep.id),
      postClearGraceTimer: this.postClearGraceTimer,
    };
  }

  public clearBreathChain(): void {
    this.breathChain = 0;
    audio.setDoseCurve(this.dosePhase, 0);
    this.emitHud();
  }

  public debugSetWeapon(weaponId: WeaponId): void {
    if (!this.mods) return;
    this.mods = { ...this.mods, weapon: getWeaponById(weaponId) };
    audio.sfxWeaponEquip();
    this.emitHud();
  }

  public debugTriggerFinisher(): void {
    if (!this.player) return;
    this.slashCooldown = 0;
    this.comboStep = 2;
    this.comboResetTimer = 0.8;
    this.triggerSlash();
  }

  public debugShowcasePremium(): void {
    if (!this.stage || !this.player) return;
    this.enemies = [];
    this.pendingSpawns = [];
    this.bullets = [];
    this.hazards = [];
    this.lasers = [];
    this.bossLaserSeqs = [];
    this.decals = [];
    this.initialWaveQueued = true;
    this.chamberClearedFlag = false;
    const px = this.player.x;
    const py = this.player.y;

    // 1. Armored Elite Hound right in front-right of player
    this.spawnEnemyAt('hound', px + 145, py - 50, 'lucid', undefined, true);
    // 2. Optical Laser Sentinel charging a live targeting sightline
    this.spawnEnemyAt('sentinel', px + 245, py + 70, 'hyperspace', undefined, true);
    // 3. Spore-Lab Mortar + active glowing AoE hazard ring on floor
    this.spawnEnemyAt('mortar', px - 175, py - 110, 'lucid', undefined, false);
    // 4. Fold Stalker assassin
    this.spawnEnemyAt('stalker', px + 85, py + 130, 'hyperspace', undefined, false);

    // Trigger live visible Sentinel laser + Mortar hazard + floor scorch decals!
    const sent = this.enemies.find((e) => e.kind === 'sentinel');
    if (sent) {
      const ang = Math.atan2(py - sent.y, px - sent.x);
      sent.laserPhase = 'fire';
      sent.laserTimer = 0.8;
      sent.laserAngle = ang;
      this.lasers.push({
        ownerId: sent.id,
        x1: sent.x,
        y1: sent.y,
        x2: sent.x + Math.cos(ang) * 560,
        y2: sent.y + Math.sin(ang) * 560,
        width: 14,
        firing: true,
        life: 0.9,
        dmg: 22,
        color: '#ff2a55',
        hitPlayer: true, // visual showcase won't instantly kill during screenshot
      });
    }
    this.hazards.push({
      x: px + 60,
      y: py + 45,
      r: 78,
      timer: 0.72,
      duration: 1.25,
      dmg: 20,
      color: '#ff2a9d',
      kind: 'mortar',
    });
    this.addDecal(px + 95, py - 30, 38, 'scorch');
    this.addDecal(px - 70, py + 40, 48, 'ego');
    this.emitHud();
  }

  private addDecal(x: number, y: number, r: number, kind: 'scorch' | 'rubble' | 'ego'): void {
    this.decals.push({
      x,
      y,
      r,
      rot: Math.random() * Math.PI * 2,
      life: 18,
      maxLife: 18,
      kind,
    });
    if (this.decals.length > 28) {
      this.decals.shift();
    }
  }

  public openExitPortals(specs: ExitPortalSpec[]): void {
    if (!this.stage || !this.player) return;
    this.portalTriggered = false;
    this.exitPortals = [];
    const baseX = this.player.x + 210;
    const baseY = this.player.y - 40;

    specs.forEach((sp, idx) => {
      const offsetY = specs.length === 2 ? (idx === 0 ? -135 : 135) : 0;
      const offsetX = specs.length === 2 ? (idx === 0 ? 15 : -15) : 0;
      const candidateX = Math.max(140, Math.min(this.stage.worldW - 140, baseX + offsetX));
      const candidateY = Math.max(140, Math.min(this.stage.worldH - 140, baseY + offsetY));
      const pt = findNearestSolidPoint(this.stage, candidateX, candidateY);
      this.exitPortals.push({
        id: sp.id,
        x: pt.x,
        y: pt.y,
        label: sp.label,
        sublabel: sp.sublabel,
        accent: sp.accent,
        charge: 0,
      });
      this.spawnParticles(pt.x, pt.y, sp.accent, 14, 'spark');
    });
    audio.sfxUi(true);
    this.spawnCallout(
      specs.length > 1 ? 'CHOOSE YOUR THRESHOLD GATE' : 'THRESHOLD GATE OPENED',
      this.player.x,
      this.player.y - 92,
      '#00e5ff',
      '#0b0b10',
      '#ffffff',
      0.86
    );
  }

  public initRun(mods: CombatModifiers): void {
    this.mods = mods;
    this.deathDefianceLeft = mods.deathDefiance;
    this.egoDeathsTotal = 0;
    this.syncMult = 1.0;
    this.threshold = 0;
    this.phase = 'baseline';
    this.egoWave = null;
    this.comboStep = 1;
    this.comboResetTimer = 0;
    this.attackLockTimer = 0;
    this.killsRun = 0;
    this.peakHitRun = 0;
    this.canistersRun = 0;
    this.perfectDodgesRun = 0;
    this.dashGhosts = [];
    this.dashGhostTick = 0;
    this.dmgNumbers = [];
    this.playerHurtFlash = 0;
    this.player = {
      x: 200,
      y: 300,
      vx: 0,
      vy: 0,
      aimAngle: 0,
      hp: mods.maxHp,
      maxHp: mods.maxHp,
      dashTimer: 0,
      jumpZ: 0,
      invulnTimer: 0,
      slashTimer: 0,
      slashDuration: 0.16,
      slashAngle: 0,
      slashDir: 1,
      slashRadius: 74,
      comboStep: 1,
      hitFlash: 0,
      coyoteTimer: 0,
      fallingTimer: 0,
      runPhase: 0,
    };
  }

  public loadChamber(
    chamberIndex: number,
    runSeed: number,
    mode: ChamberMode,
    waves: number,
    mods: CombatModifiers,
    loopIndex = 1,
    bonusElites = 0,
    isVault = false,
    chapterIndex: 1 | 2 = 1,
    flowOpts?: { dosePhase?: DosePhase; breathChain?: number; carryMomentum?: CarryMomentum | null }
  ): void {
    this.mods = mods;
    this.chapterIndex = chapterIndex;
    this.dosePhase = flowOpts?.dosePhase ?? 'comeup';
    this.breathChain = Math.max(0, Math.min(3, Math.floor(flowOpts?.breathChain ?? 0)));
    this.postClearGraceTimer = 0;
    this.loopIndex = Math.max(1, loopIndex);
    audio.setLoopTier(this.loopIndex);
    audio.setChapter(this.chapterIndex);
    audio.setDoseCurve(this.dosePhase, this.breathChain);
    this.bonusElitesChamber = Math.max(0, bonusElites);
    this.singingCubes = [];
    this.bossPatternIdx = 0;
    this.bossSpiralOffset = 0;
    this.bossLaserSeqs = [];
    this.vaultTimer = isVault && mode === 'combat' ? 35 : null;
    this.vaultBonusClaimed = false;
    this.actionFlash = null;
    this.sandboxCanisterRespawns = [];
    this.maxCastCharges = mods.maxCastCharges;
    this.dashDrTimer = 0;
    this.linkedKillRefundCd = 0;
    this.dashLinkedCutUsed = false;
    this.swingEmpathyHealUsed = false;
    this.stillTimer = 0;
    this.attackLockTimer = 0;
    this.dashGhosts = [];
    this.dashGhostTick = 0;
    this.dmgNumbers = [];
    this.playerHurtFlash = 0;
    this.lettingGoShield = false;
    this.lettingGoCooldown = 0;
    this.fixationTargetId = -1;
    this.fixationHits = 0;
    this.waterUsedChamber = false;
    this.chamberIndex = chamberIndex;
    this.chamberMode = mode;
    const isQuiet = mode === 'sanctum' || mode === 'calm' || mode === 'sandbox';
    this.waveCount = mode === 'boss' || mode === 'miniboss' ? 1 : isQuiet ? 0 : waves;
    this.waveIndex = 0;
    this.chamberClearedFlag = isQuiet;
    this.initialWaveQueued = isQuiet;
    this.tracesEarnedChamber = 0;
    this.egoDeathsChamber = 0;
    this.waveDelayTimer = 0.75; // Calm breath before summoning sigils ignite!
    this.clearBreathTimer = 0;
    this.clearPendingKind = null;

    this.stage = generateStage(
      chamberIndex,
      runSeed,
      mode === 'boss' || mode === 'miniboss',
      chapterIndex
    );
    const carry = flowOpts?.carryMomentum;
    if (carry && this.breathChain > 0 && !isQuiet) {
      this.threshold = Math.min(mods.thresholdCap, Math.max(0, carry.threshold + 10));
      this.syncMult = Math.min(5.0, Math.max(1.0 + this.breathChain * 0.4, carry.syncMult));
      this.syncDecayTimer = 3.5;
      this.lastSurgeTime = this.time;
    } else {
      this.threshold = 0;
      this.phase = 'baseline';
      this.lastSurgeTime = -10;
    }
    this.egoHoldGrace = 0;
    this.egoReadyAnnounced = false;
    this.egoWave = null;
    this.castCharges = this.maxCastCharges;
    this.bossSlashHits = 0;
    this.emptyCastWarnTimer = 0;
    this.comboStep = 1;
    this.comboResetTimer = 0;
    this.freq = 'lucid';
    this.prevFreq = 'lucid';
    this.flipAnim = 0;
    audio.setFrequency('lucid');
    if (carry && this.breathChain > 0 && !isQuiet) {
      this.syncThresholdPhase(true, true);
    }

    this.enemies = [];
    this.pendingSpawns = [];
    this.falling = [];
    this.bullets = [];
    this.beams = [];
    this.hazards = [];
    this.lasers = [];
    this.decals = [];
    this.particles = [];
    this.callouts = [];
    this.rewardRelic = null;
    this.exitPortals = [];
    this.portalTriggered = false;

    if (!this.player) this.initRun(mods);
    this.player.maxHp = mods.maxHp;
    this.player.hp = Math.min(mods.maxHp, Math.max(1, this.player.hp));
    this.player.x = this.stage.playerSpawn.x;
    this.player.y = this.stage.playerSpawn.y;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.dashTimer = 0;
    this.player.fallingTimer = 0;
    this.player.coyoteTimer = 0;
    this.player.invulnTimer = 1.0;
    this.player.comboStep = 1;

    if (mode === 'sanctum') {
      // Quiet atmospheric Pre-Boss Sanctum: spawn Healing Fountain Relic immediately!
      this.spawnBoonRelicNearPlayer('fountain');
      this.spawnCallout(
        'THRESHOLD SANCTUM · RESTORE BEFORE GUARDIAN',
        this.stage.playerSpawn.x,
        this.stage.playerSpawn.y - 68,
        '#34f5a8',
        '#0b0b10',
        '#ffffff',
        0.96
      );
    } else if (carry && this.breathChain > 0 && !isQuiet) {
      audio.sfxBreathChain(this.breathChain);
      this.spawnCallout(
        `⚡ BREATH HELD · CHAIN ×${this.breathChain}!!`,
        this.stage.playerSpawn.x,
        this.stage.playerSpawn.y - 72,
        '#ff7a45',
        '#0b0b10',
        '#ffd500',
        1.14
      );
    } else if (mode !== 'calm') {
      this.spawnCallout(
        mode === 'boss'
          ? chapterIndex === 2
            ? "GUARDIAN: THE OBSERVER'S LENS"
            : 'GUARDIAN: THE DEFAULT MODE'
          : mode === 'miniboss'
            ? chapterIndex === 2
              ? 'MID-BOSS: THE KALEIDOSCOPE WARDEN'
              : 'MID-BOSS: THE CALIBRATOR'
            : this.stage.name,
        this.stage.playerSpawn.x,
        this.stage.playerSpawn.y - 68,
        mode === 'boss' || mode === 'miniboss' ? '#ff168a' : '#c6ff00',
        mode === 'boss' || mode === 'miniboss' ? '#ffd500' : '#0b0b10',
        mode === 'boss' || mode === 'miniboss' ? '#0b0b10' : '#ffffff',
        1.08
      );
    }
    this.paused = false;
    this.emitHud();
  }

  public getEnemyStates(): Array<{
    id: number;
    kind: EnemyKind;
    hp: number;
    maxHp: number;
    armor: number;
    empathyTimer: number;
    bossVariant?: BossVariant;
    bossStage?: number;
    phaseInvulnTimer: number;
    x: number;
    y: number;
  }> {
    return this.enemies.map((e) => ({
      id: e.id,
      kind: e.kind,
      hp: Math.round(e.hp),
      maxHp: e.maxHp,
      armor: Math.round(e.armor),
      empathyTimer: Number(e.empathyTimer.toFixed(2)),
      bossVariant: e.bossVariant,
      bossStage: e.bossStage,
      phaseInvulnTimer: Number(e.phaseInvulnTimer.toFixed(2)),
      x: Math.round(e.x),
      y: Math.round(e.y),
    }));
  }

  public debugTagEnemyEmpathy(idx = 0, duration = 6.0, radius = 420): number {
    const tgt = this.enemies[idx];
    if (!tgt) return 0;
    this.applyEmpathyTag(tgt, duration, radius);
    return this.enemies.filter((e) => e.empathyTimer > 0).length;
  }

  public debugDamageEnemy(idx = 0, dmg = 100): boolean {
    const tgt = this.enemies[idx];
    if (!tgt) return false;
    this.damageEnemy(tgt, dmg, true, false, false, false);
    return true;
  }

  public debugSpawnImmediateWave(): void {
    this.pendingSpawns = [];
    this.initialWaveQueued = true;
    this.waveDelayTimer = 0;
    this.spawnWave(0);
    for (const sp of this.pendingSpawns) {
      this.spawnEnemyAt(sp.kind, sp.x, sp.y, sp.freq, sp.hpOverride, !!sp.isElite);
    }
    this.pendingSpawns = [];
    this.emitHud();
  }

  // External touch & keyboard action triggers
  public setTouchMove(dx: number, dy: number): void {
    this.touchMove.x = dx;
    this.touchMove.y = dy;
    if (Math.hypot(dx, dy) > 0.15) {
      this.touchAimActive = true;
    }
  }

  public setTouchAimActive(active: boolean): void {
    this.touchAimActive = active;
  }

  public getDebugMemoryInfo(): { geometries: number; textures: number } {
    return this.renderer.getMemoryInfo();
  }

  public getPlayerDebugState(): {
    x: number;
    y: number;
    vx: number;
    vy: number;
    dashTimer: number;
    slashTimer: number;
    attackLockTimer: number;
  } {
    return {
      x: this.player.x,
      y: this.player.y,
      vx: this.player.vx,
      vy: this.player.vy,
      dashTimer: this.player.dashTimer,
      slashTimer: this.player.slashTimer,
      attackLockTimer: this.attackLockTimer,
    };
  }

  public getChamberTelemetry(): { tracesEarned: number; egoDeaths: number } {
    return {
      tracesEarned: this.tracesEarnedChamber,
      egoDeaths: this.egoDeathsChamber,
    };
  }

  public setQualityMode(mode: 'high' | 'perf'): void {
    this.renderer.setQualityMode(mode);
  }

  public getDeathDefianceLeft(): number {
    return this.deathDefianceLeft;
  }

  public restorePlayerVitals(hp: number, deathDefianceLeft: number): void {
    if (!this.player) return;
    this.player.hp = Math.max(1, Math.min(this.player.maxHp, Math.round(hp)));
    this.deathDefianceLeft = Math.max(0, Math.floor(deathDefianceLeft));
    this.emitHud();
  }

  public debugDetonateCanister(): boolean {
    const can = this.stage?.canisters?.find((c) => !c.detonated);
    if (!can) return false;
    this.triggerCanister(can);
    return true;
  }

  public getRunTelemetry(): {
    kills: number;
    peakHit: number;
    canisters: number;
    perfectDodges: number;
  } {
    return {
      kills: this.killsRun,
      peakHit: this.peakHitRun,
      canisters: this.canistersRun,
      perfectDodges: this.perfectDodgesRun,
    };
  }

  private spawnDamageNumber(
    x: number,
    y: number,
    text: string,
    color: string,
    scale = 1,
    isCrit = false
  ): void {
    const jitterX = (Math.random() - 0.5) * 26;
    const life = isCrit ? 0.82 : 0.62;
    this.dmgNumbers.push({
      x: x + jitterX,
      y,
      text,
      color,
      scale,
      life,
      maxLife: life,
      isCrit,
    });
    if (this.dmgNumbers.length > 40) {
      this.dmgNumbers.splice(0, this.dmgNumbers.length - 40);
    }
  }

  private triggerFlash(x: number, y: number, color: string, strength = 1.0): void {
    this.actionFlash = { x, y, color, strength };
  }

  private triggerCanister(can: ResonantCanister): void {
    if (can.detonated) return;
    can.detonated = true;
    can.fuseTimer = 0;
    this.canistersRun++;
    const isVolatile = can.kind === 'volatile';
    const blastR = isVolatile ? 185 : 195;
    const loopScale = 1 + (this.loopIndex - 1) * 0.25;
    const baseDmg = (isVolatile ? 135 : 85) * loopScale;
    const color = isVolatile ? '#ff7b2c' : '#00f0ff';

    audio.sfxCanisterBoom(can.kind);
    hapticPulse('canister');
    this.hitStop = Math.max(this.hitStop, 0.045);
    this.shakeMag = Math.max(this.shakeMag, 12);
    this.triggerFlash(can.x, can.y, color, 1.4);
    this.addDecal(can.x, can.y, isVolatile ? 62 : 58, 'scorch');
    this.particles.push({
      x: can.x,
      y: can.y,
      vx: 0,
      vy: 0,
      r: blastR,
      color,
      life: 0.42,
      maxLife: 0.42,
      shape: 'ring',
    });
    this.spawnParticles(can.x, can.y, isVolatile ? '#ffd500' : '#a8ff3e', 20, 'spark');
    this.spawnParticles(can.x, can.y, color, 14, 'splat');

    for (const e of this.enemies) {
      if (Math.hypot(e.x - can.x, e.y - can.y) <= blastR + e.r) {
        if (isVolatile && e.armor > 0) {
          e.armor = Math.max(0, e.armor - 95 * loopScale);
        } else if (!isVolatile) {
          e.slowTimer = Math.max(e.slowTimer, 3.5);
        }
        this.damageEnemy(e, baseDmg, true, true, isVolatile, false, 0.07);
      }
    }
    if (isVolatile) {
      this.addThreshold(6);
    }
    this.spawnCallout(
      isVolatile ? 'CHAIN BLAST!!' : 'STASIS RUPTURE!!',
      can.x,
      can.y - 38,
      color,
      '#0b0b10',
      '#ffffff',
      0.98
    );

    // Chain-detonate nearby canisters with brief thrilling wobble fuse!
    for (const other of this.stage.canisters ?? []) {
      if (!other.detonated && other.fuseTimer <= 0) {
        if (Math.hypot(other.x - can.x, other.y - can.y) <= blastR + 24) {
          other.fuseTimer = 0.16;
        }
      }
    }

    // Auto-respawn test canisters inside Neuro-Lab sandbox
    if (this.chamberMode === 'sandbox') {
      this.sandboxCanisterRespawns.push({ id: can.id, timer: 4.0 });
    }
  }

  public triggerSlash(): void {
    if (this.paused || !this.player || this.player.fallingTimer > 0) return;
    if (this.slashCooldown > 0) return;

    const weapon = this.mods.weapon;
    // Advance 3-Hit Hades-style Melee Combo: 1 -> 2 -> 3 (Finisher Cleave!)
    if (this.comboResetTimer > 0) {
      this.comboStep = this.comboStep === 1 ? 2 : this.comboStep === 2 ? 3 : 1;
    } else {
      this.comboStep = 1;
    }
    const isFinisher = this.comboStep === 3;
    this.activeSlashIsFinisher = isFinisher;
    this.comboResetTimer = isFinisher ? 0.0 : 0.82;
    this.player.comboStep = this.comboStep;

    const cdScale = this.phase === 'breakthrough' ? 0.76 : this.phase === 'crossing' ? 0.86 : 1.0;
    const reachScale =
      (this.phase === 'breakthrough' ? 1.3 : this.phase === 'crossing' ? 1.18 : 1.0) *
      weapon.reachMult *
      (isFinisher ? 1.32 : 1.0);

    const baseCd = isFinisher ? 0.34 : 0.24;
    this.slashCooldown = (baseCd / weapon.comboSpeedMult) * cdScale;
    this.player.slashDuration = isFinisher ? 0.22 : 0.16 / Math.sqrt(weapon.comboSpeedMult);
    this.player.slashTimer = this.player.slashDuration;
    this.player.dashTimer = 0;
    this.player.slashAngle = this.player.aimAngle;
    this.player.slashDir *= -1;
    this.slashHitSet.clear();
    this.swingEmpathyHealUsed = false;

    const lungeAng = this.player.aimAngle;
    let sx = this.player.x + Math.cos(lungeAng) * 70;
    let sy = this.player.y + Math.sin(lungeAng) * 70;

    if (weapon.id === 'blade') {
      // TUNING ROD: Long narrow rectangle corridor straight ahead!
      this.slashShape = 'rect';
      this.attackLockTimer = isFinisher ? 0.22 : 0.16;
      this.slashRectLength = (220 + this.mods.slashArcBonus * 1.45) * (isFinisher ? 1.24 : 1.0);
      this.slashRectHalfW = 26 + this.mods.slashArcBonus * 0.22;
      this.player.slashRadius = this.slashRectLength;
      sx = this.player.x + Math.cos(lungeAng) * (this.slashRectLength * 0.65);
      sy = this.player.y + Math.sin(lungeAng) * (this.slashRectLength * 0.65);
      this.player.vx = Math.cos(lungeAng) * (isFinisher ? 220 : 135);
      this.player.vy = Math.sin(lungeAng) * (isFinisher ? 220 : 135);
    } else if (weapon.id === 'daggers') {
      // ASTRAL PENDULUM: Distant mandala circle with guaranteed point-blank dead-zone!
      this.slashShape = 'circle';
      this.attackLockTimer = isFinisher ? 0.28 : 0.21;
      this.slashCircleR = (54 + this.mods.slashArcBonus * 0.65) * (isFinisher ? 1.32 : 1.0);
      const minDist = Math.max(160, this.slashCircleR + 76);
      const maxDist = Math.max(minDist + 130, 310);
      const rawDist = Math.hypot(this.aimWorld.x - this.player.x, this.aimWorld.y - this.player.y);
      const clampedDist = Math.max(minDist, Math.min(maxDist, rawDist || minDist + 40));
      this.slashCircleX = this.player.x + Math.cos(lungeAng) * clampedDist;
      this.slashCircleY = this.player.y + Math.sin(lungeAng) * clampedDist;
      this.player.slashRadius = this.slashCircleR;
      sx = this.slashCircleX;
      sy = this.slashCircleY;
      this.player.vx = -Math.cos(lungeAng) * 55;
      this.player.vy = -Math.sin(lungeAng) * 55;
    } else {
      // VOID SCYTHE: Wide 240° sweeping crescent arc around you!
      this.slashShape = 'arc';
      this.attackLockTimer = isFinisher ? 0.24 : 0.17;
      this.player.slashRadius = (96 + this.mods.slashArcBonus) * (isFinisher ? 1.22 : 1.0) * (this.phase === 'breakthrough' ? 1.16 : 1.0);
      sx = this.player.x + Math.cos(lungeAng) * (this.player.slashRadius * 0.65);
      sy = this.player.y + Math.sin(lungeAng) * (this.player.slashRadius * 0.65);
      this.player.vx = Math.cos(lungeAng) * (isFinisher ? 240 : 145);
      this.player.vy = Math.sin(lungeAng) * (isFinisher ? 240 : 145);
    }

    audio.sfxSlashCombo(this.comboStep, weapon.id);

    if (isFinisher) {
      this.shakeMag = Math.max(this.shakeMag, weapon.id === 'scythe' ? 11 : 7.5);
      this.triggerFlash(sx, sy, '#ffd500', 0.9);
      this.addDecal(sx, sy, weapon.id === 'scythe' ? 54 : 38, 'scorch');
      this.spawnParticles(sx, sy, '#ffd500', weapon.id === 'scythe' ? 16 : 12, 'spark');

      // Tuning Rod unique finisher: piercing high-speed resonance rail down the corridor!
      if (weapon.id === 'blade') {
        this.bullets.push({
          x: this.player.x + Math.cos(lungeAng) * 28,
          y: this.player.y + Math.sin(lungeAng) * 28,
          vx: Math.cos(lungeAng) * 860,
          vy: Math.sin(lungeAng) * 860,
          r: 13,
          fromPlayer: true,
          freq: 'lucid',
          isPrismRay: true,
          pierceLeft: 4,
          dmg: 22 * this.mods.slashDamageMult * this.getDamageScale(),
          life: 0.58,
          hitIds: new Set(),
          hitMirrors: new Set(),
          trail: [],
        });
      }

      // Astral Pendulum unique finisher: Concentric Collapse pulls foes into circle center + burst dmg!
      if (weapon.id === 'daggers') {
        const pullR = this.slashCircleR * 1.45;
        this.particles.push({
          x: sx,
          y: sy,
          vx: 0,
          vy: 0,
          r: pullR,
          color: '#c6ff00',
          life: 0.34,
          maxLife: 0.34,
          shape: 'ring',
        });
        for (const e of this.enemies) {
          const dxC = sx - e.x;
          const dyC = sy - e.y;
          const dC = Math.hypot(dxC, dyC) || 1;
          if (dC <= pullR + e.r) {
            if (e.kind !== 'boss') {
              const pull = e.armor > 0 ? 120 : 340;
              e.vx += (dxC / dC) * pull;
              e.vy += (dyC / dC) * pull;
            }
            const collapseDmg = 12 * this.mods.slashDamageMult * this.getDamageScale();
            this.damageEnemy(e, collapseDmg, false, true, false);
          }
        }
      }

      // Void Scythe unique finisher: 360° Ground Shockwave Slam (scales with Psych/DMT!)
      if (weapon.id === 'scythe') {
        const slamR = 165 + this.mods.slashArcBonus * 0.7;
        this.particles.push({
          x: sx,
          y: sy,
          vx: 0,
          vy: 0,
          r: slamR,
          color: '#ff168a',
          life: 0.34,
          maxLife: 0.34,
          shape: 'ring',
        });
        for (const e of this.enemies) {
          const d = Math.hypot(e.x - sx, e.y - sy);
          if (d <= slamR + e.r) {
            const ang = Math.atan2(e.y - sy, e.x - sx);
            const kb = (e.kind === 'boss' ? 40 : 280) * (e.armor > 0 ? 0.3 : 1.0);
            e.vx += Math.cos(ang) * kb;
            e.vy += Math.sin(ang) * kb;
            const slamDmg = 24 * this.mods.slashDamageMult * this.getDamageScale();
            this.damageEnemy(e, slamDmg, true, true, true);
          }
        }
      }

      // Slash Compound (Bloom) / DMT: Finisher launches piercing psychic wave (TWIN waves on 3x Psych Overdose!)
      if (this.mods.slashWaveCount > 0) {
        const wc = this.mods.slashWaveCount;
        for (let wIdx = 0; wIdx < wc; wIdx++) {
          const off = wc > 1 ? (wIdx === 0 ? -0.18 : 0.18) : 0;
          const a = lungeAng + off;
          this.bullets.push({
            x: this.player.x + Math.cos(a) * 26,
            y: this.player.y + Math.sin(a) * 26,
            vx: Math.cos(a) * 640,
            vy: Math.sin(a) * 640,
            r: 15,
            fromPlayer: true,
            freq: 'hyperspace',
            pierceLeft: 3,
            dmg: 32 * this.mods.slashDamageMult * this.getDamageScale(),
            life: 0.74,
            hitIds: new Set(),
            hitMirrors: new Set(),
            trail: [],
          });
        }
      }

      // Reaction (Synesthesia) & DMT Slash Seal: fan of geometric shards on Finisher!
      if (this.mods.slashDmtShards > 0) {
        const n = this.mods.slashDmtShards;
        const spread = 0.22;
        for (let k = 0; k < n; k++) {
          const offset = (k - (n - 1) * 0.5) * spread;
          const a = lungeAng + offset;
          this.bullets.push({
            x: this.player.x + Math.cos(a) * 24,
            y: this.player.y + Math.sin(a) * 24,
            vx: Math.cos(a) * 760,
            vy: Math.sin(a) * 760,
            r: 8,
            fromPlayer: true,
            freq: 'hyperspace',
            isPrismRay: true,
            pierceLeft: 1,
            dmg: 22 * this.mods.slashDamageMult * this.getDamageScale(),
            life: 0.65,
            hitIds: new Set(),
            hitMirrors: new Set(),
            trail: [],
          });
        }
      }

      // Reaction (Lucid Dream on Slash): Finisher cracks a slowing shock-ring!
      if (this.mods.slashFinisherRing) {
        const ringR = 175 + this.mods.slashArcBonus * 0.5;
        this.particles.push({
          x: sx,
          y: sy,
          vx: 0,
          vy: 0,
          r: ringR,
          color: '#6cf2ff',
          life: 0.34,
          maxLife: 0.34,
          shape: 'ring',
        });
        for (const e of this.enemies) {
          if (Math.hypot(e.x - sx, e.y - sy) <= ringR + e.r) {
            e.slowTimer = Math.max(e.slowTimer, 2.2);
            this.damageEnemy(e, 24 * this.mods.slashDamageMult * this.getDamageScale(), false, false);
          }
        }
      }

      // Reaction (Poly-Synthesis on Slash): Every 3rd hit launches homing fractal bolts!
      if (this.mods.slashHomingBolts > 0) {
        for (let k = 0; k < this.mods.slashHomingBolts; k++) {
          const a = lungeAng + (k === 0 ? -0.6 : 0.6);
          this.bullets.push({
            x: this.player.x + Math.cos(a) * 20,
            y: this.player.y + Math.sin(a) * 20,
            vx: Math.cos(a) * 440,
            vy: Math.sin(a) * 440,
            r: 7,
            fromPlayer: true,
            freq: 'hyperspace',
            isHoming: true,
            isPrismRay: true,
            dmg: 26 * this.mods.slashDamageMult * this.getDamageScale(),
            life: 1.5,
            hitIds: new Set(),
            hitMirrors: new Set(),
            trail: [],
          });
        }
      }

      // Mantis Blessing (Observation Slit): Hit-3 fires a piercing golden surgical beam!
      if (this.mods.mantisScalpelRank > 0) {
        const bx = this.player.x + Math.cos(lungeAng) * 26;
        const by = this.player.y + Math.sin(lungeAng) * 26;
        this.beams.push({
          x1: bx,
          y1: by,
          x2: bx + Math.cos(lungeAng) * 320,
          y2: by + Math.sin(lungeAng) * 320,
          color: '#34f5a8',
          life: 0.22,
          maxLife: 0.22,
          width: 9,
        });
        this.bullets.push({
          x: bx,
          y: by,
          vx: Math.cos(lungeAng) * 1180,
          vy: Math.sin(lungeAng) * 1180,
          r: 12,
          fromPlayer: true,
          freq: 'lucid',
          isPrismRay: true,
          pierceLeft: 5,
          dmg: 42 * this.mods.mantisScalpelRank * this.mods.slashDamageMult * this.getDamageScale(),
          life: 0.52,
          hitIds: new Set(),
          hitMirrors: new Set(),
          trail: [],
        });
      }
    }
    this.emitHud();
  }

  public triggerCast(): void {
    if (this.paused || !this.player || this.player.fallingTimer > 0) return;
    if (this.castCooldown > 0 || this.castWindupTimer > 0) return;

    // Max Cast Charges — each enemy kill recharges 1 charge!
    if (this.castCharges <= 0) {
      if (this.emptyCastWarnTimer <= 0) {
        this.emptyCastWarnTimer = 0.85;
        this.spawnCallout(
          'NO CAST · KILL TO RECHARGE',
          this.player.x,
          this.player.y - 46,
          '#140729',
          '#ffd500',
          '#0b0b10',
          0.8
        );
      }
      return;
    }

    // Crisp gun-like micro-windup (0.035s) with bright muzzle-charge flash!
    this.castCharges = Math.max(0, this.castCharges - 1);
    const inZone = this.isPlayerInActiveZone();
    const cdScale = this.phase === 'breakthrough' ? 0.78 : this.phase === 'crossing' ? 0.86 : 1.0;
    this.castCooldown = (inZone ? 0.20 : 0.26) * cdScale;
    this.castWindupTimer = 0.035;
    this.castWindupAngle = this.player.aimAngle;

    const mx = this.player.x + Math.cos(this.castWindupAngle) * 22;
    const my = this.player.y + Math.sin(this.castWindupAngle) * 22;
    this.particles.push({
      x: mx,
      y: my,
      vx: 0,
      vy: 0,
      r: 14,
      color: '#ffffff',
      life: 0.05,
      maxLife: 0.05,
      shape: 'ring',
    });
    this.emitHud();
  }

  private fireCastShot(): void {
    const p = this.player;
    if (!p || p.fallingTimer > 0) return;
    const aim = this.castWindupAngle;
    audio.sfxCast();
    this.hitStop = Math.max(this.hitStop, 0.016);
    this.shakeMag = Math.max(this.shakeMag, 5.5);

    // Snappy gun recoil pushback on player!
    p.vx -= Math.cos(aim) * 185;
    p.vy -= Math.sin(aim) * 185;

    // Bright muzzle flash + short instant tracer flash streak!
    const mx = p.x + Math.cos(aim) * 26;
    const my = p.y + Math.sin(aim) * 26;
    this.triggerFlash(mx, my, '#ffd54f', 0.85);
    this.spawnParticles(mx, my, '#ffffff', 5, 'spark');
    this.spawnParticles(mx, my, '#ffd54f', 6, 'spark');
    this.beams.push({
      x1: mx,
      y1: my,
      x2: mx + Math.cos(aim) * 110,
      y2: my + Math.sin(aim) * 110,
      color: '#fff4c2',
      life: 0.065,
      maxLife: 0.065,
      width: 6,
    });

    const onBeatCrit = this.mods.hasTickingClock && this.isClockBeatWindow();
    if (onBeatCrit) {
      audio.sfxUi(true);
      this.spawnCallout('CLOCK BEAT CRIT!!', p.x, p.y - 46, '#ffd447', '#0b0b10', '#ffffff', 0.88);
    }

    // Balanced multi-pellet curve [28 / 33 / 39 / 44] + DMT T3/T4 Hyper-Rail rays [40 / 54]
    const burstCount = this.mods.castBurstCount;
    const dmtRays = this.mods.castDmtDirectRays;
    const useDmtHyperRails = dmtRays > 1 && dmtRays >= burstCount;
    const count = useDmtHyperRails ? dmtRays : burstCount;
    const perBulletBase = useDmtHyperRails
      ? ([0, 28, 20, 18][count] ?? 18)
      : ([0, 28, 16.5, 13, 11][count] ?? 11);
    const spread = count > 1 ? (useDmtHyperRails ? 0.085 : 0.055) : 0;
    const bulletSpeed = useDmtHyperRails ? 1820 : 1680;
    const clockMult = onBeatCrit ? this.mods.crossingCritMult * 1.15 : 1.0;

    for (let i = 0; i < count; i++) {
      const offset = count > 1 ? (i - (count - 1) * 0.5) * spread : 0;
      const a = aim + offset;
      this.bullets.push({
        x: p.x + Math.cos(a) * (28 + i * 10),
        y: p.y + Math.sin(a) * (28 + i * 10),
        vx: Math.cos(a) * bulletSpeed,
        vy: Math.sin(a) * bulletSpeed,
        r: useDmtHyperRails ? 9 : 7.5,
        fromPlayer: true,
        freq: useDmtHyperRails ? 'hyperspace' : this.freq,
        isPrismRay: onBeatCrit ? true : undefined,
        pierceLeft: this.mods.castPierce,
        bouncesLeft: this.mods.elfOrigamiBounces,
        dmg: perBulletBase * this.mods.castDamageMult * this.getDamageScale() * clockMult,
        life: 1.05,
        hitIds: new Set(),
        hitMirrors: new Set(),
        trail: [],
      });
    }
  }

  public triggerDash(): void {
    if (this.paused || !this.player || this.player.fallingTimer > 0) return;
    if (this.dashCooldown > 0) return;
    this.attackLockTimer = 0;
    this.dashCooldown = 0.54 * this.mods.dashCooldownMult;
    const blinkBoost = this.mods.dashBlinkGap || this.phase === 'breakthrough';
    this.player.dashTimer = 0.24;
    this.dashWasActive = true;
    this.dashLinkedCutUsed = false;
    this.dashTrailHitSet.clear();
    if (this.mods.dashEmpathyDr > 0) {
      this.dashDrTimer = 1.8;
    }
    if (this.mods.dashEmpathyRadius > 0) {
      for (const e of this.enemies) {
        if (Math.hypot(e.x - this.player.x, e.y - this.player.y) <= this.mods.dashEmpathyRadius + e.r) {
          this.applyEmpathyTag(e, 5.5, 0);
        }
      }
    }
    this.player.jumpZ = 0;
    // Strictly cap dash invulnerability at <= 82% of Dash CD so permanent invincibility is impossible!
    const maxDashInvuln = Math.min(
      this.dashCooldown * 0.82,
      this.player.dashTimer + 0.05 + this.mods.dashIFrameBonus * 0.65
    );
    this.player.invulnTimer = Math.max(this.player.invulnTimer, maxDashInvuln);
    this.player.coyoteTimer = 0;
    this.dashCount++;

    const originX = this.player.x;
    const originY = this.player.y;

    let dx = this.getMoveInput().x;
    let dy = this.getMoveInput().y;
    if (Math.hypot(dx, dy) < 0.1) {
      dx = Math.cos(this.player.aimAngle);
      dy = Math.sin(this.player.aimAngle);
    }
    const len = Math.hypot(dx, dy) || 1;
    const spd = 1060;
    this.player.vx = (dx / len) * spd;
    this.player.vy = (dy / len) * spd;

    audio.sfxDash();
    hapticPulse('dash');
    this.dashGhostTick = 0.036;
    this.dashGhosts.push({
      x: originX,
      y: originY,
      yaw: Math.atan2(dx / len, dy / len),
      life: 0.28,
      maxLife: 0.28,
      color: this.phase === 'breakthrough' ? '#ffd54f' : this.freq === 'hyperspace' ? '#ff2a9d' : '#00e5ff',
    });
    if (this.dashGhosts.length > 6) {
      this.dashGhosts.splice(0, this.dashGhosts.length - 6);
    }
    this.spawnParticles(
      originX,
      originY,
      this.phase === 'breakthrough' ? '#ffd500' : this.phase === 'crossing' ? '#c6ff00' : '#00e5ff',
      10,
      'spark'
    );

    // Machine Elf Blessing (Singing Cube): drops a humming neon cube at origin that detonates in 0.52s!
    if (this.mods.elfCubeDamage > 0) {
      this.singingCubes.push({
        x: originX,
        y: originY,
        timer: 0.52,
        dmg: this.mods.elfCubeDamage * this.getDamageScale(),
      });
      this.particles.push({
        x: originX,
        y: originY,
        vx: 0,
        vy: 0,
        r: 34,
        color: '#ffd447',
        life: 0.52,
        maxLife: 0.52,
        shape: 'ring',
      });
    }

    // Always spawn sleek departure ring on every dash; add golden outer shimmer on DMT/Breakthrough!
    this.particles.push({
      x: originX,
      y: originY,
      vx: 0,
      vy: 0,
      r: 44,
      color: this.phase === 'breakthrough' ? '#ff168a' : '#00e5ff',
      life: 0.28,
      maxLife: 0.28,
      shape: 'ring',
    });
    if (blinkBoost) {
      this.particles.push({
        x: originX,
        y: originY,
        vx: 0,
        vy: 0,
        r: 62,
        color: '#ffd54f',
        life: 0.24,
        maxLife: 0.24,
        shape: 'ring',
      });
    }

    // Dash Reaction (Lucid Dream): Out-of-Body Crystal Decoy pulse at origin that slows foes!
    if (this.mods.dashOriginDecoyDamage > 0) {
      const decoyR = 145;
      this.particles.push({
        x: originX,
        y: originY,
        vx: 0,
        vy: 0,
        r: decoyR,
        color: '#6cf2ff',
        life: 0.36,
        maxLife: 0.36,
        shape: 'ring',
      });
      this.spawnParticles(originX, originY, '#6cf2ff', 14, 'spark');
      for (const e of this.enemies) {
        if (Math.hypot(e.x - originX, e.y - originY) <= decoyR + e.r) {
          e.slowTimer = Math.max(e.slowTimer, 2.4);
          this.damageEnemy(e, this.mods.dashOriginDecoyDamage * this.getDamageScale(), false, true);
        }
      }
      this.spawnCallout('DECOY PULSE!', originX, originY - 32, '#6cf2ff', '#0b0b10', '#ffffff', 0.82);
    }

    // Setting Relic (Incense Smoke): curling violet smoke cloud briefly disrupts enemy aim!
    if (this.mods.hasIncenseSmoke) {
      this.spawnParticles(originX, originY, '#d9a7ff', 12, 'dot');
      for (const e of this.enemies) {
        if (Math.hypot(e.x - originX, e.y - originY) <= 210 + e.r) {
          e.aiTimer = Math.max(e.aiTimer, 0.75);
          e.slowTimer = Math.max(e.slowTimer, 1.0);
        }
      }
    }

    // Set Relic (Deja Vu): every 3rd Dash fires a free phantom Cast shot from origin!
    if (this.mods.hasDejaVu && this.dashCount % 3 === 0 && this.enemies.length > 0) {
      let nearest = this.enemies[0];
      let bestD = Infinity;
      for (const e of this.enemies) {
        const d = Math.hypot(e.x - originX, e.y - originY);
        if (d < bestD) {
          bestD = d;
          nearest = e;
        }
      }
      const a = Math.atan2(nearest.y - originY, nearest.x - originX);
      this.bullets.push({
        x: originX,
        y: originY,
        vx: Math.cos(a) * 1450,
        vy: Math.sin(a) * 1450,
        r: 7.5,
        fromPlayer: true,
        freq: 'hyperspace',
        isPrismRay: true,
        pierceLeft: this.mods.castPierce,
        dmg: 30 * this.mods.castDamageMult * this.getDamageScale(),
        life: 1.0,
        hitIds: new Set(),
        hitMirrors: new Set(),
        trail: [],
      });
      this.spawnCallout('DEJA VU SHOT!', originX, originY - 44, '#b388ff', '#0b0b10', '#ffffff', 0.82);
    }
  }

  public triggerEgoDeath(forceFree = false): void {
    if (this.paused || !this.player || this.player.fallingTimer > 0) return;
    if (!forceFree && !this.mods.egoDeathUnlocked) {
      this.spawnCallout(
        `SEAL 2ND DMT TO UNLOCK EGO DEATH`,
        this.player.x,
        this.player.y - 44,
        '#140729',
        '#ffd54f',
        '#0b0b10',
        0.82
      );
      return;
    }
    if (!forceFree && this.threshold < 99.5) {
      this.spawnCallout(
        `THRESHOLD ${Math.floor(this.threshold)}% / 100%`,
        this.player.x,
        this.player.y - 44,
        '#140729',
        '#00e5ff',
        '#0b0b10',
        0.82
      );
      return;
    }

    const p = this.player;
    const radius = this.mods.egoRadius;
    const rawDmg = this.mods.egoDamage * this.getDamageScale();

    // Launch expanding 3D + 2D Ego Death shockwave & leave cosmic burn decal!
    this.egoWave = {
      x: p.x,
      y: p.y,
      r: 28,
      maxR: radius,
      t: 0,
    };
    this.addDecal(p.x, p.y, Math.min(82, radius * 0.34), 'ego');
    this.flipAnim = 0.001;
    this.flipDir *= -1;
    this.hitStop = 0.062;
    this.shakeMag = Math.max(this.shakeMag, 20);
    p.invulnTimer = Math.max(p.invulnTimer, 0.75);

    audio.sfxEgoDeath();
    hapticPulse('ego');
    this.triggerFlash(p.x, p.y, '#ff168a', 1.6);

    this.spawnCallout(
      this.mods.fullDissolution ? 'FULL DISSOLUTION!!' : 'EGO DEATH!!',
      p.x,
      p.y - 54,
      '#ff168a',
      '#ffd500',
      '#0b0b10',
      this.mods.fullDissolution ? 1.44 : 1.32
    );
    this.spawnParticles(p.x, p.y, '#ffd500', 24, 'spark');
    this.spawnParticles(p.x, p.y, '#ff168a', 18, 'splat');

    // Full Dissolution (3 DMT seals!): unleash 10 radial geometric prism beams!
    if (this.mods.fullDissolution) {
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2 + this.time;
        this.bullets.push({
          x: p.x + Math.cos(a) * 26,
          y: p.y + Math.sin(a) * 26,
          vx: Math.cos(a) * 980,
          vy: Math.sin(a) * 980,
          r: 9,
          fromPlayer: true,
          freq: 'hyperspace',
          isPrismRay: true,
          pierceLeft: 3,
          dmg: 38 * this.getDamageScale(),
          life: 0.9,
          hitIds: new Set(),
          hitMirrors: new Set(),
          trail: [],
        });
      }
      this.castCharges = this.maxCastCharges;
    }

    // Damage & knock back all enemies in shockwave radius (capped vs Boss so it can't one-shot!)
    let hitCount = 0;
    for (const e of this.enemies) {
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist <= radius + e.r) {
        hitCount++;
        const kb = e.kind === 'boss' ? 95 : 440;
        e.vx += (dx / dist) * kb;
        e.vy += (dy / dist) * kb;
        const appliedDmg =
          e.kind === 'boss' ? Math.min(rawDmg, Math.round(e.maxHp * 0.12)) : rawDmg;
        this.damageEnemy(e, appliedDmg, true, false, false, false, 0.12);
      }
      if (this.mods.egoSlowDuration > 0 && e.hp > 0) {
        e.slowTimer = Math.max(e.slowTimer, this.mods.egoSlowDuration);
      }
    }

    // Detonate any Resonant Canisters caught in Ego Death shockwave!
    for (const can of this.stage.canisters) {
      if (!can.detonated && Math.hypot(can.x - p.x, can.y - p.y) <= radius + can.r) {
        this.triggerCanister(can);
      }
    }

    // Vaporize all enemy projectiles in wide shockwave radius!
    const bulletClearR = radius * 1.4;
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      if (!b.fromPlayer && Math.hypot(b.x - p.x, b.y - p.y) <= bulletClearR) {
        this.spawnParticles(b.x, b.y, '#ffd500', 4, 'spark');
        this.bullets.splice(i, 1);
      }
    }

    // Heal if Ego Mending / Full Dissolution is active
    if (this.mods.egoHeal > 0) {
      this.healPlayer(this.mods.egoHeal);
    }

    // Machine Elf Blessing (Inside-Out Grin): Ego Death refunds +1 Cast charge per 2 foes hit!
    if (this.mods.elfHyperDarts > 0 && hitCount >= 2 && this.castCharges < this.maxCastCharges) {
      const gained = Math.floor(hitCount / 2);
      this.castCharges = Math.min(this.maxCastCharges, this.castCharges + gained);
    }

    this.egoDeathsChamber++;
    this.egoDeathsTotal++;
    this.bumpSync(0.8);

    // Reset Threshold back to 0% (or refund % if Full Dissolution & 3+ foes hit!)
    const refund = !forceFree && hitCount >= 3 ? this.mods.egoRefundPct : 0;
    this.threshold = Math.max(0, Math.min(70, refund));
    this.egoHoldGrace = 0;
    this.egoReadyAnnounced = false;
    this.lastSurgeTime = this.time - 1;
    this.syncThresholdPhase(false, true);

    if (refund > 0) {
      this.spawnCallout(
        `+${Math.round(refund)}% DISSOLUTION REFUND`,
        p.x + 20,
        p.y - 86,
        '#c6ff00',
        '#0b0b10',
        '#ffffff',
        0.88
      );
    }
    this.emitHud();
  }

  private addThreshold(rawAmount: number): void {
    const zoneBonus = this.isPlayerInActiveZone() ? 1.15 : 1.0;
    const doseGainMult = this.dosePhase === 'comeup' ? 1.2 : this.dosePhase === 'peak' ? 1.12 : 1.0;
    const gain = rawAmount * this.mods.thresholdGainMult * zoneBonus * doseGainMult;
    const cap = this.mods.thresholdCap;
    this.threshold = Math.min(cap, this.threshold + gain);
    this.lastSurgeTime = this.time;

    if (this.threshold >= 99.5 && this.mods.egoDeathUnlocked) {
      this.threshold = 100;
      this.egoHoldGrace = EGO_HOLD_MAX;
      if (!this.egoReadyAnnounced) {
        this.egoReadyAnnounced = true;
        audio.sfxParry();
        this.shakeMag = Math.max(this.shakeMag, 8);
        this.spawnCallout(
          this.mods.fullDissolution ? 'DISSOLUTION READY!!' : 'EGO DEATH READY!!',
          this.player.x,
          this.player.y - 54,
          '#ffd500',
          '#0b0b10',
          '#ffffff',
          1.12
        );
      }
    }
    this.syncThresholdPhase(true, false);
  }

  private updateThresholdDecay(dt: number): void {
    if (this.threshold <= 0) return;

    if (this.egoHoldGrace > 0) {
      this.egoHoldGrace = Math.max(0, this.egoHoldGrace - dt);
      return;
    }

    const idleDuration = this.time - this.lastSurgeTime;
    const baseRate = idleDuration > 0.9 ? 6.5 : 1.8;
    const doseDecayMult = this.dosePhase === 'peak' ? 0.72 : 1.0;
    const graceDecayMult = this.postClearGraceTimer > 0 ? 0.35 : 1.0;
    const decay = baseRate * this.mods.thresholdDecayMult * doseDecayMult * graceDecayMult * dt;
    this.threshold = Math.max(0, this.threshold - decay);
    if (this.threshold < 96) {
      this.egoReadyAnnounced = false;
    }
    this.syncThresholdPhase(false, false);
  }

  private syncThresholdPhase(rising: boolean, silentReset: boolean): void {
    const oldPhase = this.phase;
    let nextPhase: ThresholdPhase = oldPhase;

    if (silentReset) {
      nextPhase =
        this.threshold >= 75
          ? 'breakthrough'
          : this.threshold >= 35
          ? 'crossing'
          : 'baseline';
    } else if (rising) {
      if (this.threshold >= 75) nextPhase = 'breakthrough';
      else if (this.threshold >= 35) nextPhase = 'crossing';
    } else {
      if (oldPhase === 'breakthrough' && this.threshold < 72.5) {
        nextPhase = this.threshold < 32.5 ? 'baseline' : 'crossing';
      } else if (oldPhase === 'crossing' && this.threshold < 32.5) {
        nextPhase = 'baseline';
      }
    }

    if (nextPhase === oldPhase) return;
    this.phase = nextPhase;

    const targetFreq: Frequency = nextPhase === 'breakthrough' ? 'hyperspace' : 'lucid';
    if (targetFreq !== this.freq) {
      this.prevFreq = this.freq;
      this.freq = targetFreq;
      audio.setFrequency(this.freq);
      if (!silentReset) {
        this.flipAnim = 0.001;
        this.flipDir *= -1;
        if (nextPhase === 'breakthrough') {
          audio.sfxPhaseFlip('hyperspace');
        }
      }
    }

    if (silentReset) return;

    const spawnElfDarts = (count: number) => {
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + this.time * 1.3;
        this.bullets.push({
          x: this.player.x + Math.cos(a) * 20,
          y: this.player.y + Math.sin(a) * 20,
          vx: Math.cos(a) * 430,
          vy: Math.sin(a) * 430,
          r: 7.5,
          fromPlayer: true,
          freq: 'hyperspace',
          isHoming: true,
          isPrismRay: true,
          dmg: 22 * this.getDamageScale(),
          life: 1.75,
          hitIds: new Set(),
          hitMirrors: new Set(),
          trail: [],
        });
      }
    };

    if (nextPhase === 'breakthrough') {
      this.shakeMag = Math.max(this.shakeMag, 10);
      this.spawnCallout(
        'BREAKTHROUGH!!',
        this.player.x,
        this.player.y - 52,
        '#ff168a',
        '#ffd500',
        '#0b0b10',
        1.18
      );
      const totalShards = this.mods.breakthroughShards + this.mods.elfHyperDarts;
      if (totalShards > 0) {
        spawnElfDarts(totalShards);
      }
    } else if (nextPhase === 'crossing' && oldPhase === 'baseline') {
      this.spawnCallout(
        'THRESHOLD!!',
        this.player.x,
        this.player.y - 46,
        '#c6ff00',
        '#0b0b10',
        '#ffffff',
        1.0
      );
      if (this.mods.elfHyperDarts > 0) {
        spawnElfDarts(this.mods.elfHyperDarts);
      }
    } else if (nextPhase === 'crossing' && oldPhase === 'breakthrough') {
      this.spawnCallout(
        'COOLED · THRESHOLD',
        this.player.x,
        this.player.y - 46,
        '#00e5ff',
        '#0b0b10',
        '#ffffff',
        0.88
      );
    }
  }

  private isClockBeatWindow(): boolean {
    if (!this.mods.hasTickingClock) return false;
    const mod = this.clockPhase % 2.0;
    return mod <= 0.28 || mod >= 1.72;
  }

  private getDamageScale(): number {
    const syncScale = 1 + (this.syncMult - 1) * this.mods.syncDamageScale;
    const phaseScale =
      this.phase === 'breakthrough' ? 1.55 : this.phase === 'crossing' ? 1.18 : 1.0;
    const lowHpScale =
      this.mods.hasWhiteKnuckling && this.player && this.player.hp <= this.player.maxHp * 0.45
        ? 1.35
        : 1.0;
    return syncScale * phaseScale * lowHpScale;
  }

  private bumpSync(amount: number): void {
    this.syncMult = Math.min(5.0, +(this.syncMult + amount).toFixed(2));
    this.syncDecayTimer = 4.5;
  }

  private isPlayerInActiveZone(): boolean {
    if (!this.stage || !this.player) return false;
    return this.stage.zones.some(
      (z) => Math.hypot(this.player.x - z.x, this.player.y - z.y) <= z.r
    );
  }

  private queuePendingSpawn(
    kind: EnemyKind,
    x: number,
    y: number,
    freq: Frequency,
    hpOverride?: number,
    duration = 1.05,
    isElite = false
  ): void {
    const solidPt = isPointSupported(this.stage, x, y, 'lucid', 0)
      ? { x, y }
      : findNearestSolidPoint(this.stage, x, y);
    this.pendingSpawns.push({
      kind,
      x: solidPt.x,
      y: solidPt.y,
      freq,
      hpOverride,
      isElite,
      timer: 0,
      duration,
    });
  }

  private spawnWave(waveIdx: number): void {
    const L = this.loopIndex;
    const isCh2 = this.chapterIndex === 2;
    const loopBossHpMult = 1 + (L - 1) * 0.65 + Math.pow(L - 1, 1.45) * 0.25;

    if (this.chamberMode === 'boss' || this.chamberMode === 'miniboss') {
      const isFinalBoss = this.chamberMode === 'boss';
      const baseBossHp = isCh2
        ? isFinalBoss
          ? 22000
          : 13500
        : isFinalBoss
          ? 14000
          : 7800;
      const bossHp = Math.round(baseBossHp * loopBossHpMult);
      this.queuePendingSpawn(
        'boss',
        this.stage.worldW * 0.5,
        this.stage.worldH * 0.45,
        isFinalBoss ? 'lucid' : 'hyperspace',
        bossHp,
        1.25,
        false
      );
      if (isCh2) {
        this.queuePendingSpawn('warden', this.stage.worldW * 0.36, this.stage.worldH * 0.45, 'lucid', undefined, 1.15, true);
        this.queuePendingSpawn('lotus', this.stage.worldW * 0.64, this.stage.worldH * 0.45, 'hyperspace', undefined, 1.15, L >= 2);
        if (isFinalBoss) {
          this.queuePendingSpawn('lotus', this.stage.worldW * 0.5, this.stage.worldH * 0.34, 'lucid', undefined, 1.2, true);
        }
      } else {
        this.queuePendingSpawn('sentinel', this.stage.worldW * 0.36, this.stage.worldH * 0.45, 'lucid', undefined, 1.15, true);
        this.queuePendingSpawn('mortar', this.stage.worldW * 0.64, this.stage.worldH * 0.45, 'hyperspace', undefined, 1.15, L >= 2);
        if (isFinalBoss) {
          this.queuePendingSpawn('stalker', this.stage.worldW * 0.5, this.stage.worldH * 0.34, 'hyperspace', undefined, 1.2, true);
        }
      }
      if (L >= 3) {
        this.queuePendingSpawn('jester', this.stage.worldW * 0.5, this.stage.worldH * 0.62, 'hyperspace', undefined, 1.3, true);
      }
      return;
    }

    const loopExtraFoes = Math.min(4, Math.floor((L - 1) * 1.1));
    const baseCount = Math.min(13, 5 + Math.floor(this.chamberIndex * 0.7) + waveIdx + loopExtraFoes);
    const pool: EnemyKind[] = isCh2
      ? this.chamberIndex <= 2
        ? ['lotus', 'warden', 'stalker', 'sentinel', 'mortar']
        : ['lotus', 'warden', 'jester', 'sentinel', 'mortar', 'stalker']
      : L >= 2
        ? ['sentinel', 'mortar', 'stalker', 'jester', 'hound', 'weaver', 'acolyte', 'lotus', 'warden']
        : this.chamberIndex === 0
          ? waveIdx === 0
            ? ['hound', 'weaver', 'sentinel', 'hound', 'acolyte']
            : ['hound', 'mortar', 'stalker', 'sentinel', 'weaver']
          : this.chamberIndex <= 2
            ? ['hound', 'sentinel', 'mortar', 'stalker', 'weaver', 'acolyte']
            : ['sentinel', 'mortar', 'stalker', 'jester', 'hound', 'acolyte'];

    // Spawn 1-2 Armored Elites per wave (+ extra Elites on higher Loops or Elite Trace Vault routes!)
    const baseElites =
      !isCh2 && this.chamberIndex === 0 && waveIdx === 0 && L === 1
        ? 0
        : this.chamberIndex >= 3 || waveIdx >= 1 || isCh2
          ? 2
          : 1;
    const eliteSlots = Math.min(baseCount, baseElites + Math.min(3, L - 1) + this.bonusElitesChamber);

    for (let i = 0; i < baseCount; i++) {
      const sp = this.stage.enemySpawns[(i + waveIdx * 2) % this.stage.enemySpawns.length];
      const jitterX = ((i * 37) % 52) - 26;
      const jitterY = ((i * 53) % 52) - 26;
      const kind = pool[(i + waveIdx) % pool.length];
      const freq: Frequency =
        sp.preferredFreq ??
        (kind === 'jester' || kind === 'stalker' ? 'hyperspace' : i % 2 === 0 ? 'lucid' : 'hyperspace');
      const isElite = i < eliteSlots;
      this.queuePendingSpawn(
        kind,
        sp.x + jitterX,
        sp.y + jitterY,
        freq,
        undefined,
        0.95 + (i % 3) * 0.14,
        isElite
      );
    }
  }

  private spawnEnemyAt(
    kind: EnemyKind,
    x: number,
    y: number,
    freq: Frequency,
    hpOverride?: number,
    isElite = false
  ): void {
    const L = this.loopIndex;
    const isCh2 = this.chapterIndex === 2;
    const chapterHpMult = isCh2 ? 1.85 : 1.0;
    const loopHpMult = 1 + (L - 1) * 0.52 + Math.pow(L - 1, 1.45) * 0.18;
    const loopArmorMult = 1 + (L - 1) * 0.38;
    const depthMult = (1 + this.chamberIndex * 0.16) * chapterHpMult * loopHpMult;
    const stats: Record<Exclude<EnemyKind, 'boss'>, { r: number; hp: number }> = {
      hound: { r: 17, hp: Math.round(205 * depthMult) },
      weaver: { r: 19, hp: Math.round(245 * depthMult) },
      acolyte: { r: 18, hp: Math.round(285 * depthMult) },
      jester: { r: 21, hp: Math.round(330 * depthMult) },
      sentinel: { r: 20, hp: Math.round(270 * depthMult) },
      mortar: { r: 22, hp: Math.round(310 * depthMult) },
      stalker: { r: 16, hp: Math.round(225 * depthMult) },
      lotus: { r: 21, hp: Math.round(340 * depthMult) },
      warden: { r: 22, hp: Math.round(410 * depthMult) },
    };
    const st =
      kind === 'boss'
        ? { r: 46, hp: hpOverride ?? (isCh2 ? 22000 : 14000) }
        : stats[kind];
    const eliteMult = isElite && kind !== 'boss' ? 1.38 : 1.0;
    const finalHp = hpOverride ?? Math.round(st.hp * eliteMult);
    const maxArmor =
      isElite && kind !== 'boss'
        ? Math.round(
            (155 + this.chamberIndex * 24) *
              chapterHpMult *
              loopArmorMult *
              (kind === 'sentinel' || kind === 'jester' || kind === 'warden' ? 1.2 : 1.0)
          )
        : 0;
    const bossVariant: BossVariant | undefined =
      kind === 'boss'
        ? isCh2
          ? this.chamberMode === 'miniboss'
            ? 'ch2_miniboss'
            : 'ch2_boss'
          : this.chamberMode === 'miniboss'
            ? 'ch1_miniboss'
            : 'ch1_boss'
        : undefined;
    const solidPt = isPointSupported(this.stage, x, y, 'lucid', 0)
      ? { x, y }
      : findNearestSolidPoint(this.stage, x, y);

    this.enemies.push({
      id: this.nextEnemyId++,
      kind,
      x: solidPt.x,
      y: solidPt.y,
      vx: 0,
      vy: 0,
      r: isElite && kind !== 'boss' ? Math.round(st.r * 1.14) : st.r,
      hp: finalHp,
      displayHp: finalHp,
      maxHp: finalHp,
      armor: maxArmor,
      maxArmor,
      isElite: isElite && kind !== 'boss',
      staggerTimer: 0,
      flinchTimer: 0,
      slowTimer: 0,
      empathyTimer: 0,
      phaseInvulnTimer: 0,
      freq,
      tags: 0,
      hitFlash: 0,
      telegraph: 0,
      telegraphAngle: 0,
      phase: Math.random() * Math.PI * 2,
      aiTimer: 0.95 + Math.random() * 1.1,
      dashVx: 0,
      dashVy: 0,
      dashTime: 0,
      laserPhase: kind === 'sentinel' ? 'idle' : undefined,
      laserTimer: 0,
      laserAngle: 0,
      bossStage: kind === 'boss' ? 1 : undefined,
      isMiniboss: kind === 'boss' && this.chamberMode === 'miniboss',
      bossVariant,
    });
    this.spawnParticles(solidPt.x, solidPt.y, isElite ? '#ffd500' : kind === 'boss' ? '#ffd500' : '#00f0ff', 10, 'spark');
  }

  private spawnBoonRelicNearPlayer(kind: 'boon' | 'fountain' | 'traces'): void {
    if (!this.stage || !this.player) return;
    const targetX = this.player.x + 125;
    const targetY = this.player.y - 24;
    const pt = findNearestSolidPoint(this.stage, targetX, targetY);
    this.rewardRelic =
      kind === 'fountain'
        ? {
            x: pt.x,
            y: pt.y,
            label: '♥ CLINICAL FOUNTAIN',
            sublabel: 'WALK NEAR TO RESTORE & CONSULT LOG',
            accent: '#34f5a8',
            kind: 'fountain',
          }
        : {
            x: pt.x,
            y: pt.y,
            label: this.chamberMode === 'miniboss' ? '✦ SENTINEL BOON RELIC' : '✦ PATRON BOON RELIC',
            sublabel: 'WALK NEAR TO DRAFT UPGRADE',
            accent: this.chamberMode === 'miniboss' ? '#ffd500' : '#c6ff00',
            kind: 'boon',
          };
    this.spawnParticles(pt.x, pt.y, this.rewardRelic.accent, 18, 'spark');
    audio.sfxPrismSplit();
  }

  private spawnClearRelicAndChainPortal(): void {
    this.spawnBoonRelicNearPlayer('boon');
    this.postClearGraceTimer = 4.5;
    this.portalTriggered = false;
    if (!this.stage || !this.player) return;
    const info = this.callbacks.onChamberReadyForRelic?.();
    if (!info || !info.canChain) return;
    let pt = findNearestSolidPoint(this.stage, this.player.x - 140, this.player.y - 24);
    if (this.rewardRelic && Math.hypot(pt.x - this.rewardRelic.x, pt.y - this.rewardRelic.y) < 110) {
      pt = findNearestSolidPoint(this.stage, this.player.x, this.player.y + 145);
    }
    this.exitPortals = this.exitPortals.filter((ep) => ep.id !== 'portal_chain_breath');
    this.exitPortals.push({
      id: 'portal_chain_breath',
      x: pt.x,
      y: pt.y,
      label: `⚡ HOLD BREATH · CHAIN ×${info.nextChain}`,
      sublabel: `SKIP REST → ${info.nextRoomTitle} (+${info.nextChain * 16}% PURITY)`,
      accent: '#ff2a9d',
      charge: 0,
    });
    this.spawnParticles(pt.x, pt.y, '#ff2a9d', 16, 'spark');
  }

  private updatePendingSpawns(dt: number): void {
    for (let i = this.pendingSpawns.length - 1; i >= 0; i--) {
      const sp = this.pendingSpawns[i];
      sp.timer += dt;
      if (sp.timer >= sp.duration) {
        this.spawnEnemyAt(sp.kind, sp.x, sp.y, sp.freq, sp.hpOverride, !!sp.isElite);
        this.pendingSpawns.splice(i, 1);
      }
    }
  }

  private updateRelicAndPortals(rawDt: number): void {
    const p = this.player;
    if (!p) return;

    // 1. Check physical Boon Relic / Healing Fountain claim!
    if (this.rewardRelic) {
      const dist = Math.hypot(p.x - this.rewardRelic.x, p.y - this.rewardRelic.y);
      if (dist <= 58) {
        const claimed = this.rewardRelic;
        this.rewardRelic = null;
        this.exitPortals = this.exitPortals.filter((ep) => ep.id !== 'portal_chain_breath');
        audio.sfxPrismSplit();
        this.spawnParticles(claimed.x, claimed.y, claimed.accent, 22, 'spark');
        this.callbacks.onRelicClaimed({
          tracesEarned: this.tracesEarnedChamber,
          egoDeaths: this.egoDeathsChamber,
          kind: claimed.kind,
        });
      }
    }

    // 2. Check walk-through 3D Exit Gate Portals!
    if (!this.portalTriggered && this.exitPortals.length > 0) {
      for (const ep of this.exitPortals) {
        const dist = Math.hypot(p.x - ep.x, p.y - ep.y);
        if (dist <= 62) {
          const chargeRate = ep.id === 'portal_chain_breath' ? 3.4 : 2.6;
          ep.charge = Math.min(1, ep.charge + rawDt * chargeRate);
          if (ep.charge >= 1) {
            this.portalTriggered = true;
            if (ep.id === 'portal_chain_breath') {
              this.rewardRelic = null;
            }
            audio.sfxPhaseFlip('hyperspace');
            this.spawnParticles(ep.x, ep.y, ep.accent, 24, 'spark');
            this.callbacks.onPortalEntered(ep.id);
            break;
          }
        } else {
          ep.charge = Math.max(0, ep.charge - rawDt * 3.0);
        }
      }
    }
  }

  private update(rawDt: number): void {
    if (this.hitStop > 0) {
      this.hitStop -= rawDt;
      this.updateShake(rawDt);
      return;
    }

    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - rawDt);
    }
    if (this.actionFlash) {
      this.actionFlash.strength -= rawDt * 4.5;
      if (this.actionFlash.strength <= 0) {
        this.actionFlash = null;
      }
    }
    if (this.playerHurtFlash > 0) {
      this.playerHurtFlash = Math.max(0, this.playerHurtFlash - rawDt * 4.2);
    }
    for (let i = this.dashGhosts.length - 1; i >= 0; i--) {
      this.dashGhosts[i].life -= rawDt;
      if (this.dashGhosts[i].life <= 0) this.dashGhosts.splice(i, 1);
    }
    for (let i = this.dmgNumbers.length - 1; i >= 0; i--) {
      this.dmgNumbers[i].life -= rawDt;
      if (this.dmgNumbers[i].life <= 0) this.dmgNumbers.splice(i, 1);
    }
    const slowScale = this.slowMoTimer > 0 ? 0.32 : 1.0;
    audio.setSlowMo(this.slowMoTimer > 0 ? 0.75 : 0);

    const dt = rawDt * slowScale;
    this.time += dt;

    // Timed Surge Vault countdown (stops once chamber is cleared!)
    if (this.vaultTimer !== null && this.initialWaveQueued && !this.chamberClearedFlag) {
      this.vaultTimer = Math.max(0, this.vaultTimer - rawDt);
    }

    // Resonant Canister fuse chain-reactions
    for (const can of this.stage.canisters) {
      if (!can.detonated && can.fuseTimer > 0) {
        can.fuseTimer -= rawDt;
        if (can.fuseTimer <= 0) {
          this.triggerCanister(can);
        }
      }
    }

    // Sandbox test canister respawns
    for (let i = this.sandboxCanisterRespawns.length - 1; i >= 0; i--) {
      const resp = this.sandboxCanisterRespawns[i];
      resp.timer -= rawDt;
      if (resp.timer <= 0) {
        const can = this.stage.canisters.find((c) => c.id === resp.id);
        if (can) {
          can.detonated = false;
          can.fuseTimer = 0;
          this.spawnParticles(can.x, can.y, can.kind === 'cryo' ? '#00e5ff' : '#ff6b2b', 10, 'spark');
        }
        this.sandboxCanisterRespawns.splice(i, 1);
      }
    }

    // Phase transition flash animation
    if (this.flipAnim > 0) {
      this.flipAnim += rawDt * 2.8;
      if (this.flipAnim >= 1) this.flipAnim = 0;
    }
    if (this.dashDrTimer > 0) this.dashDrTimer = Math.max(0, this.dashDrTimer - rawDt);
    if (this.linkedKillRefundCd > 0) this.linkedKillRefundCd = Math.max(0, this.linkedKillRefundCd - rawDt);

    // Expanding 3D + 2D Ego Death shockwave animation
    if (this.egoWave) {
      this.egoWave.t += rawDt * 1.65;
      const ease = 1 - Math.pow(1 - Math.min(1, this.egoWave.t), 3);
      this.egoWave.r = 24 + (this.egoWave.maxR - 24) * ease;
      if (this.egoWave.t >= 1) {
        this.egoWave = null;
      }
    }

    // Continuous Threshold Surge cooldown decay
    if (this.postClearGraceTimer > 0) {
      this.postClearGraceTimer = Math.max(0, this.postClearGraceTimer - rawDt);
    }
    this.updateThresholdDecay(dt);

    // Sync multiplier decay (floored at 1.0 + breathChain * 0.4 while holding breath)
    const syncFloor = this.breathChain > 0 ? Math.min(5.0, 1.0 + this.breathChain * 0.4) : 1.0;
    if (this.syncDecayTimer > 0) {
      this.syncDecayTimer -= rawDt;
    } else if (this.syncMult > syncFloor) {
      this.syncMult = Math.max(syncFloor, this.syncMult - rawDt * 0.42);
    }
    if (this.syncMult < syncFloor) {
      this.syncMult = syncFloor;
    }
    if (this.isPlayerInActiveZone()) {
      this.syncMult = Math.min(5.0, this.syncMult + dt * 0.14);
      this.syncDecayTimer = Math.max(this.syncDecayTimer, 1.0);
    }

    this.updatePlayer(dt);
    this.updatePendingSpawns(dt);
    this.updateEnemies(dt);
    this.updateHazardsAndLasers(dt);
    // Machine Elf Singing Cubes: pulse then pop for AoE damage + slow!
    for (let i = this.singingCubes.length - 1; i >= 0; i--) {
      const c = this.singingCubes[i];
      c.timer -= dt;
      if (Math.random() < dt * 16) {
        this.particles.push({
          x: c.x + (Math.random() - 0.5) * 20,
          y: c.y + (Math.random() - 0.5) * 20,
          vx: 0,
          vy: -30,
          r: 7,
          color: Math.random() < 0.5 ? '#ff33b8' : '#ffd447',
          life: 0.24,
          maxLife: 0.24,
          shape: 'dot',
        });
      }
      if (c.timer <= 0) {
        const blastR = 155;
        audio.sfxPrismSplit();
        this.shakeMag = Math.max(this.shakeMag, 6.5);
        this.particles.push({
          x: c.x,
          y: c.y,
          vx: 0,
          vy: 0,
          r: blastR,
          color: '#ff33b8',
          life: 0.34,
          maxLife: 0.34,
          shape: 'ring',
        });
        this.spawnParticles(c.x, c.y, '#ffd447', 14, 'spark');
        for (const e of this.enemies) {
          if (Math.hypot(e.x - c.x, e.y - c.y) <= blastR + e.r) {
            e.slowTimer = Math.max(e.slowTimer, 2.0);
            this.damageEnemy(e, c.dmg, false, true);
          }
        }
        this.spawnCallout('SINGING CUBE!!', c.x, c.y - 30, '#ffd447', '#0b0b10', '#ffffff', 0.84);
        this.singingCubes.splice(i, 1);
      }
    }
    this.updateBullets(dt);
    this.updateMirrorsAndBeams(dt);
    this.updateFallingUnits(dt);
    this.updateParticles(dt);
    this.updateCallouts(rawDt);
    this.updateShake(rawDt);
    this.updateRelicAndPortals(rawDt);

    // Hold-to-attack convenience
    if (this.mouseDownL) this.triggerSlash();
    if (this.mouseDownR) this.triggerCast();

    // Queue initial wave after a calm entrance breath!
    if (!this.initialWaveQueued && this.chamberMode !== 'sanctum') {
      this.waveDelayTimer -= rawDt;
      if (this.waveDelayTimer <= 0) {
        this.initialWaveQueued = true;
        this.waveDelayTimer = 1.1;
        this.spawnWave(0);
      }
    }

    // Clean up dead enemies & check wave / chamber clear (with Hades breathing room!)
    this.enemies = this.enemies.filter((e) => e.hp > 0);
    if (
      this.initialWaveQueued &&
      !this.chamberClearedFlag &&
      this.enemies.length === 0 &&
      this.pendingSpawns.length === 0
    ) {
      if (this.waveIndex + 1 < this.waveCount) {
        this.waveDelayTimer -= rawDt;
        if (this.waveDelayTimer <= 0) {
          this.waveIndex++;
          this.waveDelayTimer = 1.15;
          if (this.mods.waveClearHeal > 0) {
            this.healPlayer(this.mods.waveClearHeal);
          }
          this.spawnWave(this.waveIndex);
          this.spawnCallout(
            `WAVE ${this.waveIndex + 1} / ${this.waveCount}`,
            this.player.x,
            this.player.y - 64,
            '#00e5ff',
            '#0b0b10',
            '#ffffff',
            1.0
          );
        }
      } else if (this.falling.length === 0) {
        this.chamberClearedFlag = true;
        const loopTraceMult = 1 + (this.loopIndex - 1) * 0.35;
        const clearBonus =
          this.chamberMode === 'boss' ? 60 : this.chamberMode === 'miniboss' ? 35 : 16;
        this.tracesEarnedChamber += Math.round(clearBonus * this.mods.traceDropMult * loopTraceMult);

        if (this.vaultTimer !== null && this.vaultTimer > 0 && !this.vaultBonusClaimed) {
          this.vaultBonusClaimed = true;
          const vaultBonus = Math.round(85 * this.mods.traceDropMult * loopTraceMult);
          this.tracesEarnedChamber += vaultBonus;
          this.healPlayer(20);
          audio.sfxParry();
          hapticPulse('ego');
          this.spawnCallout(
            `VAULT CRACKED!! +${vaultBonus}◈`,
            this.player.x,
            this.player.y - 110,
            '#ffd500',
            '#0b0b10',
            '#ffffff',
            1.08
          );
        }

        // Shatter all leftover enemy bullets, hazards & lasers into celebration sparks!
        for (let i = this.bullets.length - 1; i >= 0; i--) {
          if (!this.bullets[i].fromPlayer) {
            this.spawnParticles(this.bullets[i].x, this.bullets[i].y, '#ffd500', 4, 'spark');
            this.bullets.splice(i, 1);
          }
        }
        this.hazards = [];
        this.lasers = [];
        this.bossLaserSeqs = [];
        this.slowMoTimer = 0.55;
        audio.setMusicMode('explore');
        audio.setIntensity(0.2);
        this.spawnCallout(
          this.chamberMode === 'boss' ? 'GUARDIAN SHATTERED!!' : 'CHAMBER CLEARED',
          this.player.x,
          this.player.y - 68,
          '#c6ff00',
          '#0b0b10',
          '#ffffff',
          1.15
        );
        this.clearPendingKind = this.chamberMode === 'boss' ? 'boss' : 'relic';
        this.clearBreathTimer = this.chamberMode === 'boss' ? 1.4 : 1.0;
      }
    }

    // Complete chamber clear breath -> spawn physical Boon Relic or trigger Victory!
    if (this.clearPendingKind) {
      this.clearBreathTimer -= rawDt;
      if (this.clearBreathTimer <= 0) {
        const kind = this.clearPendingKind;
        this.clearPendingKind = null;
        if (kind === 'boss') {
          this.callbacks.onBossDefeated({
            tracesEarned: this.tracesEarnedChamber,
            egoDeaths: this.egoDeathsChamber,
          });
        } else {
          this.spawnClearRelicAndChainPortal();
        }
      }
    }

    const phaseAudioBoost = this.phase === 'breakthrough' ? 0.35 : this.phase === 'crossing' ? 0.18 : 0;
    audio.setIntensity(Math.min(1, 0.32 + this.enemies.length * 0.08 + phaseAudioBoost));
    audio.setThreshold(this.paused ? 0 : this.threshold);

    this.hudEmitAccum += rawDt;
    if (this.hudEmitAccum >= 0.06) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private getMoveInput(): { x: number; y: number } {
    let x = this.touchMove.x;
    let y = this.touchMove.y;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
    const mag = Math.hypot(x, y);
    if (mag > 1) {
      x /= mag;
      y /= mag;
    }
    return this.renderer.screenDirToWorldDir(x, y);
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    if (this.slashCooldown > 0) this.slashCooldown -= dt;
    if (this.comboResetTimer > 0) {
      this.comboResetTimer -= dt;
      if (this.comboResetTimer <= 0 && p.slashTimer <= 0) {
        this.comboStep = 1;
        p.comboStep = 1;
      }
    }
    if (this.castCooldown > 0) this.castCooldown -= dt;
    if (this.castWindupTimer > 0) {
      this.castWindupTimer -= dt;
      if (this.castWindupTimer <= 0) {
        this.castWindupTimer = 0;
        this.fireCastShot();
      }
    }
    if (this.emptyCastWarnTimer > 0) this.emptyCastWarnTimer -= dt;
    if (this.dashCooldown > 0) this.dashCooldown -= dt;
    if (p.invulnTimer > 0) p.invulnTimer -= dt;
    if (p.hitFlash > 0) p.hitFlash -= dt;

    // Falling into abyss recovery
    if (p.fallingTimer > 0) {
      p.fallingTimer += dt;
      if (p.fallingTimer >= 0.55) {
        p.fallingTimer = 0;
        const safe = findNearestSolidPoint(this.stage, p.x, p.y);
        p.x = safe.x;
        p.y = safe.y;
        p.vx = 0;
        p.vy = 0;
        this.damagePlayer(14, 'VOID FALL');
      }
      return;
    }

    // Aim resolution (mouse world cursor OR nearest-enemy assist on touch)
    if (this.touchAimActive) {
      let best: InternalEnemy | null = null;
      if (this.mods.weapon.id === 'daggers' && this.enemies.length > 0) {
        const previewR = 54 + this.mods.slashArcBonus * 0.65;
        const minDist = Math.max(160, previewR + 76);
        const maxDist = Math.max(minDist + 130, 310);
        let bestInRing: InternalEnemy | null = null;
        let bestInRingD = Infinity;
        let bestOutside: InternalEnemy | null = null;
        let bestOutsideD = Infinity;
        let bestAny: InternalEnemy | null = null;
        let bestAnyD = Infinity;
        for (const e of this.enemies) {
          const d = Math.hypot(e.x - p.x, e.y - p.y);
          if (d < bestAnyD) {
            bestAnyD = d;
            bestAny = e;
          }
          if (d >= minDist - 24 && d <= maxDist + 90 && d < bestInRingD) {
            bestInRingD = d;
            bestInRing = e;
          }
          if (d >= minDist - 24 && d < bestOutsideD) {
            bestOutsideD = d;
            bestOutside = e;
          }
        }
        best = bestInRing ?? bestOutside ?? bestAny;
      } else {
        let bestD = Infinity;
        for (const e of this.enemies) {
          const d = Math.hypot(e.x - p.x, e.y - p.y);
          if (d < bestD) {
            bestD = d;
            best = e;
          }
        }
      }
      if (best) {
        this.aimWorld.x = best.x;
        this.aimWorld.y = best.y;
        p.aimAngle = Math.atan2(best.y - p.y, best.x - p.x);
      } else if (Math.hypot(this.touchMove.x, this.touchMove.y) > 0.15) {
        const wDir = this.renderer.screenDirToWorldDir(this.touchMove.x, this.touchMove.y);
        p.aimAngle = Math.atan2(wDir.y, wDir.x);
        this.aimWorld.x = p.x + Math.cos(p.aimAngle) * 140;
        this.aimWorld.y = p.y + Math.sin(p.aimAngle) * 140;
      }
    } else {
      const wpt = this.renderer.screenToWorld(this.pointerScreen.x, this.pointerScreen.y);
      this.aimWorld = wpt;
      p.aimAngle = Math.atan2(wpt.y - p.y, wpt.x - p.x);
    }

    // Set & Setting passive timers (Ticking Wall Clock, Letting Go Shield, Sandbox Cast regen)
    if (this.mods.hasTickingClock) {
      this.clockPhase += dt;
      const beatIdx = Math.floor(this.clockPhase / 2.0);
      if (beatIdx !== this.clockLastBeatIdx) {
        this.clockLastBeatIdx = beatIdx;
        audio.sfxUi(false);
        this.particles.push({
          x: p.x,
          y: p.y,
          vx: 0,
          vy: 0,
          r: 44,
          color: '#ffd447',
          life: 0.24,
          maxLife: 0.24,
          shape: 'ring',
        });
      }
    }
    if (this.lettingGoCooldown > 0) this.lettingGoCooldown = Math.max(0, this.lettingGoCooldown - dt);
    if (this.mods.hasLettingGo && !this.lettingGoShield && this.lettingGoCooldown <= 0) {
      const inp = this.getMoveInput();
      if (Math.hypot(inp.x, inp.y) < 0.08 && p.dashTimer <= 0) {
        this.stillTimer += dt;
        if (this.stillTimer >= 0.65) {
          this.lettingGoShield = true;
          this.stillTimer = 0;
          audio.sfxUi(true);
          this.particles.push({
            x: p.x,
            y: p.y,
            vx: 0,
            vy: 0,
            r: 50,
            color: '#00e5ff',
            life: 0.35,
            maxLife: 0.35,
            shape: 'ring',
          });
          this.spawnCallout('LETTING GO SHIELD', p.x, p.y - 44, '#00e5ff', '#0b0b10', '#ffffff', 0.85);
        }
      } else {
        this.stillTimer = 0;
      }
    } else if (!this.mods.hasLettingGo) {
      this.lettingGoShield = false;
      this.stillTimer = 0;
    }

    if (this.chamberMode === 'sandbox' && this.castCharges < this.maxCastCharges) {
      this.sandboxCastRegen += dt;
      if (this.sandboxCastRegen >= 1.15) {
        this.sandboxCastRegen = 0;
        this.castCharges = Math.min(this.maxCastCharges, this.castCharges + 1);
      }
    }

    // Movement vs Dash
    if (p.dashTimer > 0) {
      p.dashTimer = Math.max(0, p.dashTimer - dt);
      p.jumpZ = 0;

      this.dashGhostTick -= dt;
      if (this.dashGhostTick <= 0) {
        this.dashGhostTick = 0.036;
        this.dashGhosts.push({
          x: p.x,
          y: p.y,
          yaw: Math.atan2(Math.cos(p.aimAngle), Math.sin(p.aimAngle)),
          life: 0.28,
          maxLife: 0.28,
          color: this.phase === 'breakthrough' ? '#ffd54f' : this.freq === 'hyperspace' ? '#ff2a9d' : '#00e5ff',
        });
        if (this.dashGhosts.length > 6) {
          this.dashGhosts.splice(0, this.dashGhosts.length - 6);
        }
      }

      // Bug #5 & #6 fix: Dash Compound (Bloom) uses per-dash hitSet (not blocked by hitFlash!) & magenta embers
      if (this.mods.dashTrailDamage > 0) {
        this.particles.push({
          x: p.x + (Math.random() - 0.5) * 14,
          y: p.y + (Math.random() - 0.5) * 14,
          vx: 0,
          vy: 0,
          r: 12,
          color: '#ff2a9d',
          life: 0.32,
          maxLife: 0.32,
          shape: 'dot',
        });
        for (const e of this.enemies) {
          if (!this.dashTrailHitSet.has(e.id) && Math.hypot(e.x - p.x, e.y - p.y) < e.r + 58) {
            this.dashTrailHitSet.add(e.id);
            this.damageEnemy(e, this.mods.dashTrailDamage * this.getDamageScale(), false);
          }
        }
      }

      // Setting Relic (Bedroom Tapestry): Dashing near an arena edge bounces you inward with free Dash reset!
      if (this.mods.hasBedroomTapestry) {
        const nextX = p.x + p.vx * dt;
        const nextY = p.y + p.vy * dt;
        if (!isPointSupported(this.stage, nextX, nextY, this.freq, 16)) {
          const cx = this.stage.worldW * 0.5;
          const cy = this.stage.worldH * 0.5;
          const angIn = Math.atan2(cy - p.y, cx - p.x);
          p.vx = Math.cos(angIn) * 860;
          p.vy = Math.sin(angIn) * 860;
          this.dashCooldown = 0;
          this.addThreshold(12);
          this.spawnParticles(p.x, p.y, '#ff6ec7', 12, 'spark');
          this.spawnCallout('TAPESTRY BOUNCE!!', p.x, p.y - 38, '#ff6ec7', '#0b0b10', '#ffffff', 0.85);
        }
      }

      // Empathogen Reaction (PULSE SYNC): passing near a Linked foe refunds 25% Dash CD once per dash
      if (this.mods.dashLinkedCdCut && !this.dashLinkedCutUsed) {
        for (const e of this.enemies) {
          if (e.empathyTimer > 0 && Math.hypot(e.x - p.x, e.y - p.y) <= 110 + e.r) {
            this.dashLinkedCutUsed = true;
            this.dashCooldown *= 0.75;
            this.spawnParticles(p.x, p.y, '#c6ff00', 8, 'spark');
            this.spawnCallout('PULSE SYNC!', p.x, p.y - 36, '#c6ff00', '#0b0b10', '#ffffff', 0.78);
            break;
          }
        }
      }
    } else {
      // Dash Arrival trigger (DMT Hyperspace Blink, Poly-Synthesis Arrival Nova & Afterglow!)
      if (this.dashWasActive) {
        this.dashWasActive = false;
        if (this.mods.dashAfterglowDmg > 0) {
          const afterR = 155;
          this.particles.push({
            x: p.x,
            y: p.y,
            vx: 0,
            vy: 0,
            r: afterR,
            color: '#ff7a45',
            life: 0.34,
            maxLife: 0.34,
            shape: 'ring',
          });
          this.spawnParticles(p.x, p.y, '#ff7a45', 14, 'spark');
          for (const e of this.enemies) {
            if (Math.hypot(e.x - p.x, e.y - p.y) <= afterR + e.r) {
              this.applyEmpathyTag(e, 5.5, 0);
              this.damageEnemy(e, this.mods.dashAfterglowDmg * this.getDamageScale(), false, true);
            }
          }
          this.spawnCallout('AFTERGLOW!!', p.x, p.y - 36, '#ff7a45', '#0b0b10', '#ffffff', 0.86);
        }
        if (this.mods.dashArrivalNovaDamage > 0) {
          const novaR = 175;
          this.particles.push({
            x: p.x,
            y: p.y,
            vx: 0,
            vy: 0,
            r: novaR,
            color: '#ff2a9d',
            life: 0.36,
            maxLife: 0.36,
            shape: 'ring',
          });
          this.spawnParticles(p.x, p.y, '#ffd54f', 16, 'spark');
          this.shakeMag = Math.max(this.shakeMag, 8);
          for (const e of this.enemies) {
            const d = Math.hypot(e.x - p.x, e.y - p.y);
            if (d <= novaR + e.r) {
              this.damageEnemy(e, this.mods.dashArrivalNovaDamage * this.getDamageScale(), true, true);
            }
          }
          for (const can of this.stage.canisters) {
            if (!can.detonated && Math.hypot(can.x - p.x, can.y - p.y) <= novaR + can.r) {
              this.triggerCanister(can);
            }
          }
          this.spawnCallout('BLINK NOVA!!', p.x, p.y - 42, '#ffd54f', '#0b0b10', '#ffffff', 0.92);
        }
      }

      p.jumpZ = 0;
      if (this.attackLockTimer > 0) {
        this.attackLockTimer = Math.max(0, this.attackLockTimer - dt);
        const brake = Math.pow(0.0008, dt);
        p.vx *= brake;
        p.vy *= brake;
      } else {
        const inp = this.getMoveInput();
        const wkSpeed =
          this.mods.hasWhiteKnuckling && p.hp <= p.maxHp * 0.45 ? 1.18 : 1.0;
        const moveSpd = 385 * this.mods.moveSpeedMult * wkSpeed;
        const targetVx = inp.x * moveSpd;
        const targetVy = inp.y * moveSpd;
        p.vx += (targetVx - p.vx) * Math.min(1, dt * 16);
        p.vy += (targetVy - p.vy) * Math.min(1, dt * 16);
      }
    }

    p.x = Math.max(40, Math.min(this.stage.worldW - 40, p.x + p.vx * dt));
    p.y = Math.max(40, Math.min(this.stage.worldH - 40, p.y + p.vy * dt));
    if (Math.hypot(p.vx, p.vy) > 20 && this.attackLockTimer <= 0) p.runPhase += dt * 13;

    // Collide with intact cover pillars
    for (const pil of this.stage.pillars) {
      if (pil.hp <= 0) continue;
      this.resolveCircleRect(p, 15, pil.x, pil.y, pil.w, pil.h);
    }

    // Active Weapon Shape-Accurate Hit Detection + Bullet Deflection!
    if (p.slashTimer > 0) {
      p.slashTimer -= dt;
      const slashR = p.slashRadius;
      const weapon = this.mods.weapon;
      const isFinisher = this.activeSlashIsFinisher;
      const arcHalf = 2.15; // Void Scythe wide 246° arc
      const fx = Math.cos(p.slashAngle);
      const fy = Math.sin(p.slashAngle);

      const testShapeHit = (tx: number, ty: number, tr: number): { hit: boolean; sweetSpot: boolean } => {
        if (this.slashShape === 'rect') {
          // TUNING ROD: Oriented Rectangle Corridor [14 .. slashRectLength] × [-halfW .. +halfW]
          const rx = tx - p.x;
          const ry = ty - p.y;
          const along = rx * fx + ry * fy;
          const perp = -rx * fy + ry * fx;
          const hit =
            along >= 8 - tr &&
            along <= this.slashRectLength + tr &&
            Math.abs(perp) <= this.slashRectHalfW + tr;
          return { hit, sweetSpot: hit && along >= this.slashRectLength * 0.65 };
        }
        if (this.slashShape === 'circle') {
          // ASTRAL PENDULUM: Remote Circle at (slashCircleX, slashCircleY) — NO point-blank hit!
          const dC = Math.hypot(tx - this.slashCircleX, ty - this.slashCircleY);
          const hit = dC <= this.slashCircleR + tr;
          return { hit, sweetSpot: hit && dC <= this.slashCircleR * 0.34 + tr * 0.35 };
        }
        // VOID SCYTHE: Wide 246° Player-Centered Crescent Arc
        const dx = tx - p.x;
        const dy = ty - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist > slashR + tr) return { hit: false, sweetSpot: false };
        const angDiff = Math.abs(this.wrapAngle(Math.atan2(dy, dx) - p.slashAngle));
        return { hit: angDiff <= arcHalf, sweetSpot: false };
      };

      // Hit enemies inside exact weapon shape
      let finisherHitAny = false;
      for (const e of this.enemies) {
        if (this.slashHitSet.has(e.id)) continue;
        const res = testShapeHit(e.x, e.y, e.r);
        if (res.hit) {
          this.slashHitSet.add(e.id);
          if (isFinisher) finisherHitAny = true;
          const dx = e.x - p.x;
          const dy = e.y - p.y;
          const dist = Math.hypot(dx, dy) || 1;
          const isLinked = e.empathyTimer > 0;

          const phaseCritBonus =
            this.phase === 'breakthrough' ? 0.22 : this.phase === 'crossing' ? 0.12 : 0;
          const doseCritBonus = this.dosePhase === 'afterglow' ? 0.08 : 0;
          const clockCrit = this.mods.hasTickingClock && this.isClockBeatWindow();
          const rollCrit =
            Math.random() <
            this.mods.critChance +
              phaseCritBonus +
              doseCritBonus +
              (isLinked ? this.mods.slashLinkedCritBonus : 0);
          const isCrit = isFinisher || res.sweetSpot || clockCrit || rollCrit;
          const finMult = isFinisher
            ? weapon.finisherMult * (1 + this.mods.mantisScalpelRank * 0.25)
            : 1.0;
          const baseDmg = 28 * weapon.damageMult * finMult * this.mods.slashDamageMult * this.getDamageScale();

          // Clean non-double-dipping crit formula:
          let critMult = 1.0;
          if (isCrit) {
            if (!isFinisher) {
              critMult = this.mods.crossingCritMult;
              if (res.sweetSpot && this.slashShape === 'circle') {
                critMult = Math.max(critMult, 1.35);
              }
            } else {
              critMult =
                1 +
                Math.max(0, this.mods.crossingCritMult - 1.35) * 0.65 +
                (res.sweetSpot || rollCrit ? 0.12 : 0);
            }
            if (clockCrit) critMult *= 1.15;
          }
          const dmg = baseDmg * critMult * (isLinked ? this.mods.slashLinkedDmgMult : 1.0);

          if (isLinked && this.mods.slashEmpathyHeal > 0 && !this.swingEmpathyHealUsed) {
            this.swingEmpathyHealUsed = true;
            this.healPlayer(this.mods.slashEmpathyHeal);
          }

          if (clockCrit) {
            this.spawnCallout('CLOCK BEAT CRIT!!', e.x, e.y - 48, '#ffd447', '#0b0b10', '#ffffff', 0.85);
          } else if (res.sweetSpot && !isFinisher) {
            this.spawnCallout(
              this.slashShape === 'rect' ? 'TIP CRIT!!' : 'BULLSEYE!!',
              e.x,
              e.y - 46,
              '#ffd54f',
              '#0b0b10',
              '#ffffff',
              0.82
            );
          }

          // Set Relic (Hyper-Fixation): 3 hits on same target locks homing Cast tether!
          if (this.mods.hasHyperFixation) {
            if (this.fixationTargetId === e.id) {
              this.fixationHits++;
            } else {
              this.fixationTargetId = e.id;
              this.fixationHits = 1;
            }
            if (this.fixationHits === 3) {
              this.spawnCallout('HYPER-FIXATION LOCKED!', e.x, e.y - 54, '#ff2a9d', '#0b0b10', '#ffffff', 0.84);
            }
          }

          // Shape-specific knockback / pull:
          const armorRes = e.armor > 0 ? 0.25 : 1.0;
          if (this.slashShape === 'arc' && !isFinisher && e.kind !== 'boss') {
            const pull = 230 * armorRes;
            e.vx -= (dx / dist) * pull;
            e.vy -= (dy / dist) * pull;
          } else if (this.slashShape === 'rect') {
            const kb = (e.kind === 'boss' ? 45 : isFinisher ? 340 : 210) * armorRes;
            e.vx += fx * kb;
            e.vy += fy * kb;
          } else if (this.slashShape === 'circle') {
            const toCx = this.slashCircleX - e.x;
            const toCy = this.slashCircleY - e.y;
            const toCd = Math.hypot(toCx, toCy) || 1;
            if (e.kind !== 'boss') {
              const pull = (isFinisher ? 260 : 120) * armorRes;
              e.vx += (toCx / toCd) * pull;
              e.vy += (toCy / toCd) * pull;
            }
          } else {
            const kb = (e.kind === 'boss' ? 45 : isFinisher ? 330 : 200) * armorRes;
            e.vx += (dx / dist) * kb;
            e.vy += (dy / dist) * kb;
          }

          // Against a solo Boss or Sandbox Dummy, slashes restore Cast Charges!
          if ((e.kind === 'boss' || e.isDummy) && this.castCharges < this.maxCastCharges) {
            this.bossSlashHits++;
            if (this.bossSlashHits >= (e.isDummy ? 2 : 4)) {
              this.bossSlashHits = 0;
              this.castCharges = Math.min(this.maxCastCharges, this.castCharges + 1);
              this.spawnCallout('+1 CAST ◈', p.x, p.y - 42, '#ffd500', '#0b0b10', '#ffffff', 0.78);
            }
          }

          const threshBase = (isFinisher ? 6.2 : 3.8) * weapon.thresholdMult;
          this.addThreshold(threshBase + this.mods.slashThresholdBonus * 0.5);
          this.damageEnemy(e, dmg, isCrit, true, isFinisher, false, 0.11, true);
          if (isFinisher && this.mods.slashEmpathyLinkRadius > 0) {
            this.applyEmpathyTag(e, 5.0, this.mods.slashEmpathyLinkRadius);
          }

          this.hitStop = isFinisher ? 0.05 : 0.026;
          this.shakeMag = Math.max(this.shakeMag, isFinisher ? 9 : 5);
        }
      }

      // Empathogen Reaction (EGO MERGE): finisher detonates coral Empathy Novas on every Linked foe once per swing
      if (isFinisher && finisherHitAny && this.mods.slashEmpathyNovaDmg > 0) {
        const novaDmg = this.mods.slashEmpathyNovaDmg * this.getDamageScale();
        const linkedNow = this.enemies.filter((le) => le.hp > 0 && le.empathyTimer > 0);
        for (const le of linkedNow) {
          this.particles.push({
            x: le.x,
            y: le.y,
            vx: 0,
            vy: 0,
            r: 115,
            color: '#ff7a45',
            life: 0.3,
            maxLife: 0.3,
            shape: 'ring',
          });
          this.spawnParticles(le.x, le.y, '#ff7a45', 8, 'spark');
          this.damageEnemy(le, novaDmg, true, false, false, true);
        }
        if (linkedNow.length > 0) {
          this.spawnCallout('EGO MERGE!!', p.x, p.y - 50, '#ff7a45', '#0b0b10', '#ffffff', 0.88);
        }
      }

      // Deflect enemy bullets inside exact weapon shape!
      for (const b of this.bullets) {
        if (b.fromPlayer) continue;
        if (testShapeHit(b.x, b.y, b.r + 14).hit) {
          b.fromPlayer = true;
          b.isPrismRay = true;
          b.vx = Math.cos(p.slashAngle) * 760;
          b.vy = Math.sin(p.slashAngle) * 760;
          b.dmg = (weapon.id === 'blade' ? 62 : 48) * this.getDamageScale();
          b.life = 1.4;
          audio.sfxParry();
          hapticPulse('parry');
          this.bumpSync(0.45);
          this.addThreshold(8.5);
          this.hitStop = 0.04;
          this.spawnCallout('DEFLECT!! +9%', b.x, b.y - 18, '#c6ff00', '#0b0b10', '#ffffff', 0.96);
          this.spawnParticles(b.x, b.y, '#c6ff00', 12, 'spark');
        }
      }

      // Trigger Resonant Canisters hit by exact weapon shape!
      for (const can of this.stage.canisters) {
        if (!can.detonated && testShapeHit(can.x, can.y, can.r + 8).hit) {
          this.triggerCanister(can);
        }
      }

      // Hit cover pillars with exact active weapon shape
      for (const pil of this.stage.pillars) {
        if (pil.hp <= 0) continue;
        const cx = pil.x + pil.w * 0.5;
        const cy = pil.y + pil.h * 0.5;
        if (testShapeHit(cx, cy, 28).hit) {
          const wasAlive = pil.hp > 0;
          pil.hp = Math.max(0, pil.hp - (isFinisher ? 26 : 12) * dt * 10);
          if (wasAlive && pil.hp <= 0) {
            this.addDecal(cx, cy, 42, 'rubble');
            this.spawnParticles(cx, cy, '#7ef9ff', 14, 'splat');
          }
        }
      }
    }

    // Platform support check (dashing lets you leap across abyss gaps; all bridges stay solid!)
    if (p.dashTimer <= 0) {
      const supported = isPointSupported(this.stage, p.x, p.y, this.freq, 13);
      if (supported) {
        p.coyoteTimer = 0;
      } else {
        p.coyoteTimer += dt;
        if (p.coyoteTimer >= 0.24) {
          p.fallingTimer = 0.01;
          audio.sfxHurt();
          this.spawnCallout('VOID SLIP!', p.x, p.y - 24, '#ff168a', '#ffffff', '#0b0b10', 0.9);
        }
      }
    }
  }

  private updateEnemies(dt: number): void {
    const p = this.player;
    const isBreak = this.phase === 'breakthrough';
    const doseSpdMult =
      (this.dosePhase === 'comeup' ? 0.92 : this.dosePhase === 'peak' ? 1.1 : 1.0) *
      (1 + this.breathChain * 0.06);
    const baseSpdMult =
      (isBreak ? 1.24 : this.phase === 'crossing' ? 1.04 : 0.88) *
      this.mods.enemySpeedMult *
      doseSpdMult;
    const baseCdMult =
      (isBreak ? 1.24 : this.phase === 'crossing' ? 1.04 : 0.9) *
      this.mods.enemySpeedMult *
      doseSpdMult;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
      if (e.empathyTimer > 0) e.empathyTimer = Math.max(0, e.empathyTimer - dt);
      if (e.phaseInvulnTimer > 0) e.phaseInvulnTimer = Math.max(0, e.phaseInvulnTimer - dt);
      const curDisplayHp = e.displayHp ?? e.hp;
      if (curDisplayHp > e.hp) {
        e.displayHp = Math.max(
          e.hp,
          curDisplayHp - Math.max(e.maxHp * 0.52, (curDisplayHp - e.hp) * 4.5) * dt
        );
      } else {
        e.displayHp = e.hp;
      }
      const empathySlow = this.mods.castEmpathySlow && e.empathyTimer > 0 ? 0.7 : 1.0;
      const slowScale = (e.slowTimer > 0 ? 0.52 : 1.0) * empathySlow;
      const spdMult = baseSpdMult * slowScale;
      const cdMult = baseCdMult * slowScale;

      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const toPlayer = Math.atan2(dy, dx);

      // Apply knockback damping
      e.vx *= Math.pow(0.08, dt);
      e.vy *= Math.pow(0.08, dt);

      // Infinite-HP Sandbox Dummy behavior: gentle spring back to home spot, armor auto-regen, optional turret fire!
      if (e.isDummy) {
        e.telegraphAngle = toPlayer;
        if (e.staggerTimer > 0) e.staggerTimer = Math.max(0, e.staggerTimer - dt);
        if (e.flinchTimer > 0) e.flinchTimer = Math.max(0, e.flinchTimer - dt);
        if (e.maxArmor > 0 && e.armor <= 0 && e.staggerTimer <= 0) {
          e.dummyArmorRegenTimer = (e.dummyArmorRegenTimer ?? 0) + dt;
          if (e.dummyArmorRegenTimer >= 2.2) {
            e.armor = e.maxArmor;
            e.dummyArmorRegenTimer = 0;
            this.spawnParticles(e.x, e.y, '#ffd500', 10, 'spark');
            this.spawnCallout('AEGIS RESTORED', e.x, e.y - 36, '#ffd500', '#0b0b10', '#ffffff', 0.72);
          }
        }
        const hx = e.dummyHomeX ?? e.x;
        const hy = e.dummyHomeY ?? e.y;
        const pullHomeX = (hx - e.x) * 2.2;
        const pullHomeY = (hy - e.y) * 2.2;
        const nx = Math.max(80, Math.min(this.stage.worldW - 80, e.x + (e.vx + pullHomeX) * dt));
        const ny = Math.max(80, Math.min(this.stage.worldH - 80, e.y + (e.vy + pullHomeY) * dt));
        if (isPointSupported(this.stage, nx, ny, this.freq, 8)) {
          e.x = nx;
          e.y = ny;
        }
        if (e.dummyTurret && e.staggerTimer <= 0 && e.flinchTimer <= 0) {
          e.aiTimer -= dt * cdMult;
          e.telegraphAngle = toPlayer;
          e.telegraph = e.aiTimer < 0.45 ? 1 - Math.max(0, e.aiTimer) / 0.45 : 0;
          if (e.aiTimer <= 0) {
            e.aiTimer = 1.65;
            e.telegraph = 0;
            this.spawnEnemyBullet(e.x, e.y, toPlayer, 310, 'lucid', 10);
          }
        } else {
          e.telegraph = 0;
        }
        continue;
      }

      // Staggered (Armor Break) or Flinched (unarmored hit-interrupt) foes pause & skip attacks!
      if (e.staggerTimer > 0 || e.flinchTimer > 0) {
        if (e.staggerTimer > 0) e.staggerTimer = Math.max(0, e.staggerTimer - dt);
        if (e.flinchTimer > 0) e.flinchTimer = Math.max(0, e.flinchTimer - dt);
        e.telegraph = 0;
        e.dashTime = 0;
        e.blinkWindup = 0;
        e.laserPhase = e.kind === 'sentinel' ? 'idle' : e.laserPhase;
        const nx = Math.max(48, Math.min(this.stage.worldW - 48, e.x + e.vx * dt));
        const ny = Math.max(48, Math.min(this.stage.worldH - 48, e.y + e.vy * dt));
        if (isPointSupported(this.stage, nx, ny, this.freq, 6)) {
          e.x = nx;
          e.y = ny;
        }
        continue;
      }

      if (e.kind !== 'sentinel' || e.laserPhase === 'idle' || e.laserPhase === 'charge') {
        e.telegraphAngle = toPlayer;
      }

      if (e.kind === 'boss') {
        this.updateBossAI(e, dt, dist, toPlayer, cdMult, isBreak);
      } else if (e.kind === 'hound') {
        if (e.dashTime > 0) {
          e.dashTime -= dt;
          e.x += e.dashVx * dt;
          e.y += e.dashVy * dt;
        } else {
          e.aiTimer -= dt * cdMult;
          if (dist < 260 && e.aiTimer <= 0.65) {
            // Stop and clearly telegraph before lunging!
            e.telegraph = Math.min(1, (0.65 - e.aiTimer) / 0.65);
            if (e.aiTimer <= 0) {
              e.telegraph = 0;
              e.dashTime = 0.34;
              const dashSpd = 385 * spdMult;
              e.dashVx = Math.cos(toPlayer) * dashSpd;
              e.dashVy = Math.sin(toPlayer) * dashSpd;
              e.aiTimer = 1.95;
            }
          } else {
            e.telegraph = 0;
            // Hold a small spacing gap so hounds never walk silently into you
            const spd = (dist > 64 ? 104 : 0) * spdMult;
            e.x += (dx / dist) * spd * dt;
            e.y += (dy / dist) * spd * dt;
          }
        }
      } else if (e.kind === 'weaver') {
        const ideal = 250;
        const pull = dist > ideal ? 1 : dist < 150 ? -0.8 : 0;
        const strafe = Math.sin(this.time * 1.4 + e.phase) * 0.65;
        const spd = 72 * spdMult;
        e.x += (Math.cos(toPlayer) * pull - Math.sin(toPlayer) * strafe) * spd * dt;
        e.y += (Math.sin(toPlayer) * pull + Math.cos(toPlayer) * strafe) * spd * dt;
        e.aiTimer -= dt * cdMult;
        if (e.aiTimer <= 0.62) e.telegraph = Math.min(1, (0.62 - e.aiTimer) / 0.62);
        if (e.aiTimer <= 0) {
          e.telegraph = 0;
          e.aiTimer = 2.15 + Math.random() * 0.45;
          const halfSpread = isBreak ? 2 : 1;
          for (let k = -halfSpread; k <= halfSpread; k++) {
            this.spawnEnemyBullet(e.x, e.y, toPlayer + k * 0.22, 220 * (isBreak ? 1.12 : 1), e.freq, 11);
          }
        }
      } else if (e.kind === 'acolyte') {
        const spd = (dist > 200 ? 76 : 20) * spdMult;
        e.x += (dx / dist) * spd * dt;
        e.y += (dy / dist) * spd * dt;
        e.aiTimer -= dt * cdMult;
        if (e.aiTimer <= 0.65) e.telegraph = Math.min(1, (0.65 - e.aiTimer) / 0.65);
        if (e.aiTimer <= 0) {
          e.telegraph = 0;
          e.aiTimer = 2.25;
          const bSpd = 240 * (isBreak ? 1.12 : 1);
          this.spawnEnemyBullet(e.x, e.y, toPlayer - 0.16, bSpd, 'lucid', 12);
          this.spawnEnemyBullet(e.x, e.y, toPlayer + 0.16, bSpd, 'hyperspace', 12);
          if (isBreak) {
            this.spawnEnemyBullet(e.x, e.y, toPlayer, bSpd * 1.06, 'hyperspace', 13);
          }
        }
      } else if (e.kind === 'jester') {
        const strafe = Math.cos(this.time * 1.6 + e.phase);
        e.x += (-Math.sin(toPlayer) * strafe) * 82 * spdMult * dt + (dx / dist) * (dist > 250 ? 60 * spdMult : 0) * dt;
        e.y += (Math.cos(toPlayer) * strafe) * 82 * spdMult * dt + (dy / dist) * (dist > 250 ? 60 * spdMult : 0) * dt;
        e.aiTimer -= dt * cdMult;
        if (e.aiTimer <= 0.68) e.telegraph = Math.min(1, (0.68 - e.aiTimer) / 0.68);
        if (e.aiTimer <= 0) {
          e.telegraph = 0;
          e.aiTimer = 2.45;
          const n = isBreak ? 7 : 5;
          for (let k = 0; k < n; k++) {
            const a = toPlayer + (k / n) * Math.PI * 2;
            this.spawnEnemyBullet(
              e.x,
              e.y,
              a,
              195 * (isBreak ? 1.12 : 1),
              k % 2 === 0 ? 'hyperspace' : 'lucid',
              11
            );
          }
        }
      } else if (e.kind === 'sentinel') {
        // Optical Laser Sentinel: holds mid-range, charges tracking sightline -> locks -> fires piercing beam!
        const lPhase = e.laserPhase ?? 'idle';
        if (lPhase === 'idle') {
          const pull = dist > 330 ? 1 : dist < 190 ? -0.75 : 0;
          const spd = 62 * spdMult;
          e.x += (dx / dist) * pull * spd * dt;
          e.y += (dy / dist) * pull * spd * dt;
          e.aiTimer -= dt * cdMult;
          if (e.aiTimer <= 0 && dist < 560) {
            e.laserPhase = 'charge';
            e.laserTimer = isBreak ? 1.0 : 1.22;
            e.laserAngle = toPlayer;
            audio.sfxLaserCharge();
          }
        } else if (lPhase === 'charge') {
          const curA = e.laserAngle ?? toPlayer;
          e.laserAngle = curA + this.wrapAngle(toPlayer - curA) * Math.min(1, dt * 2.8);
          e.telegraphAngle = e.laserAngle;
          e.telegraph = 0.65;
          e.laserTimer = (e.laserTimer ?? 0) - dt;
          this.lasers.push({
            ownerId: e.id,
            x1: e.x,
            y1: e.y,
            x2: e.x + Math.cos(e.laserAngle) * 620,
            y2: e.y + Math.sin(e.laserAngle) * 620,
            width: 12,
            firing: false,
            life: 0.04,
            dmg: 0,
            color: '#ff2a55',
            hitPlayer: true,
          });
          if (e.laserTimer <= 0) {
            e.laserPhase = 'lock';
            e.laserTimer = 0.36;
          }
        } else if (lPhase === 'lock') {
          const ang = e.laserAngle ?? toPlayer;
          e.telegraphAngle = ang;
          e.telegraph = 1.0;
          e.laserTimer = (e.laserTimer ?? 0) - dt;
          this.lasers.push({
            ownerId: e.id,
            x1: e.x,
            y1: e.y,
            x2: e.x + Math.cos(ang) * 620,
            y2: e.y + Math.sin(ang) * 620,
            width: 14,
            firing: false,
            life: 0.04,
            dmg: 0,
            color: '#ffd500',
            hitPlayer: true,
          });
          if (e.laserTimer <= 0) {
            e.laserPhase = 'fire';
            e.laserTimer = 0.32;
            audio.sfxLaserFire();
            this.shakeMag = Math.max(this.shakeMag, 6);
            this.lasers.push({
              ownerId: e.id,
              x1: e.x,
              y1: e.y,
              x2: e.x + Math.cos(ang) * 640,
              y2: e.y + Math.sin(ang) * 640,
              width: 16,
              firing: true,
              life: 0.32,
              dmg: isBreak ? 18 : 15,
              color: '#ff2a55',
              hitPlayer: false,
            });
          }
        } else if (lPhase === 'fire') {
          e.telegraph = 0;
          e.laserTimer = (e.laserTimer ?? 0) - dt;
          if (e.laserTimer <= 0) {
            e.laserPhase = 'idle';
            e.aiTimer = 2.4 + Math.random() * 0.55;
          }
        }
      } else if (e.kind === 'mortar') {
        const pull = dist > 380 ? 0.85 : dist < 220 ? -0.9 : 0;
        const spd = 54 * spdMult;
        e.x += (dx / dist) * pull * spd * dt;
        e.y += (dy / dist) * pull * spd * dt;
        e.aiTimer -= dt * cdMult;
        if (e.aiTimer <= 0.62) e.telegraph = Math.min(1, (0.62 - e.aiTimer) / 0.62);
        if (e.aiTimer <= 0) {
          e.telegraph = 0;
          e.aiTimer = isBreak ? 2.45 : 2.95;
          audio.sfxMortarLaunch();
          const shots = isBreak ? 2 : 1;
          for (let s = 0; s < shots; s++) {
            const leadX = p.x + p.vx * 0.32 + (s === 1 ? (Math.random() - 0.5) * 140 : 0);
            const leadY = p.y + p.vy * 0.32 + (s === 1 ? (Math.random() - 0.5) * 140 : 0);
            const target = findNearestSolidPoint(this.stage, leadX, leadY);
            this.hazards.push({
              x: target.x,
              y: target.y,
              r: 76,
              timer: 0,
              duration: isBreak ? 1.25 : 1.45,
              dmg: 15,
              color: '#ff2a9d',
              kind: 'mortar',
            });
          }
        }
      } else if (e.kind === 'stalker') {
        if (e.dashTime > 0) {
          e.dashTime -= dt;
          e.x += e.dashVx * dt;
          e.y += e.dashVy * dt;
        } else if ((e.blinkWindup ?? 0) > 0) {
          e.blinkWindup = Math.max(0, (e.blinkWindup ?? 0) - dt);
          e.telegraph = 1 - (e.blinkWindup ?? 0) / 0.62;
          if (e.blinkWindup <= 0) {
            e.telegraph = 0;
            const bx = e.blinkTargetX ?? p.x;
            const by = e.blinkTargetY ?? p.y;
            this.spawnParticles(e.x, e.y, '#ff2a9d', 8, 'spark');
            e.x = bx;
            e.y = by;
            audio.sfxBlink();
            this.spawnParticles(e.x, e.y, '#00f0ff', 10, 'spark');
            const lungeAng = Math.atan2(p.y - e.y, p.x - e.x);
            e.telegraphAngle = lungeAng;
            e.dashTime = 0.28;
            e.dashVx = Math.cos(lungeAng) * 435 * spdMult;
            e.dashVy = Math.sin(lungeAng) * 435 * spdMult;
            e.aiTimer = 2.25 + Math.random() * 0.4;
          }
        } else {
          e.aiTimer -= dt * cdMult;
          const spd = (dist > 70 ? 112 : 0) * spdMult;
          e.x += (dx / dist) * spd * dt;
          e.y += (dy / dist) * spd * dt;
          if (e.aiTimer <= 0 && dist < 440) {
            const ambushAng = toPlayer + Math.PI + (Math.random() - 0.5) * 1.1;
            const rawX = p.x + Math.cos(ambushAng) * 125;
            const rawY = p.y + Math.sin(ambushAng) * 125;
            const pt = findNearestSolidPoint(this.stage, rawX, rawY);
            e.blinkTargetX = pt.x;
            e.blinkTargetY = pt.y;
            e.blinkWindup = 0.62;
            this.hazards.push({
              x: pt.x,
              y: pt.y,
              r: 36,
              timer: 0,
              duration: 0.62,
              dmg: 0,
              color: '#00f0ff',
              kind: 'blink',
            });
          }
        }
      } else if (e.kind === 'lotus') {
        // Chapter II: Stained Lotus — keeps mid-range (240..380px) and blooms 8-petal alternating rings
        const moveSpd = 68 * spdMult;
        if (dist > 380) {
          e.x += (dx / dist) * moveSpd * dt;
          e.y += (dy / dist) * moveSpd * dt;
        } else if (dist < 220) {
          e.x -= (dx / dist) * moveSpd * 0.85 * dt;
          e.y -= (dy / dist) * moveSpd * 0.85 * dt;
        }
        e.aiTimer -= dt * cdMult;
        if (e.aiTimer <= 0.62) e.telegraph = Math.min(1, (0.62 - e.aiTimer) / 0.62);
        if (e.aiTimer <= 0) {
          e.telegraph = 0;
          e.aiTimer = 2.05 + Math.random() * 0.4;
          const petals = 8;
          const baseAng = e.phase + this.time * 0.4;
          for (let k = 0; k < petals; k++) {
            const ang = baseAng + (k / petals) * Math.PI * 2;
            const shotFreq: Frequency = (k + Math.floor(e.phase)) % 2 === 0 ? e.freq : e.freq === 'lucid' ? 'hyperspace' : 'lucid';
            this.spawnEnemyBullet(e.x, e.y, ang, 240, shotFreq, 13);
          }
          e.freq = e.freq === 'lucid' ? 'hyperspace' : 'lucid';
          this.spawnParticles(e.x, e.y, '#7effcf', 8, 'spark');
        }
      } else if (e.kind === 'warden') {
        // Chapter II: Emerald Warden — advances steadily, telegraphs 0.68s, lunges with 3-bolt rose-gold fan
        if (e.dashTime > 0) {
          e.dashTime -= dt;
          e.x += e.dashVx * dt;
          e.y += e.dashVy * dt;
        } else {
          e.aiTimer -= dt * cdMult;
          if (dist < 340 && e.aiTimer <= 0.68) {
            e.telegraph = Math.min(1, (0.68 - e.aiTimer) / 0.68);
            if (e.aiTimer <= 0) {
              e.telegraph = 0;
              e.dashTime = 0.34;
              e.dashVx = Math.cos(toPlayer) * 460 * spdMult;
              e.dashVy = Math.sin(toPlayer) * 460 * spdMult;
              for (let k = -1; k <= 1; k++) {
                this.spawnEnemyBullet(e.x, e.y, toPlayer + k * 0.22, 290, e.freq, 13);
              }
              e.aiTimer = 2.2 + Math.random() * 0.4;
            }
          } else {
            e.telegraph = 0;
            const spd = 92 * spdMult;
            e.x += (dx / dist) * spd * dt;
            e.y += (dy / dist) * spd * dt;
          }
        }
      }

      // Apply knockback velocity & keep enemies cleanly on solid arena surfaces (zero bridge-drop cheese!)
      const nextX = Math.max(48, Math.min(this.stage.worldW - 48, e.x + e.vx * dt));
      const nextY = Math.max(48, Math.min(this.stage.worldH - 48, e.y + e.vy * dt));
      if (e.kind === 'boss' || isPointSupported(this.stage, nextX, nextY, this.freq, 6)) {
        e.x = nextX;
        e.y = nextY;
      } else {
        // Clamp cleanly back onto solid island/causeway edge
        const safe = findNearestSolidPoint(this.stage, nextX, nextY);
        e.x += (safe.x - e.x) * Math.min(1, dt * 12);
        e.y += (safe.y - e.y) * Math.min(1, dt * 12);
        e.vx *= -0.25;
        e.vy *= -0.25;
      }

      // NO untelegraphed contact damage! Only active telegraphed lunges (dashTime > 0) deal body damage!
      const touchDist = Math.hypot(p.x - e.x, p.y - e.y);
      if (touchDist < e.r + 14) {
        if (
          e.dashTime > 0 &&
          p.invulnTimer <= 0 &&
          p.fallingTimer <= 0 &&
          p.jumpZ < 18
        ) {
          this.damagePlayer(e.kind === 'boss' ? 14 : e.isElite ? 12 : 10, 'LUNGE');
          const ang = Math.atan2(p.y - e.y, p.x - e.x);
          p.vx = Math.cos(ang) * 240;
          p.vy = Math.sin(ang) * 240;
        } else if (touchDist > 0.1 && p.jumpZ < 12) {
          // Gentle separation so idle/walking foes never overlap on top of you
          const push = (e.r + 14 - touchDist) * 0.45;
          const ang = Math.atan2(e.y - p.y, e.x - p.x);
          e.x += Math.cos(ang) * push;
          e.y += Math.sin(ang) * push;
        }
      }
    }
  }

  private updateHazardsAndLasers(dt: number): void {
    const p = this.player;

    // 1. Mortar AoE Hazards & Stalker Blink rings
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.timer += dt;
      if (h.timer >= h.duration) {
        if (h.kind === 'mortar') {
          audio.sfxMortarBlast();
          this.shakeMag = Math.max(this.shakeMag, 8);
          this.addDecal(h.x, h.y, h.r * 0.62, 'scorch');
          this.spawnParticles(h.x, h.y, '#ff2a9d', 16, 'spark');
          this.spawnParticles(h.x, h.y, '#ffd500', 8, 'splat');
          if (p.invulnTimer <= 0 && p.fallingTimer <= 0 && Math.hypot(p.x - h.x, p.y - h.y) <= h.r + 10) {
            this.damagePlayer(h.dmg, 'MORTAR');
          }
        }
        this.hazards.splice(i, 1);
      }
    }

    // 2. Boss telegraphed optical laser sequences (warning sightline -> firing beam!)
    for (let i = this.bossLaserSeqs.length - 1; i >= 0; i--) {
      const seq = this.bossLaserSeqs[i];
      seq.warnTimer -= dt;
      if (seq.warnTimer > 0) {
        this.lasers.push({
          ownerId: -999,
          x1: seq.x1,
          y1: seq.y1,
          x2: seq.x2,
          y2: seq.y2,
          width: seq.width,
          firing: false,
          life: 0.04,
          dmg: 0,
          color: seq.warnTimer < 0.28 ? '#ffd500' : seq.color,
          hitPlayer: true,
        });
      } else {
        audio.sfxLaserFire();
        this.shakeMag = Math.max(this.shakeMag, 6.5);
        this.lasers.push({
          ownerId: -999,
          x1: seq.x1,
          y1: seq.y1,
          x2: seq.x2,
          y2: seq.y2,
          width: seq.width + 4,
          firing: true,
          life: 0.26,
          dmg: seq.dmg,
          color: seq.color,
          hitPlayer: false,
        });
        this.bossLaserSeqs.splice(i, 1);
      }
    }

    // 3. Optical Sentinel & Boss Lasers (line-segment distance check against player!)
    for (let i = this.lasers.length - 1; i >= 0; i--) {
      const l = this.lasers[i];
      l.life -= dt;
      if (l.firing && !l.hitPlayer && p.invulnTimer <= 0 && p.fallingTimer <= 0) {
        const d = this.distPointToSegment(p.x, p.y, l.x1, l.y1, l.x2, l.y2);
        if (d <= l.width * 0.75 + 14) {
          l.hitPlayer = true;
          this.damagePlayer(l.dmg, 'LASER');
        }
      }
      if (l.life <= 0) {
        this.lasers.splice(i, 1);
      }
    }

    // 4. Persistent Floor Decals gentle fade
    for (let i = this.decals.length - 1; i >= 0; i--) {
      this.decals[i].life -= dt;
      if (this.decals[i].life <= 0) {
        this.decals.splice(i, 1);
      }
    }
  }

  private distPointToSegment(
    px: number,
    py: number,
    x1: number,
    y1: number,
    x2: number,
    y2: number
  ): number {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 0.0001) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  private queueBossLaser(
    cx: number,
    cy: number,
    angle: number,
    halfLen: number,
    warnSec: number,
    dmg: number,
    color: string
  ): void {
    this.bossLaserSeqs.push({
      x1: cx - Math.cos(angle) * halfLen,
      y1: cy - Math.sin(angle) * halfLen,
      x2: cx + Math.cos(angle) * halfLen,
      y2: cy + Math.sin(angle) * halfLen,
      warnTimer: warnSec,
      width: 14,
      dmg,
      color,
    });
  }

  private triggerBossPhaseTransition(boss: InternalEnemy): void {
    boss.freq = boss.freq === 'lucid' ? 'hyperspace' : 'lucid';
    audio.sfxBossPhase();
    hapticPulse('bossPhase');

    const bossTitle =
      boss.bossVariant === 'ch2_boss'
        ? "OBSERVER'S LENS"
        : boss.bossVariant === 'ch2_miniboss'
          ? 'KALEIDOSCOPE WARDEN'
          : boss.bossVariant === 'ch1_miniboss'
            ? 'CALIBRATOR'
            : 'DEFAULT MODE';

    this.spawnCallout(
      `${bossTitle} · PHASE ${boss.bossStage}`,
      boss.x,
      boss.y - 58,
      boss.bossVariant?.startsWith('ch2') ? '#52ffca' : '#ff168a',
      '#ffd500',
      '#0b0b10',
      1.16
    );
    this.shakeMag = Math.max(this.shakeMag, 14);
    this.particles.push({
      x: boss.x,
      y: boss.y,
      vx: 0,
      vy: 0,
      r: 220,
      color: '#ffd54f',
      life: 0.45,
      maxLife: 0.45,
      shape: 'ring',
    });

    // Clear enemy bullets into golden sparks so phase transitions feel crisp & fair
    for (const b of this.bullets) {
      if (!b.fromPlayer) {
        this.spawnParticles(b.x, b.y, '#ffd54f', 2, 'spark');
      }
    }
    this.bullets = this.bullets.filter((b) => b.fromPlayer);

    // Lightly push player outward if standing point-blank during phase burst
    const pdx = this.player.x - boss.x;
    const pdy = this.player.y - boss.y;
    const pdist = Math.hypot(pdx, pdy) || 1;
    if (pdist < 135) {
      this.player.vx += (pdx / pdist) * 320;
      this.player.vy += (pdy / pdist) * 320;
    }

    // Queue 2 chapter-appropriate escorts via queuePendingSpawn (safe outside damageEnemy array iteration)
    if (boss.bossVariant?.startsWith('ch2')) {
      this.queuePendingSpawn('lotus', this.stage.worldW * 0.34, this.stage.worldH * 0.45, 'lucid', undefined, 1.0, false);
      this.queuePendingSpawn('warden', this.stage.worldW * 0.66, this.stage.worldH * 0.52, 'hyperspace', undefined, 1.0, this.loopIndex >= 2);
    } else {
      this.queuePendingSpawn('hound', this.stage.worldW * 0.34, this.stage.worldH * 0.44, 'lucid', undefined, 1.0, false);
      this.queuePendingSpawn(
        boss.isMiniboss && this.loopIndex >= 2 ? 'sentinel' : 'hound',
        this.stage.worldW * 0.66,
        this.stage.worldH * 0.52,
        'hyperspace',
        undefined,
        1.0,
        false
      );
    }
  }

  private updateBossAI(
    boss: InternalEnemy,
    dt: number,
    _dist: number,
    toPlayer: number,
    cdMult: number,
    isBreak: boolean
  ): void {
    const isCalibrator = this.chamberMode === 'miniboss' && boss.bossVariant !== 'ch2_miniboss';
    const loopCadence = Math.max(0.76, 1 - (this.loopIndex - 1) * 0.06);

    // CHAPTER II MID-BOSS: THE KALEIDOSCOPE WARDEN (2 Phases)
    if (boss.bossVariant === 'ch2_miniboss') {
      const targetX = this.stage.worldW * 0.5 + Math.cos(this.time * 0.9) * 175;
      const targetY = this.stage.worldH * 0.5 + Math.sin(this.time * 1.2) * 105;
      boss.x += (targetX - boss.x) * Math.min(1, dt * 2.4);
      boss.y += (targetY - boss.y) * Math.min(1, dt * 2.4);

      boss.aiTimer -= dt * cdMult;
      if (boss.aiTimer <= 0.56) boss.telegraph = (0.56 - boss.aiTimer) / 0.56;
      if (boss.aiTimer <= 0) {
        boss.telegraph = 0;
        const step = this.bossPatternIdx % 3;
        this.bossPatternIdx += 1;
        boss.aiTimer = (boss.bossStage === 2 ? 1.5 : 1.88) * loopCadence;

        if (step === 0) {
          audio.sfxLaserCharge();
          const baseAng = toPlayer + this.bossSpiralOffset * 0.4;
          this.bossSpiralOffset += 0.3;
          this.queueBossLaser(boss.x, boss.y, baseAng, 540, 0.88, 16, '#52ffca');
          this.queueBossLaser(boss.x, boss.y, baseAng + Math.PI * 0.5, 540, 0.88, 16, '#ff9ec8');
          if (boss.bossStage === 2) {
            this.queueBossLaser(boss.x, boss.y, baseAng + Math.PI * 0.25, 540, 0.92, 16, '#ffd68a');
          }
        } else if (step === 1) {
          const petals = boss.bossStage === 2 ? 14 : 10;
          for (let k = 0; k < petals; k++) {
            const a = this.bossSpiralOffset + (k / petals) * Math.PI * 2;
            this.spawnEnemyBullet(boss.x, boss.y, a, k % 2 === 0 ? 255 : 215, k % 2 === 0 ? 'lucid' : 'hyperspace', 13);
          }
          this.bossSpiralOffset += 0.25;
        } else {
          audio.sfxMortarLaunch();
          for (let k = 0; k < 2; k++) {
            const pt = findNearestSolidPoint(
              this.stage,
              this.player.x + (k === 0 ? -55 : 55),
              this.player.y + (k === 0 ? -45 : 45)
            );
            this.hazards.push({
              x: pt.x,
              y: pt.y,
              r: 72,
              timer: 0,
              duration: 1.05,
              dmg: 15,
              color: '#ff9ec8',
              kind: 'mortar',
            });
          }
          for (let k = -2; k <= 3; k++) {
            this.spawnEnemyBullet(boss.x, boss.y, toPlayer + (k - 0.5) * 0.18, 285, 'lucid', 13);
          }
        }
      }
      return;
    }

    // CHAPTER II GUARDIAN: THE OBSERVER'S LENS (3 Phases)
    if (boss.bossVariant === 'ch2_boss') {
      const targetX = this.stage.worldW * 0.5 + Math.cos(this.time * 0.75) * 135;
      const targetY = this.stage.worldH * 0.5 + Math.sin(this.time * 1.0) * 85;
      boss.x += (targetX - boss.x) * Math.min(1, dt * 2.1);
      boss.y += (targetY - boss.y) * Math.min(1, dt * 2.1);

      boss.aiTimer -= dt * cdMult;
      if (boss.aiTimer <= 0.58) boss.telegraph = (0.58 - boss.aiTimer) / 0.58;
      if (boss.aiTimer <= 0) {
        boss.telegraph = 0;
        const step = this.bossPatternIdx++;

        if (boss.bossStage === 1) {
          boss.aiTimer = 1.72 * loopCadence;
          if (step % 2 === 0) {
            const petals = 12 + (isBreak ? 4 : 0);
            for (let k = 0; k < petals; k++) {
              const a = toPlayer + (k / petals) * Math.PI * 2;
              this.spawnEnemyBullet(boss.x, boss.y, a, 240, k % 2 === 0 ? 'lucid' : 'hyperspace', 14);
            }
          } else {
            for (let k = -2; k <= 2; k++) {
              this.spawnEnemyBullet(boss.x, boss.y, toPlayer + k * 0.17, 295, 'lucid', 14);
              this.spawnEnemyBullet(boss.x, boss.y, toPlayer + k * 0.21 + 0.08, 225, 'hyperspace', 14);
            }
          }
        } else if (boss.bossStage === 2) {
          boss.aiTimer = 1.48 * loopCadence;
          const p2 = step % 3;
          if (p2 === 0) {
            audio.sfxLaserCharge();
            const base = toPlayer;
            for (let k = 0; k < 3; k++) {
              this.queueBossLaser(boss.x, boss.y, base + (k * Math.PI * 2) / 3, 600, 0.9, 17, '#52ffca');
            }
          } else if (p2 === 1) {
            audio.sfxMortarLaunch();
            for (let k = 0; k < 3; k++) {
              const a = toPlayer + (k * Math.PI * 2) / 3;
              const pt = findNearestSolidPoint(this.stage, this.player.x + Math.cos(a) * (k === 0 ? 0 : 125), this.player.y + Math.sin(a) * (k === 0 ? 0 : 125));
              this.hazards.push({ x: pt.x, y: pt.y, r: 76, timer: 0, duration: 1.0, dmg: 16, color: '#ff8ab8', kind: 'mortar' });
            }
            for (let k = 0; k < 12; k++) {
              this.spawnEnemyBullet(boss.x, boss.y, toPlayer + (k / 12) * Math.PI * 2, 235, boss.freq, 14);
            }
          } else {
            for (let k = -3; k <= 3; k++) {
              this.spawnEnemyBullet(boss.x, boss.y, toPlayer + k * 0.16, 290, k % 2 === 0 ? 'lucid' : 'hyperspace', 14);
            }
          }
        } else {
          boss.aiTimer = 1.24 * loopCadence;
          const p3 = step % 3;
          if (p3 === 0) {
            audio.sfxLaserCharge();
            const rot = this.bossSpiralOffset * 0.5 + step * 0.22;
            for (let k = 0; k < 4; k++) {
              this.queueBossLaser(boss.x, boss.y, rot + (k * Math.PI) / 2, 620, 0.88, 18, k % 2 === 0 ? '#ffd68a' : '#ff5ca0');
            }
          } else if (p3 === 1) {
            this.bossSpiralOffset += 0.36;
            const count = 16 + (isBreak ? 4 : 0);
            for (let k = 0; k < count; k++) {
              const a = this.bossSpiralOffset + (k / count) * Math.PI * 2;
              this.spawnEnemyBullet(boss.x, boss.y, a, k % 2 === 0 ? 270 : 215, k % 2 === 0 ? 'lucid' : 'hyperspace', 15);
            }
          } else {
            audio.sfxMortarLaunch();
            for (let k = 0; k < 4; k++) {
              const a = toPlayer + (k * Math.PI) / 2;
              const pt = findNearestSolidPoint(this.stage, this.player.x + Math.cos(a) * (k === 0 ? 0 : 120), this.player.y + Math.sin(a) * (k === 0 ? 0 : 120));
              this.hazards.push({ x: pt.x, y: pt.y, r: 78, timer: 0, duration: 0.96, dmg: 16, color: '#ff8ab8', kind: 'mortar' });
            }
          }
        }
      }
      return;
    }

    if (isCalibrator) {
      // Orbit smoothly keeping disciplined mid-range containment pressure
      const targetX = this.stage.worldW * 0.5 + Math.cos(this.time * 0.95) * 165;
      const targetY = this.stage.worldH * 0.5 + Math.sin(this.time * 1.3) * 95;
      boss.x += (targetX - boss.x) * Math.min(1, dt * 2.5);
      boss.y += (targetY - boss.y) * Math.min(1, dt * 2.5);

      boss.aiTimer -= dt * cdMult;
      if (boss.aiTimer <= 0.52) boss.telegraph = (0.52 - boss.aiTimer) / 0.52;
      if (boss.aiTimer <= 0) {
        boss.telegraph = 0;
        const step = this.bossPatternIdx % 3;
        this.bossPatternIdx += 1;
        boss.aiTimer = (boss.bossStage === 2 ? 1.58 : 1.95) * loopCadence;

        if (step === 0) {
          audio.sfxMortarLaunch();
          const count = boss.bossStage === 2 ? 3 : 2;
          for (let k = 0; k < count; k++) {
            const ang = toPlayer + (k - (count - 1) * 0.5) * 1.1;
            const offset = k === 0 ? 0 : 108;
            const rawX = this.player.x + Math.cos(ang) * offset;
            const rawY = this.player.y + Math.sin(ang) * offset;
            const pt = findNearestSolidPoint(this.stage, rawX, rawY);
            this.hazards.push({
              x: pt.x,
              y: pt.y,
              r: 68,
              timer: 0,
              duration: 1.05,
              dmg: 14,
              color: '#ffd500',
              kind: 'mortar',
            });
          }
        } else if (step === 1) {
          audio.sfxLaserCharge();
          const baseAng = boss.bossStage === 2 ? Math.PI * 0.25 : 0;
          this.queueBossLaser(this.player.x, this.player.y, baseAng, 440, 0.85, 16, '#00f0ff');
          this.queueBossLaser(this.player.x, this.player.y, baseAng + Math.PI * 0.5, 440, 0.85, 16, '#ff2a55');
        } else {
          const half = boss.bossStage === 2 || isBreak ? 3 : 2;
          for (let k = -half; k <= half; k++) {
            this.spawnEnemyBullet(boss.x, boss.y, toPlayer + k * 0.16, 285, 'lucid', 12);
          }
          for (let k = -1; k <= 2; k++) {
            this.spawnEnemyBullet(boss.x, boss.y, toPlayer + (k - 0.5) * 0.24, 235, 'hyperspace', 12);
          }
        }
      }
      return;
    }

    // Smooth majestic hover over central dais (GUARDIAN: THE DEFAULT MODE)
    const targetX = this.stage.worldW * 0.5 + Math.cos(this.time * 0.85) * 115;
    const targetY = this.stage.worldH * 0.5 + Math.sin(this.time * 1.1) * 75;
    boss.x += (targetX - boss.x) * Math.min(1, dt * 2.2);
    boss.y += (targetY - boss.y) * Math.min(1, dt * 2.2);

    boss.aiTimer -= dt * cdMult;
    if (boss.aiTimer <= 0.55) boss.telegraph = (0.55 - boss.aiTimer) / 0.55;
    if (boss.aiTimer <= 0) {
      boss.telegraph = 0;
      const step = this.bossPatternIdx;
      this.bossPatternIdx += 1;

      if (boss.bossStage === 1) {
        boss.aiTimer = 1.75 * loopCadence;
        if (step % 2 === 0) {
          const count = 9 + (isBreak ? 3 : 0);
          const waveFreq: Frequency = boss.freq;
          for (let k = 0; k < count; k++) {
            const a = toPlayer + (k / count) * Math.PI * 2;
            this.spawnEnemyBullet(boss.x, boss.y, a, 235 * (isBreak ? 1.12 : 1), waveFreq, 14);
          }
          boss.freq = boss.freq === 'lucid' ? 'hyperspace' : 'lucid';
        } else {
          const span = isBreak ? 3 : 2;
          for (let k = -span; k <= span; k++) {
            this.spawnEnemyBullet(boss.x, boss.y, toPlayer + k * 0.2, 270, 'lucid', 13);
            this.spawnEnemyBullet(boss.x, boss.y, toPlayer + k * 0.2 + 0.1, 220, 'hyperspace', 13);
          }
        }
      } else if (boss.bossStage === 2) {
        boss.aiTimer = 1.55 * loopCadence;
        const p2 = step % 3;
        if (p2 === 0) {
          // Cross-beam telegraphed lasers radiating from Guardian
          audio.sfxLaserCharge();
          const base = toPlayer;
          this.queueBossLaser(boss.x, boss.y, base, 560, 0.88, 16, '#ff2a55');
          this.queueBossLaser(boss.x, boss.y, base + Math.PI * 0.5, 560, 0.88, 16, '#ff2a55');
        } else if (p2 === 1) {
          // Mortar barrage around player + ring pulse
          audio.sfxMortarLaunch();
          const blasts = 3 + (this.loopIndex >= 2 ? 1 : 0);
          for (let k = 0; k < blasts; k++) {
            const a = toPlayer + (k / blasts) * Math.PI * 2;
            const d = k === 0 ? 0 : 120;
            const pt = findNearestSolidPoint(
              this.stage,
              this.player.x + Math.cos(a) * d,
              this.player.y + Math.sin(a) * d
            );
            this.hazards.push({
              x: pt.x,
              y: pt.y,
              r: 72,
              timer: 0,
              duration: 1.05,
              dmg: 14,
              color: '#ff168a',
              kind: 'mortar',
            });
          }
          for (let k = 0; k < 10; k++) {
            this.spawnEnemyBullet(boss.x, boss.y, toPlayer + (k / 10) * Math.PI * 2, 230, boss.freq, 13);
          }
          boss.freq = boss.freq === 'lucid' ? 'hyperspace' : 'lucid';
        } else {
          const span = isBreak ? 3 : 2;
          for (let k = -span; k <= span; k++) {
            this.spawnEnemyBullet(boss.x, boss.y, toPlayer + k * 0.19, 285, 'lucid', 13);
            this.spawnEnemyBullet(boss.x, boss.y, toPlayer + k * 0.19 + 0.095, 225, 'hyperspace', 13);
          }
        }
      } else {
        // Phase 3: Accelerating Spiral Dual-Freq Ring + 4-Beam Star Laser + Mortar Follow-up
        boss.aiTimer = 1.28 * loopCadence;
        const p3 = step % 3;
        if (p3 === 0) {
          this.bossSpiralOffset += 0.34;
          const count = 12 + (isBreak ? 4 : 0) + Math.min(4, this.loopIndex - 1);
          for (let k = 0; k < count; k++) {
            const a = this.bossSpiralOffset + (k / count) * Math.PI * 2;
            const freq: Frequency = k % 2 === 0 ? 'lucid' : 'hyperspace';
            this.spawnEnemyBullet(boss.x, boss.y, a, k % 2 === 0 ? 255 : 210, freq, 14);
          }
        } else if (p3 === 1) {
          audio.sfxLaserCharge();
          const rot = this.bossSpiralOffset * 0.5 + (step * 0.25);
          for (let k = 0; k < 2; k++) {
            this.queueBossLaser(boss.x, boss.y, rot + k * (Math.PI * 0.5), 580, 0.9, 17, '#ffd500');
          }
          this.queueBossLaser(boss.x, boss.y, rot + Math.PI * 0.25, 580, 0.9, 17, '#ff168a');
        } else {
          audio.sfxMortarLaunch();
          for (let k = 0; k < 3; k++) {
            const a = toPlayer + k * ((Math.PI * 2) / 3);
            const pt = findNearestSolidPoint(
              this.stage,
              this.player.x + Math.cos(a) * (k === 0 ? 0 : 115),
              this.player.y + Math.sin(a) * (k === 0 ? 0 : 115)
            );
            this.hazards.push({
              x: pt.x,
              y: pt.y,
              r: 74,
              timer: 0,
              duration: 1.0,
              dmg: 15,
              color: '#ff168a',
              kind: 'mortar',
            });
          }
          for (let k = -3; k <= 3; k++) {
            this.spawnEnemyBullet(boss.x, boss.y, toPlayer + k * 0.17, 290, 'hyperspace', 13);
          }
        }
      }
    }
  }

  private spawnEnemyBullet(
    x: number,
    y: number,
    angle: number,
    speed: number,
    freq: Frequency,
    dmg: number
  ): void {
    this.bullets.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: 8.5,
      fromPlayer: false,
      freq,
      dmg,
      life: 4.0,
      hitIds: new Set(),
      hitMirrors: new Set(),
      trail: [],
    });
  }

  private updateBullets(dt: number): void {
    const p = this.player;
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.bullets.splice(i, 1);
        continue;
      }

      // Homing guidance for Breakthrough Nova shards OR Hyper-Fixation locked target!
      if (b.fromPlayer && this.enemies.length > 0) {
        if (b.isHoming) {
          let nearest = this.enemies[0];
          let bestD = 9999;
          for (const e of this.enemies) {
            const d = Math.hypot(e.x - b.x, e.y - b.y);
            if (d < bestD) {
              bestD = d;
              nearest = e;
            }
          }
          const desired = Math.atan2(nearest.y - b.y, nearest.x - b.x);
          const cur = Math.atan2(b.vy, b.vx);
          const spd = Math.hypot(b.vx, b.vy);
          const nextA = cur + this.wrapAngle(desired - cur) * Math.min(1, dt * 6.5);
          b.vx = Math.cos(nextA) * spd;
          b.vy = Math.sin(nextA) * spd;
        } else if (this.mods.hasHyperFixation && this.fixationHits >= 3) {
          const locked = this.enemies.find((e) => e.id === this.fixationTargetId);
          if (locked && !b.hitIds.has(locked.id)) {
            const desired = Math.atan2(locked.y - b.y, locked.x - b.x);
            const cur = Math.atan2(b.vy, b.vx);
            const spd = Math.hypot(b.vx, b.vy);
            const nextA = cur + this.wrapAngle(desired - cur) * Math.min(1, dt * 8.5);
            b.vx = Math.cos(nextA) * spd;
            b.vy = Math.sin(nextA) * spd;
          }
        }
      }

      // Setting Relic (Box Fan White Noise): slows nearby enemy bullets 30% & curves them gently off-line!
      let bulletDt = dt;
      if (!b.fromPlayer && this.mods.hasBoxFan) {
        const dPlayer = Math.hypot(b.x - p.x, b.y - p.y);
        if (dPlayer < 230) {
          bulletDt = dt * 0.7;
          const awayA = Math.atan2(b.y - p.y, b.x - p.x);
          b.vx += Math.cos(awayA + Math.PI * 0.45) * 145 * dt;
          b.vy += Math.sin(awayA + Math.PI * 0.45) * 145 * dt;
        }
      }

      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > 6) b.trail.shift();

      b.x += b.vx * bulletDt;
      b.y += b.vy * bulletDt;

      const tryOrigamiBounce = (): boolean => {
        if (!b.fromPlayer || (b.bouncesLeft ?? 0) <= 0) return false;
        b.bouncesLeft!--;
        b.isHoming = true;
        b.freq = 'hyperspace';
        b.hitIds.clear();
        b.life = Math.max(b.life, 0.72);
        const spd = Math.hypot(b.vx, b.vy) || 1200;
        let aimAng = Math.atan2(-b.vy, -b.vx);
        if (this.enemies.length > 0) {
          let best = this.enemies[0];
          let bestD = Infinity;
          for (const e of this.enemies) {
            const d = Math.hypot(e.x - b.x, e.y - b.y);
            if (d < bestD) {
              bestD = d;
              best = e;
            }
          }
          aimAng = Math.atan2(best.y - b.y, best.x - b.x);
        }
        b.vx = Math.cos(aimAng) * Math.min(1300, spd);
        b.vy = Math.sin(aimAng) * Math.min(1300, spd);
        b.x = Math.max(24, Math.min(this.stage.worldW - 24, b.x));
        b.y = Math.max(24, Math.min(this.stage.worldH - 24, b.y));
        this.spawnParticles(b.x, b.y, '#ff33b8', 7, 'spark');
        return true;
      };

      if (b.x < 10 || b.x > this.stage.worldW - 10 || b.y < 10 || b.y > this.stage.worldH - 10) {
        if (tryOrigamiBounce()) continue;
        if (b.x < -30 || b.x > this.stage.worldW + 30 || b.y < -30 || b.y > this.stage.worldH + 30) {
          this.bullets.splice(i, 1);
          continue;
        }
      }

      // Cover Pillar collision
      let pillarHit = false;
      for (const pil of this.stage.pillars) {
        if (pil.hp <= 0) continue;
        if (
          b.x + b.r > pil.x &&
          b.x - b.r < pil.x + pil.w &&
          b.y + b.r > pil.y &&
          b.y - b.r < pil.y + pil.h
        ) {
          const wasAlive = pil.hp > 0;
          pil.hp = Math.max(0, pil.hp - (b.fromPlayer ? 10 : 8));
          if (wasAlive && pil.hp <= 0) {
            this.addDecal(pil.x + pil.w * 0.5, pil.y + pil.h * 0.5, 42, 'rubble');
            this.spawnParticles(pil.x + pil.w * 0.5, pil.y + pil.h * 0.5, '#7ef9ff', 14, 'splat');
          }
          this.spawnParticles(b.x, b.y, '#00e5ff', 5, 'dot');
          pillarHit = true;
          break;
        }
      }
      if (pillarHit) {
        if (tryOrigamiBounce()) {
          b.x += (b.vx / (Math.hypot(b.vx, b.vy) || 1)) * 16;
          b.y += (b.vy / (Math.hypot(b.vx, b.vy) || 1)) * 16;
          continue;
        }
        this.bullets.splice(i, 1);
        continue;
      }

      if (b.fromPlayer) {
        // 1. Crystal Interaction (default: clean Ricochet; Cast Compounds unlock Prism Split / Nova / Siphon!)
        let splitTriggered = false;
        for (const m of this.stage.mirrors) {
          if (b.hitMirrors.has(m.id)) continue;
          if (Math.hypot(b.x - m.x, b.y - m.y) <= m.r + b.r + 6) {
            b.hitMirrors.add(m.id);
            m.pulse = 1;
            this.triggerCrystalHit(m, b);
            splitTriggered = true;
            break;
          }
        }
        if (splitTriggered) {
          this.bullets.splice(i, 1);
          continue;
        }

        // 1b. Resonant Canister hit (detonates volatile/cryo chain-reaction!)
        let canisterRemoved = false;
        for (const can of this.stage.canisters) {
          if (!can.detonated && Math.hypot(b.x - can.x, b.y - can.y) <= b.r + can.r + 6) {
            this.triggerCanister(can);
            if ((b.pierceLeft ?? 0) > 0) {
              b.pierceLeft!--;
            } else {
              canisterRemoved = true;
              break;
            }
          }
        }
        if (canisterRemoved) {
          this.bullets.splice(i, 1);
          continue;
        }

        // 2. Enemy hit
        let remove = false;
        for (const e of this.enemies) {
          if (b.hitIds.has(e.id)) continue;
          if (Math.hypot(e.x - b.x, e.y - b.y) <= e.r + b.r) {
            b.hitIds.add(e.id);
            const phaseCritBonus =
              this.phase === 'breakthrough' ? 0.22 : this.phase === 'crossing' ? 0.12 : 0;
            const doseCritBonus = this.dosePhase === 'afterglow' ? 0.08 : 0;
            const rollCrit = Math.random() < this.mods.critChance + phaseCritBonus + doseCritBonus;
            const isCrit = !!b.isPrismRay || rollCrit;
            const fixationBonus =
              this.mods.hasHyperFixation && this.fixationHits >= 3 && this.fixationTargetId === e.id
                ? 1.3
                : 1.0;
            const critScale = isCrit && !b.isPrismRay ? this.mods.crossingCritMult : 1.0;
            const dmg = b.dmg * critScale * fixationBonus;

            // Track Hyper-Fixation lock from Cast hits too!
            if (this.mods.hasHyperFixation) {
              if (this.fixationTargetId === e.id) {
                this.fixationHits++;
              } else {
                this.fixationTargetId = e.id;
                this.fixationHits = 1;
              }
              if (this.fixationHits === 3) {
                this.spawnCallout('HYPER-FIXATION LOCKED!', e.x, e.y - 54, '#ff2a9d', '#0b0b10', '#ffffff', 0.84);
              }
            }

            this.addThreshold(2.2);
            // Small crisp gun-impact pushback on enemies hit!
            const bSpd = Math.hypot(b.vx, b.vy) || 1;
            const kb = (e.kind === 'boss' ? 28 : 175) * (e.armor > 0 ? 0.3 : 1.0);
            e.vx += (b.vx / bSpd) * kb;
            e.vy += (b.vy / bSpd) * kb;
            if (this.mods.castHeavyStagger && e.armor <= 0 && e.kind !== 'boss') {
              e.flinchTimer = Math.max(e.flinchTimer, 0.65);
            }
            this.damageEnemy(e, dmg, isCrit, true);
            if (this.mods.castEmpathyRadius > 0) {
              this.applyEmpathyTag(e, this.mods.castEmpathyDuration, this.mods.castEmpathyRadius);
            }

            // Cast Compound (Bloom) OR Synesthesia Reaction: spawns bouncing ricochet shards on hit!
            if ((this.mods.castFractalOrbs || this.mods.castCascadeShards) && !b.isPrismRay) {
              for (let k = 0; k < 2; k++) {
                const a = Math.atan2(b.vy, b.vx) + (k === 0 ? 1.15 : -1.15);
                this.bullets.push({
                  x: b.x,
                  y: b.y,
                  vx: Math.cos(a) * 520,
                  vy: Math.sin(a) * 520,
                  r: 5.5,
                  fromPlayer: true,
                  freq: this.freq,
                  isPrismRay: true,
                  dmg: b.dmg * 0.54,
                  life: 0.65,
                  hitIds: new Set([e.id]),
                  hitMirrors: new Set(),
                  trail: [],
                });
              }
            }

            if ((b.pierceLeft ?? 0) > 0) {
              b.pierceLeft!--;
            } else {
              remove = true;
              break;
            }
          }
        }
        if (remove) {
          this.bullets.splice(i, 1);
        }
      } else {
        // Enemy bullet vs Player — ALWAYS solid & readable! Dodge with Dash, Deflect with Slash, or clear with Ego Death!
        const distP = Math.hypot(p.x - b.x, p.y - b.y);
        if (distP <= b.r + 13) {
          if (p.dashTimer > 0) {
            // Perfect Phase Dash through a bullet!
            this.perfectDodgesRun++;
            if (this.mods.dashPerfectSlowMo && this.slowMoTimer <= 0) {
              this.slowMoTimer = 0.42;
            }
            if (this.mods.dashPerfectCastRefund && this.castCharges < this.maxCastCharges) {
              this.castCharges = Math.min(this.maxCastCharges, this.castCharges + 1);
            }
            if (this.mods.dashEmpathyDodgeHeal > 0) {
              this.healPlayer(this.mods.dashEmpathyDodgeHeal);
            }
            if (this.mods.dashDodgeLinkRadius > 0) {
              for (const e of this.enemies) {
                if (Math.hypot(e.x - p.x, e.y - p.y) <= this.mods.dashDodgeLinkRadius + e.r) {
                  this.applyEmpathyTag(e, 5.5, 0);
                  e.slowTimer = Math.max(e.slowTimer, 2.2);
                }
              }
              this.particles.push({
                x: p.x,
                y: p.y,
                vx: 0,
                vy: 0,
                r: this.mods.dashDodgeLinkRadius,
                color: '#ff7a45',
                life: 0.34,
                maxLife: 0.34,
                shape: 'ring',
              });
            }
            this.bumpSync(0.4);
            this.addThreshold(9.0);
            audio.sfxParry();
            this.spawnCallout(
              this.mods.dashPerfectCastRefund ? 'PHASE DODGE · +1 CAST!!' : 'PHASE DODGE!! +9%',
              p.x,
              p.y - 34,
              '#00e5ff',
              '#0b0b10',
              '#ffffff',
              0.95
            );
            this.bullets.splice(i, 1);
            continue;
          }
          if (p.invulnTimer <= 0 && p.fallingTimer <= 0) {
            this.damagePlayer(b.dmg, 'HIT');
            this.bullets.splice(i, 1);
          }
        }
      }
    }
  }

  private triggerCrystalHit(
    mirror: { id: string; x: number; y: number; r: number },
    inBullet: InternalBullet
  ): void {
    audio.sfxPrismSplit();
    this.bumpSync(0.25);
    this.addThreshold(4.5);
    this.shakeMag = Math.max(this.shakeMag, 4.5);

    const hasPrism = this.mods.crystalPrismRank > 0;
    const hasNova = this.mods.crystalNovaRank > 0;
    const hasSiphon = this.mods.crystalSiphonRank > 0;
    const hasEmpathy = this.mods.castEmpathyRadius > 0;

    const sorted = [...this.enemies].sort(
      (a, b) =>
        Math.hypot(a.x - mirror.x, a.y - mirror.y) -
        Math.hypot(b.x - mirror.x, b.y - mirror.y)
    );

    // Default (no Crystal Cast boon yet): clean single Ricochet bank-shot toward nearest enemy!
    if (!hasPrism && !hasNova && !hasSiphon && !hasEmpathy) {
      this.spawnParticles(mirror.x, mirror.y, '#00e5ff', 8, 'spark');
      const tgt = sorted[0];
      const ang = tgt
        ? Math.atan2(tgt.y - mirror.y, tgt.x - mirror.x)
        : Math.atan2(inBullet.vy, inBullet.vx) + Math.PI * 0.75;
      this.bullets.push({
        x: mirror.x + Math.cos(ang) * (mirror.r + 6),
        y: mirror.y + Math.sin(ang) * (mirror.r + 6),
        vx: Math.cos(ang) * 760,
        vy: Math.sin(ang) * 760,
        r: 8.5,
        fromPlayer: true,
        freq: this.freq,
        isPrismRay: true,
        dmg: inBullet.dmg * this.mods.mirrorDamageMult,
        life: 1.2,
        hitIds: new Set(),
        hitMirrors: new Set([mirror.id]),
        trail: [],
      });
      this.spawnCallout('RICOCHET!', mirror.x, mirror.y - 30, '#00e5ff', '#0b0b10', '#ffffff', 0.78);
      return;
    }

    // 1. Mantis Boon: PRISM SPLIT — refracts into homing laser beams!
    if (hasPrism) {
      const rank = this.mods.crystalPrismRank;
      const phaseRays = this.phase === 'breakthrough' ? 1 : 0;
      const rayCount = 2 + rank + phaseRays;
      const baseDmg = inBullet.dmg * this.mods.mirrorDamageMult;
      const colors = ['#ffd500', '#34f5a8', '#00f0ff', '#c6ff00'];
      const baseAng = Math.atan2(inBullet.vy, inBullet.vx);
      this.spawnParticles(mirror.x, mirror.y, '#ffd500', 14, 'spark');
      this.spawnCallout('PRISM SPLIT!!', mirror.x, mirror.y - 36, '#ffd500', '#0b0b10', '#ffffff', 0.94);

      for (let i = 0; i < rayCount; i++) {
        let ang: number;
        let targetDist = 420;
        if (sorted.length > 0) {
          const tgt = sorted[i % sorted.length];
          const isExtraBounce = i >= sorted.length;
          ang = Math.atan2(tgt.y - mirror.y, tgt.x - mirror.x) + (isExtraBounce ? (i % 2 === 0 ? 0.06 : -0.06) : 0);
          targetDist = Math.hypot(tgt.x - mirror.x, tgt.y - mirror.y);
          this.damageEnemy(tgt, isExtraBounce ? baseDmg * 0.42 : baseDmg, true, !isExtraBounce);
          if (hasEmpathy) {
            this.applyEmpathyTag(tgt, this.mods.castEmpathyDuration, this.mods.castEmpathyRadius * 0.75);
          }
        } else {
          ang = baseAng + (i - (rayCount - 1) * 0.5) * 0.42;
        }
        this.beams.push({
          x1: mirror.x,
          y1: mirror.y,
          x2: mirror.x + Math.cos(ang) * Math.min(540, Math.max(220, targetDist)),
          y2: mirror.y + Math.sin(ang) * Math.min(540, Math.max(220, targetDist)),
          color: colors[i % colors.length],
          life: 0.24,
          maxLife: 0.24,
          width: 7,
        });
      }
    }

    // 1B. Empathogen Cast: EMPATHY PRISM LINK / HIVEMIND PRISM — chains coral beams that tag foes together!
    if (hasEmpathy) {
      const hmR = this.mods.castHivemindRadius;
      const targets =
        hmR > 0
          ? sorted.filter((e) => Math.hypot(e.x - mirror.x, e.y - mirror.y) <= hmR + e.r)
          : sorted
              .filter((e) => Math.hypot(e.x - mirror.x, e.y - mirror.y) <= 560 + e.r)
              .slice(0, 3 + this.mods.castEmpathyPrismTargets);
      const chainDmg = inBullet.dmg * 0.72 * this.mods.mirrorDamageMult;
      this.spawnParticles(mirror.x, mirror.y, '#ff7a45', 14, 'spark');
      this.particles.push({
        x: mirror.x,
        y: mirror.y,
        vx: 0,
        vy: 0,
        r: hmR > 0 ? hmR : 220,
        color: '#ff7a45',
        life: 0.34,
        maxLife: 0.34,
        shape: 'ring',
      });
      for (const tgt of targets) {
        this.beams.push({
          x1: mirror.x,
          y1: mirror.y,
          x2: tgt.x,
          y2: tgt.y,
          color: '#ff7a45',
          life: 0.26,
          maxLife: 0.26,
          width: 6.5,
        });
        this.applyEmpathyTag(tgt, this.mods.castEmpathyDuration, this.mods.castEmpathyRadius * 0.75);
        this.damageEnemy(tgt, chainDmg, false, true);
      }
      this.spawnCallout(
        hmR > 0 ? 'HIVEMIND PRISM!!' : 'EMPATHY PRISM!!',
        mirror.x,
        mirror.y - 42,
        '#ff7a45',
        '#0b0b10',
        '#ffffff',
        0.94
      );
    }

    // 2. Bloom (Psych) Crystal Nova — exact 190 / 255 / 330px shock-ring around the crystal!
    if (hasNova) {
      const rank = Math.min(3, this.mods.crystalNovaRank);
      const novaR = [0, 190, 255, 330][rank] ?? 190;
      const novaDmg = inBullet.dmg * (0.95 + rank * 0.3) * this.mods.mirrorDamageMult;
      this.shakeMag = Math.max(this.shakeMag, 8);
      this.particles.push({
        x: mirror.x,
        y: mirror.y,
        vx: 0,
        vy: 0,
        r: novaR,
        color: '#ff168a',
        life: 0.32,
        maxLife: 0.32,
        shape: 'ring',
      });
      this.spawnParticles(mirror.x, mirror.y, '#ff168a', 14, 'spark');
      this.spawnCallout('CRYSTAL NOVA!!', mirror.x, mirror.y - 44, '#ff168a', '#ffd500', '#0b0b10', 0.92);
      for (const e of this.enemies) {
        const d = Math.hypot(e.x - mirror.x, e.y - mirror.y);
        if (d <= novaR + e.r) {
          this.damageEnemy(e, novaDmg, true, true);
        }
      }
    }

    // 3. Field Log Boon: CRYSTAL SIPHON — huge gravity vortex that vacuums foes inward!
    if (hasSiphon) {
      const rank = this.mods.crystalSiphonRank;
      const pullR = 230 + rank * 55; // 285 / 340 / 395px
      const siphonDmg = inBullet.dmg * (0.75 + rank * 0.35) * this.mods.mirrorDamageMult;
      this.particles.push({
        x: mirror.x,
        y: mirror.y,
        vx: 0,
        vy: 0,
        r: pullR * 0.78,
        color: '#00e5ff',
        life: 0.38,
        maxLife: 0.38,
        shape: 'ring',
      });
      this.spawnParticles(mirror.x, mirror.y, '#00e5ff', 16, 'spark');
      for (const e of this.enemies) {
        const dx = mirror.x - e.x;
        const dy = mirror.y - e.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d <= pullR + e.r) {
          if (e.kind !== 'boss') {
            const pull = e.armor > 0 ? 170 : 460;
            e.vx += (dx / d) * pull;
            e.vy += (dy / d) * pull;
          }
          this.damageEnemy(e, siphonDmg, false, true);
        }
      }
      this.spawnCallout('SIPHON VORTEX!!', mirror.x, mirror.y - 32, '#00e5ff', '#0b0b10', '#ffffff', 0.88);
    }
  }

  private applyEmpathyTag(
    primary: InternalEnemy,
    duration: number,
    propagateRadius: number
  ): void {
    if (primary.hp <= 0) return;
    primary.empathyTimer = Math.max(primary.empathyTimer, duration);
    audio.sfxEmpathyLink();
    this.particles.push({
      x: primary.x,
      y: primary.y,
      vx: 0,
      vy: 0,
      r: primary.r + 24,
      color: '#ff7a45',
      life: 0.28,
      maxLife: 0.28,
      shape: 'ring',
    });
    if (propagateRadius > 0) {
      for (const other of this.enemies) {
        if (other.id === primary.id || other.hp <= 0) continue;
        if (Math.hypot(other.x - primary.x, other.y - primary.y) <= propagateRadius + other.r) {
          other.empathyTimer = Math.max(other.empathyTimer, duration);
          this.beams.push({
            x1: primary.x,
            y1: primary.y,
            x2: other.x,
            y2: other.y,
            color: '#ff7a45',
            life: 0.22,
            maxLife: 0.22,
            width: 4.5,
          });
        }
      }
    }
  }

  private damageEnemy(
    e: InternalEnemy,
    dmg: number,
    isCrit: boolean,
    grantsThreshold = true,
    isFinisher = false,
    fromSharedLink = false,
    bossHitCapPct = 0.11,
    isSlashHit = false
  ): void {
    if (e.kind === 'boss' && e.phaseInvulnTimer > 0) {
      this.spawnDamageNumber(e.x, e.y - 24, 'PHASE SHIELD', '#ffd54f', 1.0, false);
      return;
    }

    e.hitFlash = 0.11;
    if (!fromSharedLink) {
      this.bumpSync(isCrit ? 0.16 : 0.08);
    }

    // Armored Elites absorb damage into their golden Aegis barrier first!
    if (e.armor > 0) {
      const linkedShred =
        isSlashHit && e.empathyTimer > 0 ? this.mods.slashLinkedArmorShred : 0;
      const shredMult =
        (isFinisher ? 1.45 : isCrit ? 1.2 : 1.0) * (this.mods.armorShredMult + linkedShred);
      const armorDmg = dmg * shredMult;
      e.armor = Math.max(0, e.armor - armorDmg);
      this.spawnDamageNumber(
        e.x,
        e.y - 16,
        fromSharedLink ? `♥🛡${Math.round(armorDmg)}` : `🛡${Math.round(armorDmg)}`,
        fromSharedLink ? '#ff7a45' : '#ffd54f',
        0.92,
        false
      );
      if (e.isDummy) {
        this.recordSandboxHit(armorDmg);
      }
      this.spawnParticles(e.x, e.y, '#ffd500', isFinisher ? 14 : 8, 'spark');
      if (e.armor <= 0) {
        audio.sfxArmorBreak();
        e.staggerTimer = 1.75;
        e.telegraph = 0;
        e.dashTime = 0;
        e.blinkWindup = 0;
        if (e.kind === 'sentinel') {
          e.laserPhase = 'idle';
          e.laserTimer = 0;
          this.lasers = this.lasers.filter((l) => l.ownerId !== e.id);
        }
        this.hitStop = 0.055;
        this.shakeMag = Math.max(this.shakeMag, 12);
        if (grantsThreshold) this.addThreshold(12.0);
        if (this.mods.mantisArmorHeal > 0) {
          this.healPlayer(this.mods.mantisArmorHeal);
        }
        this.spawnParticles(e.x, e.y, '#ffd500', 22, 'spark');
        this.spawnParticles(e.x, e.y, '#ff168a', 12, 'splat');
        this.spawnCallout(
          'ARMOR BREAK!!',
          e.x,
          e.y - 42,
          '#ffd500',
          '#0b0b10',
          '#ffffff',
          1.12
        );
      } else if (!fromSharedLink) {
        audio.sfxArmorHit();
        if (isFinisher || e.isDummy) {
          this.spawnCallout(`${Math.round(armorDmg)} AEGIS`, e.x, e.y - 24, '#ffd500', '#0b0b10', '#ffffff', 0.74);
        }
      }
      return;
    }

    const staggerBonus = e.staggerTimer > 0 ? this.mods.staggerBonusMult : 1.0;
    let finalDmg = dmg * staggerBonus;
    if (e.kind === 'boss') {
      finalDmg = Math.min(finalDmg, Math.max(1, Math.round(e.maxHp * bossHitCapPct)));
    }

    let triggeredPhaseGate = false;
    if (e.isDummy) {
      this.recordSandboxHit(finalDmg);
      e.hp = e.maxHp; // Infinite HP!
    } else if (e.kind === 'boss') {
      if (e.isMiniboss) {
        const gateHp = e.maxHp * 0.5;
        if (e.bossStage === 1 && e.hp - finalDmg <= gateHp) {
          e.hp = Math.ceil(gateHp);
          e.bossStage = 2;
          e.phaseInvulnTimer = 1.05;
          triggeredPhaseGate = true;
        } else {
          e.hp -= finalDmg;
        }
      } else {
        const g1 = e.maxHp * 0.68;
        const g2 = e.maxHp * 0.34;
        if (e.bossStage === 1 && e.hp - finalDmg <= g1) {
          e.hp = Math.ceil(g1);
          e.bossStage = 2;
          e.phaseInvulnTimer = 1.05;
          triggeredPhaseGate = true;
        } else if (e.bossStage === 2 && e.hp - finalDmg <= g2) {
          e.hp = Math.ceil(g2);
          e.bossStage = 3;
          e.phaseInvulnTimer = 1.05;
          triggeredPhaseGate = true;
        } else {
          e.hp -= finalDmg;
        }
      }
      this.peakHitRun = Math.max(this.peakHitRun, Math.round(finalDmg));
    } else {
      e.hp -= finalDmg;
      this.peakHitRun = Math.max(this.peakHitRun, Math.round(finalDmg));
    }

    if (fromSharedLink) {
      this.spawnDamageNumber(e.x, e.y - 22, `♥${Math.round(finalDmg)}`, '#ff7a45', 0.92, false);
    } else {
      this.spawnDamageNumber(
        e.x,
        e.y - 18,
        isCrit || isFinisher ? `${Math.round(finalDmg)}!` : `${Math.round(finalDmg)}`,
        isCrit || isFinisher ? '#ffd500' : '#ffffff',
        isFinisher ? 1.32 : isCrit ? 1.18 : 0.95,
        isCrit || isFinisher
      );
      audio.sfxHit();
    }

    if (triggeredPhaseGate) {
      this.triggerBossPhaseTransition(e);
    }

    // Non-recursive Empathogen shared sympathetic damage to all other Linked foes!
    if (!fromSharedLink && e.empathyTimer > 0 && finalDmg > 1) {
      const share = this.mods.castEmpathyShare > 0 ? this.mods.castEmpathyShare : 0.25;
      const linkedOthers = this.enemies.filter(
        (other) => other.id !== e.id && other.hp > 0 && other.empathyTimer > 0
      );
      for (const other of linkedOthers) {
        const sharedDmg = finalDmg * share * (other.kind === 'boss' ? 0.45 : 1.0);
        if (sharedDmg < 1) continue;
        this.beams.push({
          x1: e.x,
          y1: e.y,
          x2: other.x,
          y2: other.y,
          color: '#ff7a45',
          life: 0.18,
          maxLife: 0.18,
          width: 3.5,
        });
        this.damageEnemy(other, sharedDmg, false, false, false, true);
      }
    }

    // Unarmored foes (no Aegis!) get flinched & have active attacks interrupted!
    if (!fromSharedLink && e.hp > 0 && e.kind !== 'boss' && grantsThreshold) {
      const wasAttacking =
        e.telegraph > 0.02 ||
        e.dashTime > 0 ||
        (e.blinkWindup ?? 0) > 0 ||
        (e.kind === 'sentinel' && !!e.laserPhase && e.laserPhase !== 'idle');

      e.flinchTimer = Math.max(e.flinchTimer, isFinisher ? 0.48 : 0.26);
      e.telegraph = 0;
      e.dashTime = 0;
      e.dashVx = 0;
      e.dashVy = 0;
      e.blinkWindup = 0;
      e.aiTimer = Math.max(e.aiTimer, 0.72);
      if (e.kind === 'sentinel' && e.laserPhase && e.laserPhase !== 'idle') {
        e.laserPhase = 'idle';
        e.laserTimer = 0;
        this.lasers = this.lasers.filter((l) => l.ownerId !== e.id);
      }
      if (wasAttacking) {
        this.spawnParticles(e.x, e.y, '#00e5ff', 7, 'spark');
        this.spawnCallout(
          'INTERRUPT!',
          e.x,
          e.y - 38,
          '#00e5ff',
          '#0b0b10',
          '#ffffff',
          0.76
        );
      }
    }

    const splatColor = fromSharedLink
      ? '#ff7a45'
      : isCrit
        ? '#ffd500'
        : this.freq === 'lucid'
          ? '#00e5ff'
          : '#ff168a';
    this.spawnParticles(e.x, e.y, splatColor, isCrit ? 12 : 6, 'splat');

    if (!fromSharedLink && (isCrit || isFinisher || e.isDummy)) {
      if (isCrit || isFinisher) {
        hapticPulse('crit');
      }
      this.spawnCallout(
        isFinisher
          ? `${Math.round(finalDmg)} CLEAVE!!`
          : isCrit
            ? `${Math.round(finalDmg)}!!`
            : `${Math.round(finalDmg)}`,
        e.x,
        e.y - 24,
        isCrit || isFinisher ? '#ffd500' : '#14172a',
        isCrit || isFinisher ? '#0b0b10' : '#ffffff',
        '#ffffff',
        isFinisher ? 0.88 : isCrit ? 0.78 : 0.68
      );
    }

    if (e.hp <= 0) {
      if (!e.isDummy) this.killsRun++;
      audio.sfxKill();
      if (grantsThreshold) {
        this.addThreshold(e.isElite ? 8.5 : 5.0);
      }
      if (this.castCharges < this.maxCastCharges) {
        this.castCharges = Math.min(this.maxCastCharges, this.castCharges + 1);
        this.spawnCallout('+1 CAST ◈', e.x, e.y - 44, '#ffd500', '#0b0b10', '#ffffff', 0.76);
      }
      if (e.empathyTimer > 0) {
        if (this.mods.castLinkedKillRefund && this.linkedKillRefundCd <= 0) {
          this.linkedKillRefundCd = 1.2;
          this.castCharges = Math.min(this.maxCastCharges, this.castCharges + 1);
          this.spawnCallout('RESONANCE +1 ◈', e.x, e.y - 58, '#ff7a45', '#0b0b10', '#ffffff', 0.8);
        }
        if (this.mods.slashLinkedKillSurge > 0) {
          this.addThreshold(this.mods.slashLinkedKillSurge);
          this.healPlayer(4);
        }
      }
      this.shakeMag = Math.max(this.shakeMag, e.kind === 'boss' ? 18 : e.isElite ? 11 : 7);
      const phaseTraceMult = this.phase === 'breakthrough' ? 1.5 : 1.0;
      const doseTraceMult = this.dosePhase === 'peak' ? 1.18 : 1.0;
      const chainTraceMult = 1 + this.breathChain * 0.25;
      const loopTraceMult = 1 + (this.loopIndex - 1) * 0.35;
      this.tracesEarnedChamber += Math.round(
        (e.kind === 'boss' ? 35 : e.isElite ? 10 : 4) *
          this.mods.traceDropMult *
          phaseTraceMult *
          doseTraceMult *
          chainTraceMult *
          loopTraceMult
      );
      this.spawnParticles(e.x, e.y, '#0b0b10', 10, 'splat');
      this.spawnParticles(e.x, e.y, splatColor, 14, 'spark');
      if (e.kind === 'boss') {
        const shatterMsg =
          e.bossVariant === 'ch2_boss'
            ? "OBSERVER'S LENS SHATTERED!!"
            : e.bossVariant === 'ch2_miniboss'
              ? 'KALEIDOSCOPE SHATTERED!!'
              : e.bossVariant === 'ch1_miniboss'
                ? 'CALIBRATOR SHATTERED!!'
                : 'DEFAULT MODE SHATTERED!!';
        this.spawnCallout(shatterMsg, e.x, e.y - 30, '#c6ff00', '#0b0b10', '#ffffff', 1.25);
      }
    }
  }

  private recordSandboxHit(dmg: number): void {
    const rounded = Math.round(dmg);
    this.sandboxLastHit = rounded;
    this.sandboxTotalDmg += rounded;
    this.sandboxHits.push({ t: this.time, dmg });
  }

  private computeSandboxDps(): number {
    const cutoff = this.time - 3.0;
    while (this.sandboxHits.length > 0 && this.sandboxHits[0].t < cutoff) {
      this.sandboxHits.shift();
    }
    if (this.sandboxHits.length === 0) return 0;
    let sum = 0;
    for (const h of this.sandboxHits) sum += h.dmg;
    const span = Math.max(0.75, Math.min(3.0, this.time - this.sandboxHits[0].t + 0.35));
    return Math.round(sum / span);
  }

  private damagePlayer(dmg: number, label: string): void {
    const p = this.player;

    // Set Relic (Letting Go): Phase Shield negates incoming hit & heals 12 HP!
    if (this.lettingGoShield && label !== 'VOID FALL') {
      this.lettingGoShield = false;
      this.lettingGoCooldown = 10.0;
      p.invulnTimer = 0.8;
      audio.sfxParry();
      this.particles.push({
        x: p.x,
        y: p.y,
        vx: 0,
        vy: 0,
        r: 90,
        color: '#00e5ff',
        life: 0.36,
        maxLife: 0.36,
        shape: 'ring',
      });
      this.spawnCallout('PHASED THROUGH!!', p.x, p.y - 44, '#00e5ff', '#0b0b10', '#ffffff', 0.96);
      this.healPlayer(12);
      return;
    }

    const loopDmgMult =
      label !== 'VOID FALL' && label !== 'SELF TEST'
        ? Math.min(2.3, 1 + (this.loopIndex - 1) * 0.18)
        : 1.0;
    const empathyDrMult =
      this.dashDrTimer > 0 && this.mods.dashEmpathyDr > 0 && label !== 'VOID FALL'
        ? 1 - this.mods.dashEmpathyDr
        : 1.0;
    const appliedDmg = Math.max(1, Math.round(dmg * loopDmgMult * empathyDrMult));
    p.hp = Math.max(0, p.hp - appliedDmg);
    p.hitFlash = 0.18;
    this.playerHurtFlash = 1.0;
    const calmBonus = this.mods.mantisCalmRank > 0 ? Math.min(0.9, this.mods.mantisCalmRank * 0.42) : 0;
    p.invulnTimer = 0.75 + calmBonus;
    if (this.mods.mantisCalmRank > 0 && p.hp > 0 && label !== 'SELF TEST') {
      this.slowMoTimer = Math.max(this.slowMoTimer, 0.52);
    }
    this.shakeMag = Math.max(this.shakeMag, 10);
    this.syncMult = Math.max(1.0, +(this.syncMult * 0.72).toFixed(2));
    audio.sfxHurt();
    hapticPulse('hurt');
    this.spawnParticles(p.x, p.y, '#ff168a', 12, 'splat');

    // Setting Relic (Glass of Water): once per chamber below 30% HP, calm slow-mo splash + heal 18 HP!
    if (
      this.mods.hasNightstandWater &&
      !this.waterUsedChamber &&
      p.hp > 0 &&
      p.hp <= p.maxHp * 0.3
    ) {
      this.waterUsedChamber = true;
      this.slowMoTimer = 0.65;
      for (const e of this.enemies) {
        e.slowTimer = Math.max(e.slowTimer, 2.5);
      }
      this.particles.push({
        x: p.x,
        y: p.y,
        vx: 0,
        vy: 0,
        r: 220,
        color: '#34f5a8',
        life: 0.45,
        maxLife: 0.45,
        shape: 'ring',
      });
      this.spawnCallout('GLASS OF WATER · CALM WAVE!', p.x, p.y - 54, '#34f5a8', '#0b0b10', '#ffffff', 0.95);
      this.healPlayer(18);
    }

    if (p.hp <= 0) {
      if (this.chamberMode === 'sandbox') {
        p.hp = 1;
        this.spawnCallout('SANDBOX 1 HP FLOOR', p.x, p.y - 42, '#ffd54f', '#0b0b10', '#ffffff', 0.85);
      } else if (this.deathDefianceLeft > 0) {
        this.deathDefianceLeft--;
        p.hp = Math.max(25, Math.round(p.maxHp * 0.38));
        p.invulnTimer = 1.8;
        this.bullets = this.bullets.filter((b) => b.fromPlayer);
        this.triggerEgoDeath(true);
        this.spawnCallout(
          'SECOND THRESHOLD!!',
          p.x,
          p.y - 84,
          '#ffd500',
          '#0b0b10',
          '#ffffff',
          1.2
        );
      } else {
        this.paused = true;
        this.callbacks.onPlayerDefeated({
          tracesEarned: this.tracesEarnedChamber,
          egoDeaths: this.egoDeathsChamber,
        });
      }
    } else if (label !== 'VOID FALL') {
      this.spawnCallout(`-${appliedDmg}`, p.x, p.y - 28, '#ff168a', '#ffffff', '#0b0b10', 0.8);
    }
    this.emitHud();
  }

  private updateMirrorsAndBeams(dt: number): void {
    for (const m of this.stage.mirrors) {
      m.angle += dt * 1.1;
      if (m.pulse > 0) m.pulse = Math.max(0, m.pulse - dt * 3.5);
    }
    for (let i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].life -= dt;
      if (this.beams[i].life <= 0) this.beams.splice(i, 1);
    }
  }

  private updateFallingUnits(dt: number): void {
    for (let i = this.falling.length - 1; i >= 0; i--) {
      this.falling[i].t += dt * 1.45;
      if (this.falling[i].t >= 1) this.falling.splice(i, 1);
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= Math.pow(0.12, dt);
      pt.vy *= Math.pow(0.12, dt);
    }
  }

  private updateCallouts(dt: number): void {
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      this.callouts[i].life -= dt;
      if (this.callouts[i].life <= 0) this.callouts.splice(i, 1);
    }
  }

  private updateShake(dt: number): void {
    if (this.shakeMag > 0.2) {
      this.shakeX = (Math.random() - 0.5) * 2 * this.shakeMag;
      this.shakeY = (Math.random() - 0.5) * 2 * this.shakeMag;
      this.shakeMag *= Math.pow(0.002, dt);
    } else {
      this.shakeMag = 0;
      this.shakeX = 0;
      this.shakeY = 0;
    }
  }

  private spawnParticles(
    x: number,
    y: number,
    color: string,
    count: number,
    shape: 'dot' | 'spark' | 'splat'
  ): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 240;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: shape === 'splat' ? 3.5 + Math.random() * 4.5 : 3 + Math.random() * 4,
        color,
        ink: shape === 'splat',
        life: 0.22 + Math.random() * 0.24,
        maxLife: 0.46,
        shape,
      });
    }
  }

  private spawnCallout(
    text: string,
    x: number,
    y: number,
    bg: string,
    fg: string,
    stroke: string,
    scale: number
  ): void {
    let cy = Math.max(70, Math.min(this.stage.worldH - 70, y));
    for (const existing of this.callouts) {
      if (Math.hypot(existing.x - x, existing.y - cy) < 110) {
        cy = Math.max(60, cy - 42);
      }
    }
    this.callouts.push({
      text,
      x: Math.max(120, Math.min(this.stage.worldW - 120, x)),
      y: cy,
      bg,
      fg,
      stroke,
      tilt: (Math.random() - 0.5) * 0.14 - 0.04,
      life: 0.92,
      maxLife: 0.92,
      scale,
    });
  }

  private resolveCircleRect(
    body: { x: number; y: number },
    r: number,
    rx: number,
    ry: number,
    rw: number,
    rh: number
  ): void {
    const cx = Math.max(rx, Math.min(body.x, rx + rw));
    const cy = Math.max(ry, Math.min(body.y, ry + rh));
    const dx = body.x - cx;
    const dy = body.y - cy;
    const dist = Math.hypot(dx, dy);
    if (dist < r && dist > 0.001) {
      const push = r - dist;
      body.x += (dx / dist) * push;
      body.y += (dy / dist) * push;
    }
  }

  private wrapAngle(a: number): number {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  private emitHud(): void {
    const boss = this.enemies.find((e) => e.kind === 'boss');
    const loopTag = this.loopIndex > 1 ? ` · LOOP ${this.loopIndex}` : '';
    const bossLabel = boss
      ? boss.bossVariant === 'ch2_boss'
        ? `THE OBSERVER'S LENS${loopTag}`
        : boss.bossVariant === 'ch2_miniboss'
          ? `MID-BOSS: THE KALEIDOSCOPE WARDEN${loopTag}`
          : boss.bossVariant === 'ch1_miniboss'
            ? `MID-BOSS: THE CALIBRATOR${loopTag}`
            : `THE DEFAULT MODE${loopTag}`
      : null;
    this.callbacks.onHudUpdate({
      hp: Math.ceil(this.player.hp),
      maxHp: this.player.maxHp,
      castCharges: this.castCharges,
      maxCastCharges: this.maxCastCharges,
      comboStep: this.comboStep,
      weaponId: this.mods.weapon.id,
      weaponName: this.mods.weapon.name,
      freq: this.freq,
      phase: this.phase,
      dosePhase: this.dosePhase,
      breathChain: this.breathChain,
      threshold: this.threshold,
      thresholdCap: this.mods.thresholdCap,
      dmtSealedCount: this.mods.dmtSealedCount,
      egoDeathUnlocked: this.mods.egoDeathUnlocked,
      fullDissolution: this.mods.fullDissolution,
      egoReady: this.threshold >= 99.5 && this.mods.egoDeathUnlocked,
      egoHoldRatio:
        this.threshold >= 99.5 && this.mods.egoDeathUnlocked
          ? Math.max(0, Math.min(1, this.egoHoldGrace / EGO_HOLD_MAX))
          : 0,
      syncMult: this.syncMult,
      traces: this.tracesEarnedChamber,
      waveIndex: this.waveIndex + 1,
      waveCount: this.waveCount,
      enemiesAlive: this.enemies.length + this.pendingSpawns.length,
      stageName: this.stage.name,
      stageSubtitle: this.stage.subtitle,
      bossName: bossLabel,
      bossHpRatio: boss ? Math.max(0, boss.hp / boss.maxHp) : 0,
      deathDefianceLeft: this.deathDefianceLeft,
      egoDeathsRun: this.egoDeathsTotal,
      isSandbox: this.chamberMode === 'sandbox',
      sandboxDps: this.chamberMode === 'sandbox' ? this.computeSandboxDps() : 0,
      sandboxTotalDmg: this.chamberMode === 'sandbox' ? this.sandboxTotalDmg : 0,
      sandboxLastHit: this.chamberMode === 'sandbox' ? this.sandboxLastHit : 0,
      clockBeatWindow: this.isClockBeatWindow(),
      lettingGoReady: this.lettingGoShield,
      dimmerState: this.mods.dimmerState,
      vaultTimeLeft: this.vaultTimer !== null && !this.chamberClearedFlag ? this.vaultTimer : null,
    });
  }

  private draw(): void {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = this.canvas.getBoundingClientRect();
    const cssW = Math.max(320, Math.round(rect.width));
    const cssH = Math.max(200, Math.round(rect.height));
    const targetW = Math.round(cssW * dpr);
    const targetH = Math.round(cssH * dpr);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const renderSpawns: RenderSpawnTelegraph[] = this.pendingSpawns.map((sp) => ({
      x: sp.x,
      y: sp.y,
      kind: sp.kind,
      progress: Math.min(1, sp.timer / Math.max(0.01, sp.duration)),
    }));

    const renderHazards: RenderHazard[] = this.hazards.map((h) => ({
      x: h.x,
      y: h.y,
      r: h.r,
      progress: Math.min(1, h.timer / Math.max(0.01, h.duration)),
      color: h.color,
    }));

    // Build 1:1 exact attack hitbox & Astral Pendulum aim reticle preview!
    let attackZone: RenderAttackZone | null = null;
    if (this.player.slashTimer > 0) {
      const prog = 1 - this.player.slashTimer / Math.max(0.01, this.player.slashDuration);
      attackZone = {
        shape: this.slashShape,
        x: this.slashShape === 'circle' ? this.slashCircleX : this.player.x,
        y: this.slashShape === 'circle' ? this.slashCircleY : this.player.y,
        angle: this.player.slashAngle,
        radius: this.slashShape === 'circle' ? this.slashCircleR : this.player.slashRadius,
        arcHalf: 2.15,
        length: this.slashRectLength,
        halfWidth: this.slashRectHalfW,
        progress: prog,
        isFinisher: this.activeSlashIsFinisher,
      };
    }

    let pendulumPreview: { x: number; y: number; radius: number; deadZoneR: number } | null = null;
    if (this.mods.weapon.id === 'daggers') {
      const previewR = 54 + this.mods.slashArcBonus * 0.65;
      const minDist = Math.max(160, previewR + 76);
      const maxDist = Math.max(minDist + 130, 310);
      const rawDist = Math.hypot(this.aimWorld.x - this.player.x, this.aimWorld.y - this.player.y);
      const clampedDist = Math.max(minDist, Math.min(maxDist, rawDist || minDist + 40));
      pendulumPreview = {
        x: this.player.x + Math.cos(this.player.aimAngle) * clampedDist,
        y: this.player.y + Math.sin(this.player.aimAngle) * clampedDist,
        radius: previewR,
        deadZoneR: Math.max(60, minDist - previewR),
      };
    }

    const snap: RenderSnapshot = {
      time: this.time,
      stage: this.stage,
      freq: this.freq,
      prevFreq: this.prevFreq,
      flipAnim: this.flipAnim,
      flipDir: this.flipDir,
      threshold: this.threshold,
      phase: this.phase,
      dosePhase: this.dosePhase,
      breathChain: this.breathChain,
      weaponId: this.mods.weapon.id,
      egoWave: this.egoWave,
      pendingSpawns: renderSpawns,
      rewardRelic: this.rewardRelic,
      exitPortals: this.exitPortals,
      hazards: renderHazards,
      lasers: this.lasers,
      singingCubes: this.singingCubes.map((c) => ({
        x: c.x,
        y: c.y,
        progress: Math.max(0, Math.min(1, 1 - c.timer / 0.52)),
        radius: 155,
      })),
      decals: this.decals,
      shakeX: this.shakeX,
      shakeY: this.shakeY,
      slowMo: this.slowMoTimer > 0 ? Math.min(1, this.slowMoTimer * 2.5) : 0,
      actionFlash: this.actionFlash,
      dashGhosts: this.dashGhosts,
      dmgNumbers: this.dmgNumbers,
      playerHurtFlash: this.playerHurtFlash,
      chapterIndex: this.chapterIndex,
      syncMult: this.syncMult,
      player: this.player,
      enemies: this.enemies,
      falling: this.falling,
      bullets: this.bullets,
      beams: this.beams,
      particles: this.particles,
      callouts: this.callouts,
      aimWorld: this.aimWorld,
      attackZone,
      pendulumPreview,
      lettingGoReady: this.lettingGoShield,
      boxFanActive: this.mods.hasBoxFan,
      fixationEnemyId: this.mods.hasHyperFixation && this.fixationHits >= 3 ? this.fixationTargetId : 0,
    };
    this.renderer.render(this.ctx, cssW, cssH, snap);
  }

  private bindInputs(): void {
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouseDownL = false;
      this.mouseDownR = false;
      this.touchMove.x = 0;
      this.touchMove.y = 0;
    });
    window.addEventListener('keydown', (e) => {
      if (this.paused) return;
      this.keys.add(e.code);
      if (e.code === 'Space') {
        e.preventDefault();
        this.triggerDash();
      } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyK') {
        e.preventDefault();
        this.triggerCast();
      } else if (e.code === 'KeyE' || e.code === 'KeyQ') {
        e.preventDefault();
        this.triggerEgoDeath();
      } else if (e.code === 'KeyJ') {
        this.triggerSlash();
      }
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.pointerScreen.x = e.clientX - rect.left;
      this.pointerScreen.y = e.clientY - rect.top;
      this.touchAimActive = false;
    });
    this.canvas.addEventListener('mousedown', (e) => {
      if (this.paused) return;
      audio.unlock();
      const rect = this.canvas.getBoundingClientRect();
      this.pointerScreen.x = e.clientX - rect.left;
      this.pointerScreen.y = e.clientY - rect.top;
      this.touchAimActive = false;
      if (e.button === 0) {
        this.mouseDownL = true;
        this.triggerSlash();
      } else if (e.button === 2) {
        this.mouseDownR = true;
        this.triggerCast();
      }
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseDownL = false;
      if (e.button === 2) this.mouseDownR = false;
    });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }
}
