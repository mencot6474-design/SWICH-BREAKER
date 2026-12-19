// Summon/chest reveal particle FX and popup controller (Gear Forge & Hero Banner).
'use strict';

let srFxRaf = null;
let srBurstTimer = null;
let srRevealTimer = null;
let srWaveTimer = null;

function closeSummonRevealPopup() {
  if (srBurstTimer) { clearTimeout(srBurstTimer); srBurstTimer = null; }
  if (srRevealTimer) { clearTimeout(srRevealTimer); srRevealTimer = null; }
  if (srWaveTimer) { clearTimeout(srWaveTimer); srWaveTimer = null; }
  if (srFxRaf) { cancelAnimationFrame(srFxRaf); srFxRaf = null; }
  const ov = document.getElementById('summon-reveal-overlay');
  if (ov) {
    ov.onclick = null;
    ov.classList.remove('open', 'phase-shake', 'phase-burst', 'phase-reveal', 'ssr-bg');
  }
  if (typeof flushDeferredUnlockPopups === 'function') flushDeferredUnlockPopups();
}

function _srGetAsset(k) {
  return (window.__A && window.__A[k]) ? window.__A[k] : k;
}

function _srTierFrameSrc(tierKey) {
  if (tierKey === 'xmas' || tierKey === 'god') return _srGetAsset(window.__A['card_grid_god.png']);
  if (tierKey === 'lr_plus' || tierKey === 'lr+') return _srGetAsset(window.__A['card_grid_lr_plus.png']);
  if (tierKey === 'lr') return _srGetAsset(window.__A['card_grid_lr.png']);
  if (tierKey === 'ur_plus' || tierKey === 'ur+') return _srGetAsset(window.__A['card_grid_ur_plus.png']);
  if (tierKey === 'ur') return _srGetAsset(window.__A['card_grid_ur.png']);
  if (tierKey === 'ssr') return _srGetAsset(window.__A['card_grid_ssr.png']);
  if (tierKey === 'epic') return _srGetAsset(window.__A['card_grid_epic.png']);
  if (tierKey === 'rare') return _srGetAsset(window.__A['card_grid_rare.png']);
  return _srGetAsset(window.__A['card_grid_common.png']);
}

function runChestFxParticles(mode, hasSsr, hasEpic) {
  const cv = document.getElementById('sr-fx-canvas');
  const chestImg = document.getElementById('sr-chest-img');
  if (!cv) return;
  cv.width = window.innerWidth;
  cv.height = window.innerHeight;
  const c = cv.getContext('2d');

  const rect = chestImg ? chestImg.getBoundingClientRect() : null;
  const originX = rect && rect.width ? Math.round(rect.left + rect.width / 2) : Math.round(cv.width / 2);
  const originY = rect && rect.height ? Math.round(rect.top + rect.height * 0.44) : Math.round(cv.height * 0.42);

  const palette = hasSsr
    ? ['#ffe46b', '#fff8cc', '#5ef2ff', '#ff9b3d', '#ffffff']
    : (hasEpic ? ['#d98bff', '#5ef2ff', '#ffe46b', '#ffffff'] : ['#5ef2ff', '#b5fbff', '#ffe46b', '#ffffff']);

  const parts = [];
  const spawnBatch = (n, isCharge) => {
    for (let i = 0; i < n; i++) {
      if (isCharge) {
        const ang = Math.random() * Math.PI * 2;
        const dist = 55 + Math.random() * 85;
        parts.push({
          x: originX + Math.cos(ang) * dist,
          y: originY + Math.sin(ang) * dist,
          vx: -Math.cos(ang) * (80 + Math.random() * 80),
          vy: -Math.sin(ang) * (80 + Math.random() * 80) - 30,
          grav: -40,
          sz: Math.random() < 0.4 ? 5 : 3,
          star: Math.random() < 0.5,
          col: palette[Math.floor(Math.random() * palette.length)],
          life: 0.45 + Math.random() * 0.45,
          age: 0
        });
      } else {
        const ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.1;
        const spd = 260 + Math.random() * 580;
        parts.push({
          x: originX + (Math.random() - 0.5) * 52,
          y: originY + (Math.random() - 0.5) * 18,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 120,
          grav: 640,
          sz: Math.random() < 0.4 ? 7 : 4,
          star: Math.random() < 0.55,
          col: palette[Math.floor(Math.random() * palette.length)],
          life: 1.0 + Math.random() * 1.15,
          age: 0
        });
      }
    }
  };

  if (mode === 'charge') {
    spawnBatch(48, true);
  } else {
    spawnBatch(hasSsr ? 130 : 95, false);
    srWaveTimer = setTimeout(() => spawnBatch(hasSsr ? 70 : 45, false), 190);
  }

  let lastTs = performance.now();
  function tick(now) {
    const ov = document.getElementById('summon-reveal-overlay');
    if (!ov || !ov.classList.contains('open')) { srFxRaf = null; return; }
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;
    c.clearRect(0, 0, cv.width, cv.height);
    c.imageSmoothingEnabled = true;
    let alive = 0;
    for (const pt of parts) {
      pt.age += dt;
      if (pt.age >= pt.life) continue;
      alive++;
      pt.vy += pt.grav * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      const alpha = Math.max(0, 1 - pt.age / pt.life);
      const px = Math.round(pt.x), py = Math.round(pt.y), s = pt.sz;
      c.globalAlpha = alpha;
      c.fillStyle = pt.col;
      if (pt.star) {
        c.fillRect(px - s, py - 1, s * 2 + 2, 2);
        c.fillRect(px - 1, py - s, 2, s * 2 + 2);
      } else {
        c.fillRect(px, py, s, s);
      }
    }
    c.globalAlpha = 1;
    if (alive > 0) srFxRaf = requestAnimationFrame(tick);
    else srFxRaf = null;
  }
  if (srFxRaf) cancelAnimationFrame(srFxRaf);
  srFxRaf = requestAnimationFrame(tick);
}

