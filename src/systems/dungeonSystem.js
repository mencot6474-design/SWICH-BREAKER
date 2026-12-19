// Dungeon runs, Titan Raid hands/slams, Rival Duels (Tamamo/Yomi), and Promotion Boss.
'use strict';


function grantDungeonRewards(modeDef, tier, isSweep = false, onApproved = null) {
  const rw = modeDef.rewardFn(tier);
  const _finalize = (srv) => {
    if (!srv || !srv.serverAuthoritative) {
      state.gold += rw.gold;
      state.diamond += rw.dia;
    }
    if (typeof onApproved === 'function') onApproved(srv);
    let gearMsg = '';
    const droppedGears = [];
    if (rw.gear) {
      const allowed = new Set(getSurvivalGearTiers(tier));
      const pool = state.gears.filter(g => allowed.has(g.tier));
      const dropCnt = Math.max(1, rw.gearCount || 1);
      for (let i = 0; i < dropCnt; i++) {
        const pick = pool[Math.floor(Math.random() * pool.length)] || state.gears[10];
        pick.count++;
        droppedGears.push(pick);
      }
      const lead = droppedGears[0];
      gearMsg = dropCnt > 1
        ? ` + ${dropCnt}x GEAR (incl. ${lead.name} ${lead.tier.replace('_plus', '+').toUpperCase()})`
        : ` + 1x ${lead.name} (${lead.tier.replace('_plus', '+').toUpperCase()})`;
    }
    const prefix = isSweep ? `SWEEP ${modeDef.name} T${tier}` : `${modeDef.name} T${tier} CLEAR!`;
    const parts = [];
    if (rw.gold > 0) parts.push(`+${fmtNum(rw.gold)}G`);
    if (rw.dia > 0) parts.push(`+${fmtNum(rw.dia)} DIA`);
    showToast(`${prefix} ${parts.join(' ')}${gearMsg}`);
    if (typeof pushCombatLog === 'function') {
      pushCombatLog('dungeon', `${prefix} · ${parts.join(' · ')}`);
      if (droppedGears.length) {
        droppedGears.forEach(pick => {
          pushCombatLog('drop', `DROP: <span class="tel-tier-${pick.tier}">1x ${pick.name} (${pick.tier.replace('_plus', '+').toUpperCase()})</span>`);
        });
      }
    }
    playSfx('coin');
    saveGameState();
  };
  if (typeof SupabaseOnline !== 'undefined' && SupabaseOnline.isOnlineReady()) {
    SupabaseOnline.claimRewardVerified('dungeon_clear', '', { stage: state.stage, tier, meta: { modeId: modeDef.id } }, _finalize);
  } else {
    _finalize({ serverAuthoritative: false });
  }
}

function startDungeonRun(modeId) {
  if (typeof battleTransitionActive !== 'undefined' && battleTransitionActive) return;
  if (state.activeDungeon) { showToast('Finish the active Dungeon first!'); return; }
  if (!isDungeonUnlocked(modeId)) {
    const reqLbl = stageNumToLabel(getDungeonUnlockStage(modeId));
    showToast(`Dungeon locked! Reach ${reqLbl} to unlock.`);
    return;
  }
  const modeDef = DUNGEON_MODES.find(m => m.id === modeId);
  const prog = state.dungeons[modeId];
  if (!modeDef || !prog) return;
  if (prog.tickets <= 0) { showToast('Out of Tickets! Defeat a Stage Boss for +1 Ticket.'); return; }

  prog.tickets--;
  const tier = prog.selectedTier;
  const titanInfo = TITAN_RAID_CONFIG[modeId];
  const heroName = (getActiveHero().name || 'HERO').toUpperCase();
  const subTxt = titanInfo ? `${heroName} vs ${titanInfo.name}` : `ENTERING ${modeDef.name}`;
  playBattleTransition({
    title: `${modeDef.name} · TIER ${tier}`,
    subtitle: subTxt,
    duration: 1400,
    onMidpoint: () => {
  // Save main stage snapshot cleanly
  savedStageSnapshot = {
    enemies: enemies.slice(),
    bossActive: state.bossActive,
    bossTimer: state.bossTimer
  };
  state.bossActive = false;
  state.bossTimer = 0;
  enemies = [];
  bossTelegraphs = [];
  bossCraters = [];
  lootDrops = [];
  if (Array.isArray(delayedActions)) delayedActions.length = 0;
  zack.hp = getStats().maxHp;
  zack.shieldHp = 0;
  zack.shieldTimer = 0;

  state.activeDungeon = {
    id: modeId,
    name: modeDef.name,
    tier,
    timer: 60.0,
    maxTimer: 60.0,
    kills: 0,
    target: modeDef.targetFn(tier),
    spawnCd: 0.1,
    titanHitFlash: 0,
    titanStunTimer: 0,
    titanExposed: false,
    titanRegenCd: 0
  };

  const bEnter = arenaBounds();
  zack.x = Math.max(bEnter.minX + 24, Math.min(bEnter.maxX - 24, cw * 0.5));
  zack.y = Math.max(bEnter.minY + 24, Math.min(bEnter.maxY - 14, (bEnter.minY + bEnter.maxY) * 0.62));

  if (modeId === 'boss_tower') {
    const b = arenaBounds();
    const recCp = getDungeonRecCp('boss_tower', tier);
    const maxHp = Math.round(recCp * 22);
    enemies.push({
      id: Math.random(),
      type: 'boss',
      isBoss: true,
      isTitanCore: true,
      titanModeId: 'boss_tower',
      isDungeonMob: true,
      x: cw * 0.5,
      y: b.minY + 18,
      vx: 0, vy: 0, dir: 1,
      hp: maxHp, maxHp,
      speed: 0,
      atk: Math.round(recCp * 0.035),
      atkCd: 99,
      radius: 66,
      bobPhase: 0,
      hitFlash: 0,
      scale: 1.0
    });
    spawnTitanHand('boss_tower', tier, 'L', 1.0);
    spawnTitanHand('boss_tower', tier, 'R', 1.0);
  } else {
    for (let i = 0; i < 14; i++) spawnDungeonMob(modeId, tier, true);
    spawnTitanHand(modeId, tier, 'L', 1.0);
    spawnTitanHand(modeId, tier, 'R', 1.0);
  }

  screenShake = 10;
  showToast(`ENTERING ${modeDef.name} TIER ${tier}! (60s)`);
  saveGameState();
    }
  });
}

function getTitanHandLaneBounds(side) {
  const b = arenaBounds();
  const midX = cw * 0.5;
  const pad = 42;
  if (side === 'L') {
    return { minX: b.minX + 12, maxX: Math.max(b.minX + 24, midX - pad) };
  }
  return { minX: Math.min(b.maxX - 24, midX + pad), maxX: b.maxX - 12 };
}

function spawnTitanHand(modeId, tier, side, hpRatio = 1.0) {
  const b = arenaBounds();
  const lane = getTitanHandLaneBounds(side);
  const recCp = modeId === 'xmas_tower'
    ? getXmasTowerRecCp(tier)
    : (modeId === 'world_boss' ? Math.max(12000, Math.round(getStats().cp)) : getDungeonRecCp(modeId, tier));
  const hpMult = modeId === 'boss_tower'
    ? 4.5
    : (modeId === 'xmas_tower' ? 7.5 : (modeId === 'world_boss' ? 3.2 : (modeId === 'gold_vault' ? 3.5 : 4.2)));
  const atkMult = modeId === 'boss_tower'
    ? 0.025
    : (modeId === 'xmas_tower' ? 0.034 : (modeId === 'world_boss' ? 0.022 : (modeId === 'gold_vault' ? 0.018 : 0.024)));
  const isWbHand = modeId === 'world_boss';
  const maxHp = isWbHand ? 1e18 : Math.round(recCp * hpMult * hpRatio);
  const wbHandAtk = isWbHand
    ? Math.max(80, Math.round((getStats().maxHp || 4000) * 0.12))
    : Math.round(recCp * atkMult);
  const homeX = side === 'L'
    ? Math.max(lane.minX + 18, Math.min(lane.maxX - 18, cw * 0.24))
    : Math.max(lane.minX + 18, Math.min(lane.maxX - 18, cw * 0.76));
  const homeY = b.minY + Math.min(54, (b.maxY - b.minY) * 0.28);
  // Titan Hand size (-30% scaled) across all Titan Raid Dungeons & Christmas Infinite Tower
  const handScale = Math.max(1.08, Math.min(1.68, (cw * 0.27) / 160)) * 0.70;
  enemies.push({
    id: Math.random(),
    type: 'phantom',
    isBoss: false,
    isTitanHand: true,
    isWorldBossHand: isWbHand,
    handSide: side,
    titanModeId: modeId,
    isDungeonMob: true,
    x: homeX,
    y: homeY,
    homeX,
    homeY,
    vx: 0, vy: 0,
    dir: 1,
    hp: maxHp,
    maxHp,
    speed: 78,
    atk: wbHandAtk,
    atkCd: 1.5,
    skillCd: side === 'L' ? 0.35 : 1.15,
    radius: 64,
    bobPhase: side === 'L' ? 0 : Math.PI,
    hitFlash: 0,
    telegraphing: 0,
    slamAnim: 0,
    scale: handScale
  });
}

