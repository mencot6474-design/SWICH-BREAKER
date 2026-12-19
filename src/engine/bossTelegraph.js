// Boss telegraph zones, auto-dodge system, impact craters, and telegraph renderer.
'use strict';

/* ===================== BOSS TELEGRAPH & AUTO-DODGE SYSTEM ===================== */
function spawnBossTelegraph(boss) {
  const b = arenaBounds();
  const bioIdx = Math.max(0, state.chapter - 1) % 3;
  // True 2.5D flattened floor perspective (ry ~ 0.43 * rx) — single clean red zone per boss attack
  const primarySpecs = [
    { name: 'HELLFIRE SLAM',  rx: 168, ry: 72, dur: 1.55 },
    { name: 'GLACIER NOVA',   rx: 176, ry: 76, dur: 1.55 },
    { name: 'ORBITAL STRIKE', rx: 172, ry: 74, dur: 1.48 }
  ];
  const sp = boss.isXmasMiniBoss
    ? { name: 'NUTCRACKER HALBERD CLEAVE', rx: 174, ry: 74, dur: 1.48 }
    : primarySpecs[bioIdx];
  const tx = Math.max(b.minX + 64, Math.min(b.maxX - 64, zack.x));
  const ty = Math.max(b.minY + 34, Math.min(b.maxY - 24, zack.y));
  const approachDir = (tx - boss.x) >= 0 ? 1 : -1;
  const landX = Math.max(b.minX + 46, Math.min(b.maxX - 46, tx - approachDir * 38));
  const landY = Math.max(b.minY + 26, Math.min(b.maxY - 18, ty + 4));
  boss.telegraphing = sp.dur;
  boss.telegraphMax = sp.dur;
  boss.telegraphTarget = { x: tx, y: ty };
  boss.leapStart = { x: boss.x, y: boss.y };
  boss.leapLand = { x: landX, y: landY };
  boss.leapLift = 0;
  boss.chargeDustCd = 0.08;

  bossTelegraphs.push({
    x: tx, y: ty, rx: sp.rx, ry: sp.ry,
    name: sp.name, bioIdx, bossRef: boss,
    timer: sp.dur, maxTimer: sp.dur, dodgeQueued: false
  });
  spawnDust(boss.x - 28, boss.y + 4, -36, 1.35);
  spawnDust(boss.x + 28, boss.y + 4, 36, 1.35);
  playSfx('smoke');
}

