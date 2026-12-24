import * as THREE from 'three';
import { Frequency } from './stageGenerator';

/**
 * Custom Hades-Inspired GLSL Toon + Mignola Chiaroscuro + Acidic Fresnel Rim Shader
 * Runs smoothly on desktop WebGL2, Android WebView, and headless SwiftShader.
 */
export interface HadesMatOptions {
  baseColor: number | string;
  shadowColor: number | string;
  rimColor: number | string;
  emissiveColor?: number | string;
  emissiveStrength?: number;
  rimPower?: number;
  rimStrength?: number;
  map?: THREE.Texture | null;
}

const HADES_VERT = /* glsl */ `
  varying vec3 vNormalW;
  varying vec3 vPosW;
  varying vec2 vUv;
  uniform float uWaveAmp;
  uniform float uTime;

  void main() {
    vUv = uv;
    vec3 pos = position;
    if (uWaveAmp > 0.001) {
      // Organic cloth cape ripple anchored at top (uv.y = 1.0)
      float factor = (1.0 - uv.y);
      pos.z += sin(uTime * 7.5 + uv.x * 5.0 - uv.y * 6.0) * uWaveAmp * factor * factor;
      pos.x += cos(uTime * 5.2 + uv.y * 4.5) * uWaveAmp * 0.45 * factor;
    }
    vec4 worldPos = modelMatrix * vec4(pos, 1.0);
    vPosW = worldPos.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const HADES_FRAG = /* glsl */ `
  uniform vec3 uBaseColor;
  uniform vec3 uShadowColor;
  uniform vec3 uRimColor;
  uniform vec3 uEmissive;
  uniform float uEmissiveStr;
  uniform float uRimPower;
  uniform float uRimStr;
  uniform vec3 uLightDir;
  uniform float uFlash;
  uniform float uHasMap;
  uniform sampler2D uMap;

  varying vec3 vNormalW;
  varying vec3 vPosW;
  varying vec2 vUv;

  void main() {
    vec3 N = normalize(vNormalW);
    vec3 L = normalize(uLightDir);
    vec3 V = normalize(cameraPosition - vPosW);

    vec3 albedo = uBaseColor;
    if (uHasMap > 0.5) {
      albedo *= texture2D(uMap, vUv).rgb;
    }

    float ndl = dot(N, L);
    // 3-band Hades / Mignola cel chiaroscuro ramp
    float litBand = smoothstep(0.06, 0.16, ndl);
    float hiBand = smoothstep(0.56, 0.68, ndl);

    vec3 col = mix(uShadowColor, albedo, litBand);
    col = mix(col, albedo * 1.22 + vec3(0.06), hiBand * 0.65);

    // Subtle painterly vertical ambient occlusion
    float upBias = clamp(N.y * 0.5 + 0.5, 0.0, 1.0);
    col *= (0.84 + 0.18 * upBias);

    // Blazing Hades acidic Fresnel rim highlight!
    float fres = pow(1.0 - max(dot(N, V), 0.0), uRimPower);
    float rimMask = smoothstep(0.32, 0.72, fres);
    col += uRimColor * rimMask * uRimStr;

    // Emissive core accents
    col += uEmissive * uEmissiveStr;

    // Hit flash override
    col = mix(col, vec3(1.0, 0.98, 0.92), clamp(uFlash, 0.0, 1.0));

    gl_FragColor = vec4(col, 1.0);
  }
`;

const OUTLINE_VERT = /* glsl */ `
  uniform float uOutline;
  void main() {
    vec3 pos = position + normal * uOutline;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const OUTLINE_FRAG = /* glsl */ `
  uniform vec3 uColor;
  void main() {
    gl_FragColor = vec4(uColor, 1.0);
  }
`;

export const SHARED_LIGHT_DIR = new THREE.Vector3(-0.55, 0.82, 0.42).normalize();

export function createHadesMaterial(opts: HadesMatOptions): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uBaseColor: { value: new THREE.Color(opts.baseColor) },
      uShadowColor: { value: new THREE.Color(opts.shadowColor) },
      uRimColor: { value: new THREE.Color(opts.rimColor) },
      uEmissive: { value: new THREE.Color(opts.emissiveColor ?? 0x000000) },
      uEmissiveStr: { value: opts.emissiveStrength ?? 0 },
      uRimPower: { value: opts.rimPower ?? 2.3 },
      uRimStr: { value: opts.rimStrength ?? 0.85 },
      uLightDir: { value: SHARED_LIGHT_DIR },
      uFlash: { value: 0 },
      uHasMap: { value: opts.map ? 1 : 0 },
      uMap: { value: opts.map ?? null },
      uWaveAmp: { value: 0 },
      uTime: { value: 0 },
    },
    vertexShader: HADES_VERT,
    fragmentShader: HADES_FRAG,
    side: THREE.FrontSide,
  });
}

export function addInkOutline(
  mesh: THREE.Mesh,
  thickness = 1.15,
  color = 0x07060d
): void {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uOutline: { value: thickness },
      uColor: { value: new THREE.Color(color) },
    },
    vertexShader: OUTLINE_VERT,
    fragmentShader: OUTLINE_FRAG,
    side: THREE.BackSide,
  });
  const outline = new THREE.Mesh(mesh.geometry, mat);
  outline.name = 'inkOutline';
  mesh.add(outline);
}

