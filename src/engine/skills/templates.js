// Composable data-driven skill and tag-entry template engine for scalable hero kits.
'use strict';

/* ===================== COMPOSABLE SKILL TEMPLATE ENGINE ===================== */
function _prepTemplateCast(sk, fallbackBurstDur = 0.62) {
  zack.state = 'burst';
  zack.frame = 0;
  zack.animTimer = 0;
  zack.burstTimer = Math.max(zack.burstTimer || 0, sk.burstDur || fallbackBurstDur);
  const target = sk.preferDensest ? findDensestTarget(205) : (findNearestEnemy(zack.x, zack.y, 265) || findNearestEnemy());
  const baseAng = target && typeof target.x === 'number'
    ? Math.atan2(target.y - zack.y, target.x - zack.x)
    : (zack.dir > 0 ? 0 : Math.PI);
  if (target && typeof target.x === 'number') {
    zack.dir = target.x >= zack.x ? 1 : -1;
  }
  const rawDist = (target && typeof target.x === 'number') ? Math.hypot(target.x - zack.x, target.y - zack.y) : 120;
  const stepDist = Math.min(205, rawDist);
  const pt = clampVfxPos(zack.x + Math.cos(baseAng) * stepDist, zack.y + Math.sin(baseAng) * stepDist, 38, 18, 10);
  return { target, baseAng, tx: pt.x, ty: pt.y };
}

function _tplVfxOpts(sk, baseOpts = {}) {
  const opts = { ...baseOpts };
  if (sk.filter) opts.filter = sk.filter;
  if (sk.additive !== undefined) opts.additive = sk.additive;
  return opts;
}

