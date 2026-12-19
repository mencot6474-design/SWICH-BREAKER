// Sprite and background asset loader with lazy on-demand hero spritesheet loading.
'use strict';

// Core arena, VFX, enemy, boss, and UI assets preloaded eagerly at startup.
const ASSET_PATHS = {
  arenaBg: window.__A['arena_25d_bg.jpg'],
  arenaCh1Sky: window.__A['arena_ch1_sky.webp'],
  arenaCh1Floor: window.__A['arena_ch1_floor.webp'],
  arenaCh2: window.__A['arena_ch2_glacier.jpg'],
  arenaCh2Sky: window.__A['arena_ch2_sky.webp'],
  arenaCh2Floor: window.__A['arena_ch2_floor.webp'],
  arenaCh3: window.__A['arena_ch3_cyber.jpg'],
  arenaCh3Sky: window.__A['arena_ch3_sky.webp'],
  arenaCh3Floor: window.__A['arena_ch3_floor.webp'],
  zackPortrait: window.__A['zack_portrait.png'],
  kronosPortrait: window.__A['kronos_portrait.png'],
  vfxKronosDomain4f: window.__A['vfx_kronos_domain_4f.png'],
  vfxKronosSlash4f: window.__A['vfx_kronos_slash_4f.png'],
  vfxKronosChains4f: window.__A['vfx_kronos_chains_4f.png'],
  vfxKronosHourglass4f: window.__A['vfx_kronos_hourglass_4f.png'],
  vfxKronosRewind4f: window.__A['vfx_kronos_rewind_4f.png'],
  vfxKronosExec4f: window.__A['vfx_kronos_exec_4f.png'],
  kaelPortrait: window.__A['kael_portrait.png'],
  vfxKaelCleave4f: window.__A['vfx_kael_cleave_4f.png'],
  vfxKaelSpikes4f: window.__A['vfx_kael_spikes_4f.png'],
  vfxKaelRibcage4f: window.__A['vfx_kael_ribcage_4f.png'],
  vfxKaelBreath4f: window.__A['vfx_kael_breath_4f.png'],
  vfxKaelCarapace4f: window.__A['vfx_kael_carapace_4f.png'],
  tamamoPortrait: window.__A['tamamo_portrait.png'],
  vfxTamamoArrow4f: window.__A['vfx_tamamo_arrow_4f.png'],
  vfxTamamoRain4f: window.__A['vfx_tamamo_rain_4f.png'],
  vfxTamamoTorii4f: window.__A['vfx_tamamo_torii_4f.png'],
  vfxTamamoFoxfire4f: window.__A['vfx_tamamo_foxfire_4f.png'],
  icoTamamo1: window.__A['ico_tamamo_1.png'],
  icoTamamo2: window.__A['ico_tamamo_2.png'],
  icoTamamo3: window.__A['ico_tamamo_3.png'],
  icoTamamo4: window.__A['ico_tamamo_4.png'],
  icoTamamo5: window.__A['ico_tamamo_5.png'],
  yomiPortrait: window.__A['yomi_portrait.png'],
  vfxYomiSlash4f: window.__A['vfx_yomi_slash_4f.png'],
  vfxYomiVortex4f: window.__A['vfx_yomi_vortex_4f.png'],
  vfxYomiDragon4f: window.__A['vfx_yomi_dragon_4f.png'],
  vfxYomiShroud4f: window.__A['vfx_yomi_shroud_4f.png'],
  icoYomi1: window.__A['ico_yomi_1.png'],
  icoYomi2: window.__A['ico_yomi_2.png'],
  icoYomi3: window.__A['ico_yomi_3.png'],
  icoYomi4: window.__A['ico_yomi_4.png'],
  icoYomi5: window.__A['ico_yomi_5.png'],
  icoOniCore: window.__A['ico_oni_core.png'],
  utsuroSplash: window.__A['utsuro_splash.png'],
  utsuroPortrait: window.__A['utsuro_portrait.png'],
  cardGridUrPlus: window.__A['card_grid_ur_plus.png'],
  stampClaimed7d: window.__A['stamp_claimed_7d.png'],
  icoEvent7d: window.__A['ico_event_7d.png'],
  icoUtsuro1: window.__A['ico_utsuro_1.png'],
  icoUtsuro2: window.__A['ico_utsuro_2.png'],
  icoUtsuro3: window.__A['ico_utsuro_3.png'],
  icoUtsuro4: window.__A['ico_utsuro_4.png'],
  icoUtsuro5: window.__A['ico_utsuro_5.png'],
  vfxUtsuroSlash4f: window.__A['vfx_utsuro_slash_4f.png'],
  vfxUtsuroThunder4f: window.__A['vfx_utsuro_thunder_4f.png'],
  vfxUtsuroRift4f: window.__A['vfx_utsuro_rift_4f.png'],
  vfxUtsuroAura4f: window.__A['vfx_utsuro_aura_4f.png'],
  vfxSolarPillar4f: window.__A['vfx_solar_pillar_4f.png'],
  vfxSeraphSlash4f: window.__A['vfx_seraph_slash_4f.png'],
  vfxSeraphPillar4f: window.__A['vfx_seraph_pillar_4f.png'],
  vfxSeraphAura4f: window.__A['vfx_seraph_aura_4f.png'],
  vfxSeraphBeam4f: window.__A['vfx_seraph_beam_4f.png'],
  vfxAstralisSlash4f: window.__A['vfx_astralis_slash_4f.png'],
  vfxAstralisPillar4f: window.__A['vfx_astralis_pillar_4f.png'],
  vfxAstralisAura4f: window.__A['vfx_astralis_aura_4f.png'],
  vfxAstralisBeam4f: window.__A['vfx_astralis_beam_4f.png'],
  vfxIgnisSlash4f: window.__A['vfx_ignis_slash_4f.png'],
  vfxIgnisPillar4f: window.__A['vfx_ignis_pillar_4f.png'],
  vfxIgnisAura4f: window.__A['vfx_ignis_aura_4f.png'],
  vfxIgnisNova4f: window.__A['vfx_ignis_nova_4f.png'],
  vfxOmegaSlash4f: window.__A['vfx_omega_slash_4f.png'],
  vfxOmegaPillar4f: window.__A['vfx_omega_pillar_4f.png'],
  vfxOmegaAura4f: window.__A['vfx_omega_aura_4f.png'],
  vfxOmegaNova4f: window.__A['vfx_omega_nova_4f.png'],
  vfxWujiSlash4f: window.__A['vfx_wuji_slash_4f.png'],
  vfxWujiPillar4f: window.__A['vfx_wuji_pillar_4f.png'],
  vfxWujiAura4f: window.__A['vfx_wuji_aura_4f.png'],
  vfxWujiNova4f: window.__A['vfx_wuji_nova_4f.png'],
  vfxRaijinSlash4f: window.__A['vfx_raijin_slash_4f.png'],
  vfxRaijinPillar4f: window.__A['vfx_raijin_pillar_4f.png'],
  vfxRaijinAura4f: window.__A['vfx_raijin_aura_4f.png'],
  vfxRaijinNova4f: window.__A['vfx_raijin_nova_4f.png'],
  vfxLyraSlash4f: window.__A['vfx_lyra_slash_4f.png'],
  vfxLyraPillar4f: window.__A['vfx_lyra_pillar_4f.png'],
  vfxLyraAura4f: window.__A['vfx_lyra_aura_4f.png'],
  vfxLyraNova4f: window.__A['vfx_lyra_nova_4f.png'],
  vfxScarletSlash4f: window.__A['vfx_scarlet_slash_4f.png'],
  vfxScarletPillar4f: window.__A['vfx_scarlet_pillar_4f.png'],
  vfxScarletAura4f: window.__A['vfx_scarlet_aura_4f.png'],
  vfxScarletNova4f: window.__A['vfx_scarlet_nova_4f.png'],
  vfxShuraSlash4f: window.__A['vfx_shura_slash_4f.png'],
  vfxShuraPillar4f: window.__A['vfx_shura_pillar_4f.png'],
  vfxShuraAura4f: window.__A['vfx_shura_aura_4f.png'],
  vfxShuraNova4f: window.__A['vfx_shura_nova_4f.png'],
  vfxVesperSlash4f: window.__A['vfx_vesper_slash_4f.png'],
  vfxVesperPillar4f: window.__A['vfx_vesper_pillar_4f.png'],
  vfxVesperAura4f: window.__A['vfx_vesper_aura_4f.png'],
  vfxVesperNova4f: window.__A['vfx_vesper_nova_4f.png'],
  vfxKrossSlash4f: window.__A['vfx_kross_slash_4f.png'],
  vfxKrossPillar4f: window.__A['vfx_kross_pillar_4f.png'],
  vfxKrossAura4f: window.__A['vfx_kross_aura_4f.png'],
  vfxKrossNova4f: window.__A['vfx_kross_nova_4f.png'],
  vfxArseneSlash4f: window.__A['vfx_arsene_slash_4f.png'],
  vfxArsenePillar4f: window.__A['vfx_arsene_pillar_4f.png'],
  vfxArseneAura4f: window.__A['vfx_arsene_aura_4f.png'],
  vfxArseneNova4f: window.__A['vfx_arsene_nova_4f.png'],
  vfxFenrisSlash4f: window.__A['vfx_fenris_slash_4f.png'],
  vfxFenrisPillar4f: window.__A['vfx_fenris_pillar_4f.png'],
  vfxFenrisAura4f: window.__A['vfx_fenris_aura_4f.png'],
  vfxFenrisNova4f: window.__A['vfx_fenris_nova_4f.png'],
  vfxNoelSlash4f: window.__A['vfx_noel_slash_4f.png'],
  vfxNoelPillar4f: window.__A['vfx_noel_pillar_4f.png'],
  vfxNoelAura4f: window.__A['vfx_noel_aura_4f.png'],
  vfxNoelNova4f: window.__A['vfx_noel_nova_4f.png'],
  vfxClaireSlash4f: window.__A['vfx_claire_slash_4f.png'],
  vfxClairePillar4f: window.__A['vfx_claire_pillar_4f.png'],
  vfxClaireAura4f: window.__A['vfx_claire_aura_4f.png'],
  vfxClaireNova4f: window.__A['vfx_claire_nova_4f.png'],
  vfxBelleSlash4f: window.__A['vfx_belle_slash_4f.png'],
  vfxBellePillar4f: window.__A['vfx_belle_pillar_4f.png'],
  vfxBelleAura4f: window.__A['vfx_belle_aura_4f.png'],
  vfxBelleNova4f: window.__A['vfx_belle_nova_4f.png'],
  curXmasCookie: window.__A['cur_xmas_cookie.png'],
  vfxVoidCollapse4f: window.__A['vfx_void_collapse_4f.png'],
  vfxGenesisBeam4f: window.__A['vfx_genesis_beam_4f.png'],
  vfxResonanceSlash4f: window.__A['vfx_resonance_slash_4f.png'],
  vfxAegisDawn4f: window.__A['vfx_aegis_dawn_4f.png'],
  vfxStarfall4f: window.__A['vfx_starfall_4f.png'],
  icoFoxSoul: window.__A['ico_fox_soul.png'],
  cardGridUr: window.__A['card_grid_ur.png'],
  enemyImp: window.__A['enemy_imp.png'],
  enemyPhantom: window.__A['enemy_phantom.png'],
  bossOverlord: window.__A['boss_overlord.png'],
  enemyImpWalk4f: window.__A['enemy_imp_walk_4f.png'],
  enemyImpAtk4f: window.__A['enemy_imp_atk_4f.png'],
  enemyPhantomWalk4f: window.__A['enemy_phantom_walk_4f.png'],
  enemyPhantomAtk4f: window.__A['enemy_phantom_atk_4f.png'],
  bossOverlordWalk4f: window.__A['boss_overlord_walk_4f.png'],
  bossOverlordAtk4f: window.__A['boss_overlord_atk_4f.png'],
  enemyCh2Stalker: window.__A['enemy_ch2_stalker.png'],
  enemyCh2Wraith: window.__A['enemy_ch2_wraith.png'],
  bossCh2Titan: window.__A['boss_ch2_titan.png'],
  enemyCh2StalkerWalk4f: window.__A['enemy_ch2_stalker_walk_4f.png'],
  enemyCh2StalkerAtk4f: window.__A['enemy_ch2_stalker_atk_4f.png'],
  enemyCh2WraithWalk4f: window.__A['enemy_ch2_wraith_walk_4f.png'],
  enemyCh2WraithAtk4f: window.__A['enemy_ch2_wraith_atk_4f.png'],
  bossCh2TitanWalk4f: window.__A['boss_ch2_titan_walk_4f.png'],
  bossCh2TitanAtk4f: window.__A['boss_ch2_titan_atk_4f.png'],
  enemyCh3Striker: window.__A['enemy_ch3_striker.png'],
  enemyCh3Sentinel: window.__A['enemy_ch3_sentinel.png'],
  bossCh3Omega: window.__A['boss_ch3_omega.png'],
  xmasSkyBg: window.__A['xmas_sky_bg.png'],
  xmasPlatformFg: window.__A['xmas_platform_fg.png'],
  xmasTitanBody: window.__A['xmas_titan_body.png'],
  xmasTitanHandL: window.__A['xmas_titan_hand_l.png'],
  xmasTitanHandR: window.__A['xmas_titan_hand_r.png'],
  xmasMobElf: window.__A['xmas_mob_elf.png'],
  xmasMobElfWalk4f: window.__A['xmas_mob_elf_walk_4f.png'],
  xmasMobElfAtk4f: window.__A['xmas_mob_elf_atk_4f.png'],
  xmasMobSnowman: window.__A['xmas_mob_snowman.png'],
  xmasMobSnowmanWalk4f: window.__A['xmas_mob_snowman_walk_4f.png'],
  xmasMobSnowmanAtk4f: window.__A['xmas_mob_snowman_atk_4f.png'],
  xmasMiniboss: window.__A['xmas_miniboss.png'],
  xmasMinibossWalk4f: window.__A['xmas_miniboss_walk_4f.png'],
  xmasMinibossAtk4f: window.__A['xmas_miniboss_atk_4f.png'],
  enemyCh3StrikerWalk4f: window.__A['enemy_ch3_striker_walk_4f.png'],
  enemyCh3StrikerAtk4f: window.__A['enemy_ch3_striker_atk_4f.png'],
  enemyCh3SentinelWalk4f: window.__A['enemy_ch3_sentinel_walk_4f.png'],
  enemyCh3SentinelAtk4f: window.__A['enemy_ch3_sentinel_atk_4f.png'],
  bossCh3OmegaWalk4f: window.__A['boss_ch3_omega_walk_4f.png'],
  bossCh3OmegaAtk4f: window.__A['boss_ch3_omega_atk_4f.png'],
  vfxSmoke4f: window.__A['vfx_smoke_4f.png'],
  vfxOverdrive4f: window.__A['vfx_overdrive_4f.png'],
  vfxThunder4f: window.__A['vfx_thunder_4f.png'],
  vfxKunai4f: window.__A['vfx_kunai_4f.png'],
  vfxMeteor4f: window.__A['vfx_meteor_4f.png'],
  vfxAegis4f: window.__A['vfx_smoke_cloak_4f.png'],
  vfxZackSlash4f: window.__A['vfx_zack_slash_4f.png'],
  vfxZackPillar4f: window.__A['vfx_zack_pillar_4f.png'],
  vfxZackRing4f: window.__A['vfx_zack_ring_4f.png'],
  vfxZackNova4f: window.__A['vfx_zack_nova_4f.png'],
  pixelShadow: window.__A['pixel_shadow_2tone.png'],
  pixelDust4f: window.__A['pixel_dust_4f.png'],
  skillSlash: window.__A['skill_slash.png'],
  skillLightning: window.__A['skill_lightning.png'],
  skillKunai: window.__A['skill_kunai.png'],
  skillMeteor: window.__A['skill_meteor.png'],
  skillShield: window.__A['skill_shield.png'],
  skillSoul: window.__A['skill_soul.png'],
  vfxBossTelegraph4f: window.__A['vfx_boss_telegraph_4f.png'],
  icoWarnBang: window.__A['ico_warn_bang.png'],
  vfxHitSpark4f: window.__A['vfx_hit_spark_4f.png'],
  dropCoin4f: window.__A['drop_coin_4f.png'],
  curDiamond: window.__A['cur_diamond.png'],
  uiComboBadge: window.__A['ui_combo_badge.png'],
  uiCutinBanner: window.__A['ui_cutin_banner.png'],
  uiHpBarFrame: window.__A['ui_hp_bar_frame.png'],
  raidSkyBg: window.__A['raid_sky_bg.png'],
  raidPlatformFg: window.__A['raid_platform_fg.png'],
  titanGoldBody: window.__A['titan_gold_body.png'],
  titanGoldHandL: window.__A['titan_gold_hand_l.png'],
  titanGoldHandR: window.__A['titan_gold_hand_r.png'],
  titanVoidBody: window.__A['titan_void_body.png'],
  titanVoidHandL: window.__A['titan_void_hand_l.png'],
  titanVoidHandR: window.__A['titan_void_hand_r.png'],
  titanOniBody: window.__A['titan_oni_body.png'],
  titanOniHandL: window.__A['titan_oni_hand_l.png'],
  titanOniHandR: window.__A['titan_oni_hand_r.png'],
  wbTitanBody: window.__A['wb_titan_body.png'],
  wbTitanHandL: window.__A['wb_titan_hand_l.png'],
  wbTitanHandR: window.__A['wb_titan_hand_r.png'],
  hpBarMiniFrame: window.__A['hp_bar_mini_frame.png'],
  hpFillBoss: window.__A['hp_fill_boss.png'],
  loadingCurtainBg: window.__A['loading_curtain_bg.png']
};

