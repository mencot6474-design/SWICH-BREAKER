// Diegetic FTUE v3: paced VN intro, live animated 4-frame hero speakers, confirmation beats, and armored gauntlet pointer.
'use strict';

const FTUE_STEP_COUNT = 5;
const FTUE_ATK_TARGET = 10;
const FTUE_ROMAN = ['I', 'II', 'III', 'IV', 'V'];
const FTUE_CELEBRATE_MS = 900;
const FTUE_TYPE_MS = 17;

// Eagerly preloaded 4-frame hero sheets already inside IMGS
const FTUE_SPEAKERS = {
  zack_idle:    { heroId: 'zack',      name: 'ZACK',   roleEn: 'VANGUARD',     roleId: 'VANGUARD',       sheetKey: 'zackIdle',      mode: 'idle', accent: '#5df2ff' },
  zack_burst:   { heroId: 'zack',      name: 'ZACK',   roleEn: 'VANGUARD',     roleId: 'VANGUARD',       sheetKey: 'zackIdle',      mode: 'idle', accent: '#ffd95a' },
  kronos_idle:  { heroId: 'kronos',    name: 'KRONOS', roleEn: 'TIME MAGE',    roleId: 'CHRONOMAGE',     sheetKey: 'kronosIdle',    mode: 'idle', accent: '#ff7092' },
  kronos_burst: { heroId: 'kronos',    name: 'KRONOS', roleEn: 'TIME MAGE',    roleId: 'CHRONOMAGE',     sheetKey: 'kronosIdle',    mode: 'idle', accent: '#ff5268' },
  seraph_idle:  { heroId: 'seraphina', name: 'SERAPH', roleEn: 'ARCHON',       roleId: 'ARCHON',         sheetKey: 'seraphinaIdle', mode: 'idle', accent: '#dfb3ff' },
  utsuro_idle:  { heroId: 'utsuro',    name: 'UTSURO', roleEn: 'DAY 7 UR+',    roleId: 'UR+ HARI 7',     sheetKey: 'utsuroIdle',    mode: 'idle', accent: '#88f4ff' }
};

let _ftueLayerEl = null;
let _ftueVignetteEl = null;
let _ftuePointerEl = null;
let _ftuePtrTagEl = null;
let _ftueWhisperEl = null;
let _ftueSpeakerCanvas = null;
let _ftueSpNameEl = null;
let _ftueSpRoleEl = null;
let _ftueKickerEl = null;
let _ftueTitleEl = null;
let _ftueDescEl = null;
let _ftuePipsEl = null;
let _ftueBadgeEl = null;
let _ftueSkipEl = null;
let _ftueCtaEl = null;

let _ftueTimer = null;
let _ftueSpriteRaf = null;
let _ftueTypeTimer = null;
let _ftueFullDesc = '';
let _ftueTypedIdx = 0;

let _ftueIntroOpen = false;
let _ftueReplayMode = false;
let _ftueBaseline = null;
let _ftueStepEnteredTs = 0;
let _ftueCelebrateUntil = 0;
let _ftuePendingNextStep = null;
let _ftueCompleteOpen = false;
let _ftueScrolledSelector = '';

let _ftueActiveSpeakerKey = 'zack_idle';
let _ftueSpeakerStartTs = 0;
let _ftueLastSig = '';
let _ftueLastBeatKey = '';
let _ftueLastPtrKey = '';
let _ftueLastSpotKey = '';
let _ftueLastWhisperKey = '';

function _ftueEnsureState() {
  if (!state.ftue || typeof state.ftue !== 'object') {
    state.ftue = { done: false, step: 0, skipped: false };
  }
  if (typeof state.ftue.done !== 'boolean') state.ftue.done = false;
  if (typeof state.ftue.step !== 'number' || !Number.isFinite(state.ftue.step)) state.ftue.step = 0;
  state.ftue.step = Math.max(0, Math.min(FTUE_STEP_COUNT, Math.floor(state.ftue.step)));
  if (typeof state.ftue.skipped !== 'boolean') state.ftue.skipped = false;
  return state.ftue;
}

function _ftueIsId() {
  return state.lang === 'id';
}

function _ftueSnapBaseline() {
  return {
    atkLv: state.atkLv || 1,
    upgrades: (state.lifetime && state.lifetime.upgrades) || 0,
    questIdx: state.questIdx || 0,
    kills: state.kills || 0,
    totalKills: state.totalKills || 0,
    stage: state.stage || 1,
    bosses: (state.lifetime && state.lifetime.bosses) || 0,
    summons: (state.lifetime && state.lifetime.summons) || 0
  };
}

function _ftueEnsureAutoSkillOn() {
  if (state.autoSkill) return;
  state.autoSkill = true;
  const tog = document.getElementById('toggle-auto-skill');
  const lbl = document.getElementById('lbl-auto-skill');
  if (tog) tog.classList.add('is-on');
  if (lbl) lbl.classList.add('on');
}

function _ftueNextAtkCost() {
  if (typeof growthCostAt === 'function') return growthCostAt('atkLv', state.atkLv || 1);
  return 0;
}

function _ftueAtkProgress() {
  const cur = state.atkLv || 1;
  if (_ftueReplayMode && _ftueBaseline) return Math.max(0, cur - _ftueBaseline.atkLv);
  return Math.max(0, cur - 1);
}

