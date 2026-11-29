// Mobile-friendly Aenrox Studios Admin Console HTML (zero external dependencies)
const ADMIN_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0">
  <title>Sugarloom Admin — Aenrox Studios</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: linear-gradient(160deg, #1E0438 0%, #3B0764 55%, #831843 100%);
      color: #FFF;
      min-height: 100vh;
      padding: 16px;
    }
    .wrap { max-width: 780px; margin: 0 auto; }
    .header {
      display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;
      background: rgba(18, 3, 38, 0.78); border: 1.5px solid rgba(253, 224, 71, 0.45);
      border-radius: 18px; padding: 14px 16px; margin-bottom: 14px;
    }
    .title { font-size: 18px; font-weight: 900; color: #FEF08A; }
    .sub { font-size: 11px; color: #FBCFE8; font-weight: 700; letter-spacing: 0.8px; }
    .card {
      background: rgba(25, 6, 52, 0.84); border: 1.5px solid rgba(255,255,255,0.2);
      border-radius: 18px; padding: 14px; margin-bottom: 12px;
    }
    .row { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
    input, button {
      font-family: inherit; border-radius: 12px; border: 1.5px solid rgba(255,255,255,0.28);
      padding: 10px 12px; font-size: 13px; outline: none;
    }
    input { background: rgba(255,255,255,0.12); color: #FFF; flex: 1; min-width: 120px; }
    input::placeholder { color: rgba(255,255,255,0.55); }
    button {
      background: linear-gradient(180deg, #4ADE80, #16A34A); color: #FFF; font-weight: 900;
      cursor: pointer; border-color: rgba(255,255,255,0.55); white-space: nowrap;
    }
    button.pink { background: linear-gradient(180deg, #F472B6, #DB2777); }
    button.gold { background: linear-gradient(180deg, #FDE047, #EAB308); color: #451A03; }
    button.dark { background: rgba(255,255,255,0.14); }
    button:active { transform: scale(0.97); }
    .user-card {
      background: rgba(255,255,255,0.08); border: 1px solid rgba(253,224,71,0.3);
      border-radius: 16px; padding: 12px; margin-bottom: 10px;
    }
    .u-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
    .u-name { font-size: 15px; font-weight: 900; color: #FEF08A; }
    .u-meta { font-size: 11.5px; color: #E9D5FF; margin: 5px 0 8px; line-height: 1.5; }
    .pill {
      display: inline-block; background: rgba(0,0,0,0.35); border: 1px solid rgba(255,255,255,0.22);
      border-radius: 999px; padding: 3px 9px; font-size: 11px; font-weight: 800; margin: 2px 4px 2px 0;
    }
    .quick-btns { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 8px; }
    .quick-btns button { padding: 7px 10px; font-size: 11.5px; }
    .status { font-size: 12px; font-weight: 800; color: #86EFAC; margin-top: 8px; min-height: 16px; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="header">
      <div>
        <div class="title">👑 AENROX ADMIN PORTAL</div>
        <div class="sub">SUGARLOOM PLAYER ACCOUNTS &amp; FREE TOKEN GIFTS</div>
      </div>
      <div id="storageBadge" class="pill">Connected</div>
    </div>

    <div id="loginBox" class="card">
      <div class="sub" style="margin-bottom:8px;">ENTER ADMIN SECRET KEY</div>
      <div class="row">
        <input id="adminKeyInput" type="password" placeholder="Admin Secret (default: aenrox2026)">
        <button onclick="unlockAdmin()">Unlock Portal</button>
      </div>
      <div id="loginErr" class="status" style="color:#FDA4AF;"></div>
    </div>

    <div id="adminBody" style="display:none;">
      <div class="card">
        <div class="sub" style="margin-bottom:8px;">GLOBAL GIFT BROADCAST (TO ALL PLAYERS)</div>
        <div class="row" style="margin-bottom:8px;">
          <input id="bcTokens" type="number" placeholder="Tokens e.g. 500" value="250">
          <input id="bcHammers" type="number" placeholder="Hammers" value="2">
          <input id="bcBombs" type="number" placeholder="Bombs" value="1">
        </div>
        <div class="row">
          <input id="bcMsg" type="text" placeholder="Gift note" value="Free Gift from Aenrox Studios!">
          <button class="gold" onclick="broadcastGift()">🎁 Gift All Players</button>
        </div>
        <div id="globalStatus" class="status"></div>
      </div>

      <div class="card">
        <div class="row">
          <input id="searchInput" type="text" placeholder="Search player username or name..." oninput="loadUsers()">
          <button class="dark" onclick="loadUsers()">↻ Refresh</button>
        </div>
      </div>

      <div id="usersList"></div>
    </div>
  </div>

  <script>
    let adminKey = localStorage.getItem('sugarloom_admin_key') || '';
    if (adminKey) {
      document.getElementById('adminKeyInput').value = adminKey;
      unlockAdmin();
    }

    async function unlockAdmin() {
      adminKey = document.getElementById('adminKeyInput').value.trim();
      if (!adminKey) return;
      const res = await fetch('/api/admin/users', { headers: { 'x-admin-key': adminKey } });
      if (!res.ok) {
        document.getElementById('loginErr').textContent = 'Invalid admin secret key.';
        return;
      }
      localStorage.setItem('sugarloom_admin_key', adminKey);
      document.getElementById('loginBox').style.display = 'none';
      document.getElementById('adminBody').style.display = 'block';
      const data = await res.json();
      document.getElementById('storageBadge').textContent = (data.storage || 'db').toUpperCase() + ' • ' + data.users.length + ' Players';
      renderUsers(data.users);
    }

    async function loadUsers() {
      const q = encodeURIComponent(document.getElementById('searchInput').value.trim());
      const res = await fetch('/api/admin/users?q=' + q, { headers: { 'x-admin-key': adminKey } });
      if (!res.ok) return;
      const data = await res.json();
      document.getElementById('storageBadge').textContent = (data.storage || 'db').toUpperCase() + ' • ' + data.users.length + ' Players';
      renderUsers(data.users);
    }

    async function grant(username, payload) {
      const msg = prompt('Optional gift message for ' + username + ':', payload.message || 'Free gift from Aenrox Admin!');
      if (msg === null) return;
      payload.message = msg;
      const res = await fetch('/api/admin/users/' + encodeURIComponent(username) + '/grant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-admin-key': adminKey },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        loadUsers();
      } else {
        alert('Failed updating user');
      }
    }

    async function customGrant(username) {
      const tk = parseInt(prompt('Free Tokens to add (can be 0):', '500') || '0', 10) || 0;
      const hm = parseInt(prompt('Free Hammers to add:', '3') || '0', 10) || 0;
      const sw = parseInt(prompt('Free Switches to add:', '3') || '0', 10) || 0;
      const bm = parseInt(prompt('Free Star Bombs to add:', '2') || '0', 10) || 0;
      const lvlRaw = prompt('Unlock up to Level (leave blank to keep current):', '');
      const payload = { addTokens: tk, addHammer: hm, addSwap: sw, addBomb: bm, message: 'Special VIP Gift from Aenrox Studios!' };
      if (lvlRaw && parseInt(lvlRaw, 10) >= 1) payload.setUnlocked = Math.min(1000, parseInt(lvlRaw, 10));
      const res = await fetch('/api/admin/users/' + encodeURIComponent(username) + '/grant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-admin-key': adminKey },
        body: JSON.stringify(payload)
      });
      if (res.ok) loadUsers();
    }

    async function resetPwd(username) {
      const np = prompt('Enter new password for ' + username + ' (min 4 chars):');
      if (!np || np.length < 4) return;
      const res = await fetch('/api/admin/users/' + encodeURIComponent(username) + '/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-admin-key': adminKey },
        body: JSON.stringify({ newPassword: np })
      });
      if (res.ok) alert('Password updated for ' + username);
    }

    async function broadcastGift() {
      const payload = {
        addTokens: parseInt(document.getElementById('bcTokens').value || '0', 10) || 0,
        addHammer: parseInt(document.getElementById('bcHammers').value || '0', 10) || 0,
        addBomb: parseInt(document.getElementById('bcBombs').value || '0', 10) || 0,
        message: document.getElementById('bcMsg').value.trim() || 'Free Gift from Aenrox Studios!'
      };
      const res = await fetch('/api/admin/broadcast-gift', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-admin-key': adminKey },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        const d = await res.json();
        document.getElementById('globalStatus').textContent = 'Sent gift to ' + d.updatedCount + ' accounts!';
        loadUsers();
      }
    }

    function renderUsers(users) {
      const box = document.getElementById('usersList');
      if (!users.length) {
        box.innerHTML = '<div class="card">No player accounts registered yet.</div>';
        return;
      }
      box.innerHTML = users.map(u => \`
        <div class="user-card">
          <div class="u-top">
            <div class="u-name">👤 \${u.displayName} <span style="opacity:.75;font-size:12px;">(@\${u.username})</span></div>
            <span class="pill">Stage \${u.unlocked}/1000</span>
          </div>
          <div class="u-meta">
            <span class="pill">🪙 \${u.tokens} Tokens</span>
            <span class="pill">★ \${u.totalStars} Stars</span>
            <span class="pill">🔨 \${u.boosters.hammer}</span>
            <span class="pill">🔄 \${u.boosters.swap}</span>
            <span class="pill">🌈 \${u.boosters.bomb}</span>
            \${u.pendingGiftsCount ? \`<span class="pill" style="border-color:#4ADE80;color:#86EFAC;">🎁 \${u.pendingGiftsCount} Pending</span>\` : ''}
          </div>
          <div class="quick-btns">
            <button class="gold" onclick="grant('\${u.username}', {addTokens:100, message:'+100 Free Tokens from Aenrox!'})">+100 🪙</button>
            <button class="gold" onclick="grant('\${u.username}', {addTokens:500, message:'+500 VIP Tokens from Aenrox!'})">+500 🪙</button>
            <button onclick="grant('\${u.username}', {addHammer:3, addSwap:3, addBomb:2, message:'Free Booster Pack from Aenrox!'})">+Booster Pack</button>
            <button class="pink" onclick="grant('\${u.username}', {setUnlocked:1000, message:'All 1000 Stages Unlocked by Admin!'})">Unlock Lv 1000</button>
            <button class="dark" onclick="customGrant('\${u.username}')">Custom Gift</button>
            <button class="dark" onclick="resetPwd('\${u.username}')">Reset Pass</button>
          </div>
        </div>
      \`).join('');
    }
  </script>
</body>
</html>`;

module.exports = { ADMIN_HTML };
