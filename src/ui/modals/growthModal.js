// Modal renderer for "growth" tab — Solo Leveling / Slayer Legend Tactical Status Console.
'use strict';

let _gsHoldDelayTimer = null;
let _gsHoldRepeatTimer = null;
let _gsHoldKey = null;
let _gsHoldTicks = 0;
let _gsPreviewKey = null; // stat key | 'ALL' | null

function stopGrowthHold() {
  if (_gsHoldDelayTimer) { clearTimeout(_gsHoldDelayTimer); _gsHoldDelayTimer = null; }
  if (_gsHoldRepeatTimer) { clearTimeout(_gsHoldRepeatTimer); _gsHoldRepeatTimer = null; }
  if (_gsHoldKey) {
    const heldBtn = modalBody && modalBody.querySelector(`[data-gs-up="${_gsHoldKey}"]`);
    if (heldBtn) heldBtn.classList.remove('is-holding');
  }
  _gsHoldKey = null;
  _gsHoldTicks = 0;
}

if (typeof window !== 'undefined') {
  window.addEventListener('pointerup', stopGrowthHold, { passive: true });
  window.addEventListener('pointercancel', stopGrowthHold, { passive: true });
  window.addEventListener('blur', stopGrowthHold, { passive: true });
}

function _gsPreviewStatsWithDeltas(baseStats, deltas) {
  const keys = Object.keys(deltas || {});
  if (!keys.length) return { nextStats: baseStats, cpGain: 0 };
  const saved = {};
  let changed = false;
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    const add = deltas[k] || 0;
    if (add > 0) {
      saved[k] = state[k] || 0;
      state[k] = saved[k] + add;
      changed = true;
    }
  }
  if (!changed) return { nextStats: baseStats, cpGain: 0 };
  invalidateStatsCache();
  const nextStats = getStats();
  for (const k in saved) state[k] = saved[k];
  invalidateStatsCache();
  return { nextStats, cpGain: Math.max(0, nextStats.cp - baseStats.cp) };
}

function _gsPlanAutoAllocate(baseStats) {
  const keys = ['atkLv', 'hpLv', 'regenLv', 'critLv', 'critDmgLv', 'spdLv'];
  const simLv = {};
  const maxCaps = {
    atkLv: Number.MAX_SAFE_INTEGER,
    hpLv: Number.MAX_SAFE_INTEGER,
    regenLv: Number.MAX_SAFE_INTEGER,
    critLv: 45,
    critDmgLv: Number.MAX_SAFE_INTEGER,
    spdLv: 60
  };
  for (let i = 0; i < keys.length; i++) simLv[keys[i]] = state[keys[i]] || 0;

  let budget = Math.floor(state.gold || 0);
  let totalCost = 0;
  let totalLevels = 0;
  let cheapestNextCost = Infinity;
  const deltas = {};
  const MAX_STEPS = 500;

  while (totalLevels < MAX_STEPS) {
    let bestKey = null;
    let bestCost = Infinity;
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (simLv[k] >= maxCaps[k]) continue;
      const c = growthCostAt(k, simLv[k]);
      if (Number.isFinite(c) && c > 0 && c < bestCost) {
        bestCost = c;
        bestKey = k;
      }
    }
    if (!bestKey) break;
    if (totalLevels === 0) cheapestNextCost = bestCost;
    if (bestCost > budget) break;
    budget -= bestCost;
    totalCost += bestCost;
    simLv[bestKey]++;
    deltas[bestKey] = (deltas[bestKey] || 0) + 1;
    totalLevels++;
  }

  const allMaxed = cheapestNextCost === Infinity && totalLevels === 0;
  const { cpGain, nextStats } = totalLevels > 0
    ? _gsPreviewStatsWithDeltas(baseStats, deltas)
    : { cpGain: 0, nextStats: baseStats };

  return {
    deltas,
    totalLevels,
    totalCost,
    cpGain,
    nextCp: nextStats.cp,
    cheapestNextCost,
    allMaxed,
    canRun: totalLevels > 0
  };
}

