// Modal shell open/close transitions, hero stage canvas preview, anime battle loading, tier badges.
'use strict';

/* ===================== 100% UI KIT V2 MODALS ===================== */
const modalBackdrop = document.getElementById('modal-backdrop');
const modalShell = modalBackdrop.querySelector('.modal-shell');
const modalTitle = document.getElementById('modal-title');
const modalBody = document.getElementById('modal-body');
const MODAL_TAB_ORDER = ['shop', 'hero', 'growth', 'gear', 'mission', 'dungeon', 'afk', 'catalog', 'audio', 'save', 'cloud', 'profile', 'leaderboard', 'mailbox'];
let activeModal = null;
let modalCloseTimer = null;

function triggerModalShellAnim(cls) {
  if (!modalShell) return;
  modalShell.classList.remove('anim-enter', 'anim-exit', 'anim-slide-right', 'anim-slide-left');
  void modalShell.offsetWidth;
  modalShell.classList.add(cls);
}

function getModalSubtitle(tab) {
  const isId = (typeof state !== 'undefined' && state.lang === 'id');
  const subs = isId ? {
    shop: 'ALTAR SUMMON & SUPLAI', hero: 'SKUAD & SHRINE HERO', growth: 'ATRIBUT TEMPUR',
    gear: 'GUDANG RELIC & MERGE', mission: 'MISI & PRESTASI', dungeon: 'RAID TITAN & MENARA',
    catalog: 'ARSIP ASET', afk: 'HARTA OFFLINE', audio: 'KONSOL SISTEM',
    save: 'KODE PROGRES', cloud: 'AKUN & SINKRON', profile: 'PROFIL HUNTER',
    leaderboard: 'PERINGKAT REALM', mailbox: 'PESAN & HADIAH SERVER'
  } : {
    shop: 'SUMMON ALTAR & SUPPLY', hero: 'ROSTER & AWAKENING SHRINE', growth: 'COMBAT ATTRIBUTES',
    gear: 'RELIC VAULT & MERGE', mission: 'QUESTS & ACHIEVEMENTS', dungeon: 'TITAN RAIDS & TOWER',
    catalog: 'ASSET ARCHIVE', afk: 'IDLE TREASURY', audio: 'SYSTEM CONSOLE',
    save: 'PROGRESS CODE', cloud: 'ACCOUNT & SYNC', profile: 'HUNTER PROFILE',
    leaderboard: 'GLOBAL RANKINGS', mailbox: 'SANCTUARY INBOX'
  };
  return subs[tab] || '';
}

function openModal(tab) {
  if (modalCloseTimer) {
    clearTimeout(modalCloseTimer);
    modalCloseTimer = null;
    modalBackdrop.classList.remove('closing');
  }
  const prevTab = activeModal;
  const wasOpen = modalBackdrop.classList.contains('open') && !!prevTab;
  activeModal = tab;
  const titles = {
    shop: 'SHOP',
    hero: 'HERO',
    growth: 'GROWTH',
    gear: 'GEAR',
    mission: 'MISSION',
    dungeon: 'DUNGEON',
    catalog: 'ASSETS',
    afk: 'AFK REWARD',
    audio: (typeof t === 'function') ? t('modal_audio_title') : 'SETTINGS',
    save: 'SAVE',
    cloud: 'ACCOUNT',
    profile: 'PROFILE',
    leaderboard: (typeof t === 'function') ? t('modal_lb_title') : 'RANKINGS',
    mailbox: (typeof t === 'function') ? t('modal_mail_title') : 'MAILBOX'
  };
  modalTitle.textContent = titles[tab] || tab.toUpperCase();
  const modalSubEl = document.getElementById('modal-subtitle');
  if (modalSubEl) modalSubEl.textContent = getModalSubtitle(tab);
  renderModalContent(tab);
  modalBackdrop.classList.add('open');

  if (wasOpen && prevTab !== tab) {
    const prevIdx = MODAL_TAB_ORDER.indexOf(prevTab);
    const nextIdx = MODAL_TAB_ORDER.indexOf(tab);
    const slideRight = (prevIdx === -1 || nextIdx === -1) ? true : (nextIdx > prevIdx);
    triggerModalShellAnim(slideRight ? 'anim-slide-right' : 'anim-slide-left');
  } else if (!wasOpen) {
    triggerModalShellAnim('anim-enter');
  }
}

let heroStageRaf = null;
let heroStageAnimMode = 'idle';
const _hdHeroSheetCache = new Map();

// Build a 2x supersampled, alpha-aware Contrast-Adaptive Sharpened (CAS) offscreen sprite sheet
// and auto-measure exact boot centroid (footCxRatio, footBottomRatio) for dead-center altar standing.
function _getHdHeroSheet(sheet, frames) {
  if (!sheet || !sheet.complete || !sheet.naturalWidth || !sheet.naturalHeight) return null;
  const key = `${sheet.currentSrc || sheet.src}|${frames}`;
  if (_hdHeroSheetCache.has(key)) return _hdHeroSheetCache.get(key);

  const sw = sheet.naturalWidth;
  const sh = sheet.naturalHeight;
  const fw = Math.max(1, Math.floor(sw / Math.max(1, frames)));

  // 1. Measure exact foot horizontal midpoint & lowest pixel on Frame 0
  let footCxRatio = 0.5;
  let footBottomRatio = 0.968;
  try {
    const probe = document.createElement('canvas');
    probe.width = fw;
    probe.height = sh;
    const pctx = probe.getContext('2d', { willReadFrequently: true });
    pctx.drawImage(sheet, 0, 0, fw, sh, 0, 0, fw, sh);
    const pd = pctx.getImageData(0, 0, fw, sh).data;
    let maxY = 0;
    for (let y = sh - 1; y >= 0; y--) {
      let rowHit = false;
      for (let x = 0; x < fw; x++) {
        if (pd[(y * fw + x) * 4 + 3] > 30) { rowHit = true; break; }
      }
      if (rowHit) { maxY = y; break; }
    }
    if (maxY > 0) {
      footBottomRatio = (maxY + 1) / sh;
      const bandTop = Math.max(0, maxY - 10);
      let sumX = 0, cnt = 0;
      for (let y = bandTop; y <= maxY; y++) {
        for (let x = 0; x < fw; x++) {
          const a = pd[(y * fw + x) * 4 + 3];
          if (a > 48) { sumX += x; cnt++; }
        }
      }
      if (cnt > 0) footCxRatio = (sumX / cnt) / fw;
    }
  } catch (_) {}

  // 2. Render 2x supersampled HD canvas + alpha-safe Unsharp Mask (zero halo on transparent edges)
  const up = 2;
  const uw = sw * up;
  const uh = sh * up;
  const hdCv = document.createElement('canvas');
  hdCv.width = uw;
  hdCv.height = uh;
  const hctx = hdCv.getContext('2d', { willReadFrequently: true });
  hctx.imageSmoothingEnabled = true;
  hctx.imageSmoothingQuality = 'high';
  hctx.drawImage(sheet, 0, 0, uw, uh);

  try {
    const imgData = hctx.getImageData(0, 0, uw, uh);
    const src = new Uint8ClampedArray(imgData.data);
    const dst = imgData.data;
    const strength = 0.85;
    for (let y = 1; y < uh - 1; y++) {
      const row = y * uw;
      for (let x = 1; x < uw - 1; x++) {
        const i = (row + x) * 4;
        const aC = src[i + 3];
        if (aC < 24) continue;
        // Alpha-weighted 4-neighbor average prevents any white/dark haloing at silhouette borders
        const nIdx = [i - 4, i + 4, i - uw * 4, i + uw * 4];
        let wSum = 0, avgR = 0, avgG = 0, avgB = 0;
        for (let k = 0; k < 4; k++) {
          const ni = nIdx[k];
          const na = src[ni + 3];
          if (na > 24) {
            avgR += src[ni] * na;
            avgG += src[ni + 1] * na;
            avgB += src[ni + 2] * na;
            wSum += na;
          }
        }
        if (wSum > 0) {
          avgR /= wSum;
          avgG /= wSum;
          avgB /= wSum;
          // Mild local contrast-adaptive damping to avoid oversharpening noise
          const dR = src[i] - avgR;
          const dG = src[i + 1] - avgG;
          const dB = src[i + 2] - avgB;
          const edgeMag = Math.abs(dR) + Math.abs(dG) + Math.abs(dB);
          const gain = edgeMag > 18 ? strength : strength * 0.45;
          dst[i]     = Math.max(0, Math.min(255, Math.round(src[i] + dR * gain)));
          dst[i + 1] = Math.max(0, Math.min(255, Math.round(src[i + 1] + dG * gain)));
          dst[i + 2] = Math.max(0, Math.min(255, Math.round(src[i + 2] + dB * gain)));
          // Crisp silhouette edge alpha contrast slightly
          if (aC > 90 && aC < 248) dst[i + 3] = Math.min(255, Math.round(aC * 1.12));
        }
      }
    }
    hctx.putImageData(imgData, 0, 0);
  } catch (_) {}

  const entry = { canvas: hdCv, up, fw: fw * up, fh: uh, rawFw: fw, rawFh: sh, footCxRatio, footBottomRatio };
  _hdHeroSheetCache.set(key, entry);
  return entry;
}

