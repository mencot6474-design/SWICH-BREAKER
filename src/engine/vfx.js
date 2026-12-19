// Relic resonance VFX, hitstop, combo HUD, loot drops, swarm/boss spawners, and 4-frame VFX.
'use strict';

/* ===================== COMBAT FEEL & JUICE STATE ===================== */
let hitstopTimer = 0;
let hitstopCd = 0;
let comboCount = 0;
let comboTimer = 0;
let comboPopTimer = null;
let cutinTimer = null;
/* === RELIC TAG-SWITCH RESONANCE VFX & GAME FEEL ENGINE === */
let relicBannerTimer = null;
let relicTrailTimer = 0;
let relicTrailCd = 0;
let relicTrailColor = '#ffd95a';
const relicFlash = { alpha: 0, color: '#ffd95a' };
const relicRings = [];
const relicSparks = [];
const relicBeams = [];
const relicGhosts = [];

function showRelicResonanceBanner(activeDefs) {
  const el = document.getElementById('relic-res-banner');
  if (!el || !activeDefs || !activeDefs.length) return;
  const primary = activeDefs[activeDefs.length - 1];
  el.style.setProperty('--rr-col', primary.color || '#ffd95a');
  const icoWrap = document.getElementById('rr-icons');
  if (icoWrap) {
    icoWrap.innerHTML = activeDefs.map(r => {
      const src = (window.__A && window.__A[r.icon]) ? window.__A[r.icon] : '';
      return `<div class="rr-ico-box" style="border-color:${r.color}"><img src="${src}" alt="${r.name}" /></div>`;
    }).join('');
  }
  const eye = document.getElementById('rr-eyebrow');
  const tit = document.getElementById('rr-title');
  const sub = document.getElementById('rr-sub');
  if (eye) eye.textContent = `RELIC RESONANCE · ${activeDefs.length}× LINK`;
  if (tit) tit.textContent = activeDefs.map(r => r.resName).join(' + ');
  if (sub) sub.textContent = `+35% AMP · ${activeDefs.map(r => r.tier).join(' / ')}`;
  el.classList.remove('show');
  void el.offsetWidth;
  el.classList.add('show');
  clearTimeout(relicBannerTimer);
  relicBannerTimer = setTimeout(() => el.classList.remove('show'), 1450);
}

function spawnRelicRing(x, y, color, maxR = 170, dur = 0.42, lineW = 4) {
  if (relicRings.length >= 12) relicRings.shift();
  relicRings.push({ x, y, color, r: 18, maxR, life: dur, maxLife: dur, lineW });
}

function spawnRelicSparks(x, y, color, count = 18, opts = {}) {
  const lowFx = Boolean(state.gfx && state.gfx.lowFx);
  const finalCount = lowFx ? Math.max(4, Math.ceil(count * 0.35)) : count;
  const maxSparks = lowFx ? 48 : 140;
  const speedMin = opts.speedMin || 110;
  const speedMax = opts.speedMax || 320;
  const rise = !!opts.rise;
  const implode = !!opts.implode;
  for (let i = 0; i < finalCount; i++) {
    if (relicSparks.length >= maxSparks) relicSparks.shift();
    const ang = (Math.PI * 2 * i) / finalCount + (Math.random() - 0.5) * 0.45;
    const spd = speedMin + Math.random() * (speedMax - speedMin);
    const sx = implode ? x + Math.cos(ang) * 95 : x + (Math.random() - 0.5) * 26;
    const sy = implode ? y - 24 + Math.sin(ang) * 44 : y - 22 + (Math.random() - 0.5) * 22;
    relicSparks.push({
      x: sx,
      y: sy,
      vx: implode ? -Math.cos(ang) * spd * 0.9 : (rise ? (Math.random() - 0.5) * 90 : Math.cos(ang) * spd),
      vy: implode ? -Math.sin(ang) * spd * 0.45 : (rise ? -(110 + Math.random() * 170) : Math.sin(ang) * spd * 0.52 - 55),
      size: Math.random() < 0.35 ? 5 : 3,
      color,
      life: 0.28 + Math.random() * 0.26,
      maxLife: 0.54,
      gravity: rise ? -40 : (implode ? 0 : 340)
    });
  }
}

function spawnRelicBeam(kind, x1, y1, x2, y2, color, dur = 0.34, width = 10) {
  if (relicBeams.length >= 16) relicBeams.shift();
  relicBeams.push({ kind, x1, y1, x2, y2, color, life: dur, maxLife: dur, width });
}

