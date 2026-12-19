// Fenris (XMAS · Christmas 2026 Limited) skill kit and tag-entry burst — Forward Chain-Blade Flurry, Omnislash & Orbiting Pinwheel Archetype.
'use strict';

(function registerFenrisXmasGodKit() {
  function prepareFenrisCast(burstDur) {
    zack.state = 'burst'; zack.frame = 0; zack.animTimer = 0; zack.burstTimer = burstDur;
    const target = findNearestEnemy(zack.x, zack.y, 265) || findNearestEnemy();
    const baseAng = target ? Math.atan2(target.y - zack.y, target.x - zack.x) : (zack.dir > 0 ? 0 : Math.PI);
    if (target) zack.dir = target.x >= zack.x ? 1 : -1;
    const dist = target ? Math.min(205, Math.hypot(target.x - zack.x, target.y - zack.y)) : 120;
    const pt = clampVfxPos(zack.x + Math.cos(baseAng) * dist, zack.y + Math.sin(baseAng) * dist, 38, 18, 10);
    return { baseAng, tx: pt.x, ty: pt.y };
  }

  registerHeroSkills({
    fenris_aurora_cleave(stats) {
      const { baseAng } = prepareFenrisCast(0.44);
      // S1: 3-Hit Aurora Chain-Blade Flurry — Twin outward scissor lunges -> wide center crescent finisher (always facing away from Fenris)!
      playSfx('kunai');
      screenShake = Math.max(screenShake, 12);
      const strikes = [
        { delay: 0.00, off: -0.26, scale: 1.06, spd: 610 },
        { delay: 0.06, off:  0.26, scale: 1.06, spd: 610 },
        { delay: 0.14, off:  0.00, scale: 1.38, spd: 680 }
      ];
      strikes.forEach((st, idx) => {
        scheduleAction(st.delay, () => {
          const ang = baseAng + st.off;
          if (idx === 2) playSfx('burst');
          spawnVfx('fenrisSlash', zack.x + Math.cos(ang) * 44, zack.y - 24 + Math.sin(ang) * 20, st.scale, idx === 2 ? 0.54 : 0.44, {
            rot: ang,
            vx: Math.cos(ang) * st.spd,
            vy: Math.sin(ang) * (st.spd * 0.62),
            drag: 0.91,
            trailCount: idx === 2 ? 3 : 2
          });
        });
      });
      scheduleAction(0.14, () => {
        enemies.slice().forEach(e => {
          if (Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.2) < 265) {
            dealDamage(e, stats.atk * 4.95, Math.cos(baseAng) * 195, Math.sin(baseAng) * 95, true);
          }
        });
      });
      spawnPopup(zack.x, zack.y - 78, 'AURORA CHAIN FLURRY!', '#38f2c8', 17);
    },

    fenris_chain_march(stats) {
      const { tx, ty } = prepareFenrisCast(0.56);
      // S2: Omnislash Zig-Zag Blink — 4 rapid afterimage slashes always oriented outward from Fenris!
      playSfx('kunai');
      const liveTargets = getEnemiesInRange(260);
      const fallbackOffsets = [[-82, -26], [84, 24], [-68, 30], [74, -22]];
      const nodes = [];
      for (let i = 0; i < 4; i++) {
        const src = liveTargets.length ? liveTargets[i % liveTargets.length] : null;
        const rx = src ? src.x : tx + fallbackOffsets[i][0];
        const ry = src ? src.y : ty + fallbackOffsets[i][1];
        nodes.push(clampVfxPos(rx, ry, 34, 18, 10));
      }

      nodes.forEach((pt, idx) => {
        scheduleAction(idx * 0.075, () => {
          const outAng = Math.atan2(pt.y - zack.y, pt.x - zack.x) + (idx % 2 === 0 ? 0.24 : -0.24);
          spawnRelicHeroGhost('#38f2c8');
          spawnVfx('fenrisSlash', pt.x, pt.y - 24, idx === 3 ? 1.32 : 1.08, 0.42, {
            rot: outAng,
            vx: Math.cos(outAng) * 280,
            vy: Math.sin(outAng) * 170,
            drag: 0.89,
            trailCount: 3
          });
          playSfx(idx === 3 ? 'thunder' : 'kunai');
          screenShake = Math.max(screenShake, idx === 3 ? 15 : 10);
          if (idx === 3) {
            spawnVfx('fenrisPillar', pt.x, pt.y + 18, 1.24, 0.56, { anchor: 'bottom', popIn: true });
          }
          enemies.slice().forEach(e => {
            if (Math.hypot(e.x - pt.x, (e.y - pt.y) * 1.25) < 145) {
              dealDamage(e, stats.atk * (idx === 3 ? 5.6 : 4.5), Math.cos(outAng) * 135, -42, true);
            }
          });
        });
      });
      spawnPopup(zack.x, zack.y - 82, 'AURORA OMNISLASH!', '#38f2c8', 18);
    },

    fenris_crystal_prison(stats) {
      prepareFenrisCast(0.60);
      // S3: 4-Corner Diamond Crystal Cage (Mark -> Snap!) — Locks 4 crystal spires around cluster, then shatters!
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 48, 24, 14);
      zack.dir = tgt.x >= zack.x ? 1 : -1;
      playSfx('burst');
      screenShake = Math.max(screenShake, 14);
      const corners = [
        clampVfxPos(tgt.x, tgt.y - 44, 34, 16, 10),
        clampVfxPos(tgt.x + 96, tgt.y, 34, 16, 10),
        clampVfxPos(tgt.x, tgt.y + 44, 34, 16, 10),
        clampVfxPos(tgt.x - 96, tgt.y, 34, 16, 10)
      ];
      corners.forEach((cp, idx) => {
        scheduleAction(idx * 0.04, () => {
          spawnVfx('fenrisPillar', cp.x, cp.y + 18, 1.08, 0.64, { anchor: 'bottom', popIn: true });
        });
      });
      spawnRelicSparks(tgt.x, tgt.y, '#a855f7', 22, { implode: true });
      enemies.forEach(e => {
        const d = Math.hypot(e.x - tgt.x, (e.y - tgt.y) * 1.25);
        if (!e.isBoss && !e.isTitanCore && !e.isTitanHand && isEnemyInCombatZone(e) && d < 215 && d > 18) {
          e.vx += ((tgt.x - e.x) / d) * 245;
          e.vy += ((tgt.y - e.y) / d) * 160;
        }
      });
      // Synchronized Snap Detonation
      scheduleAction(0.32, () => {
        triggerHitstop(0.045, false);
        screenShake = Math.max(screenShake, 19);
        playSfx('meteor');
        spawnVfx('fenrisAura', tgt.x, tgt.y + 6, 1.50, 0.66, { grounded: true, squishY: 0.48 });
        spawnVfx('fenrisNova', tgt.x, tgt.y - 22, 1.54, 0.78, { popIn: true });
        enemies.slice().forEach(e => {
          if (Math.hypot(e.x - tgt.x, (e.y - tgt.y) * 1.2) < 230) {
            dealDamage(e, stats.atk * 7.10, 0, -52, true);
          }
        });
      });
      spawnPopup(tgt.x, tgt.y - 90, 'AURORA CRYSTAL PRISON!', '#a855f7', 19);
    },

    fenris_chain_ward(stats) {
      prepareFenrisCast(0.54);
      // S4: Orbiting Chain-Pinwheel Ward — 65% Shield + Overdrive + Lifesteal + -1.4s CDR + 3 orbiting symmetrical chain-blade pinwheels!
      playSfx('shield');
      zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * 0.65));
      zack.shieldTimer = Math.max(zack.shieldTimer, 8.0);
      zack.shieldKind = 'fenris';
      zack.lifestealTimer = Math.max(zack.lifestealTimer || 0, 6.0);
      state.overdriveTimer = Math.max(state.overdriveTimer || 0, 6.5);
      (getActiveHero().skills || []).forEach(s => { if (s.id !== 'fenris_chain_ward') s.timer = Math.max(0, (s.timer || 0) - 1.4); });
      spawnVfx('fenrisAura', zack.x, zack.y + 6, 1.48, 0.90, { grounded: true, squishY: 0.48, followZack: true });
      // 3 symmetrical spinning chain-blade pinwheels (fenrisNova frame 1) orbiting Fenris cleanly
      for (let k = 0; k < 3; k++) {
        spawnVfx('fenrisNova', zack.x, zack.y - 22, 0.68, 1.50, {
          fixedFrame: 1,
          orbitR: 108,
          orbitAng: (Math.PI * 2 / 3) * k,
          orbitSpeed: 5.4,
          orbitSquishY: 0.54,
          orbitFollowZack: true,
          rotSpeed: 6.5
        });
      }
      // 3 orbital slice pulses while pinwheels whirl
      [0, 0.48, 0.96].forEach((delay, tick) => {
        scheduleAction(delay, () => {
          if (tick > 0) playSfx('kunai');
          enemies.slice().forEach(e => {
            const d = Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.25);
            if (d < 215) {
              const ang = Math.atan2(e.y - zack.y, e.x - zack.x);
              dealDamage(e, stats.atk * (tick === 0 ? 1.45 : 1.15), Math.cos(ang) * 180, Math.sin(ang) * 110, true);
            }
          });
        });
      });
      spawnPopup(zack.x, zack.y - 84, `SOLSTICE SAW-RING +${fmtNum(zack.shieldHp)}`, '#38f2c8', 18);
    },

    fenris_prism_maelstrom(stats) {
      prepareFenrisCast(0.88);
      // S5: Prism Chain Maelstrom — 3-wave forward aurora chain-blade barrage from Fenris into tgt -> massive shatter + 6 crystal spires!
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 48, 24, 14);
      const aimAng = Math.atan2(tgt.y - zack.y, tgt.x - zack.x);
      zack.dir = tgt.x >= zack.x ? 1 : -1;
      screenShake = Math.max(screenShake, 20);
      relicFlash.alpha = Math.max(relicFlash.alpha || 0, 0.36);
      relicFlash.color = '#38f2c8';
      playResonanceSfx(3, true);
      spawnVfx('fenrisAura', tgt.x, tgt.y + 6, 1.72, 0.96, { grounded: true, squishY: 0.48 });

      // 3 outward aurora chain-blade arcs slicing cleanly FROM Fenris INTO the enemy cluster
      [-0.32, 0.32, 0].forEach((off, k) => {
        scheduleAction(k * 0.055, () => {
          const ang = aimAng + off;
          spawnRelicHeroGhost('#38f2c8');
          spawnVfx('fenrisSlash', zack.x + Math.cos(ang) * 48, zack.y - 24 + Math.sin(ang) * 20, k === 2 ? 1.42 : 1.18, 0.46, {
            rot: ang,
            vx: Math.cos(ang) * 680,
            vy: Math.sin(ang) * 400,
            drag: 0.91,
            trailCount: 3
          });
          playSfx('kunai');
        });
      });

      // Climax Prism Crystal Shatter
      scheduleAction(0.24, () => {
        triggerHitstop(0.072, true);
        screenShake = Math.max(screenShake, 25);
        playSfx('meteor');
        spawnVfx('fenrisNova', tgt.x, tgt.y - 24, 1.72, 0.88, { popIn: true });
        spawnRelicSparks(tgt.x, tgt.y, '#c084fc', 28, { rise: true });
        getEnemiesInRange(285).slice(0, 6).forEach((e, i) => {
          scheduleAction(i * 0.035, () => {
            const ep = clampVfxPos(e.x, e.y, 24, 14, 8);
            spawnVfx('fenrisPillar', ep.x, ep.y + 16, 1.16, 0.58, { anchor: 'bottom', popIn: true });
            dealDamage(e, stats.atk * 8.6, 0, -58, true);
          });
        });
      });
      spawnPopup(zack.x, zack.y - 96, 'PRISM CHAIN MAELSTROM!', '#38f2c8', 22);
    }
  },
  {
    fenris_aurora_cataclysm(hero, stats) {
      // FENRIS (XMAS · CHRISTMAS 2026) TAG-IN: AURORA CHAIN CATACLYSM!
      zack.burstTimer = 0.92;
      zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * 0.52));
      zack.shieldTimer = Math.max(zack.shieldTimer, 7.0);
      zack.shieldKind = 'fenris';
      zack.lifestealTimer = Math.max(zack.lifestealTimer || 0, 6.0);
      const rec = typeof ensureHeroRecord === 'function' ? ensureHeroRecord('fenris') : state.heroProg[18];
      if (rec && rec.stars >= 4) {
        state.overdriveTimer = Math.max(state.overdriveTimer || 0, 7.5);
      }
      const rawT = findDensestTarget(205);
      const tgt = clampVfxPos(rawT.x, rawT.y, 45, 22, 12);
      const aimAng = Math.atan2(tgt.y - zack.y, tgt.x - zack.x);
      screenShake = Math.max(screenShake, 24);
      relicFlash.alpha = Math.max(relicFlash.alpha || 0, 0.44);
      relicFlash.color = '#38f2c8';
      playResonanceSfx(3, true);
      spawnVfx('fenrisAura', zack.x, zack.y + 6, 1.64, 0.84, { grounded: true, squishY: 0.48, followZack: true });
      // 3 orbiting chain-blade pinwheels + twin forward chain-blades aimed into tgt
      for (let k = 0; k < 3; k++) {
        spawnVfx('fenrisNova', zack.x, zack.y - 22, 0.70, 1.15, {
          fixedFrame: 1,
          orbitR: 110,
          orbitAng: (Math.PI * 2 / 3) * k,
          orbitSpeed: 6.0,
          orbitSquishY: 0.54,
          orbitFollowZack: true,
          rotSpeed: 7.0
        });
      }
      [-0.24, 0.24].forEach(off => {
        const ang = aimAng + off;
        spawnVfx('fenrisSlash', zack.x + Math.cos(ang) * 48, zack.y - 24 + Math.sin(ang) * 20, 1.32, 0.48, {
          rot: ang, vx: Math.cos(ang) * 640, vy: Math.sin(ang) * 380, drag: 0.90, trailCount: 3
        });
      });
      spawnRelicSparks(tgt.x, tgt.y, '#c084fc', 26, { rise: true });
      spawnPopup(zack.x, zack.y - 96, hero.entryTitle || 'AURORA CHAIN CATACLYSM!', hero.entryColor || '#38f2c8', 22);
      scheduleAction(0.22, () => {
        screenShake = Math.max(screenShake, 24);
        playSfx('meteor');
        spawnVfx('fenrisNova', tgt.x, tgt.y - 24, 1.72, 0.86, { popIn: true });
        getEnemiesInRange(290).slice(0, 6).forEach(e => {
          const ep = clampVfxPos(e.x, e.y, 24, 14, 8);
          spawnVfx('fenrisPillar', ep.x, ep.y + 16, e.isBoss ? 1.34 : 1.16, 0.58, { anchor: 'bottom', popIn: true });
        });
        enemies.slice().forEach(e => {
          const ang = Math.atan2(e.y - tgt.y, e.x - tgt.x);
          dealDamage(e, stats.atk * 9.6, Math.cos(ang) * 290, Math.sin(ang) * 170, true);
        });
      });
    }
  });
})();
