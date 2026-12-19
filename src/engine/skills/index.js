// Skill registry, targeting helpers, cast dispatcher, counter burst, and hero tag-switching.
'use strict';

/* ===================== SKILL EXECUTION REGISTRY ===================== */
const HERO_SKILL_HANDLERS = Object.create(null);
const HERO_ENTRY_HANDLERS = Object.create(null);

function registerHeroSkills(skillMap, entryMap) {
  if (skillMap) {
    for (const [id, fn] of Object.entries(skillMap)) {
      HERO_SKILL_HANDLERS[id] = fn;
    }
  }
  if (entryMap) {
    for (const [kind, fn] of Object.entries(entryMap)) {
      HERO_ENTRY_HANDLERS[kind] = fn;
    }
  }
}

function getEnemiesInRange(maxRange = 275, cx = zack.x, cy = zack.y) {
  const out = [];
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (!isEnemyInCombatZone(e)) continue;
    if (Math.hypot(e.x - cx, (e.y - cy) * 1.15) <= maxRange) out.push(e);
  }
  return out;
}

function findDensestTarget(maxRange = 205) {
  const pool = getEnemiesInRange(maxRange, zack.x, zack.y);
  if (pool.length === 0) {
    const near = findNearestEnemy(zack.x, zack.y);
    if (near) {
      const dx = near.x - zack.x, dy = near.y - zack.y;
      const dist = Math.hypot(dx, dy) || 1;
      const step = Math.min(dist, Math.min(maxRange, 160));
      return clampVfxPos(zack.x + (dx / dist) * step, zack.y + (dy / dist) * step, 40, 20, 12);
    }
    return clampVfxPos(zack.x + zack.dir * 95, zack.y, 40, 20, 12);
  }
  let best = pool[0], bestScore = -1;
  for (const e of pool) {
    let score = e.isBoss ? 6 : 1;
    for (const o of pool) {
      if (Math.hypot(e.x - o.x, e.y - o.y) < 125) score++;
    }
    if (score > bestScore) { bestScore = score; best = e; }
  }
  return best;
}

function findNearestEnemy(fromX = zack.x, fromY = zack.y, maxRange = Infinity) {
  let best = null, bestD = Infinity;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (!e || e.hp <= 0) continue;
    if (e.isTitanHand && typeof isXmasHandVulnerable === 'function' && !isXmasHandVulnerable(e)) continue;
    if (maxRange < Infinity && !isEnemyInCombatZone(e)) continue;
    const d = Math.hypot(e.x - fromX, e.y - fromY);
    if (d <= maxRange && d < bestD) { bestD = d; best = e; }
  }
  return best;
}

function castSkill(idx) {
  if (zack.dropTimer > 0) return;
  const skills = getActiveSkills();
  const sk = skills[idx];
  if (!sk || sk.timer > 0) return;
  const stats = getStats();
  sk.timer = sk.cd;

  const slotEl = document.querySelectorAll('.skill-slot')[idx];
  if (slotEl) {
    slotEl.classList.remove('ready-flash');
    void slotEl.offsetWidth;
    slotEl.classList.add('ready-flash');
  }

  const handler = HERO_SKILL_HANDLERS[sk.id];
  if (handler) handler(stats, sk);
  else if (sk.template && typeof executeSkillTemplate === 'function') executeSkillTemplate(sk.template, stats, sk);
}

