// Tamamo (UR) skill kit and tag-entry burst — Kinetic Railgun Shockwaves, Quantum Cube Mines & Cube Vortex.
'use strict';

(function registerTamamoURKit() {
  function prepareTamamoCast(burstDur) {
    const target = findNearestEnemy(zack.x, zack.y, 265) || findNearestEnemy();
    const baseAng = target ? Math.atan2(target.y - zack.y, target.x - zack.x) : (zack.dir >= 0 ? 0 : Math.PI);
    if (target) zack.dir = target.x >= zack.x ? 1 : -1;
    zack.state = 'burst';
    zack.frame = 0;
    zack.animTimer = 0;
    zack.burstTimer = burstDur;
    return { target, baseAng };
  }

  function fireRailgunShock(x, y, ang, scale, speed, dur) {
    // Crisp concentric electromagnetic shockwave blast (no trail ghosting).
    spawnVfx('tamamoArrow', x, y, scale, dur, {
      rot: ang,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed * 0.68,
      drag: 0.90,
      trailCount: 0,
      allowOnHero: true
    });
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
    tamamo_shot(stats) {
      // Tamamo S1: Kinetic Railgun Burst — 2-beat electromagnetic shockwave blasts punching forward.
      const { baseAng } = prepareTamamoCast(0.46);
      playSfx('kunai');
      screenShake = Math.max(screenShake, 8);
      fireRailgunShock(zack.x + Math.cos(baseAng) * 76, zack.y - 24 + Math.sin(baseAng) * 34, baseAng, 1.22, 260, 0.42);
      scheduleAction(0.12, () => {
        playSfx('kunai');
        fireRailgunShock(zack.x + Math.cos(baseAng) * 118, zack.y - 24 + Math.sin(baseAng) * 48, baseAng, 1.30, 290, 0.44);
      });
      scheduleAction(0.10, () => {
        enemies.slice().forEach(e => {
          const dx = e.x - zack.x, dy = e.y - zack.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 270) {
            const a = Math.atan2(dy, dx);
            let diff = Math.abs(a - baseAng);
            if (diff > Math.PI) diff = Math.PI * 2 - diff;
            if (diff < 0.58) {
              dealDamage(e, stats.atk * 2.85, Math.cos(a) * 210, Math.sin(a) * 120, true);
            }
          }
        });
      });
      spawnPopup(zack.x, zack.y - 72, 'SPIRIT SHOT!', '#5df2ff', 15);
    },

    tamamo_rain(stats) {
      // Tamamo S2: Tri-Quantum Cube Mines — 3 cleanly spaced atomic cube detonations (zero overlap).
      const { baseAng } = prepareTamamoCast(0.54);
      const pts = pickSpacedTargets(3, 270, 112, null, 0);
      const px = -Math.sin(baseAng), py = Math.cos(baseAng) * 0.72;
      const triFallback = [
        { d: 118, s: -58 },
        { d: 118, s: 58 },
        { d: 210, s: 0 }
      ];
      while (pts.length < 3) {
        const fb = triFallback[pts.length];
        pts.push({
          x: zack.x + Math.cos(baseAng) * fb.d + px * fb.s,
          y: zack.y + Math.sin(baseAng) * fb.d * 0.76 + py * fb.s
        });
      }
      pts.forEach((rawPt, idx) => {
        const pt = clampVfxPos(rawPt.x, rawPt.y, 38, 18, 10);
        scheduleAction(idx * 0.10, () => {
          spawnVfx('tamamoRain', pt.x, pt.y - 18, idx === 2 ? 1.28 : 1.20, 0.68);
          playSfx('thunder');
          scheduleAction(0.22, () => {
            screenShake = Math.max(screenShake, 11);
            enemies.slice().forEach(e => {
              if (Math.hypot(e.x - pt.x, (e.y - pt.y) * 1.25) < 145) {
                dealDamage(e, stats.atk * 2.95, Math.cos(baseAng) * 135, -45, Math.random() < 0.75);
              }
            });
          });
        });
      });
      spawnPopup(zack.x, zack.y - 84, 'SHIDE RAIN!', '#5df2ff', 17);
    },

    tamamo_torii(stats) {
      // Tamamo S3: Quantum Cube Vortex — Electromagnetic field pull + hovering cube core -> Towering solo vortex.
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 46, 22, 12);
      zack.dir = tgt.x >= zack.x ? 1 : -1;
      zack.state = 'burst';
      zack.frame = 0;
      zack.animTimer = 0;
      zack.burstTimer = 0.64;
      playSfx('meteor');
      screenShake = Math.max(screenShake, 14);
      spawnVfx('tamamoFoxfire', tgt.x, tgt.y + 6, 1.50, 0.74, { grounded: true, squishY: 0.46 });
      spawnVfx('tamamoRain', tgt.x, tgt.y - 24, 1.24, 0.22, { fixedFrame: 0 });
      enemies.forEach(e => {
        const d = Math.hypot(e.x - tgt.x, (e.y - tgt.y) * 1.25);
        if (!e.isBoss && !e.isTitanCore && !e.isTitanHand && isEnemyInCombatZone(e) && d < 210 && d > 18) {
          e.vx += ((tgt.x - e.x) / d) * 215;
          e.vy += ((tgt.y - e.y) / d) * 145;
        }
      });
      scheduleAction(0.20, () => {
        triggerHitstop(0.05);
        screenShake = Math.max(screenShake, 18);
        playSfx('thunder');
        spawnVfx('tamamoTorii', tgt.x, tgt.y + 18, 1.66, 0.84, { anchor: 'bottom', popIn: true });
        enemies.slice().forEach(e => {
          const d = Math.hypot(e.x - tgt.x, (e.y - tgt.y) * 1.2);
          if (d < 230) {
            const ang = Math.atan2(e.y - tgt.y, e.x - tgt.x);
            dealDamage(e, stats.atk * 4.75, Math.cos(ang) * 260, Math.sin(ang) * 165, true);
          }
        });
      });
      spawnPopup(tgt.x, tgt.y - 96, 'TORII PILLAR!', '#7ef8ff', 19);
    },

    tamamo_ward(stats) {
      // Tamamo S4: Kinetic Orbital Ward — 55% Max HP Shield + opposing outward railgun shockwaves.
      zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * 0.55));
      zack.shieldTimer = Math.max(zack.shieldTimer, 7.0);
      zack.shieldKind = 'foxfire';
      zack.aegisCastTimer = 0;
      spawnVfx('tamamoFoxfire', zack.x, zack.y + 4, 1.46, 0.64, { grounded: true, squishY: 0.48, followZack: true });
      fireRailgunShock(zack.x - 84, zack.y - 24, Math.PI, 1.18, 220, 0.42);
      fireRailgunShock(zack.x + 84, zack.y - 24, 0, 1.18, 220, 0.42);
      playSfx('shield');
      screenShake = Math.max(screenShake, 9);
      spawnPopup(zack.x, zack.y - 74, `FOXFIRE WARD +${fmtNum(zack.shieldHp)}`, '#5df2ff', 16);
      enemies.slice().forEach(e => {
        const d = Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.3);
        if (d < 225) {
          const ang = Math.atan2(e.y - zack.y, e.x - zack.x);
          dealDamage(e, stats.atk * 1.85, Math.cos(ang) * 240, Math.sin(ang) * 150, true);
        }
      });
    },

    tamamo_ninetail(stats) {
      // Tamamo S5: Sovereign Singularity — Twin inward railgun compression -> Quantum Supernova + 3 spaced outer vortices.
      zack.state = 'burst';
      zack.frame = 0;
      zack.animTimer = 0;
      zack.burstTimer = 0.88;
      state.overdriveTimer = Math.max(state.overdriveTimer, 6.0);
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 48, 22, 12);
      zack.dir = tgt.x >= zack.x ? 1 : -1;
      playSfx('burst');
      screenShake = Math.max(screenShake, 16);
      spawnVfx('tamamoFoxfire', tgt.x, tgt.y + 6, 1.64, 0.82, { grounded: true, squishY: 0.48 });
      fireRailgunShock(tgt.x - 118, tgt.y - 24, 0, 1.20, 140, 0.42);
      fireRailgunShock(tgt.x + 118, tgt.y - 24, Math.PI, 1.20, 140, 0.42);
      spawnPopup(zack.x, zack.y - 98, 'NINE-TAIL SOVEREIGN!', '#5df2ff', 22);
      scheduleAction(0.20, () => {
        triggerHitstop(0.068, true);
        screenShake = Math.max(screenShake, 21);
        playSfx('meteor');
        spawnVfx('tamamoRain', tgt.x, tgt.y - 22, 1.70, 0.88);
        spawnRelicSparks(tgt.x, tgt.y - 12, '#7ef8ff', 22, { rise: true });
        enemies.slice().forEach(e => {
          const ang = Math.atan2(e.y - zack.y, e.x - zack.x);
          dealDamage(e, stats.atk * 6.4, Math.cos(ang) * 300, Math.sin(ang) * 185, true);
        });
        const outerVortices = pickSpacedTargets(3, 285, 118, tgt, 116);
        outerVortices.forEach((p, i) => {
          scheduleAction(0.12 + i * 0.08, () => {
            const ep = clampVfxPos(p.x, p.y, 36, 18, 10);
            spawnVfx('tamamoTorii', ep.x, ep.y + 18, p.enemy && p.enemy.isBoss ? 1.34 : 1.24, 0.72, { anchor: 'bottom', popIn: true });
          });
        });
      });
    }
  },
  {
    nine_tail_barrage(hero, stats) {
      // TAMAMO (UR) TAG-IN: NINE-TAIL SPIRIT BARRAGE!
      zack.burstTimer = 0.94;
      zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * 0.30));
      zack.shieldTimer = Math.max(zack.shieldTimer, 5.0);
      zack.shieldKind = 'foxfire';
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 48, 22, 12);
      spawnVfx('tamamoFoxfire', zack.x, zack.y + 4, 1.64, 0.78, { grounded: true, squishY: 0.48, followZack: true });
      spawnVfx('tamamoTorii', tgt.x, tgt.y + 18, 1.52, 0.80, { anchor: 'bottom', popIn: true });
      screenShake = Math.max(screenShake, 20);
      playSfx('burst');
      spawnPopup(zack.x, zack.y - 98, 'NINE-TAIL SPIRIT BARRAGE!', '#5df2ff', 22);
      scheduleAction(0.14, () => {
        triggerHitstop(0.065, true);
        screenShake = Math.max(screenShake, 22);
        playSfx('meteor');
        spawnVfx('tamamoRain', tgt.x, tgt.y - 22, 1.66, 0.88);
        spawnRelicSparks(tgt.x, tgt.y - 12, '#7ef8ff', 22, { rise: true });
        enemies.slice().forEach(e => {
          const ang = Math.atan2(e.y - zack.y, e.x - zack.x);
          dealDamage(e, stats.atk * 6.8, Math.cos(ang) * 310, Math.sin(ang) * 185, true);
        });
        const outerMines = pickSpacedTargets(3, 290, 116, tgt, 112);
        outerMines.forEach((p, i) => {
          scheduleAction(0.10 + i * 0.075, () => {
            const ep = clampVfxPos(p.x, p.y, 34, 18, 10);
            spawnVfx('tamamoRain', ep.x, ep.y - 18, p.enemy && p.enemy.isBoss ? 1.32 : 1.18, 0.68);
          });
        });
      });
    }
  });
})();
