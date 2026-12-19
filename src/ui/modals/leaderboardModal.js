// Modal renderer for "leaderboard" tab — Global Realm Rankings (Elden Ring theme).
'use strict';

let _lbMetric = 'stage'; // 'stage' | 'cp' | 'wb' | 'xmas'
let _lbState = { loading: false, metric: 'stage', entries: [], me: null, total: 0, errorCode: '' };
let _lbReqSeq = 0;

function _lbEsc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function _lbAvatarSrc(heroId) {
  if (heroId && typeof HERO_ROSTER !== 'undefined') {
    const h = HERO_ROSTER.find(x => x && x.id === heroId);
    if (h && h.portrait) return h.portrait;
  }
  return (window.__A && window.__A['zack_portrait.png']) || 'assets/zack_portrait.webp';
}

function _lbFormatStage(st) {
  const s = Math.max(1, Math.floor(Number(st) || 1));
  if (typeof stageNumToLabel === 'function') return stageNumToLabel(s);
  const ch = Math.floor((s - 1) / 10) + 1;
  const sub = ((s - 1) % 10) + 1;
  return `CH ${ch}-${sub}`;
}

function _lbMetricValue(row, metric) {
  if (metric === 'cp') return fmtNum(Number(row.best_cp) || 0);
  if (metric === 'wb') return fmtNum(Number(row.best_wb_dmg) || 0);
  if (metric === 'xmas') return `F${Math.max(1, Math.floor(Number(row.best_xmas_floor) || 1))}`;
  return _lbFormatStage(row.max_stage);
}

function _lbMetricHeader(metric, isId) {
  if (metric === 'cp') return isId ? 'TERKUAT (CP)' : 'BEST CP';
  if (metric === 'wb') return isId ? 'DMG BOSS' : 'BOSS DMG';
  if (metric === 'xmas') return isId ? 'LANTAI' : 'FLOOR';
  return 'STAGE';
}

function _lbMidHeader(metric, isId) {
  if (metric === 'stage') return 'CP';
  return 'STAGE';
}

function _lbMidValue(row, metric) {
  if (metric === 'stage') return fmtNum(Number(row.best_cp) || 0);
  return _lbFormatStage(row.max_stage);
}

function _lbBuildLocalFallback(stats) {
  const prof = (state.profile && typeof state.profile === 'object') ? state.profile : { name: 'COMMANDER', avatarHeroId: null };
  return {
    rank: 1,
    tag: 'LOCL',
    display_name: prof.name || 'COMMANDER',
    avatar_hero_id: prof.avatarHeroId || (typeof getActiveHero === 'function' ? getActiveHero().id : 'zack'),
    max_stage: state.stage || 1,
    best_cp: stats ? stats.cp : 0,
    best_xmas_floor: (state.xmasTower && state.xmasTower.bestFloor) || 1,
    best_wb_dmg: (state.worldBoss && state.worldBoss.bestDmg) || 0,
    is_me: true
  };
}

async function _lbLoad(metric, stats, forceSync = false) {
  const seq = ++_lbReqSeq;
  _lbMetric = metric;
  _lbState = { loading: true, metric, entries: [], me: null, total: 0, errorCode: '' };
  _lbPaint(stats);

  if (typeof SupabaseOnline === 'undefined' || !SupabaseOnline.isOnlineReady()) {
    _lbState = {
      loading: false,
      metric,
      entries: [],
      me: _lbBuildLocalFallback(stats),
      total: 0,
      errorCode: 'OFFLINE'
    };
    if (activeModal === 'leaderboard') _lbPaint(stats);
    return;
  }

  if (forceSync) {
    await SupabaseOnline.syncLeaderboardProfile({ force: true });
  }
  const r = await SupabaseOnline.fetchLeaderboard(metric, 50);
  if (seq !== _lbReqSeq || activeModal !== 'leaderboard') return;

  if (!r || !r.ok) {
    _lbState = {
      loading: false,
      metric,
      entries: [],
      me: _lbBuildLocalFallback(stats),
      total: 0,
      errorCode: (r && r.code) || 'ERROR'
    };
  } else {
    _lbState = {
      loading: false,
      metric,
      entries: Array.isArray(r.entries) ? r.entries : [],
      me: r.me || _lbBuildLocalFallback(stats),
      total: Number(r.total_players) || 0,
      errorCode: ''
    };
  }
  _lbPaint(stats);
}

