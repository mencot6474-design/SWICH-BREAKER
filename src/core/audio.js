// 16-bit retro Web Audio BGM scheduler and SFX synthesizer.
'use strict';

/* ===================== 16-BIT RETRO ARCADE BGM + SFX ENGINE ===================== */
let audioCtx = null;
let bgmMasterGain = null;
let bgmFilter = null;
let sfxMasterGain = null;
let bgmEnabled = true;
let sfxEnabled = true;
let bgmVol = 0.45;
let sfxVol = 0.75;
let bgmPreviewOverride = null; // null = AUTO dynamic | 'ch1'|'ch2'|'ch3'|'boss'|'dungeon'
let currentBgmKey = null;
let bgmStep = 0;
let bgmNextTime = 0;
let bgmSchedulerId = null;

const BGM_TRACKS = {
  ch1: {
    title: 'CH 1 · VOLCANIC ARCADE',
    bpm: 132,
    // Classic upbeat heroic retro arcade melody (F Major / D Minor)
    lead: [62,0,65,69, 74,0,72,69, 70,0,69,65, 67,0,69,0, 62,0,65,69, 77,0,74,72, 74,72,70,69, 69,0,0,0],
    arp:  [50,57,62,57, 50,57,62,57, 46,53,58,53, 48,55,60,55, 50,57,62,57, 53,60,65,60, 46,53,58,53, 45,52,57,52],
    bass: [38,0,38,45, 38,0,41,45, 34,0,34,41, 36,0,36,43, 38,0,38,45, 41,0,41,48, 34,0,36,0, 38,0,45,0],
    drum: 'K.H.S.H.K.H.S.H.K.H.S.H.K.H.S.HH'
  },
  ch2: {
    title: 'CH 2 · GLACIER CRYSTAL',
    bpm: 122,
    // Sparkling crystalline retro chiptune (A Minor / C Major)
    lead: [76,0,72,71, 69,0,72,76, 79,0,76,74, 72,0,71,0, 76,0,79,81, 79,0,76,72, 74,72,71,69, 69,0,0,0],
    arp:  [57,64,69,64, 57,64,69,64, 55,62,67,62, 53,60,65,60, 57,64,69,64, 60,67,72,67, 55,62,67,62, 52,59,64,59],
    bass: [45,0,45,52, 45,0,48,52, 43,0,43,50, 41,0,41,48, 45,0,45,52, 48,0,48,55, 43,0,40,0, 45,0,52,0],
    drum: 'K..HS..HK..HS..HK..HS..HK.H.S.H.'
  },
  ch3: {
    title: 'CH 3 · CYBER NEON',
    bpm: 138,
    // Catchy retro synth-arcade groove (E Minor / G Major)
    lead: [64,67,71,0, 76,0,74,71, 72,71,67,64, 66,0,67,0, 64,67,71,74, 79,0,76,74, 76,74,71,67, 71,0,0,0],
    arp:  [52,59,64,59, 52,59,64,59, 48,55,60,55, 50,57,62,57, 52,59,64,59, 55,62,67,62, 48,55,60,55, 47,54,59,54],
    bass: [40,52,40,52, 40,52,43,55, 36,48,36,48, 38,50,38,50, 40,52,40,52, 43,55,43,55, 36,48,38,50, 40,52,47,0],
    drum: 'K.HHS.H.K.HHS.H.K.HHS.H.K.H.S.SS'
  },
  boss: {
    title: 'BOSS BATTLE THEME',
    bpm: 152,
    // Urgent catchy retro arcade boss battle (C Minor)
    lead: [60,60,63,67, 72,0,71,67, 68,67,63,62, 63,0,67,0, 72,72,75,74, 72,0,70,68, 67,65,63,62, 60,0,67,0],
    arp:  [48,55,60,63, 48,55,60,63, 44,51,56,60, 46,53,58,62, 48,55,60,63, 44,51,56,60, 43,50,55,59, 48,55,60,55],
    bass: [36,36,48,36, 36,36,46,36, 32,32,44,32, 34,34,46,34, 36,36,48,36, 32,32,44,32, 31,31,43,31, 36,43,36,0],
    drum: 'K.H.S.H.K.K.S.H.K.H.S.H.K.K.S.SS'
  },
  dungeon: {
    title: 'DUNGEON RUSH THEME',
    bpm: 146,
    // Fast exciting arcade bonus-stage treasure sprint (G Major)
    lead: [67,71,74,0, 79,0,76,74, 72,74,76,72, 74,0,71,0, 67,71,74,76, 79,0,81,79, 76,74,72,71, 67,0,0,0],
    arp:  [55,62,67,62, 55,62,67,62, 52,59,64,59, 50,57,62,57, 55,62,67,62, 48,55,60,55, 50,57,62,57, 55,62,67,62],
    bass: [43,0,50,43, 43,0,47,50, 48,0,55,48, 50,0,45,50, 43,0,50,43, 48,0,55,48, 50,0,47,45, 43,0,50,0],
    drum: 'K.H.S.H.K.H.S.HHK.H.S.H.K.H.S.H.'
  }
};