function _runSummonRevealShell({ hasHigh, hasMid, instantReveal, bodyHtml, onReady }) {
  closeSummonRevealPopup();
  const ov = document.getElementById('summon-reveal-overlay');
  const shell = document.getElementById('sr-shell');
  const chestImg = document.getElementById('sr-chest-img');
  const flashEl = document.getElementById('sr-flash');
  const body = document.getElementById('sr-reveal-body');
  if (!ov || !chestImg || !body) return;

  const closedSrc = _srGetAsset(window.__A['chest_relic_closed.png']);
  const openSrc = _srGetAsset(window.__A['chest_relic_open.png']);
  body.innerHTML = bodyHtml;

  const triggerBurst = (skipToCards) => {
    if (srBurstTimer) { clearTimeout(srBurstTimer); srBurstTimer = null; }
    if (ov.classList.contains('phase-reveal')) return;
    ov.classList.remove('phase-shake');
    ov.classList.add('phase-burst');
    if (hasHigh) ov.classList.add('ssr-bg');
    chestImg.src = openSrc;

    if (flashEl) {
      flashEl.classList.remove('boom');
      void flashEl.offsetWidth;
      flashEl.classList.add('boom');
    }
    if (shell) {
      shell.classList.remove('shake');
      void shell.offsetWidth;
      shell.classList.add('shake');
    }

    playSfx(hasHigh ? 'burst' : 'coin');
    runChestFxParticles('burst', hasHigh, hasMid);

    const finishReveal = () => {
      ov.classList.remove('phase-burst');
      ov.classList.add('phase-reveal');
    };
    if (skipToCards) {
      finishReveal();
    } else {
      srRevealTimer = setTimeout(finishReveal, 420);
    }
  };

  ov.classList.add('open');
  if (instantReveal) {
    chestImg.src = openSrc;
    ov.classList.add('phase-reveal');
    if (hasHigh) ov.classList.add('ssr-bg');
  } else {
    chestImg.src = closedSrc;
    ov.classList.add('phase-shake');
    playSfx('kunai');
    requestAnimationFrame(() => runChestFxParticles('charge', hasHigh, hasMid));
    srBurstTimer = setTimeout(() => triggerBurst(false), 1150);
    // Delay attaching skip-click so the triggering Summon button click never bubbles and skips Phase 1!
    setTimeout(() => {
      if (!ov.classList.contains('open')) return;
      ov.onclick = (ev) => {
        if (ov.classList.contains('phase-shake')) {
          ev.stopPropagation();
          triggerBurst(false);
        } else if (ov.classList.contains('phase-burst')) {
          ev.stopPropagation();
          if (srRevealTimer) { clearTimeout(srRevealTimer); srRevealTimer = null; }
          ov.classList.remove('phase-burst');
          ov.classList.add('phase-reveal');
        }
      };
    }, 120);
  }

  const closeBtn = document.getElementById('sr-btn-close');
  if (closeBtn) {
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      closeSummonRevealPopup();
    });
  }
  if (typeof onReady === 'function') onReady();
}

