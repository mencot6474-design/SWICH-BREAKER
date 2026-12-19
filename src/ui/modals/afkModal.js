// Modal renderer for "afk" tab.
'use strict';

function renderAfkModal(stats, tab) {
  const afk = getAfkInfo();
  modalBody.innerHTML = `
    <div class="util-sanctuary-wrap vault-bg">
      <div class="us-header-strip">
        <span>SANCTUARY IDLE TREASURY · <b>${stageLabel()}</b></span>
        <span class="cyan">MAX ACCUMULATION: 12 HOURS</span>
      </div>
      <div class="us-afk-grid">
        <div class="us-afk-altar">
          <img class="us-afk-chest-img" src="${afk.ready ? window.__A['chest_relic_open.png'] : window.__A['chest_relic_closed.png']}" alt="AFK Chest" />
          <div class="us-afk-timer">${fmtHMS(afk.elapsedSec)}</div>
          <div class="us-afk-sub">${afk.ready ? 'REWARD READY TO CLAIM!' : 'ACCUMULATING IDLE LOOT...'}</div>
        </div>
        <div class="us-afk-ledger">
          <div class="us-header-strip" style="margin:0;">
            <span>RATE: <b>${fmtNum(afk.goldPerMin)} G/MIN</b></span>
            <span class="cyan">${afk.diaPerHour} DIA/HR</span>
          </div>
          <div class="us-afk-cards">
            <div class="us-afk-card">
              <img src="${window.__A['cur_gold.png']}" alt="Gold" />
              <div class="val">+${fmtNum(afk.gold)}</div>
              <div class="lbl">GOLD VAULT</div>
            </div>
            <div class="us-afk-card">
              <img src="${window.__A['cur_diamond.png']}" alt="Diamond" />
              <div class="val">+${afk.dia}</div>
              <div class="lbl">ASTRAL DIAMOND</div>
            </div>
          </div>
          <button class="us-plate-btn ${afk.ready ? 'gold' : 'ivory'}" id="btn-claim-afk" style="width:100%;height:58px;" ${!afk.ready ? 'disabled' : ''}>
            <img src="${window.__A['ico_afk_chest.png']}" alt="Claim" />
            <span>${afk.ready ? 'CLAIM IDLE TREASURE' : 'WAIT 1 MIN TO CLAIM'}</span>
          </button>
        </div>
      </div>
    </div>`;
  document.getElementById('btn-claim-afk').addEventListener('click', () => {
    const cur = getAfkInfo();
    if (!cur.ready) { showToast('Wait at least 1 minute to claim the AFK Chest!'); return; }
    const _apply = (srv) => {
      const g = (srv && srv.serverAuthoritative) ? Number(srv.delta_gold || 0) : cur.gold;
      const d = (srv && srv.serverAuthoritative) ? Number(srv.delta_diamond || 0) : cur.dia;
      if (!srv || !srv.serverAuthoritative) {
        state.gold += cur.gold;
        state.diamond += cur.dia;
        state.lastAfkClaimTs = Date.now();
      }
      playSfx('coin');
      showToast(`AFK CHEST CLAIMED! +${fmtNum(g)} Gold & +${d} Diamond!`);
      saveGameState();
      closeModal();
    };
    if (typeof SupabaseOnline !== 'undefined' && SupabaseOnline.isOnlineReady()) {
      SupabaseOnline.claimRewardVerified('afk', '', { stage: state.stage }, _apply);
    } else {
      _apply({ serverAuthoritative: false });
    }
  });
}
