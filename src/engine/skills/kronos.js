// Kronos (SSR) skill kit and tag-entry burst — Frostfire Chain Whips, Chain Prisons, Star Bombs & Time Stop.
'use strict';

(function registerKronosSSRKit() {
  function prepareKronosCast(burstDur) {
    const nearest = findNearestEnemy(zack.x, zack.y, 265) || findNearestEnemy();
    const aimAng = nearest ? Math.atan2(nearest.y - zack.y, nearest.x - zack.x) : (zack.dir >= 0 ? 0 : Math.PI);
    if (nearest) zack.dir = nearest.x >= zack.x ? 1 : -1;
    zack.state = 'burst';
    zack.frame = 0;
    zack.animTimer = 0;
    zack.burstTimer = burstDur;
    return { nearest, aimAng };
  }

  function lashFrostfireWhip(x, y, ang, scale, speed, dur, flipOverride) {
    const opts = {
      rot: ang,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed * 0.64,
      drag: 0.91,
      trailCount: 0,
      allowOnHero: true
    };
    if (typeof flipOverride === 'boolean') opts.flipY = flipOverride;
    spawnVfx('kronosSlash', x, y, scale, dur, opts);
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
    chrono_slash(stats) {
      // Kronos S1: Twin Frostfire Chain Whip — 2-beat red-blue spiked chain lashes sweeping forward.
      const { aimAng } = prepareKronosCast(0.44);
      playSfx('kunai');
      screenShake = Math.max(screenShake, 9);
      lashFrostfireWhip(zack.x + Math.cos(aimAng) * 58, zack.y - 24 + Math.sin(aimAng) * 20, aimAng - 0.14, 1.24, 260, 0.48);
      scheduleAction(0.13, () => {
        playSfx('kunai');
        lashFrostfireWhip(zack.x + Math.cos(aimAng) * 68, zack.y - 24 + Math.sin(aimAng) * 24, aimAng + 0.14, 1.32, 290, 0.48, Math.cos(aimAng) >= 0);
      });
      scheduleAction(0.15, () => {
        enemies.slice().forEach(e => {
          const d = Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.3);
          if (d < 245) {
            const ang = Math.atan2(e.y - zack.y, e.x - zack.x);
            dealDamage(e, stats.atk * 2.55, Math.cos(ang) * 195, Math.sin(ang) * 120, true);
          }
        });
      });
    },

    chrono_rift(stats) {
      // Kronos S2: Temporal Chain Prisons — 2 spaced frostfire chain rings pulling foes -> Frostfire star detonations!
      const { aimAng } = prepareKronosCast(0.54);
      const pts = pickSpacedTargets(2, 260, 122, null, 0);
      const fallback = [
        { d: 122, s: -44 },
        { d: 205, s: 44 }
      ];
      const px = -Math.sin(aimAng), py = Math.cos(aimAng) * 0.72;
      while (pts.length < 2) {
        const fb = fallback[pts.length];
        pts.push({
          x: zack.x + Math.cos(aimAng) * fb.d + px * fb.s,
          y: zack.y + Math.sin(aimAng) * fb.d * 0.76 + py * fb.s
        });
      }
      pts.forEach((rawPt, idx) => {
        const pt = clampVfxPos(rawPt.x, rawPt.y, 40, 20, 12);
        scheduleAction(idx * 0.12, () => {
          spawnVfx('kronosDomain', pt.x, pt.y + 6, 1.28, 0.68, { grounded: true, squishY: 0.48 });
          playSfx('smoke');
          enemies.forEach(e => {
            const d = Math.hypot(e.x - pt.x, (e.y - pt.y) * 1.3);
            if (!e.isBoss && !e.isTitanCore && !e.isTitanHand && isEnemyInCombatZone(e) && d < 165 && d > 12) {
              e.vx += ((pt.x - e.x) / d) * 195;
              e.vy += ((pt.y - e.y) / d) * 130;
            }
          });
          scheduleAction(0.20, () => {
            screenShake = Math.max(screenShake, 12);
            playSfx('meteor');
            spawnVfx('kronosExec', pt.x, pt.y - 22, 1.18, 0.66);
            enemies.slice().forEach(e => {
              if (Math.hypot(e.x - pt.x, (e.y - pt.y) * 1.25) < 155) {
                dealDamage(e, stats.atk * 3.65, Math.cos(aimAng) * 110, -35, true);
              }
            });
          });
        });
      });
    },

    chrono_chains(stats) {
      // Kronos S3: Tri-Chain Inferno — 3 cleanly spaced frostfire chain vortex pillars binding swarms.
      prepareKronosCast(0.50);
      const targets = pickSpacedTargets(3, 250, 114, null, 0);
      if (targets.length === 0) targets.push(clampVfxPos(zack.x + zack.dir * 110, zack.y));
      playSfx('kunai');
      targets.forEach((t, idx) => {
        const pt = clampVfxPos(t.x, t.y, 36, 18, 10);
        scheduleAction(idx * 0.11, () => {
          spawnVfx('kronosChains', pt.x, pt.y + 16, 1.26, 0.72, { anchor: 'bottom', popIn: true });
          if (idx % 2 === 0) playSfx('kunai');
          scheduleAction(0.22, () => {
            screenShake = Math.max(screenShake, 11);
            enemies.slice().forEach(e => {
              if (Math.hypot(e.x - pt.x, (e.y - pt.y) * 1.25) < 145) {
                if (!e.isBoss && !e.isTitanCore && !e.isTitanHand && isEnemyInCombatZone(e)) {
                  e.vx *= 0.1;
                  e.vy *= 0.1;
                }
                dealDamage(e, stats.atk * 2.85, 0, 0, Math.random() < 0.75);
              }
            });
          });
        });
      });
    },

    chrono_hourglass(stats) {
      // Kronos S4: Frostfire Cataclysm — Giant solo chain tornado -> Hitstop 8-point frostfire star blast!
      prepareKronosCast(0.60);
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 48, 22, 12);
      zack.dir = tgt.x >= zack.x ? 1 : -1;
      playSfx('smoke');
      screenShake = Math.max(screenShake, 13);
      spawnVfx('kronosDomain', tgt.x, tgt.y + 6, 1.56, 0.78, { grounded: true, squishY: 0.48 });
      spawnVfx('kronosHourglass', tgt.x, tgt.y + 18, 1.66, 0.84, { anchor: 'bottom', popIn: true });
      scheduleAction(0.22, () => {
        triggerHitstop(0.055);
        screenShake = Math.max(screenShake, 17);
        playSfx('meteor');
        spawnVfx('kronosExec', tgt.x, tgt.y - 24, 1.52, 0.76);
        enemies.slice().forEach(e => {
          const d = Math.hypot(e.x - tgt.x, (e.y - tgt.y) * 1.2);
          if (d < 230) {
            const ang = Math.atan2(e.y - tgt.y, e.x - tgt.x);
            dealDamage(e, stats.atk * 4.5, Math.cos(ang) * 260, Math.sin(ang) * 160, true);
          }
        });
      });
    },

    chrono_rewind(stats) {
      // Kronos S5: Rewind Aura — Heals 28% HP + 36% Shield + shaves 35% off all skill CDs + chain whip flash!
      const healAmt = Math.round(stats.maxHp * 0.28);
      zack.hp = Math.min(stats.maxHp, zack.hp + healAmt);
      zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * 0.36));
      zack.shieldTimer = Math.max(zack.shieldTimer, 5.0);
      zack.shieldKind = 'kronos';
      getActiveSkills().forEach(other => {
        if (other.id !== 'chrono_rewind' && other.timer > 0) {
          other.timer = Math.max(0, other.timer * 0.65);
        }
      });
      spawnVfx('kronosRewind', zack.x, zack.y + 4, 1.44, 0.72, { grounded: true, squishY: 0.48, followZack: true });
      const ang = zack.dir >= 0 ? 0 : Math.PI;
      lashFrostfireWhip(zack.x + Math.cos(ang) * 56, zack.y - 24, ang, 1.16, 200, 0.44);
      playSfx('shield');
      spawnPopup(zack.x, zack.y - 72, `REWIND +${fmtNum(healAmt)} · CDR!`, '#ff7b9c', 15);
    }
  },
  {
    time_stop_domain(hero, stats) {
      // KRONOS TAG-IN (SNAPPY 1.05s): TIME STOP + DELAYED EXECUTION!
      zack.burstTimer = 0.92;
      state.timeStopTimer = 1.05;
      spawnVfx('kronosDomain', zack.x, zack.y + 6, 2.25, 0.98, { grounded: true, squishY: 0.48, fixedFrame: 0 });
      screenShake = 12;
      playSfx('burst');
      spawnPopup(zack.x, zack.y - 82, 'TIME STOP!', '#ff385c', 21);

      // Lock spaced crimson-ice execution seals onto in-range enemies & Boss!
      const marked = pickSpacedTargets(6, 290, 62, null, 0).map(p => p.enemy).filter(Boolean);
      marked.forEach((e) => {
        spawnVfx('kronosExec', e.x, e.y - (e.isBoss ? 48 : 22), e.isBoss ? 0.96 : 0.56, 0.45, { fixedFrame: 0 });
        scheduleAction(0.42, () => {
          if (e.hp > 0) {
            spawnVfx('kronosExec', e.x, e.y - (e.isBoss ? 48 : 22), e.isBoss ? 1.08 : 0.64, 0.52, { fixedFrame: 1 });
          }
        });
      });

      // 0.95s: DELAYED EXECUTION — All marked targets detonate simultaneously!
      scheduleAction(0.95, () => {
        triggerHitstop(0.065, true);
        spawnVfx('kronosDomain', zack.x, zack.y + 4, 2.30, 0.48, { grounded: true, squishY: 0.48, fixedFrame: 2 });
        screenShake = 18;
        playSfx('meteor');
        spawnPopup(zack.x, zack.y - 84, 'DELAYED EXECUTION!', '#ffd95a', 21);
        marked.forEach(e => {
          if (e.hp > 0) {
            spawnVfx('kronosExec', e.x, e.y - (e.isBoss ? 48 : 22), e.isBoss ? 1.26 : 0.82, 0.42, { fixedFrame: 2 });
          }
        });
        getEnemiesInRange(295).forEach(e => {
          const ang = Math.atan2(e.y - zack.y, e.x - zack.x);
          dealDamage(e, stats.atk * 5.4, Math.cos(ang) * 280, Math.sin(ang) * 170, true);
        });
      });
    }
  });
})();
