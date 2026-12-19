// LocalStorage persistence, Base64 save export/import, and QA progression checkpoints.
'use strict';

function buildSavePayload() {
  if (typeof ensureAllHeroRecords === 'function') ensureAllHeroRecords();
  const heroesOut = {};
  if (state.heroes && typeof state.heroes === 'object') {
    Object.entries(state.heroes).forEach(([id, rec]) => {
      if (!rec) return;
      heroesOut[id] = {
        unlocked: Boolean(rec.unlocked),
        lv: Math.max(1, Math.floor(rec.lv || 1)),
        stars: Math.max(1, Math.min(5, Math.floor(rec.stars || 1))),
        shards: Math.max(0, Math.floor(rec.shards || 0)),
        dupes: Math.max(0, Math.floor(rec.dupes || 0))
      };
    });
  }
  return {
    v: 4,
    chapter: state.chapter, subStage: state.subStage, stage: state.stage,
    kills: state.kills, totalKills: state.totalKills,
    gold: Math.floor(state.gold), diamond: Math.floor(state.diamond),
    level: state.level,
    atkLv: state.atkLv, hpLv: state.hpLv, regenLv: state.regenLv,
    critLv: state.critLv, critDmgLv: state.critDmgLv, spdLv: state.spdLv,
    growthBulk: state.growthBulk,
    summonLv: state.summonLv, summonExp: state.summonExp,
    equippedWeaponId: state.equippedWeaponId, equippedArmorId: state.equippedArmorId,
    gearCounts: state.gears.map(g => g.count),
    questIdx: state.questIdx, questProgress: state.questProgress,
    claimedMilestones: state.claimedMilestones || [],
    promoRank: state.promoRank || 0,
    coreTraits: Array.isArray(state.coreTraits) ? state.coreTraits : [],
    relicShards: Math.max(0, Math.floor(state.relicShards || 0)),
    relics: state.relics && typeof state.relics === 'object' ? { ...state.relics } : {},
    equippedRelics: Array.isArray(state.equippedRelics) ? state.equippedRelics.slice(0, 3) : [],
    heroes: heroesOut,
    heroProg: state.heroProg,
    tamamo: state.tamamo,
    yomi: state.yomi,
    utsuro: state.utsuro,
    limitedHeroes: state.limitedHeroes,
    heroBannerPity: Math.max(0, Math.floor(state.heroBannerPity || 0)),
    heroBannerTotalPulls: Math.max(0, Math.floor(state.heroBannerTotalPulls || 0)),
    heroBannerFeatured: state.heroBannerFeatured || 'omega_zero',
    xmasCookies: Math.max(0, Math.floor(state.xmasCookies || 0)),
    xmasBannerPity: Math.max(0, Math.floor(state.xmasBannerPity || 0)),
    xmasBannerTotalPulls: Math.max(0, Math.floor(state.xmasBannerTotalPulls || 0)),
    xmasBannerFeatured: state.xmasBannerFeatured || 'belle',
    login7d: state.login7d,
    ftue: state.ftue && typeof state.ftue === 'object'
      ? { done: !!state.ftue.done, step: Math.max(0, Math.floor(state.ftue.step || 0)), skipped: !!state.ftue.skipped }
      : { done: false, step: 0, skipped: false },
    dungeons: state.dungeons,
    xmasTower: state.xmasTower,
    worldBoss: state.worldBoss,
    autoSkill: !!state.autoSkill,
    autoBurst: !!state.autoBurst,
    farmLoop: !!state.farmLoop,
    lang: state.lang || 'en',
    profile: (state.profile && typeof state.profile === 'object')
      ? {
          name: String(state.profile.name || 'COMMANDER').trim().slice(0, 18) || 'COMMANDER',
          avatarHeroId: typeof state.profile.avatarHeroId === 'string' && state.profile.avatarHeroId ? state.profile.avatarHeroId : null
        }
      : { name: 'COMMANDER', avatarHeroId: null },
    lastAfkClaimTs: state.lastAfkClaimTs,
    dailyDate: state.dailyDate,
    dailyChestClaimed: state.dailyChestClaimed,
    lifetime: state.lifetime,
    dailyMissions: state.dailyMissions.map(m => ({ progress: m.progress, claimed: m.claimed })),
    achTiers: state.achTiers,
    audio: { bgmEnabled, sfxEnabled, bgmVol, sfxVol },
    gfx: state.gfx && typeof state.gfx === 'object'
      ? {
          lowFx: !!state.gfx.lowFx,
          dmgPopups: state.gfx.dmgPopups !== false,
          fpsCap: [0, 30, 60].includes(Number(state.gfx.fpsCap)) ? Number(state.gfx.fpsCap) : 60
        }
      : { lowFx: false, dmgPopups: true, fpsCap: 60 },
    missions: state.missions.map(m => ({ progress: m.progress || 0, claimed: m.claimed })),
    partySlots: state.partySlots,
    activeHeroIdx
  };
}