function midiToFreq(m) { return 440 * Math.pow(2, (m - 69) / 12); }

function getDesiredBgmKey() {
  if (bgmPreviewOverride && BGM_TRACKS[bgmPreviewOverride]) return bgmPreviewOverride;
  if (state.activeDungeon) return 'dungeon';
  if (state.bossActive) return 'boss';
  const idx = Math.max(0, state.chapter - 1) % 3;
  return idx === 0 ? 'ch1' : (idx === 1 ? 'ch2' : 'ch3');
}

function applyAudioVolumes() {
  if (bgmMasterGain && audioCtx) {
    bgmMasterGain.gain.setTargetAtTime(bgmEnabled ? bgmVol * 0.22 : 0.0001, audioCtx.currentTime, 0.04);
  }
  if (sfxMasterGain && audioCtx) {
    sfxMasterGain.gain.setTargetAtTime(sfxEnabled ? sfxVol : 0.0001, audioCtx.currentTime, 0.02);
  }
}

function scheduleBgmNote(freq, time, dur, type, vol) {
  if (!audioCtx || !bgmFilter || !freq) return;
  const osc = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, time);
  g.gain.setValueAtTime(0.0001, time);
  g.gain.linearRampToValueAtTime(vol, time + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0008, time + dur);
  osc.connect(g);
  g.connect(bgmFilter);
  osc.start(time);
  osc.stop(time + dur + 0.015);
}

function scheduleBgmDrum(ch, time) {
  if (!audioCtx || !bgmMasterGain || ch === '.') return;
  const osc = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  if (ch === 'K') {
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(128, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.08);
    g.gain.setValueAtTime(0.32, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.09);
    osc.connect(g); g.connect(bgmMasterGain);
    osc.start(time); osc.stop(time + 0.1);
  } else if (ch === 'S') {
    osc.type = 'square';
    osc.frequency.setValueAtTime(240, time);
    osc.frequency.exponentialRampToValueAtTime(110, time + 0.06);
    g.gain.setValueAtTime(0.11, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.07);
    osc.connect(g); g.connect(bgmMasterGain);
    osc.start(time); osc.stop(time + 0.08);
  } else if (ch === 'H') {
    osc.type = 'square';
    osc.frequency.setValueAtTime(1400 + Math.random() * 400, time);
    g.gain.setValueAtTime(0.035, time);
    g.gain.exponentialRampToValueAtTime(0.0008, time + 0.025);
    osc.connect(g); g.connect(bgmMasterGain);
    osc.start(time); osc.stop(time + 0.03);
  }
}

function tickBgmScheduler() {
  if (!audioCtx || audioCtx.state !== 'running' || !bgmEnabled) return;
  const desired = getDesiredBgmKey();
  if (desired !== currentBgmKey) {
    currentBgmKey = desired;
    bgmStep = 0;
    bgmNextTime = Math.max(bgmNextTime, audioCtx.currentTime + 0.04);
    const npEl = document.getElementById('audio-now-track');
    if (npEl && BGM_TRACKS[currentBgmKey]) npEl.textContent = BGM_TRACKS[currentBgmKey].title;
  }
  const tr = BGM_TRACKS[currentBgmKey];
  if (!tr) return;
  const stepDur = 60 / tr.bpm / 2; // 8th-note retro arcade grid
  if (bgmNextTime < audioCtx.currentTime - 0.25) {
    bgmNextTime = audioCtx.currentTime + 0.05;
  }
  while (bgmNextTime < audioCtx.currentTime + 0.18) {
    const i = bgmStep % 32;
    const leadM = tr.lead[i];
    const arpM = tr.arp[i];
    const bassM = tr.bass[i];
    const dCh = tr.drum[i] || '.';
    if (leadM) scheduleBgmNote(midiToFreq(leadM), bgmNextTime, stepDur * 0.88, 'square', 0.24);
    if (arpM)  scheduleBgmNote(midiToFreq(arpM),  bgmNextTime, stepDur * 0.65, 'triangle', 0.16);
    if (bassM) scheduleBgmNote(midiToFreq(bassM), bgmNextTime, stepDur * 0.92, 'triangle', 0.34);
    scheduleBgmDrum(dCh, bgmNextTime);
    bgmNextTime += stepDur;
    bgmStep = (bgmStep + 1) % 32;
  }
}

