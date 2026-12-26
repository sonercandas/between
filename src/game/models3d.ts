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
 * Procedural 1024x1024 Painted Flagstone Floor Texture (Lucid Moonlit Alabaster vs. Hyperspace Velvet-Gold)
 * Features deep beveled flagstones, hairline cracks, corner obsidian/brass rivets,
 * recessed luminous circuit conduits / geometric filigree, and painterly gouache shading.
 */
export function createPaintedFloorTexture(freq: Frequency): THREE.CanvasTexture {
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const isLucid = freq === 'lucid';

  const hash = (n: number): number => {
    const v = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return v - Math.floor(v);
  };

  // Deep recessed mortar bed
  ctx.fillStyle = isLucid ? '#243548' : '#110621';
  ctx.fillRect(0, 0, size, size);

  const cols = 4;
  const step = size / cols;

  // 1. Beveled sculpted flagstones with directional painterly shading
  for (let gx = 0; gx < cols; gx++) {
    for (let gy = 0; gy < cols; gy++) {
      const seed = gx * 17.3 + gy * 31.7;
      const frac = hash(seed);
      const frac2 = hash(seed + 9.4);
      const x = gx * step;
      const y = gy * step;
      const pad = 6;
      const tw = step - pad * 2;
      const th = step - pad * 2;
      const tx = x + pad;
      const ty = y + pad;

      // Drop-shadow mortar recess
      ctx.fillStyle = 'rgba(4, 3, 10, 0.72)';
      ctx.fillRect(tx - 2, ty - 2, tw + 5, th + 5);

      // Directional painterly stone gradient (top-left warm/lit -> bottom-right cool/shaded)
      const grad = ctx.createLinearGradient(tx, ty, tx + tw, ty + th);
      if (isLucid) {
        const lum = Math.round(154 + frac * 30);
        const shift = Math.round((frac2 - 0.5) * 12);
        grad.addColorStop(0, `rgb(${lum + 10 + shift}, ${lum + 22 + shift}, ${lum + 34})`);
        grad.addColorStop(0.55, `rgb(${lum - 4 + shift}, ${lum + 10 + shift}, ${lum + 24})`);
        grad.addColorStop(1, `rgb(${lum - 24}, ${lum - 10}, ${lum + 6})`);
      } else {
        const r = Math.round(38 + frac * 22);
        const g = Math.round(14 + frac * 14);
        const b = Math.round(70 + frac * 32);
        grad.addColorStop(0, `rgb(${r + 16}, ${g + 8}, ${b + 20})`);
        grad.addColorStop(0.55, `rgb(${r}, ${g}, ${b})`);
        grad.addColorStop(1, `rgb(${Math.max(12, r - 18)}, ${Math.max(6, g - 8)}, ${Math.max(24, b - 24)})`);
      }
      ctx.fillStyle = grad;
      ctx.fillRect(tx, ty, tw, th);

      // Inner chamfered bevel plate
      const inset = 14;
      ctx.strokeStyle = isLucid ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255, 210, 76, 0.11)';
      ctx.lineWidth = 2;
      ctx.strokeRect(tx + inset, ty + inset, tw - inset * 2, th - inset * 2);

      // Sunlit top-left crisp highlight bevel
      ctx.strokeStyle = isLucid ? 'rgba(255, 255, 255, 0.44)' : 'rgba(255, 210, 76, 0.30)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(tx + 2, ty + th - 2);
      ctx.lineTo(tx + 2, ty + 2);
      ctx.lineTo(tx + tw - 2, ty + 2);
      ctx.stroke();

      // Deep bottom-right bevel shadow
      ctx.strokeStyle = isLucid ? 'rgba(8, 16, 30, 0.56)' : 'rgba(5, 1, 12, 0.75)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(tx + tw - 1, ty + 2);
      ctx.lineTo(tx + tw - 1, ty + th - 1);
      ctx.lineTo(tx + 2, ty + th - 1);
      ctx.stroke();

      // 2. Hairline stone cracks with subtle lit edge
      if (frac > 0.24) {
        const startCorner = Math.floor(frac2 * 4);
        let cx = tx + (startCorner % 2 === 0 ? 22 + frac * 40 : tw - 22 - frac * 40);
        let cy = ty + (startCorner < 2 ? 12 : th - 12);
        const dirX = startCorner % 2 === 0 ? 1 : -1;
        const dirY = startCorner < 2 ? 1 : -1;

        const pts: Array<[number, number]> = [[cx, cy]];
        const segs = 4 + Math.floor(frac * 3);
        for (let s = 0; s < segs; s++) {
          cx += dirX * (12 + hash(seed + s * 3.1) * 24);
          cy += dirY * (8 + hash(seed + s * 7.3) * 22);
          pts.push([cx, cy]);
        }

        // Lit micro-ridge along crack
        ctx.strokeStyle = isLucid ? 'rgba(255, 255, 255, 0.24)' : 'rgba(255, 210, 76, 0.14)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(pts[0][0] + 1.5, pts[0][1] + 1.5);
        for (let s = 1; s < pts.length; s++) {
          ctx.lineTo(pts[s][0] + 1.5, pts[s][1] + 1.5);
        }
        ctx.stroke();

        // Dark hairline fissure
        ctx.strokeStyle = isLucid ? 'rgba(10, 18, 32, 0.58)' : 'rgba(6, 2, 14, 0.78)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let s = 1; s < pts.length; s++) {
          ctx.lineTo(pts[s][0], pts[s][1]);
        }
        ctx.stroke();

        // Small offshoot branch crack
        if (pts.length >= 3) {
          const bx = pts[2][0];
          const by = pts[2][1];
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(bx + dirX * 16, by - dirY * 10);
          ctx.lineTo(bx + dirX * 26, by - dirY * 14);
          ctx.stroke();
        }
      }

      // 3. Corner Obsidian / Brass Rivets
      const rOff = 19;
      const rivets: Array<[number, number]> = [
        [tx + rOff, ty + rOff],
        [tx + tw - rOff, ty + rOff],
        [tx + rOff, ty + th - rOff],
        [tx + tw - rOff, ty + th - rOff],
      ];
      for (const [rx, ry] of rivets) {
        // Dark obsidian socket
        ctx.fillStyle = '#07060e';
        ctx.beginPath();
        ctx.arc(rx, ry, 5.2, 0, Math.PI * 2);
        ctx.fill();

        // Rivet head (brushed steel/obsidian in Lucid, burnished brass/gold in Hyperspace)
        ctx.fillStyle = isLucid ? '#2e4158' : '#b8821c';
        ctx.beginPath();
        ctx.arc(rx, ry, 3.6, 0, Math.PI * 2);
        ctx.fill();

        // Specular highlight dot
        ctx.fillStyle = isLucid ? 'rgba(180, 240, 255, 0.72)' : 'rgba(255, 232, 130, 0.88)';
        ctx.beginPath();
        ctx.arc(rx - 1.1, ry - 1.1, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // 4. Subtle gouache brushwork & mineral grain across entire 1024x1024 canvas
  for (let i = 0; i < 2400; i++) {
    const x = (i * 193 + (i % 19) * 37) % size;
    const y = (i * 117 + (i % 23) * 29) % size;
    const w = 5 + (i % 14);
    const h = 2 + (i % 5);
    ctx.fillStyle = isLucid
      ? i % 3 === 0
        ? 'rgba(255, 255, 255, 0.055)'
        : i % 5 === 0
        ? 'rgba(0, 229, 255, 0.035)'
        : 'rgba(10, 22, 40, 0.055)'
      : i % 3 === 0
      ? 'rgba(255, 42, 157, 0.065)'
      : i % 5 === 0
      ? 'rgba(255, 210, 76, 0.045)'
      : 'rgba(5, 1, 14, 0.11)';
    ctx.fillRect(x, y, w, h);
  }

  // 5. Recessed Glowing Clinical Circuit Channels (Lucid) vs. Magenta-Gold Geometric Filigree (Hyperspace)
  const drawConduitPath = (
    points: Array<[number, number]>,
    coreColor: string,
    glowColor: string,
    coreWidth = 2.4,
    closed = false
  ) => {
    const trace = () => {
      ctx.beginPath();
      ctx.moveTo(points[0][0], points[0][1]);
      for (let i = 1; i < points.length; i++) {
        ctx.lineTo(points[i][0], points[i][1]);
      }
      if (closed) ctx.closePath();
    };

    // Outer trench recess
    ctx.strokeStyle = isLucid ? 'rgba(6, 18, 30, 0.78)' : 'rgba(8, 2, 18, 0.86)';
    ctx.lineWidth = coreWidth + 5;
    ctx.lineJoin = 'miter';
    trace();
    ctx.stroke();

    // Soft glowing bloom
    ctx.strokeStyle = glowColor;
    ctx.lineWidth = coreWidth + 2.5;
    trace();
    ctx.stroke();

    // Crisp luminous inner filament
    ctx.strokeStyle = coreColor;
    ctx.lineWidth = coreWidth;
    trace();
    ctx.stroke();
  };

  const drawNode = (nx: number, ny: number, radius: number, coreCol: string, ringCol: string) => {
    ctx.fillStyle = isLucid ? '#07131e' : '#0b0316';
    ctx.beginPath();
    ctx.arc(nx, ny, radius + 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = ringCol;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(nx, ny, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = coreCol;
    ctx.beginPath();
    ctx.arc(nx, ny, radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
  };

  if (isLucid) {
    const cyan = 'rgba(0, 240, 255, 0.75)';
    const teal = 'rgba(16, 224, 192, 0.65)';
    const cyanGlow = 'rgba(0, 229, 255, 0.22)';

    // Seamless edge-wrapping clinical bus channels along tile quarter-lines
    drawConduitPath(
      [
        [36, 36],
        [size - 36, 36],
        [size - 36, size - 36],
        [36, size - 36],
      ],
      cyan,
      cyanGlow,
      2.4,
      true
    );

    // Chamfered internal cross-traces connecting tile edges seamlessly
    drawConduitPath(
      [
        [0, step * 2],
        [step - 42, step * 2],
        [step, step * 2 - 42],
        [step * 3, step * 2 - 42],
        [step * 3 + 42, step * 2],
        [size, step * 2],
      ],
      teal,
      cyanGlow,
      2.0
    );
    drawConduitPath(
      [
        [step * 2, 0],
        [step * 2, step - 42],
        [step * 2 + 42, step],
        [step * 2 + 42, step * 3],
        [step * 2, step * 3 + 42],
        [step * 2, size],
      ],
      teal,
      cyanGlow,
      2.0
    );

    // Central clinical relay ring
    ctx.strokeStyle = 'rgba(6, 18, 30, 0.78)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 68, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = cyan;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 68, 0, Math.PI * 2);
    ctx.stroke();

    // Circuit junction terminals
    for (const [nx, ny] of [
      [36, 36],
      [size - 36, 36],
      [36, size - 36],
      [size - 36, size - 36],
      [step, step * 2 - 42],
      [step * 3, step * 2 - 42],
      [step * 2 + 42, step],
      [step * 2 + 42, step * 3],
    ] as Array<[number, number]>) {
      drawNode(nx, ny, 7, '#c6ff00', '#00f0ff');
    }
  } else {
    const gold = 'rgba(255, 210, 76, 0.8)';
    const magenta = 'rgba(255, 42, 157, 0.72)';
    const hyperGlow = 'rgba(255, 42, 157, 0.25)';
    const goldGlow = 'rgba(255, 210, 76, 0.22)';

    // Outer double sacred-geometry gold & magenta border frame
    drawConduitPath(
      [
        [32, 32],
        [size - 32, 32],
        [size - 32, size - 32],
        [32, size - 32],
      ],
      gold,
      goldGlow,
      2.6,
      true
    );
    drawConduitPath(
      [
        [52, 52],
        [size - 52, 52],
        [size - 52, size - 52],
        [52, size - 52],
      ],
      magenta,
      hyperGlow,
      1.8,
      true
    );

    // Center diamond & rotated square sacred filigree
    const mid = size / 2;
    const dR = 175;
    drawConduitPath(
      [
        [mid, mid - dR],
        [mid + dR, mid],
        [mid, mid + dR],
        [mid - dR, mid],
      ],
      gold,
      goldGlow,
      2.2,
      true
    );
    const sR = 124;
    drawConduitPath(
      [
        [mid - sR, mid - sR],
        [mid + sR, mid - sR],
        [mid + sR, mid + sR],
        [mid - sR, mid + sR],
      ],
      magenta,
      hyperGlow,
      2.0,
      true
    );

    // Seamless cross conduits connecting across tile edges
    drawConduitPath(
      [
        [0, mid],
        [mid - dR, mid],
      ],
      gold,
      goldGlow,
      2.0
    );
    drawConduitPath(
      [
        [mid + dR, mid],
        [size, mid],
      ],
      gold,
      goldGlow,
      2.0
    );
    drawConduitPath(
      [
        [mid, 0],
        [mid, mid - dR],
      ],
      gold,
      goldGlow,
      2.0
    );
    drawConduitPath(
      [
        [mid, mid + dR],
        [mid, size],
      ],
      gold,
      goldGlow,
      2.0
    );

    for (const [nx, ny] of [
      [32, 32],
      [size - 32, 32],
      [32, size - 32],
      [size - 32, size - 32],
      [mid, mid - dR],
      [mid + dR, mid],
      [mid, mid + dR],
      [mid - dR, mid],
    ] as Array<[number, number]>) {
      drawNode(nx, ny, 8, '#ffd24c', '#ff2a9d');
    }
  }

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
export type HeroWeaponKind = 'blade' | 'daggers' | 'scythe';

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
  setWeapon: (weapon: HeroWeaponKind) => void;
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

  // Counter-Swinging Left Arm (gives real athletic balance & fluidity + offhand karambit socket!)
  const leftArm = new THREE.Group();
  leftArm.position.set(-9.2, 15.5, 0);
  upperBody.add(leftArm);
  const lSleeve = new THREE.Mesh(new THREE.CapsuleGeometry(2.1, 9.5, 5, 8), suitMat);
  lSleeve.position.y = -6;
  addInkOutline(lSleeve, 0.5);
  const lGlow = new THREE.Mesh(new THREE.OctahedronGeometry(2.5, 0), trimMat);
  lGlow.position.y = -12.5;
  leftArm.add(lSleeve, lGlow);

  // Right Weapon Arm + Multi-Weapon Groups ('blade' | 'daggers' | 'scythe')
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(9.4, 15.5, 1.0);
  upperBody.add(weaponPivot);

  const rArm = new THREE.Mesh(new THREE.CapsuleGeometry(2.1, 9.5, 5, 8), suitMat);
  rArm.rotation.x = Math.PI / 2;
  rArm.position.set(0, -1, 5.5);
  addInkOutline(rArm, 0.5);
  weaponPivot.add(rArm);

  // --- Weapon 1: 'blade' -> TUNING ROD (Long Resonant Crystal Lance with twin tuning prongs!) ---
  const bladeGroup = new THREE.Group();
  const rodShaft = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, 58, 8), suitMat);
  rodShaft.rotation.x = Math.PI / 2;
  rodShaft.position.set(0, -1, 30);
  addInkOutline(rodShaft, 0.45);
  bladeGroup.add(rodShaft);

  const rodCore = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 14, 8), trimMat);
  rodCore.rotation.x = Math.PI / 2;
  rodCore.position.set(0, -1, 44);
  bladeGroup.add(rodCore);

  // Twin parallel tuning-fork resonance prongs at the tip!
  for (const sx of [-3.2, 3.2]) {
    const prong = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, 22), bladeMat);
    prong.position.set(sx, -1, 62);
    addInkOutline(prong, 0.45, 0xffffff);
    bladeGroup.add(prong);
  }
  const tipOrb = new THREE.Mesh(new THREE.OctahedronGeometry(2.6, 0), bladeMat);
  tipOrb.position.set(0, -1, 66);
  bladeGroup.add(tipOrb);
  weaponPivot.add(bladeGroup);

  // --- Weapon 2: 'daggers' -> ASTRAL PENDULUM (Floating Sacred-Geometry Mandala Ring + Crystal Censer!) ---
  const daggersMainGroup = new THREE.Group();
  const pendHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.0, 14, 8), suitMat);
  pendHandle.rotation.x = Math.PI / 2;
  pendHandle.position.set(0, -1, 12);
  addInkOutline(pendHandle, 0.35);
  daggersMainGroup.add(pendHandle);

  const pendOuterRing = new THREE.Mesh(new THREE.TorusGeometry(8.5, 1.05, 8, 20), trimMat);
  pendOuterRing.position.set(0, -1, 29);
  addInkOutline(pendOuterRing, 0.4);
  daggersMainGroup.add(pendOuterRing);

  const pendInnerRing = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.7, 6, 16), bladeMat);
  pendInnerRing.rotation.x = Math.PI / 3;
  pendInnerRing.position.set(0, -1, 29);
  daggersMainGroup.add(pendInnerRing);

  const pendCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(3.4, 0), bladeMat);
  pendCrystal.position.set(0, -1, 29);
  addInkOutline(pendCrystal, 0.45, 0xffffff);
  daggersMainGroup.add(pendCrystal);

  daggersMainGroup.visible = false;
  weaponPivot.add(daggersMainGroup);

  const daggersOffhandGroup = new THREE.Group();
  const offRing = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.65, 6, 16), bladeMat);
  offRing.position.set(0, -12.5, 2.5);
  daggersOffhandGroup.add(offRing);
  daggersOffhandGroup.visible = false;
  leftArm.add(daggersOffhandGroup);

  // --- Weapon 3: 'scythe' (Long Obsidian Shaft + Sweeping Oversized Crescent Plasma Scythe Blade!) ---
  const scytheGroup = new THREE.Group();

  // Long obsidian reaper shaft extending fore & aft of hand
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, 58, 8), suitMat);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.set(0, -1, 20);
  addInkOutline(shaft, 0.55);
  scytheGroup.add(shaft);

  // Gold/lime ferrules & crescent collar mount
  const pommelSpike = new THREE.Mesh(new THREE.ConeGeometry(2.0, 6.5, 5), trimMat);
  pommelSpike.rotation.x = -Math.PI / 2;
  pommelSpike.position.set(0, -1, -11.5);
  scytheGroup.add(pommelSpike);

  const headMount = new THREE.Mesh(new THREE.OctahedronGeometry(3.4, 0), trimMat);
  headMount.scale.set(1.2, 0.85, 1.5);
  headMount.position.set(0, -1, 47.5);
  addInkOutline(headMount, 0.45);
  scytheGroup.add(headMount);

  // Sweeping oversized crescent plasma scythe blade
  const scytheOuterCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(3.5, -0.8, 49),
    new THREE.Vector3(-12, -0.4, 52),
    new THREE.Vector3(-28, 0, 44),
    new THREE.Vector3(-39, 0.4, 28),
    new THREE.Vector3(-42, 0.8, 13),
  ]);
  const scytheBlade = new THREE.Mesh(
    new THREE.TubeGeometry(scytheOuterCurve, 20, 2.6, 6, false),
    bladeMat
  );
  scytheBlade.scale.set(1.0, 0.36, 1.0);
  addInkOutline(scytheBlade, 0.65, 0xffffff);
  scytheGroup.add(scytheBlade);

  // Secondary inner plasma bevel crescent + trailing edge spike
  const scytheInnerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-4, -0.7, 46),
    new THREE.Vector3(-17, -0.3, 46),
    new THREE.Vector3(-29, 0.1, 36),
    new THREE.Vector3(-35, 0.4, 22),
  ]);
  const scytheInner = new THREE.Mesh(
    new THREE.TubeGeometry(scytheInnerCurve, 14, 1.25, 5, false),
    trimMat
  );
  scytheInner.scale.set(1.0, 0.4, 1.0);
  scytheGroup.add(scytheInner);

  const dorsalSpike = new THREE.Mesh(new THREE.ConeGeometry(2.2, 11, 4), bladeMat);
  dorsalSpike.rotation.z = -Math.PI / 2;
  dorsalSpike.position.set(6.5, -0.8, 48.5);
  addInkOutline(dorsalSpike, 0.45, 0xffffff);
  scytheGroup.add(dorsalSpike);

  scytheGroup.visible = false;
  weaponPivot.add(scytheGroup);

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

  const setWeapon = (weapon: HeroWeaponKind) => {
    bladeGroup.visible = weapon === 'blade';
    daggersMainGroup.visible = weapon === 'daggers';
    daggersOffhandGroup.visible = weapon === 'daggers';
    lGlow.visible = weapon !== 'daggers';
    scytheGroup.visible = weapon === 'scythe';
  };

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
    suitMat.uniforms.uRimColor.value.set(isH ? 0xff2a9d : 0x00f0ff);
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
    setWeapon,
  };
}

