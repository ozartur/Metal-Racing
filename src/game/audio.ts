// Multi-Track MP3 Music Player + AAA Multi-Layered Web Audio DSP Sound Design Engine

export interface MusicTrackInfo {
  name: string;
  src: string;
}

export const MENU_MUSIC_TRACK: MusicTrackInfo = {
  name: 'Country Rock & Roll',
  src: '/assets/aistudio/audiocoffee-country-rock-and-roll-111784_7a6ae6ae.mp3',
};

export const RACE_MUSIC_TRACKS: MusicTrackInfo[] = [
  {
    name: 'Extreme Rock Inspiration',
    src: '/assets/aistudio/moodmode-extreme-rock-inspiration-165380_a16d5bcb.mp3',
  },
  {
    name: 'Charged Adrenaline Action',
    src: '/assets/aistudio/moodmode-charged-adrenaline-action-165362_94c5976f.mp3',
  },
  {
    name: 'Sport Action Rock',
    src: '/assets/aistudio/moodmode-sport-action-rockshort-165423_ded73c20.mp3',
  },
  {
    name: 'The Beast In My Head',
    src: '/assets/aistudio/brightestavenue-the-beast-in-my-head-155364_aa075f9e.mp3',
  },
  {
    name: 'Action Rock Trailer',
    src: '/assets/aistudio/rocknstock-powerful-action-rock-trailer-178442_d606b7ed.mp3',
  },
];

const MENU_TRACK_IDX = -1;
const MUSIC_VOLUME = 0.42;
const SFX_VOLUME = 0.3;

const MISSILE_FIRE_SFX_SRC = '/assets/aistudio/voicebosch-missile-explosion-168600_0c71f1c1.mp3';
const CAR_HIT_EXPLOSION_SFX_SRC = '/assets/aistudio/dragon-studio-massive-explosion-3-397984_b2063ffe.mp3';

class RockAudioEngine {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private reverbSend: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;

  private softClipCurve: Float32Array<ArrayBuffer> | null = null;
  private hardClipCurve: Float32Array<ArrayBuffer> | null = null;
  private whiteNoiseBuffer: AudioBuffer | null = null;
  private pinkNoiseBuffer: AudioBuffer | null = null;
  private brownNoiseBuffer: AudioBuffer | null = null;

  // Continuous Multi-Cylinder V8 Engine Rig
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineTurboOsc: OscillatorNode | null = null;
  private engineNoiseSrc: AudioBufferSourceNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineTurboGain: GainNode | null = null;
  private engineGain: GainNode | null = null;

  // Continuous Tire Drift & Nitro Afterburner Layers
  private driftSrc: AudioBufferSourceNode | null = null;
  private driftFilter: BiquadFilterNode | null = null;
  private driftGain: GainNode | null = null;
  private nitroSrc: AudioBufferSourceNode | null = null;
  private nitroGain: GainNode | null = null;

  // Continuous Attack Chopper Rotor Chop Loop
  private chopperSrc: AudioBufferSourceNode | null = null;
  private chopperLfo: OscillatorNode | null = null;
  private chopperGain: GainNode | null = null;

  // Music Player
  private menuAudio: HTMLAudioElement | null = null;
  private raceAudios: Array<HTMLAudioElement | null> = RACE_MUSIC_TRACKS.map(() => null);
  private activeAudio: HTMLAudioElement | null = null;

  private initialized = false;
  private sfxMuted = false;
  private musicMuted = false;
  private musicActive = false;
  private pendingPlay = false;
  private gestureBound = false;
  private currentTrack = MENU_TRACK_IDX;
  private userPickedRaceTrack = false;
  private racePlaylistCursor = 3; // Start with newly added rock tracks, then rotate through all 5

  // Sample-based Realistic SFX Buffers
  private missileFireBuffer: AudioBuffer | null = null;
  private carHitExplosionBuffer: AudioBuffer | null = null;
  private sfxPreloadStarted = false;

  // Cooldowns to prevent overlapping impact spam
  private lastCollisionAt = 0;
  private lastGuardrailAt = 0;
  private lastArmorHitAt = 0;
  private lastMassiveExplosionAt = 0;

  private handleFirstGesture = (): void => {
    this.unlock();
    if (this.musicActive && this.pendingPlay && !this.musicMuted) {
      this.tryPlayActiveAudio();
    }
  };

  private bindGestureUnlock(): void {
    if (this.gestureBound || typeof window === 'undefined') return;
    this.gestureBound = true;
    window.addEventListener('pointerdown', this.handleFirstGesture, { capture: true, passive: true });
    window.addEventListener('keydown', this.handleFirstGesture, { capture: true, passive: true });
    window.addEventListener('touchstart', this.handleFirstGesture, { capture: true, passive: true });
  }

  private unbindGestureUnlock(): void {
    if (!this.gestureBound || typeof window === 'undefined') return;
    this.gestureBound = false;
    window.removeEventListener('pointerdown', this.handleFirstGesture, true);
    window.removeEventListener('keydown', this.handleFirstGesture, true);
    window.removeEventListener('touchstart', this.handleFirstGesture, true);
  }

  private getOrCreateAudio(idx: number): HTMLAudioElement | null {
    if (typeof Audio === 'undefined') return null;

    if (idx < 0) {
      if (!this.menuAudio) {
        const audio = new Audio(MENU_MUSIC_TRACK.src);
        audio.loop = true;
        audio.preload = 'auto';
        audio.volume = MUSIC_VOLUME;
        audio.muted = this.musicMuted;
        this.menuAudio = audio;
      }
      return this.menuAudio;
    }

    const norm = ((idx % RACE_MUSIC_TRACKS.length) + RACE_MUSIC_TRACKS.length) % RACE_MUSIC_TRACKS.length;
    if (!this.raceAudios[norm]) {
      const audio = new Audio(RACE_MUSIC_TRACKS[norm].src);
      audio.loop = false;
      audio.preload = 'auto';
      audio.volume = MUSIC_VOLUME;
      audio.muted = this.musicMuted;
      audio.addEventListener('ended', () => {
        if (this.musicActive && this.currentTrack === norm) {
          this.cycleMusicTrack(false);
        }
      });
      this.raceAudios[norm] = audio;
    }
    return this.raceAudios[norm];
  }