function spawnRelicHeroGhost(color) {
  const activeH = getActiveHero();
  if (!activeH) return;
  const hSpr = activeH.sprites;
  const stKey = (zack.state === 'run' || zack.state === 'burst') ? zack.state : 'idle';
  const sheet = stKey === 'run' ? (hSpr ? IMGS[hSpr.run] : IMGS.zackRun)
              : (stKey === 'burst' ? (hSpr ? IMGS[hSpr.burst] : IMGS.zackBurst)
              : (hSpr ? IMGS[hSpr.idle] : IMGS.zackIdle));
  if (!sheet || !sheet.complete || !sheet.naturalWidth) return;
  const hFC = activeH.frameCounts || { idle: 4, run: 6, burst: 4 };
  const frames = hFC[stKey] || 4;
  const fi = (zack.frame || 0) % frames;
  const scCfg = activeH.scaleCfg || DEFAULT_HERO_SCALE;
  const sc = scCfg[stKey] || 0.6;
  const footPad = (scCfg.footPad && scCfg.footPad[stKey]) || 6;
  if (relicGhosts.length >= 14) relicGhosts.shift();
  relicGhosts.push({
    sheet, frames, fi, sc, footPad, stKey,
    x: zack.x, y: zack.y, dir: zack.dir,
    color, life: 0.28, maxLife: 0.28
  });
}

function updateRelicVfx(dt) {
  if (relicFlash.alpha > 0) relicFlash.alpha = Math.max(0, relicFlash.alpha - dt * 1.45);
  if (relicTrailTimer > 0) {
    relicTrailTimer = Math.max(0, relicTrailTimer - dt);
    relicTrailCd -= dt;
    if (relicTrailCd <= 0) {
      relicTrailCd = 0.065;
      spawnRelicHeroGhost(relicTrailColor);
    }
  }
  for (let i = relicGhosts.length - 1; i >= 0; i--) {
    relicGhosts[i].life -= dt;
    if (relicGhosts[i].life <= 0) relicGhosts.splice(i, 1);
  }
  for (let i = relicRings.length - 1; i >= 0; i--) {
    const rg = relicRings[i];
    rg.life -= dt;
    const p = 1 - Math.max(0, rg.life / rg.maxLife);
    rg.r = 18 + (rg.maxR - 18) * (1 - Math.pow(1 - p, 3));
    if (rg.life <= 0) relicRings.splice(i, 1);
  }
  for (let i = relicSparks.length - 1; i >= 0; i--) {
    const sp = relicSparks[i];
    sp.life -= dt;
    sp.x += sp.vx * dt;
    sp.y += sp.vy * dt;
    sp.vy += sp.gravity * dt;
    sp.vx *= Math.pow(0.18, dt);
    if (sp.life <= 0) relicSparks.splice(i, 1);
  }
  for (let i = relicBeams.length - 1; i >= 0; i--) {
    relicBeams[i].life -= dt;
    if (relicBeams[i].life <= 0) relicBeams.splice(i, 1);
  }
}

function drawRelicFloorVfx() {
  if (relicRings.length > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < relicRings.length; i++) {
      const rg = relicRings[i];
      const a = Math.max(0, rg.life / Math.max(0.01, rg.maxLife));
      ctx.save();
      ctx.translate(Math.round(rg.x), Math.round(rg.y + 4));
      ctx.scale(1, 0.46);
      ctx.globalAlpha = a * 0.65;
      ctx.strokeStyle = rg.color || '#ffd95a';
      ctx.lineWidth = Math.max(1.5, (rg.lineW || 4) * (0.55 + a * 0.65));
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(4, rg.r), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }
  // Pure Sprite Hero Afterimage Trail
  if (relicGhosts.length > 0) {
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < relicGhosts.length; i++) {
      const g = relicGhosts[i];
      const a = Math.max(0, g.life / g.maxLife);
      const fw = g.sheet.naturalWidth / g.frames;
      const fh = g.sheet.naturalHeight;
      const dw = fw * g.sc;
      const dh = fh * g.sc;
      const footOff = (g.footPad || 6) * g.sc;
      const anchor = typeof _getHeroSpriteFootAnchor === 'function'
        ? _getHeroSpriteFootAnchor(g.sheet, g.frames, g.stKey || 'burst')
        : { footCxRatio: 0.5, footBottomRatio: null };
      const offX = -dw * anchor.footCxRatio;
      const offY = anchor.footBottomRatio !== null ? (-dh * anchor.footBottomRatio) : (-dh + footOff);
      ctx.save();
      ctx.translate(g.x, g.y + 2);
      if (g.dir < 0) ctx.scale(-1, 1);
      ctx.globalAlpha = a * 0.44;
      ctx.drawImage(g.sheet, g.fi * fw, 0, fw, fh, offX, offY, dw, dh);
      ctx.restore();
    }
    ctx.restore();
  }
}

