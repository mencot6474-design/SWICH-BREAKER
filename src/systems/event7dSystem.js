// 7-Day Login Event rewards and poster modal.
'use strict';

const LOGIN_7D_REWARDS = [
  { day: 1, title: '15,000 GOLD',       sub: 'STARTER GOLD',  icon: window.__A['cur_gold.png'],        grant: () => { state.gold += 15000; } },
  { day: 2, title: '600 DIAMOND',       sub: 'HERO & GEAR SUMMON', icon: window.__A['cur_diamond.png'],   grant: () => { state.diamond += 600; } },
  { day: 3, title: '+3 ALL TICKETS',    sub: 'DUNGEON PASS',   icon: window.__A['ico_boss_sword.png'],  grant: () => { Object.values(state.dungeons).forEach(d => { d.tickets = (d.tickets || 0) + 3; }); } },
  { day: 4, title: '1,000 DIAMOND',     sub: 'POWER BOOST',    icon: window.__A['cur_diamond.png'],     grant: () => { state.diamond += 1000; } },
  { day: 5, title: '150 RELIC SHARDS',  sub: 'RELIC VAULT',   icon: window.__A['ico_oni_core.png'],    grant: () => { state.relicShards = (state.relicShards || 0) + 150; } },
  { day: 6, title: '1,800D + 50K G',    sub: 'PRE-AWAKENING',  icon: window.__A['ico_afk_chest.png'],   grant: () => { state.diamond += 1800; state.gold += 50000; } },
  { day: 7, title: 'UTSURO (UR+)',      sub: 'HOLLOW INCARNATE',icon: window.__A['utsuro_portrait.png'], grant: () => {
      if (typeof unlockHero === 'function') unlockHero('utsuro');
      else state.utsuro = { unlocked: true };
      const uRec = typeof ensureHeroRecord === 'function' ? ensureHeroRecord('utsuro') : state.heroProg[5];
      if (uRec && uRec.lv < 5) uRec.lv = 5;
      sanitizePartySlots();
      rebuildSquadStrip();
    }
  }
];

