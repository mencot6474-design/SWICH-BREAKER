// Global EN/ID translation engine and toast notification helper.
'use strict';

/* ===================== GLOBAL i18n ENGINE (EN / ID) ===================== */
const I18N_UI = {
  en: {
    nav_shop: 'SHOP', nav_hero: 'HERO', nav_growth: 'GROWTH', nav_gear: 'GEAR', nav_mission: 'MISSION', nav_dungeon: 'DUNGEON',
    btn_save: 'SAVE', btn_audio: 'SETTINGS', btn_assets: 'ASSETS', btn_lang: 'LANG: EN',
    btn_rank: 'RANK', btn_mail: 'MAIL',
    tip_rank: 'Global Realm Leaderboard', tip_mail: 'Server Mailbox & Rewards',
    modal_lb_title: 'LEADERBOARD', modal_mail_title: 'MAILBOX',
    tip_hero: 'Open Hunter Profile', tip_quest: 'Click to claim or open quest menu', tip_boss: 'Challenge Stage Boss',
    tip_menu: 'Open Utility Drawer (AFK, Settings, Lang, Assets)', tip_afk: 'Claim Offline Idle Rewards (AFK Chest)',
    tip_save: 'Save / Load Progress Code', tip_audio: 'Audio & Language Settings',
    tip_lang: 'Switch Language (EN / ID)', tip_ev7d: '7-Day Login Event · Claim FREE UR+ Hero UTSURO!',
    modal_audio_title: 'SETTINGS & AUDIO',
    audio_header: 'SANCTUARY SOUND & SYSTEM CONSOLE',
    lang_header: 'GAME LANGUAGE · BAHASA',
    lang_sub: 'INSTANT SWITCH (EN / ID)',
    bgm_vol: 'BGM VOLUME', sfx_vol: 'SFX VOLUME',
    track_header: 'SELECT BGM TRACK PREVIEW', track_sub: 'SYNTH CHIPTUNE ENGINE',
    gfx_header: 'GRAPHICS & PERFORMANCE', gfx_sub: 'BATTERY & FPS SAVER',
    gfx_low_fx: 'LOW FX', gfx_dmg_popups: 'DMG NUMBERS', gfx_fps_cap: 'FPS CAP',
    gfx_on: 'ON', gfx_off: 'OFF', gfx_max: 'MAX',
    gq_complete: 'COMPLETE! CLICK TO CLAIM',
    locked: 'LOCKED', reach: 'REACH', enter: 'ENTER', sweep: 'SWEEP',
    active: 'ACTIVE', clear: 'CLEAR', next: 'NEXT', done: 'DONE', claim: 'CLAIM', claim_all: 'CLAIM ALL',
    daily: 'DAILY', achievement: 'ACHIEVEMENT', roadmap: 'ROADMAP',
    lang_switched: 'Language switched to ENGLISH (EN)!'
  },
  id: {
    nav_shop: 'SHOP', nav_hero: 'HERO', nav_growth: 'GROWTH', nav_gear: 'GEAR', nav_mission: 'MISSION', nav_dungeon: 'DUNGEON',
    btn_save: 'SIMPAN', btn_audio: 'SETELAN', btn_assets: 'ASET', btn_lang: 'BHS: ID',
    btn_rank: 'RANK', btn_mail: 'SURAT',
    tip_rank: 'Peringkat Global Realm', tip_mail: 'Kotak Surat & Hadiah Server',
    modal_lb_title: 'PERINGKAT', modal_mail_title: 'KOTAK SURAT',
    tip_hero: 'Buka Profil Hunter', tip_quest: 'Klik untuk klaim / buka menu quest', tip_boss: 'Tantang Boss Stage',
    tip_menu: 'Buka Laci Utilitas (AFK, Setelan, Bahasa, Aset)', tip_afk: 'Klaim Hadiah Offline (AFK Chest)',
    tip_save: 'Simpan / Muat Kode Progres', tip_audio: 'Pengaturan Audio & Bahasa',
    tip_lang: 'Ganti Bahasa (EN / ID)', tip_ev7d: 'Event Login 7 Hari · Klaim GRATIS Hero UR+ UTSURO!',
    modal_audio_title: 'SETELAN & AUDIO',
    audio_header: 'KONSOL SUARA & SISTEM SANCTUARY',
    lang_header: 'BAHASA GAME · LANGUAGE',
    lang_sub: 'GANTI INSTAN (EN / ID)',
    bgm_vol: 'VOLUME BGM', sfx_vol: 'VOLUME SFX',
    track_header: 'PILIH PREVIEW MUSIK BGM', track_sub: 'MESIN SYNTH CHIPTUNE',
    gfx_header: 'GRAFIS & PERFORMA', gfx_sub: 'HEMAT BATERAI & FPS',
    gfx_low_fx: 'EFEK RINGAN', gfx_dmg_popups: 'ANGKA DMG', gfx_fps_cap: 'BATAS FPS',
    gfx_on: 'ON', gfx_off: 'OFF', gfx_max: 'MAX',
    gq_complete: 'SELESAI! KLIK KLAIM',
    locked: 'TERKUNCI', reach: 'CAPAI', enter: 'MASUK', sweep: 'SWEEP',
    active: 'AKTIF', clear: 'CLEAR', next: 'LANJUT', done: 'SELESAI', claim: 'KLAIM', claim_all: 'KLAIM SEMUA',
    daily: 'HARIAN', achievement: 'PRESTASI', roadmap: 'ROADMAP',
    lang_switched: 'Bahasa diubah ke INDONESIA (ID)!'
  }
};

