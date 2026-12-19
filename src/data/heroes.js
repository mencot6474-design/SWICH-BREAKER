// Stage-gated hero banner engine and data-driven hero roster catalog.
'use strict';

/* ===================== PER-HERO ROSTER & DATA-DRIVEN CATALOG ===================== */
/* === OPEN HERO BANNER ENGINE (NO STAGE LOCKS · ULTRA-RARE RATES + RESOURCE POOL) === */
const HERO_BANNER_TIERS = [
  { key: 'ssr',  label: 'SSR',  minStage: 1, baseRate: 10.0,  color: '#ffd95a' },
  { key: 'ur',   label: 'UR',   minStage: 1, baseRate: 1.0,   color: '#ff5277' },
  { key: 'ur+',  label: 'UR+',  minStage: 1, baseRate: 0.5,   color: '#45d4ff' },
  { key: 'lr',   label: 'LR',   minStage: 1, baseRate: 0.1,   color: '#4dffb8' },
  { key: 'lr+',  label: 'LR+',  minStage: 1, baseRate: 0.01,  color: '#ffaa44' },
  { key: 'god',  label: 'GOD',  minStage: 1, baseRate: 0.001, color: '#e879f9' }
];
const HERO_BANNER_LOOT_RATE = 88.389; // 100 - (10 + 1 + 0.5 + 0.1 + 0.01 + 0.001)
const HERO_BANNER_PITY_MAX = 5000;

function getHeroBannerPoolForTier(tierKey) {
  const pool = [];
  for (let i = 0; i < HERO_ROSTER.length; i++) {
    const h = HERO_ROSTER[i];
    if (h && h.tier === tierKey && h.bannerEligible !== false) pool.push(i);
  }
  return pool.length ? pool : [0];
}

function getHeroBannerRates(curStage) {
  const out = {};
  HERO_BANNER_TIERS.forEach(t => { out[t.key] = t.baseRate; });
  out.loot = HERO_BANNER_LOOT_RATE;
  return out;
}

function getHighestUnlockedHeroBannerTier(curStage) {
  return HERO_BANNER_TIERS[HERO_BANNER_TIERS.length - 1];
}

function unlockHeroByIndex(idx) {
  return unlockHero(idx);
}

function _rollHeroBannerResourceLoot() {
  const stg = Math.max(1, state.stage || 1);
  const roll = Math.random() * HERO_BANNER_LOOT_RATE;
  // 44.389% Gold Pouch | 28% Relic Shards | 10% Royal Gold Chest | 6% Dungeon Ticket
  if (roll < 44.389) {
    const goldAmt = Math.round((6500 + stg * 450) * (0.9 + Math.random() * 0.25));
    state.gold += goldAmt;
    return {
      kind: 'resource',
      name: 'GOLD POUCH',
      tier: 'GOLD',
      tierKey: 'common',
      color: '#ffd95a',
      portrait: window.__A['cur_gold.png'],
      badge: `+${fmtNum(goldAmt)} G`
    };
  }
  if (roll < 72.389) {
    const shardAmt = 20 + Math.floor(Math.random() * 21); // 20–40 Relic Shards
    state.relicShards = (state.relicShards || 0) + shardAmt;
    return {
      kind: 'resource',
      name: 'RELIC SHARDS',
      tier: 'SHARD',
      tierKey: 'rare',
      color: '#5df2ff',
      portrait: window.__A['ico_oni_core.png'],
      badge: `+${shardAmt} SHARD`
    };
  }
  if (roll < 82.389) {
    const chestGold = Math.round((18000 + stg * 900) * (0.95 + Math.random() * 0.2));
    state.gold += chestGold;
    return {
      kind: 'resource',
      name: 'ROYAL CHEST',
      tier: 'CHEST',
      tierKey: 'epic',
      color: '#d59bff',
      portrait: window.__A['ico_afk_chest.png'],
      badge: `+${fmtNum(chestGold)} G`
    };
  }
  const dKeys = Object.keys(state.dungeons || {});
  const openKeys = dKeys.filter(k => (state.dungeons[k].tickets || 0) < 10);
  if (openKeys.length > 0) {
    const pickK = openKeys[Math.floor(Math.random() * openKeys.length)];
    state.dungeons[pickK].tickets = Math.min(10, (state.dungeons[pickK].tickets || 0) + 1);
    return {
      kind: 'resource',
      name: 'DUNGEON KEY',
      tier: 'TICKET',
      tierKey: 'epic',
      color: '#66ffb8',
      portrait: window.__A['ico_ticket.png'],
      badge: '+1 TICKET'
    };
  }
  const fallbackShards = 45;
  state.relicShards = (state.relicShards || 0) + fallbackShards;
  return {
    kind: 'resource',
    name: 'RELIC SHARDS',
    tier: 'SHARD',
    tierKey: 'epic',
    color: '#5df2ff',
    portrait: window.__A['ico_oni_core.png'],
    badge: `+${fallbackShards} SHARD`
  };
}

function doHeroBannerPull(times, costDia) {
  if (state.diamond < costDia) {
    showToast('Not enough Diamonds!');
    return;
  }
  const _execPull = (srv) => {
    if (!srv || !srv.serverAuthoritative) {
      state.diamond -= costDia;
    }
    const rates = getHeroBannerRates(state.stage);
    const rollOrder = ['god', 'lr+', 'lr', 'ur+', 'ur', 'ssr'];
    const godPool = getHeroBannerPoolForTier('god');
    let featuredGodIdx = HERO_ROSTER.findIndex(
      h => h && h.id === state.heroBannerFeatured && h.tier === 'god' && h.bannerEligible !== false
    );
    if (featuredGodIdx < 0 && godPool.length > 0 && HERO_ROSTER[godPool[0]] && HERO_ROSTER[godPool[0]].tier === 'god') {
      featuredGodIdx = godPool[0];
      state.heroBannerFeatured = HERO_ROSTER[featuredGodIdx].id;
    }
    const otherGodIdxs = godPool.filter(idx => idx !== featuredGodIdx);
    const results = [];
    let gotLimited = false;

    for (let i = 0; i < times; i++) {
      state.heroBannerTotalPulls = (state.heroBannerTotalPulls || 0) + 1;
      state.heroBannerPity = (state.heroBannerPity || 0) + 1;
      let pickedTierObj = null;
      const hitGodPity = state.heroBannerPity >= HERO_BANNER_PITY_MAX;

      if (hitGodPity) {
        pickedTierObj = HERO_BANNER_TIERS.find(t => t.key === 'god') || HERO_BANNER_TIERS[HERO_BANNER_TIERS.length - 1];
        state.heroBannerPity = 0;
      } else {
        let r = Math.random() * 100;
        for (const tk of rollOrder) {
          const p = rates[tk] || 0;
          if (p <= 0) continue;
          if (r < p) {
            pickedTierObj = HERO_BANNER_TIERS.find(t => t.key === tk);
            break;
          }
          r -= p;
        }
        if (pickedTierObj && pickedTierObj.key === 'god') {
          state.heroBannerPity = 0;
        }
      }

      if (!pickedTierObj) {
        results.push(_rollHeroBannerResourceLoot());
        continue;
      }

      let heroIdx;
      if (pickedTierObj.key === 'god' && featuredGodIdx >= 0) {
        if (hitGodPity || otherGodIdxs.length === 0 || Math.random() < 0.75) {
          heroIdx = featuredGodIdx;
        } else {
          heroIdx = otherGodIdxs[Math.floor(Math.random() * otherGodIdxs.length)];
        }
      } else {
        const pool = getHeroBannerPoolForTier(pickedTierObj.key);
        heroIdx = pool[Math.floor(Math.random() * pool.length)];
      }
      const hero = HERO_ROSTER[heroIdx];
      const wasUnlocked = isHeroUnlocked(heroIdx);
      let rewardBadge = '';

      if (!wasUnlocked) {
        unlockHeroByIndex(heroIdx);
        rewardBadge = 'NEW HERO!';
        if (hero.unlock && hero.unlock.type === 'banner') gotLimited = true;
      } else {
        const hp = ensureHeroRecord(heroIdx);
        if (hp.stars < 5) {
          hp.dupes = (hp.dupes || 0) + 1;
          const req = typeof heroAwakenDupeReq === 'function' ? heroAwakenDupeReq(hp.stars) : ([0, 1, 2, 3, 5, 0][hp.stars] || 1);
          rewardBadge = hp.dupes >= req
            ? `READY ${hp.stars + 1}★ (${hp.dupes}/${req})`
            : `+1 DUPE (${hp.dupes}/${req})`;
        } else {
          hp.lv += 2;
          state.relicShards = (state.relicShards || 0) + 35;
          rewardBadge = '+2 LV · +35 SHARD';
        }
      }

      results.push({
        kind: 'hero',
        heroIdx,
        name: hero.name,
        tier: pickedTierObj.label,
        color: pickedTierObj.color,
        portrait: hero.portrait,
        tintFilter: hero.tintFilter || '',
        badge: rewardBadge
      });
    }

    if (srv && srv.serverAuthoritative && typeof SupabaseOnline !== 'undefined') {
      SupabaseOnline.applyServerWallet(srv);
    }
    state.lastHeroBannerResults = results;
    if (typeof invalidateStatsCache === 'function') invalidateStatsCache();
    addQuestProgress('summon', times);
    recordActivity('summons', times);
    saveGameState();
    syncHud();
    if (typeof updateNavBadges === 'function') updateNavBadges();
    if (typeof rebuildSquadStrip === 'function') rebuildSquadStrip();
    if (gotLimited && typeof playResonanceSfx === 'function') playResonanceSfx(3, true);
    else playSfx('burst');
    renderModalContent('shop');
    if (typeof openHeroSummonRevealPopup === 'function') {
      openHeroSummonRevealPopup(results, times, false, (t, c) => doHeroBannerPull(t, c));
    }
  };
  if (typeof SupabaseOnline !== 'undefined' && SupabaseOnline.isOnlineReady()) {
    SupabaseOnline.spendVerified('hero_banner', { diamond: costDia }, { pulls: times }, _execPull);
  } else {
    _execPull({ serverAuthoritative: false });
  }
}

