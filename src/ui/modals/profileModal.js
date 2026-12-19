// Modal renderer for "profile" tab (Hunter License · 100% Custom Hand-Crafted SVG Vector Frames, Zero UI Kit).
'use strict';

let _pfAvatarDrawerOpen = false;

function ensureProfileState() {
  if (!state.profile || typeof state.profile !== 'object') {
    state.profile = { name: 'COMMANDER', avatarHeroId: null };
  }
  if (!state.profile.name || typeof state.profile.name !== 'string') {
    state.profile.name = 'COMMANDER';
  }
  return state.profile;
}

function getProfileAvatarHero() {
  const prof = ensureProfileState();
  if (prof.avatarHeroId) {
    const idx = HERO_ROSTER.findIndex(h => h && h.id === prof.avatarHeroId);
    if (idx >= 0 && isHeroUnlocked(idx)) {
      return HERO_ROSTER[idx];
    }
  }
  return typeof getActiveHero === 'function' ? getActiveHero() : HERO_ROSTER[0];
}

function syncHudProfileAvatar() {
  const hudPort = document.getElementById('hud-hero-portrait');
  if (!hudPort) return;
  const avHero = getProfileAvatarHero();
  if (!avHero) return;
  hudPort.src = avHero.portrait;
  hudPort.style.filter = avHero.tintFilter || '';
}

/* ---- Shared SVG <defs> injected once inside .pf-root (no duplicate IDs!) ---- */
function _pfSharedSvgDefs() {
  return `
    <svg class="pf-svg-defs" width="0" height="0" aria-hidden="true">
      <defs>
        <linearGradient id="pfv-obs" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#221b17" stop-opacity="0.97" />
          <stop offset="48%" stop-color="#13100f" stop-opacity="0.98" />
          <stop offset="100%" stop-color="#090808" stop-opacity="0.99" />
        </linearGradient>
        <linearGradient id="pfv-obs-deep" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#1b1512" stop-opacity="0.98" />
          <stop offset="100%" stop-color="#0a0808" stop-opacity="0.99" />
        </linearGradient>
        <linearGradient id="pfv-gold-h" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#7c5820" />
          <stop offset="18%" stop-color="#e5bc60" />
          <stop offset="50%" stop-color="#fff4c6" />
          <stop offset="82%" stop-color="#e5bc60" />
          <stop offset="100%" stop-color="#7c5820" />
        </linearGradient>
        <linearGradient id="pfv-gold-d" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#fff4c8" />
          <stop offset="48%" stop-color="#d5a446" />
          <stop offset="100%" stop-color="#6d4c1b" />
        </linearGradient>
        <linearGradient id="pfv-btn-gold" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#fae199" />
          <stop offset="48%" stop-color="#d49f3e" />
          <stop offset="100%" stop-color="#8b5e1a" />
        </linearGradient>
        <linearGradient id="pfv-btn-crim" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#b51b31" />
          <stop offset="52%" stop-color="#730e1c" />
          <stop offset="100%" stop-color="#3a060e" />
        </linearGradient>
        <linearGradient id="pfv-cp-bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#36131a" stop-opacity="0.98" />
          <stop offset="46%" stop-color="#16110f" stop-opacity="0.98" />
          <stop offset="100%" stop-color="#281d12" stop-opacity="0.98" />
        </linearGradient>
        <linearGradient id="pfv-line-fade" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#f3ce6f" stop-opacity="0.9" />
          <stop offset="55%" stop-color="#c89638" stop-opacity="0.45" />
          <stop offset="100%" stop-color="#c89638" stop-opacity="0" />
        </linearGradient>
      </defs>
    </svg>
  `;
}

/* ---- Custom Vector Panel Frame (1:1 crisp corners + stretched metallic plate + optional top crest) ---- */
function _pfPanelVectorFrame(withCrest = false) {
  return `
    <svg class="pf-panel-plate" viewBox="0 0 320 200" preserveAspectRatio="none" aria-hidden="true">
      <path d="M12,2 L308,2 L318,12 L318,188 L308,198 L12,198 L2,188 L2,12 Z" fill="url(#pfv-obs)" stroke="rgba(216,170,78,0.52)" stroke-width="1.35" vector-effect="non-scaling-stroke" />
      <path d="M15,6 L305,6 L314,15 L314,185 L305,194 L15,194 L6,185 L6,15 Z" fill="none" stroke="rgba(255,228,162,0.14)" stroke-width="0.9" vector-effect="non-scaling-stroke" />
      <line x1="18" y1="2" x2="302" y2="2" stroke="url(#pfv-gold-h)" stroke-width="2" vector-effect="non-scaling-stroke" />
      <line x1="18" y1="198" x2="302" y2="198" stroke="url(#pfv-gold-h)" stroke-width="1.5" vector-effect="non-scaling-stroke" />
      <polygon points="246,6 266,6 238,194 218,194" fill="rgba(255,232,165,0.028)" />
    </svg>
    <svg class="pf-cn pf-cn-tl" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M2,22 L2,9 L9,2 L22,2" fill="none" stroke="#f5d988" stroke-width="2" />
      <path d="M5.5,18 L5.5,10.5 L10.5,5.5 L18,5.5" fill="none" stroke="rgba(255,236,180,0.42)" stroke-width="1" />
      <polygon points="8,8 11,5 14,8 11,11" fill="#e63946" stroke="#fff2c4" stroke-width="0.9" />
    </svg>
    <svg class="pf-cn pf-cn-tr" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M22,22 L22,9 L15,2 L2,2" fill="none" stroke="#f5d988" stroke-width="2" />
      <path d="M18.5,18 L18.5,10.5 L13.5,5.5 L6,5.5" fill="none" stroke="rgba(255,236,180,0.42)" stroke-width="1" />
      <polygon points="16,8 13,5 10,8 13,11" fill="#e63946" stroke="#fff2c4" stroke-width="0.9" />
    </svg>
    <svg class="pf-cn pf-cn-bl" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M2,2 L2,15 L9,22 L22,22" fill="none" stroke="#d4a446" stroke-width="1.8" />
      <polygon points="8,16 10.5,13.5 13,16 10.5,18.5" fill="#d8a848" />
    </svg>
    <svg class="pf-cn pf-cn-br" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M22,2 L22,15 L15,22 L2,22" fill="none" stroke="#d4a446" stroke-width="1.8" />
      <polygon points="16,16 13.5,13.5 11,16 13.5,18.5" fill="#d8a848" />
    </svg>
    ${withCrest ? `
    <svg class="pf-card-crest" viewBox="0 0 96 18" aria-hidden="true">
      <path d="M2,15 L26,15 L36,5 L60,5 L70,15 L94,15" fill="#14100d" stroke="url(#pfv-gold-h)" stroke-width="1.6" />
      <path d="M14,15 L31,15 L39,7.5 L57,7.5 L65,15 L82,15" fill="none" stroke="rgba(255,238,184,0.38)" stroke-width="0.9" />
      <polygon points="48,1 54,7 48,13 42,7" fill="#e63946" stroke="#fff2c4" stroke-width="1.15" />
      <polygon points="29,12.5 32.5,15 29,17.5 25.5,15" fill="#f3ce6f" />
      <polygon points="67,12.5 70.5,15 67,17.5 63.5,15" fill="#f3ce6f" />
    </svg>` : ''}
  `;
}

