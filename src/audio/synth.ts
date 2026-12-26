/**
 * BETWEEN — Generative Dark-Synthwave / Psychedelic Ambient WebAudio Engine,
 * Multi-Track Adaptive Soundtrack, Katana-ZERO Combat SFX & Non-Verbal Entity Vocalization
 */

import type { DosePhase } from '../data/entities';

export type MusicMode = 'title' | 'explore' | 'combat' | 'boss' | 'entity';
export type VoiceMode = 'entity' | 'subtle' | 'off';
export type VoiceKind = 'mantis' | 'elf' | 'log' | 'boss';
export type FrequencyMode = 'lucid' | 'hyperspace';

interface ChordBar {
  root: number;       // Bass root Hz (octave 1/2)
  pad: number[];      // Pad chord tones Hz
  arp: number[];      // 8-note arp pool Hz
  lead: number[];     // Expressive motif tones Hz (0 = rest)
}

// 8-bar Sad, Nostalgic D Natural Minor (Aeolian) Lament Progression
// Bittersweet descending bass (Dm9 -> Dm/C -> Bbmaj7 -> Gm9 -> Em7b5 -> Am7 -> Gm9 -> Am11)
// Shared seamlessly across Title, Between-Levels, and cascading Combat arpeggios!
const PROGRESSION_8_BARS: ChordBar[] = [
  // Bar 0: Dm9 (Tender melancholic home)
  {
    root: 73.42, // D2
    pad: [146.83, 174.61, 220.0, 261.63, 329.63], // D3 F3 A3 C4 E4
    arp: [293.66, 349.23, 440.0, 523.25, 659.25, 523.25, 440.0, 349.23],
    lead: [0, 0, 0, 0, 0, 0, 0, 0],
  },
  // Bar 1: Dm9 / C (Wistful descending lament bass)
  {
    root: 65.41, // C2
    pad: [130.81, 174.61, 220.0, 293.66], // C3 F3 A3 D4
    arp: [261.63, 349.23, 440.0, 587.33, 523.25, 440.0, 349.23, 293.66],
    lead: [0, 0, 0, 0, 0, 0, 0, 0],
  },
  // Bar 2: Bbmaj7 (Bittersweet nostalgic memory sigh)
  {
    root: 58.27, // Bb1
    pad: [116.54, 174.61, 220.0, 293.66], // Bb2 F3 A3 D4
    arp: [233.08, 293.66, 349.23, 440.0, 587.33, 523.25, 440.0, 349.23],
    lead: [0, 0, 0, 0, 0, 0, 0, 0],
  },
  // Bar 3: Gm9 (Deep aching minor sorrow)
  {
    root: 49.0, // G1
    pad: [146.83, 196.0, 233.08, 349.23], // D3 G3 Bb3 F4
    arp: [293.66, 349.23, 392.0, 466.16, 587.33, 466.16, 392.0, 349.23],
    lead: [0, 0, 0, 0, 0, 0, 0, 0],
  },
  // Bar 4: Em7b5 (Poignant half-diminished longing)
  {
    root: 82.41, // E2
    pad: [164.81, 196.0, 233.08, 293.66], // E3 G3 Bb3 D4
    arp: [329.63, 392.0, 466.16, 587.33, 698.46, 587.33, 466.16, 392.0],
    lead: [0, 0, 0, 0, 0, 0, 0, 0],
  },
  // Bar 5: Am7 (Pure natural-minor v — lonely twilight drift)
  {
    root: 55.0, // A1
    pad: [110.0, 164.81, 196.0, 261.63], // A2 E3 G3 C4
    arp: [220.0, 261.63, 329.63, 392.0, 523.25, 440.0, 392.0, 329.63],
    lead: [0, 0, 0, 0, 0, 0, 0, 0],
  },
  // Bar 6: Gm7 / Bb (Warm fading nostalgia)
  {
    root: 58.27, // Bb1
    pad: [116.54, 146.83, 196.0, 261.63], // Bb2 D3 G3 C4
    arp: [233.08, 293.66, 392.0, 466.16, 587.33, 523.25, 466.16, 392.0],
    lead: [0, 0, 0, 0, 0, 0, 0, 0],
  },
  // Bar 7: Am(add11) (Unresolved melancholic turnaround back to Dm9)
  {
    root: 55.0, // A1
    pad: [110.0, 146.83, 164.81, 261.63], // A2 D3 E3 C4
    arp: [220.0, 261.63, 293.66, 329.63, 440.0, 392.0, 329.63, 261.63],
    lead: [0, 0, 0, 0, 0, 0, 0, 0],
  },
];

