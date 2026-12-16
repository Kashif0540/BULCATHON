/**
 * All sound is synthesised in code with the Web Audio API: no audio files, no
 * downloads and no copyright questions. Every public method is failure-safe, so
 * if audio is blocked or unsupported the game keeps working silently.
 */

export type Sfx =
  | 'click'
  | 'flutter'
  | 'plant'
  | 'bloom'
  | 'wrong'
  | 'fragment'
  | 'dark'
  | 'sizzle'
  | 'peel'
  | 'crawl'
  | 'flood'
  | 'win'
  | 'timeout'
  | 'land';

interface Loop {
  gain: GainNode;
  stop: () => void;
}

type Ctx = AudioContext;

class AudioEngine {
  private ctx: Ctx | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private loop: Loop | null = null;
  private loopLevel: number | null = null;
  private heartbeat: number | null = null;
  private muted = false;
  private volume = 0.7;
  private hiddenSuspended = false;

  /** Must be called from a user gesture (Start / Resume / Restart click). */
  unlock(): boolean {
    try {
      if (!this.ctx) {
        const AC: typeof AudioContext | undefined =
          window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) return false;
        const ctx = new AC();
        this.ctx = ctx;
        this.master = ctx.createGain();
        this.master.gain.value = this.muted ? 0 : this.volume;
        this.master.connect(ctx.destination);
        this.musicBus = ctx.createGain();
        this.musicBus.gain.value = 0.9;
        this.musicBus.connect(this.master);
        // Soft hall reverb on the music (generated impulse, no audio file).
        try {
          const verb = ctx.createConvolver();
          verb.buffer = this.makeImpulse(ctx, 3.2);
          const wet = ctx.createGain();
          wet.gain.value = 0.38;
          this.musicBus.connect(verb).connect(wet).connect(this.master);
        } catch {
          /* reverb is optional */
        }
        this.sfxBus = ctx.createGain();
        this.sfxBus.gain.value = 0.9;
        this.sfxBus.connect(this.master);
        this.noise = this.makeNoise(ctx);
        document.addEventListener('visibilitychange', this.onVisibility);
      }
      if (this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume().catch(() => undefined);
      return true;
    } catch {
      this.ctx = null;
      return false;
    }
  }

  get ready() {
    return !!this.ctx;
  }

  private onVisibility = () => {
    const ctx = this.ctx;
    if (!ctx) return;
    try {
      if (document.hidden) {
        if (ctx.state === 'running') {
          this.hiddenSuspended = true;
          void ctx.suspend().catch(() => undefined);
        }
      } else if (this.hiddenSuspended) {
        this.hiddenSuspended = false;
        void ctx.resume().catch(() => undefined);
      }
    } catch {
      /* silent */
    }
  };

  setMuted(m: boolean) {
    this.muted = m;
    this.applyMaster();
  }

  setVolume(v: number) {
    this.volume = v;
    this.applyMaster();
  }

