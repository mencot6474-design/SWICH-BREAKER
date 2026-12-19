// Progression constants, gear tiers, forge rates, world tiers, phases, and stage curves.
'use strict';

/* ===================== GAME STATE ===================== */
const SPRITE_ANIM_FPS = 6;
const VFX_BASE_FPS = 6;
const VFX_ANIM_FPS = 8;

const SAVE_KEY = 'switching_heroes_25d_save_v3';

// Centralized Summon & Supply Diamond pricing (strong Diamond sink + zero infinite-ticket exploit)
const SHOP_PRICES = {
  gear10: 1000,
  gear30: 2700,
  hero1: 600,
  hero10: 5500,
  goldSmallDia: 500,
  goldBigDia: 1500
};

function getSupplyGoldPouchAmt() {
  const recCp = typeof getStageRecCp === 'function' ? getStageRecCp(state.stage) : 10000;
  return Math.max(30000, Math.round(recCp * 0.45));
}

function getSupplyRoyalChestAmt() {
  const recCp = typeof getStageRecCp === 'function' ? getStageRecCp(state.stage) : 10000;
  return Math.max(120000, Math.round(recCp * 1.6));
}

function getSupplyTicketPackCost() {
  // Dynamic price strictly 1.6x above Boss Tower + Survival Trial sweep DIA return (+1 All Tickets, zero infinite-DIA loop)
  const btTier = Math.max(1, (state.dungeons && state.dungeons.boss_tower && state.dungeons.boss_tower.clearedTier) || 1);
  const stTier = Math.max(1, (state.dungeons && state.dungeons.survival_trial && state.dungeons.survival_trial.clearedTier) || 1);
  const btDia = Math.round(500 * Math.pow(1.75, btTier - 1));
  const stDia = Math.round(280 * Math.pow(1.75, stTier - 1));
  return Math.max(2500, Math.ceil(((btDia + stDia) * 1.60) / 50) * 50);
}

const GEAR_TIERS = [
  { key: 'common',  label: 'COMMON', color: '#c8d2e8', wepName: 'Rust Blade',       armName: 'Street Jacket',  wepIcon: window.__A['gear_rust_blade.png'],      armIcon: window.__A['gear_street_jacket.png'] },
  { key: 'rare',    label: 'RARE',   color: '#5df2ff', wepName: 'Plasma Kunai',     armName: 'Cyber Guard',    wepIcon: window.__A['gear_plasma_kunai.png'],    armIcon: window.__A['gear_cyber_guard.png'] },
  { key: 'epic',    label: 'EPIC',   color: '#d59bff', wepName: 'Chrono Scythe',    armName: 'Bone Carapace',  wepIcon: window.__A['gear_chrono_scythe.png'],   armIcon: window.__A['gear_bone_carapace.png'] },
  { key: 'ssr',     label: 'SSR',    color: '#ffd95a', wepName: 'Dragon Halberd',   armName: 'Overdrive Coat', wepIcon: window.__A['gear_dragon_halberd.png'],  armIcon: window.__A['gear_overdrive_coat.png'] },
  { key: 'ur',      label: 'UR',     color: '#ff5c7c', wepName: 'Crimson Eclipse',  armName: 'Shogun Plate',   wepIcon: window.__A['gear_wep_ur.png'],          armIcon: window.__A['gear_arm_ur.png'] },
  { key: 'ur_plus', label: 'UR+',    color: '#70e4ff', wepName: 'Astral Voidblade', armName: 'Void Sovereign', wepIcon: window.__A['gear_wep_ur_plus.png'],     armIcon: window.__A['gear_arm_ur_plus.png'] },
  { key: 'lr',      label: 'LR',     color: '#4dffb8', wepName: 'Jade Dragon',      armName: 'Dragon Cuirass', wepIcon: window.__A['gear_wep_lr.png'],          armIcon: window.__A['gear_arm_lr.png'] },
  { key: 'lr_plus', label: 'LR+',    color: '#ffaa44', wepName: 'Phoenix Lance',    armName: 'Solar Regalia',  wepIcon: window.__A['gear_wep_lr_plus.png'],     armIcon: window.__A['gear_arm_lr_plus.png'] },
  { key: 'god',     label: 'GOD',    color: '#fff2a6', wepName: 'Aether Genesis',   armName: 'Seraphim Aegis', wepIcon: window.__A['gear_wep_god.png'],         armIcon: window.__A['gear_arm_god.png'] }
];
const GEAR_TIER_MAP = Object.fromEntries(GEAR_TIERS.map((t, i) => [t.key, { ...t, idx: i }]));
const ROMAN_RANKS = ['I', 'II', 'III', 'IV', 'V'];

