import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type { DosePhase } from '../data/entities';
import {
  Frequency,
  PlatformRect,
  StageLayout,
  isPlatformActive,
} from './stageGenerator';
import {
  EnemyKind,
  BossVariant,
  EnemyRig3D,
  HeroRig3D,
  HeroWeaponKind,
  addInkOutline,
  createEnemyRig3D,
  createFloorBumpTexture,
  createFloorCircuitRune3D,
  createHadesMaterial,
  createHeroRig3D,
  createLabConsole3D,
  createObservationBooth3D,
  createPaintedFloorTexture,
  createPrismObelisk3D,
  createResonantArchway3D,
  createResonantCanister3D,
  createSpecimenColumn3D,
  createStainedArchway3D,
  setGroupHitFlash,
} from './models3d';

export type { EnemyKind, HeroWeaponKind };

export interface RenderPlayer {
  x: number;
  y: number;
  vx: number;
  vy: number;
  aimAngle: number;
  hp: number;
  maxHp: number;
  dashTimer: number;
  jumpZ: number;
  invulnTimer: number;
  slashTimer: number;
  slashDuration: number;
  slashAngle: number;
  slashDir: number;
  slashRadius: number;
  comboStep: 1 | 2 | 3;
  hitFlash: number;
  coyoteTimer: number;
  fallingTimer: number;
  runPhase: number;
}

export interface RenderEnemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hp: number;
  displayHp?: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  isElite: boolean;
  staggerTimer: number;
  freq: Frequency;
  tags: number;
  hitFlash: number;
  telegraph: number;
  telegraphAngle: number;
  phase: number;
  bossStage?: number;
  isMiniboss?: boolean;
  bossVariant?: BossVariant;
  empathyTimer?: number;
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

export interface RenderHazard {
  x: number;
  y: number;
  r: number;
  progress: number; // 0 -> 1 before detonation
  color: string;
}

export interface RenderLaser {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
  firing: boolean;
  color: string;
}

