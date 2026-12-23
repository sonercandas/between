import { CompiledPortChain } from '../data/hexCatalog';
import { PointLight, ShaderParams, WebGLPixelPipeline } from '../engine/webglPost';
import { SFX } from '../audio/synth';

export type EnemyKind = 'loop' | 'spike' | 'weaver' | 'sentinel' | 'boss_default';

export interface PlayerState {
  x: number; y: number;
  vx: number; vy: number;
  aimAngle: number;
  hp: number; maxHp: number;
  resonance: number; // 0..100 (100 = Breakthrough Ready!)
  breakthroughTimer: number; // >0 = active Breakthrough Surge
  focus: number; // 0..100 Chronos slow-mo resource
  dashCd: number; dashTimer: number; dashDx: number; dashDy: number;
  slashCd: number; slashTimer: number; comboStep: number; comboReset: number;
  castCd: number;
  invuln: number;
  animT: number;
  facing: number;
}

export interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  x: number; y: number;
  vx: number; vy: number;
  hp: number; maxHp: number;
  radius: number;
  stateT: number;
  cd: number;
  telegraph: number;
  aimAngle: number;
  hitFlash: number;
  spores: number;
  phase: number;
}

export interface Projectile {
  fromPlayer: boolean;
  deflected?: boolean;
  isWave?: boolean;
  x: number; y: number;
  vx: number; vy: number;
  dmg: number;
  radius: number;
  life: number;
  pierce: number;
  color: string;
  spriteIdx: number; // 0=cyan, 1=gold, 2=crim, 3=mag
  grazed?: boolean;
  hitIds: Set<number>;
  mods?: CompiledPortChain;
}

export interface SlashArc {
  x: number; y: number;
  angle: number;
  radius: number;
  spread: number;
  life: number; maxLife: number;
  color: string;
  isEcho?: boolean;
}

export interface Particle {
  x: number; y: number;
  vx: number; vy: number;
  size: number;
  color: string;
  emissive: boolean;
  life: number; maxLife: number;
}

export interface Afterimage {
  x: number; y: number;
  sx: number; sy: number;
  flip: boolean;
  life: number; maxLife: number;
  tint: string;
}

export interface FloatingText {
  x: number; y: number;
  text: string; color: string;
  life: number;
}

export interface Pillar {
  x: number; y: number; r: number;
}

export interface DashClone {
  x: number; y: number; timer: number; dmg: number;
}

export interface OrbitBlade {
  angle: number; life: number; dmg: number;
}

export interface ScheduledEcho {
  timer: number;
  fn: () => void;
}

export interface InputState {
  moveX: number; moveY: number;
  aimX: number; aimY: number; // screen or world aim vector
  usingTouchAim: boolean;
  slashQueued: boolean;
  castQueued: boolean;
  dashQueued: boolean;
  slowMoHeld: boolean;
  breakthroughQueued: boolean;
}

export interface CombatCallbacks {
  onChamberCleared: (aetherEarned: number) => void;
  onPlayerDefeated: () => void;
  onEnterPortal: () => void;
}

export class CombatEngine {
  public readonly worldW = 640;
  public readonly worldH = 384;
  public readonly padX = 48;
  public readonly padY = 48;

  public player: PlayerState;
  public enemies: EnemyEntity[] = [];
  public projectiles: Projectile[] = [];
  public slashes: SlashArc[] = [];
  public particles: Particle[] = [];
  public afterimages: Afterimage[] = [];
  public floaters: FloatingText[] = [];
  public clones: DashClone[] = [];
  public orbitBlades: OrbitBlade[] = [];
  public echoes: ScheduledEcho[] = [];
  public shockwaves: { x: number; y: number; r: number; maxR: number; color: string; life: number; maxLife: number }[] = [];
  public pillars: Pillar[] = [];
  public braziers: { x: number; y: number }[] = [];

  public camX = 80; public camY = 57;
  public shake = 0;
  public hitStop = 0;
  public chromaKick = 0;
  public time = 0;

  public waveIdx = 0;
  public totalWaves = 2;
  public chamberCleared = false;
  public isBossChamber = false;
  public chamberEntity: 'none' | 'mantis' | 'elf' = 'none';
  public portalOpen = false;
  public portalX = 320;
  public portalY = 58;
  public aetherCollected = 0;

  private nextEnemyId = 1;
  private tileMap: number[][] = [];
  private stars: { x: number; y: number; s: number; ph: number; col: string }[] = [];
  private dustMotes: { x: number; y: number; vy: number; ph: number; col: string }[] = [];
  private scarfNodes: { x: number; y: number }[] = [];
  private chains: Record<'melee' | 'cast' | 'dash', CompiledPortChain>;
  private diffSheet: HTMLImageElement;
  private emiSheet: HTMLImageElement;
  private cb: CombatCallbacks;

  constructor(
    diffSheet: HTMLImageElement,
    emiSheet: HTMLImageElement,
    chains: Record<'melee' | 'cast' | 'dash', CompiledPortChain>,
    cb: CombatCallbacks
  ) {
    this.diffSheet = diffSheet;
    this.emiSheet = emiSheet;
    this.chains = chains;
    this.cb = cb;

    this.player = {
      x: 320, y: 290, vx: 0, vy: 0, aimAngle: -Math.PI / 2,
      hp: 100, maxHp: 100, resonance: 20, breakthroughTimer: 0, focus: 100,
      dashCd: 0, dashTimer: 0, dashDx: 0, dashDy: -1,
      slashCd: 0, slashTimer: 0, comboStep: 0, comboReset: 0,
      castCd: 0, invuln: 0, animT: 0, facing: 1
    };

    for (let i = 0; i < 6; i++) this.scarfNodes.push({ x: 320, y: 290 });
    for (let i = 0; i < 72; i++) {
      this.stars.push({
        x: Math.random() * 480, y: Math.random() * 270,
        s: Math.random() < 0.25 ? 2 : 1,
        ph: Math.random() * Math.PI * 2,
        col: ['#60e0ff', '#f0b84c', '#d866c4', '#b8c4ff'][i % 4]
      });
    }
    for (let i = 0; i < 28; i++) {
      this.dustMotes.push({
        x: this.padX + Math.random() * (this.worldW - this.padX * 2),
        y: this.padY + Math.random() * (this.worldH - this.padY * 2),
        vy: 4 + Math.random() * 7,
        ph: Math.random() * Math.PI * 2,
        col: i % 3 === 0 ? '#ffe184' : (i % 3 === 1 ? '#58e8ff' : '#d866c4')
      });
    }
    this.generateFloorMap();
  }

  public setCompiledChains(chains: Record<'melee' | 'cast' | 'dash', CompiledPortChain>) {
    this.chains = chains;
  }

  private generateFloorMap() {
    const cols = Math.ceil(this.worldW / 32);
    const rows = Math.ceil(this.worldH / 32);
    this.tileMap = [];
    for (let r = 0; r < rows; r++) {
      const row: number[] = [];
      for (let c = 0; c < cols; c++) {
        // Subtle synaptic inlays framing the arena aisles
        if ((c === 9 || c === 10) && r >= 2 && r <= rows - 3 && r % 3 === 0) row.push(4);
        else if (r === 6 && c >= 3 && c <= cols - 4 && c % 3 === 0) row.push(4);
        else {
          const h = ((c * 73 + r * 137) % 11);
          row.push(h < 5 ? 0 : (h < 7 ? 1 : (h < 9 ? 3 : 2)));
        }
      }
      this.tileMap.push(row);
    }
  }

  public startChamber(chamberId: number, isBoss: boolean, waves: number, entity: 'none' | 'mantis' | 'elf' = 'none') {
    this.isBossChamber = isBoss;
    this.chamberEntity = entity;
    this.totalWaves = waves;
    this.waveIdx = 0;
    this.chamberCleared = false;
    this.portalOpen = false;
    this.enemies = [];
    this.projectiles = [];
    this.slashes = [];
    this.clones = [];
    this.echoes = [];
    this.player.x = 320;
    this.player.y = 300;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.invuln = 0.6;

    this.pillars = isBoss
      ? [{ x: 170, y: 150, r: 14 }, { x: 470, y: 150, r: 14 }, { x: 170, y: 270, r: 14 }, { x: 470, y: 270, r: 14 }]
      : (entity !== 'none'
          ? [{ x: 175, y: 190, r: 14 }, { x: 465, y: 190, r: 14 }]
          : [{ x: 200, y: 185, r: 14 }, { x: 440, y: 185, r: 14 }]);

    this.braziers = [
      { x: 96, y: 84 }, { x: 544, y: 84 },
      { x: 96, y: 312 }, { x: 544, y: 312 }
    ];

    if (waves > 0) this.spawnWave(chamberId);
  }

