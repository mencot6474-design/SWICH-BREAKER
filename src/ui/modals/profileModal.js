// Modal renderer for "profile" tab — Elden Ring minimalist Hunter Dossier (zero ornate SVG frames).
'use strict';

let _pfAvatarDrawerOpen = false;

function ensureProfileState() {
  if (!state.profile || typeof state.profile !== 'object') {
    state.profile = { name: 'COMMANDER', avatarHeroId: null };
  }
  if (!state.profile.name || typeof state.profile.name !== 'string') {
    state.profile.name = 'COMMANDER';
  }
  return state.profile;
}

function getProfileAvatarHero() {
  const prof = ensureProfileState();
  if (prof.avatarHeroId) {
    const idx = HERO_ROSTER.findIndex(h => h && h.id === prof.avatarHeroId);
    if (idx >= 0 && isHeroUnlocked(idx)) {
      return HERO_ROSTER[idx];
    }
  }
  return typeof getActiveHero === 'function' ? getActiveHero() : HERO_ROSTER[0];
}

function syncHudProfileAvatar() {
  const hudPort = document.getElementById('hud-hero-portrait');
  if (!hudPort) return;
  const avHero = getProfileAvatarHero();
  if (!avHero) return;
  hudPort.src = avHero.portrait;
  hudPort.style.filter = avHero.tintFilter || '';
}