function triggerSmokeCloakCounterBurst() {
  const stats = getStats();
  const sk = zack.shieldKind;
  if (sk === 'belle') {
    spawnVfx('belleAura', zack.x, zack.y + 4, 1.54, 0.60, { grounded: true, squishY: 0.48 });
    spawnVfx('belleNova', zack.x, zack.y - 20, 1.46, 0.68, { popIn: true });
    screenShake = Math.max(screenShake, 20);
    spawnPopup(zack.x, zack.y - 88, 'SHADOW SHACKLE COUNTER!', '#ef4444', 21);
  } else if (sk === 'claire') {
    spawnVfx('claireAura', zack.x, zack.y + 4, 1.54, 0.60, { grounded: true, squishY: 0.48 });
    spawnVfx('claireNova', zack.x, zack.y - 20, 1.46, 0.68, { popIn: true });
    screenShake = Math.max(screenShake, 20);
    spawnPopup(zack.x, zack.y - 88, 'SERAPH AEGIS COUNTER!', '#f43f5e', 21);
  } else if (sk === 'noel') {
    spawnVfx('noelAura', zack.x, zack.y + 4, 1.54, 0.60, { grounded: true, squishY: 0.48 });
    spawnVfx('noelNova', zack.x, zack.y - 20, 1.46, 0.68, { popIn: true });
    screenShake = Math.max(screenShake, 20);
    spawnPopup(zack.x, zack.y - 88, 'ABSOLUTE ZERO COUNTER!', '#c084fc', 21);
  } else if (sk === 'fenris') {
    spawnVfx('fenrisAura', zack.x, zack.y + 4, 1.54, 0.60, { grounded: true, squishY: 0.48 });
    spawnVfx('fenrisNova', zack.x, zack.y - 20, 1.46, 0.68, { popIn: true });
    screenShake = Math.max(screenShake, 20);
    spawnPopup(zack.x, zack.y - 88, 'AURORA CHAIN COUNTER!', '#38f2c8', 21);
  } else if (sk === 'arsene') {
    spawnVfx('arseneAura', zack.x, zack.y + 4, 1.48, 0.58, { grounded: true, squishY: 0.48 });
    spawnVfx('arseneNova', zack.x, zack.y - 20, 1.40, 0.66, { popIn: true });
    screenShake = Math.max(screenShake, 18);
    spawnPopup(zack.x, zack.y - 86, 'DEDUCTION COUNTER!', '#34d399', 21);
  } else if (sk === 'kross') {
    spawnVfx('krossAura', zack.x, zack.y + 4, 1.46, 0.56, { grounded: true, squishY: 0.48 });
    spawnVfx('krossNova', zack.x, zack.y - 20, 1.38, 0.64, { popIn: true });
    screenShake = Math.max(screenShake, 16);
    spawnPopup(zack.x, zack.y - 84, 'KILLZONE COUNTER!', '#ff5277', 20);
  } else if (sk === 'vesper') {
    spawnVfx('vesperAura', zack.x, zack.y + 4, 1.48, 0.58, { grounded: true, squishY: 0.48 });
    spawnVfx('vesperNova', zack.x, zack.y - 20, 1.40, 0.66, { popIn: true });
    screenShake = Math.max(screenShake, 18);
    spawnPopup(zack.x, zack.y - 86, 'CROWN SHATTER NOVA!', '#fb7185', 21);
  } else if (sk === 'utsuro') {
    spawnVfx('utsuroAura', zack.x, zack.y + 4, 1.48, 0.58, { grounded: true, squishY: 0.48 });
    spawnVfx('utsuroRift', zack.x, zack.y - 20, 1.40, 0.66, { popIn: true });
    screenShake = Math.max(screenShake, 18);
    spawnPopup(zack.x, zack.y - 86, 'HOLLOW VOID NOVA!', '#f5c45e', 21);
  } else if (sk === 'seraphina') {
    spawnVfx('seraphAura', zack.x, zack.y + 4, 1.55, 0.58, { grounded: true, squishY: 0.48 });
    spawnVfx('seraphPillar', zack.x, zack.y + 14, 1.45, 0.64, { anchor: 'bottom', popIn: true });
    screenShake = Math.max(screenShake, 18);
    spawnPopup(zack.x, zack.y - 86, 'CRYSTAL HALO NOVA!', '#c084fc', 21);
  } else if (sk === 'astralis') {
    spawnVfx('astralisAura', zack.x, zack.y + 4, 1.48, 0.58, { grounded: true, squishY: 0.48 });
    spawnVfx('astralisPillar', zack.x, zack.y + 12, 1.18, 0.60, { anchor: 'bottom', popIn: true });
    screenShake = Math.max(screenShake, 18);
    spawnPopup(zack.x, zack.y - 86, 'AEGIS CIRCUIT BURST!', '#ffcc48', 21);
  } else if (sk === 'omega_zero') {
    spawnVfx('omegaAura', zack.x, zack.y + 4, 1.52, 0.60, { grounded: true, squishY: 0.48 });
    spawnVfx('omegaNova', zack.x, zack.y - 20, 1.38, 0.66, { popIn: true });
    screenShake = Math.max(screenShake, 20);
    spawnPopup(zack.x, zack.y - 86, 'SINGULARITY COUNTER!', '#e879f9', 21);
  } else if (sk === 'ignis') {
    spawnVfx('ignisAura', zack.x, zack.y + 4, 1.48, 0.58, { grounded: true, squishY: 0.48 });
    spawnVfx('ignisNova', zack.x, zack.y + 14, 1.36, 0.64, { anchor: 'bottom', popIn: true });
    screenShake = Math.max(screenShake, 18);
    spawnPopup(zack.x, zack.y - 86, 'PYROCLASM COUNTER!', '#ff5c3b', 21);
  } else if (sk === 'wuji') {
    spawnVfx('wujiAura', zack.x, zack.y + 4, 1.52, 0.60, { grounded: true, squishY: 0.48 });
    spawnVfx('wujiNova', zack.x, zack.y - 20, 1.40, 0.66, { popIn: true });
    screenShake = Math.max(screenShake, 20);
    spawnPopup(zack.x, zack.y - 86, 'TAIJI MIRROR COUNTER!', '#e2e8f0', 21);
  } else if (sk === 'raijin') {
    spawnVfx('raijinAura', zack.x, zack.y + 4, 1.52, 0.60, { grounded: true, squishY: 0.48 });
    spawnVfx('raijinNova', zack.x, zack.y - 20, 1.40, 0.66, { popIn: true });
    screenShake = Math.max(screenShake, 20);
    spawnPopup(zack.x, zack.y - 86, 'THUNDER-CROWN COUNTER!', '#f1f5f9', 21);
  } else if (sk === 'lyra') {
    spawnVfx('lyraAura', zack.x, zack.y + 4, 1.48, 0.58, { grounded: true, squishY: 0.48 });
    spawnVfx('lyraNova', zack.x, zack.y - 20, 1.36, 0.64, { popIn: true });
    screenShake = Math.max(screenShake, 18);
    spawnPopup(zack.x, zack.y - 86, 'STARLIGHT COUNTER!', '#a5b4fc', 21);
  } else if (sk === 'scarlet') {
    spawnVfx('scarletAura', zack.x, zack.y + 4, 1.48, 0.58, { grounded: true, squishY: 0.48 });
    spawnVfx('scarletNova', zack.x, zack.y - 20, 1.38, 0.66, { popIn: true });
    screenShake = Math.max(screenShake, 18);
    spawnPopup(zack.x, zack.y - 86, 'BLOOD-ROSE COUNTER!', '#ef4444', 21);
  } else if (sk === 'shura') {
    spawnVfx('shuraAura', zack.x, zack.y + 4, 1.48, 0.58, { grounded: true, squishY: 0.48 });
    spawnVfx('shuraNova', zack.x, zack.y - 20, 1.36, 0.64, { popIn: true });
    screenShake = Math.max(screenShake, 18);
    spawnPopup(zack.x, zack.y - 86, 'SEAL-BREAK NOVA!', '#a855f7', 21);
  } else if (sk === 'kronos') {
    spawnVfx('kronosRewind', zack.x, zack.y + 4, 1.46, 0.56, { grounded: true, squishY: 0.48 });
    spawnVfx('kronosChains', zack.x, zack.y + 14, 1.24, 0.60, { anchor: 'bottom', popIn: true });
    screenShake = Math.max(screenShake, 16);
    spawnPopup(zack.x, zack.y - 84, 'CHRONO COUNTER!', '#ff7b9c', 20);
  } else if (sk === 'relic') {
    const rp = typeof getHeroVfxProfile === 'function' ? getHeroVfxProfile(getActiveHero()) : { aura: 'zackRing', nova: 'zackNova', color: '#ffd95a' };
    const rAdd = rp.additive ? { additive: true } : {};
    spawnVfx(rp.aura, zack.x, zack.y + 4, 1.88, 0.64, Object.assign({ grounded: true, squishY: 0.48 }, rAdd));
    if (typeof spawnHeroAmplifiedNova === 'function') {
      spawnHeroAmplifiedNova(rp, zack.x, zack.y, 1.82, 0.74);
    } else {
      spawnVfx(rp.nova, zack.x, zack.y - 20, 1.82, 0.74, Object.assign({ popIn: true }, rAdd));
    }
    screenShake = Math.max(screenShake, 22);
    spawnPopup(zack.x, zack.y - 88, 'RESONANCE COUNTER!', rp.color || '#ffd95a', 21);
  } else if (sk === 'yomi') {
    spawnVfx('yomiShroud', zack.x, zack.y + 4, 1.48, 0.56, { grounded: true, squishY: 0.48 });
    spawnVfx('yomiDragon', zack.x, zack.y - 20, 1.36, 0.64, { popIn: true });
    screenShake = Math.max(screenShake, 16);
    spawnPopup(zack.x, zack.y - 84, 'ONI INK NOVA!', '#8ad8ff', 20);
  } else if (sk === 'foxfire') {
    spawnVfx('tamamoFoxfire', zack.x, zack.y + 4, 2.15, 0.56, { grounded: true, squishY: 0.48 });
    spawnVfx('tamamoTorii', zack.x, zack.y + 16, 1.55, 0.62, { anchor: 'bottom' });
    screenShake = Math.max(screenShake, 16);
    spawnPopup(zack.x, zack.y - 84, 'FOXFIRE NOVA!', '#ff4d88', 20);
  } else if (sk === 'bone') {
    spawnVfx('kaelCarapace', zack.x, zack.y + 2, 2.25, 0.54, { grounded: false, squishY: 0.82, fixedFrame: 3 });
    spawnVfx('kaelCleave', zack.x, zack.y - 10, 1.95, 0.56, { squishY: 0.86 });
    screenShake = Math.max(screenShake, 16);
    spawnPopup(zack.x, zack.y - 82, 'BLOOD-BONE NOVA!', '#ff4769', 20);
  } else {
    spawnVfx('zackRing', zack.x, zack.y + 4, 1.38, 0.50, { grounded: true, squishY: 0.48 });
    spawnVfx('zackNova', zack.x, zack.y - 16, 1.24, 0.54, { popIn: true });
    spawnPopup(zack.x, zack.y - 74, 'COUNTER BURST!', '#d8c8ff', 17);
  }
  screenShake = Math.max(screenShake, 12);
  playSfx('burst');
  enemies.slice().forEach(e => {
    const d = Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.3);
    if (d < 225) {
      const ang = Math.atan2(e.y - zack.y, e.x - zack.x);
      dealDamage(e, stats.atk * 3.1, Math.cos(ang) * 290, Math.sin(ang) * 180, true);
    }
  });
}