  private spawnWave(chamberId: number) {
    if (this.isBossChamber) {
      this.enemies.push({
        id: this.nextEnemyId++, kind: 'boss_default',
        x: 320, y: 138, vx: 0, vy: 0,
        hp: 420, maxHp: 420, radius: 26,
        stateT: 0, cd: 1.4, telegraph: 0, aimAngle: Math.PI / 2, hitFlash: 0, spores: 0, phase: 1
      });
      this.addFloat(320, 110, 'THE DEFAULT MODE', '#f0b84c');
      return;
    }

    const spots = [
      { x: 150, y: 115 }, { x: 490, y: 115 }, { x: 320, y: 105 },
      { x: 140, y: 235 }, { x: 500, y: 235 }
    ];
    const roster: EnemyKind[] = chamberId === 0
      ? (this.waveIdx === 0 ? ['loop', 'spike', 'loop'] : ['spike', 'weaver', 'loop', 'spike'])
      : (this.waveIdx === 0 ? ['weaver', 'sentinel', 'spike'] : ['sentinel', 'weaver', 'loop', 'spike']);

    roster.forEach((kind, i) => {
      const sp = spots[i % spots.length];
      const hp = kind === 'sentinel' ? 92 : (kind === 'weaver' ? 56 : (kind === 'spike' ? 46 : 52));
      this.enemies.push({
        id: this.nextEnemyId++, kind,
        x: sp.x + (Math.random() - 0.5) * 20, y: sp.y + (Math.random() - 0.5) * 16,
        vx: 0, vy: 0, hp, maxHp: hp,
        radius: kind === 'sentinel' ? 14 : 11,
        stateT: Math.random() * 4, cd: 0.9 + Math.random() * 0.9, telegraph: 0,
        aimAngle: Math.PI / 2, hitFlash: 0, spores: 0, phase: 1
      });
      this.spawnBurst(sp.x, sp.y, '#60e0ff', 10);
    });
  }

  public update(rawDt: number, input: InputState, chamberId: number) {
    const dtClamped = Math.min(0.04, rawDt);
    this.time += dtClamped;

    // Hit-stop freeze frames (Katana ZERO crisp impact!)
    if (this.hitStop > 0) {
      this.hitStop -= dtClamped;
      return;
    }

    // Third-Eye Chronos Slow-Mo
    const wantSlow = input.slowMoHeld && this.player.focus > 4;
    if (wantSlow) {
      this.player.focus = Math.max(0, this.player.focus - 36 * dtClamped);
    } else {
      this.player.focus = Math.min(100, this.player.focus + 16 * dtClamped);
    }
    const timeScale = wantSlow ? 0.25 : 1.0;
    const dt = dtClamped * timeScale;
    const playerDt = dtClamped * (wantSlow ? 0.45 : 1.0); // player stays slightly snappier in Chronos!

    SFX.setAtmosphere(this.enemies.length > 0 ? (this.player.breakthroughTimer > 0 ? 1.0 : 0.6) : 0.15, wantSlow ? 1 : 0);

    // Breakthrough Surge activation
    if (input.breakthroughQueued && this.player.resonance >= 100 && this.player.breakthroughTimer <= 0) {
      this.triggerBreakthrough();
    }
    if (this.player.breakthroughTimer > 0) {
      this.player.breakthroughTimer = Math.max(0, this.player.breakthroughTimer - dtClamped);
      this.player.resonance = (this.player.breakthroughTimer / 8.0) * 100;
    }

    this.updatePlayer(playerDt, input);
    this.updateEchoes(dt);
    this.updateOrbitBlades(dt);
    this.updateClones(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updateEffects(dtClamped);

    // Smooth camera follow + slight aim look-ahead
    const lookX = Math.cos(this.player.aimAngle) * 26;
    const lookY = Math.sin(this.player.aimAngle) * 16;
    const targetCamX = Math.max(0, Math.min(this.worldW - 480, this.player.x + lookX - 240));
    const targetCamY = Math.max(0, Math.min(this.worldH - 270, this.player.y + lookY - 135));
    this.camX += (targetCamX - this.camX) * Math.min(1, dtClamped * 9);
    this.camY += (targetCamY - this.camY) * Math.min(1, dtClamped * 9);

    if (this.shake > 0.1) this.shake *= 0.85; else this.shake = 0;
    if (this.chromaKick > 0.01) this.chromaKick *= 0.88; else this.chromaKick = 0;

    // Wave & Chamber completion checks
    if (!this.chamberCleared && this.enemies.length === 0) {
      this.waveIdx++;
      if (this.waveIdx < this.totalWaves) {
        this.spawnWave(chamberId);
        this.addFloat(this.player.x, this.player.y - 20, `WAVE ${this.waveIdx + 1}/${this.totalWaves}`, '#60e0ff');
      } else {
        this.chamberCleared = true;
        this.portalOpen = true;
        const reward = this.isBossChamber ? 120 : 45;
        this.aetherCollected += reward;
        SFX.breakthrough();
        this.addFloat(this.portalX, this.portalY + 20, 'PORTAL OPEN — WALK NORTH', '#5effb0');
        this.cb.onChamberCleared(reward);
      }
    }

    // Walking into open North Portal advances to Map / next Chamber!
    if (this.portalOpen && Math.hypot(this.player.x - this.portalX, this.player.y - (this.portalY + 12)) < 26) {
      this.portalOpen = false;
      this.cb.onEnterPortal();
    }
  }

  private triggerBreakthrough() {
    this.player.breakthroughTimer = 8.0;
    this.chromaKick = 1.0;
    this.shake = 9;
    this.hitStop = 0.07;
    SFX.breakthrough();
    this.addFloat(this.player.x, this.player.y - 24, 'BREAKTHROUGH SURGE!', '#ff90f0');
    this.spawnBurst(this.player.x, this.player.y, '#ff90f0', 28);
    // Radial knockback & clear nearby enemy bullets!
    for (const p of this.projectiles) {
      if (!p.fromPlayer && Math.hypot(p.x - this.player.x, p.y - this.player.y) < 120) {
        p.fromPlayer = true; p.deflected = true;
        const a = Math.atan2(p.y - this.player.y, p.x - this.player.x);
        p.vx = Math.cos(a) * 260; p.vy = Math.sin(a) * 260;
        p.spriteIdx = 1; p.dmg = 34; p.color = '#ffe184';
      }
    }
  }

  private updatePlayer(dt: number, input: InputState) {
    const p = this.player;
    p.animT += dt;
    if (p.dashCd > 0) p.dashCd -= dt;
    if (p.slashCd > 0) p.slashCd -= dt;
    if (p.slashTimer > 0) p.slashTimer -= dt;
    if (p.castCd > 0) p.castCd -= dt;
    if (p.invuln > 0) p.invuln -= dt;
    if (p.comboReset > 0) {
      p.comboReset -= dt;
      if (p.comboReset <= 0) p.comboStep = 0;
    }

    // Manual aim angle update
    if (input.usingTouchAim) {
      if (Math.hypot(input.aimX, input.aimY) > 0.15) {
        p.aimAngle = Math.atan2(input.aimY, input.aimX);
      }
    } else {
      const worldMouseX = input.aimX + this.camX;
      const worldMouseY = input.aimY + this.camY;
      p.aimAngle = Math.atan2(worldMouseY - p.y, worldMouseX - p.x);
    }
    p.facing = Math.cos(p.aimAngle) >= 0 ? 1 : -1;

    // Phase Dash
    if (input.dashQueued && p.dashCd <= 0) {
      const mLen = Math.hypot(input.moveX, input.moveY);
      p.dashDx = mLen > 0.1 ? input.moveX / mLen : Math.cos(p.aimAngle);
      p.dashDy = mLen > 0.1 ? input.moveY / mLen : Math.sin(p.aimAngle);
      p.dashTimer = 0.15;
      p.dashCd = 0.44;
      p.invuln = Math.max(p.invuln, 0.22);
      SFX.dash();
      this.chromaKick = Math.max(this.chromaKick, 0.35);
      this.fireDashHexEffects();
    }

    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      p.vx = p.dashDx * 410;
      p.vy = p.dashDy * 410;
      this.afterimages.push({ x: p.x, y: p.y, sx: 0, sy: 32, flip: p.facing < 0, life: 0.22, maxLife: 0.22, tint: '#44e0ff' });
    } else {
      const speed = p.breakthroughTimer > 0 ? 168 : 144;
      const mLen = Math.hypot(input.moveX, input.moveY);
      const nx = mLen > 1 ? input.moveX / mLen : input.moveX;
      const ny = mLen > 1 ? input.moveY / mLen : input.moveY;
      p.vx = nx * speed;
      p.vy = ny * speed;
    }

    // Apply movement + pillar & arena wall collision
    p.x = Math.max(this.padX + 10, Math.min(this.worldW - this.padX - 10, p.x + p.vx * dt));
    p.y = Math.max(this.padY + 12, Math.min(this.worldH - this.padY - 10, p.y + p.vy * dt));
    for (const pil of this.pillars) {
      const dx = p.x - pil.x, dy = p.y - pil.y, d = Math.hypot(dx, dy);
      const minD = pil.r + 9;
      if (d < minD && d > 0.01) {
        p.x = pil.x + (dx / d) * minD;
        p.y = pil.y + (dy / d) * minD;
      }
    }

    // Manual-Aim 3-Hit Prism Blade Melee Slash!
    if (input.slashQueued && p.slashCd <= 0) {
      this.performMeleeSlash(false);
    }

    // Manual-Aim Fractal Cast!
    if (input.castQueued && p.castCd <= 0) {
      this.performCast(p.x, p.y, p.aimAngle, false);
    }
  }