function _gsBuildStatDefs(stats) {
  const atkScaleRatio = stats.atk / Math.max(1, getGrowthBaseValue('atkLv', state.atkLv));
  const hpScaleRatio = stats.maxHp / Math.max(1, getGrowthBaseValue('hpLv', state.hpLv));
  const msStep = GROWTH_MILESTONE_STEP;

  const msProgress = (lv) => {
    const l = Math.max(0, Math.floor(lv || 0));
    const nextMs = (Math.floor(l / msStep) + 1) * msStep;
    const inStep = l % msStep;
    return {
      pct: Math.round((inStep / msStep) * 100),
      tag: `×1.22 AT LV.${nextMs}`,
      ratioTxt: `${inStep}/${msStep}`
    };
  };

  return [
    {
      key: 'atkLv', short: 'ATK', title: 'ATK POWER', accent: '#ff6b6b',
      icon: window.__A['stat_atk.png'],
      val: fmtNum(stats.atk),
      nextFn: (n) => fmtNum(Math.round(getGrowthBaseValue('atkLv', state.atkLv + n) * atkScaleRatio)),
      prog: msProgress(state.atkLv)
    },
    {
      key: 'hpLv', short: 'HP', title: 'MAX HP', accent: '#4dffb8',
      icon: window.__A['stat_hp.png'],
      val: fmtNum(stats.maxHp),
      nextFn: (n) => fmtNum(Math.round(getGrowthBaseValue('hpLv', state.hpLv + n) * hpScaleRatio)),
      prog: msProgress(state.hpLv)
    },
    {
      key: 'regenLv', short: 'REGEN', title: 'HP REGEN', accent: '#5df2ff',
      icon: window.__A['stat_regen.png'],
      val: `${fmtNum(stats.hpRegen)}/s`,
      nextFn: (n) => `${fmtNum(Math.round(stats.maxHp * 0.015 + getGrowthBaseValue('regenLv', state.regenLv + n)))}/s`,
      prog: msProgress(state.regenLv)
    },
    {
      key: 'critLv', short: 'CRIT', title: 'CRIT RATE', accent: '#ffd95a',
      icon: window.__A['stat_crit_rate.png'],
      val: `${Math.round(stats.critChance * 100)}%`,
      nextFn: (n) => `${Math.min(100, Math.round((stats.critChance + Math.max(0, Math.min(45, state.critLv + n) - Math.min(45, state.critLv)) * 0.015) * 100))}%`,
      prog: {
        pct: Math.min(100, Math.round(((state.critLv || 0) / 45) * 100)),
        tag: '+1.5% / LV',
        ratioTxt: `${Math.min(45, state.critLv || 0)}/45`
      }
    },
    {
      key: 'critDmgLv', short: 'CDMG', title: 'CRIT DAMAGE', accent: '#ff9b42',
      icon: window.__A['stat_crit_dmg.png'],
      val: `${Math.round(stats.critMult * 100)}%`,
      nextFn: (n) => `${Math.round((stats.critMult + n * 0.12) * 100)}%`,
      prog: {
        pct: Math.round((((state.critDmgLv || 0) % 25) / 25) * 100),
        tag: '+12% / LV · INFINITE',
        ratioTxt: `LV.${state.critDmgLv || 0}`
      }
    },
    {
      key: 'spdLv', short: 'HASTE', title: 'SKILL HASTE', accent: '#c084fc',
      icon: window.__A['stat_haste.png'],
      val: `${stats.skillHaste.toFixed(2)}x`,
      nextFn: (n) => `${Math.min(3.5, stats.skillHaste + Math.max(0, Math.min(60, state.spdLv + n) - Math.min(60, state.spdLv)) * 0.025).toFixed(2)}x`,
      prog: {
        pct: Math.min(100, Math.round(((state.spdLv || 0) / 60) * 100)),
        tag: '+2.5% / LV',
        ratioTxt: `${Math.min(60, state.spdLv || 0)}/60`
      }
    }
  ];
}

