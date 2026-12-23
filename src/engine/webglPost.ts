export interface PointLight {
  x: number; // in 480x270 pixel coordinates
  y: number;
  radius: number;
  r: number;
  g: number;
  b: number;
  intensity: number;
}

export interface ShaderParams {
  time: number;
  trip: number;        // 0..1 Resonance / Breakthrough intensity
  breakthrough: number; // 0..1 active Breakthrough Surge
  slowMo: number;      // 0..1 Third-Eye Chronos slow-motion
  chroma: number;      // 0..1 chromatic aberration kick (hits/deflects)
  ambientR: number;
  ambientG: number;
  ambientB: number;
}

const VERT_SRC = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  vUv.y = 1.0 - vUv.y;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAG_SRC = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uDiffuse;
uniform sampler2D uEmissive;
uniform vec2 uRes;          // internal pixel resolution (480, 270)
uniform float uTime;
uniform float uTrip;
uniform float uBreakthrough;
uniform float uSlowMo;
uniform float uChroma;
uniform vec3 uAmbient;

uniform int uLightCount;
uniform vec4 uLightPosRad[24];  // xy = uv(0..1), z = radiusUv, w = intensity
uniform vec3 uLightCol[24];

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.52;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * vnoise(p);
    p = rot * p * 2.04 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

// Painterly swirling psychedelic cosmic nebula void beneath the floating sanctuary!
vec3 cosmicAbyss(vec2 uv, float t, float trip) {
  vec2 p = (uv - 0.5) * vec2(uRes.x / uRes.y, 1.0) * 2.4;
  float n1 = fbm(p + vec2(t * 0.06, -t * 0.04));
  float n2 = fbm(p * 1.4 + vec2(n1 * 1.8, -t * 0.08));
  float ridge = smoothstep(0.35, 0.85, n2);

  vec3 deepVoid = vec3(0.035, 0.018, 0.075);
  vec3 plumNeb  = vec3(0.24, 0.055, 0.30);
  vec3 amberGas = vec3(0.42, 0.14, 0.18);
  vec3 tealAura = vec3(0.08, 0.34, 0.44);

  vec3 neb = mix(deepVoid, plumNeb, smoothstep(0.22, 0.72, n1));
  neb = mix(neb, amberGas, ridge * (0.45 + trip * 0.35));
  neb += tealAura * pow(max(0.0, n2 - 0.48), 2.0) * 1.8;

  // Subtle concentric cosmic rings in the abyss
  float rad = length(p);
  float ring = smoothstep(0.92, 0.99, sin(rad * 12.0 - t * 1.1) * 0.5 + 0.5) * 0.12;
  neb += vec3(0.85, 0.52, 0.95) * ring * (0.4 + trip * 0.9);
  return neb;
}

