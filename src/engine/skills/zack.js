// Zack (SSR) skill kit and tag-entry burst — Gothic Barbed-Cross Slash, Graveyard Spires & Requiem Nova.
'use strict';

(function registerZackSSRKit() {
  function prepareZackCast(burstDur) {
    const nearest = findNearestEnemy(zack.x, zack.y, 265) || findNearestEnemy();
    const aimAng = nearest ? Math.atan2(nearest.y - zack.y, nearest.x - zack.x) : (zack.dir >= 0 ? 0 : Math.PI);
    if (nearest) zack.dir = nearest.x >= zack.x ? 1 : -1;
    zack.state = 'burst';
    zack.frame = 0;
    zack.animTimer = 0;
    zack.burstTimer = burstDur;
    return { nearest, aimAng };
  }

  function spawnBarbedSlash(x, y, ang, scale, speed, drag, dur, flipOverride) {
    const opts = {
      rot: ang,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed * 0.66,
      drag: drag,
      trailCount: 0,
      allowOnHero: true
    };
    if (typeof flipOverride === 'boolean') opts.flipY = flipOverride;
    spawnVfx('zackSlash', x, y, scale, dur, opts);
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
    smoke(stats) {
      // Zack S1: Barbed Cross Rush — Crisp 2-beat barbed-wire crescent combo gliding across enemies.
      const { aimAng } = prepareZackCast(0.42);
      playSfx('kunai');
      screenShake = Math.max(screenShake, 9);
      spawnBarbedSlash(zack.x + Math.cos(aimAng) * 52, zack.y - 24 + Math.sin(aimAng) * 20, aimAng - 0.12, 1.22, 430, 0.96, 0.48);
      scheduleAction(0.13, () => {
        playSfx('smoke');
        spawnBarbedSlash(zack.x + Math.cos(aimAng) * 58, zack.y - 24 + Math.sin(aimAng) * 24, aimAng + 0.12, 1.32, 470, 0.96, 0.48, Math.cos(aimAng) >= 0);
      });
      scheduleAction(0.14, () => {
        screenShake = Math.max(screenShake, 10);
        enemies.slice().forEach(e => {
          const d = Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.25);
          if (d < 255) {
            const ang = Math.atan2(e.y - zack.y, e.x - zack.x);
            dealDamage(e, stats.atk * 2.95, Math.cos(ang) * 230, Math.sin(ang) * 140, true);
          }
        });
      });
    },

    thunder(stats) {
      // Zack S2: Graveyard Cross Triangle — 3 cleanly spaced gothic tombstone eruptions (zero overlap).
      const { aimAng } = prepareZackCast(0.50);
      const pts = pickSpacedTargets(3, 270, 112, null, 0);
      const px = -Math.sin(aimAng), py = Math.cos(aimAng) * 0.72;
      const triFallback = [
        { d: 118, s: -58 },
        { d: 118, s: 58 },
        { d: 210, s: 0 }
      ];
      while (pts.length < 3) {
        const fb = triFallback[pts.length];
        pts.push({
          x: zack.x + Math.cos(aimAng) * fb.d + px * fb.s,
          y: zack.y + Math.sin(aimAng) * fb.d * 0.76 + py * fb.s
        });
      }
      pts.forEach((rawPt, idx) => {
        const pt = clampVfxPos(rawPt.x, rawPt.y, 38, 18, 10);
        scheduleAction(idx * 0.11, () => {
          spawnVfx('zackPillar', pt.x, pt.y + 18, idx === 2 ? 1.32 : 1.24, 0.68, { anchor: 'bottom', popIn: true });
          playSfx('smoke');
          scheduleAction(0.18, () => {
            screenShake = Math.max(screenShake, 11);
            enemies.slice().forEach(e => {
              if (Math.hypot(e.x - pt.x, (e.y - pt.y) * 1.25) < 145) {
                dealDamage(e, stats.atk * 3.15, Math.cos(aimAng) * 125, -45, Math.random() < 0.75);
              }
            });
          });
        });
      });
    },

    kunai(stats) {
      // Zack S3: Barbed-Wire X-Execution — Crisp anchored cross-slashes locking up to 3 spaced targets.
      prepareZackCast(0.48);
      const targets = pickSpacedTargets(3, 245, 92, null, 0);
      if (targets.length === 0) targets.push(clampVfxPos(zack.x + zack.dir * 110, zack.y));
      playSfx('kunai');
      targets.forEach((t, idx) => {
        const pt = clampVfxPos(t.x, t.y, 34, 18, 10);
        scheduleAction(idx * 0.09, () => {
          spawnBarbedSlash(pt.x, pt.y - 24, -0.42, 1.18, 56, 0.84, 0.46);
          scheduleAction(0.06, () => {
            spawnBarbedSlash(pt.x, pt.y - 24, Math.PI + 0.42, 1.18, 56, 0.84, 0.46);
          });
          if (idx % 2 === 0) playSfx('kunai');
          scheduleAction(0.18, () => {
            screenShake = Math.max(screenShake, 12);
            playSfx('meteor');
            enemies.slice().forEach(e => {
              if (Math.hypot(e.x - pt.x, (e.y - pt.y) * 1.25) < 142) {
                if (!e.isBoss && !e.isTitanCore && !e.isTitanHand && isEnemyInCombatZone(e)) {
                  e.vx *= 0.15;
                  e.vy *= 0.15;
                }
                dealDamage(e, stats.atk * 3.10, 0, 0, true);
              }
            });
          });
        });
      });
    },

    meteor(stats) {
      // Zack S4: Requiem Cross Nova — Hovering barbed-wire orb -> Hitstop Gothic Cross shatter + 2 wide tombstones.
      prepareZackCast(0.58);
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 48, 22, 12);
      zack.dir = tgt.x >= zack.x ? 1 : -1;
      playSfx('burst');
      screenShake = Math.max(screenShake, 13);
      spawnVfx('zackRing', tgt.x, tgt.y + 6, 1.44, 0.72, { grounded: true, squishY: 0.48 });
      spawnVfx('zackNova', tgt.x, tgt.y - 22, 1.34, 0.24, { fixedFrame: 0 });
      scheduleAction(0.22, () => {
        triggerHitstop(0.052);
        screenShake = Math.max(screenShake, 17);
        playSfx('meteor');
        spawnVfx('zackNova', tgt.x, tgt.y - 20, 1.64, 0.84);
        [-126, 126].forEach((ox, idx) => {
          const fl = clampVfxPos(tgt.x + ox, tgt.y + (idx === 0 ? -18 : 18), 38, 18, 10);
          scheduleAction(0.06 + idx * 0.06, () => {
            spawnVfx('zackPillar', fl.x, fl.y + 18, 1.16, 0.64, { anchor: 'bottom', popIn: true });
          });
        });
        enemies.slice().forEach(e => {
          const d = Math.hypot(e.x - tgt.x, (e.y - tgt.y) * 1.25);
          if (d < 230) {
            const ang = Math.atan2(e.y - tgt.y, e.x - tgt.x);
            dealDamage(e, stats.atk * 4.4, Math.cos(ang) * 260, Math.sin(ang) * 160, true);
          }
        });
      });
    },

    aegis(stats) {
      // Zack S5: Barbed Halo Ward — 48% Shield + grounded ring + twin opposing barbed-cross sweeps.
      zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * 0.48));
      zack.shieldTimer = Math.max(zack.shieldTimer, 6.0);
      zack.shieldKind = 'smoke';
      zack.aegisCastTimer = 0;
      spawnVfx('zackRing', zack.x, zack.y + 4, 1.44, 0.64, { grounded: true, squishY: 0.48, followZack: true });
      spawnBarbedSlash(zack.x - 54, zack.y - 24, Math.PI, 1.16, 360, 0.95, 0.44);
      spawnBarbedSlash(zack.x + 54, zack.y - 24, 0, 1.16, 360, 0.95, 0.44);
      playSfx('shield');
      screenShake = Math.max(screenShake, 9);
      spawnPopup(zack.x, zack.y - 68, `SMOKE CLOAK +${fmtNum(zack.shieldHp)}`, '#d8c8ff', 15);
      enemies.slice().forEach(e => {
        const d = Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.3);
        if (d < 200) {
          const ang = Math.atan2(e.y - zack.y, e.x - zack.x);
          dealDamage(e, stats.atk * 1.25, Math.cos(ang) * 230, Math.sin(ang) * 140);
        }
      });
    }
  },
  {
    default(hero, stats) {
      // ZACK TAG-IN: REQUIEM CROSS OVERDRIVE!
      zack.burstTimer = 0.88;
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 48, 22, 12);
      spawnVfx('zackRing', zack.x, zack.y + 4, 1.56, 0.72, { grounded: true, squishY: 0.48, followZack: true });
      triggerHitstop(0.065, true);
      spawnVfx('zackNova', tgt.x, tgt.y - 22, 1.72, 0.88);
      spawnRelicSparks(tgt.x, tgt.y - 10, '#d8c8ff', 20, { rise: true });
      screenShake = Math.max(screenShake, 19);
      playSfx('burst');
      spawnPopup(zack.x, zack.y - 84, hero.entryTitle || 'SMOKE OVERDRIVE!', hero.entryColor || '#d8c8ff', 20);
      const outerGraves = pickSpacedTargets(3, 285, 118, tgt, 116);
      outerGraves.forEach((p, i) => {
        scheduleAction(0.14 + i * 0.075, () => {
          const ep = clampVfxPos(p.x, p.y, 36, 18, 10);
          spawnVfx('zackPillar', ep.x, ep.y + 18, p.enemy && p.enemy.isBoss ? 1.36 : 1.20, 0.66, { anchor: 'bottom', popIn: true });
        });
      });
      [0.20, 0.42].forEach((delay, wave) => {
        scheduleAction(delay, () => {
          screenShake = Math.max(screenShake, wave === 0 ? 15 : 11);
          if (wave === 0) playSfx('meteor');
          enemies.slice().forEach(e => {
            const d = Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.25);
            if (d < 285) {
              const ang = Math.atan2(e.y - zack.y, e.x - zack.x);
              dealDamage(e, stats.atk * (wave === 0 ? 2.8 : 2.4), Math.cos(ang) * 280, Math.sin(ang) * 170, true);
            }
          });
        });
      });
    }
  });
})();
