// Guide quest tracker, achievements, activity logger, and AFK reward calculations.
'use strict';

function getCurrentQuest() {
  if (state.questIdx < GUIDE_QUESTS.length) {
    return { ...GUIDE_QUESTS[state.questIdx], num: state.questIdx + 1 };
  }
  const extra = state.questIdx - GUIDE_QUESTS.length;
  const repeatPool = [
    { type: 'kills',   label: 'Defeat Endgame Monsters', target: 40 + extra * 5, dia: 600, gold: Math.round(50000 * getGoldCurveMult(state.stage)), modal: null },
    { type: 'boss',    label: 'Defeat Stage Boss',   target: 1,              dia: 850, gold: Math.round(80000 * getGoldCurveMult(state.stage)), modal: null },
    { type: 'dungeon', label: 'Clear Titan Dungeon',   target: 1,              dia: 750, gold: Math.round(70000 * getGoldCurveMult(state.stage)), modal: 'dungeon' }
  ];
  return { ...repeatPool[extra % repeatPool.length], num: state.questIdx + 1 };
}

function getQuestProgressValue(q) {
  if (!q) return 0;
  if (q.type === 'stage') return state.stage || 1;
  if (q.type === 'forgeLv') return state.summonLv || 1;
  return state.questProgress || 0;
}

function addQuestProgress(type, amount = 1) {
  const q = getCurrentQuest();
  if (q.type === type) {
    state.questProgress = Math.min(q.target, state.questProgress + amount);
  }
}

const ACH_DEFS = [
  { key: 'kills',    title: 'MONSTER SLAYER',    desc: 'Total monsters defeated',       targets: [50, 150, 400, 1000, 2500, 5000], diaBase: 180, goldBase: 12000, icon: window.__A['skill_slash.png'] },
  { key: 'bosses',   title: 'BOSS HUNTER',       desc: 'Total Stage Bosses defeated', targets: [1, 3, 8, 15, 30, 60],           diaBase: 260, goldBase: 18000, icon: window.__A['boss_overlord.png'] },
  { key: 'summons',  title: 'GEAR COLLECTOR',    desc: 'Total Gear summoned',        targets: [10, 30, 80, 150, 300, 600],     diaBase: 220, goldBase: 15000, icon: window.__A['nav_shop.png'] },
  { key: 'switches', title: 'SQUAD TACTICIAN',   desc: 'Total Hero Switches triggered', targets: [3, 10, 25, 60, 120, 250],       diaBase: 180, goldBase: 12000, icon: window.__A['btn_switch_emblem.png'] },
  { key: 'dungeons', title: 'DUNGEON CONQUEROR', desc: 'Total Dungeons cleared',  targets: [1, 3, 8, 18, 35, 70],           diaBase: 250, goldBase: 20000, icon: window.__A['nav_dungeon.png'] },
  { key: 'stars',    title: 'AWAKENING LEGEND',  desc: 'Total Awakening Stars ★ across Heroes',targets: [4, 6, 9, 12, 15],               diaBase: 350, goldBase: 25000, icon: window.__A['nav_hero.png'] }
];

function getAchValue(key) {
  if (key === 'stars') return state.heroProg.reduce((s, h, i) => s + (isHeroUnlocked(i) ? (h.stars || 1) : 0), 0);
  return state.lifetime[key] || 0;
}
function getAchInfo(def) {
  const tier = state.achTiers[def.key] || 0;
  const maxed = tier >= def.targets.length;
  const target = maxed ? def.targets[def.targets.length - 1] : def.targets[tier];
  const cur = getAchValue(def.key);
  const dia = def.diaBase + tier * 110;
  const gold = def.goldBase + tier * 9000;
  return { tier, maxed, target, cur, ready: !maxed && cur >= target, dia, gold };
}

function ensureDailyReset() {
  const todayStr = typeof getLocalDateKey === 'function' ? getLocalDateKey() : new Date().toISOString().slice(0, 10);
  if (state.dailyDate === todayStr) return false;
  state.dailyDate = todayStr;
  state.dailyChestClaimed = false;
  if (Array.isArray(state.dailyMissions)) {
    state.dailyMissions.forEach(m => { m.progress = 0; m.claimed = false; });
  }
  if (state.worldBoss && typeof state.worldBoss === 'object') {
    state.worldBoss.entries = state.worldBoss.maxEntries || 3;
    state.worldBoss.dailyBestDmg = 0;
  }
  return true;
}

function recordActivity(kind, amt = 1) {
  ensureDailyReset();
  if (kind === 'kills') {
    state.lifetime.kills += amt;
    state.dailyMissions[0].progress += amt;
  } else if (kind === 'switches') {
    state.lifetime.switches += amt;
    state.dailyMissions[1].progress += amt;
  } else if (kind === 'upgrades') {
    state.lifetime.upgrades += amt;
    state.dailyMissions[2].progress += amt;
  } else if (kind === 'summons') {
    state.lifetime.summons += amt;
    state.dailyMissions[3].progress += amt;
  } else if (kind === 'bosses') {
    state.lifetime.bosses += amt;
    state.dailyMissions[4].progress += amt;
  } else if (kind === 'dungeons') {
    state.lifetime.dungeons += amt;
    state.dailyMissions[4].progress += amt;
  }
  updateNavBadges();
}

function getAfkInfo() {
  const now = Date.now();
  const elapsedSec = Math.max(0, Math.min(43200, Math.floor((now - (state.lastAfkClaimTs || now)) / 1000)));
  const goldPerMin = Math.round(900 * getGoldCurveMult(state.stage));
  const diaPerHour = 36 + state.stage * 8;
  const gold = Math.floor((elapsedSec / 60) * goldPerMin);
  const dia = Math.floor((elapsedSec / 3600) * diaPerHour);
  return { elapsedSec, goldPerMin, diaPerHour, gold, dia, ready: elapsedSec >= 60 };
}

function fmtHMS(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
}