/**
 * 2. ENEMY & BOSS 3D SCULPTED RIGS
 */
export type EnemyKind =
  | 'hound'
  | 'weaver'
  | 'acolyte'
  | 'jester'
  | 'sentinel'
  | 'mortar'
  | 'stalker'
  | 'boss';

export interface EnemyRig3D {
  root: THREE.Group;
  animate: (time: number, dt: number, speed: number, telegraph: number) => void;
  setArmor: (ratio: number) => void;
}

export function createEnemyRig3D(kind: EnemyKind, freq: Frequency, isMiniboss = false): EnemyRig3D {
  const root = new THREE.Group();
  const isH = freq === 'hyperspace';
  const primary = isH ? 0xff2a9d : 0x00e5ff;
  const secondary = isH ? 0xffd24c : 0xc6ff00;

  // Shimmering translucent hexagonal golden Aegis barrier ring (shared across all archetypes!)
  const armorRadius = kind === 'boss' ? 68 : kind === 'mortar' ? 30 : 24;
  const armorHeight = kind === 'boss' ? 76 : 42;
  const armorGroup = new THREE.Group();
  armorGroup.position.y = kind === 'boss' ? 42 : 22;

  const aegisWallMat = new THREE.MeshBasicMaterial({
    color: 0xffd24c,
    transparent: true,
    opacity: 0.2,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const aegisWall = new THREE.Mesh(
    new THREE.CylinderGeometry(armorRadius, armorRadius * 1.05, armorHeight, 6, 1, true),
    aegisWallMat
  );
  armorGroup.add(aegisWall);

  const aegisRingMat = new THREE.MeshBasicMaterial({
    color: 0xffe478,
    transparent: true,
    opacity: 0.8,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const aegisTopRing = new THREE.Mesh(
    new THREE.TorusGeometry(armorRadius, 1.35, 4, 6),
    aegisRingMat
  );
  aegisTopRing.rotation.x = Math.PI / 2;
  aegisTopRing.position.y = armorHeight * 0.45;
  const aegisBotRing = new THREE.Mesh(
    new THREE.TorusGeometry(armorRadius * 1.04, 1.15, 4, 6),
    aegisRingMat
  );
  aegisBotRing.rotation.x = Math.PI / 2;
  aegisBotRing.position.y = -armorHeight * 0.45;
  armorGroup.add(aegisTopRing, aegisBotRing);

  const aegisNodeMat = new THREE.MeshBasicMaterial({
    color: 0xffd24c,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const node = new THREE.Mesh(new THREE.OctahedronGeometry(2.4, 0), aegisNodeMat);
    node.scale.set(0.8, 1.6, 0.8);
    node.position.set(Math.cos(a) * armorRadius, 0, Math.sin(a) * armorRadius);
    armorGroup.add(node);
  }

  armorGroup.visible = false;
  root.add(armorGroup);

  let armorRatio = 0;
  const setArmor = (ratio: number) => {
    armorRatio = Number.isFinite(ratio) ? Math.max(0, Math.min(1, ratio)) : 0;
    if (armorRatio <= 0) {
      armorGroup.visible = false;
    } else {
      armorGroup.visible = true;
      aegisWallMat.opacity = 0.08 + armorRatio * 0.2;
      aegisRingMat.opacity = 0.4 + armorRatio * 0.48;
      aegisNodeMat.opacity = 0.45 + armorRatio * 0.5;
    }
  };

  const wrapRig = (
    animateInner: (time: number, dt: number, speed: number, telegraph: number) => void
  ): EnemyRig3D => ({
    root,
    setArmor,
    animate: (time, dt, speed, telegraph) => {
      animateInner(time, dt, speed, telegraph);
      if (armorGroup.visible) {
        armorGroup.rotation.y = time * 1.15;
        const pulse = 1 + Math.sin(time * 7.5) * 0.04;
        armorGroup.scale.set(pulse, 1, pulse);
        aegisWallMat.opacity =
          (0.08 + armorRatio * 0.2) * (0.82 + 0.18 * Math.sin(time * 9.0));
      }
    },
  });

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

    return wrapRig((time, _dt, speed, telegraph) => {
      const s = speed > 15 ? Math.sin(time * 14) * 0.55 : Math.sin(time * 3) * 0.1;
      legs[0].rotation.x = s;
      legs[3].rotation.x = s;
      legs[1].rotation.x = -s;
      legs[2].rotation.x = -s;
      root.position.y = telegraph > 0.1 ? Math.sin(time * 30) * 2.5 : 0;
    });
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
    const leftWing = new THREE.Mesh(
      wingGeo,
      createHadesMaterial({
        baseColor: primary,
        shadowColor: 0x0b0b18,
        rimColor: 0xffffff,
        emissiveColor: primary,
        emissiveStrength: 0.28,
      })
    );
    leftWing.position.set(-18, 2, 0);
    leftWing.rotation.z = 1.25;
    addInkOutline(leftWing, 0.65);

    const rightWing = leftWing.clone();
    rightWing.position.x = 18;
    rightWing.rotation.z = -1.25;
    core.add(leftWing, rightWing);

    return wrapRig((time) => {
      core.position.y = 32 + Math.sin(time * 3.8) * 4.5;
      ringA.rotation.x = time * 1.6;
      ringA.rotation.y = time * 1.1;
      ringB.rotation.z = -time * 1.4;
      ringB.rotation.x = Math.PI / 3 + Math.sin(time) * 0.4;
      const flap = Math.sin(time * 6.5) * 0.25;
      leftWing.rotation.z = 1.25 + flap;
      rightWing.rotation.z = -1.25 - flap;
    });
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

    return wrapRig((time) => {
      root.position.y = Math.sin(time * 3.2) * 3.5;
      hands.position.y = 32 + Math.cos(time * 4.5) * 3.5;
      hands.rotation.y = Math.sin(time * 2.2) * 0.3;
    });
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

    return wrapRig((time) => {
      jesterGroup.position.y = 14 + Math.sin(time * 4.2) * 5.5;
      halo.rotation.z = time * 1.4;
      head.rotation.z = Math.sin(time * 2.5) * 0.14;
    });
  }

  if (kind === 'sentinel') {
    // 3D Optical Laser Sentinel (Floating faceted crystal core + 2 counter-rotating obsidian/gold gimbal rings + expanding iris!)
    const sentinelGroup = new THREE.Group();
    sentinelGroup.position.y = 34;
    root.add(sentinelGroup);

    const obsidianMat = createHadesMaterial({
      baseColor: 0x151126,
      shadowColor: 0x05030b,
      rimColor: secondary,
      rimStrength: 1.0,
    });
    const goldMat = createHadesMaterial({
      baseColor: 0xffd24c,
      shadowColor: 0x4e2900,
      rimColor: 0xffffff,
      emissiveColor: 0xffd24c,
      emissiveStrength: 0.36,
    });
    const crystalMat = createHadesMaterial({
      baseColor: isH ? 0xff2a9d : 0x00f0ff,
      shadowColor: isH ? 0x3b0635 : 0x07263d,
      rimColor: 0xffffff,
      emissiveColor: primary,
      emissiveStrength: 0.42,
      rimStrength: 1.15,
    });

    // Faceted crystal core
    const crystalCore = new THREE.Mesh(new THREE.OctahedronGeometry(13.5, 0), crystalMat);
    crystalCore.scale.set(0.92, 1.38, 0.92);
    crystalCore.castShadow = true;
    addInkOutline(crystalCore, 0.9, 0x07060d);
    sentinelGroup.add(crystalCore);

    // 4 floating peripheral crystal pylons around core
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      const pylon = new THREE.Mesh(new THREE.OctahedronGeometry(3.4, 0), obsidianMat);
      pylon.scale.set(0.75, 1.7, 0.75);
      pylon.position.set(Math.cos(a) * 14, 0, Math.sin(a) * 14);
      addInkOutline(pylon, 0.45);
      sentinelGroup.add(pylon);
    }

    // 2 counter-rotating obsidian & gold gimbal rings
    const gimbalOuter = new THREE.Group();
    const gRing1 = new THREE.Mesh(new THREE.TorusGeometry(23, 1.75, 6, 18), obsidianMat);
    addInkOutline(gRing1, 0.55);
    gimbalOuter.add(gRing1);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(3.6, 4.8, 3.6), goldMat);
      bracket.position.set(Math.cos(a) * 23, Math.sin(a) * 23, 0);
      gimbalOuter.add(bracket);
    }
    sentinelGroup.add(gimbalOuter);

    const gimbalInner = new THREE.Group();
    const gRing2 = new THREE.Mesh(new THREE.TorusGeometry(18.5, 1.25, 6, 16), goldMat);
    addInkOutline(gRing2, 0.45);
    gimbalInner.add(gRing2);
    sentinelGroup.add(gimbalInner);

    // Glowing central iris eye facing forward (+Z) that expands on telegraph
    const irisSocket = new THREE.Mesh(
      new THREE.TorusGeometry(6.8, 1.35, 6, 16),
      obsidianMat
    );
    irisSocket.position.set(0, 0, 10.5);
    addInkOutline(irisSocket, 0.45);
    sentinelGroup.add(irisSocket);

    const irisGroup = new THREE.Group();
    irisGroup.position.set(0, 0, 11.4);
    const irisGlow = new THREE.Mesh(
      new THREE.SphereGeometry(5.6, 12, 12),
      new THREE.MeshBasicMaterial({ color: primary })
    );
    irisGlow.scale.set(1, 1, 0.42);
    const irisPupil = new THREE.Mesh(
      new THREE.SphereGeometry(2.6, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    irisPupil.position.z = 1.6;
    irisGroup.add(irisGlow, irisPupil);
    sentinelGroup.add(irisGroup);

    return wrapRig((time, _dt, _speed, telegraph) => {
      sentinelGroup.position.y = 34 + Math.sin(time * 3.4) * 4.5;
      crystalCore.rotation.y = time * 0.9;
      gimbalOuter.rotation.x = time * (1.2 + telegraph * 2.0);
      gimbalOuter.rotation.y = time * 0.85;
      gimbalInner.rotation.y = -time * (1.5 + telegraph * 2.2);
      gimbalInner.rotation.z = time * 1.1;

      const irisScale = 1 + telegraph * 0.85 + Math.sin(time * 24) * telegraph * 0.14;
      irisGroup.scale.set(irisScale, irisScale, 1 + telegraph * 0.35);
    });
  }

  if (kind === 'mortar') {
    // 3D Spore-Lab Mortar (Armored 3-legged clinical tripod walker + glowing bubbling spherical plasma vat!)
    const hullMat = createHadesMaterial({
      baseColor: isH ? 0x3b1866 : 0x9fb4c9,
      shadowColor: 0x0c111d,
      rimColor: secondary,
      rimStrength: 0.95,
    });
    const legMat = createHadesMaterial({
      baseColor: 0x1a2030,
      shadowColor: 0x06070d,
      rimColor: primary,
      rimStrength: 0.85,
    });
    const collarMat = createHadesMaterial({
      baseColor: secondary,
      shadowColor: 0x322408,
      rimColor: 0xffffff,
      emissiveColor: secondary,
      emissiveStrength: 0.3,
    });

    const chassis = new THREE.Group();
    chassis.position.y = 18;
    root.add(chassis);

    const deck = new THREE.Mesh(new THREE.CylinderGeometry(16.5, 13.5, 11, 6), hullMat);
    deck.castShadow = true;
    addInkOutline(deck, 0.9);
    chassis.add(deck);

    // Front clinical sensor visor
    const sensorVisor = new THREE.Mesh(
      new THREE.BoxGeometry(10.5, 3.2, 4.2),
      new THREE.MeshBasicMaterial({ color: secondary })
    );
    sensorVisor.position.set(0, 1.5, 14.5);
    chassis.add(sensorVisor);

    // 3 Articulated armored tripod legs spaced at 120°
    const legPivots: THREE.Group[] = [];
    for (let i = 0; i < 3; i++) {
      const a = Math.PI / 6 + (i * Math.PI * 2) / 3;
      const pivot = new THREE.Group();
      pivot.position.set(Math.cos(a) * 13, 15, Math.sin(a) * 13);
      pivot.rotation.y = -a;

      const hipJoint = new THREE.Mesh(new THREE.OctahedronGeometry(3.8, 0), collarMat);
      addInkOutline(hipJoint, 0.5);
      pivot.add(hipJoint);

      const upperStrut = new THREE.Mesh(new THREE.BoxGeometry(8.5, 4.2, 4.6), hullMat);
      upperStrut.position.set(4.5, 1.5, 0);
      upperStrut.rotation.z = 0.35;
      addInkOutline(upperStrut, 0.55);
      pivot.add(upperStrut);

      const lowerLeg = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 1.4, 19, 6), legMat);
      lowerLeg.position.set(9.2, -7.2, 0);
      lowerLeg.rotation.z = -0.18;
      lowerLeg.castShadow = true;
      addInkOutline(lowerLeg, 0.55);
      pivot.add(lowerLeg);

      root.add(pivot);
      legPivots.push(pivot);
    }

    // Glowing bubbling spherical plasma vat mounted on its back
    const vatGroup = new THREE.Group();
    vatGroup.position.set(0, 14, -2.5);
    chassis.add(vatGroup);

    const cradle = new THREE.Mesh(new THREE.TorusGeometry(14.5, 2.1, 6, 18), collarMat);
    cradle.rotation.x = Math.PI / 2;
    cradle.position.y = -5.5;
    addInkOutline(cradle, 0.55);
    vatGroup.add(cradle);

    const vatCore = new THREE.Mesh(
      new THREE.SphereGeometry(12.2, 16, 14),
      createHadesMaterial({
        baseColor: primary,
        shadowColor: isH ? 0x2b0426 : 0x052838,
        rimColor: 0xffffff,
        emissiveColor: primary,
        emissiveStrength: 0.55,
        rimStrength: 1.15,
      })
    );
    vatCore.castShadow = true;
    vatGroup.add(vatCore);

    const vatGlass = new THREE.Mesh(
      new THREE.SphereGeometry(14.2, 16, 14),
      new THREE.MeshBasicMaterial({
        color: secondary,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    vatGroup.add(vatGlass);

    // Top mortar launch muzzle collar
    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 8.0, 6.5, 8), collarMat);
    muzzle.position.y = 14.5;
    addInkOutline(muzzle, 0.55);
    vatGroup.add(muzzle);

    // Bubbling plasma spheres inside/around vat
    const bubbles: Array<{ mesh: THREE.Mesh; angle: number; speed: number; phase: number }> = [];
    for (let i = 0; i < 5; i++) {
      const bMesh = new THREE.Mesh(
        new THREE.SphereGeometry(2.3 + (i % 2) * 0.9, 8, 8),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xffffff : secondary })
      );
      vatGroup.add(bMesh);
      bubbles.push({
        mesh: bMesh,
        angle: (i * Math.PI * 2) / 5,
        speed: 1.6 + (i % 3) * 0.45,
        phase: i * 1.3,
      });
    }

    return wrapRig((time, _dt, speed, telegraph) => {
      const walkBob = speed > 12 ? Math.abs(Math.sin(time * 9)) * 2.5 : Math.sin(time * 2.6) * 0.8;
      chassis.position.y = 18 + walkBob - telegraph * 3.2;

      for (let i = 0; i < legPivots.length; i++) {
        const stride = speed > 12 ? Math.sin(time * 10 + i * 2.1) * 0.35 : 0;
        legPivots[i].rotation.z = stride;
      }

      // Swell plasma vat dramatically during attack telegraph
      const swell = 1 + telegraph * 0.44 + Math.sin(time * 22) * telegraph * 0.08;
      vatGroup.scale.set(swell, swell * (1 + telegraph * 0.1), swell);

      for (const b of bubbles) {
        const cycle = ((time * b.speed + b.phase) % 2.0) - 1.0; // -1..1
        const r = (1 - Math.abs(cycle) * 0.4) * 9.5;
        b.mesh.position.set(
          Math.cos(b.angle + time * 0.8) * r,
          cycle * 10.5,
          Math.sin(b.angle + time * 0.8) * r
        );
        const bs = 0.7 + (1 - Math.abs(cycle)) * 0.5 + telegraph * 0.35;
        b.mesh.scale.setScalar(bs);
      }
    });
  }

  if (kind === 'stalker') {
    // 3D Fold Stalker (Razor-thin elongated diamond-hooded Machine-Elf assassin + twin sweeping wrist-blades + flickering geometry shards!)
    const stalkerBody = new THREE.Group();
    stalkerBody.position.y = 8;
    root.add(stalkerBody);

    const voidMat = createHadesMaterial({
      baseColor: isH ? 0x1b0733 : 0x11192b,
      shadowColor: 0x05020a,
      rimColor: primary,
      rimStrength: 1.1,
    });
    const cowlMat = createHadesMaterial({
      baseColor: isH ? 0xff168a : 0xdde9f5,
      shadowColor: 0x1a1230,
      rimColor: secondary,
      rimStrength: 1.0,
    });
    const wristBladeMat = new THREE.MeshBasicMaterial({ color: primary });

    // Razor-thin elongated diamond torso
    const torso = new THREE.Mesh(new THREE.OctahedronGeometry(12, 0), voidMat);
    torso.scale.set(0.58, 2.05, 0.46);
    torso.position.y = 26;
    torso.castShadow = true;
    addInkOutline(torso, 0.85);
    stalkerBody.add(torso);

    // Split jagged cloak-tail fins
    for (const dir of [-1, 1]) {
      const tailFin = new THREE.Mesh(new THREE.ConeGeometry(3.2, 20, 4), cowlMat);
      tailFin.position.set(dir * 3.8, 11, -3.5);
      tailFin.rotation.set(-0.35, 0, dir * 0.14);
      addInkOutline(tailFin, 0.45);
      stalkerBody.add(tailFin);
    }

    // Elongated diamond-hooded head + glowing assassin slit visor
    const hoodGroup = new THREE.Group();
    hoodGroup.position.set(0, 48, 2);
    stalkerBody.add(hoodGroup);

    const diamondHood = new THREE.Mesh(new THREE.ConeGeometry(8.2, 25, 4), cowlMat);
    diamondHood.scale.set(0.82, 1.0, 1.15);
    diamondHood.rotation.x = -0.32;
    diamondHood.position.set(0, 3, -1);
    addInkOutline(diamondHood, 0.75);
    hoodGroup.add(diamondHood);

    const slitVisor = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 1.7, 3.5),
      new THREE.MeshBasicMaterial({ color: secondary })
    );
    slitVisor.position.set(0, -1, 4.8);
    hoodGroup.add(slitVisor);

    // Twin sweeping wrist-blades
    const arms: THREE.Group[] = [];
    for (const dir of [-1, 1]) {
      const armPivot = new THREE.Group();
      armPivot.position.set(dir * 8.5, 34, 1);

      const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(1.5, 11, 4, 6), voidMat);
      forearm.rotation.x = Math.PI / 2 - 0.3;
      forearm.position.set(dir * 1.5, -2.5, 4.5);
      addInkOutline(forearm, 0.45);
      armPivot.add(forearm);

      const bladeCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(dir * 2.0, -3.5, 5),
        new THREE.Vector3(dir * 5.2, -5.0, 15),
        new THREE.Vector3(dir * 3.5, -2.5, 25),
        new THREE.Vector3(dir * -1.0, 1.5, 32),
      ]);
      const wristBlade = new THREE.Mesh(
        new THREE.TubeGeometry(bladeCurve, 12, 1.45, 5, false),
        wristBladeMat
      );
      wristBlade.scale.set(0.45, 1.35, 1);
      addInkOutline(wristBlade, 0.45, 0xffffff);
      armPivot.add(wristBlade);

      stalkerBody.add(armPivot);
      arms.push(armPivot);
    }

    // Flickering geometry shards orbiting the Fold Stalker
    const shards: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const shard = new THREE.Mesh(
        new THREE.OctahedronGeometry(3.2, 0),
        i % 2 === 0 ? cowlMat : voidMat
      );
      shard.scale.set(0.5, 1.9, 0.5);
      addInkOutline(shard, 0.4, primary);
      stalkerBody.add(shard);
      shards.push(shard);
    }

    return wrapRig((time, _dt, speed, telegraph) => {
      stalkerBody.position.y = 8 + Math.sin(time * 4.8) * 4.0;
      stalkerBody.rotation.x = 0.22 + (speed > 15 ? 0.18 : 0) + telegraph * 0.26;

      // Twin wrist-blades draw back cleanly on telegraph before dash slash
      const armCock = -telegraph * 0.85 + Math.sin(time * 5.5) * 0.16;
      arms[0].rotation.x = armCock;
      arms[1].rotation.x = armCock;
      arms[0].rotation.y = -0.18 - telegraph * 0.35;
      arms[1].rotation.y = 0.18 + telegraph * 0.35;

      // Flickering dimensional geometry shards
      for (let i = 0; i < shards.length; i++) {
        const a = time * 2.4 + (i * Math.PI * 2) / shards.length;
        const rad = 16 + Math.sin(time * 7 + i) * 3.5 + telegraph * 5;
        shards[i].position.set(
          Math.cos(a) * rad,
          24 + Math.sin(time * 5.2 + i * 1.4) * 14,
          Math.sin(a) * rad
        );
        shards[i].rotation.y = time * 4 + i;
        shards[i].rotation.z = time * 2.5 - i;
        const glitch = Math.sin(time * 28 + i * 2.3);
        const s = glitch > -0.45 ? 0.85 + 0.35 * Math.sin(time * 12 + i) : 0.12;
        shards[i].scale.set(0.5 * s, 1.9 * s, 0.5 * s);
      }
    });
  }

  // MID-BOSS: THE CALIBRATOR — Floating Surgical Ocular Gyroscope!
  if (isMiniboss) {
    const calGroup = new THREE.Group();
    calGroup.position.y = 32;
    root.add(calGroup);

    const chassisMat = createHadesMaterial({
      baseColor: 0x162235,
      shadowColor: 0x050910,
      rimColor: 0x00f0ff,
      rimStrength: 1.15,
    });
    const alabasterMat = createHadesMaterial({
      baseColor: 0xf4f7fb,
      shadowColor: 0x243449,
      rimColor: 0xffd500,
      rimStrength: 0.95,
    });
    const goldMat = createHadesMaterial({
      baseColor: 0xffd500,
      shadowColor: 0x5c3600,
      rimColor: 0xffffff,
      emissiveColor: 0xffc800,
      emissiveStrength: 0.48,
    });

    // Faceted octahedral sensor core
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(26, 0), alabasterMat);
    core.scale.set(1.0, 1.12, 0.9);
    core.castShadow = true;
    addInkOutline(core, 1.4);
    calGroup.add(core);

    // Front recessed optical iris + glowing lens pupil
    const irisRing = new THREE.Mesh(new THREE.TorusGeometry(13.5, 2.8, 8, 24), chassisMat);
    irisRing.position.set(0, 0, 21);
    calGroup.add(irisRing);

    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff });
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(8.5, 16, 12), pupilMat);
    pupil.scale.set(1, 1, 0.6);
    pupil.position.set(0, 0, 20);
    calGroup.add(pupil);

    // Rear precision stabilizer cone
    const tail = new THREE.Mesh(new THREE.ConeGeometry(12, 24, 6), chassisMat);
    tail.rotation.x = -Math.PI / 2;
    tail.position.set(0, 0, -28);
    addInkOutline(tail, 1.0);
    calGroup.add(tail);

    // 3 orthogonal spinning gimbal rings
    const gRing1 = new THREE.Mesh(new THREE.TorusGeometry(42, 2.4, 8, 28), goldMat);
    const gRing2 = new THREE.Mesh(new THREE.TorusGeometry(52, 1.9, 8, 32), chassisMat);
    gRing2.rotation.y = Math.PI * 0.5;
    const gRing3 = new THREE.Mesh(
      new THREE.TorusGeometry(62, 1.4, 6, 8),
      new THREE.MeshBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.9 })
    );
    calGroup.add(gRing1, gRing2, gRing3);

    // 4 diagonal surgical laser-emitter pylons that flare outward on telegraph
    const pylons: THREE.Group[] = [];
    const emitterMat = new THREE.MeshBasicMaterial({ color: 0xff2a55 });
    for (let i = 0; i < 4; i++) {
      const a = Math.PI * 0.25 + i * Math.PI * 0.5;
      const py = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 5.2, 24, 6), chassisMat);
      body.rotation.z = Math.PI / 2;
      addInkOutline(body, 0.7);
      const tip = new THREE.Mesh(new THREE.OctahedronGeometry(4.4, 0), emitterMat);
      tip.position.set(14, 0, 0);
      py.add(body, tip);
      py.rotation.z = a;
      py.position.set(Math.cos(a) * 44, Math.sin(a) * 44, 6);
      calGroup.add(py);
      pylons.push(py);
    }

    return wrapRig((time, _dt, _spd, telegraph) => {
      calGroup.position.y = 48 + Math.sin(time * 2.8) * 6;
      const spinBoost = 1 + telegraph * 3.2;
      gRing1.rotation.set(time * 0.85 * spinBoost, time * 0.5 * spinBoost, 0);
      gRing2.rotation.set(-time * 0.65 * spinBoost, Math.PI * 0.5 + time * 0.9 * spinBoost, time * 0.4);
      gRing3.rotation.z = -time * 1.15 * spinBoost;
      pupilMat.color.setHex(telegraph > 0.35 ? 0xffd500 : 0x00f0ff);
      const flare = 44 + telegraph * 16 + Math.sin(time * 4) * 3;
      for (let i = 0; i < pylons.length; i++) {
        const a = Math.PI * 0.25 + i * Math.PI * 0.5 + time * 0.35 * spinBoost;
        pylons[i].rotation.z = a;
        pylons[i].position.set(Math.cos(a) * flare, Math.sin(a) * flare, 6 + telegraph * 6);
      }
    });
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

  return wrapRig((time, _dt, _spd, telegraph) => {
    bossGroup.position.y = 26 + Math.sin(time * 2.2) * 7;
    ring1.rotation.z = time * 0.7;
    ring2.rotation.z = -time * 0.55;
    const flare = telegraph * 16;
    wings[0].position.x = -48 - flare;
    wings[1].position.x = 48 + flare;
    wings[0].position.y = 44 + Math.sin(time * 3.1) * 5;
    wings[1].position.y = 44 + Math.cos(time * 3.1) * 5;
  });
}