function executeHeroTagInImpact(hero) {
  if (!hero) return;
  const stats = getStats();
  zack.dropHeight = 0;
  zack.landSquash = 0.24;
  zack.state = 'burst';
  zack.frame = 0;
  zack.animTimer = 0;
  zack.burstTimer = 0.80;

  const activeRelicCount = typeof getActiveRelicDefs === 'function' ? getActiveRelicDefs().length : 0;
  triggerHitstop(activeRelicCount > 0 ? 0.068 : 0.055, true);
  screenShake = Math.max(screenShake, 20 + activeRelicCount * 3);
  playSfx('meteor');
  spawnImpactDustRing(zack.x, zack.y + 2, 8 + activeRelicCount * 2, 30 + activeRelicCount * 6, 68 + activeRelicCount * 12, 1.12 + activeRelicCount * 0.14);
  if (typeof bossCraters !== 'undefined') {
    bossCraters.push({ x: zack.x, y: zack.y + 4, w: 132 + activeRelicCount * 24, h: 56 + activeRelicCount * 10, life: 0.95, maxLife: 0.95 });
  }

  const entryHandler = HERO_ENTRY_HANDLERS[hero.entryKind];
  tagVfxScaleBoost = activeRelicCount > 0 ? (1 + activeRelicCount * 0.12) : 1;
  try {
    if (entryHandler) entryHandler(hero, stats);
    else if (hero.entrySpec && typeof executeEntryTemplate === 'function') executeEntryTemplate(hero, stats, hero.entrySpec);
    else if (HERO_ENTRY_HANDLERS.default) HERO_ENTRY_HANDLERS.default(hero, stats);
  } finally {
    tagVfxScaleBoost = 1;
  }

  triggerRelicTagResonance(hero);
  updateNavBadges();
}

