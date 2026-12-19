// Modal renderer for "hero" tab.
'use strict';

let _hsRibbonScrollLeft = 0;
let _hsRibbonLastFilter = null;
let _hsRibbonRevealSelected = true;

function syncHeroShrineLvUpDom(selIdx) {
  const selProg = ensureHeroRecord(selIdx);
  const lvCost = heroLvCost(selProg.lv);
  const canLv = state.gold >= lvCost;
  const hb = getHeroSquadBonuses();
  const selStatProf = getHeroStatProfile(selIdx);
  const activeBonusAtk = Math.round(selStatProf.atkPct * 100);
  const activeBonusHp  = Math.round(selStatProf.hpPct * 100);

  const goldEl = document.getElementById('hs-gold-val');
  if (goldEl) goldEl.textContent = fmtNum(state.gold);
  const lvEl = document.getElementById('hs-hero-lv-val');
  if (lvEl) lvEl.textContent = `LV.${selProg.lv}`;
  const atkEl = document.getElementById('hs-stat-atk');
  if (atkEl) atkEl.textContent = `+${activeBonusAtk}%`;
  const hpEl = document.getElementById('hs-stat-hp');
  if (hpEl) hpEl.textContent = `+${activeBonusHp}%`;
  const sqAtkEl = document.getElementById('hs-stat-sqatk');
  if (sqAtkEl) sqAtkEl.textContent = `+${Math.round(hb.gAtkPct * 100)}%`;
  const stat4El = document.getElementById('hs-stat-4th');
  if (stat4El) {
    stat4El.textContent = selStatProf.baseCrit > 0
      ? `+${Math.round(selStatProf.baseCrit * 100)}/+${Math.round(selStatProf.baseSpd * 100)}%`
      : `+${Math.round(hb.gCritDmg * 100)}%`;
  }
  const lvBtn = document.getElementById('btn-hero-lvup');
  if (lvBtn) {
    lvBtn.disabled = !canLv;
    lvBtn.classList.toggle('has-cost-short', !canLv);
  }
  const lvSub = document.getElementById('hs-lvup-sub');
  if (lvSub) {
    lvSub.innerHTML = `LV.${selProg.lv + 1} · <span class="${!canLv ? 'cost-short' : ''}">${fmtNum(lvCost)}G</span>`;
  }
}

