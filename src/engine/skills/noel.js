// Noel (XMAS · Christmas 2026 Limited) skill kit and tag-entry burst — Clean Absolute-Zero Void-Frost & Spatial Ice-Shatter Archetype (Zero Clutter).
'use strict';

(function registerNoelXmasKit() {
  function prepareNoelCast(burstDur) {
    zack.state = 'burst'; zack.frame = 0; zack.animTimer = 0; zack.burstTimer = burstDur;
    const target = findNearestEnemy(zack.x, zack.y, 265) || findNearestEnemy();
    const baseAng = target ? Math.atan2(target.y - zack.y, target.x - zack.x) : (zack.dir > 0 ? 0 : Math.PI);
    if (target) zack.dir = target.x >= zack.x ? 1 : -1;
    const dist = target ? Math.min(205, Math.hypot(target.x - zack.x, target.y - zack.y)) : 120;
    const pt = clampVfxPos(zack.x + Math.cos(baseAng) * dist, zack.y + Math.sin(baseAng) * dist, 38, 18, 10);
    return { baseAng, tx: pt.x, ty: pt.y };
  }

  registerHeroSkills({
    noel_void_lance(stats) {
      const { baseAng } = prepareNoelCast(0.48);
      // S1: 1-2 Void-Frost Piercer — Crisp opening singularity spear -> 0.16s beat -> colossal shattering void lance (always outward)!
      playSfx('kunai');
      screenShake = Math.max(screenShake, 12);
      const ang1 = baseAng - 0.08;
      spawnVfx('noelSlash', zack.x + Math.cos(ang1) * 48, zack.y - 24 + Math.sin(ang1) * 16, 1.24, 0.40, {
        rot: ang1, vx: Math.cos(ang1) * 600, vy: Math.sin(ang1) * 350, drag: 0.91, trailCount: 2
      });
      scheduleAction(0.08, () => {
        enemies.slice().forEach(e => {
          if (Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.2) < 265) {
            dealDamage(e, stats.atk * 1.95, Math.cos(baseAng) * 85, 0, true);
          }
        });
      });
      scheduleAction(0.16, () => {
        playSfx('burst');
        screenShake = Math.max(screenShake, 18);
        spawnVfx('noelSlash', zack.x + Math.cos(baseAng) * 52, zack.y - 24 + Math.sin(baseAng) * 18, 1.56, 0.54, {
          rot: baseAng, vx: Math.cos(baseAng) * 690, vy: Math.sin(baseAng) * 400, drag: 0.90, trailCount: 3
        });
        enemies.slice().forEach(e => {
          if (Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.2) < 275) {
            dealDamage(e, stats.atk * 3.15, Math.cos(baseAng) * 225, -32, true);
          }
        });
      });
      spawnPopup(zack.x, zack.y - 82, 'VOID-FROST LANCE!', '#c084fc', 18);
    },

    noel_glacial_march(stats) {
      prepareNoelCast(0.56);
      // S2: Three Grand Snowflake Glaciers — 3 large wide-spaced ice-crystal eruptions (left, right, colossal center), zero overlap!
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 50, 24, 14);
      zack.dir = tgt.x >= zack.x ? 1 : -1;
      playSfx('burst');
      const glaciers = [
        { pt: clampVfxPos(tgt.x - 132, tgt.y - 16, 38, 18, 10), delay: 0.00, scale: 1.32, mult: 4.8 },
        { pt: clampVfxPos(tgt.x + 132, tgt.y + 16, 38, 18, 10), delay: 0.10, scale: 1.32, mult: 4.8 },
        { pt: tgt,                                               delay: 0.21, scale: 1.58, mult: 6.4 }
      ];
      glaciers.forEach((g, idx) => {
        scheduleAction(g.delay, () => {
          spawnVfx('noelPillar', g.pt.x, g.pt.y + 18, g.scale, 0.68, { anchor: 'bottom', popIn: true });
          playSfx('thunder');
          scheduleAction(0.16, () => {
            screenShake = Math.max(screenShake, idx === 2 ? 21 : 15);
            enemies.slice().forEach(e => {
              if (Math.hypot(e.x - g.pt.x, (e.y - g.pt.y) * 1.25) < (idx === 2 ? 175 : 148)) {
                dealDamage(e, stats.atk * g.mult, 0, -48, true);
              }
            });
          });
        });
      });
      spawnPopup(tgt.x, tgt.y - 86, 'GLACIAL SINGULARITY!', '#a855f7', 18);
    },

    noel_eclipse_rift(stats) {
      prepareNoelCast(0.60);
      // S3: Absolute-Zero Stillness -> Spatial Ice-Shatter — Clean moon-crystal floor pull -> hitstop -> 1 massive unobstructed frost supernova!
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 50, 24, 14);
      zack.dir = tgt.x >= zack.x ? 1 : -1;
      playSfx('smoke');
      screenShake = Math.max(screenShake, 14);
      spawnVfx('noelAura', tgt.x, tgt.y + 6, 1.70, 0.94, { grounded: true, squishY: 0.48 });
      spawnRelicSparks(tgt.x, tgt.y, '#c084fc', 24, { implode: true });
      enemies.forEach(e => {
        const d = Math.hypot(e.x - tgt.x, (e.y - tgt.y) * 1.25);
        if (!e.isBoss && !e.isTitanCore && !e.isTitanHand && isEnemyInCombatZone(e) && d < 235 && d > 18) {
          e.vx += ((tgt.x - e.x) / d) * 245;
          e.vy += ((tgt.y - e.y) / d) * 160;
        }
      });
      scheduleAction(0.26, () => {
        triggerHitstop(0.062, false);
        playSfx('meteor');
        screenShake = Math.max(screenShake, 23);
        spawnVfx('noelNova', tgt.x, tgt.y - 24, 1.88, 0.94, { popIn: true });
        enemies.slice().forEach(e => {
          if (Math.hypot(e.x - tgt.x, (e.y - tgt.y) * 1.2) < 245) {
            dealDamage(e, stats.atk * 7.6, 0, -48, true);
          }
        });
      });
      spawnPopup(tgt.x, tgt.y - 88, 'FROST ECLIPSE SHATTER!', '#c084fc', 19);
    },

    noel_solstice_orbit(stats) {
      prepareNoelCast(0.52);
      // S4: Celestial Solstice Halo — 65% Shield + 6.5s Overdrive + 6.0s Lifesteal + -1.4s CDR + grand moon-crystal seal & 1 towering glacier (no orbit clutter)!
      playSfx('shield');
      zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * 0.65));
      zack.shieldTimer = Math.max(zack.shieldTimer, 8.0);
      zack.shieldKind = 'noel';
      zack.lifestealTimer = Math.max(zack.lifestealTimer || 0, 6.0);
      state.overdriveTimer = Math.max(state.overdriveTimer || 0, 6.5);
      (getActiveHero().skills || []).forEach(s => { if (s.id !== 'noel_solstice_orbit') s.timer = Math.max(0, (s.timer || 0) - 1.4); });
      screenShake = Math.max(screenShake, 15);
      spawnVfx('noelAura', zack.x, zack.y + 6, 1.72, 0.92, { grounded: true, squishY: 0.48, followZack: true });
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 44, 20, 12);
      spawnVfx('noelPillar', tgt.x, tgt.y + 18, 1.48, 0.70, { anchor: 'bottom', popIn: true });
      spawnRelicSparks(zack.x, zack.y, '#93c5fd', 20, { rise: true });
      scheduleAction(0.16, () => {
        enemies.slice().forEach(e => {
          const d = Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.25);
          if (d < 250) {
            const ang = Math.atan2(e.y - zack.y, e.x - zack.x);
            dealDamage(e, stats.atk * 3.45, Math.cos(ang) * 260, -32, true);
          }
        });
      });
      spawnPopup(zack.x, zack.y - 86, `SOLSTICE HALO +${fmtNum(zack.shieldHp)}`, '#c084fc', 18);
    },

    noel_absolute_zero(stats) {
      prepareNoelCast(0.86);
      // S5: ABSOLUTE ZERO SINGULARITY — Celestial seal + 1 colossal outward void lance -> 0.10s freeze hitstop -> GIANT frost supernova + 2 towering glaciers!
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 52, 24, 14);
      const aimAng = Math.atan2(tgt.y - zack.y, tgt.x - zack.x);
      zack.dir = tgt.x >= zack.x ? 1 : -1;
      playResonanceSfx(3, true);
      screenShake = Math.max(screenShake, 18);
      spawnVfx('noelAura', tgt.x, tgt.y + 6, 1.98, 1.14, { grounded: true, squishY: 0.48 });
      spawnVfx('noelSlash', zack.x + Math.cos(aimAng) * 52, zack.y - 24 + Math.sin(aimAng) * 18, 1.66, 0.50, {
        rot: aimAng, vx: Math.cos(aimAng) * 700, vy: Math.sin(aimAng) * 400, drag: 0.90, trailCount: 3
      });
      spawnRelicSparks(tgt.x, tgt.y, '#c084fc', 28, { implode: true });
      // Climax Absolute-Zero Freeze Shatter
      scheduleAction(0.26, () => {
        triggerHitstop(0.10, true);
        relicFlash.alpha = 0.48; relicFlash.color = '#c084fc';
        screenShake = Math.max(screenShake, 30);
        playSfx('meteor');
        spawnVfx('noelNova', tgt.x, tgt.y - 28, 2.20, 1.06, { popIn: true });
        spawnRelicSparks(tgt.x, tgt.y, '#93c5fd', 34, { speedMin: 180, speedMax: 440 });
        [-146, 146].forEach((ox, idx) => {
          const fl = clampVfxPos(tgt.x + ox, tgt.y + (idx === 0 ? -16 : 16), 38, 18, 10);
          scheduleAction(0.06 + idx * 0.05, () => {
            spawnVfx('noelPillar', fl.x, fl.y + 18, 1.46, 0.72, { anchor: 'bottom', popIn: true });
          });
        });
        getEnemiesInRange(290).slice(0, 8).forEach(e => {
          dealDamage(e, stats.atk * 9.20, 0, -64, true);
        });
      });
      spawnPopup(zack.x, zack.y - 98, 'ABSOLUTE ZERO SINGULARITY!', '#c084fc', 24);
    }
  },
  {
    noel_zero_singularity(hero, stats) {
      // NOEL (XMAS · CHRISTMAS 2026) TAG-IN: ABSOLUTE ZERO SINGULARITY!
      zack.burstTimer = 0.92;
      zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * 0.52));
      zack.shieldTimer = Math.max(zack.shieldTimer, 7.0);
      zack.shieldKind = 'noel';
      zack.lifestealTimer = Math.max(zack.lifestealTimer || 0, 6.0);
      const rec = typeof ensureHeroRecord === 'function' ? ensureHeroRecord('noel') : state.heroProg[19];
      if (rec && rec.stars >= 4) {
        state.overdriveTimer = Math.max(state.overdriveTimer || 0, 7.5);
      }
      const rawT = findDensestTarget(205);
      const tgt = clampVfxPos(rawT.x, rawT.y, 50, 24, 14);
      const aimAng = Math.atan2(tgt.y - zack.y, tgt.x - zack.x);
      playResonanceSfx(3, true);
      spawnVfx('noelAura', tgt.x, tgt.y + 6, 1.92, 1.10, { grounded: true, squishY: 0.48 });
      spawnVfx('noelSlash', zack.x + Math.cos(aimAng) * 52, zack.y - 24 + Math.sin(aimAng) * 18, 1.62, 0.48, {
        rot: aimAng, vx: Math.cos(aimAng) * 680, vy: Math.sin(aimAng) * 390, drag: 0.90, trailCount: 3
      });
      spawnRelicSparks(tgt.x, tgt.y, '#93c5fd', 28, { implode: true });
      spawnPopup(zack.x, zack.y - 98, hero.entryTitle || 'ABSOLUTE ZERO SINGULARITY!', hero.entryColor || '#c084fc', 24);
      scheduleAction(0.22, () => {
        triggerHitstop(0.088, true);
        relicFlash.alpha = Math.max(relicFlash.alpha || 0, 0.46);
        relicFlash.color = '#c084fc';
        screenShake = Math.max(screenShake, 30);
        playSfx('meteor');
        spawnVfx('noelNova', tgt.x, tgt.y - 28, 2.16, 1.04, { popIn: true });
        [-146, 146].forEach((ox, idx) => {
          const fl = clampVfxPos(tgt.x + ox, tgt.y + (idx === 0 ? -16 : 16), 38, 18, 10);
          spawnVfx('noelPillar', fl.x, fl.y + 18, 1.44, 0.70, { anchor: 'bottom', popIn: true });
        });
        enemies.slice().forEach(e => {
          const ang = Math.atan2(e.y - tgt.y, e.x - tgt.x);
          dealDamage(e, stats.atk * 9.95, Math.cos(ang) * 310, Math.sin(ang) * 180, true);
        });
      });
    }
  });
})();