function _pfEsc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderProfileModal(stats) {
  const prof = ensureProfileState();
  const isId = state.lang === 'id';
  const avHero = getProfileAvatarHero();
  const promoInfo = typeof getPromoRankInfo === 'function' ? getPromoRankInfo(state.promoRank || 0) : { rank: 0, name: 'INITIATE', atkMult: 1 };
  const rankCrestSrc = (promoInfo.rank > 0 && window.__A[`rank_crest_${promoInfo.rank}.png`]) || window.__A['ico_trophy.png'];
  const wt = typeof getWorldTier === 'function' ? getWorldTier(state.chapter || 1) : { short: 'NRM', name: 'NORMAL', color: '#c8d2e8' };

  const sb = typeof SupabaseOnline !== 'undefined' ? SupabaseOnline.getStatus() : { status: 'offline', userId: '' };
  const fullUid = sb.userId || 'UNBOUND';
  const shortUid = sb.userId ? `${sb.userId.slice(0, 8)}-${sb.userId.slice(-6)}` : (isId ? 'TAMU · BELUM TERIKAT' : 'GUEST · UNBOUND');
  const stCls = sb.status === 'online' ? 'is-online' : (sb.status === 'auth_required' || sb.status === 'sql_missing' ? 'is-warn' : 'is-off');
  const stLabel = sb.status === 'online' ? 'ONLINE' : (sb.status === 'auth_required' ? 'SIGN IN' : (sb.status === 'sql_missing' ? 'MAINTENANCE' : 'OFFLINE'));

  const unlockedHeroes = HERO_ROSTER
    .map((h, idx) => ({ hero: h, idx }))
    .filter(({ hero, idx }) => hero && isHeroUnlocked(idx));
  const totalStars = unlockedHeroes.reduce((sum, { idx }) => sum + ((state.heroProg[idx] && state.heroProg[idx].stars) || 1), 0);

  const wb = state.worldBoss || { bestDmg: 0, bestGrade: '-' };
  const xm = state.xmasTower || { bestFloor: 0, totalClears: 0 };
  const lt = state.lifetime || { kills: 0, bosses: 0, dungeons: 0 };

  const eqW = state.gears.find(g => g.id === state.equippedWeaponId && g.count > 0);
  const eqA = state.gears.find(g => g.id === state.equippedArmorId && g.count > 0);
  const eqRelics = (Array.isArray(state.equippedRelics) ? state.equippedRelics : [])
    .map(rid => {
      const def = typeof RELIC_CATALOG !== 'undefined' ? RELIC_CATALOG.find(r => r.id === rid) : null;
      return def ? { def, lv: (state.relics && state.relics[rid]) || 1 } : null;
    })
    .filter(Boolean);

  const rlBonus = typeof getRelicBonuses === 'function' ? getRelicBonuses() : { atkPct: 0, critDmg: 0, bossDmg: 0 };
  const codex = stats.codex || { atkPct: 0 };
  const ct = stats.ct || { atkPct: 0 };
  const syn = stats.syn || { atkPct: 0 };
  const safeName = _pfEsc(prof.name || 'COMMANDER');

  const avatarOptsHtml = [
    `<button type="button" class="pfe-av-opt ${!prof.avatarHeroId ? 'is-active' : ''}" data-pf-av="">
      <img src="${_pfEsc(getActiveHero().portrait)}" alt="Auto" />
      <span>AUTO</span>
    </button>`,
    ...unlockedHeroes.map(({ hero }) => {
      const isAct = prof.avatarHeroId === hero.id;
      return `
        <button type="button" class="pfe-av-opt ${isAct ? 'is-active' : ''}" data-pf-av="${_pfEsc(hero.id)}">
          <img src="${_pfEsc(hero.portrait)}" alt="${_pfEsc(hero.shortName || hero.name)}" style="${hero.tintFilter ? `filter:${hero.tintFilter};` : ''}" />
          <span>${_pfEsc(hero.shortName || hero.name)}</span>
        </button>`;
    })
  ].join('');

  const squadSlotsHtml = [0, 1, 2].map((slotIdx) => {
    const heroIdx = state.partySlots[slotIdx];
    const hero = (typeof heroIdx === 'number' && HERO_ROSTER[heroIdx] && isHeroUnlocked(heroIdx)) ? HERO_ROSTER[heroIdx] : null;
    if (!hero) {
      return `<div class="pfe-slot is-empty"><span>SLOT 0${slotIdx + 1}</span></div>`;
    }
    const hp = state.heroProg[heroIdx] || { lv: 1, stars: 1 };
    const tierLbl = String(hero.tier || 'ssr').toUpperCase();
    const starStr = '★'.repeat(Math.max(1, Math.min(5, hp.stars || 1)));
    return `
      <button type="button" class="pfe-slot" data-pf-hero="${heroIdx}" title="Inspect ${_pfEsc(hero.name)}">
        <img src="${_pfEsc(hero.portrait)}" alt="${_pfEsc(hero.name)}" style="${hero.tintFilter ? `filter:${hero.tintFilter};` : ''}" />
        <div class="pfe-slot-meta">
          <b>${_pfEsc(hero.shortName || hero.name)}</b>
          <small>${_pfEsc(tierLbl)} · LV.${hp.lv || 1}</small>
          <span class="pfe-stars">${starStr}</span>
        </div>
      </button>`;
  }).join('');

  const loadoutHtml = [
    eqW ? `<span class="pfe-chip"><img src="${_pfEsc(eqW.icon)}" alt="Weapon" /><b>${_pfEsc(eqW.name)}</b><small>${_pfEsc(String(eqW.tier).replace('_plus', '+').toUpperCase())}</small></span>` : '',
    eqA ? `<span class="pfe-chip"><img src="${_pfEsc(eqA.icon)}" alt="Armor" /><b>${_pfEsc(eqA.name)}</b><small>${_pfEsc(String(eqA.tier).replace('_plus', '+').toUpperCase())}</small></span>` : '',
    ...eqRelics.map(({ def, lv }) => `<span class="pfe-chip"><img src="${_pfEsc(window.__A[def.icon] || '')}" alt="${_pfEsc(def.name)}" /><b>${_pfEsc(def.name)}</b><small>LV.${lv}</small></span>`)
  ].filter(Boolean).join('') || `<span class="pfe-chip is-muted"><b>${isId ? 'Belum ada relic terpasang' : 'No relics equipped'}</b></span>`;

  modalBody.innerHTML = `
    <div class="pfe-wrap">
      <!-- LEFT: IDENTITY -->
      <aside class="pfe-left">
        <div class="pfe-head-line">
          <span class="pfe-kicker">${isId ? 'IDENTITAS HUNTER' : 'HUNTER LICENSE'}</span>
          <button type="button" class="pfe-status ${stCls}" id="pf-btn-status" title="Open Account & Sync">
            <i></i><span>${stLabel}</span>
          </button>
        </div>

        <div class="pfe-avatar-block">
          <button type="button" class="pfe-av-btn" id="pf-avatar-toggle" title="${isId ? 'Ganti Avatar Profil' : 'Change Profile Avatar'}">
            <img src="${_pfEsc(avHero.portrait)}" alt="${_pfEsc(avHero.name)}" style="${avHero.tintFilter ? `filter:${avHero.tintFilter};` : ''}" />
            <span class="pfe-av-edit">${_pfAvatarDrawerOpen ? (isId ? 'TUTUP' : 'CLOSE') : (isId ? 'GANTI' : 'EDIT')}</span>
          </button>
          <div class="pfe-rank-line">
            <img src="${_pfEsc(rankCrestSrc)}" alt="Rank" />
            <span>RANK ${promoInfo.rank} · ${_pfEsc(promoInfo.name)}</span>
          </div>
        </div>

        <div class="pfe-field">
          <label class="pfe-lbl" for="pf-name-input">${isId ? 'NAMA KOMANDAN' : 'COMMANDER NAME'}</label>
          <div class="pfe-input-row">
            <input class="pfe-input" id="pf-name-input" type="text" maxlength="18" value="${safeName}" placeholder="COMMANDER" />
            <button type="button" class="rs-gold-btn" id="pf-btn-save-name">${isId ? 'SIMPAN' : 'SAVE'}</button>
          </div>
        </div>

        <div class="pfe-uid-row">
          <div>
            <span class="pfe-lbl">PLAYER ID</span>
            <div class="pfe-uid-val" title="${_pfEsc(fullUid)}">${_pfEsc(shortUid)}</div>
          </div>
          <button type="button" class="rs-ghost-btn" id="pf-btn-copy-uid">${isId ? 'SALIN' : 'COPY'}</button>
        </div>

        <div class="pfe-actions">
          <button type="button" class="rs-ghost-btn" id="pf-btn-cloud">${isId ? 'AKUN' : 'ACCOUNT'}</button>
          <button type="button" class="rs-ghost-btn" id="pf-btn-shrine">${isId ? 'HERO SHRINE' : 'HERO SHRINE'}</button>
        </div>

        ${_pfAvatarDrawerOpen ? `
          <div class="pfe-av-drawer" id="pf-avatar-drawer">
            <div class="pfe-sec-line">
              <span>${isId ? 'PILIH AVATAR' : 'SELECT AVATAR'}</span>
              <small>${unlockedHeroes.length}/${HERO_ROSTER.length}</small>
            </div>
            <div class="pfe-av-grid">${avatarOptsHtml}</div>
          </div>` : ''}
      </aside>

      <!-- RIGHT: DOSSIER -->
      <section class="pfe-right">
        <div class="pfe-cp-bar">
          <div>
            <span class="pfe-lbl">${isId ? 'TOTAL KEKUATAN TEMPUR' : 'TOTAL COMBAT POWER'}</span>
            <div class="pfe-cp-num">${fmtNum(stats.cp)}</div>
          </div>
          <div class="pfe-cp-meta">
            <span>STAGE <b>${stageLabel()}</b> · ${_pfEsc(wt.short)}</span>
            <span>SQUAD <b>LV.${state.level || state.stage || 1}</b></span>
          </div>
        </div>

        <div class="pfe-sec">
          <div class="pfe-sec-line">
            <span>${isId ? 'REKOR ENDGAME' : 'CAREER RECORDS'}</span>
            <small>${_pfEsc(wt.name)} REALM</small>
          </div>
          <div class="pfe-rec-grid">
            <div class="pfe-rec"><small>MAX STAGE</small><b>${stageLabel()}</b></div>
            <div class="pfe-rec"><small>XMAS TOWER ∞</small><b>F${xm.bestFloor || 0}</b></div>
            <div class="pfe-rec"><small>WORLD BOSS</small><b>${_pfEsc(wb.bestGrade || '-')} · ${fmtNum(wb.bestDmg || 0)}</b></div>
            <div class="pfe-rec"><small>HERO ROSTER</small><b>${unlockedHeroes.length}/${HERO_ROSTER.length} (${totalStars}★)</b></div>
            <div class="pfe-rec"><small>MONSTERS SLAIN</small><b>${fmtNum(state.totalKills || lt.kills || 0)}</b></div>
            <div class="pfe-rec"><small>BOSS / RAIDS</small><b>${fmtNum(lt.bosses || 0)} / ${fmtNum(lt.dungeons || 0)}</b></div>
          </div>
        </div>

        <div class="pfe-sec">
          <div class="pfe-sec-line">
            <span>${isId ? 'RINCIAN STAT' : 'COMBAT STATS'}</span>
            <small>${_pfEsc((getActiveHero().shortName || getActiveHero().name).toUpperCase())}</small>
          </div>
          <div class="pfe-stat-grid">
            <div class="pfe-stat"><span>ATK</span><b>${fmtNum(stats.atk)}</b></div>
            <div class="pfe-stat"><span>MAX HP</span><b>${fmtNum(stats.maxHp)}</b></div>
            <div class="pfe-stat"><span>CRIT RATE</span><b>${(stats.critChance * 100).toFixed(1)}%</b></div>
            <div class="pfe-stat"><span>CRIT DMG</span><b>${Math.round(stats.critMult * 100)}%</b></div>
            <div class="pfe-stat"><span>ATK SPD</span><b>${stats.atkSpeed.toFixed(2)}×</b></div>
            <div class="pfe-stat"><span>BOSS DMG</span><b>${Math.round((stats.bossDmgMult || 1) * 100)}%</b></div>
          </div>
          <div class="pfe-bonus-line">
            <span>Rank ×${(promoInfo.atkMult || 1).toFixed(2)}</span>
            <span>Codex +${Math.round((codex.atkPct || 0) * 100)}%</span>
            <span>Traits +${Math.round((ct.atkPct || 0) * 100)}%</span>
            <span>Relics +${Math.round((rlBonus.atkPct || 0) * 100)}%</span>
            <span>Synergy +${Math.round((syn.atkPct || 0) * 100)}%</span>
          </div>
        </div>

        <div class="pfe-sec">
          <div class="pfe-sec-line">
            <span>${isId ? 'SKUAD AKTIF' : 'ACTIVE SQUAD'}</span>
            <small>${isId ? 'KETUK HERO' : 'TAP TO INSPECT'}</small>
          </div>
          <div class="pfe-squad-grid">${squadSlotsHtml}</div>
          <div class="pfe-loadout">${loadoutHtml}</div>
        </div>
      </section>
    </div>`;

  const saveName = () => {
    const inp = document.getElementById('pf-name-input');
    if (!inp) return;
    const cleaned = String(inp.value || '').replace(/[<>&"]/g, '').trim().slice(0, 18) || 'COMMANDER';
    prof.name = cleaned;
    inp.value = cleaned;
    playSfx('coin');
    saveGameState();
    if (typeof SupabaseOnline !== 'undefined' && SupabaseOnline.isOnlineReady()) {
      SupabaseOnline.syncLeaderboardProfile({ force: true }).catch(() => {});
    }
    showToast(`Profile name updated: ${cleaned}`);
  };

  const saveNameBtn = document.getElementById('pf-btn-save-name');
  if (saveNameBtn) saveNameBtn.addEventListener('click', saveName);

  const nameInp = document.getElementById('pf-name-input');
  if (nameInp) {
    nameInp.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') { ev.preventDefault(); saveName(); }
    });
  }

  const avToggle = document.getElementById('pf-avatar-toggle');
  if (avToggle) {
    avToggle.addEventListener('click', () => {
      _pfAvatarDrawerOpen = !_pfAvatarDrawerOpen;
      playSfx('coin');
      renderModalContent('profile');
    });
  }

  modalBody.querySelectorAll('[data-pf-av]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const hid = btn.dataset.pfAv || null;
      prof.avatarHeroId = hid;
      _pfAvatarDrawerOpen = false;
      syncHudProfileAvatar();
      playSfx('coin');
      saveGameState();
      if (typeof SupabaseOnline !== 'undefined' && SupabaseOnline.isOnlineReady()) {
        SupabaseOnline.syncLeaderboardProfile({ force: true }).catch(() => {});
      }
      showToast(hid ? 'Profile avatar updated!' : 'Avatar set to Auto (Active Hero)');
      renderModalContent('profile');
    });
  });

  const copyUidBtn = document.getElementById('pf-btn-copy-uid');
  if (copyUidBtn) {
    copyUidBtn.addEventListener('click', () => {
      const val = sb.userId || 'OFFLINE';
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(val).catch(() => {});
        }
      } catch (e) {}
      playSfx('coin');
      showToast(sb.userId ? `Player ID copied: ${sb.userId.slice(0, 12)}…` : 'Sign in via Account to bind your Player ID!');
    });
  }

  const openCloud = () => { playSfx('coin'); openModal('cloud'); };
  const statusBtn = document.getElementById('pf-btn-status');
  if (statusBtn) statusBtn.addEventListener('click', openCloud);
  const cloudBtn = document.getElementById('pf-btn-cloud');
  if (cloudBtn) cloudBtn.addEventListener('click', openCloud);

  const shrineBtn = document.getElementById('pf-btn-shrine');
  if (shrineBtn) {
    shrineBtn.addEventListener('click', () => {
      playSfx('coin');
      openModal('hero');
    });
  }

  modalBody.querySelectorAll('[data-pf-hero]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const hIdx = Number(btn.dataset.pfHero);
      if (Number.isFinite(hIdx) && HERO_ROSTER[hIdx]) {
        state.selectedHeroModalIdx = hIdx;
        state.heroSubTab = 'shrine';
        playSfx('coin');
        openModal('hero');
      }
    });
  });
}
