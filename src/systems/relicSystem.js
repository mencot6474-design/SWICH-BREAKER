// Relic Vault catalog, upgrades, equips, and Tag-Switch Resonance triggers.
'use strict';

/* ===================== RELIC VAULT & AUTO TAG-SWITCH RESONANCE ===================== */
const MAX_EQUIPPED_RELICS = 3;
const RELIC_CATALOG = [
  {
    id: 'ember_hourglass',
    name: 'CRIMSON HOURGLASS',
    tier: 'UR',
    color: '#ff5277',
    icon: 'relic_crimson_hourglass.png',
    unlockCost: 60,
    stepCost: 35,
    maxLv: Infinity,
    statType: 'atkPct',
    baseVal: 0.14,
    perLv: 0.08,
    resName: 'CHRONO SURGE',
    resDesc: 'Tag-Switch: 4.2× ATK AoE + -1.2s Skill CD'
  },
  {
    id: 'foxfire_lantern',
    name: 'NINE-TAIL LANTERN',
    tier: 'UR+',
    color: '#45d4ff',
    icon: 'relic_ninetail_lantern.png',
    unlockCost: 80,
    stepCost: 40,
    maxLv: Infinity,
    statType: 'critDmg',
    baseVal: 0.25,
    perLv: 0.14,
    resName: 'SPIRIT RAIN',
    resDesc: 'Tag-Switch: 4× Homing Crit Foxfire Strikes'
  },
  {
    id: 'sovereign_chalice',
    name: 'GILDED CHALICE',
    tier: 'SSR',
    color: '#ffd95a',
    icon: 'relic_gilded_chalice.png',
    unlockCost: 50,
    stepCost: 30,
    maxLv: Infinity,
    statType: 'goldPct',
    baseVal: 0.20,
    perLv: 0.12,
    resName: 'AETHER BOUNTY',
    resDesc: 'Tag-Switch: Instant Gold Burst + 20% Shield'
  },
  {
    id: 'abyssal_crown',
    name: "MALAKOR'S CROWN",
    tier: 'LR',
    color: '#4dffb8',
    icon: 'relic_malakor_crown.png',
    unlockCost: 110,
    stepCost: 50,
    maxLv: Infinity,
    statType: 'bossDmg',
    baseVal: 0.22,
    perLv: 0.12,
    resName: 'TITAN BREAKER',
    resDesc: 'Tag-Switch: 5.5× ATK Slash (+65% vs Boss/Titan)'
  },
  {
    id: 'void_pendulum',
    name: 'NAMELESS PENDULUM',
    tier: 'LR+',
    color: '#ffaa44',
    icon: 'relic_nameless_pendulum.png',
    unlockCost: 140,
    stepCost: 60,
    maxLv: Infinity,
    statType: 'haste',
    baseVal: 0.06,
    perLv: 0.025,
    resName: 'VOID RIFT',
    resDesc: 'Tag-Switch: 5.0× ATK Rift Blast + 4s Overdrive'
  },
  {
    id: 'genesis_sigil',
    name: 'AETHER GENESIS SIGIL',
    tier: 'GOD',
    color: '#e879f9',
    icon: 'relic_aether_sigil.png',
    unlockCost: 180,
    stepCost: 75,
    maxLv: Infinity,
    statType: 'allPower',
    baseVal: 0.18,
    perLv: 0.11,
    resName: 'GENESIS CONVERGENCE',
    resDesc: 'Tag-Switch: 7.5× ATK Judgment Bolt + 35% Shield'
  }
];

function getRelicLv(id) {
  if (!state.relics || typeof state.relics !== 'object') state.relics = {};
  return Math.max(0, Math.floor(state.relics[id] || 0));
}

function getRelicUpgradeCost(def, lv) {
  if (lv <= 0) return def.unlockCost;
  return Math.round(def.unlockCost + lv * def.stepCost);
}

