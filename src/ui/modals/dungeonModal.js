// Modal renderer for "dungeon" tab — Dungeon V2 (Titan Raid Spotlight, Reforged Promotion Altar, Forged Core Traits).
'use strict';

function _dn2LockSvg(locked) {
  return locked
    ? '<svg class="dn2-lock-svg" viewBox="0 0 14 14" aria-hidden="true"><path d="M4.2 6V4.5a2.8 2.8 0 0 1 5.6 0V6" fill="none" stroke="currentColor" stroke-width="1.5"/><rect x="2.8" y="6" width="8.4" height="6.2" rx="1.2" fill="currentColor"/></svg>'
    : '<svg class="dn2-lock-svg" viewBox="0 0 14 14" aria-hidden="true"><path d="M4.2 6V4.5a2.8 2.8 0 0 1 5.4-1" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><rect x="2.8" y="6" width="8.4" height="6.2" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>';
}

function renderDungeonModal(stats, tab) {
  const dSub = state.dungeonSubTab || 'raid';
  const promoReady = isPromoTrialReady();
  const wbClaimCount = typeof getWorldBossClaimableGrades === 'function' ? getWorldBossClaimableGrades().length : 0;
  const myCp = (stats && stats.cp) || getStats().cp;
  const totalTickets = Object.values(state.dungeons || {}).reduce((acc, d) => acc + (d.tickets || 0), 0);

  const topbarPlateSvg = `
    <svg class="dn2-topbar-svg" viewBox="0 0 920 52" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="dn2TbBg" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#2c2119" stop-opacity="0.92"/>
          <stop offset="52%" stop-color="#19130e" stop-opacity="0.94"/>
          <stop offset="100%" stop-color="#0e0a08" stop-opacity="0.96"/>
        </linearGradient>
        <linearGradient id="dn2TbGold" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#875f22"/>
          <stop offset="16%" stop-color="#e5bc60"/>
          <stop offset="50%" stop-color="#fff4c6"/>
          <stop offset="84%" stop-color="#e5bc60"/>
          <stop offset="100%" stop-color="#875f22"/>
        </linearGradient>
      </defs>
      <path d="M12,2 L908,2 L918,12 L918,40 L908,50 L12,50 L2,40 L2,12 Z" fill="url(#dn2TbBg)" stroke="rgba(224,178,88,0.65)" stroke-width="1.4"/>
      <path d="M14,5.5 L906,5.5 L914.5,14 L914.5,38 L906,46.5 L14,46.5 L5.5,38 L5.5,14 Z" fill="none" stroke="rgba(255,228,162,0.16)" stroke-width="0.85"/>
      <line x1="14" y1="2" x2="906" y2="2" stroke="url(#dn2TbGold)" stroke-width="2.1"/>
      <line x1="22" y1="50" x2="898" y2="50" stroke="rgba(216,170,78,0.48)" stroke-width="1.3"/>
      <line x1="2.5" y1="14" x2="2.5" y2="38" stroke="#e63946" stroke-width="2.8"/>
    </svg>`;

  const cornerSvg = `
    <svg class="dn2-orn dn2-orn-tl" viewBox="0 0 20 20" aria-hidden="true"><path d="M1,18 L1,6 L6,1 L18,1" fill="none" stroke="#f5d988" stroke-width="1.9"/><polygon points="7,7 9.5,4.5 12,7 9.5,9.5" fill="#e63946" stroke="#fff4cc" stroke-width="0.65"/></svg>
    <svg class="dn2-orn dn2-orn-tr" viewBox="0 0 20 20" aria-hidden="true"><path d="M19,18 L19,6 L14,1 L2,1" fill="none" stroke="#f5d988" stroke-width="1.9"/><polygon points="13,7 10.5,4.5 8,7 10.5,9.5" fill="#e63946" stroke="#fff4cc" stroke-width="0.65"/></svg>
    <svg class="dn2-orn dn2-orn-bl" viewBox="0 0 20 20" aria-hidden="true"><path d="M1,2 L1,14 L6,19 L18,19" fill="none" stroke="#d4a446" stroke-width="1.8"/></svg>
    <svg class="dn2-orn dn2-orn-br" viewBox="0 0 20 20" aria-hidden="true"><path d="M19,2 L19,14 L14,19 L2,19" fill="none" stroke="#d4a446" stroke-width="1.8"/></svg>`;

  const topbarHtml = `
    <header class="dn2-topbar">
      ${topbarPlateSvg}
      <div class="dn2-tabs" role="tablist" aria-label="Dungeon Modes">
        <button type="button" role="tab" aria-selected="${dSub === 'raid' ? 'true' : 'false'}" class="dn2-tab-btn ${dSub === 'raid' ? 'active ns-pill-active' : 'ns-pill-idle'}" data-dng-sub="raid">
          <img src="${window.__A['ico_boss_sword.png']}" alt="" aria-hidden="true" />
          <span>TITAN RAID</span>
        </button>
        <button type="button" role="tab" aria-selected="${dSub === 'promo' ? 'true' : 'false'}" class="dn2-tab-btn ${dSub === 'promo' ? 'active ns-pill-active' : 'ns-pill-idle'}" data-dng-sub="promo">
          <img src="${window.__A['ico_trophy.png']}" alt="" aria-hidden="true" />
          <span>PROMOTION</span>
          ${promoReady ? '<span class="dn2-tab-dot" aria-label="Trial ready"></span>' : ''}
        </button>
        <button type="button" role="tab" aria-selected="${dSub === 'traits' ? 'true' : 'false'}" class="dn2-tab-btn ${dSub === 'traits' ? 'active ns-pill-active' : 'ns-pill-idle'}" data-dng-sub="traits">
          <img src="${window.__A['ico_star.png']}" alt="" aria-hidden="true" />
          <span>CORE TRAITS</span>
        </button>
        <button type="button" role="tab" aria-selected="${dSub === 'xmas' ? 'true' : 'false'}" class="dn2-tab-btn is-xmas ${dSub === 'xmas' ? 'active ns-pill-active' : 'ns-pill-idle'}" data-dng-sub="xmas">
          <img src="${window.__A['xmas_titan_body.png']}" alt="" aria-hidden="true" />
          <span>XMAS TOWER ∞</span>
        </button>
        <button type="button" role="tab" aria-selected="${dSub === 'world_boss' ? 'true' : 'false'}" class="dn2-tab-btn is-wb ${dSub === 'world_boss' ? 'active ns-pill-active' : 'ns-pill-idle'}" data-dng-sub="world_boss">
          <img src="${window.__A['wb_titan_body.png']}" alt="" aria-hidden="true" />
          <span>WORLD BOSS</span>
          ${wbClaimCount > 0 ? '<span class="dn2-tab-dot" aria-label="Reward claimable"></span>' : ''}
        </button>
      </div>
      <div class="dn2-res-strip">
        <div class="dn2-res-pill" title="Squad Combat Power">
          <img src="${window.__A['stat_atk.png']}" alt="CP" />
          <b class="is-cp">${fmtNum(myCp)} CP</b>
        </div>
        <div class="dn2-res-pill" title="Diamonds: ${state.diamond.toLocaleString()}">
          <img src="${window.__A['cur_diamond.png']}" alt="DIA" />
          <b class="is-dia">${state.diamond >= 100000 ? fmtNum(state.diamond) : state.diamond.toLocaleString()}</b>
        </div>
        <div class="dn2-res-pill" title="X-Mas Cookies: ${(state.xmasCookies || 0).toLocaleString()}">
          <img src="${window.__A['cur_xmas_cookie.png']}" alt="COOKIE" />
          <b class="is-cookie">${(state.xmasCookies || 0) >= 100000 ? fmtNum(state.xmasCookies || 0) : (state.xmasCookies || 0).toLocaleString()}</b>
        </div>
        <div class="dn2-res-pill" title="Total Raid Tickets">
          <img src="${window.__A['ico_ticket.png']}" alt="TKT" />
          <b>${totalTickets} TKT</b>
        </div>
      </div>
    </header>`;

  let stageContentHtml = '';

  /* ===================== TAB 5: WORLD BOSS (60S COLOSSAL DPS & BREAK TRIAL) ===================== */
  if (dSub === 'world_boss') {
    if (typeof ensureDailyReset === 'function') ensureDailyReset();
    const wb = ensureWorldBossState();
    const wbDef = getDailyWorldBossDef();
    const bestInfo = getWorldBossGradeInfo(wb.bestDmg || 0);
    const previewRw = getWorldBossRunRewards(wb.bestDmg || 0);
    const claimedSet = new Set(wb.claimedGrades || []);
    const canEnterWb = !state.activeDungeon;
    const hasDaily = (wb.entries || 0) > 0;
    const milestoneGrades = WORLD_BOSS_GRADES.filter(g => g.msDia > 0);

    const renderWbTierBadge = (tierKey, extraCls = 'dn2-wb-tier-svg') => (
      typeof renderTierBadgeHtml === 'function'
        ? renderTierBadgeHtml(tierKey, 'xs', extraCls)
        : `<span class="dn2-wbg-badge">${String(tierKey || '').replace('_plus', '+').toUpperCase()}</span>`
    );

    const wbSvgDefs = `
      <svg class="dn2-wb-defs" width="0" height="0" aria-hidden="true">
        <defs>
          <linearGradient id="wbHdrBg" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#281615" stop-opacity="0.96"/>
            <stop offset="52%" stop-color="#150f10" stop-opacity="0.97"/>
            <stop offset="100%" stop-color="#0b0809" stop-opacity="0.98"/>
          </linearGradient>
          <linearGradient id="wbRowBg" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#201916" stop-opacity="0.94"/>
            <stop offset="100%" stop-color="#0e0b0a" stop-opacity="0.97"/>
          </linearGradient>
          <linearGradient id="wbRowClaimBg" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#3c2612" stop-opacity="0.96"/>
            <stop offset="100%" stop-color="#191009" stop-opacity="0.98"/>
          </linearGradient>
          <linearGradient id="wbGoldRail" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#875f22"/>
            <stop offset="22%" stop-color="#e5bc60"/>
            <stop offset="50%" stop-color="#fff2bd"/>
            <stop offset="78%" stop-color="#e5bc60"/>
            <stop offset="100%" stop-color="#875f22"/>
          </linearGradient>
          <linearGradient id="wbGoldBtnBg" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#ffe799"/>
            <stop offset="55%" stop-color="#d8a23c"/>
            <stop offset="100%" stop-color="#9e6d1c"/>
          </linearGradient>
        </defs>
      </svg>`;

    const wbHeaderSvg = `
      <svg class="dn2-wb-frame-svg" viewBox="0 0 280 96" preserveAspectRatio="none" aria-hidden="true">
        <path d="M10,1.5 L268,1.5 L278.5,12 L278.5,84 L268,94.5 L12,94.5 L1.5,84 L1.5,10 Z" fill="url(#wbHdrBg)" stroke="rgba(224,178,88,0.58)" stroke-width="1.3"/>
        <path d="M12,4.5 L266,4.5 L275.5,14 L275.5,82 L266,91.5 L14,91.5 L4.5,82 L4.5,12 Z" fill="none" stroke="rgba(255,228,162,0.14)" stroke-width="0.8"/>
        <line x1="14" y1="1.5" x2="264" y2="1.5" stroke="url(#wbGoldRail)" stroke-width="1.8"/>
        <line x1="1.5" y1="14" x2="1.5" y2="80" stroke="${wbDef.glowColor}" stroke-width="2.6"/>
      </svg>`;

    const wbPillSvg = `
      <svg class="dn2-wb-frame-svg" viewBox="0 0 120 26" preserveAspectRatio="none" aria-hidden="true">
        <path d="M6,1 L114,1 L119,6 L119,20 L114,25 L6,25 L1,20 L1,6 Z" fill="rgba(12,9,8,0.88)" stroke="rgba(216,170,78,0.42)" stroke-width="1.1"/>
        <line x1="8" y1="1" x2="112" y2="1" stroke="rgba(255,232,168,0.45)" stroke-width="1"/>
      </svg>`;

    const wbPhaseSvg = `
      <svg class="dn2-wb-frame-svg" viewBox="0 0 150 40" preserveAspectRatio="none" aria-hidden="true">
        <path d="M8,1.5 L142,1.5 L148.5,8 L148.5,32 L142,38.5 L8,38.5 L1.5,32 L1.5,8 Z" fill="url(#wbRowBg)" stroke="rgba(224,178,88,0.54)" stroke-width="1.2"/>
        <path d="M10,4.5 L140,4.5 L145.5,10 L145.5,30 L140,35.5 L10,35.5 L4.5,30 L4.5,10 Z" fill="none" stroke="rgba(255,228,162,0.12)" stroke-width="0.75"/>
        <line x1="12" y1="1.5" x2="138" y2="1.5" stroke="url(#wbGoldRail)" stroke-width="1.5"/>
      </svg>`;

    const wbIntelSvg = `
      <svg class="dn2-wb-frame-svg" viewBox="0 0 560 32" preserveAspectRatio="none" aria-hidden="true">
        <path d="M10,1 L550,1 L559,10 L559,22 L550,31 L10,31 L1,22 L1,10 Z" fill="rgba(14,10,10,0.88)" stroke="rgba(224,178,88,0.42)" stroke-width="1.1"/>
        <line x1="18" y1="1" x2="542" y2="1" stroke="rgba(255,224,148,0.36)" stroke-width="1"/>
      </svg>`;

    stageContentHtml = `
      ${wbSvgDefs}
      <div class="dn2-raid-grid">
        <nav class="dn2-raid-rail dn2-wb-rail" aria-label="World Boss Grade Milestones">
          <div class="dn2-wb-banner-chip" style="--wbc:${wbDef.glowColor};">
            ${wbHeaderSvg}
            <div class="dn2-xbc-head">
              <span class="dn2-wb-gem" aria-hidden="true"></span>
              <b>DAILY WORLD BOSS · 60S</b>
            </div>
            <div class="dn2-wb-stat-pills">
              <span class="dn2-wb-stat-pill is-best">
                ${wbPillSvg}
                <span class="dn2-wb-pill-lbl">TIER</span>
                ${bestInfo.idx >= 0 ? renderWbTierBadge(bestInfo.grade.key, 'dn2-wb-mini-tier-svg') : '<strong>-</strong>'}
              </span>
              <span class="dn2-wb-stat-pill">
                ${wbPillSvg}
                <span class="dn2-wb-pill-lbl">TRIES</span>
                <b>${wb.entries}/${wb.maxEntries || 3}</b>
              </span>
            </div>
            <div class="dn2-wb-pb-row">
              <span>PERSONAL BEST</span>
              <b>${wb.bestDmg > 0 ? fmtNum(wb.bestDmg) + ' DMG' : 'NO RECORD'}</b>
            </div>
          </div>

          <div class="dn2-wb-ladder">
            <div class="dn2-wb-ladder-head">TIER MILESTONES · COMMON → GOD</div>
            ${milestoneGrades.map(g => {
              const reached = (wb.bestDmg || 0) >= g.minDmg;
              const claimed = claimedSet.has(g.key);
              const claimable = reached && !claimed;
              const rowFill = claimable ? 'url(#wbRowClaimBg)' : 'url(#wbRowBg)';
              const rowStroke = claimable ? 'url(#wbGoldRail)' : 'rgba(216,170,78,0.34)';
              return `
                <div class="dn2-wb-grade-row ${claimable ? 'is-claimable' : (claimed ? 'is-claimed' : '')}" style="--gc:${g.color};">
                  <svg class="dn2-wb-frame-svg" viewBox="0 0 280 42" preserveAspectRatio="none" aria-hidden="true">
                    <path d="M7,1 L271,1 L279,9 L279,33 L271,41 L7,41 L1,35 L1,7 Z" fill="${rowFill}" stroke="${rowStroke}" stroke-width="${claimable ? '1.35' : '1.05'}"/>
                    <path d="M9,3.5 L269,3.5 L276,10.5 L276,31.5 L269,38.5 L9,38.5 L4,33.5 L4,8.5 Z" fill="none" stroke="rgba(255,232,170,0.10)" stroke-width="0.7"/>
                    <line x1="1.5" y1="7" x2="1.5" y2="35" stroke="${g.color}" stroke-width="2.6"/>
                  </svg>
                  <div class="dn2-wbg-crest">${renderWbTierBadge(g.key, 'dn2-wb-tier-svg')}</div>
                  <div class="dn2-wbg-info">
                    <b>${fmtNum(g.minDmg)} DMG</b>
                    <div class="dn2-wbg-rw">
                      <span class="is-dia"><img src="${window.__A['cur_diamond.png']}" alt="DIA" />+${fmtNum(g.msDia)}</span>
                      <span class="is-shard"><img src="${window.__A['ico_oni_core.png']}" alt="SHARD" />+${fmtNum(g.msShards)}</span>
                    </div>
                  </div>
                  ${claimable
                    ? `<button type="button" class="dn2-wbg-claim" data-wb-claim="${g.key}">
                        <svg class="dn2-wb-frame-svg" viewBox="0 0 58 22" preserveAspectRatio="none" aria-hidden="true">
                          <path d="M5,1 L53,1 L57,5 L57,17 L53,21 L5,21 L1,17 L1,5 Z" fill="url(#wbGoldBtnBg)" stroke="#fff3c4" stroke-width="1"/>
                        </svg>
                        <span>CLAIM</span>
                      </button>`
                    : `<span class="dn2-wbg-state ${claimed ? 'is-done' : ''}">
                        <svg class="dn2-wb-frame-svg" viewBox="0 0 52 20" preserveAspectRatio="none" aria-hidden="true">
                          <path d="M4,1 L48,1 L51,4 L51,16 L48,19 L4,19 L1,16 L1,4 Z" fill="rgba(12,9,8,0.82)" stroke="${claimed ? 'rgba(102,255,184,0.45)' : 'rgba(180,152,118,0.28)'}" stroke-width="0.95"/>
                        </svg>
                        <span>${claimed ? 'DONE ✓' : 'LOCK'}</span>
                      </span>`}
                </div>`;
            }).join('')}
          </div>
        </nav>

        <section class="dn2-raid-stage theme-wb" style="--tc:${wbDef.glowColor};" aria-label="World Boss Trial Spotlight">
          ${cornerSvg}
          <div class="dn2-stage-head">
            <div class="dn2-sh-id">
              <h2 class="dn2-sh-title">WORLD BOSS · 60S TRIAL</h2>
              <div class="dn2-sh-boss">${wbDef.fullName}</div>
            </div>
            <div class="dn2-wb-phase-pill">
              ${wbPhaseSvg}
              <b>ABYSSAL SOVEREIGN</b>
              <small>${hasDaily ? `${wb.entries}/${wb.maxEntries || 3} REWARDED` : 'FREE PRACTICE'}</small>
            </div>
          </div>

          <div class="dn2-titan-viewport">
            <div class="dn2-titan-halo" aria-hidden="true"></div>
            <img class="dn2-titan-art" src="${window.__A[wbDef.iconKey]}" alt="${wbDef.fullName}" />
            <div class="dn2-titan-dais" aria-hidden="true"></div>
            <div class="dn2-titan-intel">
              ${wbIntelSvg}
              <span>${wbDef.traitDesc}</span>
            </div>
          </div>

          <div class="dn2-stage-foot">
            <div class="dn2-intel-row">
              <div class="dn2-cp-block">
                <span class="dn2-ib-lbl">${bestInfo.nextGrade ? `NEXT TIER · ${bestInfo.nextGrade.label}` : 'APEX TIER REACHED'}</span>
                <div class="dn2-cp-vals">
                  ${bestInfo.idx >= 0 ? renderWbTierBadge(bestInfo.grade.key, 'dn2-wb-stage-tier-svg') : '<b class="is-ok" style="color:#9aa7c7;">UNRANKED</b>'}
                  <span class="dn2-cp-tag is-ok">${bestInfo.nextGrade ? fmtNum(bestInfo.nextGrade.minDmg) : 'MAX GOD'}</span>
                </div>
              </div>

              <div class="dn2-loot-block">
                <span class="dn2-ib-lbl">EST. TRIAL REWARDS (${previewRw.grade.label})</span>
                <div class="dn2-loot-pills">
                  <span class="dn2-loot-pill is-gold"><img src="${window.__A['cur_gold.png']}" alt="" /><b>+${fmtNum(previewRw.gold)} G</b></span>
                  <span class="dn2-loot-pill is-dia"><img src="${window.__A['cur_diamond.png']}" alt="" /><b>+${fmtNum(previewRw.dia)} DIA</b></span>
                  <span class="dn2-loot-pill is-shard"><img src="${window.__A['ico_oni_core.png']}" alt="" /><b>+${fmtNum(previewRw.shards)} SHARD</b></span>
                  ${previewRw.gearCount > 0 ? `<span class="dn2-loot-pill is-gear"><b>+${previewRw.gearCount}× GEAR</b></span>` : ''}
                </div>
              </div>
            </div>

            <div class="dn2-cta-row ${hasDaily ? '' : 'is-single'}">
              ${hasDaily ? `
                <button type="button" class="dn2-act-btn is-sweep ns-plate-gold" id="btn-wb-practice" ${!canEnterWb ? 'disabled' : ''}>
                  <img src="${window.__A['ico_speed.png']}" alt="" aria-hidden="true" />
                  <span>FREE PRACTICE</span>
                </button>` : ''}
              <button type="button" class="dn2-act-btn is-enter ${canEnterWb ? 'ns-plate-crimson' : 'ns-pill-idle'}" id="btn-wb-enter" ${!canEnterWb ? 'disabled' : ''}>
                <img src="${window.__A['ico_boss_sword.png']}" alt="" aria-hidden="true" />
                <span>${state.activeDungeon ? 'FINISH ACTIVE DUNGEON FIRST' : (hasDaily ? `ENTER WORLD BOSS (${wb.entries}/${wb.maxEntries || 3})` : 'PRACTICE · RECORD BEST')}</span>
              </button>
            </div>
          </div>
        </section>
      </div>`;

  /* ===================== TAB 4: CHRISTMAS INFINITE TOWER EVENT ===================== */
  } else if (dSub === 'xmas') {
    if (!state.xmasTower || typeof state.xmasTower !== 'object') {
      state.xmasTower = { bestFloor: 0, climbFloor: 1, selectedFloor: 1, totalClears: 0 };
    }
    const bestFloor = Math.max(0, Math.floor(state.xmasTower.bestFloor || 0));
    const maxStartFloor = Math.max(1, Math.min(bestFloor + 1, Math.floor(state.xmasTower.climbFloor || 1)));
    const selFloor = Math.max(1, Math.min(maxStartFloor, Math.floor(state.xmasTower.selectedFloor || 1)));
    state.xmasTower.climbFloor = maxStartFloor;
    state.xmasTower.selectedFloor = selFloor;

    const xRw = getXmasTowerFloorRewards(selFloor);
    const xRecCp = getXmasTowerRecCp(selFloor);
    const xWaveTgt = getXmasTowerWaveTarget(selFloor);
    const xCpOk = myCp >= xRecCp * 0.85;
    const xCanEnter = !state.activeDungeon;

    const xmasRoster = [
      { img: window.__A['xmas_titan_body.png'], name: 'KRAMPUS', role: 'LAYER 2 BOSS', desc: 'Non-stop giant frost hand slams', col: '#6beeff', boss: true },
      { img: window.__A['xmas_mob_elf.png'], name: 'FROST GOBLIN', role: 'MELEE MOB', desc: 'Fast candy-frost dagger rushers', col: '#38f2c8', boss: false },
      { img: window.__A['xmas_mob_snowman.png'], name: 'SNOWMAN WRAITH', role: 'HOVER MOB', desc: 'Spectral frost-burst phantoms', col: '#93c5fd', boss: false },
      { img: window.__A['xmas_miniboss.png'], name: 'NUTCRACKER', role: 'MINI-BOSS', desc: 'Defeat at wave end to ascend ∞', col: '#ff6b8b', boss: true }
    ];

    stageContentHtml = `
      <div class="dn2-raid-grid">
        <nav class="dn2-raid-rail dn2-xmas-rail" aria-label="Christmas Tower Roster">
          <div class="dn2-xmas-banner-chip">
            <div class="dn2-xbc-head">
              <span class="dn2-xbc-gem" aria-hidden="true"></span>
              <b>WINTER EVENT · INFINITE</b>
            </div>
            <div class="dn2-xbc-stats">
              <span class="dn2-xbc-pill is-best">BEST <strong>F${bestFloor}</strong></span>
              <span class="dn2-xbc-pill">CLEARS <b>${(state.xmasTower.totalClears || 0).toLocaleString()}</b></span>
            </div>
          </div>
          ${xmasRoster.map(u => `
            <div class="dn2-xmas-unit ${u.boss ? 'is-boss' : ''}" style="--uc:${u.col};">
              <div class="dn2-rc-sock dn2-xu-sock">
                <div class="dn2-rc-win dn2-xu-win"><img src="${u.img}" alt="${u.name}" /></div>
                <img class="dn2-rc-frame" src="${u.boss ? window.__A['ui_v3_frame_active_hole.png'] : window.__A['ui_v3_frame_idle_hole.png']}" alt="" aria-hidden="true" />
              </div>
              <div class="dn2-xu-meta">
                <span class="dn2-xu-role">${u.role}</span>
                <div class="dn2-xu-name">${u.name}</div>
                <div class="dn2-xu-desc">${u.desc}</div>
              </div>
            </div>
          `).join('')}
        </nav>

        <section class="dn2-raid-stage theme-xmas" style="--tc:#6beeff;" aria-label="Christmas Infinite Tower Spotlight">
          ${cornerSvg}
          <div class="dn2-stage-head">
            <div class="dn2-sh-id">
              <h2 class="dn2-sh-title">CHRISTMAS INFINITE TOWER</h2>
              <div class="dn2-sh-boss">KRAMPUS · FROST SOVEREIGN + NUTCRACKER WARLORD</div>
            </div>
            <div class="dn2-tier-stepper" role="group" aria-label="Select Starting Floor">
              <button type="button" class="dn2-step-btn" id="btn-xmas-prev" ${selFloor <= 1 ? 'disabled' : ''} aria-label="Previous Floor">◀</button>
              <div class="dn2-step-val">
                <b>FLOOR ${selFloor}</b>
                <small class="${selFloor <= bestFloor ? 'is-clr' : 'is-new'}">${selFloor <= bestFloor ? 'CLEARED ✓' : 'NEW ∞'}</small>
              </div>
              <button type="button" class="dn2-step-btn" id="btn-xmas-next" ${selFloor >= maxStartFloor ? 'disabled' : ''} aria-label="Next Floor">▶</button>
            </div>
          </div>

          <div class="dn2-titan-viewport">
            <div class="dn2-titan-halo" aria-hidden="true"></div>
            <img class="dn2-titan-art" src="${window.__A['xmas_titan_body.png']}" alt="Krampus Frost Sovereign" />
            <div class="dn2-titan-dais" aria-hidden="true"></div>
            <div class="dn2-titan-intel">3-Layer Frost Arena · ${xWaveTgt} Mobs → Mini-Boss → 2 Krampus Hands → Ascend ∞ (Defeat resets to F1)</div>
          </div>

          <div class="dn2-stage-foot">
            <div class="dn2-intel-row">
              <div class="dn2-cp-block">
                <span class="dn2-ib-lbl">RECOMMENDED CP · CH ${selFloor}-10</span>
                <div class="dn2-cp-vals">
                  <b class="${xCpOk ? 'is-ok' : 'is-warn'}">${fmtNum(xRecCp)}</b>
                  <span class="dn2-cp-tag ${xCpOk ? 'is-ok' : 'is-warn'}">${xCpOk ? 'READY' : 'HIGH RISK'}</span>
                </div>
              </div>

              <div class="dn2-loot-block">
                <span class="dn2-ib-lbl">FLOOR ${selFloor} CLEAR REWARDS</span>
                <div class="dn2-loot-pills">
                  <span class="dn2-loot-pill is-cookie"><img src="${window.__A['cur_xmas_cookie.png']}" alt="" /><b>+${fmtNum(xRw.cookies)} COOKIE</b></span>
                  <span class="dn2-loot-pill is-gold"><img src="${window.__A['cur_gold.png']}" alt="" /><b>+${fmtNum(xRw.gold)} G</b></span>
                  <span class="dn2-loot-pill is-dia"><img src="${window.__A['cur_diamond.png']}" alt="" /><b>+${fmtNum(xRw.dia)} DIA</b></span>
                  <span class="dn2-loot-pill is-shard"><img src="${window.__A['ico_oni_core.png']}" alt="" /><b>+${fmtNum(xRw.shards)} SHARD</b></span>
                  ${xRw.gear ? `<span class="dn2-loot-pill is-gear"><b>+${xRw.gearCount}× GEAR</b></span>` : ''}
                </div>
              </div>
            </div>

            <div class="dn2-cta-row">
              <button type="button" class="dn2-act-btn is-sweep ns-plate-gold" id="btn-xmas-open-banner">
                <img src="${window.__A['cur_xmas_cookie.png']}" alt="" aria-hidden="true" />
                <span>XMAS BANNER · ${(state.xmasCookies || 0).toLocaleString()}</span>
              </button>
              <button type="button" class="dn2-act-btn is-enter ${xCanEnter ? 'ns-plate-crimson' : 'ns-pill-idle'}" id="btn-xmas-enter" ${!xCanEnter ? 'disabled' : ''}>
                <img src="${window.__A['ico_boss_sword.png']}" alt="" aria-hidden="true" />
                <span>${state.activeDungeon ? 'FINISH ACTIVE DUNGEON FIRST' : `ENTER FLOOR ${selFloor} · FREE ∞`}</span>
              </button>
            </div>
          </div>
        </section>
      </div>`;

  /* ===================== TAB 3: CORE TRAITS (FORGED 6-PLATE SPLIT V2) ===================== */
  } else if (dSub === 'traits') {
    const list = ensureCoreTraits();
    const info = getCoreTraitRerollCost();
    const bonuses = getCoreTraitBonuses();
    const filter = ensureCoreTraitFilter();
    const autoOn = isCoreTraitAutoRunning();
    const warnArmed = performance.now() <= _ctWarnArmUntil;
    const protTier = hasProtectedUnlockedTrait();
    const canRoll = info.unlockedCnt > 0 && state.diamond >= info.cost;
    const fTierMeta = CORE_TRAIT_TIER_MAP[filter.minTier] || CORE_TRAIT_TIER_MAP.lr;
    const fStatMeta = CORE_TRAIT_FILTER_STATS.find(s => s.key === filter.stat) || CORE_TRAIT_FILTER_STATS[0];

    stageContentHtml = `
      <div class="dn2-traits-grid">
        <section class="dn2-trait-list" aria-label="Core Trait Slots">
          ${list.map((tr, idx) => {
            const isOpen = idx < info.slotsOpen;
            const tMeta = (tr && tr.tier && CORE_TRAIT_TIER_MAP[tr.tier]) || null;
            const sMeta = (tr && tr.stat && CORE_TRAIT_STAT_MAP[tr.stat]) || null;
            const col = isOpen ? (tMeta ? tMeta.color : '#e5bc60') : '#5d554c';
            const rolledCls = _ctLastRolledIndices.includes(idx) ? 'just-rolled' : '';
            const isPinned = Boolean(isOpen && tr && tr.locked && sMeta);
            const tierBadge = !isOpen
              ? '<span class="dn2-seal-tag">SEAL</span>'
              : (tMeta
                ? (typeof renderTierBadgeHtml === 'function'
                  ? renderTierBadgeHtml(tr.tier, 'xs', 'dn2-trait-tier-svg')
                  : `<span class="dn2-tier-fallback" style="color:${tMeta.color}">${tMeta.label}</span>`)
                : '<span class="dn2-empty-tag">EMPTY</span>');
            return `
              <div class="dn2-trait-plate ${!isOpen ? 'is-sealed' : (sMeta ? 'is-active' : 'is-empty')} ${isPinned ? 'is-pinned' : ''} ${rolledCls}" style="--ct-col:${col};">
                <div class="dn2-tp-idx">
                  <span class="dn2-tp-diamond"></span>
                  <b>S${idx + 1}</b>
                </div>
                <div class="dn2-tp-tier">${tierBadge}</div>
                <div class="dn2-tp-info">
                  ${!isOpen ? `
                    <div class="dn2-tp-main is-muted">SEALED CORE SLOT</div>
                    <div class="dn2-tp-sub">Clear <b>${CORE_TRAIT_UNLOCK_LABELS[idx]}</b> Promotion to unlock</div>` : (sMeta ? `
                    <div class="dn2-tp-main">${sMeta.label} <b style="color:${col};">+${Math.round(tr.val * 100)}%</b></div>
                    <div class="dn2-tp-sub">${isPinned ? 'LOCKED · Protected from reroll' : (tMeta.protect ? 'HIGH TIER · Lock recommended' : 'Active global passive')}</div>` : `
                    <div class="dn2-tp-main is-muted">UNAWAKENED CORE</div>
                    <div class="dn2-tp-sub">Reroll with Diamond to awaken a COMMON–GOD trait</div>`)}
                </div>
                <div class="dn2-tp-act">
                  ${isOpen && sMeta ? `
                    <button type="button" class="dn2-lock-btn ${isPinned ? 'is-locked' : ''}" data-ct-lock="${idx}" title="${isPinned ? 'Unlock slot' : 'Lock slot (+150 DIA reroll cost)'}">
                      ${_dn2LockSvg(isPinned)}
                      <span>${isPinned ? 'LOCKED' : 'OPEN'}</span>
                    </button>` : `<span class="dn2-tp-req">${isOpen ? 'READY' : CORE_TRAIT_UNLOCK_LABELS[idx]}</span>`}
                </div>
              </div>`;
          }).join('')}
        </section>

        <aside class="dn2-trait-console" aria-label="Core Trait Summary and Reroll Altar">
          ${cornerSvg}
          <div class="dn2-tc-head">
            <h3 class="dn2-tc-title">ACTIVE TRAIT BONUSES</h3>
            <span class="dn2-tc-slots">SLOTS <b>${info.slotsOpen}/6</b> · LOCK <b>${info.lockedCnt}</b></span>
          </div>

          <div class="dn2-tc-stats">
            ${CORE_TRAIT_STATS.map(st => {
              const v = Math.round((bonuses[st.key] || 0) * 100);
              return `
                <div class="dn2-tc-stat ${v > 0 ? 'has-val' : ''}">
                  <span>${st.label}</span>
                  <b>+${v}%</b>
                </div>`;
            }).join('')}
          </div>

          <div class="dn2-tc-filter" aria-label="Auto Reroll Stop Filter">
            <div class="dn2-tc-fhead">
              <span class="dn2-tc-flbl">AUTO STOP FILTER</span>
              <span class="dn2-tc-fcur ${autoOn ? 'is-live' : ''}" style="--fc:${fTierMeta.color};">
                ${autoOn ? `ROLLING #${_ctAutoRolls}` : `≥ ${fTierMeta.label} · ${fStatMeta.short}`}
              </span>
            </div>
            <div class="dn2-tc-frow" role="group" aria-label="Minimum Tier">
              ${CORE_TRAIT_FILTER_TIERS.map(tk => {
                const tm = CORE_TRAIT_TIER_MAP[tk];
                const on = filter.minTier === tk;
                return `<button type="button" class="dn2-fchip ${on ? 'is-on' : ''}" style="--fc:${tm.color};" data-ct-ftier="${tk}" title="Stop at ${tm.label} or higher">${tm.label}</button>`;
              }).join('')}
            </div>
            <div class="dn2-tc-frow" role="group" aria-label="Target Stat">
              ${CORE_TRAIT_FILTER_STATS.map(st => {
                const on = filter.stat === st.key;
                return `<button type="button" class="dn2-fchip is-stat ${on ? 'is-on' : ''}" data-ct-fstat="${st.key}" title="Filter stat: ${st.label}">${st.short}</button>`;
              }).join('')}
            </div>
          </div>

          <div class="dn2-tc-rates">
            <div class="dn2-tc-rates-lbl">AWAKENING TIER ODDS</div>
            <div class="dn2-tc-rates-row">
              ${CORE_TRAIT_TIERS.map(t => `
                <span class="dn2-tc-rate-chip" style="--rc:${t.color};" title="${t.label}: ${t.weight}%">
                  <b>${t.short || t.label}</b><small>${t.weight}%</small>
                </span>`).join('')}
            </div>
          </div>

          <div class="dn2-tc-forge">
            <div class="dn2-tc-cost-row">
              <span>REROLL COST (${info.lockedCnt} LOCK)</span>
              <span class="dn2-tc-cost-val ${state.diamond < info.cost ? 'is-short' : ''}">
                <img src="${window.__A['cur_diamond.png']}" alt="DIA" />
                <b>${info.cost} DIA</b>
              </span>
            </div>
            <div class="dn2-tc-actions">
              <button type="button" class="dn2-reroll-btn ${warnArmed ? 'is-warn ns-plate-crimson' : (canRoll && !autoOn ? 'ns-plate-gold' : 'ns-pill-idle')}" id="btn-ct-reroll" ${(!canRoll || autoOn) ? 'disabled' : ''}>
                <span>${info.unlockedCnt <= 0
                  ? 'ALL LOCKED'
                  : (warnArmed && protTier
                    ? `CONFIRM (${CORE_TRAIT_TIER_MAP[protTier].label})`
                    : `REROLL`)}</span>
              </button>
              <button type="button" class="dn2-auto-btn ${autoOn ? 'is-running ns-plate-crimson' : (warnArmed ? 'is-warn ns-plate-crimson' : (canRoll ? 'ns-plate-gold' : 'ns-pill-idle'))}" id="btn-ct-auto" ${(!autoOn && !canRoll) ? 'disabled' : ''}>
                <span>${autoOn
                  ? `STOP (#${_ctAutoRolls})`
                  : (warnArmed && protTier ? `AUTO (${CORE_TRAIT_TIER_MAP[protTier].label})` : 'AUTO ROLL')}</span>
              </button>
            </div>
            <div class="dn2-tc-note">
              Lock +150 DIA/slot · Auto stops on filter match · Auto-warns on LR/LR+/GOD.
            </div>
          </div>
        </aside>
      </div>`;

  /* ===================== TAB 2: PROMOTION (REFORGED IMPERIAL ALTAR + 10-NODE RAIL) ===================== */
  } else if (dSub === 'promo') {
    const curRankNum = Math.floor(state.promoRank || 0);
    const nextRankNum = Math.min(10, curRankNum + 1);
    if (!state.promoPreviewRank || state.promoPreviewRank < 1 || state.promoPreviewRank > 10) {
      state.promoPreviewRank = nextRankNum;
    }
    const viewR = getPromoRankInfo(state.promoPreviewRank);
    const curR = getPromoRankInfo(curRankNum);
    const isCleared = curRankNum >= viewR.rank;
    const isNext = curRankNum + 1 === viewR.rank;
    const cpOk = myCp >= viewR.recCp * 0.85;
    const bossSprites = [
      window.__A['boss_overlord.png'],
      window.__A['boss_ch2_titan.png'],
      window.__A['boss_ch3_omega.png']
    ];
    const bossSprite = bossSprites[(viewR.rank - 1) % bossSprites.length];
    const crestImg = window.__A[`rank_crest_${viewR.rank}.png`] || window.__A['ico_trophy.png'];
    const slotsOpen = curR.traitSlots;

    stageContentHtml = `
      <div class="dn2-promo-shell" style="--rk-col:${viewR.color};">
        <div class="dn2-promo-bar">
          <span class="dn2-promo-meta">
            RANK <b>${String(viewR.rank).padStart(2, '0')} / 10</b> · 2-PHASE GAUNTLET · ${PROMO_ELITE_TARGET} ELITES → <b>${viewR.bossName}</b> · ${Math.round(PROMO_TRIAL_DURATION)}S
          </span>
          <span class="dn2-promo-status ${isCleared ? 'is-clear' : (isNext ? 'is-ready' : 'is-lock')}">
            ${isCleared ? 'CONQUERED ✓' : (isNext ? 'TRIAL AVAILABLE' : 'LOCKED TIER')}
          </span>
        </div>

        <div class="dn2-promo-main">
          <section class="dn2-promo-altar" aria-label="Promotion Rank Altar">
            ${cornerSvg}
            <div class="dn2-pa-head">
              <div class="dn2-pa-crest-sock">
                <img class="dn2-pa-crest" src="${crestImg}" alt="${viewR.name}" />
              </div>
              <div class="dn2-pa-id">
                <h2 class="dn2-pa-title" style="color:${viewR.color};">${viewR.name}</h2>
                <div class="dn2-pa-sub">GUARDIAN · <b>${viewR.bossName}</b></div>
              </div>
            </div>

            <div class="dn2-pa-stage">
              <div class="dn2-pa-halo" aria-hidden="true"></div>
              <img class="dn2-pa-boss" src="${bossSprite}" alt="${viewR.bossName}" />
              <div class="dn2-pa-dais" aria-hidden="true"></div>
            </div>
          </section>

          <aside class="dn2-promo-dossier" aria-label="Promotion Bonuses and Action">
            ${cornerSvg}
            <div class="dn2-pd-stats">
              <div class="dn2-pd-row">
                <span class="dn2-pd-k"><img src="${window.__A['stat_atk.png']}" alt="" />GLOBAL ATK</span>
                <span class="dn2-pd-v">×${curR.atkMult.toFixed(2)}<i>→</i><b>×${viewR.atkMult.toFixed(2)}</b></span>
              </div>
              <div class="dn2-pd-row">
                <span class="dn2-pd-k"><img src="${window.__A['stat_hp.png']}" alt="" />GLOBAL HP</span>
                <span class="dn2-pd-v">×${curR.hpMult.toFixed(2)}<i>→</i><b>×${viewR.hpMult.toFixed(2)}</b></span>
              </div>
              <div class="dn2-pd-row">
                <span class="dn2-pd-k"><img src="${window.__A['cur_gold.png']}" alt="" />GOLD BONUS</span>
                <span class="dn2-pd-v">+${Math.round(curR.goldBonus * 100)}%<i>→</i><b>+${Math.round(viewR.goldBonus * 100)}%</b></span>
              </div>
            </div>

            <button type="button" class="dn2-pd-traits" id="btn-oc-open-traits" title="Open Core Traits Reroll">
              <div class="dn2-pd-tr-head">
                <span>CORE TRAIT SLOTS <small>OPEN REROLL →</small></span>
                <b>${slotsOpen}/6${viewR.traitSlots > slotsOpen ? ` (+${viewR.traitSlots - slotsOpen})` : ''}</b>
              </div>
              <div class="dn2-pd-tr-pips">
                ${[1, 2, 3, 4, 5, 6].map(n => {
                  const open = n <= slotsOpen;
                  const nextUnlock = !open && n <= viewR.traitSlots;
                  return `<span class="dn2-tr-pip ${open ? 'open' : (nextUnlock ? 'next' : '')}"></span>`;
                }).join('')}
              </div>
            </button>

            <div class="dn2-pd-meta">
              <span class="dn2-pd-dia">
                <img src="${window.__A['cur_diamond.png']}" alt="DIA" />
                <b>+${viewR.dia.toLocaleString()} DIA</b>
              </span>
              <span class="dn2-pd-cp">REC CP <b class="${cpOk ? 'is-ok' : 'is-warn'}">${fmtNum(viewR.recCp)}</b></span>
            </div>

            ${isCleared ? `
              <button type="button" class="dn2-pd-cta is-cleared ns-pill-idle" disabled>
                <img src="${window.__A['ico_trophy.png']}" alt="" />
                <span>${viewR.name} CONQUERED ✓</span>
              </button>` : (isNext ? `
              <button type="button" class="dn2-pd-cta is-ready ns-plate-crimson" id="btn-start-promo" ${state.activeDungeon ? 'disabled' : ''}>
                <img src="${window.__A['ico_boss_sword.png']}" alt="" />
                <span>CHALLENGE ${viewR.name} · FREE</span>
              </button>` : `
              <button type="button" class="dn2-pd-cta is-locked ns-pill-idle" disabled>
                <img src="${window.__A['ui_v3_lock_seal.png']}" alt="" />
                <span>CLEAR ${getPromoRankInfo(viewR.rank - 1).name} FIRST</span>
              </button>`)}
          </aside>
        </div>

        <nav class="dn2-promo-rail" aria-label="Promotion Rank Timeline">
          <div class="dn2-rail-track">
            <div class="dn2-rail-fill" style="width:${Math.min(100, Math.round((curRankNum / 10) * 100))}%;"></div>
          </div>
          <div class="dn2-rail-nodes">
            ${PROMOTION_RANKS.slice(1).map(r => {
              const cl = curRankNum >= r.rank;
              const sel = viewR.rank === r.rank;
              const isNxt = curRankNum + 1 === r.rank;
              return `
                <button type="button" class="dn2-rnode ${cl ? 'is-cleared' : ''} ${sel ? 'is-selected' : ''} ${isNxt ? 'is-next' : ''}" style="--nc:${r.color};" data-pr-rank="${r.rank}" title="${r.name} · REC ${fmtNum(r.recCp)}">
                  <span class="dn2-rnode-gem"></span>
                  <span class="dn2-rnode-lbl">${r.short}</span>
                </button>`;
            }).join('')}
          </div>
        </nav>
      </div>`;

  /* ===================== TAB 1: TITAN RAID (BOSS SPOTLIGHT SPLIT) ===================== */
  } else {
    const titanMeta = {
      gold_vault: {
        cls: 'gold',
        color: '#ffd95a',
        img: window.__A['titan_gold_body.png'],
        boss: 'AURELIUS · GILDED TITAN',
        shortBoss: 'AURELIUS',
        intel: 'Smash both Gilded Hands for bonus Gold bursts & +5 kills each (60s)'
      },
      boss_tower: {
        cls: 'void',
        color: '#c084fc',
        img: window.__A['titan_void_body.png'],
        boss: 'MALAKOR · VOID MONARCH',
        shortBoss: 'MALAKOR',
        intel: 'Shatter both Void Hands to expose Malakor Core for 2× Crit DMG (60s)'
      },
      survival_trial: {
        cls: 'oni',
        color: '#ff5c7c',
        img: window.__A['titan_oni_body.png'],
        boss: 'KAGUTSUCHI · ONI SHOGUN',
        shortBoss: 'KAGUTSUCHI',
        intel: 'Survive 60s or clear the target kill count to forge guaranteed Gear drops'
      }
    };

    if (!state.selectedDungeonId || !DUNGEON_MODES.some(m => m.id === state.selectedDungeonId)) {
      state.selectedDungeonId = DUNGEON_MODES[0].id;
    }
    const activeMode = DUNGEON_MODES.find(m => m.id === state.selectedDungeonId) || DUNGEON_MODES[0];
    const activeProg = state.dungeons[activeMode.id];
    const activeTv = titanMeta[activeMode.id] || titanMeta.gold_vault;
    const activeUnlocked = isDungeonUnlocked(activeMode.id);
    const activeReqLbl = stageNumToLabel(getDungeonUnlockStage(activeMode.id));
    const maxSelTier = activeProg.clearedTier + 1;
    const selTier = Math.min(maxSelTier, Math.max(1, activeProg.selectedTier));
    activeProg.selectedTier = selTier;

    const rw = activeMode.rewardFn(selTier);
    const recCp = getDungeonRecCp(activeMode.id, selTier);
    const cpOk = myCp >= recCp * 0.85;
    const canSweep = activeUnlocked && activeProg.tickets > 0 && selTier <= activeProg.clearedTier;
    const canEnter = activeUnlocked && activeProg.tickets > 0 && !state.activeDungeon;
    const estShards = getDungeonRaidShards(activeMode.id, selTier);
    const gearTiers = rw.gear ? getSurvivalGearTiers(selTier) : [];
    const topGearTier = gearTiers.length ? gearTiers[gearTiers.length - 1] : null;
    const gearRangeTxt = gearTiers.length
      ? `${gearTiers[0].replace('_plus', '+').toUpperCase()}–${topGearTier.replace('_plus', '+').toUpperCase()}`
      : '';

    stageContentHtml = `
      <div class="dn2-raid-grid">
        <nav class="dn2-raid-rail" aria-label="Select Titan Raid">
          ${DUNGEON_MODES.map(m => {
            const p = state.dungeons[m.id];
            const tv = titanMeta[m.id] || titanMeta.gold_vault;
            const unl = isDungeonUnlocked(m.id);
            const reqL = stageNumToLabel(getDungeonUnlockStage(m.id));
            const isSel = m.id === activeMode.id;
            return `
              <button type="button" class="dn2-raid-card ${isSel ? 'is-active' : ''} ${!unl ? 'is-locked' : ''}" data-dn2-mode="${m.id}" style="--tc:${tv.color};">
                <div class="dn2-rc-sock">
                  <div class="dn2-rc-win">
                    <img class="dn2-rc-art" src="${tv.img}" alt="${tv.shortBoss}" />
                    ${!unl ? `<img class="dn2-rc-lock" src="${window.__A['ui_v3_lock_seal.png']}" alt="Locked" />` : ''}
                  </div>
                  <img class="dn2-rc-frame" src="${isSel ? window.__A['ui_v3_frame_active_hole.png'] : window.__A['ui_v3_frame_idle_hole.png']}" alt="" aria-hidden="true" />
                </div>
                <div class="dn2-rc-meta">
                  <div class="dn2-rc-title">${m.name}</div>
                  <div class="dn2-rc-boss">${tv.shortBoss}</div>
                  <div class="dn2-rc-foot">
                    <span class="dn2-rc-tkt"><img src="${window.__A['ico_ticket.png']}" alt="" />${p.tickets}/10</span>
                    <span class="dn2-rc-tier ${!unl ? 'is-lock' : ''}">${unl ? `T${p.selectedTier}${p.clearedTier > 0 ? ` · ✓${p.clearedTier}` : ''}` : reqL}</span>
                  </div>
                </div>
              </button>`;
          }).join('')}
          <div class="dn2-rail-tip">
            <img src="${window.__A['ico_ticket.png']}" alt="" aria-hidden="true" />
            <span>Clear Stage Boss for <b>+1 Ticket</b> to all raids.</span>
          </div>
        </nav>

        <section class="dn2-raid-stage theme-${activeTv.cls} ${!activeUnlocked ? 'is-locked' : ''}" style="--tc:${activeTv.color};" aria-label="${activeMode.name} Spotlight">
          ${cornerSvg}
          <div class="dn2-stage-head">
            <div class="dn2-sh-id">
              <h2 class="dn2-sh-title">${activeMode.name}</h2>
              <div class="dn2-sh-boss">${activeTv.boss}</div>
            </div>
            <div class="dn2-tier-stepper" role="group" aria-label="Select Raid Tier">
              <button type="button" class="dn2-step-btn" id="btn-dn2-tier-prev" ${!activeUnlocked || selTier <= 1 ? 'disabled' : ''} aria-label="Previous Tier">◀</button>
              <div class="dn2-step-val">
                <b>TIER ${selTier}</b>
                <small class="${selTier <= activeProg.clearedTier ? 'is-clr' : 'is-new'}">${selTier <= activeProg.clearedTier ? 'CLEARED ✓' : 'NEW'}</small>
              </div>
              <button type="button" class="dn2-step-btn" id="btn-dn2-tier-next" ${!activeUnlocked || selTier >= maxSelTier ? 'disabled' : ''} aria-label="Next Tier">▶</button>
            </div>
          </div>

          <div class="dn2-titan-viewport">
            <div class="dn2-titan-halo" aria-hidden="true"></div>
            <img class="dn2-titan-art" src="${activeTv.img}" alt="${activeTv.boss}" />
            <div class="dn2-titan-dais" aria-hidden="true"></div>
            <div class="dn2-titan-intel">${activeTv.intel}</div>
            ${!activeUnlocked ? `
              <div class="dn2-lock-veil">
                <img class="dn2-lock-seal" src="${window.__A['ui_v3_lock_seal.png']}" alt="Locked" />
                <b>${t('locked')}</b>
                <span>${t('reach')} ${activeReqLbl}</span>
              </div>` : ''}
          </div>

          <div class="dn2-stage-foot">
            <div class="dn2-intel-row">
              <div class="dn2-cp-block">
                <span class="dn2-ib-lbl">RECOMMENDED CP</span>
                <div class="dn2-cp-vals">
                  <b class="${cpOk ? 'is-ok' : 'is-warn'}">${fmtNum(recCp)}</b>
                  <span class="dn2-cp-tag ${cpOk ? 'is-ok' : 'is-warn'}">${cpOk ? 'READY' : 'LOW CP'}</span>
                </div>
              </div>

              <div class="dn2-loot-block">
                <span class="dn2-ib-lbl">CLEAR REWARDS</span>
                <div class="dn2-loot-pills">
                  ${rw.gold > 0 ? `<span class="dn2-loot-pill is-gold"><img src="${window.__A['cur_gold.png']}" alt="" /><b>+${fmtNum(rw.gold)} G</b></span>` : ''}
                  ${rw.dia > 0 ? `<span class="dn2-loot-pill is-dia"><img src="${window.__A['cur_diamond.png']}" alt="" /><b>+${fmtNum(rw.dia)} DIA</b></span>` : ''}
                  <span class="dn2-loot-pill is-shard" title="Awarded on live raid clear"><img src="${window.__A['ico_oni_core.png']}" alt="" /><b>+${fmtNum(estShards)} SHARD</b></span>
                  ${rw.gear ? `<span class="dn2-loot-pill is-gear"><b>${rw.gearCount || 1}× GEAR ${gearRangeTxt}</b></span>` : ''}
                </div>
              </div>
            </div>

            <div class="dn2-cta-row">
              <button type="button" class="dn2-act-btn is-sweep ${canSweep ? 'ns-plate-gold' : 'ns-pill-idle'}" id="btn-dn2-sweep" ${!canSweep ? 'disabled' : ''}>
                <img src="${window.__A['ico_sweep.png']}" alt="" aria-hidden="true" />
                <span>${selTier <= activeProg.clearedTier ? `SWEEP T${selTier}` : 'CLEAR TO SWEEP'}</span>
              </button>
              <button type="button" class="dn2-act-btn is-enter ${canEnter ? 'ns-plate-crimson' : 'ns-pill-idle'}" id="btn-dn2-enter" ${!canEnter ? 'disabled' : ''}>
                <img src="${window.__A['ico_boss_sword.png']}" alt="" aria-hidden="true" />
                <span>${!activeUnlocked ? `LOCKED · ${activeReqLbl}` : (activeProg.tickets <= 0 ? 'NO TICKETS' : `ENTER RAID · 1 TKT`)}</span>
              </button>
            </div>
          </div>
        </section>
      </div>`;
  }

  modalBody.innerHTML = `
    <div class="dn2-wrap">
      <img class="dn2-bg-img" src="${dSub === 'xmas' ? window.__A['xmas_sky_bg.png'] : window.__A['raid_sky_bg.png']}" alt="" aria-hidden="true" />
      <div class="dn2-bg-scrim"></div>
      ${topbarHtml}
      <div class="dn2-body">
        ${stageContentHtml}
      </div>
    </div>`;

  // Shared topbar tab bindings
  modalBody.querySelectorAll('[data-dng-sub]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (typeof stopCoreTraitAuto === 'function') stopCoreTraitAuto('', false);
      _ctWarnArmUntil = 0;
      const nextSub = btn.dataset.dngSub;
      if (state.dungeonSubTab === nextSub) return;
      state.dungeonSubTab = nextSub;
      playSfx('coin');
      renderModalContent('dungeon');
    });
  });

  if (dSub === 'world_boss') {
    const wbEnter = document.getElementById('btn-wb-enter');
    if (wbEnter) {
      wbEnter.addEventListener('click', () => startWorldBossRun(false));
    }
    const wbPrac = document.getElementById('btn-wb-practice');
    if (wbPrac) {
      wbPrac.addEventListener('click', () => startWorldBossRun(true));
    }
    modalBody.querySelectorAll('[data-wb-claim]').forEach(btn => {
      btn.addEventListener('click', () => claimWorldBossGradeReward(btn.dataset.wbClaim));
    });
    return;
  }

  if (dSub === 'xmas') {
    const xPrev = document.getElementById('btn-xmas-prev');
    const xNext = document.getElementById('btn-xmas-next');
    const xEnter = document.getElementById('btn-xmas-enter');
    if (xPrev) {
      xPrev.addEventListener('click', () => {
        if (state.xmasTower && state.xmasTower.selectedFloor > 1) {
          state.xmasTower.selectedFloor--;
          playSfx('coin');
          renderModalContent('dungeon');
        }
      });
    }
    if (xNext) {
      xNext.addEventListener('click', () => {
        const maxClimb = state.xmasTower
          ? Math.max(1, Math.min((state.xmasTower.bestFloor || 0) + 1, Math.floor(state.xmasTower.climbFloor || 1)))
          : 1;
        if (state.xmasTower && state.xmasTower.selectedFloor < maxClimb) {
          state.xmasTower.selectedFloor++;
          playSfx('coin');
          renderModalContent('dungeon');
        }
      });
    }
    if (xEnter) {
      xEnter.addEventListener('click', () => startXmasTowerRun(state.xmasTower ? state.xmasTower.selectedFloor : 1));
    }
    const xBannerBtn = document.getElementById('btn-xmas-open-banner');
    if (xBannerBtn) {
      xBannerBtn.addEventListener('click', () => {
        state.shopSubTab = 'xmas_banner';
        playSfx('coin');
        openModal('shop');
      });
    }
    return;
  }

  if (dSub === 'traits') {
    _ctLastRolledIndices = [];
    modalBody.querySelectorAll('[data-ct-lock]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (typeof stopCoreTraitAuto === 'function') stopCoreTraitAuto('', false);
        const idx = Number(btn.dataset.ctLock);
        const arr = ensureCoreTraits();
        if (arr[idx] && arr[idx].stat) {
          arr[idx].locked = !arr[idx].locked;
          _ctWarnArmUntil = 0;
          playSfx('coin');
          saveGameState();
          renderModalContent('dungeon');
        }
      });
    });
    modalBody.querySelectorAll('[data-ct-ftier]').forEach(btn => {
      btn.addEventListener('click', () => {
        const f = ensureCoreTraitFilter();
        const nextT = btn.dataset.ctFtier;
        if (!nextT || f.minTier === nextT) return;
        f.minTier = nextT;
        playSfx('coin');
        renderModalContent('dungeon');
      });
    });
    modalBody.querySelectorAll('[data-ct-fstat]').forEach(btn => {
      btn.addEventListener('click', () => {
        const f = ensureCoreTraitFilter();
        const nextS = btn.dataset.ctFstat;
        if (!nextS || f.stat === nextS) return;
        f.stat = nextS;
        playSfx('coin');
        renderModalContent('dungeon');
      });
    });
    const rrBtn = document.getElementById('btn-ct-reroll');
    if (rrBtn) rrBtn.addEventListener('click', () => rerollCoreTraits());
    const autoBtn = document.getElementById('btn-ct-auto');
    if (autoBtn) autoBtn.addEventListener('click', () => toggleCoreTraitAuto());
    return;
  }

  if (dSub === 'promo') {
    modalBody.querySelectorAll('[data-pr-rank]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.promoPreviewRank = Number(btn.dataset.prRank);
        playSfx('coin');
        renderModalContent('dungeon');
      });
    });
    const startBtn = document.getElementById('btn-start-promo');
    if (startBtn) startBtn.addEventListener('click', () => startPromotionTrial());
    const openCtBtn = document.getElementById('btn-oc-open-traits');
    if (openCtBtn) openCtBtn.addEventListener('click', () => { state.dungeonSubTab = 'traits'; renderModalContent('dungeon'); });
    return;
  }

  // Tab 1: Titan Raid event bindings
  modalBody.querySelectorAll('[data-dn2-mode]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.dn2Mode;
      if (!id || state.selectedDungeonId === id) return;
      state.selectedDungeonId = id;
      playSfx('coin');
      renderModalContent('dungeon');
    });
  });

  const activeId = state.selectedDungeonId || DUNGEON_MODES[0].id;
  const prevBtn = document.getElementById('btn-dn2-tier-prev');
  const nextBtn = document.getElementById('btn-dn2-tier-next');
  const enterBtn = document.getElementById('btn-dn2-enter');
  const sweepBtn = document.getElementById('btn-dn2-sweep');

  if (prevBtn) {
    prevBtn.addEventListener('click', () => {
      const p = state.dungeons[activeId];
      if (p && p.selectedTier > 1) { p.selectedTier--; playSfx('coin'); renderModalContent('dungeon'); }
    });
  }
  if (nextBtn) {
    nextBtn.addEventListener('click', () => {
      const p = state.dungeons[activeId];
      if (p && p.selectedTier < p.clearedTier + 1) { p.selectedTier++; playSfx('coin'); renderModalContent('dungeon'); }
    });
  }
  if (enterBtn) {
    enterBtn.addEventListener('click', () => startDungeonRun(activeId));
  }
  if (sweepBtn) {
    sweepBtn.addEventListener('click', () => {
      const p = state.dungeons[activeId];
      const m = DUNGEON_MODES.find(x => x.id === activeId);
      if (!p || !m || p.tickets <= 0 || p.selectedTier > p.clearedTier) return;
      grantDungeonRewards(m, p.selectedTier, true, () => {
        p.tickets = Math.max(0, p.tickets - 1);
        recordActivity('dungeons', 1);
        addQuestProgress('dungeon', 1);
        renderModalContent('dungeon');
      });
    });
  }
}