function openSummonRevealPopup(results, times, instantReveal, onPullAgain) {
  const tierCounts = { god: 0, lr_plus: 0, lr: 0, ur_plus: 0, ur: 0, ssr: 0, epic: 0, rare: 0, common: 0 };
  let topTierIdx = 0;
  results.forEach(r => {
    if (tierCounts[r.gear.tier] !== undefined) tierCounts[r.gear.tier] += r.cnt;
    const ti = GEAR_TIER_MAP[r.gear.tier] ? GEAR_TIER_MAP[r.gear.tier].idx : 0;
    if (ti > topTierIdx) topTierIdx = ti;
  });
  const topTierObj = GEAR_TIERS[topTierIdx] || GEAR_TIERS[0];
  const hasSsr = topTierIdx >= 3;
  const hasEpic = topTierIdx >= 2;
  const pillOrder = ['god', 'lr_plus', 'lr', 'ur_plus', 'ur', 'ssr', 'epic', 'rare', 'common'];
  const gridCls = results.length > 18 ? 'sr-grid-xl' : (results.length > 12 ? 'sr-grid-lg' : (results.length > 6 ? 'sr-grid-md' : ''));
  const totalCount = times || results.reduce((a, b) => a + b.cnt, 0);

  const bodyHtml = `
    <div class="sr-title-row">
      <div class="sr-headline ${hasSsr ? 'ssr' : ''}">${hasSsr ? `★ ${topTierObj.label} RELIC ★` : `SUMMON RESULT (${totalCount}×)`}</div>
      <div class="sr-tier-pills">
        ${pillOrder.filter(tk => tierCounts[tk] > 0).map(tk => {
          const tm = GEAR_TIER_MAP[tk];
          const hi = tm.idx >= 3;
          return `<span class="sr-tpill ${hi ? 'ssr ns-pill-active' : 'ns-pill-idle'}"><span>${tm.label} ×${tierCounts[tk]}</span></span>`;
        }).join('')}
      </div>
    </div>

    <div class="sr-cards-grid ${gridCls}">
      ${results.map((r, idx) => {
        const tm = GEAR_TIER_MAP[r.gear.tier] || { label: r.gear.tier.toUpperCase() };
        return `
        <div class="sv-loot-card tier-${r.gear.tier} ${r.gear.rank === 5 ? 'rank-5' : ''}" style="animation-delay:${Math.min(idx * 35, 320)}ms;">
          <img class="lc-frame" src="${_srTierFrameSrc(r.gear.tier)}" alt="${r.gear.tier}" />
          <img class="lc-ico" src="${r.gear.icon}" alt="${r.gear.name}" />
          <div class="lc-name">${r.gear.name}</div>
          <div class="lc-cnt">${tm.label} ×${r.cnt}</div>
        </div>`;
      }).join('')}
    </div>

    <div class="sr-actions">
      <button class="sr-act-btn ns-plate-ivory ${state.diamond < SHOP_PRICES.gear10 ? 'has-cost-short' : ''}" id="sr-btn-pull10" ${state.diamond < SHOP_PRICES.gear10 ? 'disabled' : ''}>
        <img class="ab-ico" src="${_srGetAsset(window.__A['cur_diamond.png'])}" alt="D" />
        <span>SUMMON ×10 · <b class="${state.diamond < SHOP_PRICES.gear10 ? 'cost-short' : ''}">${SHOP_PRICES.gear10.toLocaleString()}D</b></span>
      </button>
      <button class="sr-act-btn ns-plate-gold ${state.diamond < SHOP_PRICES.gear30 ? 'has-cost-short' : ''}" id="sr-btn-pull30" ${state.diamond < SHOP_PRICES.gear30 ? 'disabled' : ''}>
        <img class="ab-ico" src="${_srGetAsset(window.__A['cur_diamond.png'])}" alt="D" />
        <span>SUMMON ×30 · <b class="${state.diamond < SHOP_PRICES.gear30 ? 'cost-short' : ''}">${SHOP_PRICES.gear30.toLocaleString()}D</b></span>
      </button>
      <button class="sr-act-btn dark ns-pill-idle" id="sr-btn-gear">
        <span>TO VAULT</span>
      </button>
      <button class="sr-act-btn crimson ns-plate-crimson" id="sr-btn-close">
        <span>DONE</span>
      </button>
    </div>
  `;

  _runSummonRevealShell({
    hasHigh: hasSsr,
    hasMid: hasEpic,
    instantReveal,
    bodyHtml,
    onReady: () => {
      document.getElementById('sr-btn-gear').addEventListener('click', (e) => {
        e.stopPropagation();
        closeSummonRevealPopup();
        openModal('gear');
      });
      document.getElementById('sr-btn-pull10').addEventListener('click', (e) => {
        e.stopPropagation();
        if (typeof onPullAgain === 'function') onPullAgain(10, SHOP_PRICES.gear10);
      });
      document.getElementById('sr-btn-pull30').addEventListener('click', (e) => {
        e.stopPropagation();
        if (typeof onPullAgain === 'function') onPullAgain(30, SHOP_PRICES.gear30);
      });
    }
  });
}

