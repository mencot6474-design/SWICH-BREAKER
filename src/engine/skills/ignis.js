// Ignis (LR) skill kit and tag-entry burst — Surging Flame-Blade Waves & True Diagonal Sky-Drop Volcanic Meteor Storm.
'use strict';

(function registerIgnisLRKit() {
  function prepareIgnisCast(burstDur) {
    zack.state = 'burst'; zack.frame = 0; zack.animTimer = 0; zack.burstTimer = burstDur;
    const target = findNearestEnemy(zack.x, zack.y, 280) || findNearestEnemy();
    const baseAng = target ? Math.atan2(target.y - zack.y, target.x - zack.x) : (zack.dir > 0 ? 0 : Math.PI);
    if (target) zack.dir = target.x >= zack.x ? 1 : -1;
    const dist = target ? Math.min(215, Math.hypot(target.x - zack.x, target.y - zack.y)) : 140;
    const pt = clampVfxPos(zack.x + Math.cos(baseAng) * dist, zack.y + Math.sin(baseAng) * dist, 38, 18, 10);
    return { baseAng, tx: pt.x, ty: pt.y };
  }

  function launchIgnisWave(ang, scale = 1.18, speed = 660, dur = 0.46) {
    spawnVfx('ignisSlash', zack.x + Math.cos(ang) * 42, zack.y - 24 + Math.sin(ang) * 16, scale, dur, {
      rot: ang, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * (speed * 0.62),
      drag: 0.985, trailCount: 2, allowOnHero: true
    });
  }

  function dropFireMeteor(x, y, scale = 1.42, dur = 0.80) {
    const dropDir = zack.dir >= 0 ? -1 : 1;
    spawnVfx('ignisNova', x, y + 16, scale, dur, {
      anchor: 'bottom',
      fallFromX: dropDir * 115,
      fallFromY: -205,
      fallDur: 0.22
    });
  }

  registerHeroSkills({
    ignis_cleave(stats) {
      const { baseAng } = prepareIgnisCast(0.46);
      // S1: Triple Blazing Fang Waves — 3 surging volcanic flame arcs tearing 280px straight through enemies!
      playSfx('slash');
      screenShake = Math.max(screenShake, 13);
      [-0.20, 0.20, 0].forEach((off, idx) => {
        scheduleAction(idx * 0.055, () => {
          launchIgnisWave(baseAng + off, idx === 2 ? 1.38 : 1.12, idx === 2 ? 700 : 640, 0.46);
          if (idx === 2) playSfx('burst');
        });
      });
      scheduleAction(0.14, () => {
        enemies.slice().forEach(e => {
          if (Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.2) < 275) {
            dealDamage(e, stats.atk * 4.8, Math.cos(baseAng) * 195, -26, true);
          }
        });
      });
      spawnPopup(zack.x, zack.y - 78, 'CRIMSON FANG CLEAVE!', '#ff4c3b', 17);
    },

    ignis_maelstrom(stats) {
      const { tx, ty } = prepareIgnisCast(0.54);
      // S2: Volcanic Pull & Sky-Drop Meteor — Flame ring draws non-boss/non-TitanHand foes in, then a fire meteor plunges from the sky!
      playSfx('smoke');
      screenShake = Math.max(screenShake, 14);
      spawnVfx('ignisAura', tx, ty + 4, 1.38, 0.78, { grounded: true, squishY: 0.48 });
      spawnRelicSparks(tx, ty, '#ff683b', 22, { implode: true });
      enemies.slice().forEach(e => {
        if (isEnemyInCombatZone(e) && Math.hypot(e.x - tx, e.y - ty) < 230) {
          if (!e.isBoss && !e.isTitanCore && !e.isTitanHand) {
            e.x += (tx - e.x) * 0.40;
            e.y += (ty - e.y) * 0.34;
          }
          dealDamage(e, stats.atk * 2.8, 0, 0, false);
        }
      });
      scheduleAction(0.12, () => {
        dropFireMeteor(tx, ty, 1.44, 0.80);
        scheduleAction(0.22, () => {
          playSfx('meteor');
          screenShake = Math.max(screenShake, 20);
          [-86, 86].forEach(ox => {
            const fl = clampVfxPos(tx + ox, ty + 10, 34, 18, 10);
            spawnVfx('ignisPillar', fl.x, fl.y + 14, 1.10, 0.56, { anchor: 'bottom', popIn: true });
          });
          enemies.slice().forEach(e => {
            if (Math.hypot(e.x - tx, (e.y - ty) * 1.2) < 225) {
              dealDamage(e, stats.atk * 4.4, 0, -48, true);
            }
          });
        });
      });
      spawnPopup(tx, ty - 84, 'INFERNO METEOR!', '#ff683b', 18);
    },

    ignis_fissure(stats) {
      const { baseAng } = prepareIgnisCast(0.54);
      // S3: 5-Vent Volcanic Cascade — 5 rapid escalating magma geysers ripping across the arena in a jagged lava crack!
      playSfx('meteor');
      const perpX = -Math.sin(baseAng);
      const perpY = Math.cos(baseAng) * 0.55;
      for (let idx = 0; idx < 5; idx++) {
        const dist = 94 + idx * 42;
        const lat = (idx % 2 === 0 ? -1 : 1) * 24;
        const pt = clampVfxPos(
          zack.x + Math.cos(baseAng) * dist + perpX * lat,
          zack.y + Math.sin(baseAng) * dist * 0.76 + perpY * lat,
          34, 18, 10
        );
        scheduleAction(idx * 0.06, () => {
          spawnVfx('ignisPillar', pt.x, pt.y + 14, 1.14 + idx * 0.07, 0.62, { anchor: 'bottom', popIn: true });
          playSfx('smoke');
          scheduleAction(0.15, () => {
            screenShake = Math.max(screenShake, 16);
            enemies.slice().forEach(e => {
              if (Math.hypot(e.x - pt.x, (e.y - pt.y) * 1.25) < 148) {
                dealDamage(e, stats.atk * 5.2, Math.cos(baseAng) * 145, -42, true);
              }
            });
          });
        });
      }
      spawnPopup(zack.x, zack.y - 82, 'MAGMA FISSURE!', '#ff4c3b', 18);
    },

    ignis_overdrive(stats) {
      prepareIgnisCast(0.48);
      // S4: Blaze Overdrive — 45% Shield + 5.5s Overdrive + -1.2s CDR + solar crown + twin outward flame waves + 2 magma vents!
      playSfx('shield');
      zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * 0.45));
      zack.shieldTimer = Math.max(zack.shieldTimer, 7.0);
      zack.shieldKind = 'ignis';
      state.overdriveTimer = Math.max(state.overdriveTimer || 0, 5.5);
      (getActiveHero().skills || []).forEach(s => { if (s.id !== 'ignis_overdrive') s.timer = Math.max(0, (s.timer || 0) - 1.2); });
      spawnVfx('ignisAura', zack.x, zack.y + 4, 1.54, 0.82, { grounded: true, squishY: 0.48, followZack: true });
      [0, Math.PI].forEach(ang => launchIgnisWave(ang, 1.18, 580, 0.44));
      getEnemiesInRange(230).slice(0, 2).forEach((e, idx) => {
        const ep = clampVfxPos(e.x, e.y, 32, 16, 10);
        scheduleAction(0.06 + idx * 0.06, () => {
          spawnVfx('ignisPillar', ep.x, ep.y + 14, 1.16, 0.56, { anchor: 'bottom', popIn: true });
        });
      });
      spawnRelicSparks(zack.x, zack.y, '#ff7842', 24, { rise: true });
      enemies.slice().forEach(e => {
        if (Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.25) < 235) {
          const ang = Math.atan2(e.y - zack.y, e.x - zack.x);
          dealDamage(e, stats.atk * 3.0, Math.cos(ang) * 255, -30, true);
        }
      });
      spawnPopup(zack.x, zack.y - 84, 'BLAZE OVERDRIVE!', '#ff7842', 18);
    },

    ignis_nova(stats) {
      prepareIgnisCast(0.86);
      // S5: PYROCLASM METEOR STORM — 4 diagonal sky-drop fire meteors raining across the arena + 4 volcanic geysers on impact!
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 48, 22, 12);
      zack.dir = tgt.x >= zack.x ? 1 : -1;
      playResonanceSfx(3, false);
      const meteors = [
        { pt: clampVfxPos(tgt.x - 118, tgt.y - 22, 36, 18, 10), delay: 0.00, scale: 1.28, mult: 2.8, main: false },
        { pt: clampVfxPos(tgt.x + 118, tgt.y + 18, 36, 18, 10), delay: 0.08, scale: 1.28, mult: 2.8, main: false },
        { pt: clampVfxPos(tgt.x + 24,  tgt.y - 36, 36, 18, 10), delay: 0.16, scale: 1.34, mult: 3.0, main: false },
        { pt: tgt,                                               delay: 0.24, scale: 1.78, mult: 6.4, main: true  }
      ];
      meteors.forEach(m => {
        scheduleAction(m.delay, () => {
          dropFireMeteor(m.pt.x, m.pt.y, m.scale, m.main ? 0.94 : 0.74);
          scheduleAction(0.22, () => {
            if (m.main) {
              triggerHitstop(0.075, true);
              relicFlash.alpha = 0.40; relicFlash.color = '#ff4c3b';
              spawnVfx('ignisAura', m.pt.x, m.pt.y + 6, 1.66, 0.88, { grounded: true, squishY: 0.48 });
              spawnRelicSparks(m.pt.x, m.pt.y, '#ff7842', 32, { rise: true });
              getEnemiesInRange(285).slice(0, 4).forEach((e, i) => {
                const ep = clampVfxPos(e.x, e.y, 26, 14, 8);
                scheduleAction(i * 0.035, () => {
                  spawnVfx('ignisPillar', ep.x, ep.y + 14, 1.18, 0.58, { anchor: 'bottom', popIn: true });
                });
              });
            }
            playSfx('meteor');
            screenShake = Math.max(screenShake, m.main ? 26 : 16);
            enemies.slice().forEach(e => {
              if (Math.hypot(e.x - m.pt.x, (e.y - m.pt.y) * 1.25) < (m.main ? 255 : 165)) {
                dealDamage(e, stats.atk * m.mult, 0, m.main ? -60 : -34, true);
              }
            });
          });
        });
      });
      spawnPopup(zack.x, zack.y - 94, 'PYROCLASM METEOR STORM!', '#ff4c3b', 22);
    }
  },
  {
    ignis_nova(hero, stats) {
      // IGNIS (LR) TAG-IN: PYROCLASM METEOR STORM!
      zack.burstTimer = 0.90;
      zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * 0.45));
      zack.shieldTimer = Math.max(zack.shieldTimer, 7.0);
      zack.shieldKind = 'ignis';
      const rec = typeof ensureHeroRecord === 'function' ? ensureHeroRecord('ignis') : null;
      if (rec && rec.stars >= 4) {
        state.overdriveTimer = Math.max(state.overdriveTimer || 0, 7.0);
      }
      const rawT = findDensestTarget(210);
      const tgt = clampVfxPos(rawT.x, rawT.y, 46, 22, 12);
      screenShake = Math.max(screenShake, 22);
      playResonanceSfx(3, false);
      spawnVfx('ignisAura', tgt.x, tgt.y + 4, 1.56, 0.88, { grounded: true, squishY: 0.48 });
      dropFireMeteor(tgt.x, tgt.y, 1.76, 0.92);
      [-110, 110].forEach((ox, idx) => {
        const fl = clampVfxPos(tgt.x + ox, tgt.y + (idx === 0 ? -18 : 18), 36, 18, 10);
        scheduleAction(0.06 + idx * 0.06, () => dropFireMeteor(fl.x, fl.y, 1.26, 0.72));
      });
      spawnRelicSparks(tgt.x, tgt.y, '#ff7842', 28, { rise: true });
      spawnPopup(zack.x, zack.y - 96, hero.entryTitle || 'PYROCLASM NOVA!', hero.entryColor || '#ff4c3b', 22);
      scheduleAction(0.22, () => {
        screenShake = Math.max(screenShake, 24);
        playSfx('meteor');
        getEnemiesInRange(285).slice(0, 4).forEach((e, idx) => {
          const ep = clampVfxPos(e.x, e.y, 26, 14, 8);
          scheduleAction(idx * 0.04, () => {
            spawnVfx('ignisPillar', ep.x, ep.y + 14, 1.18, 0.58, { anchor: 'bottom', popIn: true });
          });
        });
        enemies.slice().forEach(e => {
          const ang = Math.atan2(e.y - tgt.y, e.x - tgt.x);
          dealDamage(e, stats.atk * 8.6, Math.cos(ang) * 280, Math.sin(ang) * 165, true);
        });
      });
    }
  });
})();
