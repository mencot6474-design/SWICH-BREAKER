// Runtime debug flag controlling QA checkpoints, day simulation, and asset catalog access.
'use strict';

const SH_DEBUG_STORAGE_KEY = 'sh_debug_mode';

function isDebugMode() {
  try {
    if (/(?:^|[?&])debug=(?:1|true)(?:&|$)/i.test(window.location.search)) return true;
    return localStorage.getItem(SH_DEBUG_STORAGE_KEY) === '1';
  } catch (_) {
    return false;
  }
}

function syncDebugUiVisibility() {
  const debugOn = isDebugMode();
  const catBtn = document.getElementById('btn-catalog');
  if (catBtn) catBtn.style.display = debugOn ? '' : 'none';
}

window.setDebugMode = function setDebugMode(enabled) {
  try {
    if (enabled) localStorage.setItem(SH_DEBUG_STORAGE_KEY, '1');
    else localStorage.removeItem(SH_DEBUG_STORAGE_KEY);
  } catch (_) {}
  syncDebugUiVisibility();
  if (typeof activeModal !== 'undefined' && activeModal) renderModalContent(activeModal);
  const ev7dOverlay = document.getElementById('ev7d-overlay');
  if (typeof renderLogin7dModal === 'function' && ev7dOverlay && ev7dOverlay.classList.contains('open')) {
    renderLogin7dModal();
  }
  if (typeof showToast === 'function') {
    showToast(enabled ? 'DEBUG MODE ENABLED (QA tools visible)' : 'DEBUG MODE DISABLED');
  }
  return isDebugMode();
};