function spawnTitanHandSlam(hand) {
  const b = arenaBounds();
  const lane = getTitanHandLaneBounds(hand.handSide);
  const cfg = TITAN_RAID_CONFIG[hand.titanModeId] || TITAN_RAID_CONFIG.boss_tower;
  hand.patternIdx = ((hand.patternIdx || 0) + 1) % 2;
  const isSweep = hand.patternIdx === 1;
  const dur = isSweep ? 0.85 : 0.92;
  const laneMin = Math.min(lane.maxX, lane.minX + 36);
  const laneMax = Math.max(laneMin, lane.maxX - 36);
  const rawTx = zack.x + (Math.random() - 0.5) * (isSweep ? 24 : 44);
  const tx = Math.max(laneMin, Math.min(laneMax, rawTx));
  const ty = Math.max(b.minY + 38, Math.min(b.maxY - 26, zack.y + (Math.random() - 0.5) * 22));
  hand.telegraphing = dur;
  hand.telegraphMax = dur;
  hand.telegraphTarget = { x: tx, y: ty };
  hand.leapStart = { x: hand.x, y: hand.y };
  hand.leapLand = { x: tx, y: ty };
  hand.leapLift = isSweep ? 22 : 36;
  bossTelegraphs.push({
    x: tx, y: ty,
    rx: isSweep ? 204 : 162,
    ry: isSweep ? 62 : 74,
    name: isSweep ? `${cfg.slamName} · SWEEP` : cfg.slamName,
    bioIdx: hand.titanModeId === 'survival_trial' ? 0 : (hand.titanModeId === 'boss_tower' ? 1 : 2),
    bossRef: hand,
    isTitanSlam: true,
    isSweep,
    timer: dur,
    maxTimer: dur,
    dodgeQueued: false
  });
  playSfx('smoke');
}

function spawnDungeonMob(modeId, tier, scatter = false) {
  const b = arenaBounds();
  const isPhantom = modeId === 'survival_trial' ? Math.random() < 0.55 : Math.random() < 0.35;
  let x, y;
  if (scatter) {
    const ang = Math.random() * Math.PI * 2;
    const dist = 120 + Math.random() * 220;
    x = Math.max(b.minX, Math.min(b.maxX, zack.x + Math.cos(ang) * dist));
    y = Math.max(b.minY + 12, Math.min(b.maxY, zack.y + Math.sin(ang) * dist * 0.55));
  } else {
    // Spawn ONLY from Left, Right, or Bottom edges — NEVER from the top boundary!
    const roll = Math.random();
    const ySpan = Math.max(10, b.maxY - b.minY - 16);
    if (roll < 0.42) { x = Math.max(cw * 0.05, b.minX - 24); y = b.minY + 12 + Math.random() * ySpan; }
    else if (roll < 0.84) { x = Math.min(cw * 0.95, b.maxX + 24); y = b.minY + 12 + Math.random() * ySpan; }
    else { x = b.minX + 18 + Math.random() * Math.max(20, b.maxX - b.minX - 36); y = b.maxY + 8; }
  }
  const recCp = getDungeonRecCp(modeId, tier);
  const hpFactor = modeId === 'gold_vault' ? (isPhantom ? 1.4 : 1.0) : (isPhantom ? 1.8 : 1.3);
  const atkFactor = modeId === 'gold_vault' ? 0.008 : 0.012;
  const maxHp = Math.round(recCp * hpFactor);
  enemies.push({
    id: Math.random(),
    type: isPhantom ? 'phantom' : 'imp',
    isBoss: false,
    isDungeonMob: true,
    x, y, vx: 0, vy: 0,
    dir: x > zack.x ? -1 : 1,
    hp: maxHp, maxHp,
    speed: (isPhantom ? 66 : 82) + Math.random() * 18,
    atk: Math.round(recCp * atkFactor),
    atkCd: 0.7 + Math.random() * 0.6,
    radius: isPhantom ? 28 : 24,
    bobPhase: Math.random() * Math.PI * 2,
    hitFlash: 0,
    scale: isPhantom ? 0.52 : 0.46
  });
}

function startTamamoRivalDuel() {
  if (typeof battleTransitionActive !== 'undefined' && battleTransitionActive) return;
  if ((state.stage || 1) < 51) {
    showToast('Clear CH 5-10 first to unlock the 1v1 Rival Duel vs Tamamo!');
    return;
  }
  if (state.activeDungeon) {
    showToast('Finish the active Dungeon or Duel first!');
    return;
  }
  savedStageSnapshot = {
    enemies: enemies.slice(),
    bossActive: state.bossActive,
    bossTimer: state.bossTimer
  };
  state.bossActive = false;
  state.bossTimer = 0;
  bossTelegraphs = [];
  bossCraters = [];
  lootDrops = [];
  if (Array.isArray(delayedActions)) delayedActions.length = 0;
  enemies = [];

  state.activeDungeon = {
    id: 'tamamo_duel',
    name: 'RIVAL DUEL · TAMAMO',
    tier: 1,
    timer: 45.0,
    maxTimer: 45.0,
    kills: 0,
    target: 1
  };

  const stats = getStats();
  zack.hp = stats.maxHp;
  zack.shieldHp = 0;
  zack.shieldTimer = 0;
  const b = arenaBounds();
  const duelHp = Math.max(185000, Math.round(stats.atk * 52));
  const duelAtk = Math.max(240, Math.round(stats.maxHp * 0.065));
  enemies.push(initBossSkyDrop({
    id: Math.random(),
    type: 'boss',
    isBoss: true,
    isTamamoRival: true,
    isDungeonMob: true,
    x: cw * 0.76,
    y: (b.minY + b.maxY) * 0.5,
    vx: 0, vy: 0, dir: -1,
    hp: duelHp, maxHp: duelHp,
    speed: 74,
    atk: duelAtk,
    atkCd: 1.25,
    radius: 44,
    bobPhase: 0,
    hitFlash: 0,
    scale: 0.78
  }, {
    kind: 'tamamoTorii',
    dy: 12,
    scale: 1.45,
    dur: 0.72,
    opts: { anchor: 'bottom', popIn: true, allowOnHero: true }
  }));

  closeModal();
  playSfx('kunai');
  showToast('1v1 RIVAL DUEL: DEFEAT TAMAMO (UR) IN 45s!');
  saveGameState();
}

function startYomiRivalDuel() {
  if (typeof battleTransitionActive !== 'undefined' && battleTransitionActive) return;
  if ((state.stage || 1) < 101) {
    showToast('Clear CH 10-10 first to unlock the 1v1 Rival Duel vs Yomi!');
    return;
  }
  if (state.activeDungeon) { showToast('Finish the active Dungeon or Duel first!'); return; }
  closeModal();
  savedStageSnapshot = {
    enemies: enemies.slice(),
    bossActive: state.bossActive,
    bossTimer: state.bossTimer
  };
  state.bossActive = false;
  state.bossTimer = 0;
  state.farmLoop = false;
  enemies = [];
  dyingEnemies = [];
  bossTelegraphs = [];
  bossCraters = [];
  lootDrops = [];
  if (Array.isArray(delayedActions)) delayedActions.length = 0;
  const stats = getStats();
  const b = arenaBounds();
  state.activeDungeon = {
    id: 'yomi_duel',
    name: 'RIVAL DUEL · YOMI',
    tier: 2,
    timer: 45,
    maxTimer: 45,
    kills: 0,
    target: 1
  };
  zack.x = cw * 0.28;
  zack.y = (b.minY + b.maxY) * 0.5;
  zack.hp = stats.maxHp;
  zack.shieldHp = 0;
  zack.shieldTimer = 0;
  const duelHp = Math.max(260000, Math.round(stats.atk * 56));
  const duelAtk = Math.max(360, Math.round(stats.maxHp * 0.075));
  enemies.push(initBossSkyDrop({
    id: Math.random(),
    type: 'boss',
    isBoss: true,
    isYomiRival: true,
    isDungeonMob: true,
    x: cw * 0.76,
    y: (b.minY + b.maxY) * 0.5,
    vx: 0, vy: 0, dir: -1,
    hp: duelHp, maxHp: duelHp,
    speed: 62,
    atk: duelAtk,
    atkCd: 1.25,
    radius: 50,
    bobPhase: 0,
    hitFlash: 0,
    telegraphing: 0,
    specialCd: 3.1,
    scale: 0.74
  }, {
    kind: 'yomiDragon',
    dy: 12,
    scale: 1.55,
    dur: 0.76,
    opts: { anchor: 'bottom', popIn: true, allowOnHero: true }
  }));
  playSfx('kunai');
  showToast('1v1 RIVAL DUEL: Defeat YOMI in 45s to unlock UR Crafting!');
  syncHud();
}