function detonateBossTelegraph(t) {
  const boss = t.bossRef;
  if (!boss || boss.hp <= 0) return;
  screenShake = Math.max(screenShake, 18);
  playSfx('meteor');

  // Boss lands directly at the rune edge & smashes greatsword into the center!
  if (boss.leapLand) {
    boss.x = boss.leapLand.x;
    boss.y = boss.leapLand.y;
  }
  boss.telegraphing = 0;
  boss.telegraphTarget = null;
  boss.leapStart = null;
  boss.leapLand = null;
  boss.leapLift = 0;
  boss.slamAnim = 0.48;
  boss.atkAnim = 0.54;
  boss.atkAnimMax = 0.54;
  boss.atkStartFrame = 2;
  boss.vx = 0;
  boss.vy = 0;
  spawnDust(boss.x - 36, boss.y + 5, -62, 1.55);
  spawnDust(boss.x + 36, boss.y + 5, 62, 1.55);
  spawnDust(boss.x, boss.y + 8, 0, 1.65);

  // Brief impact flash fade of the red zone (no lingering ghost zone overlapping the next attack)
  bossCraters.push({
    x: t.x,
    y: t.y + 4,
    w: Math.round(t.rx * 2.02),
    h: Math.round(t.ry * 1.78),
    life: 0.35,
    maxLife: 0.35
  });

  // 8-direction 360° Ground Pixel Dust Shockwave Ring around impact perimeter
  for (let k = 0; k < 8; k++) {
    const a = (Math.PI * 2 / 8) * k;
    const px = t.x + Math.cos(a) * (t.rx * 0.58);
    const py = t.y + 4 + Math.sin(a) * (t.ry * 0.62);
    spawnDust(px, py, Math.cos(a) * 68, 1.45);
  }

  const dx = (zack.x - t.x) / t.rx;
  const dy = (zack.y - t.y) / t.ry;
  const inside = (dx * dx + dy * dy) <= 1.0;
  if (!inside || zack.iframeTimer > 0) {
    if (!t.isSecondaryRune) {
      state.overdriveTimer = Math.max(state.overdriveTimer || 0, 1.5);
      const stDodge = getStats();
      zack.hp = Math.min(stDodge.maxHp, zack.hp + Math.round(stDodge.maxHp * 0.05));
      spawnPopup(zack.x, zack.y - 68, 'PERFECT DODGE! +OVERDRIVE', '#5df2ff', 16);
    } else {
      spawnPopup(zack.x, zack.y - 68, 'DODGED!', '#5df2ff', 15);
    }
    return;
  }

  const stats = getStats();
  let incoming = Math.round(boss.atk * (t.isSecondaryRune ? 1.65 : 2.35));
  if (zack.shieldHp > 0) {
    const absorbed = Math.min(zack.shieldHp, incoming);
    zack.shieldHp -= absorbed;
    incoming -= absorbed;
    if (zack.shieldHp <= 0) {
      zack.shieldTimer = 0;
      triggerSmokeCloakCounterBurst();
    }
  }
  if (incoming > 0) {
    zack.hp = Math.max(1, zack.hp - incoming);
    zack.hitFlash = 0.22;
    spawnPopup(zack.x, zack.y - 68, `-${fmtNum(incoming)}`, '#ff4769', 17);
    if (zack.hp <= 1) {
      if (state.activeDungeon) {
        if (state.activeDungeon.id === 'world_boss') finishDungeonRun(true, `Squad Fallen to ${t.name} — Damage Recorded!`);
        else finishDungeonRun(false, `Defeated by ${t.name} — Returned to ${stageLabel()}`);
      }
      else if (state.bossActive) failBossToFarmLoop(`Defeated by ${t.name}`);
    }
  }
}

function drawBossTelegraphs() {
  const img = IMGS.vfxBossTelegraph4f;
  const hasRune = !!(img && img.complete && img.naturalWidth);
  const fw = hasRune ? Math.floor(img.naturalWidth / 4) : 0;
  const fh = hasRune ? img.naturalHeight : 0;

  // 1. Subtle Glowing Ember Residue left flat on the arena floor after Boss detonation (ZERO dark floating shadow!)
  if (bossCraters.length && hasRune) {
    bossCraters.forEach(c => {
      const a = Math.max(0, Math.min(1, c.life / c.maxLife));
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.globalAlpha = 0.52 * a;
      ctx.drawImage(
        img,
        3 * fw, 0, fw, fh,
        Math.round(c.x - c.w / 2), Math.round(c.y - c.h / 2), c.w, c.h
      );
      ctx.restore();
    });
  }

  if (!bossTelegraphs.length || !hasRune) return;
  bossTelegraphs.forEach(t => {
    const prog = Math.max(0, Math.min(1, 1 - t.timer / t.maxTimer));
    const frame = Math.min(3, Math.floor(prog * 4));
    const lockPulse = prog > 0.82 ? (1 + Math.sin(performance.now() * 0.045) * 0.03) : 1;
    const dw = Math.round(t.rx * 2.12 * lockPulse);
    const dh = Math.round(t.ry * 1.96 * lockPulse);
    const gy = Math.round(t.y + 4);
    // Pure flat glowing rune directly on the floor tiles — ZERO dark shadow underneath!
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.globalAlpha = 0.90 + prog * 0.08;
    ctx.drawImage(
      img,
      frame * fw, 0, fw, fh,
      Math.round(t.x - dw / 2), Math.round(gy - dh / 2), dw, dh
    );
    ctx.restore();
  });
}
