// Modal renderer for "mailbox" tab — Server Inbox & Reward Claims (Elden Ring theme).
'use strict';

let _mbState = { loading: false, items: [], selectedId: null, unclaimed: 0, errorCode: '' };
let _mbBusy = false;
let _mbReqSeq = 0;

function _mbEsc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function _mbFormatDate(iso) {
  if (!iso) return '';
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return '';
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function _mbCategoryLabel(cat, isId) {
  if (cat === 'event') return 'EVENT';
  if (cat === 'comp') return isId ? 'KOMPENSASI' : 'COMP';
  if (cat === 'notice') return isId ? 'INFO' : 'NOTICE';
  return isId ? 'HADIAH' : 'REWARD';
}

function _mbRewardChips(m) {
  const chips = [];
  const gold = Number(m.reward_gold) || 0;
  const dia = Number(m.reward_diamond) || 0;
  const ck = Number(m.reward_cookies) || 0;
  if (gold > 0) {
    chips.push(`<span class="mbx-rw-chip"><img src="assets/cur_gold.webp" alt="Gold" />${fmtNum(gold)}</span>`);
  }
  if (dia > 0) {
    chips.push(`<span class="mbx-rw-chip"><img src="assets/cur_diamond.webp" alt="Diamond" />${fmtNum(dia)}</span>`);
  }
  if (ck > 0) {
    chips.push(`<span class="mbx-rw-chip"><img src="assets/cur_xmas_cookie.webp" alt="Cookies" />${fmtNum(ck)}</span>`);
  }
  return chips.join('');
}

async function _mbLoad() {
  const seq = ++_mbReqSeq;
  _mbState.loading = true;
  _mbState.errorCode = '';
  _mbPaint();

  if (typeof SupabaseOnline === 'undefined' || !SupabaseOnline.isOnlineReady()) {
    _mbState = { loading: false, items: [], selectedId: null, unclaimed: 0, errorCode: 'OFFLINE' };
    if (activeModal === 'mailbox') _mbPaint();
    return;
  }

  const r = await SupabaseOnline.fetchMailbox();
  if (seq !== _mbReqSeq || activeModal !== 'mailbox') return;

  if (!r || !r.ok) {
    _mbState = {
      loading: false,
      items: [],
      selectedId: null,
      unclaimed: 0,
      errorCode: (r && r.code) || 'ERROR'
    };
  } else {
    const items = Array.isArray(r.items) ? r.items : [];
    const stillValid = items.some(x => x.id === _mbState.selectedId);
    _mbState = {
      loading: false,
      items,
      selectedId: stillValid ? _mbState.selectedId : (items[0] ? items[0].id : null),
      unclaimed: Number(r.unclaimed_count) || 0,
      errorCode: ''
    };
  }
  if (typeof updateNavBadges === 'function') updateNavBadges();
  _mbPaint();
}

function _mbPaint() {
  if (!modalBody) return;
  const isId = state.lang === 'id';
  const isOffline = _mbState.errorCode === 'OFFLINE';
  const isMig = _mbState.errorCode === 'MIGRATION_REQUIRED';
  const isErr = Boolean(_mbState.errorCode && !isOffline && !isMig);
  const dotCls = isOffline ? 'is-off' : (isMig || isErr ? 'is-warn' : '');

  const statusText = _mbState.loading
    ? (isId ? 'Memuat kotak masuk...' : 'Loading inbox...')
    : isOffline
      ? (isId ? 'Offline · masuk akun untuk klaim surat' : 'Offline · sign in to claim mail')
      : isMig
        ? (isId ? 'Kotak surat sedang disiapkan' : 'Mailbox awaiting server setup')
        : isErr
          ? (isId ? 'Gagal memuat surat' : 'Could not load inbox')
          : `${_mbState.unclaimed} ${isId ? 'belum diklaim' : 'unclaimed'}`;

  let bodyHtml = '';
  if (_mbState.loading) {
    bodyHtml = `
      <div class="rs-empty">
        <span class="rs-empty-gem"></span>
        <b>${isId ? 'MEMUAT' : 'LOADING'}</b>
        <small>${isId ? 'Memeriksa kiriman dari Sanctuary...' : 'Checking dispatches from the Sanctuary...'}</small>
      </div>`;
  } else if (isMig) {
    bodyHtml = `
      <div class="rs-empty">
        <span class="rs-empty-gem"></span>
        <b>${isId ? 'SEGERA HADIR' : 'MAINTENANCE'}</b>
        <small>${isId ? 'Fitur kotak surat belum aktif di server realm. Jalankan migrasi SQL Leaderboard & Mailbox di Supabase lalu tekan Muat Ulang.' : 'Server mailbox is not enabled yet. Run the Leaderboard & Mailbox SQL migration in Supabase, then tap Refresh.'}</small>
      </div>`;
  } else if (isOffline) {
    bodyHtml = `
      <div class="rs-empty">
        <span class="rs-empty-gem"></span>
        <b>${isId ? 'MODE OFFLINE' : 'SIGN IN REQUIRED'}</b>
        <small>${isId ? 'Masuk lewat menu Account untuk menerima hadiah event, kompensasi, dan pengumuman server.' : 'Connect your account to receive event rewards, compensations, and server notices.'}</small>
      </div>`;
  } else if (isErr) {
    bodyHtml = `
      <div class="rs-empty">
        <span class="rs-empty-gem"></span>
        <b>${isId ? 'KONEKSI TERPUTUS' : 'UNAVAILABLE'}</b>
        <small>${isId ? 'Tidak dapat membuka kotak surat saat ini. Coba lagi sebentar lagi.' : 'Unable to reach the mailbox server right now. Try again shortly.'}</small>
      </div>`;
  } else if (!_mbState.items.length) {
    bodyHtml = `
      <div class="rs-empty">
        <span class="rs-empty-gem"></span>
        <b>${isId ? 'KOTAK MASUK KOSONG' : 'INBOX EMPTY'}</b>
        <small>${isId ? 'Tidak ada pesan atau hadiah baru saat ini.' : 'No new dispatches or rewards right now.'}</small>
      </div>`;
  } else {
    const sel = _mbState.items.find(x => x.id === _mbState.selectedId) || _mbState.items[0];
    const rwHtml = _mbRewardChips(sel);
    bodyHtml = `
      <div class="mbx-grid">
        <div class="mbx-list" role="listbox">
          ${_mbState.items.map(m => {
            const cat = m.category || 'reward';
            return `
              <button type="button" class="mbx-item ${m.id === sel.id ? 'is-selected' : ''} ${m.claimed ? 'is-claimed' : ''}" data-mb-id="${_mbEsc(m.id)}" role="option" aria-selected="${m.id === sel.id}">
                <div class="mbx-item-top">
                  <span class="mbx-cat-line">
                    ${m.claimed ? '' : '<span class="mbx-unread-dot" aria-hidden="true"></span>'}
                    <span class="mbx-cat cat-${_mbEsc(cat)}">${_mbCategoryLabel(cat, isId)}</span>
                  </span>
                  <span class="mbx-date">${_mbEsc(_mbFormatDate(m.created_at))}</span>
                </div>
                <div class="mbx-item-title">${_mbEsc(m.title)}</div>
                <div class="mbx-item-sub">
                  <span>${_mbEsc(m.sender || 'SANCTUARY')}</span>
                  <span class="mbx-item-status">${m.claimed ? (isId ? 'SELESAI' : 'CLAIMED') : (isId ? 'BARU' : 'NEW')}</span>
                </div>
              </button>`;
          }).join('')}
        </div>

        <article class="mbx-reader">
          <div class="mbx-reader-head">
            <h3 class="mbx-reader-title">${_mbEsc(sel.title)}</h3>
            <div class="mbx-reader-meta">
              <span>${isId ? 'Dari' : 'From'}: ${_mbEsc(sel.sender || 'SANCTUARY COUNCIL')}</span>
              <span>${_mbEsc(_mbFormatDate(sel.created_at))}</span>
              ${sel.expires_at ? `<span>${isId ? 'Berlaku s/d' : 'Expires'}: ${_mbEsc(_mbFormatDate(sel.expires_at))}</span>` : ''}
            </div>
          </div>
          <div class="mbx-reader-body">${_mbEsc(sel.body)}</div>
          ${rwHtml ? `
            <div class="mbx-rw-section">
              <span class="mbx-rw-lbl">${isId ? 'LAMPIRAN HADIAH' : 'ATTACHED REWARDS'}</span>
              <div class="mbx-rw-list">${rwHtml}</div>
            </div>` : ''}
          <div class="mbx-reader-actions">
            ${sel.claimed
              ? `<span class="mbx-claimed-lbl">✓ ${isId ? 'SUDAH DIKLAIM' : 'CLAIMED'}</span>`
              : `<button type="button" class="rs-gold-btn" id="btn-mb-claim" ${_mbBusy ? 'disabled' : ''}>${sel.has_reward ? (isId ? 'KLAIM' : 'CLAIM') : (isId ? 'TANDAI BACA' : 'MARK READ')}</button>`
            }
          </div>
        </article>
      </div>`;
  }

  modalBody.innerHTML = `
    <div class="mbx-wrap">
      <div class="mbx-topbar">
        <div class="lbx-status-line">
          <span class="lbx-dot ${dotCls}"></span>
          <span>${_mbEsc(statusText)}</span>
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <button type="button" class="rs-ghost-btn" id="btn-mb-refresh" ${_mbState.loading || _mbBusy ? 'disabled' : ''}>
            ${isId ? 'MUAT ULANG' : 'REFRESH'}
          </button>
          <button type="button" class="rs-gold-btn" id="btn-mb-claim-all" ${_mbState.loading || _mbBusy || _mbState.unclaimed <= 0 ? 'disabled' : ''}>
            ${isId ? 'KLAIM SEMUA' : 'CLAIM ALL'}
          </button>
        </div>
      </div>
      ${bodyHtml}
    </div>`;

  modalBody.querySelectorAll('[data-mb-id]').forEach(btn => {
    btn.addEventListener('click', () => {
      _mbState.selectedId = btn.dataset.mbId;
      _mbPaint();
    });
  });

  const refBtn = document.getElementById('btn-mb-refresh');
  if (refBtn) {
    refBtn.addEventListener('click', () => {
      playSfx('coin');
      _mbLoad();
    });
  }

  const claimBtn = document.getElementById('btn-mb-claim');
  if (claimBtn) {
    claimBtn.addEventListener('click', async () => {
      if (_mbBusy || !_mbState.selectedId) return;
      _mbBusy = true;
      _mbPaint();
      const targetId = _mbState.selectedId;
      const ok = await SupabaseOnline.claimMail(targetId, (res) => {
        playSfx('coin');
        const parts = [];
        if (Number(res.delta_diamond) > 0) parts.push(`+${fmtNum(res.delta_diamond)} DIA`);
        if (Number(res.delta_gold) > 0) parts.push(`+${fmtNum(res.delta_gold)} GOLD`);
        if (Number(res.delta_xmas_cookies) > 0) parts.push(`+${fmtNum(res.delta_xmas_cookies)} COOKIES`);
        showToast(parts.length ? `Claimed ${parts.join(' · ')}` : (isId ? 'Surat ditandai sudah dibaca.' : 'Mail marked as read.'));
      });
      _mbBusy = false;
      if (ok) {
        await _mbLoad();
      } else {
        _mbPaint();
      }
    });
  }

  const claimAllBtn = document.getElementById('btn-mb-claim-all');
  if (claimAllBtn) {
    claimAllBtn.addEventListener('click', async () => {
      if (_mbBusy || _mbState.unclaimed <= 0) return;
      _mbBusy = true;
      _mbPaint();
      const ok = await SupabaseOnline.claimAllMail((res) => {
        playSfx('coin');
        const cnt = Number(res.claimed_count) || 0;
        if (cnt > 0) {
          const parts = [];
          if (Number(res.delta_diamond) > 0) parts.push(`+${fmtNum(res.delta_diamond)} DIA`);
          if (Number(res.delta_gold) > 0) parts.push(`+${fmtNum(res.delta_gold)} GOLD`);
          if (Number(res.delta_xmas_cookies) > 0) parts.push(`+${fmtNum(res.delta_xmas_cookies)} COOKIES`);
          showToast(parts.length ? `Claimed ${cnt} mail! ${parts.join(' · ')}` : `${cnt} mail read.`);
        }
      });
      _mbBusy = false;
      if (ok) {
        await _mbLoad();
      } else {
        _mbPaint();
      }
    });
  }
}

function renderMailboxModal() {
  _mbLoad();
}