const I18N_EN_TO_ID = [
  // Exact Guide Quests & Missions
  ['Upgrade Growth 3x', 'Upgrade Growth 3x'],
  ['Defeat 15 Monsters with Zack', 'Basmi 15 Monster bersama Zack'],
  ['Defeat CH 1-1 Boss', 'Kalahkan Boss CH 1-1'],
  ['Summon 10x Gear in Shop', 'Summon 10x Gear di Toko'],
  ['Reach CH 1-3 (Unlock Kronos + Switch)', 'Capai CH 1-3 (Buka Kronos + Switch)'],
  ['Switch Hero 2x (Zack ↔ Kronos)', 'Switch Hero 2x (Zack ↔ Kronos)'],
  ['Auto-Merge Gear in Vault', 'Auto-Merge Gear di Vault'],
  ['Reach CH 1-5 (Unlock Gold Vault)', 'Capai CH 1-5 (Buka Gold Vault)'],
  ['Clear 1x Gold Vault Raid', 'Selesaikan 1x Gold Vault Raid'],
  ['Reach CH 1-8 (Unlock Kael + Slot #3)', 'Capai CH 1-8 (Buka Kael + Slot #3)'],
  ['Reach CH 2-1 (Boss Tower & Auto)', 'Tembus CH 2-1 (Boss Tower & Auto)'],
  ['Clear 2x Titan Dungeon', 'Selesaikan 2x Titan Dungeon'],
  ['Reach Gear Forge Lv.3', 'Naikkan Gear Forge ke Lv.3'],
  ['Reach CH 3-1 (Cyber Citadel)', 'Capai CH 3-1 (Cyber Citadel)'],
  ['Reach CH 6-1 (Phase II Mid-Game)', 'Tembus CH 6-1 (Phase II Mid-Game)'],
  ['Reach Gear Forge Lv.6', 'Naikkan Gear Forge ke Lv.6'],
  ['Clear 3x Titan Dungeon (Mid)', 'Selesaikan 3x Titan Dungeon (Mid)'],
  ['Reach CH 8-1 (Mid Push)', 'Capai CH 8-1 (Mid Push)'],
  ['Reach CH 11-1 (Phase III Late-Game)', 'Tembus CH 11-1 (Phase III Late-Game)'],
  ['Reach Gear Forge Lv.10', 'Naikkan Gear Forge ke Lv.10'],
  ['Reach CH 13-1 (Late Push)', 'Capai CH 13-1 (Late Push)'],
  ['Reach CH 16-1 (Phase IV Endgame)', 'Tembus CH 16-1 (Phase IV Endgame)'],
  ['Reach Gear Forge Lv.15 (LR+)', 'Naikkan Gear Forge ke Lv.15 (LR+)'],
  ['Reach CH 18-1 (Godhood Trial)', 'Capai CH 18-1 (Godhood Trial)'],
  ['Clear CH 20-10 (GODHOOD!)', 'Taklukkan CH 20-10 (GODHOOD!)'],
  ['Defeat Endgame Monsters', 'Basmi Monster Endgame'],
  ['Defeat Stage Boss', 'Kalahkan Boss Stage'],
  ['Defeat 30 Swarm Monsters', 'Basmi 30 Monster Swarm'],
  ['Trigger Hero Switch 3x', 'Aktifkan 3x Switch Hero'],
  ['Clear 1 Boss or 1 Dungeon', 'Kalahkan 1 Boss / 1 Dungeon'],
  // Common Toasts & Messages
  ['Not enough Gold!', 'Gold belum cukup!'],
  ['Not enough Diamonds!', 'Diamond belum cukup!'],
  ['This Hero is still locked!', 'Hero ini masih terkunci!'],
  ['Hero Switch unlocks at CH 1-3 with Kronos (SSR)!', 'Switch Hero terbuka di CH 1-3 bersama Kronos (SSR)!'],
  ['Auto-Switch unlocks at CH 2-1!', 'Auto-Switch terbuka setelah menembus CH 2-1!'],
  ['Out of Tickets! Defeat a Stage Boss for +1 Ticket.', 'Tiket habis! Kalahkan Boss Stage untuk dapat +1 Tiket.'],
  ['Finish the active Dungeon first!', 'Selesaikan Dungeon yang sedang berjalan dulu!'],
  ['Finish the active Dungeon before challenging Stage Boss!', 'Selesaikan Dungeon dulu sebelum tantang Boss Stage!'],
  ['Stage Boss is already active!', 'Boss Stage sedang bertarung!'],
  ['Wait at least 1 minute to claim the AFK Chest!', 'Tunggu minimal 1 menit untuk klaim AFK Chest!'],
  ['Need 5x same gear to merge', 'Butuh 5x gear yang sama untuk merge'],
  ['Equipped Best!', 'Gear terbaik terpasang!'],
  ['BOTH MALAKOR HANDS SHATTERED! CORE EXPOSED — 2× CRIT DMG!', 'KEDUA TANGAN MALAKOR HANCUR! CORE EXPOSED — 2× CRIT DMG!'],
  ['Exited Dungeon — Returned to Stage.', 'Keluar dari Dungeon — Kembali ke Stage.'],
  ['NEW ALLY JOINED', 'HERO BARU BERGABUNG'],
  ['RAID GATE UNLOCKED', 'GERBANG RAID TERBUKA'],
  ['FULL SQUAD', 'SQUAD PENUH'],
  ['UR HERO JOINED', 'HERO UR BERGABUNG'],
  ['APEX UR+ JOINED', 'APEX UR+ BERGABUNG'],
  // Phrase fragments (applied in order)
  ['BOSS CLEARED! ADVANCED TO ', 'BOSS KALAH! NAIK KE '],
  ['Guide Quest #', 'Guide Quest #'],
  [' cleared! ', ' selesai! '],
  ['AFK CHEST CLAIMED!', 'AFK CHEST DIKLAIM!'],
  ['DAILY GRAND CHEST!', 'PETI HARIAN UTAMA!'],
  ['SAVE CODE COPIED! Store it somewhere safe.', 'KODE SAVE TERSALIN! Simpan di catatan aman.'],
  ['SAVE LOADED! Resuming at ', 'SAVE DIMUAT! Lanjut di '],
  ['Sprite Animation Speed: ', 'Kecepatan Animasi Sprite: '],
  ['Dungeon locked! Reach ', 'Dungeon terkunci! Capai '],
  [' to unlock.', ' untuk membuka.'],
  ['APPEARED! (30s)', 'MUNCUL! (30d)'],
  ['Entered FARM LOOP ', 'Masuk FARM LOOP '],
  ['Upgrade then click BOSS.', 'Upgrade lalu klik BOSS.'],
  ['deployed to SLOT ', 'dipasang ke SLOT '],
  ['Claimed ', 'Diklaim '],
  ['Switch cooldown: ', 'Cooldown switch: '],
  [' is already MAX LV.', ' sudah MAX LV.'],
  ['Not enough Relic Shards (', 'Relic Shards kurang ('],
  [' required)! Farm Boss / Titan Raid.', ' dibutuhkan)! Farm Boss / Titan Raid.'],
  ['Maximum 3 active Relics! Unequip one first.', 'Maksimal 3 Relic aktif! Lepas satu dulu.'],
  ['CONNECTED · PROGRESS SYNCED!', 'TERHUBUNG · PROGRES TERSINKRON!'],
  ['Treasury synced!', 'Saldo tersinkron!'],
  ['Not enough currency!', 'Saldo belum cukup!'],
  ['Reward already claimed!', 'Hadiah sudah diklaim!'],
  ['Progress saved!', 'Progres tersimpan!'],
  ['Signed out from account.', 'Keluar dari akun.'],
  ['Profile name updated: ', 'Nama profil diperbarui: '],
  ['Profile avatar updated!', 'Avatar profil diperbarui!'],
  ['Player ID copied: ', 'ID Pemain disalin: ']
];