/* === CHRISTMAS 2026 LIMITED EVENT BANNER (X-MAS COOKIE CURRENCY · EXCLUSIVE XMAS 20× HEROES: FENRIS, NOEL, CLAIRE & BELLE) === */
const XMAS_BANNER_COST_1 = 100;
const XMAS_BANNER_COST_10 = 900;
const XMAS_BANNER_PITY_MAX = 10000;
const XMAS_BANNER_XMAS_RATE = 0.0001; // 0.0001% limited XMAS tier rate (10× rarer than GOD 0.001%)
const XMAS_BANNER_LOOT_RATE = 88.3889; // 100 - (10 + 1 + 0.5 + 0.1 + 0.01 + 0.001 + 0.0001)
const XMAS_BANNER_HERO_IDS = ['fenris', 'noel', 'claire', 'belle'];
const XMAS_BANNER_HERO_ID = 'belle';

function getXmasBannerRates() {
  const out = { xmas: XMAS_BANNER_XMAS_RATE };
  HERO_BANNER_TIERS.forEach(t => { out[t.key] = t.baseRate; });
  out.loot = XMAS_BANNER_LOOT_RATE;
  return out;
}

function getXmasBannerFeaturedId() {
  const cur = (typeof state !== 'undefined' && state && state.xmasBannerFeatured) || XMAS_BANNER_HERO_ID;
  return XMAS_BANNER_HERO_IDS.includes(cur) ? cur : XMAS_BANNER_HERO_ID;
}

function _rollXmasBannerBonusLoot() {
  const stg = Math.max(1, state.stage || 1);
  const r = Math.random() * 100;
  if (r < 42) {
    const shards = 28 + Math.floor(Math.random() * 25);
    state.relicShards = (state.relicShards || 0) + shards;
    return { kind: 'resource', name: 'FROST SHARDS', tier: 'SHARD', tierKey: 'rare', color: '#6beeff', portrait: window.__A['ico_oni_core.png'], badge: `+${shards} SHARD` };
  }
  if (r < 72) {
    const goldAmt = Math.round((getStageRecCp(stg) * 0.45) * (0.9 + Math.random() * 0.25));
    state.gold += goldAmt;
    return { kind: 'resource', name: 'WINTER GOLD', tier: 'GOLD', tierKey: 'common', color: '#ffd95a', portrait: window.__A['cur_gold.png'], badge: `+${fmtNum(goldAmt)} G` };
  }
  if (r < 90) {
    const diaAmt = 140 + Math.floor(Math.random() * 111);
    state.diamond += diaAmt;
    return { kind: 'resource', name: 'FROST GEMS', tier: 'DIA', tierKey: 'epic', color: '#67e8f9', portrait: window.__A['cur_diamond.png'], badge: `+${diaAmt} DIA` };
  }
  const bonusCookies = 45 + Math.floor(Math.random() * 36);
  state.xmasCookies = (state.xmasCookies || 0) + bonusCookies;
  return { kind: 'resource', name: 'COOKIE JACKPOT', tier: 'EVENT', tierKey: 'epic', color: '#ff7b9c', portrait: window.__A['cur_xmas_cookie.png'], badge: `+${bonusCookies} COOKIE` };
}

function doXmasBannerPull(times) {
  const pullCount = times === 10 ? 10 : 1;
  const cost = pullCount === 10 ? XMAS_BANNER_COST_10 : XMAS_BANNER_COST_1;
  if ((state.xmasCookies || 0) < cost) {
    showToast(`Not enough X-Mas Cookies (${cost} required)! Farm Christmas Infinite Tower.`);
    return;
  }
  const _execXmasPull = (srv) => {
    if (!srv || !srv.serverAuthoritative) {
      state.xmasCookies -= cost;
    }
    const featuredId = getXmasBannerFeaturedId();
    const featuredIdx = HERO_ROSTER.findIndex(h => h && h.id === featuredId);
    const otherXmasIdxs = XMAS_BANNER_HERO_IDS
      .filter(id => id !== featuredId)
      .map(id => HERO_ROSTER.findIndex(h => h && h.id === id))
      .filter(i => i >= 0);
    const xRates = getXmasBannerRates();
    const stdRollOrder = ['god', 'lr+', 'lr', 'ur+', 'ur', 'ssr'];
    const results = [];
    let gotApex = false;

    for (let i = 0; i < pullCount; i++) {
      state.xmasBannerTotalPulls = (state.xmasBannerTotalPulls || 0) + 1;
      state.xmasBannerPity = (state.xmasBannerPity || 0) + 1;

      let pickedIdx = -1;
      let pickedTierLbl = 'XMAS';
      let pickedColor = '#38f2c8';

      const hitPity = state.xmasBannerPity >= XMAS_BANNER_PITY_MAX;
      let roll = Math.random() * 100;

      if (featuredIdx >= 0 && (hitPity || roll < xRates.xmas)) {
        if (hitPity || otherXmasIdxs.length === 0 || Math.random() < 0.75) {
          pickedIdx = featuredIdx;
        } else {
          pickedIdx = otherXmasIdxs[Math.floor(Math.random() * otherXmasIdxs.length)];
        }
        pickedTierLbl = 'XMAS';
        pickedColor = (HERO_ROSTER[pickedIdx] && HERO_ROSTER[pickedIdx].entryColor) || '#38f2c8';
        state.xmasBannerPity = 0;
        gotApex = true;
      } else {
        roll -= xRates.xmas;
        for (const tk of stdRollOrder) {
          const p = xRates[tk] || 0;
          if (p <= 0) continue;
          if (roll < p) {
            const tObj = HERO_BANNER_TIERS.find(t => t.key === tk);
            const pool = getHeroBannerPoolForTier(tk);
            pickedIdx = pool[Math.floor(Math.random() * pool.length)];
            pickedTierLbl = tObj ? tObj.label : tk.toUpperCase();
            pickedColor = tObj ? tObj.color : '#ffd95a';
            if (tk === 'god' || tk === 'lr+') gotApex = true;
            break;
          }
          roll -= p;
        }
      }

      if (pickedIdx < 0) {
        results.push(_rollXmasBannerBonusLoot());
        continue;
      }

      const hero = HERO_ROSTER[pickedIdx];
      const wasUnlocked = isHeroUnlocked(pickedIdx);
      let rewardBadge = '';
      if (!wasUnlocked) {
        unlockHeroByIndex(pickedIdx);
        rewardBadge = 'NEW HERO!';
      } else {
        const hp = ensureHeroRecord(pickedIdx);
        if (hp.stars < 5) {
          hp.dupes = (hp.dupes || 0) + 1;
          const req = typeof heroAwakenDupeReq === 'function' ? heroAwakenDupeReq(hp.stars) : ([0, 1, 2, 3, 5, 0][hp.stars] || 1);
          rewardBadge = hp.dupes >= req ? `READY ${hp.stars + 1}★ (${hp.dupes}/${req})` : `+1 DUPE (${hp.dupes}/${req})`;
        } else {
          hp.lv += 2;
          state.relicShards = (state.relicShards || 0) + 50;
          rewardBadge = '+2 LV · +50 SHARD';
        }
      }
      results.push({
        kind: 'hero',
        heroIdx: pickedIdx,
        name: hero.name,
        tier: pickedTierLbl,
        color: pickedColor,
        portrait: hero.portrait,
        tintFilter: hero.tintFilter || '',
        badge: rewardBadge
      });
    }

    if (srv && srv.serverAuthoritative && typeof SupabaseOnline !== 'undefined') {
      SupabaseOnline.applyServerWallet(srv);
    }
    state.lastXmasBannerResults = results;
    if (typeof invalidateStatsCache === 'function') invalidateStatsCache();
    addQuestProgress('summon', pullCount);
    recordActivity('summons', pullCount);
    saveGameState();
    syncHud();
    if (typeof updateNavBadges === 'function') updateNavBadges();
    if (typeof rebuildSquadStrip === 'function') rebuildSquadStrip();
    if (gotApex && typeof playResonanceSfx === 'function') playResonanceSfx(3, true);
    else playSfx('burst');
    renderModalContent('shop');
    if (typeof openHeroSummonRevealPopup === 'function') {
      openHeroSummonRevealPopup(results, pullCount, false, (t) => doXmasBannerPull(t), {
        currency: 'xmas_cookie',
        balance: state.xmasCookies || 0,
        cost1: XMAS_BANNER_COST_1,
        cost10: XMAS_BANNER_COST_10,
        icon: window.__A['cur_xmas_cookie.png'],
        unit: ' COOKIE'
      });
    }
  };
  if (typeof SupabaseOnline !== 'undefined' && SupabaseOnline.isOnlineReady()) {
    SupabaseOnline.spendVerified('xmas_banner', { xmasCookies: cost }, { pulls: pullCount }, _execXmasPull);
  } else {
    _execXmasPull({ serverAuthoritative: false });
  }
}

const HERO_FACTIONS = [
  {
    id: 'vanguard', name: 'ECLIPSE VANGUARD', short: 'VANGUARD', color: '#b975ff',
    milestones: [
      { count: 2, label: '+15% Crit DMG · +8% Haste', bonus: { critDmg: 0.15, haste: 0.08 } },
      { count: 3, label: '+25% ATK · +20% Max HP',    bonus: { atkPct: 0.25, hpPct: 0.20 } }
    ]
  },
  {
    id: 'shrine', name: 'SPIRIT & VOID', short: 'SHRINE', color: '#ff66a3',
    milestones: [
      { count: 2, label: '+20% Gold · +20% Crit DMG', bonus: { goldPct: 0.20, critDmg: 0.20 } },
      { count: 3, label: '+30% ATK · +25% Boss DMG',  bonus: { atkPct: 0.30, bossDmg: 0.25 } }
    ]
  },
  {
    id: 'pantheon', name: 'APEX PANTHEON', short: 'PANTHEON', color: '#ffd95a',
    milestones: [
      { count: 2, label: '+25% ATK · +25% Boss DMG',            bonus: { atkPct: 0.25, bossDmg: 0.25 } },
      { count: 3, label: '+45% ATK · +35% HP · +10% Haste',     bonus: { atkPct: 0.45, hpPct: 0.35, haste: 0.10 } }
    ]
  }
];
const HERO_FACTION_MAP = Object.fromEntries(HERO_FACTIONS.map(f => [f.id, f]));