function stopHeroStagePreview() {
  if (heroStageRaf) {
    cancelAnimationFrame(heroStageRaf);
    heroStageRaf = null;
  }
}
function startHeroStagePreview(hero, mode) {
  stopHeroStagePreview();
  heroStageAnimMode = mode || 'idle';
  const cv = document.getElementById('hero-stage-canvas');
  if (!cv || !hero) return;
  const c = cv.getContext('2d');
  if (typeof ensureHeroSprites === 'function') ensureHeroSprites(hero);
  const hSpr = hero.sprites || { idle: 'zackIdle', run: 'zackRun', burst: 'zackBurst' };
  const hFC = hero.frameCounts || { idle: 4, run: 6, burst: 4 };
  const cfg = hero.scaleCfg || DEFAULT_HERO_SCALE;
  const cssW = Number(cv.dataset.cssW) || parseInt(cv.getAttribute('width'), 10) || 460;
  const cssH = Number(cv.dataset.cssH) || parseInt(cv.getAttribute('height'), 10) || 420;
  cv.dataset.cssW = String(cssW);
  cv.dataset.cssH = String(cssH);
  const dpr = Math.max(2, Math.min(window.devicePixelRatio || 1, 3));
  if (cv.width !== Math.round(cssW * dpr) || cv.height !== Math.round(cssH * dpr)) {
    cv.width = Math.round(cssW * dpr);
    cv.height = Math.round(cssH * dpr);
  }
  const startTs = performance.now();
  let cachedAltarX = cssW / 2;
  let cachedAltarY = cssH * 0.80;

  function drawFrame(now) {
    if (activeModal !== 'hero' || !document.getElementById('hero-stage-canvas')) {
      heroStageRaf = null;
      return;
    }
    heroStageRaf = requestAnimationFrame(drawFrame);
    const w = cssW, h = cssH;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'high';

    const st = heroStageAnimMode;
    const sheet = IMGS[hSpr[st]] || IMGS[hSpr.idle];
    const frames = hFC[st] || 4;
    const fps = st === 'idle' ? 5.6 : (st === 'run' ? 9.5 : 8.0);
    const elapsed = (now - startTs) / 1000;
    const idlePingPong = [0, 1, 2, 3, 2, 1];
    const fIdx = (st === 'idle' && frames === 4)
      ? idlePingPong[Math.floor(elapsed * fps) % idlePingPong.length]
      : (Math.floor(elapsed * fps) % frames);

    // Compute exact dead-center of hero_shrine_bg.webp inner glowing altar ring (0.5000, 0.7056)
    const rootEl = cv.closest('.hs-root');
    const bgEl = rootEl ? rootEl.querySelector('.hs-bg-img') : null;
    if (rootEl && !rootEl.classList.contains('zoomed') && bgEl && bgEl.naturalWidth && bgEl.naturalHeight) {
      const bgRect = bgEl.getBoundingClientRect();
      const cvRect = cv.getBoundingClientRect();
      if (bgRect.width > 10 && cvRect.width > 10 && cvRect.height > 10) {
        const bgSc = Math.max(bgRect.width / bgEl.naturalWidth, bgRect.height / bgEl.naturalHeight);
        const renW = bgEl.naturalWidth * bgSc;
        const renH = bgEl.naturalHeight * bgSc;
        const imgLeft = bgRect.left + (bgRect.width - renW) * 0.50;
        const imgTop  = bgRect.top  + (bgRect.height - renH) * 0.46;
        const altarScreenX = imgLeft + renW * 0.5000;
        const altarScreenY = imgTop  + renH * 0.7056;
        cachedAltarX = ((altarScreenX - cvRect.left) / cvRect.width) * w;
        cachedAltarY = ((altarScreenY - cvRect.top) / cvRect.height) * h;
      }
    }
    const cx = cachedAltarX;
    const footY = cachedAltarY;

    if (typeof drawHeroSignatureCircle === 'function') {
      drawHeroSignatureCircle(c, hero.id, cx, footY, now, { scaleMult: 1.38, squishY: 0.42, alphaMult: 0.90 });
    }

    if (sheet && sheet.complete && sheet.naturalWidth) {
      const hd = _getHdHeroSheet(sheet, frames);
      const rawFw = hd ? hd.rawFw : (sheet.naturalWidth / frames);
      const rawFh = hd ? hd.rawFh : sheet.naturalHeight;
      const footCxRatio = hd ? hd.footCxRatio : 0.5;
      const footBottomRatio = hd ? hd.footBottomRatio : 0.968;

      // Lock uniform character scale across idle/run/burst (prevent 240px burst canvas padding from shrinking body)
      const baseIdleCfg = cfg.idle || 0.59;
      const maxIdleSc = Math.min((w * 0.94) / 240, (footY * 0.96) / 192);
      const idleSc = Math.min(baseIdleCfg * 1.72, maxIdleSc);
      const sc = idleSc * ((cfg[st] || baseIdleCfg) / baseIdleCfg);
      const dw = rawFw * sc;
      const dh = rawFh * sc;
      const drawOffsetX = -dw * footCxRatio;
      const drawOffsetY = -dh * footBottomRatio;

      const breathSy = st === 'idle' ? (1 + Math.sin(now * 0.0042) * 0.012) : 1;
      const breathSx = st === 'idle' ? (1 - Math.sin(now * 0.0042) * 0.005) : 1;
      const strideY = st === 'run' ? (-Math.abs(Math.sin(now * 0.014)) * 3.0) : 0;

      // Soft feathered contact shadow grounding boots onto altar stone
      c.save();
      const shRx = Math.max(24, dw * 0.17);
      const shRy = 6.5;
      c.translate(cx, footY + 1);
      c.scale(1, shRy / shRx);
      const shGrad = c.createRadialGradient(0, 0, 2, 0, 0, shRx);
      shGrad.addColorStop(0, 'rgba(3, 5, 14, 0.58)');
      shGrad.addColorStop(0.65, 'rgba(3, 5, 14, 0.24)');
      shGrad.addColorStop(1, 'rgba(3, 5, 14, 0)');
      c.fillStyle = shGrad;
      c.beginPath();
      c.arc(0, 0, shRx, 0, Math.PI * 2);
      c.fill();
      c.restore();

      c.save();
      c.imageSmoothingEnabled = true;
      c.imageSmoothingQuality = 'high';
      if (hero.tintFilter) c.filter = hero.tintFilter;
      c.translate(cx, footY + strideY);
      c.scale(breathSx, breathSy);
      if (hd) {
        c.drawImage(hd.canvas, fIdx * hd.fw, 0, hd.fw, hd.fh, drawOffsetX, drawOffsetY, dw, dh);
      } else {
        c.drawImage(sheet, fIdx * rawFw, 0, rawFw, rawFh, drawOffsetX, drawOffsetY, dw, dh);
      }
      c.restore();
    }
  }
  heroStageRaf = requestAnimationFrame(drawFrame);
}

