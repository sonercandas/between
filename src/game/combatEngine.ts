import { audio } from '../audio/synth';
import { CombatModifiers } from '../data/roguelikeProgression';
import {
  EnemyKind,
  GraphicRenderer,
  RenderBeam,
  RenderBullet,
  RenderCallout,
  RenderEnemy,
  RenderFallingUnit,
  RenderParticle,
  RenderPlayer,
  RenderSnapshot,
} from './graphicRenderer';
import {
  Frequency,
  StageLayout,
  findNearestSolidPoint,
  generateStage,
  isOnPhaseBridge,
  isPointSupported,
} from './stageGenerator';

export interface HudState {
  hp: number;
  maxHp: number;
  freq: Frequency;
  flipCooldownRatio: number; // 0 = ready, 1 = cooling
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
  realityDropsRun: number;
}

export interface CombatCallbacks {
  onHudUpdate: (hud: HudState) => void;
  onChamberCleared: (stats: { tracesEarned: number; realityDrops: number }) => void;
  onPlayerDefeated: (stats: { tracesEarned: number; realityDrops: number }) => void;
}

interface InternalEnemy extends RenderEnemy {
  aiTimer: number;
  dashVx: number;
  dashVy: number;
  dashTime: number;
}

interface InternalBullet extends RenderBullet {
  dmg: number;
  life: number;
  hitIds: Set<number>;
  hitMirrors: Set<string>;
}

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
  private mods!: CombatModifiers;
  private stage!: StageLayout;
  private freq: Frequency = 'lucid';
  private prevFreq: Frequency = 'lucid';
  private flipAnim = 0;
  private flipDir = 1;
  private flipCooldown = 0;

  private hitStop = 0;
  private slowMoTimer = 0;
  private shakeMag = 0;
  private shakeX = 0;
  private shakeY = 0;

  private player!: RenderPlayer;
  private slashCooldown = 0;
  private castCooldown = 0;
  private dashCooldown = 0;
  private slashHitSet = new Set<number>();
  private deathDefianceLeft = 0;

  private enemies: InternalEnemy[] = [];
  private falling: RenderFallingUnit[] = [];
  private bullets: InternalBullet[] = [];
  private beams: RenderBeam[] = [];
  private particles: RenderParticle[] = [];
  private callouts: RenderCallout[] = [];
  private nextEnemyId = 1;

  private waveIndex = 0;
  private waveCount = 2;
  private isBossChamber = false;
  private chamberIndex = 0;
  private chamberClearedFlag = false;
  private waveDelayTimer = 0;

  private syncMult = 1.0;
  private syncDecayTimer = 0;
  private tracesEarnedChamber = 0;
  private realityDropsChamber = 0;
  private realityDropsTotal = 0;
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
    if (this.player) {
      this.player.maxHp = mods.maxHp;
      if (preserveHpRatio) {
        this.player.hp = Math.min(mods.maxHp, Math.max(this.player.hp, Math.round(oldRatio * mods.maxHp)));
      }
    }
  }

  public healPlayer(amount: number): void {
    if (!this.player) return;
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + amount);
    this.spawnCallout(`+${amount} HP`, this.player.x, this.player.y - 36, '#c6ff00', '#0b0b10', '#ffffff', 0.85);
    this.emitHud();
  }

  public getPlayerHp(): number {
    return this.player ? Math.ceil(this.player.hp) : 100;
  }

  public initRun(mods: CombatModifiers): void {
    this.mods = mods;
    this.deathDefianceLeft = mods.deathDefiance;
    this.realityDropsTotal = 0;
    this.syncMult = 1.0;
    this.player = {
      x: 200,
      y: 300,
      vx: 0,
      vy: 0,
      aimAngle: 0,
      hp: mods.maxHp,
      maxHp: mods.maxHp,
      dashTimer: 0,
      invulnTimer: 0,
      slashTimer: 0,
      slashDuration: 0.16,
      slashAngle: 0,
      slashDir: 1,
      slashRadius: 72,
      hitFlash: 0,
      coyoteTimer: 0,
      fallingTimer: 0,
      runPhase: 0,
    };
  }

  public loadChamber(
    chamberIndex: number,
    runSeed: number,
    isBoss: boolean,
    waves: number,
    mods: CombatModifiers
  ): void {
    this.mods = mods;
    this.chamberIndex = chamberIndex;
    this.isBossChamber = isBoss;
    this.waveCount = isBoss ? 1 : waves;
    this.waveIndex = 0;
    this.chamberClearedFlag = false;
    this.tracesEarnedChamber = 0;
    this.realityDropsChamber = 0;
    this.waveDelayTimer = 0.25;

    this.stage = generateStage(chamberIndex, runSeed, isBoss);
    this.freq = 'lucid';
    this.prevFreq = 'lucid';
    this.flipAnim = 0;
    this.flipCooldown = 0;
    audio.setFrequency('lucid');

    this.enemies = [];
    this.falling = [];
    this.bullets = [];
    this.beams = [];
    this.particles = [];
    this.callouts = [];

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
    this.player.invulnTimer = 0.8;

    this.spawnWave(0);
    this.spawnCallout(
      isBoss ? 'BOSS: THE DEFAULT MODE' : this.stage.name,
      this.stage.playerSpawn.x,
      this.stage.playerSpawn.y - 68,
      isBoss ? '#ff168a' : '#c6ff00',
      isBoss ? '#ffd500' : '#0b0b10',
      isBoss ? '#0b0b10' : '#ffffff',
      1.08
    );
    this.paused = false;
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

  public triggerSlash(): void {
    if (this.paused || !this.player || this.player.fallingTimer > 0) return;
    if (this.slashCooldown > 0) return;
    this.slashCooldown = 0.26;
    this.player.slashDuration = 0.15;
    this.player.slashTimer = this.player.slashDuration;
    this.player.slashAngle = this.player.aimAngle;
    this.player.slashDir *= -1;
    this.player.slashRadius = 74 + this.mods.slashArcBonus;
    this.slashHitSet.clear();

    // Small forward combat lunge
    this.player.vx += Math.cos(this.player.aimAngle) * 145;
    this.player.vy += Math.sin(this.player.aimAngle) * 145;
    audio.sfxSlash();

    // Boon: Fold Cleave — Hyperspace slashes launch a piercing crescent shockwave across chasms!
    if (this.freq === 'hyperspace' && this.mods.slashHyperWave) {
      const a = this.player.aimAngle;
      this.bullets.push({
        x: this.player.x + Math.cos(a) * 26,
        y: this.player.y + Math.sin(a) * 26,
        vx: Math.cos(a) * 560,
        vy: Math.sin(a) * 560,
        r: 13,
        fromPlayer: true,
        freq: 'hyperspace',
        pierceLeft: 3,
        dmg: 24 * this.getDamageScale(),
        life: 0.75,
        hitIds: new Set(),
        hitMirrors: new Set(),
        trail: [],
      });
    }
  }

  public triggerCast(): void {
    if (this.paused || !this.player || this.player.fallingTimer > 0) return;
    if (this.castCooldown > 0) return;
    const inZone = this.isPlayerInActiveZone();
    this.castCooldown = inZone ? 0.22 : 0.34;
    audio.sfxCast();

    const count = this.mods.castBurstCount;
    const spread = count > 1 ? 0.17 : 0;
    for (let i = 0; i < count; i++) {
      const offset = count > 1 ? (i - (count - 1) * 0.5) * spread : 0;
      const a = this.player.aimAngle + offset;
      this.bullets.push({
        x: this.player.x + Math.cos(a) * 24,
        y: this.player.y + Math.sin(a) * 24,
        vx: Math.cos(a) * 760,
        vy: Math.sin(a) * 760,
        r: 9,
        fromPlayer: true,
        freq: this.freq,
        pierceLeft: this.mods.castPierce,
        dmg: (count > 1 ? 14 : 21) * this.getDamageScale(),
        life: 1.9,
        hitIds: new Set(),
        hitMirrors: new Set(),
        trail: [],
      });
    }
  }

  public triggerDash(): void {
    if (this.paused || !this.player || this.player.fallingTimer > 0) return;
    if (this.dashCooldown > 0) return;
    this.dashCooldown = 0.48;
    const hyperBlink = this.freq === 'hyperspace' && this.mods.dashHyperBlink;
    this.player.dashTimer = hyperBlink ? 0.25 : 0.19;
    this.player.invulnTimer = Math.max(
      this.player.invulnTimer,
      this.player.dashTimer + 0.08 + this.mods.dashIFrameBonus
    );
    this.player.coyoteTimer = 0;

    let dx = this.getMoveInput().x;
    let dy = this.getMoveInput().y;
    if (Math.hypot(dx, dy) < 0.1) {
      dx = Math.cos(this.player.aimAngle);
      dy = Math.sin(this.player.aimAngle);
    }
    const len = Math.hypot(dx, dy) || 1;
    const spd = hyperBlink ? 1080 : 900;
    this.player.vx = (dx / len) * spd;
    this.player.vy = (dy / len) * spd;

    audio.sfxDash();
    this.spawnParticles(
      this.player.x,
      this.player.y,
      this.freq === 'lucid' ? '#00e5ff' : '#ffd500',
      10,
      'spark'
    );

    if (hyperBlink) {
      this.particles.push({
        x: this.player.x,
        y: this.player.y,
        vx: 0,
        vy: 0,
        r: 44,
        color: '#ff168a',
        life: 0.28,
        maxLife: 0.28,
        shape: 'ring',
      });
    }
  }

  public triggerFlip(): void {
    if (this.paused || !this.player || this.player.fallingTimer > 0) return;
    if (this.flipCooldown > 0) return;

    this.prevFreq = this.freq;
    this.freq = this.freq === 'lucid' ? 'hyperspace' : 'lucid';
    this.flipAnim = 0.001;
    this.flipDir *= -1;
    this.flipCooldown = this.mods.flipCooldown;
    this.hitStop = 0.042;
    this.shakeMag = Math.max(this.shakeMag, 9);

    audio.sfxPhaseFlip(this.freq);
    audio.setFrequency(this.freq);

    this.spawnCallout(
      this.freq === 'hyperspace' ? 'PHASE FLIP!! HYPER' : 'PHASE FLIP!! LUCID',
      this.player.x,
      this.player.y - 46,
      this.freq === 'hyperspace' ? '#ff168a' : '#c6ff00',
      this.freq === 'hyperspace' ? '#ffd500' : '#0b0b10',
      this.freq === 'hyperspace' ? '#0b0b10' : '#ffffff',
      1.08
    );

    // 1. Check REALITY DROPS for any non-boss enemy standing on a bridge that just vanished!
    let dropCount = 0;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.kind === 'boss') continue;
      if (!isPointSupported(this.stage, e.x, e.y, this.freq, 6)) {
        dropCount++;
        this.executeRealityDrop(e);
        this.enemies.splice(i, 1);
      }
    }

    // 2. Boon: Phase Detonation — Detonate all Lucid Tags on Flip!
    if (this.mods.flipDetonateDamage > 0) {
      let detonatedAny = false;
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (e.tags > 0) {
          detonatedAny = true;
          const dmg = e.tags * this.mods.flipDetonateDamage * this.getDamageScale();
          e.tags = 0;
          this.particles.push({
            x: e.x,
            y: e.y,
            vx: 0,
            vy: 0,
            r: 58,
            color: '#c6ff00',
            life: 0.3,
            maxLife: 0.3,
            shape: 'ring',
          });
          this.damageEnemy(e, dmg, true);
        }
      }
      if (detonatedAny) {
        this.spawnCallout(
          'TAG DETONATE!!',
          this.player.x + 14,
          this.player.y - 80,
          '#c6ff00',
          '#0b0b10',
          '#ffffff',
          0.98
        );
      }
    }

    // 3. Boon: Lucid Anchor — Shove enemies when flipping to Lucid!
    if (this.freq === 'lucid' && this.mods.flipLucidShove > 0) {
      this.particles.push({
        x: this.player.x,
        y: this.player.y,
        vx: 0,
        vy: 0,
        r: 165,
        color: '#00e5ff',
        life: 0.32,
        maxLife: 0.32,
        shape: 'ring',
      });
      for (const e of this.enemies) {
        const dx = e.x - this.player.x;
        const dy = e.y - this.player.y;
        const dist = Math.hypot(dx, dy) || 1;
        if (dist < 220) {
          const force = this.mods.flipLucidShove * (e.kind === 'boss' ? 0.2 : 1);
          e.vx += (dx / dist) * force;
          e.vy += (dy / dist) * force;
        }
      }
    }

    // 4. Boon: Hyper Nova — Launch homing geometric shards when flipping into Hyperspace!
    if (this.freq === 'hyperspace' && this.mods.flipHyperShards > 0) {
      const n = this.mods.flipHyperShards;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + this.time;
        this.bullets.push({
          x: this.player.x + Math.cos(a) * 18,
          y: this.player.y + Math.sin(a) * 18,
          vx: Math.cos(a) * 340,
          vy: Math.sin(a) * 340,
          r: 8,
          fromPlayer: true,
          freq: 'hyperspace',
          isHoming: true,
          isPrismRay: true,
          dmg: 16 * this.getDamageScale(),
          life: 1.6,
          hitIds: new Set(),
          hitMirrors: new Set(),
          trail: [],
        });
      }
    }

    if (dropCount > 0) {
      audio.sfxRealityDrop();
      this.shakeMag = Math.max(this.shakeMag, 14);
    }
    this.emitHud();
  }

  private executeRealityDrop(e: InternalEnemy): void {
    this.falling.push({
      x: e.x,
      y: e.y,
      kind: e.kind,
      freq: e.freq,
      t: 0,
      rot: Math.random() * 2,
    });
    this.realityDropsChamber++;
    this.realityDropsTotal++;
    this.bumpSync(0.6);
    const traceGain = Math.round(6 * this.mods.traceDropMult);
    this.tracesEarnedChamber += traceGain;

    this.spawnCallout(
      'REALITY DROP!!',
      e.x,
      e.y - 24,
      '#ff168a',
      '#ffd500',
      '#0b0b10',
      1.18
    );
    this.spawnParticles(e.x, e.y, '#ffd500', 16, 'spark');

    // Boon: Gravity Scalpel — Drop kills trigger area blast & heal!
    if (this.mods.dropBlastDamage > 0) {
      this.particles.push({
        x: e.x,
        y: e.y,
        vx: 0,
        vy: 0,
        r: 120,
        color: '#ff168a',
        life: 0.34,
        maxLife: 0.34,
        shape: 'ring',
      });
      for (const other of this.enemies) {
        if (other.id === e.id) continue;
        if (Math.hypot(other.x - e.x, other.y - e.y) < 150) {
          this.damageEnemy(other, this.mods.dropBlastDamage * this.getDamageScale(), false);
        }
      }
      if (this.mods.dropHeal > 0) {
        this.healPlayer(this.mods.dropHeal);
      }
    }
  }

  private getDamageScale(): number {
    return 1 + (this.syncMult - 1) * this.mods.syncDamageScale;
  }

  private bumpSync(amount: number): void {
    this.syncMult = Math.min(5.0, +(this.syncMult + amount).toFixed(2));
    this.syncDecayTimer = 4.2;
  }

  private isPlayerInActiveZone(): boolean {
    if (!this.stage || !this.player) return false;
    return this.stage.zones.some(
      (z) =>
        z.freq === this.freq &&
        Math.hypot(this.player.x - z.x, this.player.y - z.y) <= z.r
    );
  }

  private spawnWave(waveIdx: number): void {
    if (this.isBossChamber) {
      // Spawn Chapter I Boss: THE DEFAULT MODE on central dais
      this.enemies.push({
        id: this.nextEnemyId++,
        kind: 'boss',
        x: this.stage.worldW * 0.5,
        y: this.stage.worldH * 0.45,
        vx: 0,
        vy: 0,
        r: 44,
        hp: 580,
        maxHp: 580,
        freq: 'lucid',
        tags: 0,
        hitFlash: 0,
        telegraph: 0,
        telegraphAngle: Math.PI,
        phase: 0,
        aiTimer: 1.4,
        dashVx: 0,
        dashVy: 0,
        dashTime: 0,
        bossStage: 1,
      });
      // Spawn 2 initial escort enemies flanking the central boss dais
      this.spawnEnemyAt('hound', this.stage.worldW * 0.38, this.stage.worldH * 0.45, 'lucid');
      this.spawnEnemyAt('weaver', this.stage.worldW * 0.62, this.stage.worldH * 0.45, 'hyperspace');
      return;
    }

    const baseCount = 6 + this.chamberIndex + waveIdx;
    const pool: EnemyKind[] =
      this.chamberIndex === 0
        ? ['hound', 'weaver', 'hound', 'acolyte']
        : ['hound', 'weaver', 'acolyte', 'jester'];

    for (let i = 0; i < baseCount; i++) {
      const sp = this.stage.enemySpawns[i % this.stage.enemySpawns.length];
      const jitterX = ((i * 37) % 44) - 22;
      const jitterY = ((i * 53) % 44) - 22;
      const kind = pool[(i + waveIdx) % pool.length];
      const freq: Frequency =
        sp.preferredFreq ?? (kind === 'jester' ? 'hyperspace' : i % 2 === 0 ? 'lucid' : 'hyperspace');
      this.spawnEnemyAt(kind, sp.x + jitterX, sp.y + jitterY, freq);
    }
  }

  private spawnEnemyAt(kind: EnemyKind, x: number, y: number, freq: Frequency): void {
    const stats: Record<Exclude<EnemyKind, 'boss'>, { r: number; hp: number }> = {
      hound: { r: 17, hp: 54 },
      weaver: { r: 19, hp: 64 },
      acolyte: { r: 18, hp: 74 },
      jester: { r: 21, hp: 86 },
    };
    const st = kind === 'boss' ? { r: 44, hp: 580 } : stats[kind];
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
      r: st.r,
      hp: st.hp,
      maxHp: st.hp,
      freq,
      tags: 0,
      hitFlash: 0,
      telegraph: 0,
      telegraphAngle: 0,
      phase: Math.random() * Math.PI * 2,
      aiTimer: 0.7 + Math.random() * 1.1,
      dashVx: 0,
      dashVy: 0,
      dashTime: 0,
    });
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
    const slowScale = this.slowMoTimer > 0 ? 0.34 : 1.0;
    audio.setSlowMo(this.slowMoTimer > 0 ? 0.75 : 0);

    const dt = rawDt * slowScale;
    this.time += dt;

    // Flip transition wipe animation (runs in real time for crisp snap!)
    if (this.flipAnim > 0) {
      this.flipAnim += rawDt * 4.2;
      if (this.flipAnim >= 1) this.flipAnim = 0;
    }
    if (this.flipCooldown > 0) this.flipCooldown = Math.max(0, this.flipCooldown - rawDt);

    // Sync multiplier decay
    if (this.syncDecayTimer > 0) {
      this.syncDecayTimer -= rawDt;
    } else if (this.syncMult > 1.0) {
      this.syncMult = Math.max(1.0, this.syncMult - rawDt * 0.45);
    }
    if (this.isPlayerInActiveZone()) {
      this.syncMult = Math.min(5.0, this.syncMult + dt * 0.16);
      this.syncDecayTimer = Math.max(this.syncDecayTimer, 1.0);
    }

    this.updatePlayer(dt);
    this.updateEnemies(dt);
    this.updateBullets(dt);
    this.updateMirrorsAndBeams(dt);
    this.updateFallingUnits(dt);
    this.updateParticles(dt);
    this.updateCallouts(rawDt);
    this.updateShake(rawDt);

    // Hold-to-attack convenience
    if (this.mouseDownL) this.triggerSlash();
    if (this.mouseDownR) this.triggerCast();

    // Clean up dead enemies & check wave / chamber clear
    this.enemies = this.enemies.filter((e) => e.hp > 0);
    if (!this.chamberClearedFlag && this.enemies.length === 0) {
      if (this.waveIndex + 1 < this.waveCount) {
        this.waveDelayTimer -= rawDt;
        if (this.waveDelayTimer <= 0) {
          this.waveIndex++;
          this.waveDelayTimer = 0.75;
          if (this.mods.waveClearHeal > 0) {
            this.healPlayer(this.mods.waveClearHeal);
          }
          this.spawnWave(this.waveIndex);
          this.spawnCallout(
            `WAVE ${this.waveIndex + 1} / ${this.waveCount}`,
            this.stage.worldW * 0.5,
            115,
            '#00e5ff',
            '#0b0b10',
            '#ffffff',
            1.0
          );
        }
      } else if (this.falling.length === 0) {
        this.chamberClearedFlag = true;
        const clearBonus = this.isBossChamber ? 45 : 14;
        this.tracesEarnedChamber += Math.round(clearBonus * this.mods.traceDropMult);
        audio.setIntensity(0.25);
        this.callbacks.onChamberCleared({
          tracesEarned: this.tracesEarnedChamber,
          realityDrops: this.realityDropsChamber,
        });
      }
    }

    audio.setIntensity(Math.min(1, 0.35 + this.enemies.length * 0.1));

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
    if (this.castCooldown > 0) this.castCooldown -= dt;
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
        this.damagePlayer(12, 'VOID FALL');
      }
      return;
    }

    // Aim resolution (mouse world cursor OR nearest-enemy assist on touch)
    if (this.touchAimActive) {
      let best: InternalEnemy | null = null;
      let bestD = 9999;
      for (const e of this.enemies) {
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d < bestD) {
          bestD = d;
          best = e;
        }
      }
      if (best) {
        this.aimWorld.x = best.x;
        this.aimWorld.y = best.y;
        p.aimAngle = Math.atan2(best.y - p.y, best.x - p.x);
      } else if (Math.hypot(this.touchMove.x, this.touchMove.y) > 0.15) {
        p.aimAngle = Math.atan2(this.touchMove.y, this.touchMove.x);
        this.aimWorld.x = p.x + Math.cos(p.aimAngle) * 140;
        this.aimWorld.y = p.y + Math.sin(p.aimAngle) * 140;
      }
    } else {
      const wpt = this.renderer.screenToWorld(this.pointerScreen.x, this.pointerScreen.y);
      this.aimWorld = wpt;
      p.aimAngle = Math.atan2(wpt.y - p.y, wpt.x - p.x);
    }

    // Movement vs Dash
    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      // Boon: Cortisol Dash trail damages enemies we pass near
      if (this.mods.dashTrailDamage > 0) {
        this.particles.push({
          x: p.x + (Math.random() - 0.5) * 10,
          y: p.y + (Math.random() - 0.5) * 10,
          vx: 0,
          vy: 0,
          r: 10,
          color: '#c6ff00',
          life: 0.24,
          maxLife: 0.24,
          shape: 'dot',
        });
        for (const e of this.enemies) {
          if (Math.hypot(e.x - p.x, e.y - p.y) < e.r + 34 && e.hitFlash <= 0) {
            this.damageEnemy(e, this.mods.dashTrailDamage * this.getDamageScale(), false);
          }
        }
      }
    } else {
      const inp = this.getMoveInput();
      const targetVx = inp.x * 385;
      const targetVy = inp.y * 385;
      p.vx += (targetVx - p.vx) * Math.min(1, dt * 16);
      p.vy += (targetVy - p.vy) * Math.min(1, dt * 16);
    }

    p.x = Math.max(40, Math.min(this.stage.worldW - 40, p.x + p.vx * dt));
    p.y = Math.max(40, Math.min(this.stage.worldH - 40, p.y + p.vy * dt));
    if (Math.hypot(p.vx, p.vy) > 20) p.runPhase += dt * 13;

    // Collide with intact cover pillars
    for (const pil of this.stage.pillars) {
      if (pil.hp <= 0) continue;
      this.resolveCircleRect(p, 15, pil.x, pil.y, pil.w, pil.h);
    }

    // Active Slash Hit Detection + Bullet Deflection!
    if (p.slashTimer > 0) {
      p.slashTimer -= dt;
      const slashR = p.slashRadius;
      // Hit enemies in arc
      for (const e of this.enemies) {
        if (this.slashHitSet.has(e.id)) continue;
        const dx = e.x - p.x;
        const dy = e.y - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= slashR + e.r) {
          const angDiff = Math.abs(this.wrapAngle(Math.atan2(dy, dx) - p.slashAngle));
          if (angDiff <= 1.28) {
            this.slashHitSet.add(e.id);
            const onBridge = isOnPhaseBridge(this.stage, e.x, e.y, this.freq);
            const isCrit =
              this.mods.bridgeCritMult > 1 && (onBridge || e.tags > 0);
            const baseDmg = 28 * this.mods.slashDamageMult * this.getDamageScale();
            const dmg = isCrit ? baseDmg * this.mods.bridgeCritMult : baseDmg;

            // Knockback (extra shove onto phase bridges!)
            const kb = e.kind === 'boss' ? 45 : 220;
            const dLen = dist || 1;
            e.vx += (dx / dLen) * kb;
            e.vy += (dy / dLen) * kb;

            // Apply Lucid Tag if Boon unlocked
            if (this.mods.slashAppliesTag > 0) {
              e.tags = Math.min(3, e.tags + this.mods.slashAppliesTag);
            }

            this.damageEnemy(e, dmg, isCrit);
            this.hitStop = 0.028;
            this.shakeMag = Math.max(this.shakeMag, 5);
          }
        }
      }

      // Deflect active enemy bullets!
      for (const b of this.bullets) {
        if (b.fromPlayer || b.freq !== this.freq) continue;
        const dx = b.x - p.x;
        const dy = b.y - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= slashR + b.r + 8) {
          const angDiff = Math.abs(this.wrapAngle(Math.atan2(dy, dx) - p.slashAngle));
          if (angDiff <= 1.35) {
            b.fromPlayer = true;
            b.isPrismRay = true;
            b.vx = Math.cos(p.slashAngle) * 720;
            b.vy = Math.sin(p.slashAngle) * 720;
            b.dmg = 42 * this.getDamageScale();
            b.life = 1.4;
            audio.sfxParry();
            this.bumpSync(0.45);
            this.hitStop = 0.04;
            this.spawnCallout('DEFLECT!!', b.x, b.y - 18, '#c6ff00', '#0b0b10', '#ffffff', 0.96);
            this.spawnParticles(b.x, b.y, '#c6ff00', 12, 'spark');
          }
        }
      }

      // Hit cover pillars with slash
      for (const pil of this.stage.pillars) {
        if (pil.hp <= 0) continue;
        const cx = pil.x + pil.w * 0.5;
        const cy = pil.y + pil.h * 0.5;
        if (Math.hypot(cx - p.x, cy - p.y) < slashR + 28) {
          pil.hp = Math.max(0, pil.hp - 12 * dt * 10);
        }
      }
    }

    // Platform support check (dashing lets you leap across abyss gaps!)
    if (p.dashTimer <= 0) {
      const supported = isPointSupported(this.stage, p.x, p.y, this.freq, 13);
      if (supported) {
        p.coyoteTimer = 0;
      } else {
        p.coyoteTimer += dt;
        if (p.coyoteTimer >= this.mods.coyoteGrace) {
          p.fallingTimer = 0.01;
          audio.sfxHurt();
          this.spawnCallout('VOID SLIP!', p.x, p.y - 24, '#ff168a', '#ffffff', '#0b0b10', 0.9);
        }
      }
    }
  }

  private updateEnemies(dt: number): void {
    const p = this.player;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hitFlash > 0) e.hitFlash -= dt;

      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const toPlayer = Math.atan2(dy, dx);
      e.telegraphAngle = toPlayer;

      // Apply knockback damping
      e.vx *= Math.pow(0.08, dt);
      e.vy *= Math.pow(0.08, dt);

      if (e.kind === 'boss') {
        this.updateBossAI(e, dt, dist, toPlayer);
      } else if (e.kind === 'hound') {
        // Synapse Hound rushes straight toward player (easy & super fun to bait onto bridges!)
        if (e.dashTime > 0) {
          e.dashTime -= dt;
          e.x += e.dashVx * dt;
          e.y += e.dashVy * dt;
        } else {
          e.aiTimer -= dt;
          if (dist < 220 && e.aiTimer <= 0.45) {
            e.telegraph = Math.min(1, (0.45 - e.aiTimer) / 0.45);
            if (e.aiTimer <= 0) {
              e.telegraph = 0;
              e.dashTime = 0.34;
              e.dashVx = Math.cos(toPlayer) * 420;
              e.dashVy = Math.sin(toPlayer) * 420;
              e.aiTimer = 1.65;
            }
          } else {
            e.telegraph = 0;
            const spd = 112;
            e.x += (dx / dist) * spd * dt;
            e.y += (dy / dist) * spd * dt;
          }
        }
      } else if (e.kind === 'weaver') {
        // Static Weaver orbits at medium distance & shoots frequency-coded spreads
        const ideal = 240;
        const pull = dist > ideal ? 1 : dist < 140 ? -0.8 : 0;
        const strafe = Math.sin(this.time * 1.4 + e.phase) * 0.65;
        e.x += (Math.cos(toPlayer) * pull - Math.sin(toPlayer) * strafe) * 76 * dt;
        e.y += (Math.sin(toPlayer) * pull + Math.cos(toPlayer) * strafe) * 76 * dt;
        e.aiTimer -= dt;
        if (e.aiTimer <= 0.4) e.telegraph = (0.4 - e.aiTimer) / 0.4;
        if (e.aiTimer <= 0) {
          e.telegraph = 0;
          e.aiTimer = 2.0 + Math.random() * 0.5;
          for (let k = -1; k <= 1; k++) {
            this.spawnEnemyBullet(e.x, e.y, toPlayer + k * 0.24, 240, e.freq, 12);
          }
        }
      } else if (e.kind === 'acolyte') {
        // Phase Acolyte advances carefully & fires dual-frequency pairs!
        const spd = dist > 190 ? 78 : 24;
        e.x += (dx / dist) * spd * dt;
        e.y += (dy / dist) * spd * dt;
        e.aiTimer -= dt;
        if (e.aiTimer <= 0.45) e.telegraph = (0.45 - e.aiTimer) / 0.45;
        if (e.aiTimer <= 0) {
          e.telegraph = 0;
          e.aiTimer = 2.2;
          this.spawnEnemyBullet(e.x, e.y, toPlayer - 0.14, 265, 'lucid', 13);
          this.spawnEnemyBullet(e.x, e.y, toPlayer + 0.14, 265, 'hyperspace', 13);
        }
      } else if (e.kind === 'jester') {
        // Machine-Shard Jester hovers & fires radial Hyperspace/Lucid alternating rings!
        const strafe = Math.cos(this.time * 1.8 + e.phase);
        e.x += (-Math.sin(toPlayer) * strafe) * 90 * dt + (dx / dist) * (dist > 250 ? 60 : 0) * dt;
        e.y += (Math.cos(toPlayer) * strafe) * 90 * dt + (dy / dist) * (dist > 250 ? 60 : 0) * dt;
        e.aiTimer -= dt;
        if (e.aiTimer <= 0.5) e.telegraph = (0.5 - e.aiTimer) / 0.5;
        if (e.aiTimer <= 0) {
          e.telegraph = 0;
          e.aiTimer = 2.4;
          const n = 6;
          for (let k = 0; k < n; k++) {
            const a = toPlayer + (k / n) * Math.PI * 2;
            this.spawnEnemyBullet(
              e.x,
              e.y,
              a,
              215,
              k % 2 === 0 ? 'hyperspace' : 'lucid',
              12
            );
          }
        }
      }

      // Apply knockback velocity
      e.x = Math.max(48, Math.min(this.stage.worldW - 48, e.x + e.vx * dt));
      e.y = Math.max(48, Math.min(this.stage.worldH - 48, e.y + e.vy * dt));

      // Did knockback shove a non-boss enemy right off a ledge into the void?!
      if (e.kind !== 'boss' && !isPointSupported(this.stage, e.x, e.y, this.freq, 8)) {
        // If they were shoved hard (>65 velocity), drop them into the abyss!
        if (Math.hypot(e.vx, e.vy) > 55) {
          this.executeRealityDrop(e);
          audio.sfxRealityDrop();
          this.enemies.splice(i, 1);
          continue;
        } else {
          // Otherwise gently steer back toward solid ground so they don't awkwardly self-suicide without player action
          const safe = findNearestSolidPoint(this.stage, e.x, e.y);
          e.x += (safe.x - e.x) * Math.min(1, dt * 8);
          e.y += (safe.y - e.y) * Math.min(1, dt * 8);
        }
      }

      // Contact damage with player
      if (
        p.invulnTimer <= 0 &&
        p.fallingTimer <= 0 &&
        Math.hypot(p.x - e.x, p.y - e.y) < e.r + 14
      ) {
        this.damagePlayer(e.kind === 'boss' ? 16 : 11, 'HIT');
        const ang = Math.atan2(p.y - e.y, p.x - e.x);
        p.vx = Math.cos(ang) * 280;
        p.vy = Math.sin(ang) * 280;
      }
    }
  }

  private updateBossAI(
    boss: InternalEnemy,
    dt: number,
    _dist: number,
    toPlayer: number
  ): void {
    const hpRatio = boss.hp / boss.maxHp;
    const newStage = hpRatio < 0.35 ? 3 : hpRatio < 0.7 ? 2 : 1;
    if (newStage !== boss.bossStage) {
      boss.bossStage = newStage;
      boss.freq = boss.freq === 'lucid' ? 'hyperspace' : 'lucid';
      this.spawnCallout(
        `DEFAULT MODE · PHASE ${newStage}`,
        boss.x,
        boss.y - 54,
        '#ff168a',
        '#ffd500',
        '#0b0b10',
        1.15
      );
      // Summon 2 hounds on stage transition
      this.spawnEnemyAt('hound', 210, 170, 'lucid');
      this.spawnEnemyAt('hound', 830, 420, 'hyperspace');
    }

    // Smooth majestic hover over central dais
    const targetX = this.stage.worldW * 0.5 + Math.cos(this.time * 0.85) * 115;
    const targetY = this.stage.worldH * 0.5 + Math.sin(this.time * 1.1) * 75;
    boss.x += (targetX - boss.x) * Math.min(1, dt * 2.2);
    boss.y += (targetY - boss.y) * Math.min(1, dt * 2.2);

    boss.aiTimer -= dt;
    if (boss.aiTimer <= 0.55) boss.telegraph = (0.55 - boss.aiTimer) / 0.55;
    if (boss.aiTimer <= 0) {
      boss.telegraph = 0;
      boss.aiTimer = boss.bossStage === 3 ? 1.35 : 1.8;
      // Alternating Two-Frequency Curtain — rewards flipping mid-wave!
      const pattern = Math.floor(this.time) % 2;
      if (pattern === 0) {
        const count = boss.bossStage === 3 ? 14 : 10;
        const waveFreq: Frequency = boss.freq;
        for (let k = 0; k < count; k++) {
          const a = toPlayer + (k / count) * Math.PI * 2;
          this.spawnEnemyBullet(boss.x, boss.y, a, 235, waveFreq, 14);
        }
        boss.freq = boss.freq === 'lucid' ? 'hyperspace' : 'lucid';
      } else {
        // Dual-frequency intertwined spiral bursts!
        for (let k = -2; k <= 2; k++) {
          this.spawnEnemyBullet(boss.x, boss.y, toPlayer + k * 0.2, 275, 'lucid', 13);
          this.spawnEnemyBullet(boss.x, boss.y, toPlayer + k * 0.2 + 0.1, 225, 'hyperspace', 13);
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

      // Homing guidance for Hyper Nova shards
      if (b.isHoming && b.fromPlayer && this.enemies.length > 0) {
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
      }

      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > 6) b.trail.shift();

      b.x += b.vx * dt;
      b.y += b.vy * dt;

      if (b.x < -30 || b.x > this.stage.worldW + 30 || b.y < -30 || b.y > this.stage.worldH + 30) {
        this.bullets.splice(i, 1);
        continue;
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
          pil.hp = Math.max(0, pil.hp - (b.fromPlayer ? 10 : 8));
          this.spawnParticles(b.x, b.y, '#00e5ff', 5, 'dot');
          pillarHit = true;
          break;
        }
      }
      if (pillarHit) {
        this.bullets.splice(i, 1);
        continue;
      }

      if (b.fromPlayer) {
        // 1. Prism Mirror Refraction!
        let splitTriggered = false;
        for (const m of this.stage.mirrors) {
          if (b.hitMirrors.has(m.id)) continue;
          if (Math.hypot(b.x - m.x, b.y - m.y) <= m.r + b.r + 6) {
            b.hitMirrors.add(m.id);
            m.pulse = 1;
            this.triggerPrismSplit(m, b);
            splitTriggered = true;
            break;
          }
        }
        if (splitTriggered) {
          this.bullets.splice(i, 1);
          continue;
        }

        // 2. Enemy hit
        let remove = false;
        for (const e of this.enemies) {
          if (b.hitIds.has(e.id)) continue;
          if (Math.hypot(e.x - b.x, e.y - b.y) <= e.r + b.r) {
            b.hitIds.add(e.id);
            this.damageEnemy(e, b.dmg, !!b.isPrismRay);

            // Boon: Jester Split spawns bouncing mini-orbs on Cast hit!
            if (this.mods.castFractalOrbs && !b.isPrismRay) {
              for (let k = 0; k < 2; k++) {
                const a = Math.atan2(b.vy, b.vx) + (k === 0 ? 1.2 : -1.2);
                this.bullets.push({
                  x: b.x,
                  y: b.y,
                  vx: Math.cos(a) * 420,
                  vy: Math.sin(a) * 420,
                  r: 5.5,
                  fromPlayer: true,
                  freq: this.freq,
                  isPrismRay: true,
                  dmg: b.dmg * 0.55,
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
        // Enemy bullet vs Player — ONLY solid when matching active frequency!
        if (b.freq !== this.freq) continue;
        const distP = Math.hypot(p.x - b.x, p.y - b.y);
        if (distP <= b.r + 13) {
          if (p.dashTimer > 0 && this.mods.dashPerfectSlowMo && this.slowMoTimer <= 0) {
            // Boon: Temporal Suture perfect dodge!
            this.slowMoTimer = 0.42;
            this.flipCooldown = 0;
            this.bumpSync(0.4);
            audio.sfxParry();
            this.spawnCallout('PHASE DODGE!!', p.x, p.y - 34, '#00e5ff', '#0b0b10', '#ffffff', 0.95);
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

  private triggerPrismSplit(
    mirror: { id: string; x: number; y: number; r: number },
    inBullet: InternalBullet
  ): void {
    audio.sfxPrismSplit();
    this.bumpSync(0.35);
    this.shakeMag = Math.max(this.shakeMag, 6);
    this.spawnCallout('PRISM SPLIT!!', mirror.x, mirror.y - 34, '#ffd500', '#0b0b10', '#ffffff', 0.96);
    this.spawnParticles(mirror.x, mirror.y, '#ffd500', 14, 'spark');

    const rayCount = 3 + this.mods.mirrorExtraRays + (this.freq === 'hyperspace' ? 1 : 0);
    const baseDmg = inBullet.dmg * this.mods.mirrorDamageMult * 1.25;
    const colors = ['#ffd500', '#ff168a', '#00f0ff', '#c6ff00'];

    // Aim rays directly at up to rayCount enemies, with angular fan fallback!
    const sorted = [...this.enemies].sort(
      (a, b) =>
        Math.hypot(a.x - mirror.x, a.y - mirror.y) -
        Math.hypot(b.x - mirror.x, b.y - mirror.y)
    );

    const baseAng = Math.atan2(inBullet.vy, inBullet.vx);
    for (let i = 0; i < rayCount; i++) {
      let ang: number;
      let targetDist = 420;
      if (i < sorted.length) {
        const tgt = sorted[i];
        ang = Math.atan2(tgt.y - mirror.y, tgt.x - mirror.x);
        targetDist = Math.hypot(tgt.x - mirror.x, tgt.y - mirror.y);
        this.damageEnemy(tgt, baseDmg, true);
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

  private damageEnemy(e: InternalEnemy, dmg: number, isCrit: boolean): void {
    e.hp -= dmg;
    e.hitFlash = 0.11;
    audio.sfxHit();
    this.bumpSync(isCrit ? 0.16 : 0.08);

    const splatColor = isCrit
      ? '#ffd500'
      : this.freq === 'lucid'
      ? '#00e5ff'
      : '#ff168a';
    this.spawnParticles(e.x, e.y, splatColor, isCrit ? 12 : 7, 'splat');

    if (isCrit) {
      this.spawnCallout(`${Math.round(dmg)}!!`, e.x, e.y - 24, '#ffd500', '#0b0b10', '#ffffff', 0.78);
    }

    if (e.hp <= 0) {
      audio.sfxKill();
      this.shakeMag = Math.max(this.shakeMag, e.kind === 'boss' ? 18 : 7);
      this.tracesEarnedChamber += Math.round(
        (e.kind === 'boss' ? 35 : 3) * this.mods.traceDropMult
      );
      this.spawnParticles(e.x, e.y, '#0b0b10', 10, 'splat');
      this.spawnParticles(e.x, e.y, splatColor, 14, 'spark');
      if (e.kind === 'boss') {
        this.spawnCallout(
          'DEFAULT MODE SHATTERED!!',
          e.x,
          e.y - 30,
          '#c6ff00',
          '#0b0b10',
          '#ffffff',
          1.25
        );
      }
    }
  }

  private damagePlayer(dmg: number, label: string): void {
    const p = this.player;
    p.hp = Math.max(0, p.hp - dmg);
    p.hitFlash = 0.18;
    p.invulnTimer = 0.75;
    this.shakeMag = Math.max(this.shakeMag, 10);
    this.syncMult = Math.max(1.0, +(this.syncMult * 0.72).toFixed(2));
    audio.sfxHurt();
    this.spawnParticles(p.x, p.y, '#ff168a', 12, 'splat');

    if (p.hp <= 0) {
      if (this.deathDefianceLeft > 0) {
        this.deathDefianceLeft--;
        p.hp = Math.max(25, Math.round(p.maxHp * 0.38));
        p.invulnTimer = 1.6;
        this.bullets = this.bullets.filter((b) => b.fromPlayer);
        this.flipCooldown = 0;
        this.triggerFlip();
        this.spawnCallout(
          'SECOND THRESHOLD!!',
          p.x,
          p.y - 56,
          '#ffd500',
          '#0b0b10',
          '#ffffff',
          1.2
        );
      } else {
        this.paused = true;
        this.callbacks.onPlayerDefeated({
          tracesEarned: this.tracesEarnedChamber,
          realityDrops: this.realityDropsChamber,
        });
      }
    } else if (label !== 'VOID FALL') {
      this.spawnCallout(`-${Math.round(dmg)}`, p.x, p.y - 28, '#ff168a', '#ffffff', '#0b0b10', 0.8);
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
    this.callbacks.onHudUpdate({
      hp: Math.ceil(this.player.hp),
      maxHp: this.player.maxHp,
      freq: this.freq,
      flipCooldownRatio: this.mods.flipCooldown > 0 ? this.flipCooldown / this.mods.flipCooldown : 0,
      syncMult: this.syncMult,
      traces: this.tracesEarnedChamber,
      waveIndex: this.waveIndex + 1,
      waveCount: this.waveCount,
      enemiesAlive: this.enemies.length,
      stageName: this.stage.name,
      stageSubtitle: this.stage.subtitle,
      bossName: boss ? 'THE DEFAULT MODE' : null,
      bossHpRatio: boss ? Math.max(0, boss.hp / boss.maxHp) : 0,
      deathDefianceLeft: this.deathDefianceLeft,
      realityDropsRun: this.realityDropsTotal,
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

    const snap: RenderSnapshot = {
      time: this.time,
      stage: this.stage,
      freq: this.freq,
      prevFreq: this.prevFreq,
      flipAnim: this.flipAnim,
      flipDir: this.flipDir,
      shakeX: this.shakeX,
      shakeY: this.shakeY,
      slowMo: this.slowMoTimer > 0 ? Math.min(1, this.slowMoTimer * 2.5) : 0,
      syncMult: this.syncMult,
      player: this.player,
      enemies: this.enemies,
      falling: this.falling,
      bullets: this.bullets,
      beams: this.beams,
      particles: this.particles,
      callouts: this.callouts,
      aimWorld: this.aimWorld,
    };
    this.renderer.render(this.ctx, cssW, cssH, snap);
  }

  private bindInputs(): void {
    window.addEventListener('keydown', (e) => {
      if (this.paused) return;
      this.keys.add(e.code);
      if (e.code === 'Space' || e.code === 'KeyQ' || e.code === 'KeyE') {
        e.preventDefault();
        this.triggerFlip();
      } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        e.preventDefault();
        this.triggerDash();
      } else if (e.code === 'KeyJ') {
        this.triggerSlash();
      } else if (e.code === 'KeyK') {
        this.triggerCast();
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
