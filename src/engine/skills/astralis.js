// Astralis (LR+) skill kit and tag-entry burst — Radiant Cyber X-Cuts & 3-Stage Orbital Satellite Cannon Archetype.
'use strict';

(function registerAstralisLRKit() {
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
    astralis_rift(stats) {
      const { baseAng, tx, ty } = prepareApexCast(0.44);
      // S1: Rapid Cyber X-Cuts — Snaps 2 glowing golden "X" cross-slashes directly ON targets (fast brake so the X cuts in place)!
      playSfx('kunai');
      screenShake = Math.max(screenShake, 11);
      const foes = getEnemiesInRange(255).slice(0, 2);
      const pts = foes.length
        ? foes.map(e => clampVfxPos(e.x, e.y, 34, 18, 10))
        : [clampVfxPos(tx, ty, 34, 18, 10), clampVfxPos(tx + zack.dir * 68, ty - 16, 34, 18, 10)];
      pts.forEach((pt, idx) => {
        scheduleAction(idx * 0.085, () => {
          const cutAng = Math.atan2(pt.y - zack.y, pt.x - zack.x);
          spawnVfx('astralisSlash', pt.x, pt.y - 22, idx === 1 ? 1.14 : 1.02, 0.44, {
            rot: cutAng, vx: Math.cos(cutAng) * 140, vy: Math.sin(cutAng) * 80,
            drag: 0.78, trailCount: 2, additive: true
          });
          enemies.slice().forEach(e => {
            if (Math.hypot(e.x - pt.x, (e.y - pt.y) * 1.25) < 165) {
              dealDamage(e, stats.atk * 3.1, Math.cos(baseAng) * 140, -18, true);
            }
          });
        });
      });
      spawnPopup(zack.x, zack.y - 78, 'GILDED CROSS-SLASH!', '#ffcc48', 17);
    },

    astralis_horizon(stats) {
      const { tx, ty } = prepareApexCast(0.52);
      // S2: Cyber-Lock Thunder Core — Glowing golden hex pulls non-boss/non-TitanHand mobs in, then 1 crisp cyber-lightning column blasts center!
      playSfx('smoke');
      screenShake = Math.max(screenShake, 13);
      spawnVfx('astralisAura', tx, ty + 4, 1.26, 0.66, { grounded: true, squishY: 0.48, additive: true });
      spawnRelicSparks(tx, ty, '#ffcc48', 20, { implode: true });
      enemies.slice().forEach(e => {
        if (isEnemyInCombatZone(e) && Math.hypot(e.x - tx, e.y - ty) < 230) {
          if (!e.isBoss && !e.isTitanCore && !e.isTitanHand) {
            e.x += (tx - e.x) * 0.42;
            e.y += (ty - e.y) * 0.35;
          }
          dealDamage(e, stats.atk * 2.9, 0, 0, false);
        }
      });
      scheduleAction(0.20, () => {
        playSfx('lightning');
        screenShake = Math.max(screenShake, 16);
        spawnVfx('astralisPillar', tx, ty + 10, 1.26, 0.58, { anchor: 'bottom', popIn: true, additive: true });
        enemies.slice().forEach(e => {
          if (Math.hypot(e.x - tx, (e.y - ty) * 1.2) < 210) {
            dealDamage(e, stats.atk * 4.4, 0, -40, true);
          }
        });
      });
      spawnPopup(tx, ty - 82, 'AETHER LOCK!', '#ffcc48', 18);
    },

    astralis_starfall(stats) {
      const { tx, ty } = prepareApexCast(0.56);
      // S3: Twin Orbital Satellite Beams — Fires 2 crisp descending golden satellite cannons directly onto enemy clusters!
      playSfx('lightning');
      const foes = getEnemiesInRange(265);
      const pt1 = clampVfxPos(foes[0] ? foes[0].x : tx - 52, foes[0] ? foes[0].y : ty, 38, 18, 10);
      const alt = foes.find(e => Math.hypot(e.x - pt1.x, e.y - pt1.y) > 75);
      const pt2 = clampVfxPos(alt ? alt.x : pt1.x + zack.dir * 110, alt ? alt.y : pt1.y + 16, 38, 18, 10);
      [pt1, pt2].forEach((pt, idx) => {
        scheduleAction(idx * 0.16, () => {
          spawnVfx('astralisBeam', pt.x, pt.y + 12, idx === 1 ? 1.34 : 1.22, 0.64, { anchor: 'bottom', popIn: true, additive: true });
          playSfx('lightning');
          scheduleAction(0.14, () => {
            screenShake = Math.max(screenShake, 17);
            enemies.slice().forEach(e => {
              if (Math.hypot(e.x - pt.x, (e.y - pt.y) * 1.25) < 165) {
                dealDamage(e, stats.atk * 6.0, 0, -45, true);
              }
            });
          });
        });
      });
      spawnPopup(zack.x, zack.y - 84, 'TWIN ORBITAL STRIKE!', '#ffcc48', 18);
    },

    astralis_phase(stats) {
      prepareApexCast(0.48);
      // S4: Aegis Circuit Overclock — Clean glowing hex barrier + 58% Shield + 5s Overdrive + -1.5s CDR + radial shockwave!
      playSfx('shield');
      zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * 0.58));
      zack.shieldTimer = Math.max(zack.shieldTimer, 7.5);
      zack.shieldKind = 'astralis';
      state.overdriveTimer = Math.max(state.overdriveTimer || 0, 5.0);
      (getActiveHero().skills || []).forEach(s => { if (s.id !== 'astralis_phase') s.timer = Math.max(0, (s.timer || 0) - 1.5); });
      spawnVfx('astralisAura', zack.x, zack.y + 4, 1.38, 0.78, { grounded: true, squishY: 0.48, followZack: true, additive: true });
      spawnRelicSparks(zack.x, zack.y, '#ffcc48', 20, { rise: true });
      enemies.slice().forEach(e => {
        if (Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.25) < 220) {
          const ang = Math.atan2(e.y - zack.y, e.x - zack.x);
          dealDamage(e, stats.atk * 3.2, Math.cos(ang) * 235, -26, true);
        }
      });
      spawnPopup(zack.x, zack.y - 84, 'AEGIS CIRCUIT · CDR!', '#ffcc48', 18);
    },

    astralis_collapse(stats) {
      prepareApexCast(0.84);
      // S5: 3-STAGE ORBITAL BOMBARDMENT — 2 sweeping satellite shots -> Main Orbital Cannon climax (zero copy-paste nova)!
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 48, 22, 12);
      zack.dir = tgt.x >= zack.x ? 1 : -1;
      playResonanceSfx(3, false);
      const shots = [
        { pt: clampVfxPos(tgt.x - 108, tgt.y - 18, 38, 18, 10), delay: 0.00, scale: 1.26, mult: 3.4, main: false },
        { pt: clampVfxPos(tgt.x + 108, tgt.y + 18, 38, 18, 10), delay: 0.14, scale: 1.26, mult: 3.4, main: false },
        { pt: tgt,                                               delay: 0.28, scale: 1.62, mult: 6.2, main: true  }
      ];
      shots.forEach(sh => {
        scheduleAction(sh.delay, () => {
          if (sh.main) {
            triggerHitstop(0.065, true);
            relicFlash.alpha = 0.36; relicFlash.color = '#ffcc48';
            spawnVfx('astralisAura', sh.pt.x, sh.pt.y + 6, 1.54, 0.80, { grounded: true, squishY: 0.48, additive: true });
            spawnRelicSparks(sh.pt.x, sh.pt.y, '#ffcc48', 28, { speedMin: 160, speedMax: 380 });
          }
          playSfx(sh.main ? 'meteor' : 'lightning');
          screenShake = Math.max(screenShake, sh.main ? 24 : 15);
          spawnVfx('astralisBeam', sh.pt.x, sh.pt.y + 14, sh.scale, sh.main ? 0.86 : 0.60, { anchor: 'bottom', popIn: true, additive: true });
          enemies.slice().forEach(e => {
            if (Math.hypot(e.x - sh.pt.x, (e.y - sh.pt.y) * 1.25) < (sh.main ? 245 : 160)) {
              dealDamage(e, stats.atk * sh.mult, 0, sh.main ? -58 : -32, true);
            }
          });
        });
      });
      spawnPopup(zack.x, zack.y - 94, 'ORBITAL ANNIHILATION!', '#ffcc48', 22);
    }
  },
  {
    astralis_collapse(hero, stats) {
      // ASTRALIS (LR+) TAG-IN: ORBITAL ANNIHILATION!
      zack.burstTimer = 0.90;
      zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * 0.50));
      zack.shieldTimer = Math.max(zack.shieldTimer, 7.0);
      zack.shieldKind = 'astralis';
      const hp = state.heroProg[7];
      if (hp && hp.stars >= 4) {
        state.overdriveTimer = Math.max(state.overdriveTimer || 0, 7.5);
      }
      const rawT = findDensestTarget(210);
      const tgt = clampVfxPos(rawT.x, rawT.y, 46, 22, 12);
      playResonanceSfx(3, false);
      screenShake = Math.max(screenShake, 22);
      spawnVfx('astralisAura', tgt.x, tgt.y + 6, 1.50, 0.82, { grounded: true, squishY: 0.48, additive: true });
      spawnVfx('astralisBeam', tgt.x, tgt.y + 14, 1.64, 0.84, { anchor: 'bottom', popIn: true, additive: true });
      spawnRelicSparks(tgt.x, tgt.y, '#ffcc48', 26, { implode: true });
      enemies.slice().forEach(e => {
        if (!e.isBoss && !e.isTitanCore && !e.isTitanHand && isEnemyInCombatZone(e) && Math.hypot(e.x - tgt.x, e.y - tgt.y) < 240) {
          e.x += (tgt.x - e.x) * 0.40;
          e.y += (tgt.y - e.y) * 0.34;
        }
      });
      spawnPopup(zack.x, zack.y - 96, hero.entryTitle || 'ORBITAL ANNIHILATION!', hero.entryColor || '#ffcc48', 22);
      scheduleAction(0.22, () => {
        screenShake = Math.max(screenShake, 22);
        playSfx('meteor');
        getEnemiesInRange(285).slice(0, 3).forEach((e, idx) => {
          const ep = clampVfxPos(e.x, e.y, 26, 14, 8);
          scheduleAction(idx * 0.05, () => {
            spawnVfx('astralisPillar', ep.x, ep.y + 10, 1.14, 0.56, { anchor: 'bottom', popIn: true, additive: true });
          });
        });
        enemies.slice().forEach(e => {
          const ang = Math.atan2(e.y - tgt.y, e.x - tgt.x);
          dealDamage(e, stats.atk * 9.8, Math.cos(ang) * 280, Math.sin(ang) * 165, true);
        });
      });
    }
  });
})();
