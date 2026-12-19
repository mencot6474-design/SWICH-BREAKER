// Utsuro (UR+) skill kit and tag-entry burst — Astral Gate Portals, Shadow Spires & Armillary Collapse.
'use strict';

(function registerUtsuroURPlusKit() {
  function getUtsuroAim(burstDur) {
    const target = findNearestEnemy(zack.x, zack.y, 265) || findNearestEnemy();
    const baseAng = target ? Math.atan2(target.y - zack.y, target.x - zack.x) : (zack.dir >= 0 ? 0 : Math.PI);
    if (target) zack.dir = target.x >= zack.x ? 1 : -1;
    zack.state = 'burst';
    zack.frame = 0;
    zack.animTimer = 0;
    zack.burstTimer = burstDur;
    return { target, baseAng };
  }

  function spawnRuneGate(x, y, ang, scale, dur) {
    // Anchored golden rune portal: tiny forward recoil so the portal ring stays put while the spear thrusts through.
    const pt = clampVfxPos(x, y, 36, 20, 12, 0);
    spawnVfx('utsuroSlash', pt.x, pt.y, scale, dur, {
      rot: ang,
      vx: Math.cos(ang) * 82,
      vy: Math.sin(ang) * 52,
      drag: 0.85,
      trailCount: 0,
      allowOnHero: true
    });
  }

  function pickSpacedPoints(maxCount, maxRange, minSep, excludePt, excludeMinDist) {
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
    utsuro_slash(stats) {
      // Utsuro S1: Astral Gate Thrust — 2-beat anchored golden rune portals thrusting spears through enemies.
      const { baseAng } = getUtsuroAim(0.44);
      playSfx('kunai');
      screenShake = Math.max(screenShake, 10);
      spawnRuneGate(zack.x + Math.cos(baseAng) * 90, zack.y - 22 + Math.sin(baseAng) * 44, baseAng, 1.28, 0.50);
      scheduleAction(0.14, () => {
        playSfx('kunai');
        spawnRuneGate(zack.x + Math.cos(baseAng) * 134, zack.y - 42 + Math.sin(baseAng) * 54, baseAng, 1.20, 0.48);
      });
      scheduleAction(0.11, () => {
        enemies.slice().forEach(e => {
          const dx = e.x - zack.x, dy = e.y - zack.y;
          if (Math.hypot(dx, dy) < 270) {
            const a = Math.atan2(dy, dx);
            let diff = Math.abs(a - baseAng);
            if (diff > Math.PI) diff = Math.PI * 2 - diff;
            if (diff < 0.70) {
              dealDamage(e, stats.atk * 3.45, Math.cos(a) * 240, Math.sin(a) * 140, true);
            }
          }
        });
      });
      spawnPopup(zack.x, zack.y - 76, 'VOID IAIDO!', '#f5c45e', 17);
    },

    utsuro_thunder(stats) {
      // Utsuro S2: Tri-Compass Shadow Spires — 3 cleanly spaced black-gold flame pillars (zero muddy overlap).
      const { baseAng } = getUtsuroAim(0.54);
      const pts = pickSpacedPoints(3, 270, 108, null, 0);
      const px = -Math.sin(baseAng), py = Math.cos(baseAng) * 0.72;
      const triFallback = [
        { d: 122, s: -58 },
        { d: 122, s: 58 },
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
        const pt = clampVfxPos(rawPt.x, rawPt.y, 38, 18, 10);
        scheduleAction(idx * 0.10, () => {
          playSfx('thunder');
          spawnVfx('utsuroThunder', pt.x, pt.y + 18, idx === 2 ? 1.32 : 1.24, 0.68, { anchor: 'bottom', popIn: true });
          scheduleAction(0.18, () => {
            screenShake = Math.max(screenShake, idx === 2 ? 15 : 12);
            enemies.slice().forEach(e => {
              if (Math.hypot(e.x - pt.x, (e.y - pt.y) * 1.25) < 145) {
                dealDamage(e, stats.atk * 4.25, Math.cos(baseAng) * 135, -40, true);
              }
            });
          });
        });
      });
      spawnPopup(zack.x, zack.y - 80, 'HOLLOW THUNDER!', '#f5c45e', 17);
    },

    utsuro_rift(stats) {
      // Utsuro S3: Gate of Armillary — Hovering armillary sphere + twin inward cross-fire gates -> Supernova.
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 48, 22, 12);
      zack.dir = tgt.x >= zack.x ? 1 : -1;
      zack.state = 'burst';
      zack.frame = 0;
      zack.animTimer = 0;
      zack.burstTimer = 0.64;
      playSfx('meteor');
      screenShake = Math.max(screenShake, 13);
      spawnVfx('utsuroAura', tgt.x, tgt.y + 6, 1.46, 0.74, { grounded: true, squishY: 0.48 });
      spawnVfx('utsuroRift', tgt.x, tgt.y - 24, 1.28, 0.26, { fixedFrame: 0 });
      scheduleAction(0.06, () => {
        spawnRuneGate(tgt.x - 118, tgt.y - 26, 0, 1.18, 0.46);
        spawnRuneGate(tgt.x + 118, tgt.y - 26, Math.PI, 1.18, 0.46);
      });
      enemies.forEach(e => {
        const d = Math.hypot(e.x - tgt.x, (e.y - tgt.y) * 1.25);
        if (!e.isBoss && !e.isTitanCore && !e.isTitanHand && isEnemyInCombatZone(e) && d < 215 && d > 18) {
          e.vx += ((tgt.x - e.x) / d) * 230;
          e.vy += ((tgt.y - e.y) / d) * 155;
        }
      });
      scheduleAction(0.26, () => {
        triggerHitstop(0.055);
        screenShake = Math.max(screenShake, 19);
        playSfx('thunder');
        spawnVfx('utsuroRift', tgt.x, tgt.y - 22, 1.66, 0.84, { popIn: true });
        enemies.slice().forEach(e => {
          const d = Math.hypot(e.x - tgt.x, (e.y - tgt.y) * 1.2);
          if (d < 235) {
            const ang = Math.atan2(e.y - tgt.y, e.x - tgt.x);
            dealDamage(e, stats.atk * 5.65, Math.cos(ang) * 290, Math.sin(ang) * 180, true);
          }
        });
      });
      spawnPopup(tgt.x, tgt.y - 92, 'ABYSSAL BONE RIFT!', '#f5c45e', 19);
    },

    utsuro_aegis(stats) {
      // Utsuro S4: Astral Rune Ward — 60% Max HP Shield + grounded rune aura + front compass spire repulse.
      zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * 0.60));
      zack.shieldTimer = Math.max(zack.shieldTimer, 7.5);
      zack.shieldKind = 'utsuro';
      zack.aegisCastTimer = 0;
      spawnVfx('utsuroAura', zack.x, zack.y + 4, 1.48, 0.68, { grounded: true, squishY: 0.48, followZack: true });
      const frontPt = clampVfxPos(zack.x + zack.dir * 108, zack.y, 36, 18, 10);
      spawnVfx('utsuroThunder', frontPt.x, frontPt.y + 18, 1.26, 0.64, { anchor: 'bottom', popIn: true });
      playSfx('shield');
      screenShake = Math.max(screenShake, 11);
      spawnPopup(zack.x, zack.y - 80, `EXOSKELETON +${fmtNum(zack.shieldHp)}`, '#f5c45e', 17);
      enemies.slice().forEach(e => {
        const d = Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.25);
        if (d < 220) {
          const ang = Math.atan2(e.y - zack.y, e.x - zack.x);
          dealDamage(e, stats.atk * 2.4, Math.cos(ang) * 270, Math.sin(ang) * 165, true);
        }
      });
    },

    utsuro_eclipse(stats) {
      // Utsuro S5: Nameless Void Eclipse — 4-gate inward encirclement -> Hitstop Eclipse Supernova + 2 wide flanks.
      zack.state = 'burst';
      zack.frame = 0;
      zack.animTimer = 0;
      zack.burstTimer = 0.88;
      state.overdriveTimer = Math.max(state.overdriveTimer, 7.0);
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 48, 22, 12);
      zack.dir = tgt.x >= zack.x ? 1 : -1;
      playSfx('burst');
      screenShake = Math.max(screenShake, 16);
      spawnVfx('utsuroAura', tgt.x, tgt.y + 6, 1.58, 0.82, { grounded: true, squishY: 0.48 });
      const gateAngles = [Math.PI, 0, Math.PI * 0.72, Math.PI * 0.28];
      gateAngles.forEach((gAng, idx) => {
        const gx = tgt.x + Math.cos(gAng) * 130;
        const gy = tgt.y - 24 + Math.sin(gAng) * 58;
        const inwardAng = Math.atan2((tgt.y - 22) - gy, tgt.x - gx);
        scheduleAction(idx * 0.055, () => {
          spawnRuneGate(gx, gy, inwardAng, 1.14, 0.46);
        });
      });
      scheduleAction(0.26, () => {
        triggerHitstop(0.072, true);
        screenShake = Math.max(screenShake, 22);
        playSfx('meteor');
        spawnVfx('utsuroRift', tgt.x, tgt.y - 24, 1.74, 0.88, { popIn: true });
        spawnRelicSparks(tgt.x, tgt.y - 14, '#f5c45e', 20, { rise: true });
        [-138, 138].forEach((ox, i) => {
          scheduleAction(0.08 + i * 0.06, () => {
            const fl = clampVfxPos(tgt.x + ox, tgt.y + (i === 0 ? -16 : 20), 38, 18, 10);
            spawnVfx('utsuroThunder', fl.x, fl.y + 18, 1.24, 0.66, { anchor: 'bottom', popIn: true });
          });
        });
        getEnemiesInRange(280).slice(0, 5).forEach((e, i) => {
          scheduleAction(i * 0.045, () => {
            dealDamage(e, stats.atk * 6.5, 0, -50, true);
          });
        });
        scheduleAction(0.08, () => {
          enemies.slice().forEach(e => {
            const ang = Math.atan2(e.y - zack.y, e.x - zack.x);
            dealDamage(e, stats.atk * 3.6, Math.cos(ang) * 240, Math.sin(ang) * 145, true);
          });
        });
      });
      spawnPopup(zack.x, zack.y - 92, 'NAMELESS VOID ECLIPSE!', '#f5c45e', 22);
    }
  },
  {
    utsuro_void_eclipse(hero, stats) {
      // UTSURO (UR+) TAG-IN: NAMELESS VOID ECLIPSE!
      zack.burstTimer = 0.94;
      zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * 0.40));
      zack.shieldTimer = Math.max(zack.shieldTimer, 6.0);
      zack.shieldKind = 'utsuro';
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 48, 22, 12);
      spawnVfx('utsuroAura', zack.x, zack.y + 4, 1.60, 0.78, { grounded: true, squishY: 0.48, followZack: true });
      spawnRuneGate(tgt.x - 126, tgt.y - 24, 0, 1.22, 0.48);
      spawnRuneGate(tgt.x + 126, tgt.y - 24, Math.PI, 1.22, 0.48);
      triggerHitstop(0.068, true);
      screenShake = Math.max(screenShake, 22);
      playSfx('burst');
      spawnVfx('utsuroRift', tgt.x, tgt.y - 24, 1.76, 0.90, { popIn: true });
      spawnRelicSparks(tgt.x, tgt.y - 12, '#f5c45e', 22, { rise: true });
      spawnPopup(zack.x, zack.y - 98, 'NAMELESS VOID ECLIPSE!', '#f5c45e', 22);
      const outerSpirePts = pickSpacedPoints(3, 290, 112, tgt, 108);
      outerSpirePts.forEach((p, i) => {
        scheduleAction(0.14 + i * 0.07, () => {
          const ep = clampVfxPos(p.x, p.y, 34, 18, 10);
          spawnVfx('utsuroThunder', ep.x, ep.y + 18, p.enemy && p.enemy.isBoss ? 1.32 : 1.20, 0.66, { anchor: 'bottom', popIn: true });
        });
      });
      scheduleAction(0.24, () => {
        screenShake = Math.max(screenShake, 22);
        playSfx('meteor');
        enemies.slice().forEach(e => {
          const ang = Math.atan2(e.y - zack.y, e.x - zack.x);
          dealDamage(e, stats.atk * 7.8, Math.cos(ang) * 320, Math.sin(ang) * 195, true);
        });
      });
    }
  });
})();
