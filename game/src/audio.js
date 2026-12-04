// audio.js — all sound is synthesized with WebAudio: no audio files, no
// network. A soft engine hum, a scan ping, a discovery chime, a dock clunk.
export function createAudio() {
  const audio = {
    ctx: null,
    master: null,
    muted: false,
    engineOsc: null,
    engineGain: null,
    engineOn: false,
    ensure() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return true;
      }
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return false;
        this.ctx = new Ctx();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.35;
        this.master.connect(this.ctx.destination);
      } catch {
        return false;
      }
      return true;
    },
    toggleMute() {
      this.muted = !this.muted;
      if (this.master) this.master.gain.value = this.muted ? 0 : 0.35;
      return this.muted;
    },
    blip(freq, dur, type, vol, slideTo) {
      if (!this.ensure() || this.muted) return;
      const t0 = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      gain.gain.setValueAtTime(vol || 0.2, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    },
    scanPing(progress) {
      this.blip(880 + progress * 440, 0.09, 'sine', 0.12);
    },
    discovered() {
      if (!this.ensure() || this.muted) return;
      this.blip(523, 0.16, 'triangle', 0.22);
      setTimeout(() => this.blip(659, 0.16, 'triangle', 0.22), 110);
      setTimeout(() => this.blip(784, 0.3, 'triangle', 0.24), 220);
    },
    docked() {
      this.blip(180, 0.12, 'square', 0.14, 90);
      setTimeout(() => this.blip(320, 0.1, 'sine', 0.16), 90);
    },
    thud() {
      this.blip(90, 0.18, 'sawtooth', 0.22, 45);
    },
    denied() {
      this.blip(220, 0.12, 'square', 0.12, 160);
    },
    setEngine(on) {
      if (on === this.engineOn) return;
      this.engineOn = on;
      if (!this.ensure()) return;
      if (on && !this.muted) {
        if (!this.engineOsc) {
          this.engineOsc = this.ctx.createOscillator();
          this.engineOsc.type = 'sawtooth';
          this.engineOsc.frequency.value = 52;
          this.engineGain = this.ctx.createGain();
          this.engineGain.gain.value = 0.0;
          this.engineOsc.connect(this.engineGain);
          this.engineGain.connect(this.master);
          this.engineOsc.start();
        }
        this.engineGain.gain.linearRampToValueAtTime(0.05, this.ctx.currentTime + 0.15);
      } else if (this.engineGain) {
        this.engineGain.gain.linearRampToValueAtTime(0.0, this.ctx.currentTime + 0.12);
      }
    },
  };
  return audio;
}