  private applyMaster() {
    if (!this.ctx || !this.master) return;
    try {
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, t, 0.05);
    } catch {
      /* silent */
    }
  }

  private get live(): boolean {
    return !!this.ctx && this.ctx.state === 'running';
  }

  private makeNoise(ctx: Ctx): AudioBuffer {
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  /** Stereo decaying noise: the impulse response for a smooth, natural reverb. */
  private makeImpulse(ctx: Ctx, seconds: number): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    return buf;
  }

  private noiseSource(): AudioBufferSourceNode {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    return src;
  }

  // ------------------------------------------------------------------ music

  /** Cross-fades to the loop for a level (1-3), or to silence with null. */
  playLevel(level: number | null) {
    if (!this.ctx || !this.musicBus) return;
    if (level === this.loopLevel) return;
    try {
      const ctx = this.ctx;
      const t = ctx.currentTime;
      const old = this.loop;
      if (old) {
        old.gain.gain.cancelScheduledValues(t);
        old.gain.gain.setValueAtTime(old.gain.gain.value, t);
        old.gain.gain.linearRampToValueAtTime(0, t + 1.6);
        window.setTimeout(() => old.stop(), 1800);
      }
      this.loop = null;
      this.loopLevel = level;
      if (level === null) return;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(1, t + 1.8);
      gain.connect(this.musicBus);
      const stop = level === 1 ? this.gardenLoop(gain) : level === 2 ? this.officeLoop(gain) : this.tunnelLoop(gain);
      this.loop = { gain, stop };
    } catch {
      /* silent */
    }
  }

  /** Schedules repeating events with a random gap; returns a cancel function. */
  private every(minMs: number, maxMs: number, fn: () => void): () => void {
    let id = 0;
    let alive = true;
    const tick = () => {
      if (!alive) return;
      if (this.live) {
        try {
          fn();
        } catch {
          /* silent */
        }
      }
      id = window.setTimeout(tick, minMs + Math.random() * (maxMs - minMs));
    };
    id = window.setTimeout(tick, minMs * 0.5);
    return () => {
      alive = false;
      window.clearTimeout(id);
    };
  }

  /** MIDI note number to frequency (69 = A4 = 440 Hz). */
  private hz(m: number): number {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  /**
   * Soothing ambient music: slow pad chords that cross-fade into each other, a
   * gentle filter "breath", and an occasional music-box note on top. Everything
   * runs through the shared reverb set up in unlock().
   */
  private ambient(
    out: GainNode,
    o: {
      chords: number[][];
      chordSec: number;
      wave: OscillatorType;
      cutoff: number;
      padGain: number;
      melody: number[];
      melodyEvery: [number, number];
      melodyGain: number;
      melodyWave?: OscillatorType;
    },
  ): () => void {
    const ctx = this.ctx!;
    const padBus = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = o.cutoff;
    lp.Q.value = 0.3;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.05;
    const lfoAmt = ctx.createGain();
    lfoAmt.gain.value = o.cutoff * 0.25;
    lfo.connect(lfoAmt).connect(lp.frequency);
    lfo.start();
    padBus.connect(lp).connect(out);

    let idx = 0;
    let alive = true;
    const playChord = () => {
      if (!alive || !this.live) return;
      const t = ctx.currentTime + 0.05;
      const len = o.chordSec;
      for (const m of o.chords[idx % o.chords.length]) {
        // Two slightly detuned voices per note give a soft chorus.
        for (const det of [-6, 6]) {
          const osc = ctx.createOscillator();
          osc.type = o.wave;
          osc.frequency.value = this.hz(m);
          osc.detune.value = det;
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(o.padGain, t + 2.5);
          g.gain.setValueAtTime(o.padGain, t + len);
          g.gain.linearRampToValueAtTime(0.0001, t + len + 3);
          osc.connect(g).connect(padBus);
          osc.start(t);
          osc.stop(t + len + 3.2);
        }
      }
      idx++;
    };
    playChord();
    const chordTimer = window.setInterval(playChord, o.chordSec * 1000);

    const cancelMelody = this.every(o.melodyEvery[0], o.melodyEvery[1], () => {
      const f = this.hz(o.melody[Math.floor(Math.random() * o.melody.length)]);
      this.tone(f, 2.4, o.melodyWave ?? 'sine', o.melodyGain, 0, undefined, out);
      this.tone(f * 2, 1.1, 'sine', o.melodyGain * 0.15, 0, undefined, out);
    });

    return () => {
      alive = false;
      window.clearInterval(chordTimer);
      cancelMelody();
      this.safeStop(lfo);
    };
  }

  /** Level 1, the garden: warm, hopeful major-seventh chords, chimes and a light breeze. */
  private gardenLoop(out: GainNode): () => void {
    const ctx = this.ctx!;
    const stopMusic = this.ambient(out, {
      // Cmaj7, Am7, Fmaj7, G6
      chords: [[48, 55, 59, 64], [45, 52, 55, 60], [41, 48, 52, 57], [43, 50, 52, 59]],
      chordSec: 8,
      wave: 'triangle',
      cutoff: 1500,
      padGain: 0.02,
      melody: [72, 74, 76, 79, 81, 84],
      melodyEvery: [1800, 4200],
      melodyGain: 0.04,
    });
    const wind = this.noiseSource();
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 420;
    bp.Q.value = 0.5;
    const wg = ctx.createGain();
    wg.gain.value = 0.03;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const amt = ctx.createGain();
    amt.gain.value = 220;
    lfo.connect(amt).connect(bp.frequency);
    wind.connect(bp).connect(wg).connect(out);
    wind.start();
    lfo.start();
    return () => {
      stopMusic();
      this.safeStop(wind);
      this.safeStop(lfo);
      out.disconnect();
    };
  }

  /** Level 2, the Terms: calm lo-fi chords, a soft clock and rare quiet typewriter taps. */
  private officeLoop(out: GainNode): () => void {
    const ctx = this.ctx!;
    const stopMusic = this.ambient(out, {
      // Dm9, G13, Cmaj9, Am9
      chords: [[50, 57, 60, 64], [43, 53, 57, 59], [48, 55, 59, 62], [45, 52, 55, 59]],
      chordSec: 7,
      wave: 'triangle',
      cutoff: 950,
      padGain: 0.02,
      melody: [69, 72, 74, 76, 77, 81],
      melodyEvery: [2600, 6000],
      melodyGain: 0.032,
      melodyWave: 'triangle',
    });
    // Gentle room tone instead of an electrical hum.
    const room = this.noiseSource();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 260;
    const rg = ctx.createGain();
    rg.gain.value = 0.02;
    room.connect(lp).connect(rg).connect(out);
    room.start();
    let tock = false;
    const cancelClock = this.every(1000, 1000, () => {
      tock = !tock;
      this.click(tock ? 1700 : 2000, 0.02, 0.009, out);
    });
    const cancelType = this.every(7000, 13000, () => {
      const n = 3 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) this.click(1500 + Math.random() * 500, 0.02, 0.01, out, i * (0.11 + Math.random() * 0.05));
    });
    return () => {
      stopMusic();
      cancelClock();
      cancelType();
      this.safeStop(room);
      out.disconnect();
    };
  }

  /** Level 3, the tunnel: dreamy minor chords, a soft low hum and musical drips with echo. */
  private tunnelLoop(out: GainNode): () => void {
    const ctx = this.ctx!;
    const delay = ctx.createDelay(1.5);
    delay.delayTime.value = 0.45;
    const fb = ctx.createGain();
    fb.gain.value = 0.32;
    const wet = ctx.createGain();
    wet.gain.value = 0.4;
    delay.connect(fb).connect(delay);
    delay.connect(wet).connect(out);
    const stopMusic = this.ambient(out, {
      // Am(add9), Fmaj7, Cmaj7, Em7
      chords: [[45, 52, 57, 59], [41, 48, 52, 57], [36, 43, 52, 55], [40, 47, 50, 55]],
      chordSec: 9,
      wave: 'sine',
      cutoff: 850,
      padGain: 0.026,
      melody: [69, 72, 74, 76, 79],
      melodyEvery: [3500, 7500],
      melodyGain: 0.028,
    });
    const sub = ctx.createOscillator();
    sub.frequency.value = 55;
    const sg = ctx.createGain();
    sg.gain.value = 0.018;
    sub.connect(sg).connect(out);
    sub.start();
    // Drips tuned to A minor pentatonic so they sound like part of the music.
    const drips = [81, 84, 86, 88, 91];
    const cancelDrip = this.every(1200, 3200, () => {
      const f = this.hz(drips[Math.floor(Math.random() * drips.length)]);
      this.tone(f, 0.2, 'sine', 0.035, 0, f * 0.85, out, delay);
    });
    return () => {
      stopMusic();
      cancelDrip();
      this.safeStop(sub);
      out.disconnect();
      delay.disconnect();
    };
  }

  /** Soft heartbeat under the music in the last 30 seconds. */
  setUrgency(on: boolean) {
    if (on && this.heartbeat === null && this.ctx) {
      const beat = () => {
        if (!this.live) return;
        this.tone(68, 0.16, 'sine', 0.12, 0, 44);
        this.tone(62, 0.14, 'sine', 0.09, 0.24, 42);
      };
      beat();
      this.heartbeat = window.setInterval(beat, 900);
    } else if (!on && this.heartbeat !== null) {
      window.clearInterval(this.heartbeat);
      this.heartbeat = null;
    }
  }

  // ------------------------------------------------------------- primitives

  private safeStop(n: AudioScheduledSourceNode) {
    try {
      n.stop();
      n.disconnect();
    } catch {
      /* already stopped */
    }
  }

  private tone(
    freq: number,
    dur: number,
    type: OscillatorType,
    gain: number,
    delay = 0,
    freqEnd?: number,
    dest?: AudioNode,
    send?: AudioNode,
  ) {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime + 0.01 + delay;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.02, dur / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest ?? this.sfxBus);
    if (send) g.connect(send);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private noiseHit(
    dur: number,
    filter: BiquadFilterType,
    freq: number,
    gain: number,
    freqEnd?: number,
    dest?: AudioNode,
    send?: AudioNode,
    delay = 0,
  ) {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime + 0.01 + delay;
    const src = this.noiseSource();
    const f = ctx.createBiquadFilter();
    f.type = filter;
    f.frequency.setValueAtTime(freq, t);
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.03, dur / 3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(dest ?? this.sfxBus);
    if (send) g.connect(send);
    src.start(t, Math.random());
    src.stop(t + dur + 0.05);
  }

  private click(freq: number, dur: number, gain: number, dest?: AudioNode, delay = 0) {
    this.noiseHit(dur, 'bandpass', freq, gain, undefined, dest, undefined, delay);
  }

  // ------------------------------------------------------------------ sfx

  play(name: Sfx) {
    if (!this.live) return;
    try {
      switch (name) {
        case 'click':
          this.click(2400, 0.03, 0.08);
          break;
        case 'flutter':
          for (let i = 0; i < 4; i++) this.noiseHit(0.05, 'bandpass', 1400 + i * 150, 0.05, 900, undefined, undefined, i * 0.045);
          break;
        case 'land':
          this.tone(660, 0.4, 'sine', 0.08, 0, 990);
          this.tone(990, 0.6, 'sine', 0.05, 0.12);
          break;
        case 'plant':
          this.tone(150, 0.12, 'sine', 0.18, 0, 80);
          this.noiseHit(0.08, 'lowpass', 900, 0.08);
          break;
        case 'bloom':
          [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.7, 'sine', 0.07, i * 0.09));
          break;
        case 'wrong':
          this.tone(311, 0.22, 'triangle', 0.09, 0);
          this.tone(247, 0.32, 'triangle', 0.08, 0.16);
          break;
        case 'fragment':
          [880, 1108.73, 1318.51, 1760].forEach((f, i) => this.tone(f, 0.5, 'sine', 0.07, i * 0.07));
          this.noiseHit(0.5, 'highpass', 6000, 0.03);
          break;
        case 'dark':
          this.tone(440, 0.45, 'sine', 0.08, 0, 140);
          break;
        case 'sizzle':
          this.noiseHit(0.7, 'highpass', 3500, 0.09, 7000);
          break;
        case 'peel':
          this.noiseHit(0.55, 'bandpass', 600, 0.14, 3200);
          break;
        case 'crawl':
          for (let i = 0; i < 3; i++) this.noiseHit(0.16, 'lowpass', 500, 0.1, 200, undefined, undefined, i * 0.18);
          break;
        case 'flood':
          this.noiseHit(1.4, 'lowpass', 300, 0.2, 1400);
          this.tone(90, 1.2, 'sine', 0.12, 0, 50);
          break;
        case 'win':
          [261.63, 329.63, 392, 523.25, 659.25].forEach((f, i) => this.tone(f, 2.6, 'triangle', 0.06, i * 0.18));
          [130.81, 196].forEach((f) => this.tone(f, 3, 'sine', 0.08, 0.6));
          break;
        case 'timeout':
          this.tone(440, 1.3, 'sawtooth', 0.06, 0, 40);
          this.tone(220, 1.3, 'sine', 0.1, 0.05, 30);
          break;
      }
    } catch {
      /* silent */
    }
  }
}

export const audio = new AudioEngine();
