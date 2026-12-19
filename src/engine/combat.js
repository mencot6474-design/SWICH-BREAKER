// Damage resolution, enemy death/drop/XP handling, and stage boss failure loop.
'use strict';

const SKILL_MAX_AOE_REACH = 295;

function isXmasHandVulnerable(enemy) {
  if (!enemy || !enemy.isTitanHand || enemy.titanModeId !== 'xmas_tower') return true;
  const ad = state.activeDungeon;
  return !!(ad && ad.id === 'xmas_tower' && ad.xmasPhase >= 3);
}

function isEnemyInCombatZone(enemy) {
  if (!enemy || enemy.hp <= 0 || enemy._dead) return false;
  if ((enemy.dropTimer || 0) > 0) return false;
  if (enemy.isTitanHand && !isXmasHandVulnerable(enemy)) return false;
  if (enemy.isBoss || enemy.isTitanHand || enemy.isTitanCore) return true;
  const b = arenaBounds();
  return (
    enemy.x >= b.minX - 6 &&
    enemy.x <= b.maxX + 6 &&
    enemy.y >= b.minY - 12 &&
    enemy.y <= b.maxY + 8
  );
}

function dealDamage(enemy, rawDmg, knockX = 0, knockY = 0, forceCrit = false) {
  if (!enemy || enemy.hp <= 0 || enemy._dead) return;
  if (!isEnemyInCombatZone(enemy)) return;
  const maxReach = (enemy.isTitanCore || enemy.isTitanHand) ? 430 : SKILL_MAX_AOE_REACH;
  if (Math.hypot(enemy.x - zack.x, (enemy.y - zack.y) * 1.15) > maxReach) return;
  const stats = getStats();
  const ad = state.activeDungeon;
  let titanMult = 1.0;
  if ((enemy.isWorldBossCore || enemy.isWorldBossHand) && ad) {
    const phaseMult = ad.wbPhase >= 3 ? 1.35 : (ad.wbPhase === 2 ? 1.15 : 1.0);
    titanMult = phaseMult;
    ad.titanHitFlash = enemy.isWorldBossCore ? 0.16 : Math.max(ad.titanHitFlash || 0, 0.10);
  } else if (enemy.isTitanCore && ad) {
    titanMult = ad.titanExposed ? 2.0 : 0.25;
    ad.titanHitFlash = 0.16;
  } else if (enemy.isTitanHand && ad) {
    ad.titanHitFlash = Math.max(ad.titanHitFlash || 0, 0.10);
  }
  const isCrit = forceCrit || (enemy.isTitanCore && ad && ad.titanExposed) || Math.random() < stats.critChance;
  const bossTraitMult = (enemy.isBoss || enemy.isTitanHand || enemy.isTitanCore) ? (stats.bossDmgMult || 1.0) : 1.0;
  const dmg = Math.round(rawDmg * titanMult * bossTraitMult * (isCrit ? (stats.critMult || 1.85) : 1) * (0.92 + Math.random() * 0.16));
  if (ad && ad.id === 'world_boss' && dmg > 0) {
    ad.wbTotalDmg = (ad.wbTotalDmg || 0) + dmg;
    if (typeof getWorldBossGradeInfo === 'function') {
      const gi = getWorldBossGradeInfo(ad.wbTotalDmg);
      const prevIdx = typeof ad.wbGradeIdx === 'number' ? ad.wbGradeIdx : -1;
      if (gi.idx > prevIdx) {
        ad.wbGradeIdx = gi.idx;
        spawnPopup(cw * 0.5, arenaBounds().minY + 26, `${gi.grade.label} TIER REACHED!`, gi.grade.color, 22);
        playSfx('burst');
      }
    }
  }
  if (enemy.isWorldBossCore || enemy.isWorldBossHand) {
    enemy.hp = enemy.maxHp;
  } else {
    enemy.hp -= dmg;
  }
  if (typeof recordTelemetryDamage === 'function') recordTelemetryDamage(activeHeroIdx, dmg, isCrit);
  // Lifesteal: Bone Carapace (10%) + Kael 2★ Passive Necro Siphon (6% permanent while Kael active)
  const lsPct = (zack.lifestealTimer > 0 ? 0.10 : 0) + (stats.hb ? stats.hb.activeLifesteal : 0);
  if (lsPct > 0 && dmg > 0) {
    const lHeal = Math.max(10, Math.round(dmg * lsPct));
    zack.hp = Math.min(stats.maxHp, zack.hp + lHeal);
  }
  enemy.hitFlash = 0.13;
  if (!enemy.isBoss) {
    enemy.vx += knockX;
    enemy.vy += knockY;
  } else {
    enemy.vx += knockX * 0.25;
    enemy.vy += knockY * 0.25;
  }
  // Combat Juice: Combo Counter + Crit Hit-Spark + Micro-Hitstop
  comboCount++;
  comboTimer = 3.2;
  syncComboHud(true);
  if (isCrit) {
    spawnVfx('hitSpark', enemy.x + (Math.random() - 0.5) * 18, enemy.y - (enemy.isBoss ? 44 : 22), enemy.isBoss ? 0.95 : 0.62, 0.24, { additive: true });
    triggerHitstop(enemy.isBoss ? 0.048 : 0.032, false);
  }
  spawnPopup(
    enemy.x,
    enemy.y - (enemy.isBoss ? 58 : 26),
    isCrit ? `${fmtNum(dmg)}!` : fmtNum(dmg),
    isCrit ? '#ffd95a' : '#ffffff',
    isCrit ? 22 : 13
  );
  if (enemy.hp <= 0) {
    killEnemy(enemy);
  }
}

