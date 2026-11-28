// Studio-Grade Layered WebAudio Synthesizer & Music Sequencer for Candy Pop (Aenrox Studios)
const CandyAudio = (() => {
  let ctx = null;
  let master = null;
  let sfxBus = null;
  let musicBus = null;
  let noiseBuffer = null;

  let soundEnabled = localStorage.getItem('sugarloom_sound') !== '0';
  let musicEnabled = localStorage.getItem('sugarloom_music') !== '0';
  let musicTimer = null;
  let musicStep = 0;

  // Major pentatonic + bright Candy Kingdom combo scale
  const SCALE = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98];

  // Cheerful Candy Kingdom 32-step marimba melody (Hz, 0 = rest)
  const MELODY = [
    523.25, 0, 659.25, 783.99, 880.00, 0, 783.99, 659.25,
    587.33, 0, 698.46, 880.00, 783.99, 0, 659.25, 0,
    523.25, 659.25, 783.99, 1046.5, 987.77, 0, 880.00, 783.99,
    698.46, 659.25, 587.33, 659.25, 523.25, 0, 392.00, 0
  ];
  const BASS = [
    130.81, 0, 0, 0, 196.00, 0, 0, 0,
    146.83, 0, 0, 0, 196.00, 0, 0, 0,
    130.81, 0, 0, 0, 174.61, 0, 0, 0,
    196.00, 0, 146.83, 0, 130.81, 0, 0, 0
  ];

  function ensureCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();

      // Master dynamics compressor prevents clipping during huge Sugar Crush cascades
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 6;
      comp.attack.value = 0.004;
      comp.release.value = 0.18;

      master = ctx.createGain();
      master.gain.value = 0.9;
      comp.connect(master);
      master.connect(ctx.destination);

      // Subtle lush slap-back echo bus for sparkle
      const delay = ctx.createDelay();
      delay.delayTime.value = 0.13;
      const fb = ctx.createGain();
      fb.gain.value = 0.22;
      const wet = ctx.createGain();
      wet.gain.value = 0.18;
      delay.connect(fb);
      fb.connect(delay);
      delay.connect(wet);
      wet.connect(comp);

      sfxBus = ctx.createGain();
      sfxBus.gain.value = soundEnabled ? 1 : 0;
      sfxBus.connect(comp);
      sfxBus.connect(delay);

      musicBus = ctx.createGain();
      musicBus.gain.value = (soundEnabled && musicEnabled) ? 0.34 : 0;
      musicBus.connect(comp);
      musicBus.connect(delay);

      // Prebuild 0.5s white noise buffer for crunches & blasts
      const sr = ctx.sampleRate;
      noiseBuffer = ctx.createBuffer(1, Math.floor(sr * 0.5), sr);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function syncBusGains() {
    if (!ctx) return;
    if (sfxBus) sfxBus.gain.setTargetAtTime(soundEnabled ? 1 : 0, ctx.currentTime, 0.02);
    if (musicBus) musicBus.gain.setTargetAtTime((soundEnabled && musicEnabled) ? 0.34 : 0, ctx.currentTime, 0.05);
  }

  function tone(freq, dur, type = 'sine', vol = 0.14, delay = 0, slideTo = null, bus = 'sfx') {
    const c = ensureCtx();
    if (!c) return;
    if (bus === 'sfx' && !soundEnabled) return;
    if (bus === 'music' && (!soundEnabled || !musicEnabled)) return;
    try {
      const now = c.currentTime + delay;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + dur);
      }
      gain.gain.setValueAtTime(0.0008, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0006, now + dur);
      osc.connect(gain);
      gain.connect(bus === 'music' ? musicBus : sfxBus);
      osc.start(now);
      osc.stop(now + dur + 0.03);
    } catch (_) {}
  }

  function noiseBurst(dur, cutoff = 1200, vol = 0.18, delay = 0, filterType = 'lowpass') {
    const c = ensureCtx();
    if (!c || !soundEnabled || !noiseBuffer) return;
    try {
      const now = c.currentTime + delay;
      const src = c.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = c.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(cutoff, now);
      const gain = c.createGain();
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(sfxBus);
      src.start(now);
      src.stop(now + dur + 0.02);
    } catch (_) {}
  }

  function startMusic() {
    if (musicTimer) return;
    ensureCtx();
    syncBusGains();
    musicTimer = setInterval(() => {
      if (!ctx || ctx.state !== 'running' || !soundEnabled || !musicEnabled) return;
      const idx = musicStep % MELODY.length;
      const m = MELODY[idx];
      const b = BASS[idx];
      if (m > 0) {
        // Warm marimba lead + gentle octave shimmer
        tone(m, 0.20, 'triangle', 0.14, 0, null, 'music');
        tone(m * 2, 0.12, 'sine', 0.04, 0.01, null, 'music');
      }
      if (b > 0) {
        tone(b, 0.42, 'sine', 0.18, 0, null, 'music');
      }
      musicStep++;
    }, 170);
  }

  function stopMusic() {
    if (musicTimer) {
      clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  return {
    isEnabled() { return soundEnabled; },
    isMusicEnabled() { return musicEnabled; },
    setEnabled(v) {
      soundEnabled = !!v;
      localStorage.setItem('sugarloom_sound', soundEnabled ? '1' : '0');
      syncBusGains();
    },
    setMusicEnabled(v) {
      musicEnabled = !!v;
      localStorage.setItem('sugarloom_music', musicEnabled ? '1' : '0');
      syncBusGains();
      if (musicEnabled && soundEnabled) startMusic();
    },
    unlock() {
      ensureCtx();
      syncBusGains();
      if (soundEnabled && musicEnabled) startMusic();
    },
    pauseBg() {
      if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
    },
    resumeBg() {
      if (ctx && ctx.state === 'suspended' && soundEnabled) ctx.resume().catch(() => {});
    },
    click() {
      tone(740, 0.055, 'sine', 0.11, 0, 1080);
    },
    startup() {
      [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => {
        tone(f, 0.24, 'triangle', 0.14, i * 0.055);
        tone(f * 1.5, 0.16, 'sine', 0.05, i * 0.055 + 0.02);
      });
    },
    swap() {
      tone(340, 0.09, 'triangle', 0.12, 0, 620);
      noiseBurst(0.06, 2200, 0.05, 0, 'bandpass');
    },
    drop() {
      tone(240, 0.045, 'sine', 0.05, 0, 145);
    },
    invalid() {
      tone(205, 0.09, 'sawtooth', 0.08, 0, 140);
      tone(150, 0.12, 'sawtooth', 0.08, 0.08, 105);
    },
    match(combo = 1) {
      const idx = Math.min(SCALE.length - 1, Math.max(0, combo - 1));
      const base = SCALE[idx];
      tone(base, 0.18, 'sine', 0.16, 0, base * 1.18);
      tone(base * 1.25, 0.15, 'triangle', 0.09, 0.02);
      tone(base * 1.5, 0.14, 'sine', 0.07, 0.04);
      noiseBurst(0.05, 3400, 0.06, 0, 'highpass');
    },
    striped() {
      tone(580, 0.24, 'sawtooth', 0.10, 0, 1640);
      tone(1046, 0.22, 'sine', 0.13, 0.02, 520);
      noiseBurst(0.18, 2800, 0.14, 0, 'bandpass');
    },
    wrapped() {
      tone(140, 0.30, 'triangle', 0.26, 0, 44);
      tone(320, 0.22, 'square', 0.09, 0.02, 78);
      tone(680, 0.16, 'sine', 0.09, 0.04, 240);
      noiseBurst(0.28, 700, 0.26, 0, 'lowpass');
    },
    colorBomb() {
      [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((f, i) => {
        tone(f, 0.22, 'sine', 0.13, i * 0.038);
        tone(f * 2, 0.16, 'triangle', 0.05, i * 0.038 + 0.02);
      });
      noiseBurst(0.22, 4200, 0.10, 0, 'highpass');
    },
    jellyCrack() {
      tone(860, 0.09, 'triangle', 0.14, 0, 1320);
      noiseBurst(0.06, 3800, 0.11, 0, 'highpass');
    },
    chomp() {
      tone(160, 0.08, 'square', 0.10, 0, 90);
      noiseBurst(0.09, 950, 0.16, 0, 'bandpass');
    },
    hammer() {
      tone(180, 0.22, 'triangle', 0.24, 0, 55);
      noiseBurst(0.18, 1200, 0.24, 0, 'lowpass');
      tone(987, 0.14, 'sine', 0.10, 0.04, 620);
    },
    sugarCrush() {
      [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093.0].forEach((f, i) => {
        tone(f, 0.30, 'triangle', 0.15, i * 0.055);
      });
    },
    starDing(n = 1) {
      const f = [783.99, 1046.5, 1318.51][Math.min(2, Math.max(0, n - 1))];
      tone(f, 0.32, 'sine', 0.16, 0);
      tone(f * 1.5, 0.24, 'triangle', 0.08, 0.03);
    },
    win() {
      [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093.0].forEach((f, i) => {
        tone(f, 0.34, 'triangle', 0.16, i * 0.075);
        tone(f * 0.5, 0.30, 'sine', 0.08, i * 0.075);
      });
    },
    lose() {
      [392, 349.23, 311.13, 261.63].forEach((f, i) => {
        tone(f, 0.28, 'sine', 0.14, i * 0.14);
      });
    }
  };
})();
