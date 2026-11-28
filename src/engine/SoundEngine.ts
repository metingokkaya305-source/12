export type FootstepSurface = 'grass' | 'stone' | 'wood' | 'sand' | 'water';

export interface AudioSettings {
  sfxEnabled: boolean;
  sfxVolume: number;
  musicEnabled: boolean;
  musicVolume: number;
}

const AUDIO_STORAGE_KEY = 'voxel_audio_settings_v1';

const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  sfxEnabled: true,
  sfxVolume: 0.78,
  musicEnabled: true,
  musicVolume: 0.45,
};

function loadAudioSettings(): AudioSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_AUDIO_SETTINGS };
  try {
    const raw = window.localStorage.getItem(AUDIO_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_AUDIO_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AudioSettings>;
    return {
      sfxEnabled: typeof parsed.sfxEnabled === 'boolean' ? parsed.sfxEnabled : DEFAULT_AUDIO_SETTINGS.sfxEnabled,
      sfxVolume:
        typeof parsed.sfxVolume === 'number' && Number.isFinite(parsed.sfxVolume)
          ? Math.max(0, Math.min(1, parsed.sfxVolume))
          : DEFAULT_AUDIO_SETTINGS.sfxVolume,
      musicEnabled:
        typeof parsed.musicEnabled === 'boolean' ? parsed.musicEnabled : DEFAULT_AUDIO_SETTINGS.musicEnabled,
      musicVolume:
        typeof parsed.musicVolume === 'number' && Number.isFinite(parsed.musicVolume)
          ? Math.max(0, Math.min(1, parsed.musicVolume))
          : DEFAULT_AUDIO_SETTINGS.musicVolume,
    };
  } catch {
    return { ...DEFAULT_AUDIO_SETTINGS };
  }
}