const DEFAULT_HERO_SCALE = { idle: 0.62, run: 0.62, burst: 0.60, footPad: { idle: 6, run: 6, burst: 6 } };

const HERO_ROSTER = [
  {
    id: 'zack',
    name: 'ZACK',
    role: 'SMOKE MARTIAL ARTS',
    faction: 'vanguard',
    tier: 'ssr',
    unlock: { type: 'starter' },
    portrait: window.__A['zack_portrait.png'],
    tintFilter: '',
    auraColor: 'rgba(185, 117, 255, 0.85)',
    isDemoRig: false,
    sprites: { idle: 'zackIdle', run: 'zackRun', combo: 'zackCombo', burst: 'zackBurst' },
    frameCounts: { idle: 4, run: 4, burst: 4 },
    scaleCfg: { idle: 0.59, run: 0.59, burst: 0.61, footPad: { idle: 6, run: 6, burst: 8 } },
    bonuses: { squad: {}, active: {} },
    passives: [
      { starReq: 2, name: 'SMOKE OVERDRIVE', desc: 'Squad +15% Crit DMG · Active Zack: +12% Crit Rate', squad: { critDmg: 0.15 }, active: { crit: 0.12 } },
      { starReq: 4, name: 'PHANTOM FURY',    desc: 'Squad +25% ATK · Active Zack: +20% Attack Speed',   squad: { atkPct: 0.25 }, active: { spd: 0.20 } }
    ],
    entryTitle: 'SMOKE OVERDRIVE!',
    entryColor: '#b975ff',
    entryKind: 'smoke_nova',
    skills: [
      { id: 'smoke', key: '1', name: 'Smoke Palm Wave', icon: window.__A['skill_slash.png'], cd: 3.5, timer: 0.3, mult: 2.1, count: 2 },
      { id: 'thunder', key: '2', name: 'Haze Uppercut', icon: window.__A['skill_lightning.png'], cd: 5.0, timer: 1.2, mult: 2.5, count: 4 },
      { id: 'kunai', key: '3', name: 'Phantom Kunai', icon: window.__A['skill_kunai.png'], cd: 4.2, timer: 2.0, mult: 2.2, count: 4 },
      { id: 'meteor', key: '4', name: 'Ashen Meteor', icon: window.__A['skill_meteor.png'], cd: 7.8, timer: 3.2, mult: 3.8, count: 1 },
      { id: 'aegis', key: '5', name: 'Smoke Cloak', icon: window.__A['skill_shield.png'], cd: 9.5, timer: 4.4, shieldPct: 0.45 }
    ]
  },
  {
    id: 'kronos',
    name: 'KRONOS',
    shortName: 'KRONOS',
    role: 'CRIMSON CLOCKWORK MAGE',
    faction: 'vanguard',
    tier: 'ssr',
    unlock: { type: 'stage', stageReq: 3, label: 'CH 1-3' },
    portrait: window.__A['kronos_portrait.png'],
    tintFilter: '',
    auraColor: 'rgba(255, 56, 92, 0.92)',
    isDemoRig: false,
    attackRange: 148,
    sprites: { idle: 'kronosIdle', run: 'kronosRun', burst: 'kronosBurst' },
    frameCounts: { idle: 4, run: 4, burst: 4 },
    scaleCfg: { idle: 0.59, run: 0.59, burst: 0.56, footPad: { idle: 6, run: 6, burst: 6 } },
    bonuses: { squad: {}, active: {} },
    passives: [
      { starReq: 2, name: 'CHRONO MASTERY', desc: 'Squad +10% Skill Haste · Active Kronos: +15% Extra CDR', squad: { haste: 0.10 }, active: { cdr: 0.15 } },
      { starReq: 4, name: 'ETERNAL DOMAIN', desc: 'Squad +25% ATK · Active Kronos: +25% Skill DMG',         squad: { atkPct: 0.25 }, active: { atkPct: 0.25 } }
    ],
    entryTitle: 'TIME STOP: EXECUTION!',
    entryColor: '#ff385c',
    entryKind: 'time_stop_domain',
    skills: [
      { id: 'chrono_slash', key: '1', name: 'Chrono Scythe', icon: window.__A['skill_k_scythe.png'], cd: 3.2, timer: 0.0 },
      { id: 'chrono_rift', key: '2', name: 'Temporal Well', icon: window.__A['skill_k_well.png'], cd: 4.8, timer: 0.0 },
      { id: 'chrono_chains', key: '3', name: 'Chrono Chains', icon: window.__A['skill_k_chains.png'], cd: 4.4, timer: 0.0 },
      { id: 'chrono_hourglass', key: '4', name: 'Crimson Hourglass', icon: window.__A['skill_k_hourglass.png'], cd: 7.2, timer: 0.0 },
      { id: 'chrono_rewind', key: '5', name: 'Rewind Aura', icon: window.__A['skill_k_rewind.png'], cd: 9.2, timer: 0.0 }
    ]
  },
  {
    id: 'kael',
    name: 'KAEL',
    shortName: 'KAEL',
    role: 'BONE NECRO-LANCER',
    faction: 'vanguard',
    tier: 'ssr',
    unlock: { type: 'stage', stageReq: 8, label: 'CH 1-8' },
    portrait: window.__A['kael_portrait.png'],
    tintFilter: '',
    auraColor: 'rgba(136, 114, 255, 0.94)',
    isDemoRig: false,
    attackRange: 120,
    sprites: { idle: 'kaelIdle', run: 'kaelRun', combo: 'kaelCombo', burst: 'kaelBurst' },
    frameCounts: { idle: 4, run: 4, burst: 4 },
    scaleCfg: { idle: 0.59, run: 0.58, burst: 0.56, footPad: { idle: 6, run: 6, burst: 6 } },
    bonuses: { squad: {}, active: {} },
    passives: [
      { starReq: 2, name: 'NECRO SIPHON',     desc: 'Squad +20% Max HP · Active Kael: 6% Permanent Lifesteal', squad: { hpPct: 0.20 }, active: { lifesteal: 0.06 } },
      { starReq: 4, name: 'DRAGON SOVEREIGN', desc: 'Squad +30% ATK · Active Kael: +30% Bone Skill DMG',       squad: { atkPct: 0.30 }, active: { atkPct: 0.30 } }
    ],
    entryTitle: 'BONE DRAGON ROAR!',
    entryColor: '#a89cff',
    entryKind: 'bone_dragon_roar',
    skills: [
      { id: 'kael_cleave', key: '1', name: 'Bone Cleave', icon: window.__A['skill_kael_cleave.png'], cd: 3.2, timer: 0.0 },
      { id: 'kael_spikes', key: '2', name: 'Ossuary Spikes', icon: window.__A['skill_kael_spikes.png'], cd: 4.6, timer: 0.0 },
      { id: 'kael_ribcage', key: '3', name: 'Skeletal Grasp', icon: window.__A['skill_kael_ribcage.png'], cd: 5.4, timer: 0.0 },
      { id: 'kael_breath', key: '4', name: 'Dragon Pillar', icon: window.__A['skill_kael_breath.png'], cd: 7.2, timer: 0.0 },
      { id: 'kael_carapace', key: '5', name: 'Bone Carapace', icon: window.__A['skill_kael_carapace.png'], cd: 9.0, timer: 0.0 }
    ]
  },
  {
    id: 'tamamo',
    name: 'TAMAMO',
    shortName: 'TAMAMO',
    role: 'KITSUNE-X · SPIRIT BOW',
    faction: 'shrine',
    tier: 'ur',
    unlock: { type: 'banner', minStage: 1, label: 'HERO BANNER' },
    portrait: window.__A['tamamo_portrait.png'],
    tintFilter: '',
    auraColor: 'rgba(93, 242, 255, 0.94)',
    isDemoRig: false,
    attackRange: 115,
    sprites: { idle: 'tamamoIdle', run: 'tamamoRun', burst: 'tamamoBurst' },
    frameCounts: { idle: 4, run: 4, burst: 4 },
    scaleCfg: { idle: 0.59, run: 0.59, burst: 0.56, footPad: { idle: 6, run: 6, burst: 6 } },
    bonuses: {
      squad: { atkPct: 0.18, hpPct: 0.15 },
      active: { atkPct: 0.35, hpPct: 0.25, crit: 0.10, spd: 0.14, cdr: 0.08 }
    },
    passives: [
      { starReq: 2, name: 'SHIDE RESONANCE',     desc: 'Squad +20% Crit DMG · Active Tamamo: +18% Crit Rate',     squad: { critDmg: 0.20 }, active: { crit: 0.18 } },
      { starReq: 4, name: 'NINE-TAIL SOVEREIGN', desc: 'Squad +35% ATK · Active Tamamo: +35% Spirit Bow DMG',     squad: { atkPct: 0.35 },  active: { atkPct: 0.35 } }
    ],
    entryTitle: 'NINE-TAIL SPIRIT BARRAGE!',
    entryColor: '#5df2ff',
    entryKind: 'nine_tail_barrage',
    skills: [
      { id: 'tamamo_shot',     key: '1', name: 'Crimson Spirit Shot',  icon: window.__A['ico_tamamo_1.png'], cd: 2.8, timer: 0.0 },
      { id: 'tamamo_rain',     key: '2', name: 'Shide Talisman Rain',  icon: window.__A['ico_tamamo_2.png'], cd: 4.5, timer: 0.0 },
      { id: 'tamamo_torii',    key: '3', name: 'Torii Spirit Pillar',  icon: window.__A['ico_tamamo_3.png'], cd: 5.6, timer: 0.0 },
      { id: 'tamamo_ward',     key: '4', name: 'Kitsune Foxfire Ward', icon: window.__A['ico_tamamo_4.png'], cd: 8.5, timer: 0.0 },
      { id: 'tamamo_ninetail', key: '5', name: 'Nine-Tail Sovereign',  icon: window.__A['ico_tamamo_5.png'], cd: 10.0, timer: 0.0 }
    ]
  },
  {
    id: 'yomi',
    name: 'YOMI',
    shortName: 'YOMI',
    role: 'JADE INK ONI · SPECTRAL ODACHI',
    faction: 'shrine',
    tier: 'ur',
    unlock: { type: 'banner', minStage: 1, label: 'HERO BANNER' },
    portrait: window.__A['yomi_portrait.png'],
    tintFilter: '',
    auraColor: 'rgba(138, 216, 255, 0.94)',
    isDemoRig: false,
    attackRange: 135,
    sprites: { idle: 'yomiIdle', run: 'yomiRun', burst: 'yomiBurst' },
    frameCounts: { idle: 4, run: 4, burst: 4 },
    scaleCfg: { idle: 0.59, run: 0.59, burst: 0.56, footPad: { idle: 6, run: 6, burst: 8 } },
    bonuses: {
      squad: { atkPct: 0.20, hpPct: 0.15 },
      active: { atkPct: 0.38, hpPct: 0.25, crit: 0.10, spd: 0.14 }
    },
    passives: [
      { starReq: 2, name: 'JADE INK RESONANCE',  desc: 'Squad +22% Crit DMG · Active Yomi: +18% Crit Rate & +12% Haste', squad: { critDmg: 0.22 }, active: { crit: 0.18, cdr: 0.12 } },
      { starReq: 4, name: 'ONI ECLIPSE MASTERY', desc: 'Squad +35% ATK · Active Yomi: +38% Odachi DMG & +12% Lifesteal', squad: { atkPct: 0.35 },  active: { atkPct: 0.38, lifesteal: 0.12 } }
    ],
    entryTitle: 'YOMI INK ECLIPSE!',
    entryColor: '#8ad8ff',
    entryKind: 'yomi_ink_eclipse',
    skills: [
      { id: 'yomi_iaido',   key: '1', name: 'Ink Iaido Wave',   icon: window.__A['ico_yomi_1.png'], cd: 2.8, timer: 0.0 },
      { id: 'yomi_lotus',   key: '2', name: 'Jade Ink Lotus',   icon: window.__A['ico_yomi_2.png'], cd: 4.6, timer: 0.0 },
      { id: 'yomi_dragon',  key: '3', name: 'Ink Spirit Dragon',icon: window.__A['ico_yomi_3.png'], cd: 6.4, timer: 0.0 },
      { id: 'yomi_shroud',  key: '4', name: 'Oni Ink Shroud',   icon: window.__A['ico_yomi_4.png'], cd: 8.5, timer: 0.0 },
      { id: 'yomi_eclipse', key: '5', name: 'Yomi Ink Eclipse', icon: window.__A['ico_yomi_5.png'], cd: 10.5, timer: 0.0 }
    ]
  },
  {
    id: 'utsuro',
    name: 'UTSURO',
    shortName: 'UTSURO',
    role: 'HOLLOW INCARNATE · VOID KATANA',
    faction: 'shrine',
    tier: 'ur+',
    unlock: { type: 'event7d', label: '7D EVENT' },
    portrait: window.__A['utsuro_portrait.png'],
    tintFilter: '',
    auraColor: 'rgba(245, 196, 94, 0.94)',
    isDemoRig: false,
    attackRange: 145,
    sprites: { idle: 'utsuroIdle', run: 'utsuroRun', burst: 'utsuroBurst' },
    frameCounts: { idle: 4, run: 4, burst: 4 },
    scaleCfg: { idle: 0.59, run: 0.59, burst: 0.56, footPad: { idle: 6, run: 6, burst: 8 } },
    bonuses: {
      squad: { atkPct: 0.26, hpPct: 0.22 },
      active: { atkPct: 0.48, hpPct: 0.35, crit: 0.14, spd: 0.18 }
    },
    passives: [
      { starReq: 2, name: 'HOLLOW LIGHTNING', desc: 'Squad +25% Crit DMG · Active Utsuro: +20% Crit Rate & +15% Haste', squad: { critDmg: 0.25 }, active: { crit: 0.20, cdr: 0.15 } },
      { starReq: 4, name: 'VOID INCARNATE',   desc: 'Squad +42% ATK · Active Utsuro: +45% Void Katana DMG & +15% Lifesteal', squad: { atkPct: 0.42 }, active: { atkPct: 0.45, lifesteal: 0.15 } }
    ],
    entryTitle: 'NAMELESS VOID ECLIPSE!',
    entryColor: '#f5c45e',
    entryKind: 'utsuro_void_eclipse',
    skills: [
      { id: 'utsuro_slash',   key: '1', name: 'Crimson Void Iaido',   icon: window.__A['ico_utsuro_1.png'], cd: 2.6, timer: 0.0 },
      { id: 'utsuro_thunder', key: '2', name: 'Hollow Crimson Bolt',  icon: window.__A['ico_utsuro_2.png'], cd: 4.4, timer: 0.0 },
      { id: 'utsuro_rift',    key: '3', name: 'Abyssal Bone Rift',    icon: window.__A['ico_utsuro_3.png'], cd: 6.2, timer: 0.0 },
      { id: 'utsuro_aegis',   key: '4', name: 'Hollow Exoskeleton',   icon: window.__A['ico_utsuro_4.png'], cd: 8.5, timer: 0.0 },
      { id: 'utsuro_eclipse', key: '5', name: 'Nameless Void Eclipse',icon: window.__A['ico_utsuro_5.png'], cd: 10.5, timer: 0.0 }
    ]
  },
  {
    id: 'seraphina',
    name: 'SERAPH',
    shortName: 'SERAPH',
    role: 'VOID-HALO ARCHON · CRYSTAL KATANA',
    faction: 'pantheon',
    tier: 'lr',
    unlock: { type: 'banner', minStage: 1, label: 'HERO BANNER' },
    portrait: window.__A['seraphina_portrait.png'],
    tintFilter: '',
    auraColor: 'rgba(192, 132, 252, 0.96)',
    isDemoRig: false,
    attackRange: 155,
    sprites: { idle: 'seraphinaIdle', run: 'seraphinaRun', burst: 'seraphinaBurst' },
    frameCounts: { idle: 4, run: 4, burst: 4 },
    scaleCfg: { idle: 0.61, run: 0.64, burst: 0.61, footPad: { idle: 6, run: 6, burst: 6 } },
    bonuses: {
      squad: { atkPct: 0.34, hpPct: 0.28 },
      active: { atkPct: 0.58, hpPct: 0.42, crit: 0.16, spd: 0.20, cdr: 0.12 }
    },
    passives: [
      { starReq: 2, name: 'CRYSTAL HALO',   desc: 'Squad +30% Crit DMG · Active Seraph: +22% Crit Rate & Void Piercing', squad: { critDmg: 0.30 }, active: { crit: 0.22 } },
      { starReq: 4, name: 'ARCHON SOVEREIGN',desc: 'Squad +52% ATK · Active Seraph: +50% Katana DMG & Boss Execute',    squad: { atkPct: 0.52 },  active: { atkPct: 0.50, lifesteal: 0.15 } }
    ],
    entryTitle: 'CRYSTAL JUDGMENT ECLIPSE!',
    entryColor: '#c084fc',
    entryKind: 'seraph_judgment',
    skills: [
      { id: 'seraph_lance',   key: '1', name: 'Crystal Blade Wave',    icon: window.__A['ico_seraph_1.png'], cd: 2.5, timer: 0.0 },
      { id: 'seraph_dive',    key: '2', name: 'Void-Bolt Blitz',       icon: window.__A['ico_seraph_2.png'], cd: 4.2, timer: 0.0 },
      { id: 'seraph_chains',  key: '3', name: 'Crystal Spire Eruption',icon: window.__A['ico_seraph_3.png'], cd: 5.8, timer: 0.0 },
      { id: 'seraph_aegis',   key: '4', name: 'Arcane Halo Ward',      icon: window.__A['ico_seraph_4.png'], cd: 8.2, timer: 0.0 },
      { id: 'seraph_verdict', key: '5', name: 'Crystal Singularity',   icon: window.__A['ico_seraph_5.png'], cd: 10.0, timer: 0.0 }
    ]
  },
  {
    id: 'astralis',
    name: 'ASTRALIS',
    shortName: 'ASTRAL',
    role: 'GILDED CYBER-EDGE SOVEREIGN',
    faction: 'pantheon',
    tier: 'lr+',
    unlock: { type: 'banner', minStage: 1, label: 'HERO BANNER' },
    portrait: window.__A['astralis_portrait.png'],
    tintFilter: '',
    auraColor: 'rgba(255, 204, 72, 0.96)',
    isDemoRig: false,
    attackRange: 135,
    sprites: { idle: 'astralisIdle', run: 'astralisRun', burst: 'astralisBurst' },
    frameCounts: { idle: 4, run: 4, burst: 4 },
    scaleCfg: { idle: 0.58, run: 0.62, burst: 0.65, footPad: { idle: 6, run: 6, burst: 6 } },
    bonuses: {
      squad: { atkPct: 0.44, hpPct: 0.34, haste: 0.10 },
      active: { atkPct: 0.70, hpPct: 0.48, crit: 0.18, spd: 0.22 }
    },
    passives: [
      { starReq: 2, name: 'EVENT HORIZON',  desc: 'Squad +40% Crit DMG & +10% Haste · Active Astralis: Gravity Pull',          squad: { critDmg: 0.40 }, active: { crit: 0.24, cdr: 0.18 } },
      { starReq: 4, name: 'VOID ARCHITECT', desc: 'Squad +65% ATK · Active Astralis: +55% Rift DMG & Extended Overdrive',      squad: { atkPct: 0.65 },  active: { atkPct: 0.55, lifesteal: 0.16 } }
    ],
    entryTitle: 'ORBITAL ANNIHILATION!',
    entryColor: '#ffcc48',
    entryKind: 'astralis_collapse',
    skills: [
      { id: 'astralis_rift',     key: '1', name: 'Gilded Cross-Slash',   icon: window.__A['ico_astralis_1.png'],    cd: 2.4, timer: 0.0 },
      { id: 'astralis_horizon',  key: '2', name: 'Aether Piercer',       icon: window.__A['ico_astralis_2.png'],    cd: 4.0, timer: 0.0 },
      { id: 'astralis_starfall', key: '3', name: 'Thunder Judgment',     icon: window.__A['ico_astralis_3.png'],    cd: 5.6, timer: 0.0 },
      { id: 'astralis_phase',    key: '4', name: 'Aegis Circuit',        icon: window.__A['ico_astralis_4.png'],    cd: 8.0, timer: 0.0 },
      { id: 'astralis_collapse', key: '5', name: 'Orbital Annihilation', icon: window.__A['ico_astralis_5.png'],    cd: 9.8, timer: 0.0 }
    ]
  },
  {
    id: 'omega_zero',
    name: 'OMEGA-ZERO',
    shortName: 'OMEGA',
    role: 'PRIMEVAL AETHER ARCHON',
    faction: 'pantheon',
    tier: 'god',
    unlock: { type: 'banner', minStage: 1, label: 'HERO BANNER' },
    portrait: window.__A['omega_zero_portrait.png'],
    tintFilter: '',
    auraColor: 'rgba(232, 121, 249, 0.98)',
    isDemoRig: false,
    attackRange: 175,
    sprites: { idle: 'omegaZeroIdle', run: 'omegaZeroRun', burst: 'omegaZeroBurst' },
    frameCounts: { idle: 4, run: 4, burst: 4 },
    scaleCfg: { idle: 0.59, run: 0.59, burst: 0.56, footPad: { idle: 6, run: 6, burst: 6 } },
    bonuses: {
      squad: { atkPct: 0.60, hpPct: 0.45, haste: 0.12 },
      active: { atkPct: 0.88, hpPct: 0.58, crit: 0.22, spd: 0.25 }
    },
    passives: [
      { starReq: 2, name: 'PRISMATIC HALO', desc: 'Squad +55% Crit DMG & +12% Haste · Active Omega-Zero: -1.8s CDR',       squad: { critDmg: 0.55 }, active: { crit: 0.28, cdr: 0.25 } },
      { starReq: 4, name: 'GENESIS ARCHON', desc: 'Squad +85% ATK & +45% HP · Active Omega-Zero: +70% Judgment DMG',       squad: { atkPct: 0.85 },  active: { atkPct: 0.70, lifesteal: 0.18 } }
    ],
    entryTitle: 'GENESIS SINGULARITY!',
    entryColor: '#e879f9',
    entryKind: 'omega_genesis',
    skills: [
      { id: 'omega_blade',       key: '1', name: 'Aether Genesis Blade', icon: window.__A['ico_omega_1.png'],     cd: 2.2, timer: 0.0 },
      { id: 'omega_thunder',     key: '2', name: 'Prismatic Thunder',    icon: window.__A['ico_omega_2.png'],     cd: 3.8, timer: 0.0 },
      { id: 'omega_chrono',      key: '3', name: 'Chrono Annihilation',  icon: window.__A['ico_omega_3.png'],     cd: 5.4, timer: 0.0 },
      { id: 'omega_singularity', key: '4', name: 'Divine Singularity',   icon: window.__A['ico_omega_4.png'],     cd: 7.8, timer: 0.0 },
      { id: 'omega_genesis',     key: '5', name: 'Judgment of Creation', icon: window.__A['ico_omega_5.png'],     cd: 9.5, timer: 0.0 }
    ]
  },
  {
    id: 'ignis',
    name: 'IGNIS',
    shortName: 'IGNIS',
    role: 'CRIMSON PYRO-GREATSWORD BREAKER',
    faction: 'vanguard',
    tier: 'lr',
    unlock: { type: 'banner', minStage: 1, label: 'HERO BANNER' },
    portrait: window.__A['ignis_portrait.png'],
    tintFilter: '',
    auraColor: 'rgba(255, 76, 59, 0.96)',
    isDemoRig: false,
    attackRange: 108,
    sprites: { idle: 'ignisIdle', run: 'ignisRun', burst: 'ignisBurst' },
    frameCounts: { idle: 4, run: 4, burst: 4 },
    scaleCfg: { idle: 0.58, run: 0.63, burst: 0.67, footPad: { idle: 6, run: 6, burst: 6 } },
    bonuses: {
      squad: { atkPct: 0.36, critDmg: 0.28, hpPct: 0.22 },
      active: { atkPct: 0.62, hpPct: 0.36, crit: 0.18, spd: 0.16 }
    },
    passives: [
      { starReq: 2, name: 'EMBER OVERLOAD',    desc: 'Squad +32% Crit DMG & +10% Crit · Active Ignis: +20% Crit & +14% CDR',    squad: { critDmg: 0.32, crit: 0.10 }, active: { crit: 0.20, cdr: 0.14 } },
      { starReq: 4, name: 'CRIMSON CATACLYSM', desc: 'Squad +54% ATK · Active Ignis: +50% Pyro DMG & +14% Lifesteal',           squad: { atkPct: 0.54 },              active: { atkPct: 0.50, lifesteal: 0.14 } }
    ],
    entryTitle: 'PYROCLASM NOVA!',
    entryColor: '#ff4c3b',
    entryKind: 'ignis_nova',
    skills: [
      { id: 'ignis_cleave',    key: '1', name: 'Crimson Fang Cleave', icon: window.__A['ico_ignis_1.png'], cd: 2.5, timer: 0.0 },
      { id: 'ignis_maelstrom', key: '2', name: 'Inferno Maelstrom',   icon: window.__A['ico_ignis_2.png'], cd: 4.2, timer: 0.0 },
      { id: 'ignis_fissure',   key: '3', name: 'Magma Fissure',       icon: window.__A['ico_ignis_3.png'], cd: 5.8, timer: 0.0 },
      { id: 'ignis_overdrive', key: '4', name: 'Blaze Overdrive',     icon: window.__A['ico_ignis_4.png'], cd: 8.2, timer: 0.0 },
      { id: 'ignis_nova',      key: '5', name: 'Pyroclasm Nova',      icon: window.__A['ico_ignis_5.png'], cd: 9.6, timer: 0.0 }
    ]
  },
  {
    id: 'wuji',
    name: 'WUJI',
    shortName: 'WUJI',
    role: 'YIN-YANG SWORD SOVEREIGN',
    faction: 'shrine',
    tier: 'god',
    unlock: { type: 'banner', minStage: 1, label: 'HERO BANNER' },
    portrait: window.__A['wuji_portrait.png'],
    tintFilter: '',
    auraColor: 'rgba(226, 232, 240, 0.96)',
    isDemoRig: false,
    attackRange: 145,
    sprites: { idle: 'wujiIdle', run: 'wujiRun', burst: 'wujiBurst' },
    frameCounts: { idle: 4, run: 4, burst: 4 },
    scaleCfg: { idle: 0.59, run: 0.59, burst: 0.56, footPad: { idle: 6, run: 6, burst: 8 } },
    bonuses: {
      squad: { atkPct: 0.62, critDmg: 0.45, hpPct: 0.42 },
      active: { atkPct: 0.92, hpPct: 0.55, crit: 0.26, spd: 0.28 }
    },
    passives: [
      { starReq: 2, name: 'TAIJI EQUILIBRIUM', desc: 'Squad +58% Crit DMG & +12% Haste · Active Wuji: -1.8s CDR',       squad: { critDmg: 0.58, haste: 0.12 }, active: { crit: 0.30, cdr: 0.25 } },
      { starReq: 4, name: 'LIMITLESS SWORD',   desc: 'Squad +88% ATK & +42% HP · Active Wuji: +72% Sword Array DMG',   squad: { atkPct: 0.88 },               active: { atkPct: 0.72, lifesteal: 0.18 } }
    ],
    entryTitle: 'LIMITLESS TAIJI SOVEREIGN!',
    entryColor: '#e2e8f0',
    entryKind: 'wuji_sovereign',
    skills: [
      { id: 'wuji_twin_arc',    key: '1', name: 'Twin Yin-Yang Arc',        icon: window.__A['ico_wuji_1.png'], cd: 2.2, timer: 0.0 },
      { id: 'wuji_sword_array', key: '2', name: 'Five-Sword Ink Array',     icon: window.__A['ico_wuji_2.png'], cd: 3.8, timer: 0.0 },
      { id: 'wuji_ink_descent', key: '3', name: 'Heavensword Descent',      icon: window.__A['ico_wuji_3.png'], cd: 5.4, timer: 0.0 },
      { id: 'wuji_taiji_ward',  key: '4', name: 'Taiji Mirror Ward',        icon: window.__A['ico_wuji_4.png'], cd: 7.8, timer: 0.0 },
      { id: 'wuji_sovereign',   key: '5', name: 'Limitless Taiji Sovereign',icon: window.__A['ico_wuji_5.png'], cd: 9.5, timer: 0.0 }
    ]
  },
  {
    id: 'raijin',
    name: 'RAIJIN',
    shortName: 'RAIJIN',
    role: 'VOID-THUNDER FIST SOVEREIGN',
    faction: 'vanguard',
    tier: 'god',
    unlock: { type: 'banner', minStage: 1, label: 'HERO BANNER' },
    portrait: window.__A['raijin_portrait.png'],
    tintFilter: '',
    auraColor: 'rgba(241, 245, 249, 0.98)',
    isDemoRig: false,
    attackRange: 102,
    sprites: { idle: 'raijinIdle', run: 'raijinRun', burst: 'raijinBurst' },
    frameCounts: { idle: 4, run: 4, burst: 4 },
    scaleCfg: { idle: 0.59, run: 0.59, burst: 0.56, footPad: { idle: 6, run: 6, burst: 8 } },
    bonuses: {
      squad: { atkPct: 0.65, hpPct: 0.50, crit: 0.14 },
      active: { atkPct: 0.95, hpPct: 0.62, crit: 0.25, spd: 0.30 }
    },
    passives: [
      { starReq: 2, name: 'BLACK-BOLT SURGE',  desc: 'Squad +60% Crit DMG & +14% Crit · Active Raijin: -1.8s CDR',       squad: { critDmg: 0.60, crit: 0.14 }, active: { crit: 0.30, cdr: 0.25 } },
      { starReq: 4, name: 'THUNDER CATACLYSM', desc: 'Squad +90% ATK & +50% HP · Active Raijin: +75% Thunder Fist DMG',  squad: { atkPct: 0.90 },              active: { atkPct: 0.75, lifesteal: 0.20 } }
    ],
    entryTitle: 'VOID-THUNDER CATACLYSM!',
    entryColor: '#f1f5f9',
    entryKind: 'raijin_cataclysm',
    skills: [
      { id: 'raijin_thunder_fist', key: '1', name: 'Void Thunder Fist',   icon: window.__A['ico_raijin_1.png'], cd: 2.2, timer: 0.0 },
      { id: 'raijin_bolt_wave',    key: '2', name: 'Black-Bolt Breaker',  icon: window.__A['ico_raijin_2.png'], cd: 3.8, timer: 0.0 },
      { id: 'raijin_sky_crater',   key: '3', name: 'Sky-Rending Crater',  icon: window.__A['ico_raijin_3.png'], cd: 5.4, timer: 0.0 },
      { id: 'raijin_storm_ward',   key: '4', name: 'Thunder-Crown Aegis', icon: window.__A['ico_raijin_4.png'], cd: 7.8, timer: 0.0 },
      { id: 'raijin_cataclysm',    key: '5', name: 'Void-Thunder Cataclysm', icon: window.__A['ico_raijin_5.png'], cd: 9.5, timer: 0.0 }
    ]
  },
  {
    id: 'lyra',
    name: 'LYRA',
    shortName: 'LYRA',
    role: 'STARLIGHT CONSTELLATION ARCHER',
    faction: 'pantheon',
    tier: 'lr+',
    unlock: { type: 'banner', minStage: 1, label: 'HERO BANNER' },
    portrait: window.__A['lyra_portrait.png'],
    tintFilter: '',
    auraColor: 'rgba(165, 180, 252, 0.96)',
    isDemoRig: false,
    attackRange: 175,
    sprites: { idle: 'lyraIdle', run: 'lyraRun', burst: 'lyraBurst' },
    frameCounts: { idle: 4, run: 4, burst: 4 },
    scaleCfg: { idle: 0.59, run: 0.59, burst: 0.56, footPad: { idle: 6, run: 6, burst: 8 } },
    bonuses: {
      squad: { atkPct: 0.46, critDmg: 0.34, haste: 0.10 },
      active: { atkPct: 0.72, hpPct: 0.44, crit: 0.24, spd: 0.24 }
    },
    passives: [
      { starReq: 2, name: 'CONSTELLATION LOCK', desc: 'Squad +42% Crit DMG & +10% Haste · Active Lyra: +24% Crit & -1.5s CDR', squad: { critDmg: 0.42, haste: 0.10 }, active: { crit: 0.24, cdr: 0.18 } },
      { starReq: 4, name: 'NEBULA BARRAGE',     desc: 'Squad +68% ATK · Active Lyra: +58% Star Arrow DMG & Extended Overdrive', squad: { atkPct: 0.68 },               active: { atkPct: 0.58, lifesteal: 0.16 } }
    ],
    entryTitle: 'STARLIGHT NEBULA BARRAGE!',
    entryColor: '#a5b4fc',
    entryKind: 'lyra_nova_barrage',
    skills: [
      { id: 'lyra_star_pierce',         key: '1', name: 'Starlight Pierce',      icon: window.__A['ico_lyra_1.png'], cd: 2.4, timer: 0.0 },
      { id: 'lyra_constellation_volley',key: '2', name: 'Constellation Volley',  icon: window.__A['ico_lyra_2.png'], cd: 4.0, timer: 0.0 },
      { id: 'lyra_meteor_rain',         key: '3', name: 'Portal Arrow Rain',     icon: window.__A['ico_lyra_3.png'], cd: 5.6, timer: 0.0 },
      { id: 'lyra_astral_lock',         key: '4', name: 'Celestial Sniper Lock', icon: window.__A['ico_lyra_4.png'], cd: 8.0, timer: 0.0 },
      { id: 'lyra_nova_barrage',        key: '5', name: 'Starlight Nebula Shot', icon: window.__A['ico_lyra_5.png'], cd: 9.8, timer: 0.0 }
    ]
  },
  {
    id: 'scarlet',
    name: 'SCARLET',
    shortName: 'SCARLET',
    role: 'CRIMSON ROSE CRYSTAL SOVEREIGN',
    faction: 'shrine',
    tier: 'lr+',
    unlock: { type: 'banner', minStage: 1, label: 'HERO BANNER' },
    portrait: window.__A['scarlet_portrait.png'],
    tintFilter: '',
    auraColor: 'rgba(239, 68, 68, 0.96)',
    isDemoRig: false,
    attackRange: 132,
    sprites: { idle: 'scarletIdle', run: 'scarletRun', burst: 'scarletBurst' },
    frameCounts: { idle: 4, run: 4, burst: 4 },
    scaleCfg: { idle: 0.59, run: 0.59, burst: 0.56, footPad: { idle: 6, run: 6, burst: 8 } },
    bonuses: {
      squad: { atkPct: 0.45, hpPct: 0.36, critDmg: 0.32 },
      active: { atkPct: 0.72, hpPct: 0.50, crit: 0.22, spd: 0.22 }
    },
    passives: [
      { starReq: 2, name: 'BLOOD-THORN DRAIN', desc: 'Squad +42% Crit DMG & +10% Haste · Active Scarlet: +18% Lifesteal & CDR', squad: { critDmg: 0.42, haste: 0.10 }, active: { crit: 0.22, cdr: 0.18, lifesteal: 0.18 } },
      { starReq: 4, name: 'CRIMSON CATHEDRAL', desc: 'Squad +66% ATK · Active Scarlet: +58% Ruby Spire DMG & Lifesteal',        squad: { atkPct: 0.66 },               active: { atkPct: 0.58, lifesteal: 0.20 } }
    ],
    entryTitle: 'CRIMSON ROSE CATACLYSM!',
    entryColor: '#ef4444',
    entryKind: 'scarlet_crimson_bloom',
    skills: [
      { id: 'scarlet_blood_claw',     key: '1', name: 'Crimson Thorn Claw',   icon: window.__A['ico_scarlet_1.png'], cd: 2.4, timer: 0.0 },
      { id: 'scarlet_thorn_spires',   key: '2', name: 'Ruby Thorn Spires',    icon: window.__A['ico_scarlet_2.png'], cd: 4.0, timer: 0.0 },
      { id: 'scarlet_ruby_cathedral', key: '3', name: 'Crimson Cathedral',    icon: window.__A['ico_scarlet_3.png'], cd: 5.6, timer: 0.0 },
      { id: 'scarlet_rose_ward',      key: '4', name: 'Blood-Rose Halo Ward', icon: window.__A['ico_scarlet_4.png'], cd: 8.0, timer: 0.0 },
      { id: 'scarlet_crimson_bloom',  key: '5', name: 'Crimson Rose Bloom',   icon: window.__A['ico_scarlet_5.png'], cd: 9.8, timer: 0.0 }
    ]
  },
  {
    id: 'shura',
    name: 'SHURA',
    shortName: 'SHURA',
    role: 'CURSED-FLAME ASURA BLADE',
    faction: 'shrine',
    tier: 'lr',
    unlock: { type: 'banner', minStage: 1, label: 'HERO BANNER' },
    portrait: window.__A['shura_portrait.png'],
    tintFilter: '',
    auraColor: 'rgba(168, 85, 247, 0.96)',
    isDemoRig: false,
    attackRange: 112,
    sprites: { idle: 'shuraIdle', run: 'shuraRun', burst: 'shuraBurst' },
    frameCounts: { idle: 4, run: 4, burst: 4 },
    scaleCfg: { idle: 0.59, run: 0.59, burst: 0.56, footPad: { idle: 6, run: 6, burst: 8 } },
    bonuses: {
      squad: { atkPct: 0.36, critDmg: 0.30, hpPct: 0.24 },
      active: { atkPct: 0.62, hpPct: 0.38, crit: 0.18, spd: 0.18 }
    },
    passives: [
      { starReq: 2, name: 'UNSEALED CURSE', desc: 'Squad +34% Crit DMG & +10% Crit · Active Shura: +20% Crit & +14% CDR', squad: { critDmg: 0.34, crit: 0.10 }, active: { crit: 0.20, cdr: 0.14 } },
      { starReq: 4, name: 'ASURA HELLFIRE', desc: 'Squad +55% ATK · Active Shura: +52% Cursed Flame DMG & +15% Lifesteal', squad: { atkPct: 0.55 },               active: { atkPct: 0.52, lifesteal: 0.15 } }
    ],
    entryTitle: 'UNSEALED ASURA INFERNO!',
    entryColor: '#a855f7',
    entryKind: 'shura_unsealed_inferno',
    skills: [
      { id: 'shura_cursed_slash',     key: '1', name: 'Cursed Bandage Slash', icon: window.__A['ico_shura_1.png'], cd: 2.5, timer: 0.0 },
      { id: 'shura_flame_fissure',    key: '2', name: 'Violet Pyre Wave',     icon: window.__A['ico_shura_2.png'], cd: 4.2, timer: 0.0 },
      { id: 'shura_asura_pyre',       key: '3', name: 'Asura Hellfire',       icon: window.__A['ico_shura_3.png'], cd: 5.8, timer: 0.0 },
      { id: 'shura_seal_ward',        key: '4', name: 'Bandage Seal Ward',    icon: window.__A['ico_shura_4.png'], cd: 8.2, timer: 0.0 },
      { id: 'shura_unsealed_inferno', key: '5', name: 'Unsealed Inferno',     icon: window.__A['ico_shura_5.png'], cd: 9.6, timer: 0.0 }
    ]
  },
  {
    id: 'vesper',
    name: 'VESPER',
    shortName: 'VESPER',
    role: 'CROWNED MASK REAPER · RIFT SCYTHE',
    faction: 'pantheon',
    tier: 'ur+',
    unlock: { type: 'banner', minStage: 1, label: 'HERO BANNER' },
    portrait: window.__A['vesper_portrait.png'],
    tintFilter: '',
    auraColor: 'rgba(225, 29, 72, 0.94)',
    isDemoRig: false,
    attackRange: 138,
    sprites: { idle: 'vesperIdle', run: 'vesperRun', burst: 'vesperBurst' },
    frameCounts: { idle: 4, run: 4, burst: 4 },
    scaleCfg: { idle: 0.62, run: 0.62, burst: 0.56, footPad: { idle: 6, run: 6, burst: 8 } },
    bonuses: {
      squad: { atkPct: 0.28, critDmg: 0.20, hpPct: 0.20 },
      active: { atkPct: 0.50, hpPct: 0.32, crit: 0.16, spd: 0.18 }
    },
    passives: [
      { starReq: 2, name: 'FRACTURED MASK',      desc: 'Squad +26% Crit DMG · Active Vesper: +20% Crit Rate & +15% Haste',       squad: { critDmg: 0.26 }, active: { crit: 0.20, cdr: 0.15 } },
      { starReq: 4, name: 'SHATTERED SOVEREIGN', desc: 'Squad +44% ATK · Active Vesper: +46% Rift Scythe DMG & +14% Lifesteal',  squad: { atkPct: 0.44 },  active: { atkPct: 0.46, lifesteal: 0.14 } }
    ],
    entryTitle: 'SHATTERED CROWN SINGULARITY!',
    entryColor: '#fb7185',
    entryKind: 'vesper_crown_singularity',
    skills: [
      { id: 'vesper_rift_reap',         key: '1', name: 'Rift Scythe Cleave',    icon: window.__A['ico_vesper_1.png'], cd: 2.6, timer: 0.0 },
      { id: 'vesper_mask_march',        key: '2', name: 'Fractured Mask Wave',   icon: window.__A['ico_vesper_2.png'], cd: 4.6, timer: 0.0 },
      { id: 'vesper_crown_edict',       key: '3', name: 'Sovereign Crown Edict', icon: window.__A['ico_vesper_3.png'], cd: 6.0, timer: 0.0 },
      { id: 'vesper_crown_ward',        key: '4', name: 'Spiked Crown Ward',     icon: window.__A['ico_vesper_4.png'], cd: 8.5, timer: 0.0 },
      { id: 'vesper_crown_singularity', key: '5', name: 'Shattered Crown Abyss', icon: window.__A['ico_vesper_5.png'], cd: 10.2, timer: 0.0 }
    ]
  },
  {
    id: 'kross',
    name: 'KROSS',
    shortName: 'KROSS',
    role: 'CRIMSON DEADEYE · DUAL PISTOLS',
    faction: 'vanguard',
    tier: 'ur',
    unlock: { type: 'banner', minStage: 1, label: 'HERO BANNER' },
    portrait: window.__A['kross_portrait.png'],
    tintFilter: '',
    auraColor: 'rgba(255, 82, 119, 0.94)',
    isDemoRig: false,
    attackRange: 162,
    sprites: { idle: 'krossIdle', run: 'krossRun', burst: 'krossBurst' },
    frameCounts: { idle: 4, run: 4, burst: 4 },
    scaleCfg: { idle: 0.59, run: 0.61, burst: 0.56, footPad: { idle: 6, run: 6, burst: 8 } },
    bonuses: {
      squad: { atkPct: 0.20, critDmg: 0.16, hpPct: 0.14 },
      active: { atkPct: 0.38, hpPct: 0.22, crit: 0.14, spd: 0.16 }
    },
    passives: [
      { starReq: 2, name: 'DEADEYE LOCK',     desc: 'Squad +22% Crit DMG · Active Kross: +18% Crit Rate & +12% Haste',       squad: { critDmg: 0.22 }, active: { crit: 0.18, cdr: 0.12 } },
      { starReq: 4, name: 'CRIMSON KILLZONE', desc: 'Squad +36% ATK · Active Kross: +38% Dual-Pistol DMG & +10% Lifesteal',  squad: { atkPct: 0.36 },  active: { atkPct: 0.38, lifesteal: 0.10 } }
    ],
    entryTitle: 'CRIMSON KILLZONE!',
    entryColor: '#ff5277',
    entryKind: 'kross_killzone',
    skills: [
      { id: 'kross_crossfire',       key: '1', name: 'Crossfire Volley',   icon: window.__A['ico_kross_1.png'], cd: 2.8, timer: 0.0 },
      { id: 'kross_deadeye_barrage', key: '2', name: 'Deadeye Barrage',    icon: window.__A['ico_kross_2.png'], cd: 4.6, timer: 0.0 },
      { id: 'kross_orbital_tri',     key: '3', name: 'Tri-Laser Strike',   icon: window.__A['ico_kross_3.png'], cd: 5.8, timer: 0.0 },
      { id: 'kross_radar_ward',      key: '4', name: 'Deadeye Radar Ward', icon: window.__A['ico_kross_4.png'], cd: 8.5, timer: 0.0 },
      { id: 'kross_killzone',        key: '5', name: 'Crimson Killzone',   icon: window.__A['ico_kross_5.png'], cd: 10.2, timer: 0.0 }
    ]
  },
  {
    id: 'arsene',
    name: 'ARSENE',
    shortName: 'ARSENE',
    role: 'ARCANE DETECTIVE · TRICKSTER DECK',
    faction: 'pantheon',
    tier: 'ur+',
    unlock: { type: 'banner', minStage: 1, label: 'HERO BANNER' },
    portrait: window.__A['arsene_portrait.png'],
    tintFilter: '',
    auraColor: 'rgba(52, 211, 153, 0.94)',
    isDemoRig: false,
    attackRange: 152,
    sprites: { idle: 'arseneIdle', run: 'arseneRun', burst: 'arseneBurst' },
    frameCounts: { idle: 4, run: 4, burst: 4 },
    scaleCfg: { idle: 0.59, run: 0.59, burst: 0.59, footPad: { idle: 6, run: 6, burst: 8 } },
    bonuses: {
      squad: { atkPct: 0.27, critDmg: 0.22, haste: 0.08 },
      active: { atkPct: 0.48, hpPct: 0.30, crit: 0.16, spd: 0.20, cdr: 0.10 }
    },
    passives: [
      { starReq: 2, name: 'TRUTH LENS',      desc: 'Squad +26% Crit DMG & +8% Haste · Active Arsene: +20% Crit Rate & +15% CDR', squad: { critDmg: 0.26, haste: 0.08 }, active: { crit: 0.20, cdr: 0.15 } },
      { starReq: 4, name: 'GRAND DEDUCTION', desc: 'Squad +44% ATK · Active Arsene: +46% Trickster Deck DMG & +14% Lifesteal',   squad: { atkPct: 0.44 },               active: { atkPct: 0.46, lifesteal: 0.14 } }
    ],
    entryTitle: 'GRAND DEDUCTION FINALE!',
    entryColor: '#34d399',
    entryKind: 'arsene_grand_deduction',
    skills: [
      { id: 'arsene_royal_volley',    key: '1', name: 'Royal Flush Volley', icon: window.__A['ico_arsene_1.png'], cd: 2.6, timer: 0.0 },
      { id: 'arsene_truth_lens',      key: '2', name: 'Truth Lens March',   icon: window.__A['ico_arsene_2.png'], cd: 4.6, timer: 0.0 },
      { id: 'arsene_deduction_seal',  key: '3', name: 'Deduction Seal',     icon: window.__A['ico_arsene_3.png'], cd: 6.0, timer: 0.0 },
      { id: 'arsene_suit_ward',       key: '4', name: 'Phantom Suit Ward',  icon: window.__A['ico_arsene_4.png'], cd: 8.5, timer: 0.0 },
      { id: 'arsene_grand_deduction', key: '5', name: 'Grand Deduction',    icon: window.__A['ico_arsene_5.png'], cd: 10.2, timer: 0.0 }
    ]
  },
  {
    id: 'fenris',
    name: 'FENRIS',
    shortName: 'FENRIS',
    role: 'AURORA CHAIN-BLADE · XMAS 2026',
    faction: 'vanguard',
    tier: 'xmas',
    bannerEligible: false,
    unlock: { type: 'xmas_banner', minStage: 1, label: 'XMAS 2026 BANNER' },
    portrait: window.__A['fenris_portrait.png'],
    tintFilter: '',
    auraColor: 'rgba(56, 242, 200, 0.96)',
    isDemoRig: false,
    attackRange: 158,
    sprites: { idle: 'fenrisIdle', run: 'fenrisRun', burst: 'fenrisBurst' },
    frameCounts: { idle: 4, run: 4, burst: 4 },
    scaleCfg: { idle: 0.59, run: 0.59, burst: 0.59, footPad: { idle: 6, run: 6, burst: 8 } },
    bonuses: {
      squad: { atkPct: 0.44, crit: 0.16, critDmg: 0.42, haste: 0.12 },
      active: { atkPct: 0.72, hpPct: 0.48, crit: 0.24, spd: 0.26, cdr: 0.16 }
    },
    passives: [
      { starReq: 2, name: 'SOLSTICE CHAINS',   desc: 'Squad +42% Crit DMG & +12% Haste · Active Fenris: +26% Crit Rate & +18% CDR', squad: { critDmg: 0.42, haste: 0.12 }, active: { crit: 0.26, cdr: 0.18 } },
      { starReq: 4, name: 'AURORA SOVEREIGN',  desc: 'Squad +68% ATK & +35% HP · Active Fenris: +65% Prism DMG & +20% Lifesteal',   squad: { atkPct: 0.68, hpPct: 0.35 }, active: { atkPct: 0.65, lifesteal: 0.20 } }
    ],
    entryTitle: 'AURORA CHAIN CATACLYSM!',
    entryColor: '#38f2c8',
    entryKind: 'fenris_aurora_cataclysm',
    skills: [
      { id: 'fenris_aurora_cleave',   key: '1', name: 'Aurora Chain Cleave',   icon: window.__A['ico_fenris_1.png'], cd: 2.5, timer: 0.0 },
      { id: 'fenris_chain_march',     key: '2', name: 'Prism Chain March',     icon: window.__A['ico_fenris_2.png'], cd: 4.6, timer: 0.0 },
      { id: 'fenris_crystal_prison',  key: '3', name: 'Aurora Crystal Prison', icon: window.__A['ico_fenris_3.png'], cd: 6.0, timer: 0.0 },
      { id: 'fenris_chain_ward',      key: '4', name: 'Solstice Chain Ward',   icon: window.__A['ico_fenris_4.png'], cd: 8.4, timer: 0.0 },
      { id: 'fenris_prism_maelstrom', key: '5', name: 'Prism Chain Maelstrom', icon: window.__A['ico_fenris_5.png'], cd: 10.0, timer: 0.0 }
    ]
  },
  {
    id: 'noel',
    name: 'NOEL',
    shortName: 'NOEL',
    role: 'VOID-FROST SINGULARITY · XMAS 2026',
    faction: 'shrine',
    tier: 'xmas',
    bannerEligible: false,
    unlock: { type: 'xmas_banner', minStage: 1, label: 'XMAS 2026 BANNER' },
    portrait: window.__A['noel_portrait.png'],
    tintFilter: '',
    auraColor: 'rgba(192, 132, 252, 0.96)',
    isDemoRig: false,
    attackRange: 164,
    sprites: { idle: 'noelIdle', run: 'noelRun', burst: 'noelBurst' },
    frameCounts: { idle: 4, run: 4, burst: 4 },
    scaleCfg: { idle: 0.59, run: 0.59, burst: 0.59, footPad: { idle: 6, run: 6, burst: 8 } },
    bonuses: {
      squad: { atkPct: 0.46, crit: 0.16, critDmg: 0.44, haste: 0.14 },
      active: { atkPct: 0.74, hpPct: 0.48, crit: 0.24, spd: 0.26, cdr: 0.18 }
    },
    passives: [
      { starReq: 2, name: 'VOID SNOWFALL',       desc: 'Squad +44% Crit DMG & +14% Haste · Active Noel: +26% Crit Rate & +20% CDR',  squad: { critDmg: 0.44, haste: 0.14 }, active: { crit: 0.26, cdr: 0.20 } },
      { starReq: 4, name: 'SOLSTICE SINGULARITY', desc: 'Squad +70% ATK & +36% HP · Active Noel: +68% Void-Frost DMG & +20% Lifesteal', squad: { atkPct: 0.70, hpPct: 0.36 }, active: { atkPct: 0.68, lifesteal: 0.20 } }
    ],
    entryTitle: 'ABSOLUTE ZERO SINGULARITY!',
    entryColor: '#c084fc',
    entryKind: 'noel_zero_singularity',
    skills: [
      { id: 'noel_void_lance',     key: '1', name: 'Void-Frost Lance',    icon: window.__A['ico_noel_1.png'], cd: 2.5, timer: 0.0 },
      { id: 'noel_glacial_march',  key: '2', name: 'Glacial March',       icon: window.__A['ico_noel_2.png'], cd: 4.6, timer: 0.0 },
      { id: 'noel_eclipse_rift',   key: '3', name: 'Frost Eclipse Rift',  icon: window.__A['ico_noel_3.png'], cd: 6.0, timer: 0.0 },
      { id: 'noel_solstice_orbit', key: '4', name: 'Solstice Orbit Ward', icon: window.__A['ico_noel_4.png'], cd: 8.4, timer: 0.0 },
      { id: 'noel_absolute_zero',  key: '5', name: 'Absolute Zero',       icon: window.__A['ico_noel_5.png'], cd: 10.0, timer: 0.0 }
    ]
  },
  {
    id: 'claire',
    name: 'CLAIRE',
    shortName: 'CLAIRE',
    role: 'CRIMSON SERAPH PALADIN · XMAS 2026',
    faction: 'pantheon',
    tier: 'xmas',
    bannerEligible: false,
    unlock: { type: 'xmas_banner', minStage: 1, label: 'XMAS 2026 BANNER' },
    portrait: window.__A['claire_portrait.png'],
    tintFilter: '',
    auraColor: 'rgba(244, 63, 94, 0.96)',
    isDemoRig: false,
    attackRange: 158,
    sprites: { idle: 'claireIdle', run: 'claireRun', burst: 'claireBurst' },
    frameCounts: { idle: 4, run: 4, burst: 4 },
    scaleCfg: { idle: 0.59, run: 0.59, burst: 0.59, footPad: { idle: 6, run: 6, burst: 8 } },
    bonuses: {
      squad: { atkPct: 0.48, crit: 0.18, critDmg: 0.46, haste: 0.14 },
      active: { atkPct: 0.76, hpPct: 0.50, crit: 0.25, spd: 0.26, cdr: 0.18 }
    },
    passives: [
      { starReq: 2, name: 'SANCTUM VOW',     desc: 'Squad +46% Crit DMG & +14% Haste · Active Claire: +28% Crit Rate & +20% CDR',  squad: { critDmg: 0.46, haste: 0.14 }, active: { crit: 0.28, cdr: 0.20 } },
      { starReq: 4, name: 'CRIMSON SERAPH',  desc: 'Squad +72% ATK & +38% HP · Active Claire: +70% Seraph DMG & +22% Lifesteal',   squad: { atkPct: 0.72, hpPct: 0.38 }, active: { atkPct: 0.70, lifesteal: 0.22 } }
    ],
    entryTitle: 'CRIMSON SERAPH ECLIPSE!',
    entryColor: '#f43f5e',
    entryKind: 'claire_seraph_eclipse',
    skills: [
      { id: 'claire_seraph_cleave',   key: '1', name: 'Seraph Cleave',      icon: window.__A['ico_claire_1.png'], cd: 2.5, timer: 0.0 },
      { id: 'claire_sanctum_march',   key: '2', name: 'Sanctum March',      icon: window.__A['ico_claire_2.png'], cd: 4.6, timer: 0.0 },
      { id: 'claire_cathedral_rift',  key: '3', name: 'Cathedral Rift',     icon: window.__A['ico_claire_3.png'], cd: 6.0, timer: 0.0 },
      { id: 'claire_seraph_aegis',    key: '4', name: 'Seraph Halo Aegis',  icon: window.__A['ico_claire_4.png'], cd: 8.4, timer: 0.0 },
      { id: 'claire_crimson_eclipse', key: '5', name: 'Crimson Eclipse',    icon: window.__A['ico_claire_5.png'], cd: 10.0, timer: 0.0 }
    ]
  },
  {
    id: 'belle',
    name: 'BELLE',
    shortName: 'BELLE',
    role: 'CHAINED SHADOW DOLL · XMAS 2026',
    faction: 'shrine',
    tier: 'xmas',
    bannerEligible: false,
    unlock: { type: 'xmas_banner', minStage: 1, label: 'XMAS 2026 BANNER' },
    portrait: window.__A['belle_portrait.png'],
    tintFilter: '',
    auraColor: 'rgba(239, 68, 68, 0.96)',
    isDemoRig: false,
    attackRange: 158,
    sprites: { idle: 'belleIdle', run: 'belleRun', burst: 'belleBurst' },
    frameCounts: { idle: 4, run: 4, burst: 4 },
    scaleCfg: { idle: 0.59, run: 0.59, burst: 0.59, footPad: { idle: 6, run: 6, burst: 8 } },
    bonuses: {
      squad: { atkPct: 0.50, crit: 0.18, critDmg: 0.48, haste: 0.14 },
      active: { atkPct: 0.78, hpPct: 0.50, crit: 0.26, spd: 0.26, cdr: 0.18 }
    },
    passives: [
      { starReq: 2, name: 'JINGLE SHACKLES',   desc: 'Squad +48% Crit DMG & +14% Haste · Active Belle: +28% Crit Rate & +20% CDR',  squad: { critDmg: 0.48, haste: 0.14 }, active: { crit: 0.28, cdr: 0.20 } },
      { starReq: 4, name: 'ABYSSAL MARIONETTE', desc: 'Squad +74% ATK & +40% HP · Active Belle: +72% Shadow DMG & +22% Lifesteal',   squad: { atkPct: 0.74, hpPct: 0.40 }, active: { atkPct: 0.72, lifesteal: 0.22 } }
    ],
    entryTitle: 'SHADOW SHACKLE MAELSTROM!',
    entryColor: '#ef4444',
    entryKind: 'belle_shadow_shackles',
    skills: [
      { id: 'belle_shadow_claw',     key: '1', name: 'Shadow Claw',       icon: window.__A['ico_belle_1.png'], cd: 2.5, timer: 0.0 },
      { id: 'belle_chain_grasp',     key: '2', name: 'Chain Grasp March', icon: window.__A['ico_belle_2.png'], cd: 4.6, timer: 0.0 },
      { id: 'belle_abyss_rise',      key: '3', name: 'Abyssal Rise',      icon: window.__A['ico_belle_3.png'], cd: 6.0, timer: 0.0 },
      { id: 'belle_jingle_ward',     key: '4', name: 'Jingle-Chain Ward', icon: window.__A['ico_belle_4.png'], cd: 8.4, timer: 0.0 },
      { id: 'belle_abyss_maelstrom', key: '5', name: 'Shackle Maelstrom', icon: window.__A['ico_belle_5.png'], cd: 10.0, timer: 0.0 }
    ]
  }
];

const HERO_PASSIVES = HERO_ROSTER.map(h => h.passives || []);

function registerHeroDef(heroDef) {
  if (!heroDef || !heroDef.id) return -1;
  const existingIdx = HERO_ROSTER.findIndex(h => h.id === heroDef.id);
  if (existingIdx >= 0) return existingIdx;
  const idx = HERO_ROSTER.push(heroDef) - 1;
  HERO_PASSIVES[idx] = heroDef.passives || [];
  if (typeof ensureHeroRecord === 'function') ensureHeroRecord(idx);
  return idx;
}

let activeHeroIdx = 0;
function getActiveHero() { return HERO_ROSTER[activeHeroIdx]; }
function getActiveSkills() { return HERO_ROSTER[activeHeroIdx].skills; }