function spawnDyingEnemy(enemy) {
  if (enemy.isTitanCore) {
    spawnImpactDustRing(enemy.x, enemy.y + 6, 8, 38, 84, 1.35);
    return;
  }
  if (enemy.isTitanHand) {
    const cfg = TITAN_RAID_CONFIG[enemy.titanModeId] || TITAN_RAID_CONFIG.boss_tower;
    const hImg = IMGS[enemy.handSide === 'L' ? cfg.handLKey : cfg.handRKey];
    dyingEnemies.push({
      x: enemy.x, y: enemy.y,
      vx: (enemy.handSide === 'L' ? -70 : 70),
      vy: 30, dir: 1, scale: enemy.scale,
      isBoss: true, isPhantom: true,
      img: hImg, is4f: false, frame: 0,
      life: 0.65, maxLife: 0.65
    });
    spawnDust(enemy.x, enemy.y + 4, 0, 1.7);
    return;
  }
  if (dyingEnemies.length > 24) dyingEnemies.shift();
  const bio = getCurrentBiome();
  const walkKey = enemy.walkKey || (enemy.isBoss ? bio.bossWalkKey : (enemy.type === 'phantom' ? bio.hoverWalkKey : bio.meleeWalkKey));
  const staticKey = enemy.staticKey || (enemy.isBoss ? bio.bossKey : (enemy.type === 'phantom' ? bio.hoverKey : bio.meleeKey));
  const has4f = !!(walkKey && IMGS[walkKey] && IMGS[walkKey].complete && IMGS[walkKey].naturalWidth);
  const dur = enemy.isBoss ? 0.78 : 0.38;
  dyingEnemies.push({
    x: enemy.x,
    y: enemy.y,
    vx: (enemy.x >= zack.x ? 1 : -1) * (enemy.isBoss ? 55 : 115),
    vy: (enemy.y - zack.y) * 0.45,
    dir: enemy.dir || 1,
    scale: enemy.scale * (enemy.isBoss && has4f ? 1.12 : 1),
    isBoss: Boolean(enemy.isBoss),
    isPhantom: enemy.type === 'phantom',
    img: has4f ? IMGS[walkKey] : (IMGS[staticKey] || IMGS.enemyImp),
    is4f: has4f,
    frame: enemy.animFrame || 0,
    life: dur,
    maxLife: dur
  });
  spawnDust(enemy.x, enemy.y + 2, 0, enemy.isBoss ? 1.8 : 1.0);
}

