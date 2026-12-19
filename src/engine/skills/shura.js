// Shura (LR) skill kit and tag-entry burst — Surging Cursed-Flame Katana Waves, 5-Pyre Hunt & Unsealed Inferno.
'use strict';

(function registerShuraLRKit() {
  function prepareShuraCast(burstDur) {
    zack.state = 'burst'; zack.frame = 0; zack.animTimer = 0; zack.burstTimer = burstDur;
    const target = findNearestEnemy(zack.x, zack.y, 280) || findNearestEnemy();
    const baseAng = target ? Math.atan2(target.y - zack.y, target.x - zack.x) : (zack.dir > 0 ? 0 : Math.PI);
    if (target) zack.dir = target.x >= zack.x ? 1 : -1;
    const dist = target ? Math.min(215, Math.hypot(target.x - zack.x, target.y - zack.y)) : 140;
    const pt = clampVfxPos(zack.x + Math.cos(baseAng) * dist, zack.y + Math.sin(baseAng) * dist, 38, 18, 10);
    return { baseAng, tx: pt.x, ty: pt.y };
  }

  function launchShuraWave(ang, scale = 1.16, speed = 670, dur = 0.46) {
    spawnVfx('shuraSlash', zack.x + Math.cos(ang) * 42, zack.y - 24 + Math.sin(ang) * 16, scale, dur, {
      rot: ang, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * (speed * 0.62),
      drag: 0.985, trailCount: 2, allowOnHero: true
    });
  }

  registerHeroSkills({
    shura_cursed_slash(stats) {
      const { baseAng } = prepareShuraCast(0.46);
      // S1: Triple Cursed-Flame Katana Waves — 3 fast surging cursed crescents tearing 280px straight through enemies!
      playSfx('kunai');
      screenShake = Math.max(screenShake, 12);
      [-0.22, 0.22, 0].forEach((off, idx) => {
        scheduleAction(idx * 0.055, () => {
          launchShuraWave(baseAng + off, idx === 2 ? 1.38 : 1.12, idx === 2 ? 720 : 650, 0.46);
          if (idx === 2) playSfx('burst');
        });
      });
      scheduleAction(0.14, () => {
        enemies.slice().forEach(e => {
          if (Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.2) < 275) {
            dealDamage(e, stats.atk * 4.9, Math.cos(baseAng) * 195, -24, true);
          }
        });
      });
      spawnPopup(zack.x, zack.y - 78, 'CURSED BANDAGE SLASH!', '#a855f7', 17);
    },

    shura_flame_fissure(stats) {
      const { tx, ty } = prepareShuraCast(0.54);
      // S2: 5-Pyre Cursed Hellfire Hunt — 5 rapid bandaged violet pyres erupting under enemies across the battlefield!
      playSfx('meteor');
      const foes = getEnemiesInRange(275);
      const fallback = [[-110, -22], [110, 18], [-44, 30], [52, -28], [0, 0]];
      for (let idx = 0; idx < 5; idx++) {
        const ref = foes.length > idx ? foes[idx] : null;
        const pt = clampVfxPos(ref ? ref.x : tx + fallback[idx][0], ref ? ref.y : ty + fallback[idx][1], 34, 18, 10);
        scheduleAction(idx * 0.06, () => {
          spawnVfx('shuraPillar', pt.x, pt.y + 18, idx === 4 ? 1.36 : 1.18, 0.64, { anchor: 'bottom', popIn: true });
          playSfx('smoke');
          scheduleAction(0.15, () => {
            screenShake = Math.max(screenShake, 15);
            enemies.slice().forEach(e => {
              if (Math.hypot(e.x - pt.x, (e.y - pt.y) * 1.25) < 148) {
                dealDamage(e, stats.atk * 5.2, 0, -42, true);
              }
            });
          });
        });
      }
      spawnPopup(zack.x, zack.y - 82, 'CURSED PYRE HUNT!', '#a855f7', 18);
    },

    shura_asura_pyre(stats) {
      prepareShuraCast(0.58);
      // S3: Bandage Seal -> Unseal Explosion — Sealed bandage orb + 2 outward katana waves -> unsealed nova + 2 pyres!
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 46, 22, 12);
      const aimAng = Math.atan2(tgt.y - zack.y, tgt.x - zack.x);
      zack.dir = tgt.x >= zack.x ? 1 : -1;
      playSfx('smoke');
      screenShake = Math.max(screenShake, 14);
      spawnVfx('shuraAura', tgt.x, tgt.y + 6, 1.48, 0.88, { grounded: true, squishY: 0.48 });
      spawnVfx('shuraNova', tgt.x, tgt.y - 22, 1.12, 0.24, { fixedFrame: 0, popIn: true });
      [-0.18, 0.18].forEach(off => launchShuraWave(aimAng + off, 1.12, 660, 0.42));
      spawnRelicSparks(tgt.x, tgt.y, '#a855f7', 22, { implode: true });
      enemies.forEach(e => {
        const d = Math.hypot(e.x - tgt.x, (e.y - tgt.y) * 1.25);
        if (!e.isBoss && !e.isTitanCore && !e.isTitanHand && isEnemyInCombatZone(e) && d < 225 && d > 18) {
          e.vx += ((tgt.x - e.x) / d) * 230;
          e.vy += ((tgt.y - e.y) / d) * 150;
        }
      });
      scheduleAction(0.22, () => {
        triggerHitstop(0.05, false);
        playSfx('meteor');
        screenShake = Math.max(screenShake, 20);
        spawnVfx('shuraNova', tgt.x, tgt.y - 22, 1.62, 0.82, { popIn: true });
        [-92, 92].forEach((ox, idx) => {
          const fl = clampVfxPos(tgt.x + ox, tgt.y + (idx === 0 ? -16 : 16), 34, 18, 10);
          spawnVfx('shuraPillar', fl.x, fl.y + 18, 1.16, 0.58, { anchor: 'bottom', popIn: true });
        });
        enemies.slice().forEach(e => {
          if (Math.hypot(e.x - tgt.x, (e.y - tgt.y) * 1.2) < 235) {
            dealDamage(e, stats.atk * 6.4, 0, -46, true);
          }
        });
      });
      spawnPopup(tgt.x, tgt.y - 86, 'ASURA UNSEAL!', '#a855f7', 18);
    },

    shura_seal_ward(stats) {
      prepareShuraCast(0.50);
      // S4: Bandage Seal Unleash — 48% Shield + 5.5s Overdrive + 5.5s Lifesteal + -1.2s CDR + 4 radial flying cursed waves!
      playSfx('shield');
      zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * 0.48));
      zack.shieldTimer = Math.max(zack.shieldTimer, 7.0);
      zack.shieldKind = 'shura';
      zack.lifestealTimer = Math.max(zack.lifestealTimer || 0, 5.5);
      state.overdriveTimer = Math.max(state.overdriveTimer || 0, 5.5);
      (getActiveHero().skills || []).forEach(s => { if (s.id !== 'shura_seal_ward') s.timer = Math.max(0, (s.timer || 0) - 1.2); });
      spawnVfx('shuraAura', zack.x, zack.y + 6, 1.52, 0.82, { grounded: true, squishY: 0.48, followZack: true });
      [-0.32, 0.32, Math.PI - 0.32, Math.PI + 0.32].forEach(ang => {
        launchShuraWave(ang, 1.10, 580, 0.44);
      });
      spawnRelicSparks(zack.x, zack.y, '#c084fc', 24, { rise: true });
      enemies.slice().forEach(e => {
        const d = Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.25);
        if (d < 235) {
          const ang = Math.atan2(e.y - zack.y, e.x - zack.x);
          dealDamage(e, stats.atk * 3.0, Math.cos(ang) * 250, -26, true);
        }
      });
      spawnPopup(zack.x, zack.y - 84, 'BANDAGE SEAL WARD!', '#a855f7', 18);
    },

    shura_unsealed_inferno(stats) {
      prepareShuraCast(0.84);
      // S5: UNSEALED ASURA INFERNO — 3 surging katana waves from Shura -> hitstop -> colossal unsealed nova + 5 hellfire pyres!
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 48, 22, 12);
      const aimAng = Math.atan2(tgt.y - zack.y, tgt.x - zack.x);
      zack.dir = tgt.x >= zack.x ? 1 : -1;
      playResonanceSfx(3, false);
      spawnVfx('shuraAura', tgt.x, tgt.y + 6, 1.66, 0.98, { grounded: true, squishY: 0.48 });
      [-0.24, 0, 0.24].forEach((off, idx) => {
        scheduleAction(idx * 0.04, () => launchShuraWave(aimAng + off, 1.24, 720, 0.46));
      });
      scheduleAction(0.22, () => {
        triggerHitstop(0.075, true);
        relicFlash.alpha = 0.40; relicFlash.color = '#a855f7';
        screenShake = Math.max(screenShake, 26);
        playSfx('meteor');
        spawnVfx('shuraNova', tgt.x, tgt.y - 24, 1.78, 0.90, { popIn: true });
        spawnRelicSparks(tgt.x, tgt.y, '#c084fc', 30, { rise: true });
        const foes = getEnemiesInRange(285).slice(0, 5);
        const fallback = [[-104, -34], [104, -34], [-104, 34], [104, 34], [0, -48]];
        for (let i = 0; i < 5; i++) {
          const f = foes.length > i ? foes[i] : null;
          const ep = clampVfxPos(f ? f.x : tgt.x + fallback[i][0], f ? f.y : tgt.y + fallback[i][1], 28, 16, 10);
          scheduleAction(i * 0.036, () => {
            spawnVfx('shuraPillar', ep.x, ep.y + 18, 1.20, 0.62, { anchor: 'bottom', popIn: true });
          });
        }
        getEnemiesInRange(290).slice(0, 8).forEach(e => {
          dealDamage(e, stats.atk * 8.4, 0, -58, true);
        });
      });
      spawnPopup(zack.x, zack.y - 94, 'UNSEALED INFERNO!', '#a855f7', 22);
    }
  },
  {
    shura_unsealed_inferno(hero, stats) {
      // SHURA (LR) TAG-IN: UNSEALED ASURA INFERNO!
      zack.burstTimer = 0.90;
      zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * 0.46));
      zack.shieldTimer = Math.max(zack.shieldTimer, 7.0);
      zack.shieldKind = 'shura';
      zack.lifestealTimer = Math.max(zack.lifestealTimer || 0, 5.5);
      const rec = typeof ensureHeroRecord === 'function' ? ensureHeroRecord('shura') : state.heroProg[14];
      if (rec && rec.stars >= 4) {
        state.overdriveTimer = Math.max(state.overdriveTimer || 0, 7.0);
      }
      const rawT = findDensestTarget(210);
      const tgt = clampVfxPos(rawT.x, rawT.y, 46, 22, 12);
      const aimAng = Math.atan2(tgt.y - zack.y, tgt.x - zack.x);
      screenShake = Math.max(screenShake, 22);
      playResonanceSfx(3, false);
      spawnVfx('shuraAura', zack.x, zack.y + 6, 1.54, 0.84, { grounded: true, squishY: 0.48, followZack: true });
      [-0.22, 0, 0.22].forEach((off, idx) => {
        scheduleAction(idx * 0.04, () => launchShuraWave(aimAng + off, 1.20, 700, 0.46));
      });
      spawnVfx('shuraNova', tgt.x, tgt.y - 24, 1.74, 0.88, { popIn: true });
      spawnRelicSparks(tgt.x, tgt.y, '#c084fc', 28, { rise: true });
      spawnPopup(zack.x, zack.y - 96, hero.entryTitle || 'UNSEALED ASURA INFERNO!', hero.entryColor || '#a855f7', 22);
      scheduleAction(0.22, () => {
        screenShake = Math.max(screenShake, 24);
        playSfx('meteor');
        getEnemiesInRange(290).slice(0, 5).forEach((e, idx) => {
          const ep = clampVfxPos(e.x, e.y, 26, 14, 8);
          scheduleAction(idx * 0.04, () => {
            spawnVfx('shuraPillar', ep.x, ep.y + 18, e.isBoss ? 1.32 : 1.18, 0.60, { anchor: 'bottom', popIn: true });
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