const GEAR_RANK_NAMES = {
  common:  { wep: ['Rust Knife', 'Trench Blade', 'Serrated Fang', 'Combat Machete', 'Forged Warblade'],
             arm: ['Street Hoodie', 'Strap Jacket', 'Tactical Rig', 'Kevlar Parka', 'Vanguard Plate'] },
  rare:    { wep: ['Spark Kunai', 'Plasma Kunai', 'Twin Arc Kunai', 'Tri-Volt Fan', 'Nova Star-Glaive'],
             arm: ['Cyber Vest', 'Core Cuirass', 'Cyber Guard', 'Exo-Frame Suit', 'Overdrive Aegis'] },
  epic:    { wep: ['Bronze Sickle', 'Cog Warscythe', 'Chrono Scythe', 'Hourglass Reaper', 'Aeon Halo-Scythe'],
             arm: ['Ribbed Jerkin', 'Ivory Ribcage', 'Bone Carapace', 'Dread-Lich Mail', 'Wyrmbone Mantle'] },
  ssr:     { wep: ['Ember Poleaxe', 'Flame Halberd', 'Drake Crest-Axe', 'Dragon Halberd', 'Inferno Tyrant'],
             arm: ['Officer Tunic', 'Admiral Coat', 'Overdrive Coat', 'Commander Cloak', 'Emperor Greatcoat'] },
  ur:      { wep: ['Blood Wakizashi', 'Crimson Katana', 'Eclipse Odachi', 'Dusk Crescent', 'Crimson Eclipse'],
             arm: ['Ashigaru Do', 'Crimson Lamellar', 'Shogun Plate', 'Demon O-Yoroi', 'Eclipse Shogun'] },
  ur_plus: { wep: ['Rift Dirk', 'Void Edge', 'Astral Blade', 'Star-Rift Cleaver', 'Astral Voidblade'],
             arm: ['Rift Mantle', 'Astral Tunic', 'Nebula Cuirass', 'Void Monarch', 'Void Sovereign'] },
  lr:      { wep: ['Jade Spear', 'Viridian Pike', 'Emerald Naginata', 'Jade Dragon', 'Celestial Wyrm'],
             arm: ['Jade Scale-Vest', 'Emerald Mail', 'Dragon Cuirass', 'Wyrmscale Plate', 'Jade Imperator'] },
  lr_plus: { wep: ['Sunburst Pike', 'Blaze Javelin', 'Solar Wing-Lance', 'Phoenix Lance', 'Solar Sovereign'],
             arm: ['Ember Vestment', 'Sun-Forged Mail', 'Phoenix Cuirass', 'Solar Regalia', 'Dawn Archon'] },
  god:     { wep: ['Aether Foil', 'Seraph Saber', 'Prism Claymore', 'Halo Greatsword', 'Aether Genesis'],
             arm: ['Aether Tunic', 'Crystal Cuirass', 'Prism Harness', 'Seraphim Aegis', 'Genesis Divinity'] }
};