export interface RenderFloorDecal {
  x: number;
  y: number;
  r: number;
  rot: number;
  life: number;
  maxLife: number;
  kind: 'scorch' | 'rubble' | 'ego';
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

export type ThresholdPhase = 'baseline' | 'crossing' | 'breakthrough';

export interface RenderEgoWave {
  x: number;
  y: number;
  r: number;
  maxR: number;
  t: number; // 0 -> 1 expansion progress
}

export interface RenderSpawnTelegraph {
  x: number;
  y: number;
  kind: EnemyKind;
  progress: number; // 0 -> 1
}

export interface RenderRewardRelic {
  x: number;
  y: number;
  label: string;
  sublabel: string;
  accent: string;
  kind: 'boon' | 'fountain' | 'traces';
}

export interface RenderExitPortal {
  id: string;
  x: number;
  y: number;
  label: string;
  sublabel: string;
  accent: string;
  charge: number; // 0 -> 1 while player steps into gate
}

export interface RenderAttackZone {
  shape: 'arc' | 'rect' | 'circle';
  x: number;
  y: number;
  angle: number;
  radius: number;
  arcHalf?: number;
  length?: number;
  halfWidth?: number;
  progress: number;
  isFinisher: boolean;
}

export interface RenderSingingCube {
  x: number;
  y: number;
  progress: number; // 0 -> 1 before detonation
  radius: number;
}

export interface RenderDashGhost {
  x: number;
  y: number;
  yaw: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface RenderDamageNumber {
  x: number;
  y: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
  isCrit: boolean;
}

export interface RenderSnapshot {
  time: number;
  stage: StageLayout;
  weaponId: HeroWeaponKind;
  freq: Frequency;
  prevFreq: Frequency;
  flipAnim: number;
  flipDir: number;
  threshold: number; // 0..100
  phase: ThresholdPhase;
  egoWave: RenderEgoWave | null;
  pendingSpawns: RenderSpawnTelegraph[];
  rewardRelic: RenderRewardRelic | null;
  exitPortals: RenderExitPortal[];
  hazards: RenderHazard[];
  lasers: RenderLaser[];
  singingCubes?: RenderSingingCube[];
  decals: RenderFloorDecal[];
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
  attackZone?: RenderAttackZone | null;
  pendulumPreview?: { x: number; y: number; radius: number; deadZoneR: number } | null;
  lettingGoReady?: boolean;
  boxFanActive?: boolean;
  fixationEnemyId?: number;
  actionFlash?: { x: number; y: number; color: string; strength: number } | null;
  dashGhosts?: RenderDashGhost[];
  dmgNumbers?: RenderDamageNumber[];
  playerHurtFlash?: number;
  chapterIndex?: 1 | 2;
  dosePhase?: DosePhase;
  breathChain?: number;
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

interface SpawnSigilRig {
  group: THREE.Group;
  ring: THREE.Mesh;
  pillar: THREE.Mesh;
}

interface PortalRig3D {
  group: THREE.Group;
  ring: THREE.Mesh;
  core: THREE.Mesh;
  leftPillar: THREE.Mesh;
  rightPillar: THREE.Mesh;
}

const ChromaticVignetteShader = {
  uniforms: {
    tDiffuse: { value: null },
    uVignette: { value: 0.34 },
    uChroma: { value: 0.0012 },
    uHyper: { value: 0.0 },
    uTime: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uVignette;
    uniform float uChroma;
    uniform float uHyper;
    uniform float uTime;
    varying vec2 vUv;
    void main() {
      vec2 center = vUv - 0.5;
      float dist = length(center);
      vec2 dir = dist > 0.001 ? center / dist : vec2(0.0);
      float shift = uChroma * (0.4 + dist * 1.4);
      float r = texture2D(tDiffuse, vUv + dir * shift).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, vUv - dir * shift).b;
      vec3 col = vec3(r, g, b);
      // Subtle iridescent stained-glass edge aura during Crossing / Breakthrough
      if (uHyper > 0.01) {
        float ang = atan(center.y, center.x);
        float petal = 0.5 + 0.5 * sin(ang * 8.0 + uTime * 1.6);
        vec3 gold = vec3(1.0, 0.84, 0.36);
        vec3 teal = vec3(0.18, 0.94, 0.88);
        vec3 jewel = mix(teal, gold, petal);
        float rim = smoothstep(0.32, 0.78, dist) * uHyper * 0.22;
        col += jewel * rim;
        // Crisp "more real than real" micro-contrast lift in Breakthrough
        col = mix(col, col * 1.06 + vec3(0.012, 0.006, 0.018), uHyper * 0.45);
      }
      float vig = smoothstep(0.95, 0.28, dist);
      col *= mix(1.0 - uVignette, 1.0, vig);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export class GraphicRenderer {
  private webglRenderer: THREE.WebGLRenderer | null = null;
  private webglCanvas: HTMLCanvasElement | null = null;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private vignettePass: ShaderPass | null = null;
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
  private hyperBlend = 0; // Smoothly eases 0 (baseline) -> 0.42 (crossing) -> 1.0 (breakthrough)
  private activeWeapon: HeroWeaponKind = 'blade';

  // Textures & Environment Groups
  private lucidTexCh1!: THREE.CanvasTexture;
  private hyperTexCh1!: THREE.CanvasTexture;
  private lucidTexCh2!: THREE.CanvasTexture;
  private hyperTexCh2!: THREE.CanvasTexture;
  private floorBumpCh1!: THREE.CanvasTexture;
  private floorBumpCh2!: THREE.CanvasTexture;
  private currentChapter: 1 | 2 = 1;
  private sharedTextures = new Set<THREE.Texture>();
  private lastBackdropW = 2200;
  private lastBackdropH = 1350;
  private qualityMode: 'high' | 'perf' = 'high';
  private stageGroup = new THREE.Group();
  private abyssGroup = new THREE.Group();
  private dynamicGroup = new THREE.Group();
  private builtStageKey = '';
  private activeFreq: Frequency = 'lucid';

  // Stage visuals & environmental storytelling props
  private solidTopMeshes: THREE.Mesh[] = [];
  private solidCliffMeshes: THREE.Mesh[] = [];
  private bridges: BridgeVisual[] = [];
  private pillars: PillarVisual[] = [];
  private mirrors: MirrorVisual[] = [];
  private zones: ZoneVisual[] = [];
  private propPairs: Array<{ lucidObj: THREE.Group; hyperObj: THREE.Group }> = [];
  private canisterVisuals: Array<{ id: string; kind: 'volatile' | 'cryo'; obj: THREE.Group }> = [];
  private abyssMonoliths: THREE.Mesh[] = [];
  private observationBooths: THREE.Group[] = [];
  private sporePoints!: THREE.Points;
  private sporeBasePos: Float32Array = new Float32Array(0);
  private abyssHalo!: THREE.Mesh;
  private chrysanthemumInner!: THREE.Mesh;
  private chrysanthemumOuter!: THREE.Mesh;

  // Entity 3D rigs
  private hero!: HeroRig3D;
  private enemyRigs = new Map<number, EnemyRig3D>();
  private mutationRings: THREE.Mesh[] = [];
  private spawnSigilPool: SpawnSigilRig[] = [];
  private bulletPool: Array<{
    group: THREE.Group;
    head: THREE.Mesh;
    core: THREE.Mesh;
    tail: THREE.Mesh;
    fin: THREE.Mesh;
  }> = [];
  private ghostBulletPool: THREE.Mesh[] = [];
  private dashGhostPool: Array<{ group: THREE.Group; mats: THREE.MeshBasicMaterial[] }> = [];
  private beamPool: THREE.Mesh[] = [];
  private hazardPool: Array<{ group: THREE.Group; outer: THREE.Mesh; fill: THREE.Mesh }> = [];
  private laserPool: THREE.Mesh[] = [];
  private singingCubePool: Array<{
    group: THREE.Group;
    core: THREE.Mesh;
    shell: THREE.LineSegments;
    outerRing: THREE.Mesh;
    innerRing: THREE.Mesh;
  }> = [];
  private decalPool: THREE.Mesh[] = [];
  private fallingMeshes: THREE.Mesh[] = [];

  // Physical In-Arena 3D Boon Relic & Exit Gate Portals
  private relicGroup = new THREE.Group();
  private relicCrystal!: THREE.Mesh;
  private relicRingA!: THREE.Mesh;
  private relicRingB!: THREE.Mesh;
  private relicBeam!: THREE.Mesh;
  private portalPool: PortalRig3D[] = [];

  // 3D Ego Death Shockwave FX
  private egoWaveGroup = new THREE.Group();
  private egoWaveRing!: THREE.Mesh;
  private egoWaveOuterRing!: THREE.Mesh;
  private egoWaveDome!: THREE.Mesh;
  private egoReadyRing!: THREE.Mesh;

  // 3D Weapon Slash FX (Tuning Rod lance corridor & Astral Pendulum mandala burst)
  private rodThrustGroup = new THREE.Group();
  private rodBladeMesh!: THREE.Mesh;
  private rodCoreMesh!: THREE.Mesh;
  private rodRingA!: THREE.Mesh;
  private rodRingB!: THREE.Mesh;
  private pendulumBurstGroup = new THREE.Group();
  private pendTorus!: THREE.Mesh;
  private pendCyl!: THREE.Mesh;
  private pendInnerRing!: THREE.Mesh;

  // Shared lights
  private dirLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private heroPointLight!: THREE.PointLight;
  private actionFlashLight!: THREE.PointLight;
  private actionFlashColorScratch = new THREE.Color();
  private bgColorScratch = new THREE.Color();
  private fogColorScratch = new THREE.Color();
  private colorTargetScratch = new THREE.Color();
  private relicColorScratch = new THREE.Color();
  private portalColorScratch = new THREE.Color();
  private hazardColorScratch = new THREE.Color();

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
    const isMobileView =
      'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth <= 960;
    this.webglRenderer.setPixelRatio(
      Math.min(isMobileView ? 1.5 : 2, window.devicePixelRatio || 1)
    );
    this.webglRenderer.shadowMap.enabled = true;
    this.webglRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.webglRenderer.outputColorSpace = THREE.SRGBColorSpace;
    this.webglRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.webglRenderer.toneMappingExposure = 1.08;

    // Studio Post-Processing Pipeline: Scene -> Selective UnrealBloom -> Chromatic Vignette -> sRGB Output
    this.composer = new EffectComposer(this.webglRenderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(960, 540),
      0.24, // crisp selective bloom strength (scales up in Breakthrough / Ego Death!)
      0.46, // smooth bloom radius
      0.84  // selective threshold so bridges stay crisp while bolts, lasers, Aegis & relics glow!
    );
    this.composer.addPass(this.bloomPass);
    this.vignettePass = new ShaderPass(ChromaticVignetteShader);
    this.composer.addPass(this.vignettePass);
    this.composer.addPass(new OutputPass());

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

    this.actionFlashLight = new THREE.PointLight(0x00f0ff, 0, 460, 1.4);
    this.actionFlashLight.position.set(0, 56, 0);
    this.scene.add(this.actionFlashLight);

    // Shared Textures (Ch I slate/indigo + Ch II emerald-jade/amethyst stained glass; never cloned per slab!)
    this.lucidTexCh1 = createPaintedFloorTexture('lucid', 1);
    this.hyperTexCh1 = createPaintedFloorTexture('hyperspace', 1);
    this.lucidTexCh2 = createPaintedFloorTexture('lucid', 2);
    this.hyperTexCh2 = createPaintedFloorTexture('hyperspace', 2);
    this.floorBumpCh1 = createFloorBumpTexture(1);
    this.floorBumpCh2 = createFloorBumpTexture(2);
    this.sharedTextures.add(this.lucidTexCh1);
    this.sharedTextures.add(this.hyperTexCh1);
    this.sharedTextures.add(this.lucidTexCh2);
    this.sharedTextures.add(this.hyperTexCh2);
    this.sharedTextures.add(this.floorBumpCh1);
    this.sharedTextures.add(this.floorBumpCh2);

    // Hero 3D Rig (bold heroic presence!)
    this.hero = createHeroRig3D();
    this.hero.root.scale.setScalar(1.28);
    this.dynamicGroup.add(this.hero.root);

    // 3D Weapon FX: TUNING ROD Lance Corridor
    this.rodBladeMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        color: 0x00f0ff,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.rodBladeMesh.rotation.x = -Math.PI / 2;
    this.rodBladeMesh.position.set(0.5, 22, 0);
    this.rodCoreMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 0.34),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.rodCoreMesh.rotation.x = -Math.PI / 2;
    this.rodCoreMesh.position.set(0.5, 23, 0);
    const rodRingGeo = new THREE.TorusGeometry(1, 0.14, 6, 18);
    this.rodRingA = new THREE.Mesh(
      rodRingGeo,
      new THREE.MeshBasicMaterial({
        color: 0x00f0ff,
        transparent: true,
        opacity: 0.8,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.rodRingA.rotation.y = Math.PI / 2;
    this.rodRingA.position.set(0.28, 22, 0);
    this.rodRingB = new THREE.Mesh(
      rodRingGeo.clone(),
      new THREE.MeshBasicMaterial({
        color: 0xffd500,
        transparent: true,
        opacity: 0.75,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.rodRingB.rotation.y = Math.PI / 2;
    this.rodRingB.position.set(0.68, 22, 0);
    this.rodThrustGroup.add(this.rodBladeMesh, this.rodCoreMesh, this.rodRingA, this.rodRingB);
    this.rodThrustGroup.visible = false;
    this.dynamicGroup.add(this.rodThrustGroup);

    // 3D Weapon FX: ASTRAL PENDULUM Mandala Collapse Burst
    this.pendTorus = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.085, 8, 36),
      new THREE.MeshBasicMaterial({
        color: 0x00f0ff,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.pendTorus.rotation.x = Math.PI / 2;
    this.pendTorus.position.y = 8;
    this.pendCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.0, 92, 24, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xff2a9d,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.pendCyl.position.y = 46;
    this.pendInnerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.72, 6),
      new THREE.MeshBasicMaterial({
        color: 0xffd500,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.pendInnerRing.rotation.x = -Math.PI / 2;
    this.pendInnerRing.position.y = 4;
    this.pendulumBurstGroup.add(this.pendTorus, this.pendCyl, this.pendInnerRing);
    this.pendulumBurstGroup.visible = false;
    this.dynamicGroup.add(this.pendulumBurstGroup);

    // Fixed pool of 6 additive holographic dash afterimage silhouettes (zero per-frame allocs!)
    const ghostCloakGeo = new THREE.ConeGeometry(13, 34, 6);
    const ghostVisorGeo = new THREE.SphereGeometry(6.5, 8, 8);
    const ghostHaloGeo = new THREE.TorusGeometry(9.5, 1.1, 6, 16);
    for (let i = 0; i < 6; i++) {
      const group = new THREE.Group();
      const matCloak = new THREE.MeshBasicMaterial({
        color: 0x00e5ff,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const matVisor = new THREE.MeshBasicMaterial({
        color: 0x00e5ff,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const matHalo = new THREE.MeshBasicMaterial({
        color: 0x00e5ff,
        transparent: true,
        opacity: 0.5,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const cloak = new THREE.Mesh(ghostCloakGeo, matCloak);
      cloak.position.y = -2;
      const visor = new THREE.Mesh(ghostVisorGeo, matVisor);
      visor.position.set(0, 16, 2);
      const halo = new THREE.Mesh(ghostHaloGeo, matHalo);
      halo.position.y = 22;
      halo.rotation.x = Math.PI / 2 - 0.25;
      group.add(cloak, visor, halo);
      group.visible = false;
      this.dynamicGroup.add(group);
      this.dashGhostPool.push({ group, mats: [matCloak, matVisor, matHalo] });
    }

    // 3D Hero "EGO DEATH READY" pulsing ground mandala ring
    this.egoReadyRing = new THREE.Mesh(
      new THREE.RingGeometry(24, 34, 6),
      new THREE.MeshBasicMaterial({
        color: 0xffd500,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.egoReadyRing.rotation.x = -Math.PI / 2;
    this.egoReadyRing.position.y = 2.5;
    this.egoReadyRing.visible = false;
    this.dynamicGroup.add(this.egoReadyRing);

    // 3D Expanding EGO DEATH Shockwave (Additive Torus + Outer Shock Rim + Hemisphere Dome!)
    this.egoWaveRing = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.085, 10, 48),
      new THREE.MeshBasicMaterial({
        color: 0xffd500,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.egoWaveRing.rotation.x = Math.PI / 2;
    this.egoWaveRing.position.y = 14;

    this.egoWaveOuterRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.06, 0.04, 8, 48),
      new THREE.MeshBasicMaterial({
        color: 0xff168a,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.egoWaveOuterRing.rotation.x = Math.PI / 2;
    this.egoWaveOuterRing.position.y = 18;

    this.egoWaveDome = new THREE.Mesh(
      new THREE.SphereGeometry(1, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5),
      new THREE.MeshBasicMaterial({
        color: 0xff2a9d,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.egoWaveGroup.add(this.egoWaveRing, this.egoWaveOuterRing, this.egoWaveDome);
    this.egoWaveGroup.visible = false;
    this.dynamicGroup.add(this.egoWaveGroup);

    // Physical In-Arena 3D Reward Relic (Boon Core / Healing Fountain)
    this.relicCrystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(18, 0),
      new THREE.MeshBasicMaterial({ color: 0xc6ff00 })
    );
    this.relicCrystal.position.y = 44;
    addInkOutline(this.relicCrystal, 1.4);

    this.relicRingA = new THREE.Mesh(
      new THREE.TorusGeometry(28, 2.4, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.92 })
    );
    this.relicRingA.position.y = 44;

    this.relicRingB = new THREE.Mesh(
      new THREE.TorusGeometry(36, 1.8, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xffd500, transparent: true, opacity: 0.78 })
    );
    this.relicRingB.rotation.x = Math.PI / 2;
    this.relicRingB.position.y = 4;

    this.relicBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(16, 30, 260, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xc6ff00,
        transparent: true,
        opacity: 0.18,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.relicBeam.position.y = 130;

    this.relicGroup.add(this.relicCrystal, this.relicRingA, this.relicRingB, this.relicBeam);
    this.relicGroup.visible = false;
    this.dynamicGroup.add(this.relicGroup);

    // Abyss background 3D monoliths & sacred halo
    this.buildAbyssBackdrop();
    if (this.qualityMode === 'perf') {
      this.setQualityMode('perf');
    }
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
      m.userData.normX = x / 2200;
      m.userData.normZ = z / 1350;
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

    // Procedural 16-fold DMT Chrysanthemum Mandala suspended beneath the arena!
    const makeChrysanthemumTex = (variant: 'inner' | 'outer') => {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 512;
      const g = c.getContext('2d')!;
      g.translate(256, 256);
      const petals = variant === 'inner' ? 16 : 24;
      for (let ring = 0; ring < 3; ring++) {
        const rad = variant === 'inner' ? 85 + ring * 68 : 120 + ring * 58;
        const pLen = variant === 'inner' ? 46 + ring * 10 : 38 + ring * 8;
        g.strokeStyle =
          ring === 0 ? '#ffd54f' : ring === 1 ? '#2ef2ff' : '#ff4fd8';
        g.lineWidth = variant === 'inner' ? 2.8 : 2.2;
        g.beginPath();
        g.arc(0, 0, rad, 0, Math.PI * 2);
        g.stroke();

        for (let i = 0; i < petals; i++) {
          const a = (i / petals) * Math.PI * 2;
          g.save();
          g.rotate(a);
          g.beginPath();
          g.moveTo(rad - pLen * 0.45, 0);
          g.quadraticCurveTo(rad, pLen * 0.48, rad + pLen * 0.55, 0);
          g.quadraticCurveTo(rad, -pLen * 0.48, rad - pLen * 0.45, 0);
          g.fillStyle =
            (i + ring) % 3 === 0
              ? 'rgba(255, 213, 79, 0.22)'
              : (i + ring) % 3 === 1
                ? 'rgba(46, 242, 255, 0.18)'
                : 'rgba(255, 79, 216, 0.18)';
          g.fill();
          g.stroke();
          g.restore();
        }
      }
      const tex = new THREE.CanvasTexture(c);
      tex.needsUpdate = true;
      this.sharedTextures.add(tex);
      return tex;
    };

    const innerMat = new THREE.MeshBasicMaterial({
      map: makeChrysanthemumTex('inner'),
      transparent: true,
      opacity: 0.05,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.chrysanthemumInner = new THREE.Mesh(new THREE.PlaneGeometry(1550, 1550), innerMat);
    this.chrysanthemumInner.rotation.x = -Math.PI / 2;
    this.chrysanthemumInner.position.set(1100, -140, 675);
    this.abyssGroup.add(this.chrysanthemumInner);

    const outerMat = new THREE.MeshBasicMaterial({
      map: makeChrysanthemumTex('outer'),
      transparent: true,
      opacity: 0.03,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.chrysanthemumOuter = new THREE.Mesh(new THREE.PlaneGeometry(2350, 2350), outerMat);
    this.chrysanthemumOuter.rotation.x = -Math.PI / 2;
    this.chrysanthemumOuter.position.set(1100, -210, 675);
    this.abyssGroup.add(this.chrysanthemumOuter);

    // Floating Mantis Observation Booths overlooking the abyss perimeter!
    const boothSpecs: Array<[number, number, number, number]> = [
      [380, 75, 110, 0.45],
      [1820, 82, 130, -0.55],
      [280, 68, 1230, 2.35],
      [1880, 78, 1210, -2.4],
    ];
    for (const [bx, by, bz, yaw] of boothSpecs) {
      const booth = createObservationBooth3D();
      booth.position.set(bx, by, bz);
      booth.rotation.y = yaw;
      booth.userData.baseY = by;
      booth.userData.normX = bx / 2200;
      booth.userData.normZ = bz / 1350;
      this.abyssGroup.add(booth);
      this.observationBooths.push(booth);
    }

    // 180 Drifting 3D Atmospheric Spores / Lab Dust Motes rising gently around the islands
    const sporeCount = 180;
    const sporePos = new Float32Array(sporeCount * 3);
    this.sporeBasePos = new Float32Array(sporeCount * 3);
    for (let i = 0; i < sporeCount; i++) {
      // Deterministic golden-ratio spread across the chamber volume
      const fx = ((i * 0.6180339887) % 1) * 2300 - 50;
      const fy = -80 + ((i * 0.3819660113) % 1) * 270;
      const fz = ((i * 0.7548776662) % 1) * 1450 - 50;
      sporePos[i * 3] = fx;
      sporePos[i * 3 + 1] = fy;
      sporePos[i * 3 + 2] = fz;
      this.sporeBasePos[i * 3] = fx;
      this.sporeBasePos[i * 3 + 1] = fy;
      this.sporeBasePos[i * 3 + 2] = fz;
    }
    const sporeGeo = new THREE.BufferGeometry();
    sporeGeo.setAttribute('position', new THREE.BufferAttribute(sporePos, 3));

    // Soft radial bokeh orb texture so atmospheric spores look like dreamy floating motes, not hard squares!
    const orbCanvas = document.createElement('canvas');
    orbCanvas.width = 32;
    orbCanvas.height = 32;
    const octx = orbCanvas.getContext('2d')!;
    const grad = octx.createRadialGradient(16, 16, 1, 16, 16, 15);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.45, 'rgba(255,255,255,0.55)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    octx.fillStyle = grad;
    octx.fillRect(0, 0, 32, 32);
    const orbTex = new THREE.CanvasTexture(orbCanvas);
    this.sharedTextures.add(orbTex);

    const sporeMat = new THREE.PointsMaterial({
      color: 0x7ef9ff,
      map: orbTex,
      size: 11,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.56,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.sporePoints = new THREE.Points(sporeGeo, sporeMat);
    this.abyssGroup.add(this.sporePoints);
  }

  private recenterAbyssBackdrop(worldW: number, worldH: number): void {
    const cx = worldW * 0.5;
    const cz = worldH * 0.5;
    const scaleFactor = Math.max(1, worldW / 2200);

    for (const m of this.abyssMonoliths) {
      const nx = (m.userData.normX as number) ?? 0.5;
      const nz = (m.userData.normZ as number) ?? 0.5;
      m.position.x = nx * worldW;
      m.position.z = nz * worldH;
    }
    for (const booth of this.observationBooths) {
      const nx = (booth.userData.normX as number) ?? 0.5;
      const nz = (booth.userData.normZ as number) ?? 0.5;
      booth.position.x = nx * worldW;
      booth.position.z = nz * worldH;
    }
    if (this.abyssHalo) {
      this.abyssHalo.position.set(cx, -180, cz);
      this.abyssHalo.scale.setScalar(scaleFactor);
    }
    if (this.chrysanthemumInner) {
      this.chrysanthemumInner.position.set(cx, -140, cz);
      this.chrysanthemumInner.userData.baseScale = scaleFactor;
    }
    if (this.chrysanthemumOuter) {
      this.chrysanthemumOuter.position.set(cx, -210, cz);
      this.chrysanthemumOuter.scale.setScalar(scaleFactor);
    }
    if (
      this.sporeBasePos.length > 0 &&
      (Math.abs(worldW - this.lastBackdropW) > 1 || Math.abs(worldH - this.lastBackdropH) > 1)
    ) {
      const count = this.sporeBasePos.length / 3;
      for (let i = 0; i < count; i++) {
        this.sporeBasePos[i * 3] = ((i * 0.6180339887) % 1) * (worldW + 120) - 60;
        this.sporeBasePos[i * 3 + 2] = ((i * 0.7548776662) % 1) * (worldH + 120) - 60;
      }
      this.lastBackdropW = worldW;
      this.lastBackdropH = worldH;
    }
  }

  private disposeObject3D(root: THREE.Object3D): void {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    const textures = new Set<THREE.Texture>();

    const collectMaterial = (mat: THREE.Material) => {
      materials.add(mat);
      const anyMat = mat as unknown as {
        map?: THREE.Texture | null;
        bumpMap?: THREE.Texture | null;
        uniforms?: Record<string, { value?: unknown }>;
      };
      if (anyMat.map && !this.sharedTextures.has(anyMat.map)) {
        textures.add(anyMat.map);
      }
      if (anyMat.bumpMap && !this.sharedTextures.has(anyMat.bumpMap)) {
        textures.add(anyMat.bumpMap);
      }
      const uMap = anyMat.uniforms?.uMap?.value;
      if (uMap instanceof THREE.Texture && !this.sharedTextures.has(uMap)) {
        textures.add(uMap);
      }
    };

    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh | THREE.LineSegments | THREE.Points;
      if (mesh.geometry instanceof THREE.BufferGeometry) {
        geometries.add(mesh.geometry);
      }
      if (mesh.material) {
        if (Array.isArray(mesh.material)) {
          for (const m of mesh.material) collectMaterial(m);
        } else {
          collectMaterial(mesh.material);
        }
      }
    });

    for (const tex of textures) tex.dispose();
    for (const mat of materials) mat.dispose();
    for (const geo of geometries) geo.dispose();
  }

  public getMemoryInfo(): { geometries: number; textures: number } {
    const info = this.webglRenderer?.info.memory;
    return {
      geometries: info?.geometries ?? 0,
      textures: info?.textures ?? 0,
    };
  }

  public setQualityMode(mode: 'high' | 'perf'): void {
    this.qualityMode = mode;
    if (!this.webglRenderer) return;
    if (mode === 'perf') {
      this.webglRenderer.shadowMap.enabled = false;
      this.webglRenderer.setPixelRatio(1.0);
    } else {
      const isMobileView =
        'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth <= 960;
      this.webglRenderer.shadowMap.enabled = true;
      this.webglRenderer.setPixelRatio(
        Math.min(isMobileView ? 1.5 : 2, window.devicePixelRatio || 1)
      );
    }
    this.webglRenderer.shadowMap.needsUpdate = true;
    if (this.viewW > 0 && this.viewH > 0) {
      this.webglRenderer.setSize(this.viewW, this.viewH, false);
      if (this.composer) this.composer.setSize(this.viewW, this.viewH);
      if (this.bloomPass) this.bloomPass.setSize(this.viewW, this.viewH);
    }
  }

  private rebuildStage3D(stage: StageLayout): void {
    // Dispose / clear old stage objects safely without leaking GPU memory on endless loops
    while (this.stageGroup.children.length > 0) {
      const child = this.stageGroup.children[0];
      this.stageGroup.remove(child);
      this.disposeObject3D(child);
    }
    this.solidTopMeshes = [];
    this.solidCliffMeshes = [];
    this.bridges = [];
    this.pillars = [];
    this.mirrors = [];
    this.zones = [];
    this.propPairs = [];
    this.canisterVisuals = [];

    // Dispose enemy rigs from previous chamber
    for (const rig of this.enemyRigs.values()) {
      this.dynamicGroup.remove(rig.root);
      this.disposeObject3D(rig.root);
    }
    this.enemyRigs.clear();

    this.currentChapter = stage.chapter ?? 1;
    const isCh2 = this.currentChapter === 2;
    const isHInit = this.activeFreq === 'hyperspace';
    const baseFloorTex = isCh2
      ? isHInit
        ? this.hyperTexCh2
        : this.lucidTexCh2
      : isHInit
        ? this.hyperTexCh1
        : this.lucidTexCh1;
    const baseFloorBump = isCh2 ? this.floorBumpCh2 : this.floorBumpCh1;

    // Build 3D Platforms & Bridges
    let solidIdx = 0;
    for (const p of stage.platforms) {
      const cx = p.x + p.w * 0.5;
      const cz = p.y + p.h * 0.5;

      if (p.kind === 'solid') {
        const hasPoly = Boolean(p.polygon && p.polygon.length >= 3);
        let topGeo: THREE.BufferGeometry;
        let cliffGeo: THREE.BufferGeometry;
        let topPosY = 0;
        let cliffPosY = -14;
        let edgePosY = 0.4;
        let polyCx = cx;
        let polyCz = cz;

        if (hasPoly && p.polygon) {
          let sx = 0;
          let sz = 0;
          for (const pt of p.polygon) {
            sx += pt.x;
            sz += pt.y;
          }
          polyCx = sx / p.polygon.length;
          polyCz = sz / p.polygon.length;

          const shape = new THREE.Shape();
          p.polygon.forEach((pt, idx) => {
            const lx = pt.x - cx;
            const lz = pt.y - cz;
            if (idx === 0) shape.moveTo(lx, lz);
            else shape.lineTo(lx, lz);
          });
          shape.closePath();

          topGeo = new THREE.ExtrudeGeometry(shape, { depth: 14, bevelEnabled: false });
          topGeo.rotateX(Math.PI / 2);

          // World-space planar UVs so Voronoi flagstones tile seamlessly across adjoining slabs with ZERO texture cloning!
          const posAttr = topGeo.attributes.position as THREE.BufferAttribute;
          const uvAttr = topGeo.attributes.uv as THREE.BufferAttribute;
          for (let i = 0; i < posAttr.count; i++) {
            uvAttr.setXY(i, (cx + posAttr.getX(i)) / 340, (cz + posAttr.getZ(i)) / 340);
          }
          uvAttr.needsUpdate = true;

          const cliffShape = new THREE.Shape();
          p.polygon.forEach((pt, idx) => {
            const lx = (pt.x - polyCx) * 0.97 + (polyCx - cx);
            const lz = (pt.y - polyCz) * 0.97 + (polyCz - cz);
            if (idx === 0) cliffShape.moveTo(lx, lz);
            else cliffShape.lineTo(lx, lz);
          });
          cliffShape.closePath();
          cliffGeo = new THREE.ExtrudeGeometry(cliffShape, { depth: 92, bevelEnabled: false });
          cliffGeo.rotateX(Math.PI / 2);

          // Recessed inner courtyard border filigree (0.88x polygon loop)
          const innerPts = p.polygon.map(
            (pt) =>
              new THREE.Vector3(
                polyCx + (pt.x - polyCx) * 0.88,
                0.55,
                polyCz + (pt.y - polyCz) * 0.88
              )
          );
          const innerGeo = new THREE.BufferGeometry().setFromPoints(innerPts);
          const innerMat = new THREE.LineBasicMaterial({
            color: isCh2 ? (isHInit ? 0xffc090 : 0x52ffca) : isHInit ? 0xffd24c : 0x00f0ff,
            transparent: true,
            opacity: 0.36,
          });
          const innerLoop = new THREE.LineLoop(innerGeo, innerMat);
          innerLoop.userData.isSlabEdge = true;
          this.stageGroup.add(innerLoop);
        } else {
          topGeo = new THREE.BoxGeometry(p.w, 14, p.h);
          cliffGeo = new THREE.BoxGeometry(p.w - 8, 92, p.h - 8);
          topPosY = -7;
          cliffPosY = -60;
          edgePosY = -7;
        }

        const topMat = new THREE.MeshStandardMaterial({
          map: baseFloorTex,
          bumpMap: baseFloorBump,
          bumpScale: 2.2,
          roughness: isCh2 ? 0.62 : 0.72,
          metalness: isCh2 ? 0.22 : 0.14,
        });
        const topMesh = new THREE.Mesh(topGeo, topMat);
        topMesh.position.set(cx, topPosY, cz);
        topMesh.receiveShadow = true;
        topMesh.userData = { platW: p.w, platH: p.h };
        this.stageGroup.add(topMesh);
        this.solidTopMeshes.push(topMesh);

        // Deep carved architectural 3D cliff underside
        const cliffMat = createHadesMaterial({
          baseColor: isCh2 ? 0x164a42 : 0x26384d,
          shadowColor: isCh2 ? 0x051816 : 0x09111c,
          rimColor: isCh2 ? 0x76ffd2 : 0x00e5ff,
          rimStrength: 0.52,
        });
        const cliff = new THREE.Mesh(cliffGeo, cliffMat);
        cliff.position.set(cx, cliffPosY, cz);
        this.stageGroup.add(cliff);
        this.solidCliffMeshes.push(cliff);

        // Glowing architectural edge bevel trim around the island perimeter
        const edgeGeo = new THREE.EdgesGeometry(topGeo, 24);
        const edgeMat = new THREE.LineBasicMaterial({
          color: isCh2 ? 0x52ffca : 0x00f0ff,
        });
        const edge = new THREE.LineSegments(edgeGeo, edgeMat);
        edge.position.set(cx, edgePosY, cz);
        edge.userData.isSlabEdge = true;
        this.stageGroup.add(edge);

        // Environmental Storytelling Props: Floor Circuit Runes & Corner Lab Consoles on large islands!
        if (p.w >= 260 && p.h >= 240) {
          const lucidRune = createFloorCircuitRune3D('lucid');
          const hyperRune = createFloorCircuitRune3D('hyperspace');
          const runeScale = Math.min(1.5, Math.min(p.w, p.h) / 340);
          lucidRune.position.set(polyCx, 0.35, polyCz);
          hyperRune.position.set(polyCx, 0.35, polyCz);
          lucidRune.scale.setScalar(runeScale);
          hyperRune.scale.setScalar(runeScale);
          this.stageGroup.add(lucidRune, hyperRune);
          this.propPairs.push({ lucidObj: lucidRune, hyperObj: hyperRune });

          // Inset consoles cleanly toward centroid so none float over chamfered organic corners!
          const cornerTargets: Array<[number, number, number]> =
            solidIdx % 2 === 0
              ? [
                  [p.x, p.y, Math.PI * 0.25],
                  [p.x + p.w, p.y, -Math.PI * 0.25],
                ]
              : [[p.x + p.w, p.y + p.h, -Math.PI * 0.75]];

          for (const [rawX, rawZ, kyaw] of cornerTargets) {
            const kx = polyCx + (rawX - polyCx) * 0.68;
            const kz = polyCz + (rawZ - polyCz) * 0.68;
            const lucidCon = createLabConsole3D('lucid');
            const hyperCon = createLabConsole3D('hyperspace');
            lucidCon.position.set(kx, 0, kz);
            hyperCon.position.set(kx, 0, kz);
            lucidCon.rotation.y = kyaw;
            hyperCon.rotation.y = kyaw;
            this.stageGroup.add(lucidCon, hyperCon);
            this.propPairs.push({ lucidObj: lucidCon, hyperObj: hyperCon });
          }

          // Place sculpted framing Archways along rear outer edges of large islands
          if (p.w >= 500 && p.h >= 400) {
            const archSpecs: Array<[number, number, number]> = [
              [polyCx, p.y + 42, 0],
              [p.x + 42, polyCz, Math.PI * 0.5],
            ];
            for (const [ax, az, ayaw] of archSpecs) {
              const archL = isCh2
                ? createStainedArchway3D('lucid')
                : createResonantArchway3D('lucid');
              const archH = isCh2
                ? createStainedArchway3D('hyperspace')
                : createResonantArchway3D('hyperspace');
              archL.position.set(ax, 0, az);
              archH.position.set(ax, 0, az);
              archL.rotation.y = ayaw;
              archH.rotation.y = ayaw;
              this.stageGroup.add(archL, archH);
              this.propPairs.push({ lucidObj: archL, hyperObj: archH });
            }
          }
        }
        solidIdx++;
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

    // Build 3D interactive Resonant Canisters
    for (const c of stage.canisters ?? []) {
      const obj = createResonantCanister3D(c.kind);
      obj.position.set(c.x, 0, c.y);
      obj.visible = !c.detonated;
      this.stageGroup.add(obj);
      this.canisterVisuals.push({ id: c.id, kind: c.kind, obj });
    }

    // Snap follow camera to player spawn immediately on new stage load
    this.recenterAbyssBackdrop(stage.worldW, stage.worldH);
    this.camX = stage.playerSpawn.x;
    this.camZ = stage.playerSpawn.y;
    this.camInitialized = true;
    this.applyFrequencyTheme(this.activeFreq);
  }

  private applyFrequencyTheme(freq: Frequency): void {
    this.activeFreq = freq;
    const isH = freq === 'hyperspace';
    const isCh2 = this.currentChapter === 2;

    const bgHex = isCh2 ? (isH ? 0x260c32 : 0x071f1c) : isH ? 0x0d041c : 0x0d1b2a;
    const fogHex = isCh2 ? (isH ? 0x351245 : 0x0a2b26) : isH ? 0x16062e : 0x0f2234;
    if (!(this.scene.background instanceof THREE.Color)) {
      this.scene.background = new THREE.Color(bgHex);
    } else {
      this.scene.background.setHex(bgHex);
    }
    if (!(this.scene.fog instanceof THREE.FogExp2)) {
      this.scene.fog = new THREE.FogExp2(fogHex, 0.00048);
    } else {
      this.scene.fog.color.setHex(fogHex);
    }

    this.hemiLight.color.set(isCh2 ? (isH ? 0xffd2b8 : 0xb8ffe6) : isH ? 0xff7ad9 : 0xc2f0ff);
    this.hemiLight.groundColor.set(isCh2 ? (isH ? 0x21082d : 0x071f1c) : isH ? 0x1a0630 : 0x0c1b29);
    this.dirLight.color.set(isCh2 ? (isH ? 0xffe8d2 : 0xebfff6) : isH ? 0xffe4b8 : 0xeef8ff);
    this.heroPointLight.color.set(isCh2 ? (isH ? 0xffb894 : 0x52ffca) : isH ? 0xff2a9d : 0x00f0ff);

    // Swap slab textures directly to shared instances (no per-slab cloning or leaks!)
    const targetTex = isCh2
      ? isH
        ? this.hyperTexCh2
        : this.lucidTexCh2
      : isH
        ? this.hyperTexCh1
        : this.lucidTexCh1;
    const targetBump = isCh2 ? this.floorBumpCh2 : this.floorBumpCh1;
    for (const top of this.solidTopMeshes) {
      const mat = top.material as THREE.MeshStandardMaterial;
      mat.map = targetTex;
      mat.bumpMap = targetBump;
      mat.needsUpdate = true;
    }

    for (const cliff of this.solidCliffMeshes) {
      const mat = cliff.material as THREE.ShaderMaterial;
      mat.uniforms.uBaseColor.value.set(
        isCh2 ? (isH ? 0x451a58 : 0x164a42) : isH ? 0x3f1266 : 0x2a4059
      );
      mat.uniforms.uShadowColor.value.set(
        isCh2 ? (isH ? 0x16051f : 0x051816) : isH ? 0x0c0318 : 0x0a1320
      );
      mat.uniforms.uRimColor.value.set(
        isCh2 ? (isH ? 0xffb894 : 0x76ffd2) : isH ? 0xffd24c : 0x00e5ff
      );
    }

    const edgeColor = isCh2 ? (isH ? 0xffc090 : 0x52ffca) : isH ? 0xffd24c : 0x00f0ff;
    this.stageGroup.traverse((obj) => {
      if ((obj instanceof THREE.LineSegments || obj instanceof THREE.LineLoop) && obj.userData.isSlabEdge) {
        (obj.material as THREE.LineBasicMaterial).color.set(edgeColor);
      }
    });

    // All bridges remain permanently solid illuminated causeways
    for (const b of this.bridges) {
      const active = isPlatformActive(b.plat.kind, freq);
      b.solidMesh.visible = active;
      b.wireMesh.visible = false;
      const mat = b.solidMesh.material as THREE.ShaderMaterial;
      if (mat.uniforms?.uEmissiveStr) {
        mat.uniforms.uEmissiveStr.value = isH ? 0.30 : 0.16;
      }
    }

    // Toggle Lucid vs. Hyper pillars, mirrors & storytelling props
    for (const pil of this.pillars) {
      pil.lucidObj.visible = !isH;
      pil.hyperObj.visible = isH;
    }
    for (const m of this.mirrors) {
      m.lucid.group.visible = !isH;
      m.hyper.group.visible = isH;
    }
    for (const prop of this.propPairs) {
      prop.lucidObj.visible = !isH;
      prop.hyperObj.visible = isH;
    }

    // Update abyss backdrop colors & atmospheric spore tint
    (this.abyssHalo.material as THREE.MeshBasicMaterial).color.set(isH ? 0xff2a9d : 0x00e5ff);
    if (this.sporePoints) {
      (this.sporePoints.material as THREE.PointsMaterial).color.set(isH ? 0xff77d9 : 0x7ef9ff);
    }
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
    const isPeak = snap.dosePhase === 'peak';
    const breatheAmp = isPeak ? 0.008 : 0.003;
    const breatheFreq = isPeak ? 2.1 : 1.15;
    const frustumHalfH = 295 * (1 + Math.sin(snap.time * breatheFreq) * breatheAmp);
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

    // Resize WebGL renderer & post-processing composer when viewport changes
    if (this.webglCanvas && (this.viewW !== w || this.viewH !== h)) {
      this.webglRenderer!.setSize(w, h, false);
      if (this.composer) this.composer.setSize(w, h);
      if (this.bloomPass) this.bloomPass.setSize(w, h);
    }

    // Rebuild 3D stage geometry if stage changed
    const canKey = (snap.stage.canisters ?? []).map((c) => c.id).join(',');
    const stageKey = `${snap.stage.seed}_${snap.stage.archetype}_${snap.stage.name}_${canKey}`;
    if (this.builtStageKey !== stageKey) {
      this.builtStageKey = stageKey;
      this.rebuildStage3D(snap.stage);
    }

    if (this.activeFreq !== snap.freq) {
      this.applyFrequencyTheme(snap.freq);
    }

    // Update panning camera
    this.updateCamera(w, h, snap, dt);

    // Sync 3D Hero, Enemies, Bullets, Beams, Hazards, Lasers, Decals, Mirrors, Pillars
    this.syncDynamic3D(snap, dt);

    // Dynamic Post-Processing: elevate selective Bloom & Chromatic edge during Breakthrough & Ego Wave!
    if (this.bloomPass && this.vignettePass) {
      const baseBloom = snap.egoWave
        ? 0.68
        : snap.phase === 'breakthrough'
        ? 0.42
        : snap.phase === 'crossing'
        ? 0.30
        : 0.22;
      const targetBloom = this.qualityMode === 'perf' ? Math.min(0.35, baseBloom * 0.62) : baseBloom;
      this.bloomPass.strength += (targetBloom - this.bloomPass.strength) * Math.min(1, dt * 7);

      const targetChroma = snap.egoWave
        ? 0.0085
        : snap.phase === 'breakthrough'
        ? 0.0038
        : snap.phase === 'crossing'
        ? 0.002
        : 0.001;
      const curChroma = this.vignettePass.uniforms.uChroma.value as number;
      this.vignettePass.uniforms.uChroma.value = curChroma + (targetChroma - curChroma) * Math.min(1, dt * 7);
    }

    // Render 3D scene through EffectComposer (Bloom + Chromatic Vignette + ACES sRGB Output)
    if (this.composer) {
      this.composer.render();
    } else {
      this.webglRenderer!.render(this.scene, this.camera);
    }

    // Render crisp 2D Graphic-Novel Overlay (Comic Flip Lightning, Callouts, Enemy HP/Tags, Aim Reticle!)
    ctx.clearRect(0, 0, w, h);
    this.drawOverlay2D(ctx, w, h, snap);
  }

  private syncDynamic3D(snap: RenderSnapshot, dt: number): void {
    const p = snap.player;

    // Sync active Hero Weapon 3D rig (Prism Blade / Twin-Daggers / Refraction Scythe)
    if (snap.weaponId && snap.weaponId !== this.activeWeapon) {
      this.activeWeapon = snap.weaponId;
      this.hero.setWeapon(snap.weaponId);
    }

    // 1. Update Fluid Multi-Joint 3D Astral Drifter Rig
    this.hero.root.position.set(
      p.x,
      p.fallingTimer > 0 ? -(p.fallingTimer * p.fallingTimer * 280) : 0,
      p.y
    );

    const spd = Math.hypot(p.vx, p.vy);
    const moving = spd > 18 && p.slashTimer <= 0;
    // Smoothly blend facing yaw so turns feel graceful and fluid instead of snappy/robotic
    const targetYaw = Math.atan2(Math.cos(p.aimAngle), Math.sin(p.aimAngle));
    let yawDiff = targetYaw - this.hero.body.rotation.y;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    this.hero.body.rotation.y += yawDiff * Math.min(1, dt * 16);

    // Real 2-joint stride with sleek forward dash lean
    const dashing = p.dashTimer > 0;
    const dashBoost = dashing ? 1 : 0;
    const sSin = moving && !dashing ? Math.sin(p.runPhase) : 0;
    const sCos = moving && !dashing ? Math.cos(p.runPhase) : 0;
    this.hero.leftHip.rotation.x = dashing ? -0.52 : sSin * 0.72;
    this.hero.leftKnee.rotation.x = dashing ? 0.65 : moving ? Math.max(0.08, -sCos * 0.95) : 0.14;
    this.hero.rightHip.rotation.x = dashing ? 0.48 : -sSin * 0.72;
    this.hero.rightKnee.rotation.x = dashing ? 0.55 : moving ? Math.max(0.08, sCos * 0.95) : 0.14;

    // Fluid hover-bounce + sleek forward lean during Dash
    const baseBob = moving && !dashing ? Math.abs(sCos) * 4.2 : dashing ? 2.5 : Math.sin(snap.time * 3.4) * 1.8;
    this.hero.body.position.y = baseBob + p.jumpZ;
    const targetPitch = dashing ? 0.44 : moving ? 0.24 : 0.04;
    this.hero.body.rotation.x += (targetPitch - this.hero.body.rotation.x) * Math.min(1, dt * 14);
    const shadowScale = dashing ? 1.12 : 1.0;
    this.hero.footGlow.scale.set(shadowScale, shadowScale, 1);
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

    // Weapon-specific 3D attack animation + 1:1 scaled Scythe crescent / Rod lance / Pendulum mandala!
    this.rodThrustGroup.visible = false;
    this.pendulumBurstGroup.visible = false;
    if (p.slashTimer > 0) {
      const prog = 1 - p.slashTimer / Math.max(0.01, p.slashDuration);
      const ease = 1 - Math.pow(1 - prog, 2);
      const isFinisher = p.comboStep === 3;
      const az = snap.attackZone;
      if (snap.weaponId === 'blade') {
        // TUNING ROD: crisp forward linear lance thrust + glowing 3D corridor!
        const thrust = Math.sin(prog * Math.PI);
        this.hero.upperBody.rotation.y = (isFinisher ? 0.25 : 0.14) * thrust;
        this.hero.weaponPivot.rotation.y = 0;
        this.hero.weaponPivot.rotation.z = 0;
        this.hero.weaponPivot.position.z = 1.0 + thrust * (isFinisher ? 18 : 12);
        this.hero.slashMat.opacity = 0;
        const len = Math.max(120, az?.length ?? 220);
        const hw = Math.max(18, az?.halfWidth ?? 26);
        const rodCol = isFinisher ? 0xffd500 : snap.freq === 'hyperspace' ? 0xff2a9d : 0x00f0ff;
        this.rodThrustGroup.visible = true;
        this.rodThrustGroup.position.set(p.x, 0, p.y);
        this.rodThrustGroup.rotation.y = -p.slashAngle;
        this.rodThrustGroup.scale.set(len * (0.45 + ease * 0.65), 1, hw * 2.0);
        (this.rodBladeMesh.material as THREE.MeshBasicMaterial).color.setHex(rodCol);
        (this.rodBladeMesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (isFinisher ? 0.85 : 0.68) * (1 - prog * 0.72));
        (this.rodCoreMesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - prog * 0.65));
        (this.rodRingA.material as THREE.MeshBasicMaterial).color.setHex(rodCol);
        (this.rodRingA.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.85 * (1 - prog));
        (this.rodRingB.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.85 * (1 - prog));
        this.rodRingA.scale.set(1, 0.55 + ease * 0.45, 0.55 + ease * 0.45);
        this.rodRingB.scale.set(1, 0.45 + ease * 0.65, 0.45 + ease * 0.65);
      } else if (snap.weaponId === 'daggers') {
        // ASTRAL PENDULUM: glowing 3D mandala snap & collapse at target circle!
        const pulse = Math.sin(prog * Math.PI);
        this.hero.upperBody.rotation.y = p.slashDir * 0.22 * pulse;
        this.hero.weaponPivot.rotation.y = p.slashDir * 0.35 * pulse;
        this.hero.weaponPivot.rotation.z = -0.35 * pulse;
        this.hero.weaponPivot.position.z = 1.0 + pulse * 6;
        this.hero.slashMat.opacity = 0;
        const rad = Math.max(36, az?.radius ?? 68);
        const px = az?.x ?? p.x + Math.cos(p.slashAngle) * 180;
        const py = az?.y ?? p.y + Math.sin(p.slashAngle) * 180;
        const snapScale = isFinisher ? 1.18 - ease * 0.52 : 0.82 + ease * 0.3;
        const pCol = isFinisher ? 0xffd500 : snap.freq === 'hyperspace' ? 0xff2a9d : 0x00f0ff;
        this.pendulumBurstGroup.visible = true;
        this.pendulumBurstGroup.position.set(px, 0, py);
        this.pendulumBurstGroup.scale.set(rad * snapScale, 1.0 + (1 - prog) * 0.45, rad * snapScale);
        (this.pendTorus.material as THREE.MeshBasicMaterial).color.setHex(pCol);
        (this.pendTorus.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.94 * (1 - prog * 0.68));
        (this.pendCyl.material as THREE.MeshBasicMaterial).color.setHex(isFinisher ? 0xffd500 : 0xff2a9d);
        (this.pendCyl.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (isFinisher ? 0.36 : 0.24) * (1 - prog * 0.8));
        this.pendInnerRing.rotation.z = snap.time * 8 + prog * 4;
        (this.pendInnerRing.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.9 * (1 - prog * 0.65));
      } else {
        // VOID SCYTHE: huge sweeping crescent arc scaled 1:1 to p.slashRadius!
        const swingSpan = isFinisher ? 4.0 : 3.4;
        const swing = p.slashDir * (-swingSpan * 0.5 + ease * swingSpan);
        this.hero.upperBody.rotation.y = swing * (isFinisher ? 0.54 : 0.42);
        this.hero.weaponPivot.rotation.y = swing * (isFinisher ? 1.05 : 0.88);
        this.hero.weaponPivot.rotation.z = p.slashDir * (isFinisher ? 0.48 : 0.35);
        this.hero.weaponPivot.position.z = 1.0;
        this.hero.slashMat.opacity = Math.max(0, (isFinisher ? 0.95 : 0.86) * (1 - prog * 0.72));
        this.hero.slashMat.color.set(
          isFinisher ? 0xffd500 : snap.freq === 'hyperspace' ? 0xff2a9d : 0x00f0ff
        );
        this.hero.slashArc.rotation.z = -p.slashAngle;
        const sc = Math.max(0.7, p.slashRadius / 82) * (0.9 + prog * 0.12);
        this.hero.slashArc.scale.set(sc, sc, 1);
      }
    } else {
      const idleTwist = moving ? -sSin * 0.16 : Math.sin(snap.time * 2.5) * 0.05;
      this.hero.upperBody.rotation.y += (idleTwist - this.hero.upperBody.rotation.y) * Math.min(1, dt * 14);
      this.hero.weaponPivot.rotation.y = -0.45 + Math.sin(snap.time * 3.2) * 0.1;
      this.hero.weaponPivot.rotation.z = 0.14;
      this.hero.weaponPivot.position.z = 1.0;
      this.hero.slashMat.opacity = 0;
    }

    setGroupHitFlash(this.hero.body, p.hitFlash > 0 ? 1 : 0);
    this.heroPointLight.position.set(p.x, 58, p.y);
    const egoReady = snap.threshold >= 99.5;
    this.heroPointLight.intensity = egoReady
      ? 3.4 + Math.sin(snap.time * 14) * 0.9
      : snap.phase === 'breakthrough'
      ? 2.8
      : snap.phase === 'crossing'
      ? 2.45
      : 2.1;

    if (snap.actionFlash && snap.actionFlash.strength > 0.01) {
      this.actionFlashLight.position.set(snap.actionFlash.x, 64, snap.actionFlash.y);
      this.actionFlashLight.color.copy(this.actionFlashColorScratch.set(snap.actionFlash.color));
      this.actionFlashLight.intensity = Math.min(8, snap.actionFlash.strength * 5.2);
    } else {
      this.actionFlashLight.intensity *= Math.max(0, 1 - dt * 10);
    }
    if (egoReady) {
      this.heroPointLight.color.set(0xffd500);
    } else {
      this.heroPointLight.color.set(snap.freq === 'hyperspace' ? 0xff2a9d : 0x00f0ff);
    }
    this.hero.footGlow.rotation.z = snap.time * (egoReady ? 4.2 : 1.4);

    // Sync pooled 3D additive holographic dash ghosts (zero per-frame allocs)
    const ghosts = snap.dashGhosts ?? [];
    for (let i = 0; i < this.dashGhostPool.length; i++) {
      const slot = this.dashGhostPool[i];
      if (i < ghosts.length) {
        const g = ghosts[i];
        const alpha = Math.max(0, Math.min(1, g.life / Math.max(0.01, g.maxLife)));
        slot.group.visible = true;
        slot.group.position.set(g.x, 18, g.y);
        slot.group.rotation.set(0.36, g.yaw, 0);
        const sc = 0.92 + (1 - alpha) * 0.14;
        slot.group.scale.set(sc, sc, sc);
        for (let m = 0; m < slot.mats.length; m++) {
          slot.mats[m].color.set(g.color);
          slot.mats[m].opacity = alpha * 0.55;
        }
      } else {
        slot.group.visible = false;
      }
    }

    // Smoothly cross-fade sky, fog, and lighting:
    // Baseline (Waiting Room teal) -> Crossing (Chrysanthemum blooming) -> Breakthrough (Jewel-indigo & Cathedral Gold!)
    const rawTargetBlend =
      snap.phase === 'breakthrough'
        ? 1.0
        : snap.phase === 'crossing'
        ? 0.28 + Math.max(0, Math.min(1, (snap.threshold - 35) / 40)) * 0.48
        : 0.0;
    const doseFloor =
      snap.dosePhase === 'peak' ? 0.26 : snap.dosePhase === 'afterglow' ? 0.12 : 0.0;
    const targetBlend = Math.max(doseFloor, rawTargetBlend);
    const blendStep = 1 - Math.exp(-dt * 2.4);
    this.hyperBlend += (targetBlend - this.hyperBlend) * blendStep;
    const hb = this.hyperBlend;

    const isCh2 = (snap.chapterIndex ?? this.currentChapter) === 2;
    this.bgColorScratch
      .setHex(isCh2 ? 0x071f1c : 0x0d1b2a)
      .lerp(this.colorTargetScratch.setHex(isCh2 ? 0x260c32 : 0x1b0c3b), hb);
    (this.scene.background as THREE.Color).copy(this.bgColorScratch);
    this.fogColorScratch
      .setHex(isCh2 ? 0x0a2b26 : 0x0f2234)
      .lerp(this.colorTargetScratch.setHex(isCh2 ? 0x351245 : 0x281352), hb);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(this.fogColorScratch);
    }
    this.hemiLight.color
      .setHex(isCh2 ? 0xb8ffe6 : 0xc2f0ff)
      .lerp(this.colorTargetScratch.setHex(isCh2 ? 0xffd2b8 : 0xffe09a), hb);
    this.hemiLight.groundColor
      .setHex(isCh2 ? 0x071f1c : 0x0c1b29)
      .lerp(this.colorTargetScratch.setHex(isCh2 ? 0x21082d : 0x2a0f4d), hb);
    this.dirLight.color
      .setHex(isCh2 ? 0xebfff6 : 0xeef8ff)
      .lerp(this.colorTargetScratch.setHex(isCh2 ? 0xffe8d2 : 0xfff3cc), hb);

    if (this.vignettePass) {
      this.vignettePass.uniforms.uHyper.value = hb;
      this.vignettePass.uniforms.uTime.value = snap.time;
    }

    // Animate the 3D Chrysanthemum Mandala unfolding beneath the arena!
    if (this.chrysanthemumInner && this.chrysanthemumOuter) {
      const spinSpd = 0.08 + hb * 0.26;
      this.chrysanthemumInner.rotation.z = snap.time * spinSpd;
      this.chrysanthemumOuter.rotation.z = -snap.time * spinSpd * 0.65;
      const baseSc = (this.chrysanthemumInner.userData.baseScale as number) ?? 1;
      const breathe = baseSc * (1.0 + Math.sin(snap.time * 1.4) * (0.02 + hb * 0.04));
      this.chrysanthemumInner.scale.set(breathe, breathe, 1);
      (this.chrysanthemumInner.material as THREE.MeshBasicMaterial).opacity = 0.04 + hb * 0.62;
      (this.chrysanthemumOuter.material as THREE.MeshBasicMaterial).opacity = 0.02 + hb * 0.42;
    }
    if (this.sporePoints) {
      (this.sporePoints.material as THREE.PointsMaterial).color
        .setHex(0x7ef9ff)
        .lerp(this.colorTargetScratch.setHex(0xffe066), hb);
    }

    // Hero "EGO DEATH READY" pulsing ground mandala ring at 100% Threshold!
    if (egoReady) {
      this.egoReadyRing.visible = true;
      this.egoReadyRing.position.set(p.x, 2.5, p.y);
      this.egoReadyRing.rotation.z = -snap.time * 3.8;
      const pulse = 1.05 + Math.sin(snap.time * 12) * 0.16;
      this.egoReadyRing.scale.set(pulse, pulse, 1);
      const mat = this.egoReadyRing.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.68 + Math.sin(snap.time * 10) * 0.25;
      mat.color.set(Math.sin(snap.time * 10) > 0 ? 0xffd500 : 0xff168a);
    } else {
      this.egoReadyRing.visible = false;
    }

    // 3D Expanding EGO DEATH Shockwave!
    if (snap.egoWave) {
      const ew = snap.egoWave;
      const fade = Math.max(0, 1 - ew.t);
      const rad = Math.max(16, ew.r);
      this.egoWaveGroup.visible = true;
      this.egoWaveGroup.position.set(ew.x, 0, ew.y);
      this.egoWaveRing.scale.set(rad, rad, rad * 0.65);
      this.egoWaveOuterRing.scale.set(rad * 1.06, rad * 1.06, rad * 0.45);
      this.egoWaveDome.scale.set(rad * 0.96, rad * 0.34, rad * 0.96);
      (this.egoWaveRing.material as THREE.MeshBasicMaterial).opacity = Math.min(1, fade * 1.4);
      (this.egoWaveOuterRing.material as THREE.MeshBasicMaterial).opacity = Math.min(1, fade * 1.25);
      (this.egoWaveDome.material as THREE.MeshBasicMaterial).opacity = fade * 0.38;
    } else {
      this.egoWaveGroup.visible = false;
    }

    // 2. Sync Cover Pillars visibility (destroyed pillars hide!)
    for (const pv of this.pillars) {
      const live = snap.stage.pillars.find((pl) => pl.id === pv.id);
      const alive = !!live && live.hp > 0;
      pv.lucidObj.visible = alive && snap.freq === 'lucid';
      pv.hyperObj.visible = alive && snap.freq === 'hyperspace';
    }

    // 3. Animate Prism Obelisks, Resonance Zones, Observation Booths & Drifting Spores
    const phaseSpinMult = snap.phase === 'breakthrough' ? 2.4 : snap.phase === 'crossing' ? 1.65 : 1.0;
    for (const mv of this.mirrors) {
      const live = snap.stage.mirrors.find((m) => m.id === mv.id);
      const pulse = live ? live.pulse : 0;
      const cur = snap.freq === 'lucid' ? mv.lucid : mv.hyper;
      cur.crystal.rotation.y = snap.time * 1.6 * phaseSpinMult;
      cur.crystal.position.y = 48 + Math.sin(snap.time * 3.2 + mv.x * 0.01) * 6;
      const phaseBoost = snap.phase === 'crossing' ? 0.14 : snap.phase === 'breakthrough' ? 0.24 : 0;
      const s = 1 + pulse * 0.35 + phaseBoost;
      cur.crystal.scale.set(0.85 * s, 1.65 * s, 0.85 * s);
      cur.ring.rotation.z = -snap.time * 2.0 * phaseSpinMult;
    }
    for (const zv of this.zones) {
      const active = zv.freq === snap.freq || snap.phase === 'crossing';
      zv.ring.rotation.z = snap.time * (active ? 0.95 : 0.18);
      (zv.ring.material as THREE.MeshBasicMaterial).opacity = active ? 0.78 : 0.24;
      (zv.inner.material as THREE.MeshBasicMaterial).opacity = active ? 0.16 : 0.04;
    }
    this.abyssHalo.rotation.z = snap.time * 0.08 * phaseSpinMult;

    for (let i = 0; i < this.observationBooths.length; i++) {
      const booth = this.observationBooths[i];
      const baseY = (booth.userData.baseY as number) ?? 75;
      booth.position.y = baseY + Math.sin(snap.time * 0.85 + i * 1.7) * 9;
    }
    if (this.sporePoints && this.sporeBasePos.length > 0) {
      const posAttr = this.sporePoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const riseSpeed = 16 * phaseSpinMult;
      for (let i = 0; i < arr.length; i += 3) {
        const idx = i / 3;
        arr[i] = this.sporeBasePos[i] + Math.sin(snap.time * 0.7 + idx) * 18;
        arr[i + 1] = ((this.sporeBasePos[i + 1] + snap.time * riseSpeed + 80) % 270) - 80;
        arr[i + 2] = this.sporeBasePos[i + 2] + Math.cos(snap.time * 0.6 + idx * 1.3) * 18;
      }
      posAttr.needsUpdate = true;
    }

    // 3b. Sync Interactive 3D Resonant Canisters (volatile blast / cryo stasis)
    for (const cv of this.canisterVisuals) {
      const live = snap.stage.canisters?.find((c) => c.id === cv.id);
      if (!live || live.detonated) {
        cv.obj.visible = false;
        continue;
      }
      cv.obj.visible = true;
      const fusing = live.fuseTimer > 0;
      const jitter = fusing ? 4.5 : 0;
      cv.obj.position.set(
        live.x + (fusing ? Math.sin(snap.time * 72) * jitter : 0),
        0,
        live.y + (fusing ? Math.cos(snap.time * 68) * jitter : 0)
      );
      const pulse = fusing
        ? 1.14 + Math.sin(snap.time * 52) * 0.16
        : 1.0 + Math.sin(snap.time * 3.8 + live.x * 0.02) * 0.05;
      cv.obj.scale.set(pulse, 1.0 + (fusing ? 0.1 : 0), pulse);
      cv.obj.traverse((child) => {
        if (child.userData.isCanisterCrest) {
          child.rotation.y = snap.time * (fusing ? 10 : 2.6);
          child.position.y = 54 + Math.sin(snap.time * 5 + live.y * 0.01) * 3.5;
        }
        if (child.userData.isCanisterCore && child instanceof THREE.Mesh) {
          const mat = child.material as THREE.MeshBasicMaterial;
          if (fusing && Math.sin(snap.time * 48) > 0) {
            mat.color.setHex(0xffffff);
          } else {
            mat.color.setHex(cv.kind === 'volatile' ? 0xff7b2c : 0x00f0ff);
          }
        }
      });
    }

    // 4. Sync 3D Enemy Rigs, Golden Aegis Armor Barriers + Breakthrough Mutation Aura Rings!
    const aliveIds = new Set<number>();
    const mutated = snap.phase === 'breakthrough';
    let mutIdx = 0;
    for (const e of snap.enemies) {
      aliveIds.add(e.id);
      let rig = this.enemyRigs.get(e.id);
      if (!rig) {
        rig = createEnemyRig3D(e.kind, e.freq, e.bossVariant ?? !!e.isMiniboss);
        rig.root.scale.setScalar(e.isElite ? 1.44 : 1.28);
        this.dynamicGroup.add(rig.root);
        this.enemyRigs.set(e.id, rig);
      }
      rig.root.position.x = e.x;
      rig.root.position.z = e.y;
      rig.root.rotation.y = Math.atan2(Math.cos(e.telegraphAngle), Math.sin(e.telegraphAngle));
      rig.animate(snap.time + e.phase, dt, Math.hypot(e.vx, e.vy), e.telegraph);
      rig.setArmor(e.maxArmor > 0 ? e.armor / e.maxArmor : 0);
      setGroupHitFlash(rig.root, e.hitFlash > 0 ? 1 : 0);

      if (mutated) {
        if (mutIdx >= this.mutationRings.length) {
          const mr = new THREE.Mesh(
            new THREE.RingGeometry(0.84, 1.12, 6),
            new THREE.MeshBasicMaterial({
              color: 0xff168a,
              transparent: true,
              opacity: 0.78,
              side: THREE.DoubleSide,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            })
          );
          mr.rotation.x = -Math.PI / 2;
          this.dynamicGroup.add(mr);
          this.mutationRings.push(mr);
        }
        const mr = this.mutationRings[mutIdx++];
        mr.visible = true;
        mr.position.set(e.x, 3, e.y);
        const rad = e.r * (1.42 + Math.sin(snap.time * 8 + e.phase) * 0.12);
        mr.scale.set(rad, rad, 1);
        mr.rotation.z = snap.time * 2.6 + e.phase;
        (mr.material as THREE.MeshBasicMaterial).color.set(
          Math.sin(snap.time * 6 + e.id) > 0 ? 0xff168a : 0xffd500
        );
      }
    }
    for (let i = mutIdx; i < this.mutationRings.length; i++) {
      this.mutationRings[i].visible = false;
    }
    for (const [id, rig] of this.enemyRigs.entries()) {
      if (!aliveIds.has(id)) {
        this.dynamicGroup.remove(rig.root);
        this.disposeObject3D(rig.root);
        this.enemyRigs.delete(id);
      }
    }

    // 5. Sync 3D Falling Abyss Units (unused unless falling animation active)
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

    // 6. Sync 3D Directional Plasma Bolts (Sharp faceted arrowheads + hot core + elongated energy tail!)
    let solidIdx = 0;
    for (const b of snap.bullets) {
      const col = b.fromPlayer
        ? b.isPrismRay
          ? 0xffd24c
          : snap.phase === 'breakthrough'
          ? 0xff2a9d
          : snap.phase === 'crossing'
          ? 0xc6ff00
          : 0x00f0ff
        : snap.phase === 'breakthrough'
        ? 0xff168a
        : b.freq === 'lucid'
        ? 0xff7b00
        : 0xff168a;

      if (solidIdx >= this.bulletPool.length) {
        const group = new THREE.Group();

        // Sharp forward-pointing faceted warhead (+Z forward)
        const headGeo = new THREE.ConeGeometry(0.88, 2.9, 6);
        headGeo.rotateX(Math.PI / 2);
        const head = new THREE.Mesh(headGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
        head.position.z = 1.1;
        addInkOutline(head, 0.24, 0x07060d);

        // Blazing incandescent inner core needle
        const coreGeo = new THREE.ConeGeometry(0.45, 2.4, 5);
        coreGeo.rotateX(Math.PI / 2);
        const core = new THREE.Mesh(
          coreGeo,
          new THREE.MeshBasicMaterial({ color: 0xffffff })
        );
        core.position.z = 1.25;

        // Tapered trailing plasma wake (-Z backward, stretched by velocity!)
        const tailGeo = new THREE.ConeGeometry(0.68, 4.6, 6);
        tailGeo.rotateX(-Math.PI / 2);
        const tail = new THREE.Mesh(
          tailGeo,
          new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.72,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        tail.position.z = -2.1;

        // Stabilizer energy ring near base of projectile
        const fin = new THREE.Mesh(
          new THREE.TorusGeometry(0.95, 0.16, 6, 12),
          new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.85,
          })
        );
        fin.position.z = -0.35;

        group.add(head, core, tail, fin);
        this.dynamicGroup.add(group);
        this.bulletPool.push({ group, head, core, tail, fin });
      }

      const rig = this.bulletPool[solidIdx++];
      rig.group.visible = true;
      rig.group.position.set(b.x, 24, b.y);
      // Orient forward (+Z) strictly along velocity vector (vx, vy -> X, Z)
      const spd = Math.hypot(b.vx, b.vy);
      if (spd > 1) {
        rig.group.rotation.y = Math.atan2(b.vx, b.vy);
      }
      const baseScale = b.r * 0.92;
      rig.group.scale.setScalar(baseScale);
      const tailStretch = Math.min(2.1, Math.max(0.85, spd / 340));
      rig.tail.scale.set(1, 1, tailStretch);
      rig.tail.position.z = -1.65 * tailStretch;
      rig.head.rotation.z = snap.time * (b.fromPlayer ? 12 : 7);
      rig.fin.rotation.z = -snap.time * 10;
      rig.fin.visible = b.fromPlayer || !!b.isPrismRay;

      (rig.head.material as THREE.MeshBasicMaterial).color.set(col);
      (rig.tail.material as THREE.MeshBasicMaterial).color.set(col);
      (rig.fin.material as THREE.MeshBasicMaterial).color.set(
        b.fromPlayer ? 0xffffff : 0xffd500
      );
      (rig.core.material as THREE.MeshBasicMaterial).color.set(
        b.fromPlayer ? 0xffffff : 0xfff3b0
      );
    }
    for (let i = solidIdx; i < this.bulletPool.length; i++) {
      this.bulletPool[i].group.visible = false;
    }
    for (let i = 0; i < this.ghostBulletPool.length; i++) {
      this.ghostBulletPool[i].visible = false;
    }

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

    // 8. Sync 3D Enemy Summoning Sigils (1.05s ritual telegraph before foes rise!)
    while (this.spawnSigilPool.length < snap.pendingSpawns.length) {
      const group = new THREE.Group();
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(18, 28, 6),
        new THREE.MeshBasicMaterial({
          color: 0xff168a,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 3;
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(8, 20, 120, 6, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xff168a,
          transparent: true,
          opacity: 0.25,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      pillar.position.y = 60;
      group.add(ring, pillar);
      this.dynamicGroup.add(group);
      this.spawnSigilPool.push({ group, ring, pillar });
    }
    for (let i = 0; i < this.spawnSigilPool.length; i++) {
      const rig = this.spawnSigilPool[i];
      if (i < snap.pendingSpawns.length) {
        const sp = snap.pendingSpawns[i];
        rig.group.visible = true;
        rig.group.position.set(sp.x, 0, sp.y);
        const sc = 0.55 + sp.progress * 0.65;
        rig.ring.scale.set(sc, sc, 1);
        rig.ring.rotation.z = snap.time * 4.5 + i;
        rig.pillar.scale.set(1 - sp.progress * 0.4, 0.4 + sp.progress * 0.8, 1 - sp.progress * 0.4);
        const col = sp.kind === 'boss' ? 0xffd500 : sp.kind === 'jester' ? 0xff168a : 0x00f0ff;
        (rig.ring.material as THREE.MeshBasicMaterial).color.set(col);
        (rig.pillar.material as THREE.MeshBasicMaterial).color.set(col);
        (rig.pillar.material as THREE.MeshBasicMaterial).opacity = 0.14 + sp.progress * 0.34;
      } else {
        rig.group.visible = false;
      }
    }

    // 9. Sync Physical In-Arena 3D Boon Relic / Healing Fountain
    if (snap.rewardRelic) {
      const rr = snap.rewardRelic;
      const col = this.relicColorScratch.set(rr.accent);
      this.relicGroup.visible = true;
      this.relicGroup.position.set(rr.x, 0, rr.y);
      this.relicCrystal.position.y = 44 + Math.sin(snap.time * 3.2) * 7;
      this.relicCrystal.rotation.y = snap.time * 1.9;
      this.relicCrystal.rotation.x = Math.sin(snap.time * 1.4) * 0.25;
      this.relicRingA.position.y = this.relicCrystal.position.y;
      this.relicRingA.rotation.x = snap.time * 1.7;
      this.relicRingA.rotation.y = snap.time * 1.1;
      this.relicRingB.rotation.z = -snap.time * 1.4;
      (this.relicCrystal.material as THREE.MeshBasicMaterial).color.copy(col);
      (this.relicRingA.material as THREE.MeshBasicMaterial).color.set(
        rr.kind === 'fountain' ? 0x34f5a8 : 0x00f0ff
      );
      (this.relicBeam.material as THREE.MeshBasicMaterial).color.copy(col);
      (this.relicBeam.material as THREE.MeshBasicMaterial).opacity =
        0.15 + Math.sin(snap.time * 4) * 0.05;
    } else {
      this.relicGroup.visible = false;
    }

    // 10. Sync Physical 3D Threshold Exit Gate Portals!
    while (this.portalPool.length < snap.exitPortals.length) {
      const group = new THREE.Group();
      const postMat = createHadesMaterial({
        baseColor: 0x1e2b3e,
        shadowColor: 0x070a12,
        rimColor: 0x00f0ff,
        rimStrength: 0.75,
      });
      const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(16, 108, 16), postMat);
      leftPillar.position.set(-42, 54, 0);
      addInkOutline(leftPillar, 1.3);
      const rightPillar = new THREE.Mesh(new THREE.BoxGeometry(16, 108, 16), postMat);
      rightPillar.position.set(42, 54, 0);
      addInkOutline(rightPillar, 1.3);
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(108, 16, 20), postMat);
      lintel.position.set(0, 108, 0);
      addInkOutline(lintel, 1.3);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(36, 4.5, 10, 28),
        new THREE.MeshBasicMaterial({
          color: 0x00f0ff,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      ring.position.set(0, 52, 0);

      const core = new THREE.Mesh(
        new THREE.CircleGeometry(33, 24),
        new THREE.MeshBasicMaterial({
          color: 0xc6ff00,
          transparent: true,
          opacity: 0.36,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      core.position.set(0, 52, 0);

      // Face smoothly toward the isometric camera (+1, 0, +1)
      group.rotation.y = Math.PI * 0.25;
      group.add(leftPillar, rightPillar, lintel, ring, core);
      this.dynamicGroup.add(group);
      this.portalPool.push({ group, ring, core, leftPillar, rightPillar });
    }
    for (let i = 0; i < this.portalPool.length; i++) {
      const pr = this.portalPool[i];
      if (i < snap.exitPortals.length) {
        const ep = snap.exitPortals[i];
        const col = this.portalColorScratch.set(ep.accent);
        pr.group.visible = true;
        pr.group.position.set(ep.x, 0, ep.y);
        pr.ring.rotation.z = snap.time * (1.8 + ep.charge * 5.0);
        const pulse = 1 + Math.sin(snap.time * 4 + i) * 0.06 + ep.charge * 0.22;
        pr.ring.scale.set(pulse, pulse, 1);
        pr.core.scale.set(pulse, pulse, 1);
        (pr.ring.material as THREE.MeshBasicMaterial).color.copy(col);
        (pr.core.material as THREE.MeshBasicMaterial).color.copy(col);
        (pr.core.material as THREE.MeshBasicMaterial).opacity = 0.28 + ep.charge * 0.48;
      } else {
        pr.group.visible = false;
      }
    }

    // 11. Sync 3D Ground AoE Hazard Telegraphs (Mortar blasts / Stalker blink rings)
    while (this.hazardPool.length < snap.hazards.length) {
      const group = new THREE.Group();
      const outer = new THREE.Mesh(
        new THREE.RingGeometry(0.88, 1.0, 28),
        new THREE.MeshBasicMaterial({
          color: 0xff2a55,
          transparent: true,
          opacity: 0.92,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      outer.rotation.x = -Math.PI / 2;
      outer.position.y = 2.6;

      const fill = new THREE.Mesh(
        new THREE.CircleGeometry(1.0, 28),
        new THREE.MeshBasicMaterial({
          color: 0xff2a55,
          transparent: true,
          opacity: 0.28,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      fill.rotation.x = -Math.PI / 2;
      fill.position.y = 2.2;

      group.add(outer, fill);
      this.dynamicGroup.add(group);
      this.hazardPool.push({ group, outer, fill });
    }
    for (let i = 0; i < this.hazardPool.length; i++) {
      const hz = this.hazardPool[i];
      if (i < snap.hazards.length) {
        const h = snap.hazards[i];
        hz.group.visible = true;
        hz.group.position.set(h.x, 0, h.y);
        hz.outer.scale.set(h.r, h.r, 1);
        const fillR = Math.max(4, h.r * Math.min(1, h.progress));
        hz.fill.scale.set(fillR, fillR, 1);
        const col = this.hazardColorScratch.set(h.color);
        (hz.outer.material as THREE.MeshBasicMaterial).color.copy(col);
        (hz.fill.material as THREE.MeshBasicMaterial).color.copy(col);
        const flash = h.progress > 0.8 ? 0.55 + Math.sin(snap.time * 36) * 0.25 : 0.2 + h.progress * 0.3;
        (hz.fill.material as THREE.MeshBasicMaterial).opacity = flash;
      } else {
        hz.group.visible = false;
      }
    }

    // 12. Sync 3D Optical Sentinel Laser Telegraphs & Firing Beams!
    while (this.laserPool.length < snap.lasers.length) {
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(1, 1, 1, 8),
        new THREE.MeshBasicMaterial({
          color: 0xff2a55,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      this.dynamicGroup.add(m);
      this.laserPool.push(m);
    }
    for (let i = 0; i < this.laserPool.length; i++) {
      const m = this.laserPool[i];
      if (i < snap.lasers.length) {
        const l = snap.lasers[i];
        const dx = l.x2 - l.x1;
        const dz = l.y2 - l.y1;
        const len = Math.hypot(dx, dz) || 1;
        m.visible = true;
        m.position.set((l.x1 + l.x2) * 0.5, 34, (l.y1 + l.y2) * 0.5);
        const radius = l.firing ? l.width * 0.65 : Math.max(1.4, l.width * 0.16);
        m.scale.set(radius, len, radius);
        m.rotation.set(0, -Math.atan2(dz, dx), Math.PI / 2);
        const mat = m.material as THREE.MeshBasicMaterial;
        mat.color.set(l.firing ? 0xffd500 : l.color);
        mat.opacity = l.firing ? 0.96 : 0.45 + Math.sin(snap.time * 28) * 0.22;
      } else {
        m.visible = false;
      }
    }

    // 12b. Sync 3D Machine Elf Singing Cubes (spinning neon prism + countdown blast ring!)
    const cubes = snap.singingCubes ?? [];
    while (this.singingCubePool.length < cubes.length) {
      const group = new THREE.Group();
      const coreGeo = new THREE.BoxGeometry(18, 18, 18);
      const core = new THREE.Mesh(
        coreGeo,
        new THREE.MeshBasicMaterial({ color: 0xffd447 })
      );
      core.position.y = 24;
      addInkOutline(core, 1.35);

      const shellBoxGeo = new THREE.BoxGeometry(28, 28, 28);
      const shellGeo = new THREE.EdgesGeometry(shellBoxGeo);
      shellBoxGeo.dispose();
      const shell = new THREE.LineSegments(
        shellGeo,
        new THREE.LineBasicMaterial({
          color: 0xff33b8,
          transparent: true,
          opacity: 0.92,
        })
      );
      shell.position.y = 24;

      const outerRing = new THREE.Mesh(
        new THREE.RingGeometry(0.95, 1.0, 32),
        new THREE.MeshBasicMaterial({
          color: 0xff33b8,
          transparent: true,
          opacity: 0.65,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      outerRing.rotation.x = -Math.PI / 2;
      outerRing.position.y = 2.6;

      const innerRing = new THREE.Mesh(
        new THREE.CircleGeometry(1.0, 32),
        new THREE.MeshBasicMaterial({
          color: 0xffd447,
          transparent: true,
          opacity: 0.24,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      innerRing.rotation.x = -Math.PI / 2;
      innerRing.position.y = 2.1;

      group.add(core, shell, outerRing, innerRing);
      this.dynamicGroup.add(group);
      this.singingCubePool.push({ group, core, shell, outerRing, innerRing });
    }
    for (let i = 0; i < this.singingCubePool.length; i++) {
      const sc = this.singingCubePool[i];
      if (i < cubes.length) {
        const c = cubes[i];
        const prog = Math.max(0, Math.min(1, c.progress));
        const spin = 3.2 + prog * 14.0;
        const pulse = 1.0 + Math.sin(snap.time * (12 + prog * 28)) * (0.12 + prog * 0.22) + prog * 0.35;
        sc.group.visible = true;
        sc.group.position.set(c.x, 0, c.y);
        sc.core.position.y = 26 + Math.sin(snap.time * 14 + i) * 6;
        sc.core.rotation.set(snap.time * spin, snap.time * spin * 1.35, 0);
        sc.core.scale.setScalar(pulse);
        (sc.core.material as THREE.MeshBasicMaterial).color.setHex(
          prog > 0.72 && Math.sin(snap.time * 42) > 0 ? 0xffffff : 0xffd447
        );
        sc.shell.position.y = sc.core.position.y;
        sc.shell.rotation.set(-snap.time * spin * 0.8, snap.time * spin * 0.65, snap.time * 2.2);
        sc.shell.scale.setScalar(1.0 + prog * 0.5);
        sc.outerRing.scale.set(c.radius, c.radius, 1);
        const fillR = Math.max(8, c.radius * prog);
        sc.innerRing.scale.set(fillR, fillR, 1);
        (sc.innerRing.material as THREE.MeshBasicMaterial).opacity = 0.14 + prog * 0.36;
      } else {
        sc.group.visible = false;
      }
    }

    // 13. Sync Persistent Floor Scorch / Rubble / Ego Death Burn Decals!
    while (this.decalPool.length < snap.decals.length) {
      const m = new THREE.Mesh(
        new THREE.CircleGeometry(1, 10),
        new THREE.MeshBasicMaterial({
          color: 0x05070e,
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
        })
      );
      m.rotation.x = -Math.PI / 2;
      this.dynamicGroup.add(m);
      this.decalPool.push(m);
    }
    for (let i = 0; i < this.decalPool.length; i++) {
      const m = this.decalPool[i];
      if (i < snap.decals.length) {
        const d = snap.decals[i];
        m.visible = true;
        m.position.set(d.x, 1.15 + (i % 4) * 0.05, d.y);
        m.rotation.z = d.rot;
        m.scale.set(d.r, d.r * (d.kind === 'rubble' ? 0.85 : 1.0), 1);
        const mat = m.material as THREE.MeshBasicMaterial;
        const fade = Math.min(1, d.life / Math.max(0.01, Math.min(4, d.maxLife)));
        if (d.kind === 'ego') {
          mat.color.set(0x3a0b48);
          mat.opacity = 0.46 * fade;
        } else if (d.kind === 'rubble') {
          mat.color.set(0x1b2738);
          mat.opacity = 0.62 * fade;
        } else {
          mat.color.set(0x05060c);
          mat.opacity = 0.52 * fade;
        }
      } else {
        m.visible = false;
      }
    }
  }

  private drawWorldPlaque(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    wx: number,
    wy: number,
    wz: number,
    title: string,
    subtitle: string,
    accent: string,
    charge = 0
  ): void {
    const sp = this.worldToScreen(wx, wy, wz);
    // Off-screen wayfinder arrow if relic/portal is outside viewport!
    if (sp.x < 40 || sp.x > w - 40 || sp.y < 68 || sp.y > h - 68) {
      const cx = Math.max(46, Math.min(w - 46, sp.x));
      const cy = Math.max(76, Math.min(h - 76, sp.y));
      const ang = Math.atan2(sp.y - h * 0.5, sp.x - w * 0.5);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.fillStyle = accent;
      ctx.strokeStyle = '#07060d';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(15, 0);
      ctx.lineTo(-9, -10);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-9, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    }

    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.font = '900 12px "Liberation Sans", sans-serif';
    const w1 = ctx.measureText(title).width;
    ctx.font = '800 9.5px "Liberation Sans", sans-serif';
    const w2 = ctx.measureText(subtitle).width;
    const bw = Math.max(w1, w2) + 24;
    const bh = 38;

    ctx.transform(1, 0, -0.1, 1, 0, 0);
    ctx.fillStyle = '#07060d';
    ctx.fillRect(-bw * 0.5 + 4, -bh * 0.5 + 4, bw, bh);
    ctx.fillStyle = '#0d101b';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.fillRect(-bw * 0.5, -bh * 0.5, bw, bh);
    ctx.strokeRect(-bw * 0.5, -bh * 0.5, bw, bh);

    if (charge > 0.01) {
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.35;
      ctx.fillRect(-bw * 0.5 + 2, -bh * 0.5 + 2, (bw - 4) * Math.min(1, charge), bh - 4);
      ctx.globalAlpha = 1;
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 12px "Liberation Sans", sans-serif';
    ctx.fillStyle = accent;
    ctx.fillText(title, 0, -6);
    ctx.font = '800 9.5px "Liberation Sans", sans-serif';
    ctx.fillStyle = '#f6f1e5';
    ctx.fillText(subtitle, 0, 9);
    ctx.restore();
  }

  private drawOverlay2D(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    snap: RenderSnapshot
  ): void {
    // 0. Subtle Breakthrough / Ego Ready Edge Vignette + Ego Death 2D Shockwave Flash
    if (snap.phase === 'breakthrough') {
      ctx.save();
      const pulse = snap.threshold >= 99.5 ? 0.36 + Math.sin(snap.time * 12) * 0.16 : 0.24;
      ctx.strokeStyle = snap.threshold >= 99.5 ? '#ffd500' : '#ff168a';
      ctx.lineWidth = snap.threshold >= 99.5 ? 8 : 5;
      ctx.globalAlpha = pulse;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.restore();
    }

    if (snap.egoWave) {
      const ew = snap.egoWave;
      const fade = Math.max(0, 1 - ew.t);
      const sp = this.worldToScreen(ew.x, 12, ew.y);
      const edgePt = this.worldToScreen(ew.x + ew.r * 0.707, 12, ew.y - ew.r * 0.707);
      const screenR = Math.max(24, Math.hypot(edgePt.x - sp.x, edgePt.y - sp.y));

      ctx.save();
      // Brief white-gold detonation flash at start of Ego Death
      if (ew.t < 0.24) {
        ctx.fillStyle = '#ffd500';
        ctx.globalAlpha = (1 - ew.t / 0.24) * 0.28;
        ctx.fillRect(0, 0, w, h);
      }
      ctx.translate(sp.x, sp.y);
      ctx.scale(1, 0.58);
      // Outer ink shock ring
      ctx.globalAlpha = fade * 0.92;
      ctx.strokeStyle = '#07060d';
      ctx.lineWidth = 14 * fade + 3;
      ctx.beginPath();
      ctx.arc(0, 0, screenR, 0, Math.PI * 2);
      ctx.stroke();
      // Hot magenta ring
      ctx.strokeStyle = '#ff168a';
      ctx.lineWidth = 8 * fade + 2;
      ctx.stroke();
      // Blazing gold core ring
      ctx.strokeStyle = '#ffd500';
      ctx.lineWidth = 3.5 * fade + 1;
      ctx.stroke();
      ctx.restore();
    }

    // 1. Diagonal Comic-Slice Lightning Flash on Phase Shift / Ego Death!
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
      ctx.strokeStyle = snap.freq === 'hyperspace' ? '#ff2a9d' : '#ffd500';
      ctx.lineWidth = 10;
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.restore();
    }

    // 1A. 1:1 Isometric Floor Hitbox & Relic Visual Overlays (Scythe Arc · Tuning Rod Rect · Pendulum Circle)
    const drawWorldCircle = (
      cx: number,
      cy: number,
      rad: number,
      stroke: string,
      lineW: number,
      fill?: string,
      fillAlpha = 0,
      dashed = false,
      alpha = 1
    ) => {
      const segs = 36;
      ctx.save();
      ctx.globalAlpha = alpha;
      if (dashed) ctx.setLineDash([7, 6]);
      ctx.beginPath();
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const pt = this.worldToScreen(cx + Math.cos(a) * rad, 8, cy + Math.sin(a) * rad);
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.closePath();
      if (fill && fillAlpha > 0) {
        ctx.save();
        ctx.globalAlpha = alpha * fillAlpha;
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.restore();
      }
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineW;
      ctx.stroke();
      ctx.restore();
    };

    // Box Fan White Noise: subtle 230px wind-deflection field around player
    if (snap.boxFanActive) {
      drawWorldCircle(snap.player.x, snap.player.y, 230, '#7ce8ff', 1.6, '#7ce8ff', 0.04, true, 0.45);
    }

    // Letting Go: orbiting cyan Phase Shield halo when armed
    if (snap.lettingGoReady) {
      drawWorldCircle(snap.player.x, snap.player.y, 34 + Math.sin(snap.time * 6) * 2.5, '#00e5ff', 3.0, '#00e5ff', 0.14, false, 0.9);
    }

    // Hyper-Fixation: glowing magenta lock-on reticle on tethered target
    if (snap.fixationEnemyId && snap.fixationEnemyId > 0) {
      const locked = snap.enemies.find((e) => e.id === snap.fixationEnemyId);
      if (locked) {
        drawWorldCircle(locked.x, locked.y, locked.r + 14 + Math.sin(snap.time * 10) * 3, '#ff2a9d', 2.8, '#ff2a9d', 0.08, true, 0.9);
      }
    }

    // Astral Pendulum: live aiming distant circle reticle + faint point-blank dead-zone ring
    if (snap.pendulumPreview) {
      const pv = snap.pendulumPreview;
      if (pv.deadZoneR > 16) {
        drawWorldCircle(snap.player.x, snap.player.y, pv.deadZoneR, '#ff5a36', 1.4, undefined, 0, true, 0.28);
      }
      drawWorldCircle(pv.x, pv.y, pv.radius, '#c6ff00', 2.0, '#c6ff00', 0.07, true, 0.65);
      // Center bullseye dot (synced 1:1 with combatEngine sweetSpot ratio 0.34)
      drawWorldCircle(pv.x, pv.y, pv.radius * 0.34, '#ffd54f', 1.4, undefined, 0, false, 0.45);
    }

    // Active Attack Hitbox Flash (1:1 exact live hitbox for all 3 weapon geometries!)
    if (snap.attackZone) {
      const az = snap.attackZone;
      const fade = Math.max(0, 1 - az.progress * 0.85);
      const col = az.isFinisher ? '#ffd54f' : snap.freq === 'hyperspace' ? '#ff2a9d' : '#00f0ff';

      if (az.shape === 'arc') {
        const half = az.arcHalf ?? 2.15;
        const segs = 28;
        ctx.save();
        ctx.beginPath();
        const origin = this.worldToScreen(az.x, 10, az.y);
        ctx.moveTo(origin.x, origin.y);
        for (let i = 0; i <= segs; i++) {
          const a = az.angle - half + (i / segs) * (half * 2);
          const pt = this.worldToScreen(az.x + Math.cos(a) * az.radius, 10, az.y + Math.sin(a) * az.radius);
          ctx.lineTo(pt.x, pt.y);
        }
        ctx.closePath();
        ctx.fillStyle = col;
        ctx.globalAlpha = fade * 0.16;
        ctx.fill();
        ctx.globalAlpha = fade * 0.88;
        ctx.strokeStyle = col;
        ctx.lineWidth = az.isFinisher ? 4 : 2.8;
        ctx.stroke();
        ctx.restore();
      } else if (az.shape === 'rect') {
        const len = az.length ?? 220;
        const hw = az.halfWidth ?? 26;
        const fx = Math.cos(az.angle);
        const fy = Math.sin(az.angle);
        const rx = -fy;
        const ry = fx;
        const start = 14;
        const corners = [
          [az.x + fx * start - rx * hw, az.y + fy * start - ry * hw],
          [az.x + fx * len - rx * hw, az.y + fy * len - ry * hw],
          [az.x + fx * len + rx * hw, az.y + fy * len + ry * hw],
          [az.x + fx * start + rx * hw, az.y + fy * start + ry * hw],
        ].map(([wx, wy]) => this.worldToScreen(wx, 12, wy));

        ctx.save();
        ctx.beginPath();
        corners.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
        ctx.closePath();
        ctx.fillStyle = col;
        ctx.globalAlpha = fade * 0.28;
        ctx.fill();
        ctx.globalAlpha = fade * 0.95;
        ctx.strokeStyle = col;
        ctx.lineWidth = az.isFinisher ? 4.2 : 3.0;
        ctx.stroke();

        // Highlight the Tip Sweet-Spot (outer 35% guaranteed crit zone!) in glowing gold
        const tipStart = len * 0.65;
        const tipCorners = [
          [az.x + fx * tipStart - rx * hw, az.y + fy * tipStart - ry * hw],
          [az.x + fx * len - rx * hw, az.y + fy * len - ry * hw],
          [az.x + fx * len + rx * hw, az.y + fy * len + ry * hw],
          [az.x + fx * tipStart + rx * hw, az.y + fy * tipStart + ry * hw],
        ].map(([wx, wy]) => this.worldToScreen(wx, 13, wy));
        ctx.beginPath();
        tipCorners.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
        ctx.closePath();
        ctx.fillStyle = '#ffd54f';
        ctx.globalAlpha = fade * 0.34;
        ctx.fill();
        ctx.restore();
      } else if (az.shape === 'circle') {
        const snapR = az.radius * (1.06 - az.progress * 0.12);
        drawWorldCircle(az.x, az.y, snapR, col, az.isFinisher ? 4.8 : 3.4, col, 0.24, false, fade);
        drawWorldCircle(az.x, az.y, az.radius * 0.34, '#ffd54f', 2.4, '#ffd54f', 0.22, false, fade);
      }
    }

    // Helper for off-screen Relic & Exit Gate edge pointers
    const drawEdgePointer = (wx: number, wy: number, wz: number, tag: string, color: string) => {
      const sp = this.worldToScreen(wx, wz, wy);
      if (sp.x >= 22 && sp.x <= w - 22 && sp.y >= 68 && sp.y <= h - 68) return;
      const cx = Math.max(46, Math.min(w - 46, sp.x));
      const cy = Math.max(76, Math.min(h - 76, sp.y));
      const ang = Math.atan2(sp.y - h * 0.5, sp.x - w * 0.5);
      const pulse = 0.92 + Math.sin(snap.time * 8) * 0.1;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(pulse, pulse);
      ctx.save();
      ctx.rotate(ang);
      ctx.fillStyle = color;
      ctx.strokeStyle = '#07060d';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(24, 0);
      ctx.lineTo(10, -8);
      ctx.lineTo(13, 0);
      ctx.lineTo(10, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      ctx.font = '900 9.5px "Liberation Sans", sans-serif';
      const tw = ctx.measureText(tag).width + 10;
      ctx.fillStyle = '#07060d';
      ctx.fillRect(-tw * 0.5 + 2, -9 + 2, tw, 18);
      ctx.fillStyle = color;
      ctx.strokeStyle = '#07060d';
      ctx.lineWidth = 2.2;
      ctx.fillRect(-tw * 0.5, -9, tw, 18);
      ctx.strokeRect(-tw * 0.5, -9, tw, 18);
      ctx.fillStyle = '#07060d';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tag, 0, 0.5);
      ctx.restore();
    };

    // 1B. Floating Graphic-Novel Plaques for In-Arena Boon Relic & Exit Gate Portals (+ edge pointers!)
    if (snap.rewardRelic) {
      const rr = snap.rewardRelic;
      this.drawWorldPlaque(ctx, w, h, rr.x, 108, rr.y, rr.label, rr.sublabel, rr.accent);
      drawEdgePointer(rr.x, rr.y, 108, '✦ RELIC', rr.accent);
    }
    for (const ep of snap.exitPortals) {
      this.drawWorldPlaque(ctx, w, h, ep.x, 146, ep.y, ep.label, ep.sublabel, ep.accent, ep.charge);
      drawEdgePointer(ep.x, ep.y, 146, ep.id === 'portal_chain_breath' ? '⚡ CHAIN' : '→ GATE', ep.accent);
    }

    // 1C. Empathogen Bond Tethers & Pulsing Coral ♥ Halo Badges
    const linkedEnemies = snap.enemies.filter((e) => (e.empathyTimer ?? 0) > 0);
    if (linkedEnemies.length > 0) {
      const pulse = 0.72 + Math.sin(snap.time * 7.5) * 0.28;
      if (linkedEnemies.length >= 2) {
        const drawnPairs = new Set<string>();
        ctx.save();
        ctx.lineCap = 'round';
        for (const a of linkedEnemies) {
          const sa = this.worldToScreen(a.x, a.kind === 'boss' ? 54 : 34, a.y);
          const neighbors = linkedEnemies
            .filter((b) => b.id !== a.id)
            .map((b) => ({ b, d: Math.hypot(b.x - a.x, b.y - a.y) }))
            .sort((u, v) => u.d - v.d)
            .slice(0, 2);
          for (const { b } of neighbors) {
            const pairKey = a.id < b.id ? `${a.id}:${b.id}` : `${b.id}:${a.id}`;
            if (drawnPairs.has(pairKey)) continue;
            drawnPairs.add(pairKey);
            const sb = this.worldToScreen(b.x, b.kind === 'boss' ? 54 : 34, b.y);
            ctx.strokeStyle = `rgba(255, 122, 69, ${(0.42 + pulse * 0.3).toFixed(3)})`;
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.moveTo(sa.x, sa.y);
            ctx.lineTo(sb.x, sb.y);
            ctx.stroke();

            ctx.strokeStyle = '#ffd296';
            ctx.lineWidth = 2;
            ctx.setLineDash([7, 7]);
            ctx.lineDashOffset = -snap.time * 48;
            ctx.beginPath();
            ctx.moveTo(sa.x, sa.y);
            ctx.lineTo(sb.x, sb.y);
            ctx.stroke();
            ctx.setLineDash([]);
          }
        }
        ctx.restore();
      }
      for (const e of linkedEnemies) {
        const ringPt = this.worldToScreen(e.x, 4, e.y);
        ctx.save();
        ctx.strokeStyle = `rgba(255, 122, 69, ${(0.65 + pulse * 0.3).toFixed(3)})`;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.ellipse(ringPt.x, ringPt.y, (e.r + 12) * (0.95 + pulse * 0.1), (e.r + 12) * 0.56, 0, 0, Math.PI * 2);
        ctx.stroke();

        const badgePt = this.worldToScreen(e.x, e.kind === 'boss' ? 132 : e.isElite ? 92 : 80, e.y);
        ctx.font = 'bold 13px "Space Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.strokeStyle = '#07060d';
        ctx.lineWidth = 3.5;
        ctx.strokeText('♥', badgePt.x, badgePt.y);
        ctx.fillStyle = '#ff7a45';
        ctx.fillText('♥', badgePt.x, badgePt.y);
        ctx.restore();
      }
    }

    // 2. Enemy HP Bars, Delayed White Trail, Golden Elite Armor Bars, Stagger Badges & Off-Screen Edge Pointers!
    for (const e of snap.enemies) {
      const sp = this.worldToScreen(e.x, e.kind === 'boss' ? 115 : e.isElite ? 76 : 64, e.y);
      // Off-screen directional diamond pointer so you always find remaining enemies on huge maps!
      if (sp.x < 16 || sp.x > w - 16 || sp.y < 60 || sp.y > h - 60) {
        const cx = Math.max(24, Math.min(w - 24, sp.x));
        const cy = Math.max(72, Math.min(h - 72, sp.y));
        const ang = Math.atan2(sp.y - h * 0.5, sp.x - w * 0.5);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ang);
        ctx.fillStyle = e.isElite ? '#ffd500' : e.freq === 'lucid' ? '#00f0ff' : '#ff2a9d';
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

      const showBar = e.kind !== 'boss' && (e.hp < e.maxHp || e.isElite || e.armor > 0);
      if (showBar) {
        const bw = e.isElite ? 62 : 48;
        ctx.fillStyle = '#07060d';
        ctx.fillRect(sp.x - bw * 0.5 - 2, sp.y - 10, bw + 4, 8);
        const trailHp = e.displayHp ?? e.hp;
        if (trailHp > e.hp) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(sp.x - bw * 0.5, sp.y - 8, bw * Math.max(0, Math.min(1, trailHp / e.maxHp)), 4);
        }
        ctx.fillStyle = e.freq === 'lucid' ? '#00f0ff' : '#ff2a9d';
        ctx.fillRect(sp.x - bw * 0.5, sp.y - 8, bw * Math.max(0, e.hp / e.maxHp), 4);

        // Golden Aegis Armor Bar above HP bar!
        if (e.maxArmor > 0 && e.armor > 0) {
          ctx.fillStyle = '#07060d';
          ctx.fillRect(sp.x - bw * 0.5 - 2, sp.y - 19, bw + 4, 7);
          ctx.fillStyle = '#ffd500';
          ctx.fillRect(sp.x - bw * 0.5, sp.y - 17, bw * Math.max(0, e.armor / e.maxArmor), 3.5);
        }

        if (e.staggerTimer > 0) {
          ctx.save();
          ctx.font = '900 9.5px "Liberation Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#ffd500';
          ctx.strokeStyle = '#07060d';
          ctx.lineWidth = 2.5;
          ctx.strokeText('STAGGERED!', sp.x, sp.y - 23);
          ctx.fillText('STAGGERED!', sp.x, sp.y - 23);
          ctx.restore();
        } else if (e.isElite) {
          ctx.save();
          ctx.font = '900 9px "Liberation Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = e.armor > 0 ? '#ffd500' : '#ff2a9d';
          ctx.strokeStyle = '#07060d';
          ctx.lineWidth = 2.5;
          const badgeY = e.armor > 0 ? sp.y - 24 : sp.y - 16;
          ctx.strokeText('★ ELITE', sp.x, badgeY);
          ctx.fillText('★ ELITE', sp.x, badgeY);
          ctx.restore();
        }
      }

      // Crisp attack telegraph warning (! badge + ground aim arrow/ring) whenever ANY enemy winds up!
      if (e.telegraph > 0.05 && e.staggerTimer <= 0) {
        const t = Math.min(1, e.telegraph);
        const pulse = 0.88 + Math.sin(snap.time * 28) * 0.14;
        const warnCol = t > 0.72 ? '#ff2a55' : '#ffd500';

        // Ground warning circle + directional aim preview arrow
        const gp = this.worldToScreen(e.x, 3, e.y);
        const aimLen = e.kind === 'hound' || e.kind === 'stalker' ? 140 : 88;
        const ap = this.worldToScreen(
          e.x + Math.cos(e.telegraphAngle) * aimLen,
          3,
          e.y + Math.sin(e.telegraphAngle) * aimLen
        );
        ctx.save();
        ctx.strokeStyle = warnCol;
        ctx.lineWidth = 2.6;
        ctx.globalAlpha = 0.35 + t * 0.55;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(gp.x, gp.y);
        ctx.lineTo(ap.x, ap.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.ellipse(gp.x, gp.y, (e.r + 12) * (1.25 - t * 0.35), (e.r + 12) * 0.58 * (1.25 - t * 0.35), 0, 0, Math.PI * 2);
        ctx.stroke();

        // Bold pulsing "!" warning diamond right above the enemy
        const wy = sp.y - (e.armor > 0 ? 38 : 30);
        const sz = (9 + t * 4) * pulse;
        ctx.globalAlpha = 1;
        ctx.translate(sp.x, wy);
        ctx.fillStyle = warnCol;
        ctx.strokeStyle = '#07060d';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(0, -sz);
        ctx.lineTo(sz * 0.85, 0);
        ctx.lineTo(0, sz);
        ctx.lineTo(-sz * 0.85, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#07060d';
        ctx.font = '900 12px "Liberation Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('!', 0, 0.5);
        ctx.restore();
      }

      if (e.tags > 0) {
        for (let i = 0; i < e.tags; i++) {
          const tx = sp.x + (i - (e.tags - 1) * 0.5) * 14;
          ctx.fillStyle = '#c6ff00';
          ctx.strokeStyle = '#07060d';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(tx, sp.y - (e.isElite ? 34 : 18), 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
    }

    // 2B. Kinetic tapered motion-streak trails behind fast-moving projectiles!
    for (const b of snap.bullets) {
      if (b.trail.length < 2) continue;
      const strokeCol = b.fromPlayer
        ? b.isPrismRay
          ? '#ffd500'
          : snap.phase === 'breakthrough'
          ? '#ff2a9d'
          : '#00f0ff'
        : b.freq === 'lucid'
        ? '#ff9e2c'
        : '#ff168a';
      ctx.save();
      ctx.lineCap = 'round';
      for (let t = 1; t < b.trail.length; t++) {
        const p0 = this.worldToScreen(b.trail[t - 1].x, 24, b.trail[t - 1].y);
        const p1 = this.worldToScreen(b.trail[t].x, 24, b.trail[t].y);
        const frac = t / b.trail.length;
        ctx.globalAlpha = frac * 0.52;
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = Math.max(1.5, b.r * 0.65 * frac);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
      ctx.restore();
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

    // 4B. Player Hurt Edge Flash & Low-HP Peripheral Danger Pulse
    const hurtFlash = snap.playerHurtFlash ?? 0;
    if (hurtFlash > 0.02) {
      ctx.save();
      ctx.strokeStyle = '#ff1654';
      ctx.lineWidth = 24 * hurtFlash;
      ctx.globalAlpha = 0.52 * hurtFlash;
      ctx.strokeRect(0, 0, w, h);
      ctx.restore();
    }
    const hpFrac = snap.player.hp / Math.max(1, snap.player.maxHp);
    if (snap.player.hp > 0 && hpFrac <= 0.28) {
      const danger = (0.3 + 0.7 * (0.5 + 0.5 * Math.sin(snap.time * 6.5))) * (1 - hpFrac / 0.34);
      const grad = ctx.createRadialGradient(
        w * 0.5,
        h * 0.5,
        Math.min(w, h) * 0.32,
        w * 0.5,
        h * 0.5,
        Math.max(w, h) * 0.68
      );
      grad.addColorStop(0, 'rgba(255, 22, 84, 0)');
      grad.addColorStop(1, `rgba(255, 22, 84, ${(0.34 * danger).toFixed(3)})`);
      ctx.save();
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
    const chain = snap.breathChain ?? 0;
    if (chain > 0) {
      const pulse = 0.5 + 0.5 * Math.sin(snap.time * (3.2 + chain * 1.1));
      const alpha = (0.04 + chain * 0.025 + pulse * 0.045);
      const capped = Math.min(0.16, alpha);
      const cGrad = ctx.createRadialGradient(
        w * 0.5,
        h * 0.5,
        Math.min(w, h) * 0.34,
        w * 0.5,
        h * 0.5,
        Math.max(w, h) * 0.72
      );
      cGrad.addColorStop(0, 'rgba(255, 178, 84, 0)');
      cGrad.addColorStop(1, `rgba(255, 122, 69, ${capped.toFixed(3)})`);
      ctx.save();
      ctx.fillStyle = cGrad;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    // 4C. Floating Damage / Armor / Heal Numbers
    const dmgNums = snap.dmgNumbers ?? [];
    for (const d of dmgNums) {
      const prog = 1 - Math.max(0, d.life / Math.max(0.01, d.maxLife));
      const sp = this.worldToScreen(d.x, 42 + prog * 48, d.y);
      const pop = prog < 0.14 ? 0.65 + (prog / 0.14) * 0.55 : d.isCrit ? 1.08 : 0.96;
      const alpha = prog > 0.7 ? (1 - prog) / 0.3 : 1;
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.translate(sp.x, sp.y);
      ctx.scale(pop * d.scale, pop * d.scale);
      ctx.font = '900 15px "Liberation Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#07060d';
      ctx.strokeText(d.text, 0, 0);
      ctx.fillStyle = d.color;
      ctx.fillText(d.text, 0, 0);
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