/**
 * 3. 3D ARCHITECTURAL & ENVIRONMENTAL STORYTELLING PROPS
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

/**
 * Towering Mantis Clinical Observation Pod floating out in the abyss
 */
export function createObservationBooth3D(): THREE.Group {
  const g = new THREE.Group();

  const armorMat = createHadesMaterial({
    baseColor: 0x1a2333,
    shadowColor: 0x070910,
    rimColor: 0x12f0c8,
    rimStrength: 0.95,
  });
  const trimMat = createHadesMaterial({
    baseColor: 0x2d3f54,
    shadowColor: 0x0b1019,
    rimColor: 0x00f0ff,
    rimStrength: 0.85,
  });

  // Vertical support spire running through the pod
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(7, 11, 230, 6), armorMat);
  spire.position.y = -12;
  addInkOutline(spire, 1.15);
  g.add(spire);

  const beaconTip = new THREE.Mesh(
    new THREE.OctahedronGeometry(7.5, 0),
    new THREE.MeshBasicMaterial({ color: 0x10f5c8 })
  );
  beaconTip.scale.set(0.85, 1.8, 0.85);
  beaconTip.position.y = 112;
  g.add(beaconTip);

  // Dark armored hexagonal main pod shell
  const podShell = new THREE.Mesh(new THREE.CylinderGeometry(46, 40, 74, 6), armorMat);
  podShell.position.y = 16;
  addInkOutline(podShell, 1.4);
  g.add(podShell);

  // Angled upper hood cap & lower armored keel
  const upperCap = new THREE.Mesh(new THREE.CylinderGeometry(24, 48, 24, 6), trimMat);
  upperCap.position.y = 65;
  addInkOutline(upperCap, 1.2);
  g.add(upperCap);

  const lowerKeel = new THREE.Mesh(new THREE.CylinderGeometry(40, 14, 28, 6), trimMat);
  lowerKeel.position.y = -35;
  addInkOutline(lowerKeel, 1.2);
  g.add(lowerKeel);

  // Armored side stabilizer fins / Mantis antennae
  for (const dir of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(10, 46, 18), trimMat);
    fin.position.set(dir * 45, 22, -4);
    fin.rotation.z = -dir * 0.14;
    addInkOutline(fin, 1.0);
    g.add(fin);
  }

  // Wide cyan/emerald backlit observation slit bay (+Z face)
  const bayBezel = new THREE.Mesh(new THREE.BoxGeometry(58, 22, 12), trimMat);
  bayBezel.position.set(0, 20, 36);
  addInkOutline(bayBezel, 1.0);
  g.add(bayBezel);

  const backlitGlass = new THREE.Mesh(
    new THREE.BoxGeometry(49, 13.5, 4),
    new THREE.MeshBasicMaterial({ color: 0x0ee8c2 })
  );
  backlitGlass.position.set(0, 20, 41.2);
  g.add(backlitGlass);

  // Glowing telemetry bars & clinical readout strips inside the observation slit
  const barHeights = [6.5, 10.5, 4.5, 9.0, 7.5, 11.0];
  for (let i = 0; i < barHeights.length; i++) {
    const bh = barHeights[i];
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, bh, 1.5),
      new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xc6ff00 : 0x00f0ff })
    );
    bar.position.set(-18 + i * 7.2, 14.5 + bh * 0.5, 43.2);
    g.add(bar);
  }

  const scanLine = new THREE.Mesh(
    new THREE.BoxGeometry(45, 1.2, 1.4),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  scanLine.position.set(0, 22, 43.4);
  g.add(scanLine);

  return g;
}