function todayDateKey() {
  if (typeof getLocalDateKey === 'function') return getLocalDateKey();
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function canClaimLogin7dToday() {
  if (!state.login7d) state.login7d = { claimedDays: 0, lastClaimDate: '' };
  if (state.login7d.claimedDays >= 7) return false;
  return state.login7d.lastClaimDate !== todayDateKey();
}
function syncEvent7dBadge() {
  const btn = document.getElementById('btn-event-7d');
  const dot = document.getElementById('hud-ev7d-dot');
  const sub = document.getElementById('hud-ev7d-sub');
  if (!state.login7d) state.login7d = { claimedDays: 0, lastClaimDate: '' };
  const claimed = state.login7d.claimedDays || 0;
  const ready = canClaimLogin7dToday();
  if (btn) btn.classList.toggle('is-ready', ready);
  if (dot) dot.style.display = ready ? 'block' : 'none';
  if (sub) {
    if (claimed >= 7) sub.textContent = 'UR+ CLAIMED!';
    else if (ready) sub.textContent = `DAY ${claimed + 1}/7 READY!`;
    else sub.textContent = `DAY ${claimed}/7 · TOMORROW`;
  }
}
function claimLogin7dReward() {
  if (!canClaimLogin7dToday()) {
    showToast(state.login7d.claimedDays >= 7 ? 'All 7-Day Login rewards already claimed!' : 'Today\'s reward already claimed! Come back tomorrow.');
    return;
  }
  const nextIdx = state.login7d.claimedDays;
  const rw = LOGIN_7D_REWARDS[nextIdx];
  if (!rw) return;
  const _finalize = (srv) => {
    const isSrv = Boolean(srv && srv.serverAuthoritative);
    if (!isSrv || rw.day === 3 || rw.day === 5 || rw.day === 7) {
      rw.grant();
    }
    state.login7d.claimedDays = nextIdx + 1;
    state.login7d.lastClaimDate = todayDateKey();
    playSfx(rw.day === 7 ? 'burst' : 'coin');
    saveGameState();
    syncHud();
    syncEvent7dBadge();
    renderLogin7dModal();
    if (rw.day === 7) {
      closeLogin7dModal();
      rebuildSquadStrip();
      queueUnlockPopup({
        kicker: 'APEX UR+ JOINED',
        badge: 'UR+ · 5×',
        icon: window.__A['utsuro_portrait.png'],
        title: 'UTSURO',
        sub: 'HOLLOW INCARNATE',
        tone: 'crimson',
        flavor: 'The Void Blade answers your call. Apex UR+ Hero is ready for battle.',
        specs: [
          ['APEX UR+', '5× Multiplier · 5 Void Katana Skills'],
          ['DEPLOY', 'Assign to a squad slot via Hero Menu']
        ],
        ctaLabel: 'VIEW UTSURO',
        ctaAction: () => { state.selectedHeroModalIdx = 5; openModal('hero'); }
      });
    } else {
      showToast(`DAY ${rw.day} CLAIMED! Received ${rw.title}!`);
    }
  };
  if (typeof SupabaseOnline !== 'undefined' && SupabaseOnline.isOnlineReady()) {
    SupabaseOnline.claimRewardVerified('login7d', `login7d:day:${rw.day}`, { day: rw.day }, _finalize);
  } else {
    _finalize({ serverAuthoritative: false });
  }
}
function simulateNextLogin7dDay() {
  if (!state.login7d) state.login7d = { claimedDays: 0, lastClaimDate: '' };
  if (state.login7d.claimedDays >= 7) {
    showToast('All 7 days already claimed!');
    return;
  }
  state.login7d.lastClaimDate = '';
  saveGameState();
  syncEvent7dBadge();
  renderLogin7dModal();
  showToast(`Next-day simulation active! DAY ${state.login7d.claimedDays + 1} is ready to claim!`);
}
function openLogin7dModal() {
  renderLogin7dModal();
  document.getElementById('ev7d-overlay').classList.add('open');
}
function closeLogin7dModal() {
  document.getElementById('ev7d-overlay').classList.remove('open');
  if (typeof flushDeferredUnlockPopups === 'function') flushDeferredUnlockPopups();
}
function renderLogin7dModal() {
  const poster = document.getElementById('ev7d-poster');
  if (!poster) return;
  if (!state.login7d) state.login7d = { claimedDays: 0, lastClaimDate: '' };
  const claimed = state.login7d.claimedDays || 0;
  const ready = canClaimLogin7dToday();
  const nextDay = Math.min(7, claimed + 1);
  const day7Claimed = claimed >= 7;
  const day7Ready = ready && claimed === 6;

  poster.innerHTML = `
    <button class="ev7d-close" id="btn-ev7d-close" title="Close Event">
      <img src="${window.__A['btn_close_x.png']}" alt="Close" />
    </button>

    <div class="ev7d-stage">
      <div class="ev7d-ribbon">
        <span>7-DAY LOGIN</span>
      </div>
      <div class="ev7d-stage-art-wrap">
        ${renderTierBadgeHtml('ur+', 'xl', 'ev7d-stage-badge')}
        <img class="ev7d-stage-art" src="${window.__A['utsuro_splash.png']}" alt="UTSURO UR+" />
      </div>
      <div class="ev7d-stage-plate">
        <div class="ev7d-stage-name">
          <b>UTSURO</b>
          <small>HOLLOW INCARNATE · VOID KATANA</small>
        </div>
        <div class="ev7d-day-seal">DAY ${claimed} / 7</div>
      </div>
    </div>

    <div class="ev7d-right">
      <div class="ev7d-head">
        <h2>7-DAY DAILY LOGIN REWARDS</h2>
        <p>Claim daily rewards. Unlock <b>UR+ UTSURO</b> on Day 7.</p>
      </div>

      <div class="ev7d-grid6">
        ${LOGIN_7D_REWARDS.slice(0, 6).map((rw, idx) => {
          const isClm = idx < claimed;
          const isRdy = ready && idx === claimed;
          return `
            <div class="ev7d-card ${isClm ? 'claimed' : (isRdy ? 'claimable' : '')}" data-evday="${rw.day}">
              <div class="ev7d-card-day">DAY ${rw.day}${isRdy ? ' · READY' : ''}</div>
              <img class="ev7d-card-ico" src="${rw.icon}" alt="Day ${rw.day}" />
              <div class="ev7d-card-qty">${rw.title}<small>${rw.sub}</small></div>
              ${isClm ? `<img class="ev7d-stamp" src="${window.__A['stamp_claimed_7d.png']}" alt="CLAIMED" />` : ''}
            </div>
          `;
        }).join('')}
      </div>

      <div class="ev7d-day7 ${day7Ready ? 'claimable' : ''}" id="ev7d-day7-card">
        <div class="ev7d-d7-left">
          <img class="ev7d-d7-port" src="${window.__A['utsuro_portrait.png']}" alt="UTSURO" />
          <div class="ev7d-d7-info">
            <div class="ev7d-d7-tag">
              <span>DAY 7 GRAND PRIZE</span>
              ${renderTierBadgeHtml('ur+', 'sm')}
            </div>
            <div class="ev7d-d7-title">UR+ UTSURO</div>
            <div class="ev7d-d7-sub">Void Katana · +26% ATK / +22% HP</div>
          </div>
        </div>
        ${day7Claimed ? `<img class="ev7d-d7-stamp" src="${window.__A['stamp_claimed_7d.png']}" alt="CLAIMED" />` : ''}
      </div>

      <div class="ev7d-actions">
        <button class="kit-btn ev7d-btn-claim ${day7Ready ? 'ns-btn-crimson' : 'ns-btn-gold'}" id="btn-ev7d-claim" ${!ready ? 'disabled' : ''}>
          <span>${day7Claimed ? 'COMPLETED' : (ready ? `CLAIM DAY ${nextDay}` : `CLAIMED · COME BACK TOMORROW`)}</span>
        </button>
        ${isDebugMode() && !day7Claimed && !ready ? `
          <button class="kit-btn ev7d-btn-test ns-btn-cyan" id="btn-ev7d-nextday" title="Simulate next day to test Day 1–7 claims immediately">
            <span>+1 DAY (TEST)</span>
          </button>` : ''}
      </div>
    </div>
  `;

  document.getElementById('btn-ev7d-close').addEventListener('click', closeLogin7dModal);
  document.getElementById('btn-ev7d-claim').addEventListener('click', claimLogin7dReward);
  const nextBtn = document.getElementById('btn-ev7d-nextday');
  if (nextBtn) nextBtn.addEventListener('click', simulateNextLogin7dDay);
  poster.querySelectorAll('.ev7d-card.claimable').forEach(el => el.addEventListener('click', claimLogin7dReward));
  const d7Card = document.getElementById('ev7d-day7-card');
  if (d7Card && day7Ready) d7Card.addEventListener('click', claimLogin7dReward);
}

function initEvent7d() {
  document.getElementById('btn-event-7d').addEventListener('click', openLogin7dModal);
  document.getElementById('ev7d-overlay').addEventListener('click', (e) => {
    if (e.target.id === 'ev7d-overlay') closeLogin7dModal();
  });
}
