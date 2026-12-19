// Arena 2.5D floor pointer movement and keyboard hotkeys (1-5, Space, Escape).
'use strict';

/* ===================== DISABLE BROWSER RIGHT-CLICK CONTEXT MENU ===================== */
if (typeof document !== 'undefined') {
  document.addEventListener('contextmenu', (ev) => {
    ev.preventDefault();
  });
}

/* ===================== CLICK/TAP ON 2.5D FLOOR ===================== */
canvas.addEventListener('pointerdown', (ev) => {
  const rect = canvas.getBoundingClientRect();
  const x = ev.clientX - rect.left;
  const y = ev.clientY - rect.top;
  const b = arenaBounds();
  const cx = Math.max(b.minX, Math.min(b.maxX, x));
  const cy = Math.max(b.minY, Math.min(b.maxY, y));
  zack.manualTarget = { x: cx, y: cy, life: 1.8 };
});

window.addEventListener('keydown', (ev) => {
  const srOv = document.getElementById('summon-reveal-overlay');
  const ev7dOv = document.getElementById('ev7d-overlay');
  const srOpen = Boolean(srOv && srOv.classList.contains('open'));
  const ev7dOpen = Boolean(ev7dOv && ev7dOv.classList.contains('open'));
  if (ev.key === 'Escape') {
    if (typeof defeatDossierActive !== 'undefined' && defeatDossierActive && typeof closeDefeatDossier === 'function') {
      closeDefeatDossier();
      return;
    }
    if (srOpen && typeof closeSummonRevealPopup === 'function') {
      closeSummonRevealPopup();
      return;
    }
    if (ev7dOpen && typeof closeLogin7dModal === 'function') {
      closeLogin7dModal();
      return;
    }
    const ratesOv = document.getElementById('sm2-rates-overlay');
    if (activeModal === 'shop' && ratesOv && !ratesOv.hidden) {
      ratesOv.hidden = true;
      return;
    }
    if (typeof state !== 'undefined' && state.relicOverlayId && activeModal === 'hero') {
      state.relicOverlayId = null;
      renderModalContent('hero');
    } else if (typeof state !== 'undefined' && state.heroRosterDrawerOpen && activeModal === 'hero') {
      state.heroRosterDrawerOpen = false;
      renderModalContent('hero');
    } else {
      closeModal();
    }
    return;
  }
  const tag = ev.target && ev.target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (ev.target && ev.target.isContentEditable)) return;
  if (srOpen || ev7dOpen || (typeof defeatDossierActive !== 'undefined' && defeatDossierActive) || (typeof activeModal !== 'undefined' && activeModal) || (typeof unlockPopupActive !== 'undefined' && unlockPopupActive) || (typeof battleTransitionActive !== 'undefined' && battleTransitionActive)) return;
  if (ev.key >= '1' && ev.key <= '5') castSkill(Number(ev.key) - 1);
  if (ev.code === 'Space') { ev.preventDefault(); triggerTagBurst(); }
});
