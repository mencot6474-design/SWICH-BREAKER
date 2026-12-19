// Owned gear bonuses, data-driven hero state/passives/unlocks, party slots, squad bonuses, and stats cache.
'use strict';

function getOwnedGearBonus() {
  let atkPct = 0, hpPct = 0, crit = 0;
  state.gears.forEach(g => {
    if (g.count > 0) {
      const mult = 1 + Math.min(20, g.count - 1) * 0.15;
      atkPct += (g.ownedAtkPct || 0) * mult;
      hpPct += (g.ownedHpPct || 0) * mult;
      crit += (g.ownedCrit || 0);
    }
  });
  return { atkPct, hpPct, crit };
}

function resolveHeroAndIndex(idxOrId) {
  if (typeof HERO_ROSTER === 'undefined' || !Array.isArray(HERO_ROSTER)) {
    return { hero: null, idx: -1 };
  }
  if (typeof idxOrId === 'number') {
    const hero = HERO_ROSTER[idxOrId] || null;
    return { hero, idx: hero ? idxOrId : -1 };
  }
  if (typeof idxOrId === 'string') {
    const idx = HERO_ROSTER.findIndex(h => h.id === idxOrId);
    return { hero: idx >= 0 ? HERO_ROSTER[idx] : null, idx };
  }
  if (idxOrId && typeof idxOrId === 'object' && idxOrId.id) {
    const idx = HERO_ROSTER.findIndex(h => h.id === idxOrId.id);
    return { hero: idx >= 0 ? HERO_ROSTER[idx] : idxOrId, idx };
  }
  return { hero: null, idx: -1 };
}

function getHeroById(id) {
  return resolveHeroAndIndex(id).hero;
}

function getHeroIndexById(id) {
  return resolveHeroAndIndex(id).idx;
}

function _readLegacyUnlockFlag(hero) {
  if (!hero) return false;
  if (hero.id === 'tamamo') return Boolean(state.tamamo && state.tamamo.unlocked);
  if (hero.id === 'yomi') return Boolean(state.yomi && state.yomi.unlocked);
  if (hero.id === 'utsuro') return Boolean(state.utsuro && state.utsuro.unlocked);
  if (state.limitedHeroes && Object.prototype.hasOwnProperty.call(state.limitedHeroes, hero.id)) {
    return Boolean(state.limitedHeroes[hero.id]);
  }
  return false;
}

function _writeLegacyUnlockFlag(hero, unlocked) {
  if (!hero) return;
  const val = Boolean(unlocked);
  if (hero.id === 'tamamo' && state.tamamo) state.tamamo.unlocked = val;
  else if (hero.id === 'yomi' && state.yomi) state.yomi.unlocked = val;
  else if (hero.id === 'utsuro' && state.utsuro) state.utsuro.unlocked = val;
  else if (state.limitedHeroes && Object.prototype.hasOwnProperty.call(state.limitedHeroes, hero.id)) {
    state.limitedHeroes[hero.id] = val;
  }
}