function drawRelicTopVfx() {
  if (relicBeams.length > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (let i = 0; i < relicBeams.length; i++) {
      const bm = relicBeams[i];
      const a = Math.max(0, bm.life / Math.max(0.01, bm.maxLife));
      const w = Math.max(2, (bm.width || 10) * (0.45 + a * 0.75));
      ctx.globalAlpha = a * 0.55;
      ctx.strokeStyle = bm.color || '#ffd95a';
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(bm.x1, bm.y1);
      ctx.lineTo(bm.x2, bm.y2);
      ctx.stroke();
      ctx.globalAlpha = a * 0.85;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.5, w * 0.34);
      ctx.beginPath();
      ctx.moveTo(bm.x1, bm.y1);
      ctx.lineTo(bm.x2, bm.y2);
      ctx.stroke();
    }
    ctx.restore();
  }
  if (relicSparks.length > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < relicSparks.length; i++) {
      const sp = relicSparks[i];
      const a = Math.max(0, Math.min(1, sp.life / Math.max(0.01, sp.maxLife)));
      const sz = sp.size || 3;
      ctx.globalAlpha = a * 0.9;
      ctx.fillStyle = sp.color || '#ffd95a';
      ctx.fillRect(Math.round(sp.x - sz * 0.5), Math.round(sp.y - sz * 0.5), sz, sz);
    }
    ctx.restore();
  }
  if (relicFlash.alpha > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = relicFlash.alpha * 0.14;
    ctx.fillStyle = relicFlash.color;
    ctx.fillRect(0, 0, cw, ch);
    ctx.restore();
  }
}

let lootDrops = [];
let coinSfxCd = 0;

function triggerHitstop(dur = 0.036, force = false) {
  if (!force && hitstopCd > 0) return;
  hitstopTimer = Math.max(hitstopTimer, dur);
  hitstopCd = force ? 0.16 : 0.24;
}

function getComboInfo() {
  if (comboCount >= 100) return { rank: 'SSS', cls: 'rank-sss', atkBonus: 0.25 };
  if (comboCount >= 50)  return { rank: 'SS',  cls: 'rank-ss',  atkBonus: 0.18 };
  if (comboCount >= 25)  return { rank: 'S',   cls: 'rank-s',   atkBonus: 0.10 };
  if (comboCount >= 10)  return { rank: 'A',   cls: '',         atkBonus: 0.05 };
  return { rank: 'C', cls: '', atkBonus: 0 };
}

let _comboDom = null;
const _comboCache = { visible: false, count: -1, rank: '', cls: '', buff: '' };
function syncComboHud(pulse = false) {
  if (!_comboDom) {
    _comboDom = {
      hud: document.getElementById('combo-hud'),
      rank: document.getElementById('combo-rank'),
      num: document.getElementById('combo-num'),
      buff: document.getElementById('combo-buff')
    };
  }
  const { hud, rank, num, buff } = _comboDom;
  if (!hud) return;
  const vis = comboCount >= 3;
  if (_comboCache.visible !== vis) {
    _comboCache.visible = vis;
    hud.classList.toggle('show', vis);
  }
  if (!vis) return;
  const info = getComboInfo();
  if (_comboCache.rank !== info.rank) {
    _comboCache.rank = info.rank;
    if (rank) rank.textContent = info.rank;
  }
  if (_comboCache.cls !== info.cls) {
    _comboCache.cls = info.cls;
    hud.classList.remove('rank-s', 'rank-ss', 'rank-sss');
    if (info.cls) hud.classList.add(info.cls);
  }
  if (_comboCache.count !== comboCount) {
    _comboCache.count = comboCount;
    if (num) num.textContent = `${comboCount} HIT`;
  }
  const bTxt = `ATK +${Math.round(info.atkBonus * 100)}%`;
  if (_comboCache.buff !== bTxt) {
    _comboCache.buff = bTxt;
    if (buff) buff.textContent = bTxt;
  }
  if (pulse) {
    hud.classList.add('pop');
    clearTimeout(comboPopTimer);
    comboPopTimer = setTimeout(() => hud.classList.remove('pop'), 90);
  }
}

function showSwitchCutin(hero) {
  const el = document.getElementById('switch-cutin');
  if (!el || !hero) return;
  const pEl = document.getElementById('cutin-portrait');
  const nEl = document.getElementById('cutin-name');
  const sEl = document.getElementById('cutin-skill');
  const skillTitles = {
    zack: 'SMOKE METEOR OVERDRIVE',
    kronos: 'TIME STOP: DELAYED EXECUTION',
    kael: 'BONE DRAGON ROAR',
    tamamo: 'NINE-TAIL SPIRIT BARRAGE!',
    yomi: 'JADE INK ONI ECLIPSE!',
    utsuro: 'HOLLOW INCARNATE · VOID ECLIPSE!',
    seraphina: 'CRYSTAL JUDGMENT ECLIPSE!',
    astralis: 'ORBITAL ANNIHILATION!',
    omega_zero: 'GENESIS SINGULARITY!',
    ignis: 'PYROCLASM NOVA!',
    wuji: 'LIMITLESS TAIJI SOVEREIGN!',
    raijin: 'VOID-THUNDER CATACLYSM!',
    lyra: 'STARLIGHT NEBULA BARRAGE!',
    scarlet: 'CRIMSON ROSE CATACLYSM!',
    shura: 'UNSEALED ASURA INFERNO!',
    vesper: 'SHATTERED CROWN SINGULARITY!',
    kross: 'CRIMSON KILLZONE!',
    arsene: 'GRAND DEDUCTION FINALE!',
    fenris: 'AURORA CHAIN CATACLYSM!',
    noel: 'ABSOLUTE ZERO SINGULARITY!',
    claire: 'CRIMSON SERAPH ECLIPSE!',
    belle: 'SHADOW SHACKLE MAELSTROM!'
  };
  if (pEl) {
    pEl.src = hero.portrait;
    pEl.style.filter = hero.tintFilter || '';
  }
  if (nEl) nEl.textContent = hero.name;
  if (sEl) sEl.textContent = skillTitles[hero.id] || hero.entryTitle || 'TAG-IN BURST';
  el.classList.remove('show');
  void el.offsetWidth;
  el.classList.add('show');
  clearTimeout(cutinTimer);
  cutinTimer = setTimeout(() => el.classList.remove('show'), 950);
}

