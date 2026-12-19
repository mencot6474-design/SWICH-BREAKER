// Belle (XMAS · Christmas 2026 Limited) skill kit and tag-entry burst — X-Tear Claws, Chain-Relay Pinball & 5-Point Pentagram Archetype.
'use strict';

(function registerBelleXmasKit() {
  function prepareBelleCast(burstDur) {
    zack.state = 'burst'; zack.frame = 0; zack.animTimer = 0; zack.burstTimer = burstDur;
    const target = findNearestEnemy(zack.x, zack.y, 265) || findNearestEnemy();
    const baseAng = target ? Math.atan2(target.y - zack.y, target.x - zack.x) : (zack.dir > 0 ? 0 : Math.PI);
    if (target) zack.dir = target.x >= zack.x ? 1 : -1;
    const dist = target ? Math.min(205, Math.hypot(target.x - zack.x, target.y - zack.y)) : 120;
    const pt = clampVfxPos(zack.x + Math.cos(baseAng) * dist, zack.y + Math.sin(baseAng) * dist, 38, 18, 10);
    return { baseAng, tx: pt.x, ty: pt.y };
  }

  registerHeroSkills({
    belle_shadow_claw(stats) {
      const { baseAng, tx, ty } = prepareBelleCast(0.44);
      // S1: X-Tear Double Snap — Twin opposing demon claws rip across the target in a giant crimson "X"!
      playSfx('kunai');
      screenShake = Math.max(screenShake, 13);
      const rips = [
        { ang: 0.56, ox: -78, oy: -46 },
        { ang: Math.PI - 0.56, ox: 78, oy: -46 }
      ];
      rips.forEach((rp, idx) => {
        scheduleAction(idx * 0.045, () => {
          spawnVfx('belleSlash', tx + rp.ox, ty - 22 + rp.oy, 1.28, 0.46, {
            rot: rp.ang,
            vx: Math.cos(rp.ang) * 540,
            vy: Math.sin(rp.ang) * 320,
            drag: 0.89,
            trailCount: 3
          });
        });
      });
      scheduleAction(0.14, () => {
        enemies.slice().forEach(e => {
          if (Math.hypot(e.x - tx, (e.y - ty) * 1.25) < 220 || Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.2) < 255) {
            dealDamage(e, stats.atk * 4.95, Math.cos(baseAng) * 195, -36, true);
          }
        });
      });
      spawnPopup(tx, ty - 80, 'X-TEAR CLAW!', '#ef4444', 17);
    },

    belle_chain_grasp(stats) {
      const { tx, ty } = prepareBelleCast(0.56);
      // S2: Abyssal Chain-Relay Pinball — Crimson chains jump Enemy A -> B -> C -> D -> E, erupting demon fists + final nova!
      playSfx('burst');
      const foes = getEnemiesInRange(275);
      const fallbackPts = [[-95, -24], [20, 32], [115, -22], [45, -36], [-40, 28]];
      const chainNodes = [];
      for (let i = 0; i < 5; i++) {
        const f = foes.length ? foes[i % foes.length] : null;
        chainNodes.push(clampVfxPos(f ? f.x : tx + fallbackPts[i][0], f ? f.y : ty + fallbackPts[i][1], 34, 18, 10));
      }
      let prev = { x: zack.x, y: zack.y };
      chainNodes.forEach((pt, idx) => {
        const from = prev;
        prev = pt;
        const isLast = idx === chainNodes.length - 1;
        scheduleAction(idx * 0.065, () => {
          const hopAng = Math.atan2(pt.y - from.y, pt.x - from.x);
          spawnVfx('belleSlash', from.x + Math.cos(hopAng) * 40, from.y - 24 + Math.sin(hopAng) * 20, 0.96, 0.34, {
            rot: hopAng, vx: Math.cos(hopAng) * 620, vy: Math.sin(hopAng) * 360, drag: 0.92, trailCount: 2
          });
          spawnVfx('bellePillar', pt.x, pt.y + 18, isLast ? 1.38 : 1.14, 0.62, { anchor: 'bottom', popIn: true });
          playSfx(isLast ? 'meteor' : 'thunder');
          if (isLast) {
            spawnVfx('belleNova', pt.x, pt.y - 22, 1.32, 0.64, { popIn: true });
          }
          scheduleAction(0.14, () => {
            screenShake = Math.max(screenShake, isLast ? 17 : 12);
            enemies.slice().forEach(e => {
              if (Math.hypot(e.x - pt.x, (e.y - pt.y) * 1.25) < (isLast ? 175 : 138)) {
                dealDamage(e, stats.atk * (isLast ? 5.6 : 4.2), 0, -48, true);
              }
            });
          });
        });
      });
      spawnPopup(zack.x, zack.y - 82, 'CHAIN-RELAY GRASP!', '#ef4444', 18);
    },

    belle_abyss_rise(stats) {
      prepareBelleCast(0.60);
      // S3: 5-Point Glowing Pentagram Summon — 5 demon fists at star vertices linked by crimson laser pentagram -> center burst!
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 48, 24, 14);
      zack.dir = tgt.x >= zack.x ? 1 : -1;
      playSfx('burst');
      screenShake = Math.max(screenShake, 16);
      const verts = [];
      for (let i = 0; i < 5; i++) {
        const ang = (Math.PI * 2 * i) / 5 - Math.PI * 0.5;
        verts.push(clampVfxPos(tgt.x + Math.cos(ang) * 118, tgt.y + Math.sin(ang) * 64, 32, 16, 10));
      }
      // Erupt demon fists in pentagram star order (0->2->4->1->3)
      const starOrder = [0, 2, 4, 1, 3];
      starOrder.forEach((vi, step) => {
        const a = verts[vi];
        scheduleAction(step * 0.042, () => {
          spawnVfx('bellePillar', a.x, a.y + 18, 1.08, 0.64, { anchor: 'bottom', popIn: true });
        });
      });
      enemies.forEach(e => {
        const d = Math.hypot(e.x - tgt.x, (e.y - tgt.y) * 1.25);
        if (!e.isBoss && !e.isTitanCore && !e.isTitanHand && isEnemyInCombatZone(e) && d < 220 && d > 18) {
          e.vx += ((tgt.x - e.x) / d) * 255;
          e.vy += ((tgt.y - e.y) / d) * 165;
        }
      });
      scheduleAction(0.28, () => {
        triggerHitstop(0.048, false);
        playSfx('meteor');
        screenShake = Math.max(screenShake, 20);
        spawnVfx('belleAura', tgt.x, tgt.y + 6, 1.54, 0.72, { grounded: true, squishY: 0.48 });
        spawnVfx('belleNova', tgt.x, tgt.y - 22, 1.58, 0.82, { popIn: true });
        enemies.slice().forEach(e => {
          if (Math.hypot(e.x - tgt.x, (e.y - tgt.y) * 1.2) < 235) {
            dealDamage(e, stats.atk * 7.35, 0, -52, true);
          }
        });
      });
      spawnPopup(tgt.x, tgt.y - 90, 'PENTAGRAM RISE!', '#f87171', 19);
    },

    belle_jingle_ward(stats) {
      prepareBelleCast(0.54);
      // S4: Chained Demon-Bell Orbit — 65% Shield + Overdrive + Lifesteal + -1.4s CDR + 3 spinning orbiting chain-claws!
      playSfx('shield');
      zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * 0.65));
      zack.shieldTimer = Math.max(zack.shieldTimer, 8.0);
      zack.shieldKind = 'belle';
      zack.lifestealTimer = Math.max(zack.lifestealTimer || 0, 6.0);
      state.overdriveTimer = Math.max(state.overdriveTimer || 0, 6.5);
      (getActiveHero().skills || []).forEach(s => { if (s.id !== 'belle_jingle_ward') s.timer = Math.max(0, (s.timer || 0) - 1.4); });
      spawnVfx('belleAura', zack.x, zack.y + 6, 1.50, 0.90, { grounded: true, squishY: 0.48, followZack: true });
      // 3 chained crimson demon orbs (belleNova frame 0) orbiting Belle cleanly
      for (let k = 0; k < 3; k++) {
        spawnVfx('belleNova', zack.x, zack.y - 22, 0.66, 1.52, {
          fixedFrame: 0,
          orbitR: 104,
          orbitAng: (Math.PI * 2 / 3) * k,
          orbitSpeed: 5.6,
          orbitSquishY: 0.54,
          orbitFollowZack: true,
          rotSpeed: 4.2
        });
      }
      // 2 radial whip-shockwave pulses
      [0, 0.55].forEach((delay, tick) => {
        scheduleAction(delay, () => {
          spawnRelicSparks(zack.x, zack.y, '#fbbf24', 14, { rise: true });
          enemies.slice().forEach(e => {
            const d = Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.25);
            if (d < 220) {
              const ang = Math.atan2(e.y - zack.y, e.x - zack.x);
              dealDamage(e, stats.atk * (tick === 0 ? 1.90 : 1.65), Math.cos(ang) * 240, Math.sin(ang) * 140, true);
            }
          });
        });
      });
      spawnPopup(zack.x, zack.y - 84, `JINGLE CHAIN WARD +${fmtNum(zack.shieldHp)}`, '#fbbf24', 18);
    },

    belle_abyss_maelstrom(stats) {
      prepareBelleCast(0.88);
      // S5: Abyssal Pentagram Execution — Giant blood-gold pentagram + 4 converging diagonal demon claws -> massive nova!
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 48, 24, 14);
      zack.dir = tgt.x >= zack.x ? 1 : -1;
      screenShake = Math.max(screenShake, 22);
      relicFlash.alpha = Math.max(relicFlash.alpha || 0, 0.42);
      relicFlash.color = '#ef4444';
      playResonanceSfx(3, true);
      spawnVfx('belleAura', tgt.x, tgt.y + 6, 1.74, 1.05, { grounded: true, squishY: 0.48 });

      // 4 diagonal demon claws ripping INWARD into tgt
      for (let k = 0; k < 4; k++) {
        const ang = (Math.PI * 0.5) * k + Math.PI * 0.25;
        const sx = clampVfxPos(tgt.x + Math.cos(ang) * 142, tgt.y + Math.sin(ang) * 78, 30, 16, 10);
        const inward = Math.atan2(tgt.y - sx.y, tgt.x - sx.x);
        scheduleAction(k * 0.038, () => {
          spawnVfx('belleSlash', sx.x, sx.y - 24, 1.26, 0.40, {
            rot: inward,
            vx: Math.cos(inward) * 650,
            vy: Math.sin(inward) * 380,
            drag: 0.90,
            trailCount: 3
          });
          playSfx('kunai');
        });
      }

      // Climax Pentagram Execution
      scheduleAction(0.24, () => {
        triggerHitstop(0.075, true);
        screenShake = Math.max(screenShake, 26);
        playSfx('meteor');
        spawnVfx('belleNova', tgt.x, tgt.y - 24, 1.76, 0.92, { popIn: true });
        spawnRelicSparks(tgt.x, tgt.y, '#fbbf24', 28, { rise: true });
        const foes = getEnemiesInRange(285).slice(0, 6);
        foes.forEach((e, i) => {
          scheduleAction(i * 0.032, () => {
            const ep = clampVfxPos(e.x, e.y, 24, 14, 8);
            spawnVfx('bellePillar', ep.x, ep.y + 16, 1.18, 0.58, { anchor: 'bottom', popIn: true });
            dealDamage(e, stats.atk * 9.05, 0, -60, true);
          });
        });
      });
      spawnPopup(zack.x, zack.y - 96, 'SHADOW SHACKLE MAELSTROM!', '#ef4444', 22);
    }
  },
  {
    belle_shadow_shackles(hero, stats) {
      // BELLE (XMAS · CHRISTMAS 2026) TAG-IN: SHADOW SHACKLE MAELSTROM!
      zack.burstTimer = 0.92;
      zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * 0.52));
      zack.shieldTimer = Math.max(zack.shieldTimer, 7.0);
      zack.shieldKind = 'belle';
      zack.lifestealTimer = Math.max(zack.lifestealTimer || 0, 6.0);
      const rec = typeof ensureHeroRecord === 'function' ? ensureHeroRecord('belle') : state.heroProg[21];
      if (rec && rec.stars >= 4) {
        state.overdriveTimer = Math.max(state.overdriveTimer || 0, 7.5);
      }
      const rawT = findDensestTarget(205);
      const tgt = clampVfxPos(rawT.x, rawT.y, 46, 22, 12);
      screenShake = Math.max(screenShake, 24);
      relicFlash.alpha = Math.max(relicFlash.alpha || 0, 0.44);
      relicFlash.color = '#ef4444';
      playResonanceSfx(3, true);
      spawnVfx('belleAura', zack.x, zack.y + 6, 1.66, 0.84, { grounded: true, squishY: 0.48, followZack: true });
      // Pull targets inward before pentagram detonation
      const victims = getEnemiesInRange(285).slice(0, 6);
      victims.forEach(e => {
        if (!e.isBoss && !e.isTitanCore && !e.isTitanHand && isEnemyInCombatZone(e)) {
          const d = Math.hypot(e.x - tgt.x, (e.y - tgt.y) * 1.25) || 1;
          if (d > 22) {
            e.vx += ((tgt.x - e.x) / d) * 260;
            e.vy += ((tgt.y - e.y) / d) * 165;
          }
        }
      });
      spawnRelicSparks(tgt.x, tgt.y, '#fbbf24', 28, { implode: true });
      spawnPopup(zack.x, zack.y - 96, hero.entryTitle || 'SHADOW SHACKLE MAELSTROM!', hero.entryColor || '#ef4444', 22);
      scheduleAction(0.22, () => {
        screenShake = Math.max(screenShake, 25);
        playSfx('meteor');
        spawnVfx('belleNova', tgt.x, tgt.y - 24, 1.76, 0.88, { popIn: true });
        // Giant X-claw + demon fist eruptions
        [0.58, Math.PI - 0.58].forEach(ang => {
          spawnVfx('belleSlash', tgt.x - Math.cos(ang) * 76, tgt.y - 24 - Math.sin(ang) * 44, 1.38, 0.46, {
            rot: ang, vx: Math.cos(ang) * 560, vy: Math.sin(ang) * 330, drag: 0.90, trailCount: 3
          });
        });
        getEnemiesInRange(290).slice(0, 6).forEach(e => {
          const ep = clampVfxPos(e.x, e.y, 24, 14, 8);
          spawnVfx('bellePillar', ep.x, ep.y + 16, e.isBoss ? 1.36 : 1.18, 0.58, { anchor: 'bottom', popIn: true });
        });
        enemies.slice().forEach(e => {
          const ang = Math.atan2(e.y - tgt.y, e.x - tgt.x);
          dealDamage(e, stats.atk * 9.95, Math.cos(ang) * 290, Math.sin(ang) * 170, true);
        });
      });
    }
  });
})();