function ensureHeroRecord(idxOrId) {
  const { hero, idx } = resolveHeroAndIndex(idxOrId);
  if (!hero) return { unlocked: false, lv: 1, stars: 1, shards: 0, dupes: 0 };
  if (!state.heroes || typeof state.heroes !== 'object') state.heroes = {};
  let rec = state.heroes[hero.id];
  const legacyProg = (idx >= 0 && Array.isArray(state.heroProg) && state.heroProg[idx]) ? state.heroProg[idx] : null;
  if (!rec) {
    rec = {
      unlocked: _readLegacyUnlockFlag(hero),
      lv: Math.max(1, Math.floor((legacyProg && legacyProg.lv) || 1)),
      stars: Math.max(1, Math.min(5, Math.floor((legacyProg && legacyProg.stars) || 1))),
      shards: 0,
      dupes: Math.max(0, Math.floor((legacyProg && legacyProg.dupes) || 0))
    };
    state.heroes[hero.id] = rec;
  } else {
    // Keep live mirror synced if legacy fields were mutated directly (e.g. event7d or QA scripts)
    if (_readLegacyUnlockFlag(hero) && !rec.unlocked) rec.unlocked = true;
    if (typeof rec.dupes !== 'number' || !Number.isFinite(rec.dupes)) rec.dupes = 0;
    if (legacyProg && legacyProg !== rec) {
      rec.lv = Math.max(rec.lv, Math.floor(legacyProg.lv || 1));
      rec.stars = Math.max(rec.stars, Math.min(5, Math.floor(legacyProg.stars || 1)));
      rec.dupes = Math.max(rec.dupes, Math.floor(legacyProg.dupes || 0));
    }
  }
  if (idx >= 0 && Array.isArray(state.heroProg)) {
    // Share object reference so legacy heroProg[idx].lv / .stars / .dupes mutations stay canonical in state.heroes[id]
    state.heroProg[idx] = rec;
  }
  return rec;
}

function ensureAllHeroRecords() {
  if (typeof HERO_ROSTER === 'undefined' || !Array.isArray(HERO_ROSTER)) return;
  if (!state.heroes || typeof state.heroes !== 'object') state.heroes = {};
  for (let i = 0; i < HERO_ROSTER.length; i++) {
    ensureHeroRecord(i);
  }
}

function hydrateHeroStateMap(savedHeroesMap) {
  if (typeof HERO_ROSTER === 'undefined' || !Array.isArray(HERO_ROSTER)) return;
  const fresh = {};
  HERO_ROSTER.forEach((hero, i) => {
    const fromV4 = savedHeroesMap && savedHeroesMap[hero.id] && typeof savedHeroesMap[hero.id] === 'object'
      ? savedHeroesMap[hero.id]
      : null;
    const fromV3 = (Array.isArray(state.heroProg) && state.heroProg[i]) ? state.heroProg[i] : null;
    const legacyUnl = _readLegacyUnlockFlag(hero);
    const unlocked = fromV4 ? Boolean(fromV4.unlocked || legacyUnl) : legacyUnl;
    const lv = Math.max(1, Math.floor((fromV4 ? fromV4.lv : (fromV3 && fromV3.lv)) || 1));
    const stars = Math.max(1, Math.min(5, Math.floor((fromV4 ? fromV4.stars : (fromV3 && fromV3.stars)) || 1)));
    const shards = Math.max(0, Math.floor((fromV4 && fromV4.shards) || 0));
    const dupes = Math.max(0, Math.floor((fromV4 && typeof fromV4.dupes === 'number' ? fromV4.dupes : (fromV3 && fromV3.dupes)) || 0));
    const rec = { unlocked, lv, stars, shards, dupes };
    fresh[hero.id] = rec;
    state.heroProg[i] = rec;
    if (unlocked) _writeLegacyUnlockFlag(hero, true);
  });
  state.heroes = fresh;
}

function unlockHero(idxOrId) {
  const { hero } = resolveHeroAndIndex(idxOrId);
  if (!hero) return false;
  const rec = ensureHeroRecord(hero);
  rec.unlocked = true;
  _writeLegacyUnlockFlag(hero, true);
  invalidateStatsCache();
  return true;
}

function isHeroUnlocked(idxOrId) {
  const { hero } = resolveHeroAndIndex(idxOrId);
  if (!hero) return false;
  const u = hero.unlock || { type: 'starter' };
  if (u.type === 'starter') return true;
  const rec = ensureHeroRecord(hero);
  if (rec.unlocked) return true;
  if (u.type === 'stage') return (state.stage || 1) >= (u.stageReq || 1);
  return _readLegacyUnlockFlag(hero);
}

