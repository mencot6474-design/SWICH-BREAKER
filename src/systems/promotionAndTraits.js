// Promotion Trial ranks, Core Traits reroll engine, and stage/dungeon unlock helpers.
'use strict';

/* ===================== PROMOTION TRIAL SYSTEM (RANK 0 RECRUIT -> RANK 10 TRANSCENDENT) ===================== */
const PROMO_ELITE_TARGET = 100;
const PROMO_TRIAL_DURATION = 90.0;
const PROMO_ELITE_HP_PER_CP = 3.0;
const PROMO_ELITE_ATK_PER_CP = 0.015;
const PROMO_BOSS_HP_PER_CP = 35.0;
const PROMO_BOSS_ATK_PER_CP = 0.045;

const PROMOTION_RANKS = [
  { rank: 0,  name: 'RECRUIT',      short: 'REC', color: '#9aa7c7', recCp: 0,     stageHint: 'CH 1-1',  atkMult: 1.00, hpMult: 1.00, goldBonus: 0.00, dia: 0,     traitSlots: 1, bossName: 'NONE' },
  { rank: 1,  name: 'BRONZE',       short: 'BRZ', color: '#cd8c52', recCp: 1e9,   stageHint: 'CH 1-8',  atkMult: 1.25, hpMult: 1.25, goldBonus: 0.15, dia: 400,   traitSlots: 2, bossName: 'IRON VANGUARD' },
  { rank: 2,  name: 'SILVER',       short: 'SLV', color: '#d6e2f5', recCp: 1e11,  stageHint: 'CH 3-5',  atkMult: 1.60, hpMult: 1.55, goldBonus: 0.30, dia: 650,   traitSlots: 2, bossName: 'SILVER BLADE KNIGHT' },
  { rank: 3,  name: 'GOLD',         short: 'GLD', color: '#ffd95a', recCp: 1e12,  stageHint: 'CH 6-5',  atkMult: 2.15, hpMult: 2.00, goldBonus: 0.50, dia: 1000,  traitSlots: 3, bossName: 'GILDED PALADIN' },
  { rank: 4,  name: 'PLATINUM',     short: 'PLT', color: '#70e4ff', recCp: 1e14,  stageHint: 'CH 10-5', atkMult: 3.00, hpMult: 2.70, goldBonus: 0.75, dia: 1500,  traitSlots: 3, bossName: 'ASTRAL WARDEN' },
  { rank: 5,  name: 'DIAMOND',      short: 'DIA', color: '#5df2ff', recCp: 1e15,  stageHint: 'CH 15-5', atkMult: 4.40, hpMult: 3.80, goldBonus: 1.10, dia: 2200,  traitSlots: 4, bossName: 'PRISM ARCHON' },
  { rank: 6,  name: 'MASTER',       short: 'MST', color: '#c678ff', recCp: 1e17,  stageHint: 'CH 21-1', atkMult: 6.60, hpMult: 5.50, goldBonus: 1.50, dia: 3200,  traitSlots: 4, bossName: 'VOID EXECUTIONER' },
  { rank: 7,  name: 'GRANDMASTER',  short: 'GMS', color: '#ff5c7c', recCp: 1e18,  stageHint: 'CH 28-1', atkMult: 10.50,hpMult: 8.40, goldBonus: 2.00, dia: 4500,  traitSlots: 5, bossName: 'CRIMSON SHOGUN' },
  { rank: 8,  name: 'MYTHIC',       short: 'MYT', color: '#4dffb8', recCp: 1e20,  stageHint: 'CH 38-1', atkMult: 17.50,hpMult: 13.50,goldBonus: 2.75, dia: 6500,  traitSlots: 5, bossName: 'JADE SOVEREIGN' },
  { rank: 9,  name: 'SOVEREIGN',    short: 'SOV', color: '#ffaa44', recCp: 1e21,  stageHint: 'CH 52-1', atkMult: 30.00,hpMult: 22.00,goldBonus: 3.75, dia: 9000,  traitSlots: 6, bossName: 'SOLAR EMPEROR' },
  { rank: 10, name: 'TRANSCENDENT', short: 'TRN', color: '#fff2a6', recCp: 1e23,  stageHint: 'CH 70-1', atkMult: 55.00,hpMult: 40.00,goldBonus: 5.00, dia: 15000, traitSlots: 6, bossName: 'AETHER GOD-KING' }
];