function getRelicBonuses() {
  const out = { atkPct: 0, bossDmg: 0, critDmg: 0, goldPct: 0, haste: 0 };
  const eqSet = new Set(Array.isArray(state.equippedRelics) ? state.equippedRelics : []);
  for (let i = 0; i < RELIC_CATALOG.length; i++) {
    const r = RELIC_CATALOG[i];
    const lv = getRelicLv(r.id);
    if (lv <= 0) continue;
    const amp = eqSet.has(r.id) ? 1.35 : 1.0;
    const val = (r.baseVal + (lv - 1) * r.perLv) * amp;
    if (r.statType === 'atkPct') out.atkPct += val;
    else if (r.statType === 'bossDmg') out.bossDmg += val;
    else if (r.statType === 'critDmg') out.critDmg += val;
    else if (r.statType === 'goldPct') out.goldPct += val;
    else if (r.statType === 'haste') out.haste += val;
    else if (r.statType === 'allPower') {
      out.atkPct += val;
      out.bossDmg += val * 1.25;
    }
  }
  return out;
}

function upgradeOrUnlockRelic(relicId) {
  const def = RELIC_CATALOG.find(r => r.id === relicId);
  if (!def) return false;
  const curLv = getRelicLv(relicId);
  if (Number.isFinite(def.maxLv) && curLv >= def.maxLv) {
    showToast(`${def.name} is already MAX LV.${def.maxLv}!`);
    return false;
  }
  const cost = getRelicUpgradeCost(def, curLv);
  if ((state.relicShards || 0) < cost) {
    showToast(`Not enough Relic Shards (${cost} required)! Farm Boss / Titan Raid.`);
    return false;
  }
  state.relicShards -= cost;
  state.relics[relicId] = curLv + 1;
  if (!Array.isArray(state.equippedRelics)) state.equippedRelics = [];
  if (curLv === 0 && state.equippedRelics.length < MAX_EQUIPPED_RELICS && !state.equippedRelics.includes(relicId)) {
    state.equippedRelics.push(relicId);
  }
  invalidateStatsCache();
  playSfx(curLv === 0 ? 'burst' : 'coin');
  saveGameState();
  syncHud();
  showToast(curLv === 0 ? `RELIC UNLOCKED: ${def.name}!` : `${def.name} upgraded to LV.${curLv + 1}!`);
  return true;
}

function toggleEquipRelic(relicId) {
  if (getRelicLv(relicId) <= 0) return false;
  if (!Array.isArray(state.equippedRelics)) state.equippedRelics = [];
  const idx = state.equippedRelics.indexOf(relicId);
  if (idx >= 0) {
    state.equippedRelics.splice(idx, 1);
  } else {
    if (state.equippedRelics.length >= MAX_EQUIPPED_RELICS) {
      showToast(`Maximum ${MAX_EQUIPPED_RELICS} active Relics! Unequip one first.`);
      return false;
    }
    state.equippedRelics.push(relicId);
  }
  invalidateStatsCache();
  playSfx('coin');
  saveGameState();
  syncHud();
  return true;
}

