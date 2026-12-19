// Aggregated combat stats calculator (getStats) and growth milestone/bulk upgrade math.
'use strict';

function getStats() {
  const now = performance.now();
  const comboBonus = (typeof getComboInfo === 'function') ? getComboInfo().atkBonus : 0;
  const od = state.overdriveTimer > 0 ? 1 : 0;
  const curHP = state.heroProg[activeHeroIdx];
  const key = `${activeHeroIdx}|${state.atkLv}|${state.hpLv}|${state.regenLv}|${state.critLv}|${state.critDmgLv}|${state.spdLv}|${state.equippedWeaponId}|${state.equippedArmorId}|${od}|${comboBonus}|${curHP ? curHP.lv : 1}|${curHP ? curHP.stars : 1}|${state.partySlots.length}|${state.promoRank || 0}`;
  if (_statsCache && _statsCacheKey === key && (now - _statsCacheAt) < 100) {
    return _statsCache;
  }
  const owned = getOwnedGearBonus();
  let eqW = null, eqA = null;
  for (let i = 0; i < state.gears.length; i++) {
    const g = state.gears[i];
    if (g.count > 0) {
      if (g.id === state.equippedWeaponId) eqW = g;
      if (g.id === state.equippedArmorId) eqA = g;
    }
  }
  const equipAtkPct = (eqW ? (eqW.equipAtkPct || 0) : 0) + (eqA ? (eqA.equipAtkPct || 0) : 0);
  const equipHpPct = eqA ? (eqA.equipHpPct || 0) : 0;

  const hb = getHeroSquadBonuses();
  const codex = typeof getHeroCodexBonuses === 'function' ? getHeroCodexBonuses() : { atkPct: 0, hpPct: 0, critDmg: 0, bossDmg: 0, goldPct: 0, haste: 0 };
  const syn = typeof getActiveSquadSynergy === 'function' ? getActiveSquadSynergy() : { atkPct: 0, hpPct: 0, critDmg: 0, bossDmg: 0, haste: 0 };
  const promo = getPromoRankInfo(state.promoRank);
  const ct = getCoreTraitBonuses();
  const rl = getRelicBonuses();
  // 5 Independent Multiplicative Progression Pillars + Active Hero Tier Stat Multiplier (SSR 1x .. GOD 15x .. XMAS 20x)
  const activeTierMult = hb.activeTierMult || 1.0;
  const baseAtk = getGrowthBaseValue('atkLv', state.atkLv);
  const gearAtkMult = 1 + owned.atkPct + equipAtkPct;
  const heroAtkMult = 1 + hb.gAtkPct + hb.activeAtkPct + codex.atkPct + syn.atkPct + comboBonus;
  const traitAtkMult = 1 + ct.atkPct + rl.atkPct;
  const atk = Math.round(baseAtk * gearAtkMult * promo.atkMult * heroAtkMult * activeTierMult * traitAtkMult * (od ? 1.55 : 1));

  const baseHp = getGrowthBaseValue('hpLv', state.hpLv);
  const gearHpMult = 1 + owned.hpPct + equipHpPct;
  const heroHpMult = 1 + hb.gHpPct + hb.activeHpPct + codex.hpPct + syn.hpPct;
  const maxHp = Math.round(baseHp * gearHpMult * promo.hpMult * heroHpMult * activeTierMult);
  const hpRegen = Math.round(maxHp * 0.015 + getGrowthBaseValue('regenLv', state.regenLv));

  // Overcrit Conversion: excess Crit Chance > 100% converts into +3% Crit DMG per 1% excess
  const rawCrit = 0.16 + state.critLv * 0.015 + owned.crit + hb.activeCritBonus + (hb.gCrit || 0);
  const critChance = Math.min(1.0, rawCrit);
  const overcritDmgBonus = Math.max(0, rawCrit - 1.0) * 3.0;
  const critMult = 1.75 + state.critDmgLv * 0.12 + hb.gCritDmg + codex.critDmg + syn.critDmg + ct.critDmg + rl.critDmg + overcritDmgBonus;

  // Soft-capped Haste & ASPD for crisp 60 FPS combat pacing
  const spdEff = Math.min(60, state.spdLv || 0);
  const skillHaste = Math.min(3.5, 1 + spdEff * 0.025 + hb.gHaste + hb.activeCdrBonus + codex.haste + syn.haste + ct.haste + rl.haste);
  const atkSpeed = Math.min(3.2, (1 + spdEff * 0.03 + hb.activeSpdBonus + (ct.haste + rl.haste + codex.haste + syn.haste) * 0.45) * (od ? 1.25 : 1));
  const bossDmgMult = 1 + ct.bossDmg + rl.bossDmg + codex.bossDmg + syn.bossDmg;
  const cp = Math.round(atk * 22 * (1 + (ct.bossDmg + rl.bossDmg + codex.bossDmg + syn.bossDmg) * 0.35) * (1 + (critChance * (critMult - 1)) * 0.25) + maxHp * 1.8);
  _statsCache = { atk, maxHp, hpRegen, critChance, critMult, skillHaste, atkSpeed, bossDmgMult, cp, owned, hb, ct, codex, syn };
  _statsCacheKey = key;
  _statsCacheAt = now;
  return _statsCache;
}

const GROWTH_MILESTONE_STEP = 25;
const GROWTH_MILESTONE_MULT = 1.22;

function getGrowthMilestoneMult(lv) {
  return Math.pow(GROWTH_MILESTONE_MULT, Math.floor(Math.max(0, lv || 0) / GROWTH_MILESTONE_STEP));
}

function getGrowthBaseValue(key, lv) {
  const l = Math.max(0, Math.floor(lv || 0));
  const mm = getGrowthMilestoneMult(l);
  if (key === 'atkLv') return (220 + l * 44) * mm;
  if (key === 'hpLv') return (2600 + l * 290) * mm;
  if (key === 'regenLv') return (l * 28) * mm;
  return l;
}

function growthCostAt(key, lv) {
  const l = Math.max(0, Math.floor(lv || 0));
  const base = { atkLv: 350, hpLv: 320, regenLv: 400, critLv: 650, critDmgLv: 600, spdLv: 750 }[key] || 400;
  const poly = 1 + l * 0.35 + Math.pow(l / 22, 2.1);
  const softExp = (key === 'critLv' || key === 'spdLv') ? 1.0 : Math.pow(1.34, Math.floor(l / GROWTH_MILESTONE_STEP));
  return Math.round(base * poly * softExp);
}

function calcBulkUpgrade(key, bulkMode) {
  const curLv = state[key] || 0;
  const maxCap = key === 'critLv' ? 45 : (key === 'spdLv' ? 60 : Number.MAX_SAFE_INTEGER);
  const limit = bulkMode === 'MAX' ? 2000 : Number(bulkMode);
  let count = 0, totalCost = 0;
  let lv = curLv;
  while (count < limit && lv < maxCap) {
    const c = growthCostAt(key, lv);
    if (!Number.isFinite(c) || c <= 0) break;
    if (bulkMode === 'MAX' && totalCost + c > state.gold) break;
    totalCost += c;
    lv++;
    count++;
  }
  if (count === 0 && curLv < maxCap) {
    count = 1;
    totalCost = growthCostAt(key, curLv);
  }
  return { count, totalCost, maxed: curLv >= maxCap };
}