function _ftueBuildPointerSvg() {
  // High-contrast armored anime/fantasy gloved hand; fingertip exact at (30, 5)
  return `
    <svg class="ftue-ptr-svg" viewBox="0 0 64 76" aria-hidden="true">
      <defs>
        <linearGradient id="ftue-glove-ivory" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#ffffff" />
          <stop offset="50%" stop-color="#f2dfb2" />
          <stop offset="100%" stop-color="#be9147" />
        </linearGradient>
        <linearGradient id="ftue-cuff-cyan" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#22c8ff" />
          <stop offset="50%" stop-color="#e8ffff" />
          <stop offset="100%" stop-color="#22c8ff" />
        </linearGradient>
        <linearGradient id="ftue-plate-dark" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#292334" />
          <stop offset="100%" stop-color="#0d0b14" />
        </linearGradient>
      </defs>
      <circle cx="30" cy="6" r="7" fill="rgba(93,242,255,0.34)" />
      <!-- Back curled fingers -->
      <path d="M36 28 C41 25, 46 28, 46 34 L46 42 L35 42 Z" fill="#cb9f5a" stroke="#0c080a" stroke-width="3.2" stroke-linejoin="round" />
      <path d="M44 33 C49 31, 53 35, 53 41 L53 48 L43 48 Z" fill="#b38541" stroke="#0c080a" stroke-width="3.2" stroke-linejoin="round" />
      <!-- Index pointing finger + palm -->
      <path d="M24.8 10 C24.8 4.2, 35.2 4.2, 35.2 10 L35.2 30 C41 29, 46 32, 46 38 L46 42 C51 41, 55 44, 54 50 L50 57 C48 61, 44 63, 38 63 L26 63 C20 63, 15 58, 13 51 L11 43 C9 37, 13 33, 18 35 L24.8 40 Z"
        fill="url(#ftue-glove-ivory)" stroke="#0c080a" stroke-width="3.3" stroke-linejoin="round" />
      <!-- Knuckle & shading -->
      <line x1="27" y1="18" x2="33" y2="18" stroke="#7d5620" stroke-width="1.6" stroke-linecap="round" opacity="0.72" />
      <path d="M22 44 C26 42, 34 42, 41 44" fill="none" stroke="#7d5620" stroke-width="1.5" stroke-linecap="round" opacity="0.58" />
      <!-- Back crest -->
      <polygon points="33,47 38.5,52 33,57 27.5,52" fill="#181322" stroke="#5df2ff" stroke-width="1.3" />
      <polygon points="33,49.4 35.8,52 33,54.6 30.2,52" fill="#fff3c6" />
      <!-- Gauntlet Cuff -->
      <path d="M18 59 L47 59 L50 72 C43 75, 22 75, 15 72 Z" fill="url(#ftue-plate-dark)" stroke="#0c080a" stroke-width="3" stroke-linejoin="round" />
      <path d="M17 59 L48 59 L49 64.5 L16 64.5 Z" fill="url(#ftue-cuff-cyan)" stroke="#0c080a" stroke-width="1.9" stroke-linejoin="round" />
      <polygon points="32.5,64.8 36.4,68.4 32.5,72 28.6,68.4" fill="#ff4769" stroke="#fff4c8" stroke-width="1.1" />
      <circle cx="30" cy="8.5" r="2.6" fill="#ffffff" />
    </svg>
  `;
}

function _ftueStopTypewriter() {
  if (_ftueTypeTimer) {
    clearInterval(_ftueTypeTimer);
    _ftueTypeTimer = null;
  }
}

function _ftueStartTypewriter(text) {
  _ftueStopTypewriter();
  _ftueFullDesc = String(text || '');
  _ftueTypedIdx = 0;
  if (!_ftueDescEl) return;
  _ftueDescEl.textContent = '';
  if (!_ftueFullDesc) return;
  _ftueTypeTimer = setInterval(() => {
    _ftueTypedIdx += 2;
    if (_ftueTypedIdx >= _ftueFullDesc.length) {
      _ftueDescEl.textContent = _ftueFullDesc;
      _ftueStopTypewriter();
      return;
    }
    _ftueDescEl.textContent = _ftueFullDesc.slice(0, _ftueTypedIdx);
  }, FTUE_TYPE_MS);
}

function _ftueFinishTypewriter() {
  if (!_ftueTypeTimer) return false;
  _ftueStopTypewriter();
  if (_ftueDescEl) _ftueDescEl.textContent = _ftueFullDesc;
  return true;
}

function _ftueReplayBeatAnim() {
  if (!_ftueWhisperEl) return;
  _ftueWhisperEl.classList.remove('anim-beat');
  void _ftueWhisperEl.offsetWidth;
  _ftueWhisperEl.classList.add('anim-beat');
}

function _ftueHandleCtaClick() {
  _ftueFinishTypewriter();
  if (_ftueIntroOpen) {
    _ftueIntroOpen = false;
    _ftueStepEnteredTs = performance.now();
    _ftueScrolledSelector = '';
    if (typeof playSfx === 'function') playSfx('coin');
    updateFtue();
    return;
  }
  if (_ftueCompleteOpen) {
    _ftueCompleteOpen = false;
    _ftueReplayMode = false;
    _ftueHideLayer();
    _ftueStopLoop();
    if (typeof playSfx === 'function') playSfx('coin');
    return;
  }
  // Manual next for passive / replay beats
  const f = _ftueEnsureState();
  if (f.step < FTUE_STEP_COUNT - 1) {
    _ftueQueueStepAdvance(f.step + 1);
  } else {
    _ftueCompleteRun(f);
  }
}

