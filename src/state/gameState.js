// Guide quests, central mutable game state, chapter biomes, and dungeon mode definitions.
'use strict';

function getLocalDateKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const GUIDE_QUESTS = [
  // PHASE I: EARLY GAME (CH 1-1 -> CH 5-10)
  { type: 'upgrade', label: 'Upgrade Growth 3x',                  target: 3,   dia: 200,  gold: 3000,     modal: 'growth' },
  { type: 'kills',   label: 'Defeat 15 Monsters with Zack',      target: 15,  dia: 250,  gold: 4000,     modal: null },
  { type: 'boss',    label: 'Defeat CH 1-1 Boss',               target: 1,   dia: 300,  gold: 6000,     modal: null },
  { type: 'summon',  label: 'Summon 10x Gear in Shop',            target: 10,  dia: 350,  gold: 8000,     modal: 'shop' },
  { type: 'stage',   label: 'Reach CH 1-3 (Unlock Kronos + Switch)',target: 3,   dia: 400,  gold: 10000,    modal: null },
  { type: 'switch',  label: 'Switch Hero 2x (Zack ↔ Kronos)',   target: 2,   dia: 350,  gold: 12000,    modal: null },
  { type: 'merge',   label: 'Auto-Merge Gear in Vault',           target: 1,   dia: 350,  gold: 14000,    modal: 'gear' },
  { type: 'stage',   label: 'Reach CH 1-5 (Unlock Gold Vault)',     target: 5,   dia: 450,  gold: 18000,    modal: null },
  { type: 'dungeon', label: 'Clear 1x Gold Vault Raid',      target: 1,   dia: 450,  gold: 22000,    modal: 'dungeon' },
  { type: 'upgrade', label: 'Upgrade Growth 10x',                 target: 10,  dia: 400,  gold: 25000,    modal: 'growth' },
  { type: 'stage',   label: 'Reach CH 1-8 (Unlock Kael + Slot #3)', target: 8,   dia: 550,  gold: 32000,    modal: null },
  { type: 'stage',   label: 'Reach CH 2-1 (Boss Tower & Auto)',  target: 11,  dia: 700,  gold: 50000,    modal: null },
  { type: 'dungeon', label: 'Clear 2x Titan Dungeon',             target: 2,   dia: 600,  gold: 65000,    modal: 'dungeon' },
  { type: 'forgeLv', label: 'Reach Gear Forge Lv.3',         target: 3,   dia: 750,  gold: 85000,    modal: 'shop' },
  { type: 'stage',   label: 'Reach CH 3-1 (Cyber Citadel)',       target: 21,  dia: 900,  gold: 120000,   modal: null },
  { type: 'stage',   label: 'Reach CH 6-1 (Phase II Mid-Game)',   target: 51,  dia: 1400, gold: 250000,   modal: null },
  // PHASE II: MID GAME (CH 6-1 -> CH 10-10)
  { type: 'forgeLv', label: 'Reach Gear Forge Lv.6',         target: 6,   dia: 1200, gold: 380000,   modal: 'shop' },
  { type: 'dungeon', label: 'Clear 3x Titan Dungeon (Mid)',       target: 3,   dia: 1200, gold: 480000,   modal: 'dungeon' },
  { type: 'stage',   label: 'Reach CH 8-1 (Mid Push)',            target: 71,  dia: 1600, gold: 650000,   modal: null },
  { type: 'stage',   label: 'Reach CH 11-1 (Phase III Late-Game)',target: 101, dia: 2200, gold: 1200000,  modal: null },
  // PHASE III: LATE GAME (CH 11-1 -> CH 15-10)
  { type: 'forgeLv', label: 'Reach Gear Forge Lv.10',        target: 10,  dia: 2000, gold: 1800000,  modal: 'shop' },
  { type: 'stage',   label: 'Reach CH 13-1 (Late Push)',          target: 121, dia: 2400, gold: 2800000,  modal: null },
  { type: 'stage',   label: 'Reach CH 16-1 (Phase IV Endgame)',  target: 151, dia: 3200, gold: 5500000,  modal: null },
  // PHASE IV: ENDGAME (CH 16-1 -> CH 20-10+)
  { type: 'forgeLv', label: 'Reach Gear Forge Lv.15 (LR+)',  target: 15,  dia: 3500, gold: 9500000,  modal: 'shop' },
  { type: 'stage',   label: 'Reach CH 18-1 (Godhood Trial)',      target: 171, dia: 4200, gold: 16000000, modal: null },
  { type: 'stage',   label: 'Clear CH 20-10 (GODHOOD!)',      target: 201, dia: 6000, gold: 35000000, modal: null }
];

