// Zero-dependency Supabase Online Server & Anti-Cheat RPC Economy Bridge
// Project: https://ivdyverdicqzmztwwjsp.supabase.co
'use strict';

const SUPABASE_CONFIG = Object.freeze({
  url: 'https://ivdyverdicqzmztwwjsp.supabase.co',
  publishableKey: 'sb_publishable_BBpXQn-KuVn0x1IpY68Ijw_ECBUCnsL',
  sessionKey: 'switchbreaker_sb_session_v1'
});

const SupabaseOnline = (function createSupabaseOnlineClient() {
  let _session = null;
  let _status = 'connecting'; // 'connecting' | 'online' | 'auth_required' | 'sql_missing' | 'offline'
  let _lastError = '';
  let _lastSyncAt = 0;
  let _bootstrapped = false;
  let _spendChain = Promise.resolve();
  let _spendQueued = 0;
  const _claimInFlight = new Set();
  let _flushInFlight = false;
  let _cloudSaveInFlight = false;
  let _lastCloudSaveJson = '';
  let _saveTimer = null;
  let _combatTimer = null;
  let _tamperTimer = null;
  let _lastCombatFlushTs = 0;
  let _unreadMailCount = 0;
  let _lastLbSyncTs = 0;

  // Format non-negative finite numbers safely for Postgres `numeric` (handles 1e20+ without overflow/scientific issues)
  function _toSqlNumeric(n) {
    const v = Number(n);
    if (!Number.isFinite(v) || v <= 0) return 0;
    const f = Math.floor(v);
    if (f < 1e15) return f;
    try {
      return f.toLocaleString('fullwide', { useGrouping: false });
    } catch (e) {
      return String(f);
    }
  }

  function _localDateKey() {
    if (typeof getLocalDateKey === 'function') return getLocalDateKey();
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  // Authoritative server balances (single source of truth when online)
  const _authWallet = { gold: 2500, diamond: 400, xmasCookies: 0, maxStage: 1 };
  // Optimistic local delta earned since last combat batch flush (strictly bounded)
  const _pendingOptimistic = { gold: 0, diamond: 0, xmasCookies: 0 };
  const _combatQueue = {
    mobKills: 0,
    bossKills: 0,
    xmasFloor: 0,
    xmasKills: 0,
    xmasHands: 0,
    dungeonMobs: 0,
    dungeonId: null
  };

  function _uuid() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      return (c === 'x' ? r : ((r & 0x3) | 0x8)).toString(16);
    });
  }

  function _loadStoredSession() {
    try {
      const raw = localStorage.getItem(SUPABASE_CONFIG.sessionKey);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.access_token || !parsed.user || !parsed.user.id) return null;
      return parsed;
    } catch (e) {
      return null;
    }
  }

  function _saveSession(sess) {
    _session = sess || null;
    try {
      if (_session) localStorage.setItem(SUPABASE_CONFIG.sessionKey, JSON.stringify(_session));
      else localStorage.removeItem(SUPABASE_CONFIG.sessionKey);
    } catch (e) {}
  }

  function _normalizeSession(raw) {
    if (!raw || !raw.access_token || !raw.user || !raw.user.id) return null;
    const expSec = typeof raw.expires_at === 'number'
      ? raw.expires_at
      : Math.floor(Date.now() / 1000) + Math.max(60, Number(raw.expires_in) || 3600);
    return {
      access_token: raw.access_token,
      refresh_token: raw.refresh_token || '',
      expires_at: expSec,
      user: {
        id: raw.user.id,
        email: raw.user.email || '',
        is_anonymous: Boolean(raw.user.is_anonymous)
      }
    };
  }

  function _notifyStatusUi() {
    if (typeof document === 'undefined') return;
    const lbl = document.getElementById('cloud-label');
    const btn = document.getElementById('btn-cloud');
    if (lbl) {
      if (_status === 'online') lbl.textContent = 'ACCOUNT: ON';
      else if (_status === 'auth_required') lbl.textContent = 'SIGN IN';
      else if (_status === 'sql_missing') lbl.textContent = 'ACCOUNT: !';
      else if (_status === 'connecting') lbl.textContent = 'ACCOUNT...';
      else lbl.textContent = 'OFFLINE';
    }
    if (btn) {
      btn.classList.toggle('cloud-online', _status === 'online');
      btn.classList.toggle('cloud-warn', _status === 'auth_required' || _status === 'sql_missing');
    }
    if (typeof activeModal !== 'undefined' && activeModal === 'cloud' && typeof renderModalContent === 'function') {
      renderModalContent('cloud');
    }
  }

  function _setStatus(st, err = '') {
    _status = st;
    _lastError = err || '';
    _notifyStatusUi();
  }

  async function _authFetch(path, body, useBearer = false) {
    const headers = {
      apikey: SUPABASE_CONFIG.publishableKey,
      'Content-Type': 'application/json'
    };
    if (useBearer && _session && _session.access_token) {
      headers.Authorization = `Bearer ${_session.access_token}`;
    }
    const res = await fetch(`${SUPABASE_CONFIG.url}${path}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body || {})
    });
    const text = await res.text();
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch (e) {}
    return { ok: res.ok, status: res.status, data: json, raw: text };
  }

  async function _ensureValidToken() {
    if (!_session || !_session.access_token) return false;
    const nowSec = Math.floor(Date.now() / 1000);
    if (_session.expires_at && nowSec < _session.expires_at - 90) return true;
    if (!_session.refresh_token) return false;
    try {
      const r = await _authFetch('/auth/v1/token?grant_type=refresh_token', {
        refresh_token: _session.refresh_token
      }, false);
      if (r.ok && r.data && r.data.access_token) {
        _saveSession(_normalizeSession(r.data));
        return true;
      }
      _saveSession(null);
      _setStatus('auth_required', 'Session expired — sign in again.');
      return false;
    } catch (e) {
      return false;
    }
  }

  async function _rpc(fnName, params, keepalive = false, suppressSqlMissing = false) {
    const valid = await _ensureValidToken();
    if (!valid || !_session || !_session.access_token) {
      return { ok: false, status: 401, code: 'UNAUTHENTICATED', error: 'Not signed in' };
    }
    try {
      const res = await fetch(`${SUPABASE_CONFIG.url}/rest/v1/rpc/${fnName}`, {
        method: 'POST',
        keepalive: Boolean(keepalive),
        headers: {
          apikey: SUPABASE_CONFIG.publishableKey,
          Authorization: `Bearer ${_session.access_token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(params || {})
      });
      const text = await res.text();
      let data = null;
      try { data = text ? JSON.parse(text) : null; } catch (e) {}
      if (!res.ok) {
        const code = (data && (data.code || data.error_code)) || String(res.status);
        const msg = (data && (data.message || data.error || data.hint)) || text || `HTTP ${res.status}`;
        if (!suppressSqlMissing && (res.status === 404 || code === 'PGRST202' || code === '42P01')) {
          _setStatus('sql_missing', 'Realm server is currently under maintenance.');
        }
        return { ok: false, status: res.status, code, error: msg, data };
      }
      return { ok: true, status: res.status, data };
    } catch (e) {
      return { ok: false, status: 0, code: 'NETWORK', error: e.message || 'Network error' };
    }
  }

  function applyServerWallet(w) {
    if (!w || typeof w !== 'object') return;
    if (w.gold !== undefined && w.gold !== null && Number.isFinite(Number(w.gold))) {
      _authWallet.gold = Math.max(0, Math.floor(Number(w.gold)));
      if (typeof state !== 'undefined') state.gold = _authWallet.gold;
    }
    if (w.diamond !== undefined && w.diamond !== null && Number.isFinite(Number(w.diamond))) {
      _authWallet.diamond = Math.max(0, Math.floor(Number(w.diamond)));
      if (typeof state !== 'undefined') state.diamond = _authWallet.diamond;
    }
    if (w.xmas_cookies !== undefined && w.xmas_cookies !== null && Number.isFinite(Number(w.xmas_cookies))) {
      _authWallet.xmasCookies = Math.max(0, Math.floor(Number(w.xmas_cookies)));
      if (typeof state !== 'undefined') state.xmasCookies = _authWallet.xmasCookies;
    }
    if (typeof w.max_stage === 'number' && Number.isFinite(w.max_stage)) {
      _authWallet.maxStage = Math.max(1, Math.floor(w.max_stage));
    }
    if (w.last_afk_claim_at && typeof state !== 'undefined') {
      const ts = Date.parse(w.last_afk_claim_at);
      if (Number.isFinite(ts) && ts > 0) state.lastAfkClaimTs = ts;
    }
    _pendingOptimistic.gold = 0;
    _pendingOptimistic.diamond = 0;
    _pendingOptimistic.xmasCookies = 0;
    _lastSyncAt = Date.now();
    if (typeof syncHud === 'function') syncHud();
  }

  function enforceWalletIntegrity() {
    if (!isOnlineReady() || typeof state === 'undefined') return;
    // Allow tiny IEEE-754 relative rounding tolerance at high endgame exponents (1e25+)
    const maxGold = _authWallet.gold * 1.0001 + Math.max(0, _pendingOptimistic.gold) * 1.0001 + 10;
    const maxDia = _authWallet.diamond + Math.max(0, _pendingOptimistic.diamond) + 5;
    const maxCk = _authWallet.xmasCookies + Math.max(0, _pendingOptimistic.xmasCookies) + 5;
    let snapped = false;
    if (!Number.isFinite(state.gold) || state.gold > maxGold || state.gold < 0) {
      state.gold = _authWallet.gold;
      snapped = true;
    }
    if (!Number.isFinite(state.diamond) || state.diamond > maxDia || state.diamond < 0) {
      state.diamond = _authWallet.diamond;
      snapped = true;
    }
    if (!Number.isFinite(state.xmasCookies) || state.xmasCookies > maxCk || state.xmasCookies < 0) {
      state.xmasCookies = _authWallet.xmasCookies;
      snapped = true;
    }
    if (snapped) {
      if (typeof syncHud === 'function') syncHud();
      if (typeof showToast === 'function') showToast('Treasury synced!');
    }
  }

  function _hasPendingCombat() {
    return (
      _combatQueue.mobKills > 0 ||
      _combatQueue.bossKills > 0 ||
      _combatQueue.xmasKills > 0 ||
      _combatQueue.xmasHands > 0 ||
      _combatQueue.dungeonMobs > 0
    );
  }

  function queueCombatDelta(d) {
    if (!d || typeof d !== 'object') return;
    if (d.mobKills) _combatQueue.mobKills += Math.max(0, Math.floor(d.mobKills));
    if (d.bossKills) _combatQueue.bossKills += Math.max(0, Math.floor(d.bossKills));
    if (d.xmasFloor) _combatQueue.xmasFloor = Math.max(_combatQueue.xmasFloor, Math.floor(d.xmasFloor));
    if (d.xmasKills) _combatQueue.xmasKills += Math.max(0, Math.floor(d.xmasKills));
    if (d.xmasHands) _combatQueue.xmasHands += Math.max(0, Math.floor(d.xmasHands));
    if (d.dungeonMobs) _combatQueue.dungeonMobs += Math.max(0, Math.floor(d.dungeonMobs));
    if (d.dungeonId) _combatQueue.dungeonId = d.dungeonId;
    if (d.optGold) _pendingOptimistic.gold += Math.max(0, Number(d.optGold) || 0);
    if (d.optDia) _pendingOptimistic.diamond += Math.max(0, Number(d.optDia) || 0);
    if (d.optCookies) _pendingOptimistic.xmasCookies += Math.max(0, Number(d.optCookies) || 0);
    if ((d.bossKills || d.xmasHands) && isOnlineReady()) {
      flushCombatBatch(false);
    }
  }

  async function flushCombatBatch(force = false) {
    if (!isOnlineReady() || _flushInFlight || !_hasPendingCombat()) return { ok: true };
    const now = Date.now();
    if (!force && now - _lastCombatFlushTs < 800) return { ok: true };
    _flushInFlight = true;
    const snap = { ..._combatQueue };
    _combatQueue.mobKills = 0;
    _combatQueue.bossKills = 0;
    _combatQueue.xmasFloor = 0;
    _combatQueue.xmasKills = 0;
    _combatQueue.xmasHands = 0;
    _combatQueue.dungeonMobs = 0;
    _combatQueue.dungeonId = null;

    const r = await _rpc('rpc_claim_combat_batch', {
      p_tx_id: _uuid(),
      p_stage: typeof state !== 'undefined' ? (state.stage || 1) : 1,
      p_mob_kills: snap.mobKills,
      p_boss_kills: snap.bossKills,
      p_xmas_floor: snap.xmasFloor,
      p_xmas_kills: snap.xmasKills,
      p_xmas_hands: snap.xmasHands,
      p_dungeon_mobs: snap.dungeonMobs,
      p_dungeon_id: snap.dungeonId
    });
    _flushInFlight = false;
    _lastCombatFlushTs = Date.now();

    if (r.ok && r.data && r.data.ok) {
      applyServerWallet(r.data);
      return r.data;
    }
    if (r.data && r.data.error === 'RATE_LIMITED') {
      // Re-queue to flush on the next tick cleanly
      _combatQueue.mobKills += snap.mobKills;
      _combatQueue.bossKills += snap.bossKills;
      _combatQueue.xmasFloor = Math.max(_combatQueue.xmasFloor, snap.xmasFloor);
      _combatQueue.xmasKills += snap.xmasKills;
      _combatQueue.xmasHands += snap.xmasHands;
      _combatQueue.dungeonMobs += snap.dungeonMobs;
      _combatQueue.dungeonId = _combatQueue.dungeonId || snap.dungeonId;
      return r.data;
    }
    if (r.data && r.data.gold !== undefined) applyServerWallet(r.data);
    return r.data || { ok: false };
  }

  function spendVerified(reason, costs, meta, onApproved) {
    if (!isOnlineReady()) {
      if (typeof onApproved === 'function') onApproved({ ok: true, serverAuthoritative: false });
      return Promise.resolve(true);
    }
    // Cap queued rapid-click spends so hold-to-upgrade stays responsive without piling up infinitely
    if (_spendQueued >= 6) return Promise.resolve(false);
    _spendQueued++;
    const runTask = async () => {
      try {
        enforceWalletIntegrity();
        if (_hasPendingCombat() && Date.now() - _lastCombatFlushTs >= 700) {
          await flushCombatBatch(true);
        }
        const c = costs || {};
        const r = await _rpc('rpc_spend_currency', {
          p_tx_id: _uuid(),
          p_reason: reason,
          p_gold: _toSqlNumeric(c.gold),
          p_diamond: Math.max(0, Math.floor(Number(c.diamond) || 0)),
          p_xmas_cookies: Math.max(0, Math.floor(Number(c.xmasCookies) || 0)),
          p_bonus_gold: _toSqlNumeric(c.bonusGold),
          p_bonus_diamond: Math.max(0, Math.floor(Number(c.bonusDiamond) || 0)),
          p_bonus_cookies: Math.max(0, Math.floor(Number(c.bonusCookies) || 0)),
          p_meta: meta || {}
        });
        if (!r.ok || !r.data || !r.data.ok) {
          if (r.data && r.data.gold !== undefined) applyServerWallet(r.data);
          const errCode = (r.data && r.data.error) || r.error || 'SPEND_REJECTED';
          if (typeof showToast === 'function') {
            showToast(errCode === 'INSUFFICIENT_FUNDS'
              ? 'Not enough currency!'
              : 'Action could not be completed.');
          }
          return false;
        }
        applyServerWallet(r.data);
        if (typeof onApproved === 'function') {
          onApproved({ ...r.data, serverAuthoritative: true });
        }
        scheduleCloudSave();
        return true;
      } finally {
        _spendQueued = Math.max(0, _spendQueued - 1);
      }
    };
    const next = _spendChain.then(runTask, runTask);
    _spendChain = next.catch(() => {});
    return next;
  }

  async function claimRewardVerified(kind, claimKey, opts, onApproved) {
    if (!isOnlineReady()) {
      if (typeof onApproved === 'function') onApproved({ ok: true, serverAuthoritative: false });
      return true;
    }
    const o = opts || {};
    const metaPayload = { ...(o.meta || {}) };
    if (!metaPayload.dateKey) metaPayload.dateKey = _localDateKey();
    const inflightKey = `${kind}:${claimKey || metaPayload.missionId || metaPayload.milestoneId || metaPayload.modeId || o.day || ''}`;
    if (_claimInFlight.has(inflightKey)) return false;
    _claimInFlight.add(inflightKey);
    try {
      const r = await _rpc('rpc_claim_reward', {
        p_tx_id: _uuid(),
        p_kind: kind,
        p_claim_key: claimKey || '',
        p_stage: Math.max(1, Math.floor(Number(o.stage || (typeof state !== 'undefined' ? state.stage : 1)) || 1)),
        p_tier: Math.max(1, Math.floor(Number(o.tier) || 1)),
        p_day: Math.max(0, Math.floor(Number(o.day) || 0)),
        p_meta: metaPayload
      });
      if (!r.ok || !r.data || !r.data.ok) {
        if (r.data && r.data.gold !== undefined) applyServerWallet(r.data);
        const errCode = (r.data && r.data.error) || r.error || 'CLAIM_REJECTED';
        if (typeof showToast === 'function' && errCode !== 'RATE_LIMITED') {
          if (errCode === 'ALREADY_CLAIMED') showToast('Reward already claimed!');
          else if (errCode === 'AFK_TOO_SOON') showToast('Wait at least 1 minute to claim the AFK Chest!');
          else if (errCode === 'STAGE_NOT_REACHED') showToast('Reach the required stage first!');
          else showToast('Could not claim reward right now.');
        }
        return false;
      }
      applyServerWallet(r.data);
      if (typeof onApproved === 'function') {
        onApproved({ ...r.data, serverAuthoritative: true });
      }
      scheduleCloudSave();
      return true;
    } finally {
      _claimInFlight.delete(inflightKey);
    }
  }

  async function syncCloudSaveNow(useKeepalive = false, force = false) {
    if (!isOnlineReady() || typeof buildSavePayload !== 'function') return false;
    if (_cloudSaveInFlight && !useKeepalive) return false;
    const payload = buildSavePayload();
    // Client strips currencies too (server strips them again inside rpc_sync_save)
    delete payload.gold;
    delete payload.diamond;
    delete payload.xmasCookies;
    const serialized = JSON.stringify(payload);
    if (!force && !useKeepalive && serialized === _lastCloudSaveJson) return true;
    _cloudSaveInFlight = true;
    try {
      const r = await _rpc('rpc_sync_save', {
        p_save: payload,
        p_stage: typeof state !== 'undefined' ? (state.stage || 1) : 1
      }, useKeepalive);
      if (r.ok && r.data && r.data.ok) {
        _lastCloudSaveJson = serialized;
        applyServerWallet(r.data);
        return true;
      }
      return false;
    } finally {
      _cloudSaveInFlight = false;
    }
  }

  function scheduleCloudSave() {
    if (!isOnlineReady() || _saveTimer) return;
    _saveTimer = setTimeout(() => {
      _saveTimer = null;
      syncCloudSaveNow(false, false);
    }, 5000);
  }

  function _startBackgroundTimers() {
    if (!_combatTimer) {
      _combatTimer = setInterval(() => {
        if (isOnlineReady()) flushCombatBatch(false);
      }, 4000);
    }
    if (!_tamperTimer) {
      _tamperTimer = setInterval(() => {
        if (isOnlineReady()) enforceWalletIntegrity();
      }, 1500);
    }
  }

  async function bootstrap() {
    const seedParams = {
      p_seed_stage: typeof state !== 'undefined' ? Math.max(1, Math.floor(state.stage || 1)) : 1,
      p_seed_xmas_floor: (typeof state !== 'undefined' && state.xmasTower)
        ? Math.max(1, Math.floor(state.xmasTower.bestFloor || 1))
        : 1,
      p_seed_gold: typeof state !== 'undefined' ? _toSqlNumeric(state.gold) : 2500,
      p_seed_diamond: typeof state !== 'undefined' ? Math.max(0, Math.min(5000000, Math.floor(state.diamond || 400))) : 400,
      p_seed_cookies: typeof state !== 'undefined' ? Math.max(0, Math.min(2000000, Math.floor(state.xmasCookies || 0))) : 0
    };
    let r = await _rpc('rpc_bootstrap_player', seedParams, false, true);
    // Seamless fallback if v1 0-arg rpc_bootstrap_player() is still active before v2 SQL is applied
    if (!r.ok && (r.status === 404 || r.code === 'PGRST202')) {
      r = await _rpc('rpc_bootstrap_player', {}, false, false);
    }
    if (!r.ok || !r.data || !r.data.ok) {
      if (_status !== 'sql_missing') {
        _setStatus('offline', 'Unable to reach realm server.');
      }
      return false;
    }
    _bootstrapped = true;
    applyServerWallet(r.data);
    _setStatus('online', '');
    // Hydrate non-currency cloud save if present, then re-lock wallet to server truth
    if (r.data.has_save && r.data.save_data && typeof applySavePayload === 'function') {
      const merged = {
        ...r.data.save_data,
        gold: Number(r.data.gold),
        diamond: Number(r.data.diamond),
        xmasCookies: Number(r.data.xmas_cookies)
      };
      applySavePayload(merged, true);
      applyServerWallet(r.data);
    }
    if (!r.data.has_save) {
      syncCloudSaveNow(false);
    }
    _startBackgroundTimers();
    if (typeof showToast === 'function') showToast('CONNECTED · PROGRESS SYNCED!');
    // Non-blocking social hydration (never sets sql_missing if Tahap 4 migration not yet applied)
    syncLeaderboardProfile({ force: true }).catch(() => {});
    fetchMailbox().catch(() => {});
    return true;
  }

  function _isSqlMissingErr(r) {
    return Boolean(r && (r.status === 404 || r.code === 'PGRST202' || r.code === '42P01' || r.code === '42883'));
  }

  function _syncMailDotUi() {
    if (typeof document === 'undefined') return;
    const dot = document.getElementById('mail-unread-dot');
    if (dot) dot.classList.toggle('show', _unreadMailCount > 0);
    const menuDot = document.getElementById('hud-menu-dot');
    if (menuDot) {
      const afkReady = typeof getAfkInfo === 'function' && Boolean(getAfkInfo().ready);
      menuDot.classList.toggle('show', _unreadMailCount > 0 || afkReady);
    }
  }

  function getUnreadMailCount() {
    return _unreadMailCount;
  }

  async function syncLeaderboardProfile(opts = {}) {
    if (!isOnlineReady()) return { ok: false, code: 'OFFLINE' };
    const now = Date.now();
    if (!opts.force && now - _lastLbSyncTs < 15000) return { ok: true, throttled: true };
    _lastLbSyncTs = now;
    const prof = (typeof state !== 'undefined' && state.profile && typeof state.profile === 'object')
      ? state.profile
      : { name: 'COMMANDER', avatarHeroId: null };
    const activeHero = typeof getActiveHero === 'function' ? getActiveHero() : null;
    const avatarId = prof.avatarHeroId || (activeHero && activeHero.id) || 'zack';
    const curCp = typeof getStats === 'function' ? (getStats().cp || 0) : 0;
    const bestWb = (typeof state !== 'undefined' && state.worldBoss) ? (state.worldBoss.bestDmg || 0) : 0;
    const r = await _rpc('rpc_sync_leaderboard', {
      p_name: String(prof.name || 'COMMANDER').trim().slice(0, 18) || 'COMMANDER',
      p_avatar_hero_id: String(avatarId || 'zack').toLowerCase().slice(0, 24),
      p_cp: _toSqlNumeric(curCp),
      p_wb_dmg: _toSqlNumeric(bestWb)
    }, false, true);
    if (!r.ok) {
      if (_isSqlMissingErr(r)) return { ok: false, code: 'MIGRATION_REQUIRED' };
      return { ok: false, code: r.code || 'ERROR', error: r.error || '' };
    }
    return r.data || { ok: false };
  }

  async function fetchLeaderboard(metric = 'stage', limit = 50) {
    if (!isOnlineReady()) return { ok: false, code: 'OFFLINE' };
    const safeMetric = ['stage', 'cp', 'xmas', 'wb'].includes(metric) ? metric : 'stage';
    const r = await _rpc('rpc_get_leaderboard', {
      p_metric: safeMetric,
      p_limit: Math.max(1, Math.min(100, Math.floor(Number(limit) || 50)))
    }, false, true);
    if (!r.ok) {
      if (_isSqlMissingErr(r)) return { ok: false, code: 'MIGRATION_REQUIRED' };
      return { ok: false, code: r.code || 'ERROR', error: r.error || '' };
    }
    return r.data || { ok: false, code: 'ERROR' };
  }

  async function fetchMailbox() {
    if (!isOnlineReady()) {
      _unreadMailCount = 0;
      _syncMailDotUi();
      return { ok: false, code: 'OFFLINE' };
    }
    const r = await _rpc('rpc_get_mailbox', {}, false, true);
    if (!r.ok) {
      if (_isSqlMissingErr(r)) return { ok: false, code: 'MIGRATION_REQUIRED' };
      return { ok: false, code: r.code || 'ERROR', error: r.error || '' };
    }
    const d = r.data || { ok: false };
    if (d.ok) {
      _unreadMailCount = Math.max(0, Math.floor(Number(d.unclaimed_count) || 0));
      _syncMailDotUi();
    }
    return d;
  }

  async function claimMail(mailId, onApproved) {
    if (!isOnlineReady() || !mailId) return false;
    const lockKey = `mail:${mailId}`;
    if (_claimInFlight.has(lockKey)) return false;
    _claimInFlight.add(lockKey);
    try {
      const r = await _rpc('rpc_claim_mail', {
        p_tx_id: _uuid(),
        p_mail_id: mailId
      }, false, true);
      if (!r.ok || !r.data || !r.data.ok) {
        if (r.data && r.data.gold !== undefined) applyServerWallet(r.data);
        const code = (r.data && r.data.error) || (_isSqlMissingErr(r) ? 'MIGRATION_REQUIRED' : 'CLAIM_FAILED');
        if (typeof showToast === 'function') {
          showToast(code === 'ALREADY_CLAIMED' ? 'Reward already claimed!' : 'Could not claim mail right now.');
        }
        return false;
      }
      applyServerWallet(r.data);
      _unreadMailCount = Math.max(0, _unreadMailCount - 1);
      _syncMailDotUi();
      if (typeof onApproved === 'function') onApproved(r.data);
      return true;
    } finally {
      _claimInFlight.delete(lockKey);
    }
  }

  async function claimAllMail(onApproved) {
    if (!isOnlineReady()) return false;
    if (_claimInFlight.has('mail:all')) return false;
    _claimInFlight.add('mail:all');
    try {
      const r = await _rpc('rpc_claim_all_mail', { p_tx_id: _uuid() }, false, true);
      if (!r.ok || !r.data || !r.data.ok) {
        if (r.data && r.data.gold !== undefined) applyServerWallet(r.data);
        if (typeof showToast === 'function') showToast('Could not claim mail right now.');
        return false;
      }
      applyServerWallet(r.data);
      _unreadMailCount = 0;
      _syncMailDotUi();
      if (typeof onApproved === 'function') onApproved(r.data);
      return true;
    } finally {
      _claimInFlight.delete('mail:all');
    }
  }

  async function signInGuest() {
    _setStatus('connecting', '');
    const r = await _authFetch('/auth/v1/signup', {}, false);
    if (r.ok && r.data && r.data.access_token) {
      _saveSession(_normalizeSession(r.data));
      return await bootstrap();
    }
    const msg = 'Guest login is currently unavailable.';
    _setStatus('auth_required', msg);
    return false;
  }

  async function signInWithEmail(email, password) {
    _setStatus('connecting', '');
    const r = await _authFetch('/auth/v1/token?grant_type=password', {
      email: String(email || '').trim(),
      password: String(password || '')
    }, false);
    if (r.ok && r.data && r.data.access_token) {
      _saveSession(_normalizeSession(r.data));
      return { ok: await bootstrap(), error: _lastError };
    }
    const msg = (r.data && (r.data.error_description || r.data.msg || r.data.message)) || 'Invalid email or password';
    _setStatus('auth_required', msg);
    return { ok: false, error: msg };
  }

  async function signUpWithEmail(email, password) {
    _setStatus('connecting', '');
    const r = await _authFetch('/auth/v1/signup', {
      email: String(email || '').trim(),
      password: String(password || '')
    }, false);
    if (r.ok && r.data && r.data.access_token) {
      _saveSession(_normalizeSession(r.data));
      return { ok: await bootstrap(), needsConfirm: false, error: _lastError };
    }
    if (r.ok && r.data && r.data.id && !r.data.access_token) {
      _setStatus('auth_required', 'Check your email to confirm your account, then sign in.');
      return { ok: true, needsConfirm: true, error: '' };
    }
    const msg = (r.data && (r.data.msg || r.data.error_description || r.data.message)) || 'Sign-up failed';
    _setStatus('auth_required', msg);
    return { ok: false, needsConfirm: false, error: msg };
  }

  async function signOut() {
    if (_session && _session.access_token) {
      try { await _authFetch('/auth/v1/logout', {}, true); } catch (e) {}
    }
    _saveSession(null);
    _bootstrapped = false;
    _unreadMailCount = 0;
    _syncMailDotUi();
    _setStatus('auth_required', 'Signed out');
  }

  async function init() {
    if (typeof fetch !== 'function') {
      _setStatus('offline', 'fetch unavailable');
      return false;
    }
    _session = _loadStoredSession();
    if (_session) {
      const okTok = await _ensureValidToken();
      if (okTok) return await bootstrap();
    }
    // Try seamless guest auto-login; falls back cleanly to email login if Anonymous Sign-Ins is off
    return await signInGuest();
  }

  function isOnlineReady() {
    return _status === 'online' && _bootstrapped && Boolean(_session && _session.access_token);
  }

  function getStatus() {
    return {
      status: _status,
      url: SUPABASE_CONFIG.url,
      userId: (_session && _session.user && _session.user.id) || '',
      email: (_session && _session.user && _session.user.email) || '',
      isAnonymous: Boolean(_session && _session.user && _session.user.is_anonymous),
      wallet: { ..._authWallet },
      lastSyncAt: _lastSyncAt,
      lastError: _lastError
    };
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', () => {
      if (isOnlineReady()) {
        flushCombatBatch(true);
        syncCloudSaveNow(true);
      }
    });
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden' && isOnlineReady()) {
        flushCombatBatch(true);
        syncCloudSaveNow(true);
      }
    });
  }

  return {
    init,
    bootstrap,
    isOnlineReady,
    getStatus,
    signInGuest,
    signInWithEmail,
    signUpWithEmail,
    signOut,
    applyServerWallet,
    enforceWalletIntegrity,
    queueCombatDelta,
    flushCombatBatch,
    spendVerified,
    claimRewardVerified,
    scheduleCloudSave,
    syncCloudSaveNow,
    syncLeaderboardProfile,
    fetchLeaderboard,
    fetchMailbox,
    claimMail,
    claimAllMail,
    getUnreadMailCount
  };
})();