const HERO_VFX_PROFILES = {
  zack:       { aura: 'zackRing',      slash: 'zackSlash',     pillar: 'zackPillar',     nova: 'zackNova',        color: '#b975ff' },
  kronos:     { aura: 'kronosRewind',  slash: 'kronosSlash',   pillar: 'kronosChains',   nova: 'kronosHourglass', novaIsPillar: true, color: '#ff385c' },
  kael:       { aura: 'kaelCarapace',  slash: 'kaelCleave',    pillar: 'kaelSpikes',     nova: 'kaelBreath',      color: '#a89cff' },
  tamamo:     { aura: 'tamamoFoxfire', slash: 'tamamoArrow',   pillar: 'tamamoTorii',    nova: 'tamamoRain',      color: '#ff4d88' },
  yomi:       { aura: 'yomiShroud',    slash: 'yomiSlash',     pillar: 'yomiVortex',     nova: 'yomiDragon',      color: '#8ad8ff' },
  utsuro:     { aura: 'utsuroAura',    slash: 'utsuroSlash',   pillar: 'utsuroThunder',  nova: 'utsuroRift',      color: '#c084fc' },
  seraphina:  { aura: 'seraphAura',    slash: 'seraphSlash',   pillar: 'seraphPillar',   nova: 'seraphBeam',      novaIsPillar: true, additive: true, color: '#ffd95a' },
  astralis:   { aura: 'astralisAura',  slash: 'astralisSlash', pillar: 'astralisPillar', nova: 'astralisBeam',    novaIsPillar: true, additive: true, color: '#60a5fa' },
  ignis:      { aura: 'ignisAura',     slash: 'ignisSlash',    pillar: 'ignisPillar',    nova: 'ignisNova',       novaIsPillar: true, additive: true, color: '#fb923c' },
  omega_zero: { aura: 'omegaAura',     slash: 'omegaSlash',    pillar: 'omegaPillar',    nova: 'omegaNova',       color: '#e879f9' },
  wuji:       { aura: 'wujiAura',      slash: 'wujiSlash',     pillar: 'wujiPillar',     nova: 'wujiNova',        color: '#e2e8f0' },
  raijin:     { aura: 'raijinAura',    slash: 'raijinSlash',   pillar: 'raijinPillar',   nova: 'raijinNova',      color: '#f1f5f9' },
  lyra:       { aura: 'lyraAura',      slash: 'lyraSlash',     pillar: 'lyraPillar',     nova: 'lyraNova',        color: '#a5b4fc' },
  scarlet:    { aura: 'scarletAura',   slash: 'scarletSlash',  pillar: 'scarletPillar',  nova: 'scarletNova',     color: '#ef4444' },
  shura:      { aura: 'shuraAura',     slash: 'shuraSlash',    pillar: 'shuraPillar',    nova: 'shuraNova',       color: '#a855f7' },
  vesper:     { aura: 'vesperAura',    slash: 'vesperSlash',   pillar: 'vesperPillar',   nova: 'vesperNova',      color: '#fb7185' },
  kross:      { aura: 'krossAura',     slash: 'krossSlash',    pillar: 'krossPillar',    nova: 'krossNova',       color: '#ff5277' },
  arsene:     { aura: 'arseneAura',    slash: 'arseneSlash',   pillar: 'arsenePillar',   nova: 'arseneNova',      color: '#34d399' },
  fenris:     { aura: 'fenrisAura',    slash: 'fenrisSlash',   pillar: 'fenrisPillar',   nova: 'fenrisNova',      color: '#38f2c8' },
  noel:       { aura: 'noelAura',      slash: 'noelSlash',     pillar: 'noelPillar',     nova: 'noelNova',        color: '#c084fc' },
  claire:     { aura: 'claireAura',    slash: 'claireSlash',   pillar: 'clairePillar',   nova: 'claireNova',      color: '#f43f5e' },
  belle:      { aura: 'belleAura',     slash: 'belleSlash',    pillar: 'bellePillar',    nova: 'belleNova',       color: '#ef4444' }
};

function getHeroVfxProfile(hero) {
  const h = hero || (typeof getActiveHero === 'function' ? getActiveHero() : null);
  const base = (h && HERO_VFX_PROFILES[h.id]) || HERO_VFX_PROFILES.zack;
  return {
    aura: base.aura,
    slash: base.slash,
    pillar: base.pillar,
    nova: base.nova,
    novaIsPillar: Boolean(base.novaIsPillar),
    additive: Boolean(base.additive),
    color: (h && h.entryColor) || base.color || '#ffd95a'
  };
}

function getActiveRelicDefs() {
  if (!Array.isArray(state.equippedRelics) || state.equippedRelics.length === 0) return [];
  return state.equippedRelics
    .map(id => RELIC_CATALOG.find(r => r.id === id))
    .filter(r => r && getRelicLv(r.id) > 0);
}

function spawnHeroAmplifiedNova(profile, x, y, scale, dur) {
  const opts = profile.novaIsPillar ? { anchor: 'bottom', popIn: true } : { popIn: true };
  if (profile.additive) opts.additive = true;
  spawnVfx(profile.nova, x, profile.novaIsPillar ? (y + 16) : (y - 24), scale, dur, opts);
}