function _ftueBuildDom() {
  if (_ftueLayerEl) return;
  const root = document.getElementById('game-root') || document.body;
  const wrap = document.createElement('div');
  wrap.id = 'ftue-layer';
  wrap.className = 'is-hidden';
  wrap.setAttribute('aria-live', 'polite');
  wrap.innerHTML = `
    <div class="ftue-vignette" id="ftue-vignette" aria-hidden="true"></div>
    <div class="ftue-pointer" id="ftue-pointer" data-dir="down" aria-hidden="true">
      <span class="ftue-tap-ripple"></span>
      <span class="ftue-tap-core"></span>
      <div class="ftue-ptr-orient">
        <div class="ftue-ptr-bob">
          ${_ftueBuildPointerSvg()}
        </div>
      </div>
      <span class="ftue-ptr-tag" id="ftue-ptr-tag">TAP</span>
    </div>
    <div class="ftue-whisper" id="ftue-whisper" role="region" aria-label="Tutorial Guide">
      <div class="ftue-speaker-stage" aria-hidden="true">
        <canvas class="ftue-speaker-canvas" id="ftue-speaker-canvas"></canvas>
        <div class="ftue-speaker-plate">
          <span class="ftue-sp-name" id="ftue-sp-name">ZACK</span>
          <span class="ftue-sp-role" id="ftue-sp-role">BLADE HERO</span>
        </div>
      </div>
      <div class="ftue-body">
        <div class="ftue-top-row">
          <span class="ftue-kicker" id="ftue-kicker"></span>
          <button type="button" class="ftue-skip-btn" id="ftue-skip-btn">SKIP</button>
        </div>
        <div class="ftue-title" id="ftue-title"></div>
        <div class="ftue-desc" id="ftue-desc"></div>
        <div class="ftue-foot-row">
          <div class="ftue-pips" id="ftue-pips"></div>
          <div class="ftue-foot-actions">
            <span class="ftue-badge" id="ftue-badge"></span>
            <button type="button" class="ftue-cta-btn" id="ftue-cta-btn" style="display:none;"></button>
          </div>
        </div>
      </div>
    </div>
  `;
  root.appendChild(wrap);

  _ftueLayerEl = wrap;
  _ftueVignetteEl = wrap.querySelector('#ftue-vignette');
  _ftuePointerEl = wrap.querySelector('#ftue-pointer');
  _ftuePtrTagEl = wrap.querySelector('#ftue-ptr-tag');
  _ftueWhisperEl = wrap.querySelector('#ftue-whisper');
  _ftueSpeakerCanvas = wrap.querySelector('#ftue-speaker-canvas');
  _ftueSpNameEl = wrap.querySelector('#ftue-sp-name');
  _ftueSpRoleEl = wrap.querySelector('#ftue-sp-role');
  _ftueKickerEl = wrap.querySelector('#ftue-kicker');
  _ftueTitleEl = wrap.querySelector('#ftue-title');
  _ftueDescEl = wrap.querySelector('#ftue-desc');
  _ftuePipsEl = wrap.querySelector('#ftue-pips');
  _ftueBadgeEl = wrap.querySelector('#ftue-badge');
  _ftueSkipEl = wrap.querySelector('#ftue-skip-btn');
  _ftueCtaEl = wrap.querySelector('#ftue-cta-btn');

  _ftueSkipEl.addEventListener('click', (ev) => {
    ev.stopPropagation();
    skipFtue();
  });
  _ftueCtaEl.addEventListener('click', (ev) => {
    ev.stopPropagation();
    _ftueHandleCtaClick();
  });
  _ftueWhisperEl.addEventListener('click', (ev) => {
    if (ev.target === _ftueSkipEl || ev.target === _ftueCtaEl) return;
    _ftueFinishTypewriter();
  });
}

function _ftueDrawSpeakerFrame(now) {
  if (!_ftueLayerEl || _ftueLayerEl.classList.contains('is-hidden')) {
    _ftueSpriteRaf = null;
    return;
  }
  _ftueSpriteRaf = requestAnimationFrame(_ftueDrawSpeakerFrame);
  const cv = _ftueSpeakerCanvas;
  if (!cv) return;
  const ctx = cv.getContext('2d');
  if (!ctx) return;

  const isMobile = window.innerWidth <= 640;
  const cssW = isMobile ? 106 : 146;
  const cssH = isMobile ? 114 : 152;
  const dpr = Math.max(2, Math.min(window.devicePixelRatio || 1, 3));
  const bw = Math.round(cssW * dpr);
  const bh = Math.round(cssH * dpr);
  if (cv.width !== bw || cv.height !== bh) {
    cv.width = bw;
    cv.height = bh;
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const sp = FTUE_SPEAKERS[_ftueActiveSpeakerKey] || FTUE_SPEAKERS.zack_idle;
  const cx = cssW * 0.5;
  const footY = cssH - 14;

  // Rotating signature magic circle beneath speaking character
  if (typeof drawHeroSignatureCircle === 'function') {
    drawHeroSignatureCircle(ctx, sp.heroId, cx, footY, now, {
      scaleMult: isMobile ? 0.74 : 0.92,
      squishY: 0.42,
      alphaMult: 0.9
    });
  }

  const sheet = (typeof IMGS !== 'undefined') ? (IMGS[sp.sheetKey] || IMGS.zackIdle) : null;
  if (!sheet || !sheet.complete || !sheet.naturalWidth) return;

  const frames = 4;
  const hd = (typeof _getHdHeroSheet === 'function') ? _getHdHeroSheet(sheet, frames) : null;
  const rawFw = hd ? hd.rawFw : (sheet.naturalWidth / frames);
  const rawFh = hd ? hd.rawFh : sheet.naturalHeight;
  const footCxRatio = hd ? hd.footCxRatio : 0.5;
  const footBottomRatio = hd ? hd.footBottomRatio : 0.968;

  const fps = sp.mode === 'burst' ? 6.0 : 5.0;
  const elapsed = Math.max(0, (now - _ftueSpeakerStartTs) / 1000);
  const idlePingPong = [0, 1, 2, 3, 2, 1];
  const fIdx = sp.mode === 'burst'
    ? (Math.floor(elapsed * fps) % frames)
    : idlePingPong[Math.floor(elapsed * fps) % idlePingPong.length];

  const heroObj = (typeof HERO_ROSTER !== 'undefined') ? HERO_ROSTER.find(h => h && h.id === sp.heroId) : null;
  const cfg = (heroObj && heroObj.scaleCfg) || { idle: 0.59, burst: 0.56 };
  const baseSc = sp.mode === 'burst' ? (cfg.burst || 0.56) : (cfg.idle || 0.59);
  const maxSc = Math.min((cssW * 1.18) / rawFw, ((footY - 6) * 0.96) / rawFh);
  const sc = Math.min(baseSc * (isMobile ? 1.02 : 1.24), maxSc);
  const dw = rawFw * sc;
  const dh = rawFh * sc;

  const breathSy = sp.mode === 'idle' ? (1 + Math.sin(now * 0.0044) * 0.015) : 1;
  const breathSx = sp.mode === 'idle' ? (1 - Math.sin(now * 0.0044) * 0.007) : 1;

  ctx.save();
  ctx.translate(cx, footY + 1);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.54)';
  ctx.beginPath();
  ctx.ellipse(0, 0, Math.max(20, dw * 0.2), 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(cx, footY);
  ctx.scale(breathSx, breathSy);
  if (hd && hd.canvas) {
    ctx.drawImage(hd.canvas, fIdx * hd.fw, 0, hd.fw, hd.fh, -dw * footCxRatio, -dh * footBottomRatio, dw, dh);
  } else {
    ctx.drawImage(sheet, fIdx * rawFw, 0, rawFw, rawFh, -dw * footCxRatio, -dh * footBottomRatio, dw, dh);
  }
  ctx.restore();
}

function _ftueStartSpriteLoop() {
  if (_ftueSpriteRaf || typeof requestAnimationFrame !== 'function') return;
  _ftueSpriteRaf = requestAnimationFrame(_ftueDrawSpeakerFrame);
}

function _ftueStopSpriteLoop() {
  if (!_ftueSpriteRaf) return;
  if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(_ftueSpriteRaf);
  _ftueSpriteRaf = null;
}

function _ftueHideLayer() {
  if (!_ftueLayerEl) return;
  _ftueLayerEl.classList.remove('is-visible');
  _ftueLayerEl.classList.add('is-hidden');
  _ftueStopSpriteLoop();
  _ftueStopTypewriter();
  _ftueLastSig = '';
}

function _ftueShouldSuspend() {
  if (typeof unlockPopupActive !== 'undefined' && unlockPopupActive) return true;
  if (typeof battleTransitionActive !== 'undefined' && battleTransitionActive) return true;
  const srOv = document.getElementById('summon-reveal-overlay');
  if (srOv && srOv.classList.contains('open')) return true;
  const ulOv = document.getElementById('unlock-showcase-overlay');
  if (ulOv && ulOv.classList.contains('open')) return true;
  return false;
}

function _ftueIsElemVisible(el) {
  if (!el) return false;
  const r = el.getBoundingClientRect();
  if (r.width < 8 || r.height < 8) return false;
  const cs = getComputedStyle(el);
  if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) return false;
  return true;
}