function getPromoRankInfo(r) {
  const idx = Math.max(0, Math.min(PROMOTION_RANKS.length - 1, Math.floor(r || 0)));
  return PROMOTION_RANKS[idx];
}

function getNextPromoRank() {
  const cur = Math.floor(state.promoRank || 0);
  return cur + 1 < PROMOTION_RANKS.length ? PROMOTION_RANKS[cur + 1] : null;
}

function isPromoTrialReady() {
  const nxt = getNextPromoRank();
  if (!nxt) return false;
  return getStats().cp >= nxt.recCp * 0.85;
}

/* ===================== CORE TRAITS ENGINE (COMMON -> GOD · EXACT SUMMON ODDS + LOCK) ===================== */
const CORE_TRAIT_TIERS = [
  { key: 'common',  label: 'COMMON', short: 'COM', color: '#c8d2e8', weight: 38.389, protect: false },
  { key: 'rare',    label: 'RARE',   short: 'RAR', color: '#5df2ff', weight: 30.0,   protect: false },
  { key: 'epic',    label: 'EPIC',   short: 'EPC', color: '#d59bff', weight: 20.0,   protect: false },
  { key: 'ssr',     label: 'SSR',    short: 'SSR', color: '#ffd95a', weight: 10.0,   protect: false },
  { key: 'ur',      label: 'UR',     short: 'UR',  color: '#ff5c7c', weight: 1.0,    protect: false },
  { key: 'ur_plus', label: 'UR+',    short: 'UR+', color: '#70e4ff', weight: 0.5,    protect: false },
  { key: 'lr',      label: 'LR',     short: 'LR',  color: '#4dffb8', weight: 0.1,    protect: true  },
  { key: 'lr_plus', label: 'LR+',    short: 'LR+', color: '#ffaa44', weight: 0.01,   protect: true  },
  { key: 'god',     label: 'GOD',    short: 'GOD', color: '#fff2a6', weight: 0.001,  protect: true  }
];
const CORE_TRAIT_TIER_MAP = Object.fromEntries(CORE_TRAIT_TIERS.map(t => [t.key, t]));
const CORE_TRAIT_TIER_IDX = Object.fromEntries(CORE_TRAIT_TIERS.map((t, i) => [t.key, i]));
const CORE_TRAIT_FILTER_TIERS = ['ssr', 'ur', 'ur_plus', 'lr', 'lr_plus', 'god'];
const CORE_TRAIT_FILTER_STATS = [
  { key: 'any',     short: 'ANY',  label: 'ANY STAT' },
  { key: 'atkPct',  short: 'ATK',  label: 'ATK' },
  { key: 'bossDmg', short: 'BOSS', label: 'BOSS DMG' },
  { key: 'critDmg', short: 'CRIT', label: 'CRIT DMG' },
  { key: 'goldPct', short: 'GOLD', label: 'GOLD' },
  { key: 'haste',   short: 'HST',  label: 'HASTE' }
];

const CORE_TRAIT_STATS = [
  { key: 'atkPct',  label: 'ATK',      vals: { common: 0.03, rare: 0.06, epic: 0.09, ssr: 0.12, ur: 0.24, ur_plus: 0.42, lr: 0.70, lr_plus: 1.15, god: 1.85 } },
  { key: 'bossDmg', label: 'BOSS DMG', vals: { common: 0.04, rare: 0.07, epic: 0.11, ssr: 0.15, ur: 0.30, ur_plus: 0.52, lr: 0.85, lr_plus: 1.40, god: 2.20 } },
  { key: 'critDmg', label: 'CRIT DMG', vals: { common: 0.06, rare: 0.12, epic: 0.18, ssr: 0.25, ur: 0.50, ur_plus: 0.85, lr: 1.40, lr_plus: 2.25, god: 3.60 } },
  { key: 'goldPct', label: 'GOLD',     vals: { common: 0.04, rare: 0.07, epic: 0.11, ssr: 0.15, ur: 0.32, ur_plus: 0.55, lr: 0.90, lr_plus: 1.50, god: 2.40 } },
  { key: 'haste',   label: 'HASTE',    vals: { common: 0.01, rare: 0.02, epic: 0.03, ssr: 0.04, ur: 0.08, ur_plus: 0.13, lr: 0.20, lr_plus: 0.30, god: 0.45 } }
];
const CORE_TRAIT_STAT_MAP = Object.fromEntries(CORE_TRAIT_STATS.map(s => [s.key, s]));
const CORE_TRAIT_UNLOCK_LABELS = ['DEFAULT', 'BRONZE', 'GOLD', 'DIAMOND', 'GRANDMASTER', 'SOVEREIGN'];

