// Claire (XMAS · Christmas 2026 Limited) skill kit and tag-entry burst — Gothic Cathedral Cross, Crescendo Greatsword & Black-Sun Eclipse Archetype.
'use strict';

(function registerClaireXmasKit() {
  function prepareClaireCast(burstDur) {
    zack.state = 'burst'; zack.frame = 0; zack.animTimer = 0; zack.burstTimer = burstDur;
    const target = findNearestEnemy(zack.x, zack.y, 265) || findNearestEnemy();
    const baseAng = target ? Math.atan2(target.y - zack.y, target.x - zack.x) : (zack.dir > 0 ? 0 : Math.PI);
    if (target) zack.dir = target.x >= zack.x ? 1 : -1;
    const dist = target ? Math.min(205, Math.hypot(target.x - zack.x, target.y - zack.y)) : 120;
    const pt = clampVfxPos(zack.x + Math.cos(baseAng) * dist, zack.y + Math.sin(baseAng) * dist, 38, 18, 10);
    return { baseAng, tx: pt.x, ty: pt.y };
  }

  registerHeroSkills({
    claire_seraph_cleave(stats) {
      const { baseAng } = prepareClaireCast(0.46);
      // S1: Crescendo 3-Combo Seraph Greatsword — 2 swift diagonal crimson sweeps -> heavy golden finisher arc!
      playSfx('kunai');
      const steps = [
        { delay: 0.00, off: -0.26, scale: 0.96, spd: 560, mult: 1.45, shake: 9  },
        { delay: 0.08, off:  0.26, scale: 1.08, spd: 590, mult: 1.55, shake: 11 },
        { delay: 0.21, off:  0.00, scale: 1.48, spd: 680, mult: 2.35, shake: 16 }
      ];
      steps.forEach((st, idx) => {
        scheduleAction(st.delay, () => {
          const ang = baseAng + st.off;
          if (idx === 2) playSfx('burst');
          screenShake = Math.max(screenShake, st.shake);
          spawnVfx('claireSlash', zack.x + Math.cos(ang) * 42, zack.y - 24 + Math.sin(ang) * 18, st.scale, idx === 2 ? 0.56 : 0.42, {
            rot: ang,
            vx: Math.cos(ang) * st.spd,
            vy: Math.sin(ang) * (st.spd * 0.62),
            drag: 0.91,
            trailCount: idx === 2 ? 3 : 2
          });
          enemies.slice().forEach(e => {
            if (Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.2) < 265) {
              dealDamage(e, stats.atk * st.mult, Math.cos(baseAng) * (idx === 2 ? 235 : 95), idx === 2 ? -42 : -12, true);
            }
          });
        });
      });
      spawnPopup(zack.x, zack.y - 78, 'SERAPH CRESCENDO!', '#f43f5e', 17);
    },

    claire_sanctum_march(stats) {
      prepareClaireCast(0.56);
      // S2: Cathedral Grand Cross — 5 floor-planted winged crosses blooming in a true "+" sanctum cross formation!
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 48, 24, 14);
      zack.dir = tgt.x >= zack.x ? 1 : -1;
      playSfx('burst');
      const crossWaves = [
        { delay: 0.00, pts: [tgt], scale: 1.34, mult: 5.4 },
        { delay: 0.09, pts: [clampVfxPos(tgt.x - 108, tgt.y, 34, 18, 10), clampVfxPos(tgt.x + 108, tgt.y, 34, 18, 10)], scale: 1.16, mult: 4.5 },
        { delay: 0.18, pts: [clampVfxPos(tgt.x, tgt.y - 46, 34, 18, 10), clampVfxPos(tgt.x, tgt.y + 46, 34, 18, 10)], scale: 1.16, mult: 4.5 }
      ];
      crossWaves.forEach(w => {
        scheduleAction(w.delay, () => {
          playSfx('thunder');
          w.pts.forEach(pt => {
            spawnVfx('clairePillar', pt.x, pt.y + 18, w.scale, 0.66, { anchor: 'bottom', popIn: true });
          });
          scheduleAction(0.16, () => {
            screenShake = Math.max(screenShake, 14);
            w.pts.forEach(pt => {
              enemies.slice().forEach(e => {
                if (Math.hypot(e.x - pt.x, (e.y - pt.y) * 1.25) < 142) {
                  dealDamage(e, stats.atk * w.mult, 0, -48, true);
                }
              });
            });
          });
        });
      });
      spawnPopup(tgt.x, tgt.y - 84, 'GRAND CATHEDRAL CROSS!', '#fbbf24', 18);
    },

    claire_cathedral_rift(stats) {
      prepareClaireCast(0.60);
      // S3: Stained-Glass Sanctuary Eclipse — Holy triangle of 3 grounded cathedral crosses -> in-place Black-Sun shatter!
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 48, 22, 12);
      zack.dir = tgt.x >= zack.x ? 1 : -1;
      playSfx('burst');
      screenShake = Math.max(screenShake, 15);
      spawnVfx('claireAura', tgt.x, tgt.y + 6, 1.54, 0.84, { grounded: true, squishY: 0.48 });
      // 3 cathedral crosses in a balanced sanctuary triangle on the floor
      for (let k = 0; k < 3; k++) {
        const ang = (Math.PI * 2 * k) / 3 - Math.PI * 0.5;
        const pt = clampVfxPos(tgt.x + Math.cos(ang) * 108, tgt.y + Math.sin(ang) * 56, 34, 18, 10);
        scheduleAction(k * 0.055, () => {
          spawnVfx('clairePillar', pt.x, pt.y + 18, 1.14, 0.64, { anchor: 'bottom', popIn: true });
        });
      }
      enemies.forEach(e => {
        const d = Math.hypot(e.x - tgt.x, (e.y - tgt.y) * 1.25);
        if (!e.isBoss && !e.isTitanCore && !e.isTitanHand && isEnemyInCombatZone(e) && d < 220 && d > 18) {
          e.vx += ((tgt.x - e.x) / d) * 235;
          e.vy += ((tgt.y - e.y) / d) * 155;
        }
      });
      // In-place Black-Sun stained-glass eruption
      scheduleAction(0.24, () => {
        triggerHitstop(0.048, false);
        playSfx('meteor');
        screenShake = Math.max(screenShake, 20);
        spawnVfx('claireNova', tgt.x, tgt.y - 22, 1.58, 0.84, { popIn: true });
        spawnRelicSparks(tgt.x, tgt.y, '#fbbf24', 24, { rise: true });
        enemies.slice().forEach(e => {
          if (Math.hypot(e.x - tgt.x, (e.y - tgt.y) * 1.2) < 235) {
            dealDamage(e, stats.atk * 7.25, 0, -52, true);
          }
        });
      });
      spawnPopup(tgt.x, tgt.y - 90, 'CATHEDRAL ECLIPSE!', '#f43f5e', 19);
    },

    claire_seraph_aegis(stats) {
      prepareClaireCast(0.54);
      // S4: Seraph Rose-Halo & Twin Wing Cleave — 65% Shield + Overdrive + Lifesteal + -1.4s CDR + Twin Wing Arcs + 2 Flank Crosses!
      playSfx('shield');
      zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * 0.65));
      zack.shieldTimer = Math.max(zack.shieldTimer, 8.0);
      zack.shieldKind = 'claire';
      zack.lifestealTimer = Math.max(zack.lifestealTimer || 0, 6.0);
      state.overdriveTimer = Math.max(state.overdriveTimer || 0, 6.5);
      (getActiveHero().skills || []).forEach(s => { if (s.id !== 'claire_seraph_aegis') s.timer = Math.max(0, (s.timer || 0) - 1.4); });
      spawnVfx('claireAura', zack.x, zack.y + 6, 1.52, 0.88, { grounded: true, squishY: 0.48, followZack: true });
      // Symmetrical crimson-gold seraph wing arcs flaring left & right
      [0, Math.PI].forEach(ang => {
        spawnVfx('claireSlash', zack.x + Math.cos(ang) * 86, zack.y - 26, 1.22, 0.50, {
          rot: ang, vx: Math.cos(ang) * 420, vy: 0, drag: 0.89, trailCount: 2
        });
      });
      // 2 grounded sanctuary crosses rising cleanly on Claire's flanks
      [-108, 108].forEach((ox, idx) => {
        const pt = clampVfxPos(zack.x + ox, zack.y, 34, 18, 10);
        scheduleAction(0.06 + idx * 0.06, () => {
          spawnVfx('clairePillar', pt.x, pt.y + 18, 1.12, 0.64, { anchor: 'bottom', popIn: true });
        });
      });
      enemies.slice().forEach(e => {
        const d = Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.25);
        if (d < 220) {
          const ang = Math.atan2(e.y - zack.y, e.x - zack.x);
          dealDamage(e, stats.atk * 3.10, Math.cos(ang) * 265, Math.sin(ang) * 155, true);
        }
      });
      spawnPopup(zack.x, zack.y - 84, `SERAPH AEGIS +${fmtNum(zack.shieldHp)}`, '#fbbf24', 18);
    },

    claire_crimson_eclipse(stats) {
      prepareClaireCast(0.88);
      // S5: Crimson Seraph Eclipse — Twin greatsword eclipse sweep -> colossal in-place Black-Sun + 6-cross sanctuary crown!
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 48, 22, 12);
      zack.dir = tgt.x >= zack.x ? 1 : -1;
      screenShake = Math.max(screenShake, 20);
      relicFlash.alpha = Math.max(relicFlash.alpha || 0, 0.42);
      relicFlash.color = '#f43f5e';
      playResonanceSfx(3, true);
      spawnVfx('claireAura', tgt.x, tgt.y + 6, 1.76, 1.05, { grounded: true, squishY: 0.48 });
      // Twin opposing greatsword sweeps carving the eclipse halo
      [0.52, Math.PI - 0.52].forEach((ang, idx) => {
        scheduleAction(idx * 0.05, () => {
          spawnVfx('claireSlash', tgt.x - Math.cos(ang) * 82, tgt.y - 26 - Math.sin(ang) * 44, 1.38, 0.48, {
            rot: ang, vx: Math.cos(ang) * 540, vy: Math.sin(ang) * 310, drag: 0.90, trailCount: 3
          });
        });
      });
      // Climax in-place Black-Sun Solar Starburst + 6 cathedral crosses blooming in a crown
      scheduleAction(0.20, () => {
        triggerHitstop(0.075, true);
        screenShake = Math.max(screenShake, 26);
        playSfx('meteor');
        spawnVfx('claireNova', tgt.x, tgt.y - 24, 1.78, 0.96, { popIn: true });
        spawnRelicSparks(tgt.x, tgt.y, '#fbbf24', 30, { rise: true });
        const foes = getEnemiesInRange(285).slice(0, 6);
        for (let i = 0; i < 6; i++) {
          const ang = (Math.PI * 2 * i) / 6;
          const ep = foes[i]
            ? clampVfxPos(foes[i].x, foes[i].y, 26, 14, 8)
            : clampVfxPos(tgt.x + Math.cos(ang) * 126, tgt.y + Math.sin(ang) * 66, 26, 14, 8);
          scheduleAction(i * 0.04, () => {
            spawnVfx('clairePillar', ep.x, ep.y + 18, 1.18, 0.64, { anchor: 'bottom', popIn: true });
          });
        }
        getEnemiesInRange(290).slice(0, 6).forEach(e => {
          dealDamage(e, stats.atk * 8.95, 0, -60, true);
        });
      });
      spawnPopup(zack.x, zack.y - 96, 'CRIMSON SERAPH ECLIPSE!', '#f43f5e', 22);
    }
  },
  {
    claire_seraph_eclipse(hero, stats) {
      // CLAIRE (XMAS · CHRISTMAS 2026) TAG-IN: CRIMSON SERAPH ECLIPSE!
      zack.burstTimer = 0.92;
      zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * 0.52));
      zack.shieldTimer = Math.max(zack.shieldTimer, 7.0);
      zack.shieldKind = 'claire';
      zack.lifestealTimer = Math.max(zack.lifestealTimer || 0, 6.0);
      const rec = typeof ensureHeroRecord === 'function' ? ensureHeroRecord('claire') : state.heroProg[20];
      if (rec && rec.stars >= 4) {
        state.overdriveTimer = Math.max(state.overdriveTimer || 0, 7.5);
      }
      const rawT = findDensestTarget(205);
      const tgt = clampVfxPos(rawT.x, rawT.y, 46, 22, 12);
      screenShake = Math.max(screenShake, 24);
      relicFlash.alpha = Math.max(relicFlash.alpha || 0, 0.44);
      relicFlash.color = '#f43f5e';
      playResonanceSfx(3, true);
      spawnVfx('claireAura', zack.x, zack.y + 6, 1.66, 0.84, { grounded: true, squishY: 0.48, followZack: true });
      spawnVfx('claireNova', tgt.x, tgt.y - 24, 1.76, 0.92, { popIn: true });
      // Twin entry seraph wing slashes
      [0, Math.PI].forEach(ang => {
        spawnVfx('claireSlash', zack.x + Math.cos(ang) * 86, zack.y - 26, 1.30, 0.52, {
          rot: ang, vx: Math.cos(ang) * 460, vy: 0, drag: 0.90, trailCount: 3
        });
      });
      spawnRelicSparks(tgt.x, tgt.y, '#fbbf24', 28, { rise: true });
      spawnPopup(zack.x, zack.y - 96, hero.entryTitle || 'CRIMSON SERAPH ECLIPSE!', hero.entryColor || '#f43f5e', 22);
      scheduleAction(0.20, () => {
        screenShake = Math.max(screenShake, 24);
        playSfx('meteor');
        getEnemiesInRange(290).slice(0, 6).forEach((e, idx) => {
          const ep = clampVfxPos(e.x, e.y, 24, 14, 8);
          scheduleAction(idx * 0.035, () => {
            spawnVfx('clairePillar', ep.x, ep.y + 18, e.isBoss ? 1.34 : 1.18, 0.62, { anchor: 'bottom', popIn: true });
          });
        });
        enemies.slice().forEach(e => {
          const ang = Math.atan2(e.y - tgt.y, e.x - tgt.x);
          dealDamage(e, stats.atk * 9.85, Math.cos(ang) * 290, Math.sin(ang) * 170, true);
        });
      });
    }
  });
})();
