    /* -------------------------------------------------------------------------
       A. WEB AUDIO SYNTHESIZER (NO EXTERNAL MP3 REQUIRED)
       ------------------------------------------------------------------------- */
    const SFX = {
      enabled: true,
      ctx: null,
      init() {
        if (!this.ctx) {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (AudioCtx) this.ctx = new AudioCtx();
        }
        if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
      },
      play(freq, type, duration, delay = 0, vol = 0.12) {
        if (!this.enabled) return;
        try {
          this.init();
          if (!this.ctx) return;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = type;
          osc.frequency.setValueAtTime(freq, this.ctx.currentTime + delay);
          gain.gain.setValueAtTime(vol, this.ctx.currentTime + delay);
          gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + delay + duration);
          osc.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start(this.ctx.currentTime + delay);
          osc.stop(this.ctx.currentTime + delay + duration);
        } catch (e) {}
      },
      dice() {
        this.play(380, 'triangle', 0.06, 0, 0.12);
        this.play(540, 'triangle', 0.06, 0.06, 0.12);
      },
      hop() {
        this.play(520, 'sine', 0.07, 0, 0.12);
        this.play(780, 'sine', 0.09, 0.04, 0.12);
      },
      ladder() {
        [523, 659, 783, 1046].forEach((f, i) => this.play(f, 'triangle', 0.14, i * 0.07, 0.15));
      },
      snake() {
        [620, 480, 380, 260].forEach((f, i) => this.play(f, 'sawtooth', 0.15, i * 0.08, 0.12));
      },
      correct() {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.play(f, 'sine', 0.16, i * 0.07, 0.18));
      },
      wrong() {
        this.play(240, 'sawtooth', 0.22, 0, 0.16);
        this.play(175, 'sawtooth', 0.32, 0.16, 0.16);
      }
    };