function spawnPromoElite(targetRank, eliteHp, eliteAtk, initialIdx = -1) {
  const b = arenaBounds();
  let ex, ey, dir;
  if (initialIdx >= 0) {
    const col = initialIdx % 4;
    const row = Math.floor(initialIdx / 4);
    ex = Math.min(b.maxX - 24, cw * (0.50 + col * 0.115) + (Math.random() - 0.5) * 28);
    ey = b.minY + 26 + (row / 3) * Math.max(40, (b.maxY - b.minY - 52)) + (Math.random() - 0.5) * 16;
    dir = -1;
  } else {
    const fromRight = Math.random() < 0.72;
    ex = fromRight ? (b.maxX + 18 + Math.random() * 26) : (b.minX - 18 - Math.random() * 26);
    ey = b.minY + 22 + Math.random() * Math.max(30, (b.maxY - b.minY - 44));
    dir = fromRight ? -1 : 1;
  }
  const isPhantom = Math.random() < 0.45;
  enemies.push({
    id: Math.random(),
    type: isPhantom ? 'phantom' : 'imp',
    isBoss: false,
    isPromoElite: true,
    isDungeonMob: true,
    x: ex, y: ey,
    vx: 0, vy: 0,
    dir,
    hp: eliteHp, maxHp: eliteHp,
    speed: (isPhantom ? 78 : 94) + Math.random() * 14,
    atk: eliteAtk,
    atkCd: 0.75 + Math.random() * 0.45,
    radius: isPhantom ? 28 : 24,
    bobPhase: Math.random() * Math.PI * 2,
    hitFlash: 0,
    scale: isPhantom ? 0.58 : 0.52
  });
}

function spawnPromoBoss(targetRank) {
  const b = arenaBounds();
  const reqCp = Math.max(1e9, targetRank.recCp || 1e9);
  const bossHp = Math.round(reqCp * PROMO_BOSS_HP_PER_CP);
  const bossAtk = Math.round(reqCp * PROMO_BOSS_ATK_PER_CP);
  const bx = (b.minX + b.maxX) * 0.5;
  const by = (b.minY + b.maxY) * 0.5;
  enemies.push(initBossSkyDrop({
    id: Math.random(),
    type: 'boss',
    isBoss: true,
    isPromoBoss: true,
    isDungeonMob: true,
    name: targetRank.bossName,
    x: bx, y: by,
    vx: 0, vy: 0,
    dir: zack.x >= bx ? 1 : -1,
    hp: bossHp, maxHp: bossHp,
    speed: 68,
    atk: bossAtk,
    atkCd: 1.10,
    skillCd: 1.8,
    radius: 58,
    bobPhase: 0,
    hitFlash: 0,
    scale: 0.90
  }));
  spawnPopup(bx, by - 96, `PHASE 2 · ${targetRank.bossName}!`, targetRank.color, 21);
  playSfx('kunai');
}

function startPromotionTrial() {
  if (typeof battleTransitionActive !== 'undefined' && battleTransitionActive) return;
  if (state.activeDungeon) { showToast('Finish the active Dungeon first!'); return; }
  const nextRank = getNextPromoRank();
  if (!nextRank) { showToast('Already at MAX Promotion Rank (TRANSCENDENT)!'); return; }

  closeModal(true);
  playBattleTransition({
    title: `PROMOTION TRIAL · ${nextRank.name}`,
    subtitle: `2-PHASE GAUNTLET · ${PROMO_ELITE_TARGET} ELITES → ${nextRank.bossName} (${Math.round(PROMO_TRIAL_DURATION)}s)`,
    onMidpoint: () => {
      savedStageSnapshot = {
        enemies: enemies.slice(),
        bossActive: state.bossActive,
        bossTimer: state.bossTimer
      };
      state.bossActive = false;
      state.bossTimer = 0;
      bossTelegraphs = [];
      bossCraters = [];
      lootDrops = [];
      if (Array.isArray(delayedActions)) delayedActions.length = 0;
      enemies = [];

      // CP-calibrated Elite scaling directly anchored to target rank's recCp
      const reqCp = Math.max(1e9, nextRank.recCp || 1e9);
      const eliteHp = Math.round(reqCp * PROMO_ELITE_HP_PER_CP);
      const eliteAtk = Math.round(reqCp * PROMO_ELITE_ATK_PER_CP);
      const initialWave = Math.min(16, PROMO_ELITE_TARGET);

      state.activeDungeon = {
        id: 'promo_trial',
        name: `PROMO: ${nextRank.name}`,
        tier: nextRank.rank,
        promoTargetRank: nextRank.rank,
        promoPhase: 1,
        timer: PROMO_TRIAL_DURATION,
        maxTimer: PROMO_TRIAL_DURATION,
        kills: 0,
        target: PROMO_ELITE_TARGET,
        spawnedElites: initialWave,
        eliteHp,
        eliteAtk,
        spawnCd: 0.22
      };

      const stats = getStats();
      zack.hp = stats.maxHp;
      zack.shieldHp = 0;
      zack.shieldTimer = 0;
      const b = arenaBounds();
      zack.x = cw * 0.24;
      zack.y = (b.minY + b.maxY) * 0.54;

      // Phase 1: Spawn initial 16 Elite Guardians; remaining 84 stream continuously in updateLoop
      for (let i = 0; i < initialWave; i++) {
        spawnPromoElite(nextRank, eliteHp, eliteAtk, i);
      }
      playSfx('burst');
      showToast(`PHASE 1/2: Defeat ${PROMO_ELITE_TARGET} Elite Guardians to summon ${nextRank.bossName}!`);
    }
  });
}

function getXmasTowerRecCp(floor) {
  // 1 Floor = 1 full Arena Chapter (CH F-10): F1=CH 1-10 (28.5K), F5=CH 5-10 (3M), F10=CH 10-10 (1B), F20=100B, F30=1T...
  const eqStage = Math.max(1, Math.floor(floor || 1)) * 10;
  if (typeof getStageRecCp === 'function') return getStageRecCp(eqStage);
  return Math.round(28480 * Math.pow(3.2, Math.max(0, Math.floor(floor || 1) - 1)));
}

function getXmasTowerWaveTarget(floor) {
  const f = Math.max(1, Math.floor(floor || 1));
  return 12 + Math.min(20, (f - 1) * 2);
}

function getXmasTowerFloorRewards(floor) {
  const f = Math.max(1, Math.floor(floor || 1));
  const recCp = getXmasTowerRecCp(f);
  const isMilestone = (f % 5 === 0);
  return {
    gold: Math.round(recCp * 0.72),
    dia: Math.round((160 + f * 35) * (isMilestone ? 1.8 : 1)),
    shards: Math.round((14 + f * 5) * (isMilestone ? 1.6 : 1)),
    cookies: Math.round((45 + f * 12) * (isMilestone ? 1.75 : 1)),
    gear: isMilestone,
    gearCount: isMilestone ? Math.min(4, 1 + Math.floor(f / 10)) : 0
  };
}

function spawnXmasMob(floor, scatter = false) {
  const b = arenaBounds();
  const isSnowman = Math.random() < 0.45;
  let x, y;
  if (scatter) {
    const ang = Math.random() * Math.PI * 2;
    const dist = 120 + Math.random() * 210;
    x = Math.max(b.minX, Math.min(b.maxX, zack.x + Math.cos(ang) * dist));
    y = Math.max(b.minY + 12, Math.min(b.maxY, zack.y + Math.sin(ang) * dist * 0.55));
  } else {
    const roll = Math.random();
    const ySpan = Math.max(10, b.maxY - b.minY - 16);
    if (roll < 0.42) { x = Math.max(cw * 0.05, b.minX - 24); y = b.minY + 12 + Math.random() * ySpan; }
    else if (roll < 0.84) { x = Math.min(cw * 0.95, b.maxX + 24); y = b.minY + 12 + Math.random() * ySpan; }
    else { x = b.minX + 18 + Math.random() * Math.max(20, b.maxX - b.minX - 36); y = b.maxY + 8; }
  }
  const recCp = getXmasTowerRecCp(floor);
  const maxHp = Math.round(recCp * (isSnowman ? 1.55 : 1.15));
  enemies.push({
    id: Math.random(),
    type: isSnowman ? 'phantom' : 'imp',
    isBoss: false,
    isDungeonMob: true,
    isXmasMob: true,
    xmasMobKind: isSnowman ? 'snowman' : 'elf',
    walkKey: isSnowman ? 'xmasMobSnowmanWalk4f' : 'xmasMobElfWalk4f',
    atkKey: isSnowman ? 'xmasMobSnowmanAtk4f' : 'xmasMobElfAtk4f',
    staticKey: isSnowman ? 'xmasMobSnowman' : 'xmasMobElf',
    x, y, vx: 0, vy: 0,
    dir: x > zack.x ? -1 : 1,
    hp: maxHp, maxHp,
    speed: (isSnowman ? 70 : 88) + Math.random() * 16,
    atk: Math.round(recCp * (isSnowman ? 0.016 : 0.012)),
    atkCd: 0.7 + Math.random() * 0.5,
    radius: isSnowman ? 28 : 24,
    bobPhase: Math.random() * Math.PI * 2,
    hitFlash: 0,
    scale: isSnowman ? 0.48 : 0.46
  });
}