function renderHeroModal(stats, tab) {
  const hSub = state.heroSubTab === 'relics' ? 'relics' : (state.heroSubTab === 'codex' ? 'codex' : 'shrine');
  if (hSub === 'codex') {
    const cx = getHeroCodexBonuses();
    const syn = getActiveSquadSynergy();
    sanitizePartySlots();
    const tierColorMap = Object.assign(
      Object.fromEntries((typeof HERO_BANNER_TIERS !== 'undefined' ? HERO_BANNER_TIERS : []).map(t => [t.key, t.color])),
      { xmas: '#38f2c8' }
    );
    const login7dDays = (state.login7d && state.login7d.claimedDays) || 0;

    // Resolve active faction tab & inspected hero cleanly
    const validFacIds = HERO_FACTIONS.map(f => f.id);
    if (!state.codexFactionId || !validFacIds.includes(state.codexFactionId)) {
      const curHero = HERO_ROSTER[state.selectedHeroModalIdx] || HERO_ROSTER[0];
      state.codexFactionId = (curHero && validFacIds.includes(curHero.faction)) ? curHero.faction : HERO_FACTIONS[0].id;
    }
    const activeFac = HERO_FACTIONS.find(f => f.id === state.codexFactionId) || HERO_FACTIONS[0];
    const activeMembers = HERO_ROSTER.map((h, i) => ({ h, i })).filter(x => x.h.faction === activeFac.id);
    const activeOwned = cx.factionCounts[activeFac.id] || 0;

    if (typeof state.codexSelectedHeroIdx !== 'number' || !activeMembers.some(m => m.i === state.codexSelectedHeroIdx)) {
      const firstOwned = activeMembers.find(m => isHeroUnlocked(m.i));
      state.codexSelectedHeroIdx = (firstOwned || activeMembers[0] || { i: 0 }).i;
    }

    const insIdx = state.codexSelectedHeroIdx;
    const insHero = HERO_ROSTER[insIdx] || HERO_ROSTER[0];
    const insUnlocked = isHeroUnlocked(insIdx);
    const insRec = ensureHeroRecord(insIdx);
    const insSlot = getPartySlotOf(insIdx);
    const insTierCol = tierColorMap[insHero.tier || 'ssr'] || '#ffd95a';
    const insTierBase = (typeof CODEX_TIER_BASE !== 'undefined' && CODEX_TIER_BASE[insHero.tier]) || 0.05;
    const insStarScale = 1 + (Math.max(1, insRec.stars || 1) - 1) * 0.25;
    const insAtkContrib = Math.round(insTierBase * insStarScale * 100);
    const insHpContrib = Math.round(insTierBase * 0.85 * insStarScale * 100);
    const insPassives = insHero.passives || (typeof HERO_PASSIVES !== 'undefined' && HERO_PASSIVES[insIdx]) || [];
    const insUnlock = insHero.unlock || { type: 'starter' };

    const pctTotal = Math.round((cx.unlockedCount / Math.max(1, cx.totalCount)) * 100);
    const facPct = Math.round((activeOwned / Math.max(1, activeMembers.length)) * 100);

    const facSigilSvg = (facId) => {
      if (facId === 'vanguard') {
        return '<svg class="cx-fac-sigil" viewBox="0 0 16 16" aria-hidden="true"><polygon points="8,1 14,8 8,15 2,8" fill="none" stroke="currentColor" stroke-width="1.5"/><polygon points="8,4.2 10.8,8 8,11.8 5.2,8" fill="currentColor"/></svg>';
      }
      if (facId === 'shrine') {
        return '<svg class="cx-fac-sigil" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4.5h12M3.5 7.5h9M5.2 4.5v9M10.8 4.5v9" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square"/></svg>';
      }
      return '<svg class="cx-fac-sigil" viewBox="0 0 16 16" aria-hidden="true"><polygon points="8,1.2 9.8,6.2 14.8,8 9.8,9.8 8,14.8 6.2,9.8 1.2,8 6.2,6.2" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="8" cy="8" r="1.8" fill="currentColor"/></svg>';
    };

    const lockIconSvg = '<svg class="cx-lock-ico" viewBox="0 0 14 14" aria-hidden="true"><path d="M4.2 6V4.6a2.8 2.8 0 0 1 5.6 0V6" fill="none" stroke="currentColor" stroke-width="1.4"/><rect x="3" y="6" width="8" height="6" rx="1" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>';

    // Fixed-size razor-sharp vector filigree ornaments (zero raster 9-slice stretching)
    const monolithCornersSvg = `
      <svg class="cx-orn cx-orn-tl" viewBox="0 0 18 18" aria-hidden="true"><path d="M1,16 L1,5 L5,1 L16,1" fill="none" stroke="#f5d988" stroke-width="1.8"/><path d="M4,12 L4,6.5 L6.5,4 L12,4" fill="none" stroke="#c8963e" stroke-width="0.9"/><polygon points="6.5,6.5 8.8,4.2 11.1,6.5 8.8,8.8" fill="var(--tier-col, #5df2ff)" stroke="#fff4cc" stroke-width="0.6"/></svg>
      <svg class="cx-orn cx-orn-tr" viewBox="0 0 18 18" aria-hidden="true"><path d="M17,16 L17,5 L13,1 L2,1" fill="none" stroke="#f5d988" stroke-width="1.8"/><path d="M14,12 L14,6.5 L11.5,4 L6,4" fill="none" stroke="#c8963e" stroke-width="0.9"/><polygon points="11.5,6.5 9.2,4.2 6.9,6.5 9.2,8.8" fill="var(--tier-col, #5df2ff)" stroke="#fff4cc" stroke-width="0.6"/></svg>
      <svg class="cx-orn cx-orn-bl" viewBox="0 0 18 18" aria-hidden="true"><path d="M1,2 L1,13 L5,17 L16,17" fill="none" stroke="#d4a446" stroke-width="1.7"/><polygon points="5.5,12.5 7.5,10.5 9.5,12.5 7.5,14.5" fill="#d4a446"/></svg>
      <svg class="cx-orn cx-orn-br" viewBox="0 0 18 18" aria-hidden="true"><path d="M17,2 L17,13 L13,17 L2,17" fill="none" stroke="#d4a446" stroke-width="1.7"/><polygon points="12.5,12.5 10.5,10.5 8.5,12.5 10.5,14.5" fill="#d4a446"/></svg>
      <svg class="cx-orn cx-orn-crest" viewBox="0 0 64 12" aria-hidden="true"><path d="M2,10 L16,10 L23,3.5 L41,3.5 L48,10 L62,10" fill="#121014" stroke="#f3ce6f" stroke-width="1.4"/><polygon points="32,1 36,5.5 32,10 28,5.5" fill="var(--tier-col, #ffd95a)" stroke="#fff4c8" stroke-width="0.9"/></svg>
    `;

    const cardCornersSvg = `
      <svg class="cx-co cx-co-tl" viewBox="0 0 12 12" aria-hidden="true"><path d="M1,10.5 L1,3.5 L3.5,1 L10.5,1" fill="none" stroke="currentColor" stroke-width="1.5"/><rect x="3" y="3" width="2" height="2" fill="currentColor"/></svg>
      <svg class="cx-co cx-co-tr" viewBox="0 0 12 12" aria-hidden="true"><path d="M11,10.5 L11,3.5 L8.5,1 L1.5,1" fill="none" stroke="currentColor" stroke-width="1.5"/><rect x="7" y="3" width="2" height="2" fill="currentColor"/></svg>
      <svg class="cx-co cx-co-bl" viewBox="0 0 12 12" aria-hidden="true"><path d="M1,1.5 L1,8.5 L3.5,11 L10.5,11" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>
      <svg class="cx-co cx-co-br" viewBox="0 0 12 12" aria-hidden="true"><path d="M11,1.5 L11,8.5 L8.5,11 L1.5,11" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>
    `;

    const isSynActive = syn.name && syn.name !== 'SOLO';
    const synTierPips = syn.name && syn.name.includes('TRINITY') ? 3
      : (syn.name && syn.name.includes('PRISM') ? 3
        : (syn.name && syn.name.includes('RESONANCE') ? 2 : 0));
    const synMedallionSvg = `
      <svg class="cx-syn-emblem" viewBox="0 0 28 28" aria-hidden="true">
        <defs>
          <linearGradient id="cxSynGold" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#fff4c4"/>
            <stop offset="48%" stop-color="#e5b852"/>
            <stop offset="100%" stop-color="#8f6318"/>
          </linearGradient>
        </defs>
        <polygon points="14,1.5 26.5,14 14,26.5 1.5,14" fill="#0d0e19" stroke="url(#cxSynGold)" stroke-width="1.6"/>
        <polygon points="14,4.8 23.2,14 14,23.2 4.8,14" fill="color-mix(in srgb, var(--syn-col, #9aa7c7) 24%, #111324)" stroke="color-mix(in srgb, var(--syn-col, #9aa7c7) 68%, #fff4c4)" stroke-width="0.9"/>
        <polygon points="14,8.2 19.8,14 14,19.8 8.2,14" fill="var(--syn-col, #9aa7c7)" opacity="${isSynActive ? '0.95' : '0.45'}"/>
        <polygon points="14,8.2 17.5,14 14,14" fill="#ffffff" opacity="${isSynActive ? '0.52' : '0.2'}"/>
      </svg>`;
    const ctaRivetsSvg = '<span class="cx-cta-rivet tl" aria-hidden="true"></span><span class="cx-cta-rivet tr" aria-hidden="true"></span><span class="cx-cta-rivet bl" aria-hidden="true"></span><span class="cx-cta-rivet br" aria-hidden="true"></span>';

    const getCardSourceTag = (h, idx, unl, rec) => {
      if (unl) {
        const sl = getPartySlotOf(idx);
        if (idx === activeHeroIdx) return { text: 'ACTIVE', cls: 'active' };
        if (sl >= 0) return { text: `SLOT ${sl + 1}`, cls: 'squad' };
        return { text: `LV.${rec.lv}`, cls: 'owned' };
      }
      const u = h.unlock || { type: 'starter' };
      if (u.type === 'stage') return { text: u.label || `STG ${u.stageReq || 1}`, cls: 'locked' };
      if (u.type === 'event7d') return { text: '7D EVENT', cls: 'locked' };
      if (u.type === 'xmas_banner') return { text: 'XMAS 2026', cls: 'locked' };
      if (u.type === 'banner') return { text: 'SUMMON', cls: 'locked' };
      return { text: 'LOCKED', cls: 'locked' };
    };

    const getInspectorSourceInfo = (h, unl, rec) => {
      const u = h.unlock || { type: 'starter' };
      if (unl) {
        const sl = getPartySlotOf(insIdx);
        const deployTxt = insIdx === activeHeroIdx ? `ACTIVE LEADER (SLOT ${sl + 1})` : (sl >= 0 ? `DEPLOYED IN SLOT ${sl + 1}` : 'IN RESERVE ROSTER');
        return { title: 'RECRUITED', detail: `${deployTxt} · LV.${rec.lv} · ${renderStarsStr(rec.stars)}`, tone: 'owned' };
      }
      if (u.type === 'stage') {
        return { title: `STORY · ${u.label || 'STAGE'}`, detail: `Clear ${u.label || ('Stage ' + (u.stageReq || 1))} to unlock automatically.`, tone: 'story' };
      }
      if (u.type === 'event7d') {
        return { title: `7D EVENT · ${login7dDays}/7`, detail: 'Claim Day 7 reward in the 7-Day Login Event.', tone: 'event' };
      }
      if (u.type === 'xmas_banner') {
        return { title: 'XMAS 2026 BANNER', detail: 'Recruit from the Christmas 2026 Limited Banner using X-Mas Cookies (farmed in Christmas Infinite Tower).', tone: 'event' };
      }
      if (u.type === 'banner') {
        return { title: 'HERO SUMMON', detail: 'Recruit directly from Hero Summon Banner (No Stage Lock).', tone: 'banner' };
      }
      return { title: 'LOCKED', detail: 'Recruit this hero to activate Codex bonus.', tone: 'locked' };
    };

    const insSource = getInspectorSourceInfo(insHero, insUnlocked, insRec);
    const insStatusBadge = insUnlocked
      ? (insIdx === activeHeroIdx ? `ACTIVE · S${insSlot + 1}` : (insSlot >= 0 ? `SQUAD S${insSlot + 1}` : `LV.${insRec.lv} · ${insRec.stars}★`))
      : 'LOCKED';

    const globalStatPods = [
      { label: 'ATK',      val: Math.round(cx.atkPct * 100) },
      { label: 'HP',       val: Math.round(cx.hpPct * 100) },
      { label: 'CRIT DMG', val: Math.round(cx.critDmg * 100) },
      { label: 'BOSS DMG', val: Math.round(cx.bossDmg * 100) },
      { label: 'GOLD',     val: Math.round(cx.goldPct * 100) },
      { label: 'HASTE',    val: Math.round(cx.haste * 100) }
    ];

    modalBody.innerHTML = `
      <div class="hs-root cx-root">
        <img class="hs-bg-img" src="${window.__A['hero_shrine_bg.png']}" alt="" />
        <div class="hs-bg-scrim"></div>
        <div class="cx-wrap">
          <div class="cx-header">
            <div class="hs-subtabs">
              <button type="button" class="hs-subtab-btn ns-pill-idle" data-hero-sub="shrine"><span>HERO SHRINE</span></button>
              <button type="button" class="hs-subtab-btn active ns-pill-active" data-hero-sub="codex"><span>CODEX ${cx.unlockedCount}/${cx.totalCount}</span></button>
              <button type="button" class="hs-subtab-btn ns-pill-idle" data-hero-sub="relics"><span>RELIC VAULT</span></button>
            </div>
            <div class="cx-syn-pill ${isSynActive ? 'is-active' : 'is-solo'}" style="--syn-col:${syn.color};" title="${syn.desc || ''}">
              ${synMedallionSvg}
              <div class="cx-syn-body">
                <div class="cx-syn-row">
                  <span class="cx-syn-lbl">SQUAD SYNERGY</span>
                  <span class="cx-syn-sep" aria-hidden="true"></span>
                  <b class="cx-syn-val">${syn.name}</b>
                  <span class="cx-syn-pips" aria-hidden="true">
                    ${[0, 1, 2].map(p => `<i class="${p < synTierPips ? 'lit' : ''}"></i>`).join('')}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <section class="cx-summary-bar" aria-label="Global Codex Bonuses">
            <div class="cx-progress-box">
              <div class="cx-prog-top">
                <span class="cx-prog-lbl">ARCHIVE PROGRESS</span>
                <span class="cx-prog-num"><b>${cx.unlockedCount}</b>/${cx.totalCount} <small>(${pctTotal}%)</small></span>
              </div>
              <div class="cx-prog-track" role="progressbar" aria-valuenow="${cx.unlockedCount}" aria-valuemin="0" aria-valuemax="${cx.totalCount}">
                <div class="cx-prog-fill" style="width:${pctTotal}%;"></div>
              </div>
            </div>
            <div class="cx-stat-pods">
              ${globalStatPods.map(st => `
                <div class="cx-stat-pod ${st.val > 0 ? 'is-active' : 'is-zero'}">
                  <span class="cx-pod-lbl">${st.label}</span>
                  <strong class="cx-pod-val">+${st.val}%</strong>
                </div>
              `).join('')}
            </div>
          </section>

          <div class="cx-grimoire" style="--fac-col:${activeFac.color};">
            <div class="cx-master">
              <div class="cx-fac-tabs" role="tablist" aria-label="Hero Factions">
                ${HERO_FACTIONS.map(fac => {
                  const cnt = cx.factionCounts[fac.id] || 0;
                  const total = HERO_ROSTER.filter(h => h.faction === fac.id).length;
                  const isAct = fac.id === activeFac.id;
                  const msLit = (fac.milestones || []).filter(ms => cnt >= ms.count).length;
                  return `
                    <button
                      type="button"
                      role="tab"
                      id="cx-tab-${fac.id}"
                      class="cx-fac-tab ${isAct ? 'active' : ''}"
                      aria-selected="${isAct ? 'true' : 'false'}"
                      tabindex="${isAct ? '0' : '-1'}"
                      data-codex-fac="${fac.id}"
                      style="--tab-col:${fac.color};"
                    >
                      ${facSigilSvg(fac.id)}
                      <span class="cx-ft-name">${fac.name}</span>
                      <span class="cx-ft-cnt">${cnt}/${total}</span>
                      <span class="cx-ft-dots" aria-hidden="true">
                        ${(fac.milestones || []).map((_, mi) => `<i class="${mi < msLit ? 'lit' : ''}"></i>`).join('')}
                      </span>
                    </button>
                  `;
                }).join('')}
              </div>

              <div class="cx-master-body" role="tabpanel" aria-labelledby="cx-tab-${activeFac.id}">
                <div class="cx-bond-strip">
                  <div class="cx-bond-head">
                    <div class="cx-bond-title-row">
                      ${facSigilSvg(activeFac.id)}
                      <span class="cx-bond-name">${activeFac.name} BOND</span>
                    </div>
                    <span class="cx-bond-count"><b>${activeOwned}</b>/${activeMembers.length} OWNED</span>
                  </div>
                  <div class="cx-bond-track">
                    <div class="cx-bond-fill" style="width:${facPct}%;"></div>
                    ${(activeFac.milestones || []).map(ms => {
                      const pos = Math.round((ms.count / Math.max(1, activeMembers.length)) * 100);
                      return `<span class="cx-bond-notch ${activeOwned >= ms.count ? 'lit' : ''}" style="left:${pos}%;" title="${ms.count} Heroes"></span>`;
                    }).join('')}
                  </div>
                  <div class="cx-ms-grid">
                    ${(activeFac.milestones || []).map(ms => {
                      const activeMs = activeOwned >= ms.count;
                      const need = Math.max(0, ms.count - activeOwned);
                      return `
                        <div class="cx-ms-card ${activeMs ? 'active' : ''}">
                          <div class="cx-ms-top">
                            <span class="cx-ms-req">${ms.count}★ SET</span>
                            <span class="cx-ms-state">${activeMs ? '✓ ACTIVE' : `NEED ${need}`}</span>
                          </div>
                          <div class="cx-ms-desc">${ms.label}</div>
                        </div>
                      `;
                    }).join('')}
                  </div>
                </div>

                <div class="cx-card-grid" role="listbox" aria-label="${activeFac.name} Heroes">
                  ${activeMembers.map(({ h, i }) => {
                    const unl = isHeroUnlocked(i);
                    const rec = ensureHeroRecord(i);
                    const isSel = i === insIdx;
                    const tCol = tierColorMap[h.tier || 'ssr'] || '#ffd95a';
                    const srcTag = getCardSourceTag(h, i, unl, rec);
                    const tierSvg = typeof renderTierBadgeHtml === 'function'
                      ? renderTierBadgeHtml(h.tier || 'ssr', 'xs', 'cx-card-tier')
                      : `<span class="cx-tier-fallback">${(h.tier || 'ssr').toUpperCase()}</span>`;
                    return `
                      <button
                        type="button"
                        class="cx-hero-card ${unl ? 'owned' : 'locked'} ${isSel ? 'selected' : ''}"
                        data-codex-select="${i}"
                        aria-pressed="${isSel ? 'true' : 'false'}"
                        style="--tier-col:${tCol};"
                        title="${h.name} (${(h.tier || 'ssr').toUpperCase()}) — ${isSel ? 'Click again to open in Hero Shrine' : 'Inspect details'}"
                      >
                        ${cardCornersSvg}
                        <div class="cx-card-top">
                          ${tierSvg}
                          ${unl
                            ? `<span class="cx-card-stars">${rec.stars}★</span>`
                            : `<span class="cx-card-lock">${lockIconSvg}</span>`}
                        </div>
                        <div class="cx-card-port">
                          <img src="${h.portrait}" alt="${h.name}" style="${h.tintFilter ? `filter:${h.tintFilter};` : ''}" />
                          <div class="cx-port-fade"></div>
                          ${isSel ? '<span class="cx-sel-cue">SHRINE ↗</span>' : ''}
                        </div>
                        <div class="cx-card-foot">
                          <span class="cx-card-name">${h.shortName || h.name}</span>
                          <span class="cx-card-tag ${srcTag.cls}">${srcTag.text}</span>
                        </div>
                      </button>
                    `;
                  }).join('')}
                </div>
              </div>
            </div>

            <aside class="cx-inspector ${insUnlocked ? 'owned' : 'locked'}" style="--tier-col:${insTierCol};" aria-label="Hero Inspector">
              ${monolithCornersSvg}
              <div class="cx-ins-scroll">
              <div class="cx-ins-head">
                <div class="cx-ins-port">
                  <img src="${insHero.portrait}" alt="${insHero.name}" style="${insHero.tintFilter ? `filter:${insHero.tintFilter};` : ''}" />
                  <div class="cx-ins-tier">
                    ${typeof renderTierBadgeHtml === 'function'
                      ? renderTierBadgeHtml(insHero.tier || 'ssr', 'xs')
                      : (insHero.tier || 'ssr').toUpperCase()}
                  </div>
                </div>
                <div class="cx-ins-id">
                  <div class="cx-ins-name-row">
                    <h3 class="cx-ins-name">${insHero.name}</h3>
                    <span class="cx-ins-status ${insUnlocked ? 'owned' : 'locked'}">${insStatusBadge}</span>
                  </div>
                  <div class="cx-ins-role">${insHero.role || 'HERO'}</div>
                  <div class="cx-ins-fac-chip">${facSigilSvg(activeFac.id)}<span>${activeFac.name}</span></div>
                </div>
              </div>

              <div class="cx-ins-block">
                <div class="cx-ins-block-head">
                  <span>CODEX BONUS</span>
                  <span class="cx-ins-pill ${insUnlocked ? 'on' : 'off'}">${insUnlocked ? 'ACTIVE' : 'ON UNLOCK'}</span>
                </div>
                <div class="cx-ins-contrib">
                  <div class="cx-contrib-cell">
                    <span>GLOBAL ATK</span>
                    <b>+${insAtkContrib}%</b>
                  </div>
                  <div class="cx-contrib-cell">
                    <span>GLOBAL HP</span>
                    <b>+${insHpContrib}%</b>
                  </div>
                </div>
                <div class="cx-ins-note">${insUnlocked ? `Current ${insRec.stars}★ scale (+25% bonus per Awaken ★)` : 'Unlock hero to add permanently to Global Codex (+25% per ★)'}</div>
              </div>

              <div class="cx-ins-block">
                <div class="cx-ins-block-head">
                  <span>ACQUISITION</span>
                  <span class="cx-ins-src-tag ${insSource.tone}">${insSource.title}</span>
                </div>
                <p class="cx-ins-desc">${insSource.detail}</p>
              </div>

              <div class="cx-ins-block cx-ins-passives-block">
                <div class="cx-ins-block-head">
                  <span>SIGNATURE PASSIVES</span>
                  <span class="cx-ins-meta">${insPassives.length} TRAITS</span>
                </div>
                <div class="cx-ins-passives">
                  ${insPassives.map(pv => {
                    const pvOn = insUnlocked && insRec.stars >= (pv.starReq || 1);
                    return `
                      <div class="cx-ins-pv ${pvOn ? 'on' : 'off'}">
                        <div class="cx-ins-pv-top">
                          <span class="cx-ins-pv-star">${pv.starReq || 1}★</span>
                          <span class="cx-ins-pv-name">${pv.name}</span>
                        </div>
                        <div class="cx-ins-pv-desc">${pv.desc}</div>
                      </div>
                    `;
                  }).join('')}
                </div>
              </div>

              <div class="cx-ins-actions">
                <button type="button" class="cx-cta-primary" data-codex-jump="${insIdx}">
                  ${ctaRivetsSvg}
                  <span>OPEN IN HERO SHRINE</span>
                </button>
                ${!insUnlocked && (insUnlock.type === 'banner' || insUnlock.type === 'xmas_banner')
                  ? `<button type="button" class="cx-cta-sec" id="btn-cx-open-banner"><span>${insUnlock.type === 'xmas_banner' ? 'XMAS BANNER' : 'BANNER'}</span></button>`
                  : ''}
                ${!insUnlocked && insUnlock.type === 'event7d'
                  ? '<button type="button" class="cx-cta-sec" id="btn-cx-open-ev7d"><span>7D EVENT</span></button>'
                  : ''}
              </div>
              </div>
            </aside>
          </div>
        </div>
      </div>
    `;

    modalBody.querySelectorAll('[data-hero-sub]').forEach(btn => {
      btn.onclick = () => {
        state.heroSubTab = btn.dataset.heroSub;
        renderModalContent('hero');
      };
    });

    const facTabs = [...modalBody.querySelectorAll('[data-codex-fac]')];
    facTabs.forEach((btn, idx) => {
      btn.onclick = () => {
        const nextFac = btn.dataset.codexFac;
        if (!nextFac || state.codexFactionId === nextFac) return;
        state.codexFactionId = nextFac;
        const facMembers = HERO_ROSTER.map((h, i) => ({ h, i })).filter(x => x.h.faction === nextFac);
        const firstOwned = facMembers.find(m => isHeroUnlocked(m.i));
        state.codexSelectedHeroIdx = (firstOwned || facMembers[0] || { i: 0 }).i;
        renderModalContent('hero');
      };
      btn.addEventListener('keydown', (ev) => {
        let nextIdx = -1;
        if (ev.key === 'ArrowRight') nextIdx = (idx + 1) % facTabs.length;
        else if (ev.key === 'ArrowLeft') nextIdx = (idx - 1 + facTabs.length) % facTabs.length;
        else if (ev.key === 'Home') nextIdx = 0;
        else if (ev.key === 'End') nextIdx = facTabs.length - 1;
        if (nextIdx >= 0) {
          ev.preventDefault();
          const targetFac = facTabs[nextIdx].dataset.codexFac;
          state.codexFactionId = targetFac;
          const facMembers = HERO_ROSTER.map((h, i) => ({ h, i })).filter(x => x.h.faction === targetFac);
          const firstOwned = facMembers.find(m => isHeroUnlocked(m.i));
          state.codexSelectedHeroIdx = (firstOwned || facMembers[0] || { i: 0 }).i;
          renderModalContent('hero');
          const focused = document.getElementById(`cx-tab-${targetFac}`);
          if (focused) focused.focus();
        }
      });
    });

    modalBody.querySelectorAll('[data-codex-select]').forEach(btn => {
      btn.onclick = () => {
        const picked = Number(btn.dataset.codexSelect);
        if (picked === state.codexSelectedHeroIdx) {
          state.selectedHeroModalIdx = picked;
          state.heroSubTab = 'shrine';
          renderModalContent('hero');
          return;
        }
        state.codexSelectedHeroIdx = picked;
        renderModalContent('hero');
      };
    });

    modalBody.querySelectorAll('[data-codex-jump]').forEach(btn => {
      btn.onclick = () => {
        state.selectedHeroModalIdx = Number(btn.dataset.codexJump);
        state.heroSubTab = 'shrine';
        renderModalContent('hero');
      };
    });

    const cxBannerBtn = document.getElementById('btn-cx-open-banner');
    if (cxBannerBtn) cxBannerBtn.onclick = () => {
      const isXmasBanner = Boolean(insHero && insHero.unlock && insHero.unlock.type === 'xmas_banner');
      state.shopSubTab = isXmasBanner ? 'xmas_banner' : 'hero_banner';
      if (insHero && insHero.id) {
        if (isXmasBanner) state.xmasBannerFeatured = insHero.id;
        else if (insHero.tier === 'god') state.heroBannerFeatured = insHero.id;
      }
      openModal('shop');
    };
    const cxEv7dBtn = document.getElementById('btn-cx-open-ev7d');
    if (cxEv7dBtn) cxEv7dBtn.onclick = () => { closeModal(); openLogin7dModal(); };
    return;
  }
  if (hSub === 'relics') {
    const eqList = Array.isArray(state.equippedRelics) ? state.equippedRelics : [];
    const rb = getRelicBonuses();
    const shards = Math.floor(state.relicShards || 0);
    const cx = getHeroCodexBonuses();

    // Order relics cleanly by ascension tier (SSR -> GOD)
    const rvTierOrder = ['ssr', 'ur', 'ur+', 'lr', 'lr+', 'god'];
    const orderedRelics = [...RELIC_CATALOG].sort((a, b) => {
      const ta = rvTierOrder.indexOf(String(a.tier || 'ssr').toLowerCase());
      const tb = rvTierOrder.indexOf(String(b.tier || 'ssr').toLowerCase());
      return ta - tb;
    });

    const unlockedRelicCount = orderedRelics.filter(r => getRelicLv(r.id) > 0).length;
    const vaultPct = Math.round((unlockedRelicCount / Math.max(1, orderedRelics.length)) * 100);

    // Resolve inspected relic cleanly
    if (!state.selectedRelicId || !orderedRelics.some(r => r.id === state.selectedRelicId)) {
      const firstEq = eqList.length ? orderedRelics.find(r => r.id === eqList[0]) : null;
      const firstUnl = orderedRelics.find(r => getRelicLv(r.id) > 0);
      state.selectedRelicId = (firstEq || firstUnl || orderedRelics[0]).id;
    }
    const isRelicMax = (r, lv) => Number.isFinite(r.maxLv) && lv >= r.maxLv;
    const fmtRelicLvPill = (r, lv) => Number.isFinite(r.maxLv) ? `LV.${lv}/${r.maxLv}` : `LV.${lv} / ∞`;
    const calcRelicLvPct = (r, lv) => Number.isFinite(r.maxLv)
      ? Math.round((lv / Math.max(1, r.maxLv)) * 100)
      : (lv > 0 ? Math.round(((((lv - 1) % 20) + 1) / 20) * 100) : 0);

    const selRelic = orderedRelics.find(r => r.id === state.selectedRelicId) || orderedRelics[0];
    const selLv = getRelicLv(selRelic.id);
    const selUnlocked = selLv > 0;
    const selEq = eqList.includes(selRelic.id);
    const selCost = getRelicUpgradeCost(selRelic, selLv);
    const selIsMax = isRelicMax(selRelic, selLv);
    const selCanAfford = shards >= selCost && !selIsMax;
    const selShardPct = selIsMax ? 100 : Math.min(100, Math.round((shards / Math.max(1, selCost)) * 100));
    const selLvPct = calcRelicLvPct(selRelic, selLv);

    const fmtRelicStat = (r, lvVal, ampMult) => {
      const effLv = Math.max(1, lvVal);
      const raw = (r.baseVal + (effLv - 1) * r.perLv) * ampMult;
      const v = Math.round(raw * 100);
      if (r.statType === 'atkPct') return `ATK +${v}%`;
      if (r.statType === 'bossDmg') return `BOSS DMG +${v}%`;
      if (r.statType === 'critDmg') return `CRIT DMG +${v}%`;
      if (r.statType === 'goldPct') return `GOLD +${v}%`;
      if (r.statType === 'haste') return `HASTE +${v}%`;
      return `ATK +${v}% · BOSS +${Math.round(raw * 1.25 * 100)}%`;
    };
    const fmtRelicShortStat = (r, lvVal, ampMult) => {
      const effLv = Math.max(1, lvVal);
      const raw = (r.baseVal + (effLv - 1) * r.perLv) * ampMult;
      const v = Math.round(raw * 100);
      if (r.statType === 'atkPct') return `ATK +${v}%`;
      if (r.statType === 'bossDmg') return `BOSS +${v}%`;
      if (r.statType === 'critDmg') return `CRIT +${v}%`;
      if (r.statType === 'goldPct') return `GOLD +${v}%`;
      if (r.statType === 'haste') return `HASTE +${v}%`;
      return `ATK +${v}% / BOSS +${Math.round(raw * 1.25 * 100)}%`;
    };

    const selAmp = selEq ? 1.35 : 1.0;
    const selCurStat = fmtRelicStat(selRelic, selUnlocked ? selLv : 1, selAmp);
    const selNextStat = !selIsMax ? fmtRelicStat(selRelic, selUnlocked ? selLv + 1 : 1, selEq ? 1.35 : 1.0) : 'MAXED';
    const selAmpPreview = fmtRelicStat(selRelic, selUnlocked ? selLv : 1, 1.35);

    const vaultStatPods = [
      { label: 'ATK',      val: Math.round(rb.atkPct * 100) },
      { label: 'BOSS DMG', val: Math.round(rb.bossDmg * 100) },
      { label: 'CRIT DMG', val: Math.round(rb.critDmg * 100) },
      { label: 'GOLD',     val: Math.round(rb.goldPct * 100) },
      { label: 'HASTE',    val: Math.round(rb.haste * 100) }
    ];

    const lockIconSvg = '<svg class="cx-lock-ico" viewBox="0 0 14 14" aria-hidden="true"><path d="M4.2 6V4.6a2.8 2.8 0 0 1 5.6 0V6" fill="none" stroke="currentColor" stroke-width="1.4"/><rect x="3" y="6" width="8" height="6" rx="1" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>';
    const cardCornersSvg = `
      <svg class="cx-co cx-co-tl" viewBox="0 0 12 12" aria-hidden="true"><path d="M1,10.5 L1,3.5 L3.5,1 L10.5,1" fill="none" stroke="currentColor" stroke-width="1.5"/><rect x="3" y="3" width="2" height="2" fill="currentColor"/></svg>
      <svg class="cx-co cx-co-tr" viewBox="0 0 12 12" aria-hidden="true"><path d="M11,10.5 L11,3.5 L8.5,1 L1.5,1" fill="none" stroke="currentColor" stroke-width="1.5"/><rect x="7" y="3" width="2" height="2" fill="currentColor"/></svg>
      <svg class="cx-co cx-co-bl" viewBox="0 0 12 12" aria-hidden="true"><path d="M1,1.5 L1,8.5 L3.5,11 L10.5,11" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>
      <svg class="cx-co cx-co-br" viewBox="0 0 12 12" aria-hidden="true"><path d="M11,1.5 L11,8.5 L8.5,11 L1.5,11" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>
    `;
    const monolithCornersSvg = `
      <svg class="cx-orn cx-orn-tl" viewBox="0 0 18 18" aria-hidden="true"><path d="M1,16 L1,5 L5,1 L16,1" fill="none" stroke="#f5d988" stroke-width="1.8"/><path d="M4,12 L4,6.5 L6.5,4 L12,4" fill="none" stroke="#c8963e" stroke-width="0.9"/><polygon points="6.5,6.5 8.8,4.2 11.1,6.5 8.8,8.8" fill="var(--rv-col, #5df2ff)" stroke="#fff4cc" stroke-width="0.6"/></svg>
      <svg class="cx-orn cx-orn-tr" viewBox="0 0 18 18" aria-hidden="true"><path d="M17,16 L17,5 L13,1 L2,1" fill="none" stroke="#f5d988" stroke-width="1.8"/><path d="M14,12 L14,6.5 L11.5,4 L6,4" fill="none" stroke="#c8963e" stroke-width="0.9"/><polygon points="11.5,6.5 9.2,4.2 6.9,6.5 9.2,8.8" fill="var(--rv-col, #5df2ff)" stroke="#fff4cc" stroke-width="0.6"/></svg>
      <svg class="cx-orn cx-orn-bl" viewBox="0 0 18 18" aria-hidden="true"><path d="M1,2 L1,13 L5,17 L16,17" fill="none" stroke="#d4a446" stroke-width="1.7"/><polygon points="5.5,12.5 7.5,10.5 9.5,12.5 7.5,14.5" fill="#d4a446"/></svg>
      <svg class="cx-orn cx-orn-br" viewBox="0 0 18 18" aria-hidden="true"><path d="M17,2 L17,13 L13,17 L2,17" fill="none" stroke="#d4a446" stroke-width="1.7"/><polygon points="12.5,12.5 10.5,10.5 8.5,12.5 10.5,14.5" fill="#d4a446"/></svg>
      <svg class="cx-orn cx-orn-crest" viewBox="0 0 64 12" aria-hidden="true"><path d="M2,10 L16,10 L23,3.5 L41,3.5 L48,10 L62,10" fill="#121014" stroke="#f3ce6f" stroke-width="1.4"/><polygon points="32,1 36,5.5 32,10 28,5.5" fill="var(--rv-col, #ffd95a)" stroke="#fff4c8" stroke-width="0.9"/></svg>
    `;
    const shardEmblemSvg = `
      <svg class="cx-syn-emblem" viewBox="0 0 28 28" aria-hidden="true">
        <defs>
          <linearGradient id="rvShGold" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#fff4c4"/><stop offset="50%" stop-color="#e5b852"/><stop offset="100%" stop-color="#8f6318"/>
          </linearGradient>
        </defs>
        <polygon points="14,1.5 26.5,14 14,26.5 1.5,14" fill="#0c1020" stroke="url(#rvShGold)" stroke-width="1.6"/>
        <polygon points="14,5 23,14 14,23 5,14" fill="rgba(69,212,255,0.22)" stroke="#70e4ff" stroke-width="0.9"/>
        <polygon points="14,7.8 19.5,14 14,20.2 8.5,14" fill="#5df2ff"/>
        <polygon points="14,7.8 17.5,14 14,14" fill="#ffffff" opacity="0.62"/>
      </svg>`;
    const cardPedestalSvg = `
      <div class="rv-ped-plane" aria-hidden="true">
        <svg class="rv-ped-svg" viewBox="0 0 160 160">
          <g class="rv-ring-cw">
            <circle cx="80" cy="80" r="72" fill="none" stroke="currentColor" stroke-width="2.2" opacity="0.48" stroke-dasharray="18 10"/>
            <circle cx="80" cy="80" r="54" fill="currentColor" opacity="0.14"/>
            <circle cx="80" cy="80" r="54" fill="none" stroke="currentColor" stroke-width="2.6" opacity="0.86"/>
            <polygon points="80,2 85,10 80,18 75,10" fill="#ffe999"/>
            <polygon points="80,142 85,150 80,158 75,150" fill="#ffe999"/>
            <polygon points="2,80 10,75 18,80 10,85" fill="currentColor"/>
            <polygon points="142,80 150,75 158,80 150,85" fill="currentColor"/>
          </g>
          <g class="rv-ring-ccw">
            <circle cx="80" cy="80" r="34" fill="none" stroke="#fff4cc" stroke-width="1.8" opacity="0.68" stroke-dasharray="10 7"/>
            <polygon points="80,42 84,48 80,54 76,48" fill="#fff4cc" opacity="0.85"/>
            <polygon points="80,106 84,112 80,118 76,112" fill="#fff4cc" opacity="0.85"/>
          </g>
        </svg>
      </div>`;
    const heroPedestalSvg = `
      <div class="rv-ins-ped-plane" aria-hidden="true">
        <svg class="rv-ins-ped-svg" viewBox="0 0 160 160">
          <g class="rv-ring-cw">
            <circle cx="80" cy="80" r="74" fill="none" stroke="currentColor" stroke-width="2" opacity="0.46" stroke-dasharray="16 8 4 8"/>
            <circle cx="80" cy="80" r="56" fill="currentColor" opacity="0.16"/>
            <circle cx="80" cy="80" r="56" fill="none" stroke="currentColor" stroke-width="2.8" opacity="0.9"/>
            <polygon points="80,1 85,10 80,19 75,10" fill="#ffe999"/>
            <polygon points="80,141 85,150 80,159 75,150" fill="#ffe999"/>
            <polygon points="1,80 10,75 19,80 10,85" fill="#ffe999"/>
            <polygon points="141,80 150,75 159,80 150,85" fill="#ffe999"/>
          </g>
          <g class="rv-ring-ccw">
            <circle cx="80" cy="80" r="36" fill="none" stroke="#fff4cc" stroke-width="1.8" opacity="0.72" stroke-dasharray="12 6"/>
            <polygon points="80,44 105,55 116,80 105,105 80,116 55,105 44,80 55,55" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.5"/>
          </g>
        </svg>
      </div>`;
    const slotFilledBgSvg = `
      <svg class="rv-sb-art-svg" viewBox="0 0 200 54" preserveAspectRatio="none" aria-hidden="true">
        <line x1="10" y1="27" x2="72" y2="27" stroke="currentColor" stroke-width="1" opacity="0.45"/>
        <line x1="128" y1="27" x2="190" y2="27" stroke="currentColor" stroke-width="1" opacity="0.45"/>
        <polygon points="16,27 21,23 26,27 21,31" fill="currentColor" opacity="0.65"/>
        <polygon points="184,27 179,23 174,27 179,31" fill="currentColor" opacity="0.65"/>
        <polygon points="44,27 47,24.5 50,27 47,29.5" fill="#ffe999" opacity="0.65"/>
        <polygon points="156,27 153,24.5 150,27 153,29.5" fill="#ffe999" opacity="0.65"/>
        <circle cx="100" cy="27" r="22" fill="currentColor" opacity="0.14"/>
        <circle cx="100" cy="27" r="22" fill="none" stroke="currentColor" stroke-width="1.1" opacity="0.65" stroke-dasharray="7 4"/>
        <circle cx="100" cy="27" r="16" fill="none" stroke="#fff4cc" stroke-width="0.8" opacity="0.5"/>
      </svg>`;
    const slotEmptyBgSvg = `
      <svg class="rv-sb-empty-svg" viewBox="0 0 200 54" preserveAspectRatio="none" aria-hidden="true">
        <line x1="16" y1="27" x2="76" y2="27" stroke="rgba(165,182,222,0.22)" stroke-width="1" stroke-dasharray="4 4"/>
        <line x1="124" y1="27" x2="184" y2="27" stroke="rgba(165,182,222,0.22)" stroke-width="1" stroke-dasharray="4 4"/>
        <polygon points="100,11 116,27 100,43 84,27" fill="rgba(14,18,34,0.72)" stroke="rgba(196,160,86,0.34)" stroke-width="1.2"/>
        <polygon points="100,17 110,27 100,37 90,27" fill="none" stroke="rgba(165,182,222,0.28)" stroke-width="0.9"/>
        <path d="M96,27 H104 M100,23 V31" stroke="rgba(196,160,86,0.45)" stroke-width="1.3" stroke-linecap="square"/>
      </svg>`;

    const ovRelic = state.relicOverlayId ? orderedRelics.find(x => x.id === state.relicOverlayId) : null;
    const ovSlotIdx = ovRelic ? eqList.indexOf(ovRelic.id) : -1;
    const ovLv = ovRelic ? getRelicLv(ovRelic.id) : 0;
    const ovUnlocked = ovLv > 0;
    const ovEq = ovSlotIdx >= 0;
    const ovCost = ovRelic ? getRelicUpgradeCost(ovRelic, ovLv) : 0;
    const ovIsMax = ovRelic ? isRelicMax(ovRelic, ovLv) : false;
    const ovCanAfford = ovRelic ? (shards >= ovCost && !ovIsMax) : false;
    const ovShardPct = ovRelic ? (ovIsMax ? 100 : Math.min(100, Math.round((shards / Math.max(1, ovCost)) * 100))) : 0;
    const ovLvPct = ovRelic ? calcRelicLvPct(ovRelic, ovLv) : 0;
    const ovCurStat = ovRelic ? fmtRelicStat(ovRelic, ovUnlocked ? ovLv : 1, ovEq ? 1.35 : 1.0) : '';
    const ovNextStat = (ovRelic && !ovIsMax) ? fmtRelicStat(ovRelic, ovUnlocked ? ovLv + 1 : 1, ovEq ? 1.35 : 1.0) : 'MAXED';
    const ovAmpPreview = ovRelic ? fmtRelicStat(ovRelic, ovUnlocked ? ovLv : 1, 1.35) : '';

    const ctaRivetsSvg = '<span class="cx-cta-rivet tl" aria-hidden="true"></span><span class="cx-cta-rivet tr" aria-hidden="true"></span><span class="cx-cta-rivet bl" aria-hidden="true"></span><span class="cx-cta-rivet br" aria-hidden="true"></span>';
    const slotRomans = ['I', 'II', 'III'];

    modalBody.innerHTML = `
      <div class="hs-root cx-root rv-root">
        <img class="hs-bg-img" src="${window.__A['shop_relic_vault_bg.png'] || window.__A['hero_shrine_bg.png']}" alt="" />
        <div class="hs-bg-scrim"></div>
        <div class="cx-wrap rv-v2-wrap">
          <div class="cx-header">
            <div class="hs-subtabs">
              <button type="button" class="hs-subtab-btn ns-pill-idle" data-hero-sub="shrine"><span>HERO SHRINE</span></button>
              <button type="button" class="hs-subtab-btn ns-pill-idle" data-hero-sub="codex"><span>CODEX ${cx.unlockedCount}/${cx.totalCount}</span></button>
              <button type="button" class="hs-subtab-btn active ns-pill-active" data-hero-sub="relics"><span>RELIC VAULT</span></button>
            </div>
            <div class="cx-syn-pill is-active rv-shard-ribbon" style="--syn-col:#5df2ff;">
              ${shardEmblemSvg}
              <div class="cx-syn-body">
                <div class="cx-syn-row">
                  <span class="cx-syn-lbl">RELIC SHARDS</span>
                  <b class="cx-syn-val">${shards.toLocaleString()}</b>
                  <span class="cx-syn-sep" aria-hidden="true"></span>
                  <span class="cx-syn-lbl">SLOTS</span>
                  <b class="rv-slot-num">${eqList.length}/${MAX_EQUIPPED_RELICS}</b>
                  <span class="cx-syn-pips" aria-hidden="true">
                    ${[0, 1, 2].map(p => `<i class="${p < eqList.length ? 'lit' : ''}"></i>`).join('')}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <section class="cx-summary-bar rv-summary-bar" aria-label="Vault Passives">
            <div class="cx-progress-box">
              <div class="cx-prog-top">
                <span class="cx-prog-lbl">VAULT PASSIVES</span>
                <span class="cx-prog-num"><b>${unlockedRelicCount}</b>/${orderedRelics.length} <small>(+35% AMP)</small></span>
              </div>
              <div class="cx-prog-track" role="progressbar" aria-valuenow="${unlockedRelicCount}" aria-valuemin="0" aria-valuemax="${orderedRelics.length}">
                <div class="cx-prog-fill" style="width:${vaultPct}%;"></div>
              </div>
            </div>
            <div class="cx-stat-pods rv-stat-pods">
              ${vaultStatPods.map(st => `
                <div class="cx-stat-pod ${st.val > 0 ? 'is-active' : 'is-zero'}">
                  <span class="cx-pod-lbl">${st.label}</span>
                  <strong class="cx-pod-val">+${st.val}%</strong>
                </div>
              `).join('')}
            </div>
          </section>

          <div class="rv-altar-split">
            <div class="rv-master">
              <div class="rv-slots-section" aria-label="Equipped Resonance Slots">
                <div class="rv-slots-head">
                  <span class="rv-slots-title">ACTIVE RESONANCE ALTAR</span>
                  <span class="rv-slots-hint">EQUIPPED RELICS GAIN <b>+35% AMP</b> &amp; FIRE ON TAG-SWITCH</span>
                </div>
                <div class="rv-slot-banners">
                  ${[0, 1, 2].map(sIdx => {
                    const eqId = eqList[sIdx];
                    const r = eqId ? orderedRelics.find(x => x.id === eqId) : null;
                    if (!r) {
                      return `
                        <div class="rv-slot-banner empty" aria-label="Empty Resonance Slot ${slotRomans[sIdx]}" title="Empty Resonance Slot ${slotRomans[sIdx]}">
                          ${slotEmptyBgSvg}
                        </div>
                      `;
                    }
                    const isSelSlot = r.id === selRelic.id;
                    return `
                      <button
                        type="button"
                        class="rv-slot-banner filled ${isSelSlot ? 'selected' : ''}"
                        style="--rv-col:${r.color}; --tier-col:${r.color};"
                        data-relic-overlay="${r.id}"
                        aria-label="Inspect ${r.name} (Resonance Slot ${slotRomans[sIdx]})"
                        title="${r.name} · Click to open Inspector Overlay"
                      >
                        ${cardCornersSvg}
                        <span class="rv-sb-sheen" aria-hidden="true"></span>
                        ${slotFilledBgSvg}
                        <img class="rv-sb-relic" src="${window.__A[r.icon]}" alt="${r.name}" />
                        <span class="rv-sb-gem" aria-hidden="true"></span>
                      </button>
                    `;
                  }).join('')}
                </div>
              </div>

              <div class="rv-master-body">
                <div class="rv-pedestal-grid" role="listbox" aria-label="Relic Vault Catalog">
                  ${orderedRelics.map(r => {
                    const lv = getRelicLv(r.id);
                    const isUnlocked = lv > 0;
                    const isEq = eqList.includes(r.id);
                    const isSel = r.id === selRelic.id;
                    const cost = getRelicUpgradeCost(r, lv);
                    const isMax = isRelicMax(r, lv);
                    const canAfford = shards >= cost && !isMax;
                    const amp = isEq ? 1.35 : 1.0;
                    const shortStat = fmtRelicShortStat(r, isUnlocked ? lv : 1, amp);
                    const progPct = (isUnlocked && Number.isFinite(r.maxLv))
                      ? Math.round((lv / Math.max(1, r.maxLv)) * 100)
                      : Math.min(100, Math.round((shards / Math.max(1, cost)) * 100));
                    const tierSvg = typeof renderTierBadgeHtml === 'function'
                      ? renderTierBadgeHtml(r.tier || 'ssr', 'xs', 'rv-card-tier')
                      : `<span class="cx-tier-fallback">${r.tier}</span>`;
                    const statusChip = isEq
                      ? '<span class="rv-ped-chip eq">EQUIPPED</span>'
                      : (isUnlocked
                        ? `<span class="rv-ped-chip lv">LV.${lv}</span>`
                        : (canAfford
                          ? '<span class="rv-ped-chip ready">UNLOCK!</span>'
                          : `<span class="rv-ped-lock">${lockIconSvg}</span>`));
                    return `
                      <button
                        type="button"
                        class="rv-ped-card ${isUnlocked ? 'owned' : 'locked'} ${isEq ? 'equipped' : ''} ${isSel ? 'selected' : ''} ${canAfford ? 'can-forge' : ''}"
                        data-relic-select="${r.id}"
                        aria-pressed="${isSel ? 'true' : 'false'}"
                        style="--rv-col:${r.color}; --tier-col:${r.color};"
                        title="${r.name} (${r.tier})"
                      >
                        ${cardCornersSvg}
                        <div class="rv-ped-top">
                          ${tierSvg}
                          ${statusChip}
                        </div>
                        <div class="rv-ped-stage">
                          <div class="rv-ped-beam" aria-hidden="true"></div>
                          ${cardPedestalSvg}
                          <img class="rv-ped-ico" src="${window.__A[r.icon]}" alt="${r.name}" />
                        </div>
                        <div class="rv-ped-foot">
                          <div class="rv-ped-name">${r.name}</div>
                          <div class="rv-ped-stat-row">
                            <span class="rv-ped-stat">${shortStat}</span>
                            <span class="rv-ped-cost ${canAfford ? 'ok' : ''}">${isMax ? 'MAX' : (isUnlocked ? (Number.isFinite(r.maxLv) ? `${lv}/${r.maxLv}` : `LV.${lv}`) : `${Math.min(shards, cost)}/${cost}`)}</span>
                          </div>
                          <div class="rv-ped-bar"><i style="width:${progPct}%;"></i></div>
                        </div>
                      </button>
                    `;
                  }).join('')}
                </div>
              </div>
            </div>

            <aside class="cx-inspector rv-inspector ${selUnlocked ? 'owned' : 'locked'} ${selEq ? 'equipped' : ''}" style="--rv-col:${selRelic.color}; --tier-col:${selRelic.color};" aria-label="Relic Inspector and Forge">
              ${monolithCornersSvg}
              <div class="cx-ins-scroll rv-ins-scroll">
                <div class="rv-ins-showcase">
                  <div class="rv-ins-spot-cap" aria-hidden="true"></div>
                  <div class="rv-ins-beam" aria-hidden="true"></div>
                  <div class="rv-ins-motes" aria-hidden="true"></div>
                  ${heroPedestalSvg}
                  <img class="rv-ins-ico" src="${window.__A[selRelic.icon]}" alt="${selRelic.name}" />
                  <div class="rv-ins-title-bar">
                    <div class="rv-ins-tier-row">
                      ${typeof renderTierBadgeHtml === 'function' ? renderTierBadgeHtml(selRelic.tier || 'ssr', 'xs') : selRelic.tier}
                      <span class="rv-ins-state ${selEq ? 'eq' : (selUnlocked ? 'owned' : 'locked')}">
                        ${selEq ? 'EQUIPPED · +35% AMP' : (selUnlocked ? `OWNED · LV.${selLv}` : 'SEALED')}
                      </span>
                    </div>
                    <h3 class="rv-ins-name">${selRelic.name}</h3>
                  </div>
                </div>

                <div class="cx-ins-block rv-ins-block">
                  <div class="cx-ins-block-head">
                    <span>PASSIVE ATTRIBUTE</span>
                    <span class="cx-ins-pill ${selUnlocked ? 'on' : 'off'}">${fmtRelicLvPill(selRelic, selLv)}</span>
                  </div>
                  <div class="rv-stat-delta">
                    <div class="rv-sd-cur">
                      <span>${selUnlocked ? (selEq ? 'CURRENT (+35% AMP)' : 'CURRENT BASE') : 'BASE AT LV.1'}</span>
                      <b>${selCurStat}</b>
                    </div>
                    ${!selIsMax && selUnlocked ? `
                      <div class="rv-sd-arrow" aria-hidden="true">▸</div>
                      <div class="rv-sd-next">
                        <span>NEXT LV.${selLv + 1}</span>
                        <b>${selNextStat}</b>
                      </div>
                    ` : ''}
                  </div>
                  <div class="rv-lv-track"><i style="width:${selLvPct}%;"></i></div>
                  <div class="cx-ins-note">
                    ${selEq
                      ? 'Equipped Resonance amplification (+35%) is active globally.'
                      : `Equip into a Resonance Slot to boost passive to <b>${selAmpPreview}</b> (+35% AMP).`}
                  </div>
                </div>

                <div class="cx-ins-block rv-ins-block">
                  <div class="cx-ins-block-head">
                    <span>TAG-SWITCH RESONANCE</span>
                    <span class="cx-ins-src-tag ${selEq ? 'owned' : ''}">${selEq ? 'ACTIVE' : (selUnlocked ? 'EQUIP TO USE' : 'SEALED')}</span>
                  </div>
                  <div class="rv-res-box ${selEq ? 'on' : ''}">
                    <div class="rv-res-title"><i aria-hidden="true"></i><span>${selRelic.resName}</span></div>
                    <p class="rv-res-desc">${selRelic.resDesc}</p>
                  </div>
                </div>

                <div class="rv-forge-foot">
                  <div class="rv-shard-meter">
                    <div class="rv-sm-top">
                      <span>${selIsMax ? 'FORGE COMPLETE' : (selUnlocked ? 'UPGRADE COST' : 'UNLOCK COST')}</span>
                      <b class="${selCanAfford || selIsMax ? 'ok' : 'short'}">${selIsMax ? 'MAX LEVEL' : `${shards.toLocaleString()} / ${selCost.toLocaleString()} SHARDS`}</b>
                    </div>
                    <div class="rv-sm-track"><i class="${selCanAfford || selIsMax ? 'ok' : ''}" style="width:${selShardPct}%;"></i></div>
                  </div>
                  <div class="cx-ins-actions rv-ins-actions">
                    <button type="button" class="cx-cta-sec rv-btn-eq ${selEq ? 'eq-on' : ''}" data-relic-eq="${selRelic.id}" ${!selUnlocked ? 'disabled' : ''}>
                      <span>${selEq ? 'UNEQUIP' : (selUnlocked ? 'EQUIP' : 'LOCKED')}</span>
                    </button>
                    <button type="button" class="cx-cta-primary rv-btn-forge" data-relic-upg="${selRelic.id}" ${!selCanAfford ? 'disabled' : ''}>
                      ${ctaRivetsSvg}
                      <span>${selIsMax ? 'MAX LEVEL' : (selUnlocked ? `UPGRADE · ${selCost.toLocaleString()}` : `UNLOCK · ${selCost.toLocaleString()}`)}</span>
                    </button>
                  </div>
                </div>
              </div>
            </aside>
          </div>
          ${ovRelic ? `
            <div class="rv-overlay-backdrop" id="rv-overlay-backdrop" role="dialog" aria-modal="true" aria-label="${ovRelic.name} Inspector">
              <div class="cx-inspector rv-inspector rv-overlay-card ${ovUnlocked ? 'owned' : 'locked'} ${ovEq ? 'equipped' : ''}" style="--rv-col:${ovRelic.color}; --tier-col:${ovRelic.color};">
                ${monolithCornersSvg}
                <button type="button" class="rv-ov-close" id="btn-rv-ov-close" aria-label="Close Inspector">×</button>
                <div class="cx-ins-scroll rv-ins-scroll rv-ov-scroll">
                  <div class="rv-ins-showcase rv-ov-showcase">
                    <div class="rv-ins-spot-cap" aria-hidden="true"></div>
                    <div class="rv-ins-beam" aria-hidden="true"></div>
                    <div class="rv-ins-motes" aria-hidden="true"></div>
                    ${heroPedestalSvg}
                    <img class="rv-ins-ico rv-ov-ico" src="${window.__A[ovRelic.icon]}" alt="${ovRelic.name}" />
                    <div class="rv-ins-title-bar">
                      <div class="rv-ins-tier-row">
                        ${typeof renderTierBadgeHtml === 'function' ? renderTierBadgeHtml(ovRelic.tier || 'ssr', 'xs') : ovRelic.tier}
                        <span class="rv-ins-state ${ovEq ? 'eq' : (ovUnlocked ? 'owned' : 'locked')}">
                          ${ovEq ? `SLOT ${slotRomans[ovSlotIdx]} · +35% AMP` : (ovUnlocked ? `OWNED · LV.${ovLv}` : 'SEALED')}
                        </span>
                      </div>
                      <h3 class="rv-ins-name">${ovRelic.name}</h3>
                    </div>
                  </div>

                  <div class="cx-ins-block rv-ins-block">
                    <div class="cx-ins-block-head">
                      <span>PASSIVE ATTRIBUTE</span>
                      <span class="cx-ins-pill ${ovUnlocked ? 'on' : 'off'}">${fmtRelicLvPill(ovRelic, ovLv)}</span>
                    </div>
                    <div class="rv-stat-delta">
                      <div class="rv-sd-cur">
                        <span>${ovUnlocked ? (ovEq ? 'CURRENT (+35% AMP)' : 'CURRENT BASE') : 'BASE AT LV.1'}</span>
                        <b>${ovCurStat}</b>
                      </div>
                      ${!ovIsMax && ovUnlocked ? `
                        <div class="rv-sd-arrow" aria-hidden="true">▸</div>
                        <div class="rv-sd-next">
                          <span>NEXT LV.${ovLv + 1}</span>
                          <b>${ovNextStat}</b>
                        </div>
                      ` : ''}
                    </div>
                    <div class="rv-lv-track"><i style="width:${ovLvPct}%;"></i></div>
                    <div class="cx-ins-note">
                      ${ovEq
                        ? 'Equipped Resonance amplification (+35%) is active globally.'
                        : `Equip into a Resonance Slot to boost passive to <b>${ovAmpPreview}</b> (+35% AMP).`}
                    </div>
                  </div>

                  <div class="cx-ins-block rv-ins-block">
                    <div class="cx-ins-block-head">
                      <span>TAG-SWITCH RESONANCE</span>
                      <span class="cx-ins-src-tag ${ovEq ? 'owned' : ''}">${ovEq ? 'ACTIVE' : (ovUnlocked ? 'EQUIP TO USE' : 'SEALED')}</span>
                    </div>
                    <div class="rv-res-box ${ovEq ? 'on' : ''}">
                      <div class="rv-res-title"><i aria-hidden="true"></i><span>${ovRelic.resName}</span></div>
                      <p class="rv-res-desc">${ovRelic.resDesc}</p>
                    </div>
                  </div>

                  <div class="rv-forge-foot">
                    <div class="rv-shard-meter">
                      <div class="rv-sm-top">
                        <span>${ovIsMax ? 'FORGE COMPLETE' : (ovUnlocked ? 'UPGRADE COST' : 'UNLOCK COST')}</span>
                        <b class="${ovCanAfford || ovIsMax ? 'ok' : 'short'}">${ovIsMax ? 'MAX LEVEL' : `${shards.toLocaleString()} / ${ovCost.toLocaleString()} SHARDS`}</b>
                      </div>
                      <div class="rv-sm-track"><i class="${ovCanAfford || ovIsMax ? 'ok' : ''}" style="width:${ovShardPct}%;"></i></div>
                    </div>
                    <div class="cx-ins-actions rv-ins-actions">
                      <button type="button" class="cx-cta-sec rv-btn-eq ${ovEq ? 'eq-on' : ''}" data-relic-ov-eq="${ovRelic.id}" ${!ovUnlocked ? 'disabled' : ''}>
                        <span>${ovEq ? 'UNEQUIP' : (ovUnlocked ? 'EQUIP' : 'LOCKED')}</span>
                      </button>
                      <button type="button" class="cx-cta-primary rv-btn-forge" data-relic-upg="${ovRelic.id}" ${!ovCanAfford ? 'disabled' : ''}>
                        ${ctaRivetsSvg}
                        <span>${ovIsMax ? 'MAX LEVEL' : (ovUnlocked ? `UPGRADE · ${ovCost.toLocaleString()}` : `UNLOCK · ${ovCost.toLocaleString()}`)}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ` : ''}
        </div>
      </div>
    `;

    modalBody.querySelectorAll('[data-hero-sub]').forEach(btn => {
      btn.onclick = () => {
        state.relicOverlayId = null;
        state.heroSubTab = btn.dataset.heroSub;
        renderModalContent('hero');
      };
    });
    modalBody.querySelectorAll('[data-relic-overlay]').forEach(btn => {
      btn.onclick = () => {
        const rid = btn.dataset.relicOverlay;
        if (!rid) return;
        state.selectedRelicId = rid;
        state.relicOverlayId = rid;
        renderModalContent('hero');
      };
    });
    const rvOvClose = document.getElementById('btn-rv-ov-close');
    if (rvOvClose) {
      rvOvClose.onclick = () => {
        state.relicOverlayId = null;
        renderModalContent('hero');
      };
    }
    const rvOvBackdrop = document.getElementById('rv-overlay-backdrop');
    if (rvOvBackdrop) {
      rvOvBackdrop.addEventListener('click', (ev) => {
        if (ev.target === rvOvBackdrop) {
          state.relicOverlayId = null;
          renderModalContent('hero');
        }
      });
    }
    modalBody.querySelectorAll('[data-relic-ov-eq]').forEach(btn => {
      btn.onclick = () => {
        const rid = btn.dataset.relicOvEq;
        if (toggleEquipRelic(rid)) {
          if (!Array.isArray(state.equippedRelics) || !state.equippedRelics.includes(rid)) {
            state.relicOverlayId = null;
          }
          renderModalContent('hero');
        }
      };
    });
    modalBody.querySelectorAll('[data-relic-select]').forEach(el => {
      el.onclick = () => {
        const rid = el.dataset.relicSelect;
        if (!rid || state.selectedRelicId === rid) return;
        state.selectedRelicId = rid;
        renderModalContent('hero');
      };
      el.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          const rid = el.dataset.relicSelect;
          if (rid && state.selectedRelicId !== rid) {
            state.selectedRelicId = rid;
            renderModalContent('hero');
          }
        }
      });
    });
    modalBody.querySelectorAll('[data-relic-unequip]').forEach(btn => {
      btn.onclick = (ev) => {
        ev.stopPropagation();
        if (toggleEquipRelic(btn.dataset.relicUnequip)) renderModalContent('hero');
      };
    });
    modalBody.querySelectorAll('[data-relic-upg]').forEach(btn => {
      btn.onclick = () => {
        if (upgradeOrUnlockRelic(btn.dataset.relicUpg)) renderModalContent('hero');
      };
    });
    modalBody.querySelectorAll('[data-relic-eq]').forEach(btn => {
      btn.onclick = () => {
        if (toggleEquipRelic(btn.dataset.relicEq)) renderModalContent('hero');
      };
    });
    return;
  }
  if (typeof state.selectedHeroModalIdx !== 'number' || state.selectedHeroModalIdx < 0 || state.selectedHeroModalIdx >= HERO_ROSTER.length) {
    state.selectedHeroModalIdx = activeHeroIdx;
  }
  const selIdx = state.selectedHeroModalIdx;
  const selHero = HERO_ROSTER[selIdx];
  const selProg = ensureHeroRecord(selIdx);
  const selUnlocked = isHeroUnlocked(selIdx);
  const uCfg = selHero.unlock || { type: 'starter' };
  const isEvent7dSel = uCfg.type === 'event7d';
  const isStoryUnlockSel = uCfg.type === 'stage';
  const isXmasBannerSel = uCfg.type === 'xmas_banner';
  const isBannerUnlockSel = uCfg.type === 'banner';
  const login7dDays = (state.login7d && state.login7d.claimedDays) || 0;
  const lvCost = heroLvCost(selProg.lv);
  const dupeReq = heroAwakenDupeReq(selProg.stars);
  const selDupes = Math.max(0, Math.floor(selProg.dupes || 0));
  const dupePct = selProg.stars >= 5 ? 100 : (dupeReq > 0 ? Math.min(100, Math.round((selDupes / dupeReq) * 100)) : 0);
  const canLv = state.gold >= lvCost;
  const canAw = selProg.stars < 5 && dupeReq > 0 && selDupes >= dupeReq;
  const hb = getHeroSquadBonuses();
  const selStatProf = getHeroStatProfile(selIdx);
  const passives = selHero.passives || HERO_PASSIVES[selIdx] || [];
  const relicShards = Math.floor(state.relicShards || 0);

  const activeBonusAtk = Math.round(selStatProf.atkPct * 100);
  const activeBonusHp  = Math.round(selStatProf.hpPct * 100);

  sanitizePartySlots();
  const armedSlot = (typeof state.selectedPartySlot === 'number') ? state.selectedPartySlot : -1;
  const selSlot = getPartySlotOf(selIdx);
  const firstSk = (selHero.skills && selHero.skills[0]) || { key: '1', name: 'Skill', cd: 3 };
  const romans = ['I', 'II', 'III', 'IV', 'V'];
  const drawerOpen = Boolean(state.heroRosterDrawerOpen);
  const drawerTierFilter = state.heroDrawerTierFilter || 'all';
  const tierOrder = ['ssr', 'ur', 'ur+', 'lr', 'lr+', 'god', 'xmas'];
  const tierColorMap = Object.assign(
    Object.fromEntries((typeof HERO_BANNER_TIERS !== 'undefined' ? HERO_BANNER_TIERS : []).map(t => [t.key, t.color])),
    { xmas: '#38f2c8' }
  );
  const rosterFiltered = HERO_ROSTER.map((h, i) => ({ h, i, unl: isHeroUnlocked(i) }))
    .filter(({ h }) => !state.heroRosterFilter || state.heroRosterFilter === 'all' || h.faction === state.heroRosterFilter)
    .sort((a, b) => (a.unl !== b.unl ? (b.unl ? 1 : -1) : a.i - b.i));
  const drawerEntries = HERO_ROSTER.map((h, i) => ({ h, i, unl: isHeroUnlocked(i) }))
    .filter(({ h }) => drawerTierFilter === 'all' || h.tier === drawerTierFilter)
    .sort((a, b) => {
      if (a.unl !== b.unl) return b.unl ? 1 : -1;
      const ta = tierOrder.indexOf(a.h.tier || 'ssr');
      const tb = tierOrder.indexOf(b.h.tier || 'ssr');
      return ta !== tb ? ta - tb : a.i - b.i;
    });

  const storyReqLbl = uCfg.label || 'CH 1-3';
  const statusTag = !selUnlocked
    ? (isEvent7dSel ? `7D EVENT · ${login7dDays}/7`
      : (isStoryUnlockSel ? `STORY · ${storyReqLbl}`
        : (isXmasBannerSel ? `XMAS · 2026`
          : (isBannerUnlockSel ? `BANNER · ${uCfg.label || 'SHOP'}` : `LOCKED · ${uCfg.label || stageNumToLabel(uCfg.stageReq || 1)}`))))
    : (selIdx === activeHeroIdx ? `ACTIVE · S${selSlot + 1}` : (selSlot >= 0 ? `SQUAD S${selSlot + 1}` : 'RESERVE'));

  modalBody.innerHTML = `
    <div class="hs-root">
      <img class="hs-bg-img" src="${window.__A['hero_shrine_bg.png']}" alt="Arcane Shrine" />
      <div class="hs-bg-scrim"></div>

      <!-- TOP GLOBAL NAV & RESOURCE BAR (2-TIER EDITORIAL SPLIT) -->
      <div class="hs-topbar">
        <div class="hs-subtabs">
          <button class="hs-subtab-btn active ns-pill-active" data-hero-sub="shrine"><span>HERO SHRINE</span></button>
          <button class="hs-subtab-btn ns-pill-idle" data-hero-sub="codex"><span>CODEX ${getHeroCodexBonuses().unlockedCount}/${HERO_ROSTER.length}</span></button>
          <button class="hs-subtab-btn ns-pill-idle" data-hero-sub="relics"><span>RELIC VAULT</span></button>
        </div>
        <div class="hs-res-strip">
          <span class="hs-res-cap" title="Gold"><img src="${window.__A['cur_gold.png']}" alt="Gold" /><b id="hs-gold-val">${fmtNum(state.gold)}</b></span>
          <span class="hs-res-cap" title="Diamonds"><img src="${window.__A['cur_diamond.png']}" alt="Dia" /><span class="cyan">${state.diamond.toLocaleString()}</span></span>
          <span class="hs-res-cap mat" title="Relic Shards"><img src="${window.__A['ico_oni_core.png']}" alt="Shards" /><span>${relicShards.toLocaleString()}</span></span>
        </div>
      </div>

      <!-- MAIN 3-ZONE EDITORIAL STAGE -->
      <div class="hs-main">
        <!-- LEFT FLOATING EDITORIAL IDENTITY, STATS & PASSIVES -->
        <div class="hs-left">
          <div class="hs-hero-plate">
            <div class="hs-hero-plate-top">
              ${renderTierBadgeHtml(selHero.tier, 'md')}
              <div class="hs-name-stack">
                <div class="hs-hero-name">
                  <span>${selHero.name}</span>
                  <span class="hs-hero-lv" id="hs-hero-lv-val">${selUnlocked ? `LV.${selProg.lv}` : 'SEALED'}</span>
                </div>
                <div class="hs-stars">${selUnlocked ? renderStarsStr(selProg.stars) : '☆☆☆☆☆'}</div>
              </div>
            </div>
            <div class="hs-hero-role" title="${selHero.role}">${selHero.role}</div>
          </div>

          <div class="hs-tag-row">
            <span class="hs-px-pill ${selIdx === activeHeroIdx ? 'active ns-pill-active' : 'ns-pill-idle'}">
              <span>${statusTag}</span>
            </span>
            <span class="hs-px-pill ns-pill-idle">
              <span>${selStatProf.multLabel}</span>
            </span>
            ${selHero.faction && HERO_FACTION_MAP[selHero.faction] ? `
              <span class="hs-px-pill ns-pill-idle" style="color:${HERO_FACTION_MAP[selHero.faction].color};">
                <span>${HERO_FACTION_MAP[selHero.faction].short}</span>
              </span>` : ''}
          </div>

          <div>
            <div class="hs-sec-lbl"><span>STATS</span><span class="dim">SQUAD ${state.partySlots.length}/${MAX_PARTY_SLOTS}</span></div>
            <div class="hs-stat-grid">
              <div class="hs-stat-row">
                <span class="hs-stat-k"><img src="${window.__A['stat_atk.png']}" alt="ATK" />ATK</span>
                <span class="hs-stat-v cyan" id="hs-stat-atk">+${activeBonusAtk}%</span>
              </div>
              <div class="hs-stat-row">
                <span class="hs-stat-k"><img src="${window.__A['stat_hp.png']}" alt="HP" />HP</span>
                <span class="hs-stat-v cyan" id="hs-stat-hp">+${activeBonusHp}%</span>
              </div>
              <div class="hs-stat-row">
                <span class="hs-stat-k"><img src="${window.__A['stat_crit_rate.png']}" alt="CRIT" />SQ ATK</span>
                <span class="hs-stat-v gold" id="hs-stat-sqatk">+${Math.round(hb.gAtkPct * 100)}%</span>
              </div>
              <div class="hs-stat-row">
                <span class="hs-stat-k"><img src="${window.__A['stat_haste.png']}" alt="HASTE" />${selStatProf.baseCrit > 0 ? 'CRIT/SPD' : 'CRIT DMG'}</span>
                <span class="hs-stat-v gold" id="hs-stat-4th">${selStatProf.baseCrit > 0 ? `+${Math.round(selStatProf.baseCrit * 100)}/+${Math.round(selStatProf.baseSpd * 100)}%` : `+${Math.round(hb.gCritDmg * 100)}%`}</span>
              </div>
            </div>
          </div>

          <div>
            <div class="hs-sec-lbl"><span>PASSIVES</span><span class="dim">2★ / 4★</span></div>
            <div class="hs-passive-list">
              ${passives.map(pv => {
                const unl = selUnlocked && selProg.stars >= pv.starReq;
                return `
                  <div class="hs-passive-item ${unl ? 'unlocked' : ''}">
                    <div class="hs-pv-head">
                      <span class="hs-pv-name">${unl ? '◆' : '◇'} ${pv.name}</span>
                      <span class="hs-pv-badge">${unl ? 'ACTIVE' : `${pv.starReq}★`}</span>
                    </div>
                    <div class="hs-pv-desc">${pv.desc}</div>
                  </div>`;
              }).join('')}
            </div>
          </div>
        </div>

        <!-- CENTER DEAD-CENTER ALTAR STAGE (PURE PIXEL SPRITE ON SHRINE ALTAR, NO TAB BAR!) -->
        <div class="hs-center">
          <canvas id="hero-stage-canvas" width="460" height="420" title="Click hero for Close-Up Zoom"></canvas>
        </div>

        <!-- RIGHT PURE-PIXEL PLATES & TAROT SKILL SHELF -->
        <div class="hs-right">
          ${!selUnlocked ? (isEvent7dSel ? `
            <div class="hs-unlock-ed">
              <div class="hs-unlock-step urplus">
                <div class="hs-unlock-step-top"><span>7-DAY LOGIN</span><span>DAY ${login7dDays} / 7</span></div>
                <div>Login 7 days to unlock <b>${selHero.name} (${(selHero.tier || 'ur+').toUpperCase()})</b>.</div>
              </div>
              <button class="hs-plate-btn crimson-plate ns-plate-crimson" id="btn-open-ev7d-from-hero">
                <span>OPEN EVENT</span>
                <span class="hs-plate-plus">→</span>
              </button>
            </div>
          ` : isStoryUnlockSel ? `
            <div class="hs-unlock-ed">
              <div class="hs-unlock-step">
                <div class="hs-unlock-step-top"><span>STORY UNLOCK</span><span style="color:#ffd966;">${stageLabel()} / ${storyReqLbl}</span></div>
                <div>Reach <b>${storyReqLbl}</b> to automatically unlock <b>${selHero.name} (${(selHero.tier || 'ssr').toUpperCase()})</b> &amp; <b>Squad Slot #${selIdx + 1}</b>!</div>
              </div>
              <button class="hs-plate-btn crimson-plate ns-plate-crimson" id="btn-hero-story-go">
                <span>PUSH STAGE</span>
                <span class="hs-plate-plus">⚔</span>
              </button>
            </div>
          ` : isXmasBannerSel ? `
            <div class="hs-unlock-ed">
              <div class="hs-unlock-step urplus">
                <div class="hs-unlock-step-top"><span>XMAS 2026 BANNER</span><span style="color:#38f2c8;">LIMITED EVENT</span></div>
                <div>Summon <b>${selHero.name} (XMAS)</b> from the Christmas 2026 Limited Banner using <b>X-Mas Cookies</b>.</div>
              </div>
              <button class="hs-plate-btn crimson-plate ns-plate-crimson" id="btn-hero-open-banner">
                <span>OPEN XMAS BANNER</span>
                <span class="hs-plate-plus">→</span>
              </button>
            </div>
          ` : `
            <div class="hs-unlock-ed">
              <div class="hs-unlock-step urplus">
                <div class="hs-unlock-step-top"><span>HERO SUMMON</span><span style="color:#ffd966;">OPEN POOL</span></div>
                <div>Summon <b>${selHero.name} (${(selHero.tier || 'ur').toUpperCase()})</b> directly from the Hero Summon Banner (No Stage Lock).</div>
              </div>
              <button class="hs-plate-btn crimson-plate ns-plate-crimson" id="btn-hero-open-banner">
                <span>OPEN HERO BANNER</span>
                <span class="hs-plate-plus">→</span>
              </button>
            </div>
          `) : `
            <div class="hs-plate-pair">
              <button class="hs-plate-btn ns-plate-ivory ${!canLv ? 'has-cost-short' : ''}" id="btn-hero-lvup" ${!canLv ? 'disabled' : ''}>
                <div class="hs-plate-top"><span>LEVEL UP</span><span class="hs-plate-plus">+</span></div>
                <div class="hs-plate-sub" id="hs-lvup-sub">LV.${selProg.lv + 1} · <span class="${!canLv ? 'cost-short' : ''}">${fmtNum(lvCost)}G</span></div>
              </button>
              <button class="hs-plate-btn ${canAw ? 'ns-plate-gold is-star-ready' : 'ns-pill-idle'} ${(selProg.stars < 5 && !canAw) ? 'has-cost-short' : ''}" id="btn-hero-awaken" ${!canAw ? 'disabled' : ''}>
                <div class="hs-plate-top"><span>${selProg.stars >= 5 ? 'MAX 5★' : `STAR UP ${selProg.stars + 1}★`}</span><span class="hs-plate-plus">★</span></div>
                <div class="hs-plate-sub">${selProg.stars >= 5 ? 'DUPE → +2LV · +35 SHARD' : `<span class="${!canAw ? 'cost-short' : ''}">${selDupes}/${dupeReq} DUPE</span>`}</div>
              </button>
            </div>
            ${selProg.stars < 5 ? `
              <div class="hs-dupe-bar" title="Collect duplicate copies in Hero Summon to Star Up (1 / 2 / 3 / 5 Dupes)">
                <div class="hs-dupe-head">
                  <span>DUPE PROGRESS · ★${selProg.stars} → ★${selProg.stars + 1}</span>
                  <b class="${canAw ? 'is-ready' : ''}">${selDupes} / ${dupeReq} DUPE${canAw ? ' · READY!' : ''}</b>
                </div>
                <div class="hs-dupe-track"><div class="hs-dupe-fill ${canAw ? 'is-ready' : ''}" style="width:${dupePct}%"></div></div>
              </div>` : ''}
            <button class="hs-plate-btn crimson-plate ns-plate-crimson" id="btn-hero-deploy" ${selIdx === activeHeroIdx && armedSlot < 0 ? 'disabled' : ''}>
              <span>${armedSlot >= 0 ? `SET SLOT ${armedSlot + 1}` : (selIdx === activeHeroIdx ? `ACTIVE · S${selSlot + 1}` : (selSlot >= 0 ? `SWITCH S${selSlot + 1}` : 'DEPLOY'))}</span>
              <span class="hs-plate-plus">▶</span>
            </button>
          `}

          <!-- 5-SKILL PURE-PIXEL TAROT CARD SHELF -->
          <div class="hs-tarot-wrap">
            <div class="hs-sec-lbl"><span>SKILLS</span><span class="dim">5</span></div>
            <div class="hs-tarot-shelf">
              ${(selHero.skills || []).map((sk, idx) => `
                <button class="hs-tarot-card ${idx === 0 ? 'active' : ''}" data-sk-idx="${idx}" title="${sk.name} (CD ${sk.cd}s)">
                  <img class="tc-frame" src="${idx === 0 ? window.__A['ui_v3_frame_active_hole.png'] : window.__A['ui_v3_frame_idle_hole.png']}" alt="" />
                  <span class="hs-tarot-art-win"><img class="hs-tarot-ico" src="${sk.icon}" alt="${sk.name}" /></span>
                </button>`).join('')}
            </div>
            <div class="hs-tarot-readout" id="hs-tarot-readout">
              <b>${firstSk.name}</b><span class="cd">CD ${firstSk.cd.toFixed(1)}s</span>
            </div>
          </div>
        </div>
      </div>

      <!-- BOTTOM FLOATING DOCK: FACTION FILTER + COMPACT RIBBON + 6x3 GRID DRAWER + 3-SLOT ACTIVE SQUAD -->
      <div class="hs-bottom-dock">
        <div class="hs-roster-col">
          <div class="hs-filter-bar">
            <button class="hs-flt-btn ${(!state.heroRosterFilter || state.heroRosterFilter === 'all') ? 'active' : ''}" data-fac-filter="all">ALL (${HERO_ROSTER.length})</button>
            ${HERO_FACTIONS.map(f => {
              const cnt = HERO_ROSTER.filter(h => h.faction === f.id).length;
              return `<button class="hs-flt-btn ${state.heroRosterFilter === f.id ? 'active' : ''}" data-fac-filter="${f.id}" style="--fc:${f.color};">${f.short} (${cnt})</button>`;
            }).join('')}
            <button class="hs-flt-btn hs-grid-toggle ${drawerOpen ? 'active' : ''}" id="btn-hs-grid-toggle" aria-expanded="${drawerOpen ? 'true' : 'false'}" aria-controls="hs-roster-drawer">ALL GRID (${HERO_ROSTER.length}) ${drawerOpen ? '▼' : '▲'}</button>
          </div>
          <div class="hs-ribbon-wrap">
            <button class="hs-ribbon-nav" id="hs-rib-prev" type="button" aria-label="Scroll roster left">
              <svg viewBox="0 0 24 54" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <polygon points="5,1 19,1 23,5 23,49 19,53 5,53 1,49 1,5" fill="#101526" stroke="#d8ad4e" stroke-width="1.4"/>
                <polygon points="6.5,3.5 17.5,3.5 20.5,6.5 20.5,47.5 17.5,50.5 6.5,50.5 3.5,47.5 3.5,6.5" fill="none" stroke="rgba(255,226,138,0.24)" stroke-width="0.9"/>
                <polygon points="12,7 14,9.5 12,12 10,9.5" fill="#ffd95a"/>
                <polygon points="12,42 14,44.5 12,47 10,44.5" fill="#ffd95a"/>
                <polygon points="15.5,19.5 7.5,27 15.5,34.5 14,27" fill="#ffe28a" stroke="#080b14" stroke-width="0.8"/>
              </svg>
            </button>
            <div class="hs-roster-ribbon" id="hs-roster-ribbon">
              ${rosterFiltered.map(({ h, i }) => {
                const unl = isHeroUnlocked(i);
                const starReady = unl && canHeroStarUp(i);
                const isSelected = i === selIdx;
                const frameImg = isSelected ? window.__A['ui_v3_frame_active_hole.png'] : window.__A['ui_v3_frame_idle_hole.png'];
                return `
                  <div class="hs-hero-tile ${isSelected ? 'selected' : ''} ${!unl ? 'locked' : ''} ${starReady ? 'star-ready' : ''}" data-sel-hero="${i}">
                    <span class="ht-port-win"><img class="ht-port" src="${h.portrait}" alt="${h.name}" style="${h.tintFilter ? `filter:${h.tintFilter};` : ''}" /></span>
                    ${!unl ? `<img class="ht-lock-ico" src="${window.__A['ui_v3_lock_seal.png']}" alt="Locked" />` : (starReady ? '<span class="ht-star-dot" title="Star-Up Ready!">★</span>' : '')}
                    <div class="ht-name">${h.shortName || h.name}</div>
                    <img class="ht-frame" src="${frameImg}" alt="" />
                  </div>`;
              }).join('')}
            </div>
            <button class="hs-ribbon-nav" id="hs-rib-next" type="button" aria-label="Scroll roster right">
              <svg viewBox="0 0 24 54" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <polygon points="5,1 19,1 23,5 23,49 19,53 5,53 1,49 1,5" fill="#101526" stroke="#d8ad4e" stroke-width="1.4"/>
                <polygon points="6.5,3.5 17.5,3.5 20.5,6.5 20.5,47.5 17.5,50.5 6.5,50.5 3.5,47.5 3.5,6.5" fill="none" stroke="rgba(255,226,138,0.24)" stroke-width="0.9"/>
                <polygon points="12,7 14,9.5 12,12 10,9.5" fill="#ffd95a"/>
                <polygon points="12,42 14,44.5 12,47 10,44.5" fill="#ffd95a"/>
                <polygon points="8.5,19.5 16.5,27 8.5,34.5 10,27" fill="#ffe28a" stroke="#080b14" stroke-width="0.8"/>
              </svg>
            </button>
          </div>
        </div>

        <div class="hs-squad-bar">
          <div class="hs-squad-hdr">SQUAD ${state.partySlots.length}/${MAX_PARTY_SLOTS} <b style="color:${getActiveSquadSynergy().color};">${armedSlot >= 0 ? `PICK HERO → S${armedSlot + 1}` : getActiveSquadSynergy().name}</b></div>
          <div class="hs-squad-slots">
            ${[0, 1, 2].map(sIdx => {
              const hIdx = state.partySlots[sIdx];
              const h = HERO_ROSTER[hIdx];
              const isAct = hIdx === activeHeroIdx;
              const bg = (isAct || armedSlot === sIdx) ? window.__A['ui_v3_frame_active_hole.png'] : window.__A['ui_v3_frame_idle_hole.png'];
              return `
                <div class="hs-sq-slot ${armedSlot === sIdx ? 'armed' : ''}" data-party-slot="${sIdx}">
                  <span class="sq-port-win">${h ? `<img class="sq-port" src="${h.portrait}" alt="${h.name}" style="${h.tintFilter ? `filter:${h.tintFilter};` : ''}" />` : ''}</span>
                  <div class="sq-lbl">${h ? (h.shortName || h.name) : 'LOCKED'}</div>
                  <img class="sq-bg" src="${bg}" alt="" />
                </div>`;
            }).join('')}
          </div>
        </div>
      </div>

      ${drawerOpen ? `
        <div class="hs-drawer-backdrop" id="hs-drawer-backdrop">
          <div class="hs-roster-drawer" id="hs-roster-drawer" role="dialog" aria-modal="true" aria-label="All Heroes Roster Grid">
            <div class="hs-drawer-inner">
              <div class="hs-drawer-head">
                <div class="hs-drawer-title">
                  <span class="hs-drawer-crest">ALL HEROES <b>${drawerEntries.length}/${HERO_ROSTER.length}</b></span>
                  ${armedSlot >= 0 ? `<span class="hs-drawer-arm">PICK → SLOT ${armedSlot + 1}</span>` : ''}
                </div>
                <div class="hs-drawer-tiers">
                  <button class="hs-flt-btn ${drawerTierFilter === 'all' ? 'active' : ''}" data-tier-filter="all"><span>ALL</span></button>
                  ${tierOrder.map(tk => {
                    const col = tierColorMap[tk] || '#ffd95a';
                    return `<button class="hs-flt-btn ${drawerTierFilter === tk ? 'active' : ''}" data-tier-filter="${tk}" style="--fc:${col};"><span>${tk.toUpperCase()}</span></button>`;
                  }).join('')}
                </div>
                <button class="hs-drawer-close" id="btn-hs-drawer-close" type="button" aria-label="Close roster grid">
                  <img src="${window.__A['btn_close_x.png']}" alt="Close" />
                </button>
              </div>
              <div class="hs-drawer-grid">
                ${drawerEntries.map(({ h, i }) => {
                  const unl = isHeroUnlocked(i);
                  const starReady = unl && canHeroStarUp(i);
                  const isSelected = i === selIdx;
                  const frameImg = isSelected ? window.__A['ui_v3_frame_active_hole.png'] : window.__A['ui_v3_frame_idle_hole.png'];
                  return `
                    <button class="hs-hero-tile hs-grid-tile ${isSelected ? 'selected' : ''} ${!unl ? 'locked' : ''} ${starReady ? 'star-ready' : ''}" type="button" data-sel-hero="${i}" data-from-drawer="1" title="${h.name} (${(h.tier || 'ssr').toUpperCase()})">
                      <span class="ht-port-win"><img class="ht-port" src="${h.portrait}" alt="${h.name}" style="${h.tintFilter ? `filter:${h.tintFilter};` : ''}" /></span>
                      ${!unl ? `<img class="ht-lock-ico" src="${window.__A['ui_v3_lock_seal.png']}" alt="Locked" />` : (starReady ? '<span class="ht-star-dot" title="Star-Up Ready!">★</span>' : '')}
                      <div class="ht-name">${h.shortName || h.name}</div>
                      <img class="ht-frame" src="${frameImg}" alt="" />
                    </button>`;
                }).join('')}
              </div>
            </div>
          </div>
        </div>
      ` : ''}
    </div>`;

  // Start clean idle sprite on the pixel altar; clicking hero toggles smooth close-up zoom + Burst flex!
  startHeroStagePreview(selHero, 'idle');
  const stageCv = document.getElementById('hero-stage-canvas');
  const shrineRoot = modalBody.querySelector('.hs-root');
  if (stageCv && shrineRoot) {
    stageCv.title = 'Click hero for Close-Up Zoom';
    stageCv.addEventListener('click', () => {
      const zoomingIn = !shrineRoot.classList.contains('zoomed');
      shrineRoot.classList.toggle('zoomed', zoomingIn);
    });
  }

  // 5-Skill Tarot Card interactive shelf (swaps pixel tarot card PNG frames!)
  modalBody.querySelectorAll('.hs-tarot-card').forEach(btn => {
    const showSk = () => {
      const idx = Number(btn.dataset.skIdx);
      const sk = selHero.skills[idx];
      if (!sk) return;
      modalBody.querySelectorAll('.hs-tarot-card').forEach(b => {
        const isAct = b === btn;
        b.classList.toggle('active', isAct);
        const fImg = b.querySelector('img.tc-frame');
        if (fImg) {
          const key = isAct ? window.__A['ui_v3_frame_active_hole.png'] : window.__A['ui_v3_frame_idle_hole.png'];
          fImg.src = (window.__A && window.__A[key]) ? window.__A[key] : key;
        }
      });
      const ro = document.getElementById('hs-tarot-readout');
      if (ro) ro.innerHTML = `<b>${sk.name}</b><span class="cd">CD ${sk.cd.toFixed(1)}s</span>`;
    };
    btn.addEventListener('click', showSk);
    btn.addEventListener('mouseenter', showSk);
  });

  // 3-Slot Squad swap arming
  modalBody.querySelectorAll('.hs-sq-slot').forEach(slotEl => {
    slotEl.addEventListener('click', () => {
      const rEl = document.getElementById('hs-roster-ribbon');
      if (rEl) _hsRibbonScrollLeft = rEl.scrollLeft;
      const sIdx = Number(slotEl.dataset.partySlot);
      if (sIdx >= getMaxUnlockedPartySlots()) {
        const reqLbl = sIdx === 1 ? 'CH 1-3' : 'CH 1-8';
        showToast(`SLOT ${sIdx + 1} unlocks at ${reqLbl}!`);
        return;
      }
      if (state.selectedPartySlot === sIdx) {
        state.selectedPartySlot = -1;
      } else {
        state.selectedPartySlot = sIdx;
        showToast(`SLOT ${sIdx + 1} selected! Click a hero below to swap.`);
      }
      renderModalContent('hero');
    });
  });

  modalBody.querySelectorAll('[data-fac-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      const nextFilter = btn.dataset.facFilter || 'all';
      if (state.heroRosterFilter !== nextFilter) {
        _hsRibbonScrollLeft = 0;
        _hsRibbonRevealSelected = false;
      }
      state.heroRosterFilter = nextFilter;
      state.heroRosterDrawerOpen = false;
      renderModalContent('hero');
    });
  });

  // All-Heroes 6x3 Grid Drawer toggle, tier filter, and light-dismiss
  const gridToggleBtn = document.getElementById('btn-hs-grid-toggle');
  if (gridToggleBtn) {
    gridToggleBtn.addEventListener('click', () => {
      state.heroRosterDrawerOpen = !state.heroRosterDrawerOpen;
      renderModalContent('hero');
    });
  }
  const drawerCloseBtn = document.getElementById('btn-hs-drawer-close');
  if (drawerCloseBtn) {
    drawerCloseBtn.addEventListener('click', () => {
      state.heroRosterDrawerOpen = false;
      renderModalContent('hero');
    });
  }
  const drawerBackdrop = document.getElementById('hs-drawer-backdrop');
  if (drawerBackdrop) {
    drawerBackdrop.addEventListener('click', (ev) => {
      if (ev.target === drawerBackdrop) {
        state.heroRosterDrawerOpen = false;
        renderModalContent('hero');
      }
    });
  }
  modalBody.querySelectorAll('[data-tier-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.heroDrawerTierFilter = btn.dataset.tierFilter || 'all';
      renderModalContent('hero');
    });
  });

  // Compact bottom ribbon step buttons, wheel horizontal scroll, and preserve scroll position (zero jump/loop)
  const ribbonEl = document.getElementById('hs-roster-ribbon');
  const prevBtn = document.getElementById('hs-rib-prev');
  const nextBtn = document.getElementById('hs-rib-next');
  const saveRibbonScroll = () => {
    if (ribbonEl) _hsRibbonScrollLeft = ribbonEl.scrollLeft;
  };
  if (ribbonEl) {
    const curFilter = state.heroRosterFilter || 'all';
    if (_hsRibbonLastFilter !== curFilter) {
      _hsRibbonLastFilter = curFilter;
      _hsRibbonScrollLeft = 0;
    }
    const syncRibbonArrows = () => {
      const maxScroll = Math.max(0, ribbonEl.scrollWidth - ribbonEl.clientWidth);
      const overflows = maxScroll > 6;
      if (prevBtn) {
        prevBtn.hidden = !overflows;
        prevBtn.disabled = ribbonEl.scrollLeft <= 2;
      }
      if (nextBtn) {
        nextBtn.hidden = !overflows;
        nextBtn.disabled = ribbonEl.scrollLeft >= maxScroll - 2;
      }
    };
    let _restoringRibbon = false;
    const restoreRibbonPos = (isRaf) => {
      const maxScroll = Math.max(0, ribbonEl.scrollWidth - ribbonEl.clientWidth);
      if (ribbonEl.clientWidth > 0 && maxScroll > 0) {
        let targetLeft = Math.max(0, Math.min(_hsRibbonScrollLeft, maxScroll));
        if (_hsRibbonRevealSelected) {
          const selTile = ribbonEl.querySelector('.hs-hero-tile.selected');
          if (selTile) {
            const tileLeft = selTile.offsetLeft - ribbonEl.offsetLeft;
            const tileRight = tileLeft + selTile.offsetWidth;
            if (tileLeft < targetLeft) {
              targetLeft = Math.max(0, tileLeft - 8);
            } else if (tileRight > targetLeft + ribbonEl.clientWidth) {
              targetLeft = Math.min(maxScroll, tileRight - ribbonEl.clientWidth + 8);
            }
          }
          _hsRibbonRevealSelected = false;
        }
        _restoringRibbon = true;
        ribbonEl.scrollLeft = targetLeft;
        _hsRibbonScrollLeft = targetLeft;
        _restoringRibbon = false;
      } else if (isRaf) {
        _hsRibbonRevealSelected = false;
      }
      syncRibbonArrows();
    };
    restoreRibbonPos(false);
    ribbonEl.addEventListener('scroll', () => {
      if (_restoringRibbon) return;
      _hsRibbonScrollLeft = ribbonEl.scrollLeft;
      syncRibbonArrows();
    }, { passive: true });
    ribbonEl.addEventListener('wheel', (ev) => {
      if (Math.abs(ev.deltaY) > Math.abs(ev.deltaX) && ribbonEl.scrollWidth > ribbonEl.clientWidth + 4) {
        ev.preventDefault();
        ribbonEl.scrollLeft += ev.deltaY;
        _hsRibbonScrollLeft = ribbonEl.scrollLeft;
      }
    }, { passive: false });
    if (prevBtn) prevBtn.addEventListener('click', () => ribbonEl.scrollBy({ left: -210, behavior: 'smooth' }));
    if (nextBtn) nextBtn.addEventListener('click', () => ribbonEl.scrollBy({ left: 210, behavior: 'smooth' }));
    requestAnimationFrame(() => restoreRibbonPos(true));
  }

  // Bottom Hero Ribbon & Drawer Grid selection (or swap into armed slot)
  modalBody.querySelectorAll('.hs-hero-tile').forEach(el => {
    el.addEventListener('click', () => {
      saveRibbonScroll();
      const clickedIdx = Number(el.dataset.selHero);
      const fromDrawer = el.dataset.fromDrawer === '1';
      if (fromDrawer) {
        state.heroRosterDrawerOpen = false;
        _hsRibbonRevealSelected = true;
      } else {
        _hsRibbonRevealSelected = false;
      }
      if (typeof state.selectedPartySlot === 'number' && state.selectedPartySlot >= 0) {
        if (!isHeroUnlocked(clickedIdx)) {
          state.selectedPartySlot = -1;
          state.selectedHeroModalIdx = clickedIdx;
          renderModalContent('hero');
          return;
        }
        const targetSlot = state.selectedPartySlot;
        if (equipHeroToSlot(targetSlot, clickedIdx)) {
          state.selectedHeroModalIdx = clickedIdx;
          playSfx('coin');
          showToast(`${HERO_ROSTER[clickedIdx].name} deployed to SLOT ${targetSlot + 1}!`);
          renderModalContent('hero');
          return;
        }
      }
      if (state.selectedHeroModalIdx === clickedIdx && !fromDrawer) return;
      state.selectedHeroModalIdx = clickedIdx;
      renderModalContent('hero');
    });
  });

  if (!selUnlocked) {
    if (isEvent7dSel) {
      document.getElementById('btn-open-ev7d-from-hero').addEventListener('click', () => {
        closeModal();
        openLogin7dModal();
      });
    } else if (isStoryUnlockSel) {
      const storyGoBtn = document.getElementById('btn-hero-story-go');
      if (storyGoBtn) storyGoBtn.addEventListener('click', () => closeModal());
    } else {
      const bannerGoBtn = document.getElementById('btn-hero-open-banner');
      if (bannerGoBtn) bannerGoBtn.addEventListener('click', () => {
        const isXmasBanner = Boolean(selHero && selHero.unlock && selHero.unlock.type === 'xmas_banner');
        state.shopSubTab = isXmasBanner ? 'xmas_banner' : 'hero_banner';
        if (selHero && selHero.id) {
          if (isXmasBanner) state.xmasBannerFeatured = selHero.id;
          else if (selHero.tier === 'god') state.heroBannerFeatured = selHero.id;
        }
        openModal('shop');
      });
    }
  } else {
    document.getElementById('btn-hero-lvup').addEventListener('click', () => {
      const curCost = heroLvCost(selProg.lv);
      if (state.gold < curCost) {
        syncHeroShrineLvUpDom(selIdx);
        return;
      }
      const _apply = (srv) => {
        if (!srv || !srv.serverAuthoritative) state.gold -= curCost;
        selProg.lv++;
        invalidateStatsCache();
        recordActivity('upgrades', 1);
        playSfx('coin');
        showToast(`${selHero.name} Level Up -> LV.${selProg.lv}!`);
        syncHud();
        syncHeroShrineLvUpDom(selIdx);
        saveGameState();
      };
      if (typeof SupabaseOnline !== 'undefined' && SupabaseOnline.isOnlineReady()) {
        SupabaseOnline.spendVerified('hero_lvup', { gold: curCost }, { heroIdx: selIdx }, _apply);
      } else {
        _apply({ serverAuthoritative: false });
      }
    });
    document.getElementById('btn-hero-awaken').addEventListener('click', () => {
      saveRibbonScroll();
      if (selProg.stars >= 5 || dupeReq <= 0 || (selProg.dupes || 0) < dupeReq) return;
      selProg.dupes = Math.max(0, (selProg.dupes || 0) - dupeReq);
      selProg.stars++;
      invalidateStatsCache();
      playSfx('burst');
      const unlockedPv = passives.find(pv => pv.starReq === selProg.stars);
      showToast(unlockedPv
        ? `${selHero.name} STAR UP ${selProg.stars}★! Passive ${unlockedPv.name} UNLOCKED!`
        : `${selHero.name} STAR UP ${selProg.stars}★!`);
      syncHud();
      if (typeof updateNavBadges === 'function') updateNavBadges();
      saveGameState();
      renderModalContent('hero');
    });
    document.getElementById('btn-hero-deploy').addEventListener('click', () => {
      if (typeof state.selectedPartySlot === 'number' && state.selectedPartySlot >= 0) {
        const targetSlot = state.selectedPartySlot;
        if (!equipHeroToSlot(targetSlot, selIdx)) {
          state.selectedPartySlot = -1;
          renderModalContent('hero');
          return;
        }
        if (activeHeroIdx !== selIdx && state.tagBurstCd <= 0) {
          switchHeroTo(selIdx, true);
          playSfx('burst');
          showToast(`${selHero.name} deployed to SLOT ${targetSlot + 1} & entered arena!`);
        }
        closeModal();
        return;
      }
      if (getPartySlotOf(selIdx) < 0) {
        if (state.tagBurstCd <= 0) {
          switchHeroTo(selIdx, true);
          saveGameState();
        } else {
          const curSlot = Math.max(0, getPartySlotOf(activeHeroIdx));
          if (!equipHeroToSlot(curSlot, selIdx)) return;
        }
        closeModal();
        return;
      }
      if (state.tagBurstCd > 0) {
        showToast(`Switch cooldown: ${state.tagBurstCd.toFixed(1)}s`);
      } else {
        switchHeroTo(selIdx, true);
      }
      closeModal();
    });
  }
  modalBody.querySelectorAll('[data-hero-sub]').forEach(btn => {
    btn.onclick = () => {
      state.heroRosterDrawerOpen = false;
      state.heroSubTab = btn.dataset.heroSub;
      renderModalContent('hero');
    };
  });
}
