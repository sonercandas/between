/**
 * BETWEEN — Generative Dark-Synthwave / Psychedelic Ambient WebAudio Engine,
 * Multi-Track Adaptive Soundtrack, Katana-ZERO Combat SFX & Non-Verbal Entity Vocalization
 */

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

// 8-bar Psychedelic E Phrygian Dominant (Hijaz) & F Lydian progression (Shpongle / Psy-Breaks vibe)
// Notes in E Hijaz: E, F, G#, A, B, C, D — hypnotic half-step tension + shimmering #4 lift
const PROGRESSION_8_BARS: ChordBar[] = [
  // Bar 0: E7b9 (Hypnotic Hijaz drone anchor)
  {
    root: 82.41,
    pad: [164.81, 207.65, 246.94, 349.23],
    arp: [329.63, 349.23, 415.30, 493.88, 523.25, 493.88, 415.30, 349.23],
    lead: [659.25, 0, 698.46, 830.61, 0, 698.46, 659.25, 0],
  },
  // Bar 1: Fmaj7#11 (Lydian float — instant psychedelic lift!)
  {
    root: 87.31,
    pad: [174.61, 220.0, 246.94, 329.63],
    arp: [349.23, 440.0, 493.88, 659.25, 523.25, 493.88, 440.0, 349.23],
    lead: [880.0, 0, 830.61, 698.46, 0, 659.25, 0, 587.33],
  },
  // Bar 2: E Phrygian Drone (swirling fifth + b2 tension)
  {
    root: 82.41,
    pad: [164.81, 246.94, 329.63, 415.30],
    arp: [329.63, 415.30, 493.88, 659.25, 698.46, 659.25, 493.88, 415.30],
    lead: [0, 659.25, 830.61, 987.77, 0, 830.61, 698.46, 659.25],
  },
  // Bar 3: G#dim7 / E (Kaleidoscopic twist)
  {
    root: 103.83,
    pad: [207.65, 246.94, 293.66, 349.23],
    arp: [415.30, 493.88, 587.33, 698.46, 587.33, 493.88, 415.30, 349.23],
    lead: [830.61, 698.46, 0, 587.33, 659.25, 0, 493.88, 0],
  },
  // Bar 4: Am9 (Deep cosmic breath)
  {
    root: 55.0,
    pad: [110.0, 164.81, 246.94, 329.63],
    arp: [220.0, 329.63, 392.0, 493.88, 523.25, 493.88, 392.0, 329.63],
    lead: [659.25, 0, 783.99, 880.0, 0, 783.99, 659.25, 0],
  },
  // Bar 5: Fmaj7#11 (Shimmering stained-glass bloom)
  {
    root: 87.31,
    pad: [174.61, 220.0, 261.63, 329.63],
    arp: [349.23, 440.0, 523.25, 659.25, 783.99, 659.25, 523.25, 440.0],
    lead: [0, 880.0, 987.77, 880.0, 698.46, 0, 659.25, 0],
  },
  // Bar 6: Dm9 / A (Liquid drift)
  {
    root: 73.42,
    pad: [146.83, 220.0, 261.63, 329.63],
    arp: [293.66, 349.23, 440.0, 523.25, 659.25, 523.25, 440.0, 349.23],
    lead: [587.33, 659.25, 0, 698.46, 587.33, 0, 493.88, 0],
  },
  // Bar 7: E7b9#5 turnaround (Pulls right back into the vortex)
  {
    root: 82.41,
    pad: [164.81, 207.65, 261.63, 349.23],
    arp: [329.63, 415.30, 523.25, 659.25, 698.46, 587.33, 493.88, 415.30],
    lead: [830.61, 0, 698.46, 659.25, 523.25, 493.88, 415.30, 0],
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
  private schedulerTimer: number | null = null;
  private nextStepTime = 0;
  private step = 0;
  private slowMoAmt = 0;
  private intensity = 0.2;
  private musicMode: MusicMode = 'title';
  private frequency: FrequencyMode = 'lucid';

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

  public unlock() {
    if (this.muted) return;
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
        pad = 0.24;
        drum = 0.0;
        bass = 0.14;
        arp = 0.16;
        lead = 0.06;
        reverb = 0.44;
        break;
      case 'explore':
        pad = 0.22;
        drum = 0.06;
        bass = 0.18;
        arp = 0.18;
        lead = 0.08;
        reverb = 0.38;
        break;
      case 'entity':
        pad = 0.24;
        drum = 0.0;
        bass = 0.10;
        arp = 0.14;
        lead = 0.20;
        reverb = 0.48;
        break;
      case 'combat':
        pad = 0.20;
        drum = 0.22;
        bass = 0.24;
        arp = 0.22;
        lead = 0.15;
        reverb = 0.34;
        break;
      case 'boss':
        pad = 0.22;
        drum = 0.26;
        bass = 0.26;
        arp = 0.24;
        lead = 0.18;
        reverb = 0.36;
        break;
    }

    const freqReverbMul = isHyper ? 1.32 : 0.85;
    this.padBus.gain.setTargetAtTime(pad * (isHyper ? 1.1 : 0.95), now, tc);
    this.drumBus.gain.setTargetAtTime(drum, now, tc);
    this.bassBus.gain.setTargetAtTime(bass, now, tc);
    this.arpBus.gain.setTargetAtTime(arp * (isHyper ? 1.08 : 0.98), now, tc);
    this.leadBus.gain.setTargetAtTime(lead, now, tc);
    if (this.musicReverbSend) {
      this.musicReverbSend.gain.setTargetAtTime(Math.min(0.68, reverb * freqReverbMul), now, tc);
    }
  }

  private getStepDurationSeconds(): number {
    let bpm = 104;
    switch (this.musicMode) {
      case 'title':
        bpm = 92;
        break;
      case 'explore':
        bpm = 106;
        break;
      case 'entity':
        bpm = 84;
        break;
      case 'combat':
        bpm = 124;
        break;
      case 'boss':
        bpm = 132;
        break;
    }
    const slowScale = 1 + this.slowMoAmt * 0.42;
    return (60 / bpm / 4) * slowScale; // 16th note
  }

  private startSequencer() {
    if (this.schedulerTimer !== null || !this.ctx) return;
    this.nextStepTime = this.ctx.currentTime + 0.05;
    this.schedulerTimer = window.setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') {
        if (this.ctx) this.nextStepTime = this.ctx.currentTime + 0.05;
        return;
      }
      const lookahead = 0.11;
      let guard = 0;
      while (this.nextStepTime < this.ctx.currentTime + lookahead && guard < 8) {
        const stepDur = this.getStepDurationSeconds();
        // Crisp light swing (8%) so fast combat feels bouncy & hypnotic, never sluggish
        const swingOffset = this.step % 2 === 1 ? stepDur * 0.08 : 0;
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
    const barIdx = totalBar % PROGRESSION_8_BARS.length;
    const isPhraseB = totalBar >= 8;
    const barStep = s % 16;
    const bar = PROGRESSION_8_BARS[barIdx];
    const pitchShift = this.slowMoAmt > 0.1 ? 1 - this.slowMoAmt * 0.14 : 1.0;

    // 1. Warm silky pad chords (at start of each bar)
    if (barStep === 0) {
      const barDur = this.getStepDurationSeconds() * 16;
      this.triggerJunoPad(bar.pad, time, barDur, pitchShift);
    }

    // 2. Upbeat, warm liquid-groove drums (energetic for fast combat, soft timbre so zero ear fatigue!)
    if (this.musicMode === 'combat' || this.musicMode === 'boss') {
      const isBoss = this.musicMode === 'boss';
      // Driving syncopated groove kick (0, 6, 10 + boss/phrase-B turnaround)
      if (
        barStep === 0 ||
        barStep === 6 ||
        barStep === 10 ||
        (isBoss && (barStep === 14 || barStep === 3)) ||
        (isPhraseB && barStep === 14 && barIdx % 2 === 1)
      ) {
        this.triggerKick(time, barStep === 0 ? 0.88 : 0.64);
      }
      // Crisp woody rimshot / brush on 4 & 12 + light ghost syncopation
      if (barStep === 4 || barStep === 12) {
        this.triggerGatedSnare(time, 0.78);
      } else if (barStep === 9 || (isPhraseB && barStep === 15)) {
        this.triggerGatedSnare(time, 0.26);
      }
      // Lively brushed shaker/hat on 8ths + offbeat 16th energy
      if (barStep % 2 === 0 || barStep === 7 || barStep === 15 || (isBoss && barStep === 11)) {
        const open = barStep === 2 || barStep === 14;
        const vel = barStep % 4 === 2 ? 0.54 : barStep % 2 === 0 ? 0.36 : 0.24;
        this.triggerHiHat(time, vel, open);
      }
    } else if (this.musicMode === 'explore' && (barStep === 4 || barStep === 12)) {
      this.triggerHiHat(time, 0.2, false);
    }

    // 3. Buoyant, round walking sub-bass (energetic bounce, warm tone)
    if (this.musicMode === 'combat' || this.musicMode === 'boss') {
      if (
        barStep === 0 ||
        barStep === 3 ||
        barStep === 6 ||
        barStep === 10 ||
        barStep === 14
      ) {
        const oct = barStep === 6 || barStep === 14 ? (isPhraseB ? 2 : 1.5) : 1;
        this.triggerMoogBass(bar.root * oct * pitchShift, time, 0.24, barStep === 0 ? 0.86 : 0.66);
      }
    } else if (this.musicMode === 'explore') {
      if (barStep === 0 || barStep === 10) {
        this.triggerMoogBass(bar.root * pitchShift, time, 0.42, 0.58);
      }
    } else if (barStep === 0) {
      this.triggerMoogBass(bar.root * pitchShift, time, 0.72, 0.45);
    }

    // 4. Upbeat Rhodes Electric Piano comping & sparkling arpeggio
    const rhodesBeat =
      barStep === 0 ||
      barStep === 3 ||
      barStep === 6 ||
      barStep === 8 ||
      barStep === 10 ||
      barStep === 14;
    if (
      rhodesBeat &&
      (this.musicMode === 'combat' ||
        this.musicMode === 'boss' ||
        this.musicMode === 'explore' ||
        ((this.musicMode === 'title' || this.musicMode === 'entity') && (barStep === 0 || barStep === 6)))
    ) {
      if (barStep === 0) {
        for (let ci = 0; ci < Math.min(3, bar.pad.length); ci++) {
          this.triggerArpNote(bar.pad[ci] * 2 * pitchShift, time + ci * 0.018, 0.52);
        }
      } else {
        const noteIdx = (barStep + barIdx * 2 + (isPhraseB ? 1 : 0)) % bar.arp.length;
        const freq = bar.arp[noteIdx] * pitchShift;
        this.triggerArpNote(freq, time, 0.32);
      }
    }

    // 5. Tasteful vibraphone/flute motif (alternates bars so it grooves without fatigue)
    if (this.musicMode === 'combat' || this.musicMode === 'boss') {
      const playLeadBar = isPhraseB ? barIdx % 2 === 0 : barIdx % 4 === 1 || barIdx % 4 === 3;
      if (playLeadBar && barStep % 2 === 0) {
        const note = bar.lead[barStep >> 1];
        if (note > 0) {
          this.triggerLeadNote(note * pitchShift, time, 0.36);
        }
      }
    } else if (this.musicMode === 'entity') {
      if (barStep === 0 || barStep === 6 || barStep === 10) {
        const idx = barStep === 0 ? 0 : barStep === 6 ? 3 : 5;
        const note = bar.arp[idx] * (barIdx % 2 === 0 ? 2 : 1) * pitchShift;
        this.triggerGlassBell(note, time, 1.15);
      }
    } else if (this.musicMode === 'title' || this.musicMode === 'explore') {
      if (barStep === 0 && barIdx % 2 === 1) {
        this.triggerGlassBell(bar.arp[3] * 2 * pitchShift, time, 1.4);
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

    // Psychedelic sitar-kalimba pluck: resonant bandpass shimmer + fifth harmonic overtone
    const body = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    body.type = 'triangle';
    overtone.type = 'sine';
    body.frequency.setValueAtTime(freq * 1.006, time);
    body.frequency.exponentialRampToValueAtTime(freq, time + 0.025);
    overtone.frequency.setValueAtTime(freq * 1.5, time); // mystical fifth harmonic

    const overGain = ctx.createGain();
    overGain.gain.setValueAtTime(0.09, time);
    overGain.gain.exponentialRampToValueAtTime(0.001, time + Math.min(0.18, dur * 0.55));

    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    const swirl = 0.5 + 0.5 * Math.sin(time * 0.72);
    f.frequency.setValueAtTime(950 + swirl * 1250 + this.intensity * 420, time);
    f.Q.value = 1.65;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(0.16, time + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0008, time + dur + 0.16);

    body.connect(f);
    overtone.connect(overGain);
    overGain.connect(f);
    f.connect(g);
    g.connect(this.arpBus);

    body.start(time);
    overtone.start(time);
    body.stop(time + dur + 0.18);
    overtone.stop(time + dur + 0.18);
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
    const base = [420, 520, 660][comboIdx % 3];
    this.noiseBurst(0.11, 'bandpass', base * 4.5, base * 0.85, 2.2, 0.24, 0.35);
    this.tone(base, 0.11, 'sawtooth', 0.14, 130, 0.25);
    this.tone(base * 2.1, 0.065, 'triangle', 0.09, base * 0.72, 0.3);
  }

  public deflect() {
    // Crisp Katana-ZERO metallic glass-bell clang + electric spark transient
    this.noiseBurst(0.04, 'highpass', 3400, 6200, 1.2, 0.28, 0.45);
    this.tone(1320, 0.26, 'triangle', 0.22, 1760, 0.6);
    this.tone(2640, 0.18, 'sine', 0.14, 1980, 0.65);
    this.tone(3520, 0.12, 'sine', 0.08, 2940, 0.7);
    this.tone(240, 0.11, 'sawtooth', 0.15, 82, 0.2);
  }

  public cast() {
    this.noiseBurst(0.15, 'bandpass', 480, 2600, 3.0, 0.14, 0.45);
    this.tone(640, 0.15, 'sine', 0.15, 1180, 0.48);
    this.tone(320, 0.12, 'triangle', 0.09, 480, 0.35);
  }

  public dash() {
    this.noiseBurst(0.14, 'bandpass', 1700, 260, 1.8, 0.22, 0.35);
    this.tone(290, 0.13, 'triangle', 0.15, 78, 0.25);
    this.tone(760, 0.09, 'sine', 0.08, 210, 0.3);
  }

  public hit(crit = false) {
    this.noiseBurst(crit ? 0.12 : 0.08, 'bandpass', crit ? 1800 : 1100, 260, 1.4, crit ? 0.26 : 0.18, 0.3);
    this.tone(crit ? 260 : 175, 0.12, 'sawtooth', crit ? 0.2 : 0.14, 48, 0.25);
    this.tone(110, 0.09, 'sine', crit ? 0.22 : 0.16, 40, 0.15);
    if (crit) {
      this.tone(980, 0.15, 'triangle', 0.13, 1520, 0.55);
      this.tone(1960, 0.1, 'sine', 0.08, 2640, 0.6);
    }
  }

  public hurt() {
    this.noiseBurst(0.18, 'lowpass', 1400, 180, 1.6, 0.26, 0.35);
    this.tone(132, 0.28, 'sawtooth', 0.22, 44, 0.3);
    this.tone(92, 0.25, 'square', 0.14, 34, 0.25);
  }

  public breakthrough() {
    this.noiseBurst(0.42, 'bandpass', 240, 3200, 2.0, 0.18, 0.65);
    this.tone(73.42, 0.55, 'sawtooth', 0.18, 36.71, 0.55);
    [146.83, 220, 293.66, 440, 587.33, 880].forEach((f, i) => {
      this.tone(f, 0.45, 'triangle', 0.11, f * 1.04, 0.65, i * 0.042);
    });
  }

  public hexClick(connect = true) {
    this.noiseBurst(0.025, 'highpass', 2400, 4200, 1.5, 0.06, 0.2);
    this.tone(connect ? 587.33 : 330, 0.09, 'triangle', 0.13, connect ? 880 : 220, 0.32);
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
    this.noiseBurst(0.16, 'bandpass', 2400, 320, 1.8, 0.26, 0.45);
    this.tone(360, 0.18, 'sawtooth', 0.17, 58, 0.35);
    this.tone(1174.66, 0.14, 'triangle', 0.12, 1760, 0.55, 0.02);
    this.tone(2349.32, 0.12, 'sine', 0.08, 1980, 0.6, 0.045);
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
    this.noiseBurst(0.38, 'lowpass', 920, 140, 1.8, 0.22, 0.6);
    this.tone(55.0, 0.65, 'sawtooth', 0.24, 36.71, 0.6);
    this.tone(110.0, 0.55, 'triangle', 0.16, 73.42, 0.62, 0.03);
    this.tone(440.0, 0.42, 'sine', 0.11, 415.3, 0.68, 0.08);
  }

  public sfxPhaseFlip(to: FrequencyMode): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    if (to === 'hyperspace') {
      // Sharp comic-slice phase-inversion sweep upward into Hyperspace
      this.noiseBurst(0.14, 'bandpass', 1400, 5400, 3.4, 0.24, 0.48);
      this.tone(360, 0.13, 'triangle', 0.16, 1080, 0.45);
      this.tone(587.33, 0.16, 'sine', 0.12, 880, 0.58, 0.02);
      this.tone(880.0, 0.18, 'triangle', 0.1, 1479.98, 0.62, 0.042);
      this.tone(1479.98, 0.2, 'sine', 0.08, 1760.0, 0.66, 0.064);
    } else {
      // Crisp clinical downward lock into Lucid clarity
      this.noiseBurst(0.12, 'bandpass', 4600, 920, 3.2, 0.22, 0.32);
      this.tone(1320, 0.12, 'triangle', 0.16, 440, 0.36);
      this.tone(2400, 0.06, 'sine', 0.11, 1760, 0.34, 0.015);
      this.tone(293.66, 0.14, 'sine', 0.14, 293.66, 0.26, 0.045);
    }
  }

  public sfxRealityDrop(): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    // Descending pitch-drop whoosh
    this.noiseBurst(0.32, 'bandpass', 3000, 160, 2.4, 0.24, 0.55);
    this.tone(880, 0.26, 'sawtooth', 0.14, 62, 0.38);
    this.tone(520, 0.24, 'triangle', 0.12, 55, 0.35);

    // Deep sub-bass abyss thud
    this.tone(115, 0.34, 'sine', 0.3, 34, 0.3, 0.14);
    this.noiseBurst(0.14, 'lowpass', 380, 70, 1.4, 0.24, 0.35, 0.14);

    // Bright high reward chime
    this.tone(1174.66, 0.26, 'sine', 0.14, 1185, 0.65, 0.17);
    this.tone(1760.0, 0.28, 'sine', 0.13, 1775, 0.68, 0.22);
    this.tone(2349.32, 0.32, 'triangle', 0.11, 2360, 0.72, 0.27);
  }

  public sfxPrismSplit(): void {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // Crystalline 3-note harmonic shimmer chord when Cast splits through a Prism Mirror
    this.noiseBurst(0.06, 'bandpass', 3800, 6800, 4.5, 0.12, 0.55);
    const notes = [1046.5, 1567.98, 2093.0];
    const pans = [-0.48, 0, 0.48];

    notes.forEach((freq, idx) => {
      const t = now + idx * 0.024;
      const dur = 0.26;
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      o1.type = 'sine';
      o2.type = 'triangle';
      o1.frequency.setValueAtTime(freq, t);
      o2.frequency.setValueAtTime(freq * 2.0, t);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0008, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0006, t + dur);

      const g2 = ctx.createGain();
      g2.gain.value = 0.32;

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

    const pitchMul = weapon === 'daggers' ? 1.48 : weapon === 'scythe' ? 0.64 : 1.0;
    const durMul = weapon === 'daggers' ? 0.72 : weapon === 'scythe' ? 1.38 : 1.0;
    const subMul = weapon === 'daggers' ? 0.85 : weapon === 'scythe' ? 1.25 : 1.0;

    if (step === 1) {
      // Crisp metallic blade whoosh + resonant steel shimmer
      this.noiseBurst(0.11 * durMul, 'bandpass', 2400 * pitchMul, 420 * pitchMul, 2.0, 0.24, 0.34, 0, -0.18);
      this.noiseBurst(0.055 * durMul, 'highpass', 3200 * pitchMul, 5800 * pitchMul, 1.3, 0.14, 0.38, 0.005, -0.1);
      this.tone(440 * pitchMul, 0.12 * durMul, 'sawtooth', 0.13, 145 * pitchMul, 0.28, 0, -0.15);
      this.tone(1180 * pitchMul, 0.14 * durMul, 'triangle', 0.095, 860 * pitchMul, 0.42, 0.008, 0.15);
      this.tone(2360 * pitchMul, 0.09 * durMul, 'sine', 0.055, 1920 * pitchMul, 0.46, 0.012, 0.22);
      return;
    }

    if (step === 2) {
      // Tighter, slightly elevated harmonic slice + air cut
      const elev = 1.18;
      this.noiseBurst(0.09 * durMul, 'bandpass', 3400 * pitchMul * elev, 680 * pitchMul, 2.6, 0.26, 0.36, 0, 0.2);
      this.noiseBurst(0.045 * durMul, 'highpass', 4200 * pitchMul, 7200 * pitchMul, 1.6, 0.16, 0.42, 0.004, 0.14);
      this.tone(540 * pitchMul * elev, 0.105 * durMul, 'sawtooth', 0.145, 190 * pitchMul, 0.3, 0, 0.18);
      this.tone(1480 * pitchMul * elev, 0.11 * durMul, 'triangle', 0.105, 1120 * pitchMul, 0.46, 0.006, -0.18);
      this.tone(2960 * pitchMul * 1.15, 0.08 * durMul, 'sine', 0.065, 2420 * pitchMul, 0.5, 0.01, -0.25);
      return;
    }

    // Step 3: HEAVY FINISHER CLEAVE — layered sub-bass thump (95 -> 32 Hz),
    // wide bandpass metallic resonance chord, and lush reverb tail
    const cleaveDur = Math.max(0.28, 0.32 * durMul);
    this.tone(95, cleaveDur, 'sine', 0.34 * subMul, 32, 0.34, 0, 0);
    this.tone(138 * Math.min(1.1, Math.max(0.75, pitchMul)), 0.22 * durMul, 'triangle', 0.22 * subMul, 36, 0.28, 0, 0);
    this.noiseBurst(0.24 * durMul, 'lowpass', 1800 * pitchMul, 160, 1.5, 0.28, 0.55, 0, 0);
    this.noiseBurst(0.19 * durMul, 'bandpass', 3800 * pitchMul, 320 * pitchMul, 1.8, 0.26, 0.58, 0.01, 0);

    // Wide bandpass metallic resonance chord
    const chordRoot = 320 * pitchMul;
    const intervals = [
      { mul: 1.0, type: 'sawtooth' as OscillatorType, amp: 0.11, pan: -0.35 },
      { mul: 1.5, type: 'triangle' as OscillatorType, amp: 0.11, pan: 0.35 },
      { mul: 2.0, type: 'sawtooth' as OscillatorType, amp: 0.085, pan: -0.18 },
      { mul: 2.756, type: 'sine' as OscillatorType, amp: 0.075, pan: 0.18 },
    ];
    const chordDur = 0.42 * Math.max(0.85, durMul * 0.9);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.35;
    bp.frequency.setValueAtTime(Math.max(120, 2100 * pitchMul), now);
    bp.frequency.exponentialRampToValueAtTime(Math.max(90, 740 * pitchMul), now + chordDur);

    const chordGain = ctx.createGain();
    chordGain.gain.setValueAtTime(0.001, now);
    chordGain.gain.linearRampToValueAtTime(0.75, now + 0.008);
    chordGain.gain.exponentialRampToValueAtTime(0.0006, now + chordDur);

    bp.connect(chordGain);
    chordGain.connect(this.sfxBus);
    if (this.sfxReverbSend) {
      const rg = ctx.createGain();
      rg.gain.value = 0.78;
      chordGain.connect(rg);
      rg.connect(this.sfxReverbSend);
    }

    for (const voice of intervals) {
      const osc = ctx.createOscillator();
      const vg = ctx.createGain();
      osc.type = voice.type;
      osc.frequency.setValueAtTime(chordRoot * voice.mul, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, chordRoot * voice.mul * 0.88), now + chordDur);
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
    // Crisp crystalline metallic deflection clang
    this.noiseBurst(0.035, 'highpass', 3800, 7400, 1.4, 0.22, 0.36, 0, 0);
    this.tone(1480, 0.16, 'triangle', 0.18, 1280, 0.45, 0, -0.18);
    this.tone(2460, 0.13, 'sine', 0.13, 2190, 0.48, 0.004, 0.18);
    this.tone(3690, 0.09, 'sine', 0.08, 3280, 0.5, 0.008, 0);
    this.tone(285, 0.08, 'sawtooth', 0.12, 110, 0.2, 0, 0);
  }

  public sfxArmorBreak(): void {
    // Dramatic glass/crystal shatter burst + deep sub-impact stagger drop
    this.tone(125, 0.42, 'sine', 0.34, 30, 0.4, 0, 0);
    this.tone(195, 0.28, 'sawtooth', 0.2, 42, 0.38, 0.01, 0);
    this.noiseBurst(0.22, 'lowpass', 950, 95, 1.4, 0.26, 0.35, 0, 0);

    this.noiseBurst(0.08, 'bandpass', 4200, 8200, 1.2, 0.3, 0.52, 0, 0);
    this.noiseBurst(0.26, 'highpass', 3200, 6400, 1.6, 0.2, 0.6, 0.04, -0.25);

    const shards = [2217.46, 1760.0, 2960.0, 1318.51, 3520.0, 1046.5];
    shards.forEach((freq, idx) => {
      const delay = 0.012 + idx * 0.024;
      const pan = idx % 2 === 0 ? -0.58 : 0.58;
      this.tone(freq, 0.16, 'sine', 0.11, freq * 0.86, 0.62, delay, pan);
      this.tone(freq * 1.41, 0.09, 'triangle', 0.06, freq * 1.25, 0.65, delay + 0.005, -pan * 0.5);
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
}

export const SFX = new AudioEngine();
export const audio = SFX;
