// Dynamic skill bar, squad strip, utility drawer, throttled HUD sync, and nav badges.
'use strict';

/* ===================== HUD SYNC (DYNAMIC PER-HERO SKILL BAR) ===================== */
const skillRowEl = document.getElementById('skill-slots-row');
const squadStripEl = document.getElementById('squad-strip');

// === CACHED HUD DOM + DIRTY-CHECK + 80ms THROTTLE (ZERO 60FPS DOM THRASHING) ===
const HUD_SYNC_INTERVAL_MS = 100; // 10Hz in RAF loop; event-driven syncHud() stays instant (0ms)
const HUD_AFK_INTERVAL_MS = 1000;
let _lastHudSyncAt = -9999;
let _lastAfkCheckAt = -9999;
let _hudDomReady = false;
let _hudSkillMasks = [];
let _hudSkillNums = [];
const _hudDom = {};
const _hudCache = Object.create(null);

function rebuildSkillBar() {
  const hero = getActiveHero();
  skillRowEl.innerHTML = '';
  hero.skills.forEach((sk, i) => {
    const isUlt = i === hero.skills.length - 1;
    const slot = document.createElement('div');
    slot.className = 'skill-slot' + (isUlt ? ' is-ult' : '');
    slot.title = `${hero.name} — ${sk.name} (Key ${sk.key})`;
    const frameSvg = isUlt
      ? `<svg class="slot-svg-frame" viewBox="0 0 64 64" aria-hidden="true">
          <polygon points="10,2.5 54,2.5 61.5,10 61.5,54 54,61.5 10,61.5 2.5,54 2.5,10" fill="none" stroke="#140f0b" stroke-width="3.2" />
          <polygon points="10,2.5 54,2.5 61.5,10 61.5,54 54,61.5 10,61.5 2.5,54 2.5,10" fill="none" stroke="#f3ce6f" stroke-width="1.8" />
          <polygon points="12,5.5 52,5.5 58.5,12 58.5,52 52,58.5 12,58.5 5.5,52 5.5,12" fill="none" stroke="rgba(255,238,184,0.34)" stroke-width="0.9" />
          <path d="M2.5,18 L2.5,10 L10,2.5 L18,2.5 M46,2.5 L54,2.5 L61.5,10 L61.5,18 M2.5,46 L2.5,54 L10,61.5 L18,61.5 M46,61.5 L54,61.5 L61.5,54 L61.5,46" fill="none" stroke="#fff4c4" stroke-width="1.9" />
          <polygon points="32,0.5 36.2,4.7 32,8.9 27.8,4.7" fill="#e63946" stroke="#fff3c6" stroke-width="1" />
          <polygon points="32,57.5 35,60.5 32,63.5 29,60.5" fill="#f3ce6f" />
        </svg>`
      : `<svg class="slot-svg-frame" viewBox="0 0 64 64" aria-hidden="true">
          <polygon points="10,2.5 54,2.5 61.5,10 61.5,54 54,61.5 10,61.5 2.5,54 2.5,10" fill="none" stroke="#140f0b" stroke-width="3" />
          <polygon points="10,2.5 54,2.5 61.5,10 61.5,54 54,61.5 10,61.5 2.5,54 2.5,10" fill="none" stroke="#b5893c" stroke-width="1.6" />
          <path d="M2.5,17 L2.5,10 L10,2.5 L17,2.5 M47,2.5 L54,2.5 L61.5,10 L61.5,17 M2.5,47 L2.5,54 L10,61.5 L17,61.5 M47,61.5 L54,61.5 L61.5,54 L61.5,47" fill="none" stroke="#f5dc8c" stroke-width="1.8" />
          <polygon points="32,59 34.4,61.4 32,63.4 29.6,61.4" fill="#d8a848" />
        </svg>`;
    slot.innerHTML = `
      <span class="slot-art-win"><img class="slot-icon" src="${sk.icon}" alt="${sk.name}" /></span>
      <div class="slot-cd-mask" id="sk-mask-${i}"></div>
      ${frameSvg}
      <div class="slot-cd-num" id="sk-num-${i}"></div>
    `;
    slot.addEventListener('click', () => castSkill(i));
    skillRowEl.appendChild(slot);
  });
  document.getElementById('hero-kit-banner').textContent = `${hero.name}`;
  document.getElementById('hud-hero-name').textContent = hero.shortName || hero.name;
  if (typeof syncHudProfileAvatar === 'function') {
    syncHudProfileAvatar();
  } else {
    const hudPort = document.getElementById('hud-hero-portrait');
    if (hudPort) {
      hudPort.src = hero.portrait;
      hudPort.style.filter = hero.tintFilter || '';
    }
  }
  if (typeof _refreshHudSkillNodes === 'function') _refreshHudSkillNodes(hero.skills.length);
}