function initAudio() {
  if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    bgmMasterGain = audioCtx.createGain();
    bgmFilter = audioCtx.createBiquadFilter();
    bgmFilter.type = 'lowpass';
    bgmFilter.frequency.value = 3800;
    bgmFilter.connect(bgmMasterGain);
    bgmMasterGain.connect(audioCtx.destination);

    sfxMasterGain = audioCtx.createGain();
    sfxMasterGain.connect(audioCtx.destination);
    applyAudioVolumes();
    bgmNextTime = audioCtx.currentTime + 0.08;
    if (!bgmSchedulerId) bgmSchedulerId = setInterval(tickBgmScheduler, 65);
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().then(() => {
      bgmNextTime = audioCtx.currentTime + 0.06;
      applyAudioVolumes();
    });
  }
}
window.addEventListener('pointerdown', initAudio, { passive: true });
window.addEventListener('keydown', initAudio, { passive: true });

function playResonanceSfx(relicCount = 1, isGod = false) {
  if (!sfxEnabled || !audioCtx) return;
  try {
    const now = audioCtx.currentTime;
    const dest = sfxMasterGain || audioCtx.destination;
    // Sub-bass impact punch
    const sub = audioCtx.createOscillator();
    const subG = audioCtx.createGain();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(isGod ? 150 : 128, now);
    sub.frequency.exponentialRampToValueAtTime(36, now + 0.22);
    subG.gain.setValueAtTime(0.14, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    sub.connect(subG); subG.connect(dest);
    sub.start(now); sub.stop(now + 0.25);

    // Crisp 16-bit Resonance arpeggio chord
    const freqs = isGod ? [523.25, 659.25, 783.99, 1046.5] : (relicCount >= 2 ? [440, 554.37, 659.25] : [392, 523.25]);
    freqs.forEach((fq, idx) => {
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      const t0 = now + idx * 0.032;
      osc.type = idx % 2 === 0 ? 'square' : 'triangle';
      osc.frequency.setValueAtTime(fq, t0);
      osc.frequency.exponentialRampToValueAtTime(fq * 1.04, t0 + 0.16);
      g.gain.setValueAtTime(0.048, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.19);
      osc.connect(g); g.connect(dest);
      osc.start(t0); osc.stop(t0 + 0.20);
    });
  } catch (_) {}
}

const VALID_SFX_TYPES = new Set(['hit', 'smoke', 'lightning', 'thunder', 'slash', 'kunai', 'meteor', 'shield', 'burst', 'coin']);

function playSfx(type) {
  if (!sfxEnabled) return;
  if (!audioCtx) return;
  if (!VALID_SFX_TYPES.has(type)) return;
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.connect(gain);
  gain.connect(sfxMasterGain || audioCtx.destination);

  if (type === 'hit') {
    osc.type = 'square';
    osc.frequency.setValueAtTime(220 + Math.random() * 70, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.06);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.start(now); osc.stop(now + 0.07);
  } else if (type === 'smoke') {
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.19);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.start(now); osc.stop(now + 0.21);
  } else if (type === 'lightning') {
    osc.type = 'square';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.16);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.start(now); osc.stop(now + 0.18);
  } else if (type === 'thunder') {
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.21);
    gain.gain.setValueAtTime(0.085, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.start(now); osc.stop(now + 0.23);
  } else if (type === 'slash') {
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.10);
    gain.gain.setValueAtTime(0.075, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.start(now); osc.stop(now + 0.12);
  } else if (type === 'kunai') {
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(300, now + 0.09);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.start(now); osc.stop(now + 0.11);
  } else if (type === 'meteor') {
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.34);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc.start(now); osc.stop(now + 0.36);
  } else if (type === 'shield') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.18);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.start(now); osc.stop(now + 0.21);
  } else if (type === 'burst') {
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(720, now + 0.12);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.35);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.start(now); osc.stop(now + 0.37);
  } else if (type === 'coin') {
    osc.type = 'square';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.setValueAtTime(1180, now + 0.045);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.start(now); osc.stop(now + 0.13);
  }
}
