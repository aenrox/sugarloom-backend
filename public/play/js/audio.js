// Sugarloom v3.0 Studio Audio Engine — Dual Native/HTML5 Calming BGM + Silky Acoustic SFX (Aenrox Studios)
const CandyAudio = (() => {
  let ctx = null;
  let master = null;
  let sfxBus = null;
  let noiseBuffer = null;

  let soundEnabled = localStorage.getItem('sugarloom_sound') !== '0';
  let musicEnabled = localStorage.getItem('sugarloom_music') !== '0';

  // Web HTMLAudio dual-deck crossfader for browser play
  let activeDeck = null;
  let currentTrack = '';
  let fadeInterval = null;

  // Warm Lydian/Major-9th crystal marimba scale for cascades (softer, sweeter tuning)
  const SCALE = [
    523.25, 587.33, 659.25, 783.99, 880.00,
    1046.50, 1174.66, 1318.51, 1567.98, 1760.00
  ];

  function trackForContext(scene = 'map', chapter = 1) {
    if (scene === 'title' || scene === 'map') return 'bgm_kingdom.mp3';
    if (chapter <= 6) return 'bgm_meadow.mp3';
    if (chapter <= 15) return 'bgm_frosting.mp3';
    return 'bgm_celestial.mp3';
  }

  function hasNativeMusicBridge() {
    return Boolean(window.CandyBridge && typeof window.CandyBridge.playMusicTrack === 'function');
  }

  function ensureCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();

      // Gentle mastering compressor + soft high-shelf warmth
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 24;
      comp.ratio.value = 4;
      comp.attack.value = 0.006;
      comp.release.value = 0.25;

      master = ctx.createGain();
      master.gain.value = 0.88;
      comp.connect(master);
      master.connect(ctx.destination);

      // Velvet damped stereo shimmer delay for crystal chimes & cascades
      const delay = ctx.createDelay();
      delay.delayTime.value = 0.16;
      const fb = ctx.createGain();
      fb.gain.value = 0.26;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2800;
      const wet = ctx.createGain();
      wet.gain.value = 0.22;

      delay.connect(lp);
      lp.connect(fb);
      fb.connect(delay);
      lp.connect(wet);
      wet.connect(comp);

      sfxBus = ctx.createGain();
      sfxBus.gain.value = soundEnabled ? 0.92 : 0;
      sfxBus.connect(comp);
      sfxBus.connect(delay);

      // Soft warm pink-filtered noise buffer for silky swishes & cocoa crumbles
      const sr = ctx.sampleRate;
      noiseBuffer = ctx.createBuffer(1, Math.floor(sr * 0.6), sr);
      const data = noiseBuffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < data.length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.08) * 1.4;
      }
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function syncBusGains() {
    if (ctx && sfxBus) {
      sfxBus.gain.setTargetAtTime(soundEnabled ? 0.92 : 0, ctx.currentTime, 0.03);
    }
    const shouldPlayMusic = soundEnabled && musicEnabled;
    if (hasNativeMusicBridge() && typeof window.CandyBridge.setMusicEnabled === 'function') {
      window.CandyBridge.setMusicEnabled(shouldPlayMusic);
    } else if (activeDeck) {
      if (!shouldPlayMusic) {
        activeDeck.pause();
      } else if (activeDeck.paused && currentTrack) {
        activeDeck.volume = 0.36;
        activeDeck.play().catch(() => {});
      }
    }
  }

  function playWebAudioTrack(trackFile) {
    if (!trackFile) return;
    if (currentTrack === trackFile && activeDeck) {
      if (soundEnabled && musicEnabled && activeDeck.paused) {
        activeDeck.volume = 0.36;
        activeDeck.play().catch(() => {});
      }
      return;
    }
    const oldDeck = activeDeck;
    currentTrack = trackFile;

    const nextDeck = new Audio(`audio/${trackFile}`);
    nextDeck.loop = true;
    nextDeck.preload = 'auto';
    nextDeck.volume = 0;
    activeDeck = nextDeck;

    if (soundEnabled && musicEnabled) {
      nextDeck.play().then(() => {
        if (fadeInterval) clearInterval(fadeInterval);
        let step = 0;
        const steps = 20;
        fadeInterval = setInterval(() => {
          step++;
          const t = Math.min(1, step / steps);
          if (activeDeck === nextDeck) nextDeck.volume = 0.38 * t;
          if (oldDeck) {
            try { oldDeck.volume = Math.max(0, 0.38 * (1 - t)); } catch (_) {}
          }
          if (step >= steps) {
            clearInterval(fadeInterval);
            fadeInterval = null;
            if (oldDeck) {
              try { oldDeck.pause(); oldDeck.src = ''; } catch (_) {}
            }
          }
        }, 55);
      }).catch(() => {
        // Fallback: keep activeDeck ready to play on next interaction
      });
    } else if (oldDeck) {
      try { oldDeck.pause(); oldDeck.src = ''; } catch (_) {}
    }
  }

  function startOrSwitchTrack(trackFile) {
    if (hasNativeMusicBridge()) {
      currentTrack = trackFile;
      window.CandyBridge.playMusicTrack(trackFile);
      if (typeof window.CandyBridge.setMusicEnabled === 'function') {
        window.CandyBridge.setMusicEnabled(soundEnabled && musicEnabled);
      }
    } else {
      playWebAudioTrack(trackFile);
    }
  }

  // Smooth warm tone helper (pure cosine-bell envelopes — zero click transients!)
  function tone(freq, dur, type = 'sine', vol = 0.12, delay = 0, slideTo = null) {
    const c = ensureCtx();
    if (!c || !soundEnabled) return;
    try {
      const now = c.currentTime + delay;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + dur);
      }
      gain.gain.setValueAtTime(0.0005, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.016);
      gain.gain.exponentialRampToValueAtTime(0.0004, now + dur);
      osc.connect(gain);
      gain.connect(sfxBus);
      osc.start(now);
      osc.stop(now + dur + 0.04);
    } catch (_) {}
  }

  // Soft marimba/celesta bell voice (warm 2-harmonic resonance)
  function softBell(freq, dur = 0.32, vol = 0.13, delay = 0) {
    tone(freq, dur, 'sine', vol, delay);
    tone(freq * 2, dur * 0.55, 'sine', vol * 0.24, delay);
  }

  function noiseBurst(dur, cutoff = 1200, vol = 0.14, delay = 0, filterType = 'lowpass') {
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
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(sfxBus);
      src.start(now);
      src.stop(now + dur + 0.03);
    } catch (_) {}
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
      if (musicEnabled && soundEnabled) {
        startOrSwitchTrack(currentTrack || 'bgm_kingdom.mp3');
      }
    },
    setSceneMusic(scene = 'map', chapter = 1) {
      const target = trackForContext(scene, chapter);
      startOrSwitchTrack(target);
    },
    unlock(scene = 'map', chapter = 1) {
      ensureCtx();
      syncBusGains();
      if (soundEnabled && musicEnabled) {
        startOrSwitchTrack(currentTrack || trackForContext(scene, chapter));
      }
    },
    pauseBg() {
      if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
      if (!hasNativeMusicBridge() && activeDeck && !activeDeck.paused) {
        try { activeDeck.pause(); } catch (_) {}
      }
    },
    resumeBg() {
      if (ctx && ctx.state === 'suspended' && soundEnabled) ctx.resume().catch(() => {});
      if (!hasNativeMusicBridge() && activeDeck && soundEnabled && musicEnabled) {
        activeDeck.play().catch(() => {});
      }
    },
    click() {
      softBell(698.46, 0.09, 0.08, 0);
    },
    startup() {
      [523.25, 659.25, 783.99, 987.77, 1318.51].forEach((f, i) => {
        softBell(f, 0.45, 0.10, i * 0.08);
      });
    },
    swap() {
      tone(330, 0.11, 'sine', 0.09, 0, 520);
      noiseBurst(0.08, 1600, 0.045, 0, 'bandpass');
    },
    drop() {
      tone(210, 0.06, 'sine', 0.045, 0, 140);
    },
    invalid() {
      // Gentle warm double wooden tap instead of harsh buzzer
      tone(240, 0.11, 'sine', 0.09, 0, 185);
      tone(195, 0.14, 'triangle', 0.07, 0.09, 150);
    },
    match(combo = 1) {
      const idx = Math.min(SCALE.length - 1, Math.max(0, combo - 1));
      const base = SCALE[idx];
      softBell(base, 0.34, 0.13, 0);
      tone(base * 1.25, 0.24, 'sine', 0.06, 0.03);
      tone(base * 1.5, 0.22, 'sine', 0.045, 0.055);
    },
    striped() {
      tone(440, 0.28, 'sine', 0.12, 0, 1175);
      softBell(1046.5, 0.28, 0.09, 0.03);
      noiseBurst(0.18, 2000, 0.09, 0, 'bandpass');
    },
    wrapped() {
      tone(150, 0.34, 'sine', 0.22, 0, 52);
      softBell(392, 0.28, 0.10, 0.02);
      noiseBurst(0.28, 650, 0.18, 0, 'lowpass');
    },
    colorBomb() {
      [523.25, 659.25, 783.99, 987.77, 1318.51, 1567.98].forEach((f, i) => {
        softBell(f, 0.42, 0.11, i * 0.045);
      });
      noiseBurst(0.24, 3000, 0.07, 0, 'highpass');
    },
    jellyCrack() {
      softBell(880, 0.14, 0.11, 0);
      noiseBurst(0.06, 2600, 0.07, 0, 'highpass');
    },
    chomp() {
      tone(165, 0.10, 'triangle', 0.10, 0, 95);
      noiseBurst(0.10, 750, 0.12, 0, 'lowpass');
    },
    hammer() {
      tone(175, 0.24, 'sine', 0.22, 0, 62);
      noiseBurst(0.16, 950, 0.16, 0, 'lowpass');
      softBell(784, 0.22, 0.09, 0.04);
    },
    sugarCrush() {
      [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093.0].forEach((f, i) => {
        softBell(f, 0.48, 0.12, i * 0.065);
      });
    },
    starDing(n = 1) {
      const f = [783.99, 1046.5, 1318.51][Math.min(2, Math.max(0, n - 1))];
      softBell(f, 0.48, 0.15, 0);
      tone(f * 1.5, 0.36, 'sine', 0.06, 0.04);
    },
    win() {
      [523.25, 659.25, 783.99, 987.77, 1318.51, 1567.98, 2093.0].forEach((f, i) => {
        softBell(f, 0.56, 0.13, i * 0.09);
      });
    },
    lose() {
      [392.0, 349.23, 329.63, 261.63].forEach((f, i) => {
        softBell(f, 0.44, 0.11, i * 0.18);
      });
    }
  };
})();