let _ctWarnArmUntil = 0;
let _ctLastRolledIndices = [];
let _ctAutoTimer = null;
let _ctAutoRunning = false;
let _ctAutoRolls = 0;

function ensureCoreTraitFilter() {
  if (!state.coreTraitFilter || typeof state.coreTraitFilter !== 'object') {
    state.coreTraitFilter = { minTier: 'lr', stat: 'any' };
  }
  if (!CORE_TRAIT_FILTER_TIERS.includes(state.coreTraitFilter.minTier)) {
    state.coreTraitFilter.minTier = 'lr';
  }
  if (!CORE_TRAIT_FILTER_STATS.some(s => s.key === state.coreTraitFilter.stat)) {
    state.coreTraitFilter.stat = 'any';
  }
  return state.coreTraitFilter;
}

function isCoreTraitAutoRunning() {
  return _ctAutoRunning;
}

function doesTraitMatchFilter(tr, filter) {
  if (!tr || !tr.tier || !tr.stat) return false;
  const f = filter || ensureCoreTraitFilter();
  const trIdx = CORE_TRAIT_TIER_IDX[tr.tier];
  const minIdx = CORE_TRAIT_TIER_IDX[f.minTier];
  if (typeof trIdx !== 'number' || typeof minIdx !== 'number' || trIdx < minIdx) return false;
  if (f.stat && f.stat !== 'any' && tr.stat !== f.stat) return false;
  return true;
}

function stopCoreTraitAuto(reasonMsg = '', rerender = true) {
  const wasRunning = _ctAutoRunning;
  _ctAutoRunning = false;
  if (_ctAutoTimer) {
    clearTimeout(_ctAutoTimer);
    _ctAutoTimer = null;
  }
  if (wasRunning) {
    saveGameState();
    syncHud();
  }
  if (reasonMsg) showToast(reasonMsg);
  if (rerender && wasRunning && typeof activeModal !== 'undefined' && activeModal === 'dungeon' && state.dungeonSubTab === 'traits') {
    renderModalContent('dungeon');
  }
}

function ensureCoreTraits() {
  if (!Array.isArray(state.coreTraits)) state.coreTraits = [];
  while (state.coreTraits.length < 6) {
    state.coreTraits.push({ stat: null, tier: null, val: 0, locked: false });
  }
  return state.coreTraits;
}

function getCoreTraitBonuses() {
  const out = { atkPct: 0, bossDmg: 0, critDmg: 0, goldPct: 0, haste: 0 };
  const slotsOpen = getPromoRankInfo(state.promoRank).traitSlots;
  const list = ensureCoreTraits();
  for (let i = 0; i < slotsOpen; i++) {
    const tr = list[i];
    if (tr && tr.stat && tr.val > 0 && out[tr.stat] !== undefined) {
      out[tr.stat] += tr.val;
    }
  }
  return out;
}

function getCoreTraitRerollCost() {
  const slotsOpen = getPromoRankInfo(state.promoRank).traitSlots;
  const list = ensureCoreTraits();
  let lockedCnt = 0;
  for (let i = 0; i < slotsOpen; i++) {
    if (list[i] && list[i].locked && list[i].stat) lockedCnt++;
  }
  const unlockedCnt = slotsOpen - lockedCnt;
  return { cost: 150 * (1 + lockedCnt), lockedCnt, unlockedCnt, slotsOpen };
}

function hasProtectedUnlockedTrait() {
  const slotsOpen = getPromoRankInfo(state.promoRank).traitSlots;
  const list = ensureCoreTraits();
  for (let i = 0; i < slotsOpen; i++) {
    const tr = list[i];
    if (tr && !tr.locked && tr.tier && CORE_TRAIT_TIER_MAP[tr.tier] && CORE_TRAIT_TIER_MAP[tr.tier].protect) {
      return tr.tier;
    }
  }
  return null;
}