// Chapter II: Luminous Cathedral E-minor / Lydian stained-glass progression
// (Em9 -> Cmaj7#11 -> Gmaj9 -> Bm7 -> Am9 -> F#m7b5 -> Cmaj9 -> B7sus4)
const PROGRESSION_CH2_BARS: ChordBar[] = [
  {
    root: 82.41, // E2
    pad: [164.81, 196.0, 246.94, 293.66, 369.99],
    arp: [329.63, 392.0, 493.88, 587.33, 739.99, 587.33, 493.88, 392.0],
    lead: [0, 0, 0, 0, 0, 0, 0, 0],
  },
  {
    root: 65.41, // C2
    pad: [130.81, 164.81, 246.94, 293.66, 369.99], // Cmaj7#11
    arp: [261.63, 329.63, 493.88, 739.99, 659.25, 493.88, 392.0, 329.63],
    lead: [0, 0, 0, 0, 0, 0, 0, 0],
  },
  {
    root: 49.0, // G1
    pad: [146.83, 196.0, 246.94, 369.99],
    arp: [293.66, 392.0, 493.88, 587.33, 739.99, 587.33, 493.88, 369.99],
    lead: [0, 0, 0, 0, 0, 0, 0, 0],
  },
  {
    root: 61.74, // B1
    pad: [123.47, 146.83, 220.0, 293.66],
    arp: [246.94, 293.66, 369.99, 440.0, 587.33, 493.88, 440.0, 369.99],
    lead: [0, 0, 0, 0, 0, 0, 0, 0],
  },
  {
    root: 55.0, // A1
    pad: [110.0, 164.81, 196.0, 246.94],
    arp: [220.0, 261.63, 329.63, 493.88, 659.25, 493.88, 392.0, 329.63],
    lead: [0, 0, 0, 0, 0, 0, 0, 0],
  },
  {
    root: 46.25, // F#1
    pad: [138.59, 164.81, 220.0, 261.63],
    arp: [261.63, 329.63, 369.99, 440.0, 587.33, 493.88, 440.0, 329.63],
    lead: [0, 0, 0, 0, 0, 0, 0, 0],
  },
  {
    root: 65.41, // C2
    pad: [130.81, 196.0, 246.94, 293.66],
    arp: [261.63, 392.0, 493.88, 587.33, 739.99, 587.33, 493.88, 392.0],
    lead: [0, 0, 0, 0, 0, 0, 0, 0],
  },
  {
    root: 61.74, // B1
    pad: [123.47, 164.81, 185.0, 220.0],
    arp: [246.94, 329.63, 369.99, 440.0, 493.88, 440.0, 369.99, 329.63],
    lead: [0, 0, 0, 0, 0, 0, 0, 0],
  },
];

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterComp: DynamicsCompressorNode | null = null;
  private master: GainNode | null = null;

  // Music FX bus: Dynamic Lowpass + Stereo Delay + Shimmer + Convolution Reverb
  private musicFilter: BiquadFilterNode | null = null;
  private musicDry: GainNode | null = null;
  private musicReverbSend: GainNode | null = null;
  private musicConvolver: ConvolverNode | null = null;
  private delaySend: GainNode | null = null;
  private delayOut: GainNode | null = null;
  private delayL: DelayNode | null = null;
  private delayR: DelayNode | null = null;
  private delayFbL: GainNode | null = null;
  private delayFbR: GainNode | null = null;
  private shimmerGain: GainNode | null = null;
  private hyperPadBus: GainNode | null = null;

  // Track mix buses
  private padBus: GainNode | null = null;
  private drumBus: GainNode | null = null;
  private bassBus: GainNode | null = null;
  private arpBus: GainNode | null = null;
  private leadBus: GainNode | null = null;

  // SFX + Voice buses (bypass music lowpass so parry/voice remain crisp in slow-mo)
  private sfxBus: GainNode | null = null;
  private sfxReverbSend: GainNode | null = null;
  private sfxConvolver: ConvolverNode | null = null;
  private voiceBus: GainNode | null = null;

  // Shared procedural buffers
  private noiseBuffer: AudioBuffer | null = null;
  private cathedralIR: AudioBuffer | null = null;

  // Sequencer & atmosphere state
  private muted = false;
  private appHidden = false;
  private chapterTier: 1 | 2 = 1;
  private lastEmpathySfxMs = 0;
  private schedulerTimer: number | null = null;
  private nextStepTime = 0;
  private step = 0;
  private slowMoAmt = 0;
  private intensity = 0.2;
  private musicMode: MusicMode = 'title';
  private frequency: FrequencyMode = 'lucid';
  private loopTier = 1;
  private dosePhase: DosePhase = 'comeup';
  private breathChain = 0;

  public setLoopTier(loop: number): void {
    this.loopTier = Math.max(1, Math.floor(loop));
  }

  public setDoseCurve(phase: DosePhase, chain: number): void {
    this.dosePhase = phase;
    this.breathChain = Math.max(0, Math.min(3, Math.floor(chain)));
  }

  // DMT Carrier Wave state (rising crystalline hum from 38% -> 75%, snaps out on Breakthrough!)
  private carrierOscA: OscillatorNode | null = null;
  private carrierOscB: OscillatorNode | null = null;
  private carrierGain: GainNode | null = null;
  private lastThresholdPct = 0;

  // Entity vocalization state
  private voiceMode: VoiceMode = 'entity';
  private speechSeq = 0;
  private speechTimers: number[] = [];
  private activeBedGain: GainNode | null = null;
  private activeBedSources: AudioScheduledSourceNode[] = [];
  private activeEchoGain: GainNode | null = null;
  private tickStep = 0;

  constructor() {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.suspendForBackground();
        } else {
          this.resumeFromBackground();
        }
      });
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', () => this.suspendForBackground());
    }
  }

  public suspendForBackground(): void {
    this.appHidden = true;
    this.stopSpeech();
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  public resumeFromBackground(): void {
    this.appHidden = false;
    if (this.muted || !this.ctx) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.nextStepTime = this.ctx.currentTime + 0.05;
  }

  public unlock() {
    if (this.muted || this.appHidden) return;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.buildAudioGraph();
      this.applyMusicModeMix(true);
      this.applyAtmosphere(true);
      this.startSequencer();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private buildAudioGraph() {
    const ctx = this.ctx;
    if (!ctx) return;

    this.noiseBuffer = this.createNoiseBuffer(ctx, 2.0);
    this.cathedralIR = this.createCathedralImpulse(ctx, 2.6);

    // Master dynamics & output
    this.masterComp = ctx.createDynamicsCompressor();
    this.masterComp.threshold.value = -14;
    this.masterComp.knee.value = 18;
    this.masterComp.ratio.value = 4;
    this.masterComp.attack.value = 0.003;
    this.masterComp.release.value = 0.18;

    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.38;

    this.masterComp.connect(this.master);
    this.master.connect(ctx.destination);

    // Music dynamic lowpass filter (sweeps down smoothly during Chronos slow-mo)
    this.musicFilter = ctx.createBiquadFilter();
    this.musicFilter.type = 'lowpass';
    this.musicFilter.frequency.value = 2800;
    this.musicFilter.Q.value = 1.6;
    this.musicFilter.connect(this.masterComp);

    this.musicDry = ctx.createGain();
    this.musicDry.gain.value = 0.9;
    this.musicDry.connect(this.musicFilter);

    // Music Convolution Reverb
    this.musicReverbSend = ctx.createGain();
    this.musicReverbSend.gain.value = 0.36;
    this.musicConvolver = ctx.createConvolver();
    this.musicConvolver.buffer = this.cathedralIR;
    this.musicReverbSend.connect(this.musicConvolver);
    this.musicConvolver.connect(this.musicFilter);

    // Music Ping-Pong Stereo Delay + Hyperspace Shimmer
    this.delaySend = ctx.createGain();
    this.delaySend.gain.value = 0.22;
    this.delayL = ctx.createDelay(1.5);
    this.delayR = ctx.createDelay(1.5);
    this.delayL.delayTime.value = 0.255;
    this.delayR.delayTime.value = 0.382;

    const fbFilterL = ctx.createBiquadFilter();
    fbFilterL.type = 'lowpass';
    fbFilterL.frequency.value = 2300;
    const fbFilterR = ctx.createBiquadFilter();
    fbFilterR.type = 'lowpass';
    fbFilterR.frequency.value = 2100;

    this.delayFbL = ctx.createGain();
    this.delayFbL.gain.value = 0.24;
    this.delayFbR = ctx.createGain();
    this.delayFbR.gain.value = 0.24;

    const merger = ctx.createChannelMerger(2);
    this.delayOut = ctx.createGain();
    this.delayOut.gain.value = 0.55;

    this.delaySend.connect(this.delayL);
    this.delayL.connect(fbFilterL);
    fbFilterL.connect(this.delayFbL);
    this.delayFbL.connect(this.delayR);

    this.delayR.connect(fbFilterR);
    fbFilterR.connect(this.delayFbR);
    this.delayFbR.connect(this.delayL);

    this.delayL.connect(merger, 0, 0);
    this.delayR.connect(merger, 0, 1);
    merger.connect(this.delayOut);
    this.delayOut.connect(this.musicFilter);
    this.delayOut.connect(this.musicReverbSend);

    // Stereo shimmer wash (active in Hyperspace frequency)
    const shimmerHp = ctx.createBiquadFilter();
    shimmerHp.type = 'highpass';
    shimmerHp.frequency.value = 1450;
    this.shimmerGain = ctx.createGain();
    this.shimmerGain.gain.value = 0.0;
    this.delayOut.connect(shimmerHp);
    shimmerHp.connect(this.shimmerGain);
    this.shimmerGain.connect(this.musicReverbSend);

    // 5 Track mix buses
    this.padBus = ctx.createGain();
    this.drumBus = ctx.createGain();
    this.bassBus = ctx.createGain();
    this.arpBus = ctx.createGain();
    this.leadBus = ctx.createGain();

    this.padBus.connect(this.musicDry);
    this.padBus.connect(this.musicReverbSend);
    this.padBus.connect(shimmerHp);

    // Hyperspace Breakthrough choral upper-octave fifth harmonic layer
    this.hyperPadBus = ctx.createGain();
    this.hyperPadBus.gain.value = 0.0;
    this.hyperPadBus.connect(this.musicDry);
    this.hyperPadBus.connect(this.musicReverbSend);
    this.hyperPadBus.connect(this.delaySend);
    this.hyperPadBus.connect(shimmerHp);

    this.drumBus.connect(this.musicDry);

    this.bassBus.connect(this.musicDry);

    this.arpBus.connect(this.musicDry);
    this.arpBus.connect(this.delaySend);
    this.arpBus.connect(this.musicReverbSend);

    this.leadBus.connect(this.musicDry);
    this.leadBus.connect(this.delaySend);
    this.leadBus.connect(this.musicReverbSend);

    // SFX + Voice buses
    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = 1.0;
    this.sfxBus.connect(this.masterComp);

    this.sfxReverbSend = ctx.createGain();
    this.sfxReverbSend.gain.value = 0.34;
    this.sfxConvolver = ctx.createConvolver();
    this.sfxConvolver.buffer = this.cathedralIR;
    this.sfxReverbSend.connect(this.sfxConvolver);
    this.sfxConvolver.connect(this.masterComp);

    this.voiceBus = ctx.createGain();
    this.voiceBus.gain.value = 0.92;
    this.voiceBus.connect(this.masterComp);
    this.voiceBus.connect(this.sfxReverbSend);
  }

  private createNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    return buf;
  }

  private createCathedralImpulse(ctx: AudioContext, seconds: number): AudioBuffer {
    const sr = ctx.sampleRate;
    const len = Math.floor(sr * seconds);
    const buf = ctx.createBuffer(2, len, sr);
    const earlyMs = [0.011, 0.019, 0.029, 0.041, 0.057, 0.073];

    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      // Discrete early stereo reflections
      earlyMs.forEach((sec, idx) => {
        const pos = Math.min(len - 1, Math.floor((sec + ch * 0.0035) * sr));
        const sign = (idx + ch) % 2 === 0 ? 1 : -1;
        data[pos] += sign * (0.45 / (1 + idx * 0.45));
      });

      // Diffuse damped tail (one-pole lowpass per channel for natural stone absorption)
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const env = Math.pow(1 - t, 2.75);
        const white = Math.random() * 2 - 1;
        const damp = 0.25 + 0.55 * (1 - t);
        lp = lp + damp * (white - lp);
        data[i] += lp * env * 0.42;
      }
    }
    return buf;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.muted) {
      this.stopSpeech();
    }
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.38, this.ctx.currentTime, 0.04);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setIntensity(intensity: number): void {
    this.intensity = Math.max(0, Math.min(1, intensity));
    this.applyAtmosphere(false);
  }

  public setSlowMo(slowMo: number): void {
    this.slowMoAmt = Math.max(0, Math.min(1, slowMo));
    this.applyAtmosphere(false);
  }

  public setAtmosphere(intensity: number, slowMo: number) {
    this.intensity = Math.max(0, Math.min(1, intensity));
    this.slowMoAmt = Math.max(0, Math.min(1, slowMo));
    this.applyAtmosphere(false);
  }

  public setThreshold(pct: number): void {
    const clamped = Math.max(0, Math.min(100, pct));
    const prev = this.lastThresholdPct;
    this.lastThresholdPct = clamped;
    if (!this.ctx || !this.master || this.muted) return;
    const now = this.ctx.currentTime;

    // Lazy-init quiet dual-sine Carrier Wave pair
    if (!this.carrierOscA || !this.carrierOscB || !this.carrierGain) {
      const g = this.ctx.createGain();
      g.gain.value = 0.0001;
      const oA = this.ctx.createOscillator();
      const oB = this.ctx.createOscillator();
      oA.type = 'sine';
      oB.type = 'sine';
      oA.frequency.value = 420;
      oB.frequency.value = 424;
      oA.connect(g);
      oB.connect(g);
      g.connect(this.master);
      oA.start();
      oB.start();
      this.carrierOscA = oA;
      this.carrierOscB = oB;
      this.carrierGain = g;
    }

    // 38% -> 75%: rising crystalline carrier wave (420Hz -> 1080Hz)
    // 75%+ (Breakthrough): snaps cleanly into stillness/clarity!
    if (clamped >= 38 && clamped < 75) {
      const t = (clamped - 38) / 37;
      const freq = 420 + t * t * 660;
      const vol = 0.006 + t * 0.032;
      this.carrierOscA.frequency.setTargetAtTime(freq, now, 0.08);
      this.carrierOscB.frequency.setTargetAtTime(freq * 1.008 + 3.5, now, 0.08);
      this.carrierGain.gain.setTargetAtTime(vol, now, 0.08);
    } else {
      this.carrierGain.gain.setTargetAtTime(0.0001, now, 0.06);
      // Crisp "membrane pop" chime on the exact moment of crossing into Breakthrough!
      if (prev < 75 && clamped >= 75) {
        this.triggerGlassBell(1174.66, now, 0.9);
        this.triggerGlassBell(1760.0, now + 0.04, 0.75);
      }
    }
  }

  public setFrequency(freq: FrequencyMode): void {
    if (this.frequency === freq) return;
    this.frequency = freq;
    this.applyMusicModeMix(false);
    this.applyAtmosphere(false);
  }

  private applyAtmosphere(immediate: boolean) {
    if (!this.musicFilter || !this.ctx) return;
    const now = this.ctx.currentTime;
    const tc = immediate ? 0.001 : 0.11;
    const isHyper = this.frequency === 'hyperspace';

    const modeBase =
      this.musicMode === 'boss'
        ? 3600
        : this.musicMode === 'combat'
          ? 2700
          : this.musicMode === 'explore'
            ? 1950
            : this.musicMode === 'entity'
              ? 1650
              : 1450;

    // Lucid = crisp open clarity; Hyperspace = resonant psychedelic sweep
    const openFreq = modeBase + this.intensity * 1900 + (isHyper ? -180 : 320);
    const targetFreq =
      this.slowMoAmt > 0.08
        ? Math.max(290, openFreq * (1 - this.slowMoAmt * 0.86))
        : openFreq;
    const baseQ = isHyper ? 2.85 : 1.15;
    const targetQ = this.slowMoAmt > 0.08 ? baseQ + 1.2 : baseQ + this.intensity * 0.75;

    this.musicFilter.frequency.setTargetAtTime(targetFreq, now, tc);
    this.musicFilter.Q.setTargetAtTime(targetQ, now, tc);

    if (this.delayL && this.delayR) {
      const stretch = 1 + this.slowMoAmt * 0.35;
      const baseL = isHyper ? 0.295 : 0.255;
      const baseR = isHyper ? 0.445 : 0.382;
      this.delayL.delayTime.setTargetAtTime(baseL * stretch, now, 0.14);
      this.delayR.delayTime.setTargetAtTime(baseR * stretch, now, 0.14);
    }

    if (this.delaySend && this.delayFbL && this.delayFbR) {
      this.delaySend.gain.setTargetAtTime(isHyper ? 0.42 : 0.18, now, 0.14);
      this.delayFbL.gain.setTargetAtTime(isHyper ? 0.48 : 0.22, now, 0.14);
      this.delayFbR.gain.setTargetAtTime(isHyper ? 0.48 : 0.22, now, 0.14);
    }

    if (this.shimmerGain) {
      this.shimmerGain.gain.setTargetAtTime(isHyper ? 0.34 : 0.0, now, 0.16);
    }

    if (this.hyperPadBus) {
      this.hyperPadBus.gain.setTargetAtTime(isHyper ? 0.42 : 0.0, now, 0.22);
    }
  }

  public setMusicMode(mode: MusicMode) {
    if (this.musicMode === mode) return;
    this.musicMode = mode;
    this.applyMusicModeMix(false);
    this.applyAtmosphere(false);
  }

  private applyMusicModeMix(immediate: boolean) {
    if (!this.ctx || !this.padBus || !this.drumBus || !this.bassBus || !this.arpBus || !this.leadBus) {
      return;
    }
    const now = this.ctx.currentTime;
    const tc = immediate ? 0.01 : 0.35;
    const isHyper = this.frequency === 'hyperspace';

    let pad = 0.24;
    let drum = 0.0;
    let bass = 0.16;
    let arp = 0.18;
    let lead = 0.0;
    let reverb = 0.36;

    switch (this.musicMode) {
      case 'title':
      case 'explore':
        // Same dreamy, quiet, cozy ambient vibe for both Title and Between-Levels!
        pad = 0.25;
        drum = 0.0;
        bass = 0.16;
        arp = 0.17;
        lead = 0.0;
        reverb = 0.44;
        break;
      case 'entity':
        pad = 0.24;
        drum = 0.0;
        bass = 0.10;
        arp = 0.14;
        lead = 0.18;
        reverb = 0.50;
        break;
      case 'combat':
        // Vibrant shimmering arpeggios of the same chords + clean groove (no harsh lead!)
        pad = 0.22;
        drum = 0.22;
        bass = 0.24;
        arp = 0.29;
        lead = 0.0;
        reverb = 0.38;
        break;
      case 'boss':
        pad = 0.24;
        drum = 0.26;
        bass = 0.26;
        arp = 0.32;
        lead = 0.0;
        reverb = 0.40;
        break;
    }

    const freqReverbMul = isHyper ? 1.32 : 0.88;
    this.padBus.gain.setTargetAtTime(pad * (isHyper ? 1.12 : 0.96), now, tc);
    this.drumBus.gain.setTargetAtTime(drum, now, tc);
    this.bassBus.gain.setTargetAtTime(bass, now, tc);
    this.arpBus.gain.setTargetAtTime(arp * (isHyper ? 1.12 : 1.0), now, tc);
    this.leadBus.gain.setTargetAtTime(lead, now, tc);
    if (this.musicReverbSend) {
      this.musicReverbSend.gain.setTargetAtTime(Math.min(0.68, reverb * freqReverbMul), now, tc);
    }
  }

  private getStepDurationSeconds(): number {
    let bpm = 96;
    switch (this.musicMode) {
      case 'title':
      case 'explore':
        bpm = 94;
        break;
      case 'entity':
        bpm = 84;
        break;
      case 'combat': {
        const phaseDelta = this.dosePhase === 'comeup' ? -6 : this.dosePhase === 'peak' ? 8 : -4;
        bpm = 122 + phaseDelta + this.breathChain * 3;
        break;
      }
      case 'boss':
        bpm = 130 + this.breathChain * 2;
        break;
    }
    const slowScale = 1 + this.slowMoAmt * 0.42;
    return (60 / bpm / 4) * slowScale; // 16th note
  }

  private startSequencer() {
    if (this.schedulerTimer !== null || !this.ctx) return;
    this.nextStepTime = this.ctx.currentTime + 0.05;
    this.schedulerTimer = window.setInterval(() => {
      if (this.muted || this.appHidden || !this.ctx || this.ctx.state !== 'running') {
        if (this.ctx) this.nextStepTime = this.ctx.currentTime + 0.05;
        return;
      }
      const lookahead = 0.11;
      let guard = 0;
      while (this.nextStepTime < this.ctx.currentTime + lookahead && guard < 8) {
        const stepDur = this.getStepDurationSeconds();
        const swingOffset = this.step % 2 === 1 ? stepDur * 0.06 : 0;
        this.scheduleStep(this.step, this.nextStepTime + swingOffset);
        this.nextStepTime += stepDur;
        this.step = (this.step + 1) % 256; // 16-bar evolving cycle (Phrase A + Phrase B)
        guard++;
      }
    }, 25);
  }

  private scheduleStep(s: number, time: number) {
    if (!this.ctx) return;
    const totalBar = Math.floor(s / 16);
    const prog = this.chapterTier === 2 ? PROGRESSION_CH2_BARS : PROGRESSION_8_BARS;
    const barIdx = totalBar % prog.length;
    const isPhraseB = totalBar >= 8;
    const barStep = s % 16;
    const bar = prog[barIdx];
    const pitchShift = this.slowMoAmt > 0.1 ? 1 - this.slowMoAmt * 0.14 : 1.0;

    // 1. Lush warm pad chords (identical harmonic bed across Title, Explore, and Combat!)
    if (barStep === 0) {
      const barDur = this.getStepDurationSeconds() * 16;
      this.triggerJunoPad(bar.pad, time, barDur, pitchShift);
    }

    // 2. Clean, warm driving groove in Combat & Boss
    if (this.musicMode === 'combat' || this.musicMode === 'boss') {
      const isBoss = this.musicMode === 'boss';
      if (
        barStep === 0 ||
        barStep === 6 ||
        barStep === 10 ||
        (isBoss && (barStep === 14 || barStep === 3)) ||
        (isPhraseB && barStep === 14 && barIdx % 2 === 1)
      ) {
        this.triggerKick(time, barStep === 0 ? 0.85 : 0.62);
      }
      if (barStep === 4 || barStep === 12) {
        this.triggerGatedSnare(time, 0.72);
      } else if (isPhraseB && barStep === 15) {
        this.triggerGatedSnare(time, 0.25);
      }
      if (barStep % 2 === 0 || barStep === 7 || barStep === 15) {
        const open = barStep === 2 || barStep === 14;
        const vel = barStep % 4 === 2 ? 0.5 : barStep % 2 === 0 ? 0.34 : 0.22;
        this.triggerHiHat(time, vel, open);
      }
      // Turnaround percussion fills at the end of Bar 3 & Bar 7
      if (barIdx % 4 === 3 && barStep >= 12) {
        const fillVel = 0.28 + (barStep - 12) * 0.1;
        this.triggerGatedSnare(time, fillVel * 0.65);
        if (this.loopTier >= 2 && barStep === 14) {
          this.triggerHiHat(time, 0.55, true);
        }
      }
    }

    // 3. Round warm sub-bass anchoring the chords
    if (this.musicMode === 'combat' || this.musicMode === 'boss') {
      if (barStep === 0 || barStep === 6 || barStep === 10 || barStep === 14) {
        const oct = barStep === 14 && isPhraseB ? 2 : 1;
        this.triggerMoogBass(bar.root * oct * pitchShift, time, 0.28, barStep === 0 ? 0.84 : 0.62);
      }
    } else if (barStep === 0 || barStep === 8) {
      // Same quiet, gentle root pulse on both Title and Between-Levels!
      this.triggerMoogBass(bar.root * pitchShift, time, 0.62, barStep === 0 ? 0.56 : 0.38);
    }

    // 4. Vibrant, cascading chord arpeggios in Combat/Boss — and delicate sparse plucks in Title/Explore!
    if (this.musicMode === 'combat' || this.musicMode === 'boss') {
      // Shimmering 16th-note chord arpeggio pattern with breathing gaps so it sparkles & drives!
      const arpPattern = isPhraseB
        ? [1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1]
        : [1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1];
      if (arpPattern[barStep]) {
        const noteIdx = (barStep + (isPhraseB ? 2 : 0)) % bar.arp.length;
        // Octave sparkle on upper Phrase B accents or high intensity
        const octLift =
          (barStep === 6 || barStep === 14) && (isPhraseB || this.intensity > 0.65) ? 2.0 : 1.0;
        const freq = bar.arp[noteIdx] * octLift * pitchShift;
        this.triggerArpNote(freq, time, 0.26);
      }
      // Loop II+ evolving counter-arp shimmer on off-beats
      if (this.loopTier >= 2 && (barStep === 3 || barStep === 11)) {
        const sparkIdx = (barIdx + (barStep === 3 ? 2 : 5)) % bar.arp.length;
        this.triggerGlassBell(bar.arp[sparkIdx] * 2 * pitchShift, time, 0.65);
      }
      // Subtle high crystalline bell sparkle on Phrase B downbeats
      if (isPhraseB && barStep === 0 && barIdx % 2 === 0) {
        this.triggerGlassBell(bar.arp[4] * 2 * pitchShift, time, 1.15);
      }
    } else if (this.musicMode === 'title' || this.musicMode === 'explore') {
      // Same calm, dreamy between-levels atmosphere on Title too!
      if (barStep === 0 || barStep === 6 || barStep === 12) {
        const idx = barStep === 0 ? 0 : barStep === 6 ? 3 : 5;
        this.triggerArpNote(bar.arp[idx] * pitchShift, time, 0.58);
      }
      if (barStep === 0 && barIdx % 2 === 1) {
        this.triggerGlassBell(bar.arp[3] * 2 * pitchShift, time, 1.45);
      }
    } else if (this.musicMode === 'entity') {
      if (barStep === 0 || barStep === 6 || barStep === 10) {
        const idx = barStep === 0 ? 0 : barStep === 6 ? 3 : 5;
        const note = bar.arp[idx] * (barIdx % 2 === 0 ? 2 : 1) * pitchShift;
        this.triggerGlassBell(note, time, 1.15);
      }
    }
  }

  private triggerJunoPad(notes: number[], time: number, dur: number, pitchShift: number) {
    if (!this.ctx || !this.padBus) return;
    const ctx = this.ctx;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const baseCut = this.musicMode === 'combat' || this.musicMode === 'boss' ? 1150 : 880;
    filter.frequency.setValueAtTime(baseCut * 0.7, time);
    filter.frequency.linearRampToValueAtTime(baseCut * 1.25, time + dur * 0.5);
    filter.frequency.linearRampToValueAtTime(baseCut * 0.75, time + dur);
    filter.Q.value = 1.4;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(0.16, time + Math.min(0.65, dur * 0.25));
    env.gain.setValueAtTime(0.14, time + Math.max(0.7, dur * 0.72));
    env.gain.exponentialRampToValueAtTime(0.0005, time + dur + 0.55);

    filter.connect(env);
    env.connect(this.padBus);

    for (const freq of notes) {
      const f = freq * pitchShift;
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      o1.type = 'sawtooth';
      o2.type = 'triangle';
      o1.frequency.setValueAtTime(f, time);
      o2.frequency.setValueAtTime(f, time);
      o1.detune.setValueAtTime(-9, time);
      o2.detune.setValueAtTime(9, time);

      const vg = ctx.createGain();
      vg.gain.value = 1 / Math.max(1, notes.length * 1.3);
      o1.connect(vg);
      o2.connect(vg);
      vg.connect(filter);

      o1.start(time);
      o2.start(time);
      o1.stop(time + dur + 0.6);
      o2.stop(time + dur + 0.6);
    }

    // Ethereal upper-octave fifth harmonic choral shimmer (audible in Hyperspace Breakthrough)
    if (this.hyperPadBus && notes.length > 0) {
      const root = notes[0] * pitchShift;
      const top = notes[Math.min(2, notes.length - 1)] * pitchShift;
      const choirTones = [
        { freq: root * 3.0, detune: -6, amp: 0.075, type: 'sine' as OscillatorType },     // Octave + fifth
        { freq: root * 3.0, detune: 6, amp: 0.06, type: 'triangle' as OscillatorType },  // Choral shimmer pair
        { freq: root * 6.0, detune: 4, amp: 0.038, type: 'sine' as OscillatorType },     // Double-octave + fifth air
        { freq: top * 2.0, detune: -5, amp: 0.042, type: 'sine' as OscillatorType },     // Upper chord octave halo
      ];

      const choirFilt = ctx.createBiquadFilter();
      choirFilt.type = 'bandpass';
      choirFilt.frequency.setValueAtTime(1150, time);
      choirFilt.frequency.linearRampToValueAtTime(1850, time + dur * 0.55);
      choirFilt.frequency.linearRampToValueAtTime(1250, time + dur);
      choirFilt.Q.value = 0.85;

      const choirEnv = ctx.createGain();
      choirEnv.gain.setValueAtTime(0.0001, time);
      choirEnv.gain.linearRampToValueAtTime(0.85, time + Math.min(0.8, dur * 0.32));
      choirEnv.gain.setValueAtTime(0.75, time + Math.max(0.85, dur * 0.72));
      choirEnv.gain.exponentialRampToValueAtTime(0.0004, time + dur + 0.62);

      choirFilt.connect(choirEnv);
      choirEnv.connect(this.hyperPadBus);

      for (const ct of choirTones) {
        const osc = ctx.createOscillator();
        const cg = ctx.createGain();
        osc.type = ct.type;
        osc.frequency.setValueAtTime(ct.freq, time);
        osc.detune.setValueAtTime(ct.detune, time);
        cg.gain.value = ct.amp;
        osc.connect(cg);
        cg.connect(choirFilt);
        osc.start(time);
        osc.stop(time + dur + 0.65);
      }
    }
  }

  private triggerKick(time: number, vel: number) {
    if (!this.ctx || !this.drumBus) return;
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(160, time);
    o.frequency.exponentialRampToValueAtTime(44, time + 0.068);
    o.frequency.exponentialRampToValueAtTime(34, time + 0.22);

    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(0.85 * vel, time + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.26);

    o.connect(g);
    g.connect(this.drumBus);
    o.start(time);
    o.stop(time + 0.28);

    // Subtle analog punch click
    const click = ctx.createOscillator();
    const cg = ctx.createGain();
    click.type = 'triangle';
    click.frequency.setValueAtTime(1100, time);
    click.frequency.exponentialRampToValueAtTime(180, time + 0.02);
    cg.gain.setValueAtTime(0.24 * vel, time);
    cg.gain.exponentialRampToValueAtTime(0.001, time + 0.022);
    click.connect(cg);
    cg.connect(this.drumBus);
    click.start(time);
    click.stop(time + 0.025);
  }

  private triggerGatedSnare(time: number, vel: number) {
    if (!this.ctx || !this.drumBus || !this.noiseBuffer) return;
    const ctx = this.ctx;

    // Warm woody rimshot body (replaces harsh 80s gated snare)
    const body = ctx.createOscillator();
    const bg = ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(340, time);
    body.frequency.exponentialRampToValueAtTime(165, time + 0.045);
    bg.gain.setValueAtTime(0.26 * vel, time);
    bg.gain.exponentialRampToValueAtTime(0.001, time + 0.075);
    body.connect(bg);
    bg.connect(this.drumBus);
    body.start(time);
    body.stop(time + 0.085);

    // Soft brushed snare swish
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1450, time);
    bp.Q.value = 1.1;

    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.001, time);
    ng.gain.linearRampToValueAtTime(0.2 * vel, time + 0.006);
    ng.gain.exponentialRampToValueAtTime(0.001, time + 0.11);

    src.connect(bp);
    bp.connect(ng);
    ng.connect(this.drumBus);
    if (this.musicReverbSend) ng.connect(this.musicReverbSend);
    src.start(time, Math.random() * 0.5, 0.14);
  }

  private triggerHiHat(time: number, vel: number, open: boolean) {
    if (!this.ctx || !this.drumBus || !this.noiseBuffer) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    // Muted warm vinyl shaker instead of piercing 7.2kHz hat
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(4600, time);
    bp.Q.value = 0.9;

    const g = ctx.createGain();
    const dur = open ? 0.095 : 0.032;
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(0.14 * vel, time + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0008, time + dur);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.drumBus);
    src.start(time, Math.random() * 0.8, dur + 0.02);
  }

  private triggerMoogBass(freq: number, time: number, dur: number, vel: number) {
    if (!this.ctx || !this.bassBus) return;
    const ctx = this.ctx;

    // Liquid psy-dub bass: pure sub sine + resonant filter-swept triangle
    const fundamental = ctx.createOscillator();
    const warm = ctx.createOscillator();
    fundamental.type = 'sine';
    warm.type = 'triangle';
    fundamental.frequency.setValueAtTime(freq, time);
    warm.frequency.setValueAtTime(freq * 2, time);

    // Slow bar-phased filter breathing so the bass squelches & morphs organically!
    const sweep = 0.5 + 0.5 * Math.sin(time * 0.55);
    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.Q.value = 3.2 + sweep * 2.2;
    lpf.frequency.setValueAtTime(340 + sweep * 420 + this.intensity * 260, time);
    lpf.frequency.exponentialRampToValueAtTime(140, time + Math.min(0.26, dur));

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(0.32 * vel, time + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);

    const warmGain = ctx.createGain();
    warmGain.gain.value = 0.42;

    fundamental.connect(g);
    warm.connect(warmGain);
    warmGain.connect(lpf);
    lpf.connect(g);
    g.connect(this.bassBus);

    fundamental.start(time);
    warm.start(time);
    fundamental.stop(time + dur + 0.03);
    warm.stop(time + dur + 0.03);
  }

  private triggerArpNote(freq: number, time: number, dur: number) {
    if (!this.ctx || !this.arpBus) return;
    const ctx = this.ctx;

    // Vibrant crystalline harp / Rhodes arpeggio pluck (warm body + shimmering octave tine)
    const body = ctx.createOscillator();
    const shimmer = ctx.createOscillator();
    body.type = 'triangle';
    shimmer.type = 'sine';
    body.frequency.setValueAtTime(freq, time);
    shimmer.frequency.setValueAtTime(freq * 2, time);

    const shimGain = ctx.createGain();
    shimGain.gain.setValueAtTime(0.11, time);
    shimGain.gain.exponentialRampToValueAtTime(0.001, time + Math.min(0.16, dur * 0.55));

    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(2400 + this.intensity * 900, time);
    f.frequency.exponentialRampToValueAtTime(820, time + dur + 0.08);
    f.Q.value = 1.2;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(0.17, time + 0.007);
    g.gain.exponentialRampToValueAtTime(0.0008, time + dur + 0.14);

    body.connect(f);
    shimmer.connect(shimGain);
    shimGain.connect(f);
    f.connect(g);
    g.connect(this.arpBus);

    body.start(time);
    shimmer.start(time);
    body.stop(time + dur + 0.16);
    shimmer.stop(time + dur + 0.16);
  }

  private triggerLeadNote(freq: number, time: number, dur: number) {
    if (!this.ctx || !this.leadBus) return;
    const ctx = this.ctx;

    // Hypnotic eastern-psychedelic bansuri / liquid synth lead with micro-glide & swirling LFO
    const o1 = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    o1.type = 'sine';
    o2.type = 'triangle';
    o1.frequency.setValueAtTime(freq * 0.96, time);
    o1.frequency.exponentialRampToValueAtTime(freq, time + 0.055);
    o2.frequency.setValueAtTime(freq * 0.96, time);
    o2.frequency.exponentialRampToValueAtTime(freq, time + 0.055);
    o2.detune.setValueAtTime(8, time);

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 5.2;
    lfoGain.gain.value = 4.2;
    lfo.connect(lfoGain);
    lfoGain.connect(o1.frequency);
    lfoGain.connect(o2.frequency);

    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(1950, time);
    filt.frequency.exponentialRampToValueAtTime(780, time + dur);
    filt.Q.value = 1.8;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(0.13, time + 0.045);
    g.gain.setValueAtTime(0.1, time + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0008, time + dur + 0.22);

    o1.connect(filt);
    o2.connect(filt);
    filt.connect(g);
    g.connect(this.leadBus);

    lfo.start(time);
    o1.start(time);
    o2.start(time);
    lfo.stop(time + dur + 0.24);
    o1.stop(time + dur + 0.24);
    o2.stop(time + dur + 0.24);
  }

  private triggerGlassBell(freq: number, time: number, dur: number) {
    if (!this.ctx || !this.leadBus) return;
    const ctx = this.ctx;
    const partials = [
      { mul: 1, amp: 0.16, d: dur },
      { mul: 2.0, amp: 0.08, d: dur * 0.75 },
      { mul: 2.756, amp: 0.05, d: dur * 0.45 },
    ];
    for (const p of partials) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(freq * p.mul, time);
      g.gain.setValueAtTime(0.0005, time);
      g.gain.linearRampToValueAtTime(p.amp, time + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0004, time + p.d);
      o.connect(g);
      g.connect(this.leadBus);
      o.start(time);
      o.stop(time + p.d + 0.03);
    }
  }

  // ===========================================================================
  // COMBAT & UI SFX (noise bursts + pitch envelopes + reverb sends)
  // ===========================================================================

  private tone(
    freq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    slideTo?: number,
    reverbAmt = 0.22,
    delayOffset = 0,
    pan = 0
  ) {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + delayOffset;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g);
    if (pan !== 0 && typeof ctx.createStereoPanner === 'function') {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      g.connect(p);
      p.connect(this.sfxBus);
    } else {
      g.connect(this.sfxBus);
    }
    if (reverbAmt > 0 && this.sfxReverbSend) {
      const rg = ctx.createGain();
      rg.gain.value = reverbAmt;
      g.connect(rg);
      rg.connect(this.sfxReverbSend);
    }
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private noiseBurst(
    dur: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    q: number,
    vol: number,
    reverbAmt = 0.3,
    delayOffset = 0,
    pan = 0
  ) {
    if (this.muted || !this.ctx || !this.sfxBus || !this.noiseBuffer) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + delayOffset;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filt = ctx.createBiquadFilter();
    filt.type = filterType;
    filt.Q.value = q;
    filt.frequency.setValueAtTime(Math.max(40, freqStart), t);
    filt.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);

    src.connect(filt);
    filt.connect(g);
    if (pan !== 0 && typeof ctx.createStereoPanner === 'function') {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      g.connect(p);
      p.connect(this.sfxBus);
    } else {
      g.connect(this.sfxBus);
    }
    if (reverbAmt > 0 && this.sfxReverbSend) {
      const rg = ctx.createGain();
      rg.gain.value = reverbAmt;
      g.connect(rg);
      rg.connect(this.sfxReverbSend);
    }
    src.start(t, Math.random() * 0.6, dur + 0.02);
  }

  public slash(comboIdx: number) {
    const base = [460, 560, 700][comboIdx % 3];
    // Clean air-cut whoosh + subtle steel harmonic (no 8-bit sawtooth)
    this.noiseBurst(0.1, 'bandpass', base * 4.2, base * 0.7, 1.8, 0.26, 0.32);
    this.noiseBurst(0.045, 'highpass', 3600, 6200, 1.1, 0.11, 0.36);
    this.tone(120 + (comboIdx % 3) * 18, 0.075, 'sine', 0.14, 52, 0.18);
    this.tone(base * 2.0, 0.06, 'sine', 0.055, base * 1.88, 0.34);
  }

  public deflect() {
    // Crisp resonant glass-steel chime + spark transient
    this.noiseBurst(0.032, 'highpass', 3800, 6800, 1.2, 0.24, 0.42);
    this.tone(1480, 0.24, 'sine', 0.18, 1475, 0.62);
    this.tone(2637, 0.18, 'sine', 0.11, 2630, 0.65);
    this.tone(3520, 0.12, 'triangle', 0.06, 3500, 0.7);
    this.tone(165, 0.08, 'sine', 0.16, 62, 0.18);
  }

  public cast() {
    // Punchy crystal sidearm / rail-pistol shot: crisp crack + sub-kick + glassy chamber ping (zero NES pew)
    this.noiseBurst(0.024, 'highpass', 2600, 5800, 1.0, 0.34, 0.22);
    this.noiseBurst(0.068, 'bandpass', 1800, 380, 1.3, 0.28, 0.28);
    this.tone(175, 0.078, 'sine', 0.34, 44, 0.16);
    this.tone(2349.32, 0.095, 'sine', 0.065, 2340, 0.5, 0.004);
    this.tone(1174.66, 0.06, 'triangle', 0.045, 1170, 0.38, 0.002);
  }

  public dash() {
    // Silky layered air-whoosh (no retro pitch-slide bleep)
    this.noiseBurst(0.135, 'bandpass', 1550, 260, 1.5, 0.24, 0.34);
    this.noiseBurst(0.11, 'lowpass', 620, 140, 1.1, 0.18, 0.26);
    this.tone(96, 0.09, 'sine', 0.12, 48, 0.18);
  }

  public hit(crit = false) {
    // Tactile low-end thump + crisp glass/flesh impact transient
    this.noiseBurst(crit ? 0.075 : 0.052, 'bandpass', crit ? 2200 : 1350, 260, 1.3, crit ? 0.28 : 0.2, 0.26);
    this.tone(crit ? 155 : 128, crit ? 0.1 : 0.08, 'sine', crit ? 0.3 : 0.24, 40, 0.16);
    if (crit) {
      this.noiseBurst(0.045, 'highpass', 3600, 6400, 1.2, 0.16, 0.45);
      this.tone(1760, 0.16, 'sine', 0.12, 1756, 0.58);
      this.tone(2637, 0.12, 'sine', 0.075, 2630, 0.62, 0.01);
    }
  }

  public hurt() {
    // Heavy muffled sub-impact + subtle glassy dissonance (zero 8-bit buzz)
    this.noiseBurst(0.16, 'lowpass', 720, 120, 1.2, 0.3, 0.32);
    this.tone(102, 0.24, 'sine', 0.32, 34, 0.25);
    this.tone(220, 0.18, 'sine', 0.11, 185, 0.35);
    this.tone(233.08, 0.16, 'sine', 0.09, 196, 0.35);
  }

  public breakthrough() {
    // Lush harmonic swell + deep sub-bass bloom
    this.noiseBurst(0.45, 'bandpass', 260, 2600, 1.8, 0.16, 0.65);
    this.tone(73.42, 0.6, 'sine', 0.26, 36.71, 0.5);
    [146.83, 220, 293.66, 349.23, 440, 587.33].forEach((f, i) => {
      this.tone(f, 0.48, 'sine', 0.1, f * 1.003, 0.68, i * 0.042);
    });
  }

  public hexClick(connect = true) {
    // Subtle tactile glass/wood micro-tap (no retro bleep slide)
    this.noiseBurst(0.016, 'highpass', 3200, 5200, 1.2, 0.055, 0.16);
    this.tone(connect ? 587.33 : 392.0, 0.065, 'sine', 0.095, connect ? 587.33 : 392.0, 0.28);
    if (connect) {
      this.tone(1174.66, 0.045, 'sine', 0.04, 1174.66, 0.32, 0.008);
    }
  }

  public sfxSlash(comboIdx = 0): void {
    this.slash(comboIdx);
  }

  public sfxCast(): void {
    this.cast();
  }

  public sfxDash(): void {
    this.dash();
  }

  public sfxHit(crit = false): void {
    this.hit(crit);
  }

  public sfxKill(): void {
    // Crisp crystalline shatter + clean sub release
    this.noiseBurst(0.09, 'bandpass', 2800, 520, 1.5, 0.24, 0.45);
    this.noiseBurst(0.14, 'highpass', 3800, 6800, 1.3, 0.13, 0.55, 0.015);
    this.tone(138, 0.16, 'sine', 0.24, 42, 0.25);
    this.tone(1174.66, 0.18, 'sine', 0.095, 1172, 0.58, 0.018);
    this.tone(1760.0, 0.15, 'sine', 0.065, 1756, 0.62, 0.04);
  }

  public sfxParry(): void {
    this.deflect();
  }

  public sfxHurt(): void {
    this.hurt();
  }

  public sfxUi(positive = true): void {
    this.hexClick(positive);
  }

  public sfxBoss(): void {
    this.noiseBurst(0.42, 'lowpass', 760, 120, 1.5, 0.24, 0.6);
    this.tone(55.0, 0.7, 'sine', 0.3, 36.71, 0.55);
    this.tone(110.0, 0.58, 'triangle', 0.14, 73.42, 0.62, 0.03);
    this.tone(293.66, 0.46, 'sine', 0.1, 277.18, 0.68, 0.08);
  }

  public sfxPhaseFlip(to: FrequencyMode): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    if (to === 'hyperspace') {
      this.noiseBurst(0.15, 'bandpass', 1100, 4400, 2.4, 0.2, 0.5);
      this.tone(293.66, 0.2, 'sine', 0.13, 293.66, 0.55);
      this.tone(440.0, 0.22, 'sine', 0.11, 440.0, 0.6, 0.025);
      this.tone(587.33, 0.24, 'triangle', 0.09, 587.33, 0.64, 0.05);
      this.tone(880.0, 0.26, 'sine', 0.07, 880.0, 0.68, 0.075);
    } else {
      this.noiseBurst(0.13, 'bandpass', 3800, 760, 2.4, 0.18, 0.34);
      this.tone(587.33, 0.14, 'sine', 0.12, 587.33, 0.36);
      this.tone(293.66, 0.18, 'sine', 0.14, 293.66, 0.3, 0.035);
    }
  }

  public sfxRealityDrop(): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    this.noiseBurst(0.28, 'bandpass', 2400, 180, 1.8, 0.22, 0.52);
    this.tone(125, 0.34, 'sine', 0.32, 34, 0.3, 0.12);
    this.noiseBurst(0.14, 'lowpass', 380, 70, 1.3, 0.22, 0.35, 0.12);
    this.tone(1174.66, 0.26, 'sine', 0.11, 1174.66, 0.65, 0.16);
    this.tone(1760.0, 0.28, 'sine', 0.1, 1760.0, 0.68, 0.21);
  }

  public sfxPrismSplit(): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // Crystalline 3-note harmonic shimmer chord when Cast splits through a Prism Mirror
    this.noiseBurst(0.05, 'bandpass', 3800, 6800, 3.8, 0.11, 0.55);
    const notes = [1174.66, 1760.0, 2349.32];
    const pans = [-0.48, 0, 0.48];

    notes.forEach((freq, idx) => {
      const t = now + idx * 0.022;
      const dur = 0.26;
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      o1.type = 'sine';
      o2.type = 'sine';
      o1.frequency.setValueAtTime(freq, t);
      o2.frequency.setValueAtTime(freq * 2.0, t);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0008, t);
      g.gain.linearRampToValueAtTime(0.1, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0006, t + dur);

      const g2 = ctx.createGain();
      g2.gain.value = 0.24;

      o1.connect(g);
      o2.connect(g2);
      g2.connect(g);

      if (typeof ctx.createStereoPanner === 'function') {
        const p = ctx.createStereoPanner();
        p.pan.value = pans[idx];
        g.connect(p);
        p.connect(this.sfxBus!);
      } else {
        g.connect(this.sfxBus!);
      }

      if (this.sfxReverbSend) {
        const rg = ctx.createGain();
        rg.gain.value = 0.68;
        g.connect(rg);
        rg.connect(this.sfxReverbSend);
      }

      o1.start(t);
      o2.start(t);
      o1.stop(t + dur + 0.02);
      o2.stop(t + dur + 0.02);
    });
  }

  public sfxSlashCombo(step: 1 | 2 | 3, weapon: 'blade' | 'daggers' | 'scythe' = 'blade'): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const pitchMul = weapon === 'daggers' ? 1.38 : weapon === 'scythe' ? 0.68 : 1.0;
    const durMul = weapon === 'daggers' ? 0.72 : weapon === 'scythe' ? 1.35 : 1.0;
    const subMul = weapon === 'daggers' ? 0.85 : weapon === 'scythe' ? 1.25 : 1.0;

    if (step === 1) {
      // Clean steel air-cut whoosh + tight low weight + subtle glass edge
      this.noiseBurst(0.105 * durMul, 'bandpass', 2400 * pitchMul, 380 * pitchMul, 1.7, 0.26, 0.32, 0, -0.18);
      this.noiseBurst(0.048 * durMul, 'highpass', 3600 * pitchMul, 6200 * pitchMul, 1.2, 0.12, 0.36, 0.004, -0.1);
      this.tone(132 * Math.min(1.2, pitchMul), 0.08 * durMul, 'sine', 0.16 * subMul, 48, 0.2, 0, -0.1);
      this.tone(1174.66 * pitchMul, 0.1 * durMul, 'sine', 0.055, 1140 * pitchMul, 0.42, 0.008, 0.15);
      return;
    }

    if (step === 2) {
      // Crisper elevated return slice
      const elev = 1.15;
      this.noiseBurst(0.09 * durMul, 'bandpass', 3100 * pitchMul * elev, 560 * pitchMul, 2.0, 0.28, 0.34, 0, 0.2);
      this.noiseBurst(0.042 * durMul, 'highpass', 4200 * pitchMul, 7000 * pitchMul, 1.4, 0.14, 0.4, 0.004, 0.14);
      this.tone(152 * Math.min(1.2, pitchMul), 0.075 * durMul, 'sine', 0.17 * subMul, 54, 0.22, 0, 0.12);
      this.tone(1480 * pitchMul, 0.095 * durMul, 'sine', 0.065, 1440 * pitchMul, 0.46, 0.006, -0.16);
      return;
    }

    // Step 3: HEAVY FINISHER CLEAVE — deep sine sub-thump + wide air cleave + warm filtered harmonic chord
    const cleaveDur = Math.max(0.26, 0.3 * durMul);
    this.tone(96, cleaveDur, 'sine', 0.34 * subMul, 32, 0.32, 0, 0);
    this.noiseBurst(0.22 * durMul, 'lowpass', 1500 * pitchMul, 150, 1.3, 0.28, 0.5, 0, 0);
    this.noiseBurst(0.17 * durMul, 'bandpass', 3600 * pitchMul, 320 * pitchMul, 1.6, 0.26, 0.56, 0.008, 0);

    // Warm filtered metallic resonance chord (triangle + sine only, zero harsh sawtooth)
    const chordRoot = 293.66 * pitchMul;
    const intervals = [
      { mul: 1.0, type: 'triangle' as OscillatorType, amp: 0.1, pan: -0.32 },
      { mul: 1.5, type: 'sine' as OscillatorType, amp: 0.1, pan: 0.32 },
      { mul: 2.0, type: 'sine' as OscillatorType, amp: 0.075, pan: -0.16 },
      { mul: 3.0, type: 'sine' as OscillatorType, amp: 0.055, pan: 0.16 },
    ];
    const chordDur = 0.36 * Math.max(0.85, durMul * 0.9);
    const bp = ctx.createBiquadFilter();
    bp.type = 'lowpass';
    bp.Q.value = 1.1;
    bp.frequency.setValueAtTime(Math.max(200, 2200 * pitchMul), now);
    bp.frequency.exponentialRampToValueAtTime(Math.max(140, 680 * pitchMul), now + chordDur);

    const chordGain = ctx.createGain();
    chordGain.gain.setValueAtTime(0.001, now);
    chordGain.gain.linearRampToValueAtTime(0.7, now + 0.008);
    chordGain.gain.exponentialRampToValueAtTime(0.0006, now + chordDur);

    bp.connect(chordGain);
    chordGain.connect(this.sfxBus);
    if (this.sfxReverbSend) {
      const rg = ctx.createGain();
      rg.gain.value = 0.72;
      chordGain.connect(rg);
      rg.connect(this.sfxReverbSend);
    }

    for (const voice of intervals) {
      const osc = ctx.createOscillator();
      const vg = ctx.createGain();
      osc.type = voice.type;
      osc.frequency.setValueAtTime(chordRoot * voice.mul, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, chordRoot * voice.mul * 0.96), now + chordDur);
      vg.gain.value = voice.amp;
      osc.connect(vg);
      if (typeof ctx.createStereoPanner === 'function') {
        const p = ctx.createStereoPanner();
        p.pan.value = voice.pan;
        vg.connect(p);
        p.connect(bp);
      } else {
        vg.connect(bp);
      }
      osc.start(now);
      osc.stop(now + chordDur + 0.03);
    }
  }

  public sfxArmorHit(): void {
    // Crisp crystalline deflection ping (no sawtooth)
    this.noiseBurst(0.03, 'highpass', 4200, 7600, 1.3, 0.2, 0.34, 0, 0);
    this.tone(1567.98, 0.14, 'sine', 0.14, 1560, 0.45, 0, -0.16);
    this.tone(2637.02, 0.11, 'sine', 0.1, 2630, 0.48, 0.004, 0.16);
    this.tone(175, 0.065, 'sine', 0.14, 72, 0.18, 0, 0);
  }

  public sfxArmorBreak(): void {
    // Dramatic glass/crystal shatter burst + deep sub-impact drop
    this.tone(120, 0.4, 'sine', 0.34, 30, 0.38, 0, 0);
    this.noiseBurst(0.2, 'lowpass', 880, 95, 1.3, 0.26, 0.35, 0, 0);
    this.noiseBurst(0.075, 'bandpass', 4200, 8200, 1.2, 0.28, 0.52, 0, 0);
    this.noiseBurst(0.24, 'highpass', 3200, 6400, 1.5, 0.18, 0.6, 0.035, -0.25);

    const shards = [2349.32, 1760.0, 2960.0, 1318.51, 3520.0, 1174.66];
    shards.forEach((freq, idx) => {
      const delay = 0.012 + idx * 0.022;
      const pan = idx % 2 === 0 ? -0.55 : 0.55;
      this.tone(freq, 0.16, 'sine', 0.1, freq * 0.99, 0.62, delay, pan);
    });
  }

  public sfxLaserCharge(): void {
    // Tense rising optical synth hum (220 -> 880 Hz)
    this.tone(220, 0.52, 'sawtooth', 0.14, 880, 0.32, 0, 0);
    this.tone(220, 0.52, 'sine', 0.16, 880, 0.36, 0, 0);
    this.tone(440, 0.5, 'triangle', 0.09, 1760, 0.4, 0.02, 0);
    this.noiseBurst(0.48, 'bandpass', 440, 3200, 4.2, 0.11, 0.35, 0.02, 0);
  }

  public sfxLaserFire(): void {
    // Searing layered plasma beam discharge with gritty saw/noise tail
    this.noiseBurst(0.06, 'highpass', 2400, 7600, 1.1, 0.28, 0.4, 0, 0);
    this.tone(1320, 0.28, 'sawtooth', 0.2, 165, 0.42, 0, -0.12);
    this.tone(1348, 0.26, 'sawtooth', 0.16, 172, 0.42, 0.004, 0.12);
    this.tone(185, 0.18, 'square', 0.18, 48, 0.28, 0, 0);
    this.noiseBurst(0.36, 'bandpass', 3600, 540, 2.1, 0.24, 0.5, 0.015, 0);
  }

  public sfxMortarLaunch(): void {
    // Resonant pneumatic tube thump
    this.noiseBurst(0.11, 'bandpass', 260, 620, 3.2, 0.22, 0.3, 0, 0);
    this.tone(165, 0.15, 'sine', 0.28, 52, 0.25, 0, 0);
    this.tone(330, 0.12, 'triangle', 0.13, 140, 0.32, 0.006, 0);
  }

  public sfxMortarBlast(): void {
    // Heavy chemical low-end detonation + sizzling hiss
    this.tone(110, 0.42, 'sine', 0.36, 28, 0.42, 0, 0);
    this.tone(155, 0.28, 'sawtooth', 0.2, 38, 0.38, 0, 0);
    this.noiseBurst(0.24, 'lowpass', 920, 90, 1.3, 0.32, 0.45, 0, 0);
    this.noiseBurst(0.46, 'bandpass', 4800, 1900, 1.8, 0.19, 0.48, 0.03, -0.15);
    this.noiseBurst(0.38, 'highpass', 3400, 5200, 1.1, 0.12, 0.44, 0.05, 0.18);
  }

  public sfxBlink(): void {
    // Stereo phase-snap shimmer for Fold Stalker teleport
    this.noiseBurst(0.08, 'bandpass', 1800, 5600, 3.2, 0.16, 0.44, 0, -0.65);
    this.noiseBurst(0.09, 'bandpass', 5200, 1400, 3.2, 0.16, 0.48, 0.032, 0.65);
    this.tone(740, 0.11, 'sine', 0.13, 1480, 0.45, 0, -0.55);
    this.tone(1480, 0.13, 'triangle', 0.11, 2220, 0.52, 0.022, 0.55);
    this.tone(2960, 0.14, 'sine', 0.075, 1980, 0.56, 0.038, 0);
  }

  public sfxWeaponEquip(): void {
    // Crisp tactile blade-draw metallic chime
    this.noiseBurst(0.08, 'bandpass', 2200, 5400, 3.4, 0.14, 0.3, 0, -0.12);
    this.tone(880, 0.11, 'triangle', 0.13, 1174.66, 0.4, 0.015, -0.15);
    this.tone(1760, 0.16, 'sine', 0.12, 1780, 0.5, 0.035, 0.15);
    this.tone(2637.02, 0.14, 'sine', 0.075, 2650, 0.54, 0.05, 0.08);
  }

  // ===========================================================================
  // NON-VERBAL ENTITY VOCALIZATION (Hollow Knight / Katana ZERO / HLD Style)
  // ===========================================================================

  public getVoiceMode(): VoiceMode {
    return this.voiceMode;
  }

  public setVoiceMode(mode: VoiceMode): void {
    this.voiceMode = mode;
    if (mode === 'off') {
      this.stopSpeech();
    }
  }

  public cycleVoiceMode(): VoiceMode {
    const order: VoiceMode[] = ['entity', 'subtle', 'off'];
    const next = order[(order.indexOf(this.voiceMode) + 1) % order.length];
    this.voiceMode = next;
    this.stopSpeech();
    return this.voiceMode;
  }

  public stopSpeech() {
    this.speechSeq++;
    for (const id of this.speechTimers) {
      window.clearTimeout(id);
    }
    this.speechTimers = [];
    this.stopVoiceBed();
  }

  private stopVoiceBed() {
    const ctx = this.ctx;
    if (ctx) {
      const now = ctx.currentTime;
      if (this.activeBedGain) {
        try {
          this.activeBedGain.gain.cancelScheduledValues(now);
          this.activeBedGain.gain.setTargetAtTime(0.0001, now, 0.032);
        } catch {
          // ignore
        }
      }
      if (this.activeEchoGain) {
        try {
          this.activeEchoGain.gain.cancelScheduledValues(now);
          this.activeEchoGain.gain.setTargetAtTime(0.0001, now, 0.045);
        } catch {
          // ignore
        }
      }
      const stopAt = now + 0.14;
      for (const src of this.activeBedSources) {
        try {
          src.stop(stopAt);
        } catch {
          // already stopped
        }
      }
    }
    this.activeBedSources = [];
    this.activeBedGain = null;
    this.activeEchoGain = null;
  }

  private getVoiceScale(): number {
    if (this.muted || this.voiceMode === 'off') return 0;
    return this.voiceMode === 'subtle' ? 0.42 : 1.0;
  }

  public entityVoice(kind: 'mantis' | 'elf' | 'log') {
    const scale = this.getVoiceScale();
    if (scale === 0) return;
    if (!this.ctx) this.unlock();
    if (!this.ctx || !this.voiceBus) return;

    this.playCharacterSignature(kind, true, scale);
    this.voiceTick(kind);
  }

  public speakLine(kind: VoiceKind, text: string, onEnd?: () => void): void;
  public speakLine(text: string, kind: VoiceKind, onEnd?: () => void): void;
  public speakLine(arg1: VoiceKind | string, arg2: string | VoiceKind, onEnd?: () => void): void {
    const isKindFirst = arg1 === 'mantis' || arg1 === 'elf' || arg1 === 'log' || arg1 === 'boss';
    const kind: VoiceKind = (isKindFirst ? arg1 : arg2) as VoiceKind;
    const text: string = isKindFirst ? (arg2 as string) : (arg1 as string);

    this.stopSpeech();
    const seq = this.speechSeq;
    const cleaned = text.trim();
    const scale = this.getVoiceScale();

    if (scale === 0 || !cleaned) {
      const tid = window.setTimeout(() => {
        if (this.speechSeq === seq) onEnd?.();
      }, 0);
      this.speechTimers.push(tid);
      return;
    }

    if (!this.ctx) {
      this.unlock();
    }
    if (!this.ctx || !this.voiceBus) {
      const tid = window.setTimeout(() => {
        if (this.speechSeq === seq) onEnd?.();
      }, 0);
      this.speechTimers.push(tid);
      return;
    }

    this.tickStep = 0;
    this.playCharacterSignature(kind, false, scale);
    this.startVoiceBed(kind, scale);

    const holdMs = Math.min(2600, Math.max(950, cleaned.length * 22));
    const endTid = window.setTimeout(() => {
      if (this.speechSeq !== seq) return;
      this.stopVoiceBed();
      if (kind === 'log') {
        this.playLogRelease(scale);
      }
      onEnd?.();
    }, holdMs);
    this.speechTimers.push(endTid);
  }

  public voiceTick(kind: VoiceKind) {
    const scale = this.getVoiceScale();
    if (scale === 0 || !this.ctx || !this.voiceBus) return;

    const step = this.tickStep++;

    switch (kind) {
      case 'mantis': {
        // Soft chitinous mandible / observation-glass micro-tap
        const clickCenter = 2850 + ((step * 370) % 1050);
        this.voiceNoise(0.011, 'bandpass', clickCenter, clickCenter * 0.85, 4.2, 0.022 * scale, 0.25, 0, -0.15);
        const notes = [293.66, 311.13, 349.23, 415.3, 440.0];
        const f = notes[(step * 2) % notes.length];
        this.voiceTone(f, 0.032, 'sine', 0.015 * scale, f * 0.94, 0.35, 0.002, -0.15);
        break;
      }
      case 'elf': {
        // Shimmering microtonal pentatonic crystalline pip with stereo pan + echo tap
        const pool = [659.25, 783.99, 916.0, 1046.5, 1222.0, 1480.0, 1612.0];
        const f = pool[(step * 3 + Math.floor(Math.random() * 2)) % pool.length];
        const pan = step % 2 === 0 ? -0.58 : 0.58;
        this.voiceTone(f, 0.058, 'sine', 0.02 * scale, f * 1.015, 0.48, 0, pan);
        this.voiceTone(f * 2.0, 0.038, 'sine', 0.007 * scale, f * 2.02, 0.52, 0.003, pan);
        // Whispered opposite-ear ping-pong echo tap
        this.voiceTone(f, 0.048, 'sine', 0.007 * scale, f * 0.99, 0.55, 0.095, -pan);
        break;
      }
      case 'log': {
        // Muted analog oscilloscope telemetry tick
        const pips = [540, 620, 580, 680, 640];
        const f = pips[step % pips.length];
        this.voiceTone(f, 0.018, 'sine', 0.016 * scale, f * 1.04, 0.12, 0, 0.1);
        this.voiceNoise(0.009, 'bandpass', 2100, 1650, 2.6, 0.012 * scale, 0.08, 0, 0.1);
        break;
      }
      case 'boss': {
        // Deep monolithic stone / brass thrum
        const roots = [73.42, 82.41, 65.41, 98.0];
        const f = roots[step % roots.length];
        this.voiceTone(f, 0.068, 'triangle', 0.028 * scale, f * 0.96, 0.65, 0, 0);
        this.voiceNoise(0.04, 'lowpass', 340, 180, 1.2, 0.018 * scale, 0.6, 0, 0);
        break;
      }
    }
  }

  private playCharacterSignature(kind: VoiceKind, brief: boolean, scale: number) {
    if (!this.ctx || !this.voiceBus) return;
    switch (kind) {
      case 'mantis':
        this.playMantisGlassTap(brief, scale);
        break;
      case 'elf':
        this.playElfPolyChimes(brief, scale);
        break;
      case 'log':
        this.playLogTelemetryIntro(brief, scale);
        break;
      case 'boss':
        this.playBossCathedralSwell(brief, scale);
        break;
    }
  }

  private playMantisGlassTap(brief: boolean, scale: number) {
    // Soft chitinous tap on cold observation glass + hushed modal ring
    this.voiceNoise(0.016, 'bandpass', 3600, 5200, 4.2, 0.042 * scale, 0.35, 0, -0.2);
    this.voiceTone(1245, 0.065, 'sine', 0.026 * scale, 1140, 0.48, 0, -0.2);
    this.voiceTone(2010, 0.045, 'sine', 0.014 * scale, 1880, 0.52, 0, -0.2);
    if (!brief) {
      this.voiceNoise(0.012, 'bandpass', 4100, 5600, 4.5, 0.026 * scale, 0.35, 0.078, 0.15);
      this.voiceTone(1480, 0.048, 'sine', 0.018 * scale, 1320, 0.5, 0.078, 0.15);
    }
  }

  private playElfPolyChimes(brief: boolean, scale: number) {
    if (!this.ctx || !this.voiceBus) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // Dedicated stereo ping-pong echo network feeding voiceBus + cathedral reverb
    const echoIn = ctx.createGain();
    const echoOut = ctx.createGain();
    echoOut.gain.setValueAtTime(0.65 * scale, now);

    const delayL = ctx.createDelay(1.0);
    const delayR = ctx.createDelay(1.0);
    delayL.delayTime.value = 0.112;
    delayR.delayTime.value = 0.168;

    const lpL = ctx.createBiquadFilter();
    lpL.type = 'lowpass';
    lpL.frequency.value = 3600;
    const lpR = ctx.createBiquadFilter();
    lpR.type = 'lowpass';
    lpR.frequency.value = 3100;

    const fbL = ctx.createGain();
    const fbR = ctx.createGain();
    fbL.gain.value = 0.36;
    fbR.gain.value = 0.36;

    const merger = ctx.createChannelMerger(2);

    echoIn.connect(delayL);
    delayL.connect(lpL);
    lpL.connect(fbL);
    fbL.connect(delayR);

    delayR.connect(lpR);
    lpR.connect(fbR);
    fbR.connect(delayL);

    delayL.connect(merger, 0, 0);
    delayR.connect(merger, 0, 1);
    merger.connect(echoOut);
    echoOut.connect(this.voiceBus);

    this.activeEchoGain = echoOut;

    // Pentatonic + microtonal poly-chime cascade
    const cluster = brief
      ? [1046.5, 1368.0, 1624.0]
      : [783.99, 1046.5, 1218.0, 1567.98, 1835.0];

    cluster.forEach((freq, idx) => {
      const t = now + idx * 0.048;
      const dur = 0.21;
      const panVal = idx % 2 === 0 ? -0.68 : 0.68;

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, t);
      osc2.frequency.setValueAtTime(freq * 2.756, t);

      const g1 = ctx.createGain();
      const g2 = ctx.createGain();
      g1.gain.setValueAtTime(0.0005, t);
      g1.gain.linearRampToValueAtTime(0.032 * scale, t + 0.005);
      g1.gain.exponentialRampToValueAtTime(0.0004, t + dur);

      g2.gain.setValueAtTime(0.0004, t);
      g2.gain.linearRampToValueAtTime(0.009 * scale, t + 0.004);
      g2.gain.exponentialRampToValueAtTime(0.0003, t + dur * 0.55);

      osc1.connect(g1);
      osc2.connect(g2);

      if (typeof ctx.createStereoPanner === 'function') {
        const panner = ctx.createStereoPanner();
        panner.pan.value = panVal;
        g1.connect(panner);
        g2.connect(panner);
        panner.connect(this.voiceBus!);
      } else {
        g1.connect(this.voiceBus!);
        g2.connect(this.voiceBus!);
      }

      g1.connect(echoIn);
      g2.connect(echoIn);

      osc1.start(t);
      osc2.start(t);
      osc1.stop(t + dur + 0.02);
      osc2.stop(t + dur + 0.02);
    });
  }

  private playLogTelemetryIntro(brief: boolean, scale: number) {
    // Muted oscilloscope telemetry pips + subtle mechanical relay
    this.voiceNoise(0.016, 'bandpass', 1650, 2100, 2.4, 0.026 * scale, 0.12, 0, 0.08);
    this.voiceTone(680, 0.024, 'sine', 0.026 * scale, 860, 0.12, 0, 0.08);
    if (!brief) {
      this.voiceTone(920, 0.028, 'sine', 0.022 * scale, 960, 0.14, 0.038, 0.08);
    }
  }

  private playLogRelease(scale: number) {
    this.voiceNoise(0.022, 'bandpass', 1350, 820, 2.2, 0.022 * scale, 0.1, 0, 0.08);
    this.voiceTone(580, 0.024, 'sine', 0.016 * scale, 430, 0.08, 0, 0.08);
  }

  private playBossCathedralSwell(brief: boolean, scale: number) {
    if (!this.ctx || !this.voiceBus) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const dur = brief ? 0.55 : 1.15;

    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.Q.value = 1.9;
    filt.frequency.setValueAtTime(85, now);
    filt.frequency.exponentialRampToValueAtTime(380, now + dur * 0.34);
    filt.frequency.exponentialRampToValueAtTime(140, now + dur);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0005, now);
    env.gain.linearRampToValueAtTime(0.078 * scale, now + dur * 0.24);
    env.gain.setValueAtTime(0.062 * scale, now + dur * 0.55);
    env.gain.exponentialRampToValueAtTime(0.0005, now + dur);

    filt.connect(env);
    env.connect(this.voiceBus);
    if (this.sfxReverbSend) {
      const rev = ctx.createGain();
      rev.gain.value = 0.88;
      env.connect(rev);
      rev.connect(this.sfxReverbSend);
    }

    const voices: Array<{ f: number; type: OscillatorType; detune: number; amp: number }> = [
      { f: 36.71, type: 'sine', detune: 0, amp: 0.45 },
      { f: 49.0, type: 'sawtooth', detune: -6, amp: 0.35 },
      { f: 73.42, type: 'sawtooth', detune: 7, amp: 0.28 },
      { f: 98.0, type: 'triangle', detune: -4, amp: 0.22 },
    ];

    for (const v of voices) {
      const o = ctx.createOscillator();
      o.type = v.type;
      o.frequency.setValueAtTime(v.f, now);
      o.detune.setValueAtTime(v.detune, now);
      const vg = ctx.createGain();
      vg.gain.value = v.amp;
      o.connect(vg);
      vg.connect(filt);
      o.start(now);
      o.stop(now + dur + 0.04);
    }
  }

  private startVoiceBed(kind: VoiceKind, scale: number) {
    if (!this.ctx || !this.voiceBus || scale === 0) return;
    this.stopVoiceBed();

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);

    const sources: AudioScheduledSourceNode[] = [];

    if (kind === 'mantis') {
      // Hushed low resonant emerald-chamber harmonic drone
      const filt = ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(185, now);
      filt.Q.value = 3.5;

      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 0.38;
      lfoGain.gain.value = 32;
      lfo.connect(lfoGain);
      lfoGain.connect(filt.frequency);

      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const o3 = ctx.createOscillator();
      o1.type = 'sine';
      o2.type = 'triangle';
      o3.type = 'sine';
      o1.frequency.setValueAtTime(73.42, now);
      o2.frequency.setValueAtTime(110.0, now);
      o3.frequency.setValueAtTime(277.18, now);

      const g3 = ctx.createGain();
      g3.gain.value = 0.18;

      o1.connect(filt);
      o2.connect(filt);
      o3.connect(g3);
      g3.connect(filt);
      filt.connect(gain);
      gain.connect(this.voiceBus);

      gain.gain.linearRampToValueAtTime(0.042 * scale, now + 0.24);
      lfo.start(now);
      o1.start(now);
      o2.start(now);
      o3.start(now);
      sources.push(lfo, o1, o2, o3);
    } else if (kind === 'elf') {
      // Ultra-lightweight shimmering crystalline harmonic air
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      o1.type = 'sine';
      o2.type = 'sine';
      o1.frequency.setValueAtTime(587.33, now);
      o2.frequency.setValueAtTime(880.0, now);
      o2.detune.setValueAtTime(14, now);

      const trem = ctx.createOscillator();
      const tremGain = ctx.createGain();
      trem.frequency.value = 6.2;
      tremGain.gain.value = 0.004 * scale;

      o1.connect(gain);
      o2.connect(gain);
      trem.connect(tremGain);
      tremGain.connect(gain.gain);
      gain.connect(this.voiceBus);

      gain.gain.linearRampToValueAtTime(0.011 * scale, now + 0.22);
      trem.start(now);
      o1.start(now);
      o2.start(now);
      sources.push(trem, o1, o2);
    } else if (kind === 'log') {
      // Warm lo-fi tape whisper + subtle 110Hz clinical console hum
      if (this.noiseBuffer) {
        const tape = ctx.createBufferSource();
        tape.buffer = this.noiseBuffer;
        tape.loop = true;

        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(880, now);
        bp.Q.value = 0.95;

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(2200, now);

        const tg = ctx.createGain();
        tg.gain.value = 0.82;

        tape.connect(bp);
        bp.connect(lp);
        lp.connect(tg);
        tg.connect(gain);
        tape.start(now, Math.random() * 0.6);
        sources.push(tape);
      }

      const hum = ctx.createOscillator();
      hum.type = 'sine';
      hum.frequency.setValueAtTime(110.0, now);
      const hg = ctx.createGain();
      hg.gain.value = 0.28;
      hum.connect(hg);
      hg.connect(gain);
      hum.start(now);
      sources.push(hum);

      gain.connect(this.voiceBus);
      gain.gain.linearRampToValueAtTime(0.022 * scale, now + 0.14);
    } else if (kind === 'boss') {
      // Deep monolithic sub-bass cathedral resonance
      const filt = ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(125, now);
      filt.Q.value = 2.2;

      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      o1.type = 'sawtooth';
      o2.type = 'sine';
      o1.frequency.setValueAtTime(49.0, now);
      o2.frequency.setValueAtTime(73.42, now);

      o1.connect(filt);
      o2.connect(filt);
      filt.connect(gain);
      gain.connect(this.voiceBus);

      gain.gain.linearRampToValueAtTime(0.056 * scale, now + 0.28);
      o1.start(now);
      o2.start(now);
      sources.push(o1, o2);
    }

    this.activeBedGain = gain;
    this.activeBedSources = sources;
  }

  private voiceTone(
    freq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    slideTo?: number,
    reverbAmt = 0.3,
    delayOffset = 0,
    pan = 0
  ) {
    if (this.muted || !this.ctx || !this.voiceBus) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + delayOffset;

    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) {
      o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    }
    g.gain.setValueAtTime(0.0005, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.006, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0004, t + dur);

    o.connect(g);
    if (pan !== 0 && typeof ctx.createStereoPanner === 'function') {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      g.connect(p);
      p.connect(this.voiceBus);
    } else {
      g.connect(this.voiceBus);
    }

    if (reverbAmt > 0 && this.sfxReverbSend) {
      const rg = ctx.createGain();
      rg.gain.value = reverbAmt;
      g.connect(rg);
      rg.connect(this.sfxReverbSend);
    }

    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private voiceNoise(
    dur: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    q: number,
    vol: number,
    reverbAmt = 0.25,
    delayOffset = 0,
    pan = 0
  ) {
    if (this.muted || !this.ctx || !this.voiceBus || !this.noiseBuffer) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + delayOffset;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filt = ctx.createBiquadFilter();
    filt.type = filterType;
    filt.Q.value = q;
    filt.frequency.setValueAtTime(Math.max(40, freqStart), t);
    filt.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0005, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.004, dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0004, t + dur);

    src.connect(filt);
    filt.connect(g);
    if (pan !== 0 && typeof ctx.createStereoPanner === 'function') {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      g.connect(p);
      p.connect(this.voiceBus);
    } else {
      g.connect(this.voiceBus);
    }

    if (reverbAmt > 0 && this.sfxReverbSend) {
      const rg = ctx.createGain();
      rg.gain.value = reverbAmt;
      g.connect(rg);
      rg.connect(this.sfxReverbSend);
    }

    src.start(t, Math.random() * 0.6, dur + 0.02);
  }

  public sfxEgoDeath(): void {
    if (this.muted || !this.ctx) return;
    // Deep cosmic sub-bass implosion + shimmering crystalline harmonic shatter
    this.voiceTone(148, 0.72, 'sine', 0.34, 34, 0.55, 0, 0);
    this.voiceTone(293.66, 0.52, 'sawtooth', 0.14, 73.42, 0.65, 0.02, -0.35);
    this.voiceTone(587.33, 0.48, 'triangle', 0.18, 880, 0.7, 0.03, 0.35);
    this.voiceTone(1174.66, 0.55, 'sine', 0.12, 440, 0.8, 0.07, 0);
    this.voiceNoise(0.45, 'bandpass', 2400, 160, 2.2, 0.22, 0.5, 0, 0);
  }

  public sfxCanisterBoom(kind: 'volatile' | 'cryo' = 'volatile'): void {
    if (this.muted || !this.ctx) return;
    if (kind === 'cryo') {
      this.voiceTone(185, 0.42, 'sine', 0.28, 48, 0.45, 0, 0);
      this.voiceTone(1320, 0.34, 'triangle', 0.16, 420, 0.65, 0.01, -0.25);
      this.voiceTone(1760, 0.28, 'sine', 0.12, 980, 0.72, 0.03, 0.25);
      this.voiceNoise(0.28, 'highpass', 1800, 620, 1.8, 0.16, 0.45, 0, 0);
    } else {
      this.voiceTone(124, 0.46, 'sine', 0.34, 32, 0.42, 0, 0);
      this.voiceTone(240, 0.3, 'sawtooth', 0.16, 56, 0.48, 0.01, 0);
      this.voiceNoise(0.36, 'lowpass', 1650, 140, 1.2, 0.24, 0.42, 0, 0);
    }
  }

  public sfxBossPhase(): void {
    if (this.muted || !this.ctx) return;
    this.voiceTone(73.42, 0.9, 'sawtooth', 0.18, 65.41, 0.7, 0, -0.2);
    this.voiceTone(146.83, 0.85, 'triangle', 0.18, 130.81, 0.7, 0.03, 0.2);
    this.voiceTone(587.33, 0.6, 'sine', 0.12, 880, 0.8, 0.08, 0);
  }

  public setChapter(ch: 1 | 2): void {
    this.chapterTier = ch;
  }

  public sfxEmpathyLink(): void {
    if (this.muted || !this.ctx) return;
    const now = performance.now();
    if (now - this.lastEmpathySfxMs < 90) return;
    this.lastEmpathySfxMs = now;
    // Warm coral harmonic fifth shimmer
    this.voiceTone(392.0, 0.22, 'sine', 0.09, 440.0, 0.65, 0, -0.18);
    this.voiceTone(587.33, 0.26, 'triangle', 0.06, 659.25, 0.72, 0.02, 0.18);
  }

  public sfxBreathChain(chain: number): void {
    if (this.muted || !this.ctx) return;
    const c = Math.max(1, Math.min(3, Math.floor(chain)));
    const pitchMult = 1 + (c - 1) * 0.14;
    // Rising crystalline inhale chord scaled by chain depth (1..3)
    this.voiceTone(293.66 * pitchMult, 0.42, 'sine', 0.12, 440.0 * pitchMult, 0.68, 0.0, -0.2);
    this.voiceTone(349.23 * pitchMult, 0.46, 'triangle', 0.09, 523.25 * pitchMult, 0.72, 0.03, 0.2);
    this.voiceTone(440.0 * pitchMult, 0.52, 'sine', 0.08 + c * 0.015, 659.25 * pitchMult, 0.78, 0.06, 0.0);
    if (c >= 2) {
      this.voiceNoise(0.28, 'bandpass', 900 * pitchMult, 2400 * pitchMult, 1.4, 0.06, 0.45, 0.0, 0);
    }
  }
}

export const SFX = new AudioEngine();
export const audio = SFX;