function saveAudioSettings(settings: AudioSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AUDIO_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

// Peaceful slow fairytale chord progression (Fmaj7 - G6 - Em7 - Am9 - Dm9 - G13 - Cmaj9 - G/B)
const FAIRYTALE_BARS: Array<{
  bass: number;
  harp: number[];
  melody: Array<{ step: number; freq: number; dur: number }>;
}> = [
  {
    bass: 174.61, // F3
    harp: [261.63, 329.63, 440.0, 523.25], // C4 E4 A4 C5
    melody: [
      { step: 0, freq: 659.25, dur: 1.9 }, // E5
      { step: 2, freq: 698.46, dur: 1.6 }, // F5
    ],
  },
  {
    bass: 196.0, // G3
    harp: [246.94, 293.66, 392.0, 493.88], // B3 D4 G4 B4
    melody: [
      { step: 0, freq: 587.33, dur: 2.1 }, // D5
      { step: 3, freq: 659.25, dur: 1.4 }, // E5
    ],
  },
  {
    bass: 164.81, // E3
    harp: [246.94, 293.66, 392.0, 493.88], // B3 D4 G4 B4
    melody: [
      { step: 0, freq: 783.99, dur: 1.9 }, // G5
      { step: 2, freq: 659.25, dur: 1.6 }, // E5
    ],
  },
  {
    bass: 220.0, // A3
    harp: [261.63, 329.63, 392.0, 493.88], // C4 E4 G4 B4
    melody: [
      { step: 0, freq: 523.25, dur: 2.2 }, // C5
      { step: 3, freq: 587.33, dur: 1.5 }, // D5
    ],
  },
  {
    bass: 146.83, // D3
    harp: [220.0, 261.63, 329.63, 440.0], // A3 C4 E4 A4
    melody: [
      { step: 0, freq: 659.25, dur: 1.8 }, // E5
      { step: 2, freq: 523.25, dur: 1.8 }, // C5
    ],
  },
  {
    bass: 196.0, // G3
    harp: [246.94, 293.66, 329.63, 440.0], // B3 D4 E4 A4
    melody: [
      { step: 0, freq: 587.33, dur: 2.0 }, // D5
      { step: 2, freq: 493.88, dur: 1.7 }, // B4
    ],
  },
  {
    bass: 130.81, // C3
    harp: [196.0, 246.94, 293.66, 392.0], // G3 B3 D4 G4
    melody: [
      { step: 0, freq: 523.25, dur: 2.4 }, // C5
    ],
  },
  {
    bass: 123.47, // B2
    harp: [196.0, 293.66, 392.0, 493.88], // G3 D4 G4 B4
    melody: [
      { step: 0, freq: 587.33, dur: 1.9 }, // D5
      { step: 2, freq: 659.25, dur: 1.6 }, // E5
    ],
  },
];

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;

  private pinkNoiseBuffer: AudioBuffer | null = null;
  private brownNoiseBuffer: AudioBuffer | null = null;

  private waveSource: AudioBufferSourceNode | null = null;
  private waveFilter: BiquadFilterNode | null = null;
  private waveGain: GainNode | null = null;
  private waveLfo: OscillatorNode | null = null;

  private underwaterSource: AudioBufferSourceNode | null = null;
  private underwaterFilter: BiquadFilterNode | null = null;
  private underwaterGain: GainNode | null = null;

  private bubbleTimer = 0.35;
  private musicStepTimer = 0.8;
  private musicStepIdx = 0;

  private settings: AudioSettings = loadAudioSettings();

  get sfxEnabled(): boolean {
    return this.settings.sfxEnabled;
  }

  get sfxVolume(): number {
    return this.settings.sfxVolume;
  }

  get musicEnabled(): boolean {
    return this.settings.musicEnabled;
  }

  get musicVolume(): number {
    return this.settings.musicVolume;
  }

  get muted(): boolean {
    return !this.settings.sfxEnabled && !this.settings.musicEnabled;
  }

  set muted(val: boolean) {
    this.settings.sfxEnabled = !val;
    this.settings.musicEnabled = !val;
    saveAudioSettings(this.settings);
    this._syncMasterGains();
  }

  getAudioSettings(): AudioSettings {
    return { ...this.settings };
  }

  setSfxEnabled(enabled: boolean): void {
    this.settings.sfxEnabled = enabled;
    saveAudioSettings(this.settings);
    this._syncMasterGains();
  }

  setSfxVolume(volume: number): void {
    this.settings.sfxVolume = Math.max(0, Math.min(1, volume));
    saveAudioSettings(this.settings);
    this._syncMasterGains();
  }

  setMusicEnabled(enabled: boolean): void {
    this.settings.musicEnabled = enabled;
    saveAudioSettings(this.settings);
    this._syncMasterGains();
  }

  setMusicVolume(volume: number): void {
    this.settings.musicVolume = Math.max(0, Math.min(1, volume));
    saveAudioSettings(this.settings);
    this._syncMasterGains();
  }

  resumeFromGesture(): void {
    const ctx = this._ensureContext(true);
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  private _syncMasterGains(): void {
    if (!this.ctx || !this.sfxGain || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const targetSfx = this.settings.sfxEnabled ? this.settings.sfxVolume : 0;
    const targetMusic = this.settings.musicEnabled ? this.settings.musicVolume : 0;
    this.sfxGain.gain.setTargetAtTime(targetSfx, now, 0.04);
    this.musicGain.gain.setTargetAtTime(targetMusic, now, 0.08);
  }

  private _initAudioGraph(ctx: AudioContext): void {
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.setValueAtTime(-16, ctx.currentTime);
    comp.knee.setValueAtTime(18, ctx.currentTime);
    comp.ratio.setValueAtTime(4, ctx.currentTime);
    comp.attack.setValueAtTime(0.006, ctx.currentTime);
    comp.release.setValueAtTime(0.18, ctx.currentTime);
    comp.connect(ctx.destination);
    this.compressor = comp;

    const sfxGain = ctx.createGain();
    sfxGain.gain.setValueAtTime(this.settings.sfxEnabled ? this.settings.sfxVolume : 0, ctx.currentTime);
    sfxGain.connect(comp);
    this.sfxGain = sfxGain;

    const musicGain = ctx.createGain();
    musicGain.gain.setValueAtTime(this.settings.musicEnabled ? this.settings.musicVolume : 0, ctx.currentTime);
    musicGain.connect(comp);
    this.musicGain = musicGain;

    // Pre-generate reusable 2.5s Pink Noise buffer (warm organic spectrum)
    const pinkLen = Math.floor(ctx.sampleRate * 2.5);
    const pinkBuf = ctx.createBuffer(1, pinkLen, ctx.sampleRate);
    const pinkData = pinkBuf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < pinkLen; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      pinkData[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }
    this.pinkNoiseBuffer = pinkBuf;

    // Pre-generate reusable 4s Brown Noise buffer (deep waves / underwater bed)
    const brownLen = Math.floor(ctx.sampleRate * 4.0);
    const brownBuf = ctx.createBuffer(1, brownLen, ctx.sampleRate);
    const brownData = brownBuf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < brownLen; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.02 * white) / 1.02;
      brownData[i] = Math.max(-1, Math.min(1, lastOut * 3.1));
    }
    this.brownNoiseBuffer = brownBuf;

    // Continuous coastal wave bed (silent until near ocean)
    const waveSrc = ctx.createBufferSource();
    waveSrc.buffer = brownBuf;
    waveSrc.loop = true;

    const waveFilter = ctx.createBiquadFilter();
    waveFilter.type = 'lowpass';
    waveFilter.frequency.setValueAtTime(420, ctx.currentTime);
    waveFilter.Q.setValueAtTime(0.6, ctx.currentTime);

    const waveGain = ctx.createGain();
    waveGain.gain.setValueAtTime(0, ctx.currentTime);

    const waveLfo = ctx.createOscillator();
    waveLfo.type = 'sine';
    waveLfo.frequency.setValueAtTime(0.14, ctx.currentTime); // ~7s wave crest cycle
    const waveLfoDepth = ctx.createGain();
    waveLfoDepth.gain.setValueAtTime(210, ctx.currentTime);
    waveLfo.connect(waveLfoDepth);
    waveLfoDepth.connect(waveFilter.frequency);

    waveSrc.connect(waveFilter);
    waveFilter.connect(waveGain);
    waveGain.connect(sfxGain);
    waveSrc.start();
    waveLfo.start();

    this.waveSource = waveSrc;
    this.waveFilter = waveFilter;
    this.waveGain = waveGain;
    this.waveLfo = waveLfo;

    // Continuous muffled underwater ambience bed
    const uwSrc = ctx.createBufferSource();
    uwSrc.buffer = brownBuf;
    uwSrc.loop = true;
    const uwFilter = ctx.createBiquadFilter();
    uwFilter.type = 'lowpass';
    uwFilter.frequency.setValueAtTime(220, ctx.currentTime);
    const uwGain = ctx.createGain();
    uwGain.gain.setValueAtTime(0, ctx.currentTime);
    uwSrc.connect(uwFilter);
    uwFilter.connect(uwGain);
    uwGain.connect(sfxGain);
    uwSrc.start();

    this.underwaterSource = uwSrc;
    this.underwaterFilter = uwFilter;
    this.underwaterGain = uwGain;
  }

  private _ensureContext(allowWhenSfxMuted = false): AudioContext | null {
    if (!allowWhenSfxMuted && !this.settings.sfxEnabled) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this._initAudioGraph(this.ctx);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private _getSfxOut(): { ctx: AudioContext; out: AudioNode } | null {
    const ctx = this._ensureContext(false);
    if (!ctx || !this.sfxGain || !this.settings.sfxEnabled || this.settings.sfxVolume <= 0) return null;
    return { ctx, out: this.sfxGain };
  }

  private _playFilteredNoise(
    ctx: AudioContext,
    out: AudioNode,
    duration: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    q: number,
    peakGain: number,
    startTime = ctx.currentTime,
    attack = 0.008,
    useBrown = false
  ): void {
    const buf = useBrown ? this.brownNoiseBuffer : this.pinkNoiseBuffer;
    if (!buf) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freqStart, startTime);
    if (freqEnd !== freqStart) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), startTime + duration);
    }
    filter.Q.setValueAtTime(q, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);

    const offset = Math.random() * Math.max(0.1, buf.duration - duration - 0.05);
    src.start(startTime, offset);
    src.stop(startTime + duration + 0.02);
  }

  playFootstep(surface: FootstepSurface): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    const pitchVar = 0.88 + Math.random() * 0.24;
    const volVar = 0.85 + Math.random() * 0.25;

    if (surface === 'grass') {
      // Soft grass/foliage rustle + subtle earth thump
      this._playFilteredNoise(
        ctx,
        out,
        0.095,
        'bandpass',
        1250 * pitchVar,
        820 * pitchVar,
        0.95,
        0.075 * volVar,
        now,
        0.012
      );
      this._playFilteredNoise(
        ctx,
        out,
        0.055,
        'lowpass',
        260 * pitchVar,
        140,
        0.7,
        0.05 * volVar,
        now,
        0.006,
        true
      );
      return;
    }

    if (surface === 'sand') {
      // Soft granular beach crunch
      this._playFilteredNoise(
        ctx,
        out,
        0.105,
        'bandpass',
        2200 * pitchVar,
        1450 * pitchVar,
        1.1,
        0.068 * volVar,
        now,
        0.014
      );
      return;
    }

    if (surface === 'water') {
      // Gentle shallow water swish + soft droplet
      this._playFilteredNoise(
        ctx,
        out,
        0.135,
        'bandpass',
        520 * pitchVar,
        1250 * pitchVar,
        1.25,
        0.085 * volVar,
        now,
        0.018
      );
      return;
    }

    if (surface === 'wood') {
      // Warm hollow plank step
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(165 * pitchVar, now);
      osc.frequency.exponentialRampToValueAtTime(78 * pitchVar, now + 0.055);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(520, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.065 * volVar, now + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.062);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.065);

      this._playFilteredNoise(
        ctx,
        out,
        0.045,
        'bandpass',
        420 * pitchVar,
        280,
        1.4,
        0.045 * volVar,
        now,
        0.005
      );
      return;
    }

    // 'stone': Warm muted stone tap
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(132 * pitchVar, now);
    osc.frequency.exponentialRampToValueAtTime(58 * pitchVar, now + 0.045);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(480, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.075 * volVar, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.052);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.055);

    this._playFilteredNoise(
      ctx,
      out,
      0.04,
      'bandpass',
      780 * pitchVar,
      480,
      1.1,
      0.045 * volVar,
      now,
      0.004
    );
  }

  playFlowerPick(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    const p = 0.92 + Math.random() * 0.16;
    this._playFilteredNoise(ctx, out, 0.085, 'bandpass', 1800 * p, 2400 * p, 1.3, 0.085, now, 0.008);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440 * p, now);
    osc.frequency.exponentialRampToValueAtTime(660 * p, now + 0.065);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  playMineTick(pitchScale = 1): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    const p = pitchScale * (0.94 + Math.random() * 0.12);

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145 * p, now);
    osc.frequency.exponentialRampToValueAtTime(68 * p, now + 0.045);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(700 * p, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.065, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.052);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.055);

    this._playFilteredNoise(ctx, out, 0.038, 'bandpass', 720 * p, 420 * p, 1.2, 0.045, now, 0.004);
  }

  playBreak(isStone = false): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    const p = 0.9 + Math.random() * 0.2;

    this._playFilteredNoise(
      ctx,
      out,
      0.13,
      'bandpass',
      (isStone ? 880 : 540) * p,
      (isStone ? 440 : 280) * p,
      1.1,
      0.16,
      now,
      0.006
    );

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime((isStone ? 125 : 95) * p, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.09);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playPlace(isWater = false): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    const p = 0.92 + Math.random() * 0.16;

    if (isWater) {
      // Gentle water ripple droplet
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(360 * p, now);
      osc.frequency.exponentialRampToValueAtTime(620 * p, now + 0.085);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.085, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.12);
      this._playFilteredNoise(ctx, out, 0.09, 'bandpass', 720, 1300, 1.3, 0.06, now, 0.01);
      return;
    }

    // Warm organic wood/stone thud (replaces harsh square beep)
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190 * p, now);
    osc.frequency.exponentialRampToValueAtTime(84 * p, now + 0.065);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.08);

    this._playFilteredNoise(ctx, out, 0.045, 'bandpass', 580 * p, 340, 1.2, 0.05, now, 0.004);
  }

  playDoorToggle(opening: boolean): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(opening ? 175 : 235, now);
    osc.frequency.exponentialRampToValueAtTime(opening ? 265 : 125, now + 0.095);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(720, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  playSwordSwing(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    this._playFilteredNoise(ctx, out, 0.11, 'bandpass', 1200, 420, 1.5, 0.13, ctx.currentTime, 0.018);
  }

  playTill(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    this._playFilteredNoise(ctx, out, 0.095, 'bandpass', 650, 320, 1.0, 0.11, now, 0.01);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(128, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.075);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  playVillagerGreet(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(215, now);
    osc.frequency.linearRampToValueAtTime(265, now + 0.07);
    osc.frequency.linearRampToValueAtTime(205, now + 0.17);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(580, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.085, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  playTradeSuccess(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    // Soft harp-like chime
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.065;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.085, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  playEat(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    [0, 0.09, 0.18].forEach((delay, idx) => {
      this._playFilteredNoise(
        ctx,
        out,
        0.06,
        'bandpass',
        620 + idx * 120,
        420 + idx * 80,
        1.4,
        0.11,
        now + delay,
        0.008
      );
    });
  }

  playEatCrunch(isDrink = false): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    if (isDrink) {
      [0, 0.1, 0.21].forEach((delay, idx) => {
        this._playFilteredNoise(
          ctx,
          out,
          0.08,
          'bandpass',
          900 + idx * 180,
          1450 + idx * 140,
          2.2,
          0.085,
          now + delay,
          0.01
        );
      });
      return;
    }
    [0, 0.11, 0.22, 0.34].forEach((delay, idx) => {
      const pitch = 1 + (idx % 2 === 0 ? 0.08 : -0.06);
      this._playFilteredNoise(
        ctx,
        out,
        0.075,
        'bandpass',
        (680 + idx * 90) * pitch,
        (360 + idx * 50) * pitch,
        1.2,
        0.125,
        now + delay,
        0.006
      );
    });
  }

  playOvenDing(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    [1318.51, 1760.0].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.11;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.14, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }

  playCandleBlow(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    this._playFilteredNoise(ctx, out, 0.28, 'bandpass', 1400, 420, 1.3, 0.14, now, 0.02);
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + 0.12 + idx * 0.065;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.075, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.28);
    });
  }

  playDiscovery(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.085;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.095, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.44);
    });
  }

  playGentleTryAgain(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(310, now);
    osc.frequency.exponentialRampToValueAtTime(235, now + 0.16);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.065, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  playCelebrationApplause(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;

    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.09;
      osc.frequency.setValueAtTime(freq, t);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1800, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.1, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.48);
    });

    for (let c = 0; c < 12; c++) {
      const delay = 0.22 + c * 0.115 + (c % 2) * 0.025;
      this._playFilteredNoise(
        ctx,
        out,
        0.048,
        'bandpass',
        980 + (c % 4) * 210,
        780,
        1.1,
        0.09,
        now + delay,
        0.005
      );
    }
  }

  playAnimalCow(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(112, now);
    osc.frequency.linearRampToValueAtTime(132, now + 0.16);
    osc.frequency.linearRampToValueAtTime(92, now + 0.56);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(290, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.085, now + 0.09);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.6);
  }

  playAnimalChicken(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    [0, 0.12].forEach((offset) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + offset;
      osc.frequency.setValueAtTime(590, t);
      osc.frequency.exponentialRampToValueAtTime(840, t + 0.04);
      osc.frequency.exponentialRampToValueAtTime(490, t + 0.09);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1400, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.075, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.1);
    });
  }

  playAnimalSheep(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.linearRampToValueAtTime(210, now + 0.36);

    lfo.frequency.setValueAtTime(18, now);
    lfoGain.gain.setValueAtTime(14, now);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(640, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    lfo.start(now);
    osc.start(now);
    lfo.stop(now + 0.39);
    osc.stop(now + 0.39);
  }

  playAnimalPig(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    [0, 0.13].forEach((offset) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      const t = now + offset;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(165, t);
      osc.frequency.exponentialRampToValueAtTime(245, t + 0.07);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.08, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.095);
    });
  }

  playSplash(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    this._playFilteredNoise(ctx, out, 0.22, 'bandpass', 620, 1280, 1.1, 0.15, now, 0.015);
    this._playFilteredNoise(ctx, out, 0.16, 'lowpass', 340, 180, 0.8, 0.09, now, 0.01, true);
  }

  playHeart(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    [587.33, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.07;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.08, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  playToolBlocked(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    // Soft muted wooden knock (replaces harsh square buzz)
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.09);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(360, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  playMusicBoxMelody(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    const melody = [783.99, 659.25, 783.99, 1046.5, 987.77, 783.99, 659.25, 587.33, 659.25, 783.99];
    melody.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + i * 0.17;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.09, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.36);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  playPotionDrink(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    [392, 523.25, 659.25, 987.77].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + i * 0.06;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.085, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  playTeleport(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.32);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  playPetMeow(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(590, now);
    osc.frequency.linearRampToValueAtTime(860, now + 0.09);
    osc.frequency.exponentialRampToValueAtTime(510, now + 0.28);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1450, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.31);
  }

  playPetBark(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    [0, 0.14].forEach((offset) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      const t = now + offset;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(245, t);
      osc.frequency.exponentialRampToValueAtTime(145, t + 0.09);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(620, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.085, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.11);
    });
  }

  playUnicornNeigh(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    [480, 620, 740, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + i * 0.055;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.075, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.19);
    });
  }

  playDinoRoar(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.linearRampToValueAtTime(175, now + 0.12);
    osc.frequency.exponentialRampToValueAtTime(85, now + 0.42);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(360, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.095, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.46);
  }

  playRocketBoost(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    this._playFilteredNoise(ctx, out, 0.28, 'lowpass', 360, 1250, 0.8, 0.14, ctx.currentTime, 0.02, true);
  }

  playDolphinChirp(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    [980, 1420, 1210, 1680].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + i * 0.055;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.22, t + 0.045);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.075, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.06);
    });
  }

  playVehicleHum(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.linearRampToValueAtTime(220, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(130, now + 0.28);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.29);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  playBudgieChirp(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    [2100, 2650, 2320, 2980].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + i * 0.058;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.28, t + 0.04);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.065, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.065);
    });
  }

  playCameraShutter(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const clickGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1450, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.04);
    clickGain.gain.setValueAtTime(0.11, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(clickGain);
    clickGain.connect(out);
    osc.start(now);
    osc.stop(now + 0.05);

    this._playFilteredNoise(ctx, out, 0.065, 'bandpass', 2200, 1400, 1.3, 0.1, now + 0.015, 0.005);
  }

  playNoteBlock(freq: number): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const g1 = ctx.createGain();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, now);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.max(900, freq * 3.5), now);
    g1.gain.setValueAtTime(0.001, now);
    g1.gain.linearRampToValueAtTime(0.16, now + 0.012);
    g1.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    osc1.connect(filter);
    filter.connect(g1);
    g1.connect(out);
    osc1.start(now);
    osc1.stop(now + 0.68);

    const osc2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, now);
    g2.gain.setValueAtTime(0.001, now);
    g2.gain.linearRampToValueAtTime(0.045, now + 0.008);
    g2.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc2.connect(g2);
    g2.connect(out);
    osc2.start(now);
    osc2.stop(now + 0.28);
  }

  playAlarmBell(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    // Natural brass bell chime (replaces harsh square buzz)
    const rings = [0, 0.16, 0.32, 0.48];
    rings.forEach((offset, idx) => {
      const t = now + offset;
      const base = idx % 2 === 0 ? 987.77 : 1318.51;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(base, t);
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(base * 2.02, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(out);
      osc1.start(t);
      osc2.start(t);
      osc1.stop(t + 0.16);
      osc2.stop(t + 0.16);
    });
  }

  playDoorLockToggle(locked: boolean): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(locked ? 420 : 620, now);
    osc.frequency.exponentialRampToValueAtTime(locked ? 185 : 310, now + 0.08);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1000, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playLockpickTick(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    [0, 0.11].forEach((offset, idx) => {
      const t = now + offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(idx === 0 ? 1180 : 1480, t);
      osc.frequency.exponentialRampToValueAtTime(420, t + 0.036);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.1, t + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.042);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.048);
    });
  }

  playGrandPianoMelody(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    const notes = [
      { f: 523.25, time: 0 },
      { f: 659.25, time: 0.16 },
      { f: 783.99, time: 0.32 },
      { f: 987.77, time: 0.48 },
      { f: 1046.5, time: 0.66 },
    ];
    notes.forEach((n) => {
      this._triggerPianoNote(ctx, out, n.f, now + n.time, 1.05, 0.15);
    });
  }

  playBilliardsShot(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const g1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(260, now);
    osc1.frequency.exponentialRampToValueAtTime(60, now + 0.06);
    g1.gain.setValueAtTime(0.16, now);
    g1.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc1.connect(g1);
    g1.connect(out);
    osc1.start(now);
    osc1.stop(now + 0.08);

    const t2 = now + 0.09;
    const osc2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(1320, t2);
    osc2.frequency.exponentialRampToValueAtTime(580, t2 + 0.04);
    g2.gain.setValueAtTime(0.12, t2);
    g2.gain.exponentialRampToValueAtTime(0.001, t2 + 0.05);
    osc2.connect(g2);
    g2.connect(out);
    osc2.start(t2);
    osc2.stop(t2 + 0.06);
  }

  playFireplaceCrack(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    this._playFilteredNoise(ctx, out, 0.09, 'bandpass', 1400, 720, 1.8, 0.095, now, 0.003);
    this._playFilteredNoise(ctx, out, 0.12, 'lowpass', 320, 140, 0.7, 0.055, now, 0.01, true);
  }

  playDragonRoar(friendly = false): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = friendly ? 'triangle' : 'sawtooth';
    osc.frequency.setValueAtTime(friendly ? 220 : 138, now);
    osc.frequency.exponentialRampToValueAtTime(friendly ? 340 : 60, now + 0.55);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(friendly ? 980 : 380, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(friendly ? 0.11 : 0.14, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    osc.connect(filter);
    filter.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.62);
  }

  playFireballExplosion(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    this._playFilteredNoise(ctx, out, 0.34, 'lowpass', 620, 110, 0.8, 0.2, now, 0.008, true);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.28);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  playIceArrow(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1180, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.16);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.1, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  playLightningStrike(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    // Natural crisp crack + deep thunder roll (replaces harsh square wave)
    this._playFilteredNoise(ctx, out, 0.18, 'bandpass', 2200, 480, 1.1, 0.16, now, 0.004);
    this._playFilteredNoise(ctx, out, 0.42, 'lowpass', 280, 75, 0.7, 0.18, now + 0.03, 0.02, true);
  }

  playDragonTamed(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      this._triggerHarpNote(ctx, out, freq, now + idx * 0.11, 0.45, 0.12);
    });
  }

  playGoldenUnlock(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    [659.25, 880, 1174.66].forEach((freq, idx) => {
      this._triggerHarpNote(ctx, out, freq, now + idx * 0.085, 0.35, 0.11);
    });
  }

  playCreeperHiss(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    this._playFilteredNoise(ctx, out, 0.44, 'bandpass', 2600, 1900, 1.4, 0.14, ctx.currentTime, 0.06);
  }

  playBowShoot(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(380, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.12);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(950, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(filter);
    filter.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  playMonsterHurt(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(78, now + 0.13);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(480, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.12, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(filter);
    filter.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  private _playSoftBubble(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    const base = 260 + Math.random() * 240;
    const dur = 0.055 + Math.random() * 0.035;

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * (1.55 + Math.random() * 0.35), now + dur);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1100, now);

    gain.gain.setValueAtTime(0.0005, now);
    gain.gain.linearRampToValueAtTime(0.045 + Math.random() * 0.02, now + dur * 0.35);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  }

  private _triggerHarpNote(
    ctx: AudioContext,
    out: AudioNode,
    freq: number,
    startTime: number,
    dur: number,
    amp: number
  ): void {
    const osc = ctx.createOscillator();
    const harmonic = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);
    harmonic.type = 'triangle';
    harmonic.frequency.setValueAtTime(freq * 2, startTime);

    const harmGain = ctx.createGain();
    harmGain.gain.setValueAtTime(0.22, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(2200, freq * 3.8), startTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(420, freq * 1.4), startTime + dur * 0.8);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(amp, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

    osc.connect(filter);
    harmonic.connect(harmGain);
    harmGain.connect(filter);
    filter.connect(gain);
    gain.connect(out);

    osc.start(startTime);
    harmonic.start(startTime);
    osc.stop(startTime + dur + 0.03);
    harmonic.stop(startTime + dur + 0.03);
  }

  private _triggerPianoNote(
    ctx: AudioContext,
    out: AudioNode,
    freq: number,
    startTime: number,
    dur: number,
    amp: number
  ): void {
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    // Felt-piano blend: warm triangle fundamental + soft sine octave harmonic
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, startTime);

    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, startTime);
    const overtoneGain = ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.18, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(1350, freq * 2.8), startTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(320, freq * 1.15), startTime + dur * 0.7);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(amp, startTime + 0.022);
    gain.gain.exponentialRampToValueAtTime(amp * 0.45, startTime + dur * 0.35);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

    osc1.connect(filter);
    osc2.connect(overtoneGain);
    overtoneGain.connect(filter);
    filter.connect(gain);
    gain.connect(out);

    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(startTime + dur + 0.04);
    osc2.stop(startTime + dur + 0.04);
  }

  updateAmbience(
    dt: number,
    opts: {
      inWater: boolean;
      nearCoastWater: number; // 0..1 proximity to open ocean water
      musicAllowed?: boolean;
    }
  ): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    // 1. Coastal ocean waves & underwater ambience
    if (this.waveGain && this.underwaterGain) {
      const sfxActive = this.settings.sfxEnabled && this.settings.sfxVolume > 0;
      const targetWave = sfxActive && !opts.inWater ? Math.max(0, Math.min(1, opts.nearCoastWater)) * 0.14 : 0;
      const targetUw = sfxActive && opts.inWater ? 0.11 : 0;
      this.waveGain.gain.setTargetAtTime(targetWave, now, 0.25);
      this.underwaterGain.gain.setTargetAtTime(targetUw, now, 0.18);
    }

    // 2. Underwater gentle bubbles
    if (opts.inWater && this.settings.sfxEnabled && this.settings.sfxVolume > 0) {
      this.bubbleTimer -= dt;
      if (this.bubbleTimer <= 0) {
        this.bubbleTimer = 0.28 + Math.random() * 0.58;
        this._playSoftBubble();
      }
    } else {
      this.bubbleTimer = 0.2;
    }

    // 3. Calm slow fairytale Piano & Harp background loop
    const musicReady =
      (opts.musicAllowed ?? true) &&
      this.settings.musicEnabled &&
      this.settings.musicVolume > 0 &&
      this.musicGain &&
      (typeof document === 'undefined' || !document.hidden);

    if (!musicReady || !this.musicGain) return;

    this.musicStepTimer -= dt;
    if (this.musicStepTimer <= 0) {
      // 4 beats per bar, slow tempo ~0.58s per arpeggio step (~52-60 BPM calm feel)
      this.musicStepTimer = 0.58;
      const barIndex = Math.floor(this.musicStepIdx / 4) % FAIRYTALE_BARS.length;
      const stepInBar = this.musicStepIdx % 4;
      const bar = FAIRYTALE_BARS[barIndex];

      const scheduleAt = now + 0.04;
      // Soft bass piano pedal on beat 0
      if (stepInBar === 0) {
        this._triggerPianoNote(ctx, this.musicGain, bar.bass, scheduleAt, 2.5, 0.065);
      }

      // Gentle harp arpeggio note each step
      const harpFreq = bar.harp[stepInBar % bar.harp.length];
      this._triggerHarpNote(ctx, this.musicGain, harpFreq, scheduleAt, 1.35, 0.048);

      // Lyrical piano melody note on designated beats
      for (const m of bar.melody) {
        if (m.step === stepInBar) {
          this._triggerPianoNote(ctx, this.musicGain, m.freq, scheduleAt + 0.02, m.dur, 0.072);
        }
      }

      this.musicStepIdx = (this.musicStepIdx + 1) % (FAIRYTALE_BARS.length * 4);
    }
  }

  playTrainWhistle(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    const tones = [392.0, 493.88, 587.33]; // G4-B4-D5 warm steam chord
    const bursts: Array<[number, number]> = [
      [0, 0.34],
      [0.42, 0.58],
    ];
    for (const [offset, dur] of bursts) {
      const start = now + offset;
      for (const freq of tones) {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq * 0.985, start);
        osc.frequency.linearRampToValueAtTime(freq, start + 0.06);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1150, start);
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.065, start + 0.05);
        gain.gain.setValueAtTime(0.06, start + Math.max(0.06, dur - 0.1));
        gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(out);
        osc.start(start);
        osc.stop(start + dur + 0.03);
      }
    }
  }

  playTrainChug(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    this._playFilteredNoise(ctx, out, 0.09, 'bandpass', 420, 260, 1.3, 0.055, now, 0.015);
  }

  playPianoNote(freq: number): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    this._triggerPianoNote(ctx, out, freq, ctx.currentTime + 0.005, 1.35, 0.18);
  }

  playCarouselTick(step: number): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const melody = [523.25, 659.25, 783.99, 659.25, 880.0, 783.99, 698.46, 659.25, 587.33, 659.25, 783.99, 523.25];
    const freq = melody[((step % melody.length) + melody.length) % melody.length];
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.068, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  playBoatWaveSplash(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    this._playFilteredNoise(ctx, out, 0.14, 'bandpass', 620, 480, 1.1, 0.05, now, 0.025);
  }

  playSecretDoor(opening: boolean): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    // Heavy stone sliding rumble
    this._playFilteredNoise(ctx, out, 0.42, 'lowpass', opening ? 240 : 320, opening ? 140 : 110, 1.6, 0.16, now, 0.06);
    // Subtle magical chime accent
    const notes = opening ? [523.25, 659.25, 783.99] : [659.25, 523.25];
    notes.forEach((freq, idx) => {
      const start = now + 0.08 + idx * 0.08;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.065, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
      osc.connect(gain);
      gain.connect(out);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  }

  playShipHorn(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    // Resonant twin-tone deep nautical steam horn (146.8 Hz / D3 + 185 Hz / F#3)
    const freqs = [146.83, 185.0];
    freqs.forEach((freq) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.082, now + 0.12);
      gain.gain.setValueAtTime(0.082, now + 0.95);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.45);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 1.5);
    });
    this._playFilteredNoise(ctx, out, 0.15, 'lowpass', 240, 110, 1.2, 0.08, now, 0.04, true);
  }

  playShipBell(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    // Crisp brass ship bell double chime
    [0, 0.22].forEach((offset) => {
      const hitTime = now + offset;
      const bellFreqs = [1567.98, 3135.96, 4700];
      bellFreqs.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, hitTime);
        gain.gain.setValueAtTime(0.001, hitTime);
        gain.gain.linearRampToValueAtTime(0.07 / (idx + 1), hitTime + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.001, hitTime + 0.55);
        osc.connect(gain);
        gain.connect(out);
        osc.start(hitTime);
        osc.stop(hitTime + 0.6);
      });
    });
  }

  playJukeboxTrack(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    // Upbeat jazzy travel melody (C major pentatonic / swing lick)
    const melody = [523.25, 659.25, 783.99, 880.0, 1046.5, 880.0, 783.99, 659.25, 523.25];
    melody.forEach((freq, idx) => {
      const noteTime = now + idx * 0.14;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, noteTime);
      gain.gain.setValueAtTime(0.001, noteTime);
      gain.gain.linearRampToValueAtTime(0.075, noteTime + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, noteTime + 0.24);
      osc.connect(gain);
      gain.connect(out);
      osc.start(noteTime);
      osc.stop(noteTime + 0.26);
    });
  }

  playSnackChomp(): void {
    const sfx = this._getSfxOut();
    if (!sfx) return;
    const { ctx, out } = sfx;
    const now = ctx.currentTime;
    this._playFilteredNoise(ctx, out, 0.12, 'bandpass', 1100, 520, 1.4, 0.1, now, 0.01);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(580, now + 0.12);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.065, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  dispose(): void {
    try {
      this.waveSource?.stop();
      this.waveLfo?.stop();
      this.underwaterSource?.stop();
    } catch {
      // ignore if already stopped
    }
    this.waveSource = null;
    this.waveLfo = null;
    this.underwaterSource = null;
    this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.compressor = null;
    this.sfxGain = null;
    this.musicGain = null;
  }
}
