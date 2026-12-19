// Kael (SSR) skill kit and tag-entry burst — Shadow-Ink Bone Lancer (Signature Ink Wave & Cross-Slash Sphere).
'use strict';

(function registerKaelSSRKit() {
  function prepareKaelCast(burstDur) {
    const nearest = findNearestEnemy(zack.x, zack.y, 265) || findNearestEnemy();
    const aimAng = nearest ? Math.atan2(nearest.y - zack.y, nearest.x - zack.x) : (zack.dir >= 0 ? 0 : Math.PI);
    if (nearest) zack.dir = nearest.x >= zack.x ? 1 : -1;
    zack.state = 'burst';
    zack.frame = 0;
    zack.animTimer = 0;
    zack.burstTimer = burstDur;
    return { nearest, aimAng };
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
    kael_cleave(stats) {
      // Kael S1: Shadow-Ink Crescent Cleave — 2 crisp dark-ink blade arcs slicing cleanly forward.
      const { aimAng } = prepareKaelCast(0.44);
      playSfx('kunai');
      screenShake = Math.max(screenShake, 12);
      spawnVfx('kaelCleave', zack.x + Math.cos(aimAng) * 52, zack.y - 22 + Math.sin(aimAng) * 20, 1.26, 0.48, {
        rot: aimAng - 0.10,
        vx: Math.cos(aimAng) * 420,
        vy: Math.sin(aimAng) * 270,
        drag: 0.95,
        trailCount: 0,
        allowOnHero: true
      });
      scheduleAction(0.13, () => {
        playSfx('meteor');
        screenShake = Math.max(screenShake, 13);
        spawnVfx('kaelCleave', zack.x + Math.cos(aimAng) * 60, zack.y - 22 + Math.sin(aimAng) * 22, 1.36, 0.48, {
          rot: aimAng + 0.10,
          vx: Math.cos(aimAng) * 460,
          vy: Math.sin(aimAng) * 290,
          drag: 0.95,
          trailCount: 0,
          flipY: Math.cos(aimAng) >= 0,
          allowOnHero: true
        });
        enemies.slice().forEach(e => {
          const d = Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.25);
          if (d < 250) {
            const ang = Math.atan2(e.y - zack.y, e.x - zack.x);
            dealDamage(e, stats.atk * 2.85, Math.cos(ang) * 255, Math.sin(ang) * 155, true);
          }
        });
      });
    },

    kael_spikes(stats) {
      // Kael S2: Ossuary Spikes — Kael's iconic 4-step marching shadow-ink spike wave!
      const { aimAng } = prepareKaelCast(0.54);
      for (let idx = 0; idx < 4; idx++) {
        const dist = 96 + idx * 48;
        const pt = clampVfxPos(zack.x + Math.cos(aimAng) * dist, zack.y + Math.sin(aimAng) * dist * 0.78, 36, 18, 12);
        scheduleAction(idx * 0.068, () => {
          spawnVfx('kaelSpikes', pt.x, pt.y + 20, 1.44, 0.62, { anchor: 'bottom', popIn: true });
          playSfx('smoke');
          scheduleAction(0.16, () => {
            screenShake = Math.max(screenShake, 12);
            enemies.slice().forEach(e => {
              if (Math.hypot(e.x - pt.x, (e.y - pt.y) * 1.25) < 140) {
                dealDamage(e, stats.atk * 3.05, Math.cos(aimAng) * 140, -60, Math.random() < 0.78);
              }
            });
          });
        });
      }
    },

    kael_ribcage(stats) {
      // Kael S3: Skeletal Grasp — 3 cleanly spaced dark-ink spire traps erupting beneath swarms.
      prepareKaelCast(0.50);
      const targets = pickSpacedTargets(3, 245, 110, null, 0);
      if (targets.length === 0) targets.push(clampVfxPos(zack.x + zack.dir * 110, zack.y));
      targets.forEach((t, idx) => {
        const pt = clampVfxPos(t.x, t.y, 36, 18, 12);
        scheduleAction(idx * 0.10, () => {
          spawnVfx('kaelRibcage', pt.x, pt.y + 20, 1.44, 0.72, { anchor: 'bottom', popIn: true });
          playSfx('kunai');
          scheduleAction(0.24, () => {
            screenShake = Math.max(screenShake, 14);
            playSfx('meteor');
            enemies.slice().forEach(e => {
              if (Math.hypot(e.x - pt.x, (e.y - pt.y) * 1.25) < 145) {
                if (!e.isBoss && !e.isTitanCore && !e.isTitanHand && isEnemyInCombatZone(e)) {
                  e.vx = 0;
                  e.vy = 0;
                }
                dealDamage(e, stats.atk * 3.35, 0, 0, true);
              }
            });
          });
        });
      });
    },

    kael_breath(stats) {
      // Kael S4: Phantom Cross-Slash Singularity — Detonating dark-ink X-sphere + 2 wide flanking spikes.
      prepareKaelCast(0.60);
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 48, 22, 12);
      zack.dir = tgt.x >= zack.x ? 1 : -1;
      playSfx('burst');
      spawnVfx('kaelBreath', tgt.x, tgt.y - 22, 1.62, 0.84);
      [-124, 124].forEach((ox, idx) => {
        const fl = clampVfxPos(tgt.x + ox, tgt.y + (idx === 0 ? -20 : 20), 40, 20, 12);
        scheduleAction(0.10 + idx * 0.07, () => {
          spawnVfx('kaelSpikes', fl.x, fl.y + 18, 1.22, 0.64, { anchor: 'bottom', popIn: true });
        });
      });
      scheduleAction(0.22, () => {
        triggerHitstop(0.052);
        screenShake = Math.max(screenShake, 18);
        playSfx('meteor');
        enemies.slice().forEach(e => {
          const d = Math.hypot(e.x - tgt.x, (e.y - tgt.y) * 1.2);
          if (d < 230) {
            const ang = Math.atan2(e.y - tgt.y, e.x - tgt.x);
            dealDamage(e, stats.atk * 4.85, Math.cos(ang) * 290, Math.sin(ang) * 180, true);
          }
        });
      });
    },

    kael_carapace(stats) {
      // Kael S5: Bone Carapace — 50% Shield + 6.5s Lifesteal + Bone Ring aura + close repulse.
      zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * 0.50));
      zack.shieldTimer = Math.max(zack.shieldTimer, 6.5);
      zack.lifestealTimer = Math.max(zack.lifestealTimer || 0, 6.5);
      zack.boneRingTick = 0.25;
      zack.shieldKind = 'bone';
      zack.aegisCastTimer = 0;
      spawnVfx('kaelCarapace', zack.x, zack.y + 4, 1.50, 0.56, { grounded: true, squishY: 0.48, followZack: true, fixedFrame: 2 });
      playSfx('shield');
      screenShake = Math.max(screenShake, 9);
      spawnPopup(zack.x, zack.y - 76, `BONE CARAPACE +LIFESTEAL!`, '#a89cff', 15);
      enemies.slice().forEach(e => {
        const d = Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.25);
        if (d < 220) {
          const ang = Math.atan2(e.y - zack.y, e.x - zack.x);
          dealDamage(e, stats.atk * 1.6, Math.cos(ang) * 245, Math.sin(ang) * 145);
        }
      });
    }
  },
  {
    bone_dragon_roar(hero, stats) {
      // KAEL TAG-IN: BONE DRAGON ROAR — Cross-Slash Ink Sphere + Spaced Ossuary Spikes!
      zack.burstTimer = 0.94;
      zack.lifestealTimer = Math.max(zack.lifestealTimer || 0, 5.0);
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 48, 22, 12);
      spawnVfx('kaelCarapace', zack.x, zack.y + 4, 1.62, 0.64, { grounded: true, squishY: 0.48, followZack: true, fixedFrame: 2 });
      triggerHitstop(0.065, true);
      spawnVfx('kaelBreath', tgt.x, tgt.y - 24, 1.72, 0.86);
      spawnRelicSparks(tgt.x, tgt.y - 12, '#a89cff', 20, { rise: true });
      screenShake = Math.max(screenShake, 20);
      playSfx('burst');
      spawnPopup(zack.x, zack.y - 96, 'BONE DRAGON ROAR!', '#a89cff', 22);

      const outerSpikes = pickSpacedTargets(4, 290, 110, tgt, 108);
      outerSpikes.forEach((p, i) => {
        scheduleAction(0.12 + i * 0.065, () => {
          const ep = clampVfxPos(p.x, p.y, 36, 18, 12);
          spawnVfx('kaelSpikes', ep.x, ep.y + 18, p.enemy && p.enemy.isBoss ? 1.56 : 1.32, 0.62, { anchor: 'bottom', popIn: true });
        });
      });
      scheduleAction(0.22, () => {
        screenShake = Math.max(screenShake, 18);
        playSfx('meteor');
        enemies.slice().forEach(e => {
          const ang = Math.atan2(e.y - zack.y, e.x - zack.x);
          dealDamage(e, stats.atk * 5.6, Math.cos(ang) * 290, Math.sin(ang) * 180, true);
        });
      });
    }
  });
})();