function _pfSecHeaderSvg(title, sub) {
  return `
    <div class="pf-sec-head">
      <svg class="pf-sec-sigil" viewBox="0 0 22 14" aria-hidden="true">
        <path d="M1,7 L6,2 L12,7 L6,12 Z" fill="#e63946" stroke="#fff0be" stroke-width="1.1" />
        <path d="M12,7 L21,7" stroke="#e5bc60" stroke-width="1.4" />
        <polygon points="15,4.5 17.5,7 15,9.5 12.5,7" fill="#f3ce6f" />
      </svg>
      <span class="pf-sec-label">${title}</span>
      <svg class="pf-sec-line" viewBox="0 0 200 10" preserveAspectRatio="none" aria-hidden="true">
        <line x1="0" y1="5" x2="200" y2="5" stroke="url(#pfv-line-fade)" stroke-width="1.4" vector-effect="non-scaling-stroke" />
        <polygon points="4,2 7,5 4,8 1,5" fill="#fff0be" />
      </svg>
      <small class="pf-sec-sub">${sub}</small>
    </div>
  `;
}

function _pfBezelPlateSvg(strokeCol = '#e5bc60', accentCol = '#e63946') {
  return `
    <svg class="pf-bezel-svg" viewBox="0 0 260 44" preserveAspectRatio="none" aria-hidden="true">
      <path d="M9,2 L251,2 L258,9 L258,35 L251,42 L9,42 L2,35 L2,9 Z" fill="url(#pfv-obs-deep)" stroke="${strokeCol}" stroke-opacity="0.62" stroke-width="1.4" vector-effect="non-scaling-stroke" />
      <path d="M11,5 L249,5 L254,10 L254,34 L249,39 L11,39 L6,34 L6,10 Z" fill="none" stroke="rgba(255,232,165,0.14)" stroke-width="0.85" vector-effect="non-scaling-stroke" />
      <path d="M2,11 L2,33" stroke="${accentCol}" stroke-width="2.6" vector-effect="non-scaling-stroke" />
      <line x1="12" y1="2" x2="54" y2="2" stroke="#fff2c4" stroke-width="1.7" vector-effect="non-scaling-stroke" />
      <line x1="206" y1="2" x2="248" y2="2" stroke="#fff2c4" stroke-width="1.7" vector-effect="non-scaling-stroke" />
    </svg>
  `;
}

function _pfVectorBtnSvg(variant = 'gold') {
  const fill = variant === 'gold' ? 'url(#pfv-btn-gold)' : (variant === 'crimson' ? 'url(#pfv-btn-crim)' : 'url(#pfv-obs)');
  const stroke = variant === 'gold' ? '#fff2c4' : (variant === 'crimson' ? '#f3ce6f' : 'rgba(229,188,96,0.72)');
  const gem = variant === 'crimson' ? '#ffd95a' : '#e63946';
  return `
    <svg class="pf-btn-svg" viewBox="0 0 130 38" preserveAspectRatio="none" aria-hidden="true">
      <path d="M8,2 L122,2 L128,8 L128,30 L122,36 L8,36 L2,30 L2,8 Z" fill="${fill}" stroke="${stroke}" stroke-width="1.4" vector-effect="non-scaling-stroke" />
      <path d="M10,5 L120,5 L124,9 L124,29 L120,33 L10,33 L6,29 L6,9 Z" fill="none" stroke="rgba(255,244,200,0.28)" stroke-width="0.85" vector-effect="non-scaling-stroke" />
      <line x1="12" y1="2" x2="118" y2="2" stroke="#fff4c6" stroke-width="1.6" vector-effect="non-scaling-stroke" />
      <polygon points="65,0.4 68.2,3.4 65,6.4 61.8,3.4" fill="${gem}" stroke="#fff4c6" stroke-width="0.7" />
    </svg>
  `;
}