function spawnXmasMiniBoss(floor) {
  const b = arenaBounds();
  const eqStage = Math.max(1, Math.floor(floor || 1)) * 10;
  const recCp = getXmasTowerRecCp(floor);
  const killsReq = typeof getStageKillsTarget === 'function' ? getStageKillsTarget(eqStage) : 30;
  const maxHp = Math.round(recCp * 0.933 * killsReq * 1.35);
  const atk = Math.round(recCp * 0.036 * 1.15);
  const bx = zack.x < cw * 0.5 ? Math.min(b.maxX - 42, cw * 0.74) : Math.max(b.minX + 42, cw * 0.26);
  const by = Math.max(b.minY + 34, Math.min(b.maxY - 24, (b.minY + b.maxY) * 0.54));
  enemies.push(initBossSkyDrop({
    id: Math.random(),
    type: 'boss',
    isBoss: true,
    isDungeonMob: true,
    isXmasMiniBoss: true,
    walkKey: 'xmasMinibossWalk4f',
    atkKey: 'xmasMinibossAtk4f',
    staticKey: 'xmasMiniboss',
    x: bx, y: by,
    vx: 0, vy: 0,
    dir: bx >= zack.x ? -1 : 1,
    hp: maxHp, maxHp,
    speed: 74,
    atk,
    atkCd: 1.15,
    skillCd: 2.2,
    radius: 44,
    bobPhase: 0,
    hitFlash: 0,
    scale: 0.72
  }, {
    kind: 'astralisPillar',
    dy: 14,
    scale: 1.55,
    dur: 0.72,
    opts: { anchor: 'bottom', popIn: true, allowOnHero: true }
  }));
  playSfx('kunai');
  screenShake = Math.max(screenShake, 16);
  spawnPopup(cw * 0.5, b.minY + 34, `FLOOR ${floor} MINI-BOSS · NUTCRACKER WARLORD!`, '#ff6b8b', 20);
  showToast(`FLOOR ${floor} MINI-BOSS: NUTCRACKER WARLORD DESCENDS!`);
}

function startXmasTowerRun(startFloor = null) {
  if (typeof battleTransitionActive !== 'undefined' && battleTransitionActive) return;
  if (state.activeDungeon) { showToast('Finish the active Dungeon first!'); return; }
  if (!state.xmasTower || typeof state.xmasTower !== 'object') {
    state.xmasTower = { bestFloor: 0, climbFloor: 1, selectedFloor: 1, totalClears: 0 };
  }
  const maxStart = Math.max(1, Math.min((state.xmasTower.bestFloor || 0) + 1, Math.floor(state.xmasTower.climbFloor || 1)));
  const floor = Math.max(1, Math.min(maxStart, Math.floor(startFloor || state.xmasTower.selectedFloor || 1)));
  state.xmasTower.selectedFloor = floor;
  if (typeof closeModal === 'function') closeModal();

  playBattleTransition({
    title: `CHRISTMAS TOWER · FLOOR ${floor}`,
    subtitle: `INFINITE EVENT · KRAMPUS FROST SOVEREIGN`,
    duration: 1400,
    onMidpoint: () => {
      savedStageSnapshot = {
        enemies: enemies.slice(),
        bossActive: state.bossActive,
        bossTimer: state.bossTimer
      };
      state.bossActive = false;
      state.bossTimer = 0;
      enemies = [];
      bossTelegraphs = [];
      bossCraters = [];
      lootDrops = [];
      if (Array.isArray(delayedActions)) delayedActions.length = 0;
      zack.hp = getStats().maxHp;
      zack.shieldHp = 0;
      zack.shieldTimer = 0;

      state.activeDungeon = {
        id: 'xmas_tower',
        name: 'XMAS TOWER',
        tier: floor,
        floor,
        xmasPhase: 1,
        timer: 60.0,
        maxTimer: 60.0,
        kills: 0,
        target: getXmasTowerWaveTarget(floor),
        spawnCd: 0.12,
        titanHitFlash: 0,
        titanStunTimer: 0,
        titanExposed: false,
        titanRegenCd: 0,
        sessionClears: 0,
        sessionGold: 0,
        sessionDia: 0,
        sessionShards: 0,
        sessionCookies: 0
      };

      const bEnter = arenaBounds();
      zack.x = Math.max(bEnter.minX + 24, Math.min(bEnter.maxX - 24, cw * 0.5));
      zack.y = Math.max(bEnter.minY + 24, Math.min(bEnter.maxY - 14, (bEnter.minY + bEnter.maxY) * 0.62));

      for (let i = 0; i < 10; i++) spawnXmasMob(floor, true);
      spawnTitanHand('xmas_tower', floor, 'L', 1.0);
      spawnTitanHand('xmas_tower', floor, 'R', 1.0);
      screenShake = 12;
      showToast(`CHRISTMAS INFINITE TOWER · FLOOR ${floor} BEGIN!`);
      saveGameState();
    }
  });
}

function advanceXmasTowerFloor() {
  const ad = state.activeDungeon;
  if (!ad || ad.id !== 'xmas_tower') return;
  const clearedFloor = ad.floor || 1;
  const rw = getXmasTowerFloorRewards(clearedFloor);

  if (typeof SupabaseOnline !== 'undefined' && SupabaseOnline.isOnlineReady()) {
    SupabaseOnline.claimRewardVerified('xmas_floor_clear', '', { stage: state.stage, tier: clearedFloor, meta: { floor: clearedFloor } });
  } else {
    state.gold += rw.gold;
    state.diamond += rw.dia;
    state.xmasCookies = (state.xmasCookies || 0) + (rw.cookies || 0);
  }
  state.relicShards = (state.relicShards || 0) + rw.shards;
  ad.sessionClears = (ad.sessionClears || 0) + 1;
  ad.sessionGold = (ad.sessionGold || 0) + rw.gold;
  ad.sessionDia = (ad.sessionDia || 0) + rw.dia;
  ad.sessionShards = (ad.sessionShards || 0) + rw.shards;
  ad.sessionCookies = (ad.sessionCookies || 0) + (rw.cookies || 0);

  let gearNote = '';
  if (rw.gear && rw.gearCount > 0) {
    const allowed = new Set(getSurvivalGearTiers(Math.min(10, Math.max(1, Math.ceil(clearedFloor / 3)))));
    const pool = state.gears.filter(g => allowed.has(g.tier));
    for (let i = 0; i < rw.gearCount; i++) {
      const pick = pool[Math.floor(Math.random() * pool.length)] || state.gears[10];
      pick.count++;
    }
    gearNote = ` + ${rw.gearCount}× GEAR`;
  }

  if (!state.xmasTower || typeof state.xmasTower !== 'object') {
    state.xmasTower = { bestFloor: 0, climbFloor: 1, selectedFloor: 1, totalClears: 0 };
  }
  if (clearedFloor > (state.xmasTower.bestFloor || 0)) {
    state.xmasTower.bestFloor = clearedFloor;
  }
  state.xmasTower.totalClears = (state.xmasTower.totalClears || 0) + 1;

  const nextFloor = clearedFloor + 1;
  state.xmasTower.climbFloor = Math.max(nextFloor, state.xmasTower.climbFloor || 1);
  state.xmasTower.selectedFloor = nextFloor;
  recordActivity('bosses', 1);
  recordActivity('dungeons', 1);
  addQuestProgress('dungeon', 1);

  const stats = getStats();
  zack.hp = Math.min(stats.maxHp, zack.hp + Math.round(stats.maxHp * 0.35));
  ad.floor = nextFloor;
  ad.tier = nextFloor;
  ad.xmasPhase = 1;
  ad.kills = 0;
  ad.target = getXmasTowerWaveTarget(nextFloor);
  ad.timer = 60.0;
  ad.maxTimer = 60.0;
  ad.spawnCd = 0.15;
  ad.titanStunTimer = 0;
  ad.titanRegenCd = 0;

  bossTelegraphs = [];
  enemies = [];
  for (let i = 0; i < 10; i++) spawnXmasMob(nextFloor, true);
  spawnTitanHand('xmas_tower', nextFloor, 'L', 1.0);
  spawnTitanHand('xmas_tower', nextFloor, 'R', 1.0);

  playSfx('burst');
  screenShake = Math.max(screenShake, 16);
  spawnPopup(zack.x, zack.y - 118, `FLOOR ${clearedFloor} CLEAR! +${fmtNum(rw.cookies)} COOKIE · +${fmtNum(rw.dia)} DIA${gearNote}`, '#ffd98a', 17);
  spawnPopup(cw * 0.5, arenaBounds().minY + 34, `ASCENDING FLOOR ${nextFloor} ∞`, '#6beeff', 21);
  showToast(`FLOOR ${clearedFloor} CLEAR! (+${fmtNum(rw.cookies)} COOKIES · +${fmtNum(rw.dia)} DIA · +${fmtNum(rw.shards)} SHARDS${gearNote}) → FLOOR ${nextFloor}!`);
  if (typeof pushCombatLog === 'function') {
    pushCombatLog('dungeon', `XMAS TOWER F${clearedFloor} CLEAR · +${fmtNum(rw.cookies)} COOKIE · +${fmtNum(rw.dia)} DIA${gearNote}`);
  }
  saveGameState();
}