function saveGameState() {
  if (typeof invalidateStatsCache === 'function') invalidateStatsCache();
  try {
    const json = JSON.stringify(buildSavePayload());
    localStorage.setItem(SAVE_KEY, json);
    try { window.name = 'SH25D_BAK:' + json; } catch (e2) {}
  } catch (e) {}
  if (typeof SupabaseOnline !== 'undefined' && SupabaseOnline.isOnlineReady()) {
    SupabaseOnline.scheduleCloudSave();
  }
}

function encodeSaveCode() {
  const json = JSON.stringify(buildSavePayload());
  return 'SH25D_' + btoa(unescape(encodeURIComponent(json)));
}

function decodeSaveCode(rawText) {
  const txt = String(rawText || '').trim();
  if (!txt) return null;
  if (txt.startsWith('{')) return JSON.parse(txt);
  const b64 = txt.startsWith('SH25D_') ? txt.slice(6).trim() : txt;
  const json = decodeURIComponent(escape(atob(b64)));
  return JSON.parse(json);
}

function applySavePayload(d, liveRefresh = false) {
  try {
    if (!d || typeof d !== 'object') return false;
    if (typeof d.stage !== 'number' && typeof d.chapter !== 'number') return false;
    state.chapter = d.chapter || 1;
    state.subStage = d.subStage || 1;
    state.stage = (state.chapter - 1) * 10 + state.subStage;
    state.killsTarget = typeof getStageKillsTarget === 'function' ? getStageKillsTarget(state.stage) : 25;
    state.kills = Math.min(state.killsTarget, d.kills || 0);
    state.stageMobHpPool = 0;
    state.totalKills = d.totalKills || 0;
    const keepServerWallet = typeof SupabaseOnline !== 'undefined' && SupabaseOnline.isOnlineReady();
    const srvW = keepServerWallet ? SupabaseOnline.getStatus().wallet : null;
    state.gold = keepServerWallet ? srvW.gold : (typeof d.gold === 'number' ? d.gold : 2500);
    state.diamond = keepServerWallet ? srvW.diamond : (typeof d.diamond === 'number' ? d.diamond : 400);
    state.relicShards = (typeof d.relicShards === 'number' && Number.isFinite(d.relicShards)) ? Math.max(0, Math.floor(d.relicShards)) : 140;
    state.relics = (d.relics && typeof d.relics === 'object') ? { ...d.relics } : {};
    state.equippedRelics = Array.isArray(d.equippedRelics) ? d.equippedRelics.slice(0, 3) : [];
    state.level = d.level || state.stage;
    state.atkLv = d.atkLv || 1;
    state.hpLv = d.hpLv || 1;
    state.regenLv = d.regenLv || 1;
    state.critLv = d.critLv || 1;
    state.critDmgLv = d.critDmgLv || 1;
    state.spdLv = d.spdLv || 1;
    state.growthBulk = d.growthBulk || 1;
    state.summonLv = d.summonLv || 1;
    state.summonExp = d.summonExp || 0;
    state.equippedWeaponId = typeof d.equippedWeaponId === 'number' ? d.equippedWeaponId : 0;
    state.equippedArmorId = typeof d.equippedArmorId === 'number' ? d.equippedArmorId : 1;
    state.gears.forEach((g, i) => { g.count = (DEFAULT_GEARS[i] && DEFAULT_GEARS[i].count) || 0; });
    if (Array.isArray(d.gearCounts)) {
      if (d.gearCounts.length === 8) {
        // Migrate legacy 8-gear save (0..3=Weapons, 4..7=Armors) onto Rank I of Common/Rare/Epic/SSR cleanly
        state.gears.forEach(g => { g.count = 0; });
        const legacyMap = [0, 10, 20, 30, 1, 11, 21, 31];
        legacyMap.forEach((newIdx, oldIdx) => {
          if (state.gears[newIdx] && typeof d.gearCounts[oldIdx] === 'number') {
            state.gears[newIdx].count = d.gearCounts[oldIdx];
          }
        });
        if (state.equippedWeaponId < 8 && legacyMap[state.equippedWeaponId] !== undefined) state.equippedWeaponId = legacyMap[state.equippedWeaponId];
        if (state.equippedArmorId < 8 && legacyMap[state.equippedArmorId] !== undefined) state.equippedArmorId = legacyMap[state.equippedArmorId];
      } else {
        state.gears.forEach((g, i) => { if (typeof d.gearCounts[i] === 'number') g.count = d.gearCounts[i]; });
      }
    }
    // Auto-heal equipped weapon/armor if ID points to wrong slot or unowned item
    const curW = state.gears.find(g => g.id === state.equippedWeaponId && g.slot === 'weapon' && g.count > 0);
    if (!curW) {
      const bestW = state.gears.filter(g => g.slot === 'weapon' && g.count > 0).sort((a, b) => a.seq - b.seq).pop();
      state.equippedWeaponId = bestW ? bestW.id : 0;
    }
    const curA = state.gears.find(g => g.id === state.equippedArmorId && g.slot === 'armor' && g.count > 0);
    if (!curA) {
      const bestA = state.gears.filter(g => g.slot === 'armor' && g.count > 0).sort((a, b) => a.seq - b.seq).pop();
      state.equippedArmorId = bestA ? bestA.id : 1;
    }
    state.questIdx = d.questIdx || 0;
    state.questProgress = d.questProgress || 0;
    state.claimedMilestones = Array.isArray(d.claimedMilestones) ? d.claimedMilestones.slice() : [];
    const rosterLen = typeof HERO_ROSTER !== 'undefined' ? HERO_ROSTER.length : 22;
    if (Array.isArray(d.heroProg) && d.heroProg.length >= 3) {
      state.heroProg = Array.from({ length: rosterLen }, (_, i) => {
        const hp = d.heroProg[i] || { lv: 1, stars: 1, dupes: 0 };
        return {
          lv: Math.max(1, hp.lv || 1),
          stars: Math.max(1, Math.min(5, hp.stars || 1)),
          dupes: Math.max(0, Math.floor(hp.dupes || 0))
        };
      });
    } else {
      state.heroProg = Array.from({ length: rosterLen }, () => ({ lv: 1, stars: 1, dupes: 0 }));
    }
    const defaultLim = {
      seraphina: false, astralis: false, omega_zero: false, ignis: false, wuji: false, raijin: false,
      lyra: false, scarlet: false, shura: false, vesper: false, kross: false, arsene: false,
      fenris: false, noel: false, claire: false, belle: false
    };
    if (d.limitedHeroes && typeof d.limitedHeroes === 'object') {
      for (const [lk, lv] of Object.entries(d.limitedHeroes)) {
        defaultLim[lk] = Boolean(lv);
      }
    }
    state.limitedHeroes = defaultLim;
    const heroPityCap = typeof HERO_BANNER_PITY_MAX === 'number' ? HERO_BANNER_PITY_MAX : 5000;
    const xmasPityCap = typeof XMAS_BANNER_PITY_MAX === 'number' ? XMAS_BANNER_PITY_MAX : 10000;
    state.heroBannerPity = Math.max(0, Math.min(heroPityCap, Math.floor(d.heroBannerPity || 0)));
    state.heroBannerTotalPulls = Math.max(0, Math.floor(d.heroBannerTotalPulls || 0));
    state.heroBannerFeatured = (typeof d.heroBannerFeatured === 'string' && d.heroBannerFeatured) ? d.heroBannerFeatured : 'omega_zero';
    state.xmasCookies = keepServerWallet ? srvW.xmasCookies : Math.max(0, Math.floor(d.xmasCookies || 0));
    state.xmasBannerPity = Math.max(0, Math.min(xmasPityCap, Math.floor(d.xmasBannerPity || 0)));
    state.xmasBannerTotalPulls = Math.max(0, Math.floor(d.xmasBannerTotalPulls || 0));
    state.xmasBannerFeatured = (typeof d.xmasBannerFeatured === 'string' && d.xmasBannerFeatured) ? d.xmasBannerFeatured : 'belle';
    state.tamamo = (d.tamamo && typeof d.tamamo === 'object')
      ? { unlocked: Boolean(d.tamamo.unlocked), duelCleared: Boolean(d.tamamo.duelCleared), foxSouls: Math.max(0, Math.floor(d.tamamo.foxSouls || 0)) }
      : { unlocked: false, duelCleared: false, foxSouls: 0 };
    state.yomi = (d.yomi && typeof d.yomi === 'object')
      ? { unlocked: Boolean(d.yomi.unlocked), duelCleared: Boolean(d.yomi.duelCleared), oniCores: Math.max(0, Math.floor(d.yomi.oniCores || 0)) }
      : { unlocked: false, duelCleared: false, oniCores: 0 };
    state.promoRank = typeof d.promoRank === 'number' ? Math.max(0, Math.min(PROMOTION_RANKS.length - 1, Math.floor(d.promoRank))) : 0;
    state.coreTraits = Array.isArray(d.coreTraits) ? d.coreTraits : [];
    state.utsuro = (d.utsuro && typeof d.utsuro === 'object') ? { unlocked: Boolean(d.utsuro.unlocked) } : { unlocked: false };
    state.login7d = (d.login7d && typeof d.login7d === 'object')
      ? { claimedDays: Math.max(0, Math.min(7, Math.floor(d.login7d.claimedDays || 0))), lastClaimDate: typeof d.login7d.lastClaimDate === 'string' ? d.login7d.lastClaimDate : '' }
      : { claimedDays: 0, lastClaimDate: '' };
    while (state.heroProg.length < rosterLen) state.heroProg.push({ lv: 1, stars: 1, dupes: 0 });
    // Expand & migrate v3 legacy arrays/flags <-> v4 canonical id-keyed state.heroes map (idempotent)
    if (typeof hydrateHeroStateMap === 'function') {
      hydrateHeroStateMap(d.heroes && typeof d.heroes === 'object' ? d.heroes : null);
    }
    ['gold_vault', 'boss_tower', 'survival_trial'].forEach(k => {
      if (d.dungeons && typeof d.dungeons === 'object' && d.dungeons[k]) {
        state.dungeons[k].tickets = Math.max(0, Math.min(99, d.dungeons[k].tickets ?? 3));
        state.dungeons[k].clearedTier = Math.max(0, d.dungeons[k].clearedTier || 0);
        state.dungeons[k].selectedTier = Math.max(1, Math.min(state.dungeons[k].clearedTier + 1, d.dungeons[k].selectedTier || 1));
      } else {
        state.dungeons[k] = { tickets: 3, clearedTier: 0, selectedTier: 1 };
      }
    });
    if (d.xmasTower && typeof d.xmasTower === 'object') {
      const bf = Math.max(0, Math.floor(d.xmasTower.bestFloor || 0));
      const cf = Math.max(1, Math.min(bf + 1, Math.floor(d.xmasTower.climbFloor || d.xmasTower.selectedFloor || 1)));
      state.xmasTower = {
        bestFloor: bf,
        climbFloor: cf,
        selectedFloor: Math.max(1, Math.min(cf, Math.floor(d.xmasTower.selectedFloor || cf))),
        totalClears: Math.max(0, Math.floor(d.xmasTower.totalClears || 0))
      };
    } else {
      state.xmasTower = { bestFloor: 0, climbFloor: 1, selectedFloor: 1, totalClears: 0 };
    }
    if (d.worldBoss && typeof d.worldBoss === 'object') {
      const maxE = Math.max(1, Math.floor(d.worldBoss.maxEntries || 3));
      state.worldBoss = {
        entries: Math.max(0, Math.min(maxE, Math.floor(d.worldBoss.entries ?? maxE))),
        maxEntries: maxE,
        bestDmg: Math.max(0, Math.floor(d.worldBoss.bestDmg || 0)),
        bestGrade: typeof d.worldBoss.bestGrade === 'string' && d.worldBoss.bestGrade ? d.worldBoss.bestGrade : '-',
        dailyBestDmg: Math.max(0, Math.floor(d.worldBoss.dailyBestDmg || 0)),
        totalRuns: Math.max(0, Math.floor(d.worldBoss.totalRuns || 0)),
        claimedGrades: Array.isArray(d.worldBoss.claimedGrades) ? d.worldBoss.claimedGrades.slice() : []
      };
    } else {
      state.worldBoss = { entries: 3, maxEntries: 3, bestDmg: 0, bestGrade: '-', dailyBestDmg: 0, totalRuns: 0, claimedGrades: [] };
    }
    if (Array.isArray(d.missions)) {
      state.missions.forEach((m, i) => {
        if (d.missions[i]) { m.progress = d.missions[i].progress || 0; m.claimed = !!d.missions[i].claimed; }
      });
    }
    if (typeof d.autoSkill === 'boolean') state.autoSkill = d.autoSkill;
    if (typeof d.autoBurst === 'boolean') state.autoBurst = d.autoBurst;
    if (typeof d.farmLoop === 'boolean') state.farmLoop = d.farmLoop;
    if (d.lang === 'en' || d.lang === 'id') state.lang = d.lang;
    if (d.ftue && typeof d.ftue === 'object') {
      state.ftue = {
        done: !!d.ftue.done,
        step: Math.max(0, Math.floor(Number(d.ftue.step) || 0)),
        skipped: !!d.ftue.skipped
      };
    }
    if (d.profile && typeof d.profile === 'object') {
      const pName = String(d.profile.name || 'COMMANDER').replace(/[<>&"]/g, '').trim().slice(0, 18) || 'COMMANDER';
      const pAv = (typeof d.profile.avatarHeroId === 'string' && d.profile.avatarHeroId) ? d.profile.avatarHeroId : null;
      state.profile = { name: pName, avatarHeroId: pAv };
    } else {
      state.profile = { name: 'COMMANDER', avatarHeroId: null };
    }
    if (d.audio && typeof d.audio === 'object') {
      if (typeof d.audio.bgmEnabled === 'boolean') bgmEnabled = d.audio.bgmEnabled;
      if (typeof d.audio.sfxEnabled === 'boolean') sfxEnabled = d.audio.sfxEnabled;
      if (typeof d.audio.bgmVol === 'number') bgmVol = Math.max(0, Math.min(1, d.audio.bgmVol));
      if (typeof d.audio.sfxVol === 'number') sfxVol = Math.max(0, Math.min(1, d.audio.sfxVol));
    }
    if (d.gfx && typeof d.gfx === 'object') {
      const cap = Number(d.gfx.fpsCap);
      state.gfx = {
        lowFx: !!d.gfx.lowFx,
        dmgPopups: d.gfx.dmgPopups !== false,
        fpsCap: [0, 30, 60].includes(cap) ? cap : 60
      };
    }
    if (typeof d.lastAfkClaimTs === 'number') state.lastAfkClaimTs = d.lastAfkClaimTs;
    state.lifetime = { kills: 0, bosses: 0, summons: 0, switches: 0, dungeons: 0, upgrades: 0 };
    if (d.lifetime && typeof d.lifetime === 'object') Object.assign(state.lifetime, d.lifetime);
    state.achTiers = { kills: 0, bosses: 0, summons: 0, switches: 0, dungeons: 0, stars: 0 };
    if (d.achTiers && typeof d.achTiers === 'object') Object.assign(state.achTiers, d.achTiers);
    const todayStr = typeof getLocalDateKey === 'function' ? getLocalDateKey() : new Date().toISOString().slice(0, 10);
    if (d.dailyDate === todayStr && Array.isArray(d.dailyMissions)) {
      state.dailyDate = todayStr;
      state.dailyChestClaimed = !!d.dailyChestClaimed;
      state.dailyMissions.forEach((m, i) => {
        if (d.dailyMissions[i]) { m.progress = d.dailyMissions[i].progress || 0; m.claimed = !!d.dailyMissions[i].claimed; }
      });
    } else {
      state.dailyDate = todayStr;
      state.dailyChestClaimed = false;
      state.dailyMissions.forEach(m => { m.progress = 0; m.claimed = false; });
    }
    if (Array.isArray(d.partySlots) && d.partySlots.length > 0) {
      state.partySlots = d.partySlots.slice(0, 3);
    } else {
      state.partySlots = [0];
    }
    sanitizePartySlots();
    if (typeof d.activeHeroIdx === 'number' && state.partySlots.includes(d.activeHeroIdx)) {
      activeHeroIdx = d.activeHeroIdx;
    } else {
      activeHeroIdx = state.partySlots[0] || 0;
    }
    if (liveRefresh) {
      state.bossActive = false;
      state.farmLoop = false;
      state.activeDungeon = null;
      savedStageSnapshot = null;
      bossTelegraphs = [];
      bossCraters = [];
      enemies = [];
      dyingEnemies = [];
      lootDrops = [];
      if (Array.isArray(delayedActions)) delayedActions.length = 0;
      for (let k = 0; k < 14; k++) spawnSwarmEnemy(true);
      switchHeroTo(activeHeroIdx, false);
      zack.hp = getStats().maxHp;
      applyAudioVolumes();
      saveGameState();
      updateNavBadges();
      applyLanguageToDom();
      syncHud();
    }
    return true;
  } catch (e) { return false; }
}

function loadGameState() {
  try {
    let raw = localStorage.getItem(SAVE_KEY);
    if (!raw && typeof window.name === 'string' && window.name.startsWith('SH25D_BAK:')) {
      raw = window.name.slice(10);
    }
    if (!raw) return;
    applySavePayload(JSON.parse(raw), false);
  } catch (e) {}
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', saveGameState);
  window.addEventListener('pagehide', saveGameState);
}
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') saveGameState();
  });
}

