// Mini combat log and live squad DPS telemetry widget.
'use strict';

/* ===================== MINI COMBAT LOG & LIVE SQUAD DPS ENGINE ===================== */
const telemetry = {
  open: false,
  tab: 'dps',      // 'dps' | 'log'
  logFilter: 'all', // 'all' | 'drop'
  windowSec: 10,
  samples: [],     // ring buffer of { ts, heroIdx, dmg }
  totals: [],
  peakCrit: 0,
  logs: []         // max 40 entries { time, cat, html }
};

function _telHeroCount() {
  return (typeof HERO_ROSTER !== 'undefined' && Array.isArray(HERO_ROSTER) && HERO_ROSTER.length > 0)
    ? HERO_ROSTER.length
    : 10;
}

function _ensureTelTotals() {
  const n = _telHeroCount();
  while (telemetry.totals.length < n) telemetry.totals.push(0);
  return n;
}

function telNowStamp() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}:${String(d.getSeconds()).padStart(2,'0')}`;
}

function recordTelemetryDamage(heroIdx, dmg, isCrit) {
  if (!Number.isFinite(dmg) || dmg <= 0) return;
  const n = _ensureTelTotals();
  const idx = (typeof heroIdx === 'number' && heroIdx >= 0 && heroIdx < n) ? heroIdx : 0;
  const now = performance.now();
  telemetry.samples.push({ ts: now, heroIdx: idx, dmg });
  if (telemetry.samples.length > 900) telemetry.samples.splice(0, 300);
  telemetry.totals[idx] = (telemetry.totals[idx] || 0) + dmg;
  if (isCrit && dmg > telemetry.peakCrit) telemetry.peakCrit = dmg;
}

function pushCombatLog(cat, htmlMsg) {
  telemetry.logs.unshift({ time: telNowStamp(), cat: cat || 'info', html: htmlMsg });
  if (telemetry.logs.length > 40) telemetry.logs.length = 40;
  if (telemetry.open && telemetry.tab === 'log') renderTelemetryBody();
}

function resetTelemetryDps() {
  telemetry.samples = [];
  telemetry.totals = new Array(_telHeroCount()).fill(0);
  telemetry.peakCrit = 0;
  renderTelemetryBody();
  showToast(state.lang === 'id' ? 'Meteran DPS di-reset!' : 'DPS Meter reset!');
}

function clearCombatLogs() {
  telemetry.logs = [];
  renderTelemetryBody();
}

function computeLiveDps() {
  const now = performance.now();
  const cutoff = now - telemetry.windowSec * 1000;
  let firstValid = 0;
  while (firstValid < telemetry.samples.length && telemetry.samples[firstValid].ts < cutoff) firstValid++;
  if (firstValid > 0) telemetry.samples.splice(0, firstValid);
  const n = _ensureTelTotals();
  const perHero = new Array(n).fill(0);
  let sum = 0;
  for (let i = 0; i < telemetry.samples.length; i++) {
    const s = telemetry.samples[i];
    if (s.heroIdx >= 0 && s.heroIdx < n && Number.isFinite(s.dmg)) {
      perHero[s.heroIdx] += s.dmg;
      sum += s.dmg;
    }
  }
  const span = Math.max(1.0, telemetry.samples.length > 1
    ? Math.min(telemetry.windowSec, (now - telemetry.samples[0].ts) / 1000)
    : 1.0);
  return {
    totalDps: sum / span,
    perHeroDps: perHero.map(v => v / span),
    perHeroTotal: telemetry.totals
  };
}

function renderTelemetryBody() {
  const pillDps = document.getElementById('tel-pill-dps');
  const data = computeLiveDps();
  if (pillDps) pillDps.textContent = `${fmtNum(data.totalDps)}/s`;
  if (!telemetry.open) return;

  const body = document.getElementById('tel-body');
  const clearBtn = document.getElementById('tel-btn-clear');
  const isId = state.lang === 'id';
  if (!body) return;

  if (telemetry.tab === 'dps') {
    if (clearBtn) clearBtn.textContent = 'RST';
    const activeSet = new Set(state.partySlots || [0]);
    const rows = [];
    for (let i = 0; i < HERO_ROSTER.length; i++) {
      const dpsVal = Number.isFinite(data.perHeroDps[i]) ? data.perHeroDps[i] : 0;
      const totVal = Number.isFinite(data.perHeroTotal[i]) ? data.perHeroTotal[i] : 0;
      if (activeSet.has(i) || totVal > 0) {
        rows.push({
          idx: i,
          hero: HERO_ROSTER[i],
          dps: dpsVal,
          tot: totVal
        });
      }
    }
    rows.sort((a, b) => (b.tot - a.tot) || (b.dps - a.dps));
    const grandTot = rows.reduce((acc, r) => acc + (r.tot > 0 ? r.tot : 0), 0);
    const maxTot = rows.reduce((m, r) => Math.max(m, r.tot > 0 ? r.tot : 0), 0);
    const barColors = [
      'linear-gradient(90deg,#3ecbff,#82f7ff)',
      'linear-gradient(90deg,#a66bff,#d4a3ff)',
      'linear-gradient(90deg,#e03b5a,#ff849c)',
      'linear-gradient(90deg,#ff5e9c,#ffb3d1)',
      'linear-gradient(90deg,#32e8a5,#98ffe0)',
      'linear-gradient(90deg,#8c66ff,#e699ff)',
      'linear-gradient(90deg,#c46bff,#f4c7ff)',
      'linear-gradient(90deg,#f0b94b,#ffe999)',
      'linear-gradient(90deg,#ffd25a,#fff4ba)',
      'linear-gradient(90deg,#ff5630,#ffad5c)'
    ];
    body.innerHTML = `
      <div class="tel-summary-bar">
        <div class="tel-sum-cell">
          <small>${isId ? 'TOTAL DPS' : 'SQUAD DPS'}</small>
          <b>${fmtNum(data.totalDps)}/s</b>
        </div>
        <div class="tel-sum-cell right">
          <small>PEAK CRIT</small>
          <span class="gold">${fmtNum(telemetry.peakCrit)}</span>
        </div>
      </div>
      <div class="tel-rows-list">
      ${rows.map((r, rank) => {
        const share = grandTot > 0 ? Math.min(100, Math.max(0, Math.round((r.tot / grandTot) * 100))) : 0;
        const barW = (maxTot > 0 && r.tot > 0) ? Math.max(4, Math.min(100, Math.round((r.tot / maxTot) * 100))) : 0;
        const isMvp = rank === 0 && r.tot > 0;
        return `
        <div class="tel-hero-row${isMvp ? ' is-mvp' : ''}">
          <img class="tel-hero-port" src="${r.hero.portrait}" alt="${r.hero.name}" />
          <div class="tel-hero-main">
            <div class="tel-hero-top">
              <span class="tel-hero-id">
                <span class="tel-hero-nm">${r.hero.shortName || r.hero.name}</span>
                ${isMvp ? '<span class="tel-mvp-tag">MVP</span>' : ''}
              </span>
              <span class="tel-hero-val"><b>${fmtNum(r.dps)}/s</b><small>${share}%</small></span>
            </div>
            <div class="tel-bar-track">
              <div class="tel-bar-fill" style="width:${barW}%; background:${barColors[r.idx % barColors.length]};"></div>
            </div>
          </div>
        </div>`;
      }).join('')}
      </div>`;
  } else {
    if (clearBtn) clearBtn.textContent = 'CLR';
    const list = telemetry.logFilter === 'drop'
      ? telemetry.logs.filter(l => l.cat === 'drop')
      : telemetry.logs;
    body.innerHTML = `
      <div class="tel-log-filters">
        <button class="tel-filter-chip ${telemetry.logFilter === 'all' ? 'active' : ''}" data-tel-f="all">${isId ? 'SEMUA' : 'ALL'} (${telemetry.logs.length})</button>
        <button class="tel-filter-chip ${telemetry.logFilter === 'drop' ? 'active' : ''}" data-tel-f="drop">${isId ? 'DROP RELIC' : 'RELIC DROPS'}</button>
      </div>
      ${list.length === 0
        ? `<div class="tel-empty">${isId ? 'Belum ada catatan combat / drop.' : 'No combat or drop entries yet.'}</div>`
        : list.map(item => `
          <div class="tel-log-item cat-${item.cat}">
            <span class="tl-time">[${item.time}]</span>${item.html}
          </div>`).join('')}`;
    body.querySelectorAll('[data-tel-f]').forEach(btn => {
      btn.addEventListener('click', () => {
        telemetry.logFilter = btn.dataset.telF;
        renderTelemetryBody();
      });
    });
  }
}

(function initTelemetryDock() {
  const dock = document.getElementById('telemetry-dock');
  const toggleBtn = document.getElementById('btn-tel-toggle');
  const caret = document.getElementById('tel-pill-caret');
  const tabDps = document.getElementById('tel-tab-dps');
  const tabLog = document.getElementById('tel-tab-log');
  const clrBtn = document.getElementById('tel-btn-clear');
  if (!dock || !toggleBtn) return;

  toggleBtn.addEventListener('click', () => {
    telemetry.open = !telemetry.open;
    dock.classList.toggle('open', telemetry.open);
    if (caret) caret.textContent = telemetry.open ? '▴' : '▾';
    renderTelemetryBody();
  });
  tabDps.addEventListener('click', () => {
    telemetry.tab = 'dps';
    tabDps.classList.add('active');
    tabLog.classList.remove('active');
    renderTelemetryBody();
  });
  tabLog.addEventListener('click', () => {
    telemetry.tab = 'log';
    tabLog.classList.add('active');
    tabDps.classList.remove('active');
    renderTelemetryBody();
  });
  clrBtn.addEventListener('click', () => {
    if (telemetry.tab === 'dps') resetTelemetryDps();
    else clearCombatLogs();
  });
  setInterval(renderTelemetryBody, 360);
})();