function openHeroSummonRevealPopup(results, times, instantReveal, onPullAgain, currencyOpts = null) {
  if (!Array.isArray(results) || results.length === 0) return;
  const tierOrder = ['xmas', 'god', 'lr_plus', 'lr', 'ur_plus', 'ur', 'ssr'];
  const tierRank = { common: 0, rare: 1, epic: 2, ssr: 3, ur: 4, ur_plus: 5, lr: 6, lr_plus: 7, god: 8, xmas: 9 };
  const tierCounts = { xmas: 0, god: 0, lr_plus: 0, lr: 0, ur_plus: 0, ur: 0, ssr: 0 };
  let lootCount = 0;
  let topTierKey = 'common';
  let topTierLabel = 'LOOT';
  let topRank = -1;
  let gotNewHero = false;

  const norm = results.map(r => {
    const isRes = r.kind === 'resource';
    const tk = isRes
      ? String(r.tierKey || 'common').toLowerCase()
      : String(r.tier || 'SSR').toLowerCase().replace('+', '_plus');
    if (isRes) {
      lootCount++;
    } else if (tierCounts[tk] !== undefined) {
      tierCounts[tk]++;
    }
    const rk = isRes ? (tierRank[tk] ?? 0) : (tierRank[tk] ?? 3);
    if (!isRes && rk > topRank) {
      topRank = rk;
      topTierKey = tk;
      topTierLabel = String(r.tier || 'SSR').toUpperCase();
    }
    const isNew = !isRes && r.badge === 'NEW HERO!';
    if (isNew) gotNewHero = true;
    return { ...r, isRes, tierKey: tk, isNew, isHigh: !isRes && rk >= 4 };
  });

  const hasHigh = topRank >= 4 || gotNewHero;
  const hasMid = topRank >= 3;
  const totalCount = times || norm.length;
  const gridCls = norm.length === 1 ? 'sr-grid-single' : (norm.length <= 6 ? '' : 'sr-grid-hero10');

  const headlineTxt = topRank >= 4
    ? `★ ${topTierLabel} HERO SUMMONED ★`
    : (gotNewHero
      ? '★ NEW ALLY AWAKENED ★'
      : (topRank >= 3 ? `★ SSR HERO SUMMON (${totalCount}×) ★` : `SUMMON REWARDS (${totalCount}×)`));

  const bodyHtml = `
    <div class="sr-title-row">
      <div class="sr-headline ${hasHigh ? 'ssr' : ''}">${headlineTxt}</div>
      <div class="sr-tier-pills">
        ${tierOrder.filter(tk => tierCounts[tk] > 0).map(tk => {
          const lbl = tk.replace('_plus', '+').toUpperCase();
          const hi = (tierRank[tk] || 3) >= 4;
          return `<span class="sr-tpill ${hi ? 'ssr ns-pill-active' : 'ns-pill-idle'}"><span>${lbl} ×${tierCounts[tk]}</span></span>`;
        }).join('')}
        ${lootCount > 0 ? `<span class="sr-tpill ns-pill-idle"><span>LOOT ×${lootCount}</span></span>` : ''}
      </div>
    </div>

    <div class="sr-cards-grid ${gridCls}">
      ${norm.map((r, idx) => `
        <div class="sv-loot-card is-hero ${r.isRes ? 'is-res' : ''} tier-${r.tierKey} ${r.isNew || r.isHigh ? 'rank-5' : ''}" style="--rc:${r.color}; animation-delay:${Math.min(idx * 45, 360)}ms;">
          <img class="lc-frame" src="${_srTierFrameSrc(r.tierKey)}" alt="${r.tier}" />
          <div class="lc-hero-win">
            <img class="lc-hero-port" src="${r.portrait}" alt="${r.name}" style="${r.tintFilter ? `filter:${r.tintFilter};` : ''}" />
            <span class="lc-hero-tier" style="color:${r.color};">${r.tier}</span>
          </div>
          <div class="lc-name">${r.name}</div>
          <div class="lc-cnt ${r.isNew ? 'is-new' : ''}">${r.badge}</div>
        </div>
      `).join('')}
    </div>

    <div class="sr-actions">
      ${(() => {
        const isCookie = Boolean(currencyOpts && currencyOpts.currency === 'xmas_cookie');
        const bal = isCookie ? (state.xmasCookies || 0) : state.diamond;
        const c1 = isCookie ? (currencyOpts.cost1 || 100) : SHOP_PRICES.hero1;
        const c10 = isCookie ? (currencyOpts.cost10 || 900) : SHOP_PRICES.hero10;
        const ico = _srGetAsset(isCookie ? (currencyOpts.icon || window.__A['cur_xmas_cookie.png']) : window.__A['cur_diamond.png']);
        const unit = isCookie ? ' C' : 'D';
        return `
          <button class="sr-act-btn ns-plate-ivory ${bal < c1 ? 'has-cost-short' : ''}" id="sr-btn-hpull1" ${bal < c1 ? 'disabled' : ''}>
            <img class="ab-ico" src="${ico}" alt="${isCookie ? 'C' : 'D'}" />
            <span>PULL ×1 · <b class="${bal < c1 ? 'cost-short' : ''}">${c1.toLocaleString()}${unit}</b></span>
          </button>
          <button class="sr-act-btn ns-plate-gold ${bal < c10 ? 'has-cost-short' : ''}" id="sr-btn-hpull10" ${bal < c10 ? 'disabled' : ''}>
            <img class="ab-ico" src="${ico}" alt="${isCookie ? 'C' : 'D'}" />
            <span>PULL ×10 · <b class="${bal < c10 ? 'cost-short' : ''}">${c10.toLocaleString()}${unit}</b></span>
          </button>`;
      })()}
      <button class="sr-act-btn dark ns-pill-idle" id="sr-btn-heroes">
        <span>TO HEROES</span>
      </button>
      <button class="sr-act-btn crimson ns-plate-crimson" id="sr-btn-close">
        <span>DONE</span>
      </button>
    </div>
  `;

  _runSummonRevealShell({
    hasHigh,
    hasMid,
    instantReveal,
    bodyHtml,
    onReady: () => {
      document.getElementById('sr-btn-heroes').addEventListener('click', (e) => {
        e.stopPropagation();
        closeSummonRevealPopup();
        const best = norm.filter(x => !x.isRes).sort((a, b) => (tierRank[b.tierKey] || 0) - (tierRank[a.tierKey] || 0))[0];
        if (best && typeof best.heroIdx === 'number') state.selectedHeroModalIdx = best.heroIdx;
        openModal('hero');
      });
      document.getElementById('sr-btn-hpull1').addEventListener('click', (e) => {
        e.stopPropagation();
        if (typeof onPullAgain === 'function') onPullAgain(1, SHOP_PRICES.hero1);
      });
      document.getElementById('sr-btn-hpull10').addEventListener('click', (e) => {
        e.stopPropagation();
        if (typeof onPullAgain === 'function') onPullAgain(10, SHOP_PRICES.hero10);
      });
    }
  });
}
