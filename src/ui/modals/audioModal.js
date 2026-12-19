// Modal renderer for "audio" tab.
'use strict';

function renderAudioModal(stats, tab) {
  const curKey = getDesiredBgmKey();
  const trackTitle = (BGM_TRACKS[curKey] && BGM_TRACKS[curKey].title) || 'CH 1 · VOLCANIC ARCADE';
  const modes = [
    { k: null,      lbl: 'AUTO' },
    { k: 'ch1',     lbl: 'CH 1' },
    { k: 'ch2',     lbl: 'CH 2' },
    { k: 'ch3',     lbl: 'CH 3' },
    { k: 'boss',    lbl: 'BOSS' },
    { k: 'dungeon', lbl: 'DUNGEON' }
  ];
  modalBody.innerHTML = `
    <div class="util-sanctuary-wrap">
      <div class="us-header-strip">
        <span>${t('audio_header')}</span>
        <span class="cyan" id="audio-now-track">${bgmEnabled ? trackTitle : 'BGM MUTED'}</span>
      </div>
      <div class="us-audio-body">
        <div class="us-header-strip">
          <span>${t('lang_header')}</span>
          <span class="cyan">${t('lang_sub')}</span>
        </div>
        <div class="us-track-grid" style="grid-template-columns: repeat(2, 1fr);">
          <button class="us-pill-btn ${state.lang !== 'id' ? 'active' : ''}" id="btn-lang-en">ENGLISH (EN)</button>
          <button class="us-pill-btn ${state.lang === 'id' ? 'active' : ''}" id="btn-lang-id">INDONESIA (ID)</button>
        </div>
        <div class="us-audio-row">
          <div class="us-audio-lbl">${t('bgm_vol')}</div>
          <input class="us-audio-slider" id="slider-bgm" type="range" min="0" max="100" value="${Math.round(bgmVol * 100)}" />
          <div class="us-audio-pct" id="pct-bgm">${Math.round(bgmVol * 100)}%</div>
          <button class="us-pill-btn ${bgmEnabled ? 'active' : ''}" id="btn-toggle-bgm">${bgmEnabled ? 'BGM: ON' : 'BGM: OFF'}</button>
        </div>
        <div class="us-audio-row">
          <div class="us-audio-lbl">${t('sfx_vol')}</div>
          <input class="us-audio-slider" id="slider-sfx" type="range" min="0" max="100" value="${Math.round(sfxVol * 100)}" />
          <div class="us-audio-pct" id="pct-sfx">${Math.round(sfxVol * 100)}%</div>
          <button class="us-pill-btn ${sfxEnabled ? 'active' : ''}" id="btn-toggle-sfx">${sfxEnabled ? 'SFX: ON' : 'SFX: OFF'}</button>
        </div>
        <div class="us-header-strip">
          <span>${t('track_header')}</span>
          <b>${t('track_sub')}</b>
        </div>
        <div class="us-track-grid">
          ${modes.map(m => `
            <button class="us-pill-btn ${bgmPreviewOverride === m.k ? 'active' : ''}" data-bgm-mode="${m.k === null ? 'auto' : m.k}">
              ${m.lbl}
            </button>
          `).join('')}
        </div>
      </div>
    </div>`;

  document.getElementById('btn-lang-en').addEventListener('click', () => setGameLang('en'));
  document.getElementById('btn-lang-id').addEventListener('click', () => setGameLang('id'));
  document.getElementById('slider-bgm').addEventListener('input', (e) => {
    initAudio();
    bgmVol = Number(e.target.value) / 100;
    document.getElementById('pct-bgm').textContent = `${e.target.value}%`;
    applyAudioVolumes();
    saveGameState();
  });
  document.getElementById('slider-sfx').addEventListener('input', (e) => {
    initAudio();
    sfxVol = Number(e.target.value) / 100;
    document.getElementById('pct-sfx').textContent = `${e.target.value}%`;
    applyAudioVolumes();
    saveGameState();
  });
  document.getElementById('slider-sfx').addEventListener('change', () => playSfx('coin'));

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
}
