// Arsene (UR+) skill kit and tag-entry burst — Anchored Emerald Card Portals, Spaced Truth Lenses & Card Cyclone.
'use strict';

(function registerArseneURPlusKit() {
  function prepareArseneCast(burstDur) {
    zack.state = 'burst';
    zack.frame = 0;
    zack.animTimer = 0;
    zack.burstTimer = burstDur;
    const target = findNearestEnemy(zack.x, zack.y, 265) || findNearestEnemy();
    const baseAng = target ? Math.atan2(target.y - zack.y, target.x - zack.x) : (zack.dir >= 0 ? 0 : Math.PI);
    if (target) zack.dir = target.x >= zack.x ? 1 : -1;
    return { target, baseAng };
  }

  function spawnCardPortal(x, y, ang, scale, dur) {
    // Anchored emerald card portal: portal stays steady while blasting its 7-card fan forward.
    const pt = clampVfxPos(x, y, 36, 20, 12, 0);
    spawnVfx('arseneSlash', pt.x, pt.y, scale, dur, {
      rot: ang,
      vx: Math.cos(ang) * 62,
      vy: Math.sin(ang) * 38,
      drag: 0.84,
      trailCount: 0,
      allowOnHero: true
    });
  }

  function spawnTruthLens(x, y, scale, dur) {
    const pt = clampVfxPos(x, y, 36, 18, 10);
    // Keep hovering brass magnifying glass steady (no popIn bounce) while emerald scan triggers card burst.
    spawnVfx('arsenePillar', pt.x, pt.y + 18, scale, dur, { anchor: 'bottom' });
    return pt;
  }

  function pickSpacedTargets(maxCount, maxRange, minSep, excludePt, excludeMinDist) {
    const picked = [];
    const pool = getEnemiesInRange(maxRange);
    for (let i = 0; i < pool.length && picked.length < maxCount; i++) {
      const e = pool[i];
      if (excludePt && Math.hypot(e.x - excludePt.x, (e.y - excludePt.y) * 1.2) < excludeMinDist) continue;
      let tooClose = false;
      for (let j = 0; j < picked.length; j++) {
        if (Math.hypot(e.x - picked[j].x, (e.y - picked[j].y) * 1.2) < minSep) {
          tooClose = true;
          break;
        }
      }
      if (!tooClose) picked.push({ x: e.x, y: e.y, enemy: e });
    }
    return picked;
  }

  registerHeroSkills({
    arsene_royal_volley(stats) {
      // Arsene S1: Royal Flush Deal — 2-beat anchored emerald card portals blasting 7-card fans cleanly.
      const { baseAng } = prepareArseneCast(0.44);
      playSfx('kunai');
      screenShake = Math.max(screenShake, 10);
      spawnCardPortal(zack.x + Math.cos(baseAng) * 92, zack.y - 22 + Math.sin(baseAng) * 42, baseAng, 1.32, 0.54);
      scheduleAction(0.14, () => {
        playSfx('kunai');
        spawnCardPortal(zack.x + Math.cos(baseAng) * 126, zack.y - 44 + Math.sin(baseAng) * 52, baseAng, 1.18, 0.50);
      });
      scheduleAction(0.12, () => {
        enemies.slice().forEach(e => {
          if (Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.2) < 270) {
            dealDamage(e, stats.atk * 3.85, Math.cos(baseAng) * 195, Math.sin(baseAng) * 100, true);
          }
        });
      });
      spawnPopup(zack.x, zack.y - 78, 'ROYAL FLUSH VOLLEY!', '#34d399', 17);
    },

    arsene_truth_lens(stats) {
      // Arsene S2: 3-Clue Truth Lens — 3 cleanly spaced brass magnifying-glass traps (zero overlapping lenses).
      const { baseAng } = prepareArseneCast(0.54);
      playSfx('meteor');
      const locked = pickSpacedTargets(3, 275, 114, null, 0);
      const px = -Math.sin(baseAng), py = Math.cos(baseAng) * 0.72;
      const fallbackTri = [
        { d: 122, s: -60 },
        { d: 122, s: 60 },
        { d: 216, s: 0 }
      ];
      while (locked.length < 3) {
        const fb = fallbackTri[locked.length];
        locked.push({
          x: zack.x + Math.cos(baseAng) * fb.d + px * fb.s,
          y: zack.y + Math.sin(baseAng) * fb.d * 0.76 + py * fb.s
        });
      }
      locked.forEach((rawPt, idx) => {
        scheduleAction(idx * 0.11, () => {
          const pt = spawnTruthLens(rawPt.x, rawPt.y, 1.26, 0.78);
          playSfx('thunder');
          scheduleAction(0.22, () => {
            screenShake = Math.max(screenShake, 12);
            enemies.slice().forEach(e => {
              if (Math.hypot(e.x - pt.x, (e.y - pt.y) * 1.25) < 145) {
                dealDamage(e, stats.atk * 4.45, Math.cos(baseAng) * 135, -40, true);
              }
            });
          });
        });
      });
      spawnPopup(zack.x, zack.y - 82, 'TRUTH LENS MARCH!', '#34d399', 18);
    },

    arsene_deduction_seal(stats) {
      // Arsene S3: Case Closed — 4-Suit compass pull + hovering lens lock -> Swirling emerald card cyclone.
      prepareArseneCast(0.60);
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 46, 22, 12);
      zack.dir = tgt.x >= zack.x ? 1 : -1;
      playSfx('burst');
      screenShake = Math.max(screenShake, 14);
      spawnVfx('arseneAura', tgt.x, tgt.y + 6, 1.46, 0.74, { grounded: true, squishY: 0.48 });
      spawnVfx('arseneNova', tgt.x, tgt.y - 24, 1.34, 0.24, { fixedFrame: 0 });
      enemies.forEach(e => {
        const d = Math.hypot(e.x - tgt.x, (e.y - tgt.y) * 1.25);
        if (!e.isBoss && !e.isTitanCore && !e.isTitanHand && isEnemyInCombatZone(e) && d < 215 && d > 18) {
          e.vx += ((tgt.x - e.x) / d) * 225;
          e.vy += ((tgt.y - e.y) / d) * 150;
        }
      });
      scheduleAction(0.22, () => {
        triggerHitstop(0.052);
        screenShake = Math.max(screenShake, 19);
        playSfx('meteor');
        spawnVfx('arseneNova', tgt.x, tgt.y - 22, 1.66, 0.88);
        enemies.slice().forEach(e => {
          if (Math.hypot(e.x - tgt.x, (e.y - tgt.y) * 1.2) < 235) {
            dealDamage(e, stats.atk * 5.65, 0, -45, true);
          }
        });
      });
      spawnPopup(tgt.x, tgt.y - 90, 'DEDUCTION SEAL!', '#34d399', 19);
    },

    arsene_suit_ward(stats) {
      // Arsene S4: Phantom Suit Ward — 55% Shield + Overdrive + Lifesteal + CDR + twin anchored side card portals.
      prepareArseneCast(0.54);
      playSfx('shield');
      zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * 0.55));
      zack.shieldTimer = Math.max(zack.shieldTimer, 7.5);
      zack.shieldKind = 'arsene';
      zack.lifestealTimer = Math.max(zack.lifestealTimer || 0, 5.5);
      state.overdriveTimer = Math.max(state.overdriveTimer || 0, 5.5);
      (getActiveHero().skills || []).forEach(s => { if (s.id !== 'arsene_suit_ward') s.timer = Math.max(0, (s.timer || 0) - 1.2); });
      spawnVfx('arseneAura', zack.x, zack.y + 4, 1.46, 0.72, { grounded: true, squishY: 0.48, followZack: true });
      spawnCardPortal(zack.x - 102, zack.y - 24, Math.PI, 1.22, 0.52);
      spawnCardPortal(zack.x + 102, zack.y - 24, 0, 1.22, 0.52);
      enemies.slice().forEach(e => {
        const d = Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.25);
        if (d < 215) {
          const ang = Math.atan2(e.y - zack.y, e.x - zack.x);
          dealDamage(e, stats.atk * 2.4, Math.cos(ang) * 250, Math.sin(ang) * 150, true);
        }
      });
      spawnPopup(zack.x, zack.y - 84, `SUIT WARD +${fmtNum(zack.shieldHp)}`, '#34d399', 18);
    },

    arsene_grand_deduction(stats) {
      // Arsene S5: Grand Deduction — Twin inward card portals -> Grand Card Cyclone -> 3 spaced outer lenses.
      prepareArseneCast(0.86);
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 48, 22, 12);
      zack.dir = tgt.x >= zack.x ? 1 : -1;
      playResonanceSfx(3, false);
      screenShake = Math.max(screenShake, 16);
      spawnVfx('arseneAura', tgt.x, tgt.y + 6, 1.60, 0.84, { grounded: true, squishY: 0.48 });
      spawnCardPortal(tgt.x - 126, tgt.y - 24, 0, 1.24, 0.52);
      spawnCardPortal(tgt.x + 126, tgt.y - 24, Math.PI, 1.24, 0.52);
      scheduleAction(0.22, () => {
        triggerHitstop(0.072, true);
        screenShake = Math.max(screenShake, 22);
        playSfx('meteor');
        spawnVfx('arseneNova', tgt.x, tgt.y - 24, 1.74, 0.90);
        spawnRelicSparks(tgt.x, tgt.y - 12, '#fde047', 22, { rise: true });
        getEnemiesInRange(280).slice(0, 5).forEach((e, i) => {
          scheduleAction(i * 0.045, () => {
            dealDamage(e, stats.atk * 6.8, 0, -55, true);
          });
        });
        const outerLenses = pickSpacedTargets(3, 285, 118, tgt, 116);
        outerLenses.forEach((p, i) => {
          scheduleAction(0.14 + i * 0.08, () => {
            spawnTruthLens(p.x, p.y, p.enemy && p.enemy.isBoss ? 1.28 : 1.18, 0.76);
          });
        });
      });
      spawnPopup(zack.x, zack.y - 94, 'GRAND DEDUCTION!', '#34d399', 22);
    }
  },
  {
    arsene_grand_deduction(hero, stats) {
      // ARSENE (UR+) TAG-IN: GRAND DEDUCTION FINALE!
      zack.burstTimer = 0.94;
      zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * 0.42));
      zack.shieldTimer = Math.max(zack.shieldTimer, 6.5);
      zack.shieldKind = 'arsene';
      zack.lifestealTimer = Math.max(zack.lifestealTimer || 0, 5.5);
      const rec = typeof ensureHeroRecord === 'function' ? ensureHeroRecord('arsene') : state.heroProg[17];
      if (rec && rec.stars >= 4) {
        state.overdriveTimer = Math.max(state.overdriveTimer || 0, 7.0);
      }
      const rawT = findDensestTarget(205);
      const tgt = clampVfxPos(rawT.x, rawT.y, 48, 22, 12);
      screenShake = Math.max(screenShake, 20);
      playResonanceSfx(3, false);
      spawnVfx('arseneAura', zack.x, zack.y + 4, 1.60, 0.78, { grounded: true, squishY: 0.48, followZack: true });
      spawnCardPortal(tgt.x - 126, tgt.y - 24, 0, 1.26, 0.52);
      spawnCardPortal(tgt.x + 126, tgt.y - 24, Math.PI, 1.26, 0.52);
      spawnPopup(zack.x, zack.y - 96, hero.entryTitle || 'GRAND DEDUCTION FINALE!', hero.entryColor || '#34d399', 22);
      scheduleAction(0.16, () => {
        triggerHitstop(0.068, true);
        screenShake = Math.max(screenShake, 22);
        playSfx('meteor');
        spawnVfx('arseneNova', tgt.x, tgt.y - 24, 1.76, 0.92);
        spawnRelicSparks(tgt.x, tgt.y - 10, '#fde047', 24, { rise: true });
        enemies.slice().forEach(e => {
          const ang = Math.atan2(e.y - tgt.y, e.x - tgt.x);
          dealDamage(e, stats.atk * 7.8, Math.cos(ang) * 280, Math.sin(ang) * 165, true);
        });
        const outerLenses = pickSpacedTargets(3, 290, 118, tgt, 116);
        outerLenses.forEach((p, i) => {
          scheduleAction(0.14 + i * 0.08, () => {
            spawnTruthLens(p.x, p.y, p.enemy && p.enemy.isBoss ? 1.30 : 1.18, 0.76);
          });
        });
      });
    }
  });
})();