function spawnLootDrops(x, y, isBoss = false) {
  const coinCount = isBoss ? 10 : (2 + (Math.random() < 0.45 ? 1 : 0));
  const diaCount = isBoss ? 4 : 0;
  const maxDrops = 52;
  for (let i = 0; i < coinCount + diaCount; i++) {
    let obj;
    if (lootDrops.length >= maxDrops) {
      obj = lootDrops.shift();
    } else {
      obj = _lootPool.length > 0 ? _lootPool.pop() : {};
    }
    const isDia = i >= coinCount;
    const ang = Math.random() * Math.PI * 2;
    const spd = (isBoss ? 95 : 55) + Math.random() * (isBoss ? 115 : 65);
    obj.kind = isDia ? 'diamond' : 'coin';
    obj.x = x;
    obj.y = y + 2;
    obj.vx = Math.cos(ang) * spd;
    obj.vy = Math.sin(ang) * spd * 0.48;
    obj.z = 10 + Math.random() * 14;
    obj.vz = 145 + Math.random() * 85;
    obj.age = 0;
    obj.frameOffset = Math.floor(Math.random() * 4);
    obj.magnetDelay = 0.34 + Math.random() * 0.22;
    lootDrops.push(obj);
  }
}
let dyingEnemies = [];
let screenShake = 0;
let spawnTimer = 0;

function spawnSwarmEnemy(initialScatter = false) {
  const b = arenaBounds();
  const isPhantom = Math.random() < 0.38;
  let x, y;
  if (initialScatter) {
    // Spawn around Zack inside the safe central arena floor (never above top boundary)
    const angle = Math.random() * Math.PI * 2;
    const dist = 120 + Math.random() * Math.min(cw * 0.28, 250);
    x = Math.max(b.minX, Math.min(b.maxX, zack.x + Math.cos(angle) * dist));
    y = Math.max(b.minY + 12, Math.min(b.maxY, zack.y + Math.sin(angle) * dist * 0.55));
  } else {
    // Spawn ONLY from Left, Right, or Bottom edges — NEVER from the top sky/parapet area!
    const roll = Math.random();
    const ySpan = Math.max(12, b.maxY - b.minY - 14);
    if (roll < 0.42) {
      x = Math.max(cw * 0.04, b.minX - 46);
      y = b.minY + 14 + Math.random() * ySpan;
    } else if (roll < 0.84) {
      x = Math.min(cw * 0.96, b.maxX + 46);
      y = b.minY + 14 + Math.random() * ySpan;
    } else {
      x = b.minX + Math.random() * (b.maxX - b.minX);
      y = b.maxY + 18;
    }
  }
  const recCp = getStageRecCp(state.stage);
  const maxHp = Math.round(recCp * (isPhantom ? 1.15 : 0.80));
  const eObj = _enemyPool.length > 0 ? _enemyPool.pop() : {};
  eObj.id = Math.random();
  eObj._dead = false;
  eObj.type = isPhantom ? 'phantom' : 'imp';
  eObj.isBoss = false;
  eObj.isDungeonMob = false;
  eObj.isTitanHand = false;
  eObj.isTitanCore = false;
  eObj.isTamamoRival = false;
  eObj.isYomiRival = false;
  eObj.isPromoBoss = false;
  eObj.isPromoElite = false;
  eObj.isXmasMob = false;
  eObj.isXmasMiniBoss = false;
  eObj.walkKey = null;
  eObj.atkKey = null;
  eObj.staticKey = null;
  eObj.customName = null;
  eObj.handSide = null;
  eObj.modeId = null;
  eObj.telegraphing = 0;
  eObj.telegraphMax = 0;
  eObj.skillCd = 0;
  eObj.slamAnim = 0;
  eObj.leapLift = 0;
  eObj.x = x; eObj.y = y;
  eObj.vx = 0; eObj.vy = 0;
  eObj.dir = x > zack.x ? -1 : 1;
  eObj.hp = maxHp; eObj.maxHp = maxHp;
  eObj.speed = (isPhantom ? 56 : 74) + Math.random() * 18;
  eObj.atk = Math.round(recCp * (isPhantom ? 0.011 : 0.008));
  eObj.atkCd = 0.6 + Math.random() * 0.8;
  eObj.atkAnim = 0; eObj.animTimer = 0; eObj.animFrame = 0;
  eObj.radius = isPhantom ? 28 : 24;
  eObj.bobPhase = Math.random() * Math.PI * 2;
  eObj.hitFlash = 0;
  eObj.scale = isPhantom ? 0.52 : 0.46;
  eObj.dropTimer = 0;
  eObj.dropHeight = 0;
  eObj.dropVfx = null;
  enemies.push(eObj);
}