function _ftuePickTarget(selector) {
  if (!selector) return null;
  const el = document.querySelector(selector);
  if (!el) return null;
  if (selector !== _ftueScrolledSelector && typeof el.scrollIntoView === 'function') {
    const r = el.getBoundingClientRect();
    const offscreen = r.top < 10 || r.bottom > window.innerHeight - 10;
    if (offscreen && el.closest && el.closest('.modal-body')) {
      _ftueScrolledSelector = selector;
      try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (_) {}
    }
  }
  return _ftueIsElemVisible(el) ? el : null;
}

function _ftueQueueStepAdvance(nextStep) {
  if (_ftuePendingNextStep !== null) return;
  _ftuePendingNextStep = nextStep;
  _ftueCelebrateUntil = performance.now() + FTUE_CELEBRATE_MS;
  _ftueScrolledSelector = '';
  if (typeof playSfx === 'function') playSfx('coin');
}

function _ftueCompleteRun(f) {
  if (_ftueCompleteOpen) return;
  _ftuePendingNextStep = null;
  _ftueCelebrateUntil = 0;
  f.step = FTUE_STEP_COUNT;
  f.done = true;
  _ftueCompleteOpen = true;
  _ftueLastSig = '';
  if (typeof playSfx === 'function') playSfx('coin');
  saveGameState();
}

function _ftueCheckStepCompletion(f, now) {
  if (_ftueIntroOpen || _ftueCompleteOpen) return;

  // Finish active celebration beat before moving to next step
  if (_ftueCelebrateUntil > 0) {
    if (now >= _ftueCelebrateUntil) {
      const targetStep = _ftuePendingNextStep;
      _ftueCelebrateUntil = 0;
      _ftuePendingNextStep = null;
      if (targetStep !== null) {
        if (targetStep >= FTUE_STEP_COUNT) {
          _ftueCompleteRun(f);
        } else {
          f.step = targetStep;
          _ftueStepEnteredTs = now;
          _ftueLastSig = '';
          saveGameState();
        }
      }
    }
    return;
  }

  // Enforce brief reading dwell so steps never flash past instantly
  const dwellMs = now - _ftueStepEnteredTs;
  const upgrades = (state.lifetime && state.lifetime.upgrades) || 0;
  const bosses = (state.lifetime && state.lifetime.bosses) || 0;
  const summons = (state.lifetime && state.lifetime.summons) || 0;
  const bossGate = (typeof canTriggerStageBoss === 'function') ? canTriggerStageBoss() : { ok: false };
  const base = _ftueBaseline;

  if (f.step === 0) {
    if (dwellMs < 600) return;
    const done = _ftueAtkProgress() >= FTUE_ATK_TARGET;
    if (done) _ftueQueueStepAdvance(1);
  } else if (f.step === 1) {
    if (dwellMs < 600) return;
    const done = (_ftueReplayMode && base)
      ? (state.questIdx >= base.questIdx + 1)
      : (state.questIdx >= 1);
    if (done) _ftueQueueStepAdvance(2);
  } else if (f.step === 2) {
    // Hold wave explanation >= 2.6s even if auto-skill killed the opening mobs early
    if (dwellMs < 2600) return;
    const done = (_ftueReplayMode && base)
      ? ((state.totalKills || 0) >= base.totalKills + 10)
      : (bossGate.ok || state.bossActive || state.stage >= 2 || bosses >= 1);
    if (done) _ftueQueueStepAdvance(3);
  } else if (f.step === 3) {
    if (dwellMs < 900) return;
    const done = (_ftueReplayMode && base)
      ? (bosses >= base.bosses + 1 || state.stage >= base.stage + 1)
      : (state.stage >= 2 || bosses >= 1);
    if (done) _ftueQueueStepAdvance(4);
  } else if (f.step === 4) {
    if (dwellMs < 800) return;
    const done = (_ftueReplayMode && base)
      ? (summons >= base.summons + 1)
      : (summons >= 1);
    if (done) _ftueQueueStepAdvance(FTUE_STEP_COUNT);
  }
}