function t(key) {
  const lang = (state.lang === 'id') ? 'id' : 'en';
  return (I18N_UI[lang] && I18N_UI[lang][key]) || (I18N_UI.en && I18N_UI.en[key]) || key;
}

function tr(text) {
  if (!text || state.lang !== 'id') return text;
  let out = String(text);
  for (let i = 0; i < I18N_EN_TO_ID.length; i++) {
    const [en, id] = I18N_EN_TO_ID[i];
    if (out === en) return id;
    if (out.includes(en)) out = out.split(en).join(id);
  }
  return out;
}

function applyLanguageToDom() {
  const navMap = [
    ['shop', 'nav_shop'], ['hero', 'nav_hero'], ['growth', 'nav_growth'],
    ['gear', 'nav_gear'], ['mission', 'nav_mission'], ['dungeon', 'nav_dungeon']
  ];
  navMap.forEach(([m, k]) => {
    const sp = document.querySelector(`.nav-tab-btn[data-modal="${m}"] span`);
    if (sp) sp.textContent = t(k);
  });
  const setTxt = (id, key) => { const el = document.getElementById(id); if (el) el.textContent = t(key); };
  const setTip = (id, key) => { const el = document.getElementById(id); if (el) el.title = t(key); };
  setTxt('audio-label', 'btn_audio');
  setTxt('lang-label', 'btn_lang');
  setTxt('assets-label', 'btn_assets');
  setTxt('rank-label', 'btn_rank');
  setTxt('mail-label', 'btn_mail');
  setTip('btn-leaderboard', 'tip_rank');
  setTip('btn-mailbox', 'tip_mail');
  setTip('btn-hero-hud', 'tip_hero');
  setTip('guide-quest-pill', 'tip_quest');
  setTip('btn-boss-trigger', 'tip_boss');
  setTip('btn-hud-menu', 'tip_menu');
  setTip('btn-afk', 'tip_afk');
  setTip('btn-audio', 'tip_audio');
  setTip('btn-lang', 'tip_lang');
  setTip('btn-event-7d', 'tip_ev7d');
  if (typeof syncHud === 'function') syncHud();
  if (typeof syncEvent7dBadge === 'function') syncEvent7dBadge();
}

