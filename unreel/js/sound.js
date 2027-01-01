// Web Audio API ambient focus soundscapes + gentle tactile chimes (zero external MP3 files)
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.gain = null;
    this.activeNode = null;
    this.current = 'off';
    this.volume = 0.35;
  }

  ensureCtx() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.gain = this.ctx.createGain();
      this.gain.gain.value = this.volume * 0.45;
      this.gain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  stop() {
    if (this.activeNode) {
      try {
        if (this.activeNode.stop) this.activeNode.stop();
        if (this.activeNode.disconnect) this.activeNode.disconnect();
        if (Array.isArray(this.activeNode)) {
          this.activeNode.forEach((n) => {
            try { n.stop?.(); n.disconnect?.(); } catch {}
          });
        }
      } catch {}
      this.activeNode = null;
    }
    this.current = 'off';
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, val));
    if (this.gain && this.ctx) {
      this.gain.gain.setTargetAtTime(this.volume * 0.45, this.ctx.currentTime, 0.08);
    }
  }

  playAmbient(mode) {
    this.stop();
    if (mode === 'off') return;
    const ctx = this.ensureCtx();
    if (!ctx) return;

    this.current = mode;

    if (mode === 'rain' || mode === 'brown') {
      const bufferSize = ctx.sampleRate * 3;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        if (mode === 'brown') {
          data[i] = (lastOut + 0.02 * white) / 1.02;
          lastOut = data[i];
          data[i] *= 2.8;
        } else {
          data[i] = white * 0.45;
        }
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = mode === 'rain' ? 'bandpass' : 'lowpass';
      filter.frequency.value = mode === 'rain' ? 1150 : 380;
      filter.Q.value = mode === 'rain' ? 0.65 : 0.7;

      noise.connect(filter);
      filter.connect(this.gain);
      noise.start();
      this.activeNode = [noise, filter];
    } else if (mode === 'hum') {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const subGain = ctx.createGain();
      subGain.gain.value = 0.22;
      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.value = 110;
      osc2.frequency.value = 164.81;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 260;

      osc1.connect(lp);
      osc2.connect(lp);
      lp.connect(subGain);
      subGain.connect(this.gain);
      osc1.start();
      osc2.start();
      this.activeNode = [osc1, osc2, lp, subGain];
    }
  }

  chime(type = 'complete') {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (type === 'complete') {
      [523.25, 659.25, 783.99].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        g.gain.setValueAtTime(0.0001, now + i * 0.11);
        g.gain.exponentialRampToValueAtTime(0.14, now + i * 0.11 + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.11 + 0.75);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now + i * 0.11);
        osc.stop(now + i * 0.11 + 0.8);
      });
    } else if (type === 'block') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(290, now);
      osc.frequency.exponentialRampToValueAtTime(165, now + 0.16);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.12, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.2);
    } else if (type === 'cheer') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.14);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.09, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.26);
    }
  }
}

export const sound = new SoundEngine();