function rollSingleCoreTrait() {
  const totalW = CORE_TRAIT_TIERS.reduce((s, t) => s + t.weight, 0);
  let r = Math.random() * totalW;
  let pickedTier = CORE_TRAIT_TIERS[0];
  for (let i = 0; i < CORE_TRAIT_TIERS.length; i++) {
    if (r < CORE_TRAIT_TIERS[i].weight) { pickedTier = CORE_TRAIT_TIERS[i]; break; }
    r -= CORE_TRAIT_TIERS[i].weight;
  }
  const st = CORE_TRAIT_STATS[Math.floor(Math.random() * CORE_TRAIT_STATS.length)];
  return { stat: st.key, tier: pickedTier.key, val: st.vals[pickedTier.key], locked: false };
}

function rerollCoreTraits() {
  if (_ctAutoRunning) stopCoreTraitAuto('', false);
  const info = getCoreTraitRerollCost();
  if (info.unlockedCnt <= 0) {
    showToast('Unlock at least 1 slot before rerolling!');
    return;
  }
  if (state.diamond < info.cost) {
    showToast(`Need ${info.cost} DIA to reroll Core Traits!`);
    return;
  }
  const protTier = hasProtectedUnlockedTrait();
  const now = performance.now();
  if (protTier && now > _ctWarnArmUntil) {
    _ctWarnArmUntil = now + 3500;
    const tLbl = CORE_TRAIT_TIER_MAP[protTier].label;
    showToast(`WARNING: Unlocked ${tLbl} trait! Click REROLL again within 3s to overwrite.`);
    renderModalContent('dungeon');
    return;
  }
  _ctWarnArmUntil = 0;
  const _applyReroll = (srv) => {
    if (!srv || !srv.serverAuthoritative) state.diamond -= info.cost;
    const list = ensureCoreTraits();
    let hitHigh = false;
    _ctLastRolledIndices = [];
    for (let i = 0; i < info.slotsOpen; i++) {
      if (list[i] && list[i].locked && list[i].stat) continue;
      const rolled = rollSingleCoreTrait();
      list[i] = rolled;
      _ctLastRolledIndices.push(i);
      if (CORE_TRAIT_TIER_MAP[rolled.tier] && CORE_TRAIT_TIER_MAP[rolled.tier].protect) hitHigh = true;
    }
    _statsCacheAt = 0;
    _statsCacheKey = '';
    playSfx(hitHigh ? 'burst' : 'coin');
    if (hitHigh) showToast('HIGH-TIER CORE TRAIT AWAKENED! Lock it to protect!');
    saveGameState();
    syncHud();
    renderModalContent('dungeon');
  };
  if (typeof SupabaseOnline !== 'undefined' && SupabaseOnline.isOnlineReady()) {
    SupabaseOnline.spendVerified('trait_reroll', { diamond: info.cost }, {}, _applyReroll);
  } else {
    _applyReroll({ serverAuthoritative: false });
  }
}

