// Pause-and-celebrate unlock showcase popup queue.
'use strict';

/* ===================== PAUSE-AND-CELEBRATE UNLOCK SHOWCASE ENGINE ===================== */
let unlockPopupActive = false;
let unlockPopupQueue = [];
let unlockPopupReadyAt = 0;
let defeatDossierActive = false;
let pendingDefeatReport = null;

function isAnyBlockingUiOpen() {
  if (typeof activeModal !== 'undefined' && activeModal) return true;
  if (defeatDossierActive) return true;
  const srOv = document.getElementById('summon-reveal-overlay');
  if (srOv && srOv.classList.contains('open')) return true;
  const ev7dOv = document.getElementById('ev7d-overlay');
  if (ev7dOv && ev7dOv.classList.contains('open')) return true;
  return false;
}

function flushDeferredUnlockPopups() {
  if (battleTransitionActive || unlockPopupActive || isAnyBlockingUiOpen()) return;
  if (unlockPopupQueue.length > 0) {
    showNextUnlockPopup();
  } else if (pendingDefeatReport) {
    const rep = pendingDefeatReport;
    pendingDefeatReport = null;
    renderDefeatDossier(rep);
  }
}

function queueUnlockPopup(payload) {
  if (!payload) return;
  unlockPopupQueue.push(payload);
  if (!unlockPopupActive && !battleTransitionActive && !isAnyBlockingUiOpen()) {
    showNextUnlockPopup();
  }
}

function showNextUnlockPopup() {
  if (battleTransitionActive || isAnyBlockingUiOpen() || unlockPopupQueue.length === 0) {
    unlockPopupActive = false;
    const ov = document.getElementById('unlock-showcase-overlay');
    if (ov) ov.classList.remove('open');
    return;
  }
  const item = unlockPopupQueue.shift();
  unlockPopupActive = true;
  unlockPopupReadyAt = performance.now() + 450;

  const ov = document.getElementById('unlock-showcase-overlay');
  const card = document.getElementById('ul-card');
  if (!ov || !card) { unlockPopupActive = false; return; }

  card.className = 'ul-card' + (item.tone ? ' tone-' + item.tone : '');
  // Re-trigger pop animation cleanly
  card.style.animation = 'none';
  void card.offsetWidth;
  card.style.animation = '';

  document.getElementById('ul-kicker').textContent = item.kicker || 'UNLOCKED';
  const ulArtEl = document.getElementById('ul-art-img');
  const ulIconSrc = item.icon || window.__A['zack_portrait.png'];
  ulArtEl.src = ulIconSrc;
  ulArtEl.classList.toggle('is-contain', /titan_|gear_|ico_/.test(ulIconSrc));
  document.getElementById('ul-stage-pill').textContent = item.badge || stageLabel();
  document.getElementById('ul-title').textContent = item.title || 'UNLOCKED';
  document.getElementById('ul-sub').textContent = item.sub || '';
  document.getElementById('ul-flavor').textContent = item.flavor || '';

  const specsEl = document.getElementById('ul-specs');
  if (specsEl) {
    const rows = Array.isArray(item.specs) ? item.specs : [];
    specsEl.innerHTML = rows.map(([k, v]) => `
      <div class="ul-spec-row">
        <span class="ul-spec-key">${k}</span>
        <span class="ul-spec-val">${v}</span>
      </div>`).join('');
  }

  const qPill = document.getElementById('ul-queue-pill');
  if (unlockPopupQueue.length > 0) {
    qPill.style.display = 'inline-block';
    qPill.textContent = `+${unlockPopupQueue.length}`;
  } else {
    qPill.style.display = 'none';
  }

  const actWrap = document.getElementById('ul-actions');
  actWrap.innerHTML = '';
  const closeAndContinue = (afterFn) => {
    if (performance.now() < unlockPopupReadyAt) return;
    playSfx('coin');
    if (unlockPopupQueue.length > 0) {
      showNextUnlockPopup();
    } else {
      unlockPopupActive = false;
      ov.classList.remove('open');
      if (typeof afterFn === 'function') afterFn();
    }
  };

  const getUlAsset = (k) => (window.__A && window.__A[k]) ? window.__A[k] : k;

  if (item.ctaLabel && typeof item.ctaAction === 'function') {
    const ctaBtn = document.createElement('button');
    const isCrim = item.tone === 'crimson';
    ctaBtn.className = isCrim ? 'ul-btn crimson ns-plate-crimson' : 'ul-btn primary ns-plate-gold';
    ctaBtn.innerHTML = `<span>${item.ctaLabel}</span>`;
    ctaBtn.addEventListener('click', () => {
      if (performance.now() < unlockPopupReadyAt) return;
      playSfx('burst');
      unlockPopupQueue = [];
      unlockPopupActive = false;
      ov.classList.remove('open');
      item.ctaAction();
    });
    actWrap.appendChild(ctaBtn);
  }

  const contBtn = document.createElement('button');
  const hasCta = Boolean(item.ctaLabel && typeof item.ctaAction === 'function');
  contBtn.className = hasCta ? 'ul-btn secondary ns-pill-idle' : 'ul-btn primary ns-plate-gold';
  contBtn.innerHTML = `<span>${unlockPopupQueue.length > 0 ? 'NEXT' : 'CONTINUE'}</span>`;
  contBtn.addEventListener('click', () => closeAndContinue());
  actWrap.appendChild(contBtn);

  ov.classList.add('open');
  playSfx('burst');
}

