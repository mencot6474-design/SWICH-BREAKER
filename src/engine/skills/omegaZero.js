// Omega-Zero (GOD) skill kit and tag-entry burst — Clean Colossal Space-Rift & Event-Horizon Archetype (Zero Clutter, Heavy GOD Impact).
'use strict';

(function registerOmegaZeroGODKit() {
  function prepareApexCast(burstDur) {
    zack.state = 'burst'; zack.frame = 0; zack.animTimer = 0; zack.burstTimer = burstDur;
    const target = findNearestEnemy(zack.x, zack.y, 265) || findNearestEnemy();
    const baseAng = target ? Math.atan2(target.y - zack.y, target.x - zack.x) : (zack.dir > 0 ? 0 : Math.PI);
    if (target) zack.dir = target.x >= zack.x ? 1 : -1;
    const dist = target ? Math.min(205, Math.hypot(target.x - zack.x, target.y - zack.y)) : 120;
    const pt = clampVfxPos(zack.x + Math.cos(baseAng) * dist, zack.y + Math.sin(baseAng) * dist, 38, 18, 10);
    return { baseAng, tx: pt.x, ty: pt.y };
  }

  registerHeroSkills({
    omega_blade(stats) {
      const { baseAng } = prepareApexCast(0.48);
      // S1: Single Colossal Space-Tear — 1 clean, massive spatial rift slicing outward (zero overlapping clutter)!
      playSfx('burst');
      screenShake = Math.max(screenShake, 16);
      spawnVfx('omegaSlash', zack.x + Math.cos(baseAng) * 52, zack.y - 24 + Math.sin(baseAng) * 20, 1.50, 0.56, {
        rot: baseAng,
        vx: Math.cos(baseAng) * 600,
        vy: Math.sin(baseAng) * 360,
        drag: 0.90,
        trailCount: 2
      });
      scheduleAction(0.14, () => {
        playSfx('lightning');
        enemies.slice().forEach(e => {
          if (Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.2) < 270) {
            dealDamage(e, stats.atk * 6.8, Math.cos(baseAng) * 215, -24, true);
          }
        });
      });
      spawnPopup(zack.x, zack.y - 82, 'AETHER SPACE-TEAR!', '#e879f9', 18);
    },

    omega_thunder(stats) {
      const { baseAng } = prepareApexCast(0.56);
      // S2: 3 Heavy Escalating Void Tornadoes — Wide-spaced, growing 1.18 -> 1.36 -> 1.58 so every tornado reads crisp!
      playSfx('lightning');
      const steps = [
        { dist: 102, scale: 1.18, delay: 0.00, mult: 5.4, shake: 15 },
        { dist: 170, scale: 1.36, delay: 0.11, mult: 6.2, shake: 18 },
        { dist: 236, scale: 1.58, delay: 0.22, mult: 7.4, shake: 22 }
      ];
      steps.forEach(st => {
        const pt = clampVfxPos(zack.x + Math.cos(baseAng) * st.dist, zack.y + Math.sin(baseAng) * st.dist * 0.76, 38, 18, 10);
        scheduleAction(st.delay, () => {
          spawnVfx('omegaPillar', pt.x, pt.y + 14, st.scale, 0.66, { anchor: 'bottom', popIn: true });
          playSfx('lightning');
          scheduleAction(0.16, () => {
            screenShake = Math.max(screenShake, st.shake);
            enemies.slice().forEach(e => {
              if (Math.hypot(e.x - pt.x, (e.y - pt.y) * 1.25) < 150) {
                dealDamage(e, stats.atk * st.mult, Math.cos(baseAng) * 150, -48, true);
              }
            });
          });
        });
      });
      spawnPopup(zack.x, zack.y - 84, 'VOID TORNADO!', '#e879f9', 18);
    },

    omega_chrono(stats) {
      prepareApexCast(0.60);
      // S3: Gravity Silence -> Event-Horizon Snap — Clean astrolabe floor pull, then 1 massive unobstructed Black Hole!
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 50, 24, 14);
      zack.dir = tgt.x >= zack.x ? 1 : -1;
      playSfx('smoke');
      screenShake = Math.max(screenShake, 14);
      spawnVfx('omegaAura', tgt.x, tgt.y + 6, 1.66, 0.92, { grounded: true, squishY: 0.48 });
      spawnRelicSparks(tgt.x, tgt.y, '#c084fc', 24, { implode: true });
      enemies.forEach(e => {
        const d = Math.hypot(e.x - tgt.x, (e.y - tgt.y) * 1.25);
        if (!e.isBoss && !e.isTitanCore && !e.isTitanHand && isEnemyInCombatZone(e) && d < 230 && d > 18) {
          e.vx += ((tgt.x - e.x) / d) * 245;
          e.vy += ((tgt.y - e.y) / d) * 160;
        }
      });
      scheduleAction(0.26, () => {
        triggerHitstop(0.058, false);
        playSfx('meteor');
        screenShake = Math.max(screenShake, 23);
        spawnVfx('omegaNova', tgt.x, tgt.y - 24, 1.80, 0.88, { popIn: true });
        enemies.slice().forEach(e => {
          if (Math.hypot(e.x - tgt.x, (e.y - tgt.y) * 1.2) < 245) {
            dealDamage(e, stats.atk * 7.8, 0, -44, true);
          }
        });
      });
      spawnPopup(tgt.x, tgt.y - 88, 'EVENT HORIZON!', '#ffd95a', 19);
    },

    omega_singularity(stats) {
      prepareApexCast(0.52);
      // S4: Astrolabe Sovereign Barrier — 68% Shield + 6.5s Overdrive + 1 grand regal astrolabe floor seal (clean, no orbit clutter)!
      playSfx('shield');
      zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * 0.68));
      zack.shieldTimer = Math.max(zack.shieldTimer, 8.5);
      zack.shieldKind = 'omega_zero';
      state.overdriveTimer = Math.max(state.overdriveTimer || 0, 6.5);
      screenShake = Math.max(screenShake, 15);
      spawnVfx('omegaAura', zack.x, zack.y + 4, 1.70, 0.90, { grounded: true, squishY: 0.48, followZack: true });
      spawnRelicSparks(zack.x, zack.y, '#ffd95a', 22, { rise: true });
      scheduleAction(0.14, () => {
        enemies.slice().forEach(e => {
          if (Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.25) < 250) {
            const ang = Math.atan2(e.y - zack.y, e.x - zack.x);
            dealDamage(e, stats.atk * 5.8, Math.cos(ang) * 260, -32, true);
          }
        });
      });
      spawnPopup(zack.x, zack.y - 88, 'DIVINE SINGULARITY!', '#e879f9', 19);
    },

    omega_genesis(stats) {
      prepareApexCast(0.86);
      // S5: JUDGMENT OF CREATION — Calm astrolabe implosion -> heavy hitstop -> COLOSSAL Event Horizon + 2 tall wide-flank tornadoes!
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 52, 24, 14);
      zack.dir = tgt.x >= zack.x ? 1 : -1;
      playResonanceSfx(3, true);
      screenShake = Math.max(screenShake, 16);
      spawnVfx('omegaAura', tgt.x, tgt.y + 6, 1.94, 1.12, { grounded: true, squishY: 0.48 });
      spawnRelicSparks(tgt.x, tgt.y, '#e879f9', 30, { implode: true });
      // Pull into singularity during calm anticipation beat
      enemies.forEach(e => {
        const d = Math.hypot(e.x - tgt.x, (e.y - tgt.y) * 1.25);
        if (!e.isBoss && !e.isTitanCore && !e.isTitanHand && isEnemyInCombatZone(e) && d < 250 && d > 18) {
          e.vx += ((tgt.x - e.x) / d) * 260;
          e.vy += ((tgt.y - e.y) / d) * 165;
        }
      });
      // Climax Event-Horizon Catastrophe
      scheduleAction(0.26, () => {
        triggerHitstop(0.095, true);
        relicFlash.alpha = 0.48; relicFlash.color = '#e879f9';
        screenShake = Math.max(screenShake, 30);
        playSfx('meteor');
        spawnVfx('omegaNova', tgt.x, tgt.y - 28, 2.15, 1.05, { popIn: true });
        spawnRelicSparks(tgt.x, tgt.y, '#ffd95a', 34, { speedMin: 180, speedMax: 440 });
        [-140, 140].forEach((ox, idx) => {
          const fl = clampVfxPos(tgt.x + ox, tgt.y + (idx === 0 ? -16 : 16), 38, 18, 10);
          scheduleAction(0.06 + idx * 0.05, () => {
            spawnVfx('omegaPillar', fl.x, fl.y + 14, 1.40, 0.72, { anchor: 'bottom', popIn: true });
          });
        });
        enemies.slice().forEach(e => dealDamage(e, stats.atk * 11.0, 260 * zack.dir, -68, true));
      });
      spawnPopup(zack.x, zack.y - 98, 'JUDGMENT OF CREATION!', '#e879f9', 24);
    }
  },
  {
    omega_genesis(hero, stats) {
      // OMEGA-ZERO (GOD) TAG-IN: GENESIS SINGULARITY!
      zack.burstTimer = 0.94;
      zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * 0.58));
      zack.shieldTimer = Math.max(zack.shieldTimer, 7.5);
      zack.shieldKind = 'omega_zero';
      const hp = state.heroProg[8];
      if (hp && hp.stars >= 2) {
        (hero.skills || []).forEach(sk => { sk.timer = Math.max(0, (sk.timer || 0) - 1.8); });
      }
      const rawT = findDensestTarget(210);
      const tgt = clampVfxPos(rawT.x, rawT.y, 50, 24, 14);
      playResonanceSfx(3, true);
      spawnVfx('omegaAura', tgt.x, tgt.y + 6, 1.90, 1.08, { grounded: true, squishY: 0.48 });
      spawnRelicSparks(tgt.x, tgt.y, '#e879f9', 30, { implode: true });
      spawnPopup(zack.x, zack.y - 98, hero.entryTitle || 'GENESIS SINGULARITY!', hero.entryColor || '#e879f9', 24);
      scheduleAction(0.22, () => {
        triggerHitstop(0.085, true);
        relicFlash.alpha = Math.max(relicFlash.alpha || 0, 0.46);
        relicFlash.color = '#e879f9';
        screenShake = Math.max(screenShake, 30);
        playSfx('meteor');
        spawnVfx('omegaNova', tgt.x, tgt.y - 28, 2.12, 1.02, { popIn: true });
        [-142, 142].forEach((ox, idx) => {
          const fl = clampVfxPos(tgt.x + ox, tgt.y + (idx === 0 ? -16 : 16), 38, 18, 10);
          spawnVfx('omegaPillar', fl.x, fl.y + 14, 1.38, 0.68, { anchor: 'bottom', popIn: true });
        });
        enemies.slice().forEach(e => {
          const ang = Math.atan2(e.y - tgt.y, e.x - tgt.x);
          dealDamage(e, stats.atk * 11.4, Math.cos(ang) * 340, Math.sin(ang) * 200, true);
        });
      });
    }
  });
})();