function _ftueResolveDescriptor(f) {
  const isId = _ftueIsId();
  const isModalOpen = Boolean(typeof activeModal !== 'undefined' && activeModal);
  const atkShown = Math.min(FTUE_ATK_TARGET, _ftueAtkProgress());
  const nextAtkCost = _ftueNextAtkCost();
  const canAffordAtk = (state.gold || 0) >= nextAtkCost;
  const curQ = (typeof getCurrentQuest === 'function') ? getCurrentQuest() : null;
  const qClaimable = Boolean(curQ && typeof getQuestProgressValue === 'function' && getQuestProgressValue(curQ) >= curQ.target);
  const gearCost = (typeof SHOP_PRICES !== 'undefined' && SHOP_PRICES.gear10) ? SHOP_PRICES.gear10 : 1000;
  const bossGate = (typeof canTriggerStageBoss === 'function') ? canTriggerStageBoss() : { ok: false };
  const allowManualNext = _ftueReplayMode;

  // Beat 0: Paced Opening Welcome
  if (_ftueIntroOpen) {
    return {
      intro: true,
      passive: false,
      speaker: 'zack_idle',
      selector: null,
      kicker: 'SWITCHBREAKER',
      title: isId ? 'Halo, Hunter.' : 'Hey, Hunter.',
      desc: isId
        ? 'Musuhnya udah mulai numpuk. Auto-Skill udah nyala, ikut aku sebentar biar cepat panas.'
        : 'Enemies are piling up. Auto-Skill is already on. Follow my lead for a minute.',
      badge: '',
      cta: isId ? 'GAS!' : 'PLAY'
    };
  }

  // Confirmation beat between steps
  if (_ftueCelebrateUntil > 0) {
    const spMap = ['zack_burst', 'kronos_idle', 'zack_burst', 'kronos_burst', 'seraph_idle'];
    return {
      celebrate: true,
      passive: true,
      speaker: spMap[Math.min(4, f.step)] || 'zack_burst',
      selector: null,
      kicker: isId ? 'BERES' : 'CLEAR',
      title: isId ? 'Mantap.' : 'Nice.',
      desc: isId ? 'Lanjut ke berikutnya.' : 'Onto the next one.',
      badge: '✓ OK'
    };
  }

  // Completion Finale (introduces SWITCH mechanic & Day-7 free UR+ UTSURO!)
  if (_ftueCompleteOpen) {
    return {
      complete: true,
      passive: true,
      speaker: 'utsuro_idle',
      selector: null,
      kicker: isId ? 'SIAP TEMPUR' : 'ALL SET',
      title: isId ? 'Giliranmu.' : 'Your Turn.',
      desc: isId
        ? 'Tembus CH 1-3 buat buka Kronos & SWITCH (Space). Kalau rutin login, aku gratis di Hari ke-7.'
        : 'Clear CH 1-3 to unlock Kronos and SWITCH (Space). Log in daily and I am yours on Day 7.',
      badge: '',
      cta: isId ? 'LANJUT' : 'GO'
    };
  }

  if (f.step === 0) {
    if (!canAffordAtk) {
      if (isModalOpen) {
        return {
          speaker: 'zack_idle',
          selector: '#modal-close',
          passive: false,
          kicker: `${isId ? 'LANGKAH' : 'STEP'} 1/5`,
          title: isId ? 'Gold Habis' : 'Out of Gold',
          desc: isId
            ? 'Balik ke arena dulu. Biar auto cari Gold buat lanjutin ATK.'
            : 'Head back out. Let auto farm more Gold for ATK.',
          badge: `${atkShown}/${FTUE_ATK_TARGET}`,
          cta: allowManualNext ? (isId ? 'LANJUT »' : 'NEXT »') : ''
        };
      }
      if (qClaimable) {
        return {
          speaker: 'zack_idle',
          selector: '#guide-quest-pill',
          passive: false,
          kicker: `${isId ? 'LANGKAH' : 'STEP'} 1/5`,
          title: isId ? 'Ambil Gold Quest' : 'Grab Quest Gold',
          desc: isId
            ? 'Lumayan buat ngebutin ATK sampai level 10.'
            : 'Extra Gold to finish those 10 ATK levels.',
          badge: `${atkShown}/${FTUE_ATK_TARGET}`,
          cta: allowManualNext ? (isId ? 'LANJUT »' : 'NEXT »') : ''
        };
      }
      if (bossGate.ok && !state.bossActive) {
        return {
          speaker: 'zack_idle',
          selector: '#btn-boss-trigger',
          passive: false,
          kicker: `${isId ? 'LANGKAH' : 'STEP'} 1/5`,
          title: isId ? 'Sikat Boss' : 'Hit the Boss',
          desc: isId
            ? 'Boss bawa banyak Gold. Habisi, baru lanjut ATK.'
            : 'Bosses drop big Gold. Break it, then finish ATK.',
          badge: `${atkShown}/${FTUE_ATK_TARGET}`,
          cta: allowManualNext ? (isId ? 'LANJUT »' : 'NEXT »') : ''
        };
      }
      return {
        speaker: 'zack_idle',
        selector: null,
        passive: true,
        kicker: `${isId ? 'LANGKAH' : 'STEP'} 1/5`,
        title: isId ? 'Cari Gold Dulu' : 'Farming Gold',
        desc: isId
          ? 'Santai, bentar lagi cukup buat lanjut naikin ATK.'
          : 'Hang tight. Almost enough Gold for the next ATK level.',
        badge: `${atkShown}/${FTUE_ATK_TARGET}`,
        cta: allowManualNext ? (isId ? 'LANJUT »' : 'NEXT »') : ''
      };
    }
    if (activeModal === 'growth') {
      return {
        speaker: 'zack_idle',
        selector: '[data-gs-up="atkLv"]',
        passive: false,
        kicker: `${isId ? 'LANGKAH' : 'STEP'} 1/5`,
        title: isId ? 'Naikin ATK 10x' : 'Push ATK 10x',
        desc: isId
          ? 'Tahan tombol ATK biar cepat. Biar tebasan kerasa.'
          : 'Hold ATK to level it fast. You will feel the jump.',
        badge: `${atkShown}/${FTUE_ATK_TARGET}`,
        cta: allowManualNext ? (isId ? 'LANJUT »' : 'NEXT »') : ''
      };
    }
    if (isModalOpen) {
      return {
        speaker: 'zack_idle',
        selector: '#modal-close',
        passive: false,
        kicker: `${isId ? 'LANGKAH' : 'STEP'} 1/5`,
        title: isId ? 'Tutup Dulu' : 'Close This',
        desc: isId ? 'Buka GROWTH di bawah buat naikin ATK.' : 'Open GROWTH below to push ATK.',
        badge: `${atkShown}/${FTUE_ATK_TARGET}`,
        cta: allowManualNext ? (isId ? 'LANJUT »' : 'NEXT »') : ''
      };
    }
    return {
      speaker: 'zack_idle',
      selector: '.nav-tab-btn[data-modal="growth"]',
      passive: false,
      kicker: `${isId ? 'LANGKAH' : 'STEP'} 1/5`,
      title: isId ? 'Buka Growth' : 'Open Growth',
      desc: isId
        ? 'Kita punya Gold awal. Gas naikin ATK 10x dulu.'
        : 'Got starter Gold. Go push ATK 10 times first.',
      badge: `${atkShown}/${FTUE_ATK_TARGET}`,
      cta: allowManualNext ? (isId ? 'LANJUT »' : 'NEXT »') : ''
    };
  }

  if (f.step === 1) {
    if (isModalOpen) {
      return {
        speaker: 'kronos_idle',
        selector: '#modal-close',
        passive: false,
        kicker: `${isId ? 'LANGKAH' : 'STEP'} 2/5`,
        title: isId ? 'Balik ke Arena' : 'Back to Arena',
        desc: isId
          ? 'Aku Kronos. Tutup panel ini, hadiahmu sudah nunggu.'
          : 'Name is Kronos. Close this, your reward is ready.',
        badge: '+200 DIA',
        cta: allowManualNext ? (isId ? 'LANJUT »' : 'NEXT »') : ''
      };
    }
    return {
      speaker: 'kronos_idle',
      selector: '#guide-quest-pill',
      passive: false,
      kicker: `${isId ? 'LANGKAH' : 'STEP'} 2/5`,
      title: isId ? 'Klaim Hadiah Quest' : 'Claim Quest',
      desc: isId
        ? 'Aku Kronos. Tiap strip ini nyala, langsung ambil Diamond-nya.'
        : 'Kronos here. Whenever this lights up, grab your Diamonds.',
      badge: isId ? 'SIAP' : 'READY',
      cta: allowManualNext ? (isId ? 'LANJUT »' : 'NEXT »') : ''
    };
  }

  if (f.step === 2) {
    const k = Math.min(state.killsTarget || 15, state.kills || 0);
    const kt = state.killsTarget || 15;
    return {
      speaker: 'zack_burst',
      selector: '#skill-slots-row',
      passive: true,
      kicker: `${isId ? 'LANGKAH' : 'STEP'} 3/5`,
      title: isId ? 'Habisi Wave Ini' : 'Clear the Wave',
      desc: isId
        ? 'Skill jalan otomatis. Mau pencet sendiri buat ngebut juga bebas.'
        : 'Skills cast on their own. Tap them anytime to speed things up.',
      badge: `${k}/${kt}`,
      cta: (allowManualNext || (performance.now() - _ftueStepEnteredTs >= 2600 && bossGate.ok)) ? (isId ? 'LANJUT »' : 'NEXT »') : ''
    };
  }

  if (f.step === 3) {
    if (isModalOpen && !state.bossActive) {
      return {
        speaker: 'kronos_burst',
        selector: '#modal-close',
        passive: false,
        kicker: `${isId ? 'LANGKAH' : 'STEP'} 4/5`,
        title: isId ? 'Boss Menunggu' : 'Boss Ready',
        desc: isId ? 'Tutup panel dulu. Waktunya lawan Overlord.' : 'Close this first. Time to face the Overlord.',
        badge: 'CH 1-1',
        cta: allowManualNext ? (isId ? 'LANJUT »' : 'NEXT »') : ''
      };
    }
    if (state.bossActive) {
      return {
        speaker: 'kronos_burst',
        selector: null,
        passive: true,
        kicker: `${isId ? 'LANGKAH' : 'STEP'} 4/5`,
        title: isId ? 'Jatuhkan Overlord' : 'Drop the Overlord',
        desc: isId
          ? 'Hindari zona merahnya. Begitu tumbang, CH 1-2 kebuka.'
          : 'Dodge the red zones. Take it down to unlock CH 1-2.',
        badge: 'BOSS',
        cta: allowManualNext ? (isId ? 'LANJUT »' : 'NEXT »') : ''
      };
    }
    if (bossGate.ok) {
      return {
        speaker: 'kronos_burst',
        selector: '#btn-boss-trigger',
        passive: false,
        kicker: `${isId ? 'LANGKAH' : 'STEP'} 4/5`,
        title: isId ? 'Panggil Boss' : 'Call the Boss',
        desc: isId
          ? 'Wave bersih. Tekan BOSS buat tembus CH 1-2.'
          : 'Wave cleared. Hit BOSS to push into CH 1-2.',
        badge: isId ? 'SIAP' : 'READY',
        cta: allowManualNext ? (isId ? 'LANJUT »' : 'NEXT »') : ''
      };
    }
    return {
      speaker: 'zack_burst',
      selector: null,
      passive: true,
      kicker: `${isId ? 'LANGKAH' : 'STEP'} 4/5`,
      title: isId ? 'Sapu Sisa Monster' : 'Finish the Wave',
      desc: isId ? 'Bar penuh nanti gerbang Boss kebuka lagi.' : 'Fill the bar and the Boss gate opens again.',
      badge: `${Math.min(state.kills || 0, state.killsTarget || 15)}/${state.killsTarget || 15}`,
      cta: allowManualNext ? (isId ? 'LANJUT »' : 'NEXT »') : ''
    };
  }

  // Step 4: Seraphina introduces the Summon Altar
  if ((state.diamond || 0) < gearCost) {
    return {
      speaker: 'seraph_idle',
      selector: qClaimable && !isModalOpen ? '#guide-quest-pill' : (isModalOpen ? '#modal-close' : '#guide-quest-pill'),
      passive: !qClaimable,
      kicker: `${isId ? 'LANGKAH' : 'STEP'} 5/5`,
      title: isId ? 'Kurang Dikit Lagi' : 'Almost Enough',
      desc: isId
        ? 'Aku Seraph. Ambil Diamond Quest dulu sampai 1.000 buat Summon 10x.'
        : 'I am Seraph. Claim Quest Diamonds until 1,000 for a 10x pull.',
      badge: `${Math.floor(state.diamond || 0)}/${gearCost}`,
      cta: allowManualNext ? (isId ? 'LANJUT »' : 'NEXT »') : ''
    };
  }

  if (activeModal === 'shop') {
    if (state.shopSubTab !== 'summon') {
      return {
        speaker: 'seraph_idle',
        selector: '[data-shop-tab="summon"]',
        passive: false,
        kicker: `${isId ? 'LANGKAH' : 'STEP'} 5/5`,
        title: isId ? 'Tab Altar Gear' : 'Gear Altar',
        desc: isId ? 'Buka tab Gear di sini buat tarik 10 sekaligus.' : 'Switch to the Gear tab for a 10x pull.',
        badge: '10×',
        cta: allowManualNext ? (isId ? 'LANJUT »' : 'NEXT »') : ''
      };
    }
    return {
      speaker: 'seraph_idle',
      selector: '#btn-summon-10',
      passive: false,
      kicker: `${isId ? 'LANGKAH' : 'STEP'} 5/5`,
      title: isId ? 'Summon 10x' : 'Pull 10x',
      desc: isId
        ? 'Tarikan pertamamu. Coba lihat senjata apa yang keluar.'
        : 'Your first pull. Let us see what drops.',
      badge: '1,000 DIA',
      cta: allowManualNext ? (isId ? 'LANJUT »' : 'NEXT »') : ''
    };
  }
  if (isModalOpen) {
    return {
      speaker: 'seraph_idle',
      selector: '#modal-close',
      passive: false,
      kicker: `${isId ? 'LANGKAH' : 'STEP'} 5/5`,
      title: isId ? 'Tutup Panel' : 'Close Panel',
      desc: isId ? 'Tutup dulu, aku tunggu di SHOP.' : 'Close this first. Meet me in SHOP.',
      badge: '10×',
      cta: allowManualNext ? (isId ? 'LANJUT »' : 'NEXT »') : ''
    };
  }
  return {
    speaker: 'seraph_idle',
    selector: '.nav-tab-btn[data-modal="shop"]',
    passive: false,
    kicker: `${isId ? 'LANGKAH' : 'STEP'} 5/5`,
    title: isId ? 'Buka Shop' : 'Open Shop',
    desc: isId
      ? 'Aku Seraph. Diamondmu cukup buat Summon 10x pertama.'
      : 'Seraph here. You have enough for your first 10x Summon.',
    badge: '1,000 DIA',
    cta: allowManualNext ? (isId ? 'LANJUT »' : 'NEXT »') : ''
  };
}