function closeModal(immediate = false) {
  stopHeroStagePreview();
  if (typeof stopSummonBannerPreview === 'function') stopSummonBannerPreview();
  if (typeof stopGrowthHold === 'function') stopGrowthHold();
  if (typeof stopCoreTraitAuto === 'function') stopCoreTraitAuto('', false);
  if (typeof state !== 'undefined') {
    state.heroRosterDrawerOpen = false;
    state.relicOverlayId = null;
  }
  activeModal = null;
  if (modalCloseTimer) {
    clearTimeout(modalCloseTimer);
    modalCloseTimer = null;
  }
  if (immediate || !modalBackdrop.classList.contains('open')) {
    modalBody.classList.remove('hero-shrine-mode');
    modalBackdrop.classList.remove('open', 'closing');
    if (modalShell) modalShell.classList.remove('anim-enter', 'anim-exit', 'anim-slide-right', 'anim-slide-left');
    if (typeof flushDeferredUnlockPopups === 'function') {
      setTimeout(() => flushDeferredUnlockPopups(), 60);
    }
    return;
  }
  modalBackdrop.classList.add('closing');
  triggerModalShellAnim('anim-exit');
  modalCloseTimer = setTimeout(() => {
    modalCloseTimer = null;
    modalBody.classList.remove('hero-shrine-mode');
    modalBackdrop.classList.remove('open', 'closing');
    if (modalShell) modalShell.classList.remove('anim-exit');
    if (typeof flushDeferredUnlockPopups === 'function') flushDeferredUnlockPopups();
  }, 185);
}

let _chapterBannerTimer = null;
function showChapterBanner(chapterNum, biomeName, bossName) {
  // Never obstruct open modals / summon reveal / auto core traits — toast handles quiet notice
  if (typeof isAnyBlockingUiOpen === 'function' && isAnyBlockingUiOpen()) return;
  let el = document.getElementById('chapter-banner-ribbon');
  if (!el) {
    el = document.createElement('div');
    el.id = 'chapter-banner-ribbon';
    el.className = 'ch-banner-ribbon';
    el.setAttribute('aria-live', 'polite');
    document.body.appendChild(el);
  }
  el.innerHTML = `
    <div class="ch-br-kicker">NEW REALM UNLOCKED</div>
    <div class="ch-br-title">CHAPTER ${chapterNum} · ${biomeName}</div>
    <div class="ch-br-sub">REALM GUARDIAN · <b>${bossName}</b></div>`;
  el.classList.remove('show');
  void el.offsetWidth;
  el.classList.add('show');
  if (_chapterBannerTimer) clearTimeout(_chapterBannerTimer);
  _chapterBannerTimer = setTimeout(() => {
    _chapterBannerTimer = null;
    el.classList.remove('show');
  }, 2300);
}

/* ===================== DRAMATIC ANIME BATTLE LOADING TRANSITION (1.4s) ===================== */
let battleTransitionActive = false;
let blRaf = null;
function playBattleTransition({ title, subtitle, duration = 1400, onMidpoint }) {
  const ov = document.getElementById('battle-loading-overlay');
  const titleEl = document.getElementById('bl-title');
  const subEl = document.getElementById('bl-sub');
  const fillEl = document.getElementById('bl-bar-fill');
  const pctEl = document.getElementById('bl-pct');
  const cv = document.getElementById('bl-hero-canvas');
  if (!ov || battleTransitionActive) {
    if (typeof onMidpoint === 'function') onMidpoint();
    return;
  }
  battleTransitionActive = true;
  closeModal(true);
  if (titleEl) titleEl.textContent = title || 'ENTERING BATTLEFIELD';
  if (subEl) subEl.textContent = subtitle || 'PREPARING SQUAD...';
  if (fillEl) fillEl.style.width = '0%';
  if (pctEl) pctEl.textContent = 'LOADING BATTLEFIELD... 0%';

  ov.classList.remove('wipe-out');
  ov.classList.add('active', 'wipe-in');
  playSfx('burst');

  const activeH = getActiveHero();
  if (typeof ensureHeroSprites === 'function') ensureHeroSprites(activeH);
  const hSpr = activeH.sprites || { run: 'zackRun', idle: 'zackIdle' };
  const hFC = activeH.frameCounts || { run: 6, idle: 4 };
  const activeScCfg = activeH.scaleCfg || DEFAULT_HERO_SCALE;
  const baseSc = (activeScCfg.run || 0.64) * 1.88;
  const runFootPad = (activeScCfg.footPad && activeScCfg.footPad.run) || 6;
  const c = cv ? cv.getContext('2d') : null;
  const blCssW = cv ? (Number(cv.dataset.cssW) || parseInt(cv.getAttribute('width'), 10) || 260) : 260;
  const blCssH = cv ? (Number(cv.dataset.cssH) || parseInt(cv.getAttribute('height'), 10) || 240) : 240;
  if (cv) { cv.dataset.cssW = String(blCssW); cv.dataset.cssH = String(blCssH); }
  const blDpr = Math.min(window.devicePixelRatio || 1, 2);
  if (cv && (cv.width !== Math.round(blCssW * blDpr) || cv.height !== Math.round(blCssH * blDpr))) {
    cv.width = Math.round(blCssW * blDpr);
    cv.height = Math.round(blCssH * blDpr);
  }
  const startTs = performance.now();
  const holdDur = Math.max(900, duration - 280);
  let midDone = false;

  function tick(now) {
    const elapsed = now - startTs;
    const prog = Math.max(0, Math.min(1, elapsed / holdDur));
    const easedPct = Math.round(Math.min(100, (1 - Math.pow(1 - prog, 1.8)) * 100));
    if (fillEl) fillEl.style.width = `${easedPct}%`;
    if (pctEl) pctEl.textContent = easedPct >= 100 ? 'READY! ENGAGING...' : `LOADING BATTLEFIELD... ${easedPct}%`;

    if (!midDone && prog >= 0.42) {
      midDone = true;
      if (typeof onMidpoint === 'function') {
        try { onMidpoint(); } catch (err) {
          console.error('[BattleTransition]', err);
          if (window.__SH_REPORT_ERROR) window.__SH_REPORT_ERROR('BattleTransition', err);
        }
      }
    }

    if (c && cv) {
      c.setTransform(blDpr, 0, 0, blDpr, 0, 0);
      c.clearRect(0, 0, blCssW, blCssH);
      c.imageSmoothingEnabled = true;
      c.imageSmoothingQuality = 'high';
      const sheet = IMGS[hSpr.run] || IMGS[hSpr.idle];
      const frames = hFC.run || 6;
      if (sheet && sheet.complete && sheet.naturalWidth) {
        const fw = sheet.naturalWidth / frames;
        const fh = sheet.naturalHeight;
        const fIdx = Math.floor((elapsed / 1000) * 10.5) % frames;
        const dw = fw * baseSc;
        const dh = fh * baseSc;
        const footOff = runFootPad * baseSc;
        const cx = blCssW * 0.52;
        const footY = blCssH * 0.88;
        const strideY = -Math.abs(Math.sin(now * 0.015)) * 3.0;
        c.fillStyle = 'rgba(4, 6, 14, 0.52)';
        c.beginPath();
        c.ellipse(cx, footY, 36, 6, 0, 0, Math.PI * 2);
        c.fill();
        c.save();
        if (activeH.tintFilter) c.filter = activeH.tintFilter;
        c.drawImage(sheet, fIdx * fw, 0, fw, fh, cx - dw / 2, footY - dh + footOff + strideY, dw, dh);
        c.restore();
      }
    }

    if (elapsed < holdDur) {
      blRaf = requestAnimationFrame(tick);
    } else {
      ov.classList.remove('wipe-in');
      ov.classList.add('wipe-out');
      setTimeout(() => {
        ov.classList.remove('active', 'wipe-out');
        battleTransitionActive = false;
        blRaf = null;
        if (typeof flushDeferredUnlockPopups === 'function') {
          flushDeferredUnlockPopups();
        } else if (unlockPopupQueue.length > 0 && !unlockPopupActive) {
          showNextUnlockPopup();
        }
      }, 280);
    }
  }
  if (blRaf) cancelAnimationFrame(blRaf);
  blRaf = requestAnimationFrame(tick);
}