function switchHeroTo(targetIdx, triggerEntry = true) {
  if (targetIdx < 0 || targetIdx >= HERO_ROSTER.length) return;
  if (!isHeroUnlocked(targetIdx)) return;
  if (triggerEntry && state.tagBurstCd > 0) return;
  sanitizePartySlots();
  if (!state.partySlots.includes(targetIdx)) {
    const replaceSlot = Math.max(0, state.partySlots.indexOf(activeHeroIdx));
    state.partySlots[replaceSlot] = targetIdx;
  }
  if (activeHeroIdx !== targetIdx) {
    addQuestProgress('switch', 1);
    recordActivity('switches', 1);
    if (state.missions && state.missions[1]) state.missions[1].progress = (state.missions[1].progress || 0) + 1;
  }
  activeHeroIdx = targetIdx;
  const hero = getActiveHero();
  if (typeof ensureHeroSprites === 'function') ensureHeroSprites(hero);
  const stats = getStats();
  if (triggerEntry) {
    zack.iframeTimer = 1.05;
    zack.hp = Math.min(stats.maxHp, zack.hp + Math.round(stats.maxHp * 0.20));
  }

  // Sync Top-Left HUD Portrait, Name & Skill Bar cleanly without touching sibling #hud-lv
  if (typeof syncHudProfileAvatar === 'function') {
    syncHudProfileAvatar();
  } else {
    const portEl = document.getElementById('hud-hero-portrait');
    if (portEl) {
      portEl.src = hero.portrait;
      portEl.style.filter = hero.tintFilter || '';
    }
  }
  const nameEl = document.getElementById('hud-hero-name');
  if (nameEl) nameEl.textContent = hero.shortName || hero.name;
  if (typeof rebuildSkillBar === 'function') rebuildSkillBar();
  if (typeof rebuildSquadStrip === 'function') rebuildSquadStrip();

  if (!triggerEntry) {
    zack.dropTimer = 0;
    zack.dropHeight = 0;
    zack.landSquash = 0;
    zack.pendingTagEntry = null;
    return;
  }

  // Cancel leftover delayed skill VFX from outgoing hero so only the incoming drop & slam play cleanly
  if (Array.isArray(delayedActions)) delayedActions.length = 0;
  showSwitchCutin(hero);
  state.tagBurstCd = state.tagBurstMaxCd;
  state.overdriveTimer = Math.max(state.overdriveTimer || 0, 5.5);

  // Sky-drop slam entry: hero plunges from above the viewport and triggers Tag-In impact on touchdown
  const startH = Math.max(420, zack.y + 140);
  zack.manualTarget = null;
  zack.autoDodgeTarget = null;
  zack.state = 'burst';
  zack.frame = 0;
  zack.animTimer = 0;
  zack.dropDur = 0.28;
  zack.dropTimer = 0.28;
  zack.dropStartH = startH;
  zack.dropHeight = startH;
  zack.landSquash = 0;
  zack.burstTimer = 0.90;
  zack.pendingTagEntry = { hero };
  playSfx('kunai');
  updateNavBadges();
}

function triggerTagBurst() {
  if (state.tagBurstCd > 0) return;
  sanitizePartySlots();
  const party = state.partySlots;
  if (party.length <= 1) {
    showToast('Hero Switch unlocks at CH 1-3 with Kronos (SSR)!');
    return;
  }
  const curPos = party.indexOf(activeHeroIdx);
  const nextIdx = party[(curPos + 1) % party.length];
  switchHeroTo(nextIdx, true);
}