function _ftuePlacePointer(tRect) {
  if (!tRect) {
    _ftuePointerEl.classList.remove('is-active');
    _ftueLastPtrKey = '';
    return;
  }
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const tCx = tRect.left + tRect.width * 0.5;
  const tCy = tRect.top + tRect.height * 0.5;

  let dir = 'down';
  let px = tCx;
  let py = tRect.top + 6;

  if (tRect.top > vh * 0.45 && tRect.top > 96) {
    dir = 'down';
    px = tCx;
    py = tRect.top + 6;
  } else if (vh - tRect.bottom > 102) {
    dir = 'up';
    px = tCx;
    py = tRect.bottom - 4;
  } else if (tRect.left > vw * 0.5) {
    dir = 'right';
    px = tRect.left + 4;
    py = tCy;
  } else {
    dir = 'left';
    px = tRect.right - 4;
    py = tCy;
  }

  const rk = `${Math.round(px)}|${Math.round(py)}|${dir}`;
  if (rk !== _ftueLastPtrKey) {
    _ftueLastPtrKey = rk;
    _ftuePointerEl.dataset.dir = dir;
    _ftuePointerEl.style.left = `${Math.round(px)}px`;
    _ftuePointerEl.style.top = `${Math.round(py)}px`;
  }
  _ftuePtrTagEl.textContent = _ftueIsId() ? 'KLIK' : 'TAP';
  _ftuePointerEl.classList.add('is-active');

  const rad = Math.max(48, Math.min(144, Math.round(Math.max(tRect.width, tRect.height) * 0.64)));
  const sk = `${Math.round(tCx)}|${Math.round(tCy)}|${rad}`;
  if (sk !== _ftueLastSpotKey) {
    _ftueLastSpotKey = sk;
    _ftueVignetteEl.style.setProperty('--ftue-spot-x', `${Math.round(tCx)}px`);
    _ftueVignetteEl.style.setProperty('--ftue-spot-y', `${Math.round(tCy)}px`);
    _ftueVignetteEl.style.setProperty('--ftue-spot-r', `${rad}px`);
  }
}