function buildDefaultGears() {
  const out = [];
  GEAR_TIERS.forEach((t, tIdx) => {
    for (let r = 0; r < 5; r++) {
      const seq = tIdx * 5 + r; // 0..44
      const pow = Math.pow(1.24, seq);
      const roman = ROMAN_RANKS[r];
      const wId = seq * 2;
      const aId = seq * 2 + 1;
      out.push({
        id: wId, seq, rank: r + 1, roman, slot: 'weapon', tier: t.key,
        name: (GEAR_RANK_NAMES[t.key] && GEAR_RANK_NAMES[t.key].wep[r]) || `${t.wepName} ${roman}`,
        equipAtkPct: +(0.12 * pow).toFixed(2),
        ownedAtkPct: +(0.03 * pow).toFixed(2),
        equipHpPct: 0,
        ownedHpPct: +(0.01 * pow).toFixed(2),
        ownedCrit: tIdx >= 1 ? +(0.004 * tIdx + r * 0.001).toFixed(3) : 0,
        icon: (window.__A && window.__A[`gear_wep_${t.key}_${r + 1}.png`]) || t.wepIcon,
        count: wId === 0 ? 2 : (wId === 2 ? 1 : 0)
      });
      out.push({
        id: aId, seq, rank: r + 1, roman, slot: 'armor', tier: t.key,
        name: (GEAR_RANK_NAMES[t.key] && GEAR_RANK_NAMES[t.key].arm[r]) || `${t.armName} ${roman}`,
        equipAtkPct: tIdx >= 3 ? +(0.04 * pow).toFixed(2) : 0,
        ownedAtkPct: +(0.015 * pow).toFixed(2),
        equipHpPct: +(0.15 * pow).toFixed(2),
        ownedHpPct: +(0.04 * pow).toFixed(2),
        ownedCrit: tIdx >= 2 ? +(0.003 * tIdx).toFixed(3) : 0,
        icon: (window.__A && window.__A[`gear_arm_${t.key}_${r + 1}.png`]) || t.armIcon,
        count: aId === 1 ? 2 : (aId === 3 ? 1 : 0)
      });
    }
  });
  return out;
}
const DEFAULT_GEARS = buildDefaultGears();

function getForgeRates(lv) {
  const L = Math.max(1, Math.min(20, lv || 1));
  const t = (L - 1) / 19; // 0.0 at Lv.1 -> 1.0 at Lv.20 (all 9 tiers unlocked from Lv.1)
  const god     = +(0.001 + t * 0.019).toFixed(3);  // 0.001% -> 0.020%
  const lr_plus = +(0.01  + t * 0.11).toFixed(3);   // 0.010% -> 0.120%
  const lr      = +(0.1   + t * 0.55).toFixed(2);   // 0.10%  -> 0.65%
  const ur_plus = +(0.5   + t * 1.50).toFixed(2);   // 0.50%  -> 2.00%
  const ur      = +(1.0   + t * 3.00).toFixed(2);   // 1.00%  -> 4.00%
  const ssr     = +(10.0  + t * 8.00).toFixed(2);   // 10.00% -> 18.00%
  const epic    = +(20.0  + t * 4.00).toFixed(2);   // 20.00% -> 24.00%
  const rare    = +(30.0  - t * 4.00).toFixed(2);   // 30.00% -> 26.00%
  const used = god + lr_plus + lr + ur_plus + ur + ssr + epic + rare;
  const common = +(Math.max(0, 100 - used)).toFixed(3);
  return { common, rare, epic, ssr, ur, ur_plus, lr, lr_plus, god };
}

/* ===================== STRUCTURED 4-PHASE PROGRESSION ARCHITECTURE ===================== */
/* ===================== INFINITE WORLD DIFFICULTY TIERS (EVERY 10 CHAPTERS) ===================== */
const WORLD_TIERS = [
  { name: 'NORMAL',    short: 'NRM', color: '#c8d2e8', tint: null },
  { name: 'HARD',      short: 'HRD', color: '#ffaa44', tint: 'rgba(255, 168, 60, 0.10)' },
  { name: 'HELL',      short: 'HEL', color: '#ff4d6d', tint: 'rgba(255, 48, 76, 0.14)' },
  { name: 'NIGHTMARE', short: 'NGT', color: '#c678ff', tint: 'rgba(155, 65, 255, 0.15)' },
  { name: 'ABYSS',     short: 'ABY', color: '#4de8ff', tint: 'rgba(25, 195, 255, 0.14)' },
  { name: 'CHAOS',     short: 'CHS', color: '#ff5eb8', tint: 'rgba(255, 60, 155, 0.14)' },
  { name: 'CELESTIAL', short: 'CEL', color: '#ffe885', tint: 'rgba(255, 232, 130, 0.13)' },
  { name: 'ASTRAL',    short: 'AST', color: '#5dffbe', tint: 'rgba(85, 255, 195, 0.13)' },
  { name: 'ETERNAL',   short: 'ETR', color: '#88b4ff', tint: 'rgba(130, 170, 255, 0.15)' },
  { name: 'OMEGA',     short: 'OMG', color: '#ff7b3b', tint: 'rgba(255, 115, 55, 0.16)' }
];