function heroLvCost(lv) {
  return Math.round(1200 * Math.pow(1.26, lv - 1));
}
// Progressive Idle RPG dupe star-up curve: ★1->★2 (1), ★2->★3 (2), ★3->★4 (3), ★4->★5 (5) = 11 total dupes (0 Diamond)
function heroAwakenDupeReq(stars) {
  return [0, 1, 2, 3, 5, 0][stars] || 0;
}
function heroAwakenCost(stars) {
  return heroAwakenDupeReq(stars);
}
function canHeroStarUp(idxOrId) {
  if (!isHeroUnlocked(idxOrId)) return false;
  const rec = ensureHeroRecord(idxOrId);
  if (!rec || rec.stars >= 5) return false;
  const req = heroAwakenDupeReq(rec.stars);
  return req > 0 && (rec.dupes || 0) >= req;
}
function renderStarsStr(stars) {
  return '★'.repeat(stars) + '☆'.repeat(Math.max(0, 5 - stars));
}

const MAX_PARTY_SLOTS = 3;
function sanitizePartySlots() {
  const cap = getMaxUnlockedPartySlots();
  const raw = Array.isArray(state.partySlots) ? state.partySlots : [0];
  const clean = [];
  raw.forEach(idx => {
    if (typeof idx === 'number' && idx >= 0 && idx < HERO_ROSTER.length && isHeroUnlocked(idx) && !clean.includes(idx) && clean.length < cap) {
      clean.push(idx);
    }
  });
  for (let i = 0; i < HERO_ROSTER.length && clean.length < cap; i++) {
    if (isHeroUnlocked(i) && !clean.includes(i)) clean.push(i);
  }
  if (clean.length === 0) clean.push(0);
  state.partySlots = clean;
  if (typeof activeHeroIdx === 'number' && !state.partySlots.includes(activeHeroIdx)) {
    activeHeroIdx = state.partySlots[0];
  }
}

function getPartySlotOf(heroIdx) {
  sanitizePartySlots();
  return state.partySlots.indexOf(heroIdx);
}

function equipHeroToSlot(slotIdx, heroIdx) {
  sanitizePartySlots();
  if (slotIdx < 0 || slotIdx >= getMaxUnlockedPartySlots()) return false;
  if (!isHeroUnlocked(heroIdx)) { showToast('This Hero is still locked!'); return false; }
  const prevHero = state.partySlots[slotIdx];
  const existingSlot = state.partySlots.indexOf(heroIdx);
  if (existingSlot === slotIdx) {
    state.selectedPartySlot = -1;
    return true;
  }
  if (existingSlot !== -1) {
    // Swap positions between two active slots
    state.partySlots[existingSlot] = prevHero;
    state.partySlots[slotIdx] = heroIdx;
  } else {
    state.partySlots[slotIdx] = heroIdx;
    // If active hero got benched, smoothly switch to the newly slotted hero
    if (activeHeroIdx === prevHero) {
      activeHeroIdx = heroIdx;
      switchHeroTo(heroIdx, false);
    }
  }
  if (typeof ensureHeroSprites === 'function') ensureHeroSprites(heroIdx);
  state.selectedPartySlot = -1;
  rebuildSquadStrip();
  syncHud();
  saveGameState();
  const h = HERO_ROSTER[heroIdx];
  showToast(`${h.name} deployed to SLOT ${slotIdx + 1}! (Squad passives updated)`);
  return true;
}

const HERO_TIER_STAT_MULT = {
  ssr:   1.0,
  ur:    2.5,
  'ur+': 5.0,
  lr:    7.5,
  'lr+': 10.0,
  god:   15.0,
  xmas:  20.0
};

function getHeroTierStatMult(tier) {
  const k = String(tier || 'ssr').toLowerCase().trim().replace('_plus', '+');
  return HERO_TIER_STAT_MULT[k] || 1.0;
}