function _pfRecordTileSvg(accentCol = '#e5bc60') {
  return `
    <svg class="pf-tile-svg" viewBox="0 0 170 76" preserveAspectRatio="none" aria-hidden="true">
      <path d="M10,2 L160,2 L168,10 L168,66 L160,74 L10,74 L2,66 L2,10 Z" fill="url(#pfv-obs-deep)" stroke="rgba(216,170,78,0.42)" stroke-width="1.3" vector-effect="non-scaling-stroke" />
      <path d="M12,5 L158,5 L164,11 L164,65 L158,71 L12,71 L6,65 L6,11 Z" fill="none" stroke="rgba(255,228,162,0.10)" stroke-width="0.8" vector-effect="non-scaling-stroke" />
      <path d="M2,18 L2,10 L10,2 L26,2" fill="none" stroke="${accentCol}" stroke-width="2" vector-effect="non-scaling-stroke" />
      <path d="M168,58 L168,66 L160,74 L144,74" fill="none" stroke="${accentCol}" stroke-width="1.6" vector-effect="non-scaling-stroke" />
      <polygon points="154,7 158,11 154,15 150,11" fill="${accentCol}" opacity="0.85" />
    </svg>
  `;
}

function _pfStatRowSvg() {
  return `
    <svg class="pf-stat-svg" viewBox="0 0 170 36" preserveAspectRatio="none" aria-hidden="true">
      <path d="M6,2 L164,2 L168,6 L162,34 L6,34 L2,30 L2,6 Z" fill="url(#pfv-obs-deep)" stroke="rgba(216,170,78,0.38)" stroke-width="1.2" vector-effect="non-scaling-stroke" />
      <line x1="2" y1="7" x2="2" y2="29" stroke="#e5bc60" stroke-width="2.6" vector-effect="non-scaling-stroke" />
      <line x1="10" y1="2" x2="156" y2="2" stroke="rgba(255,236,180,0.42)" stroke-width="1" vector-effect="non-scaling-stroke" />
    </svg>
  `;
}

function _pfHeroCardSvg(tierCol = '#e5bc60') {
  return `
    <svg class="pf-hcard-svg" viewBox="0 0 180 74" preserveAspectRatio="none" aria-hidden="true">
      <path d="M10,2 L170,2 L178,10 L178,64 L170,72 L10,72 L2,64 L2,10 Z" fill="url(#pfv-obs)" stroke="${tierCol}" stroke-opacity="0.62" stroke-width="1.4" vector-effect="non-scaling-stroke" />
      <path d="M12,5 L168,5 L174,11 L174,63 L168,69 L12,69 L6,63 L6,11 Z" fill="none" stroke="rgba(255,236,180,0.14)" stroke-width="0.85" vector-effect="non-scaling-stroke" />
      <line x1="14" y1="2" x2="166" y2="2" stroke="${tierCol}" stroke-width="2" vector-effect="non-scaling-stroke" />
      <path d="M2,18 L2,10 L10,2 L20,2 M178,56 L178,64 L170,72 L160,72" fill="none" stroke="#fff2c4" stroke-width="1.7" vector-effect="non-scaling-stroke" />
    </svg>
  `;
}

function _pfOctPortFrameSvg(strokeCol = 'url(#pfv-gold-d)', gemCol = '#e63946') {
  return `
    <svg class="pf-oct-svg" viewBox="0 0 64 64" aria-hidden="true">
      <polygon points="15,3 49,3 61,15 61,49 49,61 15,61 3,49 3,15" fill="none" stroke="#140e0a" stroke-width="3.6" />
      <polygon points="15,3 49,3 61,15 61,49 49,61 15,61 3,49 3,15" fill="none" stroke="${strokeCol}" stroke-width="2" />
      <polygon points="17,6.5 47,6.5 57.5,17 57.5,47 47,57.5 17,57.5 6.5,47 6.5,17" fill="none" stroke="rgba(255,236,180,0.34)" stroke-width="0.9" />
      <path d="M3,23 L3,15 L15,3 L23,3 M61,23 L61,15 L49,3 L41,3 M3,41 L3,49 L15,61 L23,61 M61,41 L61,49 L49,61 L41,61" fill="none" stroke="#fff2c4" stroke-width="1.7" />
      <polygon points="32,0.5 36.2,4.7 32,8.9 27.8,4.7" fill="${gemCol}" stroke="#fff2c4" stroke-width="1" />
      <polygon points="32,57.5 34.8,60.3 32,63.1 29.2,60.3" fill="#f3d27a" />
    </svg>
  `;
}

function _pfPillVectorSvg(strokeCol = 'rgba(229,188,96,0.52)') {
  return `
    <svg class="pf-pill-svg" viewBox="0 0 140 28" preserveAspectRatio="none" aria-hidden="true">
      <path d="M8,1.5 L132,1.5 L138.5,14 L132,26.5 L8,26.5 L1.5,14 Z" fill="url(#pfv-obs-deep)" stroke="${strokeCol}" stroke-width="1.25" vector-effect="non-scaling-stroke" />
      <line x1="12" y1="1.5" x2="128" y2="1.5" stroke="rgba(255,240,190,0.45)" stroke-width="1.1" vector-effect="non-scaling-stroke" />
    </svg>
  `;
}