function toRomanTier(n) {
  const map = [[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']];
  let x = Math.max(1, Math.floor(n)), out = '';
  for (let i = 0; i < map.length; i++) {
    while (x >= map[i][0]) { out += map[i][1]; x -= map[i][0]; }
  }
  return out;
}

function getWorldTier(chapter) {
  const ch = Math.max(1, Math.floor(chapter || 1));
  const idx = Math.floor((ch - 1) / 10);
  const goldBonus = Math.pow(1.06, Math.min(idx, 10)) * Math.pow(1.03, Math.max(0, idx - 10));
  if (idx < WORLD_TIERS.length) {
    const base = WORLD_TIERS[idx];
    return { idx, name: base.name, short: base.short, color: base.color, tint: base.tint, goldBonus };
  }
  const ascNum = idx - WORLD_TIERS.length + 2;
  const cycle = WORLD_TIERS[1 + ((idx - 1) % (WORLD_TIERS.length - 1))];
  return {
    idx,
    name: `OMEGA ${toRomanTier(ascNum)}`,
    short: `Ω${ascNum}`,
    color: cycle.color,
    tint: cycle.tint,
    goldBonus
  };
}

const PROGRESSION_PHASES = [
  { id: 'early',   name: 'PHASE I',   range: 'CH 1–10',  minStage: 1,   maxStage: 100,    desc: 'NORMAL · Squad, Titan Raids & Core Relics' },
  { id: 'mid',     name: 'PHASE II',  range: 'CH 11–20', minStage: 101, maxStage: 200,    desc: 'HARD · Sovereign Scaling & LR+/GOD Ascension' },
  { id: 'late',    name: 'PHASE III', range: 'CH 21–50', minStage: 201, maxStage: 500,    desc: 'HELL–ABYSS · Infinite Growth Milestones' },
  { id: 'endgame', name: 'INFINITE',  range: 'CH 51+',   minStage: 501, maxStage: 999999, desc: 'CHAOS → OMEGA ∞ · Endless Realm Push' }
];

const PROGRESSION_MILESTONES = [
  { id: 'ms_ch1_1',  stageReq: 1,   stageLbl: 'CH 1-1',  title: 'SOLO AWAKENING · ZACK',     unlock: 'ZACK (SSR) + SLOT #1',               dia: 200,  gold: 3000,    icon: window.__A['zack_portrait.png'] },
  { id: 'ms_ch1_3',  stageReq: 3,   stageLbl: 'CH 1-3',  title: 'CHRONO ALLY · KRONOS',      unlock: 'KRONOS (SSR) + SLOT #2 + SWITCH',    dia: 350,  gold: 8000,    icon: window.__A['kronos_portrait.png'] },
  { id: 'ms_ch1_5',  stageReq: 5,   stageLbl: 'CH 1-5',  title: 'GILDED RAID · GOLD VAULT',  unlock: 'DUNGEON GOLD VAULT (AURELIUS)',      dia: 400,  gold: 15000,   icon: window.__A['titan_gold_body.png'] },
  { id: 'ms_ch1_8',  stageReq: 8,   stageLbl: 'CH 1-8',  title: 'FULL 3-HERO SQUAD · KAEL',  unlock: 'KAEL (SSR) + SLOT #3',               dia: 500,  gold: 25000,   icon: window.__A['kael_portrait.png'] },
  { id: 'ms_ch2_1',  stageReq: 11,  stageLbl: 'CH 2-1',  title: 'ALL TITAN RAIDS & AUTO',    unlock: 'BOSS TOWER + SURVIVAL + AUTO-SWITCH',dia: 650,  gold: 45000,   icon: window.__A['titan_void_body.png'] },
  { id: 'ms_ch5_10', stageReq: 51,  stageLbl: 'CH 6-1',  title: 'MID GAME · PHASE II',       unlock: 'PHASE II MID-GAME · SCALED REWARDS', dia: 1200, gold: 180000,  icon: window.__A['ico_trophy.png'] },
  { id: 'ms_ch10_10',stageReq: 101, stageLbl: 'CH 11-1', title: 'LATE GAME · PHASE III',     unlock: 'PHASE III LATE-GAME · SOVEREIGN TIER',dia: 2000, gold: 850000,  icon: window.__A['ico_trophy.png'] },
  { id: 'ms_ch15_10',stageReq: 151, stageLbl: 'CH 16-1', title: 'ENDGAME · LR+ ASCENSION',   unlock: 'PHASE IV ENDGAME · LR+/GOD DROP',    dia: 3200, gold: 4500000, icon: window.__A['gear_wep_lr_plus.png'] },
  { id: 'ms_ch20_10',stageReq: 201, stageLbl: 'CH 21-1', title: 'SOVEREIGN GODHOOD',         unlock: 'APEX CLEAR · GOD RELIC MASTER',      dia: 5000, gold: 25000000,icon: window.__A['gear_wep_god.png'] }
];

function _getChapterBracketEndExp(bracketIdx) {
  // k=0: 1e4 (10K starter CH 1-1), k=1: 1e9 (1B CH 10-10), k=2: 1e11 (100B CH 20-10),
  // k=3: 1e12 (1T CH 30-10), k=4: 1e14 (100T CH 40-10), k=5: 1e15 (1AA CH 50-10), ...
  if (bracketIdx <= 0) return 4;
  return 9 + Math.floor((bracketIdx - 1) / 2) * 3 + (bracketIdx % 2 === 0 ? 2 : 0);
}

function getStageRecCp(stage) {
  const s = Math.max(1, Math.floor(stage || 1));
  let exp;
  if (s <= 100) {
    // CH 1-1 (10K) -> CH 10-10 (1B)
    exp = 4 + 5 * ((s - 1) / 99);
  } else {
    // Every 10 chapters (100 stages): CH 11-20 (1B->100B), CH 21-30 (100B->1T), CH 31-40 (1T->100T)...
    const k = Math.floor((s - 1) / 100);
    const u = (s - k * 100) / 100;
    const e0 = _getChapterBracketEndExp(k);
    const e1 = _getChapterBracketEndExp(k + 1);
    exp = e0 + (e1 - e0) * u;
  }
  return Math.round(Math.pow(10, exp));
}

function getStagePowerMult(stage) {
  return getStageRecCp(stage) / 10000;
}

function getStageKillsTarget(stage) {
  const s = Math.max(1, Math.floor(stage || 1));
  const ch = Math.floor((s - 1) / 10) + 1;
  const sub = ((s - 1) % 10) + 1;
  let base;
  if (ch <= 2)       base = 15; // Early tutorial pacing (CH 1-2)
  else if (ch <= 5)  base = 25; // CH 3-5
  else if (ch <= 10) base = 40; // CH 6-10
  else {
    // World Tier scaling: CH 11-20 (50), CH 21-30 (65), +15 per 10 chapters, cap 120
    const wtIdx = Math.floor((ch - 1) / 10);
    base = Math.min(120, 50 + (wtIdx - 1) * 15);
  }
  return sub === 10 ? Math.round(base * 1.5) : base;
}

function getGoldCurveMult(stage) {
  const s = Math.max(1, Math.floor(stage || 1));
  const ch = Math.floor((s - 1) / 10) + 1;
  const wt = getWorldTier(ch);
  return Math.pow(getStagePowerMult(s), 0.96) * wt.goldBonus;
}

function getCurrentPhase(stage) {
  const s = Math.max(1, Math.floor(stage || 1));
  return PROGRESSION_PHASES.find(p => s >= p.minStage && s <= p.maxStage) || PROGRESSION_PHASES[PROGRESSION_PHASES.length - 1];
}

function getRoadmapMilestones() {
  const list = PROGRESSION_MILESTONES.slice();
  const curCh = Math.floor((Math.max(1, state.stage || 1) - 1) / 10) + 1;
  const maxPreviewTier = Math.max(5, Math.floor((curCh - 1) / 10) + 3);
  for (let tIdx = 3; tIdx <= maxPreviewTier; tIdx++) {
    const chReq = tIdx * 10 + 1;
    const stReq = (chReq - 1) * 10 + 1;
    const wt = getWorldTier(chReq);
    list.push({
      id: `ms_wt_${tIdx}`,
      stageReq: stReq,
      stageLbl: `CH ${chReq}-1`,
      title: `${wt.name} REALM ASCENSION`,
      unlock: `WORLD TIER ${tIdx + 1} · GOLD ×${wt.goldBonus.toFixed(2)}`,
      dia: 2500 + tIdx * 500,
      gold: Math.round(45000 * getGoldCurveMult(stReq)),
      icon: window.__A['gear_wep_god.png']
    });
  }
  return list;
}
