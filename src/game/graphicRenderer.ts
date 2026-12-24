import * as THREE from 'three';
import {
  Frequency,
  PlatformRect,
  StageLayout,
  isPlatformActive,
} from './stageGenerator';
import {
  EnemyRig3D,
  HeroRig3D,
  addInkOutline,
  createEnemyRig3D,
  createHadesMaterial,
  createHeroRig3D,
  createPaintedFloorTexture,
  createPrismObelisk3D,
  createSpecimenColumn3D,
  setGroupHitFlash,
} from './models3d';

export interface RenderPlayer {
  x: number;
  y: number;
  vx: number;
  vy: number;
  aimAngle: number;
  hp: number;
  maxHp: number;
  dashTimer: number;
  invulnTimer: number;
  slashTimer: number;
  slashDuration: number;
  slashAngle: number;
  slashDir: number;
  slashRadius: number;
  hitFlash: number;
  coyoteTimer: number;
  fallingTimer: number;
  runPhase: number;
}

export type EnemyKind = 'hound' | 'weaver' | 'acolyte' | 'jester' | 'boss';

export interface RenderEnemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hp: number;
  maxHp: number;
  freq: Frequency;
  tags: number;
  hitFlash: number;
  telegraph: number;
  telegraphAngle: number;
  phase: number;
  bossStage?: number;
}

export interface RenderFallingUnit {
  x: number;
  y: number;
  kind: EnemyKind;
  freq: Frequency;
  t: number;
  rot: number;
}

export interface RenderBullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  fromPlayer: boolean;
  freq: Frequency;
  pierceLeft?: number;
  isPrismRay?: boolean;
  isHoming?: boolean;
  trail: Array<{ x: number; y: number }>;
}

export interface RenderBeam {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
  maxLife: number;
  width: number;
}

export interface RenderParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  ink?: boolean;
  life: number;
  maxLife: number;
  shape: 'dot' | 'spark' | 'ring' | 'splat';
}

export interface RenderCallout {
  text: string;
  x: number;
  y: number;
  bg: string;
  fg: string;
  stroke: string;
  tilt: number;
  life: number;
  maxLife: number;
  scale: number;
}

export interface RenderSnapshot {
  time: number;
  stage: StageLayout;
  freq: Frequency;
  prevFreq: Frequency;
  flipAnim: number;
  flipDir: number;
  shakeX: number;
  shakeY: number;
  slowMo: number;
  syncMult: number;
  player: RenderPlayer;
  enemies: RenderEnemy[];
  falling: RenderFallingUnit[];
  bullets: RenderBullet[];
  beams: RenderBeam[];
  particles: RenderParticle[];
  callouts: RenderCallout[];
  aimWorld: { x: number; y: number };
}

interface BridgeVisual {
  plat: PlatformRect;
  solidMesh: THREE.Mesh;
  wireMesh: THREE.LineSegments;
}

interface PillarVisual {
  id: string;
  lucidObj: THREE.Group;
  hyperObj: THREE.Group;
}

interface MirrorVisual {
  id: string;
  x: number;
  y: number;
  lucid: { group: THREE.Group; crystal: THREE.Mesh; ring: THREE.Mesh };
  hyper: { group: THREE.Group; crystal: THREE.Mesh; ring: THREE.Mesh };
}

interface ZoneVisual {
  freq: Frequency;
  ring: THREE.Mesh;
  inner: THREE.Mesh;
}

