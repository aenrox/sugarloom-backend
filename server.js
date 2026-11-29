const path = require('path');
const crypto = require('crypto');
const express = require('express');
const cors = require('cors');
const { createStorage } = require('./storage');
const { ADMIN_HTML } = require('./adminHtml');

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

const PORT = process.env.PORT || 8080;
const JWT_SECRET = process.env.JWT_SECRET || 'sugarloom-aenrox-studios-jwt-key-2026';
const ADMIN_SECRET = process.env.ADMIN_SECRET || 'aenrox2026';

const SHOP_PRICES = {
  hammer: 50,
  swap: 50,
  bomb: 80
};

const storage = createStorage();

// ----------------- CRYPTO AUTH HELPERS -----------------
function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(String(password), salt, 32).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, origHex] = String(stored || '').split(':');
  if (!salt || !origHex) return false;
  const cand = crypto.scryptSync(String(password), salt, 32);
  const orig = Buffer.from(origHex, 'hex');
  return cand.length === orig.length && crypto.timingSafeEqual(cand, orig);
}

function signToken(payload) {
  const body = Buffer.from(JSON.stringify({
    ...payload,
    iat: Date.now()
  })).toString('base64url');
  const sig = crypto.createHmac('sha256', JWT_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifyToken(token) {
  if (!token || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', JWT_SECRET).update(body).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    return JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  } catch (_) {
    return null;
  }
}

function normalizeUsername(raw) {
  return String(raw || '').trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
}

function sanitizeSavePayload(save = {}) {
  const stars = {};
  if (save.stars && typeof save.stars === 'object') {
    for (const [k, v] of Object.entries(save.stars)) {
      const n = Number(v);
      if (Number.isFinite(n) && n >= 0 && n <= 3) stars[String(k)] = Math.floor(n);
    }
  }
  const bestScores = {};
  if (save.bestScores && typeof save.bestScores === 'object') {
    for (const [k, v] of Object.entries(save.bestScores)) {
      const n = Number(v);
      if (Number.isFinite(n) && n >= 0) bestScores[String(k)] = Math.floor(n);
    }
  }
  return {
    unlocked: Math.max(1, Math.min(1000, Math.floor(Number(save.unlocked) || 1))),
    stars,
    bestScores,
    boosters: {
      hammer: Math.max(0, Math.floor(Number(save.boosters?.hammer ?? 3))),
      swap: Math.max(0, Math.floor(Number(save.boosters?.swap ?? 3))),
      bomb: Math.max(0, Math.floor(Number(save.boosters?.bomb ?? 2)))
    },
    tokens: Math.max(0, Math.floor(Number(save.tokens ?? 100)))
  };
}

function mergeSaves(cloud, guest) {
  const mergedStars = { ...(cloud.stars || {}) };
  for (const [k, v] of Object.entries(guest.stars || {})) {
    mergedStars[k] = Math.max(mergedStars[k] || 0, v);
  }
  const mergedScores = { ...(cloud.bestScores || {}) };
  for (const [k, v] of Object.entries(guest.bestScores || {})) {
    mergedScores[k] = Math.max(mergedScores[k] || 0, v);
  }
  return {
    unlocked: Math.max(cloud.unlocked || 1, guest.unlocked || 1),
    stars: mergedStars,
    bestScores: mergedScores,
    boosters: {
      hammer: Math.max(cloud.boosters?.hammer ?? 0, guest.boosters?.hammer ?? 0),
      swap: Math.max(cloud.boosters?.swap ?? 0, guest.boosters?.swap ?? 0),
      bomb: Math.max(cloud.boosters?.bomb ?? 0, guest.boosters?.bomb ?? 0)
    },
    tokens: Math.max(cloud.tokens ?? 100, guest.tokens ?? 0)
  };
}

function publicUserView(doc) {
  const totalStars = Object.values(doc.stars || {}).reduce((a, b) => a + b, 0);
  return {
    username: doc.username,
    displayName: doc.displayName,
    unlocked: doc.unlocked,
    stars: doc.stars || {},
    bestScores: doc.bestScores || {},
    boosters: doc.boosters || { hammer: 3, swap: 3, bomb: 2 },
    tokens: doc.tokens ?? 100,
    totalStars,
    pendingGifts: doc.pendingGifts || [],
    updatedAt: doc.updatedAt
  };
}

function requireAuth(req, res, next) {
  const hdr = req.headers.authorization || '';
  const token = hdr.startsWith('Bearer ') ? hdr.slice(7).trim() : '';
  const claims = verifyToken(token);
  if (!claims || !claims.username) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  req.authUser = claims.username;
  next();
}

function requireAdmin(req, res, next) {
  const key = req.headers['x-admin-key'] || req.query.key || '';
  if (key !== ADMIN_SECRET) {
    return res.status(403).json({ error: 'Invalid admin key' });
  }
  next();
}

// ----------------- PUBLIC & PLAYER ROUTES -----------------
app.get('/health', async (_req, res) => {
  const all = await storage.listUsers();
  res.json({
    ok: true,
    service: 'sugarloom-accounts-backend',
    storage: storage.getMode(),
    usersCount: all.length
  });
});

app.get('/admin', (_req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(ADMIN_HTML);
});

app.post('/api/auth/register', async (req, res) => {
  try {
    const username = normalizeUsername(req.body.username);
    const password = String(req.body.password || '');
    const displayName = String(req.body.displayName || req.body.username || '').trim().slice(0, 28);

    if (username.length < 3 || username.length > 24) {
      return res.status(400).json({ error: 'Username must be 3 to 24 letters/numbers.' });
    }
    if (password.length < 4) {
      return res.status(400).json({ error: 'Password must be at least 4 characters.' });
    }

    const existing = await storage.getUser(username);
    if (existing) {
      return res.status(409).json({ error: 'Username already exists. Please Sign In instead.' });
    }

    const initial = sanitizeSavePayload(req.body.initialSave || {});
    const now = new Date().toISOString();
    const userDoc = {
      username,
      displayName: displayName || username,
      passwordHash: hashPassword(password),
      unlocked: initial.unlocked,
      stars: initial.stars,
      bestScores: initial.bestScores,
      boosters: initial.boosters,
      tokens: Math.max(100, initial.tokens),
      pendingGifts: [{
        id: 'welcome_' + Date.now(),
        addTokens: 50,
        addHammer: 1,
        message: 'Welcome to Sugarloom Cloud Save! +50 Bonus Tokens & +1 Hammer!',
        at: now
      }],
      createdAt: now,
      updatedAt: now
    };
    userDoc.tokens += 50;
    userDoc.boosters.hammer += 1;

    await storage.saveUser(username, userDoc);
    const token = signToken({ username });
    res.status(201).json({ token, user: publicUserView(userDoc) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const username = normalizeUsername(req.body.username);
    const password = String(req.body.password || '');
    const userDoc = await storage.getUser(username);

    if (!userDoc || !verifyPassword(password, userDoc.passwordHash)) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }

    if (req.body.guestSave) {
      const guest = sanitizeSavePayload(req.body.guestSave);
      const merged = mergeSaves(userDoc, guest);
      userDoc.unlocked = merged.unlocked;
      userDoc.stars = merged.stars;
      userDoc.bestScores = merged.bestScores;
      userDoc.boosters = merged.boosters;
      userDoc.updatedAt = new Date().toISOString();
      await storage.saveUser(username, userDoc);
    }

    const token = signToken({ username });
    res.json({ token, user: publicUserView(userDoc) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/me', requireAuth, async (req, res) => {
  const userDoc = await storage.getUser(req.authUser);
  if (!userDoc) return res.status(404).json({ error: 'Account not found' });
  res.json({ user: publicUserView(userDoc) });
});

app.post('/api/sync', requireAuth, async (req, res) => {
  try {
    const userDoc = await storage.getUser(req.authUser);
    if (!userDoc) return res.status(404).json({ error: 'Account not found' });

    const clean = sanitizeSavePayload(req.body.save || {});
    // Keep highest unlocked progress & best stars/scores, while preserving server-side admin gifts if pending
    const mergedStars = { ...(userDoc.stars || {}) };
    for (const [k, v] of Object.entries(clean.stars)) {
      mergedStars[k] = Math.max(mergedStars[k] || 0, v);
    }
    const mergedScores = { ...(userDoc.bestScores || {}) };
    for (const [k, v] of Object.entries(clean.bestScores)) {
      mergedScores[k] = Math.max(mergedScores[k] || 0, v);
    }

    userDoc.unlocked = Math.max(userDoc.unlocked || 1, clean.unlocked);
    userDoc.stars = mergedStars;
    userDoc.bestScores = mergedScores;
    // Preserve server-side admin gifts until client acknowledges them
    if (!Array.isArray(userDoc.pendingGifts) || userDoc.pendingGifts.length === 0) {
      userDoc.boosters = clean.boosters;
      userDoc.tokens = clean.tokens;
    }
    userDoc.updatedAt = new Date().toISOString();

    await storage.saveUser(req.authUser, userDoc);
    res.json({ user: publicUserView(userDoc) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/gifts/ack', requireAuth, async (req, res) => {
  const userDoc = await storage.getUser(req.authUser);
  if (!userDoc) return res.status(404).json({ error: 'Account not found' });

  const ids = new Set(Array.isArray(req.body.giftIds) ? req.body.giftIds : []);
  userDoc.pendingGifts = (userDoc.pendingGifts || []).filter(g => !ids.has(g.id));
  await storage.saveUser(req.authUser, userDoc);
  res.json({ ok: true, remaining: userDoc.pendingGifts.length });
});

app.post('/api/shop/buy', requireAuth, async (req, res) => {
  const item = String(req.body.item || '');
  const price = SHOP_PRICES[item];
  if (!price) return res.status(400).json({ error: 'Invalid shop item' });

  const userDoc = await storage.getUser(req.authUser);
  if (!userDoc) return res.status(404).json({ error: 'Account not found' });
  if ((userDoc.tokens || 0) < price) {
    return res.status(400).json({ error: 'Not enough Gold Tokens!' });
  }

  userDoc.tokens -= price;
  userDoc.boosters = userDoc.boosters || { hammer: 0, swap: 0, bomb: 0 };
  userDoc.boosters[item] = (userDoc.boosters[item] || 0) + 1;
  userDoc.updatedAt = new Date().toISOString();
  await storage.saveUser(req.authUser, userDoc);
  res.json({ user: publicUserView(userDoc) });
});

// ----------------- ADMIN PORTAL ROUTES -----------------
app.get('/api/admin/users', requireAdmin, async (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  let users = await storage.listUsers();
  if (q) {
    users = users.filter(u =>
      (u.username || '').toLowerCase().includes(q) ||
      (u.displayName || '').toLowerCase().includes(q)
    );
  }
  users.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  res.json({
    storage: storage.getMode(),
    users: users.map(u => ({
      ...publicUserView(u),
      pendingGiftsCount: (u.pendingGifts || []).length
    }))
  });
});

function applyGiftToDoc(doc, body) {
  const addTokens = Math.max(0, Math.floor(Number(body.addTokens) || 0));
  const addHammer = Math.max(0, Math.floor(Number(body.addHammer) || 0));
  const addSwap = Math.max(0, Math.floor(Number(body.addSwap) || 0));
  const addBomb = Math.max(0, Math.floor(Number(body.addBomb) || 0));
  const setUnlocked = body.setUnlocked ? Math.max(1, Math.min(1000, Math.floor(Number(body.setUnlocked)))) : null;
  const message = String(body.message || 'Free gift from Aenrox Studios Admin!').slice(0, 140);

  doc.tokens = Math.max(0, (doc.tokens || 0) + addTokens);
  doc.boosters = doc.boosters || { hammer: 0, swap: 0, bomb: 0 };
  doc.boosters.hammer += addHammer;
  doc.boosters.swap += addSwap;
  doc.boosters.bomb += addBomb;
  if (setUnlocked) {
    doc.unlocked = Math.max(doc.unlocked || 1, setUnlocked);
  }
  doc.pendingGifts = doc.pendingGifts || [];
  doc.pendingGifts.push({
    id: `gift_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    addTokens,
    addHammer,
    addSwap,
    addBomb,
    setUnlocked,
    message,
    at: new Date().toISOString()
  });
  doc.updatedAt = new Date().toISOString();
}

app.post('/api/admin/users/:username/grant', requireAdmin, async (req, res) => {
  const username = normalizeUsername(req.params.username);
  const doc = await storage.getUser(username);
  if (!doc) return res.status(404).json({ error: 'Player not found' });

  applyGiftToDoc(doc, req.body || {});
  await storage.saveUser(username, doc);
  res.json({ ok: true, user: publicUserView(doc) });
});

app.post('/api/admin/broadcast-gift', requireAdmin, async (req, res) => {
  const users = await storage.listUsers();
  for (const doc of users) {
    applyGiftToDoc(doc, req.body || {});
    await storage.saveUser(doc.username, doc);
  }
  res.json({ ok: true, updatedCount: users.length });
});

app.post('/api/admin/users/:username/reset-password', requireAdmin, async (req, res) => {
  const username = normalizeUsername(req.params.username);
  const np = String(req.body.newPassword || '');
  if (np.length < 4) return res.status(400).json({ error: 'Password must be >= 4 chars' });

  const doc = await storage.getUser(username);
  if (!doc) return res.status(404).json({ error: 'Player not found' });

  doc.passwordHash = hashPassword(np);
  doc.updatedAt = new Date().toISOString();
  await storage.saveUser(username, doc);
  res.json({ ok: true });
});

storage.init().then((mode) => {
  app.listen(PORT, () => {
    console.log(`Sugarloom Accounts & Admin backend (${mode}) listening on port ${PORT}`);
  });
});