// Hero spritesheets deferred and loaded on-demand (active squad, switch, shrine preview).
const HERO_SPRITE_PATHS = {
  zackIdle: window.__A['zack_idle_4f.png'],
  zackRun: window.__A['zack_run_6f.png'],
  zackCombo: window.__A['zack_combo_6f.png'],
  zackBurst: window.__A['zack_burst_4f.png'],
  kronosIdle: window.__A['kronos_idle_4f.png'],
  kronosRun: window.__A['kronos_run_6f.png'],
  kronosCombo: window.__A['kronos_combo_6f.png'],
  kronosBurst: window.__A['kronos_burst_4f.png'],
  kaelIdle: window.__A['kael_idle_4f.png'],
  kaelRun: window.__A['kael_run_6f.png'],
  kaelCombo: window.__A['kael_combo_6f.png'],
  kaelBurst: window.__A['kael_burst_4f.png'],
  tamamoIdle: window.__A['tamamo_idle_4f.png'],
  tamamoRun: window.__A['tamamo_run_6f.png'],
  tamamoBurst: window.__A['tamamo_burst_4f.png'],
  yomiIdle: window.__A['yomi_idle_4f.png'],
  yomiRun: window.__A['yomi_run_6f.png'],
  yomiBurst: window.__A['yomi_burst_4f.png'],
  utsuroIdle: window.__A['utsuro_idle_4f.png'],
  utsuroRun: window.__A['utsuro_run_6f.png'],
  utsuroBurst: window.__A['utsuro_burst_4f.png'],
  seraphinaIdle: window.__A['seraphina_idle_4f.png'],
  seraphinaRun: window.__A['seraphina_run_4f.png'],
  seraphinaBurst: window.__A['seraphina_burst_4f.png'],
  astralisIdle: window.__A['astralis_idle_4f.png'],
  astralisRun: window.__A['astralis_run_4f.png'],
  astralisBurst: window.__A['astralis_burst_4f.png'],
  omegaZeroIdle: window.__A['omega_zero_idle_4f.png'],
  omegaZeroRun: window.__A['omega_zero_run_4f.png'],
  omegaZeroBurst: window.__A['omega_zero_burst_4f.png'],
  ignisIdle: window.__A['ignis_idle_4f.png'],
  ignisRun: window.__A['ignis_run_4f.png'],
  ignisBurst: window.__A['ignis_burst_4f.png'],
  wujiIdle: window.__A['wuji_idle_4f.png'],
  wujiRun: window.__A['wuji_run_4f.png'],
  wujiBurst: window.__A['wuji_burst_4f.png'],
  raijinIdle: window.__A['raijin_idle_4f.png'],
  raijinRun: window.__A['raijin_run_4f.png'],
  raijinBurst: window.__A['raijin_burst_4f.png'],
  lyraIdle: window.__A['lyra_idle_4f.png'],
  lyraRun: window.__A['lyra_run_4f.png'],
  lyraBurst: window.__A['lyra_burst_4f.png'],
  scarletIdle: window.__A['scarlet_idle_4f.png'],
  scarletRun: window.__A['scarlet_run_4f.png'],
  scarletBurst: window.__A['scarlet_burst_4f.png'],
  shuraIdle: window.__A['shura_idle_4f.png'],
  shuraRun: window.__A['shura_run_4f.png'],
  shuraBurst: window.__A['shura_burst_4f.png'],
  vesperIdle: window.__A['vesper_idle_4f.png'],
  vesperRun: window.__A['vesper_run_4f.png'],
  vesperBurst: window.__A['vesper_burst_4f.png'],
  krossIdle: window.__A['kross_idle_4f.png'],
  krossRun: window.__A['kross_run_4f.png'],
  krossBurst: window.__A['kross_burst_4f.png'],
  arseneIdle: window.__A['arsene_idle_4f.png'],
  arseneRun: window.__A['arsene_run_4f.png'],
  arseneBurst: window.__A['arsene_burst_4f.png'],
  fenrisIdle: window.__A['fenris_idle_4f.png'],
  fenrisRun: window.__A['fenris_run_4f.png'],
  fenrisBurst: window.__A['fenris_burst_4f.png'],
  noelIdle: window.__A['noel_idle_4f.png'],
  noelRun: window.__A['noel_run_4f.png'],
  noelBurst: window.__A['noel_burst_4f.png'],
  claireIdle: window.__A['claire_idle_4f.png'],
  claireRun: window.__A['claire_run_4f.png'],
  claireBurst: window.__A['claire_burst_4f.png'],
  belleIdle: window.__A['belle_idle_4f.png'],
  belleRun: window.__A['belle_run_4f.png'],
  belleBurst: window.__A['belle_burst_4f.png']
};

