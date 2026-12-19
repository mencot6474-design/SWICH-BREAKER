// Modal renderer for "gear" tab — Sovereign Armory Split-View (Slayer Legend × Solo Leveling).
'use strict';

function _grGetEquipped(slot) {
  const eqId = slot === 'weapon' ? state.equippedWeaponId : state.equippedArmorId;
  return state.gears.find(g => g.slot === slot && g.id === eqId && g.count > 0)
    || state.gears.find(g => g.slot === slot && g.count > 0)
    || state.gears.find(g => g.slot === slot)
    || null;
}

function _grGetNextGear(g) {
  if (!g || g.seq >= 44) return null;
  return state.gears.find(x => x.slot === g.slot && x.seq === g.seq + 1) || null;
}

function _grCountCascadeMerges() {
  let total = 0;
  const bySlot = { weapon: 0, armor: 0 };
  ['weapon', 'armor'].forEach(slot => {
    const list = state.gears.filter(g => g.slot === slot).sort((a, b) => a.seq - b.seq);
    const counts = list.map(g => g.count || 0);
    for (let i = 0; i < counts.length - 1; i++) {
      if (counts[i] >= 6) {
        const merges = Math.floor((counts[i] - 1) / 5);
        counts[i] -= merges * 5;
        counts[i + 1] += merges;
        total += merges;
        bySlot[slot] += merges;
      }
    }
  });
  return { total, bySlot };
}

function _grHasBetterGearToEquip() {
  for (const slot of ['weapon', 'armor']) {
    const owned = state.gears.filter(g => g.slot === slot && g.count > 0).sort((a, b) => a.seq - b.seq);
    if (!owned.length) continue;
    const best = owned[owned.length - 1];
    const curId = slot === 'weapon' ? state.equippedWeaponId : state.equippedArmorId;
    if (best.id !== curId) return true;
  }
  return false;
}

function _grCalcCompare(gear, baseStats) {
  if (!gear) {
    return {
      isEquipped: false,
      isLocked: true,
      cpDelta: 0,
      nextCp: baseStats.cp,
      equipPctDelta: 0,
      atkDelta: 0,
      hpDelta: 0
    };
  }
  const eqCur = _grGetEquipped(gear.slot);
  const isLocked = (gear.count || 0) <= 0;
  const isEquipped = !isLocked && !!eqCur && eqCur.id === gear.id;
  const curEquipPct = eqCur ? (gear.slot === 'weapon' ? (eqCur.equipAtkPct || 0) : (eqCur.equipHpPct || 0)) : 0;
  const selEquipPct = gear.slot === 'weapon' ? (gear.equipAtkPct || 0) : (gear.equipHpPct || 0);
  const equipPctDelta = selEquipPct - curEquipPct;

  if (isEquipped) {
    return {
      isEquipped: true,
      isLocked: false,
      cpDelta: 0,
      nextCp: baseStats.cp,
      equipPctDelta: 0,
      atkDelta: 0,
      hpDelta: 0
    };
  }

  const prevWep = state.equippedWeaponId;
  const prevArm = state.equippedArmorId;
  const prevCount = gear.count;
  let nextStats = baseStats;
  try {
    if (isLocked) gear.count = 1;
    if (gear.slot === 'weapon') state.equippedWeaponId = gear.id;
    else state.equippedArmorId = gear.id;
    invalidateStatsCache();
    nextStats = getStats();
  } finally {
    gear.count = prevCount;
    state.equippedWeaponId = prevWep;
    state.equippedArmorId = prevArm;
    invalidateStatsCache();
  }

  return {
    isEquipped: false,
    isLocked,
    cpDelta: nextStats.cp - baseStats.cp,
    nextCp: nextStats.cp,
    equipPctDelta,
    atkDelta: nextStats.atk - baseStats.atk,
    hpDelta: nextStats.maxHp - baseStats.maxHp
  };
}

function _grFmtSignedPct(pctFloat) {
  const n = Math.round((pctFloat || 0) * 100);
  if (n > 0) return `+${fmtNum(n)}%`;
  if (n < 0) return `-${fmtNum(Math.abs(n))}%`;
  return '0%';
}

function _grFmtSignedNum(val) {
  const n = Math.round(val || 0);
  if (n > 0) return `+${fmtNum(n)}`;
  if (n < 0) return `-${fmtNum(Math.abs(n))}`;
  return '0';
}