function restoreCh2TamamoCheckpoint() {
  const checkpoint = {
    v: 3,
    chapter: 6, subStage: 1, stage: 51,
    kills: 0, totalKills: Math.max(state.totalKills || 0, 1250),
    gold: Math.max(state.gold || 0, 250000),
    diamond: Math.max(state.diamond || 0, 5500),
    level: 51,
    atkLv: Math.max(state.atkLv || 1, 55),
    hpLv: Math.max(state.hpLv || 1, 48),
    regenLv: Math.max(state.regenLv || 1, 28),
    critLv: Math.max(state.critLv || 1, 24),
    critDmgLv: Math.max(state.critDmgLv || 1, 26),
    spdLv: Math.max(state.spdLv || 1, 16),
    growthBulk: state.growthBulk || 1,
    summonLv: Math.max(state.summonLv || 1, 5),
    summonExp: state.summonExp || 0,
    equippedWeaponId: Math.max(state.equippedWeaponId || 0, 3),
    equippedArmorId: Math.max(state.equippedArmorId || 4, 7),
    gearCounts: [3, 3, 2, 1, 3, 3, 2, 1],
    questIdx: Math.max(state.questIdx || 0, 12),
    questProgress: 0,
    heroProg: [
      { lv: Math.max((state.heroProg[0] && state.heroProg[0].lv) || 1, 16), stars: Math.max((state.heroProg[0] && state.heroProg[0].stars) || 1, 3) },
      { lv: Math.max((state.heroProg[1] && state.heroProg[1].lv) || 1, 16), stars: Math.max((state.heroProg[1] && state.heroProg[1].stars) || 1, 3) },
      { lv: Math.max((state.heroProg[2] && state.heroProg[2].lv) || 1, 16), stars: Math.max((state.heroProg[2] && state.heroProg[2].stars) || 1, 3) },
      { lv: Math.max((state.heroProg[3] && state.heroProg[3].lv) || 1, 18), stars: Math.max((state.heroProg[3] && state.heroProg[3].stars) || 1, 3) },
      { lv: Math.max((state.heroProg[4] && state.heroProg[4].lv) || 1, 1),  stars: Math.max((state.heroProg[4] && state.heroProg[4].stars) || 1, 1) }
    ],
    tamamo: { unlocked: true, duelCleared: true, foxSouls: 0 },
    yomi: { unlocked: Boolean(state.yomi && state.yomi.unlocked), duelCleared: Boolean(state.yomi && state.yomi.duelCleared), oniCores: Math.max((state.yomi && state.yomi.oniCores) || 0, 1) },
    dungeons: {
      gold_vault: { tickets: 6, clearedTier: 3, selectedTier: 4 },
      boss_tower: { tickets: 6, clearedTier: 3, selectedTier: 4 },
      survival_trial: { tickets: 6, clearedTier: 3, selectedTier: 4 }
    },
    lang: state.lang || 'en',
    profile: (state.profile && typeof state.profile === 'object')
      ? {
          name: String(state.profile.name || 'COMMANDER').trim().slice(0, 18) || 'COMMANDER',
          avatarHeroId: typeof state.profile.avatarHeroId === 'string' && state.profile.avatarHeroId ? state.profile.avatarHeroId : null
        }
      : { name: 'COMMANDER', avatarHeroId: null },
    lastAfkClaimTs: Date.now(),
    dailyDate: state.dailyDate,
    dailyChestClaimed: state.dailyChestClaimed,
    lifetime: state.lifetime,
    achTiers: state.achTiers,
    audio: { bgmEnabled, sfxEnabled, bgmVol, sfxVol },
    gfx: state.gfx && typeof state.gfx === 'object'
      ? {
          lowFx: !!state.gfx.lowFx,
          dmgPopups: state.gfx.dmgPopups !== false,
          fpsCap: [0, 30, 60].includes(Number(state.gfx.fpsCap)) ? Number(state.gfx.fpsCap) : 60
        }
      : { lowFx: false, dmgPopups: true, fpsCap: 60 },
    partySlots: [3, 2, 1],
    activeHeroIdx: 3
  };
  applySavePayload(checkpoint, true);
}