document.getElementById('modal-close').addEventListener('click', () => closeModal());
modalBackdrop.addEventListener('click', (e) => { if (e.target === modalBackdrop) closeModal(); });
document.querySelectorAll('.nav-tab-btn').forEach(btn => {
  btn.addEventListener('click', () => openModal(btn.dataset.modal));
});

function cardBgByTier(tier) {
  if (tier === 'xmas' || tier === 'god') return window.__A['card_grid_god.png'];
  if (tier === 'lr_plus' || tier === 'lr+') return window.__A['card_grid_lr_plus.png'];
  if (tier === 'lr') return window.__A['card_grid_lr.png'];
  if (tier === 'ur_plus' || tier === 'ur+') return window.__A['card_grid_ur_plus.png'];
  if (tier === 'ur') return window.__A['card_grid_ur.png'];
  if (tier === 'ssr') return window.__A['card_grid_ssr.png'];
  if (tier === 'epic') return window.__A['card_grid_epic.png'];
  if (tier === 'rare') return window.__A['card_grid_rare.png'];
  return window.__A['card_grid_common.png'];
}
let _tierBadgeSvgSeq = 0;

function renderTierBadgeHtml(tier, size = 'md', extraClass = '') {
  const raw = String(tier || 'ssr').toLowerCase().trim();
  const key = raw === 'ur_plus' ? 'ur+' : (raw === 'lr_plus' ? 'lr+' : raw);
  const id = `sbt${++_tierBadgeSvgSeq}`;
  const clsTier = key.replace('+', '-plus');
  const cls = `sb-tier-svg sb-tier-${clsTier} sb-tier-sz-${size}${extraClass ? ' ' + extraClass : ''}`;
  const font = "'Cinzel', Georgia, 'Times New Roman', serif";
  const label = key.toUpperCase();

  const plaque = (bGrad, bDark, cGrad, rGlow, rimHi, sheenOp = 0.24) => `
    <polygon points="44,21 56,15 124,15 136,21 144,36 136,51 124,57 56,57 44,51 36,36" fill="rgba(2,4,10,0.72)" transform="translate(0,2)"/>
    <polygon points="44,20 56,14 124,14 136,20 144,35 136,50 124,56 56,56 44,50 36,35" fill="url(#${bDark})"/>
    <polygon points="36,35 44,20 56,14 124,14 136,20 144,35 134,35 122,19 58,19 46,35" fill="url(#${bGrad})"/>
    <polygon points="46,23 57,18 123,18 134,23 140,35 134,47 123,52 57,52 46,47 40,35" fill="url(#${cGrad})" stroke="${rimHi}" stroke-width="1.15"/>
    <ellipse cx="90" cy="35" rx="44" ry="15" fill="url(#${rGlow})" opacity="0.72"/>
    <polygon points="50,25 59,21 121,21 130,25 135,35 130,45 121,49 59,49 50,45 45,35" fill="none" stroke="${rimHi}" stroke-width="0.75" opacity="0.45"/>
    <clipPath id="${id}cp"><polygon points="46,23 57,18 123,18 134,23 140,35 134,47 123,52 57,52 46,47 40,35"/></clipPath>
    <g clip-path="url(#${id}cp)">
      <polygon points="42,16 86,16 66,54 36,54" fill="#ffffff" opacity="${(sheenOp * 0.45).toFixed(2)}"/>
      <polygon points="92,16 106,16 86,54 72,54" fill="#ffffff" opacity="${(sheenOp * 0.72).toFixed(2)}"/>
      <polygon points="111,16 116,16 96,54 91,54" fill="#ffffff" opacity="${(sheenOp * 0.40).toFixed(2)}"/>
    </g>`;

  const text3D = (txt, tGrad, shadowCol, strokeCol, fz = 22, ls = 1.8) => `
    <text x="90" y="37.2" text-anchor="middle" dominant-baseline="central" font-family="${font}" font-size="${fz}" font-weight="900" letter-spacing="${ls}" fill="${strokeCol}" stroke="${strokeCol}" stroke-width="5.2" stroke-linejoin="round" paint-order="stroke">${txt}</text>
    <text x="90" y="36.6" text-anchor="middle" dominant-baseline="central" font-family="${font}" font-size="${fz}" font-weight="900" letter-spacing="${ls}" fill="${shadowCol}">${txt}</text>
    <text x="90" y="35.1" text-anchor="middle" dominant-baseline="central" font-family="${font}" font-size="${fz}" font-weight="900" letter-spacing="${ls}" fill="url(#${tGrad})">${txt}</text>`;

  let svgInner = '';
  if (key === 'xmas') {
    svgInner = `
      <defs>
        <linearGradient id="${id}b" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#ffffff"/><stop offset="22%" stop-color="#38f2c8"/>
          <stop offset="52%" stop-color="#6beeff"/><stop offset="78%" stop-color="#ff5c7c"/><stop offset="100%" stop-color="#ffe484"/>
        </linearGradient>
        <linearGradient id="${id}bd" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#0f6b7a"/><stop offset="100%" stop-color="#071d2e"/>
        </linearGradient>
        <linearGradient id="${id}au" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#ffffff"/><stop offset="35%" stop-color="#a5f3fc"/><stop offset="72%" stop-color="#38f2c8"/><stop offset="100%" stop-color="#ffe484"/>
        </linearGradient>
        <linearGradient id="${id}cr" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#ff9db2"/><stop offset="50%" stop-color="#ff4d6d"/><stop offset="100%" stop-color="#9e1232"/>
        </linearGradient>
        <linearGradient id="${id}c" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#0d2b3e"/><stop offset="55%" stop-color="#081624"/><stop offset="100%" stop-color="#190814"/>
        </linearGradient>
        <radialGradient id="${id}g" cx="50%" cy="50%" r="58%">
          <stop offset="0%" stop-color="#38f2c8" stop-opacity="0.82"/><stop offset="55%" stop-color="#6beeff" stop-opacity="0.36"/><stop offset="100%" stop-color="#ff5c7c" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="${id}t" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#ffffff"/><stop offset="44%" stop-color="#d5fff6"/><stop offset="78%" stop-color="#6beeff"/><stop offset="100%" stop-color="#ffe082"/>
        </linearGradient>
      </defs>
      <circle cx="90" cy="35" r="33" fill="none" stroke="url(#${id}b)" stroke-width="1.7" opacity="0.88"/>
      <circle cx="90" cy="35" r="28" fill="none" stroke="#a5f3fc" stroke-width="1" opacity="0.68" stroke-dasharray="6 4"/>
      <g stroke="#041824" stroke-width="1.0" stroke-linejoin="round">
        <path d="M50,19 C28,10 13,9 0,1 C6,15 19,23 42,27 Z" fill="url(#${id}au)"/>
        <path d="M44,25 C22,20 11,20 2,15 C9,28 21,34 40,35 Z" fill="url(#${id}b)"/>
        <path d="M42,33 C23,34 12,37 4,33 C12,43 24,46 42,45 Z" fill="url(#${id}cr)"/>
        <path d="M45,42 C30,48 20,53 12,51 C22,59 35,59 50,53 Z" fill="url(#${id}au)"/>
        <path d="M130,19 C152,10 167,9 180,1 C174,15 161,23 138,27 Z" fill="url(#${id}au)"/>
        <path d="M136,25 C158,20 169,20 178,15 C171,28 159,34 140,35 Z" fill="url(#${id}b)"/>
        <path d="M138,33 C157,34 168,37 176,33 C168,43 156,46 138,45 Z" fill="url(#${id}cr)"/>
        <path d="M135,42 C150,48 160,53 168,51 C158,59 145,59 130,53 Z" fill="url(#${id}au)"/>
      </g>
      ${plaque(id + 'b', id + 'bd', id + 'c', id + 'g', '#a5f3fc', 0.36)}
      <path d="M68,16 L73,6 L80,12 L86,3 L90,0 L94,3 L100,12 L107,6 L112,16 Z" fill="url(#${id}au)" stroke="#051c29" stroke-width="0.95" stroke-linejoin="round"/>
      <polygon points="90,3 95,11 90,18 85,11" fill="url(#${id}cr)" stroke="#ffffff" stroke-width="0.8"/>
      <circle cx="73" cy="6" r="1.5" fill="#ff5c7c"/><circle cx="107" cy="6" r="1.5" fill="#ff5c7c"/>
      <polygon points="77,53 90,68 103,53 90,58" fill="url(#${id}au)" stroke="#051c29" stroke-width="0.95"/>
      <polygon points="90,54 94,60 90,65 86,60" fill="url(#${id}cr)" stroke="#ffffff" stroke-width="0.6"/>
      <path d="M22,8 L23.5,11.5 L27,13 L23.5,14.5 L22,18 L20.5,14.5 L17,13 L20.5,11.5 Z" fill="#ffffff"/>
      <path d="M158,8 L159.5,11.5 L163,13 L159.5,14.5 L158,18 L156.5,14.5 L153,13 L156.5,11.5 Z" fill="#a5f3fc"/>
      ${text3D('XMAS', id + 't', '#0a4a5e', '#03121c', 20.5, 1.8)}`;
  } else if (key === 'god') {
    svgInner = `
      <defs>
        <linearGradient id="${id}b" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#fff8cc"/><stop offset="24%" stop-color="#f472b6"/>
          <stop offset="50%" stop-color="#e879f9"/><stop offset="76%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#fde047"/>
        </linearGradient>
        <linearGradient id="${id}bd" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#9333ea"/><stop offset="100%" stop-color="#2e084f"/>
        </linearGradient>
        <linearGradient id="${id}au" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#ffffff"/><stop offset="35%" stop-color="#ffe680"/><stop offset="75%" stop-color="#d99b26"/><stop offset="100%" stop-color="#fff3b0"/>
        </linearGradient>
        <linearGradient id="${id}et" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#f5d0fe"/><stop offset="48%" stop-color="#a855f7"/><stop offset="100%" stop-color="#38bdf8"/>
        </linearGradient>
        <linearGradient id="${id}c" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#2c0c47"/><stop offset="55%" stop-color="#150526"/><stop offset="100%" stop-color="#080212"/>
        </linearGradient>
        <radialGradient id="${id}g" cx="50%" cy="50%" r="58%">
          <stop offset="0%" stop-color="#e879f9" stop-opacity="0.78"/><stop offset="55%" stop-color="#38bdf8" stop-opacity="0.34"/><stop offset="100%" stop-color="#e879f9" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="${id}t" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#ffffff"/><stop offset="45%" stop-color="#fce7ff"/><stop offset="78%" stop-color="#fde047"/><stop offset="100%" stop-color="#f472b6"/>
        </linearGradient>
      </defs>
      <circle cx="90" cy="35" r="32.5" fill="none" stroke="url(#${id}b)" stroke-width="1.6" opacity="0.82"/>
      <circle cx="90" cy="35" r="28" fill="none" stroke="url(#${id}au)" stroke-width="0.95" opacity="0.65" stroke-dasharray="9 4"/>
      <g stroke="#24053d" stroke-width="1.0" stroke-linejoin="round">
        <path d="M50,19 C29,10 14,9 1,1 C6,15 19,23 42,27 Z" fill="url(#${id}au)"/>
        <path d="M44,25 C23,20 12,20 2,15 C9,28 21,34 40,35 Z" fill="url(#${id}b)"/>
        <path d="M42,33 C23,34 12,37 4,33 C12,43 24,46 42,45 Z" fill="url(#${id}et)"/>
        <path d="M45,42 C30,48 20,53 12,51 C22,59 35,59 50,53 Z" fill="url(#${id}au)"/>
        <path d="M52,50 C42,57 35,62 29,62 C39,65 49,62 59,56 Z" fill="url(#${id}et)"/>
        <path d="M130,19 C151,10 166,9 179,1 C174,15 161,23 138,27 Z" fill="url(#${id}au)"/>
        <path d="M136,25 C157,20 168,20 178,15 C171,28 159,34 140,35 Z" fill="url(#${id}b)"/>
        <path d="M138,33 C157,34 168,37 176,33 C168,43 156,46 138,45 Z" fill="url(#${id}et)"/>
        <path d="M135,42 C150,48 160,53 168,51 C158,59 145,59 130,53 Z" fill="url(#${id}au)"/>
        <path d="M128,50 C138,57 145,62 151,62 C141,65 131,62 121,56 Z" fill="url(#${id}et)"/>
      </g>
      <path d="M6,5 C18,14 29,19 45,23 M174,5 C162,14 151,19 135,23" stroke="#ffffff" stroke-width="1.15" fill="none" opacity="0.9"/>
      ${plaque(id + 'b', id + 'bd', id + 'c', id + 'g', '#ffe999', 0.34)}
      <path d="M67,16 L71,6 L78,12 L83,4 L87,11 L90,0 L93,11 L97,4 L102,12 L109,6 L113,16 Z" fill="url(#${id}au)" stroke="#2b0745" stroke-width="0.95" stroke-linejoin="round"/>
      <polygon points="90,4 94.5,12 90,19 85.5,12" fill="url(#${id}b)" stroke="#ffffff" stroke-width="0.8"/>
      <circle cx="71" cy="6" r="1.4" fill="#67e8f9"/><circle cx="109" cy="6" r="1.4" fill="#67e8f9"/>
      <circle cx="83" cy="4" r="1.5" fill="#f472b6"/><circle cx="97" cy="4" r="1.5" fill="#f472b6"/>
      <polygon points="77,53 90,68 103,53 90,58" fill="url(#${id}au)" stroke="#2b0745" stroke-width="0.95"/>
      <polygon points="90,54 94,60 90,65 86,60" fill="url(#${id}b)" stroke="#ffffff" stroke-width="0.6"/>
      <path d="M22,8 L23.5,11.5 L27,13 L23.5,14.5 L22,18 L20.5,14.5 L17,13 L20.5,11.5 Z" fill="#fff7cc"/>
      <path d="M158,8 L159.5,11.5 L163,13 L159.5,14.5 L158,18 L156.5,14.5 L153,13 L156.5,11.5 Z" fill="#a5f3fc"/>
      <polygon points="43,35 48,31 53,35 48,39" fill="#fde047"/>
      <polygon points="137,35 132,31 127,35 132,39" fill="#67e8f9"/>
      ${text3D('GOD', id + 't', '#6b1196', '#0d021a', 22.5, 2.4)}`;
  } else if (key === 'lr+') {
    svgInner = `
      <defs>
        <linearGradient id="${id}b" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#fff7c7"/><stop offset="35%" stop-color="#ffaa2b"/><stop offset="72%" stop-color="#e0480d"/><stop offset="100%" stop-color="#ffe57f"/>
        </linearGradient>
        <linearGradient id="${id}bd" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#d94e0f"/><stop offset="100%" stop-color="#4d1302"/>
        </linearGradient>
        <linearGradient id="${id}fl" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#fff8d1"/><stop offset="45%" stop-color="#ff9021"/><stop offset="100%" stop-color="#b52305"/>
        </linearGradient>
        <linearGradient id="${id}c" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#3b1506"/><stop offset="55%" stop-color="#1d0903"/><stop offset="100%" stop-color="#0d0301"/>
        </linearGradient>
        <radialGradient id="${id}g" cx="50%" cy="50%" r="55%">
          <stop offset="0%" stop-color="#ff9f2e" stop-opacity="0.72"/><stop offset="100%" stop-color="#ff6b00" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="${id}t" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#ffffff"/><stop offset="48%" stop-color="#ffe491"/><stop offset="100%" stop-color="#ff7a1a"/>
        </linearGradient>
      </defs>
      <circle cx="90" cy="35" r="31" fill="none" stroke="url(#${id}b)" stroke-width="1.4" opacity="0.7"/>
      <g fill="url(#${id}fl)" opacity="0.65">
        <polygon points="90,0 92,12 88,12"/><polygon points="90,68 92,56 88,56"/>
        <polygon points="62,5 70,15 66,17"/><polygon points="118,5 110,15 114,17"/>
        <polygon points="62,64 70,54 66,52"/><polygon points="118,64 110,54 114,52"/>
      </g>
      <g stroke="#3d0e02" stroke-width="1.05" stroke-linejoin="round">
        <path d="M47,20 C26,12 12,11 2,2 C7,16 18,24 41,28 Z" fill="url(#${id}fl)"/>
        <path d="M43,26 C24,22 14,22 4,17 C11,29 22,35 40,36 Z" fill="url(#${id}b)"/>
        <path d="M41,34 C25,35 16,38 9,35 C16,44 26,47 43,46 Z" fill="url(#${id}fl)"/>
        <path d="M45,44 C33,49 26,53 20,52 C28,58 39,58 51,53 Z" fill="url(#${id}bd)"/>
        <path d="M133,20 C154,12 168,11 178,2 C173,16 162,24 139,28 Z" fill="url(#${id}fl)"/>
        <path d="M137,26 C156,22 166,22 176,17 C169,29 158,35 140,36 Z" fill="url(#${id}b)"/>
        <path d="M139,34 C155,35 164,38 171,35 C164,44 154,47 137,46 Z" fill="url(#${id}fl)"/>
        <path d="M135,44 C147,49 154,53 160,52 C152,58 141,58 129,53 Z" fill="url(#${id}bd)"/>
      </g>
      <path d="M7,6 C17,15 28,20 43,24 M173,6 C163,15 152,20 137,24" stroke="#fff7cc" stroke-width="1.1" fill="none" opacity="0.85"/>
      ${plaque(id + 'b', id + 'bd', id + 'c', id + 'g', '#ffe082', 0.30)}
      <path d="M71,16 C73,7 77,4 82,9 L86,13 L90,2 L94,13 L98,9 C103,4 107,7 109,16 Z" fill="url(#${id}b)" stroke="#471203" stroke-width="0.95" stroke-linejoin="round"/>
      <polygon points="90,5 94.5,13 90,19 85.5,13" fill="#fff7cc" stroke="#ff6b00" stroke-width="0.8"/>
      <polygon points="79,53 90,67 101,53 90,58" fill="url(#${id}fl)" stroke="#471203" stroke-width="0.9"/>
      <polygon points="90,54 93.5,59 90,63.5 86.5,59" fill="#fff5ba"/>
      <polygon points="43,35 48,31 53,35 48,39" fill="#ffe066"/>
      <polygon points="137,35 132,31 127,35 132,39" fill="#ffe066"/>
      ${text3D('LR+', id + 't', '#8c2903', '#1a0501', 22, 1.6)}`;
  } else if (key === 'lr') {
    svgInner = `
      <defs>
        <linearGradient id="${id}b" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#dcfff2"/><stop offset="35%" stop-color="#34f5a8"/><stop offset="72%" stop-color="#0b8c5b"/><stop offset="100%" stop-color="#ffe28a"/>
        </linearGradient>
        <linearGradient id="${id}bd" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#0f9662"/><stop offset="100%" stop-color="#033322"/>
        </linearGradient>
        <linearGradient id="${id}au" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#fff4bf"/><stop offset="50%" stop-color="#e5b342"/><stop offset="100%" stop-color="#7a4e08"/>
        </linearGradient>
        <linearGradient id="${id}c" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#083022"/><stop offset="55%" stop-color="#041912"/><stop offset="100%" stop-color="#020b08"/>
        </linearGradient>
        <radialGradient id="${id}g" cx="50%" cy="50%" r="55%">
          <stop offset="0%" stop-color="#34f5a8" stop-opacity="0.68"/><stop offset="100%" stop-color="#34f5a8" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="${id}t" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#ffffff"/><stop offset="50%" stop-color="#b5fce0"/><stop offset="100%" stop-color="#22d68e"/>
        </linearGradient>
      </defs>
      <circle cx="90" cy="35" r="30" fill="none" stroke="url(#${id}b)" stroke-width="1.35" opacity="0.65"/>
      <circle cx="90" cy="35" r="26" fill="none" stroke="url(#${id}au)" stroke-width="0.9" opacity="0.5" stroke-dasharray="6 5"/>
      <g stroke="#03261a" stroke-width="1.05" stroke-linejoin="round">
        <path d="M46,21 L4,6 C11,17 20,24 41,28 Z" fill="url(#${id}au)"/>
        <path d="M42,27 L8,21 C15,30 24,35 40,36 Z" fill="url(#${id}b)"/>
        <path d="M41,35 L15,37 C22,44 30,47 43,46 Z" fill="url(#${id}au)"/>
        <path d="M44,44 L26,51 C33,55 41,56 50,53 Z" fill="url(#${id}bd)"/>
        <path d="M134,21 L176,6 C169,17 160,24 139,28 Z" fill="url(#${id}au)"/>
        <path d="M138,27 L172,21 C165,30 156,35 140,36 Z" fill="url(#${id}b)"/>
        <path d="M139,35 L165,37 C158,44 150,47 137,46 Z" fill="url(#${id}au)"/>
        <path d="M136,44 L154,51 C147,55 139,56 130,53 Z" fill="url(#${id}bd)"/>
      </g>
      <path d="M10,9 L42,23 M170,9 L138,23" stroke="#e6fff5" stroke-width="1" opacity="0.8"/>
      ${plaque(id + 'b', id + 'bd', id + 'c', id + 'g', '#a7f3d0', 0.28)}
      <polygon points="75,16 81,7 86,12 90,1 94,12 99,7 105,16" fill="url(#${id}au)" stroke="#04261a" stroke-width="0.95" stroke-linejoin="round"/>
      <polygon points="90,5 94,13 90,19 86,13" fill="#6ee7b7" stroke="#ffffff" stroke-width="0.7"/>
      <polygon points="82,53 90,66 98,53 90,57" fill="url(#${id}au)" stroke="#04261a" stroke-width="0.9"/>
      <polygon points="90,54 93,59 90,63 87,59" fill="#34f5a8"/>
      <polyline points="48,30 43,35 48,40" fill="none" stroke="#ffe28a" stroke-width="1.6"/>
      <polyline points="132,30 137,35 132,40" fill="none" stroke="#ffe28a" stroke-width="1.6"/>
      ${text3D('LR', id + 't', '#075739', '#02120b', 24, 3.0)}`;
  } else if (key === 'ur+') {
    svgInner = `
      <defs>
        <linearGradient id="${id}b" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#e8fdff"/><stop offset="32%" stop-color="#38d9ff"/><stop offset="68%" stop-color="#0d78c2"/><stop offset="100%" stop-color="#ffe28a"/>
        </linearGradient>
        <linearGradient id="${id}bd" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#1888cc"/><stop offset="100%" stop-color="#06284d"/>
        </linearGradient>
        <linearGradient id="${id}au" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#fff4bf"/><stop offset="50%" stop-color="#f2bf49"/><stop offset="100%" stop-color="#8f5d0c"/>
        </linearGradient>
        <linearGradient id="${id}c" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#0b2844"/><stop offset="55%" stop-color="#061426"/><stop offset="100%" stop-color="#030914"/>
        </linearGradient>
        <radialGradient id="${id}g" cx="50%" cy="50%" r="55%">
          <stop offset="0%" stop-color="#38d9ff" stop-opacity="0.68"/><stop offset="100%" stop-color="#38d9ff" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="${id}t" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#ffffff"/><stop offset="50%" stop-color="#a8f5ff"/><stop offset="100%" stop-color="#ffe066"/>
        </linearGradient>
      </defs>
      <circle cx="90" cy="35" r="28" fill="none" stroke="url(#${id}au)" stroke-width="1.3" opacity="0.65" stroke-dasharray="18 7"/>
      <g stroke="#05213d" stroke-width="1.05" stroke-linejoin="round">
        <path d="M44,24 L6,10 C13,20 21,26 40,31 Z" fill="url(#${id}au)"/>
        <path d="M41,30 L12,26 C18,33 26,37 40,39 Z" fill="url(#${id}b)"/>
        <path d="M42,38 L21,42 C27,48 34,51 46,50 Z" fill="url(#${id}bd)"/>
        <path d="M136,24 L174,10 C167,20 159,26 140,31 Z" fill="url(#${id}au)"/>
        <path d="M139,30 L168,26 C162,33 154,37 140,39 Z" fill="url(#${id}b)"/>
        <path d="M138,38 L159,42 C153,48 146,51 134,50 Z" fill="url(#${id}bd)"/>
      </g>
      <path d="M12,13 L40,25 M168,13 L140,25" stroke="#fff8d6" stroke-width="1" opacity="0.8"/>
      ${plaque(id + 'b', id + 'bd', id + 'c', id + 'g', '#ffe28a', 0.28)}
      <path d="M90,2 L93.5,11.5 L103,15 L93.5,18.5 L90,23 L86.5,18.5 L77,15 L86.5,11.5 Z" fill="url(#${id}au)" stroke="#07223d" stroke-width="0.9"/>
      <circle cx="90" cy="15" r="2.6" fill="#ffffff"/>
      <polygon points="90,50 95,55 90,64 85,55" fill="url(#${id}b)" stroke="#ffe28a" stroke-width="0.9"/>
      <polygon points="43,35 48,31 53,35 48,39" fill="#7ceeff"/>
      <polygon points="137,35 132,31 127,35 132,39" fill="#ffe28a"/>
      ${text3D('UR+', id + 't', '#094e82', '#030d1c', 22, 1.5)}`;
  } else if (key === 'ur') {
    svgInner = `
      <defs>
        <linearGradient id="${id}b" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#ffc7d6"/><stop offset="35%" stop-color="#ff3864"/><stop offset="75%" stop-color="#c4123b"/><stop offset="100%" stop-color="#ff9ebb"/>
        </linearGradient>
        <linearGradient id="${id}bd" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#c81640"/><stop offset="100%" stop-color="#4f0518"/>
        </linearGradient>
        <linearGradient id="${id}w" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#ffe1a8"/><stop offset="45%" stop-color="#ff456e"/><stop offset="100%" stop-color="#7a0924"/>
        </linearGradient>
        <linearGradient id="${id}c" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#3d0b1a"/><stop offset="55%" stop-color="#1e050d"/><stop offset="100%" stop-color="#0d0206"/>
        </linearGradient>
        <radialGradient id="${id}g" cx="50%" cy="50%" r="55%">
          <stop offset="0%" stop-color="#ff3b6b" stop-opacity="0.62"/><stop offset="100%" stop-color="#ff3b6b" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="${id}t" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#ffffff"/><stop offset="50%" stop-color="#ffc9d7"/><stop offset="100%" stop-color="#ff4d79"/>
        </linearGradient>
      </defs>
      <g stroke="#3d0412" stroke-width="1.1" stroke-linejoin="round">
        <path d="M42,27 L11,16 C18,24 23,29 38,34 Z" fill="url(#${id}w)"/>
        <path d="M39,35 L18,34 C24,41 31,45 43,46 Z" fill="url(#${id}bd)"/>
        <path d="M138,27 L169,16 C162,24 157,29 142,34 Z" fill="url(#${id}w)"/>
        <path d="M141,35 L162,34 C156,41 149,45 137,46 Z" fill="url(#${id}bd)"/>
      </g>
      <path d="M16,18 L39,28 M164,18 L141,28" stroke="#ffd6e2" stroke-width="1" opacity="0.75"/>
      ${plaque(id + 'b', id + 'bd', id + 'c', id + 'g', '#ff8aa8', 0.24)}
      <polygon points="90,5 99,14 90,22 81,14" fill="url(#${id}b)" stroke="#3e0414" stroke-width="1"/>
      <polygon points="90,8 95,14 90,18 85,14" fill="#ffe0ea"/>
      <polygon points="90,50 95,55 90,62 85,55" fill="url(#${id}bd)" stroke="#ff7a9c" stroke-width="0.8"/>
      <polygon points="44,35 48.5,31 53,35 48.5,39" fill="#ff7096"/>
      <polygon points="136,35 131.5,31 127,35 131.5,39" fill="#ff7096"/>
      ${text3D('UR', id + 't', '#7d0928', '#180208', 24, 3.0)}`;
  } else if (key === 'ssr') {
    svgInner = `
      <defs>
        <linearGradient id="${id}b" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#fff7cc"/><stop offset="42%" stop-color="#ffd55a"/><stop offset="100%" stop-color="#c98816"/>
        </linearGradient>
        <linearGradient id="${id}bd" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#d4951e"/><stop offset="100%" stop-color="#694106"/>
        </linearGradient>
        <linearGradient id="${id}c" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#35240b"/><stop offset="55%" stop-color="#1b1105"/><stop offset="100%" stop-color="#0d0802"/>
        </linearGradient>
        <radialGradient id="${id}g" cx="50%" cy="50%" r="55%">
          <stop offset="0%" stop-color="#ffcf4d" stop-opacity="0.52"/><stop offset="100%" stop-color="#ffcf4d" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="${id}t" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#ffffff"/><stop offset="48%" stop-color="#ffe896"/><stop offset="100%" stop-color="#e39c1c"/>
        </linearGradient>
      </defs>
      <polygon points="24,35 37,25 41,35 37,45" fill="url(#${id}b)" stroke="#4c2f05" stroke-width="1"/>
      <polygon points="156,35 143,25 139,35 143,45" fill="url(#${id}b)" stroke="#4c2f05" stroke-width="1"/>
      ${plaque(id + 'b', id + 'bd', id + 'c', id + 'g', '#ffe48c', 0.20)}
      <polygon points="90,10 95,15 90,19 85,15" fill="url(#${id}b)" stroke="#533304" stroke-width="0.9"/>
      <polygon points="90,51 94,55 90,59 86,55" fill="url(#${id}bd)" stroke="#ffe07d" stroke-width="0.7"/>
      <polygon points="44,35 48,31.5 52,35 48,38.5" fill="#ffe78c"/>
      <polygon points="136,35 132,31.5 128,35 132,38.5" fill="#ffe78c"/>
      ${text3D('SSR', id + 't', '#825008', '#140a02', 22, 2.2)}`;
  } else if (key === 'epic') {
    svgInner = `
      <defs>
        <linearGradient id="${id}b" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#f3e0ff"/><stop offset="45%" stop-color="#c084fc"/><stop offset="100%" stop-color="#7e22ce"/>
        </linearGradient>
        <linearGradient id="${id}bd" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#9333ea"/><stop offset="100%" stop-color="#3b0764"/>
        </linearGradient>
        <linearGradient id="${id}c" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#2a1046"/><stop offset="55%" stop-color="#170829"/><stop offset="100%" stop-color="#0b0316"/>
        </linearGradient>
        <radialGradient id="${id}g" cx="50%" cy="50%" r="55%">
          <stop offset="0%" stop-color="#c084fc" stop-opacity="0.52"/><stop offset="100%" stop-color="#a855f7" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="${id}t" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#ffffff"/><stop offset="50%" stop-color="#e9d5ff"/><stop offset="100%" stop-color="#a855f7"/>
        </linearGradient>
      </defs>
      <polygon points="26,35 38,27 41,35 38,43" fill="url(#${id}b)" stroke="#3b0764" stroke-width="0.95"/>
      <polygon points="154,35 142,27 139,35 142,43" fill="url(#${id}b)" stroke="#3b0764" stroke-width="0.95"/>
      ${plaque(id + 'b', id + 'bd', id + 'c', id + 'g', '#e9d5ff', 0.20)}
      <polygon points="90,11 94,15 90,19 86,15" fill="url(#${id}b)" stroke="#3b0764" stroke-width="0.8"/>
      <polygon points="44,35 47.5,32 51,35 47.5,38" fill="#d8b4fe"/>
      <polygon points="136,35 132.5,32 129,35 132.5,38" fill="#d8b4fe"/>
      ${text3D('EPIC', id + 't', '#581c87', '#120321', 19.5, 1.8)}`;
  } else if (key === 'rare') {
    svgInner = `
      <defs>
        <linearGradient id="${id}b" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#e0f7ff"/><stop offset="45%" stop-color="#5df2ff"/><stop offset="100%" stop-color="#0284c7"/>
        </linearGradient>
        <linearGradient id="${id}bd" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#0ea5e9"/><stop offset="100%" stop-color="#082f49"/>
        </linearGradient>
        <linearGradient id="${id}c" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#0c2842"/><stop offset="55%" stop-color="#07182b"/><stop offset="100%" stop-color="#030c17"/>
        </linearGradient>
        <radialGradient id="${id}g" cx="50%" cy="50%" r="55%">
          <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.48"/><stop offset="100%" stop-color="#0284c7" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="${id}t" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#ffffff"/><stop offset="50%" stop-color="#bae6fd"/><stop offset="100%" stop-color="#38bdf8"/>
        </linearGradient>
      </defs>
      <polygon points="28,35 38,28 41,35 38,42" fill="url(#${id}b)" stroke="#082f49" stroke-width="0.9"/>
      <polygon points="152,35 142,28 139,35 142,42" fill="url(#${id}b)" stroke="#082f49" stroke-width="0.9"/>
      ${plaque(id + 'b', id + 'bd', id + 'c', id + 'g', '#bae6fd', 0.18)}
      <polygon points="44,35 47.5,32 51,35 47.5,38" fill="#7dd3fc"/>
      <polygon points="136,35 132.5,32 129,35 132.5,38" fill="#7dd3fc"/>
      ${text3D('RARE', id + 't', '#075985', '#020e1c', 19.5, 1.8)}`;
  } else {
    svgInner = `
      <defs>
        <linearGradient id="${id}b" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#f8fafc"/><stop offset="48%" stop-color="#cbd5e1"/><stop offset="100%" stop-color="#64748b"/>
        </linearGradient>
        <linearGradient id="${id}bd" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#64748b"/><stop offset="100%" stop-color="#1e293b"/>
        </linearGradient>
        <linearGradient id="${id}c" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#1e2636"/><stop offset="55%" stop-color="#111724"/><stop offset="100%" stop-color="#090c14"/>
        </linearGradient>
        <radialGradient id="${id}g" cx="50%" cy="50%" r="55%">
          <stop offset="0%" stop-color="#cbd5e1" stop-opacity="0.34"/><stop offset="100%" stop-color="#94a3b8" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="${id}t" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#ffffff"/><stop offset="55%" stop-color="#e2e8f0"/><stop offset="100%" stop-color="#94a3b8"/>
        </linearGradient>
      </defs>
      ${plaque(id + 'b', id + 'bd', id + 'c', id + 'g', '#e2e8f0', 0.14)}
      ${text3D(label, id + 't', '#334155', '#090d16', label.length > 4 ? 14.5 : 19, label.length > 4 ? 0.7 : 1.5)}`;
  }

  return `<span class="${cls}" role="img" aria-label="${label}"><svg viewBox="0 0 180 68" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${svgInner}</svg></span>`;
}