function spawnImpactDustRing(x, y, count = 8, spreadX = 32, speedX = 72, scale = 1.15) {
  for (let i = 0; i < count; i++) {
    const t = count > 1 ? (i / (count - 1)) * 2 - 1 : 0;
    const ox = t * spreadX;
    const oy = (Math.abs(t) < 0.5 ? 4 : -2);
    spawnDust(x + ox, y + oy, t * speedX, scale);
  }
}

function initBossSkyDrop(boss, dropVfx = null) {
  if (!boss) return boss;
  const startH = Math.max(520, (boss.y || 400) + 180);
  boss.dropDur = 0.42;
  boss.dropTimer = 0.42;
  boss.dropStartH = startH;
  boss.dropHeight = startH;
  boss.dropVfx = dropVfx;
  return boss;
}

const BOSS_RETRY_COOLDOWN_SEC = 8.0;
let bossRetryCd = 0;

function canTriggerStageBoss() {
  if (typeof battleTransitionActive !== 'undefined' && battleTransitionActive) {
    return { ok: false, reason: 'Wait for battle transition to finish!', code: 'transition' };
  }
  if (state.activeDungeon) {
    return { ok: false, reason: 'Finish the active Dungeon before challenging Stage Boss!', code: 'dungeon' };
  }
  if (state.bossActive) {
    return { ok: false, reason: 'Stage Boss is already active!', code: 'active' };
  }
  if (bossRetryCd > 0) {
    return { ok: false, reason: `Boss retry cooldown: wait ${Math.ceil(bossRetryCd)}s!`, code: 'cooldown' };
  }
  if (!state.farmLoop && (state.kills || 0) < (state.killsTarget || 10)) {
    return { ok: false, reason: `Defeat ${state.kills || 0}/${state.killsTarget || 10} mobs to challenge Stage Boss!`, code: 'kills' };
  }
  return { ok: true, reason: '', code: 'ready' };
}

function spawnBossOverlord() {
  const gate = canTriggerStageBoss();
  if (!gate.ok) return false;
  const b = arenaBounds();
  const killsReq = state.killsTarget || (typeof getStageKillsTarget === 'function' ? getStageKillsTarget(state.stage) : 25);
  const bossDur = Math.min(90, Math.max(30, Math.round(24 + killsReq * 0.45)));
  state.bossActive = true;
  state.bossTimer = bossDur;
  state.bossMaxTimer = bossDur;
  state.farmLoop = false;
  const recCp = getStageRecCp(state.stage);
  const bossWall = state.subStage === 10 ? 1.35 : 1.0;
  // Convert total HP of all killed stage wave mobs into Boss HP (floor = killsTarget * avgMobHp so retry never weakens Boss)
  const minWaveHp = Math.round(recCp * 0.933 * killsReq);
  const absorbedHp = Math.max(state.stageMobHpPool || 0, minWaveHp);
  const maxHp = Math.round(absorbedHp * bossWall);
  const bossX = (b.minX + b.maxX) * 0.5;
  const bossY = (b.minY + b.maxY) * 0.5;
  const bossObj = initBossSkyDrop({
    id: Math.random(),
    type: 'boss',
    isBoss: true,
    x: bossX,
    y: bossY,
    vx: 0, vy: 0,
    dir: zack.x >= bossX ? 1 : -1,
    hp: maxHp,
    maxHp,
    speed: 48,
    atk: Math.round(recCp * 0.036 * (state.subStage === 10 ? 1.15 : 1.0)),
    atkCd: 1.4,
    radius: 56,
    bobPhase: 0,
    hitFlash: 0,
    scale: 0.78
  });
  enemies.push(bossObj);
  spawnPopup(bossX, bossY - 96, `ABSORBED ${killsReq} MOBS · HP ${fmtNum(maxHp)}!`, '#ff6b86', 18);
  const _bWt = getWorldTier(state.chapter); showToast(`${_bWt.idx > 0 ? '[' + _bWt.name + '] ' : ''}${getCurrentBiome().bossName} (${stageLabel()}) ABSORBED ${killsReq} MOBS · ${fmtNum(maxHp)} HP! (${bossDur}s)`);
  playSfx('kunai');
}

// Seed initial 360° swarm immediately

/* ===================== 4-FRAME ANIMATED VFX & POPUPS ===================== */
let delayedActions = [];
function scheduleAction(delay, fn) {
  delayedActions.push({ delay, fn });
}

