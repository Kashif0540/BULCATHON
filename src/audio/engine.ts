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
        this.musicBus.gain.value = 0.55;
        this.musicBus.connect(this.master);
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

  private gardenLoop(out: GainNode): () => void {
    const ctx = this.ctx!;
    const nodes: AudioScheduledSourceNode[] = [];
    // Wind: noise through a slowly wandering band-pass.
    const wind = this.noiseSource();
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 500;
    bp.Q.value = 0.7;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.09;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.08;
    const lfoAmt = ctx.createGain();
    lfoAmt.gain.value = 300;
    lfo.connect(lfoAmt).connect(bp.frequency);
    wind.connect(bp).connect(windGain).connect(out);
    nodes.push(wind, lfo);
    // Pad: a soft major-seventh chord through a low-pass.
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    const padGain = ctx.createGain();
    padGain.gain.value = 0.035;
    lp.connect(padGain).connect(out);
    [196, 246.94, 293.66, 369.99].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = i % 2 ? 'sine' : 'triangle';
      o.frequency.value = f;
      o.detune.value = (i - 1.5) * 4;
      o.connect(lp);
      nodes.push(o);
    });
    nodes.forEach((n) => n.start());
    // Chimes: random pentatonic pings.
    const scale = [784, 880, 987.77, 1174.66, 1318.51, 1567.98];
    const cancel = this.every(1400, 3800, () => {
      const f = scale[Math.floor(Math.random() * scale.length)];
      this.tone(f, 1.6, 'sine', 0.05, 0, undefined, out);
      this.tone(f * 2.01, 0.8, 'sine', 0.012, 0, undefined, out);
    });
    return () => {
      cancel();
      nodes.forEach((n) => this.safeStop(n));
      out.disconnect();
    };
  }

  private officeLoop(out: GainNode): () => void {
    const ctx = this.ctx!;
    const nodes: AudioScheduledSourceNode[] = [];
    // Fluorescent hum.
    [60, 120, 180].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.value = [0.035, 0.018, 0.006][i];
      o.connect(g).connect(out);
      nodes.push(o);
    });
    // Room tone.
    const room = this.noiseSource();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 350;
    const rg = ctx.createGain();
    rg.gain.value = 0.05;
    room.connect(lp).connect(rg).connect(out);
    nodes.push(room);
    nodes.forEach((n) => n.start());
    // Clock tick-tock, once a second.
    let tock = false;
    const cancelClock = this.every(1000, 1000, () => {
      tock = !tock;
      this.click(tock ? 2600 : 3200, 0.02, 0.025, out);
    });
    // Distant typewriter bursts.
    const cancelType = this.every(2200, 5200, () => {
      const n = 3 + Math.floor(Math.random() * 6);
      for (let i = 0; i < n; i++) this.click(1800 + Math.random() * 900, 0.025, 0.03, out, i * (0.08 + Math.random() * 0.06));
      this.tone(1400, 0.15, 'triangle', 0.01, n * 0.1, undefined, out);
    });
    return () => {
      cancelClock();
      cancelType();
      nodes.forEach((n) => this.safeStop(n));
      out.disconnect();
    };
  }

  private tunnelLoop(out: GainNode): () => void {
    const ctx = this.ctx!;
    const nodes: AudioScheduledSourceNode[] = [];
    // Echo send.
    const delay = ctx.createDelay(1.5);
    delay.delayTime.value = 0.42;
    const fb = ctx.createGain();
    fb.gain.value = 0.38;
    const wet = ctx.createGain();
    wet.gain.value = 0.5;
    delay.connect(fb).connect(delay);
    delay.connect(wet).connect(out);
    // Low drone: two slightly detuned saws in a dark low-pass.
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 260;
    const dg = ctx.createGain();
    dg.gain.value = 0.05;
    lp.connect(dg).connect(out);
    [55, 55.35, 82.4].forEach((f) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.connect(lp);
      nodes.push(o);
    });
    nodes.forEach((n) => n.start());
    // Water drips with echo.
    const cancelDrip = this.every(700, 2400, () => {
      const f = 900 + Math.random() * 700;
      this.tone(f, 0.12, 'sine', 0.07, 0, f * 0.4, out, delay);
    });
    // Occasional distant crawling scrape.
    const cancelEcho = this.every(5000, 9000, () => {
      this.noiseHit(0.6, 'bandpass', 700, 0.03, 300, out, delay);
    });
    return () => {
      cancelDrip();
      cancelEcho();
      nodes.forEach((n) => this.safeStop(n));
      out.disconnect();
      delay.disconnect();
    };
  }

  /** Faint heartbeat under the music in the last 30 seconds. */
  setUrgency(on: boolean) {
    if (on && this.heartbeat === null && this.ctx) {
      const beat = () => {
        if (!this.live) return;
        this.tone(70, 0.14, 'sine', 0.22, 0, 42);
        this.tone(64, 0.12, 'sine', 0.16, 0.22, 40);
      };
      beat();
      this.heartbeat = window.setInterval(beat, 850);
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
