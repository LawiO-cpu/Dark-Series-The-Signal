import type { AccessibilitySettings, YearKey } from '../types/game';

type CaptionListener = (text: string) => void;

interface EraProfile {
  f1: number;
  f2: number;
  filterHz: number;
  noiseHz: number;
  noiseQ: number;
  noiseScale: number;
  osc1Type: OscillatorType;
  osc2Type: OscillatorType;
}

const ERA_PROFILES: Record<YearKey, EraProfile> = {
  1920: {
    // Warm wooden mill water & copper coil hum
    f1: 48,
    f2: 72.3,
    filterHz: 155,
    noiseHz: 420,
    noiseQ: 0.7,
    noiseScale: 0.032,
    osc1Type: 'triangle',
    osc2Type: 'sine',
  },
  1953: {
    // Cold excavation wind & faint fluorescent relay buzz
    f1: 60,
    f2: 120.4,
    filterHz: 210,
    noiseHz: 290,
    noiseQ: 1.6,
    noiseScale: 0.038,
    osc1Type: 'sawtooth',
    osc2Type: 'triangle',
  },
  1986: {
    // Rain patter & dark nocturnal FM bed
    f1: 54,
    f2: 81.3,
    filterHz: 180,
    noiseHz: 980,
    noiseQ: 0.55,
    noiseScale: 0.026,
    osc1Type: 'sawtooth',
    osc2Type: 'triangle',
  },
  2019: {
    // Deep concrete relay bunker sub-bass & air duct hum
    f1: 41.2,
    f2: 61.9,
    filterHz: 130,
    noiseHz: 220,
    noiseQ: 0.9,
    noiseScale: 0.03,
    osc1Type: 'sine',
    osc2Type: 'sawtooth',
  },
};

class SignalSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private tempTimeData: Uint8Array<ArrayBuffer> | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  // Dynamic era ambience nodes
  private ambienceGain: GainNode | null = null;
  private ambienceFilter: BiquadFilterNode | null = null;
  private ambienceOsc1: OscillatorNode | null = null;
  private ambienceOsc2: OscillatorNode | null = null;
  private ambienceNoise: AudioBufferSourceNode | null = null;
  private ambienceNoiseFilter: BiquadFilterNode | null = null;
  private ambienceNoiseGain: GainNode | null = null;
  private ambienceRunning = false;
  private currentEra: YearKey = 1986;
  private eraPulseTimer: number | null = null;

  // Continuous cassette tape hiss loop
  private cassetteNoise: AudioBufferSourceNode | null = null;
  private cassetteFilter: BiquadFilterNode | null = null;
  private cassetteGain: GainNode | null = null;
  private cassetteHum: OscillatorNode | null = null;
  private cassetteActive = false;
  private cassetteReverse = false;
  private cassetteSlow = false;

  // Continuous radio tuner monitor (static <-> carrier crossfade)
  private radioNoise: AudioBufferSourceNode | null = null;
  private radioNoiseGain: GainNode | null = null;
  private radioCarrier: OscillatorNode | null = null;
  private radioCarrierGain: GainNode | null = null;
  private radioActive = false;
  private radioProximity = 0.2;
  private radioTargetHz = 866;

  private settings: AccessibilitySettings | null = null;
  private captionListener: CaptionListener | null = null;
  private lastBurstTime = 0;

  // Optional 1986 analog arcade synth pulse sequencer
  private arcadeSynthTimer: number | null = null;
  private arcadeSynthActive = false;
  private arcadeSynthStep = 0;
  private arcadeSynthGame = 'runner';
  private arcadeSynthCombo = 1;

  constructor() {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (!this.ctx || !this.settings?.audioEnabled) return;
        if (document.hidden) {
          if (this.masterGain) {
            this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.08);
          }
          if (this.ctx.state === 'running') {
            window.setTimeout(() => {
              if (document.hidden && this.ctx?.state === 'running') {
                this.ctx.suspend().catch(() => {});
              }
            }, 180);
          }
        } else {
          if (this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
          }
          if (this.masterGain) {
            this.masterGain.gain.setTargetAtTime(1, this.ctx.currentTime, 0.12);
          }
        }
      });
    }
  }

  public setCaptionListener(fn: CaptionListener | null) {
    this.captionListener = fn;
  }

  public setEra(year: YearKey) {
    if (this.currentEra === year && this.ambienceRunning) return;
    this.currentEra = year;
    if (!this.ambienceRunning || !this.ctx) return;
    const p = ERA_PROFILES[year];
    const now = this.ctx.currentTime;
    try {
      if (this.ambienceOsc1) {
        this.ambienceOsc1.type = p.osc1Type;
        this.ambienceOsc1.frequency.setTargetAtTime(p.f1, now, 0.7);
      }
      if (this.ambienceOsc2) {
        this.ambienceOsc2.type = p.osc2Type;
        this.ambienceOsc2.frequency.setTargetAtTime(p.f2, now, 0.7);
      }
      if (this.ambienceFilter) {
        this.ambienceFilter.frequency.setTargetAtTime(p.filterHz, now, 0.7);
      }
      if (this.ambienceNoiseFilter) {
        this.ambienceNoiseFilter.frequency.setTargetAtTime(p.noiseHz, now, 0.7);
        this.ambienceNoiseFilter.Q.setTargetAtTime(p.noiseQ, now, 0.7);
      }
      this.updateAmbienceGain();
      this.playEraBridge(year);
    } catch {
      // ignore transition errors
    }
  }

  private playEraMotif() {
    if (!this.ambienceRunning || !this.settings?.audioEnabled) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    const v = this.vol('ambience');
    if (v <= 0.01) return;
    if (this.currentEra === 1920) {
      // Distant warm copper-brass bell harmonic
      this.playTone(392, 1.4, 'sine', 'sfx', 0.035 * v);
      window.setTimeout(() => this.playTone(587.3, 1.1, 'triangle', 'sfx', 0.018 * v), 180);
    } else if (this.currentEra === 1953) {
      // Clinical municipal relay double-tick
      this.playTone(1320, 0.03, 'square', 'sfx', 0.024 * v);
      window.setTimeout(() => this.playTone(990, 0.028, 'square', 'sfx', 0.018 * v), 140);
    } else if (this.currentEra === 1986) {
      // Soft distant 86.6 FM ghost harmonic
      this.playTone(433, 0.9, 'sine', 'signal', 0.022 * v);
    } else {
      // Cold 2019 subterranean sonar ping
      this.playTone(246.9, 1.3, 'sine', 'signal', 0.03 * v);
    }
  }

  public playEraBridge(year: YearKey) {
    if (!this.settings?.audioEnabled) return;
    const freqMap: Record<YearKey, number> = {
      1920: 196,
      1953: 240,
      1986: 216.5,
      2019: 164.8,
    };
    const f = freqMap[year];
    this.playTone(f, 0.65, 'sine', 'signal', 0.06);
    window.setTimeout(() => this.playTone(f * 1.5, 0.55, 'triangle', 'signal', 0.04), 120);
  }

  public syncSettings(settings: AccessibilitySettings) {
    this.settings = settings;
    if (settings.audioEnabled) {
      this.ensureContext();
      this.startAmbience();
      this.updateAmbienceGain();
      if (this.cassetteActive && !this.cassetteNoise) {
        this.setCassetteHiss(true);
      } else {
        this.updateCassetteGain();
      }
      if (this.radioActive && !this.radioNoise) {
        this.setRadioMonitor(true, this.radioProximity);
      } else {
        this.updateRadioGains();
      }
    } else {
      this.stopAmbience();
      this.stopCassetteHiss(true);
      this.stopRadioMonitor(true);
    }
  }

  public isAudioActive(): boolean {
    return !!this.settings?.audioEnabled && !!this.ctx && this.ctx.state === 'running';
  }

  public getBurstImpulse(): number {
    const dt = (performance.now() - this.lastBurstTime) / 1000;
    if (dt < 0 || dt > 1.2) return 0;
    return Math.exp(-dt * 4.2);
  }

  public getWaveformData(target: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser || !this.isAudioActive()) return false;
    this.analyser.getByteTimeDomainData(target);
    return true;
  }

  public getFrequencyData(target: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser || !this.isAudioActive()) return false;
    this.analyser.getByteFrequencyData(target);
    return true;
  }

  public getEnergy(): number {
    if (!this.analyser || !this.isAudioActive()) return this.getBurstImpulse() * 0.35;
    if (!this.tempTimeData || this.tempTimeData.length !== this.analyser.fftSize) {
      this.tempTimeData = new Uint8Array(new ArrayBuffer(this.analyser.fftSize));
    }
    this.analyser.getByteTimeDomainData(this.tempTimeData);
    let sum = 0;
    for (let i = 0; i < this.tempTimeData.length; i++) {
      const v = (this.tempTimeData[i] - 128) / 128;
      sum += v * v;
    }
    const rms = Math.sqrt(sum / this.tempTimeData.length);
    return Math.min(1, rms * 6.5 + this.getBurstImpulse() * 0.3);
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.masterGain || !this.analyser) {
      const bus = this.ctx.createGain();
      bus.gain.value = 1;
      const analyser = this.ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.82;
      bus.connect(analyser);
      analyser.connect(this.ctx.destination);
      this.masterGain = bus;
      this.analyser = analyser;
    }
    return this.ctx;
  }

  private getLoopingNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = ctx.sampleRate * 3;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    // Soft pink-weighted noise for warm analog texture
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.14;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  private getOutputNode(ctx: AudioContext): AudioNode {
    return this.masterGain ?? ctx.destination;
  }

  private vol(channel: 'ambience' | 'signal' | 'sfx'): number {
    if (!this.settings || !this.settings.audioEnabled) return 0;
    const m = this.settings.masterVolume / 100;
    if (channel === 'ambience') return m * (this.settings.ambienceVolume / 100);
    if (channel === 'signal') return m * (this.settings.signalVolume / 100);
    return m * (this.settings.sfxVolume / 100);
  }

  public emitCaption(text: string) {
    if (this.settings?.audioCaptions && this.captionListener && text) {
      this.captionListener(text);
    }
  }

  private startAmbience() {
    if (this.ambienceRunning) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const p = ERA_PROFILES[this.currentEra];

    const gain = ctx.createGain();
    gain.gain.value = 0.0001;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = p.filterHz;

    const osc1 = ctx.createOscillator();
    osc1.type = p.osc1Type;
    osc1.frequency.value = p.f1;

    const osc2 = ctx.createOscillator();
    osc2.type = p.osc2Type;
    osc2.frequency.value = p.f2;

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.getOutputNode(ctx));

    // Era environmental noise texture (rain / wind / mill water / air duct)
    const nSrc = ctx.createBufferSource();
    nSrc.buffer = this.getLoopingNoiseBuffer(ctx);
    nSrc.loop = true;

    const nFilter = ctx.createBiquadFilter();
    nFilter.type = 'bandpass';
    nFilter.frequency.value = p.noiseHz;
    nFilter.Q.value = p.noiseQ;

    const nGain = ctx.createGain();
    nGain.gain.value = 0.0001;

    nSrc.connect(nFilter);
    nFilter.connect(nGain);
    nGain.connect(this.getOutputNode(ctx));

    osc1.start();
    osc2.start();
    nSrc.start();

    this.ambienceGain = gain;
    this.ambienceFilter = filter;
    this.ambienceOsc1 = osc1;
    this.ambienceOsc2 = osc2;
    this.ambienceNoise = nSrc;
    this.ambienceNoiseFilter = nFilter;
    this.ambienceNoiseGain = nGain;
    this.ambienceRunning = true;
    this.updateAmbienceGain();
    if (typeof window !== 'undefined' && this.eraPulseTimer === null) {
      this.eraPulseTimer = window.setInterval(() => this.playEraMotif(), 9200);
    }
  }

  private updateAmbienceGain() {
    if (!this.ambienceGain || !this.ctx) return;
    const v = this.vol('ambience');
    const p = ERA_PROFILES[this.currentEra];
    this.ambienceGain.gain.setTargetAtTime(Math.max(0.0001, v * 0.075), this.ctx.currentTime, 0.3);
    if (this.ambienceNoiseGain) {
      this.ambienceNoiseGain.gain.setTargetAtTime(Math.max(0.0001, v * p.noiseScale), this.ctx.currentTime, 0.35);
    }
  }

  private stopAmbience() {
    if (!this.ambienceRunning) return;
    try {
      this.ambienceOsc1?.stop();
      this.ambienceOsc2?.stop();
      this.ambienceNoise?.stop();
      this.ambienceOsc1?.disconnect();
      this.ambienceOsc2?.disconnect();
      this.ambienceNoise?.disconnect();
      this.ambienceGain?.disconnect();
      this.ambienceNoiseGain?.disconnect();
    } catch {
      // ignore already stopped
    }
    this.ambienceOsc1 = null;
    this.ambienceOsc2 = null;
    this.ambienceFilter = null;
    this.ambienceGain = null;
    this.ambienceNoise = null;
    this.ambienceNoiseFilter = null;
    this.ambienceNoiseGain = null;
    this.ambienceRunning = false;
    if (typeof window !== 'undefined' && this.eraPulseTimer !== null) {
      window.clearInterval(this.eraPulseTimer);
      this.eraPulseTimer = null;
    }
  }

  /* ---------------- CONTINUOUS CASSETTE TAPE HISS ---------------- */
  public setCassetteHiss(playing: boolean) {
    if (!playing) {
      this.stopCassetteHiss();
      return;
    }
    this.cassetteActive = true;
    if (!this.settings?.audioEnabled) return;
    if (this.cassetteNoise) {
      this.updateCassetteGain();
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) return;

    const src = ctx.createBufferSource();
    src.buffer = this.getLoopingNoiseBuffer(ctx);
    src.loop = true;

    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.value = 2600;
    hp.Q.value = 0.9;

    const hum = ctx.createOscillator();
    hum.type = 'sine';
    hum.frequency.value = 112;
    const humGain = ctx.createGain();
    humGain.gain.value = 0.08;

    const gain = ctx.createGain();
    gain.gain.value = 0.0001;

    src.connect(hp);
    hp.connect(gain);
    hum.connect(humGain);
    humGain.connect(gain);
    gain.connect(this.getOutputNode(ctx));

    src.start();
    hum.start();

    this.cassetteNoise = src;
    this.cassetteFilter = hp;
    this.cassetteHum = hum;
    this.cassetteGain = gain;
    this.applyCassetteModeNodes();
    this.updateCassetteGain();
  }

  public setCassetteMode(reverse: boolean, slow: boolean) {
    this.cassetteReverse = reverse;
    this.cassetteSlow = slow;
    this.applyCassetteModeNodes();
  }

  private applyCassetteModeNodes() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.cassetteHum) {
      const baseHz = this.cassetteSlow ? 64 : 112;
      this.cassetteHum.frequency.setTargetAtTime(this.cassetteReverse ? baseHz * 1.38 : baseHz, now, 0.12);
    }
    if (this.cassetteFilter) {
      const targetFilter = this.cassetteReverse ? 1450 : this.cassetteSlow ? 1100 : 2600;
      this.cassetteFilter.frequency.setTargetAtTime(targetFilter, now, 0.14);
    }
  }

  public playReverseSwell() {
    this.emitCaption('Magnetic tape flips — back-masked voice rises through static');
    const freqs = [290, 340, 415, 520, 660];
    freqs.forEach((f, i) => {
      window.setTimeout(() => this.playTone(f, 0.14, 'triangle', 'signal', 0.05 + i * 0.015), i * 55);
    });
  }

  public playMorseBurst(pattern = '...---...') {
    if (!this.settings?.audioEnabled) return;
    let offset = 0;
    for (const ch of pattern.slice(0, 12)) {
      if (ch === '.') {
        window.setTimeout(() => this.playTone(740, 0.065, 'sine', 'signal', 0.09), offset);
        offset += 120;
      } else if (ch === '-') {
        window.setTimeout(() => this.playTone(740, 0.175, 'sine', 'signal', 0.09), offset);
        offset += 235;
      } else {
        offset += 150;
      }
    }
  }

  private updateCassetteGain() {
    if (!this.cassetteGain || !this.ctx) return;
    const target = this.cassetteActive ? Math.max(0.0001, this.vol('signal') * 0.055) : 0.0001;
    this.cassetteGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.14);
  }

  private stopCassetteHiss(keepIntent = false) {
    if (!keepIntent) this.cassetteActive = false;
    if (!this.cassetteNoise && !this.cassetteHum) return;
    try {
      this.cassetteNoise?.stop();
      this.cassetteHum?.stop();
      this.cassetteNoise?.disconnect();
      this.cassetteHum?.disconnect();
      this.cassetteFilter?.disconnect();
      this.cassetteGain?.disconnect();
    } catch {
      // ignore
    }
    this.cassetteNoise = null;
    this.cassetteFilter = null;
    this.cassetteHum = null;
    this.cassetteGain = null;
  }

  /* ---------------- CONTINUOUS RADIO TUNER STATIC <-> CARRIER ---------------- */
  public setRadioMonitor(active: boolean, proximity01 = 0.2, targetHz = 866) {
    this.radioProximity = Math.max(0, Math.min(1, proximity01));
    this.radioTargetHz = targetHz;
    if (!active) {
      this.stopRadioMonitor();
      return;
    }
    this.radioActive = true;
    if (!this.settings?.audioEnabled) return;
    if (!this.radioNoise) {
      const ctx = this.ensureContext();
      if (!ctx) return;

      const src = ctx.createBufferSource();
      src.buffer = this.getLoopingNoiseBuffer(ctx);
      src.loop = true;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1750;
      bp.Q.value = 0.85;

      const nGain = ctx.createGain();
      nGain.gain.value = 0.0001;

      src.connect(bp);
      bp.connect(nGain);
      nGain.connect(this.getOutputNode(ctx));

      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = this.radioTargetHz;

      const cGain = ctx.createGain();
      cGain.gain.value = 0.0001;

      osc.connect(cGain);
      cGain.connect(this.getOutputNode(ctx));

      src.start();
      osc.start();

      this.radioNoise = src;
      this.radioNoiseGain = nGain;
      this.radioCarrier = osc;
      this.radioCarrierGain = cGain;
    }
    this.updateRadioGains();
  }

  private updateRadioGains() {
    if (!this.ctx || !this.radioNoiseGain || !this.radioCarrierGain || !this.radioCarrier) return;
    const base = this.radioActive ? this.vol('signal') : 0;
    const prox = this.radioProximity;
    const staticAmt = Math.max(0.0001, base * (1 - prox * 0.88) * 0.09);
    const carrierAmt = Math.max(0.0001, base * Math.pow(prox, 3) * 0.065);
    const detunedHz = this.radioTargetHz - (1 - prox) * 160;
    const now = this.ctx.currentTime;
    this.radioNoiseGain.gain.setTargetAtTime(staticAmt, now, 0.06);
    this.radioCarrierGain.gain.setTargetAtTime(carrierAmt, now, 0.06);
    this.radioCarrier.frequency.setTargetAtTime(prox > 0.96 ? this.radioTargetHz : detunedHz, now, 0.05);
  }

  private stopRadioMonitor(keepIntent = false) {
    if (!keepIntent) this.radioActive = false;
    if (!this.radioNoise && !this.radioCarrier) return;
    try {
      this.radioNoise?.stop();
      this.radioCarrier?.stop();
      this.radioNoise?.disconnect();
      this.radioCarrier?.disconnect();
      this.radioNoiseGain?.disconnect();
      this.radioCarrierGain?.disconnect();
    } catch {
      // ignore
    }
    this.radioNoise = null;
    this.radioNoiseGain = null;
    this.radioCarrier = null;
    this.radioCarrierGain = null;
  }

  /* ---------------- ONE-SHOT SFX & CUES ---------------- */
  public playTone(
    freq: number,
    duration = 0.14,
    type: OscillatorType = 'sine',
    channel: 'signal' | 'sfx' = 'sfx',
    gainScale = 0.15,
    caption?: string
  ) {
    this.lastBurstTime = performance.now();
    if (caption) this.emitCaption(caption);
    const level = this.vol(channel) * gainScale;
    if (level <= 0.0005) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(level, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.getOutputNode(ctx));
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playStaticBurst(duration = 0.12, caption?: string) {
    this.lastBurstTime = performance.now();
    if (caption) this.emitCaption(caption);
    const level = this.vol('signal') * 0.09;
    if (level <= 0.0005) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.8));
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.value = 1400;
    bandpass.Q.value = 1.2;

    const gain = ctx.createGain();
    gain.gain.value = level;

    source.connect(bandpass);
    bandpass.connect(gain);
    gain.connect(this.getOutputNode(ctx));
    source.start();
  }

  public playClick() {
    this.playTone(520, 0.045, 'triangle', 'sfx', 0.08);
  }

  public playDiscovery(caption = 'Quiet chime — evidence logged') {
    this.emitCaption(caption);
    this.playTone(440, 0.22, 'sine', 'sfx', 0.12);
    window.setTimeout(() => this.playTone(554.37, 0.28, 'sine', 'sfx', 0.11), 90);
    window.setTimeout(() => this.playTone(659.25, 0.38, 'triangle', 'sfx', 0.09), 185);
  }

  public playPulse() {
    this.emitCaption('Low radar pulse sweeps the room');
    this.playTone(220, 0.35, 'sine', 'signal', 0.14);
    window.setTimeout(() => this.playTone(330, 0.25, 'sine', 'signal', 0.08), 110);
  }

  public playPuzzleSolved(caption = 'Harmonic lock engages — obstacle cleared') {
    this.emitCaption(caption);
    const notes = [293.66, 369.99, 440, 587.33];
    notes.forEach((n, idx) => {
      window.setTimeout(() => this.playTone(n, 0.32, 'triangle', 'signal', 0.13), idx * 95);
    });
  }

  public playError(caption = 'Dull mechanical buzz — rejected') {
    this.emitCaption(caption);
    this.playTone(145, 0.16, 'sawtooth', 'sfx', 0.09);
    window.setTimeout(() => this.playTone(118, 0.2, 'sawtooth', 'sfx', 0.08), 90);
  }

  public playRadioTune(proximity01: number) {
    if (this.radioActive) {
      this.radioProximity = Math.max(0, Math.min(1, proximity01));
      this.updateRadioGains();
      return;
    }
    if (proximity01 > 0.92) {
      this.playTone(866, 0.08, 'sine', 'signal', 0.12);
    } else if (proximity01 > 0.6) {
      this.playTone(420 + proximity01 * 420, 0.05, 'triangle', 'signal', 0.06);
    } else {
      this.playStaticBurst(0.05);
    }
  }

  public playCassetteClick(playing: boolean) {
    this.playTone(
      playing ? 280 : 190,
      0.06,
      'square',
      'signal',
      0.08,
      playing ? 'Cassette click — magnetic tape hiss begins' : 'Cassette mechanical stop'
    );
    this.setCassetteHiss(playing);
    if (playing) {
      window.setTimeout(() => this.playStaticBurst(0.14), 55);
    }
  }

  public playTemporalShift() {
    this.emitCaption('Sub-bass frequency drop — timeline shifts');
    this.playStaticBurst(0.28);
    this.playTone(110, 0.55, 'sawtooth', 'signal', 0.11);
    window.setTimeout(() => this.playTone(86.6, 0.75, 'sine', 'signal', 0.15), 140);
  }

  public playArcadeBlip(freq = 640, dur = 0.07) {
    this.playTone(freq, dur, 'square', 'sfx', 0.08);
  }

  public playArcadePowerup() {
    this.playTone(523.25, 0.07, 'triangle', 'sfx', 0.09);
    window.setTimeout(() => this.playTone(659.25, 0.07, 'triangle', 'sfx', 0.09), 55);
    window.setTimeout(() => this.playTone(880, 0.14, 'square', 'sfx', 0.07), 110);
  }

  public playArcadeExplosion() {
    this.playStaticBurst(0.11);
    this.playTone(138, 0.14, 'sawtooth', 'sfx', 0.085);
    window.setTimeout(() => this.playTone(76, 0.18, 'triangle', 'sfx', 0.09), 48);
  }

  public playArcadeChord(freqs: number[] = [293.66, 369.99, 440, 587.33]) {
    freqs.forEach((f, idx) => {
      window.setTimeout(() => this.playTone(f, 0.22, 'triangle', 'signal', 0.075), idx * 45);
    });
  }

  public playArcadeHeartbeat() {
    this.playTone(62, 0.11, 'sine', 'sfx', 0.11);
    window.setTimeout(() => this.playTone(52, 0.14, 'sine', 'sfx', 0.085), 145);
  }

  public playArcadeAnomaly() {
    this.emitCaption('86.6 FM carrier bleed across the arcade monitor');
    this.playStaticBurst(0.16);
    this.playTone(433, 0.28, 'sine', 'signal', 0.095);
    window.setTimeout(() => this.playTone(866, 0.34, 'triangle', 'signal', 0.075), 90);
    window.setTimeout(() => this.playTone(649.5, 0.24, 'sine', 'signal', 0.055), 190);
  }

  public playArcadeCountdown(go = false) {
    this.playTone(go ? 880 : 440, go ? 0.14 : 0.07, go ? 'triangle' : 'square', 'sfx', go ? 0.09 : 0.06);
  }

  public setArcadeSynth(active: boolean, gameId?: string, combo = 1) {
    if (gameId) this.arcadeSynthGame = gameId;
    this.arcadeSynthCombo = Math.max(1, Math.min(8, combo));

    if (!active) {
      this.arcadeSynthActive = false;
      if (this.arcadeSynthTimer !== null) {
        window.clearTimeout(this.arcadeSynthTimer);
        this.arcadeSynthTimer = null;
      }
      return;
    }

    if (this.arcadeSynthActive) return;
    this.arcadeSynthActive = true;
    this.arcadeSynthStep = 0;

    const PATTERNS: Record<string, { bass: number[]; arp: number[]; baseMs: number; wave: OscillatorType }> = {
      // Moody dark D-minor pulse for Blackwood Maze & Defender
      maze: {
        bass: [73.42, 73.42, 87.31, 73.42, 65.41, 65.41, 82.41, 69.3],
        arp: [293.66, 0, 349.23, 0, 440, 0, 329.63, 293.66],
        baseMs: 265,
        wave: 'triangle',
      },
      defender: {
        bass: [82.41, 82.41, 98.0, 82.41, 110.0, 98.0, 73.42, 82.41],
        arp: [329.63, 392.0, 493.88, 392.0, 440.0, 0, 293.66, 329.63],
        baseMs: 185,
        wave: 'sawtooth',
      },
      // Warm calming pentatonic drift for Signal Fisher
      fisher: {
        bass: [110.0, 0, 0, 0, 146.83, 0, 0, 0],
        arp: [329.63, 0, 392.0, 0, 440.0, 0, 587.33, 0],
        baseMs: 410,
        wave: 'sine',
      },
      // Crisp 1986 synthwave pulse for action cabinets
      runner: {
        bass: [110.0, 110.0, 130.81, 110.0, 146.83, 130.81, 98.0, 110.0],
        arp: [440.0, 0, 523.25, 659.25, 587.33, 0, 392.0, 523.25],
        baseMs: 195,
        wave: 'triangle',
      },
      nullascii: {
        bass: [92.5, 0, 110.0, 0, 82.41, 0, 98.0, 0],
        arp: [0, 369.99, 0, 440.0, 0, 329.63, 0, 0],
        baseMs: 320,
        wave: 'sine',
      },
    };

    const tick = () => {
      if (!this.arcadeSynthActive) {
        this.arcadeSynthTimer = null;
        return;
      }
      const key =
        this.arcadeSynthGame in PATTERNS ? this.arcadeSynthGame : 'runner';
      const pat = PATTERNS[key];
      const idx = this.arcadeSynthStep % pat.bass.length;
      this.arcadeSynthStep++;

      if (this.settings?.audioEnabled && !(typeof document !== 'undefined' && document.hidden)) {
        const ambVol = Math.max(0.25, Math.min(1, this.vol('ambience')));
        const bassHz = pat.bass[idx];
        const arpHz = pat.arp[idx];
        if (bassHz > 0) {
          this.playTone(bassHz, (pat.baseMs / 1000) * 0.72, pat.wave, 'signal', 0.026 * ambVol);
        }
        if (arpHz > 0) {
          this.playTone(arpHz, (pat.baseMs / 1000) * 0.45, 'sine', 'signal', 0.017 * ambVol);
        }
      }

      const speedFactor =
        this.arcadeSynthGame === 'fisher'
          ? 1
          : Math.max(0.72, 1 - (this.arcadeSynthCombo - 1) * 0.042);
      const nextMs = Math.round(pat.baseMs * speedFactor);
      this.arcadeSynthTimer = window.setTimeout(tick, nextMs);
    };

    tick();
  }
}

export const soundEngine = new SignalSoundEngine();