const state = {
  chapter: 1,
  subStage: 1,
  stage: 1,
  kills: 0,
  killsTarget: getStageKillsTarget(1),
  stageMobHpPool: 0,
  bossMaxTimer: 30,
  totalKills: 0,
  gold: 2500,
  diamond: 400,
  level: 1,
  atkLv: 1,
  hpLv: 1,
  regenLv: 1,
  critLv: 1,
  critDmgLv: 1,
  spdLv: 1,
  growthBulk: 1, // 1 | 10 | 100 | 'MAX'
  autoSkill: true,
  autoBurst: false,
  profile: { name: 'COMMANDER', avatarHeroId: null },
  bossActive: false,
  bossTimer: 0,
  farmLoop: false,
  tagBurstCd: 0,
  tagBurstMaxCd: 8.5,
  overdriveTimer: 0,
  timeStopTimer: 0,
  summonLv: 1,
  summonExp: 0,
  lastSummonResults: [],
  equippedWeaponId: 0,
  equippedArmorId: 1,
  gears: DEFAULT_GEARS.map(g => ({ ...g })),
  questIdx: 0,
  questProgress: 0,
  claimedMilestones: [],
  promoRank: 0,
  coreTraits: [],
  relicShards: 140,
  relics: {},
  equippedRelics: [],
  heroSubTab: 'shrine',
  dungeonSubTab: 'raid',
  selectedHeroModalIdx: 0,
  partySlots: [0],
  selectedPartySlot: -1,
  heroProg: [
    { lv: 1, stars: 1 },
    { lv: 1, stars: 1 },
    { lv: 1, stars: 1 },
    { lv: 1, stars: 1 },
    { lv: 1, stars: 1 },
    { lv: 1, stars: 1 },
    { lv: 1, stars: 1 },
    { lv: 1, stars: 1 },
    { lv: 1, stars: 1 },
    { lv: 1, stars: 1 },
    { lv: 1, stars: 1 },
    { lv: 1, stars: 1 },
    { lv: 1, stars: 1 },
    { lv: 1, stars: 1 },
    { lv: 1, stars: 1 },
    { lv: 1, stars: 1 },
    { lv: 1, stars: 1 },
    { lv: 1, stars: 1 },
    { lv: 1, stars: 1 },
    { lv: 1, stars: 1 },
    { lv: 1, stars: 1 },
    { lv: 1, stars: 1 }
  ],
  heroes: {},
  limitedHeroes: { seraphina: false, astralis: false, omega_zero: false, ignis: false, wuji: false, raijin: false, lyra: false, scarlet: false, shura: false, vesper: false, kross: false, arsene: false, fenris: false, noel: false, claire: false, belle: false },
  heroBannerPity: 0,
  heroBannerTotalPulls: 0,
  heroBannerFeatured: 'omega_zero',
  lastHeroBannerResults: [],
  xmasCookies: 0,
  xmasBannerPity: 0,
  xmasBannerTotalPulls: 0,
  xmasBannerFeatured: 'belle',
  lastXmasBannerResults: [],
  tamamo: { unlocked: false, duelCleared: false, foxSouls: 0 },
  yomi: { unlocked: false, duelCleared: false, oniCores: 0 },
  utsuro: { unlocked: false },
  login7d: { claimedDays: 0, lastClaimDate: '' },
  ftue: { done: false, step: 0, skipped: false },
  gfx: { lowFx: false, dmgPopups: true, fpsCap: 60 },
  dungeons: {
    gold_vault:     { tickets: 3, clearedTier: 0, selectedTier: 1 },
    boss_tower:     { tickets: 3, clearedTier: 0, selectedTier: 1 },
    survival_trial: { tickets: 3, clearedTier: 0, selectedTier: 1 }
  },
  xmasTower: { bestFloor: 0, climbFloor: 1, selectedFloor: 1, totalClears: 0 },
  worldBoss: { entries: 3, maxEntries: 3, bestDmg: 0, bestGrade: '-', dailyBestDmg: 0, totalRuns: 0, claimedGrades: [] },
  activeDungeon: null,
  lang: 'en',
  lastAfkClaimTs: Date.now(),
  missionTab: 'daily', // 'daily' | 'achievement'
  dailyDate: getLocalDateKey(),
  dailyChestClaimed: false,
  lifetime: {
    kills: 0,
    bosses: 0,
    summons: 0,
    switches: 0,
    dungeons: 0,
    upgrades: 0
  },
  dailyMissions: [
    { id: 'd1', stat: 'kills',    title: 'Defeat 30 Swarm Monsters',         target: 30, progress: 0, rewardGold: 10000, rewardDia: 150, claimed: false },
    { id: 'd2', stat: 'switches', title: 'Trigger Hero Switch 3x',        target: 3,  progress: 0, rewardGold: 12000, rewardDia: 180, claimed: false },
    { id: 'd3', stat: 'upgrades', title: 'Upgrade Growth / Hero 5x',       target: 5,  progress: 0, rewardGold: 12000, rewardDia: 180, claimed: false },
    { id: 'd4', stat: 'summons',  title: 'Summon 10x Gear in Shop',        target: 10, progress: 0, rewardGold: 15000, rewardDia: 220, claimed: false },
    { id: 'd5', stat: 'bossDng',  title: 'Clear 1 Boss or 1 Dungeon',    target: 1,  progress: 0, rewardGold: 20000, rewardDia: 300, claimed: false }
  ],
  achTiers: { kills: 0, bosses: 0, summons: 0, switches: 0, dungeons: 0, stars: 0 },
  missions: [
    { id: 'm1', title: 'Defeat 25 Swarm Monsters', desc: 'Slay monsters in the Arena', target: 25, rewardGold: 8000, rewardDia: 150, claimed: false },
    { id: 'm2', title: 'Trigger Hero Switch 3x', desc: 'Use SWITCH button or Spacebar', target: 3, progress: 0, rewardGold: 12000, rewardDia: 200, claimed: false },
    { id: 'm3', title: 'Defeat 1 Stage Boss', desc: 'Clear a Stage Boss battle', target: 1, progress: 0, rewardGold: 20000, rewardDia: 350, claimed: false }
  ]
};

