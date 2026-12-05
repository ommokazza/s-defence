class SoundManager {
  private ctx: AudioContext | null = null;
  public muted = false;
  public volume = 0.25;

  private ensureCtx(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(freq: number, duration: number, type: OscillatorType = 'sine', slideTo?: number) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
    }
    gain.gain.setValueAtTime(this.volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  playPlace() {
    this.playTone(320, 0.1, 'triangle', 480);
  }

  playUpgrade() {
    this.playTone(440, 0.12, 'triangle', 660);
    setTimeout(() => this.playTone(660, 0.16, 'sine', 880), 80);
  }

  playSell() {
    this.playTone(520, 0.12, 'sine', 280);
  }

  playBoss() {
    this.playTone(130, 0.45, 'sawtooth', 85);
  }

  playError() {
    this.playTone(180, 0.15, 'square', 130);
  }
}

export const sound = new SoundManager();

if (typeof window !== 'undefined') {
  const unlock = () => {
    sound.playPlace;
    const ctx = (sound as unknown as { ensureCtx: () => AudioContext | null }).ensureCtx();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  };
  window.addEventListener('pointerdown', unlock, { once: true, passive: true });
}
