// Main RAF game loop and deterministic startup bootstrap.
'use strict';

let lastT = performance.now();

function loop(now) {
  requestAnimationFrame(loop);
  const tNow = now || performance.now();
  const fpsCap = (state.gfx && typeof state.gfx.fpsCap === 'number') ? state.gfx.fpsCap : 60;
  if (fpsCap > 0) {
    const minFrameMs = 1000 / fpsCap;
    if ((tNow - lastT) < (minFrameMs - 1.5)) return;
  }
  const rawDt = Math.max(0.001, Math.min(0.05, (tNow - lastT) / 1000));
  lastT = tNow;
  const dt = rawDt;
  try {
    if (unlockPopupActive || (typeof battleTransitionActive !== 'undefined' && battleTransitionActive)) {
      // Hard pause arena combat, timers, and AI while player reads the Unlock Showcase or during battle transition
    } else if (hitstopTimer > 0) {
      hitstopTimer = Math.max(0, hitstopTimer - rawDt);
    } else {
      update(dt);
    }
    render();
    syncHudThrottled(now);
  } catch (err) {
    console.error('[GameLoop]', err);
    if (window.__SH_REPORT_ERROR) window.__SH_REPORT_ERROR('GameLoop', err);
    hitstopTimer = 0;
  }
}

(function bootstrapGame() {
  loadGameState();
  if (typeof ensureAllHeroRecords === 'function') ensureAllHeroRecords();
  if (typeof ensurePartyHeroSprites === 'function') ensurePartyHeroSprites();
  resize();
  for (let i = 0; i < 18; i++) spawnSwarmEnemy(true);
  rebuildSkillBar();
  rebuildSquadStrip();
  initControls();
  initEvent7d();
  syncDebugUiVisibility();
  applyLanguageToDom();
  syncEvent7dBadge();
  switchHeroTo(activeHeroIdx, false);
  zack.hp = getStats().maxHp;
  updateNavBadges();
  if (typeof initFtue === 'function') initFtue();
  if (getAfkInfo().ready) {
    setTimeout(() => openModal('afk'), 350);
  }
  if (typeof SupabaseOnline !== 'undefined' && typeof SupabaseOnline.init === 'function') {
    SupabaseOnline.init();
  }
  requestAnimationFrame(loop);
})();
