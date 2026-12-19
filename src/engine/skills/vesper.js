// Vesper (UR+) skill kit and tag-entry burst — Dimensional Rift X-Tears & Spaced Sovereign Crown Beams.
'use strict';

(function registerVesperURPlusKit() {
  function prepareVesperCast(burstDur) {
    zack.state = 'burst';
    zack.frame = 0;
    zack.animTimer = 0;
    zack.burstTimer = burstDur;
    const target = findNearestEnemy(zack.x, zack.y, 265) || findNearestEnemy();
    const baseAng = target ? Math.atan2(target.y - zack.y, target.x - zack.x) : (zack.dir >= 0 ? 0 : Math.PI);
    if (target) zack.dir = target.x >= zack.x ? 1 : -1;
    return { target, baseAng };
  }

  function spawnRiftTear(x, y, ang, scale, dur, flipOverride) {
    // Anchored dimensional rift crack: tears open right on the cut point without sliding across the floor.
    const pt = clampVfxPos(x, y, 32, 18, 10, 0);
    const opts = {
      rot: ang,
      vx: Math.cos(ang) * 44,
      vy: Math.sin(ang) * 28,
      drag: 0.82,
      trailCount: 0,
      allowOnHero: true
    };
    if (typeof flipOverride === 'boolean') opts.flipY = flipOverride;
    spawnVfx('vesperSlash', pt.x, pt.y, scale, dur, opts);
  }

  function spawnCrownLaser(x, y, scale, dur) {
    const pt = clampVfxPos(x, y, 36, 18, 10);
    // Keep floating silver crown steady (no popIn bounce) while crimson beam fires into the floor seal.
    spawnVfx('vesperPillar', pt.x, pt.y + 18, scale, dur, { anchor: 'bottom' });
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
    vesper_rift_reap(stats) {
      // Vesper S1: Dimensional X-Rip — 2 crisscrossing rift-scythe tears ripping open directly on the target!
      const { target, baseAng } = prepareVesperCast(0.44);
      const rawX = target ? target.x : (zack.x + Math.cos(baseAng) * 116);
      const rawY = target ? target.y : (zack.y + Math.sin(baseAng) * 56);
      const cutPt = clampVfxPos(rawX, rawY, 34, 18, 10);
      playSfx('kunai');
      screenShake = Math.max(screenShake, 11);
      spawnRiftTear(cutPt.x, cutPt.y - 24, baseAng - 0.34, 1.26, 0.50);
      scheduleAction(0.11, () => {
        playSfx('kunai');
        spawnRiftTear(cutPt.x, cutPt.y - 26, baseAng + 0.34, 1.34, 0.50, Math.cos(baseAng) >= 0);
      });
      scheduleAction(0.13, () => {
        enemies.slice().forEach(e => {
          if (Math.hypot(e.x - cutPt.x, (e.y - cutPt.y) * 1.2) < 190 || Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.2) < 255) {
            dealDamage(e, stats.atk * 3.85, Math.cos(baseAng) * 195, Math.sin(baseAng) * 100, true);
          }
        });
      });
      spawnPopup(zack.x, zack.y - 78, 'RIFT SCYTHE CLEAVE!', '#fb7185', 17);
    },

    vesper_mask_march(stats) {
      // Vesper S2: Sovereign Crown Verdict — 3 cleanly spaced floating-crown lasers (zero stacked crowns).
      const { baseAng } = prepareVesperCast(0.54);
      playSfx('meteor');
      const locked = pickSpacedTargets(3, 275, 112, null, 0);
      const px = -Math.sin(baseAng), py = Math.cos(baseAng) * 0.72;
      const fallbackTri = [
        { d: 120, s: -58 },
        { d: 120, s: 58 },
        { d: 215, s: 0 }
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
          const pt = spawnCrownLaser(rawPt.x, rawPt.y, 1.26, 0.76);
          playSfx('thunder');
          scheduleAction(0.22, () => {
            screenShake = Math.max(screenShake, 13);
            enemies.slice().forEach(e => {
              if (Math.hypot(e.x - pt.x, (e.y - pt.y) * 1.25) < 145) {
                dealDamage(e, stats.atk * 4.45, Math.cos(baseAng) * 135, -40, true);
              }
            });
          });
        });
      });
      spawnPopup(zack.x, zack.y - 82, 'FRACTURED MASK WAVE!', '#fb7185', 18);
    },

    vesper_crown_edict(stats) {
      // Vesper S3: Abyssal Guillotine — Chained halo pull + hovering abyssal crown -> Clean solo crown plunge.
      prepareVesperCast(0.60);
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 46, 22, 12);
      zack.dir = tgt.x >= zack.x ? 1 : -1;
      playSfx('burst');
      screenShake = Math.max(screenShake, 14);
      spawnVfx('vesperAura', tgt.x, tgt.y + 6, 1.48, 0.74, { grounded: true, squishY: 0.48 });
      spawnVfx('vesperNova', tgt.x, tgt.y - 24, 1.36, 0.26, { fixedFrame: 0 });
      enemies.forEach(e => {
        const d = Math.hypot(e.x - tgt.x, (e.y - tgt.y) * 1.25);
        if (!e.isBoss && !e.isTitanCore && !e.isTitanHand && isEnemyInCombatZone(e) && d < 215 && d > 18) {
          e.vx += ((tgt.x - e.x) / d) * 225;
          e.vy += ((tgt.y - e.y) / d) * 150;
        }
      });
      scheduleAction(0.24, () => {
        triggerHitstop(0.055);
        screenShake = Math.max(screenShake, 19);
        playSfx('meteor');
        spawnVfx('vesperNova', tgt.x, tgt.y - 22, 1.66, 0.86);
        enemies.slice().forEach(e => {
          if (Math.hypot(e.x - tgt.x, (e.y - tgt.y) * 1.2) < 235) {
            dealDamage(e, stats.atk * 5.65, 0, -45, true);
          }
        });
      });
      spawnPopup(tgt.x, tgt.y - 90, 'SOVEREIGN CROWN EDICT!', '#fb7185', 19);
    },

    vesper_crown_ward(stats) {
      // Vesper S4: Spiked Crown Ward — 55% Shield + Overdrive + Lifesteal + CDR + twin flanking rift tears.
      prepareVesperCast(0.54);
      playSfx('shield');
      zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * 0.55));
      zack.shieldTimer = Math.max(zack.shieldTimer, 7.5);
      zack.shieldKind = 'vesper';
      zack.lifestealTimer = Math.max(zack.lifestealTimer || 0, 5.5);
      state.overdriveTimer = Math.max(state.overdriveTimer || 0, 5.5);
      (getActiveHero().skills || []).forEach(s => { if (s.id !== 'vesper_crown_ward') s.timer = Math.max(0, (s.timer || 0) - 1.2); });
      spawnVfx('vesperAura', zack.x, zack.y + 4, 1.46, 0.72, { grounded: true, squishY: 0.48, followZack: true });
      spawnRiftTear(zack.x - 108, zack.y - 24, Math.PI, 1.22, 0.48);
      spawnRiftTear(zack.x + 108, zack.y - 24, 0, 1.22, 0.48);
      enemies.slice().forEach(e => {
        const d = Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.25);
        if (d < 215) {
          const ang = Math.atan2(e.y - zack.y, e.x - zack.x);
          dealDamage(e, stats.atk * 2.4, Math.cos(ang) * 250, Math.sin(ang) * 150, true);
        }
      });
      spawnPopup(zack.x, zack.y - 84, `CROWN WARD +${fmtNum(zack.shieldHp)}`, '#fb7185', 18);
    },

    vesper_crown_singularity(stats) {
      // Vesper S5: Shattered Crown Judgment — 3-cut Judgment Rift -> Centerpiece Crown Shatter -> 3 spaced outer beams.
      prepareVesperCast(0.86);
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 48, 22, 12);
      zack.dir = tgt.x >= zack.x ? 1 : -1;
      playResonanceSfx(3, false);
      screenShake = Math.max(screenShake, 16);
      spawnVfx('vesperAura', tgt.x, tgt.y + 6, 1.60, 0.84, { grounded: true, squishY: 0.48 });
      [
        { dx: -44, dy: -28, rot: -0.45, delay: 0.00, scale: 1.18 },
        { dx: 44, dy: -20, rot: Math.PI + 0.45, delay: 0.07, scale: 1.18 },
        { dx: 0, dy: -26, rot: 0.12, delay: 0.14, scale: 1.28 }
      ].forEach((cut) => {
        scheduleAction(cut.delay, () => {
          playSfx('kunai');
          spawnRiftTear(tgt.x + cut.dx, tgt.y + cut.dy, cut.rot, cut.scale, 0.46);
        });
      });
      scheduleAction(0.24, () => {
        triggerHitstop(0.072, true);
        screenShake = Math.max(screenShake, 22);
        playSfx('meteor');
        spawnVfx('vesperNova', tgt.x, tgt.y - 24, 1.74, 0.90);
        spawnRelicSparks(tgt.x, tgt.y - 12, '#fda4af', 22, { rise: true });
        getEnemiesInRange(280).slice(0, 5).forEach((e, i) => {
          scheduleAction(i * 0.045, () => {
            dealDamage(e, stats.atk * 6.8, 0, -55, true);
          });
        });
        const outerBeams = pickSpacedTargets(3, 285, 118, tgt, 116);
        outerBeams.forEach((p, i) => {
          scheduleAction(0.14 + i * 0.08, () => {
            spawnCrownLaser(p.x, p.y, p.enemy && p.enemy.isBoss ? 1.28 : 1.18, 0.74);
          });
        });
      });
      spawnPopup(zack.x, zack.y - 94, 'SHATTERED CROWN ABYSS!', '#fb7185', 22);
    }
  },
  {
    vesper_crown_singularity(hero, stats) {
      // VESPER (UR+) TAG-IN: SHATTERED CROWN SINGULARITY!
      zack.burstTimer = 0.94;
      zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * 0.42));
      zack.shieldTimer = Math.max(zack.shieldTimer, 6.5);
      zack.shieldKind = 'vesper';
      zack.lifestealTimer = Math.max(zack.lifestealTimer || 0, 5.5);
      const rec = typeof ensureHeroRecord === 'function' ? ensureHeroRecord('vesper') : state.heroProg[15];
      if (rec && rec.stars >= 4) {
        state.overdriveTimer = Math.max(state.overdriveTimer || 0, 7.0);
      }
      const rawT = findDensestTarget(205);
      const tgt = clampVfxPos(rawT.x, rawT.y, 48, 22, 12);
      screenShake = Math.max(screenShake, 20);
      playResonanceSfx(3, false);
      spawnVfx('vesperAura', zack.x, zack.y + 4, 1.60, 0.78, { grounded: true, squishY: 0.48, followZack: true });
      spawnRiftTear(tgt.x - 32, tgt.y - 24, -0.38, 1.24, 0.46);
      spawnRiftTear(tgt.x + 32, tgt.y - 24, Math.PI + 0.38, 1.24, 0.46);
      spawnPopup(zack.x, zack.y - 96, hero.entryTitle || 'SHATTERED CROWN SINGULARITY!', hero.entryColor || '#fb7185', 22);
      scheduleAction(0.14, () => {
        triggerHitstop(0.068, true);
        screenShake = Math.max(screenShake, 22);
        playSfx('meteor');
        spawnVfx('vesperNova', tgt.x, tgt.y - 24, 1.76, 0.90);
        spawnRelicSparks(tgt.x, tgt.y - 10, '#fda4af', 24, { rise: true });
        enemies.slice().forEach(e => {
          const ang = Math.atan2(e.y - tgt.y, e.x - tgt.x);
          dealDamage(e, stats.atk * 7.8, Math.cos(ang) * 280, Math.sin(ang) * 165, true);
        });
        const outerBeams = pickSpacedTargets(3, 290, 118, tgt, 116);
        outerBeams.forEach((p, i) => {
          scheduleAction(0.14 + i * 0.08, () => {
            spawnCrownLaser(p.x, p.y, p.enemy && p.enemy.isBoss ? 1.30 : 1.18, 0.74);
          });
        });
      });
    }
  });
})();
