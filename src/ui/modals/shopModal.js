// Modal renderer for "shop" (Summon & Supply) tab — Banner Rail + Full-Bleed Swipeable Hero Banner Stage.
'use strict';

let _smBannerRaf = null;
let _smBannerBurstUntil = 0;
let _smBannerKeyHandler = null;

function stopSummonBannerPreview() {
  if (_smBannerRaf) {
    cancelAnimationFrame(_smBannerRaf);
    _smBannerRaf = null;
  }
  _smBannerBurstUntil = 0;
  if (_smBannerKeyHandler && typeof window !== 'undefined') {
    window.removeEventListener('keydown', _smBannerKeyHandler);
    _smBannerKeyHandler = null;
  }
}

function triggerSummonBannerBurst() {
  _smBannerBurstUntil = performance.now() + 920;
}

function startSummonBannerPreview(hero, isLocked = false) {
  if (_smBannerRaf) {
    cancelAnimationFrame(_smBannerRaf);
    _smBannerRaf = null;
  }
  const cv = document.getElementById('sm2-banner-canvas');
  if (!cv || !hero) return;
  const c = cv.getContext('2d');
  if (!c) return;
  if (typeof ensureHeroSprites === 'function') ensureHeroSprites(hero);
  const hSpr = hero.sprites || { idle: 'zackIdle', run: 'zackRun', burst: 'zackBurst' };
  const hFC = hero.frameCounts || { idle: 4, run: 4, burst: 4 };
  const cfg = hero.scaleCfg || (typeof DEFAULT_HERO_SCALE !== 'undefined' ? DEFAULT_HERO_SCALE : { idle: 0.59, burst: 0.56 });
  const cssW = 340;
  const cssH = 260;
  const dpr = Math.max(2, Math.min(window.devicePixelRatio || 1, 3));
  if (cv.width !== Math.round(cssW * dpr) || cv.height !== Math.round(cssH * dpr)) {
    cv.width = Math.round(cssW * dpr);
    cv.height = Math.round(cssH * dpr);
  }
  const startTs = performance.now();

  function drawFrame(now) {
    if (activeModal !== 'shop' || (state.shopSubTab !== 'hero_banner' && state.shopSubTab !== 'xmas_banner') || !document.getElementById('sm2-banner-canvas')) {
      _smBannerRaf = null;
      return;
    }
    _smBannerRaf = requestAnimationFrame(drawFrame);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, cssW, cssH);
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'high';

    const cx = cssW * 0.52;
    const footY = cssH * 0.84;
    const isBurst = now < _smBannerBurstUntil;
    const st = isBurst ? 'burst' : 'idle';
    const sheet = IMGS[hSpr[st]] || IMGS[hSpr.idle];
    const frames = hFC[st] || 4;
    const fps = isBurst ? 7.8 : 5.4;
    const elapsed = (now - startTs) / 1000;
    const idlePingPong = [0, 1, 2, 3, 2, 1];
    const fIdx = (!isBurst && frames === 4)
      ? idlePingPong[Math.floor(elapsed * fps) % idlePingPong.length]
      : (Math.floor(elapsed * fps) % frames);

    if (typeof drawHeroSignatureCircle === 'function') {
      drawHeroSignatureCircle(c, hero.id, cx, footY, now, {
        scaleMult: isBurst ? 1.48 : 1.32,
        squishY: 0.42,
        alphaMult: isLocked ? 0.52 : 0.92
      });
    }

    if (sheet && sheet.complete && sheet.naturalWidth) {
      const hd = typeof _getHdHeroSheet === 'function' ? _getHdHeroSheet(sheet, frames) : null;
      const rawFw = hd ? hd.rawFw : (sheet.naturalWidth / frames);
      const rawFh = hd ? hd.rawFh : sheet.naturalHeight;
      const footCxRatio = hd ? hd.footCxRatio : 0.5;
      const footBottomRatio = hd ? hd.footBottomRatio : 0.968;

      const baseIdleCfg = cfg.idle || 0.59;
      const maxIdleSc = Math.min((cssW * 0.94) / 240, (footY * 0.96) / 192);
      const idleSc = Math.min(baseIdleCfg * 1.68, maxIdleSc);
      const sc = idleSc * ((cfg[st] || baseIdleCfg) / baseIdleCfg);
      const dw = rawFw * sc;
      const dh = rawFh * sc;
      const drawOffsetX = -dw * footCxRatio;
      const drawOffsetY = -dh * footBottomRatio;

      const breathSy = !isBurst ? (1 + Math.sin(now * 0.0042) * 0.014) : 1;
      const breathSx = !isBurst ? (1 - Math.sin(now * 0.0042) * 0.006) : 1;

      c.save();
      const shRx = Math.max(26, dw * 0.18);
      const shRy = 7;
      c.translate(cx, footY + 1);
      c.scale(1, shRy / shRx);
      const shGrad = c.createRadialGradient(0, 0, 2, 0, 0, shRx);
      shGrad.addColorStop(0, 'rgba(6, 4, 3, 0.62)');
      shGrad.addColorStop(1, 'rgba(6, 4, 3, 0)');
      c.fillStyle = shGrad;
      c.beginPath();
      c.arc(0, 0, shRx, 0, Math.PI * 2);
      c.fill();
      c.restore();

      c.save();
      const filters = [];
      if (hero.tintFilter) filters.push(hero.tintFilter);
      if (isLocked) filters.push('brightness(0.68) saturate(0.75)');
      if (filters.length) c.filter = filters.join(' ');
      c.translate(cx, footY);
      c.scale(breathSx, breathSy);
      if (hd) {
        c.drawImage(hd.canvas, fIdx * hd.fw, 0, hd.fw, hd.fh, drawOffsetX, drawOffsetY, dw, dh);
      } else {
        c.drawImage(sheet, fIdx * rawFw, 0, rawFw, rawFh, drawOffsetX, drawOffsetY, dw, dh);
      }
      c.restore();
    }
  }
  _smBannerRaf = requestAnimationFrame(drawFrame);
}

function _smTierBadge(tier, size = 'xs', extraCls = '') {
  if (typeof renderTierBadgeHtml === 'function') {
    return renderTierBadgeHtml(tier, size, extraCls);
  }
  const lbl = String(tier || 'ssr').replace('_plus', '+').toUpperCase();
  return `<span class="sm2-tier-fallback">${lbl}</span>`;
}

function _smGetBannerHeroes() {
  const tierLookup = Object.fromEntries(HERO_BANNER_TIERS.map(t => [t.key, t]));
  const entries = [];
  HERO_ROSTER.forEach((h, idx) => {
    if (!h || !h.unlock || h.unlock.type !== 'banner' || h.tier !== 'god') return;
    const tierObj = tierLookup[h.tier] || HERO_BANNER_TIERS[HERO_BANNER_TIERS.length - 1];
    const sq = (h.bonuses && h.bonuses.squad) || {};
    const sqParts = [];
    if (sq.atkPct) sqParts.push(`ATK +${Math.round(sq.atkPct * 100)}%`);
    if (sq.hpPct) sqParts.push(`HP +${Math.round(sq.hpPct * 100)}%`);
    if (sq.crit) sqParts.push(`CRIT +${Math.round(sq.crit * 100)}%`);
    if (sq.critDmg) sqParts.push(`CRIT DMG +${Math.round(sq.critDmg * 100)}%`);
    if (sq.haste) sqParts.push(`HASTE +${Math.round(sq.haste * 100)}%`);
    const passives = (h.passives || []).map(p => `★${p.starReq} ${p.name}`);
    entries.push({
      key: h.id,
      tierKey: tierObj.key,
      idx,
      hero: h,
      tierObj,
      sqParts,
      passives
    });
  });
  return entries;
}

function _smFmtRate(pct) {
  const n = Number(pct || 0);
  if (n <= 0) return '0%';
  if (n < 0.001) return `${Number(n.toFixed(4))}%`;
  if (n < 0.01) return `${Number(n.toFixed(3))}%`;
  if (n < 1) return `${Number(n.toFixed(2))}%`;
  return `${Number(n.toFixed(4))}%`;
}

function _smBuildForgeRatesOverlayHtml(rates) {
  const tiersDesc = [...GEAR_TIERS].reverse();
  return `
    <div class="sm2-rates-panel" role="dialog" aria-label="Gear Forge Drop Rates">
      <div class="sm2-rates-head">
        <div>
          <span class="sm2-rates-title">GEAR FORGE DROP RATES</span>
          <span class="sm2-rates-sub">FORGE LV.${state.summonLv} / 20 · ALL 9 TIERS UNLOCKED FROM LV.1</span>
        </div>
        <button class="sm2-rates-close" id="btn-sm-rates-close" aria-label="Close Rates">✕</button>
      </div>
      <div class="sm2-rates-list">
        ${tiersDesc.map(t => {
          const pct = rates[t.key] || 0;
          const barW = Math.min(100, Math.max(pct > 0 ? 3 : 0, Math.round(pct * 2.2)));
          return `
            <div class="sm2-rate-row" style="--tc:${t.color}">
              ${_smTierBadge(t.key, 'xs', 'sm2-rate-tier-svg')}
              <div class="sm2-rate-bar-wrap">
                <div class="sm2-rate-track"><div class="sm2-rate-fill" style="width:${barW}%;background:${t.color}"></div></div>
              </div>
              <span class="sm2-rate-pct">${_smFmtRate(pct)}</span>
            </div>`;
        }).join('')}
      </div>
      <div class="sm2-rates-foot">No tier locks — all 9 relic tiers drop from Lv.1. Raising Forge Lv boosts high-tier &amp; Rank IV–V odds.</div>
    </div>`;
}