function _ftuePlaceWhisper(tRect, descObj) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const wRect = _ftueWhisperEl.getBoundingClientRect();
  const cw = wRect.width || 414;
  const ch = wRect.height || 112;
  const leftSafe = window.innerWidth <= 640 ? 24 : 34; // clearance so pop-out sprite never clips viewport edge
  const pad = 18;

  let left = Math.round(Math.max(leftSafe, (vw - cw) * 0.5));
  let top = Math.round(Math.max(96, Math.min(vh - ch - 140, vh * 0.32)));

  if (descObj.intro || descObj.complete) {
    left = Math.round(Math.max(leftSafe, (vw - cw) * 0.5));
    top = Math.round(Math.max(96, (vh - ch) * 0.44));
  } else if (descObj.celebrate || !tRect) {
    left = Math.round(Math.max(leftSafe, (vw - cw) * 0.5));
    top = Math.round(Math.max(108, vh * 0.22));
  } else {
    const tCx = tRect.left + tRect.width * 0.5;
    const tCy = tRect.top + tRect.height * 0.5;
    if (tCy > vh * 0.54) {
      top = Math.round(Math.max(94, Math.min(tRect.top - ch - 96, vh - ch - 172)));
      left = Math.round(Math.max(leftSafe, Math.min(vw - cw - pad, tCx - cw * 0.5)));
    } else if (tRect.left > vw * 0.5) {
      left = Math.round(Math.max(leftSafe, tRect.left - cw - 92));
      top = Math.round(Math.max(102, Math.min(vh - ch - 134, tCy - ch * 0.35)));
    } else {
      top = Math.round(Math.min(vh - ch - 122, tRect.bottom + 94));
      left = Math.round(Math.max(leftSafe, Math.min(vw - cw - pad, tCx - cw * 0.32)));
    }
  }

  const key = `${left}|${top}`;
  if (key !== _ftueLastWhisperKey) {
    _ftueLastWhisperKey = key;
    _ftueWhisperEl.style.left = `${left}px`;
    _ftueWhisperEl.style.top = `${top}px`;
  }
}