const TITAN_RAID_CONFIG = {
  gold_vault: {
    name: 'AURELIUS · GILDED TITAN',
    bodyKey: 'titanGoldBody',
    handLKey: 'titanGoldHandL',
    handRKey: 'titanGoldHandR',
    skyTint: 'rgba(255, 190, 40, 0.16)',
    glowColor: '#ffd866',
    emberColor: '#ffe078',
    slamName: 'GILDED CRUSH'
  },
  boss_tower: {
    name: 'MALAKOR · VOID MONARCH',
    bodyKey: 'titanVoidBody',
    handLKey: 'titanVoidHandL',
    handRKey: 'titanVoidHandR',
    skyTint: 'rgba(80, 160, 255, 0.16)',
    glowColor: '#66dcff',
    emberColor: '#88e8ff',
    slamName: 'VOID SLAM'
  },
  survival_trial: {
    name: 'KAGUTSUCHI · ONI SHOGUN',
    bodyKey: 'titanOniBody',
    handLKey: 'titanOniHandL',
    handRKey: 'titanOniHandR',
    skyTint: 'rgba(255, 45, 70, 0.18)',
    glowColor: '#ff5268',
    emberColor: '#ff7050',
    slamName: 'ONI CLEAVE SLAM'
  },
  xmas_tower: {
    name: 'KRAMPUS · FROST SOVEREIGN',
    skyKey: 'xmasSkyBg',
    fgKey: 'xmasPlatformFg',
    bodyKey: 'xmasTitanBody',
    handLKey: 'xmasTitanHandL',
    handRKey: 'xmasTitanHandR',
    skyTint: 'rgba(18, 48, 86, 0.12)',
    glowColor: '#6beeff',
    emberColor: '#e8f8ff',
    snowfall: true,
    slamName: 'KRAMPUS FROST SLAM'
  },
  world_boss: {
    name: 'AZATHOR · ABYSSAL ECLIPSE',
    bodyKey: 'wbTitanBody',
    handLKey: 'wbTitanHandL',
    handRKey: 'wbTitanHandR',
    skyTint: 'rgba(180, 18, 32, 0.24)',
    glowColor: '#ff3b30',
    emberColor: '#ff6b35',
    slamName: 'ABYSSAL ECLIPSE SLAM'
  }
};