function _smBuildHeroRatesOverlayHtml(hbRates, topT) {
  const tiersDesc = [...HERO_BANNER_TIERS].reverse();
  const lootRate = hbRates.loot || (typeof HERO_BANNER_LOOT_RATE !== 'undefined' ? HERO_BANNER_LOOT_RATE : 88.389);
  return `
    <div class="sm2-rates-panel" role="dialog" aria-label="Hero Banner Drop Rates">
      <div class="sm2-rates-head">
        <div>
          <span class="sm2-rates-title">HERO BANNER DROP RATES</span>
          <span class="sm2-rates-sub">OPEN POOL (NO STAGE LOCK) · HARD PITY ${HERO_BANNER_PITY_MAX.toLocaleString()} GUARANTEES TARGET GOD HERO</span>
        </div>
        <button class="sm2-rates-close" id="btn-sm-rates-close" aria-label="Close Rates">✕</button>
      </div>
      <div class="sm2-rates-list">
        ${tiersDesc.map(t => {
          const pct = hbRates[t.key] || 0;
          const poolNames = getHeroBannerPoolForTier(t.key)
            .map(i => HERO_ROSTER[i] && HERO_ROSTER[i].shortName)
            .filter(Boolean)
            .join(', ');
          const barW = Math.min(100, Math.max(pct > 0 ? 3 : 0, Math.round(pct * 4)));
          return `
            <div class="sm2-rate-row is-hero" style="--tc:${t.color}">
              ${_smTierBadge(t.key, 'xs', 'sm2-rate-tier-svg')}
              <div class="sm2-rate-hero-col">
                <div class="sm2-rate-track"><div class="sm2-rate-fill" style="width:${barW}%;background:${t.color}"></div></div>
                <span class="sm2-rate-pool" title="${poolNames}">${poolNames || 'HERO POOL'}</span>
              </div>
              <span class="sm2-rate-pct">${_smFmtRate(pct)}</span>
            </div>`;
        }).join('')}
        <div class="sm2-rate-row is-hero" style="--tc:#ffd95a">
          <span class="sm2-rate-loot-tag">LOOT</span>
          <div class="sm2-rate-hero-col">
            <div class="sm2-rate-track"><div class="sm2-rate-fill" style="width:100%;background:#e5bc60"></div></div>
            <span class="sm2-rate-pool">Gold Pouch (44.389%) · Relic Shards (28%) · Royal Chest (10%) · Dungeon Key (6%)</span>
          </div>
          <span class="sm2-rate-pct">${_smFmtRate(lootRate)}</span>
        </div>
      </div>
      <div class="sm2-rates-foot">Select a GOD hero before pulling to guarantee that hero at ${HERO_BANNER_PITY_MAX.toLocaleString()} Pity. Standard LR+–SSR drops do not reset GOD Pity. Duplicate heroes upgrade ★1–★5; maxed ★5 heroes grant +2 LV &amp; +35 Relic Shards.</div>
    </div>`;
}

function _smBuildXmasRatesOverlayHtml(xmasEntries) {
  const xRates = typeof getXmasBannerRates === 'function'
    ? getXmasBannerRates()
    : { xmas: 0.0001, god: 0.001, 'lr+': 0.01, lr: 0.1, 'ur+': 0.5, ur: 1.0, ssr: 10.0, loot: 88.3889 };
  const tiersDesc = [...HERO_BANNER_TIERS].reverse();
  const xmasNames = (xmasEntries || []).map(x => x.hero.name).join(', ');
  const xmasSlash = (xmasEntries || []).map(x => x.hero.name).join(' / ');
  return `
    <div class="sm2-rates-panel" role="dialog" aria-label="Christmas Banner Drop Rates">
      <div class="sm2-rates-head">
        <div>
          <span class="sm2-rates-title">CHRISTMAS 2026 EVENT BANNER RATES</span>
          <span class="sm2-rates-sub">SAME GOD–SSR POOL &amp; RATES AS HERO BANNER · + XMAS (20×) AT ${_smFmtRate(xRates.xmas)} · PITY ${XMAS_BANNER_PITY_MAX.toLocaleString()} GUARANTEES TARGET XMAS</span>
        </div>
        <button class="sm2-rates-close" id="btn-sm-rates-close" aria-label="Close Rates">✕</button>
      </div>
      <div class="sm2-rates-list">
        <div class="sm2-rate-row is-hero" style="--tc:#38f2c8">
          ${_smTierBadge('xmas', 'xs', 'sm2-rate-tier-svg')}
          <div class="sm2-rate-hero-col">
            <div class="sm2-rate-track"><div class="sm2-rate-fill" style="width:3%;background:linear-gradient(90deg,#38f2c8,#c084fc)"></div></div>
            <span class="sm2-rate-pool" title="${xmasNames}">${xmasNames} (75% Selected Target · 100% at ${XMAS_BANNER_PITY_MAX.toLocaleString()} Pity)</span>
          </div>
          <span class="sm2-rate-pct">${_smFmtRate(xRates.xmas)}</span>
        </div>
        ${tiersDesc.map(t => {
          const pct = xRates[t.key] || 0;
          const poolNames = getHeroBannerPoolForTier(t.key)
            .map(i => HERO_ROSTER[i] && HERO_ROSTER[i].shortName)
            .filter(Boolean)
            .join(', ');
          const barW = Math.min(100, Math.max(pct > 0 ? 3 : 0, Math.round(pct * 4)));
          return `
            <div class="sm2-rate-row is-hero" style="--tc:${t.color}">
              ${_smTierBadge(t.key, 'xs', 'sm2-rate-tier-svg')}
              <div class="sm2-rate-hero-col">
                <div class="sm2-rate-track"><div class="sm2-rate-fill" style="width:${barW}%;background:${t.color}"></div></div>
                <span class="sm2-rate-pool" title="${poolNames}">${poolNames || 'HERO POOL'}</span>
              </div>
              <span class="sm2-rate-pct">${_smFmtRate(pct)}</span>
            </div>`;
        }).join('')}
        <div class="sm2-rate-row is-hero" style="--tc:#6beeff">
          <span class="sm2-rate-loot-tag is-winter">LOOT</span>
          <div class="sm2-rate-hero-col">
            <div class="sm2-rate-track"><div class="sm2-rate-fill" style="width:100%;background:linear-gradient(90deg,#38f2c8,#6beeff)"></div></div>
            <span class="sm2-rate-pool">Frost Shards · Winter Gold · Frost Gems · Bonus X-Mas Cookie Jackpots</span>
          </div>
          <span class="sm2-rate-pct">${_smFmtRate(xRates.loot)}</span>
        </div>
      </div>
      <div class="sm2-rates-foot">Select ${xmasSlash} before pulling to guarantee that hero at ${XMAS_BANNER_PITY_MAX.toLocaleString()} Pity. Standard GOD–SSR drops do not reset XMAS Pity.</div>
    </div>`;
}

function _smBuildHeroSpotlightHtml(feat, hbRates) {
  const fHero = feat.hero;
  const fOwned = isHeroUnlocked(feat.idx);
  const fRate = hbRates[feat.tierKey] || 0;
  const statusPill = fOwned
    ? '<span class="sm2-sp-status is-owned">OWNED</span>'
    : `<span class="sm2-sp-status is-open">OPEN · ${_smFmtRate(fRate)}</span>`;

  const skillsHtml = (fHero.skills || []).slice(0, 5).map(sk => `
    <div class="sm2-sk-pip" title="${sk.name || 'Skill'}">
      <img src="${sk.icon}" alt="${sk.name || ''}" />
    </div>`).join('');

  return `
    <!-- Full-Bleed Dramatic Key-Art Portrait Watermark Backdrop -->
    <div class="sm2-keyart-bg" aria-hidden="true">
      <img class="sm2-keyart-port" src="${fHero.portrait}" alt="" />
      <div class="sm2-keyart-aura"></div>
      <div class="sm2-keyart-vignette"></div>
    </div>

    <!-- Left Editorial Banner Typography Overlay -->
    <div class="sm2-banner-copy">
      <div class="sm2-bc-badges">
        ${_smTierBadge(feat.tierObj.key, 'md', 'sm2-bc-tier-svg')}
        ${statusPill}
      </div>
      <h2 class="sm2-bc-name">${fHero.name}</h2>
      <div class="sm2-bc-role">${fHero.role}</div>

      ${skillsHtml ? `<div class="sm2-skill-strip">${skillsHtml}</div>` : ''}

      <div class="sm2-bc-stats">
        <div class="sm2-bc-line">
          <span class="sm2-bc-k">SQUAD AURA</span>
          <b class="sm2-bc-v">${feat.sqParts.join(' · ') || 'CORE COMBATANT'}</b>
        </div>
        <div class="sm2-bc-line">
          <span class="sm2-bc-k">PASSIVES</span>
          <span class="sm2-bc-v is-muted">${feat.passives.join(' · ') || 'AWAKENED SKILLS'}</span>
        </div>
      </div>
    </div>

    <!-- Right-Center Full Live Animated Hero on Signature Circle -->
    <div class="sm2-banner-hero-stage" id="sm2-banner-hero-stage" title="Click hero to preview Burst skill">
      <canvas class="sm2-banner-canvas" id="sm2-banner-canvas" width="340" height="260"></canvas>
      <span class="sm2-banner-tap-hint">CLICK HERO · PREVIEW BURST</span>
    </div>`;
}