function killEnemy(enemy) {
  if (!enemy || enemy._dead) return;
  enemy._dead = true;
  spawnDyingEnemy(enemy);
  spawnLootDrops(enemy.x, enemy.y, Boolean(enemy.isBoss));
  if (enemy.isBoss) triggerHitstop(0.058, true);
  if (state.activeDungeon) {
    const ad = state.activeDungeon;
    if (enemy.isTitanHand) {
      ad.titanHitFlash = 0.35;
      screenShake = Math.max(screenShake, 14);
      const remainingHands = enemies.filter(e => e !== enemy && e.isTitanHand && e.hp > 0);
      if (ad.id === 'boss_tower') {
        if (remainingHands.length === 0) {
          ad.titanExposed = true;
          ad.titanStunTimer = 8.0;
          spawnPopup(cw * 0.5, arenaBounds().minY + 36, 'CORE EXPOSED! 2× CRIT DMG!', '#66dcff', 22);
          showToast('BOTH MALAKOR HANDS SHATTERED! CORE EXPOSED — 2× CRIT DMG!');
          playSfx('burst');
        } else {
          spawnPopup(enemy.x, enemy.y - 44, 'TITAN HAND BROKEN!', '#ffd866', 18);
          playSfx('coin');
        }
      } else if (ad.id === 'xmas_tower') {
        const fl = ad.floor || ad.tier || 1;
        const handRecCp = getXmasTowerRecCp(fl);
        const bonusG = Math.round(handRecCp * 0.14);
        const bonusShards = Math.max(4, Math.round(3 + fl * 1.5));
        const bonusCookies = Math.max(8, Math.round(8 + fl * 2));
        state.gold += bonusG;
        state.relicShards = (state.relicShards || 0) + bonusShards;
        state.xmasCookies = (state.xmasCookies || 0) + bonusCookies;
        if (typeof SupabaseOnline !== 'undefined') {
          SupabaseOnline.queueCombatDelta({ xmasFloor: fl, xmasHands: 1, optGold: bonusG, optCookies: bonusCookies });
        }
        ad.sessionGold = (ad.sessionGold || 0) + bonusG;
        ad.sessionShards = (ad.sessionShards || 0) + bonusShards;
        ad.sessionCookies = (ad.sessionCookies || 0) + bonusCookies;
        ad.titanStunTimer = Math.max(ad.titanStunTimer || 0, 2.2);
        ad.titanRegenCd = 0;
        spawnPopup(enemy.x, enemy.y - 44, `HAND BROKEN! +${bonusCookies} COOKIE`, '#ffd98a', 18);
        playSfx('coin');
        if (ad.xmasPhase >= 3 && remainingHands.length === 0) {
          advanceXmasTowerFloor();
        }
      } else {
        const handRecCp = getDungeonRecCp(ad.id, ad.tier);
        const bonusG = Math.round(handRecCp * (ad.id === 'gold_vault' ? 0.25 : 0.08));
        state.gold += bonusG;
        ad.kills += 5;
        ad.titanStunTimer = Math.max(ad.titanStunTimer || 0, 3.5);
        ad.titanRegenCd = 6.5;
        spawnPopup(enemy.x, enemy.y - 44, `HAND BROKEN! +${fmtNum(bonusG)}G`, '#ffd866', 18);
        playSfx('coin');
        if ((ad.id === 'gold_vault' || ad.id === 'survival_trial') && ad.kills >= ad.target) {
          finishDungeonRun(true);
        }
      }
      return;
    }
    if (ad.id === 'xmas_tower') {
      const fl = ad.floor || 1;
      const fRecCp = getXmasTowerRecCp(fl);
      const mobG = Math.round(fRecCp * 0.008);
      const mobCookies = Math.max(2, Math.round(2 + (fl - 1) * 0.5));
      state.gold += mobG;
      state.xmasCookies = (state.xmasCookies || 0) + mobCookies;
      if (typeof SupabaseOnline !== 'undefined') {
        SupabaseOnline.queueCombatDelta({ xmasFloor: fl, xmasKills: 1, optGold: mobG, optCookies: mobCookies });
      }
      ad.sessionGold = (ad.sessionGold || 0) + mobG;
      ad.sessionCookies = (ad.sessionCookies || 0) + mobCookies;
      if (enemy.isXmasMiniBoss) {
        ad.xmasPhase = 3;
        ad.titanRegenCd = 0;
        const hasL = enemies.some(e => e.isTitanHand && e.handSide === 'L' && e.hp > 0);
        const hasR = enemies.some(e => e.isTitanHand && e.handSide === 'R' && e.hp > 0);
        if (!hasL) spawnTitanHand('xmas_tower', fl, 'L', 1.0);
        if (!hasR) spawnTitanHand('xmas_tower', fl, 'R', 1.0);
        enemies.forEach(e => {
          if (e.isTitanHand && e.titanModeId === 'xmas_tower' && e.hp > 0) {
            e.hp = e.maxHp;
            e.hitFlash = 0.22;
          }
        });
        screenShake = Math.max(screenShake, 16);
        playSfx('burst');
        spawnPopup(cw * 0.5, arenaBounds().minY + 36, 'MINI-BOSS DEFEATED! SHATTER KRAMPUS HANDS!', '#ffd98a', 20);
        showToast('MINI-BOSS DEFEATED! KRAMPUS HANDS EXPOSED — DESTROY BOTH HANDS TO CLEAR FLOOR!');
        return;
      }
      spawnPopup(enemy.x, enemy.y - 46, `+${mobCookies} COOKIE`, '#ffd98a', 13);
      if (ad.xmasPhase === 1) {
        ad.kills++;
        if (ad.kills >= ad.target) {
          ad.xmasPhase = 2;
          enemies = enemies.filter(e => e.isTitanHand || e.isBoss);
          spawnXmasMiniBoss(fl);
        }
      }
      return;
    }
    const mobRecCp = getDungeonRecCp(ad.id, ad.tier);
    const dngMobG = Math.round(mobRecCp * (ad.id === 'gold_vault' ? 0.012 : 0.005));
    state.gold += dngMobG;
    if (typeof SupabaseOnline !== 'undefined') {
      SupabaseOnline.queueCombatDelta({ dungeonMobs: 1, dungeonId: ad.id, optGold: dngMobG });
    }
    ad.kills++;
    if (ad.id === 'promo_trial') {
      if (ad.promoPhase === 1 && ad.kills >= ad.target) {
        ad.promoPhase = 2;
        enemies = enemies.filter(e => e.isBoss);
        const tRank = getPromoRankInfo(ad.promoTargetRank);
        spawnPromoBoss(tRank);
      } else if (ad.promoPhase === 2 && enemy.isBoss) {
        finishDungeonRun(true);
      }
      return;
    }
    if ((ad.id === 'boss_tower' || ad.id === 'tamamo_duel' || ad.id === 'yomi_duel') && enemy.isBoss) {
      finishDungeonRun(true);
    } else if (ad.id === 'gold_vault' && ad.kills >= ad.target) {
      finishDungeonRun(true);
    } else if (ad.id === 'survival_trial' && ad.kills >= ad.target) {
      finishDungeonRun(true);
    }
    return;
  }
  const gCurve = getGoldCurveMult(state.stage);
  const _codexGold = typeof getHeroCodexBonuses === 'function' ? getHeroCodexBonuses().goldPct : 0;
  const _pGoldMult = 1 + getPromoRankInfo(state.promoRank).goldBonus + getCoreTraitBonuses().goldPct + getRelicBonuses().goldPct + _codexGold;
  const goldGain = Math.round((enemy.isBoss ? 3600 : 125) * gCurve * _pGoldMult);
  state.gold += goldGain;
  if (!enemy.isBoss && typeof SupabaseOnline !== 'undefined') {
    SupabaseOnline.queueCombatDelta({ mobKills: 1, optGold: goldGain });
  }
  state.totalKills++;
  addQuestProgress('kills', 1); recordActivity('kills', 1);
  if (enemy.isBoss) {
    const clearLabel = stageLabel();
    const diaReward = 150 + state.chapter * 35 + (state.subStage === 10 ? 150 : 0);
    state.bossActive = false;
    state.bossTimer = 0;
    bossTelegraphs = [];
    bossCraters = [];
    state.farmLoop = false;
    state.diamond += diaReward;
    if (typeof SupabaseOnline !== 'undefined') {
      SupabaseOnline.queueCombatDelta({ bossKills: 1, optGold: goldGain, optDia: diaReward });
    }
    const shardDrop = 18 + state.chapter * 6;
    state.relicShards = (state.relicShards || 0) + shardDrop;
    spawnPopup(zack.x, zack.y - 110, `+${shardDrop} RELIC SHARDS`, '#70e4ff', 15);
    const prevChapter = state.chapter;
    state.subStage++;
    let chapterAdvanced = false;
    if (state.subStage > 10) {
      state.chapter++;
      state.subStage = 1;
      chapterAdvanced = true;
    }
    state.stage = (state.chapter - 1) * 10 + state.subStage;
    state.level = Math.max(state.level, state.stage);
    if (chapterAdvanced) {
      const prevBiome = CHAPTER_BIOMES[Math.max(0, prevChapter - 1) % CHAPTER_BIOMES.length];
      const nb = getCurrentBiome();
      if (typeof startBiomeCrossfade === 'function') {
        startBiomeCrossfade(prevBiome, nb, 1450);
      }
      // Dissolve old realm mobs smoothly & stream new realm vanguard from arena edges
      for (let i = 0; i < enemies.length; i++) {
        if (!enemies[i].isBoss && !enemies[i]._dead) spawnDyingEnemy(enemies[i]);
      }
      enemies = [];
      for (let i = 0; i < 6; i++) spawnSwarmEnemy(false);
      if (typeof scheduleAction === 'function') {
        scheduleAction(0.55, () => {
          if (state.activeDungeon) return;
          for (let i = 0; i < 6; i++) spawnSwarmEnemy(false);
        });
      }
      if (typeof showChapterBanner === 'function') {
        showChapterBanner(state.chapter, nb.name, nb.bossName);
      }
      showToast(`CHAPTER ${state.chapter} UNLOCKED: ${nb.name}!`);
    }
    state.killsTarget = typeof getStageKillsTarget === 'function' ? getStageKillsTarget(state.stage) : 25;
    state.kills = 0;
    state.stageMobHpPool = 0;
    state.missions[2].progress = (state.missions[2].progress || 0) + 1;
    addQuestProgress('boss', 1); recordActivity('bosses', 1);
    zack.hp = getStats().maxHp;
    screenShake = 14;
    spawnPopup(enemy.x, enemy.y - 60, `${clearLabel} CLEAR! +${diaReward} DIA`, '#5df2ff', 17);
    ['gold_vault', 'boss_tower', 'survival_trial'].forEach(k => {
      if ((state.dungeons[k].tickets || 0) < 10) {
        state.dungeons[k].tickets = (state.dungeons[k].tickets || 0) + 1;
      }
    });
    // Progressive Milestone Unlock Triggers (Pause & Celebrate Showcase!)
    let unlockMsg = '';
    if (state.stage === 3) {
      sanitizePartySlots(); rebuildSquadStrip();
      unlockMsg = ' · KRONOS (SSR) + SWITCH UNLOCKED';
      queueUnlockPopup({
        kicker: 'NEW ALLY JOINED',
        badge: 'CH 1-3 · SSR',
        icon: window.__A['kronos_portrait.png'],
        title: 'KRONOS',
        sub: 'CHRONO GUARDIAN',
        tone: 'cyan',
        flavor: 'The time-weaver joins your formation. Hero rotation is now active in the arena.',
        specs: [
          ['SLOT #2', 'Squad formation expanded to 2 Heroes'],
          ['SWITCH', 'Press Space or Portrait 02 for Tag-In Burst'],
          ['PASSIVE', 'Skill Haste + Chrono Time-Stop']
        ],
        ctaLabel: 'TRY SWITCH',
        ctaAction: () => { triggerTagBurst(); }
      });
    } else if (state.stage === 5) {
      unlockMsg = ' · GOLD VAULT UNLOCKED';
      queueUnlockPopup({
        kicker: 'RAID GATE UNLOCKED',
        badge: 'CH 1-5 · RAID',
        icon: window.__A['titan_gold_body.png'],
        title: 'GOLD VAULT',
        sub: 'AURELIUS · GILDED TITAN',
        tone: '',
        flavor: 'The Gilded Titan vault opens. Primary Gold source for Growth & Hero upgrades.',
        specs: [
          ['REWARDS', 'Tier-scaled Gold + Instant Sweep'],
          ['TICKETS', '3 starter Tickets (+1 per Stage Boss clear)']
        ],
        ctaLabel: 'ENTER RAID',
        ctaAction: () => { openModal('dungeon'); }
      });
    } else if (state.stage === 8) {
      sanitizePartySlots(); rebuildSquadStrip();
      unlockMsg = ' · KAEL (SSR) + SLOT #3 UNLOCKED';
      queueUnlockPopup({
        kicker: 'FULL SQUAD',
        badge: 'CH 1-8 · SSR',
        icon: window.__A['kael_portrait.png'],
        title: 'KAEL',
        sub: 'NECRO SOVEREIGN',
        tone: 'crimson',
        flavor: 'The Bone Sovereign claims the final slot. All 3-Hero squad passives are now active.',
        specs: [
          ['SLOT #3', 'Full rotation: Zack → Kronos → Kael'],
          ['SUSTAIN', 'Bone Carapace & Lifesteal vs Bosses']
        ],
        ctaLabel: 'VIEW HERO',
        ctaAction: () => { state.selectedHeroModalIdx = 2; openModal('hero'); }
      });
    } else if (state.stage === 11) {
      unlockMsg = ' · BOSS TOWER, SURVIVAL & AUTO-SWITCH UNLOCKED';
      queueUnlockPopup({
        kicker: 'CHAPTER 2 · EXPANSION',
        badge: 'CH 2-1 · RAID',
        icon: window.__A['titan_void_body.png'],
        title: 'TITAN RAID & AUTO',
        sub: 'MALAKOR · KAGUTSUCHI · AUTO-SWITCH',
        tone: 'cyan',
        flavor: 'All Titan Raid gates are now open alongside automatic Tag-In Burst rotation.',
        specs: [
          ['BOSS TOWER', 'Malakor · Farm Diamond & Core Exposed 2× Crit'],
          ['SURVIVAL', 'Kagutsuchi · Gear drops up to GOD tier'],
          ['AUTO-SWITCH', 'AUTO toggle unlocked at bottom-right']
        ],
        ctaLabel: 'OPEN DUNGEON',
        ctaAction: () => { openModal('dungeon'); }
      });
    } else if (state.stage === 51) {
      unlockMsg = ' · PHASE II MID-GAME UNLOCKED';
      queueUnlockPopup({
        kicker: 'PHASE II · MID GAME',
        badge: 'CH 6-1 · PHASE II',
        icon: window.__A['ico_trophy.png'],
        title: 'MID-GAME ASCENSION',
        sub: 'SCALED REWARDS & NEW REALM',
        tone: 'crimson',
        flavor: 'Phase II begins. Stage rewards, Dungeon loot, and Relic Shard drops scale up significantly.',
        specs: [
          ['REWARDS', 'Higher Gold, Diamond & Relic Shard scaling'],
          ['SUMMON', 'Recruit UR–GOD Heroes & Dupes in Hero Banner']
        ],
        ctaLabel: 'OPEN SUMMON',
        ctaAction: () => { state.shopSubTab = 'hero_banner'; openModal('shop'); }
      });
    } else if (state.stage === 101) {
      unlockMsg = ' · PHASE III LATE-GAME UNLOCKED';
      queueUnlockPopup({
        kicker: 'PHASE III · LATE GAME',
        badge: 'CH 11-1 · PHASE III',
        icon: window.__A['ico_trophy.png'],
        title: 'LATE-GAME ASCENSION',
        sub: 'SOVEREIGN DIFFICULTY & SCALING',
        tone: 'cyan',
        flavor: 'Entering Late Game. Higher Gold, Diamond, and Raid Tier scaling are now active.',
        specs: [
          ['SCALING', 'Massive Stage & Boss Tower reward multipliers'],
          ['STAR UP', 'Collect Hero Dupes in Summon to unlock ★2/★4 Passives']
        ],
        ctaLabel: 'VIEW ROADMAP',
        ctaAction: () => { state.missionTab = 'roadmap'; openModal('mission'); }
      });
    } else if (state.stage === 151) {
      unlockMsg = ' · PHASE IV ENDGAME UNLOCKED';
      queueUnlockPopup({
        kicker: 'PHASE IV · ENDGAME',
        badge: 'CH 16-1 · ASCENSION',
        icon: window.__A['gear_wep_lr_plus.png'],
        title: 'ENDGAME ASCENSION',
        sub: 'LR+ & GOD RELIC ERA',
        tone: '',
        flavor: 'Entering the final gauntlet. Hunt LR+ and GOD Relics on the road to Godhood.',
        specs: [
          ['TARGET', 'Gear Forge Lv.15+ & Survival Tier 14–18+'],
          ['MILESTONE', 'Phase IV Roadmap rewards ready to claim']
        ],
        ctaLabel: 'VIEW ROADMAP',
        ctaAction: () => { state.missionTab = 'roadmap'; openModal('mission'); }
      });
    } else if (state.stage === 201) {
      unlockMsg = ' · SOVEREIGN GODHOOD ACHIEVED';
      queueUnlockPopup({
        kicker: 'APEX CLEAR',
        badge: 'CH 21-1 · GODHOOD',
        icon: window.__A['gear_wep_god.png'],
        title: 'SOVEREIGN GODHOOD',
        sub: 'CH 20-10 CONQUERED',
        tone: '',
        flavor: 'All 4 progression phases conquered. Claim your apex rewards in Roadmap.',
        specs: [
          ['REWARD', '+5,000 Diamond & +25M Gold'],
          ['ENDLESS', 'Push the highest Titan Raid Tiers']
        ],
        ctaLabel: 'CLAIM REWARD',
        ctaAction: () => { state.missionTab = 'roadmap'; openModal('mission'); }
      });
    }
    showToast(`BOSS CLEARED! ADVANCED TO ${stageLabel()} (+${diaReward} DIA)${unlockMsg}`);
    if (typeof pushCombatLog === 'function') {
      pushCombatLog('boss', `${clearLabel} BOSS CLEAR · +${fmtNum(goldGain)}G · +${diaReward} DIA`);
      if (unlockMsg) pushCombatLog('unlock', `UNLOCK${unlockMsg}`);
    }
    playSfx('coin');
    saveGameState();
  } else {
    if (!state.bossActive && !state.farmLoop && state.kills < state.killsTarget) {
      state.stageMobHpPool = (state.stageMobHpPool || 0) + Math.max(0, Math.round(enemy.maxHp || 0));
    }
    state.kills = Math.min(state.killsTarget, state.kills + 1);
    if (state.kills >= state.killsTarget && !state.bossActive && !state.farmLoop) {
      spawnBossOverlord();
    }
  }
  updateNavBadges();
}