  private tryPlayActiveAudio(): void {
    const audio = this.activeAudio;
    if (!audio || !this.musicActive) return;

    audio.volume = MUSIC_VOLUME;
    audio.muted = this.musicMuted;

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          this.pendingPlay = false;
          this.unbindGestureUnlock();
        })
        .catch(() => {
          this.pendingPlay = true;
          this.bindGestureUnlock();
        });
    } else {
      this.pendingPlay = false;
    }
  }

  private playTrack(idx: number, resetTime: boolean): void {
    const normalizedIdx =
      idx < 0
        ? MENU_TRACK_IDX
        : ((idx % RACE_MUSIC_TRACKS.length) + RACE_MUSIC_TRACKS.length) % RACE_MUSIC_TRACKS.length;

    const nextAudio = this.getOrCreateAudio(normalizedIdx);
    this.currentTrack = normalizedIdx;
    this.musicActive = true;

    if (!nextAudio) return;

    if (this.activeAudio === nextAudio) {
      if (resetTime) {
        try {
          nextAudio.currentTime = 0;
        } catch {
          // ignore
        }
      }
      if (nextAudio.paused && !this.musicMuted) {
        this.tryPlayActiveAudio();
      }
      return;
    }

    if (this.activeAudio) {
      this.activeAudio.pause();
      try {
        this.activeAudio.currentTime = 0;
      } catch {
        // ignore
      }
    }

    this.activeAudio = nextAudio;
    if (resetTime) {
      try {
        nextAudio.currentTime = 0;
      } catch {
        // ignore
      }
    }

    if (!this.musicMuted) {
      this.tryPlayActiveAudio();
    } else {
      this.pendingPlay = false;
    }
  }

  private makeDistortionCurve(amount: number): Float32Array<ArrayBuffer> {
    const samples = 512;
    const curve = new Float32Array(new ArrayBuffer(samples * 4));
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = Math.tanh(x * amount) / Math.tanh(amount);
    }
    return curve;
  }

  private buildNoiseBuffers(ctx: AudioContext): void {
    const durSec = 2.0;
    const len = Math.floor(ctx.sampleRate * durSec);

    const white = ctx.createBuffer(1, len, ctx.sampleRate);
    const pink = ctx.createBuffer(1, len, ctx.sampleRate);
    const brown = ctx.createBuffer(1, len, ctx.sampleRate);

    const wData = white.getChannelData(0);
    const pData = pink.getChannelData(0);
    const bData = brown.getChannelData(0);

    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    let lastBrown = 0;

    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      wData[i] = w;

      // Paul Kellet pink noise filter
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.0168980;
      pData[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11));
      b6 = w * 0.115926;

      // Warm brownian rumble
      lastBrown = (lastBrown + 0.035 * w) / 1.035;
      bData[i] = Math.max(-1, Math.min(1, lastBrown * 3.4));
    }

    this.whiteNoiseBuffer = white;
    this.pinkNoiseBuffer = pink;
    this.brownNoiseBuffer = brown;
  }

  private buildCanyonReverbImpulse(ctx: AudioContext): AudioBuffer {
    const dur = 0.92;
    const len = Math.floor(ctx.sampleRate * dur);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);

    const earlyTaps = [0.014, 0.029, 0.047, 0.071, 0.105];
    for (let ch = 0; ch < 2; ch++) {
      const out = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / ctx.sampleRate;
        const decay = Math.exp(-t * 4.8);
        const sample = (Math.random() * 2 - 1) * decay;
        lp = lp * 0.72 + sample * 0.28;
        out[i] = lp * 0.55;
      }
      earlyTaps.forEach((tapSec, idx) => {
        const tapIdx = Math.floor((tapSec + ch * 0.004) * ctx.sampleRate);
        if (tapIdx < len) {
          out[tapIdx] += (0.45 / (idx + 1)) * (idx % 2 === 0 ? 1 : -1);
        }
      });
    }
    return ir;
  }

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      if (this.musicActive && this.pendingPlay && !this.musicMuted) {
        this.tryPlayActiveAudio();
      }
      return;
    }

    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    // Master Compressor Bus
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -13;
    comp.knee.value = 10;
    comp.ratio.value = 4.5;
    comp.attack.value = 0.002;
    comp.release.value = 0.16;
    comp.connect(ctx.destination);
    this.compressor = comp;

    const sfx = ctx.createGain();
    sfx.gain.value = this.sfxMuted ? 0 : SFX_VOLUME;
    sfx.connect(comp);
    this.sfxGain = sfx;

    this.softClipCurve = this.makeDistortionCurve(3.4);
    this.hardClipCurve = this.makeDistortionCurve(8.5);
    this.buildNoiseBuffers(ctx);

    // Canyon / Arena Convolution Reverb Send
    const convolver = ctx.createConvolver();
    convolver.buffer = this.buildCanyonReverbImpulse(ctx);
    const revReturn = ctx.createGain();
    revReturn.gain.value = 0.28;
    const revSend = ctx.createGain();
    revSend.gain.value = 1.0;
    revSend.connect(convolver);
    convolver.connect(revReturn);
    revReturn.connect(sfx);
    this.reverbSend = revSend;

    // Continuous Multi-Cylinder V8 Engine Synthesizer
    const engGain = ctx.createGain();
    engGain.gain.value = 0;

    const engDrive = ctx.createWaveShaper();
    engDrive.curve = this.softClipCurve;

    const engFilter = ctx.createBiquadFilter();
    engFilter.type = 'lowpass';
    engFilter.frequency.value = 260;
    engFilter.Q.value = 2.4;

    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.value = 34;

    const osc2 = ctx.createOscillator();
    osc2.type = 'sawtooth';
    osc2.frequency.value = 34.25;

    const subOsc = ctx.createOscillator();
    subOsc.type = 'triangle';
    subOsc.frequency.value = 17;

    const turboOsc = ctx.createOscillator();
    turboOsc.type = 'sine';
    turboOsc.frequency.value = 360;
    const turboGain = ctx.createGain();
    turboGain.gain.value = 0;

    const engNoise = ctx.createBufferSource();
    engNoise.buffer = this.brownNoiseBuffer;
    engNoise.loop = true;
    const engNoiseFilter = ctx.createBiquadFilter();
    engNoiseFilter.type = 'bandpass';
    engNoiseFilter.frequency.value = 180;
    engNoiseFilter.Q.value = 1.2;
    const engNoiseGain = ctx.createGain();
    engNoiseGain.gain.value = 0.45;

    osc1.connect(engDrive);
    osc2.connect(engDrive);
    subOsc.connect(engFilter);
    engDrive.connect(engFilter);
    engNoise.connect(engNoiseFilter);
    engNoiseFilter.connect(engNoiseGain);
    engNoiseGain.connect(engFilter);

    engFilter.connect(engGain);
    turboOsc.connect(turboGain);
    turboGain.connect(engGain);
    engGain.connect(sfx);

    osc1.start();
    osc2.start();
    subOsc.start();
    turboOsc.start();
    engNoise.start();

    this.engineOsc1 = osc1;
    this.engineOsc2 = osc2;
    this.engineSubOsc = subOsc;
    this.engineTurboOsc = turboOsc;
    this.engineTurboGain = turboGain;
    this.engineNoiseSrc = engNoise;
    this.engineFilter = engFilter;
    this.engineGain = engGain;

    // Continuous Drift / Gravel Skid Loop
    const driftSrc = ctx.createBufferSource();
    driftSrc.buffer = this.pinkNoiseBuffer;
    driftSrc.loop = true;
    const driftFilter = ctx.createBiquadFilter();
    driftFilter.type = 'bandpass';
    driftFilter.frequency.value = 1150;
    driftFilter.Q.value = 3.2;
    const driftGain = ctx.createGain();
    driftGain.gain.value = 0;
    driftSrc.connect(driftFilter);
    driftFilter.connect(driftGain);
    driftGain.connect(sfx);
    driftGain.connect(revSend);
    driftSrc.start();
    this.driftSrc = driftSrc;
    this.driftFilter = driftFilter;
    this.driftGain = driftGain;

    // Continuous Nitro Afterburner Loop
    const nitroSrc = ctx.createBufferSource();
    nitroSrc.buffer = this.brownNoiseBuffer;
    nitroSrc.loop = true;
    const nitroBp = ctx.createBiquadFilter();
    nitroBp.type = 'bandpass';
    nitroBp.frequency.value = 340;
    nitroBp.Q.value = 0.9;
    const nitroGain = ctx.createGain();
    nitroGain.gain.value = 0;
    nitroSrc.connect(nitroBp);
    nitroBp.connect(nitroGain);
    nitroGain.connect(sfx);
    nitroGain.connect(revSend);
    nitroSrc.start();
    this.nitroSrc = nitroSrc;
    this.nitroGain = nitroGain;

    // Continuous Attack Chopper Twin-Blade Rotor Chop Loop (13.5 Hz blade thump)
    const chSrc = ctx.createBufferSource();
    chSrc.buffer = this.brownNoiseBuffer;
    chSrc.loop = true;
    const chLp = ctx.createBiquadFilter();
    chLp.type = 'lowpass';
    chLp.frequency.value = 340;
    chLp.Q.value = 2.2;
    const chModGain = ctx.createGain();
    chModGain.gain.value = 0.55;
    const chLfo = ctx.createOscillator();
    chLfo.type = 'triangle';
    chLfo.frequency.value = 13.5;
    const chLfoDepth = ctx.createGain();
    chLfoDepth.gain.value = 0.45;
    chLfo.connect(chLfoDepth);
    chLfoDepth.connect(chModGain.gain);

    const chGain = ctx.createGain();
    chGain.gain.value = 0;
    chSrc.connect(chLp);
    chLp.connect(chModGain);
    chModGain.connect(chGain);
    chGain.connect(sfx);
    chGain.connect(revSend);
    chSrc.start();
    chLfo.start();
    this.chopperSrc = chSrc;
    this.chopperLfo = chLfo;
    this.chopperGain = chGain;

    this.initialized = true;
    void this.preloadSampleSfx(ctx);

    if (this.musicActive && this.pendingPlay && !this.musicMuted) {
      this.tryPlayActiveAudio();
    }
  }

  private async loadAudioBuffer(ctx: AudioContext, url: string): Promise<AudioBuffer | null> {
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      const bytes = await res.arrayBuffer();
      return await ctx.decodeAudioData(bytes);
    } catch {
      return null;
    }
  }

  private async preloadSampleSfx(ctx: AudioContext): Promise<void> {
    if (this.sfxPreloadStarted) return;
    this.sfxPreloadStarted = true;
    const [missileBuf, hitExplosionBuf] = await Promise.all([
      this.loadAudioBuffer(ctx, MISSILE_FIRE_SFX_SRC),
      this.loadAudioBuffer(ctx, CAR_HIT_EXPLOSION_SFX_SRC),
    ]);
    this.missileFireBuffer = missileBuf;
    this.carHitExplosionBuffer = hitExplosionBuf;
  }

  private playSampleBuffer(
    buffer: AudioBuffer | null,
    gainLevel: number,
    playbackRate = 1.0,
    reverbAmt = 0.14,
  ): boolean {
    if (!this.ctx || !this.sfxGain || !buffer || this.sfxMuted) return false;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.setValueAtTime(playbackRate, now);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainLevel, now);

    src.connect(g);
    g.connect(this.sfxGain);
    if (this.reverbSend && reverbAmt > 0) {
      const rs = this.ctx.createGain();
      rs.gain.value = reverbAmt;
      g.connect(rs);
      rs.connect(this.reverbSend);
    }

    src.start(now);
    return true;
  }

  public isMuted(): boolean {
    return this.sfxMuted && this.musicMuted;
  }

  public toggleMuteAll(): boolean {
    const next = !(this.sfxMuted && this.musicMuted);
    this.sfxMuted = next;
    this.musicMuted = next;
    if (this.ctx) {
      this.sfxGain?.gain.setTargetAtTime(next ? 0 : SFX_VOLUME, this.ctx.currentTime, 0.04);
    }
    if (this.menuAudio) this.menuAudio.muted = next;
    this.raceAudios.forEach((a) => {
      if (a) a.muted = next;
    });
    if (next) {
      this.activeAudio?.pause();
    } else if (this.musicActive) {
      this.tryPlayActiveAudio();
    }
    return next;
  }

  public cycleMusicTrack(includeMenu = false): number {
    let nextIdx: number;
    if (includeMenu) {
      if (this.currentTrack < 0) {
        nextIdx = 0;
      } else if (this.currentTrack >= RACE_MUSIC_TRACKS.length - 1) {
        nextIdx = MENU_TRACK_IDX;
      } else {
        nextIdx = this.currentTrack + 1;
      }
    } else {
      nextIdx = this.currentTrack < 0 ? 0 : (this.currentTrack + 1) % RACE_MUSIC_TRACKS.length;
    }

    if (nextIdx >= 0) {
      this.userPickedRaceTrack = true;
      this.racePlaylistCursor = nextIdx;
    }
    this.playTrack(nextIdx, true);
    return this.currentTrack;
  }

  public getTrackName(idx = this.currentTrack): string {
    if (idx < 0) return MENU_MUSIC_TRACK.name;
    const norm = ((idx % RACE_MUSIC_TRACKS.length) + RACE_MUSIC_TRACKS.length) % RACE_MUSIC_TRACKS.length;
    return RACE_MUSIC_TRACKS[norm].name;
  }

  public getCurrentTrackIdx(): number {
    return this.currentTrack;
  }

  public startMenuMusic(): void {
    const shouldReset = this.currentTrack !== MENU_TRACK_IDX;
    this.playTrack(MENU_TRACK_IDX, shouldReset);
  }

  public startMusic(trackIdx?: number): void {
    let target: number;
    if (trackIdx !== undefined) {
      target = trackIdx;
    } else if (this.userPickedRaceTrack) {
      target = this.racePlaylistCursor;
    } else {
      // Rotate smoothly through all 5 action rock tracks across races
      target = this.racePlaylistCursor;
      this.racePlaylistCursor = (this.racePlaylistCursor + 1) % RACE_MUSIC_TRACKS.length;
    }
    const shouldReset = this.currentTrack !== target || !this.musicActive;
    this.playTrack(target, shouldReset);
  }

  public stopMusic(): void {
    this.musicActive = false;
    this.pendingPlay = false;
    if (this.activeAudio) {
      this.activeAudio.pause();
      try {
        this.activeAudio.currentTime = 0;
      } catch {
        // ignore
      }
    }
  }

  // Helper to spawn a short filtered noise burst
  private triggerNoiseBurst(
    buffer: AudioBuffer | null,
    startTime: number,
    duration: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    q: number,
    gainStart: number,
    reverbAmt = 0.25,
    useHardClip = false,
  ): void {
    if (!this.ctx || !this.sfxGain || !buffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(Math.max(20, freqStart), startTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), startTime + Math.max(0.02, duration));

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(Math.max(0.001, gainStart), startTime);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + Math.max(0.02, duration));

    if (useHardClip && this.hardClipCurve) {
      const shaper = this.ctx.createWaveShaper();
      shaper.curve = this.hardClipCurve;
      src.connect(filter);
      filter.connect(shaper);
      shaper.connect(g);
    } else {
      src.connect(filter);
      filter.connect(g);
    }

    g.connect(this.sfxGain);
    if (this.reverbSend && reverbAmt > 0) {
      const rs = this.ctx.createGain();
      rs.gain.value = reverbAmt;
      g.connect(rs);
      rs.connect(this.reverbSend);
    }

    src.start(startTime);
    src.stop(startTime + duration + 0.03);
  }

  // 1. Realistic Starter Solenoid + Crank Strokes + V8 Cold-Start Bark
  public playEngineIgnition(): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;

    // Key switch & relay click
    this.triggerNoiseBurst(this.whiteNoiseBuffer, now, 0.03, 'highpass', 2400, 1200, 1.5, 0.25, 0.1);

    // 4 starter compression crank strokes
    for (let i = 0; i < 4; i++) {
      const t = now + 0.04 + i * 0.105;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(42 + i * 3, t);
      osc.frequency.exponentialRampToValueAtTime(64 + i * 4, t + 0.08);
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(0.01, t + 0.095);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.1);

      this.triggerNoiseBurst(this.brownNoiseBuffer, t, 0.085, 'bandpass', 220, 140, 2.0, 0.22, 0.15);
    }

    // Ignition catch & aggressive V8 rev flare
    const catchAt = now + 0.48;
    const flare = this.ctx.createOscillator();
    const flareSub = this.ctx.createOscillator();
    const flareFilter = this.ctx.createBiquadFilter();
    const flareGain = this.ctx.createGain();

    flare.type = 'sawtooth';
    flare.frequency.setValueAtTime(48, catchAt);
    flare.frequency.exponentialRampToValueAtTime(118, catchAt + 0.18);
    flare.frequency.exponentialRampToValueAtTime(44, catchAt + 0.72);

    flareSub.type = 'triangle';
    flareSub.frequency.setValueAtTime(24, catchAt);
    flareSub.frequency.exponentialRampToValueAtTime(59, catchAt + 0.18);
    flareSub.frequency.exponentialRampToValueAtTime(22, catchAt + 0.72);

    flareFilter.type = 'lowpass';
    flareFilter.frequency.setValueAtTime(950, catchAt);
    flareFilter.frequency.exponentialRampToValueAtTime(280, catchAt + 0.72);

    flareGain.gain.setValueAtTime(0.001, catchAt);
    flareGain.gain.linearRampToValueAtTime(0.38, catchAt + 0.06);
    flareGain.gain.exponentialRampToValueAtTime(0.001, catchAt + 0.76);

    flare.connect(flareFilter);
    flareSub.connect(flareFilter);
    flareFilter.connect(flareGain);
    flareGain.connect(this.sfxGain);
    if (this.reverbSend) {
      const rs = this.ctx.createGain();
      rs.gain.value = 0.35;
      flareGain.connect(rs);
      rs.connect(this.reverbSend);
    }

    flare.start(catchAt);
    flareSub.start(catchAt);
    flare.stop(catchAt + 0.78);
    flareSub.stop(catchAt + 0.78);

    this.triggerNoiseBurst(this.brownNoiseBuffer, catchAt, 0.55, 'lowpass', 700, 180, 1.0, 0.45, 0.35, true);
  }

  public playGearShift(): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    // Exhaust crackle pop + subtle turbo wastegate flutter
    this.triggerNoiseBurst(this.brownNoiseBuffer, now, 0.09, 'lowpass', 640, 140, 1.2, 0.34, 0.25, true);
    this.triggerNoiseBurst(this.whiteNoiseBuffer, now + 0.02, 0.12, 'bandpass', 2600, 1300, 4.5, 0.09, 0.2);
  }

  public updateEngine(
    active: boolean,
    rpmRatio: number,
    boosting: boolean,
    airborne: boolean,
    drifting = false,
  ): void {
    if (!this.initialized || !this.ctx || !this.engineGain) return;
    const now = this.ctx.currentTime;

    if (!active) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.driftGain?.gain.setTargetAtTime(0, now, 0.08);
      this.nitroGain?.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    const baseHz = 32 + rpmRatio * 72 + (boosting ? 24 : 0) + (airborne ? 15 : 0);
    this.engineOsc1?.frequency.setTargetAtTime(baseHz, now, 0.04);
    this.engineOsc2?.frequency.setTargetAtTime(baseHz * 1.007, now, 0.04);
    this.engineSubOsc?.frequency.setTargetAtTime(baseHz * 0.5, now, 0.04);

    const cutoff = 210 + rpmRatio * 680 + (boosting ? 480 : 0);
    this.engineFilter?.frequency.setTargetAtTime(cutoff, now, 0.05);

    const turboLevel = rpmRatio > 0.52 || boosting ? ((rpmRatio - 0.45) * 0.045 + (boosting ? 0.045 : 0)) : 0;
    this.engineTurboOsc?.frequency.setTargetAtTime(340 + rpmRatio * 950 + (boosting ? 420 : 0), now, 0.05);
    this.engineTurboGain?.gain.setTargetAtTime(Math.max(0, turboLevel), now, 0.06);

    const vol = 0.14 + rpmRatio * 0.11 + (boosting ? 0.06 : 0);
    this.engineGain.gain.setTargetAtTime(vol, now, 0.05);

    // Continuous tire screech / gravel skid layer
    this.driftFilter?.frequency.setTargetAtTime(980 + rpmRatio * 420, now, 0.06);
    this.driftGain?.gain.setTargetAtTime(drifting && !airborne ? 0.14 : 0, now, 0.05);

    // Continuous nitro jet layer
    this.nitroGain?.gain.setTargetAtTime(boosting ? 0.24 : 0, now, 0.05);
  }

  public playWeaponFire(kind: 'plasma' | 'missile' | 'scatter'): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;

    // Play uploaded realistic missile launch sample when the car fires
    if (this.missileFireBuffer) {
      const rate = kind === 'plasma' ? 1.14 : kind === 'scatter' ? 0.96 : 1.0;
      const level = kind === 'plasma' ? 0.85 : kind === 'scatter' ? 1.15 : 1.08;
      if (this.playSampleBuffer(this.missileFireBuffer, level, rate, 0.15)) {
        return;
      }
    }

    const now = this.ctx.currentTime;

    if (kind === 'plasma') {
      // High-energy railgun/plasma capacitor snap + sub-punch + ionized sizzle
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1450, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.14);
      g.gain.setValueAtTime(0.28, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(g);
      g.connect(this.sfxGain);
      if (this.reverbSend) g.connect(this.reverbSend);
      osc.start(now);
      osc.stop(now + 0.17);

      const sub = this.ctx.createOscillator();
      const sg = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(190, now);
      sub.frequency.exponentialRampToValueAtTime(48, now + 0.12);
      sg.gain.setValueAtTime(0.4, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      sub.connect(sg);
      sg.connect(this.sfxGain);
      sub.start(now);
      sub.stop(now + 0.14);

      this.triggerNoiseBurst(this.whiteNoiseBuffer, now, 0.16, 'bandpass', 3200, 620, 2.2, 0.26, 0.35);
      return;
    }

    if (kind === 'scatter') {
      // Triple staggered heavy autocannon/rocket salvo
      [0, 0.045, 0.09].forEach((offset) => {
        if (!this.ctx || !this.sfxGain) return;
        const t = now + offset;
        const kick = this.ctx.createOscillator();
        const kg = this.ctx.createGain();
        kick.type = 'triangle';
        kick.frequency.setValueAtTime(220, t);
        kick.frequency.exponentialRampToValueAtTime(42, t + 0.14);
        kg.gain.setValueAtTime(0.42, t);
        kg.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        kick.connect(kg);
        kg.connect(this.sfxGain);
        kick.start(t);
        kick.stop(t + 0.17);

        this.triggerNoiseBurst(this.pinkNoiseBuffer, t, 0.2, 'bandpass', 1850, 260, 1.1, 0.36, 0.38, true);
      });
      return;
    }

    // Heavy KO-800 Homing Missile: pneumatic launcher thunk + rocket motor roar
    const tube = this.ctx.createOscillator();
    const tg = this.ctx.createGain();
    tube.type = 'sine';
    tube.frequency.setValueAtTime(175, now);
    tube.frequency.exponentialRampToValueAtTime(44, now + 0.13);
    tg.gain.setValueAtTime(0.46, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    tube.connect(tg);
    tg.connect(this.sfxGain);
    tube.start(now);
    tube.stop(now + 0.16);

    this.triggerNoiseBurst(this.whiteNoiseBuffer, now, 0.08, 'highpass', 2200, 1200, 1.0, 0.26, 0.25);
    this.triggerNoiseBurst(this.pinkNoiseBuffer, now + 0.02, 0.42, 'bandpass', 1400, 380, 0.9, 0.44, 0.45, true);
  }

  // Metal-on-Metal Car Slam scaled by collision velocity
  public playCarCollision(intensity = 0.7): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastCollisionAt < 0.09) return;
    this.lastCollisionAt = now;

    const power = Math.max(0.25, Math.min(1.0, intensity));

    // Heavy chassis sub-thump
    const thump = this.ctx.createOscillator();
    const tg = this.ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(125, now);
    thump.frequency.exponentialRampToValueAtTime(32, now + 0.18);
    tg.gain.setValueAtTime(0.55 * power, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    thump.connect(tg);
    tg.connect(this.sfxGain);
    thump.start(now);
    thump.stop(now + 0.21);

    // Sheet-metal crunch & deformation burst
    this.triggerNoiseBurst(this.pinkNoiseBuffer, now, 0.22, 'bandpass', 1350, 240, 1.4, 0.48 * power, 0.35, true);

    // Inharmonic steel body clang partials
    [312, 487, 742].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const clang = this.ctx.createOscillator();
      const cg = this.ctx.createGain();
      clang.type = idx === 0 ? 'triangle' : 'square';
      clang.frequency.setValueAtTime(freq, now);
      clang.frequency.exponentialRampToValueAtTime(freq * 0.88, now + 0.14);
      cg.gain.setValueAtTime((0.12 - idx * 0.025) * power, now);
      cg.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      clang.connect(cg);
      cg.connect(this.sfxGain);
      if (this.reverbSend) cg.connect(this.reverbSend);
      clang.start(now);
      clang.stop(now + 0.16);
    });
  }

  public playGuardrailHit(intensity = 0.6): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastGuardrailAt < 0.16) return;
    this.lastGuardrailAt = now;

    const power = Math.max(0.25, Math.min(1.0, intensity));
    // Metallic Armco rail ring + spark scrape
    [520, 885, 1340].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime((0.11 - idx * 0.02) * power, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.19);
    });
    this.triggerNoiseBurst(this.whiteNoiseBuffer, now, 0.16, 'bandpass', 2400, 950, 2.5, 0.28 * power, 0.25);
  }

  // Sharp armor-piercing rocket/mine impact on vehicle
  public playArmorHit(heavy = false): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastArmorHitAt < 0.12) return;
    this.lastArmorHitAt = now;

    if (this.carHitExplosionBuffer) {
      this.lastMassiveExplosionAt = now;
      const level = heavy ? 1.25 : 1.05;
      const rate = heavy ? 0.95 : 1.03;
      if (this.playSampleBuffer(this.carHitExplosionBuffer, level, rate, 0.18)) {
        return;
      }
    }

    const scale = heavy ? 1.15 : 0.85;
    const punch = this.ctx.createOscillator();
    const pg = this.ctx.createGain();
    punch.type = 'sine';
    punch.frequency.setValueAtTime(170, now);
    punch.frequency.exponentialRampToValueAtTime(38, now + 0.16);
    pg.gain.setValueAtTime(0.5 * scale, now);
    pg.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    punch.connect(pg);
    pg.connect(this.sfxGain);
    punch.start(now);
    punch.stop(now + 0.19);

    this.triggerNoiseBurst(this.whiteNoiseBuffer, now, 0.09, 'highpass', 1800, 750, 1.5, 0.34 * scale, 0.3, true);
  }

  public playTrapDrop(): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;

    // Mechanical hatch latch + pneumatic release + asphalt thud
    const thunk = this.ctx.createOscillator();
    const tg = this.ctx.createGain();
    thunk.type = 'triangle';
    thunk.frequency.setValueAtTime(240, now);
    thunk.frequency.exponentialRampToValueAtTime(68, now + 0.11);
    tg.gain.setValueAtTime(0.32, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    thunk.connect(tg);
    tg.connect(this.sfxGain);
    thunk.start(now);
    thunk.stop(now + 0.13);

    this.triggerNoiseBurst(this.whiteNoiseBuffer, now + 0.02, 0.1, 'bandpass', 2800, 1200, 2.0, 0.2, 0.15);
  }

  public playOilSlip(): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    this.triggerNoiseBurst(this.pinkNoiseBuffer, now, 0.34, 'bandpass', 1800, 420, 2.8, 0.42, 0.3);
    const slide = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    slide.type = 'triangle';
    slide.frequency.setValueAtTime(480, now);
    slide.frequency.exponentialRampToValueAtTime(160, now + 0.28);
    sg.gain.setValueAtTime(0.16, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    slide.connect(sg);
    sg.connect(this.sfxGain);
    slide.start(now);
    slide.stop(now + 0.32);
  }

  public playRepulsor(): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;

    // Electromagnetic charge -> massive cinematic BWAAAM shockwave drop
    const charge = this.ctx.createOscillator();
    const cg = this.ctx.createGain();
    charge.type = 'sawtooth';
    charge.frequency.setValueAtTime(180, now);
    charge.frequency.exponentialRampToValueAtTime(840, now + 0.055);
    charge.frequency.exponentialRampToValueAtTime(34, now + 0.46);
    cg.gain.setValueAtTime(0.45, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    charge.connect(cg);
    cg.connect(this.sfxGain);
    if (this.reverbSend) cg.connect(this.reverbSend);
    charge.start(now);
    charge.stop(now + 0.5);

    this.triggerNoiseBurst(this.whiteNoiseBuffer, now + 0.04, 0.36, 'bandpass', 3400, 220, 2.0, 0.36, 0.45);
  }

  // Blockbuster Multi-Stage Explosion (Shock crack + Sub-bass wave + Fireball roar + Debris)
  public playExplosion(scale = 1.0): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;

    // Avoid double-triggering on top of a direct car-hit massive explosion sound
    if (now - this.lastMassiveExplosionAt < 0.18) {
      return;
    }

    if (this.carHitExplosionBuffer && scale >= 1.15) {
      this.lastMassiveExplosionAt = now;
      if (this.playSampleBuffer(this.carHitExplosionBuffer, 1.25, 0.94, 0.2)) {
        return;
      }
    }

    const s = Math.max(0.65, Math.min(1.5, scale));

    // Stage 1: Sub-sonic chest-rattling shockwave
    const sub = this.ctx.createOscillator();
    const shaper = this.ctx.createWaveShaper();
    shaper.curve = this.softClipCurve;
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(145, now);
    sub.frequency.exponentialRampToValueAtTime(22, now + 0.55 * s);
    subGain.gain.setValueAtTime(0.82 * s, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.62 * s);
    sub.connect(shaper);
    shaper.connect(subGain);
    subGain.connect(this.sfxGain);
    if (this.reverbSend) subGain.connect(this.reverbSend);
    sub.start(now);
    sub.stop(now + 0.64 * s);

    // Stage 2: Supersonic transient crack
    this.triggerNoiseBurst(this.whiteNoiseBuffer, now, 0.075, 'highpass', 1500, 650, 0.8, 0.55 * s, 0.35, true);

    // Stage 3: Deep rolling fireball roar
    this.triggerNoiseBurst(
      this.brownNoiseBuffer,
      now + 0.015,
      0.88 * s,
      'lowpass',
      2400,
      110,
      0.9,
      0.72 * s,
      0.55,
      true,
    );

    // Stage 4: Secondary hot shrapnel debris
    [0.09, 0.19, 0.29].forEach((offset, idx) => {
      this.triggerNoiseBurst(
        this.pinkNoiseBuffer,
        now + offset,
        0.16,
        'bandpass',
        1800 - idx * 350,
        420,
        2.2,
        0.22 * s,
        0.4,
      );
    });
  }

  public playBoost(): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    // Jet ignition FOOM + turbine sweep
    const bass = this.ctx.createOscillator();
    const bg = this.ctx.createGain();
    bass.type = 'sine';
    bass.frequency.setValueAtTime(110, now);
    bass.frequency.exponentialRampToValueAtTime(42, now + 0.22);
    bg.gain.setValueAtTime(0.4, now);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    bass.connect(bg);
    bg.connect(this.sfxGain);
    bass.start(now);
    bass.stop(now + 0.25);

    this.triggerNoiseBurst(this.pinkNoiseBuffer, now, 0.42, 'bandpass', 420, 1950, 1.1, 0.44, 0.35, true);
  }

  public playJump(): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    // Hydraulic launch recoil + twin downward jump-jet roar
    const kick = this.ctx.createOscillator();
    const kg = this.ctx.createGain();
    kick.type = 'triangle';
    kick.frequency.setValueAtTime(140, now);
    kick.frequency.exponentialRampToValueAtTime(380, now + 0.14);
    kg.gain.setValueAtTime(0.32, now);
    kg.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    kick.connect(kg);
    kg.connect(this.sfxGain);
    kick.start(now);
    kick.stop(now + 0.2);

    this.triggerNoiseBurst(this.pinkNoiseBuffer, now, 0.32, 'bandpass', 520, 1450, 1.2, 0.38, 0.35);
  }

  public playLand(impactVelocity = 12): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    const power = Math.max(0.45, Math.min(1.25, impactVelocity / 16));

    // Heavy 4-wheel suspension bottom-out + tire chirp
    const thud = this.ctx.createOscillator();
    const tg = this.ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(112, now);
    thud.frequency.exponentialRampToValueAtTime(30, now + 0.18);
    tg.gain.setValueAtTime(0.54 * power, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    thud.connect(tg);
    tg.connect(this.sfxGain);
    thud.start(now);
    thud.stop(now + 0.21);

    this.triggerNoiseBurst(this.brownNoiseBuffer, now, 0.16, 'lowpass', 720, 160, 1.4, 0.42 * power, 0.25);
    this.triggerNoiseBurst(this.whiteNoiseBuffer, now, 0.08, 'bandpass', 1650, 900, 3.0, 0.18 * power, 0.2);
  }

  public playPickup(kind: 'ammo' | 'repair' | 'cash' | 'lap' = 'cash', finalLap = false): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;

    if (kind === 'ammo') {
      // Heavy mechanical ordnance rack CHA-CHACK reload
      this.triggerNoiseBurst(this.whiteNoiseBuffer, now, 0.06, 'bandpass', 2200, 1400, 2.5, 0.32, 0.2);
      this.triggerNoiseBurst(this.whiteNoiseBuffer, now + 0.075, 0.07, 'bandpass', 2800, 1800, 2.8, 0.36, 0.22);
      return;
    }

    if (kind === 'repair') {
      // Nano-weld shield + pneumatic restore chord
      this.triggerNoiseBurst(this.pinkNoiseBuffer, now, 0.14, 'bandpass', 1600, 2800, 2.0, 0.22, 0.25);
      [392.0, 587.33, 783.99].forEach((freq, idx) => {
        if (!this.ctx || !this.sfxGain) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        const t = now + idx * 0.045;
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.18, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        osc.connect(g);
        g.connect(this.sfxGain);
        if (this.reverbSend) g.connect(this.reverbSend);
        osc.start(t);
        osc.stop(t + 0.25);
      });
      return;
    }

    if (kind === 'lap') {
      const notes = finalLap ? [587.33, 783.99, 1174.66] : [523.25, 783.99];
      notes.forEach((freq, idx) => {
        if (!this.ctx || !this.sfxGain) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        const f = this.ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = 2600;
        const t = now + idx * 0.075;
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.18, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
        osc.connect(f);
        f.connect(g);
        g.connect(this.sfxGain);
        if (this.reverbSend) g.connect(this.reverbSend);
        osc.start(t);
        osc.stop(t + 0.36);
      });
      return;
    }

    // Cash crate metallic chime
    [659.25, 987.77].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.24, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g);
      g.connect(this.sfxGain);
      if (this.reverbSend) g.connect(this.reverbSend);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  // Motorsports Starting-Gantry Traffic Light Horn (Red Lights -> Green GO Airhorn!)
  public playCountdownBeep(finalGo: boolean): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;

    // Relay mechanical clack
    this.triggerNoiseBurst(this.whiteNoiseBuffer, now, 0.025, 'highpass', 2000, 1200, 1.5, 0.18, 0.1);

    const freqs = finalGo ? [523.25, 659.25, 783.99] : [329.63, 493.88];
    const dur = finalGo ? 0.56 : 0.22;

    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(finalGo ? 2600 : 1500, now);
      lp.frequency.exponentialRampToValueAtTime(900, now + dur);

      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime((finalGo ? 0.16 : 0.14) / (idx === 0 ? 1 : 1.3), now + 0.018);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);

      osc.connect(lp);
      lp.connect(g);
      g.connect(this.sfxGain);
      if (this.reverbSend) g.connect(this.reverbSend);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    });
  }

  public playFinishFanfare(won: boolean): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    const notes = won ? [523.25, 659.25, 783.99, 1046.5] : [392.0, 349.23, 311.13];

    notes.forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + i * 0.12;
      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, t);
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(f * 0.5, t);

      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2800, t);
      lp.frequency.exponentialRampToValueAtTime(1100, t + 0.45);

      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.22, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.48);

      osc.connect(lp);
      osc2.connect(lp);
      lp.connect(g);
      g.connect(this.sfxGain);
      if (this.reverbSend) g.connect(this.reverbSend);
      osc.start(t);
      osc2.start(t);
      osc.stop(t + 0.5);
      osc2.stop(t + 0.5);
    });
  }

  public updateChopperAudio(active: boolean, distance: number): void {
    if (!this.initialized || !this.ctx || !this.chopperGain) return;
    const now = this.ctx.currentTime;
    if (!active) {
      this.chopperGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }
    const proximity = Math.max(0, Math.min(1, 1 - distance / 115));
    const level = 0.08 + proximity * 0.42;
    this.chopperGain.gain.setTargetAtTime(level, now, 0.06);
  }

  public playChopperLock(friendly: boolean): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    this.triggerNoiseBurst(this.whiteNoiseBuffer, now, 0.04, 'bandpass', 2400, 1600, 2.0, 0.2, 0.15);

    const tones = friendly ? [783.99, 1174.66] : [880, 440, 880];
    tones.forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + i * 0.11;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = friendly ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      osc.connect(g);
      g.connect(this.sfxGain);
      if (this.reverbSend) g.connect(this.reverbSend);
      osc.start(t);
      osc.stop(t + 0.12);
    });
  }

  public playChopperCannon(): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    [0, 0.06].forEach((offset) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + offset;
      const punch = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      punch.type = 'sine';
      punch.frequency.setValueAtTime(165, t);
      punch.frequency.exponentialRampToValueAtTime(38, t + 0.14);
      g.gain.setValueAtTime(0.45, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      punch.connect(g);
      g.connect(this.sfxGain);
      punch.start(t);
      punch.stop(t + 0.17);

      this.triggerNoiseBurst(this.pinkNoiseBuffer, t, 0.15, 'bandpass', 1750, 290, 1.1, 0.36, 0.4, true);
    });
  }

  public dispose(): void {
    this.stopMusic();
    this.unbindGestureUnlock();
    if (this.menuAudio) {
      this.menuAudio.pause();
      this.menuAudio.src = '';
      this.menuAudio = null;
    }
    this.raceAudios = this.raceAudios.map((a) => {
      if (a) {
        a.pause();
        a.src = '';
      }
      return null;
    });
    this.activeAudio = null;
    try {
      this.engineOsc1?.stop();
      this.engineOsc2?.stop();
      this.engineSubOsc?.stop();
      this.engineTurboOsc?.stop();
      this.engineNoiseSrc?.stop();
      this.driftSrc?.stop();
      this.nitroSrc?.stop();
      this.chopperSrc?.stop();
      this.chopperLfo?.stop();
      void this.ctx?.close();
    } catch {
      // ignore
    }
    this.initialized = false;
    this.ctx = null;
    this.sfxPreloadStarted = false;
    this.missileFireBuffer = null;
    this.carHitExplosionBuffer = null;
  }
}

export const soundEngine = new RockAudioEngine();
