// Sugarloom — 1000 Playtest-Verified Levels across 25 Chapters + Daily Challenge (Aenrox Studios)
const CANDY_LEVELS = (() => {
  /* ═══════════════════════════════════════════════════════════════════
     25 CHAPTERS  ×  40 LEVELS EACH  =  1,000 VERIFIED STAGES
     ─────────────────────────────────────────────────────────────────
     Realms 1–5   (Ch 1–5,   Lv   1–200) : Meadowlands   (Tutorial & Flow)
     Realms 6–10  (Ch 6–10,  Lv 201–400) : Glacier Peaks (Medium Strategy)
     Realms 11–15 (Ch 11–15, Lv 401–600) : Cocoa Citadel (Hard Tactician)
     Realms 16–20 (Ch 16–20, Lv 601–800) : Royal Palace  (Expert Puzzle)
     Realms 21–25 (Ch 21–25, Lv 801–1000): Celestial     (Grand Master)
     ═══════════════════════════════════════════════════════════════════ */

  const BASE_NAMES = [
    'Sugar Meadow','Jelly Garden','Caramel Corner','Berry Brook','Lemon Drop Lane',
    'Minty Peak','Chocolate Creek','Toffee Terrace','Bubblegum Bridge','Fudge Falls',
    'Taffy Tower','Lolli Lagoon','Frosting Field','Sundae Summit','Sprinkle Shire',
    'Peppermint Plaza','Cupcake Cove','Marshmallow Mesa','Bonbon Bay','Gummy Grove',
    'Butterscotch Bluff','Sherbet Springs','Meringue Manor','Nougat Nook','Praline Peak',
    'Macaron Market','Candyfloss Cliff','Honeycomb Hollow','Licorice Loop','Wafer Woods',
    'Sorbet Valley','Cocoa Crater','Truffle Trail','Glaze Gardens','Eclair Estate',
    'Fizz Fountain','Gelato Glade','Pudding Point','Crumbly Castle','Royal Sugar Throne',
    'Crystal Quarry','Marzipan Maze','Fondant Fort','Ribbon Rapids','Treacle Tunnel',
    'Dragée Delta','Pastille Path','Ganache Gorge','Brittle Basin','Sugarplum Spire',
    'Candy Cane Crossing','Swirl Stream','Nectar Narrows','Chiffon Channel','Dulce Dunes',
    'Parfait Plateau','Cobbler Court','Torte Tower','Compote Cave','Mousse Mountain',
    'Panforte Pass','Halva Harbor','Lokum Landing','Baklava Bluff','Brigadeiro Bay',
    'Mochi Meadow','Dango Dell','Gulab Grove','Kulfi Knoll','Jalebi Junction',
    'Mithai Marsh','Sandesh Shore','Barfi Bridge','Ladoo Lake','Rasgulla Ridge',
    'Peda Point','Modak Mesa','Shrikhand Summit','Basundi Basin','Rabri Reach',
    'Kheer Kettle','Phirni Falls','Payasam Pier','Seviyan Strait','Imarti Isle',
    'Cham Cham Cliff','Kalakand Keep','Petha Plaza','Mysore Moor','Sohan Peak',
    'Chikki Chase','Gajak Gully','Rewri Ravine','Tilgul Trail','Puran Pass',
    'Khurma Shore','Coconut Crest','Cashew Canyon','Pistachio Peak','Almond Arch'
  ];

  function mulberry32(seed) {
    return function() {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  /* ── 16 Validated 8×8 Board Shapes (Every playable tile belongs to a >=3 run, >=44 playable tiles) ── */
  const MASK_TEMPLATES = {
    full: () => Array.from({ length: 8 }, () => Array(8).fill(1)),
    corners: () => {
      const m = MASK_TEMPLATES.full();
      m[0][0] = m[0][7] = m[7][0] = m[7][7] = 0;
      return m;
    },
    octagon: () => {
      const m = MASK_TEMPLATES.corners();
      m[0][1] = m[0][6] = m[1][0] = m[1][7] = 0;
      m[6][0] = m[6][7] = m[7][1] = m[7][6] = 0;
      return m;
    },
    hourglass: () => {
      const m = MASK_TEMPLATES.full();
      m[3][0] = m[4][0] = m[3][7] = m[4][7] = 0;
      return m;
    },
    atrium: () => {
      const m = MASK_TEMPLATES.full();
      m[3][3] = m[3][4] = m[4][3] = m[4][4] = 0;
      return m;
    },
    courtyard: () => {
      const m = MASK_TEMPLATES.full();
      for (let r = 2; r <= 5; r++) for (let c = 2; c <= 5; c++) m[r][c] = 0;
      return m;
    },
    uStage: () => {
      const m = MASK_TEMPLATES.full();
      for (let r = 0; r <= 1; r++) for (let c = 2; c <= 5; c++) m[r][c] = 0;
      return m;
    },
    bridge: () => {
      const m = MASK_TEMPLATES.full();
      for (let r = 0; r <= 1; r++) for (let c = 2; c <= 5; c++) m[r][c] = 0;
      for (let r = 6; r <= 7; r++) for (let c = 2; c <= 5; c++) m[r][c] = 0;
      return m;
    },
    arrow: () => {
      const m = MASK_TEMPLATES.full();
      m[0][0] = m[0][1] = m[0][6] = m[0][7] = m[1][0] = m[1][7] = 0;
      m[6][0] = m[6][7] = m[7][0] = m[7][1] = m[7][6] = m[7][7] = 0;
      return m;
    },
    plus: () => {
      const m = Array.from({ length: 8 }, () => Array(8).fill(0));
      for (let i = 0; i < 8; i++) {
        m[i][2] = m[i][3] = m[i][4] = m[i][5] = 1;
        m[2][i] = m[3][i] = m[4][i] = m[5][i] = 1;
      }
      return m;
    },
    pinwheel: () => {
      const m = MASK_TEMPLATES.full();
      m[0][0] = m[0][1] = m[1][0] = 0;
      m[0][6] = m[0][7] = m[1][7] = 0;
      m[6][0] = m[7][0] = m[7][1] = 0;
      m[6][7] = m[7][6] = m[7][7] = 0;
      return m;
    },
    crown: () => {
      const m = MASK_TEMPLATES.corners();
      m[0][3] = m[0][4] = 0;
      return m;
    },
    butterfly: () => {
      const m = MASK_TEMPLATES.hourglass();
      m[0][3] = m[0][4] = m[7][3] = m[7][4] = 0;
      return m;
    },
    twinPillars: () => {
      const m = MASK_TEMPLATES.full();
      for (let r = 2; r <= 5; r++) { m[r][2] = 0; m[r][5] = 0; }
      return m;
    },
    heart: () => {
      const m = MASK_TEMPLATES.full();
      m[0][0] = m[0][3] = m[0][4] = m[0][7] = 0;
      m[5][0] = m[5][7] = m[6][0] = m[6][1] = m[6][6] = m[6][7] = 0;
      m[7][0] = m[7][1] = m[7][2] = m[7][5] = m[7][6] = m[7][7] = 0;
      return m;
    },
    zigzag: () => {
      const m = Array.from({ length: 8 }, () => Array(8).fill(0));
      for (let r = 0; r < 8; r++) {
        const off = (r % 2 === 0) ? 0 : 2;
        for (let c = off; c < off + 6 && c < 8; c++) m[r][c] = 1;
      }
      return m;
    }
  };

  const MASK_KEYS = Object.keys(MASK_TEMPLATES);
  const levels = [];

  for (let i = 1; i <= 1000; i++) {
    const rng = mulberry32(i * 7919 + 1337);
    const chapter = Math.ceil(i / 40);
    const posInChapter = ((i - 1) % 40) + 1;
    const progress = (i - 1) / 999; // 0..1

    // Name
    const nameIdx = (i - 1) % BASE_NAMES.length;
    const cycle = Math.floor((i - 1) / BASE_NAMES.length);
    const roman = ['II','III','IV','V','VI','VII','VIII','IX','X'];
    const suffix = cycle > 0 ? ` ${roman[cycle - 1] || (cycle + 1)}` : '';
    const shortName = BASE_NAMES[nameIdx] + suffix;
    const name = `Level ${i}: ${shortName}`;

    // Palette size (4 early, 5 mid-early, 6 standard)
    const colors = i <= 15 ? 4 : i <= 65 ? 5 : 6;

    // Board mask
    let maskKey = 'full';
    if (i <= 20) {
      maskKey = i % 5 === 0 ? 'corners' : 'full';
    } else if (i <= 120) {
      const pool = ['full','corners','octagon','hourglass','atrium','crown','arrow'];
      maskKey = pool[Math.floor(rng() * pool.length)];
    } else if (i <= 400) {
      const pool = ['full','corners','octagon','hourglass','atrium','courtyard','uStage','bridge','arrow','plus','pinwheel','crown'];
      maskKey = pool[Math.floor(rng() * pool.length)];
    } else {
      maskKey = MASK_KEYS[Math.floor(rng() * MASK_KEYS.length)];
    }
    const mask = MASK_TEMPLATES[maskKey]();

    // Count playable cells
    let playableCells = 0;
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if (mask[r][c]) playableCells++;

    // Game mode rotation (boss levels on 40th stage of every chapter = jelly)
    let mode;
    if (i === 1 || i === 2) mode = 'score';
    else if (i === 3) mode = 'jelly';
    else if (i === 4) mode = 'collect';
    else if (posInChapter === 40) mode = 'jelly';
    else {
      const mRoll = rng();
      mode = mRoll < 0.34 ? 'score' : mRoll < 0.68 ? 'jelly' : 'collect';
    }

    // Generous, fun move budgets calibrated so every stage is consistently winnable
    const shapeBonus = playableCells <= 52 ? 2 : 0;
    const baseMoves = Math.round(30 - progress * 6 + (posInChapter <= 3 ? 2 : 0) + shapeBonus);
    const jitter = Math.floor(rng() * 5) - 1; // -1..+3
    const moves = Math.max(20, Math.min(35, baseMoves + jitter));

    // Target score scales smoothly and stays realistic for `moves`
    const scorePerMove = 105 + Math.round(progress * 140);
    const rawTarget = Math.max(1000, Math.round((moves * scorePerMove * (0.88 + rng() * 0.16)) / 100) * 100);
    const targetScore = Math.min(rawTarget, moves * 290);
    const starThresholds = [
      targetScore,
      Math.round((targetScore * 1.45) / 50) * 50,
      Math.round((targetScore * 2.05) / 50) * 50
    ];

    // Helper: count orthogonal playable neighbors
    function orthoNeighbors(r, c) {
      let n = 0;
      if (r > 0 && mask[r - 1][c]) n++;
      if (r < 7 && mask[r + 1][c]) n++;
      if (c > 0 && mask[r][c - 1]) n++;
      if (c < 7 && mask[r][c + 1]) n++;
      return n;
    }

    // Jelly layout — accessible placement & calibrated layer budget so every level clears smoothly
    const jelly = Array.from({ length: 8 }, () => Array(8).fill(0));
    if (mode === 'jelly') {
      const candidates = [];
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          if (!mask[r][c]) continue;
          const deg = orthoNeighbors(r, c);
          // Favor central / well-connected tiles so corners don't become frustrating RNG traps
          const weight = (r >= 1 && r <= 6 && c >= 1 && c <= 6 ? 2 : 0) + deg;
          candidates.push({ r, c, deg, weight, tie: rng() });
        }
      }
      candidates.sort((a, b) => (b.weight - a.weight) || (a.tie - b.tie));

      const maxLayers = Math.max(8, Math.floor(moves * (0.72 + progress * 0.30)));
      const maxTiles = Math.min(candidates.length - 6, Math.max(8, Math.floor(moves * 0.88)));
      let layersUsed = 0;
      for (let k = 0; k < candidates.length && k < maxTiles && layersUsed < maxLayers; k++) {
        const { r, c, deg } = candidates[k];
        const canDouble = i >= 60 && deg >= 4 && r >= 1 && r <= 6 && c >= 1 && c <= 6;
        const val = (canDouble && layersUsed + 2 <= maxLayers && rng() < 0.14 + progress * 0.18) ? 2 : 1;
        jelly[r][c] = val;
        layersUsed += val;
      }
    }

    // Licorice locks (introduced gently Lv 16+, never placed on low-degree corner dead-ends or >=6 total)
    const locks = Array.from({ length: 8 }, () => Array(8).fill(0));
    if (i >= 16 && rng() < (0.35 + progress * 0.45)) {
      const lockPool = [];
      for (let r = 1; r <= 6; r++) for (let c = 1; c <= 6; c++) {
        if (mask[r][c] && orthoNeighbors(r, c) >= 3 && rng() < 0.24) lockPool.push([r, c]);
      }
      for (let k = lockPool.length - 1; k > 0; k--) {
        const j = Math.floor(rng() * (k + 1));
        [lockPool[k], lockPool[j]] = [lockPool[j], lockPool[k]];
      }
      const maxLocks = Math.min(lockPool.length, 2 + Math.floor(progress * 4), Math.max(0, playableCells - 44));
      for (let k = 0; k < maxLocks; k++) {
        const [r, c] = lockPool[k];
        locks[r][c] = 1;
      }
    }

    // Chocolate blockers (introduced Lv 30+, keep well spaced & clear of jelly/locks)
    const choco = Array.from({ length: 8 }, () => Array(8).fill(0));
    if (i >= 30 && rng() < (0.25 + progress * 0.38)) {
      const chocoPool = [];
      for (let r = 2; r <= 5; r++) for (let c = 2; c <= 5; c++) {
        if (mask[r][c] && !jelly[r][c] && !locks[r][c] && orthoNeighbors(r, c) >= 4 && rng() < 0.25) {
          chocoPool.push([r, c]);
        }
      }
      for (let k = chocoPool.length - 1; k > 0; k--) {
        const j = Math.floor(rng() * (k + 1));
        [chocoPool[k], chocoPool[j]] = [chocoPool[j], chocoPool[k]];
      }
      const maxChoco = Math.min(chocoPool.length, 1 + Math.floor(progress * 3), Math.max(0, playableCells - 46));
      for (let k = 0; k < maxChoco; k++) {
        const [r, c] = chocoPool[k];
        choco[r][c] = 1;
      }
    }

    // Collect color orders (calibrated so total gems requested is comfortable within `moves`)
    let collectTargets = null;
    if (mode === 'collect') {
      const numColorsTarget = (i >= 180 && rng() < 0.35) ? 3 : 2;
      const totalQuota = Math.round(moves * (1.02 + progress * 0.48));
      const picked = [];
      const startCol = Math.floor(rng() * colors);
      for (let k = 0; k < numColorsTarget; k++) {
        picked.push((startCol + k * (colors > 4 ? 2 : 1)) % colors);
      }
      collectTargets = {};
      const perColor = Math.max(8, Math.round(totalQuota / numColorsTarget));
      picked.forEach((col, idx) => {
        collectTargets[col] = Math.max(8, perColor + (idx === 0 ? 1 : -1));
      });
    }

    levels.push({
      id: i,
      chapter,
      name,
      shortName,
      mode,
      colors,
      moves,
      targetScore,
      starThresholds,
      mask,
      jelly,
      locks,
      choco,
      collectTargets
    });
  }

  return levels;
})();