const _imgCache = Object.create(null);
Object.entries(ASSET_PATHS).forEach(([k, src]) => {
  const img = new Image();
  img.src = src;
  _imgCache[k] = img;
});

function loadLazySprite(key, explicitSrc) {
  if (!key) return null;
  if (_imgCache[key]) return _imgCache[key];
  const src = explicitSrc || HERO_SPRITE_PATHS[key];
  if (!src) return null;
  if (explicitSrc && !HERO_SPRITE_PATHS[key]) HERO_SPRITE_PATHS[key] = explicitSrc;
  const img = new Image();
  img.src = src;
  _imgCache[key] = img;
  return img;
}

const IMGS = new Proxy(_imgCache, {
  get(target, prop) {
    if (typeof prop === 'string' && !(prop in target) && HERO_SPRITE_PATHS[prop]) {
      return loadLazySprite(prop);
    }
    return target[prop];
  }
});

function ensureHeroSprites(heroOrIdx) {
  let hero = heroOrIdx;
  if ((typeof heroOrIdx === 'number' || typeof heroOrIdx === 'string') && typeof resolveHeroAndIndex === 'function') {
    hero = resolveHeroAndIndex(heroOrIdx).hero;
  } else if (typeof heroOrIdx === 'number' && typeof HERO_ROSTER !== 'undefined') {
    hero = HERO_ROSTER[heroOrIdx];
  }
  if (!hero) return;
  const spr = hero.sprites || { idle: 'zackIdle', run: 'zackRun', burst: 'zackBurst' };
  const urls = hero.spriteUrls || null;
  ['idle', 'run', 'burst', 'combo'].forEach(st => {
    const key = spr[st];
    if (key) loadLazySprite(key, urls && urls[st]);
  });
}