  private getEffectiveMult(chain: CompiledPortChain): number {
    let m = chain.dmgMult;
    if (this.player.breakthroughTimer > 0 && chain.breakthroughX2) m *= 2.0;
    if (chain.egoCrit && this.player.hp < this.player.maxHp * 0.5) m *= 2.1;
    return m;
  }

  private performMeleeSlash(isEcho: boolean, fixedAngle?: number, fixedX?: number, fixedY?: number) {
    const p = this.player;
    const chain = this.chains.melee;
    const step = isEcho ? 0 : p.comboStep;
    const ang = fixedAngle ?? p.aimAngle;
    const ox = fixedX ?? p.x;
    const oy = fixedY ?? p.y;

    if (!isEcho) {
      p.slashCd = step === 2 ? 0.34 : 0.21;
      p.slashTimer = 0.18;
      p.comboStep = (p.comboStep + 1) % 3;
      p.comboReset = 0.72;
      // Snappy Hades micro-lunge toward aim!
      p.x = Math.max(this.padX + 10, Math.min(this.worldW - this.padX - 10, p.x + Math.cos(ang) * (step === 2 ? 18 : 9)));
      p.y = Math.max(this.padY + 12, Math.min(this.worldH - this.padY - 10, p.y + Math.sin(ang) * (step === 2 ? 18 : 9)));
      SFX.slash(step);
    }

    const radius = step === 2 ? 48 : 38;
    const spread = step === 2 ? 1.5 : 1.35;
    const col = isEcho ? '#a48aff' : ['#58e8ff', '#ff74e6', '#ffe48a'][step];
    this.slashes.push({ x: ox, y: oy, angle: ang, radius, spread, life: 0.16, maxLife: 0.16, color: col, isEcho });

    const mult = this.getEffectiveMult(chain) * (isEcho ? 0.65 : 1.0);
    const baseDmg = (step === 2 ? 32 : 20) * mult;

    // 1. Hit enemies inside slash arc
    let hitAny = false;
    for (const e of this.enemies) {
      const dx = e.x - ox, dy = e.y - oy;
      const dist = Math.hypot(dx, dy);
      if (dist <= radius + e.radius) {
        const diff = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - ang), Math.cos(Math.atan2(dy, dx) - ang)));
        if (diff <= spread * 0.65 || dist < 18) {
          hitAny = true;
          this.damageEnemy(e, baseDmg, ang, chain, step === 2);
        }
      }
    }
    if (hitAny && !isEcho) {
      this.hitStop = Math.max(this.hitStop, step === 2 ? 0.048 : 0.025);
      this.shake = Math.max(this.shake, step === 2 ? 5.5 : 2.8);
    }

    // 2. KATANA ZERO BULLET DEFLECT + PRISM CAST SPLIT!
    for (const b of this.projectiles) {
      const dx = b.x - ox, dy = b.y - oy;
      const dist = Math.hypot(dx, dy);
      if (dist > radius + b.radius + 6) continue;
      const diff = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - ang), Math.cos(Math.atan2(dy, dx) - ang)));
      if (diff > spread * 0.72) continue;

      if (!b.fromPlayer) {
        // DEFLECT!
        b.fromPlayer = true;
        b.deflected = true;
        const spd = 290;
        b.vx = Math.cos(ang) * spd;
        b.vy = Math.sin(ang) * spd;
        b.dmg = 38 * mult * (chain.deflectAmp ? 2.0 : 1.0);
        b.spriteIdx = 1;
        b.color = '#ffe184';
        b.life = 1.6;
        b.pierce = 1 + chain.pierce;
        b.hitIds.clear();
        this.gainResonance(14 + chain.resonanceGain);
        this.hitStop = 0.058;
        this.shake = 6.5;
        this.chromaKick = 0.85;
        SFX.deflect();
        this.addFloat(b.x, b.y - 8, 'DEFLECT!', '#ffe184');
        this.spawnBurst(b.x, b.y, '#ffe184', 16);
        this.spawnShockwave(b.x, b.y, 44, '#ffe184');
      } else if (!b.isWave && !b.deflected && !isEcho) {
        // PRISM BLADE + CAST SYNERGY: Slashing your own Fractal Bolt splits it into a 3-way razor fan!
        b.life = 0;
        SFX.deflect();
        this.addFloat(b.x, b.y - 8, 'PRISM FAN!', '#58e8ff');
        this.spawnShockwave(b.x, b.y, 34, '#58e8ff');
        for (const off of [-0.22, 0, 0.22]) {
          this.spawnPlayerBolt(b.x, b.y, ang + off, b.dmg * 0.85, 290, 1 + chain.pierce, '#ffe48a', 1, chain, true);
        }
      }
    }

    // 3. Universal Adaptive Melee Hexes: Kinetic Crescent / Prism Shards / Dissociative 3rd-Hit Phantom!
    if (chain.bladeWave || p.breakthroughTimer > 0) {
      const waves = 1 + (chain.splitCount > 0 ? 1 : 0);
      for (let i = 0; i < waves; i++) {
        const off = waves > 1 ? (i === 0 ? -0.16 : 0.16) : 0;
        this.spawnPlayerBolt(ox + Math.cos(ang) * 14, oy + Math.sin(ang) * 14, ang + off, 18 * mult, 255, 2 + chain.pierce, col, 0, chain, true);
      }
    } else if (chain.splitCount > 0) {
      // Prism Splitter on SLASH bursts outward prism shards even without Kinetic Crescent!
      for (let i = 0; i < chain.splitCount; i++) {
        const off = (i - (chain.splitCount - 1) / 2) * 0.34;
        this.spawnPlayerBolt(ox + Math.cos(ang + off) * 14, oy + Math.sin(ang + off) * 14, ang + off, 14 * mult, 240, chain.pierce, '#58e8ff', 0, chain, false);
      }
    }
    if (chain.dashClone && step === 2 && !isEcho) {
      // Dissociative Echo on SLASH leaves an exploding phantom on 3rd combo hit!
      this.clones.push({ x: ox + Math.cos(ang) * 18, y: oy + Math.sin(ang) * 18, timer: 0.48, dmg: 28 * mult });
    }
    if (step === 2 && !isEcho) this.spawnShockwave(ox + Math.cos(ang) * 16, oy + Math.sin(ang) * 16, 46, '#ffe48a');

    // 4. Ophanim Orbit Blades wired to MELEE
    if (chain.orbitBlades > 0 && !isEcho && this.orbitBlades.length < 6) {
      for (let i = 0; i < chain.orbitBlades; i++) {
        this.orbitBlades.push({ angle: ang + (i * Math.PI), life: 4.5, dmg: 16 * mult });
      }
    }

    // 5. Time Echo replay
    if (chain.echoDelay && !isEcho) {
      this.echoes.push({ timer: 0.42, fn: () => this.performMeleeSlash(true, ang, ox, oy) });
    }
  }

  private performCast(ox: number, oy: number, ang: number, isEcho: boolean) {
    const chain = this.chains.cast;
    if (!isEcho) {
      this.player.castCd = 0.42;
      SFX.cast();
    }
    const mult = this.getEffectiveMult(chain) * (isEcho ? 0.65 : 1.0);
    const totalBolts = (1 + chain.splitCount) * (this.player.breakthroughTimer > 0 && chain.breakthroughX2 ? 2 : 1);
    const spreadStep = 0.16;
    const startOff = -((totalBolts - 1) * spreadStep) / 2;
    const extraPierce = (chain.bladeWave ? 1 : 0) + (chain.deflectAmp ? 1 : 0);
    const speed = chain.deflectAmp ? 295 : 245;

    for (let i = 0; i < totalBolts; i++) {
      const a = ang + startOff + i * spreadStep;
      this.spawnPlayerBolt(ox + Math.cos(a) * 10, oy + Math.sin(a) * 10, a, 20 * mult, speed, chain.pierce + extraPierce, isEcho ? '#a48aff' : '#58e8ff', chain.bladeWave ? 1 : 0, chain, !!chain.bladeWave);
    }

    if (chain.orbitBlades > 0 && !isEcho && this.orbitBlades.length < 6) {
      for (let i = 0; i < chain.orbitBlades; i++) {
        this.orbitBlades.push({ angle: ang + i * Math.PI, life: 4.5, dmg: 15 * mult });
      }
    }

    if (chain.echoDelay && !isEcho) {
      this.echoes.push({ timer: 0.45, fn: () => this.performCast(ox, oy, ang, true) });
    }
  }

  private fireDashHexEffects() {
    const p = this.player;
    const chain = this.chains.dash;
    const mult = this.getEffectiveMult(chain);
    this.spawnShockwave(p.x, p.y, 28, '#e664d8');
    if (chain.dashClone) {
      this.clones.push({ x: p.x, y: p.y, timer: 0.52, dmg: 30 * mult });
    }
    if (chain.gravityPull) {
      // Gravity Fold on DASH pulls nearby foes into your wake!
      for (const e of this.enemies) {
        if (Math.hypot(e.x - p.x, e.y - p.y) < 115) {
          const a = Math.atan2(p.y - e.y, p.x - e.x);
          e.vx += Math.cos(a) * 165; e.vy += Math.sin(a) * 165;
        }
      }
    }
    if (chain.orbitBlades > 0 && this.orbitBlades.length < 6) {
      for (let i = 0; i < chain.orbitBlades; i++) {
        this.orbitBlades.push({ angle: p.aimAngle + i * Math.PI, life: 4.5, dmg: 16 * mult });
      }
    }
    if (chain.bladeWave || chain.splitCount > 0) {
      const count = 2 + chain.splitCount;
      for (let i = 0; i < count; i++) {
        const a = p.aimAngle + Math.PI + (i - (count - 1) / 2) * 0.28;
        this.spawnPlayerBolt(p.x, p.y, a, 16 * mult, 225, chain.pierce, '#d866c4', 0, chain, true);
      }
    }
    if (chain.echoDelay) {
      const sx = p.x, sy = p.y, sa = p.aimAngle;
      this.echoes.push({
        timer: 0.4,
        fn: () => {
          this.spawnShockwave(sx, sy, 34, '#a48aff');
          for (const e of this.enemies) {
            if (Math.hypot(e.x - sx, e.y - sy) < 48) this.damageEnemy(e, 18 * mult, sa, chain, false);
          }
        }
      });
    }
  }

  private spawnPlayerBolt(
    x: number, y: number, ang: number, dmg: number, speed: number,
    pierce: number, color: string, spriteIdx: number, mods: CompiledPortChain, isWave: boolean
  ) {
    this.projectiles.push({
      fromPlayer: true, isWave,
      x, y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
      dmg, radius: isWave ? 8 : 5, life: 1.5, pierce, color, spriteIdx,
      hitIds: new Set(), mods
    });
  }

  private damageEnemy(e: EnemyEntity, rawDmg: number, knockAngle: number, mods?: CompiledPortChain, heavy = false) {
    const crit = Math.random() < (mods ? mods.critChance : 0.08);
    const dmg = Math.round(rawDmg * (crit ? 1.65 : 1.0));
    e.hp -= dmg;
    e.hitFlash = 0.14;
    const kb = e.kind === 'boss_default' ? 18 : (heavy ? 115 : 62);
    e.vx += Math.cos(knockAngle) * kb;
    e.vy += Math.sin(knockAngle) * kb;

    SFX.hit(crit);
    this.gainResonance(4 + (mods ? mods.resonanceGain * 0.4 : 0));
    this.spawnBurst(e.x, e.y, crit ? '#ffe184' : '#58e8ff', crit ? 12 : 7);
    this.addFloat(e.x, e.y - 12, crit ? `${dmg}!` : `${dmg}`, crit ? '#ffe184' : '#e8f6ff');

    // Mod triggers: Mycelial Spores, Synaptic Arc Lightning, Gravity Fold!
    if (mods?.sporeInfect) e.spores = Math.min(5, e.spores + 1);
    if (mods?.gravityPull) {
      for (const other of this.enemies) {
        if (other !== e && Math.hypot(other.x - e.x, other.y - e.y) < 92) {
          const a = Math.atan2(e.y - other.y, e.x - other.x);
          other.vx += Math.cos(a) * 140; other.vy += Math.sin(a) * 140;
        }
      }
    }
    if (mods && mods.chainArc > 0) {
      let jumped = 0;
      for (const other of this.enemies) {
        if (other !== e && other.hp > 0 && Math.hypot(other.x - e.x, other.y - e.y) < 96 && jumped < mods.chainArc) {
          jumped++;
          other.hp -= Math.round(dmg * 0.55);
          other.hitFlash = 0.12;
          this.spawnBurst(other.x, other.y, '#6ae0ff', 6);
          this.slashes.push({
            x: e.x, y: e.y, angle: Math.atan2(other.y - e.y, other.x - e.x),
            radius: Math.hypot(other.x - e.x, other.y - e.y), spread: 0.08,
            life: 0.12, maxLife: 0.12, color: '#6ae0ff', isEcho: true
          });
        }
      }
    }

    if (e.hp <= 0) this.onEnemyKilled(e, mods);
  }

  private onEnemyKilled(e: EnemyEntity, mods?: CompiledPortChain) {
    this.spawnBurst(e.x, e.y, e.kind === 'boss_default' ? '#ffe184' : '#ff74e6', e.kind === 'boss_default' ? 40 : 18);
    this.shake = Math.max(this.shake, e.kind === 'boss_default' ? 12 : 4);
    this.gainResonance(10);
    // Mycelial spore death detonation!
    if (e.spores > 0) {
      this.spawnBurst(e.x, e.y, '#4cd99b', 18);
      for (const other of this.enemies) {
        if (other !== e && other.hp > 0 && Math.hypot(other.x - e.x, other.y - e.y) < 76) {
          other.hp -= 16 * e.spores;
          other.hitFlash = 0.14;
          this.addFloat(other.x, other.y - 10, `SPORE ${16 * e.spores}`, '#4cd99b');
        }
      }
    }
    // Lucid Stabilizer heal
    if (mods?.vampShield && this.player.breakthroughTimer <= 0) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 4);
    }
  }

  private gainResonance(amt: number) {
    if (this.player.breakthroughTimer > 0) return;
    const prev = this.player.resonance;
    this.player.resonance = Math.min(100, this.player.resonance + amt);
    if (prev < 100 && this.player.resonance >= 100) {
      this.addFloat(this.player.x, this.player.y - 22, 'BREAKTHROUGH READY [E]', '#ff90f0');
    }
  }

  private updateEnemies(dt: number) {
    const p = this.player;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hp <= 0) { this.enemies.splice(i, 1); continue; }
      e.stateT += dt;
      if (e.hitFlash > 0) e.hitFlash -= dt;
      e.cd -= dt;

      const dx = p.x - e.x, dy = p.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const toPlayer = Math.atan2(dy, dx);

      if (e.kind === 'loop') {
        // Orbiting Möbius chaser + periodic dash burst
        const orbitAng = toPlayer + Math.sin(e.stateT * 2.2) * 0.85;
        e.vx += Math.cos(orbitAng) * 210 * dt;
        e.vy += Math.sin(orbitAng) * 210 * dt;
        if (e.cd <= 0 && dist < 190) {
          e.vx = Math.cos(toPlayer) * 240;
          e.vy = Math.sin(toPlayer) * 240;
          e.cd = 1.9;
          this.spawnBurst(e.x, e.y, '#f0b84c', 6);
        }
      } else if (e.kind === 'spike') {
        // Keeps medium distance, telegraphs crimson line, fires 3-burst deflectable needles!
        const pref = dist < 110 ? -1 : (dist > 175 ? 1 : 0);
        e.vx += Math.cos(toPlayer) * pref * 140 * dt;
        e.vy += Math.sin(toPlayer) * pref * 140 * dt;
        if (e.cd <= 0.45 && e.telegraph <= 0) {
          e.telegraph = 0.45;
          e.aimAngle = toPlayer;
        }
        if (e.telegraph > 0) e.telegraph -= dt;
        if (e.cd <= 0) {
          e.cd = 2.1;
          for (const off of [-0.14, 0, 0.14]) {
            const a = e.aimAngle + off;
            this.projectiles.push({
              fromPlayer: false, x: e.x, y: e.y,
              vx: Math.cos(a) * 150, vy: Math.sin(a) * 150,
              dmg: 12, radius: 5, life: 2.6, pierce: 0, color: '#ff4a6e', spriteIdx: 2, hitIds: new Set()
            });
          }
        }
      } else if (e.kind === 'weaver') {
        // Drifts & weaves spiral magenta orbs
        const strafe = toPlayer + Math.PI / 2;
        e.vx += Math.cos(strafe) * 95 * dt;
        e.vy += Math.sin(strafe) * 95 * dt;
        if (e.cd <= 0) {
          e.cd = 1.75;
          const base = e.stateT * 1.3;
          for (let k = 0; k < 5; k++) {
            const a = base + (k * Math.PI * 2) / 5;
            this.projectiles.push({
              fromPlayer: false, x: e.x, y: e.y,
              vx: Math.cos(a) * 105, vy: Math.sin(a) * 105,
              dmg: 11, radius: 5, life: 3.0, pierce: 0, color: '#e658d0', spriteIdx: 3, hitIds: new Set()
            });
          }
        }
      } else if (e.kind === 'sentinel') {
        // Heavy temple guardian advancing + radial slam wave
        e.vx += Math.cos(toPlayer) * 115 * dt;
        e.vy += Math.sin(toPlayer) * 115 * dt;
        if (e.cd <= 0) {
          e.cd = 2.5;
          for (let k = 0; k < 8; k++) {
            const a = (k * Math.PI * 2) / 8 + e.stateT;
            this.projectiles.push({
              fromPlayer: false, x: e.x, y: e.y,
              vx: Math.cos(a) * 96, vy: Math.sin(a) * 96,
              dmg: 14, radius: 5, life: 2.4, pierce: 0, color: '#f0b84c', spriteIdx: 2, hitIds: new Set()
            });
          }
        }
      } else if (e.kind === 'boss_default') {
        // CHAPTER I BOSS: THE DEFAULT MODE (2 Phases!)
        if (e.hp < e.maxHp * 0.5 && e.phase === 1) {
          e.phase = 2;
          this.shake = 10; this.chromaKick = 0.9;
          this.addFloat(e.x, e.y - 26, 'PHASE II — EGO LOCKDOWN!', '#ff5274');
          // Summon 2 Thought Loops
          for (const sx of [160, 480]) {
            this.enemies.push({
              id: this.nextEnemyId++, kind: 'loop', x: sx, y: 120, vx: 0, vy: 0,
              hp: 42, maxHp: 42, radius: 11, stateT: 0, cd: 1.2, telegraph: 0, aimAngle: 0, hitFlash: 0, spores: 0, phase: 1
            });
          }
        }
        // Glides smoothly across upper sanctum
        const gx = 320 + Math.cos(e.stateT * 0.7) * 120;
        const gy = 148 + Math.sin(e.stateT * 1.1) * 44;
        e.vx += (gx - e.x) * 2.4 * dt;
        e.vy += (gy - e.y) * 2.4 * dt;
        if (e.cd <= 0) {
          e.cd = e.phase === 2 ? 1.15 : 1.55;
          const pattern = Math.floor(e.stateT) % 2;
          if (pattern === 0) {
            const count = e.phase === 2 ? 12 : 9;
            for (let k = 0; k < count; k++) {
              const a = e.stateT * 1.4 + (k * Math.PI * 2) / count;
              this.projectiles.push({
                fromPlayer: false, x: e.x, y: e.y,
                vx: Math.cos(a) * 112, vy: Math.sin(a) * 112,
                dmg: 13, radius: 5, life: 3.4, pierce: 0, color: '#e658d0', spriteIdx: 3, hitIds: new Set()
              });
            }
          } else {
            for (const off of [-0.26, -0.13, 0, 0.13, 0.26]) {
              const a = toPlayer + off;
              this.projectiles.push({
                fromPlayer: false, x: e.x, y: e.y,
                vx: Math.cos(a) * 165, vy: Math.sin(a) * 165,
                dmg: 14, radius: 5, life: 2.8, pierce: 0, color: '#ff4a6e', spriteIdx: 2, hitIds: new Set()
              });
            }
          }
        }
      }

      // Apply drag + clamp to arena
      e.vx *= Math.pow(0.06, dt);
      e.vy *= Math.pow(0.06, dt);
      e.x = Math.max(this.padX + e.radius, Math.min(this.worldW - this.padX - e.radius, e.x + e.vx * dt));
      e.y = Math.max(this.padY + e.radius, Math.min(this.worldH - this.padY - e.radius, e.y + e.vy * dt));

      // Contact damage to player
      if (dist < e.radius + 9 && p.invuln <= 0) {
        this.damagePlayer(12, Math.atan2(p.y - e.y, p.x - e.x));
      }
    }
  }

  private damagePlayer(dmg: number, knockAng: number) {
    const p = this.player;
    p.hp = Math.max(0, p.hp - dmg);
    p.invuln = 0.72;
    p.x = Math.max(this.padX + 10, Math.min(this.worldW - this.padX - 10, p.x + Math.cos(knockAng) * 14));
    p.y = Math.max(this.padY + 12, Math.min(this.worldH - this.padY - 10, p.y + Math.sin(knockAng) * 14));
    this.shake = 8;
    this.chromaKick = 0.9;
    this.hitStop = 0.04;
    SFX.hurt();
    this.addFloat(p.x, p.y - 16, `-${dmg}`, '#ff5274');
    this.spawnBurst(p.x, p.y, '#ff5274', 14);

    // Bad-Trip Paranoia Thorns counter-burst!
    const allChains = [this.chains.melee, this.chains.cast, this.chains.dash];
    const thornChain = allChains.find(c => c.paranoiaThorns);
    if (thornChain) {
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI * 2) / 6;
        this.spawnPlayerBolt(p.x, p.y, a, 22 * this.getEffectiveMult(thornChain), 230, 1, '#ff5274', 2, thornChain, true);
      }
    }

    if (p.hp <= 0) this.cb.onPlayerDefeated();
  }

  private updateProjectiles(dt: number) {
    const p = this.player;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const b = this.projectiles[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;

      if (b.life <= 0 || b.x < this.padX || b.x > this.worldW - this.padX || b.y < this.padY || b.y > this.worldH - this.padY) {
        this.projectiles.splice(i, 1);
        continue;
      }

      // Pillar collision (non-waves stop on pillars)
      if (!b.isWave && this.pillars.some(pil => Math.hypot(b.x - pil.x, b.y - pil.y) < pil.r + b.radius - 2)) {
        this.spawnBurst(b.x, b.y, b.color, 5);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (b.fromPlayer) {
        for (const e of this.enemies) {
          if (e.hp > 0 && !b.hitIds.has(e.id) && Math.hypot(b.x - e.x, b.y - e.y) < e.radius + b.radius + 2) {
            b.hitIds.add(e.id);
            this.damageEnemy(e, b.dmg, Math.atan2(b.vy, b.vx), b.mods, !!b.deflected);
            if (b.pierce > 0) b.pierce--;
            else { b.life = 0; break; }
          }
        }
      } else {
        const dp = Math.hypot(b.x - p.x, b.y - p.y);
        // Graze mechanic while dashing or narrowly dodging!
        if (!b.grazed && dp < 24 && (p.dashTimer > 0 || dp > 12)) {
          b.grazed = true;
          this.gainResonance(7);
          this.spawnBurst(p.x, p.y, '#58e8ff', 4);
        }
        if (dp < 8 + b.radius && p.invuln <= 0) {
          this.damagePlayer(b.dmg, Math.atan2(b.vy, b.vx));
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private updateOrbitBlades(dt: number) {
    for (let i = this.orbitBlades.length - 1; i >= 0; i--) {
      const ob = this.orbitBlades[i];
      ob.angle += dt * 5.2;
      ob.life -= dt;
      if (ob.life <= 0) { this.orbitBlades.splice(i, 1); continue; }
      const bx = this.player.x + Math.cos(ob.angle) * 28;
      const by = this.player.y + Math.sin(ob.angle) * 24;
      for (const e of this.enemies) {
        if (e.hp > 0 && Math.hypot(e.x - bx, e.y - by) < e.radius + 7 && e.hitFlash <= 0) {
          this.damageEnemy(e, ob.dmg, ob.angle, this.chains.dash, false);
        }
      }
    }
  }

  private updateClones(dt: number) {
    for (let i = this.clones.length - 1; i >= 0; i--) {
      const c = this.clones[i];
      c.timer -= dt;
      if (c.timer <= 0) {
        this.spawnBurst(c.x, c.y, '#d866c4', 20);
        this.shake = Math.max(this.shake, 4);
        SFX.hit(true);
        for (const e of this.enemies) {
          if (e.hp > 0 && Math.hypot(e.x - c.x, e.y - c.y) < 62) {
            this.damageEnemy(e, c.dmg, Math.atan2(e.y - c.y, e.x - c.x), this.chains.dash, true);
          }
        }
        this.clones.splice(i, 1);
      }
    }
  }

  private updateEchoes(dt: number) {
    for (let i = this.echoes.length - 1; i >= 0; i--) {
      this.echoes[i].timer -= dt;
      if (this.echoes[i].timer <= 0) {
        const fn = this.echoes[i].fn;
        this.echoes.splice(i, 1);
        fn();
      }
    }
  }

  private updateEffects(dt: number) {
    // Update real-time flowing cosmic scarf ribbon behind Psychonaut
    if (this.scarfNodes.length > 0) {
      this.scarfNodes[0].x = this.player.x - this.player.facing * 5;
      this.scarfNodes[0].y = this.player.y - 12;
      for (let i = 1; i < this.scarfNodes.length; i++) {
        const prev = this.scarfNodes[i - 1], cur = this.scarfNodes[i];
        const waveX = -this.player.facing * 3.5 + Math.sin(this.time * 7 + i * 0.9) * 1.4;
        const waveY = Math.cos(this.time * 5 + i) * 1.1;
        cur.x += (prev.x + waveX - cur.x) * Math.min(1, dt * 18);
        cur.y += (prev.y + waveY - cur.y) * Math.min(1, dt * 18);
      }
    }
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      sw.r = sw.maxR * (1 - sw.life / sw.maxLife);
      if (sw.life <= 0) this.shockwaves.splice(i, 1);
    }
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life -= dt;
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt; pt.y += pt.vy * dt;
      pt.vx *= 0.92; pt.vy *= 0.92;
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].life -= dt;
      if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
    }
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      this.floaters[i].y -= 18 * dt;
      this.floaters[i].life -= dt;
      if (this.floaters[i].life <= 0) this.floaters.splice(i, 1);
    }
  }

  public spawnShockwave(x: number, y: number, maxR: number, color: string) {
    this.shockwaves.push({ x, y, r: 4, maxR, color, life: 0.24, maxLife: 0.24 });
  }

  public spawnBurst(x: number, y: number, color: string, count: number) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 35 + Math.random() * 115;
      this.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        size: Math.random() < 0.35 ? 2 : 1, color, emissive: true,
        life: 0.28 + Math.random() * 0.28, maxLife: 0.56
      });
    }
  }

  public addFloat(x: number, y: number, text: string, color: string) {
    this.floaters.push({ x, y, text, color, life: 0.95 });
  }

  private traceOctagonPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, cut: number) {
    ctx.beginPath();
    ctx.moveTo(x + cut, y);
    ctx.lineTo(x + w - cut, y);
    ctx.lineTo(x + w, y + cut);
    ctx.lineTo(x + w, y + h - cut);
    ctx.lineTo(x + w - cut, y + h);
    ctx.lineTo(x + cut, y + h);
    ctx.lineTo(x, y + h - cut);
    ctx.lineTo(x, y + cut);
    ctx.closePath();
  }

  // =========================================================================
  // RENDER TO DUAL 480x270 DIFFUSE + EMISSIVE BUFFERS -> WEBGL2 POST SHADER!
  // =========================================================================
  public render(pipe: WebGLPixelPipeline, slowMoHeld: boolean) {
    pipe.clearBuffers();
    const dCtx = pipe.diffCtx;
    const eCtx = pipe.emiCtx;
    const lights: PointLight[] = [];

    const sx = this.shake > 0.2 ? Math.round((Math.random() - 0.5) * this.shake) : 0;
    const sy = this.shake > 0.2 ? Math.round((Math.random() - 0.5) * this.shake) : 0;
    const cx = Math.round(this.camX) + sx;
    const cy = Math.round(this.camY) + sy;

    // 1. Twinkling parallax stars in the live GLSL Cosmic Nebula Abyss (transparent diffuse outside octagon!)
    for (const st of this.stars) {
      const px = Math.floor((st.x - cx * 0.16 + 480) % 480);
      const py = Math.floor((st.y - cy * 0.16 + 270) % 270);
      const tw = 0.45 + 0.55 * Math.sin(this.time * 2.2 + st.ph);
      eCtx.globalAlpha = tw * 0.72;
      eCtx.fillStyle = st.col;
      eCtx.fillRect(px, py, st.s, st.s);
    }
    eCtx.globalAlpha = 1;

    // 2. HADES-STYLE CHAMFERED OCTAGONAL FLOATING SANCTUARY PLATFORM!
    const rx0 = this.padX - cx, ry0 = this.padY - cy;
    const rw = this.worldW - this.padX * 2, rh = this.worldH - this.padY * 2;
    const cut = 56;

    // Sculpted 2.5D hanging obsidian-and-bronze cliff facets beneath the floating octagon!
    const cliffDepth = 26;
    dCtx.fillStyle = '#140f24';
    dCtx.beginPath();
    dCtx.moveTo(rx0, ry0 + rh - cut);
    dCtx.lineTo(rx0 + cut, ry0 + rh);
    dCtx.lineTo(rx0 + rw - cut, ry0 + rh);
    dCtx.lineTo(rx0 + rw, ry0 + rh - cut);
    dCtx.lineTo(rx0 + rw, ry0 + rh - cut + cliffDepth);
    dCtx.lineTo(rx0 + rw - cut, ry0 + rh + cliffDepth);
    dCtx.lineTo(rx0 + cut, ry0 + rh + cliffDepth);
    dCtx.lineTo(rx0, ry0 + rh - cut + cliffDepth);
    dCtx.closePath();
    dCtx.fill();

    // Warm bronze bevel along floating cliff face + glowing ultraviolet fissure!
    dCtx.fillStyle = '#2a1f44';
    dCtx.fillRect(rx0 + cut, ry0 + rh, rw - cut * 2, 7);
    eCtx.strokeStyle = 'rgba(240, 184, 76, 0.42)';
    eCtx.lineWidth = 1;
    eCtx.beginPath();
    eCtx.moveTo(rx0 + cut + 6, ry0 + rh + 12);
    eCtx.lineTo(rx0 + rw - cut - 6, ry0 + rh + 12);
    eCtx.stroke();

    // Clip sanctuary stone floor strictly to the Octagon so live GLSL Cosmic Nebula frames all 4 angled corners!
    dCtx.save();
    this.traceOctagonPath(dCtx, rx0, ry0, rw, rh, cut);
    dCtx.clip();

    // Clear abyss stars inside the solid octagonal floor
    eCtx.save();
    this.traceOctagonPath(eCtx, rx0, ry0, rw, rh, cut);
    eCtx.clip();
    eCtx.clearRect(rx0 - 2, ry0 - 2, rw + 4, rh + 4);

    // 2b. Carved Cosmic Temple Basalt Floor Tiles (warm plum/obsidian stone under amber torchlight!)
    const minC = Math.max(1, Math.floor(cx / 32));
    const maxC = Math.min(this.tileMap[0].length - 2, Math.ceil((cx + 480) / 32));
    const minR = Math.max(1, Math.floor(cy / 32));
    const maxR = Math.min(this.tileMap.length - 2, Math.ceil((cy + 270) / 32));

    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        const v = this.tileMap[r][c];
        const tx = c * 32 - cx;
        const ty = r * 32 - cy;
        dCtx.drawImage(this.diffSheet, v * 32, 160, 32, 32, tx, ty, 32, 32);
        if (v === 2 || v === 4) {
          eCtx.globalAlpha = 0.22;
          eCtx.drawImage(this.emiSheet, v * 32, 160, 32, 32, tx, ty, 32, 32);
          eCtx.globalAlpha = 1;
        }
      }
    }

    // Subtle inlaid golden sanctuary carpet-aisle leading to the North Portal (Hades Tartarus framing!)
    dCtx.fillStyle = 'rgba(130, 52, 76, 0.26)';
    dCtx.fillRect(320 - cx - 26, ry0 + 6, 52, rh - 12);
    dCtx.strokeStyle = 'rgba(224, 164, 62, 0.45)';
    dCtx.lineWidth = 1;
    dCtx.strokeRect(320 - cx - 26, ry0 + 6, 52, rh - 12);

    // 2c. Ornate 64x64 Cosmic Floor Mandala Medallion inlaid in arena center!
    const mX = Math.round(320 - cx - 32), mY = Math.round(202 - cy - 32);
    dCtx.drawImage(this.diffSheet, 0, 352, 64, 64, mX, mY, 64, 64);
    eCtx.globalAlpha = 0.24 + (this.player.resonance / 100) * 0.42;
    eCtx.drawImage(this.emiSheet, 0, 352, 64, 64, mX, mY, 64, 64);
    eCtx.globalAlpha = 1;

    dCtx.restore();
    eCtx.restore();

    // Ornate double-bevelled Gold & Obsidian Octagonal Rim Border
    this.traceOctagonPath(dCtx, rx0, ry0, rw, rh, cut);
    dCtx.strokeStyle = '#9c783c'; dCtx.lineWidth = 3; dCtx.stroke();
    this.traceOctagonPath(eCtx, rx0 + 2, ry0 + 2, rw - 4, rh - 4, cut - 1);
    eCtx.strokeStyle = 'rgba(240, 184, 76, 0.28)'; eCtx.lineWidth = 1; eCtx.stroke();

    // 3. North Chamber Exit Portal Arch
    const portScreenX = Math.round(this.portalX - cx);
    const portScreenY = Math.round(this.portalY - cy);
    dCtx.drawImage(this.diffSheet, 32, 192, 64, 64, portScreenX - 32, portScreenY - 38, 64, 64);
    if (this.portalOpen) {
      eCtx.drawImage(this.emiSheet, 32, 192, 64, 64, portScreenX - 32, portScreenY - 38, 64, 64);
      lights.push({ x: portScreenX, y: portScreenY, radius: 125, r: 0.24, g: 0.92, b: 1.0, intensity: 1.45 + Math.sin(this.time * 5) * 0.2 });
    }

    // 3b. In-World Physical Entity Presence (Mantis behind glass slit / Flickering Machine Elf!)
    if (this.chamberEntity === 'mantis') {
      const ex = Math.round(320 - cx - 32), ey = Math.round(138 - cy - 32);
      dCtx.drawImage(this.diffSheet, 0, 288, 64, 64, ex, ey, 64, 64);
      eCtx.drawImage(this.emiSheet, 0, 288, 64, 64, ex, ey, 64, 64);
      lights.push({ x: ex + 32, y: ey + 32, radius: 135, r: 0.25, g: 1.0, b: 0.62, intensity: 1.2 });
    } else if (this.chamberEntity === 'elf') {
      const ex = Math.round(320 - cx - 32 + Math.sin(this.time * 3.1) * 10);
      const ey = Math.round(140 - cy - 32 + Math.cos(this.time * 2.4) * 6);
      dCtx.drawImage(this.diffSheet, 64, 288, 64, 64, ex, ey, 64, 64);
      eCtx.drawImage(this.emiSheet, 64, 288, 64, 64, ex, ey, 64, 64);
      lights.push({ x: ex + 32, y: ey + 32, radius: 140, r: 0.95, g: 0.35, b: 0.95, intensity: 1.3 });
    }

    // 4. Animated 3-Frame Cosmic Braziers (fiery amber-gold Hades torchlight!)
    const brFrame = Math.floor(this.time * 7) % 3;
    for (const br of this.braziers) {
      const bx = Math.round(br.x - cx), by = Math.round(br.y - cy);
      const f = (brFrame + (br.x > 300 ? 1 : 0)) % 3;
      dCtx.drawImage(this.diffSheet, (5 + f) * 32, 160, 32, 32, bx - 16, by - 22, 32, 32);
      eCtx.drawImage(this.emiSheet, (5 + f) * 32, 160, 32, 32, bx - 16, by - 22, 32, 32);
      lights.push({
        x: bx, y: by - 6, radius: 145,
        r: 1.0, g: 0.56, b: 0.22, intensity: 1.25 + Math.sin(this.time * 8 + br.x) * 0.18
      });
    }

    // 4b. Floating Atmospheric Embers & Dust Motes
    for (const m of this.dustMotes) {
      const my = this.padY + ((m.y - this.time * m.vy) % (this.worldH - this.padY * 2) + (this.worldH - this.padY * 2)) % (this.worldH - this.padY * 2);
      const mx = m.x + Math.sin(this.time * 1.4 + m.ph) * 6;
      const sxm = Math.round(mx - cx), sym = Math.round(my - cy);
      if (sxm >= 0 && sxm < 480 && sym >= 0 && sym < 270) {
        eCtx.globalAlpha = 0.25 + 0.25 * Math.sin(this.time * 3 + m.ph);
        eCtx.fillStyle = m.col;
        eCtx.fillRect(sxm, sym, 1, 1);
      }
    }
    eCtx.globalAlpha = 1;

    // 5. Hades-Style Floor Telegraph Rings, Shockwaves & Crimson Sightlines
    for (const sw of this.shockwaves) {
      const wx = Math.round(sw.x - cx), wy = Math.round(sw.y - cy);
      const alpha = Math.max(0, sw.life / sw.maxLife);
      eCtx.save();
      eCtx.globalAlpha = alpha * 0.85;
      eCtx.strokeStyle = sw.color;
      eCtx.lineWidth = Math.max(1, Math.round(3 * alpha));
      eCtx.beginPath();
      eCtx.ellipse(wx, wy + 2, sw.r, sw.r * 0.55, 0, 0, Math.PI * 2);
      eCtx.stroke();
      eCtx.restore();
    }

    for (const e of this.enemies) {
      const ex = Math.round(e.x - cx), ey = Math.round(e.y - cy);
      if (e.telegraph > 0) {
        eCtx.strokeStyle = 'rgba(255, 72, 112, 0.85)';
        eCtx.lineWidth = 1;
        eCtx.beginPath();
        eCtx.moveTo(ex, ey);
        eCtx.lineTo(ex + Math.cos(e.aimAngle) * 210, ey + Math.sin(e.aimAngle) * 210);
        eCtx.stroke();
      }
      if (e.cd < 0.35 && e.cd > 0 && (e.kind === 'sentinel' || e.kind === 'boss_default' || e.kind === 'loop')) {
        const pulse = 1 - e.cd / 0.35;
        eCtx.strokeStyle = e.kind === 'boss_default' ? 'rgba(255, 110, 196, 0.65)' : 'rgba(240, 184, 76, 0.6)';
        eCtx.lineWidth = 1;
        eCtx.beginPath();
        eCtx.ellipse(ex, ey + 5, (e.radius + 8) * (0.6 + pulse * 0.7), (e.radius + 8) * 0.45 * (0.6 + pulse * 0.7), 0, 0, Math.PI * 2);
        eCtx.stroke();
      }
    }

    // 6. Y-Sorted 2.5D Drawables (Pillars, Clones, Afterimages, 1.35x Bolder Enemies & Hero!)
    type DrawItem = { y: number; draw: () => void };
    const queue: DrawItem[] = [];

    for (const pil of this.pillars) {
      queue.push({
        y: pil.y,
        draw: () => {
          const px = Math.round(pil.x - cx), py = Math.round(pil.y - cy);
          dCtx.fillStyle = 'rgba(4,2,10,0.65)';
          dCtx.beginPath(); dCtx.ellipse(px + 6, py + 7, 20, 7, 0, 0, Math.PI * 2); dCtx.fill();
          dCtx.drawImage(this.diffSheet, 0, 192, 32, 64, px - 16, py - 52, 32, 64);
          eCtx.drawImage(this.emiSheet, 0, 192, 32, 64, px - 16, py - 52, 32, 64);
          lights.push({ x: px, y: py - 18, radius: 62, r: 0.95, g: 0.68, b: 0.3, intensity: 0.55 });
        }
      });
    }

    for (const cl of this.clones) {
      queue.push({
        y: cl.y,
        draw: () => {
          const px = Math.round(cl.x - cx), py = Math.round(cl.y - cy);
          eCtx.globalAlpha = 0.8;
          eCtx.drawImage(this.diffSheet, 128, 32, 32, 32, px - 20, py - 28, 40, 40);
          eCtx.globalAlpha = 1;
          lights.push({ x: px, y: py, radius: 56, r: 0.92, g: 0.32, b: 0.95, intensity: 0.95 });
        }
      });
    }

    for (const af of this.afterimages) {
      queue.push({
        y: af.y - 1,
        draw: () => {
          const px = Math.round(af.x - cx), py = Math.round(af.y - cy);
          eCtx.save();
          eCtx.globalAlpha = (af.life / af.maxLife) * 0.62;
          eCtx.translate(px, py - 12);
          if (af.flip) eCtx.scale(-1, 1);
          eCtx.drawImage(this.emiSheet, af.sx, af.sy, 32, 32, -20, -18, 40, 40);
          eCtx.restore();
        }
      });
    }

    for (const e of this.enemies) {
      queue.push({
        y: e.y,
        draw: () => {
          const px = Math.round(e.x - cx), py = Math.round(e.y - cy);
          const f = Math.floor(e.stateT * 4) % 2;
          dCtx.fillStyle = 'rgba(4,2,12,0.62)';
          dCtx.beginPath(); dCtx.ellipse(px + 2, py + 8, e.radius * 1.1, e.radius * 0.48, 0, 0, Math.PI * 2); dCtx.fill();

          if (e.kind === 'boss_default') {
            dCtx.drawImage(this.diffSheet, f * 64, 96, 64, 64, px - 38, py - 50, 76, 76);
            eCtx.drawImage(this.emiSheet, f * 64, 96, 64, 64, px - 38, py - 50, 76, 76);
            if (e.hitFlash > 0) {
              eCtx.fillStyle = 'rgba(255,255,255,0.65)';
              eCtx.fillRect(px - 22, py - 34, 44, 48);
            }
            lights.push({ x: px, y: py - 10, radius: 155, r: 1.0, g: 0.3, b: 0.65, intensity: 1.45 });
          } else {
            const colMap: Record<string, number> = { loop: 0, spike: 2, weaver: 4, sentinel: 6 };
            const sxTile = (colMap[e.kind] + f) * 32;
            const sz = e.kind === 'sentinel' ? 44 : 38;
            const half = sz >> 1;
            dCtx.drawImage(this.diffSheet, sxTile, 64, 32, 32, px - half, py - half - 8, sz, sz);
            eCtx.drawImage(this.emiSheet, sxTile, 64, 32, 32, px - half, py - half - 8, sz, sz);
            if (e.hitFlash > 0) {
              eCtx.fillStyle = 'rgba(255,255,255,0.75)';
              eCtx.fillRect(px - 9, py - 16, 18, 20);
            }
            if (e.hp < e.maxHp) {
              dCtx.fillStyle = '#0a0b16'; dCtx.fillRect(px - 12, py - half - 12, 24, 3);
              eCtx.fillStyle = '#ff5274'; eCtx.fillRect(px - 11, py - half - 11, Math.max(1, Math.round(22 * (e.hp / e.maxHp))), 1);
            }
            if (e.spores > 0) {
              eCtx.fillStyle = '#4cd99b';
              for (let s = 0; s < e.spores; s++) eCtx.fillRect(px - 6 + s * 3, py - half - 16, 2, 2);
            }
            lights.push({
              x: px, y: py - 6, radius: 62,
              r: e.kind === 'spike' ? 1.0 : (e.kind === 'weaver' ? 0.35 : 1.0),
              g: e.kind === 'weaver' ? 0.85 : 0.42,
              b: e.kind === 'weaver' ? 1.0 : 0.35,
              intensity: 0.72
            });
          }
        }
      });
    }

    // Player Psychonaut (1.35x heroic silhouette + flowing live physics scarf ribbon!)
    queue.push({
      y: this.player.y,
      draw: () => {
        const p = this.player;
        const px = Math.round(p.x - cx), py = Math.round(p.y - cy);
        dCtx.fillStyle = 'rgba(4,2,12,0.65)';
        dCtx.beginPath(); dCtx.ellipse(px + 1, py + 8, 12, 5.5, 0, 0, Math.PI * 2); dCtx.fill();

        // Flowing bioluminescent scarf ribbon physics trailing behind hero!
        if (this.scarfNodes.length > 1) {
          eCtx.save();
          eCtx.lineCap = 'round';
          for (let i = 1; i < this.scarfNodes.length; i++) {
            const a = this.scarfNodes[i - 1], b = this.scarfNodes[i];
            eCtx.strokeStyle = i < 3 ? '#58e8ff' : '#d866c4';
            eCtx.globalAlpha = 0.85 - i * 0.12;
            eCtx.lineWidth = Math.max(1, 4 - i * 0.55);
            eCtx.beginPath();
            eCtx.moveTo(Math.round(a.x - cx), Math.round(a.y - cy));
            eCtx.lineTo(Math.round(b.x - cx), Math.round(b.y - cy));
            eCtx.stroke();
          }
          eCtx.restore();
        }

        let sxTile = 0, syTile = 0;
        if (p.dashTimer > 0) { sxTile = 0; syTile = 32; }
        else if (p.slashTimer > 0) { sxTile = (1 + ((p.comboStep + 2) % 3)) * 32; syTile = 32; }
        else if (Math.hypot(p.vx, p.vy) > 12) { sxTile = (4 + (Math.floor(p.animT * 10) % 4)) * 32; syTile = 0; }
        else { sxTile = (Math.floor(p.animT * 4) % 4) * 32; syTile = 0; }

        const blink = p.invuln > 0 && Math.floor(this.time * 24) % 2 === 0;
        if (!blink) {
          dCtx.save(); dCtx.translate(px, py - 12); if (p.facing < 0) dCtx.scale(-1, 1);
          dCtx.drawImage(this.diffSheet, sxTile, syTile, 32, 32, -21, -20, 42, 42);
          dCtx.restore();
          eCtx.save(); eCtx.translate(px, py - 12); if (p.facing < 0) eCtx.scale(-1, 1);
          eCtx.drawImage(this.emiSheet, sxTile, syTile, 32, 32, -21, -20, 42, 42);
          eCtx.restore();
        }

        // Dynamic cosmic lantern light radiating from Psychonaut!
        lights.unshift({
          x: px, y: py - 6,
          radius: p.breakthroughTimer > 0 ? 190 : 148,
          r: p.breakthroughTimer > 0 ? 1.0 : 0.42,
          g: p.breakthroughTimer > 0 ? 0.48 : 0.86,
          b: 1.0,
          intensity: p.breakthroughTimer > 0 ? 1.6 : 1.2
        });

        // Crisp stylized diamond aim reticle
        const rx = Math.round(px + Math.cos(p.aimAngle) * 30);
        const ry = Math.round(py - 5 + Math.sin(p.aimAngle) * 30);
        eCtx.fillStyle = '#ffe184';
        eCtx.fillRect(rx - 2, ry, 5, 1);
        eCtx.fillRect(rx, ry - 2, 1, 5);
      }
    });

    queue.sort((a, b) => a.y - b.y);
    for (const item of queue) item.draw();

    // 7. Ophanim Orbit Blades
    for (const ob of this.orbitBlades) {
      const bx = Math.round(this.player.x + Math.cos(ob.angle) * 30 - cx);
      const by = Math.round(this.player.y + Math.sin(ob.angle) * 24 - cy);
      eCtx.fillStyle = '#ffe184';
      eCtx.fillRect(bx - 3, by - 3, 6, 6);
      eCtx.fillStyle = '#ffffff';
      eCtx.fillRect(bx - 1, by - 1, 2, 2);
    }

    // 8. HADES x KATANA-ZERO BROAD TAPERED CRESCENT SLASH SMEARS!
    for (const sl of this.slashes) {
      const t = sl.life / sl.maxLife;
      const px = Math.round(sl.x - cx), py = Math.round(sl.y - cy - 5);
      const a0 = sl.angle - sl.spread * 0.55;
      const a1 = sl.angle + sl.spread * 0.55;
      const outerR = sl.radius + 4;
      const innerR = Math.max(8, sl.radius - (14 * t + 4));

      eCtx.save();
      eCtx.globalAlpha = Math.min(1, t * 1.35);
      // Tapered filled crescent body
      eCtx.fillStyle = sl.color;
      eCtx.beginPath();
      eCtx.arc(px, py, outerR, a0, a1);
      eCtx.arc(px, py, innerR, a1, a0, true);
      eCtx.closePath();
      eCtx.fill();
      // Razor white-gold leading edge
      eCtx.strokeStyle = '#fff9e8';
      eCtx.lineWidth = Math.max(1, Math.round(2.5 * t));
      eCtx.beginPath();
      eCtx.arc(px, py, outerR - 1, a0 + 0.08, a1 - 0.08);
      eCtx.stroke();
      eCtx.restore();
      lights.push({ x: px + Math.cos(sl.angle) * 22, y: py + Math.sin(sl.angle) * 22, radius: 115, r: 0.65, g: 0.85, b: 1.0, intensity: t * 1.5 });
    }

    // 9. Projectiles (Crisp pixel sprites + emissive glow!)
    for (const b of this.projectiles) {
      const bx = Math.round(b.x - cx), by = Math.round(b.y - cy);
      dCtx.drawImage(this.diffSheet, b.spriteIdx * 16, 256, 16, 16, bx - 8, by - 8, 16, 16);
      eCtx.drawImage(this.emiSheet, b.spriteIdx * 16, 256, 16, 16, bx - 8, by - 8, 16, 16);
      if (lights.length < 22) {
        lights.push({
          x: bx, y: by, radius: 38,
          r: b.fromPlayer ? (b.deflected ? 1.0 : 0.35) : 1.0,
          g: b.fromPlayer ? 0.9 : 0.32,
          b: b.fromPlayer ? 1.0 : 0.62,
          intensity: 0.72
        });
      }
    }

    // 10. Crisp Emissive Pixel Sparks & Floating Damage Numbers
    for (const pt of this.particles) {
      const px = Math.round(pt.x - cx), py = Math.round(pt.y - cy);
      const ctx = pt.emissive ? eCtx : dCtx;
      ctx.globalAlpha = Math.min(1, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(px, py, pt.size, pt.size);
    }
    eCtx.globalAlpha = 1;

    eCtx.font = 'bold 7px monospace';
    eCtx.textAlign = 'center';
    for (const fl of this.floaters) {
      const fx = Math.round(fl.x - cx), fy = Math.round(fl.y - cy);
      eCtx.globalAlpha = Math.min(1, fl.life * 1.5);
      eCtx.fillStyle = '#080912';
      eCtx.fillText(fl.text, fx + 1, fy + 1);
      eCtx.fillStyle = fl.color;
      eCtx.fillText(fl.text, fx, fy);
    }
    eCtx.globalAlpha = 1;

    // 11. Present through WebGL2 2.5D Dynamic Lighting + Swirling Cosmic Nebula Shader!
    const shaderParams: ShaderParams = {
      time: this.time,
      trip: this.player.resonance / 100,
      breakthrough: this.player.breakthroughTimer > 0 ? Math.min(1, this.player.breakthroughTimer) : 0,
      slowMo: slowMoHeld && this.player.focus > 4 ? 1 : 0,
      chroma: this.chromaKick,
      ambientR: this.isBossChamber ? 0.30 : 0.26,
      ambientG: this.isBossChamber ? 0.16 : 0.19,
      ambientB: this.isBossChamber ? 0.36 : 0.34
    };
    pipe.present(lights, shaderParams);
  }
}
