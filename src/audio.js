/**
 * Zero-dependency Web Audio API procedural sound engine.
 * Gracefully no-ops in headless/Node test environments.
 */
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  unlock() {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  _tone({ freq = 440, endFreq = null, duration = 0.08, type = 'sine', gain = 0.12, delay = 0 }) {
    if (this.muted) return;
    const ctx = this.unlock();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(gain, now + 0.008);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  playStep(exactMatch = false) {
    this._tone({
      freq: exactMatch ? 740 : 420,
      endFreq: exactMatch ? 880 : 360,
      duration: 0.045,
      type: exactMatch ? 'triangle' : 'sine',
      gain: exactMatch ? 0.11 : 0.06,
    });
  }

  playBacktrack() {
    this._tone({
      freq: 320,
      endFreq: 240,
      duration: 0.045,
      type: 'sine',
      gain: 0.055,
    });
  }

  playSwitchAndMirror() {
    // Latch chime + 45-degree brass gear sweep
    this._tone({ freq: 520, endFreq: 780, duration: 0.08, type: 'triangle', gain: 0.1 });
    this._tone({ freq: 180, endFreq: 250, duration: 0.14, type: 'sawtooth', gain: 0.045, delay: 0.03 });
  }

  playNodeLocked() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      this._tone({
        freq,
        duration: 0.16,
        type: 'triangle',
        gain: 0.11,
        delay: idx * 0.055,
      });
    });
  }

  playMismatch() {
    this._tone({ freq: 240, endFreq: 210, duration: 0.11, type: 'sawtooth', gain: 0.07 });
    this._tone({ freq: 185, endFreq: 160, duration: 0.14, type: 'sawtooth', gain: 0.07, delay: 0.09 });
  }

  playHit() {
    this._tone({ freq: 190, endFreq: 68, duration: 0.18, type: 'sawtooth', gain: 0.13 });
    this._tone({ freq: 520, endFreq: 220, duration: 0.1, type: 'sine', gain: 0.06, delay: 0.02 });
  }

  playWin() {
    const chord = [523.25, 659.25, 783.99, 987.77, 1046.5];
    chord.forEach((freq, i) => {
      this._tone({
        freq,
        duration: 0.28,
        type: 'triangle',
        gain: 0.1,
        delay: i * 0.07,
      });
    });
  }

  playLose() {
    const notes = [349.23, 311.13, 261.63, 196.0];
    notes.forEach((freq, i) => {
      this._tone({
        freq,
        duration: 0.22,
        type: 'sawtooth',
        gain: 0.08,
        delay: i * 0.1,
      });
    });
  }
}

export const soundEngine = new SoundEngine();
