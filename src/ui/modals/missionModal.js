// Modal renderer for "mission" tab.
'use strict';

function renderMissionModal(stats, tab) {
  if (typeof ensureDailyReset === 'function') ensureDailyReset();
  const mTab = state.missionTab || 'daily';
  const dailyPts = state.dailyMissions.filter(m => m.claimed).length * 20;
  const canClaimDailyAny = state.dailyMissions.some(m => !m.claimed && m.progress >= m.target) || (!state.dailyChestClaimed && dailyPts >= 100);
  const canClaimAchAny = ACH_DEFS.some(def => getAchInfo(def).ready);
  const claimedMsSet = new Set(state.claimedMilestones || []);
  const allRoadmapMs = getRoadmapMilestones();
  const canClaimRoadmapAny = allRoadmapMs.some(ms => state.stage >= ms.stageReq && !claimedMsSet.has(ms.id));
  const canClaimAll = mTab === 'daily' ? canClaimDailyAny : (mTab === 'roadmap' ? canClaimRoadmapAny : canClaimAchAny);

  let bodyHtml = `
    <div class="mis-sanctuary-wrap">
      <div class="mis-s-top">
        <div class="mis-s-tabs">
          <button class="mis-s-tab ${mTab === 'daily' ? 'active' : ''}" id="tab-m-daily">
            <img src="${window.__A['ico_quest_scroll.png']}" alt="Daily" />
            <span>${t('daily')}</span>
          </button>
          <button class="mis-s-tab ${mTab === 'achievement' ? 'active' : ''}" id="tab-m-ach">
            <img src="${window.__A['ico_trophy.png']}" alt="Achievement" />
            <span>${t('achievement')}</span>
          </button>
          <button class="mis-s-tab ${mTab === 'roadmap' ? 'active' : ''}" id="tab-m-roadmap">
            <img src="${window.__A['nav_dungeon.png']}" alt="Roadmap" />
            <span>${t('roadmap')}</span>
          </button>
        </div>
        <button class="mis-claim-all-btn" id="btn-claim-all-m" ${!canClaimAll ? 'disabled' : ''}>
          <img src="${window.__A['ico_trophy.png']}" alt="Claim All" />
          <span>${t('claim_all')}</span>
        </button>
      </div>`;

  if (mTab === 'daily') {
    const chestReady = !state.dailyChestClaimed && dailyPts >= 100;
    bodyHtml += `
      <div class="mis-chest-banner">
        <div class="mis-chest-info">
          <div class="mis-chest-lbl"><b>DAILY SANCTUARY CHEST</b> · ${dailyPts}/100 PTS · <span class="cyan">+500 DIA · +25K G</span></div>
          <div class="mis-chest-track"><div class="mis-chest-fill" style="width:${Math.min(100, dailyPts)}%"></div></div>
        </div>
        <button class="mis-claim-all-btn" id="btn-daily-chest" ${!chestReady ? 'disabled' : ''}>
          <img src="${window.__A['ico_afk_chest.png']}" alt="Chest" />
          <span>${state.dailyChestClaimed ? 'CLAIMED' : (chestReady ? 'OPEN CHEST' : `${dailyPts}/100`)}</span>
        </button>
      </div>
      <div class="mis-grid">${state.dailyMissions.map((m, idx) => {
        const done = m.progress >= m.target;
        const pct = Math.min(100, Math.round((m.progress / Math.max(1, m.target)) * 100));
        return `
        <div class="mis-card ${done && !m.claimed ? 'ready' : ''} ${m.claimed ? 'done' : ''}">
          <img class="mis-card-ico" src="${window.__A['cur_diamond.png']}" alt="Reward" />
          <div class="mis-card-info">
            <div class="mis-card-title">${tr(m.title)} (${Math.min(m.progress, m.target)}/${m.target})</div>
            <div class="mis-card-reward">+${fmtNum(m.rewardGold)} G · +${m.rewardDia} DIA</div>
            <div class="mis-card-prog"><div class="mis-card-prog-fill" style="width:${pct}%"></div></div>
          </div>
          <button class="mis-card-btn ${done && !m.claimed ? 'ready' : ''}" data-dm-idx="${idx}" ${(!done || m.claimed) ? 'disabled' : ''}>
            ${m.claimed ? 'DONE' : (done ? 'CLAIM' : `${pct}%`)}
          </button>
        </div>`;
      }).join('')}</div>`;
  } else if (mTab === 'roadmap') {
    const curPhase = getCurrentPhase(state.stage);
    bodyHtml += `
      <div class="rm-phase-strip">
        ${PROGRESSION_PHASES.map(p => {
          const isCur = p.id === curPhase.id;
          const isDone = state.stage > p.maxStage;
          return `
          <div class="rm-phase-pill ${isCur ? 'cur' : (isDone ? 'done' : '')}">
            <span class="rm-phase-name">${p.name}</span>
            <span class="rm-phase-range">${p.range} · ${isCur ? 'ACTIVE' : (isDone ? 'CLEAR' : 'NEXT')}</span>
          </div>`;
        }).join('')}
      </div>
      <div class="mis-grid">${allRoadmapMs.map(ms => {
        const reached = state.stage >= ms.stageReq;
        const claimed = claimedMsSet.has(ms.id);
        const ready = reached && !claimed;
        const pct = Math.min(100, Math.round((state.stage / Math.max(1, ms.stageReq)) * 100));
        return `
        <div class="mis-card ${ready ? 'ready' : ''} ${claimed ? 'done' : ''}">
          <img class="mis-card-ico" src="${ms.icon}" alt="${ms.title}" />
          <div class="mis-card-info">
            <div class="rm-card-meta">
              <span class="rm-stage-badge">${ms.stageLbl}</span>
              <span class="rm-unlock-tag">${ms.unlock}</span>
            </div>
            <div class="mis-card-title">${ms.title}</div>
            <div class="mis-card-reward">+${fmtNum(ms.gold)} G · +${ms.dia} DIA</div>
            <div class="mis-card-prog"><div class="mis-card-prog-fill" style="width:${reached ? 100 : pct}%"></div></div>
          </div>
          <button class="mis-card-btn ${ready ? 'ready' : ''}" data-ms-id="${ms.id}" ${!ready ? 'disabled' : ''}>
            ${claimed ? 'DONE' : (ready ? 'CLAIM' : ms.stageLbl)}
          </button>
        </div>`;
      }).join('')}</div>`;
  } else {
    bodyHtml += `<div class="mis-grid">${ACH_DEFS.map(def => {
      const info = getAchInfo(def);
      const pct = Math.min(100, Math.round((info.cur / Math.max(1, info.target)) * 100));
      return `
      <div class="mis-card ${info.ready ? 'ready' : ''} ${info.maxed ? 'done' : ''}">
        <img class="mis-card-ico" src="${def.icon}" alt="${def.title}" />
        <div class="mis-card-info">
          <div class="mis-card-title">${def.title} · T${info.tier + 1} (${Math.min(info.cur, info.target)}/${info.target})</div>
          <div class="mis-card-reward">+${fmtNum(info.gold)} G · +${info.dia} DIA</div>
          <div class="mis-card-prog"><div class="mis-card-prog-fill" style="width:${pct}%"></div></div>
        </div>
        <button class="mis-card-btn ${info.ready ? 'ready' : ''}" data-ach-key="${def.key}" ${!info.ready ? 'disabled' : ''}>
          ${info.maxed ? 'MAX' : (info.ready ? 'CLAIM' : `${pct}%`)}
        </button>
      </div>`;
    }).join('')}</div>`;
  }

  bodyHtml += `</div>`;
  modalBody.innerHTML = bodyHtml;

  document.getElementById('tab-m-daily').addEventListener('click', () => { state.missionTab = 'daily'; renderModalContent('mission'); });
  document.getElementById('tab-m-ach').addEventListener('click', () => { state.missionTab = 'achievement'; renderModalContent('mission'); });
  document.getElementById('tab-m-roadmap').addEventListener('click', () => { state.missionTab = 'roadmap'; renderModalContent('mission'); });

  const isSrvOnline = () => typeof SupabaseOnline !== 'undefined' && SupabaseOnline.isOnlineReady();

  const claimDailyChest = (onDone) => {
    const pts = state.dailyMissions.filter(m => m.claimed).length * 20;
    if (state.dailyChestClaimed || pts < 100) return false;
    const _apply = (srv) => {
      state.dailyChestClaimed = true;
      if (!srv || !srv.serverAuthoritative) {
        state.gold += 25000;
        state.diamond += 500;
      }
      if (typeof onDone === 'function') onDone();
    };
    if (isSrvOnline()) {
      SupabaseOnline.claimRewardVerified('daily_chest', '', {}, _apply);
      return true;
    }
    _apply({ serverAuthoritative: false });
    return true;
  };

  const dChestBtn = document.getElementById('btn-daily-chest');
  if (dChestBtn) dChestBtn.addEventListener('click', () => {
    claimDailyChest(() => {
      playSfx('burst');
      showToast('DAILY GRAND CHEST! +500 Diamond & +25,000 Gold!');
      saveGameState();
      updateNavBadges();
      renderModalContent('mission');
    });
  });

  const claimAllBtn = document.getElementById('btn-claim-all-m');
  if (claimAllBtn) claimAllBtn.addEventListener('click', async () => {
    if (claimAllBtn.dataset.busy === '1') return;
    claimAllBtn.dataset.busy = '1';
    claimAllBtn.disabled = true;
    let totG = 0, totD = 0, cnt = 0;
    const online = isSrvOnline();
    try {
      if (mTab === 'daily') {
        for (const m of state.dailyMissions) {
          if (!m.claimed && m.progress >= m.target) {
            if (online) {
              const ok = await SupabaseOnline.claimRewardVerified('daily_mission', '', { meta: { missionId: m.id } }, () => { m.claimed = true; });
              if (ok) { totG += m.rewardGold; totD += m.rewardDia; cnt++; }
            } else {
              m.claimed = true; state.gold += m.rewardGold; state.diamond += m.rewardDia;
              totG += m.rewardGold; totD += m.rewardDia; cnt++;
            }
          }
        }
        const pts = state.dailyMissions.filter(m => m.claimed).length * 20;
        if (!state.dailyChestClaimed && pts >= 100) {
          if (online) {
            const ok = await SupabaseOnline.claimRewardVerified('daily_chest', '', {}, () => { state.dailyChestClaimed = true; });
            if (ok) { totG += 25000; totD += 500; cnt++; }
          } else {
            state.dailyChestClaimed = true; state.gold += 25000; state.diamond += 500;
            totG += 25000; totD += 500; cnt++;
          }
        }
      } else if (mTab === 'roadmap') {
        if (!Array.isArray(state.claimedMilestones)) state.claimedMilestones = [];
        for (const ms of getRoadmapMilestones()) {
          if (state.stage >= ms.stageReq && !state.claimedMilestones.includes(ms.id)) {
            if (online) {
              const ok = await SupabaseOnline.claimRewardVerified('milestone', `milestone:${ms.id}`, { stage: state.stage, meta: { milestoneId: ms.id } }, () => { state.claimedMilestones.push(ms.id); });
              if (ok) { totG += ms.gold; totD += ms.dia; cnt++; }
            } else {
              state.claimedMilestones.push(ms.id);
              state.gold += ms.gold; state.diamond += ms.dia;
              totG += ms.gold; totD += ms.dia; cnt++;
            }
          }
        }
      } else {
        for (const def of ACH_DEFS) {
          let info = getAchInfo(def);
          while (info.ready) {
            if (online) {
              const curTier = info.tier;
              const ok = await SupabaseOnline.claimRewardVerified('achievement', `ach:${def.key}:${curTier}`, { meta: { achKey: def.key, achTier: curTier } }, () => {
                state.achTiers[def.key] = (state.achTiers[def.key] || 0) + 1;
              });
              if (!ok) break;
              totG += info.gold; totD += info.dia; cnt++;
            } else {
              state.achTiers[def.key] = (state.achTiers[def.key] || 0) + 1;
              state.gold += info.gold; state.diamond += info.dia;
              totG += info.gold; totD += info.dia; cnt++;
            }
            info = getAchInfo(def);
          }
        }
      }
      if (cnt > 0) {
        playSfx('coin');
        showToast(`CLAIM ALL (${cnt})! +${fmtNum(totG)} G & +${totD} DIA!`);
        saveGameState();
        updateNavBadges();
        renderModalContent('mission');
      }
    } finally {
      claimAllBtn.dataset.busy = '0';
      if (document.body.contains(claimAllBtn) && cnt === 0) {
        claimAllBtn.disabled = false;
      }
    }
  });

  modalBody.querySelectorAll('[data-ms-id]').forEach(btn => {
    btn.addEventListener('click', () => {
      const ms = getRoadmapMilestones().find(x => x.id === btn.dataset.msId);
      if (!ms || state.stage < ms.stageReq) return;
      if (!Array.isArray(state.claimedMilestones)) state.claimedMilestones = [];
      if (state.claimedMilestones.includes(ms.id)) return;
      const _apply = (srv) => {
        state.claimedMilestones.push(ms.id);
        if (!srv || !srv.serverAuthoritative) {
          state.gold += ms.gold;
          state.diamond += ms.dia;
        }
        playSfx('burst');
        showToast(`MILESTONE ${ms.stageLbl} CLAIMED! +${fmtNum(ms.gold)} G & +${ms.dia} DIA!`);
        saveGameState();
        updateNavBadges();
        renderModalContent('mission');
      };
      if (isSrvOnline()) {
        SupabaseOnline.claimRewardVerified('milestone', `milestone:${ms.id}`, { stage: state.stage, meta: { milestoneId: ms.id } }, _apply);
      } else {
        _apply({ serverAuthoritative: false });
      }
    });
  });

  modalBody.querySelectorAll('[data-dm-idx]').forEach(btn => {
    btn.addEventListener('click', () => {
      const m = state.dailyMissions[Number(btn.dataset.dmIdx)];
      if (!m || m.claimed || m.progress < m.target) return;
      const _apply = (srv) => {
        m.claimed = true;
        if (!srv || !srv.serverAuthoritative) {
          state.gold += m.rewardGold;
          state.diamond += m.rewardDia;
        }
        playSfx('coin');
        showToast(`Claimed +${fmtNum(m.rewardGold)} G & +${m.rewardDia} DIA!`);
        saveGameState();
        updateNavBadges();
        renderModalContent('mission');
      };
      if (isSrvOnline()) {
        SupabaseOnline.claimRewardVerified('daily_mission', '', { meta: { missionId: m.id } }, _apply);
      } else {
        _apply({ serverAuthoritative: false });
      }
    });
  });

  modalBody.querySelectorAll('[data-ach-key]').forEach(btn => {
    btn.addEventListener('click', () => {
      const def = ACH_DEFS.find(d => d.key === btn.dataset.achKey);
      if (!def) return;
      const info = getAchInfo(def);
      if (!info.ready) return;
      const _apply = (srv) => {
        state.achTiers[def.key] = (state.achTiers[def.key] || 0) + 1;
        if (!srv || !srv.serverAuthoritative) {
          state.gold += info.gold;
          state.diamond += info.dia;
        }
        playSfx('coin');
        showToast(`${def.title} Tier ${info.tier + 1} claimed! +${fmtNum(info.gold)} G & +${info.dia} DIA!`);
        saveGameState();
        updateNavBadges();
        renderModalContent('mission');
      };
      if (isSrvOnline()) {
        SupabaseOnline.claimRewardVerified('achievement', `ach:${def.key}:${info.tier}`, { meta: { achKey: def.key, achTier: info.tier } }, _apply);
      } else {
        _apply({ serverAuthoritative: false });
      }
    });
  });
}
