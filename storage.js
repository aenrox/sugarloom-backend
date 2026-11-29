const fs = require('fs');
const path = require('path');

/**
 * Tri-mode storage adapter:
 * 1. PostgreSQL (DATABASE_URL) — permanent cloud persistence on Render / any host.
 * 2. Google Cloud Firestore — automatic when running on Cloud Run / GCP.
 * 3. Atomic local JSON persistence (data/sugarloom-db.json) — local dev fallback.
 */
function createStorage() {
  const dataDir = path.join(__dirname, 'data');
  const dbPath = path.join(dataDir, 'sugarloom-db.json');

  let pgPool = null;
  let firestore = null;
  let mode = 'json';
  let usersCache = new Map();

  function loadJson() {
    try {
      if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
      if (fs.existsSync(dbPath)) {
        const raw = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
        if (raw && raw.users && typeof raw.users === 'object') {
          Object.entries(raw.users).forEach(([k, v]) => usersCache.set(k, v));
        }
      }
    } catch (err) {
      console.error('Failed loading local JSON DB:', err.message);
    }
  }

  function saveJson() {
    try {
      if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
      const obj = { users: Object.fromEntries(usersCache) };
      const tmp = dbPath + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(obj, null, 2), 'utf8');
      fs.renameSync(tmp, dbPath);
    } catch (err) {
      console.error('Failed saving local JSON DB:', err.message);
    }
  }

  async function init() {
    loadJson();

    // 1. PostgreSQL if DATABASE_URL is configured (Render Postgres / Neon / Supabase)
    if (process.env.DATABASE_URL) {
      try {
        const { Pool } = require('pg');
        const pool = new Pool({
          connectionString: process.env.DATABASE_URL,
          ssl: process.env.DATABASE_URL.includes('localhost') ? false : { rejectUnauthorized: false }
        });
        await pool.query(`
          CREATE TABLE IF NOT EXISTS sugarloom_users (
            username TEXT PRIMARY KEY,
            doc JSONB NOT NULL,
            updated_at TIMESTAMPTZ DEFAULT NOW()
          )
        `);
        pgPool = pool;
        mode = 'postgres';
        console.log('Storage initialized: PostgreSQL');
        return mode;
      } catch (err) {
        console.warn('PostgreSQL unavailable, falling back:', err.message);
      }
    }

    // 2. Google Cloud Firestore if running on GCP
    const shouldTryFirestore = Boolean(
      process.env.USE_FIRESTORE === '1' ||
      process.env.K_SERVICE ||
      process.env.GOOGLE_CLOUD_PROJECT
    );
    if (!shouldTryFirestore) return mode;

    try {
      const { Firestore } = require('@google-cloud/firestore');
      const db = new Firestore({
        projectId: process.env.GOOGLE_CLOUD_PROJECT || undefined,
        ignoreUndefinedProperties: true
      });
      await db.collection('sugarloom_users').limit(1).get();
      firestore = db;
      mode = 'firestore';
      console.log('Storage initialized: Google Cloud Firestore');
    } catch (err) {
      console.warn('Firestore unavailable, using JSON persistence:', err.message);
      mode = 'json';
    }
    return mode;
  }

  function getMode() {
    return mode;
  }

  async function getUser(usernameKey) {
    if (mode === 'postgres' && pgPool) {
      const { rows } = await pgPool.query('SELECT doc FROM sugarloom_users WHERE username = $1', [usernameKey]);
      return rows[0] ? rows[0].doc : null;
    }
    if (mode === 'firestore' && firestore) {
      const snap = await firestore.collection('sugarloom_users').doc(usernameKey).get();
      return snap.exists ? snap.data() : null;
    }
    return usersCache.get(usernameKey) || null;
  }

  async function saveUser(usernameKey, userDoc) {
    if (mode === 'postgres' && pgPool) {
      await pgPool.query(
        `INSERT INTO sugarloom_users (username, doc, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (username) DO UPDATE SET doc = EXCLUDED.doc, updated_at = NOW()`,
        [usernameKey, JSON.stringify(userDoc)]
      );
      return userDoc;
    }
    if (mode === 'firestore' && firestore) {
      await firestore.collection('sugarloom_users').doc(usernameKey).set(userDoc);
      return userDoc;
    }
    usersCache.set(usernameKey, userDoc);
    saveJson();
    return userDoc;
  }

  async function listUsers() {
    if (mode === 'postgres' && pgPool) {
      const { rows } = await pgPool.query('SELECT doc FROM sugarloom_users');
      return rows.map(r => r.doc);
    }
    if (mode === 'firestore' && firestore) {
      const snap = await firestore.collection('sugarloom_users').get();
      return snap.docs.map(d => d.data());
    }
    return Array.from(usersCache.values());
  }

  return { init, getMode, getUser, saveUser, listUsers };
}

module.exports = { createStorage };
