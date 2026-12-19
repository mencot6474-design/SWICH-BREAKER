// Seraph (LR) skill kit and tag-entry burst — High-Speed Flying Crystal Waves, Flash-Dash & Multi-Beam Sky Barrage.
'use strict';

(function registerSeraphinaLRKit() {
  function prepareApexCast(burstDur) {
    zack.state = 'burst'; zack.frame = 0; zack.animTimer = 0; zack.burstTimer = burstDur;
    const target = findNearestEnemy(zack.x, zack.y, 280) || findNearestEnemy();
    const baseAng = target ? Math.atan2(target.y - zack.y, target.x - zack.x) : (zack.dir > 0 ? 0 : Math.PI);
    if (target) zack.dir = target.x >= zack.x ? 1 : -1;
    const dist = target ? Math.min(215, Math.hypot(target.x - zack.x, target.y - zack.y)) : 140;
    const pt = clampVfxPos(zack.x + Math.cos(baseAng) * dist, zack.y + Math.sin(baseAng) * dist, 38, 18, 10);
    return { baseAng, tx: pt.x, ty: pt.y };
  }

  function launchSeraphWave(ang, scale = 1.14, speed = 700, dur = 0.46) {
    spawnVfx('seraphSlash', zack.x + Math.cos(ang) * 42, zack.y - 24 + Math.sin(ang) * 16, scale, dur, {
      rot: ang, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * (speed * 0.62),
      drag: 0.99, trailCount: 2, allowOnHero: true
    });
  }

  registerHeroSkills({
    seraph_lance(stats) {
      const { baseAng } = prepareApexCast(0.46);
      // S1: Triple Crystal Blade Wave — 3 fast zero-brake amethyst crescents flying 300px straight through enemies!
      playSfx('kunai');
      screenShake = Math.max(screenShake, 12);
      [-0.22, 0.22, 0].forEach((off, idx) => {
        scheduleAction(idx * 0.05, () => {
          launchSeraphWave(baseAng + off, idx === 2 ? 1.28 : 1.10, idx === 2 ? 740 : 680, 0.46);
          if (idx === 2) playSfx('burst');
        });
      });
      scheduleAction(0.14, () => {
        enemies.slice().forEach(e => {
          if (Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.2) < 280) {
            dealDamage(e, stats.atk * 4.8, Math.cos(baseAng) * 200, -24, true);
          }
        });
      });
      spawnPopup(zack.x, zack.y - 78, 'CRYSTAL BLADE WAVE!', '#c084fc', 17);
    },

    seraph_dive(stats) {
      const { baseAng, tx, ty } = prepareApexCast(0.52);
      // S2: Void-Bolt Flash Blitz — Afterimage flash-dash + steady sky-beam + 3 outward flying crystal waves!
      playSfx('lightning');
      screenShake = Math.max(screenShake, 17);
      for (let g = 0; g < 3; g++) spawnRelicHeroGhost('#c084fc');
      const b = arenaBounds();
      zack.x = Math.max(b.minX + 20, Math.min(b.maxX - 20, tx - zack.dir * 46));
      zack.y = Math.max(b.minY + 14, Math.min(b.maxY - 10, ty));
      spawnVfx('seraphBeam', tx, ty + 14, 1.38, 0.72, { anchor: 'bottom' });
      [-0.26, 0, 0.26].forEach((off, idx) => {
        scheduleAction(0.05 + idx * 0.04, () => {
          launchSeraphWave(baseAng + off, 1.12, 650, 0.44);
        });
      });
      enemies.slice().forEach(e => {
        if (Math.hypot(e.x - tx, (e.y - ty) * 1.25) < 225) {
          dealDamage(e, stats.atk * 5.8, 195 * zack.dir, -38, true);
        }
      });
      spawnPopup(zack.x, zack.y - 80, 'VOID-BOLT BLITZ!', '#e879f9', 18);
    },

    seraph_chains(stats) {
      const { baseAng, tx, ty } = prepareApexCast(0.54);
      // S3: 5-Spire Amethyst Crystal Barrage — 3-spire front wall + 2 deep rear spires pinning & shattering enemies!
      playSfx('burst');
      const perpX = -Math.sin(baseAng);
      const perpY = Math.cos(baseAng) * 0.58;
      const fwdX = Math.cos(baseAng);
      const fwdY = Math.sin(baseAng) * 0.72;
      const pts = [
        clampVfxPos(tx + perpX * -94, ty + perpY * -94, 34, 18, 10),
        clampVfxPos(tx, ty, 34, 18, 10),
        clampVfxPos(tx + perpX *  94, ty + perpY *  94, 34, 18, 10),
        clampVfxPos(tx + fwdX * 72 + perpX * -54, ty + fwdY * 72 + perpY * -54, 34, 18, 10),
        clampVfxPos(tx + fwdX * 72 + perpX *  54, ty + fwdY * 72 + perpY *  54, 34, 18, 10)
      ];
      pts.forEach((pt, idx) => {
        scheduleAction(idx * 0.055, () => {
          spawnVfx('seraphPillar', pt.x, pt.y + 14, idx === 1 ? 1.34 : 1.20, 0.64, { anchor: 'bottom', popIn: true });
          playSfx('smoke');
          scheduleAction(0.15, () => {
            screenShake = Math.max(screenShake, 15);
            enemies.slice().forEach(e => {
              if (Math.hypot(e.x - pt.x, (e.y - pt.y) * 1.25) < 145) {
                if (!e.isBoss && !e.isTitanCore && !e.isTitanHand && isEnemyInCombatZone(e)) e.vx = (e.vx || 0) * 0.15;
                dealDamage(e, stats.atk * 5.2, fwdX * 120, -38, true);
              }
            });
          });
        });
      });
      spawnPopup(tx, ty - 84, 'CRYSTAL SPIRE BARRAGE!', '#c084fc', 18);
    },

    seraph_aegis(stats) {
      prepareApexCast(0.50);
      // S4: Arcane Halo Nova — 52% Shield + 12% Heal + 4 radial outward flying amethyst crescents!
      playSfx('shield');
      zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * 0.52));
      zack.shieldTimer = Math.max(zack.shieldTimer, 7.0);
      zack.shieldKind = 'seraphina';
      zack.hp = Math.min(stats.maxHp, zack.hp + Math.round(stats.maxHp * 0.12));
      spawnVfx('seraphAura', zack.x, zack.y + 4, 1.52, 0.82, { grounded: true, squishY: 0.48, followZack: true });
      [-0.35, 0.35, Math.PI - 0.35, Math.PI + 0.35].forEach(ang => {
        launchSeraphWave(ang, 1.08, 600, 0.44);
      });
      spawnRelicSparks(zack.x, zack.y, '#c084fc', 24, { rise: true });
      enemies.slice().forEach(e => {
        const d = Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.25);
        if (d < 235) {
          const ang = Math.atan2(e.y - zack.y, e.x - zack.x);
          dealDamage(e, stats.atk * 2.8, Math.cos(ang) * 260, Math.sin(ang) * 145, false);
        }
      });
      spawnPopup(zack.x, zack.y - 84, 'ARCANE HALO +HEAL!', '#c084fc', 18);
    },

    seraph_verdict(stats) {
      prepareApexCast(0.84);
      // S5: CRYSTAL SKY-JUDGMENT — 3 fast flying waves -> 3 steady sky-beams (left, right, colossal center) + 4 targeted crystal spires!
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 48, 22, 12);
      const aimAng = Math.atan2(tgt.y - zack.y, tgt.x - zack.x);
      zack.dir = tgt.x >= zack.x ? 1 : -1;
      playResonanceSfx(2, false);
      spawnRelicHeroGhost('#c084fc');
      [-0.24, 0, 0.24].forEach((off, idx) => {
        scheduleAction(idx * 0.04, () => launchSeraphWave(aimAng + off, 1.22, 740, 0.46));
      });
      const beams = [
        { pt: clampVfxPos(tgt.x - 115, tgt.y - 16, 36, 18, 10), delay: 0.08, scale: 1.32, mult: 3.0, main: false },
        { pt: clampVfxPos(tgt.x + 115, tgt.y + 16, 36, 18, 10), delay: 0.16, scale: 1.32, mult: 3.0, main: false },
        { pt: tgt,                                               delay: 0.24, scale: 1.72, mult: 6.0, main: true  }
      ];
      beams.forEach(bm => {
        scheduleAction(bm.delay, () => {
          if (bm.main) {
            triggerHitstop(0.072, true);
            relicFlash.alpha = 0.38; relicFlash.color = '#c084fc';
            spawnVfx('seraphAura', bm.pt.x, bm.pt.y + 6, 1.62, 0.88, { grounded: true, squishY: 0.48 });
            spawnRelicSparks(bm.pt.x, bm.pt.y, '#e879f9', 30, { rise: true });
            getEnemiesInRange(285).slice(0, 4).forEach((e, i) => {
              const ep = clampVfxPos(e.x, e.y, 26, 14, 8);
              scheduleAction(i * 0.04, () => {
                spawnVfx('seraphPillar', ep.x, ep.y + 14, 1.18, 0.60, { anchor: 'bottom', popIn: true });
              });
            });
          }
          playSfx(bm.main ? 'meteor' : 'lightning');
          screenShake = Math.max(screenShake, bm.main ? 24 : 15);
          spawnVfx('seraphBeam', bm.pt.x, bm.pt.y + 14, bm.scale, bm.main ? 0.84 : 0.68, { anchor: 'bottom' });
          enemies.slice().forEach(e => {
            if (Math.hypot(e.x - bm.pt.x, (e.y - bm.pt.y) * 1.25) < (bm.main ? 255 : 165)) {
              dealDamage(e, stats.atk * bm.mult, 200 * zack.dir, bm.main ? -56 : -30, true);
            }
          });
        });
      });
      spawnPopup(zack.x, zack.y - 94, 'CRYSTAL SINGULARITY!', '#e879f9', 22);
    }
  },
  {
    seraph_judgment(hero, stats) {
      // SERAPH (LR) TAG-IN: CRYSTAL JUDGMENT ECLIPSE!
      zack.burstTimer = 0.90;
      zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * 0.45));
      zack.shieldTimer = Math.max(zack.shieldTimer, 6.5);
      zack.shieldKind = 'seraphina';
      const rawT = findDensestTarget(210);
      const tgt = clampVfxPos(rawT.x, rawT.y, 46, 22, 12);
      const aimAng = Math.atan2(tgt.y - zack.y, tgt.x - zack.x);
      screenShake = Math.max(screenShake, 22);
      playResonanceSfx(2, false);
      spawnVfx('seraphAura', zack.x, zack.y + 4, 1.56, 0.84, { grounded: true, squishY: 0.48, followZack: true });
      [-0.20, 0, 0.20].forEach((off, idx) => {
        scheduleAction(idx * 0.04, () => launchSeraphWave(aimAng + off, 1.20, 720, 0.46));
      });
      spawnVfx('seraphBeam', tgt.x, tgt.y + 14, 1.70, 0.84, { anchor: 'bottom' });
      spawnRelicSparks(tgt.x, tgt.y, '#e879f9', 28, { rise: true });
      spawnPopup(zack.x, zack.y - 96, hero.entryTitle || 'CRYSTAL JUDGMENT ECLIPSE!', hero.entryColor || '#c084fc', 22);
      scheduleAction(0.22, () => {
        screenShake = Math.max(screenShake, 24);
        playSfx('meteor');
        getEnemiesInRange(285).slice(0, 5).forEach((e, idx) => {
          const ep = clampVfxPos(e.x, e.y, 26, 14, 8);
          scheduleAction(idx * 0.04, () => {
            spawnVfx('seraphPillar', ep.x, ep.y + 14, 1.22, 0.60, { anchor: 'bottom', popIn: true });
          });
        });
        const hp = state.heroProg[6];
        const execBoss = (hp && hp.stars >= 4) ? 1.25 : 1.0;
        enemies.slice().forEach(e => {
          const bMult = (e.isBoss || e.isTitanHand || e.isTitanCore) ? execBoss : 1.0;
          const ang = Math.atan2(e.y - tgt.y, e.x - tgt.x);
          dealDamage(e, stats.atk * 8.8 * bMult, Math.cos(ang) * 310, Math.sin(ang) * 185, true);
        });
      });
    }
  });
})();