function restoreCh3YomiCheckpoint() {
  const checkpoint = {
    v: 3,
    chapter: 11, subStage: 1, stage: 101,
    kills: 0, totalKills: Math.max(state.totalKills || 0, 2600),
    gold: Math.max(state.gold || 0, 750000),
    diamond: Math.max(state.diamond || 0, 9500),
    level: 101,
    atkLv: Math.max(state.atkLv || 1, 95),
    hpLv: Math.max(state.hpLv || 1, 85),
    regenLv: Math.max(state.regenLv || 1, 45),
    critLv: Math.max(state.critLv || 1, 32),
    critDmgLv: Math.max(state.critDmgLv || 1, 36),
    spdLv: Math.max(state.spdLv || 1, 22),
    growthBulk: state.growthBulk || 1,
    summonLv: Math.max(state.summonLv || 1, 7),
    summonExp: state.summonExp || 0,
    equippedWeaponId: Math.max(state.equippedWeaponId || 0, 3),
    equippedArmorId: Math.max(state.equippedArmorId || 4, 7),
    gearCounts: [4, 4, 3, 2, 4, 4, 3, 2],
    questIdx: Math.max(state.questIdx || 0, 18),
    questProgress: 0,
    heroProg: [
      { lv: Math.max((state.heroProg[0] && state.heroProg[0].lv) || 1, 24), stars: Math.max((state.heroProg[0] && state.heroProg[0].stars) || 1, 4) },
      { lv: Math.max((state.heroProg[1] && state.heroProg[1].lv) || 1, 24), stars: Math.max((state.heroProg[1] && state.heroProg[1].stars) || 1, 4) },
      { lv: Math.max((state.heroProg[2] && state.heroProg[2].lv) || 1, 24), stars: Math.max((state.heroProg[2] && state.heroProg[2].stars) || 1, 4) },
      { lv: Math.max((state.heroProg[3] && state.heroProg[3].lv) || 1, 26), stars: Math.max((state.heroProg[3] && state.heroProg[3].stars) || 1, 4) },
      { lv: Math.max((state.heroProg[4] && state.heroProg[4].lv) || 1, 26), stars: Math.max((state.heroProg[4] && state.heroProg[4].stars) || 1, 4) }
    ],
    tamamo: { unlocked: true, duelCleared: true, foxSouls: 0 },
    yomi: { unlocked: true, duelCleared: true, oniCores: 0 },
    dungeons: {
      gold_vault: { tickets: 6, clearedTier: 4, selectedTier: 5 },
      boss_tower: { tickets: 6, clearedTier: 4, selectedTier: 5 },
      survival_trial: { tickets: 6, clearedTier: 4, selectedTier: 5 }
    },
    lang: state.lang || 'en',
    profile: (state.profile && typeof state.profile === 'object')
      ? {
          name: String(state.profile.name || 'COMMANDER').trim().slice(0, 18) || 'COMMANDER',
          avatarHeroId: typeof state.profile.avatarHeroId === 'string' && state.profile.avatarHeroId ? state.profile.avatarHeroId : null
        }
      : { name: 'COMMANDER', avatarHeroId: null },
    lastAfkClaimTs: Date.now(),
    dailyDate: state.dailyDate,
    dailyChestClaimed: state.dailyChestClaimed,
    lifetime: state.lifetime,
    achTiers: state.achTiers,
    audio: { bgmEnabled, sfxEnabled, bgmVol, sfxVol },
    gfx: state.gfx && typeof state.gfx === 'object'
      ? {
          lowFx: !!state.gfx.lowFx,
          dmgPopups: state.gfx.dmgPopups !== false,
          fpsCap: [0, 30, 60].includes(Number(state.gfx.fpsCap)) ? Number(state.gfx.fpsCap) : 60
        }
      : { lowFx: false, dmgPopups: true, fpsCap: 60 },
    partySlots: [4, 3, 2],
    activeHeroIdx: 4
  };
  applySavePayload(checkpoint, true);
}