function rebuildSquadStrip() {
  sanitizePartySlots();
  squadStripEl.innerHTML = '';
  state.partySlots.forEach((heroIdx, slotNum) => {
    const h = HERO_ROSTER[heroIdx];
    if (!h || !isHeroUnlocked(heroIdx)) return;
    const btn = document.createElement('button');
    btn.className = 'squad-chip' + (heroIdx === activeHeroIdx ? ' active' : '');
    btn.title = `Slot ${slotNum + 1}: Switch to ${h.name} (${h.role})`;
    btn.innerHTML = `
      <span class="sq-port-mask">
        <img class="squad-chip-ico" src="${h.portrait}" alt="${h.name}" style="${h.tintFilter ? `filter:${h.tintFilter};` : ''}" />
      </span>
      <svg class="sq-chip-svg" viewBox="0 0 44 44" aria-hidden="true">
        <polygon class="sq-svg-outer" points="9,2 35,2 42,9 42,35 35,42 9,42 2,35 2,9" fill="none" stroke="#14100d" stroke-width="2.8" />
        <polygon class="sq-svg-frame" points="9,2 35,2 42,9 42,35 35,42 9,42 2,35 2,9" fill="none" stroke-width="1.55" />
        <path class="sq-svg-brk" d="M2,15 L2,9 L9,2 L15,2 M42,15 L42,9 L35,2 L29,2 M2,29 L2,35 L9,42 L15,42 M42,29 L42,35 L35,42 L29,42" fill="none" stroke-width="1.8" />
        <polygon class="sq-svg-gem" points="22,0.5 25.2,3.7 22,6.9 18.8,3.7" stroke="#18120c" stroke-width="0.8" />
      </svg>
      <span class="sq-idx">0${slotNum + 1}</span>
    `;
    btn.addEventListener('click', () => {
      if (heroIdx === activeHeroIdx) return;
      if (state.tagBurstCd > 0) {
        showToast(`Switch cooldown: ${state.tagBurstCd.toFixed(1)}s`);
        return;
      }
      switchHeroTo(heroIdx, true);
    });
    squadStripEl.appendChild(btn);
  });
}


// Collapsible Top-Right Utility Drawer (Arknights Tactical Menu)
(function initHudUtilDrawer() {
  const btn = document.getElementById('btn-hud-menu');
  const drawer = document.getElementById('hud-util-drawer');
  const lbl = document.getElementById('hud-menu-lbl');
  if (!btn || !drawer) return;
  const setOpen = (open) => {
    drawer.classList.toggle('open', open);
    btn.classList.toggle('menu-open', open);
    if (lbl) lbl.textContent = open ? 'MENU ▴' : 'MENU ▾';
  };
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    setOpen(!drawer.classList.contains('open'));
  });
  drawer.addEventListener('click', (e) => {
    if (e.target.closest('button')) {
      setOpen(false);
    }
  });
  document.addEventListener('click', (e) => {
    if (drawer.classList.contains('open') && !drawer.contains(e.target) && !btn.contains(e.target)) {
      setOpen(false);
    }
  });
})();

