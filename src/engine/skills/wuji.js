// Wuji (GOD) skill kit and tag-entry burst — Zen Ink-Wash Precision, Crisp Twin Swords & Grand Taiji Execution (Zero Clutter).
'use strict';

(function registerWujiGODKit() {
  function prepareWujiCast(burstDur) {
    zack.state = 'burst'; zack.frame = 0; zack.animTimer = 0; zack.burstTimer = burstDur;
    const target = findNearestEnemy(zack.x, zack.y, 265) || findNearestEnemy();
    const baseAng = target ? Math.atan2(target.y - zack.y, target.x - zack.x) : (zack.dir > 0 ? 0 : Math.PI);
    if (target) zack.dir = target.x >= zack.x ? 1 : -1;
    const dist = target ? Math.min(205, Math.hypot(target.x - zack.x, target.y - zack.y)) : 120;
    const pt = clampVfxPos(zack.x + Math.cos(baseAng) * dist, zack.y + Math.sin(baseAng) * dist, 38, 18, 10);
    return { baseAng, tx: pt.x, ty: pt.y };
  }

  registerHeroSkills({
    wuji_twin_arc(stats) {
      const { baseAng } = prepareWujiCast(0.46);
      // S1: Single Razor-Sharp Twin-Sword Draw — 1 crisp oversized wujiSlash so twin flying swords -> giant X-cross read cleanly!
      playSfx('burst');
      screenShake = Math.max(screenShake, 15);
      // Clamp pitch gently so twin horizontal spirit-swords never tilt awkwardly vertical
      const cleanAng = Math.cos(baseAng) >= 0
        ? Math.max(-0.28, Math.min(0.28, baseAng))
        : (baseAng >= 0 ? Math.max(Math.PI - 0.28, baseAng) : Math.min(-Math.PI + 0.28, baseAng));
      spawnVfx('wujiSlash', zack.x + Math.cos(cleanAng) * 52, zack.y - 24 + Math.sin(cleanAng) * 14, 1.46, 0.56, {
        rot: cleanAng,
        vx: Math.cos(cleanAng) * 560,
        vy: Math.sin(cleanAng) * 280,
        drag: 0.90,
        trailCount: 2
      });
      scheduleAction(0.16, () => {
        playSfx('kunai');
        enemies.slice().forEach(e => {
          if (Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.2) < 270) {
            dealDamage(e, stats.atk * 6.8, Math.cos(baseAng) * 205, -24, true);
          }
        });
      });
      spawnPopup(zack.x, zack.y - 82, 'TWIN YIN-YANG DRAW!', '#e2e8f0', 18);
    },

    wuji_sword_array(stats) {
      prepareWujiCast(0.56);
      // S2: Three Grand Sword-Ponds — 3 large, wide-spaced ink-pond 5-sword arrays (left, center, right) with zero overlap!
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 50, 24, 14);
      zack.dir = tgt.x >= zack.x ? 1 : -1;
      playSfx('kunai');
      const ponds = [
        { pt: clampVfxPos(tgt.x - 128, tgt.y - 16, 38, 18, 10), delay: 0.00, scale: 1.32 },
        { pt: clampVfxPos(tgt.x + 128, tgt.y + 16, 38, 18, 10), delay: 0.09, scale: 1.32 },
        { pt: tgt,                                               delay: 0.19, scale: 1.54 }
      ];
      ponds.forEach((p, idx) => {
        scheduleAction(p.delay, () => {
          spawnVfx('wujiPillar', p.pt.x, p.pt.y + 18, p.scale, 0.68, { anchor: 'bottom', popIn: true });
          playSfx('smoke');
          scheduleAction(0.16, () => {
            screenShake = Math.max(screenShake, idx === 2 ? 20 : 14);
            enemies.slice().forEach(e => {
              if (Math.hypot(e.x - p.pt.x, (e.y - p.pt.y) * 1.25) < (idx === 2 ? 175 : 145)) {
                dealDamage(e, stats.atk * (idx === 2 ? 7.4 : 5.8), 0, -48, true);
              }
            });
          });
        });
      });
      spawnPopup(tgt.x, tgt.y - 86, 'GRAND SWORD ARRAY!', '#e2e8f0', 18);
    },

    wuji_ink_descent(stats) {
      prepareWujiCast(0.60);
      // S3: Zen Ink Stillness -> Giant 8-Sword Taiji Burst — 1 clean floor seal -> heavy hitstop -> massive unobstructed Taiji nova!
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 50, 24, 14);
      zack.dir = tgt.x >= zack.x ? 1 : -1;
      playSfx('smoke');
      screenShake = Math.max(screenShake, 14);
      spawnVfx('wujiAura', tgt.x, tgt.y + 6, 1.66, 0.92, { grounded: true, squishY: 0.48 });
      spawnRelicSparks(tgt.x, tgt.y, '#e2e8f0', 22, { implode: true });
      scheduleAction(0.24, () => {
        triggerHitstop(0.06, false);
        playSfx('meteor');
        screenShake = Math.max(screenShake, 22);
        spawnVfx('wujiNova', tgt.x, tgt.y - 24, 1.82, 0.92, { popIn: true });
        enemies.slice().forEach(e => {
          if (Math.hypot(e.x - tgt.x, (e.y - tgt.y) * 1.2) < 245) {
            dealDamage(e, stats.atk * 7.8, 0, -44, true);
          }
        });
      });
      spawnPopup(tgt.x, tgt.y - 88, 'HEAVENSWORD TAIJI!', '#e2e8f0', 19);
    },

    wuji_taiji_ward(stats) {
      prepareWujiCast(0.52);
      // S4: Octagonal Sword Sanctuary — 68% Shield + 6.5s Overdrive + crisp ink seal + 1 rising ink-sword fan (clean, no orbit clutter)!
      playSfx('shield');
      zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * 0.68));
      zack.shieldTimer = Math.max(zack.shieldTimer, 8.5);
      zack.shieldKind = 'wuji';
      state.overdriveTimer = Math.max(state.overdriveTimer || 0, 6.5);
      screenShake = Math.max(screenShake, 14);
      spawnVfx('wujiAura', zack.x, zack.y + 6, 1.68, 0.90, { grounded: true, squishY: 0.48, followZack: true });
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 44, 20, 12);
      spawnVfx('wujiPillar', tgt.x, tgt.y + 18, 1.38, 0.68, { anchor: 'bottom', popIn: true });
      scheduleAction(0.16, () => {
        enemies.slice().forEach(e => {
          if (Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.2) < 250) {
            const ang = Math.atan2(e.y - zack.y, e.x - zack.x);
            dealDamage(e, stats.atk * 5.9, Math.cos(ang) * 240, -30, true);
          }
        });
      });
      spawnPopup(zack.x, zack.y - 88, 'TAIJI MIRROR WARD!', '#e2e8f0', 19);
    },

    wuji_sovereign(stats) {
      prepareWujiCast(0.86);
      // S5: LIMITLESS TAIJI SOVEREIGN — Zen floor seal + 1 colossal horizontal sword cut -> heavy hitstop -> GIANT 8-Sword Taiji Burst + 2 wide sword ponds!
      const raw = findDensestTarget(205);
      const tgt = clampVfxPos(raw.x, raw.y, 52, 24, 14);
      zack.dir = tgt.x >= zack.x ? 1 : -1;
      const drawAng = zack.dir >= 0 ? 0 : Math.PI;
      playResonanceSfx(3, true);
      screenShake = Math.max(screenShake, 16);
      spawnVfx('wujiAura', tgt.x, tgt.y + 6, 1.96, 1.12, { grounded: true, squishY: 0.48 });
      spawnVfx('wujiSlash', zack.x + zack.dir * 52, zack.y - 24, 1.56, 0.50, {
        rot: drawAng, vx: zack.dir * 620, vy: 0, drag: 0.90, trailCount: 2
      });
      // Climax Sovereign 8-Sword Taiji Burst
      scheduleAction(0.26, () => {
        triggerHitstop(0.095, true);
        relicFlash.alpha = 0.44; relicFlash.color = '#e2e8f0';
        screenShake = Math.max(screenShake, 28);
        playSfx('meteor');
        spawnVfx('wujiNova', tgt.x, tgt.y - 28, 2.15, 1.05, { popIn: true });
        spawnRelicSparks(tgt.x, tgt.y, '#f8fafc', 32, { speedMin: 180, speedMax: 420 });
        [-144, 144].forEach((ox, idx) => {
          const fl = clampVfxPos(tgt.x + ox, tgt.y + (idx === 0 ? -16 : 16), 38, 18, 10);
          scheduleAction(0.06 + idx * 0.05, () => {
            spawnVfx('wujiPillar', fl.x, fl.y + 18, 1.38, 0.70, { anchor: 'bottom', popIn: true });
          });
        });
        enemies.slice().forEach(e => dealDamage(e, stats.atk * 11.2, 255 * zack.dir, -68, true));
      });
      spawnPopup(zack.x, zack.y - 98, 'LIMITLESS TAIJI SOVEREIGN!', '#e2e8f0', 24);
    }
  },
  {
    wuji_sovereign(hero, stats) {
      // WUJI (GOD) TAG-IN: LIMITLESS TAIJI SOVEREIGN!
      zack.burstTimer = 0.94;
      zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * 0.58));
      zack.shieldTimer = Math.max(zack.shieldTimer, 7.5);
      zack.shieldKind = 'wuji';
      const rec = typeof ensureHeroRecord === 'function' ? ensureHeroRecord('wuji') : state.heroProg[10];
      if (rec && rec.stars >= 2) {
        (hero.skills || []).forEach(sk => { sk.timer = Math.max(0, (sk.timer || 0) - 1.8); });
      }
      const rawT = findDensestTarget(210);
      const tgt = clampVfxPos(rawT.x, rawT.y, 50, 24, 14);
      playResonanceSfx(3, true);
      spawnVfx('wujiAura', tgt.x, tgt.y + 6, 1.90, 1.08, { grounded: true, squishY: 0.48 });
      spawnRelicSparks(tgt.x, tgt.y, '#f8fafc', 28, { implode: true });
      spawnPopup(zack.x, zack.y - 98, hero.entryTitle || 'LIMITLESS TAIJI SOVEREIGN!', hero.entryColor || '#e2e8f0', 24);
      scheduleAction(0.22, () => {
        triggerHitstop(0.085, true);
        relicFlash.alpha = Math.max(relicFlash.alpha || 0, 0.44);
        relicFlash.color = '#e2e8f0';
        screenShake = Math.max(screenShake, 28);
        playSfx('meteor');
        spawnVfx('wujiNova', tgt.x, tgt.y - 28, 2.12, 1.02, { popIn: true });
        [-142, 142].forEach((ox, idx) => {
          const fl = clampVfxPos(tgt.x + ox, tgt.y + (idx === 0 ? -16 : 16), 38, 18, 10);
          spawnVfx('wujiPillar', fl.x, fl.y + 18, 1.36, 0.68, { anchor: 'bottom', popIn: true });
        });
        enemies.slice().forEach(e => {
          const ang = Math.atan2(e.y - tgt.y, e.x - tgt.x);
          dealDamage(e, stats.atk * 11.6, Math.cos(ang) * 330, Math.sin(ang) * 195, true);
        });
      });
    }
  });
})();
