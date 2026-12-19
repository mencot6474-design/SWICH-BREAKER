// Modal renderer for "save" tab.
'use strict';

function renderSaveModal(stats, tab) {
  const unlockedCnt = HERO_ROSTER.filter((_, i) => isHeroUnlocked(i)).length;
  const currentCode = encodeSaveCode();
  modalBody.innerHTML = `
    <div class="util-sanctuary-wrap">
      <div class="us-header-strip">
        <span>PROGRESS: <span class="cyan">CH ${state.chapter}-${state.subStage}</span> · HEROES: <b>${unlockedCnt}/${HERO_ROSTER.length}</b></span>
        <span>GOLD: <b>${fmtNum(state.gold)}</b> · DIA: <span class="cyan">${fmtNum(state.diamond)}</span></span>
      </div>
      <textarea class="us-save-code" id="save-code-input" spellcheck="false" placeholder="Paste your SH25D_... save code here and click LOAD CODE">${currentCode}</textarea>
      <div class="us-save-actions">
        <button class="us-plate-btn ivory" id="btn-copy-save"><span>COPY CODE</span></button>
        <button class="us-plate-btn gold" id="btn-load-save"><span>LOAD CODE</span></button>
        <button class="us-plate-btn ivory" id="btn-export-json"><span>EXPORT .JSON</span></button>
        <button class="us-plate-btn gold" id="btn-import-json"><span>IMPORT .JSON</span></button>
        <input type="file" id="save-file-input" accept=".json,.txt" style="display:none;" />
      </div>
      ${isDebugMode() ? `<div class="us-restore-box">
        <div class="us-restore-txt">
          QUICK RESTORE · UR MILESTONE CHECKPOINTS (DEBUG)
          <small>Jump straight to CH 6-1 (Tamamo UR) or CH 11-1 (Yomi UR + Tamamo UR) with battle-ready Growth & Gear.</small>
        </div>
        <div class="us-restore-btns" style="flex-wrap:wrap; gap:6px;">
          <button class="us-plate-btn crimson" id="btn-restore-ch2" style="height:38px;">
            <img src="${window.__A['ico_fox_soul.png']}" alt="CH6" />
            <span>CH 6 TAMAMO</span>
          </button>
          <button class="us-plate-btn ivory" id="btn-restore-ch3" style="height:38px;">
            <img src="${window.__A['ico_oni_core.png']}" alt="CH11" />
            <span>CH 11 YOMI</span>
          </button>
          <button class="us-plate-btn gold" id="btn-restore-ch16" style="height:38px;">
            <img src="${window.__A['gear_wep_lr_plus.png']}" alt="CH16" />
            <span>CH 16 ENDGAME</span>
          </button>
          <button class="us-plate-btn crimson" id="btn-restore-ch21" style="height:38px;">
            <img src="${window.__A['gear_wep_god.png']}" alt="CH21" />
            <span>CH 21 GODHOOD</span>
          </button>
        </div>
      </div>` : ''}
    </div>`;

  const ta = document.getElementById('save-code-input');
  document.getElementById('btn-copy-save').addEventListener('click', () => {
    const code = encodeSaveCode();
    ta.value = code;
    ta.focus();
    ta.select();
    let ok = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).catch(() => {});
        ok = true;
      }
    } catch (e) {}
    try { ok = document.execCommand('copy') || ok; } catch (e) {}
    playSfx('coin');
    showToast(ok ? 'SAVE CODE COPIED! Store it somewhere safe.' : 'SAVE CODE READY! Press Ctrl+C in the code box.');
  });

  document.getElementById('btn-load-save').addEventListener('click', () => {
    try {
      const parsed = decodeSaveCode(ta.value);
      if (!parsed || !applySavePayload(parsed, true)) {
        showToast('Invalid Save Code! Make sure to copy the full SH25D_... text.');
        return;
      }
      playSfx('burst');
      showToast(`SAVE LOADED! Resuming at CH ${state.chapter}-${state.subStage}!`);
      closeModal();
    } catch (e) {
      showToast('Failed to read Save Code! Please paste the full code again.');
    }
  });

  document.getElementById('btn-export-json').addEventListener('click', () => {
    try {
      const blob = new Blob([JSON.stringify(buildSavePayload(), null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `switchbreaker_ch${state.chapter}_${state.subStage}_save.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      playSfx('coin');
      showToast('Save .json file downloaded!');
    } catch (e) {
      showToast('Download unavailable — use COPY CODE instead!');
    }
  });

  const fileInp = document.getElementById('save-file-input');
  document.getElementById('btn-import-json').addEventListener('click', () => fileInp.click());
  fileInp.addEventListener('change', (ev) => {
    const file = ev.target.files && ev.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = decodeSaveCode(reader.result);
        if (!parsed || !applySavePayload(parsed, true)) {
          showToast('Invalid Save file!');
          return;
        }
        playSfx('burst');
        showToast(`SAVE FILE IMPORTED! Resuming at CH ${state.chapter}-${state.subStage}!`);
        closeModal();
      } catch (e) {
        showToast('Failed to read Save file!');
      }
    };
    reader.readAsText(file);
  });

  if (isDebugMode()) {
    document.getElementById('btn-restore-ch2')?.addEventListener('click', () => {
      restoreCh2TamamoCheckpoint();
      playSfx('burst');
      showToast('CH 6-1 PROGRESS (CH 5-10 CLEAR) + TAMAMO (UR) RESTORED!');
      closeModal();
    });
    document.getElementById('btn-restore-ch3')?.addEventListener('click', () => {
      restoreCh3YomiCheckpoint();
      playSfx('burst');
      showToast('CH 11-1 PROGRESS (CH 10-10 CLEAR) + YOMI (UR) & TAMAMO (UR) RESTORED!');
      closeModal();
    });
    document.getElementById('btn-restore-ch16')?.addEventListener('click', () => {
      restoreCh16EndgameCheckpoint();
      playSfx('burst');
      showToast('CH 16-1 ENDGAME PROGRESS + LR+ GEAR RESTORED!');
      closeModal();
    });
    document.getElementById('btn-restore-ch21')?.addEventListener('click', () => {
      restoreCh21GodhoodCheckpoint();
      playSfx('burst');
      showToast('CH 21-1 GODHOOD PROGRESS + UTSURO (UR+) + GOD GEAR RESTORED!');
      closeModal();
    });
  }
}