export class GraphicRenderer {
  private webglRenderer: THREE.WebGLRenderer | null = null;
  private webglCanvas: HTMLCanvasElement | null = null;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-500, 500, 280, -280, 10, 3500);

  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private tmpVec3 = new THREE.Vector3();
  private tmpNdc = new THREE.Vector2();

  // Panning Follow Camera State
  private camX = 500;
  private camZ = 400;
  private camInitialized = false;
  private viewW = 0;
  private viewH = 0;
  private lastTime = 0;

  // Textures & Environment Groups
  private lucidTex!: THREE.CanvasTexture;
  private hyperTex!: THREE.CanvasTexture;
  private stageGroup = new THREE.Group();
  private abyssGroup = new THREE.Group();
  private dynamicGroup = new THREE.Group();
  private builtStageKey = '';
  private activeFreq: Frequency = 'lucid';

  // Stage visuals
  private solidTopMeshes: THREE.Mesh[] = [];
  private solidCliffMeshes: THREE.Mesh[] = [];
  private bridges: BridgeVisual[] = [];
  private pillars: PillarVisual[] = [];
  private mirrors: MirrorVisual[] = [];
  private zones: ZoneVisual[] = [];
  private abyssMonoliths: THREE.Mesh[] = [];
  private abyssHalo!: THREE.Mesh;

  // Entity 3D rigs
  private hero!: HeroRig3D;
  private enemyRigs = new Map<number, EnemyRig3D>();
  private bulletPool: THREE.Mesh[] = [];
  private ghostBulletPool: THREE.Mesh[] = [];
  private beamPool: THREE.Mesh[] = [];
  private fallingMeshes: THREE.Mesh[] = [];

  // Shared lights
  private dirLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private heroPointLight!: THREE.PointLight;

  constructor() {
    this.scene.add(this.abyssGroup, this.stageGroup, this.dynamicGroup);
  }

  private ensureWebGL(overlayCanvas: HTMLCanvasElement): void {
    if (this.webglRenderer) return;

    const parent = overlayCanvas.parentElement ?? document.body;
    const glCanvas = document.createElement('canvas');
    glCanvas.id = 'webgl-3d-canvas';
    glCanvas.style.position = 'absolute';
    glCanvas.style.inset = '0';
    glCanvas.style.width = '100%';
    glCanvas.style.height = '100%';
    glCanvas.style.zIndex = '1';
    glCanvas.style.pointerEvents = 'none';
    parent.insertBefore(glCanvas, overlayCanvas);

    // Ensure 2D overlay canvas sits transparently above WebGL 3D canvas
    overlayCanvas.style.position = 'relative';
    overlayCanvas.style.zIndex = '2';
    overlayCanvas.style.background = 'transparent';

    this.webglCanvas = glCanvas;
    this.webglRenderer = new THREE.WebGLRenderer({
      canvas: glCanvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.webglRenderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.webglRenderer.shadowMap.enabled = true;
    this.webglRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.webglRenderer.outputColorSpace = THREE.SRGBColorSpace;

    // Scene lighting
    this.hemiLight = new THREE.HemisphereLight(0xbbeeff, 0x0b1626, 0.95);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xffffff, 1.35);
    this.dirLight.position.set(-420, 680, 360);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(1024, 1024);
    this.dirLight.shadow.camera.near = 100;
    this.dirLight.shadow.camera.far = 2200;
    const d = 620;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.scene.add(this.dirLight, this.dirLight.target);

    this.heroPointLight = new THREE.PointLight(0x00f0ff, 2.2, 340, 1.4);
    this.heroPointLight.position.set(0, 60, 0);
    this.scene.add(this.heroPointLight);

    // Textures
    this.lucidTex = createPaintedFloorTexture('lucid');
    this.hyperTex = createPaintedFloorTexture('hyperspace');

    // Hero 3D Rig (bold heroic presence!)
    this.hero = createHeroRig3D();
    this.hero.root.scale.setScalar(1.28);
    this.dynamicGroup.add(this.hero.root);

    // Abyss background 3D monoliths & sacred halo
    this.buildAbyssBackdrop();
    this.applyFrequencyTheme('lucid');
  }

  private buildAbyssBackdrop(): void {
    const monMat = createHadesMaterial({
      baseColor: 0x1a3044,
      shadowColor: 0x060b14,
      rimColor: 0x00e5ff,
      rimStrength: 0.55,
    });
    const positions: Array<[number, number, number, number]> = [
      [150, -340, 260, 110],
      [2050, -360, 280, 130],
      [300, -350, 1120, 120],
      [1960, -320, 1080, 140],
      [1100, -400, 140, 150],
      [1100, -390, 1240, 145],
      [620, -380, 680, 95],
      [1580, -370, 660, 105],
    ];
    for (const [x, y, z, w] of positions) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.45, w * 0.62, 520, 6), monMat);
      m.position.set(x, y, z);
      this.abyssGroup.add(m);
      this.abyssMonoliths.push(m);
    }

    this.abyssHalo = new THREE.Mesh(
      new THREE.TorusGeometry(620, 4.5, 6, 6),
      new THREE.MeshBasicMaterial({
        color: 0x00e5ff,
        transparent: true,
        opacity: 0.25,
      })
    );
    this.abyssHalo.rotation.x = Math.PI / 2;
    this.abyssHalo.position.set(1100, -180, 675);
    this.abyssGroup.add(this.abyssHalo);
  }

  private rebuildStage3D(stage: StageLayout): void {
    // Dispose / clear old stage objects
    while (this.stageGroup.children.length > 0) {
      this.stageGroup.remove(this.stageGroup.children[0]);
    }
    this.solidTopMeshes = [];
    this.solidCliffMeshes = [];
    this.bridges = [];
    this.pillars = [];
    this.mirrors = [];
    this.zones = [];

    // Clear enemy rigs from previous chamber
    for (const rig of this.enemyRigs.values()) {
      this.dynamicGroup.remove(rig.root);
    }
    this.enemyRigs.clear();

    // Build 3D Platforms & Bridges
    for (const p of stage.platforms) {
      const cx = p.x + p.w * 0.5;
      const cz = p.y + p.h * 0.5;

      if (p.kind === 'solid') {
        // Textured top painted flagstone slab (height 14, top surface at Y=0!)
        const topGeo = new THREE.BoxGeometry(p.w, 14, p.h);
        const tex = this.lucidTex.clone();
        tex.repeat.set(Math.max(1, p.w / 240), Math.max(1, p.h / 240));
        tex.needsUpdate = true;

        const topMat = new THREE.MeshStandardMaterial({
          map: tex,
          roughness: 0.72,
          metalness: 0.14,
        });
        const topMesh = new THREE.Mesh(topGeo, topMat);
        topMesh.position.set(cx, -7, cz);
        topMesh.receiveShadow = true;
        topMesh.userData = { platW: p.w, platH: p.h };
        this.stageGroup.add(topMesh);
        this.solidTopMeshes.push(topMesh);

        // Deep carved architectural 3D cliff underside (tapered slab depth!)
        const cliffGeo = new THREE.BoxGeometry(p.w - 8, 92, p.h - 8);
        const cliffMat = createHadesMaterial({
          baseColor: 0x26384d,
          shadowColor: 0x09111c,
          rimColor: 0x00e5ff,
          rimStrength: 0.5,
        });
        const cliff = new THREE.Mesh(cliffGeo, cliffMat);
        cliff.position.set(cx, -60, cz);
        this.stageGroup.add(cliff);
        this.solidCliffMeshes.push(cliff);

        // Glowing architectural edge bevel trim around the island perimeter
        const edgeGeo = new THREE.EdgesGeometry(topGeo);
        const edgeMat = new THREE.LineBasicMaterial({ color: 0x00f0ff });
        const edge = new THREE.LineSegments(edgeGeo, edgeMat);
        edge.position.copy(topMesh.position);
        edge.userData.isSlabEdge = true;
        this.stageGroup.add(edge);
      } else {
        const isLucidB = p.kind === 'lucid_bridge';
        const bCol = isLucidB ? 0x00e5ff : 0xff168a;
        const rimCol = isLucidB ? 0xc6ff00 : 0xffd24c;

        const bGeo = new THREE.BoxGeometry(p.w, 10, p.h);
        const bMat = createHadesMaterial({
          baseColor: bCol,
          shadowColor: isLucidB ? 0x074863 : 0x63073c,
          rimColor: rimCol,
          emissiveColor: bCol,
          emissiveStrength: 0.42,
        });
        const solidMesh = new THREE.Mesh(bGeo, bMat);
        solidMesh.position.set(cx, -5.5, cz);
        solidMesh.receiveShadow = true;
        addInkOutline(solidMesh, 1.0);
        this.stageGroup.add(solidMesh);

        // Ghostly wireframe mesh shown when bridge is in opposite frequency!
        const wGeo = new THREE.EdgesGeometry(bGeo);
        const wMat = new THREE.LineBasicMaterial({
          color: bCol,
          transparent: true,
          opacity: 0.55,
        });
        const wireMesh = new THREE.LineSegments(wGeo, wMat);
        wireMesh.position.copy(solidMesh.position);
        this.stageGroup.add(wireMesh);

        this.bridges.push({ plat: p, solidMesh, wireMesh });
      }
    }

    // Build 3D Specimen Columns (Lucid & Hyper visual variants toggled instantaneously!)
    for (const pil of stage.pillars) {
      const cx = pil.x + pil.w * 0.5;
      const cz = pil.y + pil.h * 0.5;
      const lucidObj = createSpecimenColumn3D('lucid');
      const hyperObj = createSpecimenColumn3D('hyperspace');
      lucidObj.position.set(cx, 0, cz);
      hyperObj.position.set(cx, 0, cz);
      this.stageGroup.add(lucidObj, hyperObj);
      this.pillars.push({ id: pil.id, lucidObj, hyperObj });
    }

    // Build 3D Prism Obelisks
    for (const m of stage.mirrors) {
      const lucid = createPrismObelisk3D('lucid');
      const hyper = createPrismObelisk3D('hyperspace');
      lucid.group.position.set(m.x, 0, m.y);
      hyper.group.position.set(m.x, 0, m.y);
      this.stageGroup.add(lucid.group, hyper.group);
      this.mirrors.push({ id: m.id, x: m.x, y: m.y, lucid, hyper });
    }

    // Build 3D Floor Resonance Zones
    for (const z of stage.zones) {
      const col = z.freq === 'lucid' ? 0x00f0ff : 0xff2a9d;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(z.r - 5, z.r, 6),
        new THREE.MeshBasicMaterial({
          color: col,
          transparent: true,
          opacity: 0.72,
          side: THREE.DoubleSide,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(z.x, 0.8, z.y);

      const inner = new THREE.Mesh(
        new THREE.CircleGeometry(z.r - 4, 6),
        new THREE.MeshBasicMaterial({
          color: col,
          transparent: true,
          opacity: 0.14,
          side: THREE.DoubleSide,
        })
      );
      inner.rotation.x = -Math.PI / 2;
      inner.position.set(z.x, 0.5, z.y);

      this.stageGroup.add(ring, inner);
      this.zones.push({ freq: z.freq, ring, inner });
    }

    // Snap follow camera to player spawn immediately on new stage load
    this.camX = stage.playerSpawn.x;
    this.camZ = stage.playerSpawn.y;
    this.camInitialized = true;
    this.applyFrequencyTheme(this.activeFreq);
  }

  private applyFrequencyTheme(freq: Frequency): void {
    this.activeFreq = freq;
    const isH = freq === 'hyperspace';

    this.scene.background = new THREE.Color(isH ? 0x0d041c : 0x0d1b2a);
    this.scene.fog = new THREE.FogExp2(isH ? 0x16062e : 0x0f2234, 0.00048);

    this.hemiLight.color.set(isH ? 0xff7ad9 : 0xc2f0ff);
    this.hemiLight.groundColor.set(isH ? 0x1a0630 : 0x0c1b29);
    this.dirLight.color.set(isH ? 0xffe4b8 : 0xeef8ff);
    this.heroPointLight.color.set(isH ? 0xff2a9d : 0x00f0ff);

    // Swap slab textures & cliff shader colors
    for (const top of this.solidTopMeshes) {
      const mat = top.material as THREE.MeshStandardMaterial;
      const baseTex = isH ? this.hyperTex : this.lucidTex;
      if (mat.map) mat.map.dispose();
      const tex = baseTex.clone();
      tex.repeat.set(
        Math.max(1, (top.userData.platW ?? 300) / 240),
        Math.max(1, (top.userData.platH ?? 300) / 240)
      );
      tex.needsUpdate = true;
      mat.map = tex;
      mat.needsUpdate = true;
    }

    for (const cliff of this.solidCliffMeshes) {
      const mat = cliff.material as THREE.ShaderMaterial;
      mat.uniforms.uBaseColor.value.set(isH ? 0x3f1266 : 0x2a4059);
      mat.uniforms.uShadowColor.value.set(isH ? 0x0c0318 : 0x0a1320);
      mat.uniforms.uRimColor.value.set(isH ? 0xffd24c : 0x00e5ff);
    }

    this.stageGroup.traverse((obj) => {
      if (obj instanceof THREE.LineSegments && obj.userData.isSlabEdge) {
        (obj.material as THREE.LineBasicMaterial).color.set(isH ? 0xffd24c : 0x00f0ff);
      }
    });

    // Toggle solid vs. ghost wireframe bridges
    for (const b of this.bridges) {
      const active = isPlatformActive(b.plat.kind, freq);
      b.solidMesh.visible = active;
      b.wireMesh.visible = !active;
    }

    // Toggle Lucid vs. Hyper pillars & mirrors
    for (const pil of this.pillars) {
      pil.lucidObj.visible = !isH;
      pil.hyperObj.visible = isH;
    }
    for (const m of this.mirrors) {
      m.lucid.group.visible = !isH;
      m.hyper.group.visible = isH;
    }

    // Update abyss backdrop colors
    (this.abyssHalo.material as THREE.MeshBasicMaterial).color.set(isH ? 0xff2a9d : 0x00e5ff);
    for (const mon of this.abyssMonoliths) {
      const mat = mon.material as THREE.ShaderMaterial;
      mat.uniforms.uBaseColor.value.set(isH ? 0x260c45 : 0x1a3044);
      mat.uniforms.uRimColor.value.set(isH ? 0xff2a9d : 0x00e5ff);
    }

    this.hero.setFrequency(freq);
  }

  private updateCamera(w: number, h: number, snap: RenderSnapshot, dt: number): void {
    this.viewW = w;
    this.viewH = h;
    const aspect = w / Math.max(1, h);
    // Zoomed-in Hades framing (~700 vertical world span on a 2200x1350 stage -> smooth panning!)
    const frustumHalfH = 295;
    this.camera.left = -frustumHalfH * aspect;
    this.camera.right = frustumHalfH * aspect;
    this.camera.top = frustumHalfH;
    this.camera.bottom = -frustumHalfH;
    this.camera.updateProjectionMatrix();

    // Smooth follow target with subtle mouse-aim lookahead!
    const lookX = Math.max(-95, Math.min(95, (snap.aimWorld.x - snap.player.x) * 0.16));
    const lookZ = Math.max(-75, Math.min(75, (snap.aimWorld.y - snap.player.y) * 0.16));
    const targetX = snap.player.x + lookX;
    const targetZ = snap.player.y + lookZ;

    if (!this.camInitialized) {
      this.camX = targetX;
      this.camZ = targetZ;
      this.camInitialized = true;
    } else {
      const lerp = 1 - Math.exp(-dt * 6.8);
      this.camX += (targetX - this.camX) * lerp;
      this.camZ += (targetZ - this.camZ) * lerp;
    }

    // True 3D Isometric Camera offset (+520, +520, +520) looking cleanly at (camX, 0, camZ)
    const shakeX = snap.shakeX * 1.4;
    const shakeZ = snap.shakeY * 1.4;
    this.camera.position.set(this.camX + 520 + shakeX, 540, this.camZ + 520 + shakeZ);
    this.camera.lookAt(this.camX + shakeX, 12, this.camZ + shakeZ);
    this.camera.updateMatrixWorld();

    // Keep shadow camera centered around the player so crisp shadows cover the whole viewport!
    this.dirLight.position.set(this.camX - 380, 620, this.camZ + 320);
    this.dirLight.target.position.set(this.camX, 0, this.camZ);
    this.dirLight.target.updateMatrixWorld();
  }

  public screenToWorld(sx: number, sy: number): { x: number; y: number } {
    if (!this.webglRenderer) return { x: 520, y: 300 };
    this.tmpNdc.set((sx / Math.max(1, this.viewW)) * 2 - 1, -(sy / Math.max(1, this.viewH)) * 2 + 1);
    this.raycaster.setFromCamera(this.tmpNdc, this.camera);
    const hit = this.raycaster.ray.intersectPlane(this.groundPlane, this.tmpVec3);
    if (hit) {
      return { x: hit.x, y: hit.z };
    }
    return { x: this.camX, y: this.camZ };
  }

  public screenDirToWorldDir(dx: number, dy: number): { x: number; y: number } {
    if (dx === 0 && dy === 0) return { x: 0, y: 0 };
    // Camera is at (+1, +1, +1) looking toward origin:
    // Screen RIGHT = (+1, 0, -1)/sqrt2 ; Screen UP (dy < 0) = (-1, 0, -1)/sqrt2
    const wx = dx * 0.7071 + dy * 0.7071;
    const wz = -dx * 0.7071 + dy * 0.7071;
    const len = Math.hypot(wx, wz) || 1;
    const mag = Math.min(1, Math.hypot(dx, dy));
    return { x: (wx / len) * mag, y: (wz / len) * mag };
  }

  private worldToScreen(wx: number, wy: number, wz: number): { x: number; y: number } {
    this.tmpVec3.set(wx, wy, wz).project(this.camera);
    return {
      x: (this.tmpVec3.x * 0.5 + 0.5) * this.viewW,
      y: (-this.tmpVec3.y * 0.5 + 0.5) * this.viewH,
    };
  }

  public render(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    snap: RenderSnapshot
  ): void {
    this.ensureWebGL(ctx.canvas);
    const dt = Math.min(0.05, Math.max(0.001, snap.time - this.lastTime || 0.016));
    this.lastTime = snap.time;

    // Resize WebGL renderer when viewport changes
    if (this.webglCanvas && (this.viewW !== w || this.viewH !== h)) {
      this.webglRenderer!.setSize(w, h, false);
    }

    // Rebuild 3D stage geometry if stage changed
    const stageKey = `${snap.stage.seed}_${snap.stage.archetype}_${snap.stage.name}`;
    if (this.builtStageKey !== stageKey) {
      this.builtStageKey = stageKey;
      this.rebuildStage3D(snap.stage);
    }

    if (this.activeFreq !== snap.freq) {
      this.applyFrequencyTheme(snap.freq);
    }

    // Update panning camera
    this.updateCamera(w, h, snap, dt);

    // Sync 3D Hero, Enemies, Bullets, Beams, Mirrors, Pillars
    this.syncDynamic3D(snap, dt);

    // Render 3D scene!
    this.webglRenderer!.render(this.scene, this.camera);

    // Render crisp 2D Graphic-Novel Overlay (Comic Flip Lightning, Callouts, Enemy HP/Tags, Aim Reticle!)
    ctx.clearRect(0, 0, w, h);
    this.drawOverlay2D(ctx, w, h, snap);
  }

  private syncDynamic3D(snap: RenderSnapshot, dt: number): void {
    const p = snap.player;

    // 1. Update Fluid Multi-Joint 3D Astral Drifter Rig
    this.hero.root.position.set(
      p.x,
      p.fallingTimer > 0 ? -(p.fallingTimer * p.fallingTimer * 280) : 0,
      p.y
    );

    const spd = Math.hypot(p.vx, p.vy);
    const moving = spd > 18;
    // Smoothly blend facing yaw so turns feel graceful and fluid instead of snappy/robotic
    const targetYaw = Math.atan2(Math.cos(p.aimAngle), Math.sin(p.aimAngle));
    let yawDiff = targetYaw - this.hero.body.rotation.y;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    this.hero.body.rotation.y += yawDiff * Math.min(1, dt * 16);

    // Real 2-joint stride with athletic knee bend & heel kick!
    const sSin = moving ? Math.sin(p.runPhase) : 0;
    const sCos = moving ? Math.cos(p.runPhase) : 0;
    this.hero.leftHip.rotation.x = sSin * 0.72;
    this.hero.leftKnee.rotation.x = moving ? Math.max(0.08, -sCos * 0.95) : 0.14;
    this.hero.rightHip.rotation.x = -sSin * 0.72;
    this.hero.rightKnee.rotation.x = moving ? Math.max(0.08, sCos * 0.95) : 0.14;

    // Fluid hover-bounce + forward lean + dash stretch!
    const dashBoost = p.dashTimer > 0 ? 1 : 0;
    this.hero.body.position.y = moving
      ? Math.abs(sCos) * 4.2 + dashBoost * 4
      : Math.sin(snap.time * 3.4) * 1.8;
    const targetPitch = dashBoost ? 0.42 : moving ? 0.24 : 0.04;
    this.hero.body.rotation.x += (targetPitch - this.hero.body.rotation.x) * Math.min(1, dt * 12);
    // Subtle lateral banking into turns
    const bank = Math.max(-0.22, Math.min(0.22, -yawDiff * 0.35));
    this.hero.body.rotation.z += (bank - this.hero.body.rotation.z) * Math.min(1, dt * 10);

    // Counter-swing left arm & head gaze stabilization
    this.hero.leftArm.rotation.x = moving ? -sSin * 0.65 - 0.15 : -0.2 + Math.sin(snap.time * 3.4) * 0.08;
    this.hero.leftArm.rotation.z = moving ? 0.28 : 0.18;
    this.hero.headGroup.rotation.x = -this.hero.body.rotation.x * 0.55;
    this.hero.headGroup.rotation.y = Math.max(-0.35, Math.min(0.35, yawDiff * 0.4));

    // Billowing cape & twin undulating ribbon scarves!
    this.hero.capeMat.uniforms.uTime.value = snap.time;
    this.hero.capeMat.uniforms.uWaveAmp.value = dashBoost ? 14 : moving ? 9.5 : 4.5;
    this.hero.scarfMat.uniforms.uTime.value = snap.time * 1.25;
    this.hero.scarfMat.uniforms.uWaveAmp.value = dashBoost ? 18 : moving ? 12 : 5.5;
    this.hero.capeMesh.rotation.x = dashBoost ? 0.95 : moving ? 0.62 : 0.32;
    this.hero.scarfLeft.rotation.x = dashBoost ? 1.1 : moving ? 0.78 : 0.4;
    this.hero.scarfRight.rotation.x = dashBoost ? 1.1 : moving ? 0.78 : 0.4;
    this.hero.haloRing.rotation.z = snap.time * 1.3;
    this.hero.haloRing.position.y = 23 + Math.sin(snap.time * 3.8) * 1.8;

    // Fluid full-torso twist & curved Phase-Blade sweeping arc on Slash!
    if (p.slashTimer > 0) {
      const prog = 1 - p.slashTimer / Math.max(0.01, p.slashDuration);
      const ease = 1 - Math.pow(1 - prog, 2);
      const swing = p.slashDir * (-1.55 + ease * 3.1);
      this.hero.upperBody.rotation.y = swing * 0.42;
      this.hero.weaponPivot.rotation.y = swing * 0.85;
      this.hero.weaponPivot.rotation.z = p.slashDir * 0.35;
      this.hero.slashMat.opacity = Math.max(0, 0.94 * (1 - prog * 0.82));
      this.hero.slashArc.rotation.z = -p.slashAngle;
      const sc = 0.88 + prog * 0.42;
      this.hero.slashArc.scale.set(sc, sc, 1);
    } else {
      const idleTwist = moving ? -sSin * 0.16 : Math.sin(snap.time * 2.5) * 0.05;
      this.hero.upperBody.rotation.y += (idleTwist - this.hero.upperBody.rotation.y) * Math.min(1, dt * 14);
      this.hero.weaponPivot.rotation.y = -0.45 + Math.sin(snap.time * 3.2) * 0.1;
      this.hero.weaponPivot.rotation.z = 0.14;
      this.hero.slashMat.opacity = 0;
    }

    setGroupHitFlash(this.hero.body, p.hitFlash > 0 ? 1 : 0);
    this.heroPointLight.position.set(p.x, 58, p.y);
    this.hero.footGlow.rotation.z = snap.time * 1.4;

    // 2. Sync Cover Pillars visibility (destroyed pillars hide!)
    for (const pv of this.pillars) {
      const live = snap.stage.pillars.find((pl) => pl.id === pv.id);
      const alive = !!live && live.hp > 0;
      pv.lucidObj.visible = alive && snap.freq === 'lucid';
      pv.hyperObj.visible = alive && snap.freq === 'hyperspace';
    }

    // 3. Animate Prism Obelisks & Resonance Zones & Abyss
    for (const mv of this.mirrors) {
      const live = snap.stage.mirrors.find((m) => m.id === mv.id);
      const pulse = live ? live.pulse : 0;
      const cur = snap.freq === 'lucid' ? mv.lucid : mv.hyper;
      cur.crystal.rotation.y = snap.time * 1.6;
      cur.crystal.position.y = 48 + Math.sin(snap.time * 3.2 + mv.x * 0.01) * 6;
      const s = 1 + pulse * 0.35;
      cur.crystal.scale.set(0.85 * s, 1.65 * s, 0.85 * s);
      cur.ring.rotation.z = -snap.time * 2.0;
    }
    for (const zv of this.zones) {
      const active = zv.freq === snap.freq;
      zv.ring.rotation.z = snap.time * (active ? 0.8 : 0.15);
      (zv.ring.material as THREE.MeshBasicMaterial).opacity = active ? 0.78 : 0.18;
      (zv.inner.material as THREE.MeshBasicMaterial).opacity = active ? 0.16 : 0.02;
    }
    this.abyssHalo.rotation.z = snap.time * 0.08;

    // 4. Sync 3D Enemy Rigs
    const aliveIds = new Set<number>();
    for (const e of snap.enemies) {
      aliveIds.add(e.id);
      let rig = this.enemyRigs.get(e.id);
      if (!rig) {
        rig = createEnemyRig3D(e.kind, e.freq);
        rig.root.scale.setScalar(1.28);
        this.dynamicGroup.add(rig.root);
        this.enemyRigs.set(e.id, rig);
      }
      rig.root.position.x = e.x;
      rig.root.position.z = e.y;
      rig.root.rotation.y = Math.atan2(Math.cos(e.telegraphAngle), Math.sin(e.telegraphAngle));
      rig.animate(snap.time + e.phase, dt, Math.hypot(e.vx, e.vy), e.telegraph);
      setGroupHitFlash(rig.root, e.hitFlash > 0 ? 1 : 0);
    }
    for (const [id, rig] of this.enemyRigs.entries()) {
      if (!aliveIds.has(id)) {
        this.dynamicGroup.remove(rig.root);
        this.enemyRigs.delete(id);
      }
    }

    // 5. Sync 3D Falling Abyss Units (REALITY DROP!! tumbling into the chasm!)
    while (this.fallingMeshes.length < snap.falling.length) {
      const m = new THREE.Mesh(
        new THREE.OctahedronGeometry(16, 0),
        new THREE.MeshBasicMaterial({ color: 0xffd24c, wireframe: false })
      );
      addInkOutline(m, 1.0);
      this.dynamicGroup.add(m);
      this.fallingMeshes.push(m);
    }
    for (let i = 0; i < this.fallingMeshes.length; i++) {
      const m = this.fallingMeshes[i];
      if (i < snap.falling.length) {
        const fu = snap.falling[i];
        m.visible = true;
        m.position.set(fu.x, -(fu.t * fu.t * 340), fu.y);
        const sc = Math.max(0.15, 1 - fu.t * 0.85);
        m.scale.set(sc, sc, sc);
        m.rotation.set(fu.t * 8, fu.rot + fu.t * 10, fu.t * 6);
        (m.material as THREE.MeshBasicMaterial).color.set(
          fu.freq === 'lucid' ? 0x00f0ff : 0xff168a
        );
      } else {
        m.visible = false;
      }
    }

    // 6. Sync 3D Phase-Coded Bullets (Solid blazing spheres vs. translucent wireframe ghosts!)
    let solidIdx = 0;
    let ghostIdx = 0;
    for (const b of snap.bullets) {
      const active = b.fromPlayer || b.freq === snap.freq;
      const col = b.fromPlayer
        ? b.isPrismRay
          ? 0xffd24c
          : snap.freq === 'lucid'
          ? 0x00f0ff
          : 0xff2a9d
        : b.freq === 'lucid'
        ? 0x00e5ff
        : 0xff168a;

      if (active) {
        if (solidIdx >= this.bulletPool.length) {
          const m = new THREE.Mesh(
            new THREE.SphereGeometry(1, 10, 10),
            new THREE.MeshBasicMaterial({ color: 0xffffff })
          );
          addInkOutline(m, 0.22, 0xffffff);
          this.dynamicGroup.add(m);
          this.bulletPool.push(m);
        }
        const m = this.bulletPool[solidIdx++];
        m.visible = true;
        m.position.set(b.x, 24, b.y);
        m.scale.setScalar(b.r * 1.15);
        (m.material as THREE.MeshBasicMaterial).color.set(col);
      } else {
        if (ghostIdx >= this.ghostBulletPool.length) {
          const m = new THREE.Mesh(
            new THREE.OctahedronGeometry(1, 0),
            new THREE.MeshBasicMaterial({
              color: 0xffffff,
              wireframe: true,
              transparent: true,
              opacity: 0.38,
            })
          );
          this.dynamicGroup.add(m);
          this.ghostBulletPool.push(m);
        }
        const m = this.ghostBulletPool[ghostIdx++];
        m.visible = true;
        m.position.set(b.x, 24, b.y);
        m.scale.setScalar(b.r * 1.1);
        m.rotation.y = snap.time * 4;
        (m.material as THREE.MeshBasicMaterial).color.set(col);
      }
    }
    for (let i = solidIdx; i < this.bulletPool.length; i++) this.bulletPool[i].visible = false;
    for (let i = ghostIdx; i < this.ghostBulletPool.length; i++) this.ghostBulletPool[i].visible = false;

    // 7. Sync 3D Prism Refracted Laser Beams
    while (this.beamPool.length < snap.beams.length) {
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(1, 1, 1, 8),
        new THREE.MeshBasicMaterial({
          color: 0xffd24c,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
        })
      );
      this.dynamicGroup.add(m);
      this.beamPool.push(m);
    }
    for (let i = 0; i < this.beamPool.length; i++) {
      const m = this.beamPool[i];
      if (i < snap.beams.length) {
        const b = snap.beams[i];
        const dx = b.x2 - b.x1;
        const dz = b.y2 - b.y1;
        const len = Math.hypot(dx, dz) || 1;
        m.visible = true;
        m.position.set((b.x1 + b.x2) * 0.5, 32, (b.y1 + b.y2) * 0.5);
        m.scale.set(b.width * 0.55, len, b.width * 0.55);
        m.rotation.set(0, -Math.atan2(dz, dx), Math.PI / 2);
        const mat = m.material as THREE.MeshBasicMaterial;
        mat.color.set(b.color);
        mat.opacity = Math.max(0, b.life / b.maxLife);
      } else {
        m.visible = false;
      }
    }
  }

  private drawOverlay2D(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    snap: RenderSnapshot
  ): void {
    // 1. Diagonal Comic-Slice Lightning Flash on Phase Flip!
    if (snap.flipAnim > 0 && snap.flipAnim < 1) {
      const prog = 1 - Math.pow(1 - snap.flipAnim, 3);
      const seamX =
        snap.flipDir > 0 ? -160 + prog * (w + 380) : w + 160 - prog * (w + 380);
      const tilt = 180;
      const pts: Array<[number, number]> = [
        [seamX + tilt * 0.5, -10],
        [seamX + tilt * 0.22 - 22, h * 0.22],
        [seamX + tilt * 0.14 + 24, h * 0.27],
        [seamX - 24, h * 0.52],
        [seamX + 20, h * 0.57],
        [seamX - tilt * 0.28 - 20, h * 0.82],
        [seamX - tilt * 0.5, h + 10],
      ];
      ctx.save();
      ctx.globalAlpha = 1 - prog * 0.65;
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.strokeStyle = '#07060d';
      ctx.lineWidth = 22;
      ctx.stroke();
      ctx.strokeStyle = snap.freq === 'hyperspace' ? '#ff2a9d' : '#00f0ff';
      ctx.lineWidth = 10;
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.restore();
    }

    // 2. Enemy HP Bars, Lucid Tag Indicators & Off-Screen Edge Pointers!
    for (const e of snap.enemies) {
      const sp = this.worldToScreen(e.x, e.kind === 'boss' ? 115 : 64, e.y);
      // Off-screen directional diamond pointer so you always find remaining enemies on huge maps!
      if (sp.x < 16 || sp.x > w - 16 || sp.y < 60 || sp.y > h - 60) {
        const cx = Math.max(24, Math.min(w - 24, sp.x));
        const cy = Math.max(72, Math.min(h - 72, sp.y));
        const ang = Math.atan2(sp.y - h * 0.5, sp.x - w * 0.5);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ang);
        ctx.fillStyle = e.freq === 'lucid' ? '#00f0ff' : '#ff2a9d';
        ctx.strokeStyle = '#07060d';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(11, 0);
        ctx.lineTo(-7, -7);
        ctx.lineTo(-4, 0);
        ctx.lineTo(-7, 7);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        continue;
      }

      if (e.kind !== 'boss' && e.hp < e.maxHp) {
        const bw = 48;
        ctx.fillStyle = '#07060d';
        ctx.fillRect(sp.x - bw * 0.5 - 2, sp.y - 10, bw + 4, 8);
        ctx.fillStyle = e.freq === 'lucid' ? '#00f0ff' : '#ff2a9d';
        ctx.fillRect(sp.x - bw * 0.5, sp.y - 8, bw * Math.max(0, e.hp / e.maxHp), 4);
      }

      if (e.tags > 0) {
        for (let i = 0; i < e.tags; i++) {
          const tx = sp.x + (i - (e.tags - 1) * 0.5) * 14;
          ctx.fillStyle = '#c6ff00';
          ctx.strokeStyle = '#07060d';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(tx, sp.y - 18, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
    }

    // 3. 2D Comic Sparks & Ink Splatters projected from 3D world!
    for (const pt of snap.particles) {
      const a = Math.max(0, pt.life / pt.maxLife);
      const sp = this.worldToScreen(pt.x, 22, pt.y);
      ctx.save();
      ctx.globalAlpha = a;
      if (pt.shape === 'ring') {
        const r = pt.r * (1.8 - a * 0.8) * 0.7;
        ctx.translate(sp.x, sp.y);
        ctx.scale(1, 0.56);
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 3.5 * a;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, pt.r * (0.4 + 0.6 * a), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 4. Slow-Mo Frame
    if (snap.slowMo > 0.05) {
      ctx.save();
      ctx.strokeStyle = snap.freq === 'lucid' ? '#00f0ff' : '#ffd24c';
      ctx.lineWidth = 9 * snap.slowMo;
      ctx.globalAlpha = 0.55 * snap.slowMo;
      ctx.strokeRect(5, 5, w - 10, h - 10);
      ctx.restore();
    }

    // 5. Skewed Graphic-Novel Comic Callouts (PHASE FLIP!!, REALITY DROP!!, PRISM SPLIT!!)
    for (const c of snap.callouts) {
      const prog = 1 - c.life / c.maxLife;
      const sp = this.worldToScreen(c.x, 76 + prog * 40, c.y);
      const sx = Math.max(120, Math.min(w - 120, sp.x));
      const sy = Math.max(96, Math.min(h - 86, sp.y));
      const pop =
        prog < 0.16
          ? 0.5 + (prog / 0.16) * 0.72
          : prog > 0.75
          ? 1.15 - ((prog - 0.75) / 0.25) * 0.35
          : 1.05;
      const alpha = prog > 0.78 ? (1 - prog) / 0.22 : 1;

      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.translate(sx, sy);
      ctx.rotate(c.tilt);
      ctx.scale(pop * c.scale, pop * c.scale);

      ctx.font = 'italic 900 17px "Liberation Sans", sans-serif';
      const tw = ctx.measureText(c.text).width;
      const bw = tw + 24;
      const bh = 28;

      ctx.fillStyle = '#07060d';
      ctx.fillRect(-bw * 0.5 + 4, -bh * 0.5 + 4, bw, bh);
      ctx.fillStyle = c.bg;
      ctx.strokeStyle = '#07060d';
      ctx.lineWidth = 3;
      ctx.fillRect(-bw * 0.5, -bh * 0.5, bw, bh);
      ctx.strokeRect(-bw * 0.5, -bh * 0.5, bw, bh);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3;
      ctx.strokeStyle = c.stroke;
      ctx.strokeText(c.text, 0, 1);
      ctx.fillStyle = c.fg;
      ctx.fillText(c.text, 0, 1);
      ctx.restore();
    }

    // 6. Aim Reticle projected onto 3D ground plane
    const aimS = this.worldToScreen(snap.aimWorld.x, 8, snap.aimWorld.y);
    ctx.save();
    ctx.translate(aimS.x, aimS.y);
    ctx.rotate(snap.time * 1.4);
    ctx.strokeStyle = snap.freq === 'lucid' ? '#8cfffa' : '#ffd24c';
    ctx.lineWidth = 2;
    ctx.strokeRect(-7, -7, 14, 14);
    ctx.fillStyle = snap.freq === 'lucid' ? '#c6ff00' : '#ff2a9d';
    ctx.beginPath();
    ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