function clampVfxPos(x, y, padX = 36, padTop = 18, padBot = 10, minHeroDist = 96) {
  const b = arenaBounds();
  const minX = b.minX + padX;
  const maxX = b.maxX - padX;
  const minY = b.minY + padTop;
  const maxY = b.maxY - padBot;
  let cx = Math.max(minX, Math.min(maxX, x));
  let cy = Math.max(minY, Math.min(maxY, y));
  if (minHeroDist > 0 && typeof zack !== 'undefined') {
    const dx = cx - zack.x;
    const dy = (cy - zack.y) * 1.45;
    const hd = Math.hypot(dx, dy);
    if (hd < minHeroDist) {
      let ang = hd > 6 ? Math.atan2(dy, dx) : (zack.dir >= 0 ? 0 : Math.PI);
      let nx = Math.max(minX, Math.min(maxX, zack.x + Math.cos(ang) * minHeroDist));
      let ny = Math.max(minY, Math.min(maxY, zack.y + (Math.sin(ang) * minHeroDist) / 1.45));
      if (Math.hypot(nx - zack.x, (ny - zack.y) * 1.45) < minHeroDist * 0.72) {
        const openDir = zack.x > (minX + maxX) * 0.5 ? -1 : 1;
        nx = Math.max(minX, Math.min(maxX, zack.x + openDir * minHeroDist));
      }
      cx = nx;
      cy = ny;
    }
  }
  return { x: cx, y: cy };
}

// True 2.5D Floor Perspective Constants
const FLOOR_VFX_KINDS = new Set(['overdrive', 'smoke', 'kronosDomain', 'kronosRewind', 'aegis', 'aegisDawn', 'zackRing', 'kaelCarapace', 'tamamoFoxfire', 'yomiShroud', 'utsuroAura', 'seraphAura', 'astralisAura', 'ignisAura', 'omegaAura', 'wujiAura', 'raijinAura', 'lyraAura', 'scarletAura', 'shuraAura', 'vesperAura', 'krossAura', 'arseneAura', 'fenrisAura', 'noelAura', 'claireAura', 'belleAura']);
const PILLAR_VFX_KINDS = new Set(['meteor', 'thunder', 'solarPillar', 'zackPillar', 'kaelSpikes', 'kaelRibcage', 'kronosChains', 'kronosHourglass', 'tamamoTorii', 'yomiVortex', 'utsuroThunder', 'seraphPillar', 'seraphBeam', 'astralisPillar', 'astralisBeam', 'ignisPillar', 'ignisNova', 'omegaPillar', 'wujiPillar', 'raijinPillar', 'lyraPillar', 'scarletPillar', 'shuraPillar', 'vesperPillar', 'krossPillar', 'arsenePillar', 'fenrisPillar', 'noelPillar', 'clairePillar', 'bellePillar']);
const AERIAL_SHADOW_KINDS = new Set(['kronosSlash', 'kunai', 'zackSlash', 'kaelCleave', 'tamamoArrow', 'yomiSlash', 'utsuroSlash', 'seraphSlash', 'astralisSlash', 'ignisSlash', 'omegaSlash', 'wujiSlash', 'raijinSlash', 'lyraSlash', 'scarletSlash', 'shuraSlash', 'vesperSlash', 'krossSlash', 'arseneSlash', 'fenrisSlash', 'noelSlash', 'claireSlash', 'belleSlash']);