function _stepCoreTraitAuto() {
  _ctAutoTimer = null;
  if (!_ctAutoRunning) return;
  if (typeof activeModal !== 'undefined' && (activeModal !== 'dungeon' || state.dungeonSubTab !== 'traits')) {
    stopCoreTraitAuto('', false);
    return;
  }
  const info = getCoreTraitRerollCost();
  if (info.unlockedCnt <= 0) {
    stopCoreTraitAuto('Auto Reroll stopped: All open slots locked.');
    return;
  }
  if (state.diamond < info.cost) {
    stopCoreTraitAuto(`Auto Reroll stopped: Need ${info.cost} DIA.`);
    return;
  }

  const filter = ensureCoreTraitFilter();
  const _applyAuto = (srv) => {
    if (!srv || !srv.serverAuthoritative) state.diamond -= info.cost;
    _ctAutoRolls++;
    const list = ensureCoreTraits();
    _ctLastRolledIndices = [];
    let matchedSlot = -1;
    let matchedTrait = null;

    for (let i = 0; i < info.slotsOpen; i++) {
      if (list[i] && list[i].locked && list[i].stat) continue;
      const rolled = rollSingleCoreTrait();
      list[i] = rolled;
      _ctLastRolledIndices.push(i);
      if (matchedSlot === -1 && doesTraitMatchFilter(rolled, filter)) {
        matchedSlot = i;
        matchedTrait = rolled;
      }
    }

    _statsCacheAt = 0;
    _statsCacheKey = '';

    if (matchedTrait) {
      const tMeta = CORE_TRAIT_TIER_MAP[matchedTrait.tier];
      const sMeta = CORE_TRAIT_STAT_MAP[matchedTrait.stat];
      playSfx('burst');
      stopCoreTraitAuto(`AUTO HIT (#${_ctAutoRolls}): ${tMeta.label} ${sMeta.label} +${Math.round(matchedTrait.val * 100)}% (S${matchedSlot + 1})!`);
      return;
    }

    if (_ctAutoRolls % 2 === 1) playSfx('coin');
    if (_ctAutoRolls % 5 === 0) saveGameState();
    syncHud();
    renderModalContent('dungeon');
    if (_ctAutoRunning) {
      _ctAutoTimer = setTimeout(_stepCoreTraitAuto, 140);
    }
  };
  if (typeof SupabaseOnline !== 'undefined' && SupabaseOnline.isOnlineReady()) {
    SupabaseOnline.spendVerified('trait_reroll', { diamond: info.cost }, { auto: true }, _applyAuto);
  } else {
    _applyAuto({ serverAuthoritative: false });
  }
}

function toggleCoreTraitAuto() {
  if (_ctAutoRunning) {
    stopCoreTraitAuto(`Auto Reroll stopped after ${_ctAutoRolls} rolls.`);
    return;
  }
  const info = getCoreTraitRerollCost();
  if (info.unlockedCnt <= 0) {
    showToast('Unlock at least 1 slot before starting Auto Reroll!');
    return;
  }
  if (state.diamond < info.cost) {
    showToast(`Need ${info.cost} DIA to start Auto Reroll!`);
    return;
  }
  const protTier = hasProtectedUnlockedTrait();
  const now = performance.now();
  if (protTier && now > _ctWarnArmUntil) {
    _ctWarnArmUntil = now + 3500;
    const tLbl = CORE_TRAIT_TIER_MAP[protTier].label;
    showToast(`WARNING: Unlocked ${tLbl} trait! Lock it or click AUTO again within 3s.`);
    renderModalContent('dungeon');
    return;
  }
  _ctWarnArmUntil = 0;
  _ctAutoRunning = true;
  _ctAutoRolls = 0;
  _stepCoreTraitAuto();
}



function getDungeonTierMult(tier) {
  const t = Math.max(1, Math.floor(tier || 1));
  return Math.pow(10, t - 1); // T1 = 1x (100K), T2 = 10x (1M), T3 = 100x (10M), ...
}

function getDungeonRecCp(modeId, tier) {
  return 100000 * getDungeonTierMult(tier);
}

function getDungeonRaidShards(modeId, tier) {
  const t = Math.max(1, Math.floor(tier || 1));
  const base = modeId === 'boss_tower' ? 120 : 65;
  return Math.round(base * Math.pow(1.65, t - 1));
}

function getDungeonUnlockStage(modeId) {
  if (modeId === 'gold_vault') return 5; // CH 1-5
  if (modeId === 'boss_tower' || modeId === 'survival_trial') return 11; // CH 2-1
  return 1;
}

function isDungeonUnlocked(modeId) {
  return (state.stage || 1) >= getDungeonUnlockStage(modeId);
}

function isAutoSwitchUnlocked() {
  return (state.stage || 1) >= 11; // CH 2-1
}

function getMaxUnlockedPartySlots() {
  const s = state.stage || 1;
  if (s >= 8) return 3; // CH 1-8 unlocks Kael + Slot #3
  if (s >= 3) return 2; // CH 1-3 unlocks Kronos + Slot #2
  return 1;             // CH 1-1 Solo Zack
}

function stageNumToLabel(stageNum) {
  const s = Math.max(1, Math.floor(stageNum || 1));
  const ch = Math.floor((s - 1) / 10) + 1;
  const sub = ((s - 1) % 10) + 1;
  return `CH ${ch}-${sub}`;
}