/* ===================== FORGED CRIMSON DEFEAT DOSSIER (STAGE BOSS · TITAN RAID · PROMOTION) ===================== */
function closeDefeatDossier() {
  defeatDossierActive = false;
  const ov = document.getElementById('defeat-dossier-overlay');
  if (ov) ov.classList.remove('open');
  flushDeferredUnlockPopups();
}

function queueDefeatDossier(report) {
  if (!report) return;
  if (battleTransitionActive || unlockPopupActive || isAnyBlockingUiOpen()) {
    pendingDefeatReport = report;
    return;
  }
  renderDefeatDossier(report);
}

function renderDefeatDossier(report) {
  if (!report) return;
  let ov = document.getElementById('defeat-dossier-overlay');
  if (!ov) {
    ov = document.createElement('div');
    ov.id = 'defeat-dossier-overlay';
    ov.className = 'df2-overlay';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-label', 'Battle Defeat Report');
    document.body.appendChild(ov);
  }

  const myCp = Math.max(0, Number(report.myCp || 0));
  const recCp = Math.max(1, Number(report.recCp || 1));
  const cpRatio = myCp / recCp;
  const cpDiffPct = Math.round((cpRatio - 1) * 100);
  const cpUnder = cpRatio < 0.85;
  const cpBadgeTxt = cpDiffPct >= 0 ? `+${cpDiffPct}% CP` : `${cpDiffPct}% CP`;

  const isHpLoss = report.causeCode === 'hp';
  const causeLabel = isHpLoss ? 'HERO DEFEATED · HP DEPLETED' : `TIME EXPIRED · ${Math.round(report.maxSec || 30)}S LIMIT`;
  const advice = cpUnder
    ? `Squad CP is below Recommended (${fmtNum(recCp)}). Upgrade ATK/HP in Growth, merge higher-tier Gear, or Awaken Heroes.`
    : (isHpLoss
      ? 'Boost Max HP & Regen in Growth, deploy a Shield Hero (Zack / Kael / Kronos), and dodge red-zone slams.'
      : 'More burst DPS needed! Upgrade ATK & Crit in Growth, reroll Core Traits (ATK / Boss DMG), or level Relics.');

  const barPct = Math.max(0, Math.min(100, Number(report.progressPct || 0)));
  const isBossHpBar = report.progressKind === 'boss_hp';

  const cornerSvg = `
    <svg class="df2-orn df2-orn-tl" viewBox="0 0 20 20" aria-hidden="true"><path d="M1,18 L1,6 L6,1 L18,1" fill="none" stroke="#ff6b86" stroke-width="1.9"/><polygon points="7,7 9.5,4.5 12,7 9.5,9.5" fill="#ffe388" stroke="#18080b" stroke-width="0.65"/></svg>
    <svg class="df2-orn df2-orn-tr" viewBox="0 0 20 20" aria-hidden="true"><path d="M19,18 L19,6 L14,1 L2,1" fill="none" stroke="#ff6b86" stroke-width="1.9"/><polygon points="13,7 10.5,4.5 8,7 10.5,9.5" fill="#ffe388" stroke="#18080b" stroke-width="0.65"/></svg>
    <svg class="df2-orn df2-orn-bl" viewBox="0 0 20 20" aria-hidden="true"><path d="M1,2 L1,14 L6,19 L18,19" fill="none" stroke="#d4a446" stroke-width="1.8"/></svg>
    <svg class="df2-orn df2-orn-br" viewBox="0 0 20 20" aria-hidden="true"><path d="M19,2 L19,14 L14,19 L2,19" fill="none" stroke="#d4a446" stroke-width="1.8"/></svg>`;

  const showDungeonShortcut = report.mode === 'raid' || report.mode === 'promo';

  ov.innerHTML = `
    <div class="df2-card">
      ${cornerSvg}
      <div class="df2-head">
        <div class="df2-head-l">
          <div class="df2-kicker">${report.kicker || 'BATTLE DEFEAT'}</div>
          <h2 class="df2-title">${report.title || 'DEFEATED'}</h2>
          <div class="df2-cause ${isHpLoss ? 'is-hp' : 'is-time'}">${causeLabel}</div>
        </div>
        <div class="df2-art-sock">
          <img class="df2-art" src="${report.icon || window.__A['boss_overlord.png']}" alt="" />
        </div>
      </div>

      <div class="df2-obj-box">
        <div class="df2-obj-top">
          <span class="df2-obj-lbl">${report.progressLabel || 'ENEMY STATUS'}</span>
          <b class="df2-obj-val ${isBossHpBar ? 'is-boss' : 'is-wave'}">${report.progressValue || ''}</b>
        </div>
        <div class="df2-bar-track">
          <div class="df2-bar-fill ${isBossHpBar ? 'is-boss' : 'is-wave'}" style="width:${barPct}%;"></div>
        </div>
        ${report.progressSub ? `<div class="df2-obj-sub">${report.progressSub}</div>` : ''}
      </div>

      <div class="df2-stats-grid">
        <div class="df2-stat">
          <span class="df2-sk">SQUAD CP / REC</span>
          <b class="df2-sv ${cpUnder ? 'is-warn' : 'is-ok'}">${fmtNum(myCp)} <small>/ ${fmtNum(recCp)}</small></b>
          <span class="df2-stag ${cpUnder ? 'is-warn' : 'is-ok'}">${cpBadgeTxt}</span>
        </div>
        <div class="df2-stat">
          <span class="df2-sk">LIVE / AVG DPS</span>
          <b class="df2-sv is-gold">${fmtNum(report.dps || 0)}<small>/s</small></b>
          <span class="df2-stag">${report.dpsNote || 'SQUAD OUTPUT'}</span>
        </div>
        <div class="df2-stat">
          <span class="df2-sk">TIME SURVIVED</span>
          <b class="df2-sv">${(report.elapsedSec || 0).toFixed(1)}s <small>/ ${Math.round(report.maxSec || 30)}s</small></b>
          <span class="df2-stag">${isHpLoss ? 'KO EARLY' : 'TIMEOUT'}</span>
        </div>
        <div class="df2-stat">
          <span class="df2-sk">${report.fourthLabel || 'NEXT STEP'}</span>
          <b class="df2-sv is-cyan">${report.fourthValue || 'FARM LOOP'}</b>
          <span class="df2-stag">${report.fourthSub || 'UPGRADE SQUAD'}</span>
        </div>
      </div>

      <div class="df2-advice">
        <span class="df2-adv-lbl">TACTICAL DIAGNOSIS</span>
        <p class="df2-adv-txt">${advice}</p>
      </div>

      <div class="df2-jumps" aria-label="Quick Upgrade Shortcuts">
        <button type="button" class="df2-jump-btn" data-df2-open="growth">
          <img src="${window.__A['nav_growth.png']}" alt="" /><span>GROWTH</span>
        </button>
        <button type="button" class="df2-jump-btn" data-df2-open="gear">
          <img src="${window.__A['nav_gear.png']}" alt="" /><span>GEAR</span>
        </button>
        <button type="button" class="df2-jump-btn" data-df2-open="hero">
          <img src="${window.__A['nav_hero.png']}" alt="" /><span>HERO</span>
        </button>
        <button type="button" class="df2-jump-btn" data-df2-open="shop">
          <img src="${window.__A['nav_shop.png']}" alt="" /><span>SUMMON</span>
        </button>
      </div>

      <div class="df2-foot ${showDungeonShortcut ? 'has-two' : ''}">
        ${showDungeonShortcut ? `
          <button type="button" class="df2-cta ns-pill-idle" id="btn-df2-dungeon">
            <span>OPEN ${report.mode === 'promo' ? 'PROMOTION' : 'DUNGEON'}</span>
          </button>` : ''}
        <button type="button" class="df2-cta ns-plate-gold" id="btn-df2-close">
          <span>${report.mode === 'stage' ? `FARM LOOP (RETRY CD ${BOSS_RETRY_COOLDOWN_SEC}S)` : 'RETURN TO ARENA'}</span>
        </button>
      </div>
    </div>`;

  ov.onclick = (e) => {
    if (e.target === ov) { playSfx('coin'); closeDefeatDossier(); }
  };
  ov.querySelectorAll('[data-df2-open]').forEach(btn => {
    btn.addEventListener('click', () => {
      const targetTab = btn.dataset.df2Open;
      playSfx('coin');
      closeDefeatDossier();
      if (targetTab) openModal(targetTab);
    });
  });
  const dngBtn = document.getElementById('btn-df2-dungeon');
  if (dngBtn) {
    dngBtn.addEventListener('click', () => {
      playSfx('coin');
      closeDefeatDossier();
      state.dungeonSubTab = report.mode === 'promo' ? 'promo' : 'raid';
      openModal('dungeon');
    });
  }
  const closeBtn = document.getElementById('btn-df2-close');
  if (closeBtn) {
    closeBtn.addEventListener('click', () => {
      playSfx('coin');
      closeDefeatDossier();
    });
  }

  defeatDossierActive = true;
  ov.classList.add('open');
  playSfx('smoke');
}