function _lbPaint(stats) {
  if (!modalBody) return;
  const isId = state.lang === 'id';
  const tabs = [
    { id: 'stage', lbl: 'STAGE' },
    { id: 'cp',    lbl: isId ? 'KEKUATAN (CP)' : 'POWER (CP)' },
    { id: 'wb',    lbl: 'WORLD BOSS' },
    { id: 'xmas',  lbl: 'X-MAS TOWER' }
  ];

  const isOffline = _lbState.errorCode === 'OFFLINE';
  const isMig = _lbState.errorCode === 'MIGRATION_REQUIRED';
  const isErr = Boolean(_lbState.errorCode && !isOffline && !isMig);
  const dotCls = isOffline ? 'is-off' : (isMig || isErr ? 'is-warn' : '');
  const statusText = _lbState.loading
    ? (isId ? 'Memuat peringkat realm...' : 'Loading realm rankings...')
    : isOffline
      ? (isId ? 'Mode Offline · menampilkan skor lokal' : 'Offline Mode · showing local record')
      : isMig
        ? (isId ? 'Layanan peringkat sedang disiapkan' : 'Realm rankings awaiting setup')
        : isErr
          ? (isId ? 'Gagal memuat peringkat' : 'Could not load rankings')
          : `${_lbState.total} ${isId ? 'Hunter terdaftar' : 'Hunters ranked'}`;

  let contentHtml = '';
  if (_lbState.loading) {
    contentHtml = `
      <div class="rs-empty">
        <span class="rs-empty-gem"></span>
        <b>${isId ? 'MEMUAT' : 'LOADING'}</b>
        <small>${isId ? 'Mengambil data dari server realm...' : 'Fetching standings from the realm server...'}</small>
      </div>`;
  } else if (isMig) {
    contentHtml = `
      <div class="rs-empty">
        <span class="rs-empty-gem"></span>
        <b>${isId ? 'SEGERA HADIR' : 'MAINTENANCE'}</b>
        <small>${isId ? 'Tabel peringkat global belum aktif di server realm. Jalankan migrasi SQL Leaderboard & Mailbox di Supabase lalu tekan Muat Ulang.' : 'Global leaderboard is not enabled on the realm server yet. Run the Leaderboard & Mailbox SQL migration in Supabase, then tap Refresh.'}</small>
      </div>`;
  } else if (isErr) {
    contentHtml = `
      <div class="rs-empty">
        <span class="rs-empty-gem"></span>
        <b>${isId ? 'KONEKSI TERPUTUS' : 'UNAVAILABLE'}</b>
        <small>${isId ? 'Tidak dapat terhubung ke server peringkat saat ini. Coba lagi sebentar lagi.' : 'Unable to reach the ranking server right now. Please try again shortly.'}</small>
      </div>`;
  } else if (!_lbState.entries.length) {
    contentHtml = `
      <div class="rs-empty">
        <span class="rs-empty-gem"></span>
        <b>${isOffline ? (isId ? 'MODE OFFLINE' : 'OFFLINE RECORD') : (isId ? 'BELUM ADA DATA' : 'NO ENTRIES YET')}</b>
        <small>${isOffline
          ? (isId ? 'Masuk lewat menu Account untuk ikut peringkat global dan menyimpan progres ke server.' : 'Sign in via Account to join global rankings and sync your progress.')
          : (isId ? 'Belum ada Hunter yang tersinkron. Tekan Sinkron untuk masuk peringkat #1.' : 'No Hunters ranked yet. Tap Sync to claim the first spot.')}</small>
      </div>`;
  } else {
    const top3 = _lbState.entries.slice(0, 3);
    const rest = _lbState.entries.slice(3);
    const roman = ['I', 'II', 'III'];
    const podiumHtml = `
      <div class="lbx-podium">
        ${top3.map((row, idx) => `
          <div class="lbx-pod-card rnk-${idx + 1} ${row.is_me ? 'is-me' : ''}">
            <span class="lbx-pod-rank">${roman[idx]}</span>
            <img class="lbx-pod-av" src="${_lbEsc(_lbAvatarSrc(row.avatar_hero_id))}" alt="" />
            <div class="lbx-pod-name">${_lbEsc(row.display_name)}</div>
            <div class="lbx-pod-val">${_lbEsc(_lbMetricValue(row, _lbMetric))}</div>
            <div class="lbx-pod-sub">#${_lbEsc(row.tag)} · ${_lbEsc(_lbMidValue(row, _lbMetric))}</div>
          </div>
        `).join('')}
      </div>`;

    const rowsHtml = rest.length ? `
      <div class="lbx-table">
        <div class="lbx-thead">
          <span style="text-align:center;">#</span>
          <span>HUNTER</span>
          <span style="text-align:right;">${_lbMidHeader(_lbMetric, isId)}</span>
          <span style="text-align:right;">${_lbMetricHeader(_lbMetric, isId)}</span>
        </div>
        ${rest.map(row => `
          <div class="lbx-row ${row.is_me ? 'is-me' : ''}">
            <span class="lbx-rnk">${row.rank}</span>
            <div class="lbx-player">
              <img class="lbx-av" src="${_lbEsc(_lbAvatarSrc(row.avatar_hero_id))}" alt="" />
              <div class="lbx-name-col">
                <div class="lbx-name-line">
                  <span class="lbx-name">${_lbEsc(row.display_name)}</span>
                  ${row.is_me ? `<span class="lbx-you">${isId ? 'KAMU' : 'YOU'}</span>` : ''}
                </div>
                <span class="lbx-tag">#${_lbEsc(row.tag)}</span>
              </div>
            </div>
            <span class="lbx-col-mid">${_lbEsc(_lbMidValue(row, _lbMetric))}</span>
            <span class="lbx-col-val">${_lbEsc(_lbMetricValue(row, _lbMetric))}</span>
          </div>
        `).join('')}
      </div>` : '';

    contentHtml = podiumHtml + rowsHtml;
  }

  const me = _lbState.me || _lbBuildLocalFallback(stats);
  const meRankLbl = isOffline ? (isId ? 'LOKAL' : 'LOCAL') : (me.rank ? `#${me.rank}` : '—');
  const meStripHtml = `
    <div class="lbx-me-strip">
      <div class="lbx-me-left">
        <span class="lbx-rnk">${_lbEsc(meRankLbl)}</span>
        <img class="lbx-av" src="${_lbEsc(_lbAvatarSrc(me.avatar_hero_id))}" alt="" />
        <div class="lbx-name-col">
          <span class="lbx-me-lbl">${isId ? 'Posisi Kamu' : 'Your Standing'}</span>
          <span class="lbx-name">${_lbEsc(me.display_name)}</span>
        </div>
      </div>
      <div class="lbx-me-val">${_lbEsc(_lbMetricValue(me, _lbMetric))}</div>
    </div>`;

  modalBody.innerHTML = `
    <div class="lbx-wrap">
      <div class="lbx-tabs" role="tablist">
        ${tabs.map(tb => `
          <button type="button" class="lbx-tab ${_lbMetric === tb.id ? 'is-active' : ''}" data-lb-metric="${tb.id}" role="tab" aria-selected="${_lbMetric === tb.id}">
            ${tb.lbl}
          </button>
        `).join('')}
      </div>
      <div class="lbx-meta-bar">
        <div class="lbx-status-line">
          <span class="lbx-dot ${dotCls}"></span>
          <span>${_lbEsc(statusText)}</span>
        </div>
        <button type="button" class="rs-ghost-btn" id="btn-lb-refresh" ${_lbState.loading ? 'disabled' : ''}>
          ${isId ? 'SINKRON' : 'REFRESH'}
        </button>
      </div>
      ${contentHtml}
      ${meStripHtml}
    </div>`;

  modalBody.querySelectorAll('[data-lb-metric]').forEach(btn => {
    btn.addEventListener('click', () => {
      const m = btn.dataset.lbMetric;
      if (m === _lbMetric && !_lbState.loading) return;
      playSfx('coin');
      _lbLoad(m, stats, false);
    });
  });

  const refBtn = document.getElementById('btn-lb-refresh');
  if (refBtn) {
    refBtn.addEventListener('click', () => {
      playSfx('coin');
      _lbLoad(_lbMetric, stats, true);
    });
  }
}

function renderLeaderboardModal(stats) {
  _lbLoad(_lbMetric, stats, true);
}