export function setGroupHitFlash(root: THREE.Object3D, amt: number): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.material instanceof THREE.ShaderMaterial) {
      if (obj.material.uniforms.uFlash) {
        obj.material.uniforms.uFlash.value = amt;
      }
    }
  });
}

/**
 * Procedural 512x512 Painted Flagstone Floor Texture (Lucid Moonlit Alabaster vs. Hyperspace Velvet-Gold)
 */
export function createPaintedFloorTexture(freq: Frequency): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  if (freq === 'lucid') {
    ctx.fillStyle = '#9cb4ca';
    ctx.fillRect(0, 0, size, size);
  } else {
    ctx.fillStyle = '#261142';
    ctx.fillRect(0, 0, size, size);
  }

  // Painted beveled flagstones with warm/cool value modulation
  const cols = 4;
  const step = size / cols;
  for (let gx = 0; gx < cols; gx++) {
    for (let gy = 0; gy < cols; gy++) {
      const h = Math.sin(gx * 17.3 + gy * 31.7) * 43758.5453;
      const frac = h - Math.floor(h);
      const x = gx * step;
      const y = gy * step;

      if (freq === 'lucid') {
        const lum = Math.round(158 + frac * 34);
        ctx.fillStyle = `rgb(${lum - 8}, ${lum + 6}, ${lum + 22})`;
      } else {
        const r = Math.round(34 + frac * 24);
        const g = Math.round(14 + frac * 14);
        const b = Math.round(62 + frac * 36);
        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      }
      ctx.fillRect(x + 3, y + 3, step - 6, step - 6);

      // Soft sunlit top-left bevel & dark bottom-right mortar
      ctx.strokeStyle =
        freq === 'lucid' ? 'rgba(255,255,255,0.34)' : 'rgba(255,210,76,0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 4, y + step - 4);
      ctx.lineTo(x + 4, y + 4);
      ctx.lineTo(x + step - 4, y + 4);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(7, 6, 16, 0.55)';
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 1.5, y + 1.5, step - 3, step - 3);
    }
  }

  // Subtle gouache brushwork + stone grain
  for (let i = 0; i < 900; i++) {
    const x = (i * 97 + (i % 13) * 29) % size;
    const y = (i * 59 + (i % 17) * 19) % size;
    const w = 4 + (i % 9);
    const h = 2 + (i % 4);
    ctx.fillStyle =
      freq === 'lucid'
        ? i % 3 === 0
          ? 'rgba(255,255,255,0.06)'
          : 'rgba(12,24,42,0.06)'
        : i % 3 === 0
        ? 'rgba(255,42,157,0.07)'
        : 'rgba(6,2,14,0.12)';
    ctx.fillRect(x, y, w, h);
  }

  // Subtle inlaid sacred circuit lines
  ctx.strokeStyle =
    freq === 'lucid' ? 'rgba(0, 229, 255, 0.28)' : 'rgba(255, 210, 76, 0.32)';
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, size - 36, size - 36);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 1. HERO 3D ARTICULATED RIG — THE ASTRAL DRIFTER (Fluid Hyper Light Drifter x Hades Melinoe silhouette!)
 */
export interface HeroRig3D {
  root: THREE.Group;
  body: THREE.Group;
  upperBody: THREE.Group;
  headGroup: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  leftArm: THREE.Group;
  weaponPivot: THREE.Group;
  capeMesh: THREE.Mesh;
  scarfLeft: THREE.Mesh;
  scarfRight: THREE.Mesh;
  haloRing: THREE.Group;
  capeMat: THREE.ShaderMaterial;
  scarfMat: THREE.ShaderMaterial;
  cloakMat: THREE.ShaderMaterial;
  trimMat: THREE.ShaderMaterial;
  visorMat: THREE.MeshBasicMaterial;
  bladeMat: THREE.MeshBasicMaterial;
  slashArc: THREE.Mesh;
  slashMat: THREE.MeshBasicMaterial;
  footGlow: THREE.Mesh;
  setFrequency: (freq: Frequency) => void;
}

