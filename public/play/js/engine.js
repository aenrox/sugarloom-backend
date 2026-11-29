// Sugarloom v3.0 — 100% AAA 120fps-Ready Canvas Match-3 Engine (1,000 Verified Levels, Aenrox Studios)
const CandyGame = (() => {
  const ROWS = 8;
  const COLS = 8;

  const COLORS = [
    { name: 'Red',    main: '#F43F5E', dark: '#9F1239', light: '#FDA4AF', dot: '#FB7185' },
    { name: 'Orange', main: '#F97316', dark: '#9A3412', light: '#FDBA74', dot: '#FB923C' },
    { name: 'Yellow', main: '#EAB308', dark: '#854D0E', light: '#FEF08A', dot: '#FACC15' },
    { name: 'Green',  main: '#22C55E', dark: '#14532D', light: '#86EFAC', dot: '#4ADE80' },
    { name: 'Blue',   main: '#3B82F6', dark: '#1E3A8A', light: '#93C5FD', dot: '#60A5FA' },
    { name: 'Purple', main: '#A855F7', dark: '#581C87', light: '#D8B4FE', dot: '#C084FC' }
  ];

  const CHAPTER_META = [
    ['Sugar Meadow', 'Pastel Hills & Berry Streams'],
    ['Jelly Garden', 'Gummy Orchards & Dew Drops'],
    ['Caramel Corner', 'Toffee Rivers & Butterscotch Bluffs'],
    ['Berry Brook', 'Wild Raspberry & Blueberry Glades'],
    ['Lemon Drop Lane', 'Citrus Canopy & Sherbet Falls'],
    ['Frosting Peaks', 'Peppermint Glaciers & Aurora'],
    ['Minty Summit', 'Spearmint Crags & Cool Mist'],
    ['Bubblegum Bridge', 'Elastic Arches & Pink Horizons'],
    ['Toffee Terrace', 'Golden Stairways & Warm Breezes'],
    ['Fudge Falls', 'Cocoa Cascades & Velvet Pools'],
    ['Cocoa Citadel', 'Molten Caramel & Wafer Towers'],
    ['Licorice Loop', 'Dark Twists & Obsidian Bridges'],
    ['Wafer Woods', 'Crispy Canopies & Cookie Clearings'],
    ['Meringue Manor', 'Cloud Spires & Whipped Ramparts'],
    ['Nougat Nook', 'Chewy Caverns & Almond Arches'],
    ['Royal Sugar Throne', 'Crystal Palace of Confection'],
    ['Praline Peak', 'Hazelnut Heights & Cream Summits'],
    ['Macaron Market', 'Pastel Bazaars & Flavour Stalls'],
    ['Candyfloss Cliff', 'Spun Sugar Precipice & Sky Loom'],
    ['Honeycomb Hollow', 'Golden Hexagons & Nectar Rivers'],
    ['Sorbet Valley', 'Frozen Fruit Canyons & Ice Winds'],
    ['Truffle Trail', 'Velvet Paths & Dark Cocoa Groves'],
    ['Eclair Estate', 'Cream-filled Halls & Pastry Spires'],
    ['Gelato Glade', 'Scooped Meadows & Waffle Walls'],
    ['Celestial Sugarloom', 'The Final Weave of All Sweetness']
  ];

  const CHAPTERS = CHAPTER_META.map(([name, sub], idx) => ({
    id: idx + 1,
    title: `Realm ${idx + 1}: ${name}`,
    shortTitle: `${idx + 1}. ${name}`,
    sub,
    range: [idx * 40 + 1, (idx + 1) * 40],
    bg: `img/bg_chapter_${idx + 1}.jpg`
  }));

  function loadImg(src) {
    const img = new Image();
    img.src = src;
    return img;
  }

  // Preload 1024px HD 3D sprites & pre-baked VFX glow maps
  const SPRITES = COLORS.map((_, idx) => loadImg(`img/candy_${idx}.png`));
  const TEX = {
    colorBomb: loadImg('img/color_bomb.png'),
    chocolate: loadImg('img/chocolate.png'),
    jellyFrame: loadImg('img/jelly_frame.png'),
    licoriceCage: loadImg('img/licorice_cage.png'),
    fxGlow: loadImg('img/fx_glow.png'),
    fxGlint: loadImg('img/fx_glint.png')
  };

  const DEFAULT_SERVER_URL = 'https://sugarloom.aenrox.com';

  function getStore(key) {
    try {
      const v = localStorage.getItem(key);
      if (v !== null && v !== '') return v;
    } catch (_) {}
    try {
      if (window.CandyBridge && window.CandyBridge.loadState) {
        const nv = window.CandyBridge.loadState(key);
        if (nv) {
          try { localStorage.setItem(key, nv); } catch (_) {}
          return nv;
        }
      }
    } catch (_) {}
    return '';
  }

  function setStore(key, val) {
    try { localStorage.setItem(key, val); } catch (_) {}
    try {
      if (window.CandyBridge && window.CandyBridge.saveState) {
        window.CandyBridge.saveState(key, String(val));
      }
    } catch (_) {}
  }

  function delStore(key) {
    try { localStorage.removeItem(key); } catch (_) {}
    try {
      if (window.CandyBridge && window.CandyBridge.saveState) {
        window.CandyBridge.saveState(key, '');
      }
    } catch (_) {}
  }

  // Persistent Player Save State
  let save = loadSave();
  let viewedChapter = Math.min(CHAPTERS.length, Math.max(1, Math.ceil((save.unlocked || 1) / 40)));
  let vibeEnabled = getStore('sugarloom_vibe') !== '0';
  let authToken = getStore('sugarloom_auth_token') || '';
  let authUser = getStore('sugarloom_auth_user') || '';
  let inAppAdminKey = getStore('sugarloom_admin_key') || '';
  let modalPausedGame = false;

  // Canvas & Layout
  let canvas, ctx;
  let ambCanvas, ambCtx;
  let cellSize = 44;
  let boardPx = 352;
  let dpr = 1;
  let lastFrameMs = 0;

  // Ambient Stardust & Victory Confetti
  let ambDots = [];
  let confetti = [];

  // Active Level State
  let level = null;
  let mask = [];
  let jelly = [];
  let locks = [];
  let choco = [];
  let grid = [];
  let nextId = 1;

  let movesLeft = 20;
  let score = 0;
  let collected = {};
  let comboCount = 0;

  // Engine Loop State
  let busy = false;
  let paused = false;
  let gameEnded = false;
  let selectedCell = null;
  let dragStart = null;
  let dragOffset = { r: -1, c: -1, dx: 0, dy: 0 };
  let activeBooster = null;
  let lastHintTime = 0;
  let hintPair = null;
  let lastSwapCells = [];
  let shakeTime = 0;

  // Visual FX Lists
  let particles = [];
  let beams = [];
  let floatTexts = [];
  let lightning = [];
  let rings = [];
  let flashAlpha = 0;

  // ----------------- STORAGE -----------------
  function loadSave() {
    try {
      const raw = getStore('sugarloom_save_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          unlocked: parsed.unlocked || 1,
          stars: parsed.stars || {},
          bestScores: parsed.bestScores || {},
          boosters: {
            hammer: parsed.boosters?.hammer ?? 3,
            swap: parsed.boosters?.swap ?? 3,
            bomb: parsed.boosters?.bomb ?? 2
          },
          tokens: parsed.tokens ?? 100
        };
      }
    } catch (_) {}
    return {
      unlocked: 1,
      stars: {},
      bestScores: {},
      boosters: { hammer: 3, swap: 3, bomb: 2 },
      tokens: 100
    };
  }

  function getServerUrl() {
    return (localStorage.getItem('sugarloom_server_url') || DEFAULT_SERVER_URL).replace(/\/+$/, '');
  }

  function escHtml(s) {
    return String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function persistSave() {
    setStore('sugarloom_save_v1', JSON.stringify(save));
  }

  // ----------------- HAPTICS BRIDGE -----------------
  function vibe(type) {
    if (!vibeEnabled) return;
    if (window.CandyBridge) {
      if (type === 'tap' && window.CandyBridge.hapticTap) window.CandyBridge.hapticTap();
      else if (type === 'match' && window.CandyBridge.hapticMatch) window.CandyBridge.hapticMatch();
      else if (type === 'combo' && window.CandyBridge.hapticCombo) window.CandyBridge.hapticCombo();
      else if (type === 'win' && window.CandyBridge.hapticWin) window.CandyBridge.hapticWin();
    }
  }

  // ----------------- WORLD BACKDROP & AMBIENT CANVAS -----------------
  function setWorldBackdrop(chapterNum) {
    const clamped = Math.min(CHAPTERS.length, Math.max(1, chapterNum || 1));
    const ch = CHAPTERS[clamped - 1] || CHAPTERS[0];
    const el = document.getElementById('worldBackdrop');
    if (el) el.style.backgroundImage = `url("${ch.bg}")`;
  }

  function initAmbient() {
    ambCanvas = document.getElementById('ambientCanvas');
    ambCtx = ambCanvas ? ambCanvas.getContext('2d') : null;
    resizeAmbient();

    ambDots = [];
    for (let i = 0; i < 42; i++) {
      ambDots.push({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        r: 1.8 + Math.random() * 4.0,
        vy: -0.20 - Math.random() * 0.42,
        vx: (Math.random() - 0.5) * 0.22,
        phase: Math.random() * Math.PI * 2,
        gold: i % 3 === 0
      });
    }
  }

  function resizeAmbient() {
    if (!ambCanvas) return;
    const adpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, window.innerWidth || 360);
    const h = Math.max(1, window.innerHeight || 640);
    ambCanvas.width = w * adpr;
    ambCanvas.height = h * adpr;
    if (ambCtx) ambCtx.setTransform(adpr, 0, 0, adpr, 0, 0);
  }

  function fireConfetti(amount = 110) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const palette = ['#FDE047', '#F43F5E', '#38BDF8', '#4ADE80', '#E879F9', '#FB923C', '#FFFFFF'];
    for (let i = 0; i < amount; i++) {
      const fromLeft = i % 2 === 0;
      confetti.push({
        x: fromLeft ? w * 0.14 : w * 0.86,
        y: h * 0.52,
        vx: (fromLeft ? 1 : -1) * (2.2 + Math.random() * 6.5) + (Math.random() - 0.5) * 4,
        vy: -7.5 - Math.random() * 9.5,
        w: 6 + Math.random() * 6,
        h: 4 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.28,
        color: palette[i % palette.length],
        life: 1
      });
    }
  }

  function updateAndDrawAmbient(now, fdt = 1) {
    if (!ambCtx) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    ambCtx.clearRect(0, 0, w, h);

    // Floating Luminous Kingdom Stardust
    for (const d of ambDots) {
      d.y += d.vy * fdt;
      d.x += (d.vx + Math.sin(now * 0.0012 + d.phase) * 0.18) * fdt;
      if (d.y < -14) { d.y = h + 14; d.x = Math.random() * w; }
      if (d.x < -14) d.x = w + 14;
      if (d.x > w + 14) d.x = -14;

      const alpha = 0.24 + 0.28 * Math.sin(now * 0.0026 + d.phase);
      if (TEX.fxGlow.complete && TEX.fxGlow.naturalWidth > 0 && d.r > 3.2) {
        ambCtx.save();
        ambCtx.globalAlpha = Math.max(0.05, alpha * 0.65);
        ambCtx.globalCompositeOperation = 'lighter';
        const s = d.r * 5.2;
        ambCtx.drawImage(TEX.fxGlow, d.x - s / 2, d.y - s / 2, s, s);
        ambCtx.restore();
      }
      ambCtx.fillStyle = d.gold ? `rgba(253, 224, 71, ${alpha})` : `rgba(251, 207, 232, ${alpha * 0.9})`;
      ambCtx.beginPath();
      ambCtx.arc(d.x, d.y, d.r * 0.72, 0, Math.PI * 2);
      ambCtx.fill();
    }

    // Celebration Confetti
    for (let i = confetti.length - 1; i >= 0; i--) {
      const c = confetti[i];
      c.x += c.vx * fdt;
      c.y += c.vy * fdt;
      c.vy += 0.24 * fdt;
      c.vx *= Math.pow(0.99, fdt);
      c.rot += c.vRot * fdt;
      c.life -= 0.009 * fdt;
      if (c.life <= 0 || c.y > h + 30) {
        confetti.splice(i, 1);
        continue;
      }
      ambCtx.save();
      ambCtx.globalAlpha = Math.min(1, c.life * 1.4);
      ambCtx.translate(c.x, c.y);
      ambCtx.rotate(c.rot);
      ambCtx.fillStyle = c.color;
      ambCtx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
      ambCtx.restore();
    }
  }

  // ----------------- INITIALIZATION -----------------
  function init() {
    canvas = document.getElementById('gameCanvas');
    ctx = canvas.getContext('2d');

    initAmbient();
    bindInput();
    window.addEventListener('resize', () => {
      resizeCanvas();
      resizeAmbient();
    });

    viewedChapter = Math.min(CHAPTERS.length, Math.max(1, Math.ceil((save.unlocked || 1) / 40)));
    setWorldBackdrop(viewedChapter);
    renderMap();
    updateAudioButtons();
    refreshAccountUI();
    if (authToken) syncWithCloud(false);
    lastFrameMs = performance.now();
    requestAnimationFrame(loop);
  }

  function resizeCanvas() {
    if (!canvas) return;
    const stage = document.querySelector('.board-stage');
    if (!stage || stage.clientWidth === 0) return;

    const maxW = stage.clientWidth - 20;
    const maxH = stage.clientHeight - 24;
    const target = Math.max(240, Math.min(maxW, maxH, 500));
    cellSize = Math.floor(target / COLS);
    boardPx = cellSize * COLS;

    dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.style.width = `${boardPx}px`;
    canvas.style.height = `${boardPx}px`;
    canvas.width = boardPx * dpr;
    canvas.height = boardPx * dpr;
  }

  // ----------------- 25-REALM WINDING SAGA MAP UI -----------------
  function selectChapter(chId) {
    CandyAudio.click();
    viewedChapter = Math.min(CHAPTERS.length, Math.max(1, chId));
    setWorldBackdrop(viewedChapter);
    renderMap(false);
  }

  function renderMap(scrollActiveTab = true) {
    const totalStars = Object.values(save.stars).reduce((a, b) => a + b, 0);
    document.getElementById('mapTotalStars').textContent = totalStars;
    const tokEl = document.getElementById('mapTotalTokens');
    if (tokEl) tokEl.textContent = save.tokens ?? 100;
    document.getElementById('mapProgressLabel').textContent = `${save.unlocked} / ${CANDY_LEVELS.length} Unlocked`;

    const nextLvl = CANDY_LEVELS[Math.min(save.unlocked - 1, CANDY_LEVELS.length - 1)];
    document.getElementById('nextChapterTag').textContent = `REALM ${nextLvl.chapter} \u2022 NEXT STAGE`;
    document.getElementById('nextLevelTitle').textContent = nextLvl.name;
    document.getElementById('nextLevelDesc').textContent = describeGoal(nextLvl);

    document.getElementById('invHammer').textContent = save.boosters.hammer;
    document.getElementById('invSwap').textContent = save.boosters.swap;
    document.getElementById('invBomb').textContent = save.boosters.bomb;

    // 1. Render 25-Chapter Horizontal Tabs Strip
    const tabsEl = document.getElementById('chapterTabsBar');
    if (tabsEl) {
      tabsEl.innerHTML = CHAPTERS.map(ch => {
        const isUnlocked = ch.range[0] <= save.unlocked;
        const isActive = ch.id === viewedChapter;
        return `
          <button class="ch-tab ${isActive ? 'active' : ''} ${!isUnlocked ? 'locked' : ''}"
                  id="chTab_${ch.id}"
                  onclick="CandyGame.selectChapter(${ch.id})">
            ${!isUnlocked ? '🔒 ' : ''}R${ch.id} (${ch.range[0]}-${ch.range[1]})
          </button>
        `;
      }).join('');
      if (scrollActiveTab) {
        requestAnimationFrame(() => {
          const activeBtn = document.getElementById(`chTab_${viewedChapter}`);
          if (activeBtn) activeBtn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
        });
      }
    }

    // 2. Render Active Chapter's 40 Stages with Golden Curved SVG Road
    const ch = CHAPTERS[viewedChapter - 1] || CHAPTERS[0];
    const chLevels = CANDY_LEVELS.filter(l => l.id >= ch.range[0] && l.id <= ch.range[1]);
    const X_PATTERN = [18, 42, 68, 80, 66, 38, 16, 36, 64, 78];

    // Precompute SVG road coordinates (0..100 horizontal % space, 90px per row step)
    const rowStep = 90; // 76px row + 14px gap
    const svgH = Math.max(100, chLevels.length * rowStep + 20);
    let pathD = '';
    const pts = chLevels.map((_, idx) => ({
      x: X_PATTERN[idx % X_PATTERN.length],
      y: 48 + idx * rowStep
    }));
    if (pts.length > 1) {
      pathD = `M ${pts[0].x} ${pts[0].y}`;
      for (let i = 1; i < pts.length; i++) {
        const prev = pts[i - 1];
        const cur = pts[i];
        const midY = (prev.y + cur.y) / 2;
        pathD += ` C ${prev.x} ${midY}, ${cur.x} ${midY}, ${cur.x} ${cur.y}`;
      }
    }

    const rowsHtml = chLevels.map((l, idx) => {
      const unlocked = l.id <= save.unlocked;
      const isCurrent = l.id === save.unlocked;
      const st = save.stars[l.id] || 0;
      const starStr = unlocked ? '★'.repeat(st) + '☆'.repeat(3 - st) : '🔒';
      const modeTag = l.mode === 'jelly' ? 'Jelly' : l.mode === 'collect' ? 'Order' : 'Score';
      const leftPct = X_PATTERN[idx % X_PATTERN.length];
      const captionOnLeft = leftPct > 50;

      return `
        <div class="saga-row" ${isCurrent ? 'id="currentSagaNode"' : ''}>
          <div class="saga-node ${unlocked ? (isCurrent ? 'current' : '') : 'locked'}"
               style="margin-left: calc(${leftPct}% - 38px);"
               onclick="${unlocked ? `CandyGame.startLevel(${l.id})` : ''}">
            ${isCurrent ? '<div class="saga-crown">👑</div>' : ''}
            <div class="level-num">${l.id}</div>
            <div class="level-mode-tag">${modeTag}</div>
            <div class="level-stars">${starStr}</div>
          </div>
          <div class="saga-stage-caption" style="${captionOnLeft ? `right: calc(${100 - leftPct}% + 48px);` : `left: calc(${leftPct}% + 48px);`}">
            ${escHtml(l.shortName)}
          </div>
        </div>
      `;
    }).join('');

    const gridEl = document.getElementById('levelGrid');
    gridEl.innerHTML = `
      <div class="saga-chapter-card" style="background-image: url('${ch.bg}');">
        <div class="saga-chapter-scrim">
          <div>
            <div class="saga-ch-title">${ch.title}</div>
            <div class="saga-ch-sub">${ch.sub}</div>
          </div>
          <span class="saga-ch-badge">${ch.range[0]}&ndash;${ch.range[1]}</span>
        </div>
      </div>
      <div class="saga-path">
        <svg class="saga-path-svg" viewBox="0 0 100 ${svgH}" preserveAspectRatio="none" aria-hidden="true">
          <path d="${pathD}" fill="none" stroke="rgba(255, 255, 255, 0.16)" stroke-width="2.8" stroke-linecap="round"/>
          <path d="${pathD}" fill="none" stroke="rgba(253, 224, 71, 0.52)" stroke-width="1.4" stroke-dasharray="3.2 2.4" stroke-linecap="round"/>
        </svg>
        ${rowsHtml}
      </div>
    `;
  }

  function describeGoal(l) {
    if (l.mode === 'jelly') return `Clear all frosted jelly tiles in ${l.moves} moves!`;
    if (l.mode === 'collect') return `Collect target colored gems in ${l.moves} moves!`;
    return `Score ${l.targetScore.toLocaleString()} points in ${l.moves} moves!`;
  }

  // ----------------- START LEVEL -----------------
  function playNextLevel() {
    startLevel(Math.min(save.unlocked, CANDY_LEVELS.length));
  }

  function playDailyChallenge() {
    CandyAudio.unlock('game', 25);
    CandyAudio.click();
    launchLevelObject(buildDailyChallengeLevel());
  }

  function startLevel(id) {
    const found = CANDY_LEVELS.find(l => l.id === id);
    if (!found) return;
    CandyAudio.unlock('game', found.chapter || 1);
    CandyAudio.click();
    launchLevelObject(found);
  }

  function launchLevelObject(lvl) {
    level = lvl;
    mask = lvl.mask.map(r => [...r]);
    jelly = lvl.jelly.map(r => [...r]);
    locks = lvl.locks.map(r => [...r]);
    choco = lvl.choco.map(r => [...r]);

    movesLeft = lvl.moves;
    score = 0;
    comboCount = 0;
    collected = {};
    if (lvl.collectTargets) {
      Object.keys(lvl.collectTargets).forEach(k => { collected[k] = 0; });
    }

    busy = false;
    paused = false;
    gameEnded = false;
    selectedCell = null;
    dragStart = null;
    dragOffset = { r: -1, c: -1, dx: 0, dy: 0 };
    activeBooster = null;
    hintPair = null;
    particles = [];
    beams = [];
    floatTexts = [];
    lightning = [];
    rings = [];
    flashAlpha = 0;

    setWorldBackdrop(lvl.chapter || 1);
    CandyAudio.setSceneMusic('game', lvl.chapter || 1);
    hideAllModals();
    document.getElementById('screen-title').classList.remove('active');
    document.getElementById('screen-map').classList.remove('active');
    document.getElementById('screen-game').classList.add('active');
    document.getElementById('hudLevelLabel').textContent = lvl.isDaily ? 'ROYAL DAILY' : `LEVEL ${lvl.id}`;

    resizeCanvas();
    initBoard();
    updateHUD();
    updateBoosterUI();
    lastHintTime = performance.now();
    requestAnimationFrame(() => { resizeCanvas(); syncTargets(true); });
  }

  function createCandy(r, c, color, special = null, startRowOffset = 0) {
    const startY = (r + startRowOffset) * cellSize + cellSize / 2;
    const targetY = r * cellSize + cellSize / 2;
    return {
      id: nextId++,
      color,
      special,
      x: c * cellSize + cellSize / 2,
      y: startY,
      targetX: c * cellSize + cellSize / 2,
      targetY,
      scaleX: 1,
      scaleY: 1,
      vScaleX: 0,
      vScaleY: 0,
      falling: Math.abs(targetY - startY) > 6,
      gleam: 0
    };
  }

  function initBoard() {
    grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (!mask[r][c] || choco[r][c]) continue;
        let color;
        let tries = 0;
        do {
          color = Math.floor(Math.random() * level.colors);
          tries++;
        } while (
          tries < 30 && (
            (c >= 2 && grid[r][c - 1]?.color === color && grid[r][c - 2]?.color === color) ||
            (r >= 2 && grid[r - 1][c]?.color === color && grid[r - 2][c]?.color === color)
          )
        );
        grid[r][c] = createCandy(r, c, color, null, -(ROWS - r) * 0.45 - 1.2);
      }
    }
    if (!findValidMove()) {
      shuffleBoard(true);
    }
  }

  // ----------------- INPUT HANDLING (SWIPE + TAP + TOUCH-FOLLOW) -----------------
  function getCellFromEvent(e) {
    const rect = canvas.getBoundingClientRect();
    const touch = e.touches ? e.touches[0] : (e.changedTouches ? e.changedTouches[0] : e);
    const x = touch.clientX - rect.left;
    const y = touch.clientY - rect.top;
    const c = Math.floor(x / cellSize);
    const r = Math.floor(y / cellSize);
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return null;
    return { r, c, x, y };
  }

  function bindInput() {
    const startHandler = (e) => {
      if (paused || gameEnded || busy) return;
      CandyAudio.unlock('game', level?.chapter || 1);
      const pt = getCellFromEvent(e);
      if (!pt || !mask[pt.r][pt.c]) return;

      lastHintTime = performance.now();
      hintPair = null;

      if (activeBooster === 'hammer' || activeBooster === 'bomb') {
        applySingleTileBooster(pt.r, pt.c);
        return;
      }

      if (choco[pt.r][pt.c] || !grid[pt.r][pt.c]) return;
      if (locks[pt.r][pt.c]) {
        vibe('tap');
        addFloatText(pt.c * cellSize + cellSize / 2, pt.r * cellSize + cellSize / 2, 'LOCKED!', '#FDA4AF');
        CandyAudio.invalid();
        return;
      }

      dragStart = pt;
      dragOffset = { r: pt.r, c: pt.c, dx: 0, dy: 0 };
      vibe('tap');
      CandyAudio.click();

      if (selectedCell) {
        const dr = Math.abs(selectedCell.r - pt.r);
        const dc = Math.abs(selectedCell.c - pt.c);
        if (dr + dc === 1 && !locks[pt.r][pt.c] && !choco[pt.r][pt.c]) {
          const from = selectedCell;
          selectedCell = null;
          dragStart = null;
          dragOffset = { r: -1, c: -1, dx: 0, dy: 0 };
          attemptSwap(from.r, from.c, pt.r, pt.c);
          return;
        }
      }
      selectedCell = { r: pt.r, c: pt.c };
      if (grid[pt.r][pt.c]) {
        grid[pt.r][pt.c].scaleX = 1.18;
        grid[pt.r][pt.c].scaleY = 1.18;
      }
    };

    const moveHandler = (e) => {
      if (!dragStart || busy || paused || gameEnded) return;
      const rect = canvas.getBoundingClientRect();
      const touch = e.touches ? e.touches[0] : e;
      const x = touch.clientX - rect.left;
      const y = touch.clientY - rect.top;
      const dx = x - dragStart.x;
      const dy = y - dragStart.y;
      const thresh = cellSize * 0.30;

      // Tactile thumb follow nudge before threshold triggers swap
      const maxPull = cellSize * 0.24;
      if (Math.abs(dx) >= Math.abs(dy)) {
        dragOffset = { r: dragStart.r, c: dragStart.c, dx: Math.max(-maxPull, Math.min(maxPull, dx)), dy: 0 };
      } else {
        dragOffset = { r: dragStart.r, c: dragStart.c, dx: 0, dy: Math.max(-maxPull, Math.min(maxPull, dy)) };
      }

      if (Math.abs(dx) > thresh || Math.abs(dy) > thresh) {
        let nr = dragStart.r;
        let nc = dragStart.c;
        if (Math.abs(dx) > Math.abs(dy)) nc += dx > 0 ? 1 : -1;
        else nr += dy > 0 ? 1 : -1;

        const sr = dragStart.r;
        const sc = dragStart.c;
        dragStart = null;
        dragOffset = { r: -1, c: -1, dx: 0, dy: 0 };
        selectedCell = null;

        if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && mask[nr][nc] && !choco[nr][nc] && !locks[nr][nc] && grid[nr][nc]) {
          attemptSwap(sr, sc, nr, nc);
        } else {
          CandyAudio.invalid();
        }
      }
    };

    const endHandler = () => {
      dragStart = null;
      dragOffset = { r: -1, c: -1, dx: 0, dy: 0 };
    };

    canvas.addEventListener('touchstart', (e) => { e.preventDefault(); startHandler(e); }, { passive: false });
    canvas.addEventListener('touchmove', (e) => { e.preventDefault(); moveHandler(e); }, { passive: false });
    canvas.addEventListener('touchend', endHandler);

    canvas.addEventListener('mousedown', startHandler);
    canvas.addEventListener('mousemove', moveHandler);
    window.addEventListener('mouseup', endHandler);
  }

  // ----------------- SWAP & COMBO LOGIC -----------------
  function sleep(ms) {
    return new Promise(res => setTimeout(res, ms));
  }

  function syncTargets(snap = false) {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const item = grid[r][c];
        if (item) {
          const tx = c * cellSize + cellSize / 2;
          const ty = r * cellSize + cellSize / 2;
          if (Math.abs(ty - item.y) > 8) item.falling = true;
          item.targetX = tx;
          item.targetY = ty;
          if (snap) {
            item.x = tx;
            item.y = ty;
            item.falling = false;
          }
        }
      }
    }
  }

  async function attemptSwap(r1, c1, r2, c2) {
    if (busy) return;
    busy = true;
    selectedCell = null;

    const a = grid[r1][c1];
    const b = grid[r2][c2];
    if (!a || !b) { busy = false; return; }

    grid[r1][c1] = b;
    grid[r2][c2] = a;
    a.scaleX = 1.16; a.scaleY = 1.16;
    b.scaleX = 0.90; b.scaleY = 0.90;
    syncTargets();
    CandyAudio.swap();
    await sleep(165);

    if (activeBooster === 'swap') {
      save.boosters.swap = Math.max(0, save.boosters.swap - 1);
      persistSave();
      if (authToken) syncWithCloud(false);
      activeBooster = null;
      updateBoosterUI();

      if (isSpecialPair(a, b) || a.special === 'color_bomb' || b.special === 'color_bomb') {
        await triggerSpecialCombo(r1, c1, r2, c2);
        await resolveCascadeLoop();
        afterTurnCheck();
        busy = false;
        return;
      }
      const matches = findMatches();
      if (matches.clusters.length > 0) {
        comboCount = 0;
        lastSwapCells = [{ r: r1, c: c1 }, { r: r2, c: c2 }];
        await clearMatchClusters(matches);
        await applyGravityAndFill();
        await resolveCascadeLoop();
      }
      afterTurnCheck();
      busy = false;
      return;
    }

    if (isSpecialPair(a, b) || a.special === 'color_bomb' || b.special === 'color_bomb') {
      movesLeft = Math.max(0, movesLeft - 1);
      comboCount = 1;
      updateHUD();
      await triggerSpecialCombo(r1, c1, r2, c2);
      await applyGravityAndFill();
      await resolveCascadeLoop();
      afterTurnCheck();
      busy = false;
      return;
    }

    lastSwapCells = [{ r: r1, c: c1 }, { r: r2, c: c2 }];
    const matches = findMatches();
    if (matches.clusters.length === 0) {
      grid[r1][c1] = a;
      grid[r2][c2] = b;
      syncTargets();
      CandyAudio.invalid();
      await sleep(160);
      busy = false;
      return;
    }

    movesLeft = Math.max(0, movesLeft - 1);
    comboCount = 0;
    updateHUD();

    await clearMatchClusters(matches);
    await applyGravityAndFill();
    await resolveCascadeLoop();
    afterTurnCheck();
    busy = false;
  }

  function isSpecialPair(a, b) {
    return a.special && b.special;
  }

  // ----------------- MATCH FINDING (SUPPORTS T / L / 4 / 5) -----------------
  function findMatches() {
    const horiz = [];
    const vert = [];

    for (let r = 0; r < ROWS; r++) {
      let c = 0;
      while (c < COLS) {
        const cur = grid[r][c];
        if (!cur || cur.color < 0) { c++; continue; }
        let end = c + 1;
        while (end < COLS && grid[r][end] && grid[r][end].color === cur.color) end++;
        if (end - c >= 3) {
          const cells = [];
          for (let k = c; k < end; k++) cells.push({ r, c: k });
          horiz.push({ color: cur.color, len: end - c, dir: 'h', cells });
        }
        c = end;
      }
    }

    for (let c = 0; c < COLS; c++) {
      let r = 0;
      while (r < ROWS) {
        const cur = grid[r][c];
        if (!cur || cur.color < 0) { r++; continue; }
        let end = r + 1;
        while (end < ROWS && grid[end][c] && grid[end][c].color === cur.color) end++;
        if (end - r >= 3) {
          const cells = [];
          for (let k = r; k < end; k++) cells.push({ r: k, c });
          vert.push({ color: cur.color, len: end - r, dir: 'v', cells });
        }
        r = end;
      }
    }

    const allRuns = [...horiz, ...vert];
    const used = new Array(allRuns.length).fill(false);
    const clusters = [];

    for (let i = 0; i < allRuns.length; i++) {
      if (used[i]) continue;
      const queue = [allRuns[i]];
      used[i] = true;
      const mergedRuns = [];
      const cellMap = new Map();

      while (queue.length) {
        const run = queue.shift();
        mergedRuns.push(run);
        for (const p of run.cells) cellMap.set(`${p.r},${p.c}`, p);
        for (let j = 0; j < allRuns.length; j++) {
          if (used[j] || allRuns[j].color !== run.color) continue;
          if (allRuns[j].cells.some(p => cellMap.has(`${p.r},${p.c}`))) {
            used[j] = true;
            queue.push(allRuns[j]);
          }
        }
      }

      const maxLen = Math.max(...mergedRuns.map(x => x.len));
      const hasH = mergedRuns.some(x => x.dir === 'h');
      const hasV = mergedRuns.some(x => x.dir === 'v');

      let spawnSpecial = null;
      if (maxLen >= 5) spawnSpecial = 'color_bomb';
      else if (hasH && hasV) spawnSpecial = 'wrapped';
      else if (maxLen === 4) spawnSpecial = mergedRuns[0].dir === 'h' ? 'striped_v' : 'striped_h';

      clusters.push({
        color: mergedRuns[0].color,
        cells: Array.from(cellMap.values()),
        spawnSpecial
      });
    }

    return { clusters };
  }

  // ----------------- CLEARING & BLAST QUEUES -----------------
  async function clearMatchClusters(matches) {
    comboCount++;
    CandyAudio.match(comboCount);
    vibe(comboCount >= 3 ? 'combo' : 'match');

    const toClear = new Set();
    const spawns = [];
    const adjacentHits = new Set();

    for (const cl of matches.clusters) {
      let spawnPos = null;
      if (cl.spawnSpecial) {
        spawnPos = cl.cells.find(p => lastSwapCells.some(s => s.r === p.r && s.c === p.c))
          || cl.cells[Math.floor(cl.cells.length / 2)];
        spawns.push({ r: spawnPos.r, c: spawnPos.c, color: cl.color, special: cl.spawnSpecial });
      }

      for (const p of cl.cells) {
        if (locks[p.r][p.c] > 0) {
          locks[p.r][p.c] = 0;
          spawnParticles(p.r, p.c, '#CBD5E1', 14);
          score += 60;
          continue;
        }
        toClear.add(`${p.r},${p.c}`);

        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dr, dc]) => {
          const ar = p.r + dr, ac = p.c + dc;
          if (ar >= 0 && ar < ROWS && ac >= 0 && ac < COLS && choco[ar][ac] > 0) {
            adjacentHits.add(`${ar},${ac}`);
          }
        });
      }
    }

    if (adjacentHits.size > 0) {
      CandyAudio.chomp();
      adjacentHits.forEach(key => {
        const [r, c] = key.split(',').map(Number);
        choco[r][c] = 0;
        spawnParticles(r, c, '#78350F', 18);
        score += 120;
      });
    }

    await detonateSet(toClear, spawns, comboCount);
  }

  async function detonateSet(initialKeys, spawns = [], comboMult = 1) {
    const processed = new Set();
    const queue = Array.from(initialKeys);
    const spawnKeys = new Set(spawns.map(s => `${s.r},${s.c}`));
    let clearedNow = 0;

    while (queue.length > 0) {
      const key = queue.shift();
      if (processed.has(key)) continue;
      processed.add(key);

      const [r, c] = key.split(',').map(Number);
      if (r < 0 || r >= ROWS || c < 0 || c >= COLS || !mask[r][c]) continue;

      if (choco[r][c] > 0) {
        choco[r][c] = 0;
        CandyAudio.chomp();
        spawnParticles(r, c, '#78350F', 14);
        score += 100;
        continue;
      }

      if (locks[r][c] > 0) {
        locks[r][c] = 0;
        CandyAudio.jellyCrack();
        spawnParticles(r, c, '#CBD5E1', 12);
        score += 60;
        continue;
      }

      if (jelly[r][c] > 0) {
        jelly[r][c]--;
        CandyAudio.jellyCrack();
        spawnParticles(r, c, jelly[r][c] === 1 ? '#38BDF8' : '#F472B6', 12);
        score += 100;
      }

      const item = grid[r][c];
      if (!item) continue;

      if (!spawnKeys.has(key) && item.special) {
        if (item.special === 'striped_h') {
          CandyAudio.striped();
          beams.push({ type: 'h', r, life: 1, color: COLORS[item.color]?.light || '#FEF08A' });
          shakeTime = Math.max(shakeTime, 7);
          for (let cc = 0; cc < COLS; cc++) queue.push(`${r},${cc}`);
        } else if (item.special === 'striped_v') {
          CandyAudio.striped();
          beams.push({ type: 'v', c, life: 1, color: COLORS[item.color]?.light || '#FEF08A' });
          shakeTime = Math.max(shakeTime, 7);
          for (let rr = 0; rr < ROWS; rr++) queue.push(`${rr},${c}`);
        } else if (item.special === 'wrapped') {
          CandyAudio.wrapped();
          shakeTime = Math.max(shakeTime, 12);
          flashAlpha = Math.max(flashAlpha, 0.24);
          spawnParticles(r, c, COLORS[item.color]?.main || '#FDE047', 28, 1.55);
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) queue.push(`${r + dr},${c + dc}`);
          }
        } else if (item.special === 'color_bomb') {
          CandyAudio.colorBomb();
          flashAlpha = Math.max(flashAlpha, 0.28);
          const randColor = Math.floor(Math.random() * level.colors);
          for (let rr = 0; rr < ROWS; rr++) {
            for (let cc = 0; cc < COLS; cc++) {
              if (grid[rr][cc]?.color === randColor) {
                lightning.push({ r1: r, c1: c, r2: rr, c2: cc, life: 1, color: COLORS[randColor].main });
                queue.push(`${rr},${cc}`);
              }
            }
          }
        }
      }

      if (item.color >= 0 && collected[item.color] !== undefined) {
        collected[item.color]++;
      }

      const colInfo = COLORS[item.color] || { main: '#FDE047' };
      spawnParticles(r, c, colInfo.main, 12);
      grid[r][c] = null;
      clearedNow++;
    }

    for (const sp of spawns) {
      const spColor = sp.special === 'color_bomb' ? -1 : sp.color;
      grid[sp.r][sp.c] = createCandy(sp.r, sp.c, spColor, sp.special, 0);
      grid[sp.r][sp.c].scaleX = 1.50;
      grid[sp.r][sp.c].scaleY = 1.50;
      spawnParticles(sp.r, sp.c, '#FEF08A', 18, 1.35);
    }

    const pts = clearedNow * 40 * Math.max(1, comboMult);
    score += pts;

    if (comboMult >= 2) {
      const praises = ['', '', 'SWEET!', 'TASTY!', 'DELICIOUS!', 'DIVINE!', 'SUGAR CRUSH!', 'UNSTOPPABLE!'];
      const label = praises[Math.min(praises.length - 1, comboMult)] || 'CELESTIAL!';
      addFloatText(boardPx / 2, boardPx * 0.44, `${label} +${pts}`, '#FDE047', 1.2);
    }

    updateHUD();
    await sleep(165);
  }

  async function triggerSpecialCombo(r1, c1, r2, c2) {
    const a = grid[r1][c1];
    const b = grid[r2][c2];
    if (!a || !b) return;

    const toHit = new Set();

    if (a.special === 'color_bomb' && b.special === 'color_bomb') {
      CandyAudio.colorBomb();
      CandyAudio.wrapped();
      shakeTime = 18;
      flashAlpha = 0.55;
      addFloatText(boardPx / 2, boardPx / 2, 'SUPERNOVA!', '#FDE047', 1.35);
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (mask[r][c]) toHit.add(`${r},${c}`);
      await detonateSet(toHit, [], 4);
      return;
    }

    if (a.special === 'color_bomb' || b.special === 'color_bomb') {
      const bombPos = a.special === 'color_bomb' ? { r: r1, c: c1 } : { r: r2, c: c2 };
      const other = a.special === 'color_bomb' ? b : a;
      const targetColor = other.color;

      CandyAudio.colorBomb();
      shakeTime = 14;
      flashAlpha = 0.30;
      grid[bombPos.r][bombPos.c] = null;

      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const cell = grid[r][c];
          if (cell && cell.color === targetColor) {
            lightning.push({ r1: bombPos.r, c1: bombPos.c, r2: r, c2: c, life: 1, color: COLORS[targetColor]?.main || '#FFF' });
            if (other.special === 'striped_h' || other.special === 'striped_v') {
              cell.special = Math.random() < 0.5 ? 'striped_h' : 'striped_v';
            } else if (other.special === 'wrapped') {
              cell.special = 'wrapped';
            }
            toHit.add(`${r},${c}`);
          }
        }
      }
      await sleep(160);
      await detonateSet(toHit, [], 3);
      return;
    }

    if (a.special === 'wrapped' && b.special === 'wrapped') {
      CandyAudio.wrapped();
      shakeTime = 16;
      flashAlpha = 0.40;
      addFloatText(c2 * cellSize + cellSize / 2, r2 * cellSize + cellSize / 2, 'MEGA BOOM!', '#FB923C', 1.25);
      for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) toHit.add(`${r2 + dr},${c2 + dc}`);
      await detonateSet(toHit, [], 3);
      return;
    }

    if ((a.special?.startsWith('striped') && b.special === 'wrapped') ||
        (b.special?.startsWith('striped') && a.special === 'wrapped')) {
      CandyAudio.striped();
      CandyAudio.wrapped();
      shakeTime = 15;
      flashAlpha = 0.35;
      addFloatText(boardPx / 2, r2 * cellSize + cellSize / 2, 'GIANT BLAST!', '#FDE047', 1.25);
      for (let dr = -1; dr <= 1; dr++) {
        if (r2 + dr >= 0 && r2 + dr < ROWS) {
          beams.push({ type: 'h', r: r2 + dr, life: 1, color: '#FEF08A' });
          for (let cc = 0; cc < COLS; cc++) toHit.add(`${r2 + dr},${cc}`);
        }
      }
      for (let dc = -1; dc <= 1; dc++) {
        if (c2 + dc >= 0 && c2 + dc < COLS) {
          beams.push({ type: 'v', c: c2 + dc, life: 1, color: '#FEF08A' });
          for (let rr = 0; rr < ROWS; rr++) toHit.add(`${rr},${c2 + dc}`);
        }
      }
      await detonateSet(toHit, [], 3);
      return;
    }

    CandyAudio.striped();
    shakeTime = 11;
    beams.push({ type: 'h', r: r2, life: 1, color: '#FEF08A' });
    beams.push({ type: 'v', c: c2, life: 1, color: '#FEF08A' });
    for (let cc = 0; cc < COLS; cc++) toHit.add(`${r2},${cc}`);
    for (let rr = 0; rr < ROWS; rr++) toHit.add(`${rr},${c2}`);
    await detonateSet(toHit, [], 2);
  }

  // ----------------- GRAVITY & CASCADES -----------------
  async function applyGravityAndFill() {
    let moved = false;

    for (let c = 0; c < COLS; c++) {
      for (let r = ROWS - 1; r >= 0; r--) {
        if (!mask[r][c] || choco[r][c] || locks[r][c] || grid[r][c]) continue;
        let src = r - 1;
        while (src >= 0 && (!mask[src][c] || (!grid[src][c] && !choco[src][c] && !locks[src][c]))) {
          src--;
        }
        if (src >= 0 && grid[src][c] && !choco[src][c] && !locks[src][c]) {
          grid[r][c] = grid[src][c];
          grid[src][c] = null;
          moved = true;
        }
      }

      let dropOffset = 1;
      for (let r = ROWS - 1; r >= 0; r--) {
        if (!mask[r][c] || choco[r][c] || grid[r][c]) continue;
        const color = Math.floor(Math.random() * level.colors);
        grid[r][c] = createCandy(r, c, color, null, -r - dropOffset);
        dropOffset++;
        moved = true;
      }
    }

    if (moved) {
      syncTargets();
      await sleep(230);
    }
  }

  async function resolveCascadeLoop() {
    lastSwapCells = [];
    while (true) {
      const matches = findMatches();
      if (matches.clusters.length === 0) break;
      await clearMatchClusters(matches);
      await applyGravityAndFill();
    }

    if (!gameEnded && !isObjectiveMet() && movesLeft > 0 && !findValidMove()) {
      addFloatText(boardPx / 2, boardPx / 2, 'NO MOVES! SHUFFLING...', '#93C5FD', 1.0);
      await sleep(350);
      shuffleBoard(false);
      await resolveCascadeLoop();
    }
  }

  // ----------------- BOOSTERS -----------------
  function activateBooster(type) {
    if (busy || paused || gameEnded) return;
    CandyAudio.click();
    if (activeBooster === type) { cancelBooster(); return; }
    if ((save.boosters[type] || 0) <= 0) {
      addFloatText(boardPx / 2, boardPx / 2, 'NO BOOSTERS LEFT!', '#FDA4AF');
      return;
    }

    activeBooster = type;
    selectedCell = null;
    updateBoosterUI();

    const banner = document.getElementById('boosterBanner');
    const txt = document.getElementById('boosterBannerText');
    banner.style.display = 'flex';
    if (type === 'hammer') txt.textContent = 'Tap any candy or blocker to SMASH it!';
    else if (type === 'swap') txt.textContent = 'Swap ANY 2 adjacent candies freely!';
    else if (type === 'bomb') txt.textContent = 'Tap any candy to ignite a Color Bomb!';
  }

  function cancelBooster() {
    activeBooster = null;
    updateBoosterUI();
  }

  async function applySingleTileBooster(r, c) {
    const type = activeBooster;
    if (!type) return;

    if (type === 'hammer') {
      busy = true;
      save.boosters.hammer = Math.max(0, save.boosters.hammer - 1);
      persistSave();
      if (authToken) syncWithCloud(false);
      activeBooster = null;
      updateBoosterUI();

      CandyAudio.hammer();
      vibe('combo');
      shakeTime = 11;
      await detonateSet(new Set([`${r},${c}`]), [], 1);
      await applyGravityAndFill();
      await resolveCascadeLoop();
      afterTurnCheck();
      busy = false;
    } else if (type === 'bomb' && grid[r][c] && !choco[r][c] && !locks[r][c]) {
      save.boosters.bomb = Math.max(0, save.boosters.bomb - 1);
      persistSave();
      if (authToken) syncWithCloud(false);
      activeBooster = null;
      updateBoosterUI();

      CandyAudio.colorBomb();
      vibe('combo');
      grid[r][c].color = -1;
      grid[r][c].special = 'color_bomb';
      grid[r][c].scaleX = 1.5;
      grid[r][c].scaleY = 1.5;
      spawnParticles(r, c, '#FDE047', 18, 1.4);
    }
  }

  function shuffleManual() {
    if (busy || paused || gameEnded) return;
    vibe('tap');
    CandyAudio.swap();
    shuffleBoard(false);
    addFloatText(boardPx / 2, boardPx / 2, 'SHUFFLED!', '#86EFAC');
  }

  function shuffleBoard(silent = false) {
    const coords = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (mask[r][c] && !choco[r][c] && !locks[r][c] && grid[r][c]) coords.push({ r, c });
      }
    }

    for (let attempt = 0; attempt < 25; attempt++) {
      for (let i = coords.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const a = coords[i], b = coords[j];
        const tmp = grid[a.r][a.c];
        grid[a.r][a.c] = grid[b.r][b.c];
        grid[b.r][b.c] = tmp;
      }
      if (findMatches().clusters.length === 0 && findValidMove()) break;
    }

    if (!findValidMove() && coords.length >= 2) {
      grid[coords[0].r][coords[0].c].special = 'color_bomb';
      grid[coords[0].r][coords[0].c].color = -1;
    }
    syncTargets();
    if (!silent) lastHintTime = performance.now();
  }

  // ----------------- HINT & MOVE CHECKER -----------------
  function findValidMove() {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (!mask[r][c] || choco[r][c] || locks[r][c] || !grid[r][c]) continue;
        const dirs = [[0, 1], [1, 0]];
        for (const [dr, dc] of dirs) {
          const nr = r + dr, nc = c + dc;
          if (nr >= ROWS || nc >= COLS || !mask[nr][nc] || choco[nr][nc] || locks[nr][nc] || !grid[nr][nc]) continue;
          const a = grid[r][c], b = grid[nr][nc];
          if (a.special === 'color_bomb' || b.special === 'color_bomb' || (a.special && b.special)) {
            return [{ r, c }, { r: nr, c: nc }];
          }
          grid[r][c] = b; grid[nr][nc] = a;
          const ok = hasQuickMatchAt(r, c) || hasQuickMatchAt(nr, nc);
          grid[r][c] = a; grid[nr][nc] = b;
          if (ok) return [{ r, c }, { r: nr, c: nc }];
        }
      }
    }
    return null;
  }

  function hasQuickMatchAt(r, c) {
    const item = grid[r][c];
    if (!item || item.color < 0) return false;
    const col = item.color;
    let hc = 1;
    for (let x = c - 1; x >= 0 && grid[r][x]?.color === col; x--) hc++;
    for (let x = c + 1; x < COLS && grid[r][x]?.color === col; x++) hc++;
    if (hc >= 3) return true;

    let vc = 1;
    for (let y = r - 1; y >= 0 && grid[y][c]?.color === col; y--) vc++;
    for (let y = r + 1; y < ROWS && grid[y][c]?.color === col; y++) vc++;
    return vc >= 3;
  }

  // ----------------- OBJECTIVES & SUGAR CRUSH VICTORY -----------------
  function remainingJelly() {
    let cnt = 0;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (jelly[r][c] > 0) cnt++;
    return cnt;
  }

  function isObjectiveMet() {
    if (level.mode === 'jelly') return remainingJelly() === 0;
    if (level.mode === 'collect' && level.collectTargets) {
      return Object.entries(level.collectTargets).every(([col, target]) => (collected[col] || 0) >= target);
    }
    return score >= level.targetScore;
  }

  async function afterTurnCheck() {
    updateHUD();
    if (isObjectiveMet()) await handleWin();
    else if (movesLeft <= 0) handleLose();
  }

  async function handleWin() {
    if (gameEnded) return;
    gameEnded = true;

    if (movesLeft > 0) {
      CandyAudio.sugarCrush();
      vibe('win');
      addFloatText(boardPx / 2, boardPx * 0.45, 'SUGAR CRUSH!', '#FDE047', 1.35);

      const bonusMoves = Math.min(movesLeft, 8);
      const picked = [];
      for (let i = 0; i < bonusMoves; i++) {
        const rr = Math.floor(Math.random() * ROWS);
        const cc = Math.floor(Math.random() * COLS);
        if (mask[rr][cc] && grid[rr][cc] && !choco[rr][cc]) {
          grid[rr][cc].special = Math.random() < 0.5 ? 'striped_h' : 'striped_v';
          grid[rr][cc].scaleX = 1.35;
          grid[rr][cc].scaleY = 1.35;
          spawnParticles(rr, cc, '#FDE047', 10);
          picked.push(`${rr},${cc}`);
          movesLeft--;
          updateHUD();
          await sleep(85);
        }
      }
      if (movesLeft > 0) {
        score += movesLeft * 1200;
        movesLeft = 0;
      }
      if (picked.length > 0) {
        await detonateSet(new Set(picked), [], 3);
        await applyGravityAndFill();
      }
    }

    fireConfetti(110);
    CandyAudio.win();
    vibe('win');

    const [t1, t2, t3] = level.starThresholds;
    let stars = 1;
    if (score >= t3) stars = 3;
    else if (score >= t2) stars = 2;
    else if (score < t1) stars = 1;

    if (!level.isDaily) {
      const prevStars = save.stars[level.id] || 0;
      save.stars[level.id] = Math.max(prevStars, stars);
      save.bestScores[level.id] = Math.max(save.bestScores[level.id] || 0, score);
      if (level.id === save.unlocked && level.id < CANDY_LEVELS.length) {
        save.unlocked = level.id + 1;
        viewedChapter = Math.min(CHAPTERS.length, Math.ceil(save.unlocked / 40));
      }
      save.tokens = (save.tokens || 0) + 25;
      if (stars === 3 && prevStars < 3) save.boosters.bomb++;
      else if (prevStars === 0) save.boosters.hammer++;
      document.getElementById('winRewardText').textContent =
        stars === 3 && prevStars < 3 ? '+25 🪙 Tokens & +1 Star Bomb earned!' : '+25 🪙 Tokens & +1 Lollipop Hammer earned!';
    } else {
      save.tokens = (save.tokens || 0) + 50;
      save.boosters.hammer += 2;
      document.getElementById('winRewardText').textContent = 'Royal Daily Bonus: +50 🪙 Tokens & +2 Hammers!';
    }
    persistSave();
    if (authToken) syncWithCloud(false);

    const starEls = document.querySelectorAll('#winStarsRow .big-star');
    starEls.forEach(el => el.classList.remove('lit'));
    document.getElementById('winScore').textContent = score.toLocaleString();
    document.getElementById('btnNextLevel').style.display =
      (level.isDaily || level.id >= CANDY_LEVELS.length) ? 'none' : '';
    document.getElementById('modalWin').style.display = 'flex';

    for (let s = 0; s < stars; s++) {
      setTimeout(() => {
        if (starEls[s]) starEls[s].classList.add('lit');
        CandyAudio.starDing(s + 1);
      }, 220 + s * 280);
    }
  }

  function handleLose() {
    if (gameEnded) return;
    gameEnded = true;
    CandyAudio.lose();
    document.getElementById('loseScore').textContent = score.toLocaleString();
    document.getElementById('loseReasonText').textContent =
      level.mode === 'jelly' ? `${remainingJelly()} frosted jelly squares remained!` :
      level.mode === 'collect' ? 'Missed a few sweet color orders!' :
      `Needed ${level.targetScore.toLocaleString()} points to clear!`;
    document.getElementById('modalLose').style.display = 'flex';
  }

  // ----------------- HUD & UI -----------------
  function updateHUD() {
    const movesEl = document.getElementById('hudMoves');
    const movesCard = document.getElementById('movesCard');
    movesEl.textContent = movesLeft;
    movesCard.classList.toggle('low', movesLeft <= 5 && movesLeft > 0);

    document.getElementById('hudScore').textContent = score.toLocaleString();

    const maxThresh = level.starThresholds[2];
    const pct = Math.min(100, Math.round((score / maxThresh) * 100));
    document.getElementById('starBarFill').style.width = `${pct}%`;
    level.starThresholds.forEach((th, idx) => {
      const s = document.getElementById(`star${idx + 1}`);
      if (s) s.classList.toggle('earned', score >= th);
    });

    const goalsEl = document.getElementById('hudGoals');
    if (level.mode === 'jelly') {
      const rem = remainingJelly();
      goalsEl.innerHTML = `
        <div class="goal-chip ${rem === 0 ? 'done' : ''}">
          <img src="img/jelly_frame.png" alt="">
          Jelly: ${rem}
        </div>
      `;
    } else if (level.mode === 'collect' && level.collectTargets) {
      goalsEl.innerHTML = Object.entries(level.collectTargets).map(([col, tgt]) => {
        const cur = Math.min(tgt, collected[col] || 0);
        const done = cur >= tgt;
        return `
          <div class="goal-chip ${done ? 'done' : ''}">
            <img src="img/candy_${col}.png" alt="">
            ${cur}/${tgt}
          </div>
        `;
      }).join('');
    } else {
      const done = score >= level.targetScore;
      goalsEl.innerHTML = `<div class="goal-chip ${done ? 'done' : ''}">🎯 Target: ${level.targetScore.toLocaleString()}</div>`;
    }
  }

  function updateBoosterUI() {
    document.getElementById('countHammer').textContent = save.boosters.hammer;
    document.getElementById('countSwap').textContent = save.boosters.swap;
    document.getElementById('countBomb').textContent = save.boosters.bomb;

    document.getElementById('btnBoosterHammer').classList.toggle('active', activeBooster === 'hammer');
    document.getElementById('btnBoosterSwap').classList.toggle('active', activeBooster === 'swap');
    document.getElementById('btnBoosterBomb').classList.toggle('active', activeBooster === 'bomb');

    document.getElementById('btnBoosterHammer').disabled = save.boosters.hammer <= 0;
    document.getElementById('btnBoosterSwap').disabled = save.boosters.swap <= 0;
    document.getElementById('btnBoosterBomb').disabled = save.boosters.bomb <= 0;

    if (!activeBooster) document.getElementById('boosterBanner').style.display = 'none';
  }

  function updateAudioButtons() {
    const sOn = CandyAudio.isEnabled();
    const mOn = CandyAudio.isMusicEnabled();
    const sIcon = sOn ? '🔊' : '🔇';
    const mIcon = (sOn && mOn) ? '🎵' : '🔇';

    ['btnSoundTitle', 'btnSoundMap', 'btnSoundGame'].forEach(id => {
      const el = document.getElementById(id);
      if (el) { el.textContent = sIcon; el.classList.toggle('muted', !sOn); }
    });

    ['btnMusicTitle', 'btnMusicMap', 'btnMusicGame'].forEach(id => {
      const el = document.getElementById(id);
      if (el) { el.textContent = mIcon; el.classList.toggle('muted', !(sOn && mOn)); }
    });

    const vBtn = document.getElementById('btnVibeGame');
    if (vBtn) { vBtn.textContent = vibeEnabled ? '📳' : '📴'; vBtn.classList.toggle('muted', !vibeEnabled); }

    const pMusic = document.getElementById('btnMusicPause');
    const pSound = document.getElementById('btnSoundPause');
    const pVibe = document.getElementById('btnVibePause');
    if (pMusic) pMusic.textContent = (sOn && mOn) ? '🎵 Music On' : '🔇 Music Off';
    if (pSound) pSound.textContent = sOn ? '🔊 SFX On' : '🔇 SFX Off';
    if (pVibe) pVibe.textContent = vibeEnabled ? '📳 Vibe On' : '📴 Vibe Off';
  }

  // ----------------- 100% AAA VFX & 120FPS DELTA-TIME RENDER LOOP -----------------
  function spawnParticles(r, c, color, count, ringScale = 1) {
    const cx = c * cellSize + cellSize / 2;
    const cy = r * cellSize + cellSize / 2;
    rings.push({ x: cx, y: cy, r: cellSize * 0.18, maxR: cellSize * 1.1 * ringScale, color, life: 1 });
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.6 + Math.random() * 5.6;
      particles.push({
        x: cx, y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1.4,
        r: 3.0 + Math.random() * 4.8,
        shape: i % 3 === 0 ? 'glint' : (i % 2 === 0 ? 'star' : 'circle'),
        rot: Math.random() * Math.PI,
        color,
        life: 1
      });
    }
  }

  function addFloatText(x, y, text, color, scale = 1) {
    floatTexts.push({ x, y, text, color, scale, life: 1 });
  }

  function loop(now) {
    const dt = Math.min(0.035, Math.max(0.004, (now - lastFrameMs) / 1000));
    lastFrameMs = now;
    const fdt = dt * 60;

    updateAndDrawAmbient(now, fdt);
    if (document.getElementById('screen-game').classList.contains('active') && !paused) {
      updatePhysics(now, fdt);
      drawBoard(now);
    }
    requestAnimationFrame(loop);
  }

  function updatePhysics(now, fdt) {
    if (shakeTime > 0) shakeTime *= Math.pow(0.84, fdt);
    if (shakeTime < 0.2) shakeTime = 0;
    if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - 0.032 * fdt);

    const moveFactor = 1 - Math.pow(0.62, fdt);
    const springDamp = Math.pow(0.68, fdt);
    let landedAny = false;

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const item = grid[r][c];
        if (!item) continue;

        let tx = item.targetX;
        let ty = item.targetY;
        if (dragOffset.r === r && dragOffset.c === c) {
          tx += dragOffset.dx;
          ty += dragOffset.dy;
        }

        item.x += (tx - item.x) * moveFactor;
        item.y += (ty - item.y) * moveFactor;

        // Elastic rubber-gem squish on landing
        if (item.falling && Math.abs(item.targetY - item.y) < 3.6) {
          item.falling = false;
          item.y = item.targetY;
          item.scaleX = 1.24;
          item.scaleY = 0.78;
          landedAny = true;
        }

        item.vScaleX = (item.vScaleX + (1 - item.scaleX) * 0.24 * fdt) * springDamp;
        item.vScaleY = (item.vScaleY + (1 - item.scaleY) * 0.24 * fdt) * springDamp;
        item.scaleX += item.vScaleX * fdt;
        item.scaleY += item.vScaleY * fdt;

        if (item.gleam > 0) {
          item.gleam += 0.055 * fdt;
          if (item.gleam >= 1) item.gleam = 0;
        } else if (Math.random() < 0.0028 * fdt) {
          item.gleam = 0.01;
        }
      }
    }

    if (landedAny) CandyAudio.drop();

    if (!busy && !gameEnded && !hintPair && now - lastHintTime > 3800) {
      hintPair = findValidMove();
    }

    particles.forEach(p => {
      p.x += p.vx * fdt;
      p.y += p.vy * fdt;
      p.vy += 0.20 * fdt;
      p.rot += 0.12 * fdt;
      p.life -= 0.032 * fdt;
    });
    particles = particles.filter(p => p.life > 0);

    rings.forEach(rg => {
      rg.r += (rg.maxR - rg.r) * (1 - Math.pow(0.76, fdt));
      rg.life -= 0.070 * fdt;
    });
    rings = rings.filter(rg => rg.life > 0);

    beams.forEach(b => b.life -= 0.070 * fdt);
    beams = beams.filter(b => b.life > 0);

    lightning.forEach(l => l.life -= 0.052 * fdt);
    lightning = lightning.filter(l => l.life > 0);

    floatTexts.forEach(f => {
      f.y -= 1.05 * fdt;
      f.life -= 0.020 * fdt;
    });
    floatTexts = floatTexts.filter(f => f.life > 0);
  }

  function drawBoard(now) {
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, boardPx, boardPx);

    if (shakeTime > 0) {
      ctx.translate((Math.random() - 0.5) * shakeTime, (Math.random() - 0.5) * shakeTime);
    }

    // 1. 3D Bevel Crystal Board Tiles & Luminous Frosted Jelly Cushions
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (!mask[r][c]) continue;
        const x = c * cellSize;
        const y = r * cellSize;
        const alt = (r + c) % 2 === 0;

        roundRect(ctx, x + 1.5, y + 1.5, cellSize - 3, cellSize - 3, 10);
        const tileGrad = ctx.createLinearGradient(x, y, x, y + cellSize);
        if (alt) {
          tileGrad.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
          tileGrad.addColorStop(1, 'rgba(192, 132, 252, 0.10)');
        } else {
          tileGrad.addColorStop(0, 'rgba(255, 255, 255, 0.13)');
          tileGrad.addColorStop(1, 'rgba(139, 92, 246, 0.06)');
        }
        ctx.fillStyle = tileGrad;
        ctx.fill();

        // Top glass rim highlight + crisp bevel border
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.lineWidth = 1;
        ctx.stroke();

        if (jelly[r][c] > 0) {
          roundRect(ctx, x + 2.5, y + 2.5, cellSize - 5, cellSize - 5, 9);
          ctx.fillStyle = jelly[r][c] === 2 ? 'rgba(56, 189, 248, 0.42)' : 'rgba(244, 114, 182, 0.36)';
          ctx.fill();
          if (TEX.jellyFrame.complete && TEX.jellyFrame.naturalWidth > 0) {
            ctx.save();
            ctx.globalAlpha = jelly[r][c] === 2 ? 0.96 : 0.72;
            ctx.drawImage(TEX.jellyFrame, x + 0.5, y + 0.5, cellSize - 1, cellSize - 1);
            ctx.restore();
          }
          // Subtle living crystal sparkle inside un-cleared jelly
          const shimmer = 0.25 + 0.25 * Math.sin(now * 0.005 + r * 1.1 + c * 1.7);
          if (TEX.fxGlint.complete && TEX.fxGlint.naturalWidth > 0) {
            ctx.save();
            ctx.globalAlpha = shimmer;
            ctx.globalCompositeOperation = 'lighter';
            const gs = cellSize * 0.45;
            ctx.drawImage(TEX.fxGlint, x + cellSize * 0.72 - gs / 2, y + cellSize * 0.26 - gs / 2, gs, gs);
            ctx.restore();
          }
        }
      }
    }

    // 2. Selected Spotlight & Hint Highlights
    if (selectedCell) {
      const sx = selectedCell.c * cellSize;
      const sy = selectedCell.r * cellSize;
      if (TEX.fxGlow.complete && TEX.fxGlow.naturalWidth > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.55 + 0.2 * Math.sin(now * 0.01);
        ctx.drawImage(TEX.fxGlow, sx - cellSize * 0.25, sy - cellSize * 0.25, cellSize * 1.5, cellSize * 1.5);
        ctx.restore();
      }
      ctx.save();
      roundRect(ctx, sx + 2, sy + 2, cellSize - 4, cellSize - 4, 10);
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.restore();
    }

    const hintPulse = hintPair ? (0.5 + 0.5 * Math.sin(now * 0.008)) : 0;

    // 3. 1024px HD Gemstone Candies, 3D Chocolate, 3D Licorice Cages
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (!mask[r][c]) continue;

        if (choco[r][c] > 0) {
          drawChocolate(c * cellSize, r * cellSize);
          continue;
        }

        const item = grid[r][c];
        if (item) {
          let extraScale = 1;
          if (dragOffset.r === r && dragOffset.c === c) extraScale = 1.09;
          else if (hintPair && hintPair.some(h => h.r === r && h.c === c)) {
            extraScale = 0.94 + 0.14 * hintPulse;
          }
          drawCandy(item, extraScale, now);
        }

        if (locks[r][c] > 0) {
          drawLicoriceLock(c * cellSize, r * cellSize);
        }
      }
    }

    // 4. Additive Plasma Beams & Electric Lightning
    beams.forEach(b => {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = b.life * 0.9;
      if (b.type === 'h') {
        const y = b.r * cellSize + cellSize / 2;
        ctx.fillStyle = b.color || '#FDE047';
        ctx.fillRect(0, y - cellSize * 0.34 * b.life, boardPx, cellSize * 0.68 * b.life);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, y - cellSize * 0.12 * b.life, boardPx, cellSize * 0.24 * b.life);
      } else {
        const x = b.c * cellSize + cellSize / 2;
        ctx.fillStyle = b.color || '#FDE047';
        ctx.fillRect(x - cellSize * 0.34 * b.life, 0, cellSize * 0.68 * b.life, boardPx);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(x - cellSize * 0.12 * b.life, 0, cellSize * 0.24 * b.life, boardPx);
      }
      ctx.restore();
    });

    lightning.forEach(l => {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = l.life;
      const x1 = l.c1 * cellSize + cellSize / 2;
      const y1 = l.r1 * cellSize + cellSize / 2;
      const x2 = l.c2 * cellSize + cellSize / 2;
      const y2 = l.r2 * cellSize + cellSize / 2;
      const mx1 = x1 + (x2 - x1) * 0.33 + (Math.random() - 0.5) * 18;
      const my1 = y1 + (y2 - y1) * 0.33 + (Math.random() - 0.5) * 18;
      const mx2 = x1 + (x2 - x1) * 0.66 + (Math.random() - 0.5) * 18;
      const my2 = y1 + (y2 - y1) * 0.66 + (Math.random() - 0.5) * 18;

      ctx.strokeStyle = l.color;
      ctx.lineWidth = 7 * l.life;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1); ctx.lineTo(mx1, my1); ctx.lineTo(mx2, my2); ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5 * l.life;
      ctx.stroke();

      if (TEX.fxGlow.complete && TEX.fxGlow.naturalWidth > 0) {
        const bs = cellSize * 1.15 * l.life;
        ctx.drawImage(TEX.fxGlow, x2 - bs / 2, y2 - bs / 2, bs, bs);
      }
      ctx.restore();
    });

    // 5. Shockwave Rings & Additive Glitter Shards
    rings.forEach(rg => {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.max(0, rg.life * 0.85);
      ctx.strokeStyle = rg.color;
      ctx.lineWidth = 3.6 * rg.life;
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });

    particles.forEach(p => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      if (p.shape === 'glint' && TEX.fxGlint.complete && TEX.fxGlint.naturalWidth > 0) {
        ctx.globalCompositeOperation = 'lighter';
        const gs = p.r * 3.8 * p.life;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.drawImage(TEX.fxGlint, -gs / 2, -gs / 2, gs, gs);
      } else if (p.shape === 'star') {
        ctx.fillStyle = p.color;
        const sr = p.r * 1.35 * p.life;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.beginPath();
        ctx.moveTo(0, -sr); ctx.lineTo(sr * 0.34, -sr * 0.34);
        ctx.lineTo(sr, 0); ctx.lineTo(sr * 0.34, sr * 0.34);
        ctx.lineTo(0, sr); ctx.lineTo(-sr * 0.34, sr * 0.34);
        ctx.lineTo(-sr, 0); ctx.lineTo(-sr * 0.34, -sr * 0.34);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * p.life, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });

    // 6. Supernova / Bomb Flash Overlay
    if (flashAlpha > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${flashAlpha})`;
      ctx.fillRect(0, 0, boardPx, boardPx);
    }

    // 7. Floating Combo Popups
    floatTexts.forEach(f => {
      ctx.save();
      const pop = 1 + Math.sin(Math.min(1, (1 - f.life) * 4) * Math.PI) * 0.16;
      ctx.globalAlpha = Math.min(1, f.life * 1.45);
      const sz = Math.round(cellSize * 0.42 * (f.scale || 1) * pop);
      ctx.font = `900 ${sz}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#3B0764';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    });

    ctx.restore();
  }

  function drawCandy(item, extraScale, now) {
    const rad = cellSize * 0.40 * extraScale;
    ctx.save();
    ctx.translate(item.x, item.y);
    ctx.scale(item.scaleX, item.scaleY);

    // Soft ambient contact shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.beginPath();
    ctx.ellipse(0, rad * 0.36, rad * 0.84, rad * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();

    // 1. Rainbow Color Bomb
    if (item.special === 'color_bomb') {
      const pulse = 1 + 0.06 * Math.sin(now * 0.007);
      ctx.save();
      ctx.scale(pulse, pulse);
      if (TEX.fxGlow.complete && TEX.fxGlow.naturalWidth > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.65 + 0.25 * Math.sin(now * 0.008);
        const gs = rad * 3.1;
        ctx.drawImage(TEX.fxGlow, -gs / 2, -gs / 2, gs, gs);
        ctx.restore();
      }
      if (TEX.colorBomb.complete && TEX.colorBomb.naturalWidth > 0) {
        const sz = rad * 2.22;
        ctx.rotate(Math.sin(now * 0.0022) * 0.15);
        ctx.drawImage(TEX.colorBomb, -sz / 2, -sz / 2, sz, sz);
      }
      ctx.restore();
      ctx.restore();
      return;
    }

    // 2. Wrapped Candy Outer Luminous Aura
    if (item.special === 'wrapped') {
      const pulse = 1 + 0.06 * Math.sin(now * 0.009);
      ctx.save();
      ctx.scale(pulse, pulse);
      if (TEX.fxGlow.complete && TEX.fxGlow.naturalWidth > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.62;
        const gs = rad * 2.9;
        ctx.drawImage(TEX.fxGlow, -gs / 2, -gs / 2, gs, gs);
        ctx.restore();
      }
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.92)';
      ctx.lineWidth = 2.4;
      roundRect(ctx, -rad * 1.04, -rad * 1.04, rad * 2.08, rad * 2.08, rad * 0.45);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Draw 1024px HD Faceted Gemstone Sprite
    const sprite = SPRITES[item.color];
    if (sprite && sprite.complete && sprite.naturalWidth > 0) {
      const sz = rad * 2.28;
      ctx.drawImage(sprite, -sz / 2, -sz / 2, sz, sz);

      // Specular gleam sweep on idle gems
      if (item.gleam > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, rad * 0.90, 0, Math.PI * 2);
        ctx.clip();
        ctx.globalCompositeOperation = 'lighter';
        const gx = (-1.2 + item.gleam * 2.4) * rad;
        ctx.fillStyle = 'rgba(255,255,255,0.42)';
        ctx.rotate(-0.5);
        ctx.fillRect(gx, -rad * 1.4, rad * 0.40, rad * 2.8);
        ctx.restore();
      }

      // Luminous Flowing Striped Ribbon Overlay (Smooth & AAA — no blocky white rectangles!)
      if (item.special === 'striped_h' || item.special === 'striped_v') {
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, rad * 0.92, 0, Math.PI * 2);
        ctx.clip();
        ctx.globalCompositeOperation = 'lighter';
        const shift = ((now * 0.0022) % 1) * rad * 0.45;
        const sw = rad * 0.16;
        if (item.special === 'striped_h') {
          for (let k = -2; k <= 2; k++) {
            const yy = k * rad * 0.44 + shift * 0.4;
            const g = ctx.createLinearGradient(0, yy - sw, 0, yy + sw);
            g.addColorStop(0, 'rgba(255,255,255,0)');
            g.addColorStop(0.5, 'rgba(255,255,255,0.88)');
            g.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = g;
            ctx.fillRect(-rad, yy - sw, rad * 2, sw * 2);
          }
        } else {
          for (let k = -2; k <= 2; k++) {
            const xx = k * rad * 0.44 + shift * 0.4;
            const g = ctx.createLinearGradient(xx - sw, 0, xx + sw, 0);
            g.addColorStop(0, 'rgba(255,255,255,0)');
            g.addColorStop(0.5, 'rgba(255,255,255,0.88)');
            g.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = g;
            ctx.fillRect(xx - sw, -rad, sw * 2, rad * 2);
          }
        }
        ctx.restore();
      }

      // Wrapped Candy orbiting crystal glint star
      if (item.special === 'wrapped' && TEX.fxGlint.complete && TEX.fxGlint.naturalWidth > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const ang = now * 0.003;
        const gx = Math.cos(ang) * rad * 0.72;
        const gy = Math.sin(ang) * rad * 0.72;
        const gs = rad * 0.82;
        ctx.drawImage(TEX.fxGlint, gx - gs / 2, gy - gs / 2, gs, gs);
        ctx.restore();
      }

      ctx.restore();
      return;
    }

    const col = COLORS[item.color];
    ctx.fillStyle = col.main;
    ctx.beginPath();
    ctx.arc(0, 0, rad * 0.88, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawChocolate(x, y) {
    if (TEX.chocolate.complete && TEX.chocolate.naturalWidth > 0) {
      ctx.drawImage(TEX.chocolate, x + 2, y + 2, cellSize - 4, cellSize - 4);
      return;
    }
    const s = cellSize * 0.40;
    const cx = x + cellSize / 2;
    const cy = y + cellSize / 2;
    roundRect(ctx, cx - s, cy - s, s * 2, s * 2, 7);
    ctx.fillStyle = '#451A03';
    ctx.fill();
  }

  function drawLicoriceLock(x, y) {
    if (TEX.licoriceCage.complete && TEX.licoriceCage.naturalWidth > 0) {
      ctx.drawImage(TEX.licoriceCage, x + 1, y + 1, cellSize - 2, cellSize - 2);
      return;
    }
    ctx.save();
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(x + 6, y + 6); ctx.lineTo(x + cellSize - 6, y + cellSize - 6);
    ctx.moveTo(x + cellSize - 6, y + 6); ctx.lineTo(x + 6, y + cellSize - 6);
    ctx.stroke();
    ctx.restore();
  }

  function roundRect(c2d, x, y, w, h, r) {
    c2d.beginPath();
    c2d.moveTo(x + r, y);
    c2d.lineTo(x + w - r, y);
    c2d.quadraticCurveTo(x + w, y, x + w, y + r);
    c2d.lineTo(x + w, y + h - r);
    c2d.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c2d.lineTo(x + r, y + h);
    c2d.quadraticCurveTo(x, y + h, x, y + h - r);
    c2d.lineTo(x, y + r);
    c2d.quadraticCurveTo(x, y, x + r, y);
    c2d.closePath();
  }

  // ----------------- CLOUD ACCOUNTS, SHOP & ADMIN -----------------
  function setStatus(id, msg, isErr = false) {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = msg || '';
    el.classList.toggle('err', !!isErr);
  }

  function refreshAccountUI() {
    const isLogged = Boolean(authToken && authUser);
    const btnTitle = document.getElementById('btnAccountTitle');
    const btnMap = document.getElementById('btnAccountMap');
    if (btnTitle) btnTitle.textContent = isLogged ? `👤 @${authUser}` : '👤 Sign In / Save';
    if (btnMap) btnMap.textContent = isLogged ? `👤 @${authUser}` : '👤';

    const guestBox = document.getElementById('guestAuthBox');
    const loggedBox = document.getElementById('loggedInBox');
    if (guestBox) guestBox.style.display = isLogged ? 'none' : 'block';
    if (loggedBox) loggedBox.style.display = isLogged ? 'block' : 'none';

    if (isLogged) {
      const totalStars = Object.values(save.stars).reduce((a, b) => a + b, 0);
      const pn = document.getElementById('accProfileName');
      const pm = document.getElementById('accProfileMeta');
      if (pn) pn.textContent = localStorage.getItem('sugarloom_display_name') || `@${authUser}`;
      if (pm) pm.textContent = `@${authUser} • Cloud Save Active`;
      const tv = document.getElementById('accTokensVal');
      const sv = document.getElementById('accStarsVal');
      const stv = document.getElementById('accStageVal');
      if (tv) tv.textContent = save.tokens ?? 0;
      if (sv) sv.textContent = totalStars;
      if (stv) stv.textContent = save.unlocked;
    }

    const shopTok = document.getElementById('shopTokensVal');
    if (shopTok) shopTok.textContent = save.tokens ?? 0;
    const mapTok = document.getElementById('mapTotalTokens');
    if (mapTok) mapTok.textContent = save.tokens ?? 0;
    const srvInp = document.getElementById('serverUrlInput');
    if (srvInp && !srvInp.value) srvInp.value = getServerUrl();
  }

  function applyCloudUserDoc(user) {
    if (!user) return;
    save.unlocked = Math.max(save.unlocked || 1, user.unlocked || 1);
    save.stars = { ...(save.stars || {}), ...(user.stars || {}) };
    save.bestScores = { ...(save.bestScores || {}), ...(user.bestScores || {}) };
    save.boosters = user.boosters || save.boosters;
    save.tokens = user.tokens ?? save.tokens;
    viewedChapter = Math.min(CHAPTERS.length, Math.max(1, Math.ceil(save.unlocked / 40)));
    setStore('sugarloom_display_name', user.displayName || user.username);
    persistSave();
    renderMap();
    updateBoosterUI();
    refreshAccountUI();

    if (Array.isArray(user.pendingGifts) && user.pendingGifts.length > 0) {
      showGiftPopup(user.pendingGifts);
    }
  }

  function showGiftPopup(gifts) {
    const html = gifts.map(g => {
      const parts = [];
      if (g.addTokens) parts.push(`+${g.addTokens} 🪙 Tokens`);
      if (g.addHammer) parts.push(`+${g.addHammer} 🔨 Hammers`);
      if (g.addSwap) parts.push(`+${g.addSwap} 🔄 Switches`);
      if (g.addBomb) parts.push(`+${g.addBomb} 🌈 Star Bombs`);
      if (g.setUnlocked) parts.push(`Unlocked Stage ${g.setUnlocked}`);
      return `<div style="margin-bottom:8px;">
        <div style="color:#9D174D;">${escHtml(g.message || 'Free Gift!')}</div>
        <div style="color:#15803D;font-size:12px;">${parts.join(' • ') || 'Special Bonus'}</div>
      </div>`;
    }).join('');
    document.getElementById('giftDetailsBox').innerHTML = html;
    document.getElementById('modalGift').style.display = 'flex';
    fireConfetti(70);
    CandyAudio.win();

    if (authToken) {
      fetch(`${getServerUrl()}/api/gifts/ack`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ giftIds: gifts.map(g => g.id) })
      }).catch(() => {});
    }
  }

  async function syncWithCloud(showFeedback = false) {
    if (!authToken) return;
    try {
      const res = await fetch(`${getServerUrl()}/api/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ save })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Sync failed');
      applyCloudUserDoc(data.user);
      if (showFeedback) setStatus('accStatusMsg', 'Synced with Cloud!');
    } catch (err) {
      if (showFeedback) setStatus('accStatusMsg', err.message || 'Offline — saved locally', true);
    }
  }

  function renderInAppUsers(users) {
    const box = document.getElementById('inAppUsersList');
    if (!box) return;
    if (!users.length) {
      box.innerHTML = '<div style="font-size:12px;color:#6B21A8;padding:12px;">No registered players yet.</div>';
      return;
    }
    box.innerHTML = users.map(u => {
      const uname = escHtml(u.username);
      const dname = escHtml(u.displayName);
      return `
        <div class="adm-user-item">
          <div class="adm-u-head">
            <span>👤 ${dname} (@${uname})</span>
            <span>Lv ${u.unlocked}/1000</span>
          </div>
          <div class="adm-u-stats">
            🪙 ${u.tokens} &bull; ★ ${u.totalStars} &bull; 🔨 ${u.boosters?.hammer ?? 0} &bull; 🔄 ${u.boosters?.swap ?? 0} &bull; 🌈 ${u.boosters?.bomb ?? 0}
          </div>
          <div class="adm-u-actions">
            <button class="adm-mini-btn gold" onclick="CandyGame.adminGrantUser('${uname}', {addTokens:100, message:'+100 Free Tokens from Aenrox!'})">+100 🪙</button>
            <button class="adm-mini-btn gold" onclick="CandyGame.adminGrantUser('${uname}', {addTokens:500, message:'+500 VIP Tokens from Aenrox!'})">+500 🪙</button>
            <button class="adm-mini-btn green" onclick="CandyGame.adminGrantUser('${uname}', {addHammer:2, addSwap:2, addBomb:1, message:'Free Booster Pack from Aenrox!'})">+Boosters</button>
            <button class="adm-mini-btn" onclick="CandyGame.adminGrantUser('${uname}', {setUnlocked:1000, message:'All 1000 Stages Unlocked by Admin!'})">Lv 1000</button>
          </div>
        </div>
      `;
    }).join('');
  }

  // ----------------- CONTROLS & MODALS -----------------
  function hideAllModals() {
    ['modalWin', 'modalLose', 'modalPause', 'modalAccount', 'modalGift'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.style.display = 'none';
    });
  }

  return {
    init,
    selectChapter,
    enterKingdom() {
      CandyAudio.unlock('map', viewedChapter);
      CandyAudio.startup();
      CandyAudio.setSceneMusic('map', viewedChapter);
      vibe('tap');
      document.getElementById('screen-title').classList.remove('active');
      document.getElementById('screen-map').classList.add('active');
      viewedChapter = Math.min(CHAPTERS.length, Math.max(1, Math.ceil((save.unlocked || 1) / 40)));
      setWorldBackdrop(viewedChapter);
      renderMap(true);
      requestAnimationFrame(() => {
        const cur = document.getElementById('currentSagaNode');
        if (cur) cur.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    },
    playNextLevel,
    playDailyChallenge,
    startLevel,
    activateBooster,
    cancelBooster,
    shuffleManual,
    toggleSound() {
      CandyAudio.unlock('map', viewedChapter);
      CandyAudio.setEnabled(!CandyAudio.isEnabled());
      CandyAudio.click();
      updateAudioButtons();
    },
    toggleMusic() {
      CandyAudio.unlock('map', viewedChapter);
      CandyAudio.setMusicEnabled(!CandyAudio.isMusicEnabled());
      CandyAudio.click();
      updateAudioButtons();
    },
    toggleVibe() {
      vibeEnabled = !vibeEnabled;
      localStorage.setItem('sugarloom_vibe', vibeEnabled ? '1' : '0');
      updateAudioButtons();
      vibe('tap');
    },
    openPause() {
      if (gameEnded) return;
      CandyAudio.click();
      paused = true;
      document.getElementById('pauseLevelInfo').textContent = level ? level.name : 'Sugarloom';
      updateAudioButtons();
      document.getElementById('modalPause').style.display = 'flex';
    },
    closePause() {
      CandyAudio.click();
      paused = false;
      document.getElementById('modalPause').style.display = 'none';
    },
    restartFromPause() {
      paused = false;
      launchLevelObject(level);
    },
    retryLevel() {
      launchLevelObject(level);
    },
    goNextLevel() {
      if (level && !level.isDaily && level.id < CANDY_LEVELS.length) startLevel(level.id + 1);
      else this.backToMap();
    },
    backToMap() {
      paused = false;
      hideAllModals();
      document.getElementById('screen-game').classList.remove('active');
      document.getElementById('screen-map').classList.add('active');
      viewedChapter = Math.min(CHAPTERS.length, Math.max(1, Math.ceil((save.unlocked || 1) / 40)));
      setWorldBackdrop(viewedChapter);
      CandyAudio.setSceneMusic('map', viewedChapter);
      renderMap(true);
    },
    shareResult() {
      const msg = `I scored ${score.toLocaleString()} points on ${level?.name || 'Sugarloom'}! Try beating my score in Sugarloom by Aenrox Studios!`;
      if (window.CandyBridge?.shareScore) window.CandyBridge.shareScore(msg);
      else if (navigator.share) navigator.share({ text: msg }).catch(() => {});
    },
    openAccountModal(tab = 'account', fromPause = false) {
      CandyAudio.click();
      if (fromPause) {
        document.getElementById('modalPause').style.display = 'none';
        modalPausedGame = true;
      } else modalPausedGame = false;
      refreshAccountUI();
      setStatus('accStatusMsg', '');
      setStatus('shopStatusMsg', '');
      setStatus('adminStatusMsg', '');
      this.switchAccTab(tab);
      document.getElementById('modalAccount').style.display = 'flex';
    },
    closeAccountModal() {
      CandyAudio.click();
      document.getElementById('modalAccount').style.display = 'none';
      if (modalPausedGame) { modalPausedGame = false; paused = false; }
    },
    switchAccTab(tab) {
      ['account', 'shop', 'admin'].forEach(t => {
        const panel = document.getElementById(`tab${t.charAt(0).toUpperCase() + t.slice(1)}`);
        const btn = document.getElementById(`tabBtn${t.charAt(0).toUpperCase() + t.slice(1)}`);
        if (panel) panel.style.display = t === tab ? 'block' : 'none';
        if (btn) btn.classList.toggle('active', t === tab);
      });
      if (tab === 'admin' && inAppAdminKey) {
        document.getElementById('inAppAdminKey').value = inAppAdminKey;
        this.unlockInAppAdmin();
      }
    },
    async loginAccount() {
      const username = document.getElementById('authUser').value.trim();
      const password = document.getElementById('authPass').value;
      if (!username || !password) { setStatus('accStatusMsg', 'Enter username & password.', true); return; }
      setStatus('accStatusMsg', 'Signing in...');
      try {
        const res = await fetch(`${getServerUrl()}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password, guestSave: save })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Login failed');
        authToken = data.token;
        authUser = data.user.username;
        setStore('sugarloom_auth_token', authToken);
        setStore('sugarloom_auth_user', authUser);
        applyCloudUserDoc(data.user);
        setStatus('accStatusMsg', 'Signed in & synced!');
      } catch (err) {
        setStatus('accStatusMsg', err.message || 'Network error', true);
      }
    },
    async registerAccount() {
      const username = document.getElementById('authUser').value.trim();
      const password = document.getElementById('authPass').value;
      const displayName = document.getElementById('authName').value.trim() || username;
      if (username.length < 3 || password.length < 4) {
        setStatus('accStatusMsg', 'Username >=3 chars & password >=4 chars.', true);
        return;
      }
      setStatus('accStatusMsg', 'Creating account...');
      try {
        const res = await fetch(`${getServerUrl()}/api/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password, displayName, initialSave: save })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Registration failed');
        authToken = data.token;
        authUser = data.user.username;
        setStore('sugarloom_auth_token', authToken);
        setStore('sugarloom_auth_user', authUser);
        applyCloudUserDoc(data.user);
        setStatus('accStatusMsg', 'Account created & saved!');
      } catch (err) {
        setStatus('accStatusMsg', err.message || 'Network error', true);
      }
    },
    logoutAccount() {
      authToken = ''; authUser = '';
      delStore('sugarloom_auth_token');
      delStore('sugarloom_auth_user');
      delStore('sugarloom_display_name');
      refreshAccountUI();
      setStatus('accStatusMsg', 'Signed out (local progress kept).');
    },
    syncNow(showFeedback = true) { syncWithCloud(showFeedback); },
    saveServerUrl() {
      const val = document.getElementById('serverUrlInput').value.trim();
      if (val) localStorage.setItem('sugarloom_server_url', val);
      else localStorage.removeItem('sugarloom_server_url');
      setStatus('accStatusMsg', 'Server URL saved!');
    },
    async buyShopItem(item) {
      const prices = { hammer: 50, swap: 50, bomb: 80 };
      const price = prices[item];
      if (!price) return;
      CandyAudio.click();
      if ((save.tokens || 0) < price) {
        setStatus('shopStatusMsg', 'Not enough Gold Tokens!', true);
        CandyAudio.invalid();
        return;
      }
      if (authToken) {
        try {
          const res = await fetch(`${getServerUrl()}/api/shop/buy`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
            body: JSON.stringify({ item })
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Purchase failed');
          applyCloudUserDoc(data.user);
          CandyAudio.match(4);
          setStatus('shopStatusMsg', `Purchased +1 ${item}!`);
          return;
        } catch (_) {}
      }
      save.tokens -= price;
      save.boosters[item] = (save.boosters[item] || 0) + 1;
      persistSave();
      updateBoosterUI();
      refreshAccountUI();
      renderMap();
      CandyAudio.match(4);
      setStatus('shopStatusMsg', `Purchased +1 ${item}!`);
    },
    async unlockInAppAdmin() {
      const key = document.getElementById('inAppAdminKey').value.trim();
      if (!key) return;
      try {
        const res = await fetch(`${getServerUrl()}/api/admin/users`, { headers: { 'x-admin-key': key } });
        if (!res.ok) throw new Error('Invalid Admin Secret Key');
        inAppAdminKey = key;
        localStorage.setItem('sugarloom_admin_key', key);
        document.getElementById('adminAuthGate').style.display = 'none';
        document.getElementById('inAppAdminBody').style.display = 'block';
        const data = await res.json();
        renderInAppUsers(data.users || []);
        setStatus('adminStatusMsg', `Connected (${(data.users || []).length} players)`);
      } catch (err) {
        setStatus('adminStatusMsg', err.message || 'Failed to unlock', true);
      }
    },
    async loadInAppAdminUsers() {
      if (!inAppAdminKey) return;
      const q = encodeURIComponent(document.getElementById('adminSearchInput').value.trim());
      try {
        const res = await fetch(`${getServerUrl()}/api/admin/users?q=${q}`, { headers: { 'x-admin-key': inAppAdminKey } });
        const data = await res.json();
        if (res.ok) renderInAppUsers(data.users || []);
      } catch (_) {}
    },
    async adminGrantUser(username, payload) {
      if (!inAppAdminKey) return;
      try {
        const res = await fetch(`${getServerUrl()}/api/admin/users/${encodeURIComponent(username)}/grant`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-admin-key': inAppAdminKey },
          body: JSON.stringify(payload)
        });
        if (res.ok) {
          CandyAudio.starDing(3);
          setStatus('adminStatusMsg', `Gift sent to @${username}!`);
          this.loadInAppAdminUsers();
          if (username === authUser) syncWithCloud(false);
        }
      } catch (err) {
        setStatus('adminStatusMsg', err.message, true);
      }
    },
    async adminBroadcastAll() {
      if (!inAppAdminKey) return;
      const amt = parseInt(prompt('Tokens to gift ALL players:', '250') || '0', 10) || 0;
      if (amt <= 0) return;
      try {
        const res = await fetch(`${getServerUrl()}/api/admin/broadcast-gift`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-admin-key': inAppAdminKey },
          body: JSON.stringify({ addTokens: amt, addHammer: 1, message: `+${amt} Free Tokens from Aenrox Studios!` })
        });
        const d = await res.json();
        if (res.ok) {
          CandyAudio.win();
          setStatus('adminStatusMsg', `Gifted ${d.updatedCount} players!`);
          this.loadInAppAdminUsers();
          if (authToken) syncWithCloud(false);
        }
      } catch (err) {
        setStatus('adminStatusMsg', err.message, true);
      }
    },
    closeGiftModal() {
      CandyAudio.click();
      document.getElementById('modalGift').style.display = 'none';
    },
    handleBack() {
      if (document.getElementById('modalGift').style.display === 'flex') { this.closeGiftModal(); return true; }
      if (document.getElementById('modalAccount').style.display === 'flex') { this.closeAccountModal(); return true; }
      if (document.getElementById('modalPause').style.display === 'flex') { this.closePause(); return true; }
      if (document.getElementById('modalWin').style.display === 'flex' || document.getElementById('modalLose').style.display === 'flex') {
        this.backToMap();
        return true;
      }
      if (document.getElementById('screen-game').classList.contains('active')) {
        this.openPause();
        return true;
      }
      if (document.getElementById('screen-map').classList.contains('active')) {
        document.getElementById('screen-map').classList.remove('active');
        document.getElementById('screen-title').classList.add('active');
        setWorldBackdrop(1);
        CandyAudio.setSceneMusic('title', 1);
        return true;
      }
      return false;
    }
  };
})();

window.handleNativeBack = () => CandyGame.handleBack();
window.onAppPause = () => {
  if (typeof CandyAudio !== 'undefined' && CandyAudio.pauseBg) CandyAudio.pauseBg();
};
window.onAppResume = () => {
  if (typeof CandyAudio !== 'undefined' && CandyAudio.resumeBg) CandyAudio.resumeBg();
};

document.addEventListener('DOMContentLoaded', () => CandyGame.init());