function stageLabel() {
  return `CH ${state.chapter}-${state.subStage}`;
}

const CHAPTER_BIOMES = [
  {
    name: 'VOLCANIC LAVA CITADEL',
    arenaKey: 'arenaBg',
    skyKey: 'arenaCh1Sky',
    floorKey: 'arenaCh1Floor',
    horizonRatio: 0.384,
    floorMinYRatio: 0.48,
    skyHorizonAnchor: 0.87,
    emberColor: '#ff7a2f',
    meleeKey: 'enemyImp',
    meleeWalkKey: 'enemyImpWalk4f',
    meleeAtkKey: 'enemyImpAtk4f',
    hoverKey: 'enemyPhantom',
    hoverWalkKey: 'enemyPhantomWalk4f',
    hoverAtkKey: 'enemyPhantomAtk4f',
    bossKey: 'bossOverlord',
    bossWalkKey: 'bossOverlordWalk4f',
    bossAtkKey: 'bossOverlordAtk4f',
    bossName: 'OVERLORD BOSS',
    bossIcon: window.__A['boss_overlord.png']
  },
  {
    name: 'FROZEN GLACIER RUINS',
    arenaKey: 'arenaCh2',
    skyKey: 'arenaCh2Sky',
    floorKey: 'arenaCh2Floor',
    horizonRatio: 0.50,
    floorMinYRatio: 0.55,
    skyHorizonAnchor: 0.88,
    emberColor: '#d8f6ff',
    emberFall: true,
    meleeKey: 'enemyCh2Stalker',
    meleeWalkKey: 'enemyCh2StalkerWalk4f',
    meleeAtkKey: 'enemyCh2StalkerAtk4f',
    hoverKey: 'enemyCh2Wraith',
    hoverWalkKey: 'enemyCh2WraithWalk4f',
    hoverAtkKey: 'enemyCh2WraithAtk4f',
    bossKey: 'bossCh2Titan',
    bossWalkKey: 'bossCh2TitanWalk4f',
    bossAtkKey: 'bossCh2TitanAtk4f',
    bossName: 'FROST TITAN LORD',
    bossIcon: window.__A['boss_ch2_titan.png']
  },
  {
    name: 'CYBER NEON CITADEL',
    arenaKey: 'arenaCh3',
    skyKey: 'arenaCh3Sky',
    floorKey: 'arenaCh3Floor',
    horizonRatio: 0.361,
    floorMinYRatio: 0.56,
    skyHorizonAnchor: 0.86,
    emberColor: '#38f6ff',
    meleeKey: 'enemyCh3Striker',
    meleeWalkKey: 'enemyCh3StrikerWalk4f',
    meleeAtkKey: 'enemyCh3StrikerAtk4f',
    hoverKey: 'enemyCh3Sentinel',
    hoverWalkKey: 'enemyCh3SentinelWalk4f',
    hoverAtkKey: 'enemyCh3SentinelAtk4f',
    bossKey: 'bossCh3Omega',
    bossWalkKey: 'bossCh3OmegaWalk4f',
    bossAtkKey: 'bossCh3OmegaAtk4f',
    bossName: 'OMEGA CYBER OVERLORD',
    bossIcon: window.__A['boss_ch3_omega.png']
  }
];