/**
 * Sleek angled clinical specimen console / glowing cryo-vial cluster (~32px wide, ~46px tall)
 */
export function createLabConsole3D(freq: Frequency): THREE.Group {
  const g = new THREE.Group();
  const isH = freq === 'hyperspace';
  const glowCol = isH ? 0xff2a9d : 0x00f0ff;
  const accentCol = isH ? 0xffd24c : 0xc6ff00;

  const chassisMat = createHadesMaterial({
    baseColor: isH ? 0x2c114d : 0x223247,
    shadowColor: 0x080812,
    rimColor: glowCol,
    rimStrength: 0.9,
  });
  const metalMat = createHadesMaterial({
    baseColor: isH ? 0x5c2b8a : 0x9ab0c7,
    shadowColor: 0x151b2b,
    rimColor: 0xffffff,
    rimStrength: 0.8,
  });

  // Pedestal base (~32 wide, 22 deep, 6 tall)
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(31, 6, 22), chassisMat);
  plinth.position.y = 3;
  plinth.castShadow = true;
  addInkOutline(plinth, 0.7);
  g.add(plinth);

  // Angled console desk body
  const desk = new THREE.Mesh(new THREE.BoxGeometry(24, 18, 15), chassisMat);
  desk.position.set(-2.5, 14, 1.5);
  desk.rotation.x = -0.22;
  desk.castShadow = true;
  addInkOutline(desk, 0.65);
  g.add(desk);

  // Glowing angled telemetry screen
  const screenBezel = new THREE.Mesh(new THREE.BoxGeometry(19, 12, 2.2), metalMat);
  screenBezel.position.set(-2.5, 22, 5.5);
  screenBezel.rotation.x = -0.68;
  addInkOutline(screenBezel, 0.5);
  g.add(screenBezel);

  const screenGlow = new THREE.Mesh(
    new THREE.BoxGeometry(16, 9, 0.8),
    new THREE.MeshBasicMaterial({ color: glowCol })
  );
  screenGlow.position.set(-2.5, 22.8, 6.4);
  screenGlow.rotation.x = -0.68;
  g.add(screenGlow);

  // Crisp holographic readout bars on screen
  for (let i = 0; i < 3; i++) {
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 2.5 + i * 1.8, 0.6),
      new THREE.MeshBasicMaterial({ color: accentCol })
    );
    strip.position.set(-6.5 + i * 4.0, 22.4, 6.9);
    strip.rotation.x = -0.68;
    g.add(strip);
  }

  // Primary tall glowing glass cryo-vial cluster on right side (reaching ~46px tall!)
  const vialBaseCap = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 6.4, 4, 8), metalMat);
  vialBaseCap.position.set(9.5, 8, -3.5);
  addInkOutline(vialBaseCap, 0.5);
  g.add(vialBaseCap);

  const vialCore = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2, 3.2, 28, 10),
    new THREE.MeshBasicMaterial({ color: glowCol })
  );
  vialCore.position.set(9.5, 24, -3.5);
  g.add(vialCore);

  const vialGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(5.0, 5.0, 29, 10),
    new THREE.MeshBasicMaterial({
      color: accentCol,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    })
  );
  vialGlass.position.set(9.5, 24, -3.5);
  g.add(vialGlass);

  const vialTopCap = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 5.8, 5, 8), metalMat);
  vialTopCap.position.set(9.5, 40.5, -3.5);
  addInkOutline(vialTopCap, 0.5);
  g.add(vialTopCap);

  const topAntenna = new THREE.Mesh(
    new THREE.ConeGeometry(1.6, 4.5, 4),
    new THREE.MeshBasicMaterial({ color: accentCol })
  );
  topAntenna.position.set(9.5, 44.5, -3.5);
  g.add(topAntenna);

  // Secondary companion cryo-vial beside primary tube
  const subVial = new THREE.Mesh(
    new THREE.CylinderGeometry(2.4, 2.4, 17, 8),
    new THREE.MeshBasicMaterial({ color: accentCol })
  );
  subVial.position.set(2.2, 21, -5.5);
  g.add(subVial);

  const subCap = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.0, 3, 8), metalMat);
  subCap.position.set(2.2, 30.5, -5.5);
  addInkOutline(subCap, 0.4);
  g.add(subCap);

  return g;
}