function _gsFlashEl(el, cls) {
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

function _gsUpdateLiveCpPreview(root, stats, rowMeta, autoPlan) {
  if (!root) return;
  const curCpEl = root.querySelector('#gs2-cp-cur');
  const prevWrap = root.querySelector('#gs2-cp-preview');
  const nextCpEl = root.querySelector('#gs2-cp-next');
  const gainEl = root.querySelector('#gs2-cp-gain');
  const srcEl = root.querySelector('#gs2-cp-src');
  if (curCpEl) curCpEl.textContent = fmtNum(stats.cp);

  let preview = null;
  if (_gsPreviewKey === 'ALL' && autoPlan && autoPlan.canRun) {
    preview = {
      nextCp: autoPlan.nextCp,
      cpGain: autoPlan.cpGain,
      label: `AUTO-ALLOCATE +${autoPlan.totalLevels} LV`
    };
  } else if (_gsPreviewKey && rowMeta[_gsPreviewKey] && !rowMeta[_gsPreviewKey].info.maxed) {
    const rm = rowMeta[_gsPreviewKey];
    preview = {
      nextCp: stats.cp + rm.cpGain,
      cpGain: rm.cpGain,
      label: `${rm.def.short} +${rm.info.count}`
    };
  } else if (autoPlan && autoPlan.canRun) {
    preview = {
      nextCp: autoPlan.nextCp,
      cpGain: autoPlan.cpGain,
      label: `AUTO +${autoPlan.totalLevels} LV`
    };
  } else {
    const firstOpen = Object.values(rowMeta).find(rm => !rm.info.maxed);
    if (firstOpen) {
      preview = {
        nextCp: stats.cp + firstOpen.cpGain,
        cpGain: firstOpen.cpGain,
        label: `${firstOpen.def.short} +${firstOpen.info.count}`
      };
    }
  }

  if (prevWrap && nextCpEl && gainEl && srcEl) {
    if (preview && preview.cpGain > 0) {
      prevWrap.classList.add('has-gain');
      nextCpEl.textContent = fmtNum(preview.nextCp);
      gainEl.textContent = `+${fmtNum(preview.cpGain)} CP`;
      srcEl.textContent = preview.label;
    } else {
      prevWrap.classList.remove('has-gain');
      nextCpEl.textContent = fmtNum(stats.cp);
      gainEl.textContent = '+0 CP';
      srcEl.textContent = 'SELECT OR HOVER STAT';
    }
  }
}

function syncGrowthModalDom(flashedKeys = []) {
  const root = modalBody && modalBody.querySelector('.gs2-wrap');
  if (!root) return null;
  invalidateStatsCache();
  const stats = getStats();
  const statDefs = _gsBuildStatDefs(stats);
  const autoPlan = _gsPlanAutoAllocate(stats);
  const rowMeta = {};

  const goldEl = root.querySelector('#gs2-gold-val');
  if (goldEl) goldEl.textContent = `${fmtNum(state.gold)} G`;

  root.querySelectorAll('[data-gs-bulk]').forEach(btn => {
    const val = btn.dataset.gsBulk === 'MAX' ? 'MAX' : Number(btn.dataset.gsBulk);
    const active = state.growthBulk === val;
    btn.classList.toggle('active', active);
    btn.classList.toggle('ns-pill-active', active);
    btn.classList.toggle('ns-pill-idle', !active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });

  // Update Left Anchor mini stat chips
  const sumMap = {
    atk: fmtNum(stats.atk),
    hp: fmtNum(stats.maxHp),
    crit: `${Math.round(stats.critChance * 100)}%`,
    haste: `${stats.skillHaste.toFixed(2)}x`
  };
  Object.entries(sumMap).forEach(([k, v]) => {
    const el = root.querySelector(`[data-gs-sum="${k}"]`);
    if (el) el.textContent = v;
  });

  // Update each of the 6 stat rows in-place (preserves pointer capture during hold-to-upgrade!)
  statDefs.forEach(def => {
    const info = calcBulkUpgrade(def.key, state.growthBulk);
    const canBuy = !info.maxed && state.gold >= info.totalCost;
    const curLv = state[def.key] || 0;
    const nextLv = info.maxed ? curLv : (curLv + info.count);
    const nextVal = info.maxed ? 'MAXED' : def.nextFn(info.count);
    const { cpGain } = info.maxed ? { cpGain: 0 } : _gsPreviewStatsWithDeltas(stats, { [def.key]: info.count });
    rowMeta[def.key] = { def, info, cpGain, canBuy };

    const row = root.querySelector(`[data-gs-row="${def.key}"]`);
    if (!row) return;
    row.classList.toggle('can-buy', canBuy);
    row.classList.toggle('is-maxed', info.maxed);

    const lvEl = row.querySelector('.gs2-row-lv');
    if (lvEl) lvEl.innerHTML = info.maxed
      ? `LV.${curLv} <span class="gs2-max-tag">MAX</span>`
      : `LV.${curLv} <span class="gs2-lv-arrow">›</span> <b>LV.${nextLv}</b>`;

    const valEl = row.querySelector('.gs2-row-val');
    if (valEl) valEl.innerHTML = info.maxed
      ? `<span>${def.val}</span>`
      : `<span>${def.val}</span><span class="gs2-val-arrow">→</span><b class="gs2-val-next">${nextVal}</b>`;

    const cpEl = row.querySelector('.gs2-row-cp');
    if (cpEl) {
      cpEl.textContent = info.maxed ? 'MAX' : (cpGain > 0 ? `+${fmtNum(cpGain)} CP` : 'UTIL');
      cpEl.classList.toggle('is-util', !info.maxed && cpGain <= 0);
    }

    const barFill = row.querySelector('.gs2-ms-fill');
    if (barFill) barFill.style.width = `${def.prog.pct}%`;
    const msTag = row.querySelector('.gs2-ms-tag');
    if (msTag) msTag.textContent = def.prog.tag;
    const msRat = row.querySelector('.gs2-ms-ratio');
    if (msRat) msRat.textContent = def.prog.ratioTxt;

    const icoFrame = row.querySelector('.gs2-ico-frame');
    if (icoFrame) {
      icoFrame.src = canBuy ? window.__A['ui_v3_frame_active_hole.png'] : window.__A['ui_v3_frame_idle_hole.png'];
    }

    const upBtn = row.querySelector(`[data-gs-up="${def.key}"]`);
    if (upBtn) {
      upBtn.disabled = !canBuy;
      upBtn.classList.toggle('is-ready', canBuy);
      upBtn.classList.toggle('has-cost-short', !info.maxed && !canBuy);
      upBtn.classList.toggle('ns-plate-gold', canBuy);
      upBtn.classList.toggle('ns-plate-ivory', !info.maxed && !canBuy);
      upBtn.classList.toggle('ns-pill-idle', info.maxed);
      const actEl = upBtn.querySelector('.gs2-up-act');
      const costEl = upBtn.querySelector('.gs2-up-cost-num');
      const coinEl = upBtn.querySelector('.gs2-up-coin');
      if (actEl) actEl.textContent = info.maxed ? 'MAXED' : `UP +${info.count}`;
      if (costEl) {
        costEl.textContent = info.maxed ? 'COMPLETE' : `${fmtNum(info.totalCost)} G`;
        costEl.classList.toggle('cost-short', !info.maxed && !canBuy);
      }
      if (coinEl) coinEl.style.display = info.maxed ? 'none' : '';
    }

    if (flashedKeys.includes(def.key)) {
      _gsFlashEl(row, 'just-upgraded');
    }
  });

  // Update Auto-Allocate button
  const autoBtn = root.querySelector('#btn-gs2-auto-all');
  if (autoBtn) {
    autoBtn.disabled = !autoPlan.canRun;
    autoBtn.classList.toggle('is-ready', autoPlan.canRun);
    autoBtn.classList.toggle('ns-plate-crimson', autoPlan.canRun);
    autoBtn.classList.toggle('ns-pill-idle', !autoPlan.canRun);
    const mainEl = autoBtn.querySelector('.gs2-auto-main');
    const subEl = autoBtn.querySelector('.gs2-auto-sub');
    if (mainEl) {
      mainEl.textContent = autoPlan.allMaxed
        ? 'ALL STATS MAXED'
        : (autoPlan.canRun ? `UPGRADE ALL (+${autoPlan.totalLevels} LV)` : 'UPGRADE ALL');
    }
    if (subEl) {
      subEl.textContent = autoPlan.allMaxed
        ? 'MAXIMUM ENHANCEMENT'
        : (autoPlan.canRun
          ? `${fmtNum(autoPlan.totalCost)} G · +${fmtNum(autoPlan.cpGain)} CP`
          : `NEED ${fmtNum(autoPlan.cheapestNextCost)} G`);
    }
  }

  _gsUpdateLiveCpPreview(root, stats, rowMeta, autoPlan);
  if (flashedKeys.length > 0) {
    _gsFlashEl(root.querySelector('#gs2-cp-box'), 'cp-bumped');
  }
  root._gsLatest = { stats, rowMeta, autoPlan };
  return root._gsLatest;
}

function _gsExecuteSingleUpgrade(key, silentToast = false) {
  const info = calcBulkUpgrade(key, state.growthBulk);
  if (info.maxed || state.gold < info.totalCost) {
    if (!silentToast && !info.maxed) showToast('Not enough Gold!');
    return false;
  }
  const _apply = (srv) => {
    if (!srv || !srv.serverAuthoritative) state.gold -= info.totalCost;
    state[key] += info.count;
    addQuestProgress('upgrade', info.count);
    recordActivity('upgrades', info.count);
    playSfx('coin');
    saveGameState();
    syncHud();
    if (typeof updateNavBadges === 'function') updateNavBadges();
    syncGrowthModalDom([key]);
  };
  if (typeof SupabaseOnline !== 'undefined' && SupabaseOnline.isOnlineReady()) {
    return SupabaseOnline.spendVerified('growth_upgrade', { gold: info.totalCost }, { stat: key, count: info.count }, _apply);
  }
  _apply({ serverAuthoritative: false });
  return true;
}

function _gsExecuteAutoAllocate() {
  stopGrowthHold();
  const baseStats = getStats();
  const plan = _gsPlanAutoAllocate(baseStats);
  if (!plan.canRun) {
    showToast(plan.allMaxed ? 'All stats are already MAX!' : 'Not enough Gold!');
    return;
  }
  const _apply = (srv) => {
    if (!srv || !srv.serverAuthoritative) state.gold -= plan.totalCost;
    const touched = [];
    Object.entries(plan.deltas).forEach(([k, add]) => {
      if (add > 0) {
        state[k] = (state[k] || 0) + add;
        touched.push(k);
      }
    });
    addQuestProgress('upgrade', plan.totalLevels);
    recordActivity('upgrades', plan.totalLevels);
    playSfx('burst');
    saveGameState();
    syncHud();
    if (typeof updateNavBadges === 'function') updateNavBadges();
    syncGrowthModalDom(touched);
    showToast(`UPGRADE ALL +${plan.totalLevels} LV! (+${fmtNum(plan.cpGain)} CP)`);
  };
  if (typeof SupabaseOnline !== 'undefined' && SupabaseOnline.isOnlineReady()) {
    SupabaseOnline.spendVerified('growth_upgrade', { gold: plan.totalCost }, { auto: true, totalLevels: plan.totalLevels }, _apply);
  } else {
    _apply({ serverAuthoritative: false });
  }
}

function _gsStartHoldUpgrade(key, btnEl) {
  stopGrowthHold();
  _gsPreviewKey = key;
  const firstRes = _gsExecuteSingleUpgrade(key, false);
  if (!firstRes) return;
  _gsHoldKey = key;
  _gsHoldTicks = 0;
  if (btnEl) btnEl.classList.add('is-holding');

  const scheduleNext = async () => {
    if (_gsHoldKey !== key || activeModal !== 'growth') {
      stopGrowthHold();
      return;
    }
    const res = _gsExecuteSingleUpgrade(key, true);
    const ok = (res && typeof res.then === 'function') ? await res : Boolean(res);
    if (!ok || _gsHoldKey !== key || activeModal !== 'growth') {
      stopGrowthHold();
      return;
    }
    _gsHoldTicks++;
    const stepMs = _gsHoldTicks > 10 ? 55 : (_gsHoldTicks > 4 ? 85 : 130);
    _gsHoldRepeatTimer = setTimeout(scheduleNext, stepMs);
  };

  if (firstRes && typeof firstRes.then === 'function') {
    firstRes.then((ok) => {
      if (!ok || _gsHoldKey !== key || activeModal !== 'growth') {
        stopGrowthHold();
        return;
      }
      _gsHoldDelayTimer = setTimeout(scheduleNext, 180);
    });
  } else {
    _gsHoldDelayTimer = setTimeout(scheduleNext, 280);
  }
}

function renderGrowthModal(stats, tab) {
  stopGrowthHold();
  const hero = typeof getActiveHero === 'function' ? getActiveHero() : HERO_ROSTER[0];
  const curHP = (state.heroProg && state.heroProg[activeHeroIdx]) || { lv: 1, stars: 1 };
  const promoInfo = typeof getPromoRankInfo === 'function' ? getPromoRankInfo(state.promoRank) : { name: 'RECRUIT', short: 'REC', color: '#9aa7c7' };
  const statDefs = _gsBuildStatDefs(stats);
  const bulks = [1, 10, 100, 'MAX'];

  const topbarPlateSvg = `
    <svg class="gs2-topbar-svg" viewBox="0 0 920 52" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="gs2TbBg" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#2c2119" stop-opacity="0.90"/>
          <stop offset="52%" stop-color="#19130e" stop-opacity="0.92"/>
          <stop offset="100%" stop-color="#0e0a08" stop-opacity="0.95"/>
        </linearGradient>
        <linearGradient id="gs2TbGold" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#875f22"/>
          <stop offset="16%" stop-color="#e5bc60"/>
          <stop offset="50%" stop-color="#fff4c6"/>
          <stop offset="84%" stop-color="#e5bc60"/>
          <stop offset="100%" stop-color="#875f22"/>
        </linearGradient>
      </defs>
      <path d="M12,2 L908,2 L918,12 L918,40 L908,50 L12,50 L2,40 L2,12 Z" fill="url(#gs2TbBg)" stroke="rgba(216,170,78,0.62)" stroke-width="1.4"/>
      <path d="M14,5.5 L906,5.5 L914.5,14 L914.5,38 L906,46.5 L14,46.5 L5.5,38 L5.5,14 Z" fill="none" stroke="rgba(255,228,162,0.16)" stroke-width="0.85"/>
      <line x1="14" y1="2" x2="906" y2="2" stroke="url(#gs2TbGold)" stroke-width="2.1"/>
      <line x1="22" y1="50" x2="898" y2="50" stroke="rgba(216,170,78,0.48)" stroke-width="1.3"/>
      <line x1="2.5" y1="14" x2="2.5" y2="38" stroke="#e63946" stroke-width="2.8"/>
      <polygon points="360,2 380,2 364,50 344,50" fill="rgba(255,232,168,0.035)"/>
      <path d="M294,2 L300,2 L297,5.5 L291,5.5 Z M304,2 L310,2 L307,5.5 L301,5.5 Z M314,2 L320,2 L317,5.5 L311,5.5 Z" fill="#f3ce6f" opacity="0.85"/>
    </svg>`;

  const goldPillSvg = `
    <svg class="gs2-gold-svg" viewBox="0 0 154 34" preserveAspectRatio="none" aria-hidden="true">
      <path d="M8,1.5 L146,1.5 L152.5,8 L152.5,26 L146,32.5 L8,32.5 L1.5,26 L1.5,8 Z" fill="rgba(20,14,10,0.90)" stroke="rgba(229,188,96,0.68)" stroke-width="1.3"/>
      <path d="M10,4.5 L144,4.5 L149.5,10 L149.5,24 L144,29.5 L10,29.5 L4.5,24 L4.5,10 Z" fill="none" stroke="rgba(255,236,184,0.15)" stroke-width="0.8"/>
      <line x1="12" y1="1.5" x2="142" y2="1.5" stroke="#ffe79e" stroke-width="1.7"/>
      <polygon points="1.5,17 4.5,14 7.5,17 4.5,20" fill="#e63946"/>
    </svg>`;

  const cornerSvg = `
    <svg class="gs2-orn gs2-orn-tl" viewBox="0 0 20 20" aria-hidden="true"><path d="M1,18 L1,6 L6,1 L18,1" fill="none" stroke="#f5d988" stroke-width="1.9"/><path d="M4.5,14 L4.5,7.5 L7.5,4.5 L14,4.5" fill="none" stroke="#b88430" stroke-width="0.95"/><polygon points="7,7 9.5,4.5 12,7 9.5,9.5" fill="#e63946" stroke="#fff4cc" stroke-width="0.65"/></svg>
    <svg class="gs2-orn gs2-orn-tr" viewBox="0 0 20 20" aria-hidden="true"><path d="M19,18 L19,6 L14,1 L2,1" fill="none" stroke="#f5d988" stroke-width="1.9"/><path d="M15.5,14 L15.5,7.5 L12.5,4.5 L6,4.5" fill="none" stroke="#b88430" stroke-width="0.95"/><polygon points="13,7 10.5,4.5 8,7 10.5,9.5" fill="#e63946" stroke="#fff4cc" stroke-width="0.65"/></svg>
    <svg class="gs2-orn gs2-orn-bl" viewBox="0 0 20 20" aria-hidden="true"><path d="M1,2 L1,14 L6,19 L18,19" fill="none" stroke="#d4a446" stroke-width="1.8"/><polygon points="6,14 8.2,11.8 10.4,14 8.2,16.2" fill="#e5bc60"/></svg>
    <svg class="gs2-orn gs2-orn-br" viewBox="0 0 20 20" aria-hidden="true"><path d="M19,2 L19,14 L14,19 L2,19" fill="none" stroke="#d4a446" stroke-width="1.8"/><polygon points="14,14 11.8,11.8 9.6,14 11.8,16.2" fill="#e5bc60"/></svg>
    <svg class="gs2-orn-crest" viewBox="0 0 76 14" aria-hidden="true"><path d="M2,12 L18,12 L26,4 L50,4 L58,12 L74,12" fill="#18120e" stroke="#f3ce6f" stroke-width="1.45"/><polygon points="38,1 42.5,6.5 38,12 33.5,6.5" fill="#e63946" stroke="#fff4c8" stroke-width="0.95"/></svg>`;

  const cpPlateSvg = `
    <svg class="gs2-cp-svg" viewBox="0 0 280 96" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="gs2CpBg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#291e16" stop-opacity="0.88"/>
          <stop offset="55%" stop-color="#17110d" stop-opacity="0.92"/>
          <stop offset="100%" stop-color="#0d0907" stop-opacity="0.95"/>
        </linearGradient>
      </defs>
      <path d="M10,2 L270,2 L278,10 L278,86 L270,94 L10,94 L2,86 L2,10 Z" fill="url(#gs2CpBg)" stroke="rgba(224,178,88,0.54)" stroke-width="1.4"/>
      <path d="M12,5.5 L268,5.5 L274.5,12 L274.5,84 L268,90.5 L12,90.5 L5.5,84 L5.5,12 Z" fill="none" stroke="rgba(255,228,162,0.16)" stroke-width="0.85"/>
      <path d="M2,24 L2,10 L10,2 L28,2 M252,2 L270,2 L278,10 L278,24 M2,72 L2,86 L10,94 L28,94 M252,94 L270,94 L278,86 L278,72" fill="none" stroke="#f3ce6f" stroke-width="1.9"/>
      <line x1="2.5" y1="26" x2="2.5" y2="70" stroke="#e5bc60" stroke-width="2.6"/>
      <polygon points="186,3 206,3 182,93 162,93" fill="rgba(255,224,142,0.05)"/>
    </svg>`;

  const rowCornersSvg = `
    <svg class="gs2-rco gs2-rco-tl" viewBox="0 0 12 12" aria-hidden="true"><path d="M1,10.5 L1,3.5 L3.5,1 L10.5,1" fill="none" stroke="currentColor" stroke-width="1.5"/><rect x="3" y="3" width="2" height="2" fill="currentColor"/></svg>
    <svg class="gs2-rco gs2-rco-tr" viewBox="0 0 12 12" aria-hidden="true"><path d="M11,10.5 L11,3.5 L8.5,1 L1.5,1" fill="none" stroke="currentColor" stroke-width="1.5"/><rect x="7" y="3" width="2" height="2" fill="currentColor"/></svg>
    <svg class="gs2-rco gs2-rco-bl" viewBox="0 0 12 12" aria-hidden="true"><path d="M1,1.5 L1,8.5 L3.5,11 L10.5,11" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>
    <svg class="gs2-rco gs2-rco-br" viewBox="0 0 12 12" aria-hidden="true"><path d="M11,1.5 L11,8.5 L8.5,11 L1.5,11" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>`;

  const heroTierBadge = typeof renderTierBadgeHtml === 'function'
    ? renderTierBadgeHtml(hero.tier || 'ssr', 'xs', 'gs2-hero-tier-svg')
    : '';

  modalBody.innerHTML = `
    <div class="growth-sanctuary-wrap gs2-wrap">
      <!-- TOP TACTICAL FORGED PLAQUE: TITLE + GOLD + SHRINE BULK PILLS -->
      <header class="gs2-topbar">
        ${topbarPlateSvg}
        <div class="gs2-brand">
          <span class="gs2-kicker">SYSTEM · ATTRIBUTE ENHANCEMENT</span>
          <span class="gs2-sub">1-CLICK OR HOLD TO UPGRADE</span>
        </div>
        <div class="gs2-top-right">
          <div class="gs2-gold-pill" title="Available Gold">
            ${goldPillSvg}
            <img src="${window.__A['cur_gold.png']}" alt="Gold" />
            <span id="gs2-gold-val">${fmtNum(state.gold)} G</span>
          </div>
          <div class="gs2-bulk-group" role="group" aria-label="Bulk upgrade multiplier">
            ${bulks.map(b => `
              <button type="button" class="gs2-bulk-btn ${state.growthBulk === b ? 'active ns-pill-active' : 'ns-pill-idle'}" data-gs-bulk="${b}" aria-pressed="${state.growthBulk === b ? 'true' : 'false'}">
                <span>${b === 'MAX' ? 'MAX' : '×' + b}</span>
              </button>
            `).join('')}
          </div>
        </div>
      </header>

      <!-- MAIN 2-COLUMN BODY: LEFT MONARCH HERO MONOLITH | RIGHT 6 FORGED STAT PLATES -->
      <div class="gs2-body">
        <aside class="gs2-hero-panel" aria-label="Active Hero and Squad Power">
          ${cornerSvg}
          <div class="gs2-hero-card">
            <div class="gs2-port-crest">
              <img class="gs2-port-img" src="${hero.portrait}" alt="${hero.name}" style="${hero.tintFilter ? `filter:${hero.tintFilter};` : ''}" />
              <svg class="gs2-port-svg" viewBox="0 0 80 80" aria-hidden="true">
                <defs>
                  <linearGradient id="gs2PortGold" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stop-color="#fff4c8"/>
                    <stop offset="48%" stop-color="#d8a848"/>
                    <stop offset="100%" stop-color="#7c561e"/>
                  </linearGradient>
                </defs>
                <polygon points="16,3.5 64,3.5 76.5,16 76.5,64 64,76.5 16,76.5 3.5,64 3.5,16" fill="none" stroke="#140f0a" stroke-width="4.2"/>
                <polygon points="16,3.5 64,3.5 76.5,16 76.5,64 64,76.5 16,76.5 3.5,64 3.5,16" fill="none" stroke="url(#gs2PortGold)" stroke-width="2.1"/>
                <polygon points="19,7.5 61,7.5 72.5,19 72.5,61 61,72.5 19,72.5 7.5,61 7.5,19" fill="none" stroke="rgba(255,232,165,0.34)" stroke-width="0.9"/>
                <path d="M3.5,27 L3.5,16 L16,3.5 L27,3.5 M76.5,27 L76.5,16 L64,3.5 L53,3.5 M3.5,53 L3.5,64 L16,76.5 L27,76.5 M76.5,53 L76.5,64 L64,76.5 L53,76.5" fill="none" stroke="#fff1be" stroke-width="1.8"/>
                <polygon points="40,0.6 45,5.6 40,10.6 35,5.6" fill="#e63946" stroke="#fff3c6" stroke-width="1.1"/>
                <polygon points="40,72.5 43.2,75.7 40,78.9 36.8,75.7" fill="#f3d27a"/>
              </svg>
            </div>
            <div class="gs2-hero-meta">
              <div class="gs2-hero-name-row">
                <strong class="gs2-hero-name">${hero.name}</strong>
                <span class="gs2-rank-badge" style="--rk-col:${promoInfo.color};">${promoInfo.short}</span>
              </div>
              <div class="gs2-hero-sub-row">
                ${heroTierBadge}
                <span class="gs2-hero-sub">LV.${curHP.lv} · ${curHP.stars}★ · ${stageLabel()}</span>
              </div>
            </div>
          </div>

          <div class="gs2-cp-box" id="gs2-cp-box" aria-live="polite">
            ${cpPlateSvg}
            <div class="gs2-cp-head">
              <span>SQUAD COMBAT POWER</span>
              <span class="gs2-cp-src" id="gs2-cp-src">LIVE PREVIEW</span>
            </div>
            <div class="gs2-cp-main">
              <strong class="gs2-cp-cur" id="gs2-cp-cur">${fmtNum(stats.cp)}</strong>
              <span class="gs2-cp-preview" id="gs2-cp-preview">
                <span class="gs2-cp-arrow">→</span>
                <b class="gs2-cp-next" id="gs2-cp-next">${fmtNum(stats.cp)}</b>
                <em class="gs2-cp-gain" id="gs2-cp-gain">+0 CP</em>
              </span>
            </div>
          </div>

          <div class="gs2-sum-grid">
            <div class="gs2-sum-cell"><span class="gs2-sum-k"><img src="${window.__A['stat_atk.png']}" alt="" />ATK</span><b data-gs-sum="atk">${fmtNum(stats.atk)}</b></div>
            <div class="gs2-sum-cell"><span class="gs2-sum-k"><img src="${window.__A['stat_hp.png']}" alt="" />HP</span><b data-gs-sum="hp">${fmtNum(stats.maxHp)}</b></div>
            <div class="gs2-sum-cell"><span class="gs2-sum-k"><img src="${window.__A['stat_crit_rate.png']}" alt="" />CRIT</span><b data-gs-sum="crit">${Math.round(stats.critChance * 100)}%</b></div>
            <div class="gs2-sum-cell"><span class="gs2-sum-k"><img src="${window.__A['stat_haste.png']}" alt="" />HASTE</span><b data-gs-sum="haste">${stats.skillHaste.toFixed(2)}x</b></div>
          </div>

          <button type="button" class="gs2-auto-btn ns-plate-crimson" id="btn-gs2-auto-all">
            <span class="gs2-auto-top">
              <img class="gs2-auto-ico" src="${window.__A['ico_star.png']}" alt="" />
              <span class="gs2-auto-main">UPGRADE ALL</span>
            </span>
            <span class="gs2-auto-sub">AUTO-ALLOCATE CHEAPEST</span>
          </button>
        </aside>

        <section class="gs2-stat-list" aria-label="Attribute Upgrade Rows">
          ${statDefs.map(def => `
            <div class="gs2-row" data-gs-row="${def.key}" style="--st-col:${def.accent};">
              ${rowCornersSvg}
              <span class="gs2-row-sheen" aria-hidden="true"></span>
              <div class="gs2-row-ico">
                <span class="gs2-ico-win"><img class="gs2-ico-art" src="${def.icon}" alt="${def.title}" /></span>
                <img class="gs2-ico-frame" src="${window.__A['ui_v3_frame_idle_hole.png']}" alt="" />
              </div>
              <div class="gs2-row-info">
                <div class="gs2-row-top">
                  <span class="gs2-row-name">${def.title}</span>
                  <span class="gs2-row-lv">LV.${state[def.key] || 0}</span>
                  <span class="gs2-row-cp">+0 CP</span>
                </div>
                <div class="gs2-row-mid">
                  <div class="gs2-row-val"><span>${def.val}</span></div>
                  <span class="gs2-ms-tag">${def.prog.tag}</span>
                </div>
                <div class="gs2-ms-bar-row">
                  <div class="gs2-ms-track"><div class="gs2-ms-fill" style="width:${def.prog.pct}%"></div></div>
                  <span class="gs2-ms-ratio">${def.prog.ratioTxt}</span>
                </div>
              </div>
              <button type="button" class="gs2-up-btn ns-plate-gold" data-gs-up="${def.key}" title="Click or hold to upgrade ${def.title}">
                <span class="gs2-up-act">UP +1</span>
                <span class="gs2-up-cost"><img class="gs2-up-coin" src="${window.__A['cur_gold.png']}" alt="" /><span class="gs2-up-cost-num">0 G</span></span>
              </button>
            </div>
          `).join('')}
        </section>
      </div>
    </div>`;

  // Populate live numbers, costs, CP deltas, and Auto-Allocate plan immediately
  syncGrowthModalDom();

  const root = modalBody.querySelector('.gs2-wrap');

  // Bulk selector pills (update in-place, zero flicker)
  root.querySelectorAll('[data-gs-bulk]').forEach(btn => {
    btn.addEventListener('click', () => {
      stopGrowthHold();
      state.growthBulk = btn.dataset.gsBulk === 'MAX' ? 'MAX' : Number(btn.dataset.gsBulk);
      playSfx('coin');
      syncGrowthModalDom();
    });
  });

  // Live CP preview on hover / focus of each stat row
  root.querySelectorAll('[data-gs-row]').forEach(row => {
    const key = row.dataset.gsRow;
    const setPrev = () => {
      _gsPreviewKey = key;
      if (root._gsLatest) _gsUpdateLiveCpPreview(root, root._gsLatest.stats, root._gsLatest.rowMeta, root._gsLatest.autoPlan);
    };
    row.addEventListener('pointerenter', setPrev);
    row.addEventListener('focusin', setPrev);
  });

  // 1-Click + Hold-to-Upgrade on each stat's action button
  root.querySelectorAll('[data-gs-up]').forEach(btn => {
    const key = btn.dataset.gsUp;
    btn.addEventListener('pointerdown', (ev) => {
      if (ev.button !== 0 && ev.pointerType === 'mouse') return;
      if (btn.disabled) return;
      ev.preventDefault();
      _gsStartHoldUpgrade(key, btn);
    });
    btn.addEventListener('pointerleave', () => {
      if (_gsHoldKey === key) stopGrowthHold();
    });
    btn.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        _gsPreviewKey = key;
        _gsExecuteSingleUpgrade(key, false);
      }
    });
  });

  // Auto-Allocate button + live CP preview on hover/focus
  const autoBtn = root.querySelector('#btn-gs2-auto-all');
  if (autoBtn) {
    const setAutoPrev = () => {
      _gsPreviewKey = 'ALL';
      if (root._gsLatest) _gsUpdateLiveCpPreview(root, root._gsLatest.stats, root._gsLatest.rowMeta, root._gsLatest.autoPlan);
    };
    autoBtn.addEventListener('pointerenter', setAutoPrev);
    autoBtn.addEventListener('focusin', setAutoPrev);
    autoBtn.addEventListener('click', _gsExecuteAutoAllocate);
  }
}
