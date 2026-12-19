// Kross (UR) skill kit and tag-entry burst — Dual-Pistol Tracer Volleys, Deadeye Hit-Markers & Orbital Tri-Lasers.
'use strict';

(function registerKrossURKit() {
  function prepareKrossCast(burstDur) {
    zack.state = 'burst';
    zack.frame = 0;
    zack.animTimer = 0;
    zack.burstTimer = burstDur;
    const target = findNearestEnemy(zack.x, zack.y, 265) || findNearestEnemy();
    const baseAng = target ? Math.atan2(target.y - zack.y, target.x - zack.x) : (zack.dir >= 0 ? 0 : Math.PI);
    if (target) zack.dir = target.x >= zack.x ? 1 : -1;
    return { target, baseAng };
  }

  function fireBulletStreak(ang, scale, yOff, speed, dur) {
    // Pure flying crimson tracer volley (F1 only) streaking straight out of Kross's dual pistols.
    const sx = zack.x + Math.cos(ang) * 52;
    const sy = zack.y + yOff + Math.sin(ang) * 16;
    spawnVfx('krossSlash', sx, sy, scale, dur, {
      fixedFrame: 1,
      rot: ang,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed * 0.64,
      drag: 1,
      trailCount: 0,
      allowOnHero: true
    });
  }

  function spawnDeadeyeImpact(x, y, ang, scale) {
    // Crisp stationary >>*<< tactical hit-marker snapping directly onto the struck target (F2 only).
    const pt = clampVfxPos(x, y, 26, 16, 10, 0);
    spawnVfx('krossSlash', pt.x, pt.y - 26, scale, 0.19, {
      fixedFrame: 2,
      rot: ang,
      vx: 0,
      vy: 0,
      drag: 1,
      trailCount: 0,
      allowOnHero: true
    });
  }

  function spawnOrbitalTriLaser(x, y, scale, dur) {
    const pt = clampVfxPos(x, y, 36, 18, 10);
    // Keep ground crosshair & converging orbital lasers rock-steady (no popIn bounce).
    spawnVfx('krossPillar', pt.x, pt.y + 18, scale, dur, { anchor: 'bottom' });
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
    kross_crossfire(stats) {
      // Kross S1: Crossfire Volley — 4-round alternating dual-pistol tracer streaks + >>*<< impact snaps on hit!
      const { baseAng } = prepareKrossCast(0.44);
      playSfx('kunai');
      screenShake = Math.max(screenShake, 9);
      [
        { off: -0.09, yOff: -48, delay: 0.00, scale: 0.98, spd: 820 },
        { off: 0.09, yOff: -38, delay: 0.055, scale: 0.98, spd: 820 },
        { off: -0.04, yOff: -46, delay: 0.11, scale: 1.04, spd: 860 },
        { off: 0.04, yOff: -40, delay: 0.165, scale: 1.12, spd: 900 }
      ].forEach((shot) => {
        scheduleAction(shot.delay, () => {
          if (shot.delay > 0) playSfx('kunai');
          fireBulletStreak(baseAng + shot.off, shot.scale, shot.yOff, shot.spd, 0.24);
        });
      });
      scheduleAction(0.11, () => {
        let hitMarks = 0;
        enemies.slice().forEach(e => {
          if (Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.2) < 268) {
            dealDamage(e, stats.atk * 3.15, Math.cos(baseAng) * 185, Math.sin(baseAng) * 95, true);
            if (hitMarks < 3) {
              spawnDeadeyeImpact(e.x, e.y, baseAng, 0.96);
              hitMarks++;
            }
          }
        });
      });
      spawnPopup(zack.x, zack.y - 78, 'CROSSFIRE VOLLEY!', '#ff5277', 17);
    },

    kross_deadeye_barrage(stats) {
      // Kross S2: Deadeye Barrage — Suppressing pistol bursts + 3 spaced orbital tri-laser strikes.
      const { baseAng } = prepareKrossCast(0.54);
      playSfx('meteor');
      fireBulletStreak(baseAng - 0.12, 0.96, -46, 800, 0.22);
      scheduleAction(0.06, () => {
        fireBulletStreak(baseAng + 0.12, 0.96, -38, 800, 0.22);
      });
      const locked = pickSpacedTargets(3, 275, 114, null, 0);
      const px = -Math.sin(baseAng), py = Math.cos(baseAng) * 0.72;
      const triFallback = [
        { d: 120, s: -58 },
        { d: 120, s: 58 },
        { d: 214, s: 0 }
      ];
      while (locked.length < 3) {
        const fb = triFallback[locked.length];
        locked.push({
          x: zack.x + Math.cos(baseAng) * fb.d + px * fb.s,
          y: zack.y + Math.sin(baseAng) * fb.d * 0.76 + py * fb.s
        });
      }
      locked.forEach((rawPt, idx) => {
        scheduleAction(idx * 0.11, () => {
          const pt = spawnOrbitalTriLaser(rawPt.x, rawPt.y, 1.24, 0.78);
          playSfx('thunder');
          scheduleAction(0.24, () => {
            screenShake = Math.max(screenShake, 12);
            enemies.slice().forEach(e => {
              if (Math.hypot(e.x - pt.x, (e.y - pt.y) * 1.25) < 145) {
                dealDamage(e, stats.atk * 3.65, Math.cos(baseAng) * 135, -40, true);
              }
            });
          });
        });
      });
      spawnPopup(zack.x, zack.y - 82, 'DEADEYE BARRAGE!', '#ff5277', 18);
    },

    kross_orbital_tri(stats) {
      // Kross S3: Tri-Laser Strike — Radar lock + twin flanking orbital tri-lasers -> Seamless octagon laser-web blast.
      prepareKrossCast(0.60);
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 48, 22, 12);
      zack.dir = tgt.x >= zack.x ? 1 : -1;
      playSfx('burst');
      screenShake = Math.max(screenShake, 14);
      spawnVfx('krossAura', tgt.x, tgt.y + 6, 1.50, 0.76, { grounded: true, squishY: 0.48 });
      spawnOrbitalTriLaser(tgt.x - 118, tgt.y - 14, 1.18, 0.76);
      scheduleAction(0.06, () => {
        spawnOrbitalTriLaser(tgt.x + 118, tgt.y + 14, 1.18, 0.76);
      });
      scheduleAction(0.18, () => {
        triggerHitstop(0.052);
        screenShake = Math.max(screenShake, 19);
        playSfx('meteor');
        spawnVfx('krossNova', tgt.x, tgt.y - 22, 1.66, 0.86);
        enemies.slice().forEach(e => {
          if (Math.hypot(e.x - tgt.x, (e.y - tgt.y) * 1.2) < 230) {
            dealDamage(e, stats.atk * 4.85, 0, -45, true);
          }
        });
      });
      spawnPopup(tgt.x, tgt.y - 90, 'TRI-LASER STRIKE!', '#ff5277', 19);
    },

    kross_radar_ward(stats) {
      // Kross S4: Deadeye Radar Ward — 52% Shield + Overdrive + Lifesteal + CDR + 4-way Gun-Kata bullet clear.
      prepareKrossCast(0.54);
      playSfx('shield');
      zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * 0.52));
      zack.shieldTimer = Math.max(zack.shieldTimer, 7.0);
      zack.shieldKind = 'kross';
      zack.lifestealTimer = Math.max(zack.lifestealTimer || 0, 5.0);
      state.overdriveTimer = Math.max(state.overdriveTimer || 0, 5.0);
      (getActiveHero().skills || []).forEach(s => { if (s.id !== 'kross_radar_ward') s.timer = Math.max(0, (s.timer || 0) - 1.0); });
      spawnVfx('krossAura', zack.x, zack.y + 4, 1.48, 0.72, { grounded: true, squishY: 0.48, followZack: true });
      [0, Math.PI, -0.34, Math.PI + 0.34].forEach((ang, idx) => {
        scheduleAction(idx < 2 ? 0 : 0.07, () => {
          fireBulletStreak(ang, 0.98, -42, 760, 0.24);
        });
      });
      let hitMarks = 0;
      enemies.slice().forEach(e => {
        const d = Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.25);
        if (d < 215) {
          const ang = Math.atan2(e.y - zack.y, e.x - zack.x);
          dealDamage(e, stats.atk * 2.0, Math.cos(ang) * 245, Math.sin(ang) * 145, true);
          if (hitMarks < 3) {
            spawnDeadeyeImpact(e.x, e.y, ang, 0.94);
            hitMarks++;
          }
        }
      });
      spawnPopup(zack.x, zack.y - 84, `RADAR WARD +${fmtNum(zack.shieldHp)}`, '#ff5277', 17);
    },

    kross_killzone(stats) {
      // Kross S5: Crimson Killzone — 5-round tracer barrage + impact snaps -> Octagonal Laser-Web -> 3 spaced orbital strikes.
      prepareKrossCast(0.86);
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 48, 22, 12);
      zack.dir = tgt.x >= zack.x ? 1 : -1;
      const aimAng = Math.atan2(tgt.y - zack.y, tgt.x - zack.x);
      playResonanceSfx(3, false);
      screenShake = Math.max(screenShake, 16);
      spawnVfx('krossAura', tgt.x, tgt.y + 6, 1.62, 0.84, { grounded: true, squishY: 0.48 });
      [-0.20, 0.20, -0.09, 0.09, 0].forEach((off, idx) => {
        scheduleAction(idx * 0.04, () => {
          playSfx('kunai');
          fireBulletStreak(aimAng + off, idx === 4 ? 1.12 : 0.98, idx % 2 === 0 ? -48 : -38, 860, 0.24);
        });
      });
      scheduleAction(0.14, () => {
        getEnemiesInRange(260).slice(0, 3).forEach(e => {
          spawnDeadeyeImpact(e.x, e.y, aimAng, 1.02);
        });
      });
      scheduleAction(0.22, () => {
        triggerHitstop(0.068, true);
        screenShake = Math.max(screenShake, 22);
        playSfx('meteor');
        spawnVfx('krossNova', tgt.x, tgt.y - 24, 1.74, 0.90);
        spawnRelicSparks(tgt.x, tgt.y - 12, '#ff85a1', 22, { rise: true });
        getEnemiesInRange(280).slice(0, 5).forEach((e, i) => {
          scheduleAction(i * 0.045, () => {
            dealDamage(e, stats.atk * 6.0, 0, -55, true);
          });
        });
        const outerBeams = pickSpacedTargets(3, 285, 118, tgt, 116);
        outerBeams.forEach((p, i) => {
          scheduleAction(0.14 + i * 0.08, () => {
            spawnOrbitalTriLaser(p.x, p.y, p.enemy && p.enemy.isBoss ? 1.30 : 1.20, 0.78);
          });
        });
      });
      spawnPopup(zack.x, zack.y - 94, 'CRIMSON KILLZONE!', '#ff5277', 22);
    }
  },
  {
    kross_killzone(hero, stats) {
      // KROSS (UR) TAG-IN: CRIMSON KILLZONE!
      zack.burstTimer = 0.94;
      zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * 0.36));
      zack.shieldTimer = Math.max(zack.shieldTimer, 6.0);
      zack.shieldKind = 'kross';
      zack.lifestealTimer = Math.max(zack.lifestealTimer || 0, 5.0);
      const rec = typeof ensureHeroRecord === 'function' ? ensureHeroRecord('kross') : state.heroProg[16];
      if (rec && rec.stars >= 4) {
        state.overdriveTimer = Math.max(state.overdriveTimer || 0, 6.5);
      }
      const rawT = findDensestTarget(205);
      const tgt = clampVfxPos(rawT.x, rawT.y, 48, 22, 12);
      const aimAng = Math.atan2(tgt.y - zack.y, tgt.x - zack.x);
      screenShake = Math.max(screenShake, 20);
      playResonanceSfx(3, false);
      spawnVfx('krossAura', zack.x, zack.y + 4, 1.60, 0.78, { grounded: true, squishY: 0.48, followZack: true });
      [-0.14, 0, 0.14].forEach((off, idx) => {
        scheduleAction(idx * 0.035, () => {
          fireBulletStreak(aimAng + off, off === 0 ? 1.12 : 0.98, idx === 1 ? -46 : -38, 860, 0.24);
        });
      });
      spawnPopup(zack.x, zack.y - 96, hero.entryTitle || 'CRIMSON KILLZONE!', hero.entryColor || '#ff5277', 22);
      scheduleAction(0.12, () => {
        triggerHitstop(0.065, true);
        screenShake = Math.max(screenShake, 22);
        playSfx('meteor');
        spawnVfx('krossNova', tgt.x, tgt.y - 24, 1.76, 0.90);
        spawnRelicSparks(tgt.x, tgt.y - 10, '#ff85a1', 24, { rise: true });
        enemies.slice().forEach(e => {
          const ang = Math.atan2(e.y - tgt.y, e.x - tgt.x);
          dealDamage(e, stats.atk * 6.9, Math.cos(ang) * 280, Math.sin(ang) * 165, true);
        });
        const outerBeams = pickSpacedTargets(3, 290, 118, tgt, 116);
        outerBeams.forEach((p, i) => {
          scheduleAction(0.14 + i * 0.08, () => {
            spawnOrbitalTriLaser(p.x, p.y, p.enemy && p.enemy.isBoss ? 1.30 : 1.20, 0.78);
          });
        });
      });
    }
  });
})();