/**
 * Flat decorative luminous sacred-geometry / clinical conduit ring inlaid right at y = 0.6 on main platforms
 */
export function createFloorCircuitRune3D(freq: Frequency): THREE.Group {
  const g = new THREE.Group();
  const isH = freq === 'hyperspace';
  const primaryCol = isH ? 0xff2a9d : 0x00f0ff;
  const secondaryCol = isH ? 0xffd24c : 0xc6ff00;

  const makeRing = (
    innerR: number,
    outerR: number,
    segs: number,
    color: number,
    opacity: number,
    rotZ = 0
  ) => {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(innerR, outerR, segs),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = rotZ;
    m.position.y = 0.6;
    return m;
  };

  // Faint inlaid energy field disc
  const fieldDisc = new THREE.Mesh(
    new THREE.CircleGeometry(56, 24),
    new THREE.MeshBasicMaterial({
      color: primaryCol,
      transparent: true,
      opacity: 0.08,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  fieldDisc.rotation.x = -Math.PI / 2;
  fieldDisc.position.y = 0.6;
  g.add(fieldDisc);

  // Outer conduit circle + inner hexagram / diamond geometry
  g.add(makeRing(54, 58, 32, primaryCol, 0.52));
  g.add(makeRing(41, 44, 6, secondaryCol, 0.48));
  g.add(makeRing(34, 36.5, 4, primaryCol, 0.44, Math.PI / 4));
  g.add(makeRing(14, 17, 16, secondaryCol, 0.55));

  // Cardinal clinical conduit spokes & terminal pads
  const spokeMat = new THREE.MeshBasicMaterial({
    color: primaryCol,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const padMat = new THREE.MeshBasicMaterial({
    color: secondaryCol,
    transparent: true,
    opacity: 0.6,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const spoke = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 36), spokeMat);
    spoke.rotation.x = -Math.PI / 2;
    spoke.rotation.z = -a;
    spoke.position.set(Math.sin(a) * 36, 0.6, Math.cos(a) * 36);
    g.add(spoke);

    const pad = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 6.5), padMat);
    pad.rotation.x = -Math.PI / 2;
    pad.rotation.z = -a + Math.PI / 4;
    pad.position.set(Math.sin(a) * 56, 0.6, Math.cos(a) * 56);
    g.add(pad);
  }

  return g;
}

/**
 * Procedural 512x512 Grayscale Bump Texture matching the 4x4 flagstone floor layout
 * (dark recessed mortar channels, raised chamfered slabs, corner rivet dimples, subtle grain).
 */
export function createFloorBumpTexture(): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  // Recessed mortar channels
  ctx.fillStyle = '#202020';
  ctx.fillRect(0, 0, size, size);

  const cols = 4;
  const step = size / cols;
  for (let gx = 0; gx < cols; gx++) {
    for (let gy = 0; gy < cols; gy++) {
      const tx = gx * step + 3;
      const ty = gy * step + 3;
      const tw = step - 6;
      const th = step - 6;

      // Outer bevel ramp
      ctx.fillStyle = '#909090';
      ctx.fillRect(tx, ty, tw, th);

      // Raised slab face
      ctx.fillStyle = '#e0e0e0';
      ctx.fillRect(tx + 4, ty + 4, tw - 8, th - 8);

      // Subtle inner chamfer groove
      ctx.strokeStyle = '#b4b4b4';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(tx + 8, ty + 8, tw - 16, th - 16);

      // Corner rivet depressions
      const rOff = 10;
      const rivets: Array<[number, number]> = [
        [tx + rOff, ty + rOff],
        [tx + tw - rOff, ty + rOff],
        [tx + rOff, ty + th - rOff],
        [tx + tw - rOff, ty + th - rOff],
      ];
      for (const [rx, ry] of rivets) {
        ctx.fillStyle = '#383838';
        ctx.beginPath();
        ctx.arc(rx, ry, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#d4d4d4';
        ctx.beginPath();
        ctx.arc(rx, ry, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Fine mineral grain speckle
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let i = 0; i < 420; i++) {
    const px = ((i * 73.1) % 1) * size;
    const py = ((i * 197.7) % 1) * size;
    ctx.fillRect(px, py, 2, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Decorative framing Geometric Gateway Arch positioned on outer arena edges.
 */
export function createResonantArchway3D(freq: Frequency): THREE.Group {
  const g = new THREE.Group();
  const isH = freq === 'hyperspace';
  const stoneMat = createHadesMaterial({
    baseColor: isH ? 0x3b1361 : 0x263c54,
    shadowColor: isH ? 0x0e031c : 0x08111c,
    rimColor: isH ? 0xffd24c : 0x00e5ff,
    rimStrength: 0.72,
  });
  const trimMat = new THREE.MeshBasicMaterial({
    color: isH ? 0xffd24c : 0x00f0ff,
  });

  const leftCol = new THREE.Mesh(new THREE.BoxGeometry(16, 118, 16), stoneMat);
  leftCol.position.set(-46, 59, 0);
  leftCol.rotation.z = -0.06;
  leftCol.castShadow = true;
  addInkOutline(leftCol, 1.15);

  const rightCol = new THREE.Mesh(new THREE.BoxGeometry(16, 118, 16), stoneMat);
  rightCol.position.set(46, 59, 0);
  rightCol.rotation.z = 0.06;
  rightCol.castShadow = true;
  addInkOutline(rightCol, 1.15);

  const lintelLow = new THREE.Mesh(new THREE.BoxGeometry(118, 14, 20), stoneMat);
  lintelLow.position.set(0, 118, 0);
  addInkOutline(lintelLow, 1.15);

  const lintelCap = new THREE.Mesh(new THREE.BoxGeometry(84, 10, 18), stoneMat);
  lintelCap.position.set(0, 130, 0);
  addInkOutline(lintelCap, 1.0);

  const stripTop = new THREE.Mesh(new THREE.BoxGeometry(72, 3, 22), trimMat);
  stripTop.position.set(0, 118, 0);

  const stripL = new THREE.Mesh(new THREE.BoxGeometry(3, 86, 18), trimMat);
  stripL.position.set(-37, 56, 0);
  stripL.rotation.z = -0.06;

  const stripR = new THREE.Mesh(new THREE.BoxGeometry(3, 86, 18), trimMat);
  stripR.position.set(37, 56, 0);
  stripR.rotation.z = 0.06;

  const crest = new THREE.Mesh(
    new THREE.OctahedronGeometry(9, 0),
    new THREE.MeshBasicMaterial({ color: isH ? 0xff2a9d : 0xc6ff00 })
  );
  crest.position.set(0, 146, 0);
  crest.userData.isArchCrest = true;
  addInkOutline(crest, 0.8);

  g.add(leftCol, rightCol, lintelLow, lintelCap, stripTop, stripL, stripR, crest);
  return g;
}

/**
 * Interactive destructible Resonant Canister (volatile amber/crimson blast or cryo cyan stasis).
 */
export function createResonantCanister3D(kind: 'volatile' | 'cryo'): THREE.Group {
  const g = new THREE.Group();
  const isVolatile = kind === 'volatile';
  const coreCol = isVolatile ? 0xff7b2c : 0x00f0ff;
  const bandCol = isVolatile ? 0xffd500 : 0xa8ff3e;

  const metalMat = createHadesMaterial({
    baseColor: 0x1e2a3a,
    shadowColor: 0x070a10,
    rimColor: coreCol,
    rimStrength: 0.78,
  });

  const baseCap = new THREE.Mesh(new THREE.CylinderGeometry(16, 18, 8, 8), metalMat);
  baseCap.position.y = 4;
  baseCap.castShadow = true;
  addInkOutline(baseCap, 1.0);

  const coreMat = new THREE.MeshBasicMaterial({ color: coreCol });
  const core = new THREE.Mesh(new THREE.CylinderGeometry(12, 12, 34, 8), coreMat);
  core.position.y = 24;
  core.userData.isCanisterCore = true;
  addInkOutline(core, 1.0);

  const band = new THREE.Mesh(
    new THREE.TorusGeometry(14.5, 1.8, 6, 12),
    new THREE.MeshBasicMaterial({ color: bandCol })
  );
  band.rotation.x = Math.PI / 2;
  band.position.y = 24;

  const topCap = new THREE.Mesh(new THREE.CylinderGeometry(13, 16, 9, 8), metalMat);
  topCap.position.y = 44;
  addInkOutline(topCap, 1.0);

  const capGlow = new THREE.Mesh(
    new THREE.OctahedronGeometry(5, 0),
    new THREE.MeshBasicMaterial({ color: bandCol })
  );
  capGlow.position.y = 54;
  capGlow.userData.isCanisterCrest = true;

  g.add(baseCap, core, band, topCap, capGlow);
  return g;
}