function _initHudDom() {
  if (_hudDomReady) return;
  _hudDomReady = true;
  const ids = [
    'hud-lv', 'hud-cp', 'hud-hp-fill', 'hud-shield-fill', 'hud-hp-text',
    'hud-wt-badge', 'hud-stage-name', 'hud-stage-rec',
    'hud-kill-fill', 'hud-kill-text', 'dungeon-hud-strip', 'dng-hud-title',
    'dng-hud-timer', 'dng-hud-status', 'dng-hud-fill', 'dng-hud-obj',
    'dng-hud-reward', 'btn-boss-trigger', 'boss-hp-strip', 'boss-btn-label',
    'boss-name-label', 'boss-timer-label', 'boss-hp-label', 'boss-hp-fill',
    'guide-quest-pill', 'gq-text', 'gq-reward', 'hud-gold', 'hud-diamond',
    'btn-afk', 'afk-label', 'hud-menu-dot',
    'btn-tag-burst', 'tag-burst-cd', 'toggle-auto-skill', 'lbl-auto-skill',
    'toggle-auto-burst', 'lbl-auto-burst'
  ];
  for (let i = 0; i < ids.length; i++) {
    _hudDom[ids[i]] = document.getElementById(ids[i]);
  }
  _hudDom.centerCol = document.querySelector('.hud-center-col');
  _refreshHudSkillNodes(getActiveSkills().length);
}

function _refreshHudSkillNodes(count) {
  _hudSkillMasks.length = count;
  _hudSkillNums.length = count;
  for (let i = 0; i < count; i++) {
    _hudSkillMasks[i] = document.getElementById(`sk-mask-${i}`);
    _hudSkillNums[i] = document.getElementById(`sk-num-${i}`);
    _hudCache[`skM_${i}`] = undefined;
    _hudCache[`skN_${i}`] = undefined;
  }
}

function _setHudText(key, el, val) {
  if (!el || _hudCache[key] === val) return;
  _hudCache[key] = val;
  el.textContent = val;
}

function _setHudWidth(key, el, pct) {
  if (!el) return;
  const q = Math.round(pct * 5) / 5; // 0.2% quantization prevents sub-pixel layout thrash
  if (_hudCache[key] === q) return;
  _hudCache[key] = q;
  el.style.width = `${q}%`;
}

function _setHudHeight(key, el, pct) {
  if (!el) return;
  const q = Math.round(pct * 5) / 5;
  if (_hudCache[key] === q) return;
  _hudCache[key] = q;
  el.style.height = `${q}%`;
}

function _setHudColor(key, el, col) {
  if (!el || _hudCache[key] === col) return;
  _hudCache[key] = col;
  el.style.color = col;
}

function _setHudClass(key, el, cls, on) {
  const b = Boolean(on);
  if (!el || _hudCache[key] === b) return;
  _hudCache[key] = b;
  el.classList.toggle(cls, b);
}

function syncHudThrottled(now) {
  const ts = now || performance.now();
  if (ts - _lastHudSyncAt < HUD_SYNC_INTERVAL_MS) return;
  syncHud(ts);
}

