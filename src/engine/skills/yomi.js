// Yomi (UR) skill kit and tag-entry burst — Spinning Frost-Moon Wheels, Sky-Halo Scythe Impales & Full Moon Eclipse.
'use strict';

(function registerYomiURKit() {
  function prepareYomiCast(burstDur) {
    const target = findNearestEnemy(zack.x, zack.y, 265) || findNearestEnemy();
    const baseAng = target ? Math.atan2(target.y - zack.y, target.x - zack.x) : (zack.dir >= 0 ? 0 : Math.PI);
    if (target) zack.dir = target.x >= zack.x ? 1 : -1;
    zack.state = 'burst';
    zack.frame = 0;
    zack.animTimer = 0;
    zack.burstTimer = burstDur;
    return { target, baseAng };
  }

  function spawnMoonWheel(x, y, ang, scale, speed, rotSpd, dur) {
    // Gliding twin yin-yang frost crescent wheel (zero trail smudge so crescent blades stay razor-sharp).
    spawnVfx('yomiSlash', x, y, scale, dur, {
      rot: ang,
      rotSpeed: rotSpd,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed * 0.68,
      drag: 0.95,
      trailCount: 0,
      allowOnHero: true
    });
  }

  function spawnSkyHaloScythe(x, y, scale, dur) {
    const pt = clampVfxPos(x, y, 36, 18, 10);
    // Keep floating sky halo & dropping ice scythe rock-steady (no popIn bounce).
    spawnVfx('yomiVortex', pt.x, pt.y + 18, scale, dur, { anchor: 'bottom' });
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
    yomi_iaido(stats) {
      // Yomi S1: Frost-Moon Wheel — 2 counter-spinning yin-yang frost crescent wheels gliding across enemies.
      const { baseAng } = prepareYomiCast(0.44);
      playSfx('kunai');
      screenShake = Math.max(screenShake, 9);
      spawnMoonWheel(zack.x + Math.cos(baseAng) * 64, zack.y - 24 + Math.sin(baseAng) * 28, baseAng, 1.30, 340, 3.2, 0.54);
      scheduleAction(0.14, () => {
        playSfx('kunai');
        spawnMoonWheel(zack.x + Math.cos(baseAng) * 74, zack.y - 26 + Math.sin(baseAng) * 32, baseAng + 0.14, 1.18, 370, -3.2, 0.52);
      });
      scheduleAction(0.11, () => {
        enemies.slice().forEach(e => {
          const dx = e.x - zack.x, dy = e.y - zack.y;
          if (Math.hypot(dx, dy) < 265) {
            const a = Math.atan2(dy, dx);
            let diff = Math.abs(a - baseAng);
            if (diff > Math.PI) diff = Math.PI * 2 - diff;
            if (diff < 0.66) {
              dealDamage(e, stats.atk * 3.05, Math.cos(a) * 220, Math.sin(a) * 130, true);
            }
          }
        });
      });
      spawnPopup(zack.x, zack.y - 74, 'INK IAIDO!', '#8ad8ff', 16);
    },

    yomi_lotus(stats) {
      // Yomi S2: Celestial Scythe Impale — 3 cleanly spaced sky-halo ice scythe drops (zero overlapping seals).
      const { baseAng } = prepareYomiCast(0.54);
      playSfx('smoke');
      const pts = pickSpacedTargets(3, 270, 114, null, 0);
      const px = -Math.sin(baseAng), py = Math.cos(baseAng) * 0.72;
      const triFallback = [
        { d: 120, s: -58 },
        { d: 120, s: 58 },
        { d: 214, s: 0 }
      ];
      while (pts.length < 3) {
        const fb = triFallback[pts.length];
        pts.push({
          x: zack.x + Math.cos(baseAng) * fb.d + px * fb.s,
          y: zack.y + Math.sin(baseAng) * fb.d * 0.76 + py * fb.s
        });
      }
      pts.forEach((rawPt, idx) => {
        scheduleAction(idx * 0.12, () => {
          const pt = spawnSkyHaloScythe(rawPt.x, rawPt.y, 1.26, 0.78);
          enemies.forEach(e => {
            const d = Math.hypot(e.x - pt.x, (e.y - pt.y) * 1.3);
            if (!e.isBoss && !e.isTitanCore && !e.isTitanHand && isEnemyInCombatZone(e) && d < 150 && d > 14) {
              e.vx += ((pt.x - e.x) / d) * 185;
              e.vy += ((pt.y - e.y) / d) * 125;
            }
          });
          scheduleAction(0.24, () => {
            screenShake = Math.max(screenShake, 12);
            playSfx('thunder');
            enemies.slice().forEach(e => {
              if (Math.hypot(e.x - pt.x, (e.y - pt.y) * 1.25) < 145) {
                dealDamage(e, stats.atk * 3.55, Math.cos(baseAng) * 115, -38, true);
              }
            });
          });
        });
      });
      spawnPopup(zack.x, zack.y - 78, 'JADE LOTUS!', '#8ad8ff', 16);
    },

    yomi_dragon(stats) {
      // Yomi S3: Full Moon Crossed-Scythe Judgment — Hovering full ice moon -> Twin crossed scythes shatter.
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 46, 22, 12);
      zack.dir = tgt.x >= zack.x ? 1 : -1;
      zack.state = 'burst';
      zack.frame = 0;
      zack.animTimer = 0;
      zack.burstTimer = 0.64;
      playSfx('meteor');
      screenShake = Math.max(screenShake, 14);
      spawnVfx('yomiShroud', tgt.x, tgt.y + 6, 1.48, 0.74, { grounded: true, squishY: 0.48 });
      spawnVfx('yomiDragon', tgt.x, tgt.y - 24, 1.38, 0.26, { fixedFrame: 0 });
      scheduleAction(0.24, () => {
        triggerHitstop(0.055);
        screenShake = Math.max(screenShake, 19);
        playSfx('thunder');
        spawnVfx('yomiDragon', tgt.x, tgt.y - 22, 1.68, 0.88);
        enemies.slice().forEach(e => {
          const d = Math.hypot(e.x - tgt.x, (e.y - tgt.y) * 1.2);
          if (d < 230) {
            const ang = Math.atan2(e.y - tgt.y, e.x - tgt.x);
            dealDamage(e, stats.atk * 5.05, Math.cos(ang) * 280, Math.sin(ang) * 170, true);
          }
        });
      });
      spawnPopup(tgt.x, tgt.y - 92, 'INK SPIRIT DRAGON!', '#8ad8ff', 18);
    },

    yomi_shroud(stats) {
      // Yomi S4: Celestial Moon Halo — 55% Max HP Shield + dual counter-spinning frost wheels on both flanks.
      zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * 0.55));
      zack.shieldTimer = Math.max(zack.shieldTimer, 7.0);
      zack.shieldKind = 'yomi';
      zack.aegisCastTimer = 0;
      spawnVfx('yomiShroud', zack.x, zack.y + 4, 1.46, 0.68, { grounded: true, squishY: 0.48, followZack: true });
      spawnMoonWheel(zack.x - 98, zack.y - 24, Math.PI, 1.18, 120, -4.0, 0.52);
      spawnMoonWheel(zack.x + 98, zack.y - 24, 0, 1.18, 120, 4.0, 0.52);
      playSfx('shield');
      screenShake = Math.max(screenShake, 10);
      spawnPopup(zack.x, zack.y - 78, `ONI SHROUD +${fmtNum(zack.shieldHp)}`, '#8ad8ff', 16);
      enemies.slice().forEach(e => {
        const d = Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.25);
        if (d < 215) {
          const ang = Math.atan2(e.y - zack.y, e.x - zack.x);
          dealDamage(e, stats.atk * 2.05, Math.cos(ang) * 255, Math.sin(ang) * 155, true);
        }
      });
    },

    yomi_eclipse(stats) {
      // Yomi S5: Yomi Lunar Eclipse — Twin wide sky-halo scythe impales -> Full Moon Crossed-Scythe Eclipse + outer wheels.
      zack.state = 'burst';
      zack.frame = 0;
      zack.animTimer = 0;
      zack.burstTimer = 0.86;
      state.overdriveTimer = Math.max(state.overdriveTimer, 6.5);
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 48, 22, 12);
      zack.dir = tgt.x >= zack.x ? 1 : -1;
      playSfx('burst');
      screenShake = Math.max(screenShake, 16);
      spawnVfx('yomiShroud', tgt.x, tgt.y + 6, 1.60, 0.84, { grounded: true, squishY: 0.48 });
      spawnSkyHaloScythe(tgt.x - 128, tgt.y - 12, 1.22, 0.78);
      scheduleAction(0.07, () => {
        spawnSkyHaloScythe(tgt.x + 128, tgt.y + 14, 1.22, 0.78);
      });
      scheduleAction(0.22, () => {
        triggerHitstop(0.072, true);
        screenShake = Math.max(screenShake, 22);
        playSfx('meteor');
        spawnVfx('yomiDragon', tgt.x, tgt.y - 24, 1.76, 0.92);
        spawnRelicSparks(tgt.x, tgt.y - 12, '#8ad8ff', 22, { rise: true });
        getEnemiesInRange(280).slice(0, 4).forEach((e, i) => {
          scheduleAction(i * 0.05, () => {
            dealDamage(e, stats.atk * 5.8, 0, -45, true);
          });
        });
        scheduleAction(0.08, () => {
          enemies.slice().forEach(e => {
            const ang = Math.atan2(e.y - zack.y, e.x - zack.x);
            dealDamage(e, stats.atk * 3.1, Math.cos(ang) * 220, Math.sin(ang) * 130, true);
          });
        });
        const outerWheels = pickSpacedTargets(2, 280, 122, tgt, 116);
        outerWheels.forEach((p, i) => {
          scheduleAction(0.14 + i * 0.08, () => {
            const ep = clampVfxPos(p.x, p.y, 34, 18, 10);
            spawnMoonWheel(ep.x, ep.y - 22, i === 0 ? 0 : Math.PI, 1.18, 80, i === 0 ? 4.2 : -4.2, 0.54);
          });
        });
      });
      spawnPopup(zack.x, zack.y - 88, 'YOMI INK ECLIPSE!', '#8ad8ff', 21);
    }
  },
  {
    yomi_ink_eclipse(hero, stats) {
      // YOMI (UR) TAG-IN: CELESTIAL LUNAR ECLIPSE!
      zack.burstTimer = 0.92;
      zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * 0.35));
      zack.shieldTimer = Math.max(zack.shieldTimer, 5.5);
      zack.shieldKind = 'yomi';
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 48, 22, 12);
      spawnVfx('yomiShroud', zack.x, zack.y + 4, 1.60, 0.78, { grounded: true, squishY: 0.48, followZack: true });
      triggerHitstop(0.068, true);
      screenShake = Math.max(screenShake, 22);
      playSfx('burst');
      spawnVfx('yomiDragon', tgt.x, tgt.y - 24, 1.76, 0.92);
      spawnRelicSparks(tgt.x, tgt.y - 12, '#8ad8ff', 22, { rise: true });
      spawnPopup(zack.x, zack.y - 98, 'YOMI INK ECLIPSE!', '#8ad8ff', 22);
      const outerDrops = pickSpacedTargets(3, 290, 118, tgt, 116);
      outerDrops.forEach((p, i) => {
        scheduleAction(0.14 + i * 0.08, () => {
          spawnSkyHaloScythe(p.x, p.y, p.enemy && p.enemy.isBoss ? 1.30 : 1.18, 0.78);
        });
      });
      scheduleAction(0.24, () => {
        screenShake = Math.max(screenShake, 22);
        playSfx('meteor');
        enemies.slice().forEach(e => {
          const ang = Math.atan2(e.y - zack.y, e.x - zack.x);
          dealDamage(e, stats.atk * 7.0, Math.cos(ang) * 310, Math.sin(ang) * 185, true);
        });
      });
    }
  });
})();
