import type {
  AccessibilitySettings,
  AchievementTier,
  AmbientPropKind,
  LocationArchetype,
  PsychologicalAudioCueKind,
  PsychologicalEventKind,
  TemporalVariant,
  TransitionKind,
  YearKey,
} from '../types/game';
import type { SurfaceMaterial } from '../types/exploration';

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

interface LocationAudioMod {
  noiseHzMul: number;
  noiseQ: number;
  noiseScaleMul: number;
  filterHzMul: number;
  droneScale: number;
}

const LOCATION_AUDIO_MODS: Record<LocationArchetype, LocationAudioMod> = {
  forest: { noiseHzMul: 1.15, noiseQ: 0.5, noiseScaleMul: 1.35, filterHzMul: 0.9, droneScale: 0.85 },
  bunker: { noiseHzMul: 0.62, noiseQ: 1.8, noiseScaleMul: 1.05, filterHzMul: 1.1, droneScale: 1.15 },
  residential: { noiseHzMul: 0.52, noiseQ: 0.75, noiseScaleMul: 0.55, filterHzMul: 0.72, droneScale: 0.65 },
  powerplant: { noiseHzMul: 0.88, noiseQ: 1.4, noiseScaleMul: 1.25, filterHzMul: 1.35, droneScale: 1.25 },
  cave: { noiseHzMul: 0.44, noiseQ: 2.2, noiseScaleMul: 0.9, filterHzMul: 0.82, droneScale: 1.3 },
  hq: { noiseHzMul: 0.58, noiseQ: 0.9, noiseScaleMul: 0.45, filterHzMul: 0.68, droneScale: 0.55 },
  arcade: { noiseHzMul: 1.05, noiseQ: 1.25, noiseScaleMul: 0.68, filterHzMul: 1.25, droneScale: 0.9 },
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
  private currentLocation: LocationArchetype = 'forest';
  private tensionLevel = 0.2;
  private pausedDuck = false;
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
  private lastHoverCueTime = 0;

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

  public setLocationEnvironment(
    archetype: LocationArchetype,
    year: YearKey,
    tension01 = 0.2
  ) {
    const eraChanged = this.currentEra !== year;
    const locChanged = this.currentLocation !== archetype;
    const clampedTension = Math.max(0, Math.min(1, tension01));
    const tensionChanged = Math.abs(this.tensionLevel - clampedTension) > 0.08;
    if (!eraChanged && !locChanged && !tensionChanged && this.ambienceRunning) return;

    this.currentEra = year;
    this.currentLocation = archetype;
    this.tensionLevel = clampedTension;

    if (!this.ambienceRunning || !this.ctx) return;
    const p = ERA_PROFILES[year];
    const m = LOCATION_AUDIO_MODS[archetype];
    const now = this.ctx.currentTime;
    try {
      if (this.ambienceOsc1) {
        this.ambienceOsc1.type = p.osc1Type;
        this.ambienceOsc1.frequency.setTargetAtTime(p.f1, now, 0.85);
      }
      if (this.ambienceOsc2) {
        this.ambienceOsc2.type = p.osc2Type;
        // Slight tension detune adds restrained unease at high paradox/fear
        this.ambienceOsc2.frequency.setTargetAtTime(
          p.f2 + clampedTension * 1.4,
          now,
          0.85
        );
      }
      if (this.ambienceFilter) {
        this.ambienceFilter.frequency.setTargetAtTime(
          p.filterHz * m.filterHzMul + clampedTension * 55,
          now,
          0.85
        );
      }
      if (this.ambienceNoiseFilter) {
        this.ambienceNoiseFilter.frequency.setTargetAtTime(
          Math.max(90, p.noiseHz * m.noiseHzMul),
          now,
          0.85
        );
        this.ambienceNoiseFilter.Q.setTargetAtTime(m.noiseQ, now, 0.85);
      }
      this.updateAmbienceGain();
      if (eraChanged) {
        this.playEraBridge(year);
      }
    } catch {
      // ignore transition errors
    }
  }

  public setPausedDuck(paused: boolean) {
    if (this.pausedDuck === paused) return;
    this.pausedDuck = paused;
    this.updateAmbienceGain();
  }

  private playEraMotif() {
    if (!this.ambienceRunning || !this.settings?.audioEnabled || this.pausedDuck) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    const v = this.vol('ambience');
    if (v <= 0.01) return;

    // Location-specific organic ambient one-shot
    if (this.currentLocation === 'cave' || this.currentLocation === 'bunker') {
      // Subterranean water drip with soft resonant echo
      const baseHz = this.currentLocation === 'cave' ? 1120 : 880;
      this.playTone(baseHz, 0.06, 'sine', 'sfx', 0.026 * v);
      window.setTimeout(() => this.playTone(baseHz * 1.24, 0.09, 'sine', 'sfx', 0.014 * v), 95);
      return;
    }
    if (this.currentLocation === 'residential' || this.currentLocation === 'hq') {
      // Quiet hallway quartz double-tick
      this.playTone(1680, 0.018, 'triangle', 'sfx', 0.016 * v);
      window.setTimeout(() => this.playTone(1420, 0.018, 'triangle', 'sfx', 0.012 * v), 500);
      return;
    }
    if (this.currentLocation === 'powerplant') {
      // Faint industrial relay pulse / steam hiss
      this.playTone(120, 0.42, 'triangle', 'sfx', 0.026 * v);
      return;
    }
    if (this.currentLocation === 'arcade') {
      // Distant idle cabinet attract chime
      this.playTone(523.25, 0.14, 'triangle', 'signal', 0.014 * v);
      window.setTimeout(() => this.playTone(659.25, 0.18, 'sine', 'signal', 0.012 * v), 140);
      return;
    }

    // Forest / era signature harmonic
    if (this.currentEra === 1920) {
      this.playTone(392, 1.4, 'sine', 'sfx', 0.032 * v);
      window.setTimeout(() => this.playTone(587.3, 1.1, 'triangle', 'sfx', 0.016 * v), 180);
    } else if (this.currentEra === 1953) {
      this.playTone(1320, 0.03, 'square', 'sfx', 0.02 * v);
      window.setTimeout(() => this.playTone(990, 0.028, 'square', 'sfx', 0.015 * v), 140);
    } else if (this.currentEra === 1986) {
      this.playTone(433, 0.9, 'sine', 'signal', 0.02 * v);
    } else {
      this.playTone(246.9, 1.3, 'sine', 'signal', 0.026 * v);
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

  private vol(channel: 'ambience' | 'cinematic' | 'signal' | 'sfx'): number {
    if (!this.settings || !this.settings.audioEnabled) return 0;
    const m = this.settings.masterVolume / 100;
    if (channel === 'ambience') return m * (this.settings.ambienceVolume / 100);
    if (channel === 'cinematic') {
      const cv = typeof this.settings.cinematicVolume === 'number' ? this.settings.cinematicVolume : 65;
      return m * (cv / 100);
    }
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
    const duck = this.pausedDuck ? 0.22 : 1;
    const v = this.vol('ambience') * duck;
    const p = ERA_PROFILES[this.currentEra];
    const m = LOCATION_AUDIO_MODS[this.currentLocation];
    const tensionBoost = 1 + this.tensionLevel * 0.35;
    this.ambienceGain.gain.setTargetAtTime(
      Math.max(0.0001, v * 0.072 * m.droneScale * tensionBoost),
      this.ctx.currentTime,
      0.35
    );
    if (this.ambienceNoiseGain) {
      this.ambienceNoiseGain.gain.setTargetAtTime(
        Math.max(0.0001, v * p.noiseScale * m.noiseScaleMul),
        this.ctx.currentTime,
        0.4
      );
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

  /** Restrained, throttled focus/hover cue for interactive homepage props (never triggers autoplay warnings). */
  public playMenuHover(kind: 'default' | 'arcade' | 'network' = 'default') {
    if (!this.settings?.audioEnabled) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    if (!this.ctx || this.ctx.state !== 'running') return;
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - this.lastHoverCueTime < 95) return;
    this.lastHoverCueTime = nowMs;
    if (kind === 'arcade') {
      this.playTone(660, 0.032, 'triangle', 'sfx', 0.038);
    } else if (kind === 'network') {
      this.playTone(433, 0.042, 'sine', 'signal', 0.034);
    } else {
      this.playTone(480, 0.024, 'triangle', 'sfx', 0.028);
    }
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

  public playAchievementUnlock(tier: AchievementTier = 'field', label = 'Commendation seal unlocked') {
    this.emitCaption(label);
    const chordByTier: Record<AchievementTier, number[]> = {
      field: [440, 554.37, 659.25],
      classified: [493.88, 622.25, 739.99, 987.77],
      archivist: [523.25, 659.25, 783.99, 1046.5],
      anomaly: [433, 649.5, 866, 1299],
    };
    const notes = chordByTier[tier] ?? chordByTier.field;
    notes.forEach((n, idx) => {
      const wave: OscillatorType = idx === notes.length - 1 ? 'sine' : 'triangle';
      window.setTimeout(() => this.playTone(n, 0.38, wave, 'sfx', 0.115), idx * 78);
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

  public playArcadeCrackle(intensity = 1) {
    const boost = Math.min(8, Math.max(1, intensity));
    const baseHz = 820 + boost * 65;
    this.lastBurstTime = performance.now();
    // Staggered high-voltage micro-arcs
    this.playTone(baseHz, 0.028, 'sawtooth', 'sfx', 0.075);
    window.setTimeout(() => this.playTone(baseHz * 1.48, 0.024, 'square', 'sfx', 0.055), 18);
    window.setTimeout(() => this.playTone(baseHz * 0.72, 0.036, 'sawtooth', 'sfx', 0.05), 38);

    // Crisp high-pass static snap
    const level = this.vol('sfx') * (0.08 + Math.min(0.05, boost * 0.006));
    if (level <= 0.0005) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const dur = 0.085;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      // Sparse spiky electric impulses layered over fast-decay white noise
      const spike = Math.random() > 0.84 ? 1.8 : 0.45;
      data[i] = (Math.random() * 2 - 1) * spike * Math.exp(-i / (len * 0.36));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1850;
    const gain = ctx.createGain();
    gain.gain.value = level;
    src.connect(hp);
    hp.connect(gain);
    gain.connect(this.getOutputNode(ctx));
    src.start();
  }

  public playArcadeZap() {
    this.lastBurstTime = performance.now();
    const level = this.vol('sfx') * 0.085;
    if (level <= 0.0005) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1480, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.065);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(level, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.072);

    osc.connect(gain);
    gain.connect(this.getOutputNode(ctx));
    osc.start(now);
    osc.stop(now + 0.08);
    this.playStaticBurst(0.04);
  }

  public playArcadeThunder(wonPoint: boolean) {
    this.lastBurstTime = performance.now();
    this.emitCaption(wonPoint ? 'Thunder burst — point scored' : 'Low thunder rumble — Echo scored');

    const level = this.vol('sfx') * 0.17;
    const ctx = level > 0.0005 ? this.ensureContext() : null;
    if (ctx && level > 0.0005) {
      const now = ctx.currentTime;
      // Filtered noise thunderclap with secondary return-stroke roll
      const dur = 0.62;
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const t = i / ctx.sampleRate;
        const env =
          Math.exp(-t * 5.2) + 0.55 * Math.exp(-Math.pow((t - 0.14) * 14, 2));
        data[i] = (Math.random() * 2 - 1) * env;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1150, now);
      lp.frequency.exponentialRampToValueAtTime(145, now + 0.52);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(level, now);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      src.connect(lp);
      lp.connect(nGain);
      nGain.connect(this.getOutputNode(ctx));
      src.start(now);

      // Deep sub-bass drop
      const sub = ctx.createOscillator();
      const sGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(wonPoint ? 112 : 84, now);
      sub.frequency.exponentialRampToValueAtTime(34, now + 0.45);
      sGain.gain.setValueAtTime(0.0001, now);
      sGain.gain.exponentialRampToValueAtTime(level * 0.85, now + 0.015);
      sGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
      sub.connect(sGain);
      sGain.connect(this.getOutputNode(ctx));
      sub.start(now);
      sub.stop(now + 0.5);
    }

    if (wonPoint) {
      window.setTimeout(() => this.playArcadeChord([440, 554.37, 659.25]), 65);
    } else {
      window.setTimeout(() => this.playTone(130, 0.24, 'sawtooth', 'sfx', 0.075), 55);
    }
  }

  /** Multi-stage 1986 brass token coin-mech sound: slot ping -> chute rattle -> drop clunk -> B5/E6 credit chime */
  public playArcadeCoinInsert() {
    this.emitCaption('Brass token drops into 25¢ slot — credit chime');
    if (!this.settings?.audioEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const sfxVol = Math.max(0.15, this.vol('sfx'));

    // 1. Metallic rim ping against steel faceplate
    const ping = ctx.createOscillator();
    const pingGain = ctx.createGain();
    ping.type = 'triangle';
    ping.frequency.setValueAtTime(2480, now);
    ping.frequency.exponentialRampToValueAtTime(1920, now + 0.065);
    pingGain.gain.setValueAtTime(0.0001, now);
    pingGain.gain.exponentialRampToValueAtTime(0.09 * sfxVol, now + 0.004);
    pingGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
    ping.connect(pingGain);
    pingGain.connect(this.getOutputNode(ctx));
    ping.start(now);
    ping.stop(now + 0.085);

    // 2. Coin chute metallic tumble ticks
    [0.085, 0.165, 0.235].forEach((offset, idx) => {
      const tickOsc = ctx.createOscillator();
      const tickGain = ctx.createGain();
      tickOsc.type = 'square';
      const base = 1480 + idx * 240;
      tickOsc.frequency.setValueAtTime(base, now + offset);
      tickOsc.frequency.exponentialRampToValueAtTime(base * 0.62, now + offset + 0.028);
      tickGain.gain.setValueAtTime(0.0001, now + offset);
      tickGain.gain.exponentialRampToValueAtTime(0.032 * sfxVol, now + offset + 0.003);
      tickGain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.034);
      tickOsc.connect(tickGain);
      tickGain.connect(this.getOutputNode(ctx));
      tickOsc.start(now + offset);
      tickOsc.stop(now + offset + 0.04);
    });

    // 3. Micro-switch bottom clunk into coin box
    const clunk = ctx.createOscillator();
    const clunkGain = ctx.createGain();
    clunk.type = 'sine';
    clunk.frequency.setValueAtTime(215, now + 0.305);
    clunk.frequency.exponentialRampToValueAtTime(78, now + 0.385);
    clunkGain.gain.setValueAtTime(0.0001, now + 0.305);
    clunkGain.gain.exponentialRampToValueAtTime(0.11 * sfxVol, now + 0.312);
    clunkGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.395);
    clunk.connect(clunkGain);
    clunkGain.connect(this.getOutputNode(ctx));
    clunk.start(now + 0.305);
    clunk.stop(now + 0.41);

    // 4. Classic arcade dual-tone credit chime (B5 -> E6)
    window.setTimeout(() => this.playTone(987.77, 0.095, 'square', 'sfx', 0.075), 345);
    window.setTimeout(() => this.playTone(1318.51, 0.25, 'triangle', 'sfx', 0.11), 430);
    window.setTimeout(() => this.playTone(1318.51, 0.18, 'sine', 'signal', 0.055), 430);
  }

  /** Subtle unplugged CRT flicker static pop + low coil whine for Cabinet 09 */
  public playArcadeFlicker(strong = false) {
    if (!this.settings?.audioEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const dur = strong ? 0.26 : 0.12;
    const level = Math.max(0.0001, this.vol('signal') * (strong ? 0.11 : 0.045));
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(strong ? 1600 : 2100, now);
    bp.Q.value = 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(level, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.getOutputNode(ctx));
    src.start(now);

    if (strong) {
      this.playTone(86.6, 0.32, 'sine', 'signal', 0.08);
      window.setTimeout(() => this.playTone(866, 0.18, 'triangle', 'signal', 0.065), 60);
    }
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
      // Brooding nocturnal 1986 highway pulse for Cabinet 09 · Blackwood Midnight Drive
      drive: {
        bass: [65.41, 65.41, 65.41, 77.78, 58.27, 58.27, 73.42, 65.41],
        arp: [261.63, 0, 311.13, 392.0, 233.08, 0, 293.66, 311.13],
        baseMs: 190,
        wave: 'sawtooth',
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

  /** Distant rolling thunder rumble triggered alongside restrained lightning. */
  public playThunder() {
    this.emitCaption('Distant thunder rolls across Blackwood valley');
    const v = Math.max(this.vol('ambience'), this.vol('cinematic') * 0.7);
    if (v <= 0.005) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    try {
      const src = ctx.createBufferSource();
      src.buffer = this.getLoopingNoiseBuffer(ctx);
      src.loop = true;
      const filt = ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(145, now);
      filt.frequency.exponentialRampToValueAtTime(52, now + 2.4);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(v * 0.24, now + 0.24);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 2.65);
      src.connect(filt);
      filt.connect(g);
      g.connect(this.getOutputNode(ctx));
      src.start(now);
      src.stop(now + 2.75);
      this.lastBurstTime = performance.now();
    } catch {
      // ignore audio error
    }
  }

  /** Context-aware cinematic transition cues respecting cinematicVolume. */
  public playTransitionSfx(kind: TransitionKind, temporalVariant?: TemporalVariant) {
    const v = this.vol('cinematic');
    if (v <= 0.005) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    try {
      if (kind === 'temporal') {
        const base = temporalVariant === 'anomaly' ? 68 : temporalVariant === 'unstable' ? 82 : 96;
        this.playTone(base, 1.35, 'sawtooth', 'signal', 0.09 * v);
        this.playTone(base * 2.02, 1.15, 'sine', 'signal', 0.075 * v);
        window.setTimeout(() => this.playTone(base * 3, 0.75, 'triangle', 'signal', 0.055 * v), 260);
        window.setTimeout(() => this.playTone(433, 0.55, 'sine', 'signal', 0.05 * v), 620);
        this.emitCaption(
          temporalVariant === 'anomaly'
            ? 'Deep discordant seam resonance swells across eras'
            : 'Electrical resonance sweeps between timelines'
        );
        return;
      }
      if (kind === 'terminal' || kind === 'arcade') {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(kind === 'arcade' ? 180 : 120, now);
        osc.frequency.exponentialRampToValueAtTime(kind === 'arcade' ? 920 : 1480, now + 0.16);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.06 * v, now + 0.025);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
        osc.connect(g);
        g.connect(this.getOutputNode(ctx));
        osc.start(now);
        osc.stop(now + 0.24);
        return;
      }
      if (kind === 'season' || kind === 'revelation') {
        this.playTone(73.4, 1.4, 'triangle', 'signal', 0.11 * v);
        window.setTimeout(() => this.playTone(110, 1.1, 'sine', 'signal', 0.08 * v), 180);
        return;
      }
      if (kind === 'evidence') {
        this.playTone(587.3, 0.24, 'sine', 'sfx', 0.05 * v);
        window.setTimeout(() => this.playTone(880, 0.35, 'triangle', 'sfx', 0.04 * v), 90);
        return;
      }
      // Soft air whoosh for room / building / forest / episode / document
      const src = ctx.createBufferSource();
      src.buffer = this.getLoopingNoiseBuffer(ctx);
      const filt = ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(kind === 'document' ? 1400 : 320, now);
      filt.frequency.exponentialRampToValueAtTime(kind === 'document' ? 760 : 620, now + 0.22);
      filt.Q.value = kind === 'document' ? 1.8 : 0.8;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.065 * v, now + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
      src.connect(filt);
      filt.connect(g);
      g.connect(this.getOutputNode(ctx));
      src.start(now);
      src.stop(now + 0.3);
    } catch {
      // ignore audio errors
    }
  }

  /** Tactile audio feedback for interactive environmental objects. */
  public playPropSfx(kind: AmbientPropKind, caption?: string) {
    if (caption) this.emitCaption(caption);
    const v = this.vol('sfx');
    if (v <= 0.005) return;
    switch (kind) {
      case 'lightswitch':
      case 'panel':
        this.playTone(520, 0.025, 'square', 'sfx', 0.07 * v);
        window.setTimeout(() => this.playTone(310, 0.03, 'triangle', 'sfx', 0.05 * v), 35);
        break;
      case 'clock':
        this.playTone(1520, 0.025, 'triangle', 'sfx', 0.05 * v);
        window.setTimeout(() => this.playTone(1240, 0.025, 'triangle', 'sfx', 0.04 * v), 260);
        break;
      case 'tv':
      case 'radio':
        this.playTone(433, 0.18, 'sine', 'signal', 0.045 * v);
        this.playTone(866, 0.12, 'triangle', 'signal', 0.025 * v);
        break;
      case 'drawer':
      case 'cabinet':
        this.playTone(165, 0.14, 'sawtooth', 'sfx', 0.035 * v);
        window.setTimeout(() => this.playTone(125, 0.09, 'triangle', 'sfx', 0.04 * v), 90);
        break;
      case 'window':
        this.playTone(980, 0.09, 'sine', 'sfx', 0.03 * v);
        break;
      case 'newspaper':
      case 'photo':
      case 'cassette':
      case 'belonging':
      default:
        this.playTone(640, 0.05, 'triangle', 'sfx', 0.032 * v);
        break;
    }
  }

  /** Subtle psychological anomaly cue (never harsh or jumpscare-like). */
  public playPsychologicalCue(kind: PsychologicalEventKind, caption?: string) {
    if (caption) this.emitCaption(caption);
    const v = this.vol('cinematic');
    if (v <= 0.005) return;
    if (kind === 'clock_impossible') {
      this.playTone(1480, 0.03, 'triangle', 'signal', 0.045 * v);
      window.setTimeout(() => this.playTone(1760, 0.03, 'triangle', 'signal', 0.038 * v), 180);
    } else if (kind === 'silhouette_vanish') {
      this.playTone(92, 0.55, 'sine', 'signal', 0.05 * v);
    } else if (kind === 'era_bleed_2052') {
      this.playTone(65.4, 1.3, 'sawtooth', 'signal', 0.042 * v);
      this.playTone(196, 0.9, 'sine', 'signal', 0.028 * v);
    } else if (kind === 'tv_ghost' || kind === 'radio_cross_decade') {
      this.playTone(433, 0.85, 'sine', 'signal', 0.03 * v);
    } else {
      this.playTone(220, 0.7, 'sine', 'signal', 0.028 * v);
    }
  }

  /** Connect a node through a stereo panner when supported, falling back safely to mono. */
  private connectWithPan(node: AudioNode, pan = 0): AudioNode {
    if (!this.ctx || !this.masterGain) return node;
    const clamped = Math.max(-0.85, Math.min(0.85, pan));
    if (typeof this.ctx.createStereoPanner === 'function' && Math.abs(clamped) > 0.01) {
      const panner = this.ctx.createStereoPanner();
      panner.pan.setValueAtTime(clamped, this.ctx.currentTime);
      node.connect(panner);
      panner.connect(this.masterGain);
      return panner;
    }
    node.connect(this.masterGain);
    return this.masterGain;
  }

  /**
   * Intentional Silence mechanic: smoothly dips background ambience, holds stillness,
   * optionally leaves a single quiet room pulse, then restores ambience gently.
   */
  public triggerAtmosphericSilence(
    holdMs = 2800,
    restoreMs = 1400,
    caption?: string
  ) {
    if (caption) this.emitCaption(caption);
    if (!this.ctx || !this.ambienceGain || !this.ambienceRunning) return;
    const now = this.ctx.currentTime;
    const currentVal = Math.max(0.001, this.ambienceGain.gain.value);
    const holdSec = Math.max(0.5, Math.min(8, holdMs / 1000));
    const restoreSec = Math.max(0.4, Math.min(4, restoreMs / 1000));
    try {
      this.ambienceGain.gain.cancelScheduledValues(now);
      this.ambienceGain.gain.setValueAtTime(currentVal, now);
      this.ambienceGain.gain.linearRampToValueAtTime(currentVal * 0.06, now + 0.55);
      this.ambienceGain.gain.setValueAtTime(currentVal * 0.06, now + 0.55 + holdSec);
      this.ambienceGain.gain.linearRampToValueAtTime(currentVal, now + 0.55 + holdSec + restoreSec);
    } catch {
      // Ignore audio automation exceptions if context is suspended
    }
  }

  /** Restrained, stereo-positioned layered psychological audio cue (zero harsh jumpscares). */
  public playPsychologicalLayer(
    cue: PsychologicalAudioCueKind,
    opts?: {
      pan?: number;
      intensity01?: number;
      caption?: string;
      allowSudden?: boolean;
      allowLowFreq?: boolean;
    }
  ) {
    if (opts?.caption) this.emitCaption(opts.caption);
    const ctx = this.ctx;
    if (!ctx || !this.masterGain || ctx.state !== 'running') return;
    const baseVol = this.vol('cinematic') * Math.max(0, Math.min(1.25, opts?.intensity01 ?? 0.85));
    if (baseVol <= 0.004) return;

    const pan = opts?.pan ?? 0;
    const now = ctx.currentTime;

    const spawnTone = (
      freq: number,
      dur: number,
      type: OscillatorType,
      peak: number,
      delay = 0,
      endFreq?: number,
      attack = 0.03
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + delay);
      if (endFreq !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + delay + dur);
      }
      const capped = Math.min(0.08, peak * baseVol);
      gain.gain.setValueAtTime(0.0001, now + delay);
      gain.gain.linearRampToValueAtTime(capped, now + delay + Math.min(attack, dur * 0.45));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
      osc.connect(gain);
      this.connectWithPan(gain, pan);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.04);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };
    };

    const spawnFilteredNoise = (
      dur: number,
      centerHz: number,
      q: number,
      peak: number,
      delay = 0
    ) => {
      if (!this.noiseBuffer) return;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(centerHz, now + delay);
      filter.Q.setValueAtTime(q, now + delay);
      const gain = ctx.createGain();
      const capped = Math.min(0.065, peak * baseVol);
      gain.gain.setValueAtTime(0.0001, now + delay);
      gain.gain.linearRampToValueAtTime(capped, now + delay + Math.min(0.18, dur * 0.35));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
      src.connect(filter);
      filter.connect(gain);
      this.connectWithPan(gain, pan);
      src.start(now + delay);
      src.stop(now + delay + dur + 0.05);
      src.onended = () => {
        src.disconnect();
        filter.disconnect();
        gain.disconnect();
      };
    };

    switch (cue) {
      case 'silence_drop':
        this.triggerAtmosphericSilence(2800, 1400);
        break;
      case 'footsteps_distant':
        spawnFilteredNoise(0.11, 520, 1.4, 0.04, 0);
        spawnFilteredNoise(0.11, 470, 1.4, 0.032, 0.56);
        spawnFilteredNoise(0.09, 430, 1.6, 0.022, 1.14);
        break;
      case 'breath_room':
        spawnFilteredNoise(1.4, 340, 1.9, 0.026, 0);
        spawnFilteredNoise(1.6, 260, 2.2, 0.022, 1.75);
        break;
      case 'mech_vibration':
        if (opts?.allowLowFreq === false) return;
        spawnTone(46, 2.1, 'triangle', 0.055, 0, 44, 0.45);
        spawnTone(92.4, 1.9, 'sine', 0.024, 0.1, 90, 0.4);
        break;
      case 'elec_resonance':
        spawnTone(173.2, 1.5, 'sine', 0.032, 0, 173.8, 0.35);
        spawnTone(519.6, 1.2, 'triangle', 0.016, 0.12, 515, 0.3);
        break;
      case 'radio_static':
        spawnFilteredNoise(1.3, 1850, 2.4, 0.03, 0);
        spawnTone(866, 0.9, 'sine', 0.014, 0.2, 862, 0.2);
        break;
      case 'tape_hiss':
        spawnFilteredNoise(1.45, 2900, 0.85, 0.02, 0);
        break;
      case 'sub_drone':
        if (opts?.allowLowFreq === false) return;
        spawnTone(55, 2.6, 'sine', 0.052, 0, 51, 0.7);
        spawnTone(110.5, 2.2, 'triangle', 0.018, 0.2, 108, 0.6);
        break;
      case 'clock_backward':
        spawnTone(1480, 0.035, 'triangle', 0.04, 0, 1320, 0.004);
        spawnTone(1640, 0.035, 'triangle', 0.038, 0.28, 1520, 0.004);
        spawnTone(1820, 0.04, 'triangle', 0.034, 0.56, 1700, 0.004);
        break;
      case 'clock_2333':
        spawnTone(1120, 0.04, 'square', 0.022, 0, 980, 0.005);
        spawnTone(860, 0.045, 'triangle', 0.028, 0.42, 740, 0.005);
        break;
      case 'knock_distant':
        if (opts?.allowSudden === false) return;
        spawnTone(135, 0.09, 'triangle', 0.048, 0, 72, 0.005);
        spawnTone(128, 0.09, 'triangle', 0.042, 0.38, 68, 0.005);
        break;
      case 'phone_ring':
        if (opts?.allowSudden === false) return;
        // Single muted analog rotary brass ring (never jarring)
        for (let i = 0; i < 6; i++) {
          spawnTone(920, 0.045, 'sine', 0.026, i * 0.06, 880, 0.005);
          spawnTone(1240, 0.04, 'triangle', 0.016, i * 0.06, 1180, 0.005);
        }
        break;
      case 'dialogue_fragment':
        spawnFilteredNoise(0.55, 780, 4.2, 0.026, 0);
        spawnFilteredNoise(0.65, 1180, 4.5, 0.024, 0.42);
        spawnTone(215, 0.7, 'sine', 0.015, 0.1, 188, 0.18);
        break;
      case 'distorted_tape':
        spawnFilteredNoise(1.2, 1320, 3.2, 0.028, 0);
        spawnTone(312, 0.85, 'sawtooth', 0.014, 0.12, 265, 0.22);
        break;
      case 'arcade_hum':
        if (opts?.allowLowFreq === false) return;
        spawnTone(86.6, 1.8, 'sine', 0.045, 0, 86.6, 0.4);
        spawnTone(173.2, 1.5, 'triangle', 0.016, 0.15, 172.8, 0.35);
        break;
      case 'reversed_chime':
        // Slow reverse-envelope brass harmonic swell
        spawnTone(392, 1.25, 'sine', 0.036, 0, 440, 1.15);
        spawnTone(587.3, 1.25, 'triangle', 0.02, 0.05, 659.2, 1.12);
        break;
    }
  }

  public playHeroSignalPreview(active: boolean) {
    if (!active) {
      this.setRadioMonitor(false);
      this.emitCaption('86.6 FM · Carrier preview disengaged');
      return;
    }
    this.ensureContext();
    this.emitCaption('86.6 FM · Carrier lock — “Daniel? Follow the 02:12 tape…”');
    this.playStaticBurst(0.18);
    this.setRadioMonitor(true, 0.78, 866);
    this.playTone(86.6, 0.9, 'sine', 'signal', 0.09);
    window.setTimeout(() => {
      if (!this.radioActive) return;
      this.playTone(433, 0.45, 'triangle', 'signal', 0.06);
      window.setTimeout(() => {
        if (this.radioActive) this.setRadioMonitor(true, 0.92, 866);
      }, 280);
    }, 180);
  }

  public playSurfaceFootstep(surface: SurfaceMaterial, pan = 0, brisk = false) {
    if (!this.settings?.audioEnabled || this.pausedDuck) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const v = this.vol('sfx');
    if (v <= 0.01) return;

    const now = ctx.currentTime;
    const pitchJitter = 0.92 + Math.random() * 0.16;
    const profile: Record<SurfaceMaterial, { hz: number; q: number; dur: number; amp: number; thumpHz: number }> = {
      gravel: { hz: 2350, q: 1.35, dur: 0.068, amp: 0.044, thumpHz: 112 },
      asphalt: { hz: 920, q: 2.1, dur: 0.042, amp: 0.036, thumpHz: 148 },
      earth: { hz: 490, q: 1.85, dur: 0.072, amp: 0.036, thumpHz: 84 },
      wood: { hz: 490, q: 3.1, dur: 0.05, amp: 0.038, thumpHz: 165 },
      concrete: { hz: 1120, q: 2.8, dur: 0.038, amp: 0.036, thumpHz: 130 },
      tile: { hz: 1480, q: 3.4, dur: 0.034, amp: 0.034, thumpHz: 180 },
    };
    const cfg = profile[surface] ?? profile.earth;
    const boost = brisk ? 1.2 : 1;

    try {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(cfg.hz * pitchJitter, now);
      if (surface === 'earth') {
        // Subtle damp mud suction bend on muddy forest path
        filter.frequency.exponentialRampToValueAtTime(Math.max(240, cfg.hz * 0.68), now + cfg.dur);
      }
      filter.Q.setValueAtTime(cfg.q, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(Math.min(0.06, cfg.amp * v * boost), now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + cfg.dur);

      src.connect(filter);
      filter.connect(gain);
      this.connectWithPan(gain, pan);
      src.start(now);
      src.stop(now + cfg.dur + 0.03);
      src.onended = () => {
        src.disconnect();
        filter.disconnect();
        gain.disconnect();
      };

      // Subtle low heel thump for physical weight
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(cfg.thumpHz * pitchJitter, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.045);
      const tGain = ctx.createGain();
      tGain.gain.setValueAtTime(0.0001, now);
      tGain.gain.linearRampToValueAtTime(Math.min(0.04, 0.024 * v * boost), now + 0.004);
      tGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
      osc.connect(tGain);
      this.connectWithPan(tGain, pan);
      osc.start(now);
      osc.stop(now + 0.055);
      osc.onended = () => {
        osc.disconnect();
        tGain.disconnect();
      };
    } catch {
      // ignore transient audio errors
    }
  }

  public playSpatialEmitterBuzz(hz: number, gain01: number, pan = 0) {
    if (!this.settings?.audioEnabled || this.pausedDuck) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const v = this.vol('ambience');
    const level = Math.min(0.028, gain01 * 0.025 * v);
    if (level <= 0.001) return;

    const now = ctx.currentTime;
    try {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz, now);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(level, now + 0.28);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
      osc.connect(gain);
      this.connectWithPan(gain, pan);
      osc.start(now);
      osc.stop(now + 0.95);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };
    } catch {
      // ignore
    }
  }

  /** Three quiet metallic clicks from Daniel's cooling bicycle dynamo */
  public playBicycleDynamoClicks(count = 3, caption = 'Three quiet metallic clicks — cooling bicycle dynamo') {
    if (caption) this.emitCaption(caption);
    if (!this.settings?.audioEnabled || this.ctx?.state === 'suspended') return;
    const v = this.vol('sfx');
    if (v <= 0.01) return;
    for (let i = 0; i < count; i++) {
      window.setTimeout(() => {
        this.playTone(1960 - i * 140, 0.024, 'triangle', 'sfx', 0.055);
        window.setTimeout(() => this.playTone(980, 0.016, 'sine', 'sfx', 0.03), 10);
      }, i * 310);
    }
  }

  /** Opening atmospheric drizzle, pine wind swell, and distant 60 Hz hum (no prohibited autoplay) */
  public playOpeningAmbienceBed() {
    this.emitCaption('Cold November drizzle, distant power-line hum, wind through pine trees');
    if (!this.settings?.audioEnabled) return;
    if (!this.ctx || this.ctx.state !== 'running') return;
    const v = Math.max(this.vol('ambience'), this.vol('cinematic') * 0.75);
    if (v <= 0.01 || !this.noiseBuffer) return;

    const now = this.ctx.currentTime;
    try {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(420, now);
      bp.frequency.linearRampToValueAtTime(840, now + 1.8);
      bp.frequency.linearRampToValueAtTime(360, now + 4.2);
      bp.Q.value = 0.85;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(Math.min(0.045, 0.038 * v), now + 1.1);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 4.4);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.getOutputNode(this.ctx));
      src.start(now);
      src.stop(now + 4.5);
    } catch {
      // ignore transient audio errors
    }
  }

  /** Clear brass bicycle bell chime followed by haunting delayed forest echo on 86.6 FM lock */
  public playBicycleBellEcho(caption = 'Bicycle bell chimes faintly inside the 86.6 FM carrier') {
    this.emitCaption(caption);
    if (!this.settings?.audioEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const strikes = [
      { delayMs: 0, gain: 0.095, pitchMul: 1 },
      { delayMs: 520, gain: 0.048, pitchMul: 0.996 },
      { delayMs: 1120, gain: 0.022, pitchMul: 0.99 },
    ];
    for (const s of strikes) {
      window.setTimeout(() => {
        this.playTone(1760 * s.pitchMul, 0.45, 'sine', 'signal', s.gain);
        this.playTone(2637 * s.pitchMul, 0.34, 'triangle', 'signal', s.gain * 0.42);
      }, s.delayMs);
    }
  }

  /** Positional roadside ditch static rising as the player approaches the field radio */
  public playPositionalRadioStatic(proximity01: number, pan = 0) {
    if (!this.settings?.audioEnabled || this.pausedDuck) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    if (!this.ctx || this.ctx.state !== 'running' || !this.noiseBuffer) return;

    const level = Math.min(0.042, Math.max(0.002, proximity01 * 0.04 * this.vol('signal')));
    const now = this.ctx.currentTime;
    try {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1650 + proximity01 * 550, now);
      bp.Q.value = 1.65;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(level, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
      src.connect(bp);
      bp.connect(g);
      this.connectWithPan(g, pan);
      src.start(now);
      src.stop(now + 0.36);
      src.onended = () => {
        src.disconnect();
        bp.disconnect();
        g.disconnect();
      };
    } catch {
      // ignore
    }
  }

  /** Patrol cruiser approaching through pine fog: wet gravel tires, low idle, wiper sweep */
  public playCruiserApproach(caption = 'County patrol cruiser rolls onto wet gravel — wipers stop') {
    this.emitCaption(caption);
    if (!this.settings?.audioEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const v = Math.max(this.vol('sfx'), this.vol('cinematic') * 0.75);
    if (v <= 0.01) return;

    const now = ctx.currentTime;
    try {
      // Low cruiser engine decelerating into idle
      const eng = ctx.createOscillator();
      eng.type = 'triangle';
      eng.frequency.setValueAtTime(84, now);
      eng.frequency.exponentialRampToValueAtTime(52, now + 1.9);
      const engLp = ctx.createBiquadFilter();
      engLp.type = 'lowpass';
      engLp.frequency.value = 160;
      const engGain = ctx.createGain();
      engGain.gain.setValueAtTime(0.0001, now);
      engGain.gain.linearRampToValueAtTime(0.065 * v, now + 0.45);
      engGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);
      eng.connect(engLp);
      engLp.connect(engGain);
      this.connectWithPan(engGain, -0.35);
      eng.start(now);
      eng.stop(now + 2.45);

      // Wet gravel tire crunch slowing down
      const gravel = ctx.createBufferSource();
      gravel.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1450, now);
      bp.frequency.exponentialRampToValueAtTime(640, now + 1.6);
      bp.Q.value = 1.2;
      const gGain = ctx.createGain();
      gGain.gain.setValueAtTime(0.0001, now);
      gGain.gain.linearRampToValueAtTime(0.042 * v, now + 0.35);
      gGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.85);
      gravel.connect(bp);
      bp.connect(gGain);
      this.connectWithPan(gGain, -0.35);
      gravel.start(now);
      gravel.stop(now + 1.9);

      // Heavy car door latch + wiper park click
      window.setTimeout(() => this.playTone(142, 0.08, 'triangle', 'sfx', 0.08), 1650);
      window.setTimeout(() => this.playTone(98, 0.09, 'sine', 'sfx', 0.075), 1780);
    } catch {
      // ignore
    }
  }

  public playCameraShutter(caption = '35mm SLR shutter clicks — film advances') {
    this.emitCaption(caption);
    if (!this.settings?.audioEnabled) return;
    try {
      this.playTone(1240, 0.022, 'square', 'sfx', 0.09);
      window.setTimeout(() => this.playTone(320, 0.032, 'triangle', 'sfx', 0.085), 22);
      window.setTimeout(() => this.playTone(860, 0.018, 'triangle', 'sfx', 0.055), 55);
      // Soft manual thumb-lever advance click
      window.setTimeout(() => this.playTone(620, 0.04, 'sine', 'sfx', 0.04), 190);
      window.setTimeout(() => this.playTone(760, 0.035, 'triangle', 'sfx', 0.045), 245);
    } catch {
      // ignore
    }
  }

  public isEnabled(): boolean {
    return Boolean(this.settings?.audioEnabled);
  }

  /** Crisp mechanical microswitch snap for arcade pushbuttons */
  public playArcadeClick() {
    this.playTone(980, 0.022, 'square', 'sfx', 0.055);
    window.setTimeout(() => this.playTone(540, 0.018, 'triangle', 'sfx', 0.04), 12);
  }

  /** Fast dual-tone arcade coin/start chime for instant launches */
  public playArcadeCoin() {
    this.playTone(987.77, 0.075, 'square', 'sfx', 0.065);
    window.setTimeout(() => this.playTone(1318.51, 0.19, 'triangle', 'sfx', 0.09), 65);
  }

  public playArcadeJump() {
    const level = this.vol('sfx') * 0.085;
    if (level <= 0.0005) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.085);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(level, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
    osc.connect(g);
    g.connect(this.getOutputNode(ctx));
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playArcadeSlam() {
    this.playTone(155, 0.065, 'triangle', 'sfx', 0.085);
    window.setTimeout(() => this.playTone(82, 0.08, 'sine', 'sfx', 0.075), 16);
  }

  public playArcadePickup(combo = 1) {
    const c = Math.max(1, Math.min(8, combo));
    this.playTone(540 + c * 52, 0.11, 'triangle', 'sfx', 0.085);
    if (c >= 4) {
      window.setTimeout(() => this.playTone(810 + c * 62, 0.09, 'sine', 'sfx', 0.06), 42);
    }
  }

  public playArcadeHit() {
    this.playStaticBurst(0.09);
    this.playTone(125, 0.18, 'sawtooth', 'sfx', 0.09);
  }

  public playArcadeRoundClear(roundIdx = 0) {
    const base = 440 + roundIdx * 95;
    this.playTone(base, 0.14, 'triangle', 'sfx', 0.085);
    window.setTimeout(() => this.playTone(base * 1.25, 0.2, 'triangle', 'sfx', 0.08), 80);
  }

  public playArcadeNewBest() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((hz, i) => {
      window.setTimeout(() => this.playTone(hz, i === 3 ? 0.34 : 0.11, 'triangle', 'sfx', 0.09), i * 75);
    });
  }
}

export const soundEngine = new SignalSoundEngine();
