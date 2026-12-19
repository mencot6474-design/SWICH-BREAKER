// HUD control button bindings, toggles, guide quest click handler, and autosave timer.
'use strict';

let langBtnEl = null;

function initControls() {
  document.getElementById('btn-dng-exit').addEventListener('click', () => {
    finishDungeonRun(false, 'Exited Dungeon — Returned to Stage.');
  });

  document.getElementById('btn-boss-trigger').addEventListener('click', () => {
    const gate = canTriggerStageBoss();
    if (!gate.ok) { showToast(gate.reason); return; }
    spawnBossOverlord();
  });

  document.getElementById('btn-tag-burst').addEventListener('click', triggerTagBurst);

  document.getElementById('toggle-auto-skill').addEventListener('click', () => {
    state.autoSkill = !state.autoSkill;
    const tog = document.getElementById('toggle-auto-skill');
    const lbl = document.getElementById('lbl-auto-skill');
    if (tog) tog.classList.toggle('is-on', state.autoSkill);
    if (lbl) lbl.classList.toggle('on', state.autoSkill);
    saveGameState();
  });

  document.getElementById('toggle-auto-burst').addEventListener('click', () => {
    if (!isAutoSwitchUnlocked()) {
      showToast('Auto-Switch unlocks at CH 2-1!');
      return;
    }
    state.autoBurst = !state.autoBurst;
    const tog = document.getElementById('toggle-auto-burst');
    const lbl = document.getElementById('lbl-auto-burst');
    if (tog) tog.classList.toggle('is-on', state.autoBurst);
    if (lbl) lbl.classList.toggle('on', state.autoBurst);
    saveGameState();
  });

  document.getElementById('btn-afk').addEventListener('click', () => openModal('afk'));

  document.getElementById('btn-audio').addEventListener('click', () => {
    initAudio();
    openModal('audio');
  });

  document.getElementById('btn-hero-hud').addEventListener('click', () => {
    _pfAvatarDrawerOpen = false;
    openModal('profile');
  });
  document.getElementById('btn-catalog').addEventListener('click', () => openModal('catalog'));
  const cloudBtnEl = document.getElementById('btn-cloud');
  if (cloudBtnEl) cloudBtnEl.addEventListener('click', () => openModal('cloud'));
  const lbBtnEl = document.getElementById('btn-leaderboard');
  if (lbBtnEl) lbBtnEl.addEventListener('click', () => openModal('leaderboard'));
  const mailBtnEl = document.getElementById('btn-mailbox');
  if (mailBtnEl) mailBtnEl.addEventListener('click', () => openModal('mailbox'));
  const xmasBtnEl = document.getElementById('btn-event-xmas');
  if (xmasBtnEl) {
    xmasBtnEl.addEventListener('click', () => {
      state.dungeonSubTab = 'xmas';
      playSfx('coin');
      openModal('dungeon');
    });
  }
  const wbBtnEl = document.getElementById('btn-event-wb');
  if (wbBtnEl) {
    wbBtnEl.addEventListener('click', () => {
      state.dungeonSubTab = 'world_boss';
      playSfx('coin');
      openModal('dungeon');
    });
  }
  langBtnEl = document.getElementById('btn-lang');
  if (langBtnEl) langBtnEl.addEventListener('click', () => setGameLang(state.lang === 'id' ? 'en' : 'id'));

  document.getElementById('guide-quest-pill').addEventListener('click', () => {
    const q = getCurrentQuest();
    if (getQuestProgressValue(q) >= q.target) {
      const qIdx = state.questIdx;
      const _apply = (srv) => {
        if (!srv || !srv.serverAuthoritative) {
          state.diamond += q.dia;
          state.gold += q.gold;
        }
        state.questIdx++;
        state.questProgress = 0;
        playSfx('coin');
        showToast(`Guide Quest #${q.num} cleared! +${q.dia} DIA & +${fmtNum(q.gold)} G`);
        saveGameState();
      };
      if (typeof SupabaseOnline !== 'undefined' && SupabaseOnline.isOnlineReady()) {
        SupabaseOnline.claimRewardVerified('guide_quest', `guide_quest:${qIdx}`, { stage: state.stage, meta: { questIdx: qIdx } }, _apply);
      } else {
        _apply({ serverAuthoritative: false });
      }
    } else if (q.modal) {
      openModal(q.modal);
    } else if (q.type === 'boss') {
      const gate = canTriggerStageBoss();
      if (!gate.ok) { showToast(gate.reason); return; }
      spawnBossOverlord();
    } else if (q.type === 'switch') {
      triggerTagBurst();
    } else {
      const curVal = getQuestProgressValue(q);
      const dispCur = q.type === 'stage' ? stageLabel() : Math.min(curVal, q.target);
      const dispTgt = q.type === 'stage' ? stageNumToLabel(q.target) : q.target;
      showToast(`Target: ${q.label} (${dispCur}/${dispTgt})`);
    }
  });
  setInterval(saveGameState, 2000);

}