function setGameLang(nextLang) {
  state.lang = (nextLang === 'id') ? 'id' : 'en';
  applyLanguageToDom();
  saveGameState();
  playSfx('coin');
  if (typeof activeModal !== 'undefined' && activeModal) {
    if (activeModal === 'audio' && typeof modalTitle !== 'undefined' && modalTitle) modalTitle.textContent = t('modal_audio_title');
    if (activeModal === 'leaderboard' && typeof modalTitle !== 'undefined' && modalTitle) modalTitle.textContent = t('modal_lb_title');
    if (activeModal === 'mailbox' && typeof modalTitle !== 'undefined' && modalTitle) modalTitle.textContent = t('modal_mail_title');
    const subEl = document.getElementById('modal-subtitle');
    if (subEl && typeof getModalSubtitle === 'function') subEl.textContent = getModalSubtitle(activeModal);
    renderModalContent(activeModal);
  }
  showToast(t('lang_switched'));
}

let toastTimer = null;
function _escapeToastHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
function _pickToastStyle(upper) {
  if (/NOT ENOUGH|OUT OF|COOLDOWN|FAILED|DEFEAT|LOCKED|FINISH THE ACTIVE|ALREADY AT MAX|TIDAK CUKUP|GAGAL|TERKUNCI/.test(upper)) {
    return { tone: 'toast-warn', icon: 'assets/ico_warn_bang.webp' };
  }
  if (/CLEARED|VICTORY|PROMOT|UNLOCKED|CLAIMED|REWARD|COMPLETE|SELESAI|MENANG|DIKLAIM|TERBUKA/.test(upper)) {
    return { tone: 'toast-reward', icon: 'assets/ico_trophy.webp' };
  }
  if (/APPEARED|BOSS|RIVAL DUEL|TITAN|RAID|PHASE|MUNCUL/.test(upper)) {
    return { tone: 'toast-boss', icon: 'assets/ico_boss_sword.webp' };
  }
  if (/AFK|CHEST|RELIC|PETI/.test(upper)) {
    return { tone: 'toast-reward', icon: 'assets/ico_afk_chest.webp' };
  }
  if (/QUEST|MISSION|MISI/.test(upper)) {
    return { tone: 'toast-reward', icon: 'assets/ico_quest_scroll.webp' };
  }
  if (/SUMMON|TICKET|TIKET/.test(upper)) {
    return { tone: 'toast-reward', icon: 'assets/ico_ticket.webp' };
  }
  if (/MERGE|SYNTH|EQUIP|CRAFT|FORGE/.test(upper)) {
    return { tone: 'toast-default', icon: 'assets/ico_merge.webp' };
  }
  return { tone: 'toast-default', icon: 'assets/ico_star.webp' };
}
function _formatToastMarkup(rawText) {
  const upper = rawText.toUpperCase();
  const meta = _pickToastStyle(upper);
  const rewards = [];
  const rwRegex = /(\+[0-9.,]+[KMBTQA]*)\s*(DIAMONDS?|DIA|GOLD|TICKETS?|TKT|SHARDS?|STARS?)\b/gi;
  let clean = rawText.replace(rwRegex, (_, amount, unit) => {
    const u = unit.toUpperCase();
    let ico = 'assets/ico_star.webp';
    let cls = 'toast-rw-star';
    if (u.startsWith('DIA')) { ico = 'assets/cur_diamond.webp'; cls = 'toast-rw-dia'; }
    else if (u === 'GOLD') { ico = 'assets/cur_gold.webp'; cls = 'toast-rw-gold'; }
    else if (u.startsWith('TKT') || u.startsWith('TICKET')) { ico = 'assets/ico_ticket.webp'; cls = 'toast-rw-ticket'; }
    rewards.push(`<span class="toast-rw-pill ${cls}"><img class="toast-rw-ico" src="${ico}" alt="" /><b>${_escapeToastHtml(amount)}</b></span>`);
    return '';
  });
  clean = clean
    .replace(/\(\s*[,/&+·\s-]*\s*\)/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/[\s,·-]+$/, '')
    .trim();
  const leadHtml = `<img class="toast-lead-ico" src="${meta.icon}" alt="" />`;
  const textHtml = clean ? `<span class="toast-msg">${_escapeToastHtml(clean)}</span>` : '';
  const rwHtml = rewards.length ? `<span class="toast-rw-group">${rewards.join('')}</span>` : '';
  return { tone: meta.tone, html: `${leadHtml}${textHtml}${rwHtml}` };
}
function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  const translated = tr(msg);
  const contentEl = document.getElementById('toast-content');
  const parsed = _formatToastMarkup(translated);
  el.classList.remove('toast-reward', 'toast-boss', 'toast-warn', 'toast-default');
  el.classList.add(parsed.tone);
  if (contentEl) {
    contentEl.innerHTML = parsed.html;
  } else {
    el.textContent = translated;
  }
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2500);
}

// === PREMIUM 7-DAY LOGIN EVENT (FREE UR+ HERO UTSURO ON DAY 7) ===
