// Raijin (GOD) skill kit and tag-entry burst — One-Punch Manga Haymaker & Sky-Splitter Thunder Impact Archetype (Zero Clutter, Max Weight).
'use strict';

(function registerRaijinGODKit() {
  function prepareRaijinCast(burstDur) {
    zack.state = 'burst'; zack.frame = 0; zack.animTimer = 0; zack.burstTimer = burstDur;
    const target = findNearestEnemy(zack.x, zack.y, 265) || findNearestEnemy();
    const baseAng = target ? Math.atan2(target.y - zack.y, target.x - zack.x) : (zack.dir > 0 ? 0 : Math.PI);
    if (target) zack.dir = target.x >= zack.x ? 1 : -1;
    const dist = target ? Math.min(205, Math.hypot(target.x - zack.x, target.y - zack.y)) : 120;
    const pt = clampVfxPos(zack.x + Math.cos(baseAng) * dist, zack.y + Math.sin(baseAng) * dist, 38, 18, 10);
    return { baseAng, tx: pt.x, ty: pt.y };
  }

  registerHeroSkills({
    raijin_thunder_fist(stats) {
      const { baseAng } = prepareRaijinCast(0.52);
      // S1: 1-2 Manga Haymaker — Clean lead jab -> 0.20s beat -> COLOSSAL Thunder Haymaker with hitstop!
      playSfx('burst');
      screenShake = Math.max(screenShake, 12);
      // Punch 1: crisp lead jab
      const jabAng = baseAng - 0.10;
      spawnVfx('raijinSlash', zack.x + Math.cos(jabAng) * 46, zack.y - 24 + Math.sin(jabAng) * 16, 1.18, 0.36, {
        rot: jabAng, vx: Math.cos(jabAng) * 580, vy: Math.sin(jabAng) * 340, drag: 0.90, trailCount: 2
      });
      scheduleAction(0.08, () => {
        enemies.slice().forEach(e => {
          if (Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.2) < 260) {
            dealDamage(e, stats.atk * 2.4, Math.cos(baseAng) * 85, 0, true);
          }
        });
      });
      // Punch 2: COLOSSAL heavy haymaker finisher
      scheduleAction(0.20, () => {
        triggerHitstop(0.045, false);
        playSfx('lightning');
        screenShake = Math.max(screenShake, 22);
        spawnVfx('raijinSlash', zack.x + Math.cos(baseAng) * 52, zack.y - 24 + Math.sin(baseAng) * 18, 1.66, 0.56, {
          rot: baseAng, vx: Math.cos(baseAng) * 680, vy: Math.sin(baseAng) * 400, drag: 0.90, trailCount: 3
        });
        enemies.slice().forEach(e => {
          if (Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.2) < 275) {
            dealDamage(e, stats.atk * 4.8, Math.cos(baseAng) * 290, -44, true);
          }
        });
      });
      spawnPopup(zack.x, zack.y - 82, 'THUNDER HAYMAKER!', '#f1f5f9', 18);
    },

    raijin_bolt_wave(stats) {
      const { tx, ty } = prepareRaijinCast(0.58);
      // S2: 3 Heavy Sky-Splitter Thunderbolts — Wide, massive cloud-to-crater strikes (1.38 -> 1.48 -> 1.64), zero overlap!
      playSfx('lightning');
      const foes = getEnemiesInRange(270);
      const fallback = [[-122, -16], [122, 16], [0, 0]];
      const specs = [
        { delay: 0.00, scale: 1.38, mult: 6.0, shake: 18 },
        { delay: 0.13, scale: 1.48, mult: 6.6, shake: 20 },
        { delay: 0.26, scale: 1.64, mult: 7.8, shake: 24 }
      ];
      specs.forEach((sp, idx) => {
        const ref = foes.length > idx ? foes[idx] : null;
        const pt = clampVfxPos(
          ref ? ref.x : tx + fallback[idx][0],
          ref ? ref.y : ty + fallback[idx][1],
          40, 18, 10
        );
        scheduleAction(sp.delay, () => {
          spawnVfx('raijinPillar', pt.x, pt.y + 18, sp.scale, 0.68, { anchor: 'bottom', popIn: true });
          playSfx('lightning');
          scheduleAction(0.16, () => {
            screenShake = Math.max(screenShake, sp.shake);
            enemies.slice().forEach(e => {
              if (Math.hypot(e.x - pt.x, (e.y - pt.y) * 1.25) < 160) {
                dealDamage(e, stats.atk * sp.mult, 0, -52, true);
              }
            });
          });
        });
      });
      spawnPopup(zack.x, zack.y - 84, 'SKY-SPLITTER BOLTS!', '#f1f5f9', 18);
    },

    raijin_sky_crater(stats) {
      prepareRaijinCast(0.60);
      // S3: Thunder-Fist Shatter — Massive manga punch smashes tgt -> heavy hitstop -> colossal monochrome plasma detonation!
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 50, 24, 14);
      const aimAng = Math.atan2(tgt.y - zack.y, tgt.x - zack.x);
      zack.dir = tgt.x >= zack.x ? 1 : -1;
      playSfx('burst');
      screenShake = Math.max(screenShake, 16);
      spawnVfx('raijinSlash', zack.x + Math.cos(aimAng) * 52, zack.y - 24 + Math.sin(aimAng) * 18, 1.56, 0.46, {
        rot: aimAng, vx: Math.cos(aimAng) * 680, vy: Math.sin(aimAng) * 400, drag: 0.90, trailCount: 3
      });
      scheduleAction(0.18, () => {
        triggerHitstop(0.062, false);
        playSfx('meteor');
        screenShake = Math.max(screenShake, 25);
        spawnVfx('raijinAura', tgt.x, tgt.y + 6, 1.68, 0.86, { grounded: true, squishY: 0.48 });
        spawnVfx('raijinNova', tgt.x, tgt.y - 24, 1.86, 0.90, { popIn: true });
        enemies.slice().forEach(e => {
          if (Math.hypot(e.x - tgt.x, (e.y - tgt.y) * 1.2) < 245) {
            dealDamage(e, stats.atk * 8.0, 0, -52, true);
          }
        });
      });
      spawnPopup(tgt.x, tgt.y - 88, 'SKY-RENDING SHATTER!', '#f1f5f9', 19);
    },

    raijin_storm_ward(stats) {
      prepareRaijinCast(0.52);
      // S4: Thunder-Crown Stomp — 70% Shield + 6.5s Overdrive + jagged lightning crown + 1 massive thunderbolt ahead (no orbit clutter)!
      playSfx('shield');
      zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * 0.70));
      zack.shieldTimer = Math.max(zack.shieldTimer, 8.5);
      zack.shieldKind = 'raijin';
      state.overdriveTimer = Math.max(state.overdriveTimer || 0, 6.5);
      screenShake = Math.max(screenShake, 18);
      spawnVfx('raijinAura', zack.x, zack.y + 6, 1.70, 0.90, { grounded: true, squishY: 0.48, followZack: true });
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 44, 20, 12);
      spawnVfx('raijinPillar', tgt.x, tgt.y + 18, 1.48, 0.68, { anchor: 'bottom', popIn: true });
      scheduleAction(0.16, () => {
        playSfx('lightning');
        enemies.slice().forEach(e => {
          if (Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.2) < 255) {
            const ang = Math.atan2(e.y - zack.y, e.x - zack.x);
            dealDamage(e, stats.atk * 6.0, Math.cos(ang) * 270, -36, true);
          }
        });
      });
      spawnPopup(zack.x, zack.y - 88, 'THUNDER-CROWN AEGIS!', '#f1f5f9', 19);
    },

    raijin_cataclysm(stats) {
      prepareRaijinCast(0.86);
      // S5: GOD-FIST THUNDER CATACLYSM — 1 COLOSSAL manga punch -> heavy 0.10s impact freeze -> GIANT monochrome thunder-eclipse + 2 massive sky bolts!
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 52, 24, 14);
      const aimAng = Math.atan2(tgt.y - zack.y, tgt.x - zack.x);
      zack.dir = tgt.x >= zack.x ? 1 : -1;
      playResonanceSfx(3, true);
      screenShake = Math.max(screenShake, 18);
      spawnVfx('raijinAura', tgt.x, tgt.y + 6, 1.94, 1.12, { grounded: true, squishY: 0.48 });
      // 1 COLOSSAL God-Fist lunging straight into tgt
      spawnVfx('raijinSlash', zack.x + Math.cos(aimAng) * 52, zack.y - 24 + Math.sin(aimAng) * 18, 1.82, 0.50, {
        rot: aimAng, vx: Math.cos(aimAng) * 720, vy: Math.sin(aimAng) * 420, drag: 0.90, trailCount: 3
      });
      // Heavy Impact Freeze + Monochrome Thunder Cataclysm
      scheduleAction(0.24, () => {
        triggerHitstop(0.10, true);
        relicFlash.alpha = 0.50; relicFlash.color = '#f1f5f9';
        screenShake = Math.max(screenShake, 32);
        playSfx('meteor');
        spawnVfx('raijinNova', tgt.x, tgt.y - 28, 2.18, 1.05, { popIn: true });
        spawnRelicSparks(tgt.x, tgt.y, '#ffffff', 36, { speedMin: 180, speedMax: 440 });
        [-146, 146].forEach((ox, idx) => {
          const fl = clampVfxPos(tgt.x + ox, tgt.y + (idx === 0 ? -16 : 16), 38, 18, 10);
          scheduleAction(0.06 + idx * 0.05, () => {
            spawnVfx('raijinPillar', fl.x, fl.y + 18, 1.50, 0.72, { anchor: 'bottom', popIn: true });
          });
        });
        enemies.slice().forEach(e => dealDamage(e, stats.atk * 11.4, 290 * zack.dir, -70, true));
      });
      spawnPopup(zack.x, zack.y - 98, 'VOID-THUNDER CATACLYSM!', '#f1f5f9', 24);
    }
  },
  {
    raijin_cataclysm(hero, stats) {
      // RAIJIN (GOD) TAG-IN: VOID-THUNDER CATACLYSM!
      zack.burstTimer = 0.94;
      zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * 0.60));
      zack.shieldTimer = Math.max(zack.shieldTimer, 7.5);
      zack.shieldKind = 'raijin';
      const rec = typeof ensureHeroRecord === 'function' ? ensureHeroRecord('raijin') : state.heroProg[11];
      if (rec && rec.stars >= 2) {
        (hero.skills || []).forEach(sk => { sk.timer = Math.max(0, (sk.timer || 0) - 1.8); });
      }
      const rawT = findDensestTarget(210);
      const tgt = clampVfxPos(rawT.x, rawT.y, 50, 24, 14);
      const aimAng = Math.atan2(tgt.y - zack.y, tgt.x - zack.x);
      playResonanceSfx(3, true);
      spawnVfx('raijinAura', tgt.x, tgt.y + 6, 1.88, 1.08, { grounded: true, squishY: 0.48 });
      spawnVfx('raijinSlash', zack.x + Math.cos(aimAng) * 52, zack.y - 24 + Math.sin(aimAng) * 18, 1.76, 0.48, {
        rot: aimAng, vx: Math.cos(aimAng) * 700, vy: Math.sin(aimAng) * 400, drag: 0.90, trailCount: 3
      });
      spawnPopup(zack.x, zack.y - 98, hero.entryTitle || 'VOID-THUNDER CATACLYSM!', hero.entryColor || '#f1f5f9', 24);
      scheduleAction(0.20, () => {
        triggerHitstop(0.088, true);
        relicFlash.alpha = Math.max(relicFlash.alpha || 0, 0.48);
        relicFlash.color = '#f1f5f9';
        screenShake = Math.max(screenShake, 32);
        playSfx('meteor');
        spawnVfx('raijinNova', tgt.x, tgt.y - 28, 2.14, 1.02, { popIn: true });
        spawnRelicSparks(tgt.x, tgt.y, '#ffffff', 34, { speedMin: 180, speedMax: 440 });
        [-144, 144].forEach((ox, idx) => {
          const fl = clampVfxPos(tgt.x + ox, tgt.y + (idx === 0 ? -16 : 16), 38, 18, 10);
          spawnVfx('raijinPillar', fl.x, fl.y + 18, 1.46, 0.70, { anchor: 'bottom', popIn: true });
        });
        enemies.slice().forEach(e => {
          const ang = Math.atan2(e.y - tgt.y, e.x - tgt.x);
          dealDamage(e, stats.atk * 11.8, Math.cos(ang) * 350, Math.sin(ang) * 205, true);
        });
      });
    }
  });
})();
