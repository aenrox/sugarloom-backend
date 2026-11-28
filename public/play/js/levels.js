// 40 Progressive Levels + Daily Challenge Generator (Classic Candy Pop)
const CANDY_LEVELS = (() => {
  const NAMES = [
    'Sugar Meadow', 'Jelly Garden', 'Caramel Corner', 'Berry Brook', 'Lemon Drop Lane',
    'Minty Peak', 'Chocolate Creek', 'Toffee Terrace', 'Bubblegum Bridge', 'Fudge Falls',
    'Taffy Tower', 'Lolli Lagoon', 'Frosting Field', 'Sundae Summit', 'Sprinkle Shire',
    'Peppermint Plaza', 'Cupcake Cove', 'Marshmallow Mesa', 'Bonbon Bay', 'Gummy Grove',
    'Butterscotch Bluff', 'Sherbet Springs', 'Meringue Manor', 'Nougat Nook', 'Praline Peak',
    'Macaron Market', 'Candyfloss Cliff', 'Honeycomb Hollow', 'Licorice Loop', 'Wafer Woods',
    'Sorbet Valley', 'Cocoa Crater', 'truffle Trail', 'Glaze Gardens', 'Eclair Estate',
    'Fizz Fountain', 'Gelato Glade', 'Pudding Point', 'Crumbly Castle', 'Royal Sugar Throne'
  ];

  // Board masks (8x8): 1 = playable, 0 = void cutout
  function buildMask(id) {
    const m = Array.from({ length: 8 }, () => Array(8).fill(1));
    if (id % 5 === 3) {
      // Corner cutouts (rounded diamond)
      m[0][0] = m[0][7] = m[7][0] = m[7][7] = 0;
    } else if (id % 6 === 4) {
      // Center hourglass notches
      m[3][0] = m[4][0] = m[3][7] = m[4][7] = 0;
    } else if (id % 8 === 0) {
      // Crown corners + top pinch
      m[0][0] = m[0][7] = m[7][0] = m[7][7] = 0;
      m[0][1] = m[0][6] = 0;
    }
    return m;
  }

  const levels = [];
  for (let i = 1; i <= 40; i++) {
    const mask = buildMask(i);
    const colors = i <= 4 ? 5 : 6;
    const moves = Math.max(16, 26 - Math.floor(i / 6) + (i % 3 === 0 ? 4 : 0));

    // Rotate level objectives: score, jelly, collect
    let mode = 'score';
    if (i === 1) mode = 'score';
    else if (i % 3 === 2 || i === 2) mode = 'jelly';
    else if (i % 3 === 0) mode = 'collect';
    else mode = i > 10 && i % 2 === 0 ? 'jelly' : 'score';

    const targetScore = 1500 + (i - 1) * 420;
    const starThresholds = [
      targetScore,
      Math.round(targetScore * 1.65),
      Math.round(targetScore * 2.45)
    ];

    const jelly = Array.from({ length: 8 }, () => Array(8).fill(0));
    const locks = Array.from({ length: 8 }, () => Array(8).fill(0));
    const choco = Array.from({ length: 8 }, () => Array(8).fill(0));

    if (mode === 'jelly') {
      const rStart = i < 8 ? 2 : 1;
      const rEnd = i < 8 ? 5 : 6;
      for (let r = rStart; r <= rEnd; r++) {
        for (let c = 1; c <= 6; c++) {
          if (mask[r][c] && ((r + c + i) % (i > 16 ? 1 : 2) === 0 || (r >= 2 && r <= 5 && c >= 2 && c <= 5))) {
            jelly[r][c] = (i >= 12 && r >= 3 && r <= 4 && c >= 3 && c <= 4) ? 2 : 1;
          }
        }
      }
    }

    // Licorice cages from Level 6+
    if (i >= 6 && i % 2 === 0) {
      const lockPts = [[2, 2], [2, 5], [5, 2], [5, 5]];
      lockPts.slice(0, i > 18 ? 4 : 2).forEach(([r, c]) => {
        if (mask[r][c]) locks[r][c] = 1;
      });
    }

    // Dark chocolate blockers from Level 8+
    if (i >= 8 && i % 4 === 0) {
      const chocoPts = [[3, 3], [3, 4], [4, 3], [4, 4]];
      chocoPts.slice(0, i > 20 ? 4 : 2).forEach(([r, c]) => {
        if (mask[r][c] && !jelly[r][c]) choco[r][c] = 1;
      });
    }

    let collectTargets = null;
    if (mode === 'collect') {
      const baseQty = 14 + Math.min(20, Math.floor(i * 0.7));
      const c1 = (i * 2) % colors;
      const c2 = (i * 2 + 1) % colors;
      collectTargets = { [c1]: baseQty, [c2]: baseQty };
      if (i >= 18) {
        const c3 = (i * 2 + 2) % colors;
        collectTargets[c3] = Math.round(baseQty * 0.8);
      }
    }

    const name = NAMES[i - 1] || `Sugar Stage ${i}`;
    const chapter = i <= 10 ? 1 : i <= 20 ? 2 : i <= 30 ? 3 : 4;
    levels.push({
      id: i,
      chapter,
      name: `Level ${i}: ${name.charAt(0).toUpperCase() + name.slice(1)}`,
      shortName: name.charAt(0).toUpperCase() + name.slice(1),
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

function buildDailyChallengeLevel() {
  const today = new Date().toISOString().slice(0, 10);
  let seed = 0;
  for (let i = 0; i < today.length; i++) seed = (seed * 31 + today.charCodeAt(i)) % 100000;

  const mask = Array.from({ length: 8 }, () => Array(8).fill(1));
  if (seed % 2 === 0) {
    mask[0][0] = mask[0][7] = mask[7][0] = mask[7][7] = 0;
  } else {
    mask[3][0] = mask[4][0] = mask[3][7] = mask[4][7] = 0;
  }

  const jelly = Array.from({ length: 8 }, () => Array(8).fill(0));
  for (let r = 1; r <= 6; r++) {
    for (let c = 1; c <= 6; c++) {
      if (mask[r][c] && ((r + c + seed) % 2 === 0)) {
        jelly[r][c] = (r >= 3 && r <= 4 && c >= 3 && c <= 4) ? 2 : 1;
      }
    }
  }

  const locks = Array.from({ length: 8 }, () => Array(8).fill(0));
  locks[2][2] = 1;
  locks[5][5] = 1;

  return {
    id: 'daily',
    chapter: 4,
    isDaily: true,
    name: `Royal Daily Rush (${today})`,
    shortName: 'Royal Rush',
    mode: 'jelly',
    colors: 6,
    moves: 24,
    targetScore: 4500,
    starThresholds: [4500, 7500, 11000],
    mask,
    jelly,
    locks,
    choco: Array.from({ length: 8 }, () => Array(8).fill(0)),
    collectTargets: null
  };
}
