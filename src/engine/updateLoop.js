// Main simulation tick (update): AI movement, collisions, projectiles, timers, and waves.
'use strict';

/* ===================== UPDATE LOOP ===================== */
function update(dt) {
  const stats = getStats();
  const b = arenaBounds();
  const animFps = SPRITE_ANIM_FPS;

  if (zack.hp > stats.maxHp) zack.hp = stats.maxHp;
  if (typeof bossRetryCd === 'number' && bossRetryCd > 0) bossRetryCd = Math.max(0, bossRetryCd - dt);
  if (state.overdriveTimer > 0) state.overdriveTimer = Math.max(0, state.overdriveTimer - dt);
  if (state.timeStopTimer > 0) state.timeStopTimer = Math.max(0, state.timeStopTimer - dt);
  if (state.tagBurstCd > 0) state.tagBurstCd = Math.max(0, state.tagBurstCd - dt);
  if (zack.aegisCastTimer > 0) zack.aegisCastTimer = Math.max(0, zack.aegisCastTimer - dt);
  if (zack.lifestealTimer > 0) zack.lifestealTimer = Math.max(0, zack.lifestealTimer - dt);
  if (zack.shieldTimer > 0) {
    zack.shieldTimer = Math.max(0, zack.shieldTimer - dt);
    // Kael Bone Carapace spinning sawblade ring slices nearby enemies + procs lifesteal
    if (zack.shieldKind === 'bone' && zack.shieldHp > 0 && getActiveHero().id === 'kael') {
      zack.boneRingTick = (zack.boneRingTick || 0) - dt;
      if (zack.boneRingTick <= 0) {
        zack.boneRingTick = 0.45;
        enemies.slice().forEach(e => {
          const d = Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.25);
          if (d < 148) {
            const ang = Math.atan2(e.y - zack.y, e.x - zack.x);
            dealDamage(e, stats.atk * 0.85, Math.cos(ang) * 95, Math.sin(ang) * 55, false);
          }
        });
      }
    }
    if (zack.shieldTimer === 0 && zack.shieldHp > 0) {
      zack.shieldHp = 0;
      triggerSmokeCloakCounterBurst();
    }
  }
  for (let i = delayedActions.length - 1; i >= 0; i--) {
    const act = delayedActions[i];
    if (!act) continue;
    act.delay -= dt;
    if (act.delay <= 0) {
      const fn = act.fn;
      delayedActions.splice(i, 1);
      if (typeof fn === 'function') fn();
      if (i > delayedActions.length) i = delayedActions.length;
    }
  }
  if (zack.hitFlash > 0) zack.hitFlash = Math.max(0, zack.hitFlash - dt);
  if (zack.iframeTimer > 0) zack.iframeTimer = Math.max(0, zack.iframeTimer - dt);
  if (zack.landSquash > 0) zack.landSquash = Math.max(0, zack.landSquash - dt);
  if (zack.dropTimer > 0) {
    zack.dropTimer = Math.max(0, zack.dropTimer - dt);
    const dp = 1 - (zack.dropTimer / Math.max(0.01, zack.dropDur || 0.28));
    zack.dropHeight = (zack.dropStartH || 420) * (1 - dp * dp * dp);
    if (zack.dropTimer <= 0) {
      zack.dropHeight = 0;
      const pending = zack.pendingTagEntry;
      zack.pendingTagEntry = null;
      if (pending && pending.hero && typeof executeHeroTagInImpact === 'function') {
        executeHeroTagInImpact(pending.hero);
      }
    }
  }

  // Tick Boss Telegraph wind-ups & Idle-Friendly Auto-Dodge
  for (let i = bossTelegraphs.length - 1; i >= 0; i--) {
    const t = bossTelegraphs[i];
    if (!t) continue;
    if (!t.bossRef || t.bossRef.hp <= 0) { bossTelegraphs.splice(i, 1); continue; }
    if (state.timeStopTimer <= 0) {
      t.timer -= dt;
      // Idle-friendly Auto-Dodge: after 0.42s reaction, AI dashes cleanly outside red zone if user didn't click manually
      if (!t.dodgeQueued && !zack.manualTarget && t.timer <= t.maxTimer - 0.42) {
        const dx = (zack.x - t.x) / t.rx;
        const dy = (zack.y - t.y) / t.ry;
        if (dx * dx + dy * dy <= 1.05) {
          t.dodgeQueued = true;
          const ang = (Math.hypot(zack.x - t.x, zack.y - t.y) > 8)
            ? Math.atan2(zack.y - t.y, zack.x - t.x)
            : (zack.x > cw * 0.5 ? Math.PI : 0);
          const safeX = Math.max(b.minX + 24, Math.min(b.maxX - 24, t.x + Math.cos(ang) * (t.rx + 46)));
          const safeY = Math.max(b.minY + 18, Math.min(b.maxY - 18, t.y + Math.sin(ang) * (t.ry + 36)));
          zack.autoDodgeTarget = { x: safeX, y: safeY, life: 1.05 };
          spawnDust(zack.x, zack.y + 2, -Math.cos(ang) * 45, 1.15);
        }
      }
      if (t.timer <= 0) {
        bossTelegraphs.splice(i, 1);
        detonateBossTelegraph(t);
        if (i > bossTelegraphs.length) i = bossTelegraphs.length;
      }
    }
  }
  for (let i = bossCraters.length - 1; i >= 0; i--) {
    bossCraters[i].life -= dt;
    if (bossCraters[i].life <= 0) bossCraters.splice(i, 1);
  }
  if (hitstopCd > 0) hitstopCd = Math.max(0, hitstopCd - dt);
  updateRelicVfx(dt);
  if (coinSfxCd > 0) coinSfxCd = Math.max(0, coinSfxCd - dt);
  if (comboTimer > 0) {
    comboTimer -= dt;
    if (comboTimer <= 0) {
      comboCount = 0;
      syncComboHud(false);
    }
  }
  // Update Physical Bouncing Gold Coin & Diamond Pickups with Hero Magnet
  for (let i = lootDrops.length - 1; i >= 0; i--) {
    const d = lootDrops[i];
    d.age += dt;
    if (d.age < d.magnetDelay) {
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vx *= Math.pow(0.08, dt);
      d.vy *= Math.pow(0.08, dt);
      d.vz -= 540 * dt;
      d.z += d.vz * dt;
      if (d.z <= 0) {
        d.z = 0;
        d.vz = Math.abs(d.vz) > 45 ? -d.vz * 0.42 : 0;
      }
    } else {
      // Magnetic zip straight into Hero!
      const tx = zack.x;
      const ty = zack.y - 16;
      const dx = tx - d.x;
      const dy = ty - (d.y - d.z);
      const dist = Math.hypot(dx, dy) || 1;
      const pullSpd = 420 + (d.age - d.magnetDelay) * 900;
      d.x += (dx / dist) * pullSpd * dt;
      d.y += (dy / dist) * pullSpd * dt;
      d.z = Math.max(0, d.z - 120 * dt);
      if (dist < 26 || d.age > 2.2) {
        lootDrops.splice(i, 1);
        if (coinSfxCd <= 0) {
          coinSfxCd = 0.14;
          playSfx('coin');
        }
      }
    }
  }
  for (let i = dyingEnemies.length - 1; i >= 0; i--) {
    const d = dyingEnemies[i];
    d.life -= dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.vx *= Math.pow(0.06, dt);
    d.vy *= Math.pow(0.06, dt);
    if (d.life <= 0) dyingEnemies.splice(i, 1);
  }
  if (screenShake > 0) screenShake = Math.max(0, screenShake - dt * 28);

  // Passive HP regen (scales with Growth HP Regen LV)
  if (zack.hp < stats.maxHp) {
    zack.hp = Math.min(stats.maxHp, zack.hp + stats.hpRegen * dt);
  }

  // Active Dungeon 30s Instance Timer & Spawner
  if (state.activeDungeon) {
    const ad = state.activeDungeon;
    ad.timer = Math.max(0, ad.timer - dt);
    if (ad.titanHitFlash > 0) ad.titanHitFlash = Math.max(0, ad.titanHitFlash - dt);
    if (ad.titanStunTimer > 0) {
      ad.titanStunTimer = Math.max(0, ad.titanStunTimer - dt);
      if (ad.titanStunTimer === 0 && (ad.id === 'boss_tower' || ad.id === 'world_boss') && ad.titanExposed) {
        ad.titanExposed = false;
        const regenRatio = ad.id === 'world_boss' ? 0.75 : 0.65;
        spawnTitanHand(ad.id, ad.tier, 'L', regenRatio);
        spawnTitanHand(ad.id, ad.tier, 'R', regenRatio);
        spawnPopup(cw * 0.5, arenaBounds().minY + 36, 'TITAN HANDS REGENERATED!', '#ff6e9c', 18);
        screenShake = Math.max(screenShake, 10);
      }
    }
    if (ad.id === 'world_boss') {
      const nextPhase = ad.timer <= 20 ? 3 : (ad.timer <= 40 ? 2 : 1);
      if (nextPhase > (ad.wbPhase || 1)) {
        ad.wbPhase = nextPhase;
        screenShake = Math.max(screenShake, 16);
        playSfx('burst');
        spawnPopup(
          cw * 0.5,
          arenaBounds().minY + 54,
          nextPhase === 3 ? 'PHASE 3 · CATACLYSM! (1.35× CORE DMG)' : 'PHASE 2 · ENRAGED! (1.15× CORE DMG)',
          nextPhase === 3 ? '#ff4769' : '#ffaa44',
          20
        );
      }
    } else if (ad.id === 'xmas_tower') {
      if (ad.xmasPhase === 1) {
        ad.spawnCd -= dt;
        const mobCnt = enemies.filter(e => e.isXmasMob && e.hp > 0).length;
        if (ad.spawnCd <= 0 && mobCnt < 16) {
          spawnXmasMob(ad.floor || 1, false);
          if (mobCnt < 9) spawnXmasMob(ad.floor || 1, false);
          ad.spawnCd = 0.28;
        }
      }
    } else if (ad.id !== 'boss_tower' && ad.id !== 'world_boss' && TITAN_RAID_CONFIG[ad.id]) {
      if (ad.titanRegenCd > 0) {
        ad.titanRegenCd = Math.max(0, ad.titanRegenCd - dt);
        if (ad.titanRegenCd === 0) {
          const hasL = enemies.some(e => e.isTitanHand && e.handSide === 'L' && e.hp > 0);
          const hasR = enemies.some(e => e.isTitanHand && e.handSide === 'R' && e.hp > 0);
          if (!hasL) spawnTitanHand(ad.id, ad.tier, 'L', 0.75);
          if (!hasR) spawnTitanHand(ad.id, ad.tier, 'R', 0.75);
        }
      }
      ad.spawnCd -= dt;
      const maxMob = ad.id === 'survival_trial' ? 22 : 20;
      if (ad.spawnCd <= 0 && enemies.length < maxMob) {
        spawnDungeonMob(ad.id, ad.tier, false);
        if (enemies.length < 12) spawnDungeonMob(ad.id, ad.tier, false);
        ad.spawnCd = 0.24;
      }
    } else if (ad.id === 'promo_trial' && ad.promoPhase === 1) {
      const remaining = Math.max(0, ad.target - (ad.spawnedElites || 0));
      ad.spawnCd = (ad.spawnCd || 0) - dt;
      if (remaining > 0 && ad.spawnCd <= 0 && enemies.length < 18) {
        const tRank = getPromoRankInfo(ad.promoTargetRank);
        const batch = Math.min(remaining, enemies.length < 10 ? 3 : 2);
        for (let k = 0; k < batch; k++) {
          spawnPromoElite(tRank, ad.eliteHp, ad.eliteAtk, -1);
          ad.spawnedElites = (ad.spawnedElites || 0) + 1;
        }
        ad.spawnCd = 0.20;
      } else if (remaining <= 0 && enemies.length === 0) {
        ad.kills = ad.target;
        ad.promoPhase = 2;
        spawnPromoBoss(getPromoRankInfo(ad.promoTargetRank));
      }
    }
    if (ad.timer <= 0) {
      if (ad.id === 'survival_trial' || ad.id === 'world_boss') finishDungeonRun(true);
      else finishDungeonRun(false, `${ad.name} ${Math.round(ad.maxTimer || 60)}s timer expired! Upgrade and retry.`);
    }
  } else if (state.bossActive) {
    state.bossTimer = Math.max(0, state.bossTimer - dt);
    if (state.bossTimer <= 0) {
      failBossToFarmLoop(`${Math.round(state.bossMaxTimer || 30)}s Boss timer expired`);
    }
  }

  // Count active in-arena enemies near Hero so Auto-Skill & Auto-Switch only fire when actually engaged!
  if (zack.autoSkillGcd > 0) zack.autoSkillGcd = Math.max(0, zack.autoSkillGcd - dt);
  let nearestEngagedDist = Infinity;
  let engagedSwarmCount = 0;
  let bossInRange = false;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (!isEnemyInCombatZone(e)) continue;
    const d = Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.2);
    if (d < nearestEngagedDist) nearestEngagedDist = d;
    if (d <= 275) engagedSwarmCount++;
    if ((e.isBoss || e.isTitanHand || e.isTitanCore) && d <= 285) bossInRange = true;
  }
  const canAutoCast = zack.dropTimer <= 0 && (nearestEngagedDist <= 215 || bossInRange);

  // Tick cooldowns independently for EVERY hero in the squad (background CD!)
  HERO_ROSTER.forEach((h, hIdx) => {
    h.skills.forEach((sk, idx) => {
      if (sk.timer > 0) sk.timer = Math.max(0, sk.timer - dt * (stats.skillHaste || 1));
      if (hIdx === activeHeroIdx && state.autoSkill && sk.timer === 0 && canAutoCast && (zack.autoSkillGcd || 0) <= 0) {
        if (sk.id === 'aegis' && zack.shieldHp > 0) return;
        castSkill(idx);
        zack.autoSkillGcd = 0.36;
      }
    });
  });

  // Auto Tag Burst (only when a real pack or Boss is in combat reach and hero has landed)
  if (zack.dropTimer <= 0 && state.autoBurst && isAutoSwitchUnlocked() && state.tagBurstCd === 0 && (engagedSwarmCount >= 4 || bossInRange)) {
    triggerTagBurst();
  }

  // Continuous 360° Swarm Spawner (paused during Dungeon instance)
  spawnTimer -= dt;
  const maxSwarm = state.bossActive ? 15 : 20;
  let nonBossCnt = 0;
  for (let i = 0; i < enemies.length; i++) if (!enemies[i].isBoss) nonBossCnt++;
  if (!state.activeDungeon && spawnTimer <= 0 && nonBossCnt < maxSwarm) {
    spawnSwarmEnemy(false);
    if (enemies.length < 13) spawnSwarmEnemy(false);
    if (enemies.length < 8) spawnSwarmEnemy(false);
    spawnTimer = 0.28;
  }

  // Zack Movement & Combat AI — hold position during sky-drop; if nearby enemies cleared, cut burst lock short so hero immediately sprints!
  if (zack.dropTimer > 0) {
    zack.state = 'burst';
  } else {
  if (zack.burstTimer > 0 && nearestEngagedDist > 175 && !bossInRange) {
    zack.burstTimer = Math.min(zack.burstTimer, 0.14);
  }
  if (zack.burstTimer > 0) {
    zack.burstTimer -= dt;
    zack.state = 'burst';
  } else {
    let nearest = null, nearestDist = Infinity;
    let nearestInArena = null, nearestInArenaDist = Infinity;
    for (const e of enemies) {
      if (e.isTitanHand && typeof isXmasHandVulnerable === 'function' && !isXmasHandVulnerable(e)) continue;
      const d = Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.3);
      if (d < nearestDist) { nearestDist = d; nearest = e; }
      if (isEnemyInCombatZone(e) && d < nearestInArenaDist) {
        nearestInArenaDist = d;
        nearestInArena = e;
      }
    }
    const chaseTarget = nearestInArena || nearest;

    if (zack.manualTarget) {
      zack.manualTarget.life -= dt;
      const dx = zack.manualTarget.x - zack.x;
      const dy = zack.manualTarget.y - zack.y;
      const d = Math.hypot(dx, dy);
      if (d > 14 && zack.manualTarget.life > 0) {
        const spd = 250 * (state.overdriveTimer > 0 ? 1.22 : 1);
        zack.x += (dx / d) * spd * dt;
        zack.y += (dy / d) * spd * dt;
        if (Math.abs(dx) > 3) zack.dir = dx >= 0 ? 1 : -1;
        zack.state = 'run';
      } else {
        zack.manualTarget = null;
      }
    } else if (zack.autoDodgeTarget) {
      zack.autoDodgeTarget.life -= dt;
      const dx = zack.autoDodgeTarget.x - zack.x;
      const dy = zack.autoDodgeTarget.y - zack.y;
      const d = Math.hypot(dx, dy);
      if (d > 14 && zack.autoDodgeTarget.life > 0) {
        const spd = 305;
        zack.x += (dx / d) * spd * dt;
        zack.y += (dy / d) * spd * dt;
        if (Math.abs(dx) > 3) zack.dir = dx >= 0 ? 1 : -1;
        zack.state = 'run';
      } else {
        zack.autoDodgeTarget = null;
      }
    } else if (chaseTarget) {
      const targetX = Math.max(b.minX, Math.min(b.maxX, chaseTarget.x));
      const targetY = Math.max(b.minY, Math.min(b.maxY, chaseTarget.y));
      const dx = targetX - zack.x;
      const dy = targetY - zack.y;
      const d = Math.hypot(dx, dy);
      if (Math.abs(chaseTarget.x - zack.x) > 4) zack.dir = (chaseTarget.x - zack.x) >= 0 ? 1 : -1;
      const activeHero = getActiveHero();
      const baseRange = activeHero.attackRange || 74;
      const attackRange = chaseTarget.isBoss ? baseRange + 24 : baseRange;

      if (d > attackRange) {
        const spd = 225 * (state.overdriveTimer > 0 ? 1.24 : 1);
        zack.x += (dx / d) * spd * dt;
        zack.y += (dy / d) * spd * dt;
        zack.state = 'run';
      } else {
        zack.state = 'idle';
      }
    } else {
      zack.state = 'idle';
    }
  }
  }

  // Clamp Zack inside 2.5D arena floor
  zack.x = Math.max(b.minX, Math.min(b.maxX, zack.x));
  zack.y = Math.max(b.minY, Math.min(b.maxY, zack.y));

  // Advance Active Hero Sprite Animation Frame (remainder-preserving accumulator for smooth cadence)
  const frameCounts = getActiveHero().frameCounts || { idle: 4, run: 6, burst: 4 };
  const maxF = frameCounts[zack.state] || 4;
  const cycleLen = (zack.state === 'idle' && maxF === 4) ? 6 : maxF;
  zack.animTimer += dt;
  const heroEffFps = (zack.state === 'idle') ? 5.0 : animFps;
  const frameStep = 1 / heroEffFps;
  if (zack.animTimer >= frameStep) {
    zack.animTimer = Math.min(zack.animTimer - frameStep, frameStep);
    zack.frame = (zack.frame + 1) % cycleLen;
  }

  // Update 360° Monster Swarm + Soft Separation
  compactPool(enemies, e => e.hp > 0, _enemyPool, 48);
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    e.bobPhase += dt * (e.type === 'phantom' ? 4.5 : 7.5);
    if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
    if (e.atkAnim > 0) e.atkAnim = Math.max(0, e.atkAnim - dt);
    if (state.timeStopTimer <= 0) {
      const fps = e.isBoss ? 6.5 : 8.0;
      e.animTimer = (e.animTimer || 0) + dt;
      if (e.animTimer >= 1 / fps) {
        e.animTimer = 0;
        const prevF = e.animFrame || 0;
        e.animFrame = (prevF + 1) % 4;
        // Footstep dust on real walk stride frames for grounded animated Imp & Boss
        if (!e.isBoss && e.type !== 'phantom' && (e.animFrame === 0 || e.animFrame === 2) && Math.random() < 0.35) {
          spawnDust(e.x, e.y + 1, -e.dir * 14, 0.58);
        } else if (e.isBoss && !e.telegraphing && (e.animFrame === 0 || e.animFrame === 2)) {
          spawnDust(e.x, e.y + 2, -e.dir * 22, 0.92);
        }
      }
    }

    const dx = zack.x - e.x;
    const dy = zack.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    e.dir = dx >= 0 ? 1 : -1;

    // Sky-Drop Boss Entry: plunge from above viewport before engaging combat
    if (e.dropTimer > 0) {
      e.dropTimer = Math.max(0, e.dropTimer - dt);
      const dp = 1 - (e.dropTimer / Math.max(0.01, e.dropDur || 0.42));
      e.dropHeight = (e.dropStartH || 520) * (1 - dp * dp * dp);
      if (e.dropTimer <= 0) {
        e.dropHeight = 0;
        e.slamAnim = 0.52;
        screenShake = Math.max(screenShake, 22);
        triggerHitstop(0.06, true);
        playSfx('meteor');
        spawnImpactDustRing(e.x, e.y + 4, 10, 44, 92, 1.35);
        bossCraters.push({ x: e.x, y: e.y + 4, w: 178, h: 78, life: 1.85, maxLife: 1.85 });
        if (e.dropVfx) {
          spawnVfx(e.dropVfx.kind, e.x, e.y + (e.dropVfx.dy || 4), e.dropVfx.scale || 1.55, e.dropVfx.dur || 0.65, e.dropVfx.opts || { grounded: true, squishY: 0.48, allowOnHero: true });
          e.dropVfx = null;
        }
      }
      continue;
    }

    // Freeze monster movement & attacks completely during Kronos's TIME STOP DOMAIN!
    const isFrozen = state.timeStopTimer > 0;
    if (e.isTitanCore) {
      e.x = cw * 0.5;
      e.y = b.minY + 18;
      e.vx = 0; e.vy = 0;
      continue;
    }
    if (e.isTitanHand) {
      if (e.slamAnim > 0) e.slamAnim = Math.max(0, e.slamAnim - dt);
      if (!isFrozen) {
        if (e.telegraphing > 0) {
          e.telegraphing = Math.max(0, e.telegraphing - dt);
          const tmax = e.telegraphMax || 1.45;
          const p = Math.max(0, Math.min(1, 1 - e.telegraphing / tmax));
          if (e.leapStart && e.leapLand) {
            if (p < 0.65) {
              const lp = p / 0.65;
              e.x = e.leapStart.x + (e.leapLand.x - e.leapStart.x) * (lp * 0.88);
              e.y = e.leapStart.y + (e.leapLand.y - e.leapStart.y) * (lp * 0.88);
              e.leapLift = 30 + lp * 44;
            } else {
              const dp = (p - 0.65) / 0.35;
              e.x = e.leapLand.x;
              e.y = e.leapLand.y;
              e.leapLift = Math.max(0, 74 * (1 - dp * dp));
            }
          }
        } else {
          e.leapLift = 0;
          // Smoothly return toward home hover zone above arena
          const targetX = (e.homeX || (e.handSide === 'L' ? cw * 0.27 : cw * 0.73)) + Math.sin(e.bobPhase * 0.55) * 26;
          const targetY = (e.homeY || (b.minY + 64)) + Math.cos(e.bobPhase * 0.45) * 14;
          if (e.slamAnim <= 0) {
            e.x += (targetX - e.x) * Math.min(1, dt * 2.4);
            e.y += (targetY - e.y) * Math.min(1, dt * 2.4);
          }
          const ad = state.activeDungeon;
          const stunned = ad && ad.titanStunTimer > 0;
          if (!stunned) {
            e.skillCd = (typeof e.skillCd === 'number' ? e.skillCd : 0.9) - dt;
            if (e.skillCd <= 0 && bossTelegraphs.length < 3) {
              // Fast relentless cadence: ~1 hand slam every <= 1 second across both lanes
              const wbPace = (ad && ad.id === 'world_boss')
                ? (ad.wbPhase >= 3 ? 0.58 : (ad.wbPhase === 2 ? 0.72 : 0.85))
                : 0.85;
              e.skillCd = wbPace + Math.random() * 0.25;
              spawnTitanHandSlam(e);
            }
          }
        }
      }
      e.vx *= Math.pow(0.02, dt);
      e.vy *= Math.pow(0.02, dt);
      if (typeof getTitanHandLaneBounds === 'function') {
        const lane = getTitanHandLaneBounds(e.handSide);
        e.x = Math.max(lane.minX, Math.min(lane.maxX, e.x));
      }
      e.y = Math.max(b.minY + 12, Math.min(b.maxY - 10, e.y));
      continue;
    }
    if (e.isBoss && !isFrozen) {
      if (e.slamAnim > 0) e.slamAnim = Math.max(0, e.slamAnim - dt);
      if (e.telegraphing > 0) {
        e.telegraphing = Math.max(0, e.telegraphing - dt);
        const tmax = e.telegraphMax || 1.55;
        const p = Math.max(0, Math.min(1, 1 - e.telegraphing / tmax));
        if (e.telegraphTarget) {
          e.dir = (e.telegraphTarget.x - e.x) >= 0 ? 1 : -1;
        }
        if (p < 0.55) {
          // Phase 1: Grounded charge on spot
          e.leapLift = 0;
          e.chargeDustCd = (e.chargeDustCd || 0) - dt;
          if (e.chargeDustCd <= 0) {
            e.chargeDustCd = 0.22;
            spawnDust(e.x + (Math.random() - 0.5) * 58, e.y + 4, (Math.random() - 0.5) * 32, 1.15);
          }
        } else if (e.leapStart && e.leapLand) {
          // Phase 2: Parabolic Leap directly onto the rune!
          const lp = Math.max(0, Math.min(1, (p - 0.55) / 0.45));
          const ease = lp * lp * (3 - 2 * lp);
          e.x = e.leapStart.x + (e.leapLand.x - e.leapStart.x) * ease;
          e.y = e.leapStart.y + (e.leapLand.y - e.leapStart.y) * ease;
          e.leapLift = Math.sin(lp * Math.PI) * 92;
        }
      } else {
        e.leapLift = 0;
      }
      if (typeof e.skillCd !== 'number') e.skillCd = 2.4;
      e.skillCd -= dt;
      if (e.skillCd <= 0 && bossTelegraphs.length < (e.isXmasMiniBoss ? 2 : 1)) {
        e.skillCd = e.isXmasMiniBoss ? 3.8 : (e.isPromoBoss ? 3.4 : 4.8);
        spawnBossTelegraph(e);
      }
    }
    const stopDist = e.isBoss ? 78 : 48;
    const bossLocked = e.isBoss && (e.telegraphing > 0 || e.slamAnim > 0.22);
    if (isFrozen) {
      e.bobPhase -= dt * (e.type === 'phantom' ? 4.5 : 7.5);
    } else if (bossLocked) {
      // Boss plants feet firmly to charge & slam instead of gliding
    } else if (d > stopDist) {
      e.x += (dx / d) * e.speed * dt;
      e.y += (dy / d) * e.speed * dt;
    } else {
      e.atkCd -= dt;
      if (e.atkCd <= 0) {
        e.atkCd = e.isBoss ? 1.6 : 1.35;
        e.atkAnim = e.isBoss ? 0.52 : 0.44;
        e.atkAnimMax = e.atkAnim;
        e.atkStartFrame = 0;
        let incoming = zack.iframeTimer > 0 ? 0 : e.atk;
        if (incoming > 0 && zack.shieldHp > 0) {
          const absorbed = Math.min(zack.shieldHp, incoming);
          zack.shieldHp -= absorbed;
          incoming -= absorbed;
          if (zack.shieldHp <= 0) {
            zack.shieldTimer = 0;
            triggerSmokeCloakCounterBurst();
          }
        }
        if (incoming > 0) {
          zack.hp = Math.max(1, zack.hp - incoming);
          zack.hitFlash = 0.14;
          if (e.isBoss) {
            e.slamAnim = Math.max(e.slamAnim || 0, 0.28);
            screenShake = Math.max(screenShake, 7);
            spawnDust(e.x + e.dir * 26, e.y + 4, e.dir * 38, 1.25);
          }
        }
        if (zack.hp <= 1) {
          if (state.activeDungeon) {
            if (state.activeDungeon.id === 'world_boss') finishDungeonRun(true, 'Squad Fallen — Damage Recorded!');
            else finishDungeonRun(false, `Hero defeated in ${state.activeDungeon.name} — Returned to ${stageLabel()}`);
            break;
          } else if (state.bossActive) {
            failBossToFarmLoop('Hero defeated by Boss');
            break;
          } else {
            zack.hp = stats.maxHp;
            spawnPopup(zack.x, zack.y - 60, 'SECOND WIND!', '#5df2ff', 14);
          }
        }
      }
    }

    // Apply knockback decay
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    e.vx *= Math.pow(0.05, dt);
    e.vy *= Math.pow(0.05, dt);

    // Soft separation so swarm forms a menacing 360° surround instead of 1 blob
    for (let j = i + 1; j < enemies.length; j++) {
      const o = enemies[j];
      const sx = e.x - o.x, sy = e.y - o.y;
      const sd = Math.hypot(sx, sy) || 1;
      const minSep = (e.radius + o.radius) * 0.85;
      if (sd < minSep) {
        const push = (minSep - sd) * 0.45 * dt * 8;
        const nx = sx / sd, ny = sy / sd;
        e.x += nx * push; e.y += ny * push;
        o.x -= nx * push; o.y -= ny * push;
      }
    }

    if (state.activeDungeon && TITAN_RAID_CONFIG[state.activeDungeon.id]) {
      e.x = Math.max(b.minX, Math.min(b.maxX, e.x));
      e.y = Math.max(b.minY, Math.min(b.maxY, e.y));
    } else {
      e.x = Math.max(cw * 0.03, Math.min(cw * 0.97, e.x));
      e.y = Math.max(b.minY, Math.min(b.maxY + 12, e.y));
    }
  }

  // Zack footstep dust puffs while running/dashing
  if (zackDustCd > 0) zackDustCd -= dt;
  if (zack.state === 'run' && zackDustCd <= 0) {
    spawnDust(zack.x - zack.dir * 12, zack.y + 1, -zack.dir * 26, 0.95);
    zackDustCd = 0.14;
  }

  // Update footstep dust puffs
  dustList.forEach(d => {
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.vx *= 0.92;
    d.life -= dt;
  });
  compactPool(dustList, d => d.life > 0, _dustPool, 44);

  // Update VFX (dynamic projectiles, orbit, boomerang return, drag braking & follow-hero)
  vfxList.forEach(v => {
    v.life -= dt;
    const elapsed = Math.max(0, v.maxLife - v.life);
    if (v.orbitR > 0) {
      const prevX = v.x;
      const prevY = v.y;
      v.orbitAng += v.orbitSpeed * dt;
      const ocx = v.orbitFollowZack ? zack.x : v.orbitCenterX;
      const ocy = v.orbitFollowZack ? (zack.y - 22) : v.orbitCenterY;
      v.x = ocx + Math.cos(v.orbitAng) * v.orbitR;
      v.y = ocy + Math.sin(v.orbitAng) * v.orbitR * (v.orbitSquishY || 0.54);
      v.groundY = v.y + 18;
      if (v.orbitFaceTangent) {
        const tAng = Math.atan2(v.y - prevY, v.x - prevX);
        v.rot = tAng;
        v.flipY = Math.cos(tAng) < -0.001;
      } else {
        v.rot += v.rotSpeed * dt;
      }
    } else {
      v.rot += v.rotSpeed * dt;
      if (v.boomerang && elapsed >= v.returnDelay) {
        const dx = zack.x - v.x;
        const dy = (zack.y - 22) - v.y;
        const dist = Math.hypot(dx, dy) || 1;
        const spd = v.returnSpeed || 720;
        v.vx = (dx / dist) * spd;
        v.vy = (dy / dist) * spd;
        const bAng = Math.atan2(dy, dx);
        v.rot = bAng;
        v.flipY = Math.cos(bAng) < -0.001;
        v.x += v.vx * dt;
        v.y += v.vy * dt;
        v.groundY += v.vy * dt;
      } else if (v.vx || v.vy) {
        v.x += v.vx * dt;
        v.y += v.vy * dt;
        v.groundY += v.vy * dt;
        if (v.drag < 1) {
          const damp = Math.pow(v.drag, dt * 60);
          v.vx *= damp;
          v.vy *= damp;
        }
      }
      if (v.followZack) {
        v.x = zack.x;
        v.y = zack.y + (v.anchor === 'bottom' ? 18 : 2);
        v.groundY = zack.y + 2;
      }
    }
  });
  compactPool(vfxList, v => v.life > 0, _vfxPool, 84);

  // Update Popups
  popups.forEach(p => {
    p.y += p.vy * dt;
    p.vy *= 0.94;
    p.life -= dt;
  });
  compactPool(popups, p => p.life > 0, _popupPool, 64);

}
