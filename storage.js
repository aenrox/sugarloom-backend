const fs = require('fs');
const path = require('path');

/**
 * Dual-mode storage adapter:
 * - Uses Google Cloud Firestore automatically when running on Cloud Run / GCP with Firestore available.
 * - Falls back seamlessly to atomic local JSON persistence (data/glazeborne-db.json) for Render or local dev.
 */
function createStorage() {
  const dataDir = path.join(__dirname, 'data');
  const dbPath = path.join(dataDir, 'glazeborne-db.json');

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
      // Quick connectivity probe
      await db.collection('glazeborne_users').limit(1).get();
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
    if (mode === 'firestore' && firestore) {
      const snap = await firestore.collection('glazeborne_users').doc(usernameKey).get();
      return snap.exists ? snap.data() : null;
    }
    return usersCache.get(usernameKey) || null;
  }

  async function saveUser(usernameKey, userDoc) {
    if (mode === 'firestore' && firestore) {
      await firestore.collection('glazeborne_users').doc(usernameKey).set(userDoc);
      return userDoc;
    }
    usersCache.set(usernameKey, userDoc);
    saveJson();
    return userDoc;
  }

  async function listUsers() {
    if (mode === 'firestore' && firestore) {
      const snap = await firestore.collection('glazeborne_users').get();
      return snap.docs.map(d => d.data());
    }
    return Array.from(usersCache.values());
  }

  return { init, getMode, getUser, saveUser, listUsers };
}

module.exports = { createStorage };