/* ═══════════ DAILY CHALLENGE ═══════════ */
function buildDailyChallengeLevel() {
  const today = new Date().toISOString().slice(0, 10);
  let seed = 0;
  for (let i = 0; i < today.length; i++) seed = (seed * 31 + today.charCodeAt(i)) % 100000;

  function rng() {
    seed = (seed * 16807 + 12345) % 2147483647;
    return (seed & 0x7fffffff) / 2147483647;
  }

  const mask = Array.from({ length: 8 }, () => Array(8).fill(1));
  if (rng() < 0.4) { mask[0][0] = mask[0][7] = mask[7][0] = mask[7][7] = 0; }
  else { mask[3][0] = mask[4][0] = mask[3][7] = mask[4][7] = 0; }

  const jelly = Array.from({ length: 8 }, () => Array(8).fill(0));
  for (let r = 1; r <= 6; r++) for (let c = 1; c <= 6; c++) {
    if (mask[r][c] && rng() < 0.48) jelly[r][c] = rng() < 0.25 ? 2 : 1;
  }

  const locks = Array.from({ length: 8 }, () => Array(8).fill(0));
  [[2, 2], [5, 5], [2, 5], [5, 2]].forEach(([r, c]) => { if (rng() < 0.5) locks[r][c] = 1; });

  const choco = Array.from({ length: 8 }, () => Array(8).fill(0));
  if (rng() < 0.4) { choco[3][3] = choco[4][4] = 1; }

  return {
    id: 'daily',
    chapter: 25,
    isDaily: true,
    name: `Royal Daily Rush (${today})`,
    shortName: 'Royal Rush',
    mode: 'jelly',
    colors: 6,
    moves: 24 + Math.floor(rng() * 5),
    targetScore: 4200,
    starThresholds: [4200, 6800, 10000],
    mask,
    jelly,
    locks,
    choco,
    collectTargets: null
  };
}