const SKILL_TEMPLATES = {
  projectile_fan(stats, sk) {
    const { baseAng } = _prepTemplateCast(sk, 0.56);
    const count = Math.max(1, sk.count || 3);
    const spread = sk.spread !== undefined ? sk.spread : 0.18;
    const speed = sk.speed || 680;
    const range = sk.range || 400;
    const vfx = sk.vfx || 'kunai';
    const mult = sk.mult || 3.2;
    const forceCrit = Boolean(sk.forceCrit);
    playSfx(sk.sfx || 'kunai');
    screenShake = Math.max(screenShake, sk.shake || 9);
    const mid = (count - 1) / 2;
    for (let i = 0; i < count; i++) {
      const off = (i - mid) * spread;
      scheduleAction(i * (sk.stagger || 0.05), () => {
        const ang = baseAng + off;
        spawnVfx(vfx, zack.x + Math.cos(ang) * 28, zack.y - 22 + Math.sin(ang) * 14, sk.vfxScale || 1.25, sk.vfxDur || 0.46, _tplVfxOpts(sk, {
          rot: ang,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * (speed * 0.65),
          drag: 0.95,
          trailCount: sk.trailCount || 2,
          additive: true
        }));
      });
    }
    enemies.slice().forEach(e => {
      if (Math.hypot(e.x - zack.x, e.y - zack.y) < range) {
        dealDamage(e, stats.atk * mult, Math.cos(baseAng) * (sk.knock || 165), Math.sin(baseAng) * 80, forceCrit);
      }
    });
    spawnPopup(zack.x, zack.y - 76, (sk.popup || sk.name || 'SKILL!').toUpperCase(), sk.color || '#5df2ff', 16);
  },

  dash_strike(stats, sk) {
    const { tx, ty } = _prepTemplateCast(sk, 0.64);
    const col = sk.color || '#4dffb8';
    playSfx(sk.sfx || 'lightning');
    screenShake = Math.max(screenShake, sk.shake || 14);
    if (typeof spawnRelicHeroGhost === 'function') {
      for (let g = 0; g < 3; g++) spawnRelicHeroGhost(col);
    }
    const b = arenaBounds();
    zack.x = Math.max(b.minX, Math.min(b.maxX, tx - zack.dir * 38));
    zack.y = Math.max(b.minY, Math.min(b.maxY, ty));
    spawnVfx(sk.vfx || 'solarPillar', tx, ty + 10, sk.vfxScale || 1.50, sk.vfxDur || 0.56, _tplVfxOpts(sk, { anchor: 'bottom', popIn: true, additive: true }));
    if (typeof spawnRelicRing === 'function') spawnRelicRing(tx, ty, col, sk.radius || 220, 0.42, 4);
    const radius = sk.radius || 270;
    const mult = sk.mult || 4.8;
    enemies.slice().forEach(e => {
      if (Math.hypot(e.x - tx, e.y - ty) < radius) {
        dealDamage(e, stats.atk * mult, (sk.knock || 180) * zack.dir, -35, sk.forceCrit !== false);
      }
    });
    spawnPopup(zack.x, zack.y - 80, (sk.popup || sk.name || 'DASH STRIKE!').toUpperCase(), col, 17);
  },

  ground_aoe(stats, sk) {
    const { tx, ty } = _prepTemplateCast(sk, 0.66);
    const col = sk.color || '#ffaa44';
    const radius = sk.radius || 280;
    const mult = sk.mult || 5.2;
    const delay = sk.delay || 0;
    playSfx(sk.sfx || 'meteor');
    screenShake = Math.max(screenShake, sk.shake || 15);
    spawnVfx(sk.vfx || 'meteor', tx, ty + 8, sk.vfxScale || 1.65, sk.vfxDur || 0.64, _tplVfxOpts(sk, {
      anchor: 'bottom',
      popIn: Boolean(sk.popIn),
      fallFromX: sk.fallFromX || 0,
      fallFromY: sk.fallFromY || 0,
      fallDur: sk.fallDur || 0.16,
      additive: sk.additive !== false
    }));
    const applyHit = () => {
      if (sk.secondVfx) {
        spawnVfx(sk.secondVfx, tx, ty + 4, sk.secondScale || 1.75, 0.52, _tplVfxOpts(sk, { grounded: true, squishY: 0.5, additive: true }));
      }
      if (typeof spawnRelicRing === 'function') spawnRelicRing(tx, ty, col, radius, 0.46, 4);
      enemies.slice().forEach(e => {
        if (Math.hypot(e.x - tx, e.y - ty) < radius) {
          const ang = Math.atan2(e.y - ty, e.x - tx);
          dealDamage(e, stats.atk * mult, Math.cos(ang) * (sk.knock || 170), Math.sin(ang) * 90, sk.forceCrit !== false);
        }
      });
    };
    if (delay > 0) scheduleAction(delay, applyHit);
    else applyHit();
    spawnPopup(zack.x, zack.y - 82, (sk.popup || sk.name || 'IMPACT!').toUpperCase(), col, 17);
  },

  pull_vortex(stats, sk) {
    const { tx, ty } = _prepTemplateCast(sk, 0.66);
    const col = sk.color || '#ffaa44';
    const pullRadius = sk.pullRadius || 360;
    const detRadius = sk.radius || 260;
    const pullForce = sk.pullForce || 0.42;
    playSfx(sk.sfx || 'smoke');
    screenShake = Math.max(screenShake, sk.shake || 14);
    spawnVfx(sk.vfx || 'voidCollapse', tx, ty + 4, sk.vfxScale || 1.75, sk.vfxDur || 0.66, _tplVfxOpts(sk, { grounded: true, squishY: 0.52, additive: true }));
    if (typeof spawnRelicSparks === 'function') spawnRelicSparks(tx, ty, col, 22, { implode: true });
    enemies.slice().forEach(e => {
      if (Math.hypot(e.x - tx, e.y - ty) < pullRadius) {
        if (!e.isBoss && !e.isTitanCore && !e.isTitanHand && isEnemyInCombatZone(e)) {
          e.x += (tx - e.x) * pullForce;
          e.y += (ty - e.y) * (pullForce * 0.85);
        }
        dealDamage(e, stats.atk * (sk.initialMult || 2.6), 0, 0, false);
      }
    });
    scheduleAction(sk.delay || 0.30, () => {
      screenShake = Math.max(screenShake, 13);
      spawnVfx(sk.secondVfx || 'yomiVortex', tx, ty + 4, 1.45, 0.48, _tplVfxOpts(sk, { grounded: true, squishY: 0.5, additive: true }));
      enemies.slice().forEach(e => {
        if (Math.hypot(e.x - tx, e.y - ty) < detRadius) {
          dealDamage(e, stats.atk * (sk.mult || 3.8), 0, -40, true);
        }
      });
    });
    spawnPopup(zack.x, zack.y - 80, (sk.popup || sk.name || 'VORTEX!').toUpperCase(), col, 18);
  },

  chain_strike(stats, sk) {
    const { tx, ty } = _prepTemplateCast(sk, 0.64);
    const col = sk.color || '#70e4ff';
    const count = Math.max(1, sk.count || 4);
    const mult = sk.mult || 4.8;
    playSfx(sk.sfx || 'lightning');
    screenShake = Math.max(screenShake, sk.shake || 13);
    const picks = getEnemiesInRange(275).slice(0, count);
    const list = picks.length ? picks : [{ x: tx, y: ty }];
    list.forEach((e, i) => {
      scheduleAction(i * (sk.stagger || 0.065), () => {
        spawnVfx(sk.vfx || 'thunder', e.x, e.y + 10, sk.vfxScale || 1.42, sk.vfxDur || 0.52, _tplVfxOpts(sk, {
          anchor: 'bottom',
          popIn: Boolean(sk.popIn),
          fallFromX: sk.fallFromX || 0,
          fallFromY: sk.fallFromY !== undefined ? sk.fallFromY : -120,
          fallDur: sk.fallDur || 0.13,
          additive: true
        }));
        if (e.hp !== undefined) {
          dealDamage(e, stats.atk * mult, 0, -35, sk.forceCrit !== false);
        }
      });
    });
    spawnPopup(zack.x, zack.y - 80, (sk.popup || sk.name || 'CHAIN STRIKE!').toUpperCase(), col, 17);
  },

  shield_buff(stats, sk) {
    _prepTemplateCast(sk, 0.56);
    const col = sk.color || '#5df2ff';
    playSfx(sk.sfx || 'shield');
    if (sk.shieldPct) {
      zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * sk.shieldPct));
      zack.shieldTimer = Math.max(zack.shieldTimer, sk.shieldDur || 6.5);
      if (sk.shieldKind) zack.shieldKind = sk.shieldKind;
    }
    if (sk.healPct) {
      zack.hp = Math.min(stats.maxHp, zack.hp + Math.round(stats.maxHp * sk.healPct));
    }
    if (sk.overdriveDur) {
      state.overdriveTimer = Math.max(state.overdriveTimer || 0, sk.overdriveDur);
    }
    if (sk.lifestealDur) {
      zack.lifestealTimer = Math.max(zack.lifestealTimer || 0, sk.lifestealDur);
    }
    if (sk.cdrSec) {
      (getActiveHero().skills || []).forEach(s => {
        if (s.id !== sk.id) s.timer = Math.max(0, (s.timer || 0) - sk.cdrSec);
      });
    }
    spawnVfx(sk.vfx || 'aegisDawn', zack.x, zack.y + 4, sk.vfxScale || 1.75, sk.vfxDur || 0.64, _tplVfxOpts(sk, { grounded: true, squishY: 0.48, additive: true }));
    if (typeof spawnRelicSparks === 'function') spawnRelicSparks(zack.x, zack.y, col, 20, { rise: true });
    if (sk.mult && sk.mult > 0) {
      const radius = sk.radius || 240;
      enemies.slice().forEach(e => {
        if (Math.hypot(e.x - zack.x, e.y - zack.y) < radius) {
          const ang = Math.atan2(e.y - zack.y, e.x - zack.x);
          dealDamage(e, stats.atk * sk.mult, Math.cos(ang) * 240, Math.sin(ang) * 140, Boolean(sk.forceCrit));
        }
      });
    }
    spawnPopup(zack.x, zack.y - 84, (sk.popup || sk.name || 'AEGIS!').toUpperCase(), col, 17);
  },

  orbital_beam(stats, sk) {
    const { tx, ty } = _prepTemplateCast(sk, 0.76);
    const col = sk.color || '#e879f9';
    const mult = sk.mult || 8.5;
    triggerHitstop(sk.hitstop || 0.070, true);
    screenShake = Math.max(screenShake, sk.shake || 24);
    if (typeof playResonanceSfx === 'function') playResonanceSfx(3, Boolean(sk.isGod));
    else playSfx('burst');
    if (typeof spawnRelicBeam === 'function') spawnRelicBeam('pillar', tx, ty + 6, tx, 0, col, 0.56, sk.beamWidth || 28);
    spawnVfx(sk.vfx || 'genesisBeam', tx, ty + 14, sk.vfxScale || 1.90, sk.vfxDur || 0.66, _tplVfxOpts(sk, { anchor: 'bottom', additive: true }));
    if (typeof spawnRelicRing === 'function') spawnRelicRing(tx, ty, col, sk.radius || 320, 0.54, 6);
    if (typeof spawnRelicSparks === 'function') spawnRelicSparks(tx, ty, col, 32, { speedMin: 160, speedMax: 400 });
    enemies.slice().forEach(e => {
      dealDamage(e, stats.atk * mult, (sk.knock || 220) * zack.dir, -55, true);
    });
    spawnPopup(zack.x, zack.y - 94, (sk.popup || sk.name || 'ORBITAL JUDGMENT!').toUpperCase(), col, 21);
  },

  time_freeze(stats, sk) {
    _prepTemplateCast(sk, 0.68);
    const col = sk.color || '#ff385c';
    state.timeStopTimer = Math.max(state.timeStopTimer || 0, sk.freezeDur || 2.8);
    playSfx(sk.sfx || 'burst');
    screenShake = Math.max(screenShake, sk.shake || 16);
    spawnVfx(sk.vfx || 'kronosDomain', zack.x, zack.y + 4, sk.vfxScale || 1.85, 0.72, _tplVfxOpts(sk, { grounded: true, squishY: 0.5, additive: true }));
    const mult = sk.mult || 4.2;
    const radius = sk.radius || 340;
    enemies.slice().forEach(e => {
      if (Math.hypot(e.x - zack.x, e.y - zack.y) < radius) {
        dealDamage(e, stats.atk * mult, 0, 0, true);
      }
    });
    spawnPopup(zack.x, zack.y - 86, (sk.popup || sk.name || 'TIME STOP!').toUpperCase(), col, 19);
  },

  nova_burst(stats, sk) {
    _prepTemplateCast(sk, 0.68);
    const col = sk.color || '#b975ff';
    const radius = sk.radius || 330;
    const waves = Math.max(1, sk.waves || 2);
    const mult = sk.mult || 3.4;
    playSfx(sk.sfx || 'burst');
    screenShake = Math.max(screenShake, sk.shake || 15);
    spawnVfx(sk.vfx || 'overdrive', zack.x, zack.y + 6, sk.vfxScale || 1.95, 0.70, _tplVfxOpts(sk, { grounded: true, squishY: 0.68, followZack: true }));
    for (let w = 0; w < waves; w++) {
      scheduleAction(w * (sk.waveGap || 0.22), () => {
        if (typeof spawnRelicRing === 'function') spawnRelicRing(zack.x, zack.y, col, radius * 0.85, 0.42, 4);
        enemies.slice().forEach(e => {
          if (Math.hypot(e.x - zack.x, (e.y - zack.y) * 1.25) < radius) {
            const ang = Math.atan2(e.y - zack.y, e.x - zack.x);
            dealDamage(e, stats.atk * mult, Math.cos(ang) * 240, Math.sin(ang) * 140, sk.forceCrit !== false);
          }
        });
      });
    }
    spawnPopup(zack.x, zack.y - 84, (sk.popup || sk.name || 'NOVA BURST!').toUpperCase(), col, 19);
  },

  homing_barrage(stats, sk) {
    const { tx, ty } = _prepTemplateCast(sk, 0.66);
    const col = sk.color || '#ff4d88';
    const count = Math.max(1, sk.count || 5);
    const mult = sk.mult || 4.4;
    playSfx(sk.sfx || 'burst');
    screenShake = Math.max(screenShake, sk.shake || 14);
    const picks = getEnemiesInRange(275).slice(0, count);
    const list = picks.length ? picks : [{ x: tx, y: ty }];
    list.forEach((e, i) => {
      scheduleAction(i * (sk.stagger || 0.06), () => {
        if (typeof spawnRelicBeam === 'function') {
          spawnRelicBeam('homing', zack.x, zack.y - 34, e.x, e.y - 20, col, 0.32, sk.beamWidth || 7);
        }
        if (sk.vfx) {
          spawnVfx(sk.vfx, e.x, e.y, sk.vfxScale || 1.15, 0.44, _tplVfxOpts(sk, { grounded: true, squishY: 0.55, additive: true }));
        }
        if (e.hp !== undefined) {
          dealDamage(e, stats.atk * mult, 0, -45, true);
        }
      });
    });
    spawnPopup(zack.x, zack.y - 84, (sk.popup || sk.name || 'HOMING BARRAGE!').toUpperCase(), col, 18);
  },

  line_cleave(stats, sk) {
    const { baseAng } = _prepTemplateCast(sk, 0.58);
    const col = sk.color || '#5effc8';
    const range = sk.range || 380;
    const mult = sk.mult || 4.6;
    playSfx(sk.sfx || 'burst');
    screenShake = Math.max(screenShake, sk.shake || 12);
    const slashes = Math.max(1, sk.count || 2);
    const mid = (slashes - 1) / 2;
    for (let i = 0; i < slashes; i++) {
      const off = (i - mid) * (sk.spread || 0.20);
      scheduleAction(i * 0.055, () => {
        const ang = baseAng + off;
        spawnVfx(sk.vfx || 'yomiSlash', zack.x + Math.cos(ang) * 40, zack.y - 22 + Math.sin(ang) * 18, sk.vfxScale || 1.40, 0.46, _tplVfxOpts(sk, {
          rot: ang,
          vx: Math.cos(ang) * 600,
          vy: Math.sin(ang) * 380,
          drag: 0.93,
          trailCount: 2,
          additive: true
        }));
      });
    }
    enemies.slice().forEach(e => {
      if (Math.hypot(e.x - zack.x, e.y - zack.y) < range) {
        dealDamage(e, stats.atk * mult, 180 * zack.dir, 0, sk.forceCrit !== false);
      }
    });
    spawnPopup(zack.x, zack.y - 78, (sk.popup || sk.name || 'CLEAVE!').toUpperCase(), col, 17);
  }
};

