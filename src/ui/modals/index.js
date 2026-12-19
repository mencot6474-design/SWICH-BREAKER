// Modal content router delegating to per-tab renderers.
'use strict';

const MODAL_RENDERERS = {
  hero: renderHeroModal,
  growth: renderGrowthModal,
  shop: renderShopModal,
  gear: renderGearModal,
  mission: renderMissionModal,
  afk: renderAfkModal,
  audio: renderAudioModal,
  dungeon: renderDungeonModal,
  save: renderSaveModal,
  catalog: renderCatalogModal,
  cloud: renderCloudModal,
  profile: renderProfileModal,
  leaderboard: renderLeaderboardModal,
  mailbox: renderMailboxModal
};

function renderModalContent(tab) {
  stopHeroStagePreview();
  if (typeof stopSummonBannerPreview === 'function') stopSummonBannerPreview();
  if (typeof stopGrowthHold === 'function') stopGrowthHold();
  if ((tab !== 'dungeon' || state.dungeonSubTab !== 'traits') && typeof stopCoreTraitAuto === 'function') {
    stopCoreTraitAuto('', false);
  }
  modalBody.classList.toggle('hero-shrine-mode', true);
  const stats = getStats();
  const renderer = MODAL_RENDERERS[tab];
  if (renderer) renderer(stats, tab);
}