function _grFlashEl(el, cls) {
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

function _grTierBadge(tier, size = 'xs', extraCls = '') {
  if (typeof renderTierBadgeHtml === 'function') {
    return renderTierBadgeHtml(tier, size, extraCls);
  }
  const t = GEAR_TIER_MAP[tier] || GEAR_TIERS[0];
  return `<span class="gr2-tier-chip" style="--tc:${t.color}">${t.label}</span>`;
}

function _grEnsureSelected(vSlot) {
  let sel = state.gears.find(g => g.id === state.gearSelectedId && g.slot === vSlot);
  if (!sel) {
    sel = _grGetEquipped(vSlot) || state.gears.find(g => g.slot === vSlot);
    state.gearSelectedId = sel ? sel.id : null;
  }
  return sel;
}

function _grBuildInspectorHtml(sel, stats) {
  if (!sel) return '';
  const tierObj = GEAR_TIER_MAP[sel.tier] || GEAR_TIERS[0];
  const cmp = _grCalcCompare(sel, stats);
  const nextGear = _grGetNextGear(sel);
  const nextTierObj = nextGear ? (GEAR_TIER_MAP[nextGear.tier] || GEAR_TIERS[0]) : null;
  const isTopGod = sel.seq === 44;
  const spare = Math.max(0, (sel.count || 0) - 1);
  const mergeCount = !isTopGod && spare >= 5 ? Math.floor(spare / 5) : 0;
  const mergePct = isTopGod ? (sel.count > 0 ? 100 : 0) : Math.min(100, Math.round((spare / 5) * 100));
  const isCrossTier = !!nextGear && nextGear.tier !== sel.tier;

  const mainStatLbl = sel.slot === 'weapon' ? 'EQUIP ATK' : 'EQUIP HP';
  const mainStatVal = sel.slot === 'weapon'
    ? `+${fmtNum(Math.round((sel.equipAtkPct || 0) * 100))}%`
    : `+${fmtNum(Math.round((sel.equipHpPct || 0) * 100))}%`;
  const mainDeltaCls = cmp.isEquipped ? 'is-eq' : (cmp.equipPctDelta > 0 ? 'is-up' : (cmp.equipPctDelta < 0 ? 'is-down' : 'is-flat'));
  const mainDeltaTxt = cmp.isEquipped
    ? 'EQUIPPED'
    : (cmp.equipPctDelta === 0 ? 'SAME' : `${_grFmtSignedPct(cmp.equipPctDelta)} VS EQ`);

  const cpDeltaCls = cmp.isEquipped ? 'is-eq' : (cmp.cpDelta > 0 ? 'is-up' : (cmp.cpDelta < 0 ? 'is-down' : 'is-flat'));
  const cpDeltaTxt = cmp.isEquipped
    ? 'ACTIVE LOADOUT'
    : `${cmp.isLocked ? 'POTENTIAL ' : ''}${_grFmtSignedNum(cmp.cpDelta)} CP`;

  const statusTag = cmp.isEquipped
    ? '<span class="gr2-tag is-eq">EQUIPPED</span>'
    : (cmp.isLocked
      ? '<span class="gr2-tag is-lock">UNDISCOVERED</span>'
      : `<span class="gr2-tag is-own">OWNED ×${sel.count}</span>`);

  const ownParts = [];
  if (sel.ownedAtkPct > 0) ownParts.push(`+${fmtNum(Math.round(sel.ownedAtkPct * 100))}% ATK`);
  if (sel.ownedHpPct > 0) ownParts.push(`+${fmtNum(Math.round(sel.ownedHpPct * 100))}% HP`);
  if (sel.ownedCrit > 0) ownParts.push(`+${(sel.ownedCrit * 100).toFixed(1)}% CRIT`);

  const evoPreviewHtml = nextGear
    ? `
      <div class="gr2-evo-next ${isCrossTier ? 'is-promote' : ''}">
        <span class="gr2-evo-arrow">${isCrossTier ? 'TIER UP »' : '5× MERGE »'}</span>
        <img class="gr2-evo-ico" src="${nextGear.icon}" alt="${nextGear.name}" />
        <div class="gr2-evo-meta">
          <span class="gr2-evo-name">${nextGear.name}</span>
          ${_grTierBadge(nextGear.tier, 'xs', 'gr2-evo-tier-svg')}
          <span class="gr2-evo-rank" style="color:${nextTierObj.color}">${nextGear.roman}</span>
        </div>
      </div>`
    : `<div class="gr2-evo-next is-apex"><span class="gr2-evo-arrow">APEX GOD RELIC · MAX EVOLUTION</span></div>`;

  const eqBtnCls = (cmp.isEquipped || cmp.isLocked) ? 'ns-pill-idle' : 'ns-plate-gold';
  const eqBtnTxt = cmp.isEquipped ? 'EQUIPPED' : (cmp.isLocked ? 'LOCKED' : 'EQUIP GEAR');
  const mergeBtnCls = mergeCount > 0 ? 'ns-plate-crimson' : 'ns-pill-idle';
  const mergeBtnTxt = isTopGod ? 'MAX RANK' : (mergeCount > 0 ? `MERGE ×${mergeCount}` : `NEED ${Math.max(0, 5 - spare)} MORE`);

  return `
    <svg class="gr2-insp-svg" viewBox="0 0 320 228" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="gr2InspBg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#291e16" stop-opacity="0.88"/>
          <stop offset="52%" stop-color="#17110d" stop-opacity="0.92"/>
          <stop offset="100%" stop-color="#0d0907" stop-opacity="0.95"/>
        </linearGradient>
      </defs>
      <path d="M10,2 L310,2 L318,10 L318,218 L310,226 L10,226 L2,218 L2,10 Z" fill="url(#gr2InspBg)" stroke="rgba(224,178,88,0.52)" stroke-width="1.35"/>
      <path d="M12,5.5 L308,5.5 L314.5,12 L314.5,216 L308,222.5 L12,222.5 L5.5,216 L5.5,12 Z" fill="none" stroke="rgba(255,228,162,0.16)" stroke-width="0.85"/>
      <path d="M2,24 L2,10 L10,2 L28,2 M292,2 L310,2 L318,10 L318,24 M2,204 L2,218 L10,226 L28,226 M292,226 L310,226 L318,218 L318,204" fill="none" stroke="#f3ce6f" stroke-width="1.85"/>
      <line x1="2.5" y1="28" x2="2.5" y2="200" stroke="${tierObj.color}" stroke-width="2.6"/>
    </svg>
    <div class="gr2-insp-inner">
      <div class="gr2-insp-head">
        <div class="gr2-insp-title-wrap">
          ${_grTierBadge(sel.tier, 'xs', 'gr2-insp-tier-svg')}
          <span class="gr2-rank-badge" style="--tc:${tierObj.color}">${sel.roman}</span>
          <div class="gr2-insp-name" title="${sel.name}">${sel.name}</div>
        </div>
        ${statusTag}
      </div>

      <div class="gr2-insp-mid">
        <div class="gr2-insp-relic ${cmp.isLocked ? 'is-locked' : ''}" style="background-image:url('${cardBgByTier(sel.tier)}');--tc:${tierObj.color}">
          <img class="gr2-insp-ico" src="${sel.icon}" alt="${sel.name}" />
          ${cmp.isLocked ? `<img class="gr2-insp-lock" src="${window.__A['ui_v3_lock_seal.png']}" alt="Locked" />` : ''}
        </div>

        <div class="gr2-insp-stats">
          <div class="gr2-cmp-row">
            <span class="gr2-cmp-k">${mainStatLbl}</span>
            <div class="gr2-cmp-v">
              <b>${mainStatVal}</b>
              <em class="gr2-delta ${mainDeltaCls}">${mainDeltaTxt}</em>
            </div>
          </div>

          <div class="gr2-cmp-row is-cp">
            <span class="gr2-cmp-k">SQUAD CP</span>
            <div class="gr2-cmp-v">
              <span class="gr2-cp-pair">${fmtNum(stats.cp)} <i>→</i> <b>${fmtNum(cmp.nextCp)}</b></span>
              <em class="gr2-delta ${cpDeltaCls}">${cpDeltaTxt}</em>
            </div>
          </div>

          <div class="gr2-owned-line ${cmp.isLocked ? 'is-locked' : ''}">
            <span class="gr2-own-lbl">OWNED PASSIVE ${cmp.isLocked ? '(LOCKED)' : '(ACTIVE)'}</span>
            <span class="gr2-own-vals">${ownParts.join(' · ') || '+0%'}</span>
          </div>
        </div>
      </div>

      <div class="gr2-evo-box">
        <div class="gr2-evo-prog-row">
          <div class="gr2-evo-track"><div class="gr2-evo-fill ${mergeCount > 0 ? 'ready' : ''}" style="width:${mergePct}%"></div></div>
          <span class="gr2-evo-cnt ${mergeCount > 0 ? 'ready' : ''}">${isTopGod ? `MAX · ×${sel.count}` : `${spare}/5`}</span>
        </div>
        ${evoPreviewHtml}
      </div>

      <div class="gr2-insp-actions">
        <button class="gr2-insp-btn ${eqBtnCls}" id="btn-gr-equip-sel" ${cmp.isEquipped || cmp.isLocked ? 'disabled' : ''}>
          <span>${eqBtnTxt}</span>
        </button>
        <button class="gr2-insp-btn ${mergeBtnCls}" id="btn-gr-merge-sel" ${mergeCount <= 0 ? 'disabled' : ''}>
          <img src="${window.__A['ico_merge.png']}" alt="" aria-hidden="true" />
          <span>${mergeBtnTxt}</span>
        </button>
      </div>
    </div>`;
}

function _grBuildVaultHtml(vSlot, filterMode, selectedId) {
  const eqWep = _grGetEquipped('weapon');
  const eqArm = _grGetEquipped('armor');
  const eqId = vSlot === 'weapon' ? (eqWep ? eqWep.id : -1) : (eqArm ? eqArm.id : -1);

  let renderedBands = 0;
  const bandsHtml = GEAR_TIERS.map((t, tIdx) => {
    const nextTier = GEAR_TIERS[tIdx + 1] || null;
    const rankList = state.gears
      .filter(g => g.slot === vSlot && g.tier === t.key)
      .sort((a, b) => a.rank - b.rank);
    const hasMergeInTier = rankList.some(g => g.seq < 44 && g.count >= 6);
    if (filterMode === 'merge' && !hasMergeInTier) return '';
    renderedBands++;

    const ownedInTier = rankList.filter(g => g.count > 0).length;
    const tilesHtml = rankList.map(g => {
      const isEq = g.id === eqId && g.count > 0;
      const isLocked = g.count <= 0;
      const isTopGod = g.seq === 44;
      const spare = Math.max(0, (g.count || 0) - 1);
      const mergeReady = !isTopGod && spare >= 5;
      const isSel = g.id === selectedId;
      const pct = isTopGod ? (g.count > 0 ? 100 : 0) : Math.min(100, Math.round((spare / 5) * 100));
      const statShort = vSlot === 'weapon'
        ? `+${fmtNum(Math.round((g.equipAtkPct || 0) * 100))}%`
        : `+${fmtNum(Math.round((g.equipHpPct || 0) * 100))}%`;
      const dimByFilter = filterMode === 'merge' && !mergeReady;
      return `
        <button class="gr2-tile tier-${g.tier} ${g.rank === 5 ? 'rank-5' : ''} ${isEq ? 'is-equipped' : ''} ${isLocked ? 'is-locked' : ''} ${mergeReady ? 'is-merge-ready' : ''} ${isSel ? 'is-selected' : ''} ${dimByFilter ? 'is-dimmed' : ''}"
          style="background-image:url('${cardBgByTier(g.tier)}');--tc:${t.color};"
          data-gr-id="${g.id}"
          title="${g.name} (${t.label} ${g.roman})">
          <span class="gr2-tile-rank" style="color:${t.color}">${g.roman}</span>
          ${isEq ? '<span class="gr2-tile-eq">EQ</span>' : (mergeReady ? '<span class="gr2-tile-ready">5+</span>' : '')}
          <div class="gr2-tile-ico-wrap">
            <img class="gr2-tile-ico" src="${g.icon}" alt="${g.name}" loading="lazy" />
            ${isLocked ? `<img class="gr2-tile-lock" src="${window.__A['ui_v3_lock_seal.png']}" alt="" aria-hidden="true" />` : ''}
          </div>
          <span class="gr2-tile-stat">${statShort}</span>
          <div class="gr2-tile-prog">
            <div class="gr2-tile-bar"><div class="gr2-tile-fill ${mergeReady ? 'ready' : ''}" style="width:${pct}%"></div></div>
            <span class="gr2-tile-cnt ${mergeReady ? 'ready' : ''}">${isTopGod ? `×${g.count}` : `${spare}/5`}</span>
          </div>
        </button>`;
    }).join('');

    return `
      <section class="gr2-tier-band ${hasMergeInTier ? 'has-merge' : ''}" data-gr-band="${t.key}" style="--tc:${t.color}">
        <div class="gr2-band-head">
          <div class="gr2-band-left">
            ${_grTierBadge(t.key, 'sm', 'gr2-band-tier-svg')}
            <span class="gr2-band-owned">${ownedInTier}/5</span>
          </div>
          <span class="gr2-band-evo">${nextTier ? `5× V → ${_grTierBadge(nextTier.key, 'xs', 'gr2-evo-tier-svg')} <b style="color:${nextTier.color}">I</b>` : '<b>APEX TIER</b>'}</span>
        </div>
        <div class="gr2-tier-grid">${tilesHtml}</div>
      </section>`;
  }).join('');

  if (renderedBands === 0) {
    return `
      <div class="gr2-empty-vault">
        <img src="${window.__A['ico_merge.png']}" alt="" aria-hidden="true" />
        <div class="gr2-empty-title">NO MERGE-READY ${vSlot.toUpperCase()}S</div>
        <div class="gr2-empty-sub">Collect 5× of the same rank from Forge or Drops to evolve.</div>
        <button class="gr2-empty-btn ns-pill-active" id="btn-gr-show-all">SHOW ALL 45</button>
      </div>`;
  }
  return bandsHtml;
}

function _grBindInspectorEvents(root) {
  const eqBtn = root.querySelector('#btn-gr-equip-sel');
  if (eqBtn) {
    eqBtn.addEventListener('click', () => _grExecuteEquip(state.gearSelectedId));
  }
  const mergeBtn = root.querySelector('#btn-gr-merge-sel');
  if (mergeBtn) {
    mergeBtn.addEventListener('click', () => _grExecuteSingleMerge(state.gearSelectedId));
  }
}

function _grBindVaultEvents(root) {
  root.querySelectorAll('[data-gr-id]').forEach(tile => {
    tile.addEventListener('click', () => {
      const id = Number(tile.dataset.grId);
      if (state.gearSelectedId === id) return;
      state.gearSelectedId = id;
      syncGearModalDom({ flashInspector: true });
    });
    tile.addEventListener('dblclick', () => {
      const id = Number(tile.dataset.grId);
      const g = state.gears.find(x => x.id === id);
      if (g && g.count > 0) _grExecuteEquip(id);
    });
  });

  const showAllBtn = root.querySelector('#btn-gr-show-all');
  if (showAllBtn) {
    showAllBtn.addEventListener('click', () => {
      state.gearFilterMode = 'all';
      syncGearModalDom({ rebuildVault: true });
    });
  }
}

function _grScrollToGear(root, gearId, behavior = 'smooth') {
  if (!root || gearId == null) return;
  const tile = root.querySelector(`[data-gr-id="${gearId}"]`);
  if (tile && typeof tile.scrollIntoView === 'function') {
    tile.scrollIntoView({ behavior, block: 'nearest' });
  }
}

function syncGearModalDom(opts = {}) {
  const root = modalBody && modalBody.querySelector('.gr2-wrap');
  if (!root) return;
  invalidateStatsCache();
  const stats = getStats();
  const vSlot = state.gearViewSlot || 'weapon';
  const filterMode = state.gearFilterMode || 'all';
  const sel = _grEnsureSelected(vSlot);
  const eqWep = _grGetEquipped('weapon');
  const eqArm = _grGetEquipped('armor');
  const eqWepTier = eqWep && GEAR_TIER_MAP[eqWep.tier] ? GEAR_TIER_MAP[eqWep.tier] : GEAR_TIERS[0];
  const eqArmTier = eqArm && GEAR_TIER_MAP[eqArm.tier] ? GEAR_TIER_MAP[eqArm.tier] : GEAR_TIERS[0];
  const mergePlan = _grCountCascadeMerges();
  const hasBetter = _grHasBetterGearToEquip();
  const discoveredCnt = state.gears.filter(g => g.count > 0).length;
  const codexPct = Math.round((discoveredCnt / Math.max(1, state.gears.length)) * 100);
  const owned = stats.owned;

  // Update topbar slot pills & merge badges
  root.querySelectorAll('[data-gslot]').forEach(btn => {
    const s = btn.dataset.gslot;
    const active = vSlot === s;
    btn.classList.toggle('active', active);
    btn.classList.toggle('ns-pill-active', active);
    btn.classList.toggle('ns-pill-idle', !active);
    const dot = btn.querySelector('.gr2-slot-dot');
    if (dot) dot.classList.toggle('show', (mergePlan.bySlot[s] || 0) > 0);
  });

  // Update merge-ready filter pill
  const filterBtn = root.querySelector('#btn-gr-filter');
  if (filterBtn) {
    const slotReadyCnt = state.gears.filter(g => g.slot === vSlot && g.seq < 44 && g.count >= 6).length;
    const isMergeFilter = filterMode === 'merge';
    filterBtn.classList.toggle('active', isMergeFilter);
    filterBtn.classList.toggle('ns-pill-active', isMergeFilter);
    filterBtn.classList.toggle('ns-pill-idle', !isMergeFilter);
    const lbl = filterBtn.querySelector('span');
    if (lbl) lbl.textContent = isMergeFilter ? `READY (${slotReadyCnt})` : `MERGEABLE (${slotReadyCnt})`;
  }

  // Update codex pill & footer codex bar
  const codexVal = root.querySelector('#gr2-codex-cnt');
  if (codexVal) codexVal.textContent = `${discoveredCnt}/${state.gears.length}`;
  const codexFootCnt = root.querySelector('#gr2-codex-foot-cnt');
  if (codexFootCnt) codexFootCnt.textContent = `${discoveredCnt}/${state.gears.length}`;
  const codexFill = root.querySelector('#gr2-codex-fill');
  if (codexFill) codexFill.style.width = `${codexPct}%`;
  const codexAtk = root.querySelector('#gr2-own-atk');
  if (codexAtk) codexAtk.textContent = `+${fmtNum(Math.round(owned.atkPct * 100))}% ATK`;
  const codexHp = root.querySelector('#gr2-own-hp');
  if (codexHp) codexHp.textContent = `+${fmtNum(Math.round(owned.hpPct * 100))}% HP`;
  const codexCrit = root.querySelector('#gr2-own-crit');
  if (codexCrit) codexCrit.textContent = `+${Math.round(owned.crit * 100)}% CRIT`;

  // Update equipped duo sockets
  const updateEqChip = (slot, gear, tier) => {
    const chip = root.querySelector(`[data-gr-eqslot="${slot}"]`);
    if (!chip || !gear) return;
    chip.classList.toggle('is-active-slot', vSlot === slot);
    chip.style.setProperty('--tc', tier.color);
    const img = chip.querySelector('.gr2-eq-art');
    if (img) { img.src = gear.icon; img.alt = gear.name; }
    const slotLbl = chip.querySelector('.gr2-eq-tier');
    if (slotLbl) {
      slotLbl.innerHTML = `<span class="gr2-eq-slot-lbl">${slot === 'weapon' ? 'WEP' : 'ARM'}</span>${_grTierBadge(tier.key, 'xs', 'gr2-eq-tier-svg')}<b style="color:${tier.color}">${gear.roman}</b>`;
    }
    const nameEl = chip.querySelector('.gr2-eq-name');
    if (nameEl) nameEl.textContent = gear.name;
    const statEl = chip.querySelector('.gr2-eq-stat');
    if (statEl) {
      statEl.textContent = slot === 'weapon'
        ? `+${fmtNum(Math.round((gear.equipAtkPct || 0) * 100))}% ATK`
        : `+${fmtNum(Math.round((gear.equipHpPct || 0) * 100))}% HP`;
    }
    if (opts.flashEqSlot === slot || opts.flashEqSlot === 'both') {
      _grFlashEl(chip, 'gr2-pulse');
    }
  };
  updateEqChip('weapon', eqWep, eqWepTier);
  updateEqChip('armor', eqArm, eqArmTier);

  // Update Inspector
  const inspBox = root.querySelector('#gr2-inspector');
  if (inspBox) {
    inspBox.innerHTML = _grBuildInspectorHtml(sel, stats);
    _grBindInspectorEvents(root);
    if (opts.flashInspector) _grFlashEl(inspBox, 'gr2-pulse');
  }

  // Update Global CTA buttons
  const autoMergeBtn = root.querySelector('#btn-auto-merge');
  if (autoMergeBtn) {
    autoMergeBtn.disabled = mergePlan.total <= 0;
    autoMergeBtn.classList.toggle('ns-plate-crimson', mergePlan.total > 0);
    autoMergeBtn.classList.toggle('ns-pill-idle', mergePlan.total <= 0);
    const mainTxt = autoMergeBtn.querySelector('.gr2-cta-main');
    const subTxt = autoMergeBtn.querySelector('.gr2-cta-sub');
    if (mainTxt) mainTxt.textContent = 'AUTO MERGE';
    if (subTxt) subTxt.textContent = mergePlan.total > 0 ? `+${mergePlan.total} EVOLVE READY` : 'NEED 5× SAME';
  }
  const bestBtn = root.querySelector('#btn-equip-best');
  if (bestBtn) {
    bestBtn.disabled = !hasBetter;
    bestBtn.classList.toggle('ns-plate-gold', hasBetter);
    bestBtn.classList.toggle('ns-pill-idle', !hasBetter);
    const subTxt = bestBtn.querySelector('.gr2-cta-sub');
    if (subTxt) subTxt.textContent = hasBetter ? 'MAX CP LOADOUT' : 'BEST EQUIPPED';
  }

  // Update Tier Jump Ribbon dots & active state
  const selTier = sel ? sel.tier : 'common';
  root.querySelectorAll('[data-gr-jump]').forEach(btn => {
    const tk = btn.dataset.grJump;
    const tierGears = state.gears.filter(g => g.slot === vSlot && g.tier === tk);
    const hasMerge = tierGears.some(g => g.seq < 44 && g.count >= 6);
    const hasOwned = tierGears.some(g => g.count > 0);
    btn.classList.toggle('is-active', tk === selTier);
    btn.classList.toggle('has-owned', hasOwned);
    btn.classList.toggle('has-merge', hasMerge);
    const dot = btn.querySelector('.gr2-jump-dot');
    if (dot) dot.classList.toggle('show', hasMerge);
  });

  // Update Vault Grid (either full rebuild on slot/filter change or surgical in-place tile sync)
  const vaultEl = root.querySelector('#gr2-vault-scroll');
  if (vaultEl) {
    if (opts.rebuildVault) {
      vaultEl.innerHTML = _grBuildVaultHtml(vSlot, filterMode, sel ? sel.id : null);
      _grBindVaultEvents(root);
    } else {
      const eqId = vSlot === 'weapon' ? (eqWep ? eqWep.id : -1) : (eqArm ? eqArm.id : -1);
      vaultEl.querySelectorAll('[data-gr-id]').forEach(tile => {
        const id = Number(tile.dataset.grId);
        const g = state.gears.find(x => x.id === id);
        if (!g) return;
        const isEq = g.id === eqId && g.count > 0;
        const isLocked = g.count <= 0;
        const isTopGod = g.seq === 44;
        const spare = Math.max(0, (g.count || 0) - 1);
        const mergeReady = !isTopGod && spare >= 5;
        const isSel = sel && g.id === sel.id;
        const pct = isTopGod ? (g.count > 0 ? 100 : 0) : Math.min(100, Math.round((spare / 5) * 100));

        tile.classList.toggle('is-equipped', isEq);
        tile.classList.toggle('is-locked', isLocked);
        tile.classList.toggle('is-merge-ready', mergeReady);
        tile.classList.toggle('is-selected', !!isSel);
        tile.classList.toggle('is-dimmed', filterMode === 'merge' && !mergeReady);

        // Sync lock overlay
        const icoWrap = tile.querySelector('.gr2-tile-ico-wrap');
        if (icoWrap) {
          const existingLock = icoWrap.querySelector('.gr2-tile-lock');
          if (isLocked && !existingLock) {
            const lk = document.createElement('img');
            lk.className = 'gr2-tile-lock';
            lk.src = window.__A['ui_v3_lock_seal.png'];
            lk.alt = '';
            lk.setAttribute('aria-hidden', 'true');
            icoWrap.appendChild(lk);
          } else if (!isLocked && existingLock) {
            existingLock.remove();
          }
        }

        // Sync top-right badge (EQ / 5+)
        const existingEq = tile.querySelector('.gr2-tile-eq');
        const existingRdy = tile.querySelector('.gr2-tile-ready');
        if (isEq) {
          if (existingRdy) existingRdy.remove();
          if (!existingEq) {
            const b = document.createElement('span');
            b.className = 'gr2-tile-eq';
            b.textContent = 'EQ';
            tile.appendChild(b);
          }
        } else if (mergeReady) {
          if (existingEq) existingEq.remove();
          if (!existingRdy) {
            const b = document.createElement('span');
            b.className = 'gr2-tile-ready';
            b.textContent = '5+';
            tile.appendChild(b);
          }
        } else {
          if (existingEq) existingEq.remove();
          if (existingRdy) existingRdy.remove();
        }

        const fill = tile.querySelector('.gr2-tile-fill');
        if (fill) {
          fill.style.width = `${pct}%`;
          fill.classList.toggle('ready', mergeReady);
        }
        const cntEl = tile.querySelector('.gr2-tile-cnt');
        if (cntEl) {
          cntEl.textContent = isTopGod ? `×${g.count}` : `${spare}/5`;
          cntEl.classList.toggle('ready', mergeReady);
        }
        if (opts.flashId === id) {
          _grFlashEl(tile, 'gr2-pulse');
        }
      });

      // Update tier band owned counters
      vaultEl.querySelectorAll('[data-gr-band]').forEach(band => {
        const tk = band.dataset.grBand;
        const list = state.gears.filter(g => g.slot === vSlot && g.tier === tk);
        const ownedCnt = list.filter(g => g.count > 0).length;
        const hasMerge = list.some(g => g.seq < 44 && g.count >= 6);
        band.classList.toggle('has-merge', hasMerge);
        const ownedEl = band.querySelector('.gr2-band-owned');
        if (ownedEl) ownedEl.textContent = `${ownedCnt}/5`;
      });
    }
    if (opts.scrollToId != null) {
      _grScrollToGear(root, opts.scrollToId, opts.scrollBehavior || 'smooth');
    }
  }
}

function _grExecuteEquip(gearId) {
  const g = state.gears.find(x => x.id === gearId);
  if (!g || g.count <= 0) {
    showToast('Discover this gear first!');
    return;
  }
  const curId = g.slot === 'weapon' ? state.equippedWeaponId : state.equippedArmorId;
  if (curId === g.id) return;
  if (g.slot === 'weapon') state.equippedWeaponId = g.id;
  else state.equippedArmorId = g.id;
  invalidateStatsCache();
  playSfx('coin');
  showToast(`Equipped ${g.name}`);
  syncHud();
  updateNavBadges();
  saveGameState();
  syncGearModalDom({ flashId: g.id, flashInspector: true, flashEqSlot: g.slot });
}

function _grExecuteSingleMerge(gearId) {
  const cur = state.gears.find(x => x.id === gearId);
  if (!cur || cur.seq >= 44 || cur.count < 6) {
    showToast('Need 5× spare copies to merge');
    return;
  }
  const nxt = _grGetNextGear(cur);
  if (!nxt) return;
  const merges = Math.floor((cur.count - 1) / 5);
  cur.count -= merges * 5;
  nxt.count += merges;
  state.gearSelectedId = nxt.id;
  state.gearViewTier = nxt.tier;
  invalidateStatsCache();
  addQuestProgress('merge', 1);
  playSfx('coin');
  showToast(`Forged +${merges} ${nxt.name}!`);
  syncHud();
  updateNavBadges();
  saveGameState();
  const needsRebuild = state.gearFilterMode === 'merge';
  syncGearModalDom({
    rebuildVault: needsRebuild,
    flashId: nxt.id,
    flashInspector: true,
    scrollToId: nxt.id
  });
}

function _grExecuteAutoMerge() {
  let totalMerged = 0;
  let highestMerged = null;
  ['weapon', 'armor'].forEach(slot => {
    const list = state.gears.filter(g => g.slot === slot).sort((a, b) => a.seq - b.seq);
    for (let i = 0; i < list.length - 1; i++) {
      const cur = list[i];
      const nxt = list[i + 1];
      if (cur.count >= 6) {
        const merges = Math.floor((cur.count - 1) / 5);
        cur.count -= merges * 5;
        nxt.count += merges;
        totalMerged += merges;
        if (!highestMerged || nxt.seq > highestMerged.seq) highestMerged = nxt;
      }
    }
  });
  if (totalMerged > 0) {
    const prevSlot = state.gearViewSlot;
    if (highestMerged) {
      state.gearViewSlot = highestMerged.slot;
      state.gearViewTier = highestMerged.tier;
      state.gearSelectedId = highestMerged.id;
    }
    if (state.gearFilterMode === 'merge') state.gearFilterMode = 'all';
    invalidateStatsCache();
    addQuestProgress('merge', 1);
    playSfx('burst');
    showToast(`Auto-Merged +${totalMerged} Gear!`);
    syncHud();
    updateNavBadges();
    saveGameState();
    syncGearModalDom({
      rebuildVault: true,
      flashId: highestMerged ? highestMerged.id : null,
      flashInspector: true,
      scrollToId: highestMerged ? highestMerged.id : null,
      scrollBehavior: prevSlot !== state.gearViewSlot ? 'auto' : 'smooth'
    });
  } else {
    showToast('Need 5× same gear to merge');
  }
}

function _grExecuteEquipBest() {
  let changed = false;
  ['weapon', 'armor'].forEach(slot => {
    const ownedList = state.gears.filter(g => g.slot === slot && g.count > 0).sort((a, b) => a.seq - b.seq);
    if (ownedList.length > 0) {
      const best = ownedList[ownedList.length - 1];
      if (slot === 'weapon' && state.equippedWeaponId !== best.id) {
        state.equippedWeaponId = best.id;
        changed = true;
      } else if (slot === 'armor' && state.equippedArmorId !== best.id) {
        state.equippedArmorId = best.id;
        changed = true;
      }
    }
  });
  if (!changed) {
    showToast('Already wearing best gear!');
    return;
  }
  const activeBest = _grGetEquipped(state.gearViewSlot || 'weapon');
  if (activeBest) state.gearSelectedId = activeBest.id;
  invalidateStatsCache();
  playSfx('coin');
  showToast('Equipped Best Loadout!');
  syncHud();
  updateNavBadges();
  saveGameState();
  syncGearModalDom({
    flashId: activeBest ? activeBest.id : null,
    flashInspector: true,
    flashEqSlot: 'both',
    scrollToId: activeBest ? activeBest.id : null
  });
}

function renderGearModal(stats, tab) {
  if (!state.gearViewSlot) state.gearViewSlot = 'weapon';
  if (!state.gearFilterMode) state.gearFilterMode = 'all';
  const vSlot = state.gearViewSlot;
  const sel = _grEnsureSelected(vSlot);
  const eqWep = _grGetEquipped('weapon');
  const eqArm = _grGetEquipped('armor');
  const eqWepTier = eqWep && GEAR_TIER_MAP[eqWep.tier] ? GEAR_TIER_MAP[eqWep.tier] : GEAR_TIERS[0];
  const eqArmTier = eqArm && GEAR_TIER_MAP[eqArm.tier] ? GEAR_TIER_MAP[eqArm.tier] : GEAR_TIERS[0];

  const topbarPlateSvg = `
    <svg class="gr2-topbar-svg" viewBox="0 0 920 52" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="gr2TbBg" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#2c2119" stop-opacity="0.90"/>
          <stop offset="52%" stop-color="#19130e" stop-opacity="0.92"/>
          <stop offset="100%" stop-color="#0e0a08" stop-opacity="0.95"/>
        </linearGradient>
        <linearGradient id="gr2TbGold" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#875f22"/>
          <stop offset="16%" stop-color="#e5bc60"/>
          <stop offset="50%" stop-color="#fff4c6"/>
          <stop offset="84%" stop-color="#e5bc60"/>
          <stop offset="100%" stop-color="#875f22"/>
        </linearGradient>
      </defs>
      <path d="M12,2 L908,2 L918,12 L918,40 L908,50 L12,50 L2,40 L2,12 Z" fill="url(#gr2TbBg)" stroke="rgba(224,178,88,0.65)" stroke-width="1.4"/>
      <path d="M14,5.5 L906,5.5 L914.5,14 L914.5,38 L906,46.5 L14,46.5 L5.5,38 L5.5,14 Z" fill="none" stroke="rgba(255,228,162,0.18)" stroke-width="0.85"/>
      <line x1="14" y1="2" x2="906" y2="2" stroke="url(#gr2TbGold)" stroke-width="2.1"/>
      <line x1="22" y1="50" x2="898" y2="50" stroke="rgba(216,170,78,0.48)" stroke-width="1.3"/>
      <line x1="2.5" y1="14" x2="2.5" y2="38" stroke="#e63946" stroke-width="2.8"/>
      <polygon points="350,2 370,2 354,50 334,50" fill="rgba(255,232,168,0.045)"/>
    </svg>`;

  const codexPillSvg = `
    <svg class="gr2-pill-svg" viewBox="0 0 132 32" preserveAspectRatio="none" aria-hidden="true">
      <path d="M8,1.5 L124,1.5 L130.5,8 L130.5,24 L124,30.5 L8,30.5 L1.5,24 L1.5,8 Z" fill="rgba(20,14,10,0.90)" stroke="rgba(229,188,96,0.68)" stroke-width="1.3"/>
      <line x1="12" y1="1.5" x2="120" y2="1.5" stroke="#ffe79e" stroke-width="1.6"/>
      <polygon points="1.5,16 4.5,13 7.5,16 4.5,19" fill="#e63946"/>
    </svg>`;

  const cornerSvg = `
    <svg class="gr2-orn gr2-orn-tl" viewBox="0 0 20 20" aria-hidden="true"><path d="M1,18 L1,6 L6,1 L18,1" fill="none" stroke="#f5d988" stroke-width="1.9"/><path d="M4.5,14 L4.5,7.5 L7.5,4.5 L14,4.5" fill="none" stroke="#b88430" stroke-width="0.95"/><polygon points="7,7 9.5,4.5 12,7 9.5,9.5" fill="#e63946" stroke="#fff4cc" stroke-width="0.65"/></svg>
    <svg class="gr2-orn gr2-orn-tr" viewBox="0 0 20 20" aria-hidden="true"><path d="M19,18 L19,6 L14,1 L2,1" fill="none" stroke="#f5d988" stroke-width="1.9"/><path d="M15.5,14 L15.5,7.5 L12.5,4.5 L6,4.5" fill="none" stroke="#b88430" stroke-width="0.95"/><polygon points="13,7 10.5,4.5 8,7 10.5,9.5" fill="#e63946" stroke="#fff4cc" stroke-width="0.65"/></svg>
    <svg class="gr2-orn gr2-orn-bl" viewBox="0 0 20 20" aria-hidden="true"><path d="M1,2 L1,14 L6,19 L18,19" fill="none" stroke="#d4a446" stroke-width="1.8"/><polygon points="6,14 8.2,11.8 10.4,14 8.2,16.2" fill="#e5bc60"/></svg>
    <svg class="gr2-orn gr2-orn-br" viewBox="0 0 20 20" aria-hidden="true"><path d="M19,2 L19,14 L14,19 L2,19" fill="none" stroke="#d4a446" stroke-width="1.8"/><polygon points="14,14 11.8,11.8 9.6,14 11.8,16.2" fill="#e5bc60"/></svg>
    <svg class="gr2-orn-crest" viewBox="0 0 80 15" aria-hidden="true"><path d="M2,9.25 L18,9.25 L26,2.5 L54,2.5 L62,9.25 L78,9.25" fill="#16110d" stroke="#f3ce6f" stroke-width="1.5" stroke-linejoin="miter"/><path d="M14,9.25 L20.5,9.25 L27.5,4.3 L52.5,4.3 L59.5,9.25 L66,9.25" fill="none" stroke="rgba(255,238,184,0.42)" stroke-width="0.9"/><polygon points="21,7.3 23,9.25 21,11.2 19,9.25" fill="#f3ce6f"/><polygon points="59,7.3 61,9.25 59,11.2 57,9.25" fill="#f3ce6f"/><polygon points="40,2.5 45.2,8 40,13.5 34.8,8" fill="#e63946" stroke="#fff4c8" stroke-width="1.05"/></svg>`;

  modalBody.innerHTML = `
    <div class="gear-sanctuary-wrap gr2-wrap">
      <!-- TOP SOVEREIGN FORGED HEADER -->
      <header class="gr2-topbar">
        ${topbarPlateSvg}
        <div class="gr2-brand">
          <span class="gr2-kicker">SOVEREIGN ARMORY</span>
          <span class="gr2-sub">CLICK TO INSPECT · DOUBLE-CLICK TO EQUIP</span>
        </div>
        <div class="gr2-top-right">
          <div class="gr2-slot-group" role="tablist" aria-label="Gear Slot">
            <button class="gr2-slot-btn ${vSlot === 'weapon' ? 'active ns-pill-active' : 'ns-pill-idle'}" data-gslot="weapon" role="tab">
              <img src="${window.__A['stat_atk.png']}" alt="" aria-hidden="true" />
              <span>WEAPON</span>
              <i class="gr2-slot-dot"></i>
            </button>
            <button class="gr2-slot-btn ${vSlot === 'armor' ? 'active ns-pill-active' : 'ns-pill-idle'}" data-gslot="armor" role="tab">
              <img src="${window.__A['stat_hp.png']}" alt="" aria-hidden="true" />
              <span>ARMOR</span>
              <i class="gr2-slot-dot"></i>
            </button>
          </div>
          <button class="gr2-filter-btn ns-pill-idle" id="btn-gr-filter" title="Toggle Merge-Ready Filter">
            <img src="${window.__A['ico_merge.png']}" alt="" aria-hidden="true" />
            <span>MERGEABLE (0)</span>
          </button>
          <div class="gr2-codex-pill" title="Discovered Relics">
            ${codexPillSvg}
            <img src="${window.__A['ico_star.png']}" alt="" aria-hidden="true" />
            <span id="gr2-codex-cnt">0/90</span>
          </div>
        </div>
      </header>

      <!-- MAIN 2-COLUMN ARMORY SPLIT -->
      <div class="gr2-body">
        <!-- LEFT MONOLITH: HERO LOADOUT + LIVE INSPECTOR + CODEX + GLOBAL ACTIONS -->
        <aside class="gr2-left-panel">
          ${cornerSvg}
          <div class="gr2-left-scroll">
          <!-- Equipped Loadout Duo (Full-Width 50/50 Weapon & Armor) -->
          <div class="gr2-loadout-row">
            <button class="gr2-eq-card" data-gr-eqslot="weapon" style="--tc:${eqWepTier.color}" title="Inspect Equipped Weapon">
              <div class="gr2-eq-sock">
                <div class="gr2-eq-win"><img class="gr2-eq-art" src="${eqWep ? eqWep.icon : window.__A['gear_rust_blade.png']}" alt="Weapon" /></div>
                <img class="gr2-eq-frame" src="${window.__A['ui_v3_frame_active_hole.png']}" alt="" aria-hidden="true" />
              </div>
              <div class="gr2-eq-meta">
                <span class="gr2-eq-tier" style="color:${eqWepTier.color}">WEP · ${eqWepTier.label}</span>
                <span class="gr2-eq-name">${eqWep ? eqWep.name : 'NONE'}</span>
                <span class="gr2-eq-stat">+0% ATK</span>
              </div>
            </button>

            <button class="gr2-eq-card" data-gr-eqslot="armor" style="--tc:${eqArmTier.color}" title="Inspect Equipped Armor">
              <div class="gr2-eq-sock">
                <div class="gr2-eq-win"><img class="gr2-eq-art" src="${eqArm ? eqArm.icon : window.__A['gear_street_jacket.png']}" alt="Armor" /></div>
                <img class="gr2-eq-frame" src="${window.__A['ui_v3_frame_active_hole.png']}" alt="" aria-hidden="true" />
              </div>
              <div class="gr2-eq-meta">
                <span class="gr2-eq-tier" style="color:${eqArmTier.color}">ARM · ${eqArmTier.label}</span>
                <span class="gr2-eq-name">${eqArm ? eqArm.name : 'NONE'}</span>
                <span class="gr2-eq-stat">+0% HP</span>
              </div>
            </button>
          </div>

          <!-- Beveled Live Gear Inspector & CP Compare Plaque -->
          <div class="gr2-inspector" id="gr2-inspector"></div>

          <!-- Owned Codex Passive Progress Bar -->
          <div class="gr2-codex-bar">
            <div class="gr2-codex-head">
              <span class="gr2-codex-lbl">OWNED CODEX PASSIVE</span>
              <b class="gr2-codex-num" id="gr2-codex-foot-cnt">0/90</b>
            </div>
            <div class="gr2-codex-track"><div class="gr2-codex-fill" id="gr2-codex-fill" style="width:0%"></div></div>
            <div class="gr2-codex-vals">
              <span id="gr2-own-atk">+0% ATK</span>
              <span id="gr2-own-hp">+0% HP</span>
              <b id="gr2-own-crit">+0% CRIT</b>
            </div>
          </div>

          <!-- Global Armory Action Plates -->
          <div class="gr2-global-actions">
            <button class="gr2-cta-btn ns-plate-crimson" id="btn-auto-merge">
              <div class="gr2-cta-top">
                <img src="${window.__A['ico_merge.png']}" alt="" aria-hidden="true" />
                <span class="gr2-cta-main">AUTO MERGE</span>
              </div>
              <span class="gr2-cta-sub">NEED 5× SAME</span>
            </button>
            <button class="gr2-cta-btn ns-plate-gold" id="btn-equip-best">
              <div class="gr2-cta-top">
                <img src="${window.__A['ico_star.png']}" alt="" aria-hidden="true" />
                <span class="gr2-cta-main is-dark">EQUIP BEST</span>
              </div>
              <span class="gr2-cta-sub is-dark">MAX CP LOADOUT</span>
            </button>
          </div>
          </div>
        </aside>

        <!-- RIGHT VAULT: QUICK-JUMP TIER RIBBON + UNIFIED 9-TIER × 5-RANK SCROLL GRID -->
        <section class="gr2-vault-panel" aria-label="Unified Gear Vault">
          <div class="gr2-jump-bar" role="navigation" aria-label="Jump to Tier">
            ${GEAR_TIERS.map(t => `
              <button class="gr2-jump-chip" data-gr-jump="${t.key}" style="--tc:${t.color}" title="Scroll to ${t.label}">
                ${_grTierBadge(t.key, 'xs', 'gr2-jump-tier-svg')}
                <i class="gr2-jump-dot"></i>
              </button>`).join('')}
          </div>
          <div class="gr2-vault-scroll" id="gr2-vault-scroll"></div>
        </section>
      </div>
    </div>`;

  const root = modalBody.querySelector('.gr2-wrap');

  // Bind topbar slot tabs
  root.querySelectorAll('[data-gslot]').forEach(btn => {
    btn.addEventListener('click', () => {
      const nextSlot = btn.dataset.gslot;
      if (state.gearViewSlot === nextSlot) return;
      state.gearViewSlot = nextSlot;
      const eq = _grGetEquipped(nextSlot);
      state.gearSelectedId = eq ? eq.id : null;
      syncGearModalDom({ rebuildVault: true, scrollToId: state.gearSelectedId, scrollBehavior: 'auto' });
    });
  });

  // Bind mergeable filter toggle
  const filterBtn = root.querySelector('#btn-gr-filter');
  if (filterBtn) {
    filterBtn.addEventListener('click', () => {
      state.gearFilterMode = state.gearFilterMode === 'merge' ? 'all' : 'merge';
      syncGearModalDom({ rebuildVault: true });
    });
  }

  // Bind equipped duo quick-jump cards
  root.querySelectorAll('[data-gr-eqslot]').forEach(chip => {
    chip.addEventListener('click', () => {
      const targetSlot = chip.dataset.grEqslot;
      const eq = _grGetEquipped(targetSlot);
      const slotChanged = state.gearViewSlot !== targetSlot;
      state.gearViewSlot = targetSlot;
      if (eq) state.gearSelectedId = eq.id;
      if (state.gearFilterMode === 'merge') state.gearFilterMode = 'all';
      syncGearModalDom({
        rebuildVault: slotChanged || true,
        flashInspector: true,
        scrollToId: eq ? eq.id : null
      });
    });
  });

  // Bind Quick-Jump Tier Anchor chips
  root.querySelectorAll('[data-gr-jump]').forEach(btn => {
    btn.addEventListener('click', () => {
      const tk = btn.dataset.grJump;
      if (state.gearFilterMode === 'merge') {
        state.gearFilterMode = 'all';
        syncGearModalDom({ rebuildVault: true });
      }
      const band = root.querySelector(`[data-gr-band="${tk}"]`);
      if (band && typeof band.scrollIntoView === 'function') {
        band.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      const tierGears = state.gears.filter(g => g.slot === state.gearViewSlot && g.tier === tk).sort((a, b) => a.rank - b.rank);
      const pick = tierGears.slice().reverse().find(g => g.count > 0) || tierGears[0];
      if (pick) {
        state.gearSelectedId = pick.id;
        syncGearModalDom({ flashInspector: true });
      }
    });
  });

  // Bind Global Action CTAs
  const autoMergeBtn = root.querySelector('#btn-auto-merge');
  if (autoMergeBtn) autoMergeBtn.addEventListener('click', _grExecuteAutoMerge);
  const bestBtn = root.querySelector('#btn-equip-best');
  if (bestBtn) bestBtn.addEventListener('click', _grExecuteEquipBest);

  // Initial DOM population & scroll to currently equipped item
  syncGearModalDom({ rebuildVault: true, scrollToId: sel ? sel.id : null, scrollBehavior: 'auto' });
}