function renderShopModal(stats, tab) {
  stopSummonBannerPreview();
  if (!state.shopSubTab) state.shopSubTab = 'summon';
  const subTab = state.shopSubTab;
  const nextExp = 20 + state.summonLv * 18;
  const expPct = state.summonLv >= 20 ? 100 : Math.min(100, Math.round((state.summonExp / nextExp) * 100));
  const rates = getForgeRates(state.summonLv);
  const topUnlockedTier = GEAR_TIERS[GEAR_TIERS.length - 1];
  const totalTickets = Object.values(state.dungeons || {}).reduce((acc, d) => acc + (d.tickets || 0), 0);

  const hbRates = getHeroBannerRates(state.stage);
  const topHeroTier = getHighestUnlockedHeroBannerTier(state.stage);
  const bannerEntries = _smGetBannerHeroes();
  const rawFeat = state.heroBannerFeatured || (bannerEntries[0] && bannerEntries[0].key) || 'omega_zero';
  let curFeatIdx = bannerEntries.findIndex(e => e.key === rawFeat || e.tierKey === rawFeat);
  if (curFeatIdx < 0) curFeatIdx = 0;
  const feat = bannerEntries[curFeatIdx] || null;
  if (feat && state.heroBannerFeatured !== feat.key) {
    state.heroBannerFeatured = feat.key;
  }
  const pityCur = state.heroBannerPity || 0;
  const pityPct = Math.min(100, Number(((pityCur / HERO_BANNER_PITY_MAX) * 100).toFixed(2)));
  const lastHeroRes = Array.isArray(state.lastHeroBannerResults) ? state.lastHeroBannerResults.slice(0, 10) : [];

  const xmasIds = (typeof XMAS_BANNER_HERO_IDS !== 'undefined' && Array.isArray(XMAS_BANNER_HERO_IDS))
    ? XMAS_BANNER_HERO_IDS
    : [XMAS_BANNER_HERO_ID];
  const xmasEntries = xmasIds.map((hid) => {
    const idx = HERO_ROSTER.findIndex(h => h && h.id === hid);
    if (idx < 0) return null;
    const h = HERO_ROSTER[idx];
    const sq = (h.bonuses && h.bonuses.squad) || {};
    const sqParts = ['TIER 20× STAT'];
    if (sq.atkPct) sqParts.push(`ATK +${Math.round(sq.atkPct * 100)}%`);
    if (sq.crit) sqParts.push(`CRIT +${Math.round(sq.crit * 100)}%`);
    if (sq.critDmg) sqParts.push(`CRIT DMG +${Math.round(sq.critDmg * 100)}%`);
    else if (sq.haste) sqParts.push(`HASTE +${Math.round(sq.haste * 100)}%`);
    const accent = h.entryColor || '#38f2c8';
    return {
      key: h.id,
      tierKey: 'xmas',
      idx,
      hero: h,
      tierObj: { key: 'xmas', label: 'XMAS', color: accent },
      sqParts,
      passives: (h.passives || []).map(p => `★${p.starReq} ${p.name}`)
    };
  }).filter(Boolean);
  const rawXmasFeat = typeof getXmasBannerFeaturedId === 'function' ? getXmasBannerFeaturedId() : (state.xmasBannerFeatured || XMAS_BANNER_HERO_ID);
  let curXmasIdx = xmasEntries.findIndex(e => e.key === rawXmasFeat);
  if (curXmasIdx < 0) curXmasIdx = 0;
  const xmasFeat = xmasEntries[curXmasIdx] || null;
  const xmasHeroIdx = xmasFeat ? xmasFeat.idx : -1;
  const xmasHero = xmasFeat ? xmasFeat.hero : null;
  const xmasCookies = state.xmasCookies || 0;
  const xmasPityCur = state.xmasBannerPity || 0;
  const xmasPityPct = Math.min(100, Number(((xmasPityCur / XMAS_BANNER_PITY_MAX) * 100).toFixed(2)));
  const lastXmasRes = Array.isArray(state.lastXmasBannerResults) ? state.lastXmasBannerResults.slice(0, 10) : [];

  const topWep = state.gears.find(g => g.slot === 'weapon' && g.tier === topUnlockedTier.key && g.rank === 5)
    || state.gears.find(g => g.slot === 'weapon' && g.tier === topUnlockedTier.key);
  const topArm = state.gears.find(g => g.slot === 'armor' && g.tier === topUnlockedTier.key && g.rank === 5)
    || state.gears.find(g => g.slot === 'armor' && g.tier === topUnlockedTier.key);

  const doSummon = (times, costDia) => {
    if (state.diamond < costDia) { showToast('Not enough Diamonds!'); return; }
    const _execSummon = (srv) => {
      if (!srv || !srv.serverAuthoritative) state.diamond -= costDia;
      const curRates = getForgeRates(state.summonLv);
      const counts = {};
      const rollOrder = ['god', 'lr_plus', 'lr', 'ur_plus', 'ur', 'ssr', 'epic', 'rare', 'common'];
      for (let i = 0; i < times; i++) {
        let r = Math.random() * 100;
        let tier = 'common';
        for (const tk of rollOrder) {
          const p = curRates[tk] || 0;
          if (p <= 0) continue;
          if (r < p) { tier = tk; break; }
          r -= p;
        }
        const rankRoll = Math.random() + Math.min(0.28, (state.summonLv - 1) * 0.015);
        const rankPick = rankRoll > 1.06 ? 5 : (rankRoll > 0.88 ? 4 : (rankRoll > 0.64 ? 3 : (rankRoll > 0.36 ? 2 : 1)));
        const pool = state.gears.filter(g => g.tier === tier && g.rank === rankPick);
        const pick = pool[Math.floor(Math.random() * pool.length)] || state.gears.find(g => g.tier === tier);
        if (pick) {
          pick.count++;
          counts[pick.id] = (counts[pick.id] || 0) + 1;
        }
      }
      state.summonExp += times;
      while (state.summonLv < 20 && state.summonExp >= (20 + state.summonLv * 18)) {
        state.summonExp -= (20 + state.summonLv * 18);
        state.summonLv++;
      }
      state.lastSummonResults = Object.entries(counts).map(([id, cnt]) => ({
        gear: state.gears.find(g => g.id === Number(id)),
        cnt
      })).sort((a, b) => b.gear.id - a.gear.id);
      if (typeof invalidateStatsCache === 'function') invalidateStatsCache();
      addQuestProgress('summon', times);
      recordActivity('summons', times);
      saveGameState();
      syncHud();
      if (typeof updateNavBadges === 'function') updateNavBadges();
      renderModalContent('shop');
      if (typeof pushCombatLog === 'function') {
        const highTiers = new Set(['ssr', 'ur', 'ur_plus', 'lr', 'lr_plus', 'god']);
        state.lastSummonResults.forEach(r => {
          if (r.gear && highTiers.has(r.gear.tier)) {
            const tLbl = r.gear.tier.replace('_plus', '+').toUpperCase();
            pushCombatLog('drop', `SUMMON: <span class="tel-tier-${r.gear.tier}">${r.cnt}× ${r.gear.name} [${tLbl}]</span>`);
          }
        });
      }
      openSummonRevealPopup(state.lastSummonResults, times, false, (t, c) => doSummon(t, c));
    };
    if (typeof SupabaseOnline !== 'undefined' && SupabaseOnline.isOnlineReady()) {
      SupabaseOnline.spendVerified('gear_summon', { diamond: costDia }, { times }, _execSummon);
    } else {
      _execSummon({ serverAuthoritative: false });
    }
  };

  const bgImgSrc = subTab === 'xmas_banner'
    ? window.__A['xmas_sky_bg.png']
    : (subTab === 'hero_banner' ? window.__A['hero_shrine_bg.png'] : window.__A['shop_relic_vault_bg.png']);

  const topbarPlateSvg = `
    <svg class="sm2-topbar-svg" viewBox="0 0 920 52" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="sm2TbBg" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#2c2119" stop-opacity="0.90"/>
          <stop offset="52%" stop-color="#19130e" stop-opacity="0.92"/>
          <stop offset="100%" stop-color="#0e0a08" stop-opacity="0.95"/>
        </linearGradient>
        <linearGradient id="sm2TbGold" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#875f22"/>
          <stop offset="16%" stop-color="#e5bc60"/>
          <stop offset="50%" stop-color="#fff4c6"/>
          <stop offset="84%" stop-color="#e5bc60"/>
          <stop offset="100%" stop-color="#875f22"/>
        </linearGradient>
      </defs>
      <path d="M12,2 L908,2 L918,12 L918,40 L908,50 L12,50 L2,40 L2,12 Z" fill="url(#sm2TbBg)" stroke="rgba(224,178,88,0.65)" stroke-width="1.4"/>
      <path d="M14,5.5 L906,5.5 L914.5,14 L914.5,38 L906,46.5 L14,46.5 L5.5,38 L5.5,14 Z" fill="none" stroke="rgba(255,228,162,0.18)" stroke-width="0.85"/>
      <line x1="14" y1="2" x2="906" y2="2" stroke="url(#sm2TbGold)" stroke-width="2.1"/>
      <line x1="22" y1="50" x2="898" y2="50" stroke="rgba(216,170,78,0.48)" stroke-width="1.3"/>
      <line x1="2.5" y1="14" x2="2.5" y2="38" stroke="#e63946" stroke-width="2.8"/>
    </svg>`;

  const cornerSvg = `
    <svg class="sm2-orn sm2-orn-tl" viewBox="0 0 20 20" aria-hidden="true"><path d="M1,18 L1,6 L6,1 L18,1" fill="none" stroke="#f5d988" stroke-width="1.9"/><polygon points="7,7 9.5,4.5 12,7 9.5,9.5" fill="#e63946" stroke="#fff4cc" stroke-width="0.65"/></svg>
    <svg class="sm2-orn sm2-orn-tr" viewBox="0 0 20 20" aria-hidden="true"><path d="M19,18 L19,6 L14,1 L2,1" fill="none" stroke="#f5d988" stroke-width="1.9"/><polygon points="13,7 10.5,4.5 8,7 10.5,9.5" fill="#e63946" stroke="#fff4cc" stroke-width="0.65"/></svg>
    <svg class="sm2-orn sm2-orn-bl" viewBox="0 0 20 20" aria-hidden="true"><path d="M1,2 L1,14 L6,19 L18,19" fill="none" stroke="#d4a446" stroke-width="1.8"/></svg>
    <svg class="sm2-orn sm2-orn-br" viewBox="0 0 20 20" aria-hidden="true"><path d="M19,2 L19,14 L14,19 L2,19" fill="none" stroke="#d4a446" stroke-width="1.8"/></svg>`;

  const headerTitle = subTab === 'summon'
    ? 'ASTRAL GEAR FORGE'
    : (subTab === 'xmas_banner'
      ? 'XMAS 2026 LIMITED BANNER'
      : (subTab === 'hero_banner' ? 'LIMITED HERO BANNER' : 'SANCTUARY SUPPLY'));
  const headerSub = subTab === 'summon'
    ? `WEAPONS & ARMOR · FORGE LV.${state.summonLv}/20`
    : (subTab === 'xmas_banner'
      ? `EXCLUSIVE EVENT SUMMON · X-MAS COOKIES · PITY ${xmasPityCur.toLocaleString()}/${XMAS_BANNER_PITY_MAX.toLocaleString()}`
      : (subTab === 'hero_banner'
        ? `SWIPE OR CLICK ARROWS TO SWITCH BANNER · GOD PITY ${pityCur.toLocaleString()}/${HERO_BANNER_PITY_MAX.toLocaleString()}`
        : 'INSTANT GOLD & DUNGEON TICKETS'));

  const quickLinkHtml = subTab === 'summon'
    ? `<button class="sm2-rail-link" id="btn-sm-jump-vault"><span>OPEN GEAR VAULT »</span></button>`
    : (subTab === 'xmas_banner'
      ? `<button class="sm2-rail-link is-xmas" id="btn-sm-jump-xmas"><span>FARM XMAS TOWER »</span></button>`
      : (subTab === 'hero_banner'
        ? `<button class="sm2-rail-link" id="btn-sm-jump-hero"><span>OPEN HERO SHRINE »</span></button>`
        : `<div class="sm2-rail-stage"><span>STAGE ${state.stage || 1}</span><b>SUPPLY OPEN</b></div>`));

  let stageHtml = '';
  if (subTab === 'summon') {
    stageHtml = `
      <div class="sm2-stage-top">
        <div class="sm2-forge-lv">
          <div class="sm2-forge-lv-row">
            <span class="sm2-lv-chip">FORGE LV.${state.summonLv}<small>/20</small></span>
            <span class="sm2-exp-lbl">${state.summonLv >= 20 ? 'MAX LEVEL' : `EXP ${state.summonExp} / ${nextExp}`}</span>
          </div>
          <div class="sm2-prog-track"><div class="sm2-prog-fill" style="width:${expPct}%"></div></div>
        </div>

        <div class="sm2-rate-strip">
          <div class="sm2-rate-mini">
            <span class="sm2-rm-k">GOD DROP</span>
            <div class="sm2-rm-v">
              ${_smTierBadge(topUnlockedTier.key, 'xs', 'sm2-rm-tier-svg')}
              <b style="color:${topUnlockedTier.color}">${_smFmtRate(rates[topUnlockedTier.key])}</b>
            </div>
          </div>
          <div class="sm2-rate-mini">
            <span class="sm2-rm-k">RELIC POOL</span>
            <div class="sm2-rm-v">
              <b class="gold">ALL 9 TIERS</b>
            </div>
          </div>
          <button class="sm2-rates-btn" id="btn-sm-rates-open" title="View Full Drop Rates">
            <span>RATES</span><i>ⓘ</i>
          </button>
        </div>
      </div>

      <div class="sm2-forge-showcase">
        <div class="sm2-forge-hero-banner" style="--tc:${topUnlockedTier.color}">
          <div class="sm2-fh-head">
            <span class="sm2-fh-kicker">CURRENT APEX RELIC POOL</span>
            ${_smTierBadge(topUnlockedTier.key, 'sm', 'sm2-fh-tier-svg')}
          </div>
          <div class="sm2-fh-cards">
            ${topWep ? `
              <div class="sm2-fh-card" style="background-image:url('${cardBgByTier(topWep.tier)}');--tc:${topUnlockedTier.color}">
                <span class="sm2-fh-slot">WEAPON V</span>
                <img class="sm2-fh-ico" src="${topWep.icon}" alt="${topWep.name}" />
                <span class="sm2-fh-name">${topWep.name}</span>
                <span class="sm2-fh-stat">+${fmtNum(Math.round((topWep.equipAtkPct || 0) * 100))}% ATK</span>
              </div>` : ''}
            ${topArm ? `
              <div class="sm2-fh-card" style="background-image:url('${cardBgByTier(topArm.tier)}');--tc:${topUnlockedTier.color}">
                <span class="sm2-fh-slot">ARMOR V</span>
                <img class="sm2-fh-ico" src="${topArm.icon}" alt="${topArm.name}" />
                <span class="sm2-fh-name">${topArm.name}</span>
                <span class="sm2-fh-stat">+${fmtNum(Math.round((topArm.equipHpPct || 0) * 100))}% HP</span>
              </div>` : ''}
          </div>
          <div class="sm2-fh-note">
            All 9 relic tiers open from <b>LV.1</b> · Raising Forge Lv boosts <b>SSR–GOD</b> &amp; Rank IV–V odds · Merge 5→1 in Vault
          </div>
        </div>
      </div>

      <div class="sm2-footer">
        <div class="sm2-foot-util">
          ${state.lastSummonResults.length > 0 ? `
            <button class="sm2-last-btn ns-pill-idle" id="btn-sv-last-reveal">
              <span>LAST PULL (${state.lastSummonResults.length})</span>
            </button>` : '<span class="sm2-foot-tip">5× SAME GEAR → EVOLVE IN VAULT</span>'}
        </div>
        <div class="sm2-foot-pulls">
          <button class="sm2-pull-btn ns-plate-ivory ${state.diamond < SHOP_PRICES.gear10 ? 'has-cost-short' : ''}" id="btn-summon-10" ${state.diamond < SHOP_PRICES.gear10 ? 'disabled' : ''}>
            <span class="sm2-pt">SUMMON ×10</span>
            <span class="sm2-pc ${state.diamond < SHOP_PRICES.gear10 ? 'cost-short' : ''}"><img src="${window.__A['cur_diamond.png']}" alt="D" /> ${SHOP_PRICES.gear10.toLocaleString()} DIA</span>
          </button>
          <button class="sm2-pull-btn ns-plate-gold ${state.diamond < SHOP_PRICES.gear30 ? 'has-cost-short' : ''}" id="btn-summon-30" ${state.diamond < SHOP_PRICES.gear30 ? 'disabled' : ''}>
            <span class="sm2-pt">SUMMON ×30</span>
            <span class="sm2-pc ${state.diamond < SHOP_PRICES.gear30 ? 'cost-short' : ''}"><img src="${window.__A['cur_diamond.png']}" alt="D" /> ${SHOP_PRICES.gear30.toLocaleString()} DIA</span>
          </button>
        </div>
      </div>

      <div class="sm2-rates-overlay" id="sm2-rates-overlay" hidden>
        ${_smBuildForgeRatesOverlayHtml(rates)}
      </div>`;
  } else if (subTab === 'hero_banner' && feat) {
    stageHtml = `
      <!-- FULL-BLEED SWIPEABLE CINEMATIC HERO BANNER VIEWPORT -->
      <div class="sm2-hero-banner-shell" id="sm2-hero-banner-shell" style="--tc:${feat.tierObj.color}">
        <!-- Floating Top HUD (Pity + Index + Rates Button) -->
        <div class="sm2-hb-float-top">
          <div class="sm2-pity-pill">
            <div class="sm2-pity-meta">
              <span class="sm2-lv-chip">GOD PITY ${pityCur.toLocaleString()}<small>/${HERO_BANNER_PITY_MAX.toLocaleString()}</small></span>
              <span class="sm2-pity-guar" id="sm2-hb-pity-guar">GUARANTEES <b>${feat.hero.name}</b> ${_smTierBadge('god', 'xs', 'sm2-rm-tier-svg')} AT ${HERO_BANNER_PITY_MAX.toLocaleString()}</span>
            </div>
            <div class="sm2-prog-track"><div class="sm2-prog-fill is-pity" style="width:${pityPct}%"></div></div>
          </div>

          <div class="sm2-hb-top-right">
            <span class="sm2-slide-idx" id="sm2-slide-idx">${String(curFeatIdx + 1).padStart(2, '0')} / ${String(bannerEntries.length).padStart(2, '0')}</span>
            <button class="sm2-rates-btn" id="btn-sm-rates-open" title="View Hero Banner Rates">
              <span>RATES</span><i>ⓘ</i>
            </button>
          </div>
        </div>

        <!-- Draggable / Swipeable Full Banner Art Slide -->
        <div class="sm2-banner-viewport" id="sm2-banner-viewport">
          <button class="sm2-nav-arrow is-prev" id="btn-hb-prev" aria-label="Previous GOD Banner" title="Previous GOD Banner">
            <svg viewBox="0 0 38 68" aria-hidden="true">
              <defs>
                <linearGradient id="sm2ArrG1" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stop-color="#fff4c4"/><stop offset="48%" stop-color="#e5bc60"/><stop offset="100%" stop-color="#8f5d18"/>
                </linearGradient>
                <linearGradient id="sm2ArrBg1" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stop-color="#2c2017" stop-opacity="0.94"/><stop offset="100%" stop-color="#130d0a" stop-opacity="0.88"/>
                </linearGradient>
              </defs>
              <path d="M2,14 L18,2 L34,12 L28,34 L34,56 L18,66 L2,54 Z" fill="url(#sm2ArrBg1)" stroke="url(#sm2ArrG1)" stroke-width="1.6"/>
              <path d="M6,16 L18,7 L29,14 L24,34 L29,54 L18,61 L6,52 Z" fill="none" stroke="rgba(255,232,168,0.22)" stroke-width="0.8"/>
              <polyline points="21,21 10,34 21,47" fill="none" stroke="url(#sm2ArrG1)" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
              <polyline points="21,24 13,34 21,44" fill="none" stroke="#fff9de" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
              <polygon points="24,34 27.5,30.5 31,34 27.5,37.5" fill="#e879f9" stroke="#fff4cc" stroke-width="0.65"/>
            </svg>
          </button>
          <div class="sm2-banner-slide" id="sm2-hero-spotlight" style="--tc:${feat.tierObj.color}">
            ${_smBuildHeroSpotlightHtml(feat, hbRates)}
          </div>
          <button class="sm2-nav-arrow is-next" id="btn-hb-next" aria-label="Next GOD Banner" title="Next GOD Banner">
            <svg viewBox="0 0 38 68" aria-hidden="true">
              <defs>
                <linearGradient id="sm2ArrG2" x1="100%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stop-color="#fff4c4"/><stop offset="48%" stop-color="#e5bc60"/><stop offset="100%" stop-color="#8f5d18"/>
                </linearGradient>
                <linearGradient id="sm2ArrBg2" x1="100%" y1="0%" x2="0%" y2="0%">
                  <stop offset="0%" stop-color="#2c2017" stop-opacity="0.94"/><stop offset="100%" stop-color="#130d0a" stop-opacity="0.88"/>
                </linearGradient>
              </defs>
              <path d="M36,14 L20,2 L4,12 L10,34 L4,56 L20,66 L36,54 Z" fill="url(#sm2ArrBg2)" stroke="url(#sm2ArrG2)" stroke-width="1.6"/>
              <path d="M32,16 L20,7 L9,14 L14,34 L9,54 L20,61 L32,52 Z" fill="none" stroke="rgba(255,232,168,0.22)" stroke-width="0.8"/>
              <polyline points="17,21 28,34 17,47" fill="none" stroke="url(#sm2ArrG2)" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
              <polyline points="17,24 25,34 17,44" fill="none" stroke="#fff9de" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
              <polygon points="14,34 10.5,30.5 7,34 10.5,37.5" fill="#e879f9" stroke="#fff4cc" stroke-width="0.65"/>
            </svg>
          </button>
        </div>

        <!-- GOD Sovereign 3-Hero Carousel Switcher -->
        <div class="sm2-carousel-bar" role="tablist" aria-label="Switch GOD Hero Banner">
          ${bannerEntries.map((fm, i) => {
            const owned = isHeroUnlocked(fm.idx);
            const active = i === curFeatIdx;
            return `
              <button class="sm2-av-pip ${active ? 'is-active' : ''} ${owned ? 'is-owned' : ''}"
                data-hb-feat="${fm.key}"
                style="--tc:${fm.tierObj.color}"
                title="${fm.hero.name} (GOD · ${_smFmtRate(hbRates.god)})">
                <span class="sm2-pip-port">
                  <img src="${fm.hero.portrait}" alt="${fm.hero.shortName}" loading="lazy" />
                  ${owned ? '<i class="sm2-av-own">★</i>' : ''}
                </span>
                <span class="sm2-pip-meta">
                  <b>${fm.hero.name}</b>
                  <small>${owned ? 'OWNED' : `GOD · ${_smFmtRate(hbRates.god)}`}</small>
                </span>
                <span class="sm2-av-bar" style="background:${fm.tierObj.color}"></span>
              </button>`;
          }).join('')}
        </div>

        <!-- Bottom Pull Footer -->
        <div class="sm2-footer">
          <div class="sm2-foot-util">
            ${lastHeroRes.length > 0 ? `
              <button class="sm2-last-btn ns-pill-idle" id="btn-hb-last-reveal">
                <span>LAST PULL (${lastHeroRes.length})</span>
              </button>` : '<span class="sm2-foot-tip">DRAG BANNER OR CLICK ‹ › TO SWITCH HERO</span>'}
          </div>
          <div class="sm2-foot-pulls">
            <button class="sm2-pull-btn ns-plate-ivory ${state.diamond < SHOP_PRICES.hero1 ? 'has-cost-short' : ''}" id="btn-hb-pull-1" ${state.diamond < SHOP_PRICES.hero1 ? 'disabled' : ''}>
              <span class="sm2-pt">1× HERO PULL</span>
              <span class="sm2-pc ${state.diamond < SHOP_PRICES.hero1 ? 'cost-short' : ''}"><img src="${window.__A['cur_diamond.png']}" alt="D" /> ${SHOP_PRICES.hero1.toLocaleString()} DIA</span>
            </button>
            <button class="sm2-pull-btn ns-plate-gold ${state.diamond < SHOP_PRICES.hero10 ? 'has-cost-short' : ''}" id="btn-hb-pull-10" ${state.diamond < SHOP_PRICES.hero10 ? 'disabled' : ''}>
              <span class="sm2-pt">10× HERO PULL</span>
              <span class="sm2-pc ${state.diamond < SHOP_PRICES.hero10 ? 'cost-short' : ''}"><img src="${window.__A['cur_diamond.png']}" alt="D" /> ${SHOP_PRICES.hero10.toLocaleString()} DIA</span>
            </button>
          </div>
        </div>
      </div>

      <div class="sm2-rates-overlay" id="sm2-rates-overlay" hidden>
        ${_smBuildHeroRatesOverlayHtml(hbRates, topHeroTier)}
      </div>`;
  } else if (subTab === 'xmas_banner' && xmasFeat && xmasHero) {
    const xAccent = xmasFeat.tierObj.color;
    stageHtml = `
      <div class="sm2-hero-banner-shell is-xmas-banner" id="sm2-hero-banner-shell" style="--tc:${xAccent}">
        <div class="sm2-hb-float-top">
          <div class="sm2-pity-pill">
            <div class="sm2-pity-meta">
              <span class="sm2-lv-chip">XMAS PITY ${xmasPityCur.toLocaleString()}<small>/${XMAS_BANNER_PITY_MAX.toLocaleString()}</small></span>
              <span class="sm2-pity-guar" id="sm2-xmas-pity-guar">GUARANTEES <b>${xmasHero.name} (XMAS · 20×)</b> AT ${XMAS_BANNER_PITY_MAX.toLocaleString()}</span>
            </div>
            <div class="sm2-prog-track"><div class="sm2-prog-fill is-pity" style="width:${xmasPityPct}%"></div></div>
          </div>

          <div class="sm2-hb-top-right">
            <span class="sm2-slide-idx" id="sm2-slide-idx">${String(curXmasIdx + 1).padStart(2, '0')} / ${String(xmasEntries.length).padStart(2, '0')}</span>
            <button class="sm2-rates-btn" id="btn-sm-rates-open" title="View Christmas Banner Rates">
              <span>RATES</span><i>ⓘ</i>
            </button>
          </div>
        </div>

        <div class="sm2-banner-viewport" id="sm2-banner-viewport">
          ${xmasEntries.length > 1 ? `
          <button class="sm2-nav-arrow is-prev" id="btn-xm-prev" aria-label="Previous XMAS Hero" title="Previous XMAS Hero">
            <svg viewBox="0 0 38 68" aria-hidden="true">
              <defs>
                <linearGradient id="sm2XmArrG1" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stop-color="#e0fff9"/><stop offset="48%" stop-color="#6beeff"/><stop offset="100%" stop-color="#38f2c8"/>
                </linearGradient>
                <linearGradient id="sm2XmArrBg1" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stop-color="#13252d" stop-opacity="0.94"/><stop offset="100%" stop-color="#0a131a" stop-opacity="0.88"/>
                </linearGradient>
              </defs>
              <path d="M2,14 L18,2 L34,12 L28,34 L34,56 L18,66 L2,54 Z" fill="url(#sm2XmArrBg1)" stroke="url(#sm2XmArrG1)" stroke-width="1.6"/>
              <polyline points="21,21 10,34 21,47" fill="none" stroke="url(#sm2XmArrG1)" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
              <polygon points="24,34 27.5,30.5 31,34 27.5,37.5" fill="#c084fc" stroke="#fff" stroke-width="0.65"/>
            </svg>
          </button>` : ''}
          <div class="sm2-banner-slide" id="sm2-hero-spotlight" style="--tc:${xAccent}">
            ${_smBuildHeroSpotlightHtml(xmasFeat, { xmas: typeof XMAS_BANNER_XMAS_RATE !== 'undefined' ? XMAS_BANNER_XMAS_RATE : 0.0001 })}
          </div>
          ${xmasEntries.length > 1 ? `
          <button class="sm2-nav-arrow is-next" id="btn-xm-next" aria-label="Next XMAS Hero" title="Next XMAS Hero">
            <svg viewBox="0 0 38 68" aria-hidden="true">
              <defs>
                <linearGradient id="sm2XmArrG2" x1="100%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stop-color="#e0fff9"/><stop offset="48%" stop-color="#6beeff"/><stop offset="100%" stop-color="#38f2c8"/>
                </linearGradient>
                <linearGradient id="sm2XmArrBg2" x1="100%" y1="0%" x2="0%" y2="0%">
                  <stop offset="0%" stop-color="#13252d" stop-opacity="0.94"/><stop offset="100%" stop-color="#0a131a" stop-opacity="0.88"/>
                </linearGradient>
              </defs>
              <path d="M36,14 L20,2 L4,12 L10,34 L4,56 L20,66 L36,54 Z" fill="url(#sm2XmArrBg2)" stroke="url(#sm2XmArrG2)" stroke-width="1.6"/>
              <polyline points="17,21 28,34 17,47" fill="none" stroke="url(#sm2XmArrG2)" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
              <polygon points="14,34 10.5,30.5 7,34 10.5,37.5" fill="#c084fc" stroke="#fff" stroke-width="0.65"/>
            </svg>
          </button>` : ''}
        </div>

        <div class="sm2-carousel-bar" role="tablist" aria-label="Switch XMAS 2026 Limited Hero">
          ${xmasEntries.map((xm, i) => {
            const owned = isHeroUnlocked(xm.idx);
            const active = i === curXmasIdx;
            return `
              <button class="sm2-av-pip ${active ? 'is-active' : ''} ${owned ? 'is-owned' : ''}"
                data-xm-feat="${xm.key}"
                style="--tc:${xm.tierObj.color}"
                title="${xm.hero.name} (XMAS · 20× STAT)">
                <span class="sm2-pip-port">
                  <img src="${xm.hero.portrait}" alt="${xm.hero.shortName}" loading="lazy" />
                  ${owned ? '<i class="sm2-av-own">★</i>' : ''}
                </span>
                <span class="sm2-pip-meta">
                  <b>${xm.hero.name}</b>
                  <small>${owned ? 'OWNED · 20×' : `XMAS · ${_smFmtRate(typeof XMAS_BANNER_XMAS_RATE !== 'undefined' ? XMAS_BANNER_XMAS_RATE : 0.0001)}`}</small>
                </span>
                <span class="sm2-av-bar" style="background:${xm.tierObj.color}"></span>
              </button>`;
          }).join('')}
        </div>

        <div class="sm2-footer">
          <div class="sm2-foot-util">
            ${lastXmasRes.length > 0 ? `
              <button class="sm2-last-btn ns-pill-idle" id="btn-xm-last-reveal">
                <span>LAST PULL (${lastXmasRes.length})</span>
              </button>` : `<span class="sm2-foot-tip">SWITCH TARGET HERO · ${xmasCookies.toLocaleString()} X-MAS COOKIES</span>`}
          </div>
          <div class="sm2-foot-pulls">
            <button class="sm2-pull-btn ns-plate-ivory ${xmasCookies < XMAS_BANNER_COST_1 ? 'has-cost-short' : ''}" id="btn-xm-pull-1" ${xmasCookies < XMAS_BANNER_COST_1 ? 'disabled' : ''}>
              <span class="sm2-pt">1× XMAS PULL</span>
              <span class="sm2-pc ${xmasCookies < XMAS_BANNER_COST_1 ? 'cost-short' : ''}"><img src="${window.__A['cur_xmas_cookie.png']}" alt="C" /> ${XMAS_BANNER_COST_1} COOKIE</span>
            </button>
            <button class="sm2-pull-btn ns-plate-gold ${xmasCookies < XMAS_BANNER_COST_10 ? 'has-cost-short' : ''}" id="btn-xm-pull-10" ${xmasCookies < XMAS_BANNER_COST_10 ? 'disabled' : ''}>
              <span class="sm2-pt">10× XMAS PULL</span>
              <span class="sm2-pc ${xmasCookies < XMAS_BANNER_COST_10 ? 'cost-short' : ''}"><img src="${window.__A['cur_xmas_cookie.png']}" alt="C" /> ${XMAS_BANNER_COST_10.toLocaleString()} COOKIE</span>
            </button>
          </div>
        </div>
      </div>

      <div class="sm2-rates-overlay" id="sm2-rates-overlay" hidden>
        ${_smBuildXmasRatesOverlayHtml(xmasEntries)}
      </div>`;
  } else {
    stageHtml = `
      <div class="sm2-supply-head">
        <span class="sm2-sup-kicker">IMPERIAL TREASURY EXCHANGE</span>
        <span class="sm2-sup-sub">INSTANT RESOURCES TO ACCELERATE GROWTH &amp; DUNGEONS</span>
      </div>
      <div class="sm2-supply-grid">
        <div class="sm2-pack-card">
          ${cornerSvg}
          <span class="sm2-pack-tag">GOLD POUCH</span>
          <div class="sm2-pack-pedestal">
            <img class="sm2-pack-ico" src="${window.__A['cur_gold.png']}" alt="Gold Pouch" />
          </div>
          <div class="sm2-pack-meta">
            <div class="sm2-pack-name">+${fmtNum(getSupplyGoldPouchAmt())} GOLD</div>
            <div class="sm2-pack-desc">Stage-Scaled Growth Fuel</div>
          </div>
          <button class="sm2-pack-buy ns-plate-ivory ${state.diamond < SHOP_PRICES.goldSmallDia ? 'has-cost-short' : ''}" id="btn-buy-gold" ${state.diamond < SHOP_PRICES.goldSmallDia ? 'disabled' : ''}>
            <img src="${window.__A['cur_diamond.png']}" alt="D" />
            <span class="${state.diamond < SHOP_PRICES.goldSmallDia ? 'cost-short' : ''}">${SHOP_PRICES.goldSmallDia} DIA</span>
          </button>
        </div>

        <div class="sm2-pack-card is-featured">
          ${cornerSvg}
          <span class="sm2-pack-tag is-gold">RAID SUPPLY</span>
          <div class="sm2-pack-pedestal">
            <img class="sm2-pack-ico" src="${window.__A['ico_ticket.png']}" alt="Dungeon Tickets" />
          </div>
          <div class="sm2-pack-meta">
            <div class="sm2-pack-name">+1 ALL TICKETS</div>
            <div class="sm2-pack-desc">+1 Ticket Every Dungeon</div>
          </div>
          ${(() => {
            const allTktFull = Object.values(state.dungeons || {}).every(d => (d.tickets || 0) >= 10);
            const tCost = getSupplyTicketPackCost();
            const disabled = allTktFull || state.diamond < tCost;
            return `<button class="sm2-pack-buy ${allTktFull ? 'ns-pill-idle' : 'ns-plate-gold'} ${!allTktFull && state.diamond < tCost ? 'has-cost-short' : ''}" id="btn-buy-tickets" ${disabled ? 'disabled' : ''}>
              ${allTktFull ? '<span>MAX TICKETS (10)</span>' : `<img src="${window.__A['cur_diamond.png']}" alt="D" /><span class="${state.diamond < tCost ? 'cost-short' : ''}">${fmtNum(tCost)} DIA</span>`}
            </button>`;
          })()}
        </div>

        <div class="sm2-pack-card is-crimson">
          ${cornerSvg}
          <span class="sm2-pack-tag is-crimson">ROYAL CHEST</span>
          <div class="sm2-pack-pedestal">
            <img class="sm2-pack-ico" src="${window.__A['ico_afk_chest.png']}" alt="Royal Gold Chest" />
          </div>
          <div class="sm2-pack-meta">
            <div class="sm2-pack-name">+${fmtNum(getSupplyRoyalChestAmt())} GOLD</div>
            <div class="sm2-pack-desc">Stage-Scaled Bulk Reserve</div>
          </div>
          <button class="sm2-pack-buy ns-plate-crimson ${state.diamond < SHOP_PRICES.goldBigDia ? 'has-cost-short' : ''}" id="btn-buy-gold-big" ${state.diamond < SHOP_PRICES.goldBigDia ? 'disabled' : ''}>
            <img src="${window.__A['cur_diamond.png']}" alt="D" />
            <span class="${state.diamond < SHOP_PRICES.goldBigDia ? 'cost-short' : ''}">${SHOP_PRICES.goldBigDia} DIA</span>
          </button>
        </div>
      </div>`;
  }

  modalBody.innerHTML = `
    <div class="sm2-wrap">
      <img class="sm2-bg-img" src="${bgImgSrc}" alt="" aria-hidden="true" />
      <div class="sm2-bg-scrim"></div>

      <header class="sm2-topbar">
        ${topbarPlateSvg}
        <div class="sm2-brand">
          <span class="sm2-kicker">${headerTitle}</span>
          <span class="sm2-sub">${headerSub}</span>
        </div>
        <div class="sm2-cur-strip">
          <div class="sm2-cur-pill" title="X-Mas Cookies: ${xmasCookies.toLocaleString()}"><img src="${window.__A['cur_xmas_cookie.png']}" alt="COOKIE" /><b class="is-cookie">${xmasCookies >= 100000 ? fmtNum(xmasCookies) : xmasCookies.toLocaleString()}</b></div>
          <div class="sm2-cur-pill" title="Diamonds: ${state.diamond.toLocaleString()}"><img src="${window.__A['cur_diamond.png']}" alt="DIA" /><b class="is-dia">${state.diamond >= 100000 ? fmtNum(state.diamond) : state.diamond.toLocaleString()}</b></div>
          <div class="sm2-cur-pill"><img src="${window.__A['cur_gold.png']}" alt="GOLD" /><b class="is-gold">${fmtNum(state.gold)} G</b></div>
          <div class="sm2-cur-pill"><img src="${window.__A['ico_ticket.png']}" alt="TKT" /><b>${totalTickets} TKT</b></div>
        </div>
      </header>

      <div class="sm2-body">
        <nav class="sm2-rail" aria-label="Summon Banners">
          <div class="sm2-rail-list">
            <button class="sm2-rail-card ${subTab === 'summon' ? 'is-active' : ''}" data-shop-tab="summon" style="--tc:${topUnlockedTier.color}">
              <div class="sm2-rc-sock">
                <div class="sm2-rc-win"><img class="sm2-rc-art" src="${topUnlockedTier.wepIcon}" alt="" /></div>
                <img class="sm2-rc-frame" src="${window.__A['ui_v3_frame_active_hole.png']}" alt="" aria-hidden="true" />
              </div>
              <div class="sm2-rc-meta">
                <span class="sm2-rc-title">GEAR FORGE</span>
                <span class="sm2-rc-sub">LV.${state.summonLv}/20 · ${_smFmtRate(rates[topUnlockedTier.key])}</span>
                ${_smTierBadge(topUnlockedTier.key, 'xs', 'sm2-rc-tier-svg')}
              </div>
            </button>

            <button class="sm2-rail-card ${subTab === 'hero_banner' ? 'is-active' : ''}" data-shop-tab="hero_banner" style="--tc:${topHeroTier.color}">
              <div class="sm2-rc-sock">
                <div class="sm2-rc-win"><img class="sm2-rc-art is-port" src="${feat ? feat.hero.portrait : HERO_ROSTER[0].portrait}" alt="" /></div>
                <img class="sm2-rc-frame" src="${window.__A['ui_v3_frame_active_hole.png']}" alt="" aria-hidden="true" />
              </div>
              <div class="sm2-rc-meta">
                <span class="sm2-rc-title">HERO BANNER</span>
                <span class="sm2-rc-sub">GOD PITY ${pityCur.toLocaleString()}/${HERO_BANNER_PITY_MAX.toLocaleString()}</span>
                ${_smTierBadge(topHeroTier.key, 'xs', 'sm2-rc-tier-svg')}
              </div>
            </button>

            <button class="sm2-rail-card ${subTab === 'xmas_banner' ? 'is-active' : ''}" data-shop-tab="xmas_banner" style="--tc:${xmasFeat ? xmasFeat.tierObj.color : '#38f2c8'}">
              <div class="sm2-rc-sock">
                <div class="sm2-rc-win"><img class="sm2-rc-art is-port" src="${xmasHero ? xmasHero.portrait : window.__A['cur_xmas_cookie.png']}" alt="${xmasHero ? xmasHero.name : 'XMAS'}" /></div>
                <img class="sm2-rc-frame" src="${window.__A['ui_v3_frame_active_hole.png']}" alt="" aria-hidden="true" />
              </div>
              <div class="sm2-rc-meta">
                <span class="sm2-rc-title">XMAS 2026</span>
                <span class="sm2-rc-sub" id="sm2-xmas-rail-sub">${xmasHero ? xmasHero.shortName : 'EVENT'} · ${xmasCookies.toLocaleString()} C</span>
                ${_smTierBadge('xmas', 'xs', 'sm2-rc-tier-svg')}
              </div>
            </button>

            <button class="sm2-rail-card ${subTab === 'supply' ? 'is-active' : ''}" data-shop-tab="supply" style="--tc:#ffd95a">
              <div class="sm2-rc-sock">
                <div class="sm2-rc-win"><img class="sm2-rc-art" src="${window.__A['ico_afk_chest.png']}" alt="" /></div>
                <img class="sm2-rc-frame" src="${window.__A['ui_v3_frame_active_hole.png']}" alt="" aria-hidden="true" />
              </div>
              <div class="sm2-rc-meta">
                <span class="sm2-rc-title">SUPPLY</span>
                <span class="sm2-rc-sub">GOLD &amp; TICKETS</span>
                <span class="sm2-rc-tag">3 PACKS</span>
              </div>
            </button>
          </div>
          ${quickLinkHtml}
        </nav>

        <section class="sm2-stage ${(subTab === 'hero_banner' || subTab === 'xmas_banner') ? 'is-hero-banner' : ''}">
          ${cornerSvg}
          <div class="sm2-stage-inner">
            ${stageHtml}
          </div>
        </section>
      </div>
    </div>`;

  const root = modalBody.querySelector('.sm2-wrap');

  root.querySelectorAll('[data-shop-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.shopTab;
      if (state.shopSubTab === next) return;
      state.shopSubTab = next;
      renderModalContent('shop');
    });
  });

  const jumpVault = root.querySelector('#btn-sm-jump-vault');
  if (jumpVault) jumpVault.addEventListener('click', () => openModal('gear'));
  const jumpHero = root.querySelector('#btn-sm-jump-hero');
  if (jumpHero) jumpHero.addEventListener('click', () => openModal('hero'));
  const jumpXmas = root.querySelector('#btn-sm-jump-xmas');
  if (jumpXmas) jumpXmas.addEventListener('click', () => { state.dungeonSubTab = 'xmas'; openModal('dungeon'); });

  const ratesOverlay = root.querySelector('#sm2-rates-overlay');
  const ratesOpenBtn = root.querySelector('#btn-sm-rates-open');
  const ratesCloseBtn = root.querySelector('#btn-sm-rates-close');
  if (ratesOverlay && ratesOpenBtn) {
    ratesOpenBtn.addEventListener('click', () => { ratesOverlay.hidden = !ratesOverlay.hidden; });
    if (ratesCloseBtn) ratesCloseBtn.addEventListener('click', () => { ratesOverlay.hidden = true; });
    ratesOverlay.addEventListener('click', (e) => {
      if (e.target === ratesOverlay) ratesOverlay.hidden = true;
    });
  }

  if (subTab === 'summon') {
    const b10 = root.querySelector('#btn-summon-10');
    const b30 = root.querySelector('#btn-summon-30');
    const lastRev = root.querySelector('#btn-sv-last-reveal');
    if (b10) b10.addEventListener('click', () => doSummon(10, SHOP_PRICES.gear10));
    if (b30) b30.addEventListener('click', () => doSummon(30, SHOP_PRICES.gear30));
    if (lastRev) lastRev.addEventListener('click', () => openSummonRevealPopup(state.lastSummonResults, 0, true, (t, c) => doSummon(t, c)));
  } else if (subTab === 'hero_banner' && feat) {
    const switchHeroBannerTo = (nextIdx, dir = 1) => {
      const len = bannerEntries.length;
      if (!len) return;
      const wrapped = ((nextIdx % len) + len) % len;
      if (wrapped === curFeatIdx) return;
      curFeatIdx = wrapped;
      const picked = bannerEntries[curFeatIdx];
      state.heroBannerFeatured = picked.key;

      const shellEl = root.querySelector('#sm2-hero-banner-shell');
      if (shellEl) shellEl.style.setProperty('--tc', picked.tierObj.color);

      const idxEl = root.querySelector('#sm2-slide-idx');
      if (idxEl) idxEl.textContent = `${String(curFeatIdx + 1).padStart(2, '0')} / ${String(len).padStart(2, '0')}`;

      const guarEl = root.querySelector('#sm2-hb-pity-guar');
      if (guarEl) guarEl.innerHTML = `GUARANTEES <b>${picked.hero.name}</b> ${_smTierBadge('god', 'xs', 'sm2-rm-tier-svg')} AT ${HERO_BANNER_PITY_MAX.toLocaleString()}`;

      root.querySelectorAll('[data-hb-feat]').forEach(el => {
        el.classList.toggle('is-active', el.dataset.hbFeat === picked.key);
      });

      const railPort = root.querySelector('[data-shop-tab="hero_banner"] .sm2-rc-art');
      if (railPort) railPort.src = picked.hero.portrait;

      const slideEl = root.querySelector('#sm2-hero-spotlight');
      if (slideEl) {
        slideEl.style.setProperty('--tc', picked.tierObj.color);
        slideEl.style.transform = '';
        slideEl.innerHTML = _smBuildHeroSpotlightHtml(picked, hbRates);
        slideEl.classList.remove('sm2-slide-next', 'sm2-slide-prev');
        void slideEl.offsetWidth;
        slideEl.classList.add(dir >= 0 ? 'sm2-slide-next' : 'sm2-slide-prev');
      }

      startSummonBannerPreview(picked.hero, false);
      bindHeroBurstTap();
    };

    const bindHeroBurstTap = () => {
      const stageHit = root.querySelector('#sm2-banner-hero-stage');
      if (stageHit) {
        stageHit.addEventListener('click', () => {
          triggerSummonBannerBurst();
          if (typeof playSfx === 'function') playSfx('coin');
        });
      }
    };

    // Start initial live animated hero preview
    startSummonBannerPreview(feat.hero, false);
    bindHeroBurstTap();

    // Left / Right Chevron Arrow buttons
    const prevBtn = root.querySelector('#btn-hb-prev');
    const nextBtn = root.querySelector('#btn-hb-next');
    if (prevBtn) prevBtn.addEventListener('click', () => switchHeroBannerTo(curFeatIdx - 1, -1));
    if (nextBtn) nextBtn.addEventListener('click', () => switchHeroBannerTo(curFeatIdx + 1, 1));

    // Bottom Carousel Portrait Pips
    root.querySelectorAll('[data-hb-feat]').forEach((avBtn, idx) => {
      avBtn.addEventListener('click', () => {
        const dir = idx >= curFeatIdx ? 1 : -1;
        switchHeroBannerTo(idx, dir);
      });
    });

    // Pointer Drag / Touch Swipe directly on Banner Viewport
    const viewport = root.querySelector('#sm2-banner-viewport');
    if (viewport) {
      let dragStartX = null;
      let dragDx = 0;
      let dragging = false;

      viewport.addEventListener('pointerdown', (e) => {
        if (e.target.closest('button')) return;
        dragStartX = e.clientX;
        dragDx = 0;
        dragging = true;
        viewport.classList.add('is-dragging');
        if (viewport.setPointerCapture) {
          try { viewport.setPointerCapture(e.pointerId); } catch (_) {}
        }
      });

      viewport.addEventListener('pointermove', (e) => {
        if (!dragging || dragStartX === null) return;
        dragDx = e.clientX - dragStartX;
        const slideEl = root.querySelector('#sm2-hero-spotlight');
        if (slideEl) {
          const clamped = Math.max(-72, Math.min(72, dragDx * 0.45));
          slideEl.style.transform = `translateX(${clamped}px)`;
        }
      });

      const finishDrag = (e) => {
        if (!dragging) return;
        dragging = false;
        viewport.classList.remove('is-dragging');
        const slideEl = root.querySelector('#sm2-hero-spotlight');
        if (slideEl) slideEl.style.transform = '';
        if (Math.abs(dragDx) >= 40) {
          if (dragDx < 0) switchHeroBannerTo(curFeatIdx + 1, 1);
          else switchHeroBannerTo(curFeatIdx - 1, -1);
        }
        dragStartX = null;
        dragDx = 0;
      };

      viewport.addEventListener('pointerup', finishDrag);
      viewport.addEventListener('pointercancel', finishDrag);
    }

    // Keyboard Left/Right Arrow Navigation
    if (typeof window !== 'undefined') {
      _smBannerKeyHandler = (e) => {
        if (activeModal !== 'shop' || state.shopSubTab !== 'hero_banner') return;
        if (ratesOverlay && !ratesOverlay.hidden) return;
        if (e.key === 'ArrowRight') { e.preventDefault(); switchHeroBannerTo(curFeatIdx + 1, 1); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); switchHeroBannerTo(curFeatIdx - 1, -1); }
      };
      window.addEventListener('keydown', _smBannerKeyHandler);
    }

    const b1 = root.querySelector('#btn-hb-pull-1');
    const b10 = root.querySelector('#btn-hb-pull-10');
    const bLast = root.querySelector('#btn-hb-last-reveal');
    if (b1) b1.addEventListener('click', () => doHeroBannerPull(1, SHOP_PRICES.hero1));
    if (b10) b10.addEventListener('click', () => doHeroBannerPull(10, SHOP_PRICES.hero10));
    if (bLast) {
      bLast.addEventListener('click', () => {
        if (typeof openHeroSummonRevealPopup === 'function') {
          openHeroSummonRevealPopup(state.lastHeroBannerResults, state.lastHeroBannerResults.length, true, (t, c) => doHeroBannerPull(t, c));
        }
      });
    }
  } else if (subTab === 'xmas_banner' && xmasFeat && xmasHero) {
    const bindXmasBurstTap = () => {
      const stageHit = root.querySelector('#sm2-banner-hero-stage');
      if (stageHit) {
        stageHit.addEventListener('click', () => {
          triggerSummonBannerBurst();
          if (typeof playSfx === 'function') playSfx('coin');
        });
      }
    };

    const switchXmasBannerTo = (nextIdx, dir = 1) => {
      const len = xmasEntries.length;
      if (!len) return;
      const wrapped = ((nextIdx % len) + len) % len;
      if (wrapped === curXmasIdx) return;
      curXmasIdx = wrapped;
      const picked = xmasEntries[curXmasIdx];
      state.xmasBannerFeatured = picked.key;

      const shellEl = root.querySelector('#sm2-hero-banner-shell');
      if (shellEl) shellEl.style.setProperty('--tc', picked.tierObj.color);

      const idxEl = root.querySelector('#sm2-slide-idx');
      if (idxEl) idxEl.textContent = `${String(curXmasIdx + 1).padStart(2, '0')} / ${String(len).padStart(2, '0')}`;

      const guarEl = root.querySelector('#sm2-xmas-pity-guar');
      if (guarEl) guarEl.innerHTML = `GUARANTEES <b>${picked.hero.name} (XMAS · 20×)</b> AT ${XMAS_BANNER_PITY_MAX.toLocaleString()}`;

      root.querySelectorAll('[data-xm-feat]').forEach(el => {
        el.classList.toggle('is-active', el.dataset.xmFeat === picked.key);
      });

      const railCard = root.querySelector('[data-shop-tab="xmas_banner"]');
      if (railCard) railCard.style.setProperty('--tc', picked.tierObj.color);
      const railPort = root.querySelector('[data-shop-tab="xmas_banner"] .sm2-rc-art');
      if (railPort) railPort.src = picked.hero.portrait;
      const railSub = root.querySelector('#sm2-xmas-rail-sub');
      if (railSub) railSub.textContent = `${picked.hero.shortName} · ${xmasCookies.toLocaleString()} C`;

      const slideEl = root.querySelector('#sm2-hero-spotlight');
      if (slideEl) {
        slideEl.style.setProperty('--tc', picked.tierObj.color);
        slideEl.style.transform = '';
        slideEl.innerHTML = _smBuildHeroSpotlightHtml(picked, { xmas: typeof XMAS_BANNER_XMAS_RATE !== 'undefined' ? XMAS_BANNER_XMAS_RATE : 0.0001 });
        slideEl.classList.remove('sm2-slide-next', 'sm2-slide-prev');
        void slideEl.offsetWidth;
        slideEl.classList.add(dir >= 0 ? 'sm2-slide-next' : 'sm2-slide-prev');
      }

      startSummonBannerPreview(picked.hero, false);
      bindXmasBurstTap();
    };

    startSummonBannerPreview(xmasHero, false);
    bindXmasBurstTap();

    const xmPrev = root.querySelector('#btn-xm-prev');
    const xmNext = root.querySelector('#btn-xm-next');
    if (xmPrev) xmPrev.addEventListener('click', () => switchXmasBannerTo(curXmasIdx - 1, -1));
    if (xmNext) xmNext.addEventListener('click', () => switchXmasBannerTo(curXmasIdx + 1, 1));

    root.querySelectorAll('[data-xm-feat]').forEach((avBtn, idx) => {
      avBtn.addEventListener('click', () => {
        const dir = idx >= curXmasIdx ? 1 : -1;
        switchXmasBannerTo(idx, dir);
      });
    });

    if (typeof window !== 'undefined' && xmasEntries.length > 1) {
      _smBannerKeyHandler = (e) => {
        if (activeModal !== 'shop' || state.shopSubTab !== 'xmas_banner') return;
        if (ratesOverlay && !ratesOverlay.hidden) return;
        if (e.key === 'ArrowRight') { e.preventDefault(); switchXmasBannerTo(curXmasIdx + 1, 1); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); switchXmasBannerTo(curXmasIdx - 1, -1); }
      };
      window.addEventListener('keydown', _smBannerKeyHandler);
    }

    const xm1 = root.querySelector('#btn-xm-pull-1');
    const xm10 = root.querySelector('#btn-xm-pull-10');
    const xmLast = root.querySelector('#btn-xm-last-reveal');
    if (xm1) xm1.addEventListener('click', () => doXmasBannerPull(1));
    if (xm10) xm10.addEventListener('click', () => doXmasBannerPull(10));
    if (xmLast) {
      xmLast.addEventListener('click', () => {
        if (typeof openHeroSummonRevealPopup === 'function') {
          openHeroSummonRevealPopup(state.lastXmasBannerResults, state.lastXmasBannerResults.length, true, (t) => doXmasBannerPull(t), {
            currency: 'xmas_cookie',
            balance: state.xmasCookies || 0,
            cost1: XMAS_BANNER_COST_1,
            cost10: XMAS_BANNER_COST_10,
            icon: window.__A['cur_xmas_cookie.png'],
            unit: ' COOKIE'
          });
        }
      });
    }
  } else {
    const buyGold = root.querySelector('#btn-buy-gold');
    const buyTickets = root.querySelector('#btn-buy-tickets');
    const buyGoldBig = root.querySelector('#btn-buy-gold-big');
    if (buyGold) {
      buyGold.addEventListener('click', () => {
        if (state.diamond < SHOP_PRICES.goldSmallDia) { showToast('Not enough Diamonds!'); return; }
        const gain = getSupplyGoldPouchAmt();
        const _done = (srv) => {
          const shownGain = (srv && srv.serverAuthoritative) ? Number(srv.granted_gold || gain) : gain;
          if (!srv || !srv.serverAuthoritative) {
            state.diamond -= SHOP_PRICES.goldSmallDia;
            state.gold += gain;
          }
          playSfx('coin');
          showToast(`+${fmtNum(shownGain)} G`);
          saveGameState();
          syncHud();
          renderModalContent('shop');
        };
        if (typeof SupabaseOnline !== 'undefined' && SupabaseOnline.isOnlineReady()) {
          SupabaseOnline.spendVerified('shop_gold_small', { diamond: SHOP_PRICES.goldSmallDia }, {}, _done);
        } else {
          _done({ serverAuthoritative: false });
        }
      });
    }
    if (buyTickets) {
      buyTickets.addEventListener('click', () => {
        const dngList = Object.values(state.dungeons || {});
        if (dngList.length > 0 && dngList.every(d => (d.tickets || 0) >= 10)) {
          showToast('All Dungeon Tickets are already full (10/10)!');
          return;
        }
        const tCost = getSupplyTicketPackCost();
        if (state.diamond < tCost) { showToast('Not enough Diamonds!'); return; }
        const _done = (srv) => {
          if (!srv || !srv.serverAuthoritative) state.diamond -= tCost;
          Object.keys(state.dungeons || {}).forEach(k => {
            if ((state.dungeons[k].tickets || 0) < 10) {
              state.dungeons[k].tickets = (state.dungeons[k].tickets || 0) + 1;
            }
          });
          playSfx('burst');
          showToast('+1 All Tickets');
          saveGameState();
          syncHud();
          renderModalContent('shop');
        };
        if (typeof SupabaseOnline !== 'undefined' && SupabaseOnline.isOnlineReady()) {
          SupabaseOnline.spendVerified('shop_tickets', { diamond: tCost }, {}, _done);
        } else {
          _done({ serverAuthoritative: false });
        }
      });
    }
    if (buyGoldBig) {
      buyGoldBig.addEventListener('click', () => {
        if (state.diamond < SHOP_PRICES.goldBigDia) { showToast('Not enough Diamonds!'); return; }
        const gain = getSupplyRoyalChestAmt();
        const _done = (srv) => {
          const shownGain = (srv && srv.serverAuthoritative) ? Number(srv.granted_gold || gain) : gain;
          if (!srv || !srv.serverAuthoritative) {
            state.diamond -= SHOP_PRICES.goldBigDia;
            state.gold += gain;
          }
          playSfx('burst');
          showToast(`+${fmtNum(shownGain)} G`);
          saveGameState();
          syncHud();
          renderModalContent('shop');
        };
        if (typeof SupabaseOnline !== 'undefined' && SupabaseOnline.isOnlineReady()) {
          SupabaseOnline.spendVerified('shop_gold_big', { diamond: SHOP_PRICES.goldBigDia }, {}, _done);
        } else {
          _done({ serverAuthoritative: false });
        }
      });
    }
  }
}