let tagVfxScaleBoost = 1;
function spawnVfx(kind, x, y, scale = 1, duration = 0.56, opts = {}) {
  if (tagVfxScaleBoost > 1 && !opts.allowOnHero && kind !== 'hitSpark' && kind !== 'kronosExec') {
    scale *= tagVfxScaleBoost;
  }
  const isFloorRing = Boolean(opts.grounded) || FLOOR_VFX_KINDS.has(kind);
  const isPillar = opts.anchor === 'bottom' || PILLAR_VFX_KINDS.has(kind);
  const isAerial = AERIAL_SHADOW_KINDS.has(kind);

  // Enforce breathing space around the Hero so offensive slashes, pillars & novas never obscure the character silhouette
  if (!opts.allowOnHero && !opts.followZack && !(opts.orbitR > 0) && !opts.grounded && !isFloorRing && kind !== 'hitSpark' && kind !== 'kronosExec' && typeof zack !== 'undefined') {
    if (isAerial) {
      const adx = x - zack.x;
      const ady = y - (zack.y - 24);
      const ad = Math.hypot(adx, ady);
      const minAerial = 84;
      if (ad < minAerial) {
        const hasVel = (opts.vx || 0) !== 0 || (opts.vy || 0) !== 0;
        const ang = hasVel
          ? Math.atan2(opts.vy || 0, opts.vx || 0)
          : (typeof opts.rot === 'number' ? opts.rot : (ad > 4 ? Math.atan2(ady, adx) : (zack.dir >= 0 ? 0 : Math.PI)));
        x = zack.x + Math.cos(ang) * minAerial;
        y = (zack.y - 24) + Math.sin(ang) * (minAerial * 0.52);
      }
    } else {
      const yOff = isPillar ? 18 : -22;
      const baseY = y - yOff;
      if (Math.hypot(x - zack.x, (baseY - zack.y) * 1.45) < 96) {
        const pushed = clampVfxPos(x, baseY, 34, 16, 10, 96);
        x = pushed.x;
        y = pushed.y + yOff;
      }
    }
  }

  // Enforce true 2.5D floor perspective squish (0.46-0.50) on ALL ground rings/auras/cleaves
  let squishY = opts.squishY || 1;
  if (isFloorRing) {
    squishY = Math.min(squishY, kind === 'kaelCleave' ? 0.50 : 0.48);
  }

  // Keep kaelCleave anchored close to feet instead of floating at chest height
  let vy = y;
  if (kind === 'kaelCleave') vy = y + 10;

  // Ground footprint Y used for true 2.5D Y-Depth Sorting & floor contact shadows
  const groundY = isPillar
    ? (vy - 16)
    : (isAerial ? (vy + 24) : (vy + 2));

  // Render layer: 'floor' (flat ground rings), 'ysort' (pillars/spikes/cleaves/slashes sorted with Hero & Monsters), 'top' (reticles)
  let layer = 'ysort';
  if (opts.grounded) layer = 'floor';
  else if (kind === 'kronosExec' || kind === 'hitSpark') layer = 'top';

  // Automatic base ground impact dust puff for pillars/spikes/meteors/cleaves
  if (isPillar && !opts.noDust) {
    const spread = Math.round(22 * Math.min(1.6, scale));
    spawnDust(x - spread, groundY, -34, Math.min(1.35, 0.72 * scale));
    spawnDust(x + spread, groundY, 34, Math.min(1.35, 0.72 * scale));
  } else if (kind === 'kaelCleave') {
    spawnDust(x - 32, groundY, -46, 1.1);
    spawnDust(x + 32, groundY, 46, 1.1);
  }

  // Automatic horizontal mirroring (flipX) & upright left-aim mirroring (flipY) so skill VFX flip cleanly with the hero!
  const rotVal = opts.rot || 0;
  const hasRot = typeof opts.rot === 'number' && Math.abs(rotVal) > 0.001;
  let flipX = false;
  let flipY = false;
  if (typeof opts.flipX === 'boolean') {
    flipX = opts.flipX;
  } else if (hasRot) {
    // Rotated directional slash/projectile aiming into left hemisphere (cos < 0):
    // flip local Y after rotate(rot) so the sprite mirrors horizontally and stays upright instead of upside-down.
    if (!isPillar && !isFloorRing && Math.cos(rotVal) < -0.001) {
      flipY = true;
    }
  } else if (!opts.allowOnHero && !isFloorRing && kind !== 'hitSpark' && kind !== 'kronosExec') {
    // Non-rotated hero VFX (pillars, waves, dragons, cleaves, novas): mirror horizontally when striking/facing left.
    if (Math.abs(opts.vx || 0) > 10) {
      flipX = (opts.vx || 0) < 0;
    } else if (typeof zack !== 'undefined') {
      const dxFromHero = x - zack.x;
      flipX = Math.abs(dxFromHero) > 14 ? (dxFromHero < 0) : (zack.dir < 0);
    }
  }
  if (typeof opts.flipY === 'boolean') flipY = opts.flipY;

  let vObj;
  if (vfxList.length >= 72) {
    vObj = vfxList.shift();
  } else {
    vObj = _vfxPool.length > 0 ? _vfxPool.pop() : {};
  }
  const isFixedFrame = typeof opts.fixedFrame === 'number';
  const isContinuousMotion = (opts.orbitR || 0) > 0 || Boolean(opts.boomerang);
  const vfxBaseFps = typeof VFX_BASE_FPS === 'number' ? VFX_BASE_FPS : 6;
  const vfxTargetFps = typeof VFX_ANIM_FPS === 'number' ? VFX_ANIM_FPS : 8;
  let effDur = duration;
  let vfxSpeedMult = 1;
  if (!isFixedFrame && !isContinuousMotion && !opts.keepDuration && kind !== 'kronosExec' && vfxTargetFps > 0) {
    const scaledDur = duration * (vfxBaseFps / vfxTargetFps);
    const maxOneShotDur = 4 / vfxTargetFps;
    effDur = Math.max(0.12, Math.min(scaledDur, maxOneShotDur));
    vfxSpeedMult = duration / effDur;
  }

  vObj.kind = kind;
  vObj.x = x; vObj.y = vy;
  vObj.groundY = groundY;
  vObj.scale = scale;
  vObj.squishY = squishY;
  vObj.life = effDur;
  vObj.maxLife = effDur;
  vObj.rot = rotVal;
  vObj.rotSpeed = (opts.rotSpeed || 0) * vfxSpeedMult;
  vObj.flipX = flipX;
  vObj.flipY = flipY;
  vObj.vx = (opts.vx || 0) * vfxSpeedMult;
  vObj.vy = (opts.vy || 0) * vfxSpeedMult;
  vObj.drag = opts.drag || 1;
  vObj.fallFromX = opts.fallFromX || 0;
  vObj.fallFromY = opts.fallFromY || 0;
  vObj.fallDur = opts.fallDur ? (opts.fallDur / vfxSpeedMult) : 0;
  vObj.trailCount = (state.gfx && state.gfx.lowFx) ? 0 : (opts.trailCount || 0);
  vObj.popIn = Boolean(opts.popIn);
  vObj.additive = Boolean(opts.additive);
  vObj.filter = opts.filter || '';
  vObj.grounded = layer === 'floor';
  vObj.layer = layer;
  vObj.isFloorRing = isFloorRing;
  vObj.isPillar = isPillar;
  vObj.isAerial = isAerial;
  vObj.anchor = opts.anchor || 'center';
  vObj.followZack = Boolean(opts.followZack);
  vObj.fixedFrame = typeof opts.fixedFrame === 'number' ? opts.fixedFrame : null;
  vObj.orbitR = opts.orbitR || 0;
  vObj.orbitAng = opts.orbitAng || 0;
  vObj.orbitSpeed = opts.orbitSpeed || 0;
  vObj.orbitSquishY = opts.orbitSquishY || 0.54;
  vObj.orbitCenterX = typeof opts.orbitCenterX === 'number' ? opts.orbitCenterX : x;
  vObj.orbitCenterY = typeof opts.orbitCenterY === 'number' ? opts.orbitCenterY : vy;
  vObj.orbitFollowZack = Boolean(opts.orbitFollowZack);
  vObj.orbitFaceTangent = Boolean(opts.orbitFaceTangent);
  vObj.boomerang = Boolean(opts.boomerang);
  vObj.returnDelay = typeof opts.returnDelay === 'number' ? opts.returnDelay : duration * 0.42;
  vObj.returnSpeed = opts.returnSpeed || 720;
  if (vObj.orbitR > 0) {
    const ocx = vObj.orbitFollowZack && typeof zack !== 'undefined' ? zack.x : vObj.orbitCenterX;
    const ocy = vObj.orbitFollowZack && typeof zack !== 'undefined' ? (zack.y - 22) : vObj.orbitCenterY;
    vObj.x = ocx + Math.cos(vObj.orbitAng) * vObj.orbitR;
    vObj.y = ocy + Math.sin(vObj.orbitAng) * vObj.orbitR * vObj.orbitSquishY;
    vObj.groundY = vObj.y + 18;
  }
  vfxList.push(vObj);
}

