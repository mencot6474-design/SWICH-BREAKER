// Modal renderer for "catalog" tab.
'use strict';

function renderCatalogModal(stats, tab) {
  const catList = (window.__A && Object.keys(window.__A).length) ? Object.keys(window.__A).sort() : CATALOG_FILES;
  modalBody.innerHTML = `
    <div class="util-sanctuary-wrap vault-bg">
      <div class="us-header-strip">
        <span>SWITCHBREAKER ASSET VAULT</span>
        <span class="cyan">${catList.length} SPRITES INLINED</span>
      </div>
      <div class="us-catalog-scroll">${catList.map(f => `
        <div class="us-cat-card">
          <img src="${(window.__A && window.__A[f]) || ('neopixel_uikit/' + f)}" alt="${f}" />
          <span>${f}</span>
        </div>
      `).join('')}</div>
    </div>`;
}