/* ===================== WORLD BOSS · ABYSSAL SOVEREIGN (60s DPS & BREAK TRIAL) ===================== */
const WORLD_BOSS_ROSTER = [
  {
    id: 'azathor',
    name: 'AZATHOR',
    title: 'ABYSSAL ECLIPSE SOVEREIGN',
    fullName: 'AZATHOR · ABYSSAL ECLIPSE',
    bodyKey: 'wbTitanBody',
    handLKey: 'wbTitanHandL',
    handRKey: 'wbTitanHandR',
    iconKey: 'wb_titan_body.png',
    skyTint: 'rgba(180, 18, 32, 0.24)',
    glowColor: '#ff3b30',
    emberColor: '#ff6b35',
    slamName: 'ABYSSAL ECLIPSE SLAM',
    traitDesc: 'Immortal Abyssal Hands & Core (∞ HP) · Escalates 3 Rage Phases (1.0× → 1.15× → 1.35× DMG)'
  }
];

const WORLD_BOSS_UNRANKED = {
  key: 'unranked', label: 'UNRANKED', short: '-', minDmg: 0,
  color: '#9aa7c7', dia: 160, shards: 18, goldMult: 0.45, gearCount: 0, gearTier: 1, msDia: 0, msShards: 0
};

const WORLD_BOSS_GRADES = [
  { key: 'common',  label: 'COMMON', short: 'COM', minDmg: 1e9,  color: '#c8d2e8', dia: 260,  shards: 28,  goldMult: 0.65, gearCount: 1, gearTier: 1, msDia: 300,  msShards: 30  },
  { key: 'rare',    label: 'RARE',   short: 'RAR', minDmg: 1e11, color: '#5df2ff', dia: 380,  shards: 42,  goldMult: 0.90, gearCount: 1, gearTier: 2, msDia: 450,  msShards: 45  },
  { key: 'epic',    label: 'EPIC',   short: 'EPC', minDmg: 1e12, color: '#d59bff', dia: 540,  shards: 60,  goldMult: 1.20, gearCount: 2, gearTier: 3, msDia: 650,  msShards: 65  },
  { key: 'ssr',     label: 'SSR',    short: 'SSR', minDmg: 1e14, color: '#ffd95a', dia: 750,  shards: 85,  goldMult: 1.55, gearCount: 2, gearTier: 4, msDia: 950,  msShards: 95  },
  { key: 'ur',      label: 'UR',     short: 'UR',  minDmg: 1e15, color: '#ff5c7c', dia: 1050, shards: 120, goldMult: 2.00, gearCount: 3, gearTier: 5, msDia: 1400, msShards: 140 },
  { key: 'ur_plus', label: 'UR+',    short: 'UR+', minDmg: 1e17, color: '#70e4ff', dia: 1450, shards: 165, goldMult: 2.55, gearCount: 3, gearTier: 6, msDia: 2000, msShards: 200 },
  { key: 'lr',      label: 'LR',     short: 'LR',  minDmg: 1e18, color: '#4dffb8', dia: 1950, shards: 220, goldMult: 3.20, gearCount: 4, gearTier: 7, msDia: 2800, msShards: 280 },
  { key: 'lr_plus', label: 'LR+',    short: 'LR+', minDmg: 1e20, color: '#ffaa44', dia: 2600, shards: 290, goldMult: 4.00, gearCount: 4, gearTier: 8, msDia: 4000, msShards: 400 },
  { key: 'god',     label: 'GOD',    short: 'GOD', minDmg: 1e21, color: '#fff2a6', dia: 3500, shards: 380, goldMult: 5.00, gearCount: 5, gearTier: 9, msDia: 6000, msShards: 600 }
];

function ensureWorldBossState() {
  if (!state.worldBoss || typeof state.worldBoss !== 'object') {
    state.worldBoss = { entries: 3, maxEntries: 3, bestDmg: 0, bestGrade: '-', dailyBestDmg: 0, totalRuns: 0, claimedGrades: [] };
  }
  if (typeof state.worldBoss.maxEntries !== 'number' || state.worldBoss.maxEntries < 1) state.worldBoss.maxEntries = 3;
  if (typeof state.worldBoss.entries !== 'number') state.worldBoss.entries = state.worldBoss.maxEntries;
  if (!Array.isArray(state.worldBoss.claimedGrades)) state.worldBoss.claimedGrades = [];
  return state.worldBoss;
}

function getDailyWorldBossDef() {
  const now = new Date();
  const daySeed = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
  return WORLD_BOSS_ROSTER[((daySeed % WORLD_BOSS_ROSTER.length) + WORLD_BOSS_ROSTER.length) % WORLD_BOSS_ROSTER.length];
}

function syncWorldBossTitanConfig() {
  const def = getDailyWorldBossDef();
  if (typeof TITAN_RAID_CONFIG !== 'undefined' && TITAN_RAID_CONFIG.world_boss) {
    Object.assign(TITAN_RAID_CONFIG.world_boss, {
      name: def.fullName,
      bodyKey: def.bodyKey,
      handLKey: def.handLKey,
      handRKey: def.handRKey,
      skyTint: def.skyTint,
      glowColor: def.glowColor,
      emberColor: def.emberColor,
      slamName: def.slamName
    });
  }
  return def;
}

function getWorldBossGradeInfo(dmg) {
  const val = Math.max(0, Number(dmg) || 0);
  let idx = -1;
  for (let i = 0; i < WORLD_BOSS_GRADES.length; i++) {
    if (val >= WORLD_BOSS_GRADES[i].minDmg) idx = i;
  }
  const grade = idx >= 0 ? WORLD_BOSS_GRADES[idx] : WORLD_BOSS_UNRANKED;
  const nextGrade = idx + 1 < WORLD_BOSS_GRADES.length ? WORLD_BOSS_GRADES[idx + 1] : null;
  const pctToNext = nextGrade
    ? Math.max(0, Math.min(100, ((val - grade.minDmg) / Math.max(1, nextGrade.minDmg - grade.minDmg)) * 100))
    : 100;
  return { idx, grade, nextGrade, pctToNext };
}

function getWorldBossClaimableGrades() {
  const wb = ensureWorldBossState();
  const claimed = new Set(wb.claimedGrades || []);
  return WORLD_BOSS_GRADES.filter(g => g.msDia > 0 && wb.bestDmg >= g.minDmg && !claimed.has(g.key));
}

function claimWorldBossGradeReward(gradeKey) {
  const wb = ensureWorldBossState();
  const g = WORLD_BOSS_GRADES.find(x => x.key === gradeKey);
  if (!g || g.msDia <= 0) return false;
  if (wb.bestDmg < g.minDmg) {
    showToast(`Reach ${fmtNum(g.minDmg)} DMG (${g.label} Tier) first!`);
    return false;
  }
  if (wb.claimedGrades.includes(g.key)) return false;
  const _applyWbGrade = (srv) => {
    wb.claimedGrades.push(g.key);
    if (!srv || !srv.serverAuthoritative) state.diamond += g.msDia;
    state.relicShards = (state.relicShards || 0) + g.msShards;
    playSfx('burst');
    showToast(`WORLD BOSS ${g.label} TIER MILESTONE! +${g.msDia.toLocaleString()} DIA · +${g.msShards} SHARDS`);
    saveGameState();
    syncHud();
    updateNavBadges();
    if (typeof activeModal !== 'undefined' && activeModal === 'dungeon' && state.dungeonSubTab === 'world_boss') {
      renderModalContent('dungeon');
    }
  };
  if (typeof SupabaseOnline !== 'undefined' && SupabaseOnline.isOnlineReady()) {
    SupabaseOnline.claimRewardVerified('world_boss_grade', `wb_grade:${g.key}`, { meta: { grade: g.key } }, _applyWbGrade);
  } else {
    _applyWbGrade({ serverAuthoritative: false });
  }
  return true;
}

function getWorldBossRunRewards(dmg) {
  const { grade } = getWorldBossGradeInfo(dmg);
  const recCp = typeof getStageRecCp === 'function' ? getStageRecCp(state.stage) : 10000;
  return {
    grade,
    gold: Math.round(recCp * grade.goldMult),
    dia: grade.dia,
    shards: grade.shards,
    gearCount: grade.gearCount,
    gearTier: grade.gearTier
  };
}

