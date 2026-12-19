// Modal renderer for "audio" (Settings Console) tab — Monarch Obsidian & Gold UI.
'use strict';

function _ensureGfxState() {
  if (!state.gfx || typeof state.gfx !== 'object') {
    state.gfx = { lowFx: false, dmgPopups: true, fpsCap: 60 };
  }
  if (![0, 30, 60].includes(Number(state.gfx.fpsCap))) state.gfx.fpsCap = 60;
  return state.gfx;
}

function renderAudioModal() {
  const gfx = _ensureGfxState();
  const isId = state.lang === 'id';
  const curKey = getDesiredBgmKey();
  const trackTitle = (BGM_TRACKS[curKey] && BGM_TRACKS[curKey].title) || 'CH 1 · VOLCANIC ARCADE';
  const bgmPct = Math.round(bgmVol * 100);
  const sfxPct = Math.round(sfxVol * 100);

  const modes = [
    { k: null,      lbl: 'AUTO',    sub: isId ? 'OTOMATIS' : 'STAGE' },
    { k: 'ch1',     lbl: 'CH 1',    sub: 'VOLCANIC' },
    { k: 'ch2',     lbl: 'CH 2',    sub: 'GLACIER' },
    { k: 'ch3',     lbl: 'CH 3',    sub: 'CYBER' },
    { k: 'boss',    lbl: 'BOSS',    sub: 'OVERLORD' },
    { k: 'dungeon', lbl: 'RAID',    sub: 'DUNGEON' }
  ];
  const fpsModes = [
    { v: 30, lbl: '30',          sub: 'FPS' },
    { v: 60, lbl: '60',          sub: 'FPS' },
    { v: 0,  lbl: t('gfx_max'),  sub: isId ? 'BEBAS' : 'UNCAP' }
  ];

  modalBody.innerHTML = `
    <div class="stx-wrap">
      <div class="stx-topbar">
        <div class="stx-top-left">
          <span class="stx-top-title">${t('audio_header')}</span>
          <span class="stx-top-sub">${isId ? 'AUDIO, GRAFIS & BAHASA' : 'AUDIO, GRAPHICS & LANGUAGE'}</span>
        </div>
        <div class="stx-now-chip ${bgmEnabled ? '' : 'is-muted'}" id="audio-now-track">
          <span class="stx-eq" aria-hidden="true"><i></i><i></i><i></i></span>
          <span>${bgmEnabled ? trackTitle : (isId ? 'MUSIK BISU' : 'BGM MUTED')}</span>
        </div>
      </div>

      <div class="stx-grid">
        <!-- LEFT COLUMN: AUDIO & TRACKS -->
        <section class="stx-card">
          <div class="stx-card-head">
            <div class="stx-card-title-row">
              <span class="stx-ico-box"><img src="assets/ico_sfx.webp" alt="" /></span>
              <span class="stx-card-title">${isId ? 'AUDIO & MUSIK' : 'AUDIO & MUSIC'}</span>
            </div>
            <span class="stx-card-tag">${t('track_sub')}</span>
          </div>

          <div class="stx-vol-block">
            <div class="stx-vol-meta">
              <span class="stx-lbl">${t('bgm_vol')}</span>
              <div class="stx-vol-right">
                <span class="stx-pct ${bgmEnabled ? '' : 'is-muted'}" id="pct-bgm">${bgmPct}%</span>
                <button type="button" class="stx-switch ${bgmEnabled ? 'is-on' : ''}" id="btn-toggle-bgm" role="switch" aria-checked="${bgmEnabled}" aria-label="Toggle BGM">
                  <span class="stx-switch-thumb"></span>
                </button>
              </div>
            </div>
            <input class="stx-slider ${bgmEnabled ? '' : 'is-muted'}" id="slider-bgm" type="range" min="0" max="100" value="${bgmPct}" style="--pct:${bgmPct}%" />
          </div>

          <div class="stx-vol-block">
            <div class="stx-vol-meta">
              <span class="stx-lbl">${t('sfx_vol')}</span>
              <div class="stx-vol-right">
                <span class="stx-pct ${sfxEnabled ? '' : 'is-muted'}" id="pct-sfx">${sfxPct}%</span>
                <button type="button" class="stx-switch ${sfxEnabled ? 'is-on' : ''}" id="btn-toggle-sfx" role="switch" aria-checked="${sfxEnabled}" aria-label="Toggle SFX">
                  <span class="stx-switch-thumb"></span>
                </button>
              </div>
            </div>
            <input class="stx-slider ${sfxEnabled ? '' : 'is-muted'}" id="slider-sfx" type="range" min="0" max="100" value="${sfxPct}" style="--pct:${sfxPct}%" />
          </div>

          <div class="stx-divider"></div>

          <div class="stx-subhead">
            <span>${t('track_header')}</span>
            <b>${modes.find(m => m.k === bgmPreviewOverride)?.lbl || 'AUTO'}</b>
          </div>
          <div class="stx-seg-grid cols-3">
            ${modes.map(m => `
              <button type="button" class="stx-seg-btn ${bgmPreviewOverride === m.k ? 'is-active' : ''}" data-bgm-mode="${m.k === null ? 'auto' : m.k}">
                <span>${m.lbl}</span>
                <small>${m.sub}</small>
              </button>
            `).join('')}
          </div>
        </section>

        <!-- RIGHT COLUMN: GRAPHICS & LANGUAGE -->
        <div class="stx-col">
          <section class="stx-card">
            <div class="stx-card-head">
              <div class="stx-card-title-row">
                <span class="stx-ico-box"><img src="assets/ico_fps.webp" alt="" /></span>
                <span class="stx-card-title">${t('gfx_header')}</span>
              </div>
              <span class="stx-card-tag">${t('gfx_sub')}</span>
            </div>

            <div class="stx-opt-row">
              <div class="stx-opt-info">
                <span class="stx-lbl">${t('gfx_low_fx')}</span>
                <small>${isId ? 'Kurangi partikel, bloom & debu langkah' : 'Cut extra particles, bloom & dust'}</small>
              </div>
              <button type="button" class="stx-switch ${gfx.lowFx ? 'is-on' : ''}" id="btn-gfx-lowfx" role="switch" aria-checked="${Boolean(gfx.lowFx)}" aria-label="Toggle Low FX">
                <span class="stx-switch-thumb"></span>
              </button>
            </div>

            <div class="stx-opt-row">
              <div class="stx-opt-info">
                <span class="stx-lbl">${t('gfx_dmg_popups')}</span>
                <small>${isId ? 'Tampilkan angka damage melayang' : 'Show floating damage numbers'}</small>
              </div>
              <button type="button" class="stx-switch ${gfx.dmgPopups !== false ? 'is-on' : ''}" id="btn-gfx-popups" role="switch" aria-checked="${gfx.dmgPopups !== false}" aria-label="Toggle Damage Numbers">
                <span class="stx-switch-thumb"></span>
              </button>
            </div>

            <div class="stx-subhead">
              <span>${t('gfx_fps_cap')}</span>
              <b>${gfx.fpsCap === 0 ? t('gfx_max') : `${gfx.fpsCap} FPS`}</b>
            </div>
            <div class="stx-seg-grid cols-3">
              ${fpsModes.map(f => `
                <button type="button" class="stx-seg-btn ${gfx.fpsCap === f.v ? 'is-active' : ''}" data-gfx-fps="${f.v}">
                  <span>${f.lbl}</span>
                  <small>${f.sub}</small>
                </button>
              `).join('')}
            </div>
          </section>

          <section class="stx-card">
            <div class="stx-card-head">
              <div class="stx-card-title-row">
                <span class="stx-ico-box"><img src="assets/ui_v3_globe_icon.webp" alt="" /></span>
                <span class="stx-card-title">${t('lang_header')}</span>
              </div>
              <span class="stx-card-tag">${t('lang_sub')}</span>
            </div>
            <div class="stx-seg-grid cols-2">
              <button type="button" class="stx-seg-btn ${state.lang !== 'id' ? 'is-active' : ''}" id="btn-lang-en">
                <span>ENGLISH</span>
                <small>EN</small>
              </button>
              <button type="button" class="stx-seg-btn ${state.lang === 'id' ? 'is-active' : ''}" id="btn-lang-id">
                <span>INDONESIA</span>
                <small>ID</small>
              </button>
            </div>
          </section>
        </div>
      </div>

      <div class="stx-footer">
        <span class="stx-foot-note">${isId ? 'Setelan tersimpan otomatis di perangkat.' : 'Settings auto-save on this device.'}</span>
        <button type="button" class="stx-replay-btn" id="btn-replay-ftue">${isId ? 'ULANGI TUTORIAL' : 'REPLAY TUTORIAL'}</button>
      </div>
    </div>`;

  document.getElementById('btn-lang-en').addEventListener('click', () => setGameLang('en'));
  document.getElementById('btn-lang-id').addEventListener('click', () => setGameLang('id'));

  const bgmSlider = document.getElementById('slider-bgm');
  bgmSlider.addEventListener('input', (e) => {
    initAudio();
    const v = Number(e.target.value);
    bgmVol = v / 100;
    bgmSlider.style.setProperty('--pct', `${v}%`);
    document.getElementById('pct-bgm').textContent = `${v}%`;
    applyAudioVolumes();
    saveGameState();
  });

  const sfxSlider = document.getElementById('slider-sfx');
  sfxSlider.addEventListener('input', (e) => {
    initAudio();
    const v = Number(e.target.value);
    sfxVol = v / 100;
    sfxSlider.style.setProperty('--pct', `${v}%`);
    document.getElementById('pct-sfx').textContent = `${v}%`;
    applyAudioVolumes();
    saveGameState();
  });
  sfxSlider.addEventListener('change', () => playSfx('coin'));

  document.getElementById('btn-toggle-bgm').addEventListener('click', () => {
    initAudio();
    bgmEnabled = !bgmEnabled;
    if (bgmEnabled && audioCtx) bgmNextTime = audioCtx.currentTime + 0.05;
    applyAudioVolumes();
    saveGameState();
    renderModalContent('audio');
  });
  document.getElementById('btn-toggle-sfx').addEventListener('click', () => {
    initAudio();
    sfxEnabled = !sfxEnabled;
    applyAudioVolumes();
    if (sfxEnabled) playSfx('coin');
    saveGameState();
    renderModalContent('audio');
  });

  document.getElementById('btn-gfx-lowfx').addEventListener('click', () => {
    const g = _ensureGfxState();
    g.lowFx = !g.lowFx;
    playSfx('coin');
    saveGameState();
    renderModalContent('audio');
  });
  document.getElementById('btn-gfx-popups').addEventListener('click', () => {
    const g = _ensureGfxState();
    g.dmgPopups = g.dmgPopups === false;
    playSfx('coin');
    saveGameState();
    renderModalContent('audio');
  });
  modalBody.querySelectorAll('[data-gfx-fps]').forEach(btn => {
    btn.addEventListener('click', () => {
      const g = _ensureGfxState();
      g.fpsCap = Number(btn.dataset.gfxFps);
      playSfx('coin');
      saveGameState();
      renderModalContent('audio');
    });
  });

  modalBody.querySelectorAll('[data-bgm-mode]').forEach(btn => {
    btn.addEventListener('click', () => {
      initAudio();
      const v = btn.dataset.bgmMode;
      bgmPreviewOverride = v === 'auto' ? null : v;
      if (!bgmEnabled) { bgmEnabled = true; applyAudioVolumes(); }
      currentBgmKey = null;
      tickBgmScheduler();
      renderModalContent('audio');
    });
  });

  const replayBtn = document.getElementById('btn-replay-ftue');
  if (replayBtn) {
    replayBtn.addEventListener('click', () => {
      if (typeof closeModal === 'function') closeModal(true);
      if (typeof resetFtue === 'function') resetFtue(true);
    });
  }
}