// Sacred-geometry Chrysanthemum interference pattern for high Resonance / Breakthrough
float mandala(vec2 uv, float t) {
  vec2 p = (uv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  float r = length(p);
  float a = atan(p.y, p.x);
  float petals = cos(a * 12.0 + t * 1.4 - r * 14.0) * 0.5 + 0.5;
  float rings = sin(r * 28.0 - t * 3.0) * 0.5 + 0.5;
  float hex = cos(a * 6.0 - t * 0.7) * 0.5 + 0.5;
  return smoothstep(0.62, 0.96, petals * rings * 0.75 + hex * 0.35) * smoothstep(0.08, 0.7, r);
}

vec3 hueShift(vec3 col, float angle) {
  const vec3 k = vec3(0.57735);
  float c = cos(angle);
  return col * c + cross(k, col) * sin(angle) + k * dot(k, col) * (1.0 - c);
}

void main() {
  vec2 uv = vUv;

  // Subtle psychedelic liquid wave distortion during high Trip / Breakthrough
  float warpAmt = (uTrip * 0.0018 + uBreakthrough * 0.006);
  if (warpAmt > 0.0002) {
    uv.x += sin(uv.y * 22.0 + uTime * 3.4) * warpAmt;
    uv.y += cos(uv.x * 18.0 - uTime * 2.8) * warpAmt;
  }

  // Chromatic aberration split on blade deflects, hits & Breakthrough
  float ca = (uChroma * 0.006 + uBreakthrough * 0.0024 + uSlowMo * 0.0015);
  vec2 dir = uv - 0.5;
  vec4 diffSample = texture(uDiffuse, uv);
  vec3 diff = diffSample.rgb;
  if (ca > 0.0001) {
    diff.r = texture(uDiffuse, uv + dir * ca).r;
    diff.b = texture(uDiffuse, uv - dir * ca).b;
  }
  vec3 emi = texture(uEmissive, uv).rgb;

  // 2.5D Dynamic Point Lighting (warm amber / crimson / cyan pools across stone!)
  vec3 lightSum = uAmbient;
  float aspect = uRes.x / uRes.y;
  for (int i = 0; i < 24; i++) {
    if (i >= uLightCount) break;
    vec2 lpos = uLightPosRad[i].xy;
    float lrad = uLightPosRad[i].z;
    float lint = uLightPosRad[i].w;
    vec2 d = (uv - lpos) * vec2(aspect, 1.0);
    float dist = length(d);
    float atten = clamp(1.0 - dist / lrad, 0.0, 1.0);
    atten = atten * atten * (3.0 - 2.0 * atten);
    lightSum += uLightCol[i] * atten * lint;
  }

  // Soft Volumetric Diagonal God-Rays (warm gold/violet Hades shafts!)
  float rayCoord = uv.x * 5.0 + uv.y * 2.0 - uTime * 0.12;
  float ray1 = pow(sin(rayCoord * 2.1) * 0.5 + 0.5, 4.0);
  float ray2 = pow(sin(rayCoord * 4.5 + 1.3) * 0.5 + 0.5, 5.0);
  float godRay = (ray1 * 0.65 + ray2 * 0.35) * (1.0 - uv.y * 0.5) * 0.14;
  vec3 rayCol = mix(vec3(0.95, 0.58, 0.32), vec3(0.86, 0.38, 0.98), uTrip * 0.65 + uBreakthrough * 0.35);

  // Crisp Multi-Tap Emissive Bloom
  vec2 pxSize = 1.0 / uRes;
  vec3 bloom = vec3(0.0);
  bloom += texture(uEmissive, uv + pxSize * vec2( 2.0,  0.0)).rgb;
  bloom += texture(uEmissive, uv + pxSize * vec2(-2.0,  0.0)).rgb;
  bloom += texture(uEmissive, uv + pxSize * vec2( 0.0,  2.0)).rgb;
  bloom += texture(uEmissive, uv + pxSize * vec2( 0.0, -2.0)).rgb;
  bloom += texture(uEmissive, uv + pxSize * vec2( 4.0,  3.0)).rgb * 0.65;
  bloom += texture(uEmissive, uv + pxSize * vec2(-4.0,  3.0)).rgb * 0.65;
  bloom += texture(uEmissive, uv + pxSize * vec2( 4.0, -3.0)).rgb * 0.65;
  bloom += texture(uEmissive, uv + pxSize * vec2(-4.0, -3.0)).rgb * 0.65;
  bloom += texture(uEmissive, uv + pxSize * vec2( 7.0,  0.0)).rgb * 0.35;
  bloom += texture(uEmissive, uv + pxSize * vec2(-7.0,  0.0)).rgb * 0.35;
  bloom += texture(uEmissive, uv + pxSize * vec2( 0.0,  7.0)).rgb * 0.35;
  bloom += texture(uEmissive, uv + pxSize * vec2( 0.0, -7.0)).rgb * 0.35;
  bloom *= 0.17;

  // Composite living Cosmic Nebula Abyss behind transparent areas + Lit Sanctuary!
  vec3 abyss = cosmicAbyss(uv, uTime, uTrip + uBreakthrough * 0.5);
  vec3 sanctuary = diff * lightSum;
  vec3 baseCol = mix(abyss, sanctuary, diffSample.a);
  vec3 col = baseCol + emi * 1.24 + bloom * (1.0 + uBreakthrough * 0.55) + rayCol * godRay;

  // Sacred-geometry Chrysanthemum shimmer waking up as Trip/Breakthrough climbs
  float m = mandala(uv, uTime);
  if (uTrip > 0.25 || uBreakthrough > 0.01) {
    float mAmt = max(0.0, (uTrip - 0.25) * 0.24) + uBreakthrough * 0.32;
    vec3 mCol = hueShift(vec3(0.95, 0.52, 0.85), uTime * 0.7 + length(uv - 0.5) * 3.0);
    col += mCol * m * mAmt;
  }

  // Iridescent hue breathing during Breakthrough Surge
  if (uBreakthrough > 0.01) {
    col = mix(col, hueShift(col, sin(uTime * 2.2) * 0.35), uBreakthrough * 0.55);
  }

  // Chronos Third-Eye Slow-Mo cool hyper-focus tint
  if (uSlowMo > 0.01) {
    float lum = dot(col, vec3(0.299, 0.587, 0.114));
    vec3 chronosCol = mix(vec3(lum) * vec3(0.55, 0.88, 1.15), col * vec3(0.75, 0.96, 1.25), 0.55);
    col = mix(col, chronosCol, uSlowMo * 0.78);
  }

  // Hades-inspired rich jewel-tone S-curve contrast & cinematic vignette
  col = clamp(col, 0.0, 1.0);
  col = mix(col, col * col * (3.0 - 2.0 * col), 0.28);
  float vig = 1.0 - smoothstep(0.48, 1.12, length((uv - 0.5) * vec2(1.18, 1.12)));
  col *= mix(0.64, 1.06, vig);

  // Subtle filmic grain
  float grain = (hash(floor(uv * uRes) + fract(uTime * 11.0)) - 0.5) * 0.026;
  col += grain;

  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

export class WebGLPixelPipeline {
  public readonly width = 480;
  public readonly height = 270;
  public readonly diffCanvas: HTMLCanvasElement;
  public readonly emiCanvas: HTMLCanvasElement;
  public readonly diffCtx: CanvasRenderingContext2D;
  public readonly emiCtx: CanvasRenderingContext2D;

  private canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext | null = null;
  private fallbackCtx: CanvasRenderingContext2D | null = null;
  private prog: WebGLProgram | null = null;
  private diffTex: WebGLTexture | null = null;
  private emiTex: WebGLTexture | null = null;
  private loc: Record<string, WebGLUniformLocation | null> = {};

  constructor(displayCanvas: HTMLCanvasElement) {
    this.canvas = displayCanvas;

    this.diffCanvas = document.createElement('canvas');
    this.diffCanvas.width = this.width;
    this.diffCanvas.height = this.height;
    this.diffCtx = this.diffCanvas.getContext('2d')!;
    this.diffCtx.imageSmoothingEnabled = false;

    this.emiCanvas = document.createElement('canvas');
    this.emiCanvas.width = this.width;
    this.emiCanvas.height = this.height;
    this.emiCtx = this.emiCanvas.getContext('2d')!;
    this.emiCtx.imageSmoothingEnabled = false;

    this.initGL();
  }

  private initGL() {
    const gl = this.canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) {
      this.fallbackCtx = this.canvas.getContext('2d');
      return;
    }
    this.gl = gl;

    const vs = this.compile(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = this.compile(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) {
      this.gl = null;
      this.fallbackCtx = this.canvas.getContext('2d');
      return;
    }

    const prog = gl.createProgram()!;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.warn('WebGL link failed:', gl.getProgramInfoLog(prog));
      this.gl = null;
      this.fallbackCtx = this.canvas.getContext('2d');
      return;
    }
    this.prog = prog;
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    this.diffTex = this.createTex(gl, 0);
    this.emiTex = this.createTex(gl, 1);

    const names = [
      'uDiffuse', 'uEmissive', 'uRes', 'uTime', 'uTrip', 'uBreakthrough',
      'uSlowMo', 'uChroma', 'uAmbient', 'uLightCount', 'uLightPosRad', 'uLightCol'
    ];
    for (const n of names) this.loc[n] = gl.getUniformLocation(prog, n);
    gl.uniform1i(this.loc.uDiffuse, 0);
    gl.uniform1i(this.loc.uEmissive, 1);
    gl.uniform2f(this.loc.uRes, this.width, this.height);
  }

  private compile(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader | null {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.warn('Shader error:', gl.getShaderInfoLog(s));
      return null;
    }
    return s;
  }

  private createTex(gl: WebGL2RenderingContext, unit: number): WebGLTexture {
    const t = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  public clearBuffers() {
    this.diffCtx.clearRect(0, 0, this.width, this.height);
    this.emiCtx.clearRect(0, 0, this.width, this.height);
  }

  public present(lights: PointLight[], params: ShaderParams) {
    if (!this.gl || !this.prog) {
      if (this.fallbackCtx) {
        this.fallbackCtx.imageSmoothingEnabled = false;
        this.fallbackCtx.drawImage(this.diffCanvas, 0, 0, this.canvas.width, this.canvas.height);
        this.fallbackCtx.globalCompositeOperation = 'lighter';
        this.fallbackCtx.drawImage(this.emiCanvas, 0, 0, this.canvas.width, this.canvas.height);
        this.fallbackCtx.globalCompositeOperation = 'source-over';
      }
      return;
    }

    const gl = this.gl;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(this.prog);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.diffTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.diffCanvas);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.emiTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.emiCanvas);

    gl.uniform1f(this.loc.uTime, params.time);
    gl.uniform1f(this.loc.uTrip, params.trip);
    gl.uniform1f(this.loc.uBreakthrough, params.breakthrough);
    gl.uniform1f(this.loc.uSlowMo, params.slowMo);
    gl.uniform1f(this.loc.uChroma, params.chroma);
    gl.uniform3f(this.loc.uAmbient, params.ambientR, params.ambientG, params.ambientB);

    const count = Math.min(24, lights.length);
    gl.uniform1i(this.loc.uLightCount, count);
    const posRad = new Float32Array(24 * 4);
    const cols = new Float32Array(24 * 3);
    for (let i = 0; i < count; i++) {
      const l = lights[i];
      posRad[i * 4 + 0] = l.x / this.width;
      posRad[i * 4 + 1] = l.y / this.height;
      posRad[i * 4 + 2] = l.radius / this.height;
      posRad[i * 4 + 3] = l.intensity;
      cols[i * 3 + 0] = l.r;
      cols[i * 3 + 1] = l.g;
      cols[i * 3 + 2] = l.b;
    }
    gl.uniform4fv(this.loc.uLightPosRad, posRad);
    gl.uniform3fv(this.loc.uLightCol, cols);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}