function spawnDust(x, y, vx = 0, scale = 1.0) {
  if (dustList.length >= 36) return;
  const dObj = _dustPool.length > 0 ? _dustPool.pop() : {};
  dObj.x = x + (Math.random() - 0.5) * 10;
  dObj.y = y + (Math.random() - 0.5) * 4;
  dObj.vx = vx;
  dObj.vy = -8 - Math.random() * 10;
  dObj.scale = scale;
  dObj.life = 0.34;
  dObj.maxLife = 0.34;
  dustList.push(dObj);
}

function spawnPopup(x, y, text, color = '#fff', size = 14) {
  if (state.gfx && state.gfx.dmgPopups === false && /^[+\-]?[0-9.,]+[KMBTQA]*!?$/i.test(String(text || '').trim())) {
    return;
  }
  let pObj;
  if (popups.length >= 48) {
    pObj = popups.shift();
  } else {
    pObj = _popupPool.length > 0 ? _popupPool.pop() : {};
  }
  pObj.x = x + (Math.random() - 0.5) * 26;
  pObj.y = y - 24 + (Math.random() - 0.5) * 14;
  pObj.vy = -48 - Math.random() * 20;
  pObj.text = text;
  pObj.color = color;
  pObj.size = size;
  pObj.life = 0.75;
  pObj.maxLife = 0.75;
  popups.push(pObj);
}

function fmtNum(n) {
  if (typeof n !== 'number' || !Number.isFinite(n)) return '0';
  const sign = n < 0 ? '-' : '';
  const v = Math.abs(n);
  if (v < 1e3) return sign + Math.round(v).toString();
  if (v < 1e15) {
    if (v >= 1e12) return sign + (v / 1e12).toFixed(2).replace(/\.?0+$/, '') + 'T';
    if (v >= 1e9)  return sign + (v / 1e9).toFixed(2).replace(/\.?0+$/, '') + 'B';
    if (v >= 1e6)  return sign + (v / 1e6).toFixed(2).replace(/\.?0+$/, '') + 'M';
    return sign + (v / 1e3).toFixed(1).replace(/\.0$/, '') + 'K';
  }
  const exp3 = Math.floor(Math.log10(v) / 3);
  const idx = Math.max(0, exp3 - 5); // 0 -> AA (1e15), 1 -> AB (1e18), ...
  const c1 = String.fromCharCode(65 + (Math.floor(idx / 26) % 26));
  const c2 = String.fromCharCode(65 + (idx % 26));
  const scaled = v / Math.pow(10, exp3 * 3);
  return sign + scaled.toFixed(2).replace(/\.?0+$/, '') + c1 + c2;
}