export function createHeroRig3D(): HeroRig3D {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const suitMat = createHadesMaterial({
    baseColor: 0x1d2336,
    shadowColor: 0x070811,
    rimColor: 0x00f0ff,
    rimStrength: 0.9,
  });
  const tunicMat = createHadesMaterial({
    baseColor: 0xeef5fc,
    shadowColor: 0x1a2840,
    rimColor: 0x8cfffa,
    rimStrength: 0.95,
  });
  const cloakMat = createHadesMaterial({
    baseColor: 0x0fb8d4,
    shadowColor: 0x061b2e,
    rimColor: 0xc6ff00,
    rimStrength: 1.05,
  });
  const capeMat = createHadesMaterial({
    baseColor: 0x12c9e0,
    shadowColor: 0x081a2c,
    rimColor: 0xc6ff00,
    rimStrength: 1.1,
  });
  capeMat.side = THREE.DoubleSide;
  capeMat.uniforms.uWaveAmp.value = 6.5;

  const scarfMat = createHadesMaterial({
    baseColor: 0xc6ff00,
    shadowColor: 0x19381c,
    rimColor: 0xffffff,
    emissiveColor: 0xc6ff00,
    emissiveStrength: 0.25,
    rimStrength: 1.0,
  });
  scarfMat.side = THREE.DoubleSide;
  scarfMat.uniforms.uWaveAmp.value = 9.0;

  const trimMat = createHadesMaterial({
    baseColor: 0xc6ff00,
    shadowColor: 0x263f10,
    rimColor: 0xffffff,
    emissiveColor: 0xc6ff00,
    emissiveStrength: 0.35,
  });
  const visorMat = new THREE.MeshBasicMaterial({ color: 0xc6ff00 });
  const bladeMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff });

  // Soft luminous astral ground ring beneath feet
  const footGlow = new THREE.Mesh(
    new THREE.RingGeometry(12, 18, 24),
    new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    })
  );
  footGlow.rotation.x = -Math.PI / 2;
  footGlow.position.y = 0.6;
  root.add(footGlow);

  // Articulated 2-Joint Slender Athletic Legs (Hip + Knee bend!)
  const makeLeg = (side: number): { hip: THREE.Group; knee: THREE.Group } => {
    const hip = new THREE.Group();
    hip.position.set(side * 4.4, 24, 0);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(2.6, 8.5, 5, 8), suitMat);
    thigh.position.y = -5.5;
    thigh.castShadow = true;
    addInkOutline(thigh, 0.55);
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -11.5, 0);
    hip.add(knee);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 1.7, 11.5, 8), tunicMat);
    shin.position.y = -5.8;
    shin.castShadow = true;
    addInkOutline(shin, 0.5);
    knee.add(shin);

    // Sleek glowing ankle wrap & pointed runner boot
    const wrap = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.55, 6, 12), trimMat);
    wrap.rotation.x = Math.PI / 2;
    wrap.position.y = -9.5;
    knee.add(wrap);

    const foot = new THREE.Mesh(new THREE.ConeGeometry(2.4, 6.5, 5), suitMat);
    foot.rotation.x = Math.PI / 2;
    foot.position.set(0, -11.5, 2.2);
    knee.add(foot);

    return { hip, knee };
  };
  const leftL = makeLeg(-1);
  const rightL = makeLeg(1);
  body.add(leftL.hip, rightL.hip);

  // Upper body group pivots smoothly at waist for agile torso twists & slash lunges!
  const upperBody = new THREE.Group();
  upperBody.position.set(0, 23, 0);
  body.add(upperBody);

  // Sleek slender tapered drifter tunic (NO bulky medieval cuirass!)
  const torsoPts = [
    new THREE.Vector2(9.2, -5), // Flared split coat hem
    new THREE.Vector2(6.6, 1),
    new THREE.Vector2(5.2, 6), // Narrow agile waist
    new THREE.Vector2(8.6, 15.5), // Sleek athletic shoulders
    new THREE.Vector2(6.2, 19),
    new THREE.Vector2(0, 19.5),
  ];
  const torso = new THREE.Mesh(new THREE.LatheGeometry(torsoPts, 12), tunicMat);
  torso.scale.set(1.06, 1.0, 0.72);
  torso.castShadow = true;
  addInkOutline(torso, 0.72);
  upperBody.add(torso);

  // Diagonal luminous energy sash & draped shawl collar (NO rigid metal pauldron!)
  const shawl = new THREE.Mesh(new THREE.TorusGeometry(8.2, 2.3, 8, 18), cloakMat);
  shawl.rotation.x = Math.PI / 2 + 0.16;
  shawl.scale.set(1.12, 0.88, 0.85);
  shawl.position.set(0, 17.5, -0.5);
  addInkOutline(shawl, 0.55);
  upperBody.add(shawl);

  const waistBand = new THREE.Mesh(new THREE.TorusGeometry(5.8, 1.0, 6, 16), trimMat);
  waistBand.rotation.x = Math.PI / 2;
  waistBand.scale.set(1.08, 0.76, 1);
  waistBand.position.y = 5.2;
  upperBody.add(waistBand);

  // Flowing Split Astral Mantle (Vertex-waved in GLSL!)
  const capeGeo = new THREE.PlaneGeometry(21, 36, 6, 12);
  capeGeo.translate(0, -18, 0);
  const capeMesh = new THREE.Mesh(capeGeo, capeMat);
  capeMesh.position.set(0, 17.5, -5.8);
  capeMesh.rotation.x = 0.34;
  capeMesh.castShadow = true;
  upperBody.add(capeMesh);

  // Twin long undulating ethereal ribbon-scarves trailing dynamically behind!
  const scarfGeo = new THREE.PlaneGeometry(4.2, 42, 2, 12);
  scarfGeo.translate(0, -21, 0);
  const scarfLeft = new THREE.Mesh(scarfGeo, scarfMat);
  scarfLeft.position.set(-5.8, 17.5, -5.0);
  scarfLeft.rotation.set(0.45, -0.25, -0.18);
  const scarfRight = new THREE.Mesh(scarfGeo, scarfMat);
  scarfRight.position.set(5.8, 17.5, -5.0);
  scarfRight.rotation.set(0.45, 0.25, 0.18);
  upperBody.add(scarfLeft, scarfRight);

  // Floating Rotating Astral Resonance Halo behind shoulders!
  const haloRing = new THREE.Group();
  haloRing.position.set(0, 23, -10.5);
  const hTorus = new THREE.Mesh(
    new THREE.TorusGeometry(11.5, 0.75, 4, 6),
    new THREE.MeshBasicMaterial({ color: 0x00f0ff })
  );
  haloRing.add(hTorus);
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    const shard = new THREE.Mesh(new THREE.OctahedronGeometry(2.0, 0), trimMat);
    shard.position.set(Math.cos(a) * 14, Math.sin(a) * 14, 0);
    haloRing.add(shard);
  }
  upperBody.add(haloRing);

  // Sleek Sculpted Hooded Head + Flowing Swept Hood Tail + Glowing Visor
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 25.5, 0.8);
  upperBody.add(headGroup);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(5.8, 12, 10), suitMat);
  skull.scale.set(0.92, 1.06, 1.08);
  skull.castShadow = true;
  addInkOutline(skull, 0.65);
  headGroup.add(skull);

  // Swept pointed drifter hood cowl trailing backwards
  const cowlCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 3.8, 3.2),
    new THREE.Vector3(0, 5.4, -3.5),
    new THREE.Vector3(0, 2.2, -11.5),
  ]);
  const cowl = new THREE.Mesh(new THREE.TubeGeometry(cowlCurve, 10, 4.2, 7, false), cloakMat);
  cowl.scale.set(1.08, 0.88, 1);
  addInkOutline(cowl, 0.6);
  headGroup.add(cowl);

  // Sleek glowing twin-arc eye visor
  const visor = new THREE.Mesh(
    new THREE.CylinderGeometry(5.5, 5.5, 2.1, 12, 1, true, -0.72, 1.44),
    visorMat
  );
  visor.position.set(0, 0.2, 0.9);
  headGroup.add(visor);

  // Counter-Swinging Left Arm (gives real athletic balance & fluidity!)
  const leftArm = new THREE.Group();
  leftArm.position.set(-9.2, 15.5, 0);
  upperBody.add(leftArm);
  const lSleeve = new THREE.Mesh(new THREE.CapsuleGeometry(2.1, 9.5, 5, 8), suitMat);
  lSleeve.position.y = -6;
  addInkOutline(lSleeve, 0.5);
  const lGlow = new THREE.Mesh(new THREE.OctahedronGeometry(2.5, 0), trimMat);
  lGlow.position.y = -12.5;
  leftArm.add(lSleeve, lGlow);

  // Right Weapon Arm + Curved Luminous Phase-Blade (Sleek energy sabre/crescent, NOT a rigid lance!)
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(9.4, 15.5, 1.0);
  upperBody.add(weaponPivot);

  const rArm = new THREE.Mesh(new THREE.CapsuleGeometry(2.1, 9.5, 5, 8), suitMat);
  rArm.rotation.x = Math.PI / 2;
  rArm.position.set(0, -1, 5.5);
  addInkOutline(rArm, 0.5);
  weaponPivot.add(rArm);

  // Curved Energy Crescent Sabre / Phase-Scythe!
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.2, 12, 8), trimMat);
  hilt.rotation.x = Math.PI / 2;
  hilt.position.set(0, -1, 11);
  weaponPivot.add(hilt);

  const bladeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -1, 16),
    new THREE.Vector3(4.5, -0.5, 29),
    new THREE.Vector3(2.0, 0, 44),
    new THREE.Vector3(-4.5, 0.5, 55),
  ]);
  const blade = new THREE.Mesh(new THREE.TubeGeometry(bladeCurve, 14, 1.75, 6, false), bladeMat);
  blade.scale.set(1.35, 0.45, 1);
  addInkOutline(blade, 0.55, 0xffffff);
  weaponPivot.add(blade);

  // Fluid Multi-Layer 3D Sweeping Crescent Slash Arc
  const slashMat = new THREE.MeshBasicMaterial({
    color: 0x00f0ff,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const slashArc = new THREE.Mesh(
    new THREE.RingGeometry(32, 82, 32, 1, -1.35, 2.7),
    slashMat
  );
  slashArc.rotation.x = -Math.PI / 2;
  slashArc.position.y = 28;
  root.add(slashArc);

  const setFrequency = (freq: Frequency) => {
    const isH = freq === 'hyperspace';
    tunicMat.uniforms.uBaseColor.value.set(isH ? 0xf7e6ff : 0xeef5fc);
    tunicMat.uniforms.uRimColor.value.set(isH ? 0xffd24c : 0x8cfffa);
    cloakMat.uniforms.uBaseColor.value.set(isH ? 0xe01682 : 0x0fb8d4);
    cloakMat.uniforms.uRimColor.value.set(isH ? 0xffd24c : 0xc6ff00);
    capeMat.uniforms.uBaseColor.value.set(isH ? 0xff168a : 0x12c9e0);
    capeMat.uniforms.uRimColor.value.set(isH ? 0xffd24c : 0xc6ff00);
    scarfMat.uniforms.uBaseColor.value.set(isH ? 0xffd24c : 0xc6ff00);
    scarfMat.uniforms.uEmissive.value.set(isH ? 0xffd24c : 0xc6ff00);
    trimMat.uniforms.uBaseColor.value.set(isH ? 0xffd24c : 0xc6ff00);
    trimMat.uniforms.uEmissive.value.set(isH ? 0xffd24c : 0xc6ff00);
    visorMat.color.set(isH ? 0xffd24c : 0xc6ff00);
    bladeMat.color.set(isH ? 0xff2a9d : 0x00f0ff);
    (footGlow.material as THREE.MeshBasicMaterial).color.set(isH ? 0xff2a9d : 0x00f0ff);
    (hTorus.material as THREE.MeshBasicMaterial).color.set(isH ? 0xffd24c : 0x00f0ff);
    slashMat.color.set(isH ? 0xff2a9d : 0x00f0ff);
  };

  return {
    root,
    body,
    upperBody,
    headGroup,
    leftHip: leftL.hip,
    leftKnee: leftL.knee,
    rightHip: rightL.hip,
    rightKnee: rightL.knee,
    leftArm,
    weaponPivot,
    capeMesh,
    scarfLeft,
    scarfRight,
    haloRing,
    capeMat,
    scarfMat,
    cloakMat,
    trimMat,
    visorMat,
    bladeMat,
    slashArc,
    slashMat,
    footGlow,
    setFrequency,
  };
}

/**
 * 2. ENEMY & BOSS 3D SCULPTED RIGS
 */
export interface EnemyRig3D {
  root: THREE.Group;
  animate: (time: number, dt: number, speed: number, telegraph: number) => void;
}

export function createEnemyRig3D(
  kind: 'hound' | 'weaver' | 'acolyte' | 'jester' | 'boss',
  freq: Frequency
): EnemyRig3D {
  const root = new THREE.Group();
  const isH = freq === 'hyperspace';
  const primary = isH ? 0xff2a9d : 0x00e5ff;
  const secondary = isH ? 0xffd24c : 0xc6ff00;

  if (kind === 'hound') {
    // 3D Biomechanical Synapse Stalker (quadruped predator!)
    const bodyMat = createHadesMaterial({
      baseColor: isH ? 0x6a28a6 : 0x8ea9c4,
      shadowColor: 0x0d101d,
      rimColor: secondary,
      rimStrength: 0.95,
    });
    const spineMat = createHadesMaterial({
      baseColor: primary,
      shadowColor: 0x0b0b14,
      rimColor: 0xffffff,
      emissiveColor: primary,
      emissiveStrength: 0.45,
    });

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(9.5, 22, 6, 12), bodyMat);
    torso.rotation.x = Math.PI / 2;
    torso.position.y = 18;
    torso.castShadow = true;
    addInkOutline(torso, 0.9);
    root.add(torso);

    // Jagged dorsal spine fins
    for (let i = 0; i < 4; i++) {
      const fin = new THREE.Mesh(new THREE.ConeGeometry(3.2, 11, 4), spineMat);
      fin.position.set(0, 26, -10 + i * 6.8);
      fin.rotation.x = -0.35;
      addInkOutline(fin, 0.5);
      root.add(fin);
    }

    // Angular predator skull & glowing visor eyes
    const skull = new THREE.Mesh(new THREE.ConeGeometry(8.5, 19, 5), bodyMat);
    skull.rotation.x = Math.PI / 2;
    skull.position.set(0, 21, 19);
    addInkOutline(skull, 0.8);
    root.add(skull);

    const eye = new THREE.Mesh(
      new THREE.BoxGeometry(10.5, 2.5, 3.5),
      new THREE.MeshBasicMaterial({ color: secondary })
    );
    eye.position.set(0, 23, 18);
    root.add(eye);

    // 4 articulated legs
    const legs: THREE.Mesh[] = [];
    const offsets: Array<[number, number]> = [
      [-8, 10],
      [8, 10],
      [-8, -10],
      [8, -10],
    ];
    for (const [lx, lz] of offsets) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 1.5, 18, 6), bodyMat);
      leg.position.set(lx, 9, lz);
      addInkOutline(leg, 0.55);
      root.add(leg);
      legs.push(leg);
    }

    return {
      root,
      animate: (time, _dt, speed, telegraph) => {
        const s = speed > 15 ? Math.sin(time * 14) * 0.55 : Math.sin(time * 3) * 0.1;
        legs[0].rotation.x = s;
        legs[3].rotation.x = s;
        legs[1].rotation.x = -s;
        legs[2].rotation.x = -s;
        root.position.y = telegraph > 0.1 ? Math.sin(time * 30) * 2.5 : 0;
      },
    };
  }

  if (kind === 'weaver') {
    // 3D Ocular Seraph (Gyroscopic winged metallic eye construct!)
    const shellMat = createHadesMaterial({
      baseColor: isH ? 0x4b1d78 : 0xdce7f2,
      shadowColor: 0x0d0b1a,
      rimColor: secondary,
      rimStrength: 1.0,
    });
    const goldMat = createHadesMaterial({
      baseColor: secondary,
      shadowColor: 0x3b2408,
      rimColor: 0xffffff,
      emissiveColor: secondary,
      emissiveStrength: 0.3,
    });

    const core = new THREE.Group();
    core.position.y = 32;
    root.add(core);

    const chassis = new THREE.Mesh(new THREE.OctahedronGeometry(14, 0), shellMat);
    chassis.scale.set(1.0, 1.25, 0.9);
    chassis.castShadow = true;
    addInkOutline(chassis, 0.9);
    core.add(chassis);

    const eyeGlobe = new THREE.Mesh(
      new THREE.SphereGeometry(7.2, 14, 14),
      new THREE.MeshBasicMaterial({ color: primary })
    );
    eyeGlobe.position.z = 9.5;
    core.add(eyeGlobe);

    const pupil = new THREE.Mesh(
      new THREE.SphereGeometry(3.5, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0x07060d })
    );
    pupil.position.z = 14.5;
    core.add(pupil);

    const ringA = new THREE.Mesh(new THREE.TorusGeometry(20, 1.2, 8, 28), goldMat);
    const ringB = new THREE.Mesh(new THREE.TorusGeometry(24, 0.95, 8, 28), goldMat);
    core.add(ringA, ringB);

    // Sculpted metallic wings
    const wingGeo = new THREE.ConeGeometry(5.5, 24, 4);
    const leftWing = new THREE.Mesh(wingGeo, createHadesMaterial({
      baseColor: primary,
      shadowColor: 0x0b0b18,
      rimColor: 0xffffff,
      emissiveColor: primary,
      emissiveStrength: 0.28,
    }));
    leftWing.position.set(-18, 2, 0);
    leftWing.rotation.z = 1.25;
    addInkOutline(leftWing, 0.65);

    const rightWing = leftWing.clone();
    rightWing.position.x = 18;
    rightWing.rotation.z = -1.25;
    core.add(leftWing, rightWing);

    return {
      root,
      animate: (time) => {
        core.position.y = 32 + Math.sin(time * 3.8) * 4.5;
        ringA.rotation.x = time * 1.6;
        ringA.rotation.y = time * 1.1;
        ringB.rotation.z = -time * 1.4;
        ringB.rotation.x = Math.PI / 3 + Math.sin(time) * 0.4;
        const flap = Math.sin(time * 6.5) * 0.25;
        leftWing.rotation.z = 1.25 + flap;
        rightWing.rotation.z = -1.25 - flap;
      },
    };
  }

  if (kind === 'acolyte') {
    // 3D Threshold Wraith (Tall cloaked reaper-clinician with horned porcelain mask!)
    const robeMat = createHadesMaterial({
      baseColor: isH ? 0x4f177a : 0x263c59,
      shadowColor: 0x07060e,
      rimColor: primary,
      rimStrength: 0.95,
    });
    const maskMat = createHadesMaterial({
      baseColor: 0xf4f0e8,
      shadowColor: 0x3b425c,
      rimColor: 0xffffff,
      rimStrength: 0.85,
    });

    const robePts = [
      new THREE.Vector2(16, 0),
      new THREE.Vector2(13, 14),
      new THREE.Vector2(9.5, 28),
      new THREE.Vector2(12, 38),
      new THREE.Vector2(6, 42),
    ];
    const robe = new THREE.Mesh(new THREE.LatheGeometry(robePts, 10), robeMat);
    robe.position.y = 4;
    robe.castShadow = true;
    addInkOutline(robe, 0.95);
    root.add(robe);

    const mask = new THREE.Mesh(new THREE.OctahedronGeometry(8.5, 0), maskMat);
    mask.scale.set(0.95, 1.3, 0.85);
    mask.position.y = 51;
    addInkOutline(mask, 0.8);
    root.add(mask);

    // Curved ceremonial mask horns
    for (const dir of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(2.6, 15, 5), maskMat);
      horn.position.set(dir * 6.5, 61, 0);
      horn.rotation.z = -dir * 0.42;
      addInkOutline(horn, 0.55);
      root.add(horn);
    }

    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(11, 2.8, 3),
      new THREE.MeshBasicMaterial({ color: secondary })
    );
    visor.position.set(0, 51, 6.2);
    root.add(visor);

    // Orbiting detached porcelain hands
    const hands = new THREE.Group();
    hands.position.y = 32;
    for (const dir of [-1, 1]) {
      const h = new THREE.Mesh(new THREE.OctahedronGeometry(4.2, 0), maskMat);
      h.position.set(dir * 19, 0, 5);
      addInkOutline(h, 0.55);
      hands.add(h);
    }
    root.add(hands);

    return {
      root,
      animate: (time) => {
        root.position.y = Math.sin(time * 3.2) * 3.5;
        hands.position.y = 32 + Math.cos(time * 4.5) * 3.5;
        hands.rotation.y = Math.sin(time * 2.2) * 0.3;
      },
    };
  }

  if (kind === 'jester') {
    // 3D Machine-Elf Harlequin (Split mask, curved jester horns, diamond astrolabe halo!)
    const jesterGroup = new THREE.Group();
    jesterGroup.position.y = 14;
    root.add(jesterGroup);

    const bodyMat = createHadesMaterial({
      baseColor: 0xff168a,
      shadowColor: 0x260630,
      rimColor: 0xffd24c,
      rimStrength: 1.05,
    });
    const whiteMat = createHadesMaterial({
      baseColor: 0xfbf7ef,
      shadowColor: 0x6c7594,
      rimColor: 0x00f0ff,
      rimStrength: 0.9,
    });
    const darkMat = createHadesMaterial({
      baseColor: 0x1a0836,
      shadowColor: 0x06020d,
      rimColor: 0xffd24c,
      rimStrength: 1.0,
    });

    const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(13, 0), bodyMat);
    diamond.scale.set(0.95, 1.45, 0.85);
    diamond.position.y = 18;
    diamond.castShadow = true;
    addInkOutline(diamond, 0.95);
    jesterGroup.add(diamond);

    // Split two-tone mask head (left ivory, right void-obsidian!)
    const head = new THREE.Group();
    head.position.y = 39;
    jesterGroup.add(head);

    const leftHalf = new THREE.Mesh(
      new THREE.SphereGeometry(8.5, 12, 10, Math.PI / 2, Math.PI),
      whiteMat
    );
    const rightHalf = new THREE.Mesh(
      new THREE.SphereGeometry(8.5, 12, 10, -Math.PI / 2, Math.PI),
      darkMat
    );
    leftHalf.scale.set(1, 1.2, 0.9);
    rightHalf.scale.set(1, 1.2, 0.9);
    head.add(leftHalf, rightHalf);

    // Sweeping curved jester horns with glowing orbs
    for (const dir of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(dir * 5, 6, 0),
        new THREE.Vector3(dir * 14, 15, -2),
        new THREE.Vector3(dir * 20, 22, 3),
      ]);
      const horn = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 10, 2.2, 6, false),
        dir < 0 ? whiteMat : darkMat
      );
      addInkOutline(horn, 0.55);
      head.add(horn);

      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(3.0, 8, 8),
        new THREE.MeshBasicMaterial({ color: dir < 0 ? 0xffd24c : 0x00f0ff })
      );
      orb.position.set(dir * 20, 22, 3);
      head.add(orb);
    }

    // Astrolabe diamond halo behind Machine Elf
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(23, 1.1, 4, 4),
      new THREE.MeshBasicMaterial({ color: 0xffd24c })
    );
    halo.position.set(0, 34, -8);
    jesterGroup.add(halo);

    return {
      root,
      animate: (time) => {
        jesterGroup.position.y = 14 + Math.sin(time * 4.2) * 5.5;
        halo.rotation.z = time * 1.4;
        head.rotation.z = Math.sin(time * 2.5) * 0.14;
      },
    };
  }

  // BOSS: THE DEFAULT MODE — Colossal 3D Floating Temple-Mask Titan!
  const bossGroup = new THREE.Group();
  bossGroup.position.y = 26;
  root.add(bossGroup);

  const stoneMat = createHadesMaterial({
    baseColor: 0xeae4f2,
    shadowColor: 0x161029,
    rimColor: 0xffd24c,
    rimStrength: 1.05,
  });
  const goldMat = createHadesMaterial({
    baseColor: 0xffd24c,
    shadowColor: 0x522a00,
    rimColor: 0xffffff,
    emissiveColor: 0xffd24c,
    emissiveStrength: 0.38,
  });
  const darkFaceMat = createHadesMaterial({
    baseColor: 0x130b24,
    shadowColor: 0x05020a,
    rimColor: 0xff2a9d,
    rimStrength: 1.0,
  });

  // Sculpted monumental obsidian-and-alabaster titan mask core
  const titan = new THREE.Mesh(new THREE.CylinderGeometry(28, 18, 66, 6), stoneMat);
  titan.position.y = 42;
  titan.scale.set(1.05, 1.0, 0.78);
  titan.castShadow = true;
  addInkOutline(titan, 1.4);
  bossGroup.add(titan);

  const faceplate = new THREE.Mesh(new THREE.CylinderGeometry(22, 14, 44, 6), darkFaceMat);
  faceplate.position.set(0, 42, 8);
  faceplate.scale.set(0.95, 1.0, 0.68);
  bossGroup.add(faceplate);

  // Crown spire
  const crown = new THREE.Mesh(new THREE.ConeGeometry(12, 26, 4), goldMat);
  crown.position.set(0, 84, 0);
  addInkOutline(crown, 0.9);
  bossGroup.add(crown);

  // Three piercing glowing optical lenses
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff });
  const leftEye = new THREE.Mesh(new THREE.BoxGeometry(11, 4.2, 4), eyeMat);
  leftEye.position.set(-10, 46, 20);
  leftEye.rotation.z = -0.18;
  const rightEye = new THREE.Mesh(new THREE.BoxGeometry(11, 4.2, 4), eyeMat);
  rightEye.position.set(10, 46, 20);
  rightEye.rotation.z = 0.18;
  const thirdEye = new THREE.Mesh(
    new THREE.OctahedronGeometry(5.2, 0),
    new THREE.MeshBasicMaterial({ color: 0xffd24c })
  );
  thirdEye.position.set(0, 58, 21);
  bossGroup.add(leftEye, rightEye, thirdEye);

  // Twin detached floating stone-armor wing monoliths
  const wings: THREE.Mesh[] = [];
  for (const dir of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.OctahedronGeometry(22, 0), stoneMat);
    w.scale.set(0.55, 1.85, 0.7);
    w.position.set(dir * 48, 44, -4);
    w.rotation.z = dir * 0.22;
    w.castShadow = true;
    addInkOutline(w, 1.1);
    bossGroup.add(w);
    wings.push(w);
  }

  // Counter-rotating concentric sacred-geometry astrolabe rings
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(62, 1.8, 6, 6), goldMat);
  ring1.position.set(0, 44, -14);
  const ring2 = new THREE.Mesh(
    new THREE.TorusGeometry(74, 1.4, 6, 8),
    new THREE.MeshBasicMaterial({ color: 0xff2a9d })
  );
  ring2.position.set(0, 44, -18);
  bossGroup.add(ring1, ring2);

  return {
    root,
    animate: (time, _dt, _spd, telegraph) => {
      bossGroup.position.y = 26 + Math.sin(time * 2.2) * 7;
      ring1.rotation.z = time * 0.7;
      ring2.rotation.z = -time * 0.55;
      const flare = telegraph * 16;
      wings[0].position.x = -48 - flare;
      wings[1].position.x = 48 + flare;
      wings[0].position.y = 44 + Math.sin(time * 3.1) * 5;
      wings[1].position.y = 44 + Math.cos(time * 3.1) * 5;
    },
  };
}