function startWorldBossRun(forcePractice = false) {
  if (typeof battleTransitionActive !== 'undefined' && battleTransitionActive) return;
  if (state.activeDungeon) { showToast('Finish the active Dungeon first!'); return; }
  if (typeof ensureDailyReset === 'function') ensureDailyReset();
  const wb = ensureWorldBossState();
  const isPractice = Boolean(forcePractice || wb.entries <= 0);
  if (!isPractice) wb.entries = Math.max(0, wb.entries - 1);

  const def = syncWorldBossTitanConfig();
  if (typeof closeModal === 'function') closeModal();

  playBattleTransition({
    title: isPractice ? `WORLD BOSS · PRACTICE` : `WORLD BOSS · 60S TRIAL`,
    subtitle: `${def.fullName}`,
    duration: 1400,
    onMidpoint: () => {
      savedStageSnapshot = {
        enemies: enemies.slice(),
        bossActive: state.bossActive,
        bossTimer: state.bossTimer
      };
      state.bossActive = false;
      state.bossTimer = 0;
      enemies = [];
      bossTelegraphs = [];
      bossCraters = [];
      lootDrops = [];
      if (Array.isArray(delayedActions)) delayedActions.length = 0;
      zack.hp = getStats().maxHp;
      zack.shieldHp = 0;
      zack.shieldTimer = 0;

      state.activeDungeon = {
        id: 'world_boss',
        name: 'WORLD BOSS',
        bossName: def.name,
        bossFullName: def.fullName,
        bossIconKey: def.iconKey,
        tier: 1,
        timer: 60.0,
        maxTimer: 60.0,
        kills: 0,
        target: 1,
        spawnCd: 0.1,
        titanHitFlash: 0,
        titanStunTimer: 0,
        titanExposed: false,
        titanRegenCd: 0,
        wbPractice: isPractice,
        wbTotalDmg: 0,
        wbBreaks: 0,
        wbPhase: 1,
        wbGradeIdx: -1
      };

      const bEnter = arenaBounds();
      zack.x = Math.max(bEnter.minX + 24, Math.min(bEnter.maxX - 24, cw * 0.5));
      zack.y = Math.max(bEnter.minY + 24, Math.min(bEnter.maxY - 14, (bEnter.minY + bEnter.maxY) * 0.62));

      enemies.push({
        id: Math.random(),
        type: 'boss',
        isBoss: true,
        isTitanCore: true,
        isWorldBossCore: true,
        titanModeId: 'world_boss',
        isDungeonMob: true,
        x: cw * 0.5,
        y: bEnter.minY + 18,
        vx: 0, vy: 0, dir: 1,
        hp: 1e18, maxHp: 1e18,
        speed: 0,
        atk: Math.max(80, Math.round((getStats().maxHp || 4000) * 0.12)),
        atkCd: 99,
        radius: 68,
        bobPhase: 0,
        hitFlash: 0,
        scale: 1.0
      });
      spawnTitanHand('world_boss', 1, 'L', 1.0);
      spawnTitanHand('world_boss', 1, 'R', 1.0);

      screenShake = 14;
      showToast(isPractice
        ? `WORLD BOSS PRACTICE: ${def.name} (60s · Record Personal Best!)`
        : `WORLD BOSS TRIAL: ${def.name} (60s · Immortal Hands ∞ · Max DPS!)`);
      saveGameState();
      syncHud();
    }
  });
}