function getHeroStatProfile(idxOrId) {
  const { hero, idx } = resolveHeroAndIndex(idxOrId);
  if (!hero) return { atkPct: 0, hpPct: 0, crit: 0, spd: 0, cdr: 0, lifesteal: 0, tierMult: 1.0, multLabel: 'SSR 1×' };
  const rec = ensureHeroRecord(idx);
  const bAct = (hero.bonuses && hero.bonuses.active) || {};
  let atkPct = (rec.lv - 1) * 0.06 + (rec.stars - 1) * 0.08 + (bAct.atkPct || 0);
  let hpPct  = (rec.lv - 1) * 0.05 + (rec.stars - 1) * 0.08 + (bAct.hpPct || 0);
  let crit   = bAct.crit || 0;
  let spd    = bAct.spd || 0;
  let cdr    = bAct.cdr || 0;
  let lifesteal = bAct.lifesteal || 0;

  (hero.passives || []).forEach(pv => {
    if (rec.stars < (pv.starReq || 1) || !pv.active) return;
    atkPct += pv.active.atkPct || 0;
    hpPct += pv.active.hpPct || 0;
    crit += pv.active.crit || 0;
    spd += pv.active.spd || 0;
    cdr += pv.active.cdr || 0;
    lifesteal += pv.active.lifesteal || 0;
  });

  const tierMult = getHeroTierStatMult(hero.tier);
  const tierMultTxt = Number.isInteger(tierMult) ? String(tierMult) : tierMult.toFixed(1);
  const tierTag = (hero.tier || 'ssr').toUpperCase();
  return {
    atkPct,
    hpPct,
    crit,
    spd,
    cdr,
    lifesteal,
    tierMult,
    baseCrit: bAct.crit || 0,
    baseSpd: bAct.spd || 0,
    multLabel: `${tierTag} ${tierMultTxt}×`
  };
}

function getHeroSquadBonuses() {
  sanitizePartySlots();
  let gAtkPct = 0, gHpPct = 0, gCrit = 0, gCritDmg = 0, gHaste = 0;

  state.partySlots.forEach((idx) => {
    const hero = HERO_ROSTER[idx];
    if (!hero || !isHeroUnlocked(idx)) return;
    const hp = ensureHeroRecord(idx);
    gAtkPct += (hp.lv - 1) * 0.02 + (hp.stars - 1) * 0.12;
    gHpPct  += (hp.lv - 1) * 0.02 + (hp.stars - 1) * 0.10;
    const bSq = (hero.bonuses && hero.bonuses.squad) || {};
    gAtkPct  += bSq.atkPct || 0;
    gHpPct   += bSq.hpPct || 0;
    gCrit    += bSq.crit || 0;
    gCritDmg += bSq.critDmg || 0;
    gHaste   += bSq.haste || 0;

    (hero.passives || []).forEach(pv => {
      if (hp.stars < (pv.starReq || 1) || !pv.squad) return;
      gAtkPct  += pv.squad.atkPct || 0;
      gHpPct   += pv.squad.hpPct || 0;
      gCrit    += pv.squad.crit || 0;
      gCritDmg += pv.squad.critDmg || 0;
      gHaste   += pv.squad.haste || 0;
    });
  });

  const act = getHeroStatProfile(activeHeroIdx);
  return {
    gAtkPct,
    gHpPct,
    gCrit,
    gCritDmg,
    gHaste,
    activeAtkPct: act.atkPct,
    activeHpPct: act.hpPct,
    activeTierMult: act.tierMult || 1.0,
    activeCritBonus: act.crit,
    activeSpdBonus: act.spd,
    activeCdrBonus: act.cdr,
    activeLifesteal: act.lifesteal
  };
}

const CODEX_TIER_BASE = {
  common: 0.015,
  rare: 0.025,
  epic: 0.04,
  ssr: 0.06,
  ur: 0.10,
  'ur+': 0.14,
  lr: 0.20,
  'lr+': 0.28,
  god: 0.40,
  xmas: 0.60
};