function renderProfileModal(stats) {
  const prof = ensureProfileState();
  const avHero = getProfileAvatarHero();
  const promoInfo = typeof getPromoRankInfo === 'function' ? getPromoRankInfo(state.promoRank || 0) : { rank: 0, name: 'INITIATE', atkMult: 1 };
  const rankCrestSrc = (promoInfo.rank > 0 && window.__A[`rank_crest_${promoInfo.rank}.png`]) || window.__A['ico_trophy.png'];
  const wt = typeof getWorldTier === 'function' ? getWorldTier(state.chapter || 1) : { short: 'NRM', name: 'NORMAL', color: '#c8d2e8' };

  const sb = typeof SupabaseOnline !== 'undefined' ? SupabaseOnline.getStatus() : { status: 'offline', userId: '' };
  const fullUid = sb.userId || 'UNBOUND';
  const shortUid = sb.userId ? `${sb.userId.slice(0, 8)}-${sb.userId.slice(-6)}` : 'GUEST · UNBOUND';
  const stClass = sb.status === 'online' ? 'is-online' : (sb.status === 'auth_required' || sb.status === 'sql_missing' ? 'is-warn' : '');
  const stStroke = sb.status === 'online' ? '#4dffb8' : (sb.status === 'auth_required' || sb.status === 'sql_missing' ? '#ffd95a' : '#8d99b5');
  const stLabel = sb.status === 'online' ? 'ONLINE' : (sb.status === 'auth_required' ? 'SIGN IN' : (sb.status === 'sql_missing' ? 'MAINTENANCE' : 'OFFLINE'));

  const unlockedHeroes = HERO_ROSTER
    .map((h, idx) => ({ hero: h, idx }))
    .filter(({ hero, idx }) => hero && isHeroUnlocked(idx));
  const totalStars = unlockedHeroes.reduce((sum, { idx }) => sum + ((state.heroProg[idx] && state.heroProg[idx].stars) || 1), 0);

  const wb = state.worldBoss || { bestDmg: 0, bestGrade: '-' };
  const xm = state.xmasTower || { bestFloor: 0, totalClears: 0 };
  const lt = state.lifetime || { kills: 0, bosses: 0, dungeons: 0 };

  const eqW = state.gears.find(g => g.id === state.equippedWeaponId && g.count > 0);
  const eqA = state.gears.find(g => g.id === state.equippedArmorId && g.count > 0);
  const eqRelics = (Array.isArray(state.equippedRelics) ? state.equippedRelics : [])
    .map(rid => {
      const def = typeof RELIC_CATALOG !== 'undefined' ? RELIC_CATALOG.find(r => r.id === rid) : null;
      return def ? { def, lv: (state.relics && state.relics[rid]) || 1 } : null;
    })
    .filter(Boolean);

  const rlBonus = typeof getRelicBonuses === 'function' ? getRelicBonuses() : { atkPct: 0, critDmg: 0, bossDmg: 0 };
  const codex = stats.codex || { atkPct: 0 };
  const ct = stats.ct || { atkPct: 0 };
  const syn = stats.syn || { atkPct: 0 };

  const safeName = String(prof.name || 'COMMANDER').replace(/[<>&"]/g, '');

  const avatarOptsHtml = [
    `<button type="button" class="pf-av-opt ${!prof.avatarHeroId ? 'active' : ''}" data-pf-av="">
      <span class="pf-av-oct">
        <span class="pf-oct-win"><img src="${getActiveHero().portrait}" alt="Auto" /></span>
        ${_pfOctPortFrameSvg(!prof.avatarHeroId ? '#ffd95a' : 'rgba(216,170,78,0.55)', !prof.avatarHeroId ? '#e63946' : '#c89638')}
      </span>
      <span>AUTO</span>
    </button>`,
    ...unlockedHeroes.map(({ hero }) => {
      const isAct = prof.avatarHeroId === hero.id;
      return `
        <button type="button" class="pf-av-opt ${isAct ? 'active' : ''}" data-pf-av="${hero.id}">
          <span class="pf-av-oct">
            <span class="pf-oct-win"><img src="${hero.portrait}" alt="${hero.shortName || hero.name}" style="${hero.tintFilter ? `filter:${hero.tintFilter};` : ''}" /></span>
            ${_pfOctPortFrameSvg(isAct ? '#ffd95a' : 'rgba(216,170,78,0.55)', isAct ? '#e63946' : '#c89638')}
          </span>
          <span>${hero.shortName || hero.name}</span>
        </button>
      `;
    })
  ].join('');

  const squadSlotsHtml = [0, 1, 2].map((slotIdx) => {
    const heroIdx = state.partySlots[slotIdx];
    const hero = (typeof heroIdx === 'number' && HERO_ROSTER[heroIdx] && isHeroUnlocked(heroIdx)) ? HERO_ROSTER[heroIdx] : null;
    if (!hero) {
      return `
        <div class="pf-hero-slot is-empty">
          ${_pfHeroCardSvg('rgba(216,170,78,0.32)')}
          <svg class="pf-empty-sigil" viewBox="0 0 28 28" aria-hidden="true">
            <polygon points="14,2 26,14 14,26 2,14" fill="none" stroke="rgba(229,188,96,0.55)" stroke-width="1.4" stroke-dasharray="3 2" />
            <path d="M14,9 L14,19 M9,14 L19,14" stroke="rgba(229,188,96,0.6)" stroke-width="1.5" />
          </svg>
          <span class="pf-empty-txt">SLOT 0${slotIdx + 1}</span>
        </div>`;
    }
    const hp = state.heroProg[heroIdx] || { lv: 1, stars: 1 };
    const tierLbl = String(hero.tier || 'ssr').toUpperCase();
    const tierCol = hero.entryColor || '#e5bc60';
    const starStr = '★'.repeat(Math.max(1, Math.min(5, hp.stars || 1)));
    return `
      <button type="button" class="pf-hero-slot" data-pf-hero="${heroIdx}" style="--tc:${tierCol};" title="Inspect ${hero.name} in Hero Shrine">
        ${_pfHeroCardSvg(tierCol)}
        <span class="pf-hero-oct">
          <span class="pf-oct-win"><img src="${hero.portrait}" alt="${hero.name}" style="${hero.tintFilter ? `filter:${hero.tintFilter};` : ''}" /></span>
          ${_pfOctPortFrameSvg(tierCol, '#e63946')}
        </span>
        <div class="pf-hero-meta">
          <div class="pf-hero-name">${hero.shortName || hero.name}</div>
          <div class="pf-hero-sub"><em class="pf-tier-tag">${tierLbl}</em> · LV.${hp.lv || 1}</div>
          <div class="pf-hero-stars">${starStr}</div>
        </div>
      </button>
    `;
  }).join('');

  const loadoutHtml = [
    eqW ? `<span class="pf-loadout-chip">${_pfPillVectorSvg('rgba(229,188,96,0.55)')}<span class="pf-lo-ico"><svg class="pf-lo-ico-svg" viewBox="0 0 26 26" aria-hidden="true"><polygon points="6,1.5 20,1.5 24.5,6 24.5,20 20,24.5 6,24.5 1.5,20 1.5,6" fill="#0d0a09" stroke="#e5bc60" stroke-width="1.3" /></svg><img src="${eqW.icon}" alt="Weapon" /></span><span class="pf-lo-txt">${eqW.name}</span><small>${String(eqW.tier).replace('_plus', '+').toUpperCase()}</small></span>` : '',
    eqA ? `<span class="pf-loadout-chip">${_pfPillVectorSvg('rgba(229,188,96,0.55)')}<span class="pf-lo-ico"><svg class="pf-lo-ico-svg" viewBox="0 0 26 26" aria-hidden="true"><polygon points="6,1.5 20,1.5 24.5,6 24.5,20 20,24.5 6,24.5 1.5,20 1.5,6" fill="#0d0a09" stroke="#e5bc60" stroke-width="1.3" /></svg><img src="${eqA.icon}" alt="Armor" /></span><span class="pf-lo-txt">${eqA.name}</span><small>${String(eqA.tier).replace('_plus', '+').toUpperCase()}</small></span>` : '',
    ...eqRelics.map(({ def, lv }) => `<span class="pf-loadout-chip">${_pfPillVectorSvg(def.color || '#5df2ff')}<span class="pf-lo-ico"><svg class="pf-lo-ico-svg" viewBox="0 0 26 26" aria-hidden="true"><polygon points="6,1.5 20,1.5 24.5,6 24.5,20 20,24.5 6,24.5 1.5,20 1.5,6" fill="#0d0a09" stroke="${def.color || '#5df2ff'}" stroke-width="1.3" /></svg><img src="${window.__A[def.icon] || ''}" alt="${def.name}" /></span><span class="pf-lo-txt">${def.name}</span><small>LV.${lv}</small></span>`)
  ].filter(Boolean).join('') || `<span class="pf-loadout-chip">${_pfPillVectorSvg()}<span class="pf-lo-txt">NO RELICS EQUIPPED</span></span>`;

  modalBody.innerHTML = `
    <div class="pf-root">
      ${_pfSharedSvgDefs()}
      <div class="pf-bg-pattern" aria-hidden="true"></div>
      <div class="pf-shell">
        <!-- LEFT COLUMN: CUSTOM VECTOR HUNTER LICENSE -->
        <section class="pf-card pf-left">
          ${_pfPanelVectorFrame(true)}
          <div class="pf-card-inner">
            <div class="pf-kicker-row">
              <span class="pf-kicker">HUNTER LICENSE</span>
              <button type="button" class="pf-status-pill ${stClass}" id="pf-btn-status" title="Open Account & Save Sync">
                ${_pfPillVectorSvg(stStroke)}
                <span class="pf-status-dot"></span>
                <span class="pf-status-txt">${stLabel}</span>
              </button>
            </div>

            <div class="pf-avatar-stage">
              <div class="pf-avatar-pedestal" id="pf-avatar-toggle" title="Click to change Profile Avatar">
                <svg class="pf-avatar-halo-svg" viewBox="0 0 144 144" aria-hidden="true">
                  <g class="pf-halo-orbit">
                    <circle cx="72" cy="72" r="66" fill="none" stroke="url(#pfv-gold-d)" stroke-width="1.25" stroke-dasharray="7 5" opacity="0.72" />
                    <circle cx="72" cy="72" r="62" fill="none" stroke="rgba(255,236,180,0.22)" stroke-width="0.8" stroke-dasharray="2 8" />
                    <circle cx="72" cy="6" r="3.4" fill="#5df2ff" stroke="#0d0a09" stroke-width="1" />
                    <circle cx="72" cy="6" r="1.3" fill="#e6fdff" />
                    <circle cx="138" cy="72" r="3.4" fill="#c084fc" stroke="#0d0a09" stroke-width="1" />
                    <circle cx="138" cy="72" r="1.3" fill="#f5e6ff" />
                    <circle cx="72" cy="138" r="3.4" fill="#4dffb8" stroke="#0d0a09" stroke-width="1" />
                    <circle cx="72" cy="138" r="1.3" fill="#e2fff3" />
                    <circle cx="6" cy="72" r="3.4" fill="#ffd95a" stroke="#0d0a09" stroke-width="1" />
                    <circle cx="6" cy="72" r="1.3" fill="#fff8d6" />
                    <circle cx="118.7" cy="25.3" r="1.7" fill="#70e4ff" opacity="0.85" />
                    <circle cx="118.7" cy="118.7" r="1.7" fill="#d59bff" opacity="0.85" />
                    <circle cx="25.3" cy="118.7" r="1.7" fill="#4dffb8" opacity="0.85" />
                    <circle cx="25.3" cy="25.3" r="1.7" fill="#ffe082" opacity="0.85" />
                  </g>
                </svg>
                <span class="pf-avatar-main-oct">
                  <span class="pf-oct-win">
                    <img class="pf-avatar-img" src="${avHero.portrait}" alt="${avHero.name}" style="${avHero.tintFilter ? `filter:${avHero.tintFilter};` : ''}" />
                    <span class="pf-avatar-edit-tag">${_pfAvatarDrawerOpen ? 'CLOSE' : 'CHANGE'}</span>
                  </span>
                  <svg class="pf-avatar-crest-svg" viewBox="0 0 112 112" aria-hidden="true">
                    <polygon points="24,4 88,4 108,24 108,88 88,108 24,108 4,88 4,24" fill="none" stroke="#140e0a" stroke-width="4.8" />
                    <polygon points="24,4 88,4 108,24 108,88 88,108 24,108 4,88 4,24" fill="none" stroke="url(#pfv-gold-d)" stroke-width="2.6" />
                    <polygon points="27,9.5 85,9.5 102.5,27 102.5,85 85,102.5 27,102.5 9.5,85 9.5,27" fill="none" stroke="rgba(255,238,184,0.36)" stroke-width="1.05" />
                    <path d="M4,36 L4,24 L24,4 L36,4 M108,36 L108,24 L88,4 L76,4 M4,76 L4,88 L24,108 L36,108 M108,76 L108,88 L88,108 L76,108" fill="none" stroke="#fff4c8" stroke-width="2.4" />
                    <polygon points="56,0.5 62.5,7 56,13.5 49.5,7" fill="#e63946" stroke="#fff2c4" stroke-width="1.3" />
                    <polygon points="56,101 60.5,105.5 56,110 51.5,105.5" fill="#f3d27a" stroke="#18120c" stroke-width="0.9" />
                    <polygon points="1,56 5,52 9,56 5,60" fill="#e5bc60" />
                    <polygon points="111,56 107,52 103,56 107,60" fill="#e5bc60" />
                  </svg>
                </span>
              </div>

              <div class="pf-rank-ribbon">
                <svg class="pf-ribbon-wing" viewBox="0 0 22 30" aria-hidden="true">
                  <path d="M22,2 L12,2 L2,15 L12,28 L22,28 Z" fill="#18120e" stroke="url(#pfv-gold-d)" stroke-width="1.5" />
                  <polygon points="7,15 11.5,11 15,15 11.5,19" fill="#e63946" stroke="#fff2c4" stroke-width="0.85" />
                </svg>
                <div class="pf-rank-body">
                  <img src="${rankCrestSrc}" alt="Rank" />
                  <span>RANK ${promoInfo.rank} · ${promoInfo.name}</span>
                </div>
                <svg class="pf-ribbon-wing" viewBox="0 0 22 30" aria-hidden="true">
                  <g transform="translate(22,0) scale(-1,1)">
                    <path d="M22,2 L12,2 L2,15 L12,28 L22,28 Z" fill="#18120e" stroke="url(#pfv-gold-d)" stroke-width="1.5" />
                    <polygon points="7,15 11.5,11 15,15 11.5,19" fill="#e63946" stroke="#fff2c4" stroke-width="0.85" />
                  </g>
                </svg>
              </div>
            </div>

            <div class="pf-name-box">
              <div class="pf-input-wrap">
                ${_pfBezelPlateSvg('#e5bc60', '#e63946')}
                <input class="pf-name-input" id="pf-name-input" type="text" maxlength="18" value="${safeName}" placeholder="COMMANDER NAME" aria-label="Commander Name" />
              </div>
              <button type="button" class="pf-vbtn gold" id="pf-btn-save-name">
                ${_pfVectorBtnSvg('gold')}
                <span>SAVE</span>
              </button>
            </div>

            <div class="pf-uid-row">
              ${_pfBezelPlateSvg('#5df2ff', '#5df2ff')}
              <div class="pf-uid-meta">
                <span class="pf-uid-lbl">PLAYER ID</span>
                <span class="pf-uid-val" title="${fullUid}">${shortUid}</span>
              </div>
              <button type="button" class="pf-vbtn ghost" id="pf-btn-copy-uid">
                ${_pfVectorBtnSvg('ghost')}
                <span>COPY</span>
              </button>
            </div>

            <div class="pf-cloud-actions">
              <button type="button" class="pf-vbtn ghost" id="pf-btn-cloud">
                ${_pfVectorBtnSvg('ghost')}
                <span>ACCOUNT</span>
              </button>
              <button type="button" class="pf-vbtn crimson" id="pf-btn-shrine">
                ${_pfVectorBtnSvg('crimson')}
                <span>HERO SHRINE</span>
              </button>
            </div>

            <div class="pf-avatar-drawer ${_pfAvatarDrawerOpen ? 'open' : ''}" id="pf-avatar-drawer">
              ${_pfSecHeaderSvg('SELECT AVATAR', `${unlockedHeroes.length}/${HERO_ROSTER.length}`)}
              <div class="pf-avatar-grid">${avatarOptsHtml}</div>
            </div>
          </div>
        </section>

        <!-- RIGHT COLUMN: WINGED VECTOR CP PLAQUE + VECTOR DOSSIER PANELS -->
        <section class="pf-right">
          <div class="pf-cp-wrap">
            <div class="pf-cp-banner">
              <svg class="pf-cp-plate-svg" viewBox="0 0 560 68" preserveAspectRatio="none" aria-hidden="true">
                <rect x="0" y="6" width="560" height="56" fill="url(#pfv-cp-bg)" />
                <line x1="0" y1="6.5" x2="560" y2="6.5" stroke="url(#pfv-gold-h)" stroke-width="2.4" vector-effect="non-scaling-stroke" />
                <line x1="0" y1="61.5" x2="560" y2="61.5" stroke="url(#pfv-gold-h)" stroke-width="2" vector-effect="non-scaling-stroke" />
                <rect x="6" y="11" width="548" height="46" fill="none" stroke="rgba(255,228,162,0.22)" stroke-width="0.9" vector-effect="non-scaling-stroke" />
                <polygon points="340,11 358,11 336,57 318,57" fill="rgba(255,232,165,0.05)" />
              </svg>
              <svg class="pf-cp-wing pf-cp-wing-l" viewBox="0 0 28 68" preserveAspectRatio="none" aria-hidden="true">
                <path d="M28,6 L14,6 L6,15 L2,34 L6,53 L14,62 L28,62 L28,55 L15,55 L10.5,34 L15,13 L28,13 Z" fill="#14100d" stroke="url(#pfv-gold-d)" stroke-width="1.6" />
                <path d="M28,4 L12,4 L3,15 L7,19 L14,10 L28,10 Z" fill="url(#pfv-gold-d)" />
                <path d="M28,64 L12,64 L3,53 L7,49 L14,58 L28,58 Z" fill="url(#pfv-gold-d)" />
                <polygon points="4.5,34 9.5,29 13,34 9.5,39" fill="#e63946" stroke="#fff2c4" stroke-width="0.95" />
              </svg>
              <svg class="pf-cp-wing pf-cp-wing-r" viewBox="0 0 28 68" preserveAspectRatio="none" aria-hidden="true">
                <g transform="translate(28,0) scale(-1,1)">
                  <path d="M28,6 L14,6 L6,15 L2,34 L6,53 L14,62 L28,62 L28,55 L15,55 L10.5,34 L15,13 L28,13 Z" fill="#14100d" stroke="url(#pfv-gold-d)" stroke-width="1.6" />
                  <path d="M28,4 L12,4 L3,15 L7,19 L14,10 L28,10 Z" fill="url(#pfv-gold-d)" />
                  <path d="M28,64 L12,64 L3,53 L7,49 L14,58 L28,58 Z" fill="url(#pfv-gold-d)" />
                  <polygon points="4.5,34 9.5,29 13,34 9.5,39" fill="#e63946" stroke="#fff2c4" stroke-width="0.95" />
                </g>
              </svg>
              <div class="pf-cp-left">
                <span class="pf-cp-lbl">TOTAL COMBAT POWER</span>
                <span class="pf-cp-num">${fmtNum(stats.cp)}</span>
              </div>
              <div class="pf-cp-pills">
                <span class="pf-crest-chip">${_pfPillVectorSvg('rgba(229,188,96,0.72)')}<span class="pf-chip-txt">STAGE <b>${stageLabel()}</b> · ${wt.short}</span></span>
                <span class="pf-crest-chip cyan">${_pfPillVectorSvg('rgba(93,242,255,0.68)')}<span class="pf-chip-txt">SQUAD <b>LV.${state.level || state.stage || 1}</b></span></span>
              </div>
            </div>
          </div>

          <div class="pf-card">
            ${_pfPanelVectorFrame(false)}
            <div class="pf-card-inner">
              ${_pfSecHeaderSvg('ENDGAME RECORDS', 'CAREER DOSSIER')}
              <div class="pf-rec-grid">
                <div class="pf-rec-tile">
                  ${_pfRecordTileSvg('#e5bc60')}
                  <span class="pf-rec-lbl">MAX STAGE</span>
                  <span class="pf-rec-val">${stageLabel()}</span>
                  <span class="pf-rec-sub">${wt.name} REALM</span>
                </div>
                <div class="pf-rec-tile">
                  ${_pfRecordTileSvg('#5df2ff')}
                  <span class="pf-rec-lbl">XMAS TOWER ∞</span>
                  <span class="pf-rec-val cyan">FLOOR ${xm.bestFloor || 0}</span>
                  <span class="pf-rec-sub">${fmtNum(state.xmasCookies || 0)} COOKIES</span>
                </div>
                <div class="pf-rec-tile">
                  ${_pfRecordTileSvg('#ff5c7c')}
                  <span class="pf-rec-lbl">WORLD BOSS</span>
                  <span class="pf-rec-val crimson">${wb.bestGrade || '-'}</span>
                  <span class="pf-rec-sub">BEST ${fmtNum(wb.bestDmg || 0)}</span>
                </div>
                <div class="pf-rec-tile">
                  ${_pfRecordTileSvg('#4dffb8')}
                  <span class="pf-rec-lbl">HERO ROSTER</span>
                  <span class="pf-rec-val emerald">${unlockedHeroes.length} / ${HERO_ROSTER.length}</span>
                  <span class="pf-rec-sub">${totalStars}★ TOTAL STARS</span>
                </div>
                <div class="pf-rec-tile">
                  ${_pfRecordTileSvg('#e5bc60')}
                  <span class="pf-rec-lbl">MONSTERS SLAIN</span>
                  <span class="pf-rec-val">${fmtNum(state.totalKills || lt.kills || 0)}</span>
                  <span class="pf-rec-sub">FORGE LV.${state.summonLv || 1}</span>
                </div>
                <div class="pf-rec-tile">
                  ${_pfRecordTileSvg('#d59bff')}
                  <span class="pf-rec-lbl">BOSSES & RAIDS</span>
                  <span class="pf-rec-val">${fmtNum(lt.bosses || 0)} / ${fmtNum(lt.dungeons || 0)}</span>
                  <span class="pf-rec-sub">CLEARS RECORDED</span>
                </div>
              </div>
            </div>
          </div>

          <div class="pf-card">
            ${_pfPanelVectorFrame(false)}
            <div class="pf-card-inner">
              ${_pfSecHeaderSvg('COMBAT STAT BREAKDOWN', `ACTIVE: ${(getActiveHero().shortName || getActiveHero().name).toUpperCase()}`)}
              <div class="pf-stat-grid">
                <div class="pf-stat-cell">${_pfStatRowSvg()}<span>ATK</span><b>${fmtNum(stats.atk)}</b></div>
                <div class="pf-stat-cell">${_pfStatRowSvg()}<span>MAX HP</span><b>${fmtNum(stats.maxHp)}</b></div>
                <div class="pf-stat-cell">${_pfStatRowSvg()}<span>CRIT RATE</span><b>${(stats.critChance * 100).toFixed(1)}%</b></div>
                <div class="pf-stat-cell">${_pfStatRowSvg()}<span>CRIT DMG</span><b>${Math.round(stats.critMult * 100)}%</b></div>
                <div class="pf-stat-cell">${_pfStatRowSvg()}<span>ATK SPD</span><b>${stats.atkSpeed.toFixed(2)}×</b></div>
                <div class="pf-stat-cell">${_pfStatRowSvg()}<span>BOSS DMG</span><b>${Math.round((stats.bossDmgMult || 1) * 100)}%</b></div>
              </div>
              <div class="pf-bonus-row">
                <span class="pf-bonus-pill">${_pfPillVectorSvg()}<span>RANK ATK ×${(promoInfo.atkMult || 1).toFixed(2)}</span></span>
                <span class="pf-bonus-pill">${_pfPillVectorSvg()}<span>CODEX +${Math.round((codex.atkPct || 0) * 100)}%</span></span>
                <span class="pf-bonus-pill">${_pfPillVectorSvg()}<span>TRAITS +${Math.round((ct.atkPct || 0) * 100)}%</span></span>
                <span class="pf-bonus-pill">${_pfPillVectorSvg()}<span>RELICS +${Math.round((rlBonus.atkPct || 0) * 100)}%</span></span>
                <span class="pf-bonus-pill">${_pfPillVectorSvg()}<span>SYNERGY +${Math.round((syn.atkPct || 0) * 100)}%</span></span>
              </div>
            </div>
          </div>

          <div class="pf-card">
            ${_pfPanelVectorFrame(false)}
            <div class="pf-card-inner">
              ${_pfSecHeaderSvg('ACTIVE SQUAD SHOWCASE', 'TAP HERO TO INSPECT')}
              <div class="pf-squad-grid">${squadSlotsHtml}</div>
              <div class="pf-loadout-row">${loadoutHtml}</div>
            </div>
          </div>
        </section>
      </div>
    </div>
  `;

  const saveName = () => {
    const inp = document.getElementById('pf-name-input');
    if (!inp) return;
    const cleaned = String(inp.value || '').replace(/[<>&"]/g, '').trim().slice(0, 18) || 'COMMANDER';
    prof.name = cleaned;
    inp.value = cleaned;
    playSfx('coin');
    saveGameState();
    if (typeof SupabaseOnline !== 'undefined' && SupabaseOnline.isOnlineReady()) {
      SupabaseOnline.syncLeaderboardProfile({ force: true }).catch(() => {});
    }
    showToast(`Profile name updated: ${cleaned}`);
  };

  const saveNameBtn = document.getElementById('pf-btn-save-name');
  if (saveNameBtn) saveNameBtn.addEventListener('click', saveName);

  const nameInp = document.getElementById('pf-name-input');
  if (nameInp) {
    nameInp.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') { ev.preventDefault(); saveName(); }
    });
  }

  const avToggle = document.getElementById('pf-avatar-toggle');
  if (avToggle) {
    avToggle.addEventListener('click', () => {
      _pfAvatarDrawerOpen = !_pfAvatarDrawerOpen;
      playSfx('coin');
      renderModalContent('profile');
    });
  }

  modalBody.querySelectorAll('[data-pf-av]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const hid = btn.dataset.pfAv || null;
      prof.avatarHeroId = hid;
      _pfAvatarDrawerOpen = false;
      syncHudProfileAvatar();
      playSfx('coin');
      saveGameState();
      if (typeof SupabaseOnline !== 'undefined' && SupabaseOnline.isOnlineReady()) {
        SupabaseOnline.syncLeaderboardProfile({ force: true }).catch(() => {});
      }
      showToast(hid ? 'Profile avatar updated!' : 'Avatar set to Auto (Active Hero)');
      renderModalContent('profile');
    });
  });

  const copyUidBtn = document.getElementById('pf-btn-copy-uid');
  if (copyUidBtn) {
    copyUidBtn.addEventListener('click', () => {
      const val = sb.userId || 'OFFLINE';
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(val).catch(() => {});
        }
      } catch (e) {}
      playSfx('coin');
      showToast(sb.userId ? `Player ID copied: ${sb.userId.slice(0, 12)}…` : 'Sign in via Account to bind your Player ID!');
    });
  }

  const openCloud = () => { playSfx('coin'); openModal('cloud'); };
  const statusBtn = document.getElementById('pf-btn-status');
  if (statusBtn) statusBtn.addEventListener('click', openCloud);
  const cloudBtn = document.getElementById('pf-btn-cloud');
  if (cloudBtn) cloudBtn.addEventListener('click', openCloud);

  const shrineBtn = document.getElementById('pf-btn-shrine');
  if (shrineBtn) {
    shrineBtn.addEventListener('click', () => {
      playSfx('coin');
      openModal('hero');
    });
  }

  modalBody.querySelectorAll('[data-pf-hero]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const hIdx = Number(btn.dataset.pfHero);
      if (Number.isFinite(hIdx) && HERO_ROSTER[hIdx]) {
        state.selectedHeroModalIdx = hIdx;
        state.heroSubTab = 'shrine';
        playSfx('coin');
        openModal('hero');
      }
    });
  });
}
