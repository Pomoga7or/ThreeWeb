class PhoneSpatialAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
  }

  ensureContext() {
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.25;
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  createPanner(ctx, position) {
    const panner = ctx.createPanner();
    panner.panningModel = 'HRTF';
    panner.distanceModel = 'inverse';
    panner.refDistance = 0.4;
    panner.maxDistance = 6;
    panner.rolloffFactor = 1.6;

    const [x = 0, y = 0, z = 0] = position || [];
    if (panner.positionX) {
      panner.positionX.value = x;
      panner.positionY.value = y;
      panner.positionZ.value = z;
    } else {
      panner.setPosition(x, y, z);
    }

    panner.connect(this.masterGain);
    return panner;
  }

  syncListener(camera) {
    if (!this.ctx || !camera) return;
    const listener = this.ctx.listener;
    const pos = camera.position;

    if (listener.positionX) {
      listener.positionX.value = pos.x;
      listener.positionY.value = pos.y;
      listener.positionZ.value = pos.z;
    } else if (listener.setPosition) {
      listener.setPosition(pos.x, pos.y, pos.z);
    }
  }

  playTone(position, { freq = 880, endFreq = freq, duration = 0.06, type = 'square', gainPeak = 0.22, delay = 0 }) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const startTime = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const panner = this.createPanner(ctx, position);

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), startTime + duration);
    }

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(gainPeak, startTime + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(panner);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.01);
  }

  playKeyClick(position, contactIndex = 0) {
    // Короткий тактильный щелчок клавиши
    this.playTone(position, {
      freq: 210,
      endFreq: 95,
      duration: 0.025,
      type: 'triangle',
      gainPeak: 0.28,
      delay: 0,
    });

    // Лёгкий тон переключения слота контакта
    const tones = [940, 1180, 1340, 780];
    const baseFreq = tones[contactIndex % tones.length];

    this.playTone(position, {
      freq: baseFreq,
      endFreq: baseFreq * 1.08,
      duration: 0.065,
      type: 'square',
      gainPeak: 0.11,
      delay: 0.022,
    });
  }

  playWakeTone(position) {
    this.playTone(position, { freq: 740, duration: 0.05, type: 'square', gainPeak: 0.12, delay: 0 });
    this.playTone(position, { freq: 1040, duration: 0.07, type: 'square', gainPeak: 0.12, delay: 0.06 });
  }

  playConfirm(position) {
    this.playTone(position, { freq: 1200, duration: 0.05, type: 'triangle', gainPeak: 0.18, delay: 0 });
    this.playTone(position, { freq: 1560, duration: 0.08, type: 'triangle', gainPeak: 0.18, delay: 0.065 });
  }

  dispose() {
    if (this.ctx && this.ctx.state !== 'closed') {
      this.ctx.close().catch(() => {});
    }
    this.ctx = null;
    this.masterGain = null;
  }
}

export const phoneAudio = new PhoneSpatialAudio();