function finishDungeonRun(victory, reason = '') {
  const ad = state.activeDungeon;
  if (!ad) return;
  const isTamamoDuel = ad.id === 'tamamo_duel';
  const isYomiDuel = ad.id === 'yomi_duel';
  const isPromoTrial = ad.id === 'promo_trial';
  const isXmasTower = ad.id === 'xmas_tower';
  const isWorldBoss = ad.id === 'world_boss';
  const modeDef = DUNGEON_MODES.find(m => m.id === ad.id);
  const prog = state.dungeons[ad.id];

  // Capture defeat snapshot before clearing arena entities (skip manual EXIT clicks)
  let pendingDefeatDossier = null;
  if (!victory && !/^Exited/i.test(String(reason || '')) && (isPromoTrial || isXmasTower || modeDef)) {
    const boss = enemies.find(e => e.isBoss || e.isTitanCore);
    const maxSec = ad.maxTimer || 60;
    const elapsedSec = Math.max(0.1, maxSec - (ad.timer || 0));
    const stats = getStats();
    const causeCode = /timer|expired/i.test(String(reason || '')) ? 'time' : 'hp';
    const liveDpsRaw = typeof computeLiveDps === 'function' ? computeLiveDps() : 0;
    const liveDps = typeof liveDpsRaw === 'number'
      ? liveDpsRaw
      : (liveDpsRaw && Number.isFinite(liveDpsRaw.totalDps) ? Math.round(liveDpsRaw.totalDps) : 0);

    if (isPromoTrial) {
      const tRank = getPromoRankInfo(ad.promoTargetRank);
      const bossIcons = [window.__A['boss_overlord.png'], window.__A['boss_ch2_titan.png'], window.__A['boss_ch3_omega.png']];
      const bossIcon = bossIcons[(tRank.rank - 1) % bossIcons.length];
      if (ad.promoPhase === 2 && boss) {
        const bMax = Math.max(1, Math.round(boss.maxHp || 1));
        const bHp = Math.max(0, Math.round(boss.hp || 0));
        const dmg = Math.max(0, bMax - bHp);
        const leftPct = Math.max(0, Math.min(100, Math.round((bHp / bMax) * 100)));
        pendingDefeatDossier = {
          mode: 'promo',
          kicker: `PROMOTION FAILED · RANK ${tRank.rank}`,
          title: `${tRank.name} · ${tRank.bossName}`,
          icon: bossIcon,
          causeCode, maxSec, elapsedSec,
          myCp: stats.cp, recCp: tRank.recCp,
          dps: liveDps || Math.round(dmg / elapsedSec),
          dpsNote: `BOSS DMG ${fmtNum(dmg)}`,
          progressKind: 'boss_hp',
          progressLabel: `PHASE 2/2 · ${tRank.bossName} HP`,
          progressValue: `${fmtNum(bHp)} / ${fmtNum(bMax)} (${leftPct}% LEFT)`,
          progressPct: leftPct,
          progressSub: `Cleared all ${ad.target} Elites · Dealt ${fmtNum(dmg)} to Boss (${100 - leftPct}%)`,
          fourthLabel: 'TRIAL PHASE',
          fourthValue: 'PHASE 2 / 2',
          fourthSub: 'FREE RETRY'
        };
      } else {
        const pct = Math.max(0, Math.min(100, Math.round((ad.kills / Math.max(1, ad.target)) * 100)));
        pendingDefeatDossier = {
          mode: 'promo',
          kicker: `PROMOTION FAILED · RANK ${tRank.rank}`,
          title: `${tRank.name} · ELITE VANGUARD`,
          icon: window.__A[`rank_crest_${tRank.rank}.png`] || bossIcon,
          causeCode, maxSec, elapsedSec,
          myCp: stats.cp, recCp: tRank.recCp,
          dps: liveDps,
          dpsNote: `${ad.kills} ELITES SLAIN`,
          progressKind: 'wave',
          progressLabel: 'PHASE 1/2 · ELITE GUARDIANS',
          progressValue: `${ad.kills} / ${ad.target} ELITES (${pct}%)`,
          progressPct: pct,
          progressSub: `Need ${Math.max(0, ad.target - ad.kills)} more Elites to summon ${tRank.bossName}`,
          fourthLabel: 'TRIAL PHASE',
          fourthValue: 'PHASE 1 / 2',
          fourthSub: 'FREE RETRY'
        };
      }
    } else if (isXmasTower) {
      const fl = ad.floor || 1;
      const recCp = getXmasTowerRecCp(fl);
      const isP2 = ad.xmasPhase === 2 && boss;
      const isP3 = ad.xmasPhase >= 3;
      if (isP3) {
        const hands = enemies.filter(e => e.isTitanHand && e.titanModeId === 'xmas_tower' && e.hp > 0);
        const hMax = Math.max(1, hands.reduce((s, h) => s + Math.max(1, h.maxHp), 0));
        const hHp = Math.max(0, Math.round(hands.reduce((s, h) => s + Math.max(0, h.hp), 0)));
        const dmg = Math.max(0, hMax - hHp);
        const leftPct = Math.max(0, Math.min(100, Math.round((hHp / hMax) * 100)));
        pendingDefeatDossier = {
          mode: 'raid',
          kicker: `CHRISTMAS TOWER ENDED · FLOOR ${fl}`,
          title: `FLOOR ${fl} · KRAMPUS HANDS`,
          icon: window.__A['xmas_titan_body.png'],
          causeCode, maxSec, elapsedSec,
          myCp: stats.cp, recCp,
          dps: liveDps || Math.round(dmg / elapsedSec),
          dpsNote: `${ad.sessionClears || 0} FLOORS CLEARED`,
          progressKind: 'boss_hp',
          progressLabel: `PHASE 3/3 · KRAMPUS HANDS HP (${hands.length}/2 LEFT)`,
          progressValue: `${fmtNum(hHp)} / ${fmtNum(hMax)} (${leftPct}% LEFT)`,
          progressPct: leftPct,
          progressSub: `Best Record: Floor ${state.xmasTower ? state.xmasTower.bestFloor : 0} · Session Loot: +${fmtNum(ad.sessionDia || 0)} DIA`,
          fourthLabel: 'TOWER FLOOR',
          fourthValue: `FLOOR ${fl}`,
          fourthSub: 'RESET → FLOOR 1'
        };
      } else if (isP2) {
        const bMax = Math.max(1, Math.round(boss.maxHp || 1));
        const bHp = Math.max(0, Math.round(boss.hp || 0));
        const dmg = Math.max(0, bMax - bHp);
        const leftPct = Math.max(0, Math.min(100, Math.round((bHp / bMax) * 100)));
        pendingDefeatDossier = {
          mode: 'raid',
          kicker: `CHRISTMAS TOWER ENDED · FLOOR ${fl}`,
          title: `FLOOR ${fl} · NUTCRACKER WARLORD`,
          icon: window.__A['xmas_miniboss.png'],
          causeCode, maxSec, elapsedSec,
          myCp: stats.cp, recCp,
          dps: liveDps || Math.round(dmg / elapsedSec),
          dpsNote: `${ad.sessionClears || 0} FLOORS CLEARED`,
          progressKind: 'boss_hp',
          progressLabel: `PHASE 2/3 · NUTCRACKER WARLORD HP`,
          progressValue: `${fmtNum(bHp)} / ${fmtNum(bMax)} (${leftPct}% LEFT)`,
          progressPct: leftPct,
          progressSub: `Defeat Mini-Boss to expose Krampus Hands · Best: Floor ${state.xmasTower ? state.xmasTower.bestFloor : 0}`,
          fourthLabel: 'TOWER FLOOR',
          fourthValue: `FLOOR ${fl}`,
          fourthSub: 'RESET → FLOOR 1'
        };
      } else {
        const pct = Math.max(0, Math.min(100, Math.round((ad.kills / Math.max(1, ad.target)) * 100)));
        pendingDefeatDossier = {
          mode: 'raid',
          kicker: `CHRISTMAS TOWER ENDED · FLOOR ${fl}`,
          title: `FLOOR ${fl} · KRAMPUS HORDE`,
          icon: window.__A['xmas_titan_body.png'],
          causeCode, maxSec, elapsedSec,
          myCp: stats.cp, recCp,
          dps: liveDps,
          dpsNote: `${ad.sessionClears || 0} FLOORS CLEARED`,
          progressKind: 'wave',
          progressLabel: `PHASE 1/3 · WINTER HORDE`,
          progressValue: `${ad.kills} / ${ad.target} MOBS (${pct}%)`,
          progressPct: pct,
          progressSub: `Clear horde & Mini-Boss to expose Krampus Hands · Best: Floor ${state.xmasTower ? state.xmasTower.bestFloor : 0}`,
          fourthLabel: 'TOWER FLOOR',
          fourthValue: `FLOOR ${fl}`,
          fourthSub: 'RESET → FLOOR 1'
        };
      }
    } else if (modeDef) {
      const recCp = getDungeonRecCp(ad.id, ad.tier);
      const titanIcons = {
        gold_vault: window.__A['titan_gold_body.png'],
        boss_tower: window.__A['titan_void_body.png'],
        survival_trial: window.__A['titan_oni_body.png']
      };
      const icon = titanIcons[ad.id] || window.__A['titan_void_body.png'];
      if (ad.id === 'boss_tower' && boss) {
        const bMax = Math.max(1, Math.round(boss.maxHp || 1));
        const bHp = Math.max(0, Math.round(boss.hp || 0));
        const dmg = Math.max(0, bMax - bHp);
        const leftPct = Math.max(0, Math.min(100, Math.round((bHp / bMax) * 100)));
        pendingDefeatDossier = {
          mode: 'raid',
          kicker: `TITAN RAID FAILED · TIER ${ad.tier}`,
          title: `${modeDef.name} · MALAKOR`,
          icon, causeCode, maxSec, elapsedSec,
          myCp: stats.cp, recCp,
          dps: liveDps || Math.round(dmg / elapsedSec),
          dpsNote: `CORE DMG ${fmtNum(dmg)}`,
          progressKind: 'boss_hp',
          progressLabel: 'MALAKOR · VOID CORE HP',
          progressValue: `${fmtNum(bHp)} / ${fmtNum(bMax)} (${leftPct}% LEFT)`,
          progressPct: leftPct,
          progressSub: `Dealt ${fmtNum(dmg)} damage (${100 - leftPct}% Core HP) · Shatter hands for 2× Crit`,
          fourthLabel: 'RAID TIER',
          fourthValue: `TIER ${ad.tier}`,
          fourthSub: `${prog ? prog.tickets : 0} TKT LEFT`
        };
      } else {
        const pct = Math.max(0, Math.min(100, Math.round((ad.kills / Math.max(1, ad.target)) * 100)));
        pendingDefeatDossier = {
          mode: 'raid',
          kicker: `TITAN RAID FAILED · TIER ${ad.tier}`,
          title: `${modeDef.name} · TIER ${ad.tier}`,
          icon, causeCode, maxSec, elapsedSec,
          myCp: stats.cp, recCp,
          dps: liveDps,
          dpsNote: `${ad.kills} KILLS`,
          progressKind: 'wave',
          progressLabel: `${modeDef.name} · OBJECTIVE`,
          progressValue: `${ad.kills} / ${ad.target} KILLS (${pct}%)`,
          progressPct: pct,
          progressSub: `Remaining: ${Math.max(0, ad.target - ad.kills)} kills · Smash Titan Hands for +5 kills each`,
          fourthLabel: 'RAID TIER',
          fourthValue: `TIER ${ad.tier}`,
          fourthSub: `${prog ? prog.tickets : 0} TKT LEFT`
        };
      }
    }
  }

  state.activeDungeon = null;
  bossTelegraphs = [];
  bossCraters = [];
  lootDrops = [];
  enemies = [];
  if (typeof _enemyPool !== 'undefined' && Array.isArray(_enemyPool)) _enemyPool.length = 0;
  if (Array.isArray(delayedActions)) delayedActions.length = 0;

  let pendingPromoPopup = null;
  if (isPromoTrial) {
    if (victory) {
      const prevInfo = getPromoRankInfo(state.promoRank);
      const newRankNum = Math.min(PROMOTION_RANKS.length - 1, Math.max((state.promoRank || 0) + 1, ad.promoTargetRank || 1));
      state.promoRank = newRankNum;
      const newInfo = getPromoRankInfo(state.promoRank);
      if (typeof SupabaseOnline !== 'undefined' && SupabaseOnline.isOnlineReady()) {
        SupabaseOnline.claimRewardVerified('promo_clear', `promo_rank:${newInfo.rank}`, { tier: newInfo.rank });
      } else {
        state.diamond += newInfo.dia;
      }
      recordActivity('bosses', 1);
      playSfx('burst');
      saveGameState();
      updateNavBadges();
      const slotUnlocked = newInfo.traitSlots > prevInfo.traitSlots;
      pendingPromoPopup = {
        kicker: 'SQUAD RANK PROMOTED',
        badge: `${newInfo.name} · RANK ${newInfo.rank}`,
        icon: window.__A[`rank_crest_${newInfo.rank}.png`] || window.__A['ico_trophy.png'],
        title: `${newInfo.name} RANK`,
        sub: `DEFEATED ${newInfo.bossName}`,
        tone: 'gold',
        flavor: `Permanent Squad Ascension unlocked! Global ATK, HP, and Gold multipliers are now active across all chapters.`,
        specs: [
          ['GLOBAL POWER', `ATK ×${newInfo.atkMult.toFixed(2)} · HP ×${newInfo.hpMult.toFixed(2)}`],
          ['GOLD & REWARD', `+${Math.round(newInfo.goldBonus * 100)}% Gold · +${newInfo.dia.toLocaleString()} DIA`],
          ['CORE TRAITS', slotUnlocked ? `NEW SLOT UNLOCKED! (${newInfo.traitSlots}/6 Slots Ready)` : `${newInfo.traitSlots}/6 Trait Slots Active`]
        ]
      };
    } else {
      showToast(reason || 'Promotion Trial ended — Upgrade Growth/Gear and retry free anytime!');
    }
  } else if (isTamamoDuel) {
    if (victory) {
      const firstClear = !state.tamamo.duelCleared;
      state.tamamo.duelCleared = true;
      if (!state.tamamo.unlocked) {
        state.tamamo.foxSouls = (state.tamamo.foxSouls || 0) + 1;
      }
      const tamDia = firstClear ? 500 : 180;
      if (typeof SupabaseOnline !== 'undefined' && SupabaseOnline.isOnlineReady()) {
        SupabaseOnline.claimRewardVerified('rival_clear', '', { meta: { rival: 'tamamo', dia: tamDia } });
      } else {
        state.diamond += tamDia;
      }
      recordActivity('bosses', 1);
      playSfx('coin');
      spawnPopup(zack.x, zack.y - 76, 'RIVAL DUEL CLEAR! +1 FOX SOUL', '#ff7ab6', 20);
      showToast(firstClear
        ? 'RIVAL DUEL WON! TAMAMO CRAFTING UNLOCKED (+1 FOX SOUL & +500 DIA)!'
        : 'RIVAL DUEL WON! +1 FOX SOUL & +180 DIA!');
    } else {
      showToast(reason || 'Rival Duel ended — Upgrade your squad and retry!');
    }
  } else if (isYomiDuel) {
    if (victory) {
      const firstClear = !state.yomi.duelCleared;
      state.yomi.duelCleared = true;
      if (!state.yomi.unlocked) {
        state.yomi.oniCores = (state.yomi.oniCores || 0) + 1;
      }
      const yomiDia = firstClear ? 650 : 250;
      if (typeof SupabaseOnline !== 'undefined' && SupabaseOnline.isOnlineReady()) {
        SupabaseOnline.claimRewardVerified('rival_clear', '', { meta: { rival: 'yomi', dia: yomiDia } });
      } else {
        state.diamond += yomiDia;
      }
      recordActivity('bosses', 1);
      playSfx('coin');
      spawnPopup(zack.x, zack.y - 76, 'RIVAL DUEL CLEAR! +1 ONI CORE', '#5effc8', 20);
      showToast(firstClear
        ? 'RIVAL DUEL WON! YOMI CRAFTING UNLOCKED (+1 ONI CORE & +650 DIA)!'
        : 'RIVAL DUEL WON! +1 ONI CORE & +250 DIA!');
    } else {
      showToast(reason || 'Yomi Rival Duel ended — Upgrade your 3-Slot Squad and retry!');
    }
  } else if (isWorldBoss) {
    const wb = ensureWorldBossState();
    const totalDmg = Math.max(0, Math.round(ad.wbTotalDmg || 0));
    const isManualExit = !victory && /^Exited/i.test(String(reason || ''));
    const { grade } = getWorldBossGradeInfo(totalDmg);
    const prevBest = wb.bestDmg || 0;
    const isNewBest = totalDmg > prevBest;
    if (isNewBest) {
      wb.bestDmg = totalDmg;
      wb.bestGrade = grade.label;
    }
    if (totalDmg > (wb.dailyBestDmg || 0)) wb.dailyBestDmg = totalDmg;
    wb.totalRuns = (wb.totalRuns || 0) + 1;

    const elapsedSec = Math.max(1, (ad.maxTimer || 60) - (ad.timer || 0));
    const avgDps = Math.round(totalDmg / elapsedSec);
    const grantLoot = !ad.wbPractice && !isManualExit && totalDmg > 0;
    let lootTxt = ad.wbPractice ? 'PRACTICE RUN (NO ENTRY USED)' : 'NO DAMAGE RECORDED';
    if (grantLoot) {
      const rw = getWorldBossRunRewards(totalDmg);
      if (typeof SupabaseOnline !== 'undefined' && SupabaseOnline.isOnlineReady()) {
        SupabaseOnline.claimRewardVerified('world_boss_clear', '', { stage: state.stage, meta: { grade: grade.key } });
      } else {
        state.gold += rw.gold;
        state.diamond += rw.dia;
      }
      state.relicShards = (state.relicShards || 0) + rw.shards;
      let gearTxt = '';
      if (rw.gearCount > 0) {
        const allowed = new Set(getSurvivalGearTiers(rw.gearTier));
        const pool = state.gears.filter(g => allowed.has(g.tier));
        for (let i = 0; i < rw.gearCount; i++) {
          const pick = pool[Math.floor(Math.random() * pool.length)] || state.gears[10];
          pick.count++;
        }
        gearTxt = ` · +${rw.gearCount}× GEAR`;
      }
      lootTxt = `+${fmtNum(rw.dia)} DIA · +${fmtNum(rw.shards)} SHARD · +${fmtNum(rw.gold)} G${gearTxt}`;
      recordActivity('bosses', 1);
      recordActivity('dungeons', 1);
      addQuestProgress('dungeon', 1);
      if (typeof pushCombatLog === 'function') {
        pushCombatLog('dungeon', `WORLD BOSS [${grade.label}] · ${fmtNum(totalDmg)} DMG · ${lootTxt}`);
      }
    }
    playSfx('burst');
    showToast(`WORLD BOSS [${grade.label}] · ${fmtNum(totalDmg)} DMG${isNewBest ? ' (NEW BEST!)' : ''}`);
    if (!isManualExit || totalDmg > 0) {
      const claimableCnt = getWorldBossClaimableGrades().length;
      pendingPromoPopup = {
        kicker: ad.wbPractice ? 'WORLD BOSS · PRACTICE REPORT' : 'WORLD BOSS TRIAL COMPLETE',
        badge: isNewBest ? `${grade.label} TIER · NEW RECORD!` : `${grade.label} TIER`,
        icon: window.__A[ad.bossIconKey || 'wb_titan_body.png'] || window.__A['wb_titan_body.png'],
        title: `${grade.label} · ${fmtNum(totalDmg)}`,
        sub: ad.bossFullName || 'WORLD BOSS',
        tone: isNewBest ? 'gold' : 'crimson',
        flavor: reason || (claimableCnt > 0
          ? `${claimableCnt} new Tier Milestone reward${claimableCnt > 1 ? 's' : ''} ready to claim in World Boss!`
          : 'Unleash maximum 60s DPS against immortal Azathor & his Abyssal Gauntlets to climb Common → GOD Tiers.'),
        specs: [
          ['TOTAL DAMAGE', `${fmtNum(totalDmg)} (${fmtNum(avgDps)}/s AVG)`],
          ['RAGE PHASE', `PHASE ${ad.wbPhase || 1} / 3 (∞ HP HANDS & CORE)`],
          ['TRIAL REWARDS', lootTxt]
        ]
      };
    }
    updateNavBadges();
  } else if (isXmasTower) {
    const isDefeat = !victory && !/^Exited/i.test(String(reason || ''));
    if (isDefeat) {
      if (!state.xmasTower || typeof state.xmasTower !== 'object') {
        state.xmasTower = { bestFloor: 0, climbFloor: 1, selectedFloor: 1, totalClears: 0 };
      }
      state.xmasTower.climbFloor = 1;
      state.xmasTower.selectedFloor = 1;
    }
    const cl = ad.sessionClears || 0;
    const sc = ad.sessionCookies || 0;
    const bestF = state.xmasTower ? state.xmasTower.bestFloor : 0;
    const summary = isDefeat
      ? `XMAS TOWER: Defeated on F${ad.floor || 1} — Reset to Floor 1! (Best F${bestF}${sc > 0 ? ` · +${fmtNum(sc)} COOKIES · +${fmtNum(ad.sessionDia || 0)} DIA` : ''})`
      : ((cl > 0 || sc > 0)
        ? `XMAS TOWER: Cleared ${cl}F (Best F${bestF}) · +${fmtNum(sc)} COOKIES · +${fmtNum(ad.sessionDia || 0)} DIA!`
        : (reason || `Left Christmas Tower (Floor ${ad.floor || 1}) — Best F${bestF}`));
    showToast(summary);
  } else if (victory && modeDef && prog) {
    if (ad.tier > prog.clearedTier) {
      prog.clearedTier = ad.tier;
      prog.selectedTier = ad.tier + 1;
    }
    grantDungeonRewards(modeDef, ad.tier, false); recordActivity('dungeons', 1); addQuestProgress('dungeon', 1);
    const raidShards = getDungeonRaidShards(ad.id, ad.tier);
    state.relicShards = (state.relicShards || 0) + raidShards;
    spawnPopup(zack.x, zack.y - 104, `+${fmtNum(raidShards)} RELIC SHARDS`, '#70e4ff', 16);
    spawnPopup(zack.x, zack.y - 72, `${ad.name} T${ad.tier} CLEAR!`, '#ffd95a', 19);
  } else {
    showToast(reason || `Left ${ad.name} — Returned to ${stageLabel()}`);
  }

  // Restore main stage cleanly
  const snapToRestore = savedStageSnapshot;
  savedStageSnapshot = null;
  const returnBiome = getCurrentBiome();
  playBattleTransition({
    title: victory ? `${ad.name} · CLEAR!` : `RETURNING TO CAMPAIGN`,
    subtitle: `${stageLabel()} · ${returnBiome.name}`,
    duration: 1350,
    onMidpoint: () => {
      if (typeof _enemyPool !== 'undefined' && Array.isArray(_enemyPool)) _enemyPool.length = 0;
      if (snapToRestore) {
        enemies = (snapToRestore.enemies || []).filter(e => e && !e.isXmasMob && !e.isXmasMiniBoss && !e.isTitanHand && !e.isTitanCore && !e.isDungeonMob);
        enemies.forEach(e => {
          if (e.isBoss) {
            e.telegraphing = 0;
            e.telegraphMax = 0;
            e.telegraphTarget = null;
            e.leapStart = null;
            e.leapLand = null;
            e.leapLift = 0;
            e.slamAnim = 0;
            e.atkAnim = 0;
            e.skillCd = Math.max(e.skillCd || 0, 1.5);
          }
        });
        state.bossActive = snapToRestore.bossActive;
        state.bossTimer = snapToRestore.bossTimer;
      } else {
        enemies = [];
        for (let i = 0; i < 14; i++) spawnSwarmEnemy(true);
      }
    }
  });
  if (pendingPromoPopup) queueUnlockPopup(pendingPromoPopup);
  if (pendingDefeatDossier && typeof queueDefeatDossier === 'function') {
    queueDefeatDossier(pendingDefeatDossier);
  }
  zack.hp = getStats().maxHp;
  saveGameState();
}