function syncHud(nowTs) {
  _initHudDom();
  const now = typeof nowTs === 'number' ? nowTs : performance.now();
  _lastHudSyncAt = now;

  const stats = getStats();
  const curHP = state.heroProg[activeHeroIdx] || { lv: 1, stars: 1 };
  const _pRank = getPromoRankInfo(state.promoRank);
  _setHudText('lv', _hudDom['hud-lv'], `LV.${curHP.lv} ${curHP.stars}★ · ${_pRank.short}`);
  _setHudText('cp', _hudDom['hud-cp'], `CP ${fmtNum(stats.cp)}`);

  const maxHpSafe = stats.maxHp > 0 ? stats.maxHp : 1;
  _setHudWidth('hpW', _hudDom['hud-hp-fill'], Math.max(0, Math.min(100, (zack.hp / maxHpSafe) * 100)));
  _setHudWidth('shW', _hudDom['hud-shield-fill'], Math.max(0, Math.min(100, (zack.shieldHp / maxHpSafe) * 100)));
  _setHudText('hpT', _hudDom['hud-hp-text'], zack.shieldHp > 0
    ? `${fmtNum(zack.hp)} (+${fmtNum(zack.shieldHp)})`
    : `${fmtNum(zack.hp)} / ${fmtNum(stats.maxHp)}`);

  const recStageCp = getStageRecCp(state.stage);
  const stLbl = stageLabel();
  const _hudWt = getWorldTier(state.chapter);
  _setHudText('wtBadge', _hudDom['hud-wt-badge'], _hudWt.short);
  _setHudColor('wtCol', _hudDom['hud-wt-badge'], _hudWt.color || '#5df2ff');
  _setHudText('stName', _hudDom['hud-stage-name'], stLbl);
  _setHudText('stRec', _hudDom['hud-stage-rec'], `REC ${fmtNum(recStageCp)}`);
  _setHudClass('stRecLow', _hudDom['hud-stage-rec'], 'under-cp', stats.cp < recStageCp * 0.85);
  _setHudWidth('killW', _hudDom['hud-kill-fill'], state.farmLoop ? 100 : (state.kills / state.killsTarget) * 100);
  _setHudText('killT', _hudDom['hud-kill-text'], state.farmLoop ? 'FARM' : `${state.kills}/${state.killsTarget}`);
  _setHudClass('killFarm', _hudDom['hud-kill-text'], 'is-farm', state.farmLoop);

  // Find boss once per sync pass (avoid duplicate enemies.find)
  let boss = null;
  for (let i = 0; i < enemies.length; i++) {
    if (enemies[i].isBoss) { boss = enemies[i]; break; }
  }

  const dngStrip = _hudDom['dungeon-hud-strip'];
  if (state.activeDungeon && dngStrip) {
    const ad = state.activeDungeon;
    const modeDef = DUNGEON_MODES.find(m => m.id === ad.id);
    const rw = modeDef ? modeDef.rewardFn(ad.tier) : { gold: 0, dia: 0 };
    _setHudClass('dngAct', dngStrip, 'active', true);
    _setHudText('dngTitle', _hudDom['dng-hud-title'], ad.id === 'world_boss'
      ? `WORLD BOSS · ${ad.bossName || 'TITAN'}${ad.wbPractice ? ' (PRACTICE)' : ''}`
      : (ad.id === 'xmas_tower'
        ? `XMAS TOWER · FLOOR ${ad.floor || ad.tier}`
        : `${ad.name} · T${ad.tier}`));
    _setHudText('dngTimer', _hudDom['dng-hud-timer'], `${ad.timer.toFixed(1)}s`);
    const stEl = _hudDom['dng-hud-status'];
    const tCfg = TITAN_RAID_CONFIG[ad.id];
    if (ad.id === 'world_boss') {
      const dmg = Math.max(0, Math.round(ad.wbTotalDmg || 0));
      const gi = typeof getWorldBossGradeInfo === 'function'
        ? getWorldBossGradeInfo(dmg)
        : { idx: -1, grade: { label: 'UNRANKED', color: '#9aa7c7' }, nextGrade: null, pctToNext: 0 };
      _setHudWidth('dngFill', _hudDom['dng-hud-fill'], gi.pctToNext);
      _setHudText('dngObj', _hudDom['dng-hud-obj'], gi.nextGrade
        ? `DMG ${fmtNum(dmg)} · [${gi.idx >= 0 ? gi.grade.label : '-'} → ${gi.nextGrade.label}: ${fmtNum(gi.nextGrade.minDmg)}]`
        : `DMG ${fmtNum(dmg)} · MAX TIER [${gi.grade.label}]`);
      if (stEl) {
        const ph = ad.wbPhase || 1;
        const phLbl = ph >= 3 ? 'CATACLYSM 1.35× DMG' : (ph === 2 ? 'ENRAGED 1.15× DMG' : 'IMMORTAL HANDS ∞');
        _setHudText('dngSt', stEl, `PHASE ${ph}/3 · ${phLbl}`);
        _setHudColor('dngStCol', stEl, ph >= 3 ? '#ff4769' : (ph === 2 ? '#ffd95a' : '#ff944d'));
      }
    } else if (ad.id === 'xmas_tower') {
      if (ad.xmasPhase === 1) {
        const pct = Math.min(100, (ad.kills / Math.max(1, ad.target)) * 100);
        _setHudWidth('dngFill', _hudDom['dng-hud-fill'], pct);
        _setHudText('dngObj', _hudDom['dng-hud-obj'], `WAVE ${ad.kills} / ${ad.target}`);
        if (stEl) {
          _setHudText('dngSt', stEl, 'PHASE 1/3 · KRAMPUS HORDE');
          _setHudColor('dngStCol', stEl, '#6beeff');
        }
      } else if (ad.xmasPhase === 2) {
        const pct = boss ? Math.max(0, (boss.hp / boss.maxHp) * 100) : 0;
        _setHudWidth('dngFill', _hudDom['dng-hud-fill'], pct);
        _setHudText('dngObj', _hudDom['dng-hud-obj'], boss ? `HP ${fmtNum(boss.hp)} / ${fmtNum(boss.maxHp)}` : 'HANDS EXPOSED!');
        if (stEl) {
          _setHudText('dngSt', stEl, 'PHASE 2/3 · NUTCRACKER WARLORD');
          _setHudColor('dngStCol', stEl, '#ff6b8b');
        }
      } else {
        const hands = enemies.filter(e => e.isTitanHand && e.titanModeId === 'xmas_tower' && e.hp > 0);
        const hHp = hands.reduce((sum, h) => sum + Math.max(0, h.hp), 0);
        const hMax = Math.max(1, hands.reduce((sum, h) => sum + Math.max(1, h.maxHp), 0));
        const pct = hands.length > 0 ? Math.max(0, Math.min(100, (hHp / hMax) * 100)) : 0;
        _setHudWidth('dngFill', _hudDom['dng-hud-fill'], pct);
        _setHudText('dngObj', _hudDom['dng-hud-obj'], hands.length > 0 ? `HANDS ${hands.length}/2 · ${fmtNum(hHp)}` : 'FLOOR CLEAR!');
        if (stEl) {
          _setHudText('dngSt', stEl, 'PHASE 3/3 · SHATTER KRAMPUS HANDS');
          _setHudColor('dngStCol', stEl, '#ffd98a');
        }
      }
    } else if (ad.id === 'promo_trial') {
      const tRank = getPromoRankInfo(ad.promoTargetRank);
      if (ad.promoPhase === 1) {
        const pct = Math.min(100, (ad.kills / Math.max(1, ad.target)) * 100);
        _setHudWidth('dngFill', _hudDom['dng-hud-fill'], pct);
        _setHudText('dngObj', _hudDom['dng-hud-obj'], `ELITES ${ad.kills} / ${ad.target}`);
        if (stEl) {
          _setHudText('dngSt', stEl, `PHASE 1/2 · VANGUARD WAVE`);
          _setHudColor('dngStCol', stEl, '#70e4ff');
        }
      } else {
        const pct = boss ? Math.max(0, (boss.hp / boss.maxHp) * 100) : 0;
        _setHudWidth('dngFill', _hudDom['dng-hud-fill'], pct);
        _setHudText('dngObj', _hudDom['dng-hud-obj'], boss ? `HP ${fmtNum(boss.hp)} / ${fmtNum(boss.maxHp)}` : 'PROMOTED!');
        if (stEl) {
          _setHudText('dngSt', stEl, `PHASE 2/2 · ${tRank.bossName}`);
          _setHudColor('dngStCol', stEl, tRank.color);
        }
      }
    } else if (ad.id === 'boss_tower' || ad.id === 'tamamo_duel' || ad.id === 'yomi_duel') {
      const pct = boss ? Math.max(0, (boss.hp / boss.maxHp) * 100) : 0;
      _setHudWidth('dngFill', _hudDom['dng-hud-fill'], pct);
      _setHudText('dngObj', _hudDom['dng-hud-obj'], boss
        ? `HP ${fmtNum(boss.hp)} / ${fmtNum(boss.maxHp)}`
        : 'DEFEATED!');
      if (stEl) {
        _setHudText('dngSt', stEl, ad.id === 'tamamo_duel'
          ? 'RIVAL DUEL · TAMAMO'
          : (ad.id === 'yomi_duel' ? 'RIVAL DUEL · YOMI' : (ad.titanExposed ? 'CORE EXPOSED · 2× CRIT DMG!' : 'MALAKOR · VOID MONARCH')));
        _setHudColor('dngStCol', stEl, ad.titanExposed ? '#66dcff' : '#ffd88a');
      }
    } else {
      const pct = Math.min(100, (ad.kills / ad.target) * 100);
      _setHudWidth('dngFill', _hudDom['dng-hud-fill'], pct);
      _setHudText('dngObj', _hudDom['dng-hud-obj'], `KILLS ${ad.kills} / ${ad.target}`);
      if (stEl) {
        _setHudText('dngSt', stEl, tCfg ? tCfg.name : ad.name);
        _setHudColor('dngStCol', stEl, '#ffd88a');
      }
    }
    _setHudText('dngRw', _hudDom['dng-hud-reward'], ad.id === 'world_boss'
      ? ((ad.wbTotalDmg || 0) > ((state.worldBoss && state.worldBoss.bestDmg) || 0)
        ? 'NEW RECORD!'
        : `BEST ${fmtNum((state.worldBoss && state.worldBoss.bestDmg) || 0)}`)
      : (ad.id === 'xmas_tower'
      ? `+${fmtNum(getXmasTowerFloorRewards(ad.floor || 1).cookies)} COOKIE · +${fmtNum(getXmasTowerFloorRewards(ad.floor || 1).dia)} DIA`
      : (ad.id === 'promo_trial'
      ? `+${getPromoRankInfo(ad.promoTargetRank).dia.toLocaleString()} DIA · RANK UP`
      : (ad.id === 'tamamo_duel'
        ? '+1 FOX SOUL · +500 DIA'
        : (ad.id === 'yomi_duel' ? '+1 ONI CORE · +650 DIA' : (rw.dia > 0 ? `+${fmtNum(rw.dia)} DIA` : `+${fmtNum(rw.gold)}G`))))));
  } else if (dngStrip) {
    _setHudClass('dngAct', dngStrip, 'active', false);
  }

  const bossBtn = _hudDom['btn-boss-trigger'];
  const bossStrip = _hudDom['boss-hp-strip'];
  if (boss && !state.activeDungeon) {
    _setHudClass('bossBtnRdy', bossBtn, 'ready', false);
    _setHudClass('bossBtnLock', bossBtn, 'is-locked', true);
    _setHudText('bossBtnLbl', _hudDom['boss-btn-label'], `${Math.ceil(state.bossTimer)}s`);
    _setHudClass('bossStripAct', bossStrip, 'active', true);
    _setHudText('bossName', _hudDom['boss-name-label'], `${getCurrentBiome().bossName} · ${stLbl}`);
    _setHudText('bossTimer', _hudDom['boss-timer-label'], `${state.bossTimer.toFixed(1)}s`);
    _setHudText('bossHpLbl', _hudDom['boss-hp-label'], `HP ${fmtNum(boss.hp)} / ${fmtNum(boss.maxHp)}`);
    _setHudWidth('bossHpW', _hudDom['boss-hp-fill'], Math.max(0, (boss.hp / boss.maxHp) * 100));
  } else {
    _setHudClass('bossStripAct', bossStrip, 'active', false);
    const cdSec = typeof bossRetryCd === 'number' && bossRetryCd > 0 ? Math.ceil(bossRetryCd) : 0;
    const bossReady = !state.activeDungeon && cdSec === 0 && (state.farmLoop || state.kills >= state.killsTarget);
    const btnLbl = cdSec > 0
      ? `CD ${cdSec}s`
      : (state.farmLoop ? 'RETRY' : (state.kills >= state.killsTarget ? 'BOSS' : `${state.kills}/${state.killsTarget}`));
    _setHudText('bossBtnLbl', _hudDom['boss-btn-label'], btnLbl);
    _setHudClass('bossBtnRdy', bossBtn, 'ready', bossReady);
    _setHudClass('bossBtnLock', bossBtn, 'is-locked', !bossReady);
  }

  // Sync Guide Quest Pill
  const gq = getCurrentQuest();
  const gqVal = getQuestProgressValue(gq);
  const gqDone = gqVal >= gq.target;
  const gqEl = _hudDom['guide-quest-pill'];
  if (gqEl) {
    _setHudClass('gqDone', gqEl, 'claimable', gqDone);
    const dispCur = gq.type === 'stage' ? stLbl : Math.min(gqVal, gq.target);
    const dispTgt = gq.type === 'stage' ? stageNumToLabel(gq.target) : gq.target;
    _setHudText('gqTxt', _hudDom['gq-text'], gqDone
      ? `[Q${gq.num}] ${t('gq_complete')}`
      : `[Q${gq.num}] ${tr(gq.label)} (${dispCur}/${dispTgt})`);
    _setHudText('gqRw', _hudDom['gq-reward'], `+${gq.dia} DIA`);
  }

  _setHudText('gold', _hudDom['hud-gold'], fmtNum(state.gold));
  if (_hudCache.diaRaw !== state.diamond) {
    _hudCache.diaRaw = state.diamond;
    _setHudText('dia', _hudDom['hud-diamond'], state.diamond.toLocaleString());
  }

  const activeSkills = getActiveSkills();
  if (_hudSkillMasks.length !== activeSkills.length) _refreshHudSkillNodes(activeSkills.length);
  for (let i = 0; i < activeSkills.length; i++) {
    const sk = activeSkills[i];
    const pct = sk.timer > 0 ? Math.min(100, (sk.timer / sk.cd) * 100) : 0;
    _setHudHeight(`skM_${i}`, _hudSkillMasks[i], pct);
    _setHudText(`skN_${i}`, _hudSkillNums[i], sk.timer > 0 ? sk.timer.toFixed(1) : '');
  }

  // Contextual Top-Center Swap: hide Stage Bar when Dungeon or Stage Boss is active
  const centerCol = _hudDom.centerCol;
  if (centerCol) {
    const combatFocus = Boolean(state.activeDungeon || (boss && !state.activeDungeon));
    _setHudClass('cFocus', centerCol, 'combat-focus', combatFocus);
  }

  // Throttle AFK timer check to 1Hz (displays minutes)
  if (now - _lastAfkCheckAt >= HUD_AFK_INTERVAL_MS) {
    _lastAfkCheckAt = now;
    if (typeof ensureDailyReset === 'function' && ensureDailyReset()) {
      updateNavBadges();
      if (typeof syncEvent7dBadge === 'function') syncEvent7dBadge();
    }
    const afkBtn = _hudDom['btn-afk'];
    const afkLbl = _hudDom['afk-label'];
    const menuDot = _hudDom['hud-menu-dot'];
    if (afkBtn && afkLbl) {
      const afk = getAfkInfo();
      const unreadMail = (typeof SupabaseOnline !== 'undefined' && typeof SupabaseOnline.getUnreadMailCount === 'function')
        ? SupabaseOnline.getUnreadMailCount()
        : 0;
      _setHudClass('afkRdy', afkBtn, 'afk-ready', afk.ready);
      _setHudText('afkLbl', afkLbl, afk.ready ? `AFK ${Math.floor(afk.elapsedSec / 60)}m!` : 'AFK');
      _setHudClass('menuDot', menuDot, 'show', afk.ready || unreadMail > 0);
    }
  }

  const burstBtn = _hudDom['btn-tag-burst'];
  const switchUnlocked = state.partySlots.length > 1;
  _setHudClass('burstLock', burstBtn, 'locked-prog', !switchUnlocked);
  _setHudClass('burstRdy', burstBtn, 'ready', switchUnlocked && state.tagBurstCd <= 0);
  _setHudText('burstCd', _hudDom['tag-burst-cd'], !switchUnlocked ? '1-3' : (state.tagBurstCd > 0 ? state.tagBurstCd.toFixed(1) : ''));
  _setHudClass('autoSkOn', _hudDom['toggle-auto-skill'], 'is-on', state.autoSkill);
  _setHudClass('autoSkLbl', _hudDom['lbl-auto-skill'], 'on', state.autoSkill);
  _setHudClass('autoBurstLock', _hudDom['toggle-auto-burst'], 'locked-prog', !isAutoSwitchUnlocked());
  _setHudClass('autoBurstOn', _hudDom['toggle-auto-burst'], 'is-on', state.autoBurst && isAutoSwitchUnlocked());
  _setHudClass('autoBurstLbl', _hudDom['lbl-auto-burst'], 'on', state.autoBurst && isAutoSwitchUnlocked());
  const xmasSubEl = _hudDom['hud-xmas-sub'] || (_hudDom['hud-xmas-sub'] = document.getElementById('hud-xmas-sub'));
  if (xmasSubEl) {
    const bf = (state.xmasTower && state.xmasTower.bestFloor) ? state.xmasTower.bestFloor : 0;
    _setHudText('xmasSub', xmasSubEl, bf > 0 ? `BEST F${bf} · FREE ∞` : 'INFINITE · FREE ∞');
  }
  const wbSubEl = _hudDom['hud-wb-sub'] || (_hudDom['hud-wb-sub'] = document.getElementById('hud-wb-sub'));
  const wbBtnEl = _hudDom['btn-event-wb'] || (_hudDom['btn-event-wb'] = document.getElementById('btn-event-wb'));
  const wbDotEl = _hudDom['hud-wb-dot'] || (_hudDom['hud-wb-dot'] = document.getElementById('hud-wb-dot'));
  const wbIcoEl = _hudDom['hud-wb-ico'] || (_hudDom['hud-wb-ico'] = document.getElementById('hud-wb-ico'));
  if (wbSubEl && typeof ensureWorldBossState === 'function') {
    const wb = ensureWorldBossState();
    const claimCnt = typeof getWorldBossClaimableGrades === 'function' ? getWorldBossClaimableGrades().length : 0;
    const entriesTxt = `${wb.entries}/${wb.maxEntries || 3}`;
    const bestTier = typeof getWorldBossGradeInfo === 'function' ? getWorldBossGradeInfo(wb.bestDmg || 0) : { idx: -1, grade: { label: '-' } };
    const gradeTxt = bestTier.idx >= 0 ? bestTier.grade.label : '60S TRIAL';
    _setHudText('wbSub', wbSubEl, claimCnt > 0 ? `CLAIM ${claimCnt} REWARD!` : `DAILY ${entriesTxt} · ${gradeTxt}`);
    const wbReady = claimCnt > 0 || wb.entries > 0;
    _setHudClass('wbReady', wbBtnEl, 'is-ready', wbReady);
    _setHudClass('wbDot', wbDotEl, 'show', claimCnt > 0);
    if (wbIcoEl && typeof getDailyWorldBossDef === 'function') {
      const wbDef = getDailyWorldBossDef();
      const targetSrc = (window.__A && window.__A[wbDef.iconKey]) || '';
      if (targetSrc && _hudCache.wbIco !== targetSrc) {
        _hudCache.wbIco = targetSrc;
        wbIcoEl.src = targetSrc;
      }
    }
  }
}
function updateNavBadges() {
  if (typeof ensureDailyReset === 'function') ensureDailyReset();
  const dailyPts = state.dailyMissions.filter(m => m.claimed).length * 20;
  const canDaily = state.dailyMissions.some(m => !m.claimed && m.progress >= m.target) || (!state.dailyChestClaimed && dailyPts >= 100);
  const canAch = ACH_DEFS.some(def => getAchInfo(def).ready);
  const claimedSet = new Set(state.claimedMilestones || []);
  const canRoadmap = getRoadmapMilestones().some(ms => state.stage >= ms.stageReq && !claimedSet.has(ms.id));
  const missionBtn = document.querySelector('[data-modal="mission"]');
  if (missionBtn) missionBtn.classList.toggle('has-badge', canDaily || canAch || canRoadmap);
  const growthBtn = document.querySelector('[data-modal="growth"]');
  if (growthBtn && typeof calcBulkUpgrade === 'function') {
    const canGrowth = ['atkLv', 'hpLv', 'regenLv', 'critLv', 'critDmgLv', 'spdLv'].some(k => {
      const info = calcBulkUpgrade(k, 1);
      return !info.maxed && state.gold >= info.totalCost;
    });
    growthBtn.classList.toggle('has-badge', canGrowth);
  }
  const gearBtn = document.querySelector('[data-modal="gear"]');
  if (gearBtn) gearBtn.classList.toggle('has-badge', state.gears.some(g => g.seq < 44 && g.count >= 6));
  const heroBtn = document.querySelector('[data-modal="hero"]');
  if (heroBtn && typeof HERO_ROSTER !== 'undefined' && typeof canHeroStarUp === 'function') {
    heroBtn.classList.toggle('has-badge', HERO_ROSTER.some((_, i) => canHeroStarUp(i)));
  }
  const dngBtn = document.querySelector('[data-modal="dungeon"]');
  if (dngBtn) {
    const canWbClaim = typeof getWorldBossClaimableGrades === 'function' && getWorldBossClaimableGrades().length > 0;
    const canPromo = typeof isPromoTrialReady === 'function' && isPromoTrialReady();
    dngBtn.classList.toggle('has-badge', canWbClaim || canPromo);
  }
}