function updateFtue() {
  if (!_ftueLayerEl) return;
  const f = _ftueEnsureState();
  const now = performance.now();

  if (f.done && !_ftueCompleteOpen && !_ftueIntroOpen) {
    _ftueHideLayer();
    _ftueStopLoop();
    return;
  }

  if (!f.done) _ftueCheckStepCompletion(f, now);
  if (f.done && !_ftueCompleteOpen && !_ftueIntroOpen) {
    _ftueHideLayer();
    _ftueStopLoop();
    return;
  }

  if (_ftueShouldSuspend()) {
    _ftueHideLayer();
    return;
  }

  const desc = _ftueResolveDescriptor(f);
  const targetEl = _ftuePickTarget(desc.selector);
  const tRect = targetEl ? targetEl.getBoundingClientRect() : null;

  _ftueLayerEl.classList.remove('is-hidden');
  _ftueLayerEl.classList.add('is-visible');
  _ftueLayerEl.classList.toggle('is-intro', Boolean(desc.intro));
  _ftueLayerEl.classList.toggle('is-passive', Boolean(desc.passive));
  _ftueLayerEl.classList.toggle('no-target', !tRect);
  _ftueWhisperEl.classList.toggle('is-intro', Boolean(desc.intro));
  _ftueWhisperEl.classList.toggle('is-complete', Boolean(desc.complete));
  _ftueWhisperEl.classList.toggle('is-celebrate', Boolean(desc.celebrate));
  _ftueStartSpriteLoop();

  const speakerKey = desc.speaker && FTUE_SPEAKERS[desc.speaker] ? desc.speaker : 'zack_idle';
  if (speakerKey !== _ftueActiveSpeakerKey) {
    _ftueActiveSpeakerKey = speakerKey;
    _ftueSpeakerStartTs = now;
  }
  const sp = FTUE_SPEAKERS[speakerKey];

  const beatKey = `${desc.intro ? 'I' : desc.complete ? 'C' : desc.celebrate ? 'OK' : f.step}|${speakerKey}|${state.lang}|${desc.title}`;
  const sig = `${beatKey}|${state.lang}|${desc.desc}|${desc.badge}|${desc.cta || ''}`;
  if (sig !== _ftueLastSig) {
    _ftueLastSig = sig;
    _ftueWhisperEl.style.setProperty('--ftue-accent', sp.accent);
    _ftueSpNameEl.textContent = sp.name;
    _ftueSpRoleEl.textContent = _ftueIsId() ? sp.roleId : sp.roleEn;
    _ftueKickerEl.textContent = desc.kicker;
    _ftueTitleEl.textContent = desc.title;
    _ftueSkipEl.textContent = _ftueIsId() ? 'LEWATI' : 'SKIP';
    _ftueSkipEl.style.display = desc.complete ? 'none' : '';
    _ftueBadgeEl.style.display = desc.badge ? '' : 'none';
    _ftueBadgeEl.textContent = desc.badge || '';
    _ftueCtaEl.style.display = desc.cta ? '' : 'none';
    _ftueCtaEl.textContent = desc.cta || '';

    let pipsHtml = '';
    for (let i = 0; i < FTUE_STEP_COUNT; i++) {
      const cls = (desc.complete || i < f.step || (desc.celebrate && i === f.step))
        ? 'is-done'
        : (!desc.intro && i === f.step ? 'is-active' : '');
      pipsHtml += `<span class="ftue-pip ${cls}"></span>`;
    }
    _ftuePipsEl.innerHTML = pipsHtml;

    if (beatKey !== _ftueLastBeatKey) {
      _ftueLastBeatKey = beatKey;
      _ftueReplayBeatAnim();
      _ftueStartTypewriter(desc.desc);
    }
  }

  _ftuePlacePointer(tRect);
  _ftuePlaceWhisper(tRect, desc);
}

function _ftueStartLoop() {
  if (_ftueTimer) return;
  _ftueSpeakerStartTs = performance.now();
  _ftueTimer = setInterval(updateFtue, 80);
  updateFtue();
}

function _ftueStopLoop() {
  if (_ftueTimer) {
    clearInterval(_ftueTimer);
    _ftueTimer = null;
  }
  _ftueStopSpriteLoop();
  _ftueStopTypewriter();
}

function skipFtue() {
  const f = _ftueEnsureState();
  f.done = true;
  f.skipped = true;
  _ftueIntroOpen = false;
  _ftueCompleteOpen = false;
  _ftueReplayMode = false;
  _ftueCelebrateUntil = 0;
  _ftuePendingNextStep = null;
  _ftueHideLayer();
  _ftueStopLoop();
  saveGameState();
  if (typeof showToast === 'function') {
    showToast(_ftueIsId() ? 'Tutorial dilewati.' : 'Tutorial skipped.');
  }
}

function resetFtue(isReplay = true) {
  const f = _ftueEnsureState();
  f.done = false;
  f.skipped = false;
  f.step = 0;
  _ftueEnsureAutoSkillOn();
  _ftueReplayMode = Boolean(isReplay);
  _ftueBaseline = _ftueSnapBaseline();
  _ftueIntroOpen = true;
  _ftueCompleteOpen = false;
  _ftueCelebrateUntil = 0;
  _ftuePendingNextStep = null;
  _ftueStepEnteredTs = performance.now();
  _ftueScrolledSelector = '';
  _ftueLastSig = '';
  _ftueLastBeatKey = '';
  _ftueLastPtrKey = '';
  _ftueLastSpotKey = '';
  _ftueLastWhisperKey = '';
  _ftueBuildDom();
  _ftueStartLoop();
  saveGameState();
}

function initFtue() {
  const f = _ftueEnsureState();
  const isVeteran = (
    (state.stage || 1) > 1 ||
    (state.questIdx || 0) >= 2 ||
    (state.totalKills || 0) >= 30 ||
    ((state.lifetime && state.lifetime.summons) || 0) >= 10
  );
  if (!f.done && f.step === 0 && isVeteran) {
    f.done = true;
    saveGameState();
    return;
  }
  if (f.done) return;
  _ftueEnsureAutoSkillOn();
  _ftueReplayMode = false;
  _ftueBaseline = _ftueSnapBaseline();
  _ftueIntroOpen = (f.step === 0 && ((state.atkLv || 1) <= 1));
  _ftueCompleteOpen = false;
  _ftueStepEnteredTs = performance.now();
  _ftueBuildDom();
  _ftueStartLoop();
}

if (typeof window !== 'undefined') {
  window.replayFtue = () => resetFtue(true);
  window.addEventListener('resize', () => {
    _ftueLastPtrKey = '';
    _ftueLastSpotKey = '';
    _ftueLastWhisperKey = '';
    if (_ftueTimer) updateFtue();
  }, { passive: true });
}