function failBossToFarmLoop(reasonText) {
  const boss = enemies.find(e => e.isBoss);
  const biome = getCurrentBiome();
  const bossMaxHp = boss ? Math.max(1, Math.round(boss.maxHp || 1)) : 1;
  const bossHp = boss ? Math.max(0, Math.round(boss.hp || 0)) : 0;
  const dmgDealt = Math.max(0, bossMaxHp - bossHp);
  const leftPct = Math.max(0, Math.min(100, Math.round((bossHp / bossMaxHp) * 100)));
  const maxBossSec = state.bossMaxTimer || 30;
  const elapsedSec = Math.max(0.1, maxBossSec - (state.bossTimer || 0));
  const stats = getStats();
  const recCp = getStageRecCp(state.stage);
  const liveDpsRaw = typeof computeLiveDps === 'function' ? computeLiveDps() : 0;
  const liveDpsVal = typeof liveDpsRaw === 'number'
    ? liveDpsRaw
    : (liveDpsRaw && Number.isFinite(liveDpsRaw.totalDps) ? Math.round(liveDpsRaw.totalDps) : 0);
  const liveDps = liveDpsVal > 0 ? liveDpsVal : Math.round(dmgDealt / elapsedSec);
  const causeCode = /timer|expired/i.test(String(reasonText || '')) ? 'time' : 'hp';
  const bossIcons = [window.__A['boss_overlord.png'], window.__A['boss_ch2_titan.png'], window.__A['boss_ch3_omega.png']];
  const bossIcon = bossIcons[(Math.max(1, state.chapter || 1) - 1) % bossIcons.length];

  state.bossActive = false;
  state.bossTimer = 0;
  state.farmLoop = true;
  if (typeof bossRetryCd === 'number') bossRetryCd = BOSS_RETRY_COOLDOWN_SEC;
  enemies = enemies.filter(e => !e.isBoss);
  bossTelegraphs = [];
  bossCraters = [];
  lootDrops = [];
  zack.hp = stats.maxHp;
  showToast(`${reasonText} — Farm Loop ${stageLabel()} (Retry CD ${BOSS_RETRY_COOLDOWN_SEC}s)`);
  if (typeof pushCombatLog === 'function') {
    pushCombatLog('boss', `${stageLabel()} DEFEAT · ${biome.bossName} (${leftPct}% HP left)`);
  }
  if (typeof queueDefeatDossier === 'function') {
    queueDefeatDossier({
      mode: 'stage',
      kicker: 'STAGE BOSS DEFEAT',
      title: `${stageLabel()} · ${biome.bossName}`,
      icon: bossIcon,
      causeCode,
      maxSec: maxBossSec,
      elapsedSec,
      myCp: stats.cp,
      recCp,
      dps: liveDps,
      dpsNote: `DMG ${fmtNum(dmgDealt)}`,
      progressKind: 'boss_hp',
      progressLabel: `${biome.bossName} · REMAINING HP`,
      progressValue: `${fmtNum(bossHp)} / ${fmtNum(bossMaxHp)} (${leftPct}% LEFT)`,
      progressPct: leftPct,
      progressSub: `Dealt ${fmtNum(dmgDealt)} damage (${100 - leftPct}% Boss HP) before ${causeCode === 'hp' ? 'KO' : 'timeout'}`,
      fourthLabel: 'RETRY COOLDOWN',
      fourthValue: `${BOSS_RETRY_COOLDOWN_SEC}s`,
      fourthSub: 'FARM LOOP ACTIVE'
    });
  }
  saveGameState();
}