function restoreCh16EndgameCheckpoint() {
  const counts = state.gears.map((_, i) => (i < 54 ? 3 : (i < 72 ? 2 : 0)));
  const checkpoint = {
    v: 3,
    chapter: 16, subStage: 1, stage: 151,
    kills: 0, totalKills: Math.max(state.totalKills || 0, 6500),
    gold: Math.max(state.gold || 0, 8500000),
    diamond: Math.max(state.diamond || 0, 18000),
    level: 151,
    atkLv: Math.max(state.atkLv || 1, 145),
    hpLv: Math.max(state.hpLv || 1, 130),
    regenLv: Math.max(state.regenLv || 1, 70),
    critLv: Math.max(state.critLv || 1, 40),
    critDmgLv: Math.max(state.critDmgLv || 1, 55),
    spdLv: Math.max(state.spdLv || 1, 32),
    growthBulk: state.growthBulk || 1,
    summonLv: Math.max(state.summonLv || 1, 13),
    summonExp: state.summonExp || 0,
    equippedWeaponId: 68,
    equippedArmorId: 69,
    gearCounts: counts,
    questIdx: Math.max(state.questIdx || 0, 22),
    questProgress: 0,
    heroProg: [
      { lv: 35, stars: 5 }, { lv: 35, stars: 5 }, { lv: 35, stars: 5 },
      { lv: 38, stars: 5 }, { lv: 38, stars: 5 }, { lv: 38, stars: 4 }
    ],
    tamamo: { unlocked: true, duelCleared: true, foxSouls: 0 },
    yomi: { unlocked: true, duelCleared: true, oniCores: 0 },
    utsuro: { unlocked: Boolean(state.utsuro && state.utsuro.unlocked) },
    dungeons: {
      gold_vault: { tickets: 8, clearedTier: 12, selectedTier: 13 },
      boss_tower: { tickets: 8, clearedTier: 12, selectedTier: 13 },
      survival_trial: { tickets: 8, clearedTier: 12, selectedTier: 13 }
    },
    lang: state.lang || 'en',
    profile: (state.profile && typeof state.profile === 'object')
      ? {
          name: String(state.profile.name || 'COMMANDER').trim().slice(0, 18) || 'COMMANDER',
          avatarHeroId: typeof state.profile.avatarHeroId === 'string' && state.profile.avatarHeroId ? state.profile.avatarHeroId : null
        }
      : { name: 'COMMANDER', avatarHeroId: null },
    lastAfkClaimTs: Date.now(),
    dailyDate: state.dailyDate,
    dailyChestClaimed: state.dailyChestClaimed,
    lifetime: state.lifetime,
    achTiers: state.achTiers,
    audio: { bgmEnabled, sfxEnabled, bgmVol, sfxVol },
    gfx: state.gfx && typeof state.gfx === 'object'
      ? {
          lowFx: !!state.gfx.lowFx,
          dmgPopups: state.gfx.dmgPopups !== false,
          fpsCap: [0, 30, 60].includes(Number(state.gfx.fpsCap)) ? Number(state.gfx.fpsCap) : 60
        }
      : { lowFx: false, dmgPopups: true, fpsCap: 60 },
    partySlots: [4, 3, 2],
    activeHeroIdx: 4
  };
  applySavePayload(checkpoint, true);
}