function executeSkillTemplate(templateName, stats, sk) {
  const fn = SKILL_TEMPLATES[templateName];
  if (!fn) return false;
  fn(stats, sk || {});
  return true;
}

function executeEntryTemplate(hero, stats, spec) {
  const s = spec || {};
  const col = s.color || hero.entryColor || '#ffd95a';
  zack.burstTimer = s.burstDur || 0.94;
  if (s.shieldPct) {
    zack.shieldHp = Math.max(zack.shieldHp, Math.round(stats.maxHp * s.shieldPct));
    zack.shieldTimer = Math.max(zack.shieldTimer, s.shieldDur || 6.0);
    if (s.shieldKind) zack.shieldKind = s.shieldKind;
  }
  if (s.overdriveDur) state.overdriveTimer = Math.max(state.overdriveTimer || 0, s.overdriveDur);
  if (s.freezeDur) state.timeStopTimer = Math.max(state.timeStopTimer || 0, s.freezeDur);
  if (s.cdrSec) {
    (hero.skills || []).forEach(sk => { sk.timer = Math.max(0, (sk.timer || 0) - s.cdrSec); });
  }
  const rawT = findDensestTarget(210);
  const tx = rawT.x;
  const ty = rawT.y;
  screenShake = Math.max(screenShake, s.shake || 20);
  if (typeof playResonanceSfx === 'function') playResonanceSfx(s.resTier || 2, Boolean(s.isGod));
  else playSfx('burst');
  spawnVfx(s.vfx || 'overdrive', tx, ty + 6, s.vfxScale || 1.95, 0.72, _tplVfxOpts(s, { grounded: true, squishY: 0.52, additive: true }));
  if (typeof spawnRelicRing === 'function') spawnRelicRing(tx, ty, col, s.radius || 300, 0.50, 5);
  spawnPopup(zack.x, zack.y - 96, hero.entryTitle || 'TAG-IN BURST!', col, 21);
  if (s.pullForce) {
    enemies.slice().forEach(e => {
      if (!e.isBoss && !e.isTitanCore && !e.isTitanHand && isEnemyInCombatZone(e) && Math.hypot(e.x - tx, e.y - ty) < 400) {
        e.x += (tx - e.x) * s.pullForce;
        e.y += (ty - e.y) * (s.pullForce * 0.85);
      }
    });
  }
  scheduleAction(s.delay || 0.22, () => {
    screenShake = Math.max(screenShake, s.shake || 20);
    playSfx('meteor');
    const mult = s.mult || 6.5;
    enemies.slice().forEach(e => {
      const ang = Math.atan2(e.y - ty, e.x - tx);
      dealDamage(e, stats.atk * mult, Math.cos(ang) * 300, Math.sin(ang) * 180, true);
    });
  });
}