function ensurePartyHeroSprites() {
  if (typeof state === 'undefined' || !Array.isArray(state.partySlots)) return;
  state.partySlots.forEach(idx => ensureHeroSprites(idx));
}

function getLazySpriteStats() {
  const heroKeys = Object.keys(HERO_SPRITE_PATHS);
  let loadedHeroSpriteCount = 0;
  for (let i = 0; i < heroKeys.length; i++) {
    if (_imgCache[heroKeys[i]]) loadedHeroSpriteCount++;
  }
  return {
    eagerCoreCount: Object.keys(ASSET_PATHS).length,
    loadedHeroSpriteCount,
    totalHeroSpriteCount: heroKeys.length
  };
}

const CATALOG_FILES = [
  'arena_25d_bg.jpg', 'zack_portrait.png', 'zack_idle_4f.png', 'zack_run_6f.png',
  'zack_burst_4f.png', 'vfx_zack_slash_4f.png', 'vfx_zack_pillar_4f.png', 'vfx_zack_ring_4f.png', 'vfx_zack_nova_4f.png', 'kronos_portrait.png', 'kronos_idle_4f.png', 'kronos_run_6f.png', 'kronos_burst_4f.png', 'vfx_kronos_domain_4f.png', 'vfx_kronos_slash_4f.png', 'vfx_kronos_chains_4f.png', 'vfx_kronos_hourglass_4f.png', 'vfx_kronos_rewind_4f.png', 'vfx_kronos_exec_4f.png', 'skill_k_scythe.png', 'skill_k_well.png', 'skill_k_chains.png', 'skill_k_hourglass.png', 'skill_k_rewind.png', 'kael_portrait.png', 'kael_idle_4f.png', 'kael_run_6f.png', 'kael_combo_6f.png', 'kael_burst_4f.png', 'vfx_kael_cleave_4f.png', 'vfx_kael_spikes_4f.png', 'vfx_kael_ribcage_4f.png', 'vfx_kael_breath_4f.png', 'vfx_kael_carapace_4f.png', 'skill_kael_cleave.png', 'skill_kael_spikes.png', 'skill_kael_ribcage.png', 'skill_kael_breath.png', 'skill_kael_carapace.png', 'enemy_imp.png', 'enemy_phantom.png',
  'boss_overlord.png','arena_ch2_glacier.jpg','enemy_ch2_stalker.png','enemy_ch2_wraith.png','boss_ch2_titan.png','arena_ch3_cyber.jpg','enemy_ch3_striker.png','enemy_ch3_sentinel.png','boss_ch3_omega.png','enemy_ch3_striker_walk_4f.png','enemy_ch3_striker_atk_4f.png','enemy_ch3_sentinel_walk_4f.png','enemy_ch3_sentinel_atk_4f.png','boss_ch3_omega_walk_4f.png','boss_ch3_omega_atk_4f.png','ico_speed.png','ico_afk_chest.png','ico_fps.png','ico_sfx.png','ico_asset.png','ico_boss_sword.png','ico_quest_scroll.png','ico_trophy.png','ico_ticket.png','ico_sweep.png','ico_merge.png','ico_star.png', 'vfx_smoke_4f.png', 'vfx_overdrive_4f.png', 'vfx_thunder_4f.png',
  'vfx_kunai_4f.png', 'vfx_meteor_4f.png', 'vfx_smoke_cloak_4f.png', 'pixel_shadow_2tone.png', 'pixel_dust_4f.png', 'hud_hero_v2.png', 'hud_stage_bar.png', 'pill_currency_v2.png',
  'pill_squad_v2.png', 'modal_header_ribbon.png', 'panel_modal_frame.png', 'card_list_row.png',
  'card_grid_common.png', 'card_grid_rare.png', 'card_grid_epic.png', 'card_grid_ssr.png',
  'btn_close_x.png',
  'btn_crimson_text.png', 'btn_cyan_text.png', 'btn_gold_text.png', 'btn_switch_emblem.png',
  'slot_skill_frame.png', 'toggle_off.png', 'toggle_on.png', 'skill_slash.png',
  'skill_lightning.png', 'skill_kunai.png', 'skill_meteor.png', 'skill_shield.png',
  'skill_soul.png', 'nav_shop.png', 'nav_hero.png', 'nav_growth.png',
  'nav_gear.png', 'nav_mission.png', 'nav_dungeon.png', 'cur_gold.png', 'cur_diamond.png',
  'vfx_boss_telegraph_4f.png', 'ico_warn_bang.png','vfx_hit_spark_4f.png','drop_coin_4f.png','ui_combo_badge.png','ui_cutin_banner.png', 'ui_hp_bar_frame.png',
  'ui_toast_banner.png', 'ui_nav_dock_frame.png', 'ui_boss_strip_frame.png',
  'ui_slider_track.png', 'ui_slider_thumb.png',
  'tamamo_idle_4f.png', 'tamamo_run_6f.png', 'tamamo_burst_4f.png', 'tamamo_portrait.png',
  'card_grid_ur.png',
  'ico_tamamo_1.png', 'ico_tamamo_2.png', 'ico_tamamo_3.png', 'ico_tamamo_4.png', 'ico_tamamo_5.png',
  'ico_fox_soul.png', 'vfx_tamamo_arrow_4f.png', 'vfx_tamamo_rain_4f.png', 'vfx_tamamo_torii_4f.png', 'vfx_tamamo_foxfire_4f.png',
  'yomi_idle_4f.png', 'yomi_run_6f.png', 'yomi_burst_4f.png', 'yomi_portrait.png',
  'ico_yomi_1.png', 'ico_yomi_2.png', 'ico_yomi_3.png', 'ico_yomi_4.png', 'ico_yomi_5.png',
  'ico_oni_core.png', 'vfx_yomi_slash_4f.png', 'vfx_yomi_vortex_4f.png', 'vfx_yomi_dragon_4f.png', 'vfx_yomi_shroud_4f.png',
  'utsuro_splash.png', 'utsuro_portrait.png', 'utsuro_idle_4f.png', 'utsuro_run_6f.png', 'utsuro_burst_4f.png',
  'card_grid_ur_plus.png', 'stamp_claimed_7d.png', 'ico_event_7d.png',
  'ico_utsuro_1.png', 'ico_utsuro_2.png', 'ico_utsuro_3.png', 'ico_utsuro_4.png', 'ico_utsuro_5.png',
  'vfx_utsuro_slash_4f.png', 'vfx_utsuro_thunder_4f.png', 'vfx_utsuro_rift_4f.png', 'vfx_utsuro_aura_4f.png'
];