function getCurrentBiome() {
  const idx = Math.max(0, state.chapter - 1) % CHAPTER_BIOMES.length;
  return CHAPTER_BIOMES[idx];
}

function getSurvivalGearTiers(tier) {
  if (tier >= 9) return ['lr_plus', 'god'];
  if (tier >= 7) return ['lr', 'lr_plus', 'god'];
  if (tier >= 6) return ['lr', 'lr_plus'];
  if (tier >= 5) return ['ur_plus', 'lr'];
  if (tier >= 4) return ['ur', 'ur_plus'];
  if (tier >= 3) return ['ssr', 'ur'];
  if (tier >= 2) return ['epic', 'ssr'];
  return ['rare', 'epic'];
}

const DUNGEON_MODES = [
  {
    id: 'gold_vault',
    name: 'GOLD VAULT',
    desc: 'Aurelius · Gold Farm (60s)',
    icon: window.__A['cur_gold.png'],
    rewardFn: (tier) => {
      const recCp = getDungeonRecCp('gold_vault', tier);
      return { gold: Math.round(recCp * 1.5), dia: 0, gear: false, gearCount: 0 };
    },
    targetFn: (tier) => Math.min(180, 65 + tier * 10)
  },
  {
    id: 'boss_tower',
    name: 'BOSS TOWER',
    desc: 'Malakor · Diamond Boss (60s)',
    icon: window.__A['cur_diamond.png'],
    rewardFn: (tier) => {
      const t = Math.max(1, Math.floor(tier || 1));
      const recCp = getDungeonRecCp('boss_tower', t);
      return { gold: Math.round(recCp * 0.55), dia: Math.round(500 * Math.pow(1.75, t - 1)), gear: false, gearCount: 0 };
    },
    targetFn: (tier) => 1
  },
  {
    id: 'survival_trial',
    name: 'SURVIVAL TRIAL',
    desc: 'Kagutsuchi · Survival + Gear (60s)',
    icon: window.__A['nav_dungeon.png'],
    rewardFn: (tier) => {
      const t = Math.max(1, Math.floor(tier || 1));
      const recCp = getDungeonRecCp('survival_trial', t);
      return {
        gold: Math.round(recCp * 0.85),
        dia: Math.round(280 * Math.pow(1.75, t - 1)),
        gear: true,
        gearCount: Math.min(5, 1 + Math.floor((t - 1) / 2))
      };
    },
    targetFn: (tier) => Math.min(200, 75 + tier * 10)
  }
];

let savedStageSnapshot = null;