/**
 * 3. 3D ARCHITECTURAL PROPS: SPECIMEN COLUMN & PRISM OBELISK
 */
export function createSpecimenColumn3D(freq: Frequency): THREE.Group {
  const g = new THREE.Group();
  const isH = freq === 'hyperspace';
  const stoneMat = createHadesMaterial({
    baseColor: isH ? 0x3b1866 : 0xb8cadb,
    shadowColor: isH ? 0x100520 : 0x1c293d,
    rimColor: isH ? 0xffd24c : 0xffffff,
    rimStrength: 0.85,
  });
  const capMat = createHadesMaterial({
    baseColor: isH ? 0xffd24c : 0xc6ff00,
    shadowColor: 0x2a240e,
    rimColor: 0xffffff,
    emissiveColor: isH ? 0xffd24c : 0xc6ff00,
    emissiveStrength: 0.25,
  });

  // Base plinth
  const base = new THREE.Mesh(new THREE.CylinderGeometry(24, 28, 12, 8), stoneMat);
  base.position.y = 6;
  base.castShadow = true;
  addInkOutline(base, 0.9);
  g.add(base);

  // Glowing Specimen Fluid Core
  const core = new THREE.Mesh(
    new THREE.CylinderGeometry(13, 13, 56, 12),
    new THREE.MeshBasicMaterial({ color: isH ? 0xff2a9d : 0x00f0ff })
  );
  core.position.y = 38;
  g.add(core);

  // 4 Carved Structural Corner Buttresses framing the glass specimen cylinder
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(8, 60, 8), stoneMat);
    rib.position.set(Math.cos(a) * 16, 40, Math.sin(a) * 16);
    rib.castShadow = true;
    addInkOutline(rib, 0.65);
    g.add(rib);
  }

  // Top beveled capital
  const top = new THREE.Mesh(new THREE.CylinderGeometry(26, 22, 12, 8), capMat);
  top.position.y = 74;
  top.castShadow = true;
  addInkOutline(top, 0.9);
  g.add(top);

  return g;
}

