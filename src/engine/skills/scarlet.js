// Scarlet (LR+) skill kit and tag-entry burst — Close-Range Blood-Claw Melee & Blooming Ruby Rose Garden Archetype.
'use strict';

(function registerScarletLRPlusKit() {
  function prepareScarletCast(burstDur) {
    zack.state = 'burst'; zack.frame = 0; zack.animTimer = 0; zack.burstTimer = burstDur;
    const target = findNearestEnemy(zack.x, zack.y, 265) || findNearestEnemy();
    const baseAng = target ? Math.atan2(target.y - zack.y, target.x - zack.x) : (zack.dir > 0 ? 0 : Math.PI);
    if (target) zack.dir = target.x >= zack.x ? 1 : -1;
    const dist = target ? Math.min(205, Math.hypot(target.x - zack.x, target.y - zack.y)) : 120;
    const pt = clampVfxPos(zack.x + Math.cos(baseAng) * dist, zack.y + Math.sin(baseAng) * dist, 38, 18, 10);
    return { baseAng, tx: pt.x, ty: pt.y };
  }

  registerHeroSkills({
    scarlet_blood_claw(stats) {
      const { baseAng } = prepareScarletCast(0.44);
      // S1: Melee Double Blood-Claw — Short-travel close-range tearing sweeps right in front of Scarlet (never flying away like a missile)!
      playSfx('kunai');
      screenShake = Math.max(screenShake, 12);
      [-0.22, 0.22].forEach((off, idx) => {
        scheduleAction(idx * 0.09, () => {
          const ang = baseAng + off;
          if (idx === 1) playSfx('burst');
          spawnVfx('scarletSlash', zack.x + Math.cos(ang) * 86, zack.y - 24 + Math.sin(ang) * 32, idx === 1 ? 1.24 : 1.12, 0.44, {
            rot: ang, vx: Math.cos(ang) * 230, vy: Math.sin(ang) * 130, drag: 0.78, trailCount: 2
          });
          enemies.slice().forEach(e => {
            if (Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.2) < 255) {
              dealDamage(e, stats.atk * (idx === 1 ? 3.2 : 2.4), Math.cos(baseAng) * 175, -24, true);
            }
          });
        });
      });
      spawnPopup(zack.x, zack.y - 78, 'CRIMSON THORN CLAW!', '#ef4444', 17);
    },

    scarlet_thorn_spires(stats) {
      prepareScarletCast(0.54);
      // S2: Ruby Diamond Trap — 4 crisp ruby crystal spires erupting around tgt in a tight diamond ambush!
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 46, 22, 12);
      zack.dir = tgt.x >= zack.x ? 1 : -1;
      playSfx('smoke');
      const diamond = [
        clampVfxPos(tgt.x - 86, tgt.y, 34, 18, 10),
        clampVfxPos(tgt.x + 86, tgt.y, 34, 18, 10),
        clampVfxPos(tgt.x, tgt.y - 38, 34, 18, 10),
        clampVfxPos(tgt.x, tgt.y + 38, 34, 18, 10)
      ];
      diamond.forEach((pt, idx) => {
        scheduleAction(idx * 0.055, () => {
          spawnVfx('scarletPillar', pt.x, pt.y + 18, 1.14, 0.62, { anchor: 'bottom', popIn: true });
          playSfx('smoke');
          scheduleAction(0.15, () => {
            screenShake = Math.max(screenShake, 14);
            enemies.slice().forEach(e => {
              if (Math.hypot(e.x - pt.x, (e.y - pt.y) * 1.25) < 140) {
                dealDamage(e, stats.atk * 4.5, 0, -40, true);
              }
            });
          });
        });
      });
      spawnPopup(tgt.x, tgt.y - 84, 'RUBY THORN TRAP!', '#ef4444', 18);
    },

    scarlet_ruby_cathedral(stats) {
      prepareScarletCast(0.58);
      // S3: Triple Blooming Blood-Roses — 3 staggered blood-roses blooming directly on enemy clusters (distinct from aura->nova)!
      const foes = getEnemiesInRange(255);
      const raw = findDensestTarget(205);
      const base = clampVfxPos(raw.x, raw.y, 46, 22, 12);
      zack.dir = base.x >= zack.x ? 1 : -1;
      const fallback = [[-78, -18], [78, 18], [0, 0]];
      const scales = [1.10, 1.22, 1.38];
      for (let i = 0; i < 3; i++) {
        const ref = foes.length > i ? foes[i] : null;
        const pt = clampVfxPos(ref ? ref.x : base.x + fallback[i][0], ref ? ref.y : base.y + fallback[i][1], 36, 18, 10);
        scheduleAction(i * 0.095, () => {
          playSfx(i === 2 ? 'meteor' : 'burst');
          screenShake = Math.max(screenShake, i === 2 ? 18 : 12);
          spawnVfx('scarletNova', pt.x, pt.y - 22, scales[i], 0.72, { popIn: true });
          enemies.slice().forEach(e => {
            if (Math.hypot(e.x - pt.x, (e.y - pt.y) * 1.25) < 175) {
              dealDamage(e, stats.atk * (i === 2 ? 4.4 : 3.2), 0, -36, true);
            }
          });
        });
      }
      spawnPopup(base.x, base.y - 86, 'BLOOD-ROSE BLOOM!', '#ef4444', 18);
    },

    scarlet_rose_ward(stats) {
      prepareScarletCast(0.50);
      // S4: Vampire Thorn Spin — 58% Shield + 6s Lifesteal + 5s Overdrive + -1.5s CDR + twin outward left/right melee blood sweeps!
      playSfx('shield');
      zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * 0.58));
      zack.shieldTimer = Math.max(zack.shieldTimer, 7.5);
      zack.shieldKind = 'scarlet';
      zack.lifestealTimer = Math.max(zack.lifestealTimer || 0, 6.0);
      state.overdriveTimer = Math.max(state.overdriveTimer || 0, 5.0);
      (getActiveHero().skills || []).forEach(s => { if (s.id !== 'scarlet_rose_ward') s.timer = Math.max(0, (s.timer || 0) - 1.5); });
      screenShake = Math.max(screenShake, 13);
      spawnVfx('scarletAura', zack.x, zack.y + 6, 1.44, 0.80, { grounded: true, squishY: 0.48, followZack: true });
      [0, Math.PI].forEach(ang => {
        spawnVfx('scarletSlash', zack.x + Math.cos(ang) * 86, zack.y - 24, 1.18, 0.44, {
          rot: ang, vx: Math.cos(ang) * 220, vy: 0, drag: 0.78, trailCount: 2
        });
      });
      enemies.slice().forEach(e => {
        const d = Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.25);
        if (d < 225) {
          const ang = Math.atan2(e.y - zack.y, e.x - zack.x);
          dealDamage(e, stats.atk * 3.1, Math.cos(ang) * 245, -26, true);
        }
      });
      spawnPopup(zack.x, zack.y - 84, 'BLOOD-ROSE WARD · DRAIN!', '#ef4444', 18);
    },

    scarlet_crimson_bloom(stats) {
      prepareScarletCast(0.84);
      // S5: RUBY ROSE GARDEN EXECUTION — 5 ruby crystal spires erupt in a rose ring trapping foes -> center Blood-Rose Shatter!
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 48, 22, 12);
      zack.dir = tgt.x >= zack.x ? 1 : -1;
      playResonanceSfx(3, false);
      spawnVfx('scarletAura', tgt.x, tgt.y + 6, 1.54, 0.94, { grounded: true, squishY: 0.48 });
      // 5 ruby spires blooming clockwise around the rose garden
      for (let i = 0; i < 5; i++) {
        const ang = (Math.PI * 2 * i) / 5 - Math.PI * 0.5;
        const pt = clampVfxPos(tgt.x + Math.cos(ang) * 106, tgt.y + Math.sin(ang) * 56, 32, 16, 10);
        scheduleAction(i * 0.04, () => {
          spawnVfx('scarletPillar', pt.x, pt.y + 18, 1.12, 0.62, { anchor: 'bottom', popIn: true });
          playSfx('smoke');
        });
      }
      enemies.forEach(e => {
        const d = Math.hypot(e.x - tgt.x, (e.y - tgt.y) * 1.25);
        if (!e.isBoss && !e.isTitanCore && !e.isTitanHand && isEnemyInCombatZone(e) && d < 225 && d > 18) {
          e.vx += ((tgt.x - e.x) / d) * 225;
          e.vy += ((tgt.y - e.y) / d) * 150;
        }
      });
      scheduleAction(0.26, () => {
        triggerHitstop(0.068, true);
        relicFlash.alpha = 0.36; relicFlash.color = '#ef4444';
        screenShake = Math.max(screenShake, 24);
        playSfx('meteor');
        spawnVfx('scarletNova', tgt.x, tgt.y - 24, 1.62, 0.86, { popIn: true });
        spawnRelicSparks(tgt.x, tgt.y, '#f87171', 28, { rise: true });
        getEnemiesInRange(290).slice(0, 8).forEach(e => {
          dealDamage(e, stats.atk * 9.3, 0, -56, true);
        });
      });
      spawnPopup(zack.x, zack.y - 94, 'CRIMSON ROSE GARDEN!', '#ef4444', 22);
    }
  },
  {
    scarlet_crimson_bloom(hero, stats) {
      // SCARLET (LR+) TAG-IN: CRIMSON ROSE CATACLYSM!
      zack.burstTimer = 0.90;
      zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * 0.50));
      zack.shieldTimer = Math.max(zack.shieldTimer, 7.0);
      zack.shieldKind = 'scarlet';
      zack.lifestealTimer = Math.max(zack.lifestealTimer || 0, 6.0);
      const rec = typeof ensureHeroRecord === 'function' ? ensureHeroRecord('scarlet') : state.heroProg[13];
      if (rec && rec.stars >= 4) {
        state.overdriveTimer = Math.max(state.overdriveTimer || 0, 7.5);
      }
      const rawT = findDensestTarget(210);
      const tgt = clampVfxPos(rawT.x, rawT.y, 46, 22, 12);
      playResonanceSfx(3, false);
      screenShake = Math.max(screenShake, 22);
      spawnVfx('scarletAura', zack.x, zack.y + 6, 1.48, 0.82, { grounded: true, squishY: 0.48, followZack: true });
      [0, Math.PI].forEach(ang => {
        spawnVfx('scarletSlash', zack.x + Math.cos(ang) * 86, zack.y - 24, 1.22, 0.44, {
          rot: ang, vx: Math.cos(ang) * 240, vy: 0, drag: 0.78, trailCount: 2
        });
      });
      spawnVfx('scarletNova', tgt.x, tgt.y - 24, 1.58, 0.84, { popIn: true });
      spawnRelicSparks(tgt.x, tgt.y, '#f87171', 26, { implode: true });
      spawnPopup(zack.x, zack.y - 96, hero.entryTitle || 'CRIMSON ROSE CATACLYSM!', hero.entryColor || '#ef4444', 22);
      scheduleAction(0.22, () => {
        screenShake = Math.max(screenShake, 22);
        playSfx('meteor');
        getEnemiesInRange(290).slice(0, 4).forEach((e, idx) => {
          const ep = clampVfxPos(e.x, e.y, 26, 14, 8);
          scheduleAction(idx * 0.045, () => {
            spawnVfx('scarletPillar', ep.x, ep.y + 18, 1.14, 0.58, { anchor: 'bottom', popIn: true });
          });
        });
        enemies.slice().forEach(e => {
          const ang = Math.atan2(e.y - tgt.y, e.x - tgt.x);
          dealDamage(e, stats.atk * 9.9, Math.cos(ang) * 280, Math.sin(ang) * 165, true);
        });
      });
    }
  });
})();