function restoreCh21GodhoodCheckpoint() {
  const counts = state.gears.map((_, i) => (i < 80 ? 4 : 2));
  const checkpoint = {
    v: 3,
    chapter: 21, subStage: 1, stage: 201,
    kills: 0, totalKills: Math.max(state.totalKills || 0, 14000),
    gold: Math.max(state.gold || 0, 45000000),
    diamond: Math.max(state.diamond || 0, 35000),
    level: 201,
    atkLv: Math.max(state.atkLv || 1, 210),
    hpLv: Math.max(state.hpLv || 1, 190),
    regenLv: Math.max(state.regenLv || 1, 100),
    critLv: 45,
    critDmgLv: Math.max(state.critDmgLv || 1, 85),
    spdLv: Math.max(state.spdLv || 1, 45),
    growthBulk: state.growthBulk || 1,
    summonLv: 20,
    summonExp: 0,
    equippedWeaponId: 88,
    equippedArmorId: 89,
    gearCounts: counts,
    questIdx: Math.max(state.questIdx || 0, 25),
    questProgress: 0,
    heroProg: [
      { lv: 50, stars: 5 }, { lv: 50, stars: 5 }, { lv: 50, stars: 5 },
      { lv: 55, stars: 5 }, { lv: 55, stars: 5 }, { lv: 55, stars: 5 }
    ],
    tamamo: { unlocked: true, duelCleared: true, foxSouls: 0 },
    yomi: { unlocked: true, duelCleared: true, oniCores: 0 },
    utsuro: { unlocked: true },
    dungeons: {
      gold_vault: { tickets: 10, clearedTier: 18, selectedTier: 19 },
      boss_tower: { tickets: 10, clearedTier: 18, selectedTier: 19 },
      survival_trial: { tickets: 10, clearedTier: 18, selectedTier: 19 }
    },
    lang: state.lang || 'en',
    profile: (state.profile && typeof state.profile === 'object')
      ? {
          name: String(state.profile.name || 'COMMANDER').trim().slice(0, 18) || 'COMMANDER',
          avatarHeroId: typeof state.profile.avatarHeroId === 'string' && state.profile.avatarHeroId ? state.profile.avatarHeroId : null
        }
      : { name: 'COMMANDER', avatarHeroId: null },
    lastAfkClaimTs: Date.now(),
    dailyDate: state.dailyDate,
    dailyChestClaimed: state.dailyChestClaimed,
    lifetime: state.lifetime,
    achTiers: state.achTiers,
    audio: { bgmEnabled, sfxEnabled, bgmVol, sfxVol },
    gfx: state.gfx && typeof state.gfx === 'object'
      ? {
          lowFx: !!state.gfx.lowFx,
          dmgPopups: state.gfx.dmgPopups !== false,
          fpsCap: [0, 30, 60].includes(Number(state.gfx.fpsCap)) ? Number(state.gfx.fpsCap) : 60
        }
      : { lowFx: false, dmgPopups: true, fpsCap: 60 },
    partySlots: [5, 4, 3],
    activeHeroIdx: 5
  };
  applySavePayload(checkpoint, true);
}