export function createPrismObelisk3D(freq: Frequency): {
  group: THREE.Group;
  crystal: THREE.Mesh;
  ring: THREE.Mesh;
} {
  const group = new THREE.Group();
  const isH = freq === 'hyperspace';

  // Pedestal base
  const ped = new THREE.Mesh(
    new THREE.CylinderGeometry(20, 26, 10, 8),
    createHadesMaterial({
      baseColor: isH ? 0x2d0c52 : 0x202b3d,
      shadowColor: 0x07060d,
      rimColor: isH ? 0xffd24c : 0x00f0ff,
      rimStrength: 0.9,
    })
  );
  ped.position.y = 5;
  addInkOutline(ped, 0.8);
  group.add(ped);

  // Floating Faceted Multi-Colored Crystal Prism
  const crystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(22, 0),
    createHadesMaterial({
      baseColor: 0x54f9ff,
      shadowColor: 0xff168a,
      rimColor: 0xffd24c,
      emissiveColor: 0x00f0ff,
      emissiveStrength: 0.42,
      rimStrength: 1.2,
    })
  );
  crystal.scale.set(0.85, 1.65, 0.85);
  crystal.position.y = 48;
  crystal.castShadow = true;
  addInkOutline(crystal, 0.9, 0xffffff);
  group.add(crystal);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(28, 1.3, 6, 24),
    new THREE.MeshBasicMaterial({ color: isH ? 0xffd24c : 0x00f0ff })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 48;
  group.add(ring);

  return { group, crystal, ring };
}