function triggerRelicTagResonance(hero) {
  const activeDefs = getActiveRelicDefs();
  if (activeDefs.length === 0) return;

  const stats = getStats();
  const primary = activeDefs[activeDefs.length - 1];
  const hasGod = activeDefs.some(r => r.tier === 'GOD');
  const p = getHeroVfxProfile(hero);
  const heroCol = p.color;
  const ampMult = 1.32 + activeDefs.length * 0.14 + (hasGod ? 0.10 : 0);
  const addOpt = p.additive ? { additive: true } : {};

  showRelicResonanceBanner(activeDefs);
  relicTrailColor = heroCol;
  relicTrailTimer = 0.56;
  relicTrailCd = 0;
  spawnRelicHeroGhost(heroCol);
  spawnVfx(p.aura, zack.x, zack.y + 4, Math.min(2.35, 1.35 * ampMult), 0.58, Object.assign({ grounded: true, squishY: 0.48, followZack: true }, addOpt));

  scheduleAction(0.14, () => {
    triggerHitstop(hasGod ? 0.095 : 0.068, true);
    screenShake = Math.max(screenShake, Math.min(30, 19 + activeDefs.length * 4));
    relicFlash.alpha = hasGod ? 0.46 : 0.34;
    relicFlash.color = heroCol;
    playResonanceSfx(activeDefs.length, hasGod);
    spawnImpactDustRing(zack.x, zack.y + 4, 12, 42, 92, 1.36);
    spawnPopup(zack.x, zack.y - 126, activeDefs.length > 1 ? `RESONANCE ×${activeDefs.length} BURST!` : `${primary.resName}!`, heroCol, 18);

    // Unified colossal switched-hero centerpiece burst (replaces generic relic VFX animations)
    const rawCenter = typeof findDensestTarget === 'function' ? findDensestTarget(205) : { x: zack.x + zack.dir * 105, y: zack.y };
    const centerPt = clampVfxPos(rawCenter.x, rawCenter.y, 45, 22, 12);
    spawnVfx(p.aura, centerPt.x, centerPt.y + 6, Math.min(2.55, 1.48 * ampMult), 0.78, Object.assign({ grounded: true, squishY: 0.48 }, addOpt));
    spawnHeroAmplifiedNova(p, centerPt.x, centerPt.y, Math.min(2.45, 1.42 * ampMult), 0.90);
    [-96, 96].forEach((ox, idx) => {
      scheduleAction(0.06 * (idx + 1), () => {
        const fl = clampVfxPos(centerPt.x + ox, centerPt.y + (idx === 0 ? -18 : 18), 38, 18, 10);
        spawnVfx(p.pillar, fl.x, fl.y + 18, Math.min(2.05, 1.18 * ampMult), 0.66, Object.assign({ anchor: 'bottom', popIn: true }, addOpt));
      });
    });

    const aimTarget = (typeof findNearestEnemy === 'function' && (findNearestEnemy(zack.x, zack.y, 265) || findNearestEnemy())) || null;
    const slashAng = aimTarget ? Math.atan2(aimTarget.y - zack.y, aimTarget.x - zack.x) : (zack.dir >= 0 ? 0 : Math.PI);

    activeDefs.forEach(r => {
      const lv = getRelicLv(r.id);
      const lvMult = 1 + (lv - 1) * 0.12;
      if (r.id === 'ember_hourglass') {
        spawnVfx(p.slash, zack.x + Math.cos(slashAng) * 84, zack.y - 24 + Math.sin(slashAng) * 44, Math.min(2.20, 1.32 * ampMult), 0.54, Object.assign({
          rot: slashAng, vx: Math.cos(slashAng) * 340, vy: Math.sin(slashAng) * 180, drag: 0.91, trailCount: 2
        }, addOpt));
        (hero.skills || []).forEach(sk => { sk.timer = Math.max(0, (sk.timer || 0) - 1.2); });
        enemies.slice().forEach(e => {
          if (Math.hypot(e.x - zack.x, e.y - zack.y) < 290) {
            dealDamage(e, stats.atk * 4.2 * lvMult, 140 * zack.dir, 0, true);
          }
        });
      } else if (r.id === 'foxfire_lantern') {
        const lanternTargets = (typeof getEnemiesInRange === 'function' ? getEnemiesInRange(290) : enemies.slice()).slice(0, 4);
        lanternTargets.forEach((e, i) => {
          scheduleAction(0.06 * i, () => {
            if (!e || e.hp <= 0 || e._dead || !isEnemyInCombatZone(e)) return;
            const pt = clampVfxPos(e.x, e.y, 24, 14, 8);
            spawnVfx(p.pillar, pt.x, pt.y + 16, Math.min(1.85, 1.08 * ampMult), 0.58, Object.assign({ anchor: 'bottom', popIn: true }, addOpt));
            dealDamage(e, stats.atk * 3.6 * lvMult, 0, -40, true);
          });
        });
      } else if (r.id === 'sovereign_chalice') {
        const gGain = Math.round(450 * getGoldCurveMult(state.stage) * lv);
        if (typeof SupabaseOnline !== 'undefined' && SupabaseOnline.isOnlineReady()) {
          SupabaseOnline.claimRewardVerified('relic_convert', '', { stage: state.stage });
        } else {
          state.gold += gGain;
        }
        const chaliceShield = Math.round(stats.maxHp * 0.20);
        if (chaliceShield >= zack.shieldHp) {
          zack.shieldHp = chaliceShield;
          zack.shieldKind = 'relic';
        }
        zack.shieldTimer = Math.max(zack.shieldTimer, 5.0);
        spawnVfx(p.aura, zack.x, zack.y + 4, Math.min(2.45, 1.42 * ampMult), 0.64, Object.assign({ grounded: true, squishY: 0.48, followZack: true }, addOpt));
        spawnPopup(zack.x, zack.y - 148, `+${fmtNum(gGain)}G RELIC BOUNTY!`, heroCol, 15);
      } else if (r.id === 'abyssal_crown') {
        const crownPt = clampVfxPos(zack.x + zack.dir * 108, zack.y, 38, 18, 10);
        spawnVfx(p.slash, zack.x + Math.cos(slashAng) * 86, zack.y - 26 + Math.sin(slashAng) * 44, Math.min(2.30, 1.38 * ampMult), 0.56, Object.assign({
          rot: slashAng, vx: Math.cos(slashAng) * 380, vy: Math.sin(slashAng) * 195, drag: 0.91, trailCount: 2
        }, addOpt));
        spawnVfx(p.pillar, crownPt.x, crownPt.y + 18, Math.min(2.10, 1.24 * ampMult), 0.64, Object.assign({ anchor: 'bottom', popIn: true }, addOpt));
        enemies.slice().forEach(e => {
          const bMult = (e.isBoss || e.isTitanHand || e.isTitanCore) ? 1.65 : 1.0;
          dealDamage(e, stats.atk * 5.5 * lvMult * bMult, 195 * zack.dir, 0, true);
        });
      } else if (r.id === 'void_pendulum') {
        state.overdriveTimer = Math.max(state.overdriveTimer || 0, 4.0);
        scheduleAction(0.10, () => {
          spawnVfx(p.aura, zack.x, zack.y + 6, Math.min(2.55, 1.50 * ampMult), 0.72, Object.assign({ grounded: true, squishY: 0.48, followZack: true }, addOpt));
        });
        enemies.slice().forEach(e => {
          if (Math.hypot(e.x - zack.x, e.y - zack.y) < 290) {
            dealDamage(e, stats.atk * 5.0 * lvMult, 0, 0, true);
          }
        });
      } else if (r.id === 'genesis_sigil') {
        const genPt = clampVfxPos(zack.x + zack.dir * 118, zack.y, 42, 18, 10);
        const genShield = Math.round(stats.maxHp * 0.35);
        if (genShield >= zack.shieldHp) {
          zack.shieldHp = genShield;
          zack.shieldKind = 'relic';
        }
        zack.shieldTimer = Math.max(zack.shieldTimer, 6.0);
        spawnHeroAmplifiedNova(p, genPt.x, genPt.y, Math.min(2.60, 1.52 * ampMult), 0.94);
        enemies.slice().forEach(e => {
          dealDamage(e, stats.atk * 7.5 * lvMult, 225 * zack.dir, -55, true);
        });
      }
    });
  });
}