function getHeroCodexBonuses() {
  const out = {
    unlockedCount: 0,
    totalCount: typeof HERO_ROSTER !== 'undefined' ? HERO_ROSTER.length : 0,
    atkPct: 0,
    hpPct: 0,
    critDmg: 0,
    bossDmg: 0,
    goldPct: 0,
    haste: 0,
    factionCounts: {}
  };
  if (typeof HERO_ROSTER === 'undefined' || !Array.isArray(HERO_ROSTER)) return out;

  for (let i = 0; i < HERO_ROSTER.length; i++) {
    const h = HERO_ROSTER[i];
    if (!h || !isHeroUnlocked(i)) continue;
    out.unlockedCount++;
    const rec = ensureHeroRecord(i);
    const tierBase = CODEX_TIER_BASE[h.tier] || 0.05;
    const starScale = 1 + (Math.max(1, rec.stars || 1) - 1) * 0.25;
    out.atkPct += tierBase * starScale;
    out.hpPct += tierBase * 0.85 * starScale;
    if (h.faction) {
      out.factionCounts[h.faction] = (out.factionCounts[h.faction] || 0) + 1;
    }
  }

  if (typeof HERO_FACTIONS !== 'undefined' && Array.isArray(HERO_FACTIONS)) {
    HERO_FACTIONS.forEach(fac => {
      const owned = out.factionCounts[fac.id] || 0;
      (fac.milestones || []).forEach(ms => {
        if (owned >= ms.count && ms.bonus) {
          out.atkPct += ms.bonus.atkPct || 0;
          out.hpPct += ms.bonus.hpPct || 0;
          out.critDmg += ms.bonus.critDmg || 0;
          out.bossDmg += ms.bonus.bossDmg || 0;
          out.goldPct += ms.bonus.goldPct || 0;
          out.haste += ms.bonus.haste || 0;
        }
      });
    });
  }
  return out;
}

function getActiveSquadSynergy() {
  sanitizePartySlots();
  const out = { name: 'SOLO', desc: 'Deploy 2+ heroes for Synergy', color: '#9aa7c7', atkPct: 0, hpPct: 0, critDmg: 0, bossDmg: 0, haste: 0 };
  if (state.partySlots.length < 2 || typeof HERO_ROSTER === 'undefined') return out;
  const counts = {};
  state.partySlots.forEach(idx => {
    const h = HERO_ROSTER[idx];
    if (h && h.faction) counts[h.faction] = (counts[h.faction] || 0) + 1;
  });
  const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  if (!entries.length) return out;
  const [topFacId, topCnt] = entries[0];
  const facInfo = (typeof HERO_FACTION_MAP !== 'undefined' && HERO_FACTION_MAP[topFacId]) || { short: topFacId.toUpperCase(), color: '#ffd95a' };
  if (topCnt >= 3) {
    return {
      name: `${facInfo.short} TRINITY (3/3)`,
      desc: '+25% ATK · +10% Haste · +20% Crit DMG',
      color: facInfo.color,
      atkPct: 0.25, hpPct: 0, critDmg: 0.20, bossDmg: 0, haste: 0.10
    };
  }
  if (topCnt === 2) {
    return {
      name: `${facInfo.short} RESONANCE (2/3)`,
      desc: '+12% ATK · +12% Crit DMG',
      color: facInfo.color,
      atkPct: 0.12, hpPct: 0, critDmg: 0.12, bossDmg: 0, haste: 0
    };
  }
  if (state.partySlots.length >= 3 && entries.length >= 3) {
    return {
      name: 'PRISM SYNERGY (3 FACTIONS)',
      desc: '+15% ATK · +15% HP · +15% Boss DMG',
      color: '#70e4ff',
      atkPct: 0.15, hpPct: 0.15, critDmg: 0, bossDmg: 0.15, haste: 0
    };
  }
  return out;
}

let _statsCache = null;
let _statsCacheKey = '';
let _statsCacheAt = 0;
function invalidateStatsCache() { _statsCache = null; _statsCacheAt = 0; }
