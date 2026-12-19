// Lyra (LR+) skill kit and tag-entry burst — True Long-Range Starlight Archer (Zero-Drag Flying Arrows & Distant Sky-Portals).
'use strict';

(function registerLyraLRPlusKit() {
  function prepareLyraCast(burstDur) {
    zack.state = 'burst'; zack.frame = 0; zack.animTimer = 0; zack.burstTimer = burstDur;
    const target = findNearestEnemy(zack.x, zack.y, 290) || findNearestEnemy();
    const baseAng = target ? Math.atan2(target.y - zack.y, target.x - zack.x) : (zack.dir > 0 ? 0 : Math.PI);
    if (target) zack.dir = target.x >= zack.x ? 1 : -1;
    const dist = target ? Math.max(150, Math.min(240, Math.hypot(target.x - zack.x, target.y - zack.y))) : 185;
    const pt = clampVfxPos(zack.x + Math.cos(baseAng) * dist, zack.y + Math.sin(baseAng) * dist, 38, 18, 10);
    return { baseAng, tx: pt.x, ty: pt.y };
  }

  function shootStarArrow(ang, scale = 0.96, speed = 680, dur = 0.46) {
    spawnVfx('lyraSlash', zack.x + Math.cos(ang) * 42, zack.y - 26 + Math.sin(ang) * 16, scale, dur, {
      rot: ang,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * (speed * 0.62),
      drag: 1,
      trailCount: 2,
      allowOnHero: true
    });
  }

  registerHeroSkills({
    lyra_star_pierce(stats) {
      const { baseAng } = prepareLyraCast(0.44);
      // S1: Starlight Triple-Shot — 3 zero-drag arrows flying cleanly from Lyra's bow all the way across the enemy frontline!
      playSfx('kunai');
      screenShake = Math.max(screenShake, 10);
      [-0.14, 0, 0.14].forEach((off, idx) => {
        scheduleAction(idx * 0.055, () => {
          shootStarArrow(baseAng + off, idx === 1 ? 1.06 : 0.94, 700, 0.46);
          if (idx > 0) playSfx('kunai');
        });
      });
      scheduleAction(0.16, () => {
        enemies.slice().forEach(e => {
          if (Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.2) < 285) {
            dealDamage(e, stats.atk * 5.6, Math.cos(baseAng) * 175, -18, true);
          }
        });
      });
      spawnPopup(zack.x, zack.y - 78, 'STARLIGHT PIERCE!', '#a5b4fc', 17);
    },

    lyra_constellation_volley(stats) {
      const { baseAng } = prepareLyraCast(0.52);
      // S2: Distant Sky-Portal Rain — Lyra looses a skyward marker arrow, triggering 3 distant sky-portal arrow showers over foes!
      playSfx('kunai');
      shootStarArrow(baseAng, 1.02, 740, 0.42);
      const foes = getEnemiesInRange(285);
      const steps = [
        { dist: 155, scale: 1.18, delay: 0.08 },
        { dist: 215, scale: 1.22, delay: 0.18 },
        { dist: 270, scale: 1.28, delay: 0.28 }
      ];
      steps.forEach((st, idx) => {
        const ref = foes.length > idx ? foes[idx] : null;
        const pt = clampVfxPos(
          ref ? ref.x : zack.x + Math.cos(baseAng) * st.dist,
          ref ? ref.y : zack.y + Math.sin(baseAng) * st.dist * 0.72,
          38, 18, 10
        );
        scheduleAction(st.delay, () => {
          spawnVfx('lyraPillar', pt.x, pt.y + 18, st.scale, 0.74, { anchor: 'bottom' });
          playSfx('kunai');
          scheduleAction(0.24, () => {
            screenShake = Math.max(screenShake, 13);
            enemies.slice().forEach(e => {
              if (Math.hypot(e.x - pt.x, (e.y - pt.y) * 1.25) < 148) {
                dealDamage(e, stats.atk * 5.8, Math.cos(baseAng) * 125, -34, true);
              }
            });
          });
        });
      });
      spawnPopup(zack.x, zack.y - 82, 'CONSTELLATION VOLLEY!', '#a5b4fc', 18);
    },

    lyra_meteor_rain(stats) {
      prepareLyraCast(0.54);
      // S3: Piercing Starlight Sniper — 1 high-velocity arrow streaks across the screen to the densest cluster, bursting into Starlight Compass on hit!
      const raw = findDensestTarget(235);
      const tgt = clampVfxPos(raw.x, raw.y, 44, 22, 12, 130);
      const aimAng = Math.atan2(tgt.y - zack.y, tgt.x - zack.x);
      zack.dir = tgt.x >= zack.x ? 1 : -1;
      const dist = Math.hypot(tgt.x - zack.x, tgt.y - zack.y);
      const spd = 760;
      const flightTime = Math.max(0.14, Math.min(0.32, (dist - 42) / spd));
      playSfx('kunai');
      shootStarArrow(aimAng, 1.16, spd, flightTime + 0.14);
      scheduleAction(flightTime, () => {
        playSfx('burst');
        screenShake = Math.max(screenShake, 18);
        spawnVfx('lyraAura', tgt.x, tgt.y + 6, 1.38, 0.72, { grounded: true, squishY: 0.48 });
        spawnVfx('lyraNova', tgt.x, tgt.y - 22, 1.44, 0.78, { popIn: true });
        enemies.slice().forEach(e => {
          if (Math.hypot(e.x - tgt.x, (e.y - tgt.y) * 1.2) < 230) {
            dealDamage(e, stats.atk * 6.8, Math.cos(aimAng) * 160, -38, true);
          }
        });
      });
      spawnPopup(tgt.x, tgt.y - 84, 'STARLIGHT SNIPER!', '#a5b4fc', 18);
    },

    lyra_astral_lock(stats) {
      const { baseAng } = prepareLyraCast(0.46);
      // S4: Celestial Step Shot — 58% Shield + 5s Overdrive + -1.5s CDR + 3 long-range scatter arrows flying away cleanly!
      playSfx('shield');
      zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * 0.58));
      zack.shieldTimer = Math.max(zack.shieldTimer, 7.5);
      zack.shieldKind = 'lyra';
      state.overdriveTimer = Math.max(state.overdriveTimer || 0, 5.0);
      (getActiveHero().skills || []).forEach(s => { if (s.id !== 'lyra_astral_lock') s.timer = Math.max(0, (s.timer || 0) - 1.5); });
      [-0.32, 0, 0.32].forEach(off => {
        shootStarArrow(baseAng + off, 0.94, 720, 0.44);
      });
      scheduleAction(0.14, () => {
        enemies.slice().forEach(e => {
          if (Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.2) < 260) {
            dealDamage(e, stats.atk * 3.2, Math.cos(baseAng) * 210, -22, true);
          }
        });
      });
      spawnPopup(zack.x, zack.y - 84, 'CELESTIAL LOCK · CDR!', '#a5b4fc', 18);
    },

    lyra_nova_barrage(stats) {
      prepareLyraCast(0.84);
      // S5: STARLIGHT NEBULA BARRAGE — Rapid 5-arrow flying fan streaks across arena -> distant Starlight Compass + 2 sky-portals over foes!
      const raw = findDensestTarget(235);
      const tgt = clampVfxPos(raw.x, raw.y, 46, 22, 12, 130);
      const aimAng = Math.atan2(tgt.y - zack.y, tgt.x - zack.x);
      zack.dir = tgt.x >= zack.x ? 1 : -1;
      playResonanceSfx(3, false);
      // 5 zero-drag arrows flying cleanly across the entire enemy formation
      [-0.36, -0.18, 0, 0.18, 0.36].forEach((off, idx) => {
        scheduleAction(idx * 0.038, () => {
          shootStarArrow(aimAng + off, idx === 2 ? 1.18 : 0.96, 760, 0.46);
          playSfx('kunai');
        });
      });
      // Distant sky-portals & Starlight Compass erupting right on the enemy cluster
      scheduleAction(0.24, () => {
        triggerHitstop(0.062, true);
        relicFlash.alpha = 0.34; relicFlash.color = '#a5b4fc';
        screenShake = Math.max(screenShake, 22);
        playSfx('meteor');
        spawnVfx('lyraAura', tgt.x, tgt.y + 6, 1.58, 0.90, { grounded: true, squishY: 0.48 });
        spawnVfx('lyraNova', tgt.x, tgt.y - 24, 1.60, 0.88, { popIn: true });
        [-126, 126].forEach((ox, idx) => {
          const fl = clampVfxPos(tgt.x + ox, tgt.y + (idx === 0 ? -16 : 16), 38, 18, 10, 120);
          scheduleAction(0.05 + idx * 0.06, () => {
            spawnVfx('lyraPillar', fl.x, fl.y + 18, 1.24, 0.76, { anchor: 'bottom' });
          });
        });
        spawnRelicSparks(tgt.x, tgt.y, '#c7d2fe', 26, { rise: true });
        getEnemiesInRange(290).slice(0, 8).forEach(e => {
          dealDamage(e, stats.atk * 9.2, Math.cos(aimAng) * 180, -52, true);
        });
      });
      spawnPopup(zack.x, zack.y - 94, 'STARLIGHT NEBULA BARRAGE!', '#a5b4fc', 22);
    }
  },
  {
    lyra_nova_barrage(hero, stats) {
      // LYRA (LR+) TAG-IN: STARLIGHT NEBULA BARRAGE!
      zack.burstTimer = 0.90;
      zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * 0.50));
      zack.shieldTimer = Math.max(zack.shieldTimer, 7.0);
      zack.shieldKind = 'lyra';
      const rec = typeof ensureHeroRecord === 'function' ? ensureHeroRecord('lyra') : state.heroProg[12];
      if (rec && rec.stars >= 4) {
        state.overdriveTimer = Math.max(state.overdriveTimer || 0, 7.5);
      }
      const rawT = findDensestTarget(235);
      const tgt = clampVfxPos(rawT.x, rawT.y, 46, 22, 12, 130);
      const aimAng = Math.atan2(tgt.y - zack.y, tgt.x - zack.x);
      playResonanceSfx(3, false);
      screenShake = Math.max(screenShake, 20);
      [-0.24, 0, 0.24].forEach((off, idx) => {
        scheduleAction(idx * 0.04, () => {
          shootStarArrow(aimAng + off, idx === 1 ? 1.14 : 0.96, 760, 0.46);
        });
      });
      spawnRelicSparks(tgt.x, tgt.y, '#c7d2fe', 24, { implode: true });
      spawnPopup(zack.x, zack.y - 96, hero.entryTitle || 'STARLIGHT NEBULA BARRAGE!', hero.entryColor || '#a5b4fc', 22);
      scheduleAction(0.22, () => {
        screenShake = Math.max(screenShake, 22);
        playSfx('meteor');
        spawnVfx('lyraAura', tgt.x, tgt.y + 6, 1.54, 0.86, { grounded: true, squishY: 0.48 });
        spawnVfx('lyraNova', tgt.x, tgt.y - 24, 1.58, 0.86, { popIn: true });
        getEnemiesInRange(290).slice(0, 3).forEach((e, idx) => {
          const ep = clampVfxPos(e.x, e.y, 26, 14, 8, 120);
          scheduleAction(idx * 0.06, () => {
            spawnVfx('lyraPillar', ep.x, ep.y + 18, 1.20, 0.74, { anchor: 'bottom' });
          });
        });
        enemies.slice().forEach(e => {
          const ang = Math.atan2(e.y - tgt.y, e.x - tgt.x);
          dealDamage(e, stats.atk * 9.8, Math.cos(ang) * 270, Math.sin(ang) * 160, true);
        });
      });
    }
  });
})();
