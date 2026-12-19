# SWITCHBREAKER Codebase Map

Fast navigation and grep reference for **SWITCHBREAKER** (2.5D Idle Action RPG, Vanilla JS + Canvas, zero bundler, ordered global `<script>` tags in `index.html`, backed by Supabase RLS + RPC authoritative online economy).

- **Verify integrity:** `node scripts/verify.mjs`
- **Dev server:** `node scripts/dev-server.mjs` (`http://localhost:8080/` or `/?debug=1`)
- **Hero & Skill Authoring Rules:** See [AGENTS.md](./AGENTS.md) (bespoke sprite-faithful VFX choreography, **8 FPS VFX / 6 FPS character**, zero procedural vector lines/rings, run-strip head-lock alignment, arena AoE bounds, and permanent hero floor circles)
- **Scale:** 1 HTML shell (818L) · 7 CSS files · 69 JS files · 2 Supabase SQL migrations (`supabase/migrations/`) · **590 static assets** in `assets/` (incl. 6 bespoke `relic_*.webp` icons, Christmas Infinite Tower 3-layer arena/mobs/miniboss, and **Azathor World Boss** torso + L/R gauntlets `wb_titan_*.webp`) · **22 bespoke heroes** (18 standard `SSR`–`GOD` across `Vanguard`, `Shrine`, `Pantheon` + **4 Limited Event `XMAS` tier (`20×` stat) heroes**: `FENRIS`, `NOEL`, `CLAIRE`, `BELLE`)

---

## 1. Fast Lookup ("Mau cari apa -> ke file mana")

| Topik / Fitur | File Utama | Simbol Kunci |
|---|---|---|
| Entrypoint, pure normal `1×` RAF loop & online boot | `src/main.js` | `loop()` (pure normal `1×` speed, `dt = rawDt`), `bootstrapGame()` (auto-initializes `SupabaseOnline.init()`) |
| Online server bridge, RLS/RPC anti-cheat economy & cloud auto-sync | `src/core/supabaseOnline.js` | `SupabaseOnline` (`init()`, `bootstrap()` with one-time high-stage seed & v1 fallback, `spendVerified()` FIFO queue + `_toSqlNumeric()` big-int, `claimRewardVerified()` with auto local `dateKey` & double-click dedupe, `queueCombatDelta()`, `flushCombatBatch()`, `enforceWalletIntegrity()`, `syncCloudSaveNow()`, `scheduleCloudSave()`) |
| Supabase Postgres RLS + `security definer` RPC migrations | `supabase/migrations/` | `20261218_online_economy_rls_rpc.sql` (base schema, strict RLS, ledger) + `20261218_fix_online_economy_v2.sql` (unbounded `numeric` gold for `CH 200+`, one-time `migrated_at` local save migration, separate cooldowns, local `dateKey` `±1d` UTC, exact Promo/Dungeon/Roadmap formulas) |
| Central mutable state, profile state, local-date helper, biomes & quests | `src/state/gameState.js` | `getLocalDateKey()`, `state` (`profile`, `xmasCookies`, `xmasTower` with `climbFloor`, `worldBoss` entries/bestDmg/claimedGrades, `xmasBannerFeatured`, 22 `heroProg`), `GUIDE_QUESTS`, `CHAPTER_BIOMES`, `DUNGEON_MODES` |
| Auto localStorage + Cloud Save / Load / Export / Checkpoints | `src/state/saveSystem.js` | `buildSavePayload()` (`v: 4`, persists `profile`, clamps GOD pity `5000` & XMAS pity `10000`, `climbFloor`, `worldBoss`), `saveGameState()` (triggers 5s dirty-checked `SupabaseOnline.scheduleCloudSave()`), `applySavePayload()`, `hydrateHeroStateMap()`, `loadGameState()` |
| Stats formula & Growth upgrade | `src/systems/statsAndGrowth.js` | `getStats()`, `getGrowthBaseValue()`, `growthCostAt()`, `calcBulkUpgrade()` |
| Hero roster, Hero Banner (`5K` GOD pity) & XMAS 2026 Banner (`10K` XMAS pity) | `src/data/heroes.js` | `HERO_ROSTER` (22), `HERO_FACTIONS` (3), `HERO_BANNER_PITY_MAX` (`5000`), `HERO_BANNER_TIERS` (`GOD 0.001%`..`SSR 10%`), `XMAS_BANNER_HERO_IDS` (`fenris`, `noel`, `claire`, `belle`), `XMAS_BANNER_PITY_MAX` (`10000`), `XMAS_BANNER_XMAS_RATE` (`0.0001%`), `getXmasBannerRates()`, `doHeroBannerPull()`, `doXmasBannerPull()` (server-verified spends) |
| Hero state, tier stat multipliers (`1×`–`20×`), 1/2/3/5 dupe star-up, codex & squad | `src/systems/heroAndSquad.js` | `HERO_TIER_STAT_MULT` (`SSR 1×`, `UR 2.5×`, `UR+ 5×`, `LR 7.5×`, `LR+ 10×`, `GOD 15×`, `XMAS 20×`), `getHeroTierStatMult()`, `ensureHeroRecord()`, `hydrateHeroStateMap()`, `unlockHero()`, `isHeroUnlocked()`, `heroAwakenDupeReq()`, `getHeroCodexBonuses()`, `getActiveSquadSynergy()`, `getHeroSquadBonuses()` |
| Animation FPS locks (`6 FPS` char / `8 FPS` VFX), gear tiers, open forge rates, Shop pricing & CP/kill curves | `src/data/progression.js` | `SPRITE_ANIM_FPS` (`6`), `VFX_BASE_FPS` (`6`), `VFX_ANIM_FPS` (`8`), `GEAR_TIERS`, `DEFAULT_GEARS` (90), `getForgeRates()`, `SHOP_PRICES`, `getSupplyTicketPackCost()`, `WORLD_TIERS`, `getStageRecCp()` (`10K`→`100AC`+), `getStageKillsTarget()` (`15..120`, `×1.5` on `X-10`), `getStagePowerMult()`, `getGoldCurveMult()`, `getRoadmapMilestones()` |
| Promotion ranks, Core Traits (9-tier + Auto/Filter) & Dungeon CP ladder | `src/systems/promotionAndTraits.js` | `PROMOTION_RANKS` (`1B`–`100AC`), `PROMO_ELITE_TARGET` (`100`), `CORE_TRAIT_TIERS` (9-tier Summon odds `COMMON`–`GOD`), `getCoreTraitRerollCost()`, `ensureCoreTraitFilter()`, `toggleCoreTraitAuto()`, `stopCoreTraitAuto()`, `getDungeonRecCp()`, `getDungeonRaidShards()` |
| Infinite-Cap Relics & Amplified Switched-Hero VFX Resonance | `src/systems/relicSystem.js` | `RELIC_CATALOG` (`maxLv: Infinity`), `HERO_VFX_PROFILES` (all 22 heroes), `getRelicBonuses()`, `upgradeOrUnlockRelic()`, `triggerRelicTagResonance()` |
| Dungeons, Titan Raids (`-30%` hands), Promo Trial, Christmas Infinite Tower & **World Boss (`AZATHOR`)** | `src/systems/dungeonSystem.js` | `grantDungeonRewards()` (server-verified `dungeon_clear` + safe sweep callback), `getTitanHandLaneBounds()`, `spawnTitanHand()` (`-30%` scaled, `radius: 64`, infinite `1e18` HP for `world_boss`), `startDungeonRun()`, `startXmasTowerRun()`, `advanceXmasTowerFloor()`, `WORLD_BOSS_ROSTER` (`azathor`), `WORLD_BOSS_GRADES` (`COMMON: 1B`–`GOD: 1AC`), `getWorldBossGradeInfo()`, `claimWorldBossGradeReward()`, `startWorldBossRun()`, `startPromotionTrial()`, `finishDungeonRun()` |
| Guide quests, local-date daily mission & World Boss rollover, achievements & AFK | `src/systems/questAndAfk.js` | `ensureDailyReset()` (resets daily missions + `worldBoss.entries = 3`), `getCurrentQuest()`, `addQuestProgress()`, `ACH_DEFS`, `recordActivity()`, `getAfkInfo()` |
| 7-Day Login Event (Day 5 Shards · Day 7 UR+ Utsuro, local date) | `src/systems/event7dSystem.js` | `LOGIN_7D_REWARDS`, `canClaimLogin7dToday()`, `claimLogin7dReward()` (server-verified `login7d`), `renderLogin7dModal()` |
| Combat zone guard, immortal World Boss (`∞` HP Hands & Core), XMAS hand gate, combat batch telemetry & AoE cap | `src/engine/combat.js` | `SKILL_MAX_AOE_REACH` (`295`), `isXmasHandVulnerable()`, `isEnemyInCombatZone()`, `dealDamage()`, `killEnemy()` (queues `SupabaseOnline.queueCombatDelta()` for mobs/bosses/xmas/dungeons), `spawnDyingEnemy()`, `failBossToFarmLoop()` |
| Skill registry, range-bounded targeting, templates & tag-switch | `src/engine/skills/index.js`, `src/engine/skills/templates.js` | `HERO_SKILL_HANDLERS`, `HERO_ENTRY_HANDLERS`, `getEnemiesInRange()`, `findDensestTarget()`, `findNearestEnemy()`, `SKILL_TEMPLATES`, `castSkill()`, `triggerSmokeCloakCounterBurst()`, `switchHeroTo()` |
| Simulation tick (engagement gates, Titan Hand lanes/cadence, World Boss 3 Rage Phases, Xmas waves) | `src/engine/updateLoop.js` | `update(dt)` (orbit/boomerang VFX motion, World Boss 60s 3-phase Rage escalation `1.0×→1.15×→1.35×`, Titan Hand lane clamping, Xmas Tower wave spawner, `bossRetryCd`, mutation-safe `delayedActions`) |
| 2.5D sky+floor, 3-layer Raid/Xmas/World Boss arena, Layer 3 sky bloom/particles, hero floor circles & 8 FPS VFX renderer | `src/engine/renderer.js` | `render()`, `startBiomeCrossfade()`, `_getSkyBloomSprite()`, `_drawLayer3SkyAtmosphere()`, `drawArenaBg()`, `HERO_FLOOR_CIRCLE_CFG` (22), `drawHeroSignatureCircle()`, `drawZack()`, `drawEnemy()`, `drawVfxItem()` |
| Canvas setup, narrowed arena bounds, player entity & pools | `src/engine/arena.js` | `canvas`, `ctx`, `arenaBounds()`, `zack`, `enemies`, `compactPool()`, `_*Pool` |
| VFX clamping, 8 FPS auto-pacing, hitstop, combo HUD, edge-safe & pool-clean swarm/boss spawns | `src/engine/vfx.js` | `clampVfxPos()`, `spawnVfx()`, `FLOOR_VFX_KINDS`, `PILLAR_VFX_KINDS`, `AERIAL_SHADOW_KINDS`, `spawnSwarmEnemy()`, `spawnBossOverlord()`, `scheduleAction()`, `fmtNum()` |
| Boss red-zone telegraph & auto-dodge | `src/engine/bossTelegraph.js` | `spawnBossTelegraph()`, `detonateBossTelegraph()`, `drawBossTelegraphs()` |
| Pointer movement, global right-click suppress & hotkeys (`1-5`, `Space`, `Esc`) | `src/engine/input.js` | Global `contextmenu` suppression (keeps `<input>`/`<textarea>` usable), pointer/key listeners (`Escape` stack) |
| HUD sync, clickable Profile avatar, XMAS Tower & World Boss HUD buttons + live bars | `src/ui/hud.js` | `rebuildSkillBar()`, `rebuildSquadStrip()`, `syncHudThrottled()`, `syncHud()` (`#hud-avatar-btn`, `#btn-event-xmas`, `#btn-event-wb`, live World Boss & Xmas Tower HUD bars; no speed pill), `updateNavBadges()` |
| HUD button bindings & autosave lifecycle | `src/ui/controls.js` | `initControls()` (`#hud-avatar-btn` -> Profile modal, `#btn-cloud` -> Account modal, `#btn-event-xmas`, `#btn-event-wb`, `#btn-boss-trigger`, 2s autosave + `pagehide`/`visibilitychange` save) |
| Modal shell, non-blocking chapter banner, 10-tier SVG badges (`COMMON`–`XMAS`) & HD hero stage | `src/ui/modalShell.js` | `openModal()`, `closeModal()`, `isAnyBlockingUiOpen()`, `flushDeferredUnlockPopups()`, `showChapterBanner()`, `playBattleTransition()`, `_getHdHeroSheet()`, `startHeroStagePreview()`, `renderTierBadgeHtml()` |
| **Hunter License Player Profile Modal** (100% custom inline SVG frames, zero UI kit) | `src/ui/modals/profileModal.js` | `ensureProfileState()`, `getProfileAvatarHero()`, `syncHudProfileAvatar()`, `renderProfileModal()` (animated 4-color jewel orb avatar ring, welded CP wings, editable Commander name, custom hero avatar picker, Player ID copy, Endgame Records, Stat Breakdown, Active Squad & Loadout) |
| **Account & Cloud Save Modal** (native game copy, Guest + Email auth) | `src/ui/modals/cloudModal.js` | `renderCloudModal()` (live connection badge, Server Wallet balances, Sync Now, Email Sign-In / Sign-Up, Guest login, Sign Out) |
| Hero Shrine (zero-flicker LvUp, unlocked-first ribbon), Codex & Infinite Relic Vault | `src/ui/modals/heroModal.js` | `syncHeroShrineLvUpDom()`, `renderHeroModal()` (server-verified `hero_lvup`, XMAS 2026 banner jump, `LV.x / ∞` Relics, Dupe Star-Up, Codex) |
| Growth V2, Gear Armory V2, Summon V2 & Dungeon V2 (`XMAS TOWER ∞` + `WORLD BOSS`) | `src/ui/modals/growthModal.js`, `gearModal.js`, `shopModal.js`, `dungeonModal.js` | `renderGrowthModal()` (async-gated online hold-to-upgrade + `UPGRADE ALL`), `renderGearModal()` (unclipped `.gr2-orn-crest` via `.gr2-left-scroll`), `renderShopModal()`, `startSummonBannerPreview()`, `renderDungeonModal()` (server-verified sweep ticket guard, `xmas` 4th tab + `world_boss` 5th tab) |
| Missions, Achievements & Roadmap Modal | `src/ui/modals/missionModal.js` | `renderMissionModal()` (server-verified `daily_mission`, `daily_chest`, `milestone`, `achievement` + anti-double-click Claim All) |
| Modal router (`profile`, `cloud`, `shop`, `hero`, `growth`, `gear`, `mission`, `dungeon`, dll.) | `src/ui/modals/index.js` | `MODAL_RENDERERS`, `renderModalContent()` |
| Summon chest animation & Hero/Loot/Cookie reveal popup | `src/ui/summonReveal.js` | `openSummonRevealPopup()`, `openHeroSummonRevealPopup()`, `closeSummonRevealPopup()` |
| Deferred unlock celebration queue & Forged Crimson Defeat Dossier | `src/ui/unlockShowcase.js` | `queueUnlockPopup()`, `showNextUnlockPopup()`, `unlockPopupActive`, `showDefeatDossier()`, `closeDefeatDossier()` |
| Live 22-Hero Squad DPS meter & Combat Log | `src/ui/telemetry.js` | `recordTelemetryDamage()`, `pushCombatLog()`, `computeLiveDps()` |
| i18n (`en` / `id`) & Clean Toast notifications (no icon badge box) | `src/core/i18n.js` | `I18N_UI`, `I18N_EN_TO_ID`, `t()`, `tr()`, `setGameLang()`, `showToast()` |
| Web Audio 16-bit BGM & SFX synth | `src/core/audio.js` | `BGM_TRACKS`, `initAudio()`, `tickBgmScheduler()`, `playSfx()`, `playResonanceSfx()` |
| Asset manifest & lazy sprite loader | `src/core/assetManifest.js`, `src/core/assetLoader.js` | `window.__A` (590 keys), `ASSET_PATHS`, `HERO_SPRITE_PATHS`, `TITAN_RAID_CONFIG`, `IMGS` (lazy Proxy), `ensureHeroSprites()` |
| Runtime error overlay & Debug flag | `src/core/errorBoundary.js`, `src/core/debug.js` | `window.__SH_REPORT_ERROR`, `isDebugMode()`, `setDebugMode()` |

---

## 2. File-by-File Map (Exact Load Order in `index.html`)

Scripts share one global scope and must stay in exact dependency order as loaded in `index.html`.

### `<head>` & Early Core
1. `src/core/errorBoundary.js` (195L) — Global `error`/`unhandledrejection` overlay (`#sh-error-boundary`). Loaded in `<head>`.
2. `src/core/assetManifest.js` (644L) — `window.__A` map (590 keys -> `assets/*.webp|png`) + `HTMLImageElement.src` resolver.
3. `src/core/debug.js` (37L) — `?debug=1` / `localStorage` flag (`isDebugMode`, `setDebugMode`, `syncDebugUiVisibility`).
4. `src/core/supabaseOnline.js` (641L) — Zero-dependency Supabase Auth + PostgREST RPC bridge (`https://ivdyverdicqzmztwwjsp.supabase.co`), FIFO spend queue (`_spendChain`), `_toSqlNumeric()` big-integer serializer (`1e38+`), IEEE-754 tamper check tolerance, automatic local `dateKey` injection, seeded one-time migration `bootstrap()` with v1 fallback, 5s dirty-checked cloud auto-save + `pagehide`/`visibilitychange` flush.
5. `src/core/assetLoader.js` (442L) — Eager `ASSET_PATHS` (2-layer CH1–3 skies/floors, Christmas Tower 3-layer assets + Krampus Titan, Azathor World Boss `wbTitanBody`/`wbTitanHandL`/`wbTitanHandR`, and bespoke VFX for all 22 heroes) + lazy on-demand `HERO_SPRITE_PATHS` via `IMGS` Proxy, `TITAN_RAID_CONFIG`, `CATALOG_FILES`.
6. `src/core/audio.js` (306L) — Chiptune BGM scheduler (`ch1`, `ch2`, `ch3`, `boss`, `dungeon`) + `playSfx` / `playResonanceSfx`.

### Data, State & Gameplay Systems
7. `src/data/progression.js` (268L) — `SPRITE_ANIM_FPS = 6`, `VFX_BASE_FPS = 6`, `VFX_ANIM_FPS = 8`, Gear tiers (`common`..`god`), `DEFAULT_GEARS` (90 items), open forge rates (Lv.1–20), `SHOP_PRICES`, `getSupplyTicketPackCost()`, world tiers, `getStageKillsTarget()`, `getStageRecCp()`, `getStagePowerMult()`, `getGoldCurveMult()`, `getRoadmapMilestones()`.
8. `src/systems/promotionAndTraits.js` (366L) — Promotion Trial ranks (`PROMOTION_RANKS` `1B`–`100AC`, `PROMO_ELITE_TARGET = 100`), 9-tier Core Traits + Auto Reroll / Stop Filter (server-verified `trait_reroll`), Dungeon `100K × 10^(tier-1)` CP ladder.
9. `src/state/gameState.js` (295L) — `getLocalDateKey()`, central mutable `state` (22 `heroProg` entries, `profile`, `limitedHeroes`, `xmasCookies`, `xmasBannerPity`, `xmasBannerFeatured`, `xmasTower`, `worldBoss`, `stageMobHpPool`), `GUIDE_QUESTS`, `CHAPTER_BIOMES`, `DUNGEON_MODES`.
10. `src/systems/dungeonSystem.js` (1459L) — Gold Vault, Boss Tower, Survival Trial (server-verified `dungeon_clear` + safe sweep callback), 100-Elite Promotion Trial (`promo_clear`), **3-Phase Christmas Infinite Tower** (`xmas_floor_clear`), **World Boss 60s Trial (`AZATHOR`)** (`world_boss_clear`, `world_boss_grade`), Rival Duels (`rival_clear`), Titan Hands, clean `_enemyPool` & telegraph scrub on `finishDungeonRun()`, and Defeat Dossier reporting.
11. `src/systems/questAndAfk.js` (109L) — `ensureDailyReset()` (local-date rollover for daily missions + `worldBoss.entries = 3`), guide quest progression, `ACH_DEFS`, `recordActivity`, 12h-capped AFK rewards.
12. `src/state/saveSystem.js` (562L) — Automatic browser `localStorage` + `window.name` backup + 5s throttled cloud save trigger, `SH25D_` Base64 save code (`v: 4`, persists `profile`, `xmasCookies`, `xmasTower`, `worldBoss`, banner pities, all 22 heroes), 4 QA checkpoints.
13. `src/systems/heroAndSquad.js` (428L) — `HERO_TIER_STAT_MULT` (`SSR 1×`..`XMAS 20×`), `HERO_PASSIVES`, `ensureHeroRecord()`, `heroAwakenDupeReq()` (`1/2/3/5`), `CODEX_TIER_BASE`, 3-slot party sanitization, `_statsCache`.
14. `src/systems/relicSystem.js` (347L) — 6 Relics with infinite level cap (`maxLv: Infinity`), server-verified `relic_convert`, max 3 equipped, passive bonuses (+35% amp when equipped), and Switched-Hero Amplified VFX Resonance (`HERO_VFX_PROFILES` across all 22 heroes).
15. `src/systems/statsAndGrowth.js` (107L) — `getStats()` (5 multiplicative pillars + Overcrit conversion), milestone growth scaling, bulk upgrade math.
16. `src/data/heroes.js` (1216L) — `HERO_FACTIONS` (3), `HERO_ROSTER` (22 bespoke heroes), `HERO_BANNER_TIERS` (`5,000` GOD pity), `XMAS 2026` Limited Cookie Banner (`10,000` XMAS pity), server-verified `doHeroBannerPull()` & `doXmasBannerPull()`.

### Game Engine & Skill Modules
17. `src/engine/arena.js` (113L) — HiDPI DPR-aware canvas resize (`dpr <= 2`), 2.5D floor bounds, player entity `zack`, object pools (`_*Pool`).
18. `src/engine/vfx.js` (777L) — `clampVfxPos()`, 4-frame VFX with global `VFX_ANIM_FPS = 8` auto-scaling, `FLOOR_VFX_KINDS`, `PILLAR_VFX_KINDS`, `AERIAL_SHADOW_KINDS`, Relic sparks/ghosts, hitstop, combo HUD, loot drops, `bossRetryCd` (`8s`), pool-safe `spawnSwarmEnemy()`, `spawnBossOverlord()`, `scheduleAction()`, `fmtNum()`.
19. `src/engine/combat.js` (562L) — `SKILL_MAX_AOE_REACH = 295`, `isXmasHandVulnerable()`, `isEnemyInCombatZone()`, `dealDamage()`, `killEnemy()` (queues `SupabaseOnline.queueCombatDelta()` for combat rewards), `failBossToFarmLoop()`.
20. `src/engine/skills/index.js` (337L) — `HERO_SKILL_HANDLERS`, `HERO_ENTRY_HANDLERS`, `getEnemiesInRange()`, `findDensestTarget(205)`, `findNearestEnemy()`, `castSkill()`, `triggerSmokeCloakCounterBurst()`, `switchHeroTo()`, `triggerTagBurst()`.
21. `src/engine/skills/templates.js` (379L) — 11 range-bounded composable `SKILL_TEMPLATES` + `executeEntryTemplate()`.
22–43. **22 Bespoke Sprite-Faithful Hero Skill + Tag-In Modules** (zero procedural vector beams/rings, anti-overlap spaced spawns, Titan Hand pull guards, non-overwriting `Math.max` shields/buffs):
   - **SSR (3):** `zack.js` (223L · Gothic Barbed-Cross), `kronos.js` (223L · Frostfire Chain & Time Stop), `kael.js` (200L · OG Shadow-Ink Bone Lancer).
   - **UR (3):** `tamamo.js` (237L · Kinetic Railgun & Quantum Cubes), `yomi.js` (251L · Spinning Frost-Moon Wheels & Sky-Halo Scythe), `kross.js` (285L · Dual-Pistol `fixedFrame` Tracer/Hit-Marker & Orbital Tri-Laser).
   - **UR+ (3):** `utsuro.js` (255L · Anchored Astral Rune Gates & Shadow Spires), `vesper.js` (249L · Dimensional Rift X-Tears & Steady Crown Beams), `arsene.js` (236L · Anchored Card Portals & Steady Truth Lenses).
   - **LR (3):** `seraphina.js` (206L · Violet Crystal Prism & Sky Beams), `ignis.js` (228L · Crimson Pyro Sky-Drop Meteors), `shura.js` (208L · Cursed-Flame Blade Waves).
   - **LR+ (3):** `astralis.js` (191L · Golden Orbital Constellations), `lyra.js` (209L · Zero-Drag Starlight Arrows & Sky Portals), `scarlet.js` (201L · Blood-Rose Crystal Wheels).
   - **GOD (3):** `omegaZero.js` (192L · Void Singularity Collapse), `wuji.js` (188L · Yin-Yang Dual-Sword Waves), `raijin.js` (209L · Void-Thunder Fist Barrage).
   - **XMAS 2026 Limited 4 (`20×` stat):** `fenris.js` (274L · Aurora Chain-Blade), `noel.js` (211L · Void-Frost Singularity), `claire.js` (242L · Crimson Seraph Paladin), `belle.js` (269L · Chained Shadow Doll).
44. `src/engine/input.js` (62L) — Global `contextmenu` block (right-click disabled outside text inputs), tap-to-move, keys `1..5`, `Space` (Tag Burst), `Escape` overlay stack.
45. `src/engine/bossTelegraph.js` (168L) — Clean single red-zone boss telegraphs, impact craters, perfect-dodge overdrive reward, and damage-preserving KO finish in `world_boss`.
46. `src/engine/updateLoop.js` (686L) — `update(dt)`: timers, `delayedActions`, boss telegraphs + auto-dodge, World Boss 3-Phase Rage escalation, Xmas Tower Phase 1 mob spawner, Titan Hand L/R lane clamping, engagement-gated auto-skill & auto-switch, `6 FPS` character animation accumulator, VFX orbit/boomerang motion, enemy AI + separation.
47. `src/engine/renderer.js` (1245L) — `render()`: 2-layer Campaign & 3-layer Titan Raid / Xmas Tower / Azathor World Boss arena, Layer 3 Sky sway + `_getSkyBloomSprite()` / `_drawLayer3SkyAtmosphere()`, 1.45s biome crossfade, Y-sorted pixel-snapped actors, permanent 2.5D signature magic circles (`HERO_FLOOR_CIRCLE_CFG` for all 22 heroes + `drawHeroSignatureCircle()`), `8 FPS` VFX strip rendering, floating popups.

### UI, Modals, Localization & Boot
48. `src/ui/hud.js` (496L) — Throttled 10Hz HUD sync, `#hud-avatar-btn` profile avatar sync, `#btn-event-xmas` + `#btn-event-wb`, live World Boss & Xmas Tower HUD bars, kill-gated `#btn-boss-trigger`, utility drawer (`#btn-cloud`), `updateNavBadges()` (pure normal `1×` speed — `#btn-speed` removed).
49. `src/ui/controls.js` (112L) — HUD click bindings (`#hud-avatar-btn`, `#btn-cloud`, `#btn-event-xmas`, `#btn-event-wb`, `#btn-boss-trigger`, auto-toggles, server-verified guide quest claim/jump) + automatic `localStorage` & cloud save lifecycle.
50. `src/ui/modalShell.js` (883L) — Modal open/close animations (`profile` & `cloud` modal headers included), `isAnyBlockingUiOpen()`, `flushDeferredUnlockPopups()`, non-blocking `showChapterBanner()`, 2× CAS HD sharpened Hero Stage preview (`_getHdHeroSheet()`), diagonal battle loading curtain, 10-tier forged SVG tier badges (`renderTierBadgeHtml()`).
51. `src/ui/summonReveal.js` (419L) — Full-screen chest explosion particle canvas & card reveal for Gear Forge, Hero Banner (DIA), and XMAS 2026 Banner (X-Mas Cookies).
52–64. Modal renderers (`src/ui/modals/`):
   - `heroModal.js` (1721L) — Hero Shrine (zero-flicker server-verified LvUp, unlocked-first ribbon, Dupe Star-Up, `XMAS 2026` unlock labels & banner jump), Grimoire Codex, Infinite-Level Relic Vault (`LV.x / ∞`).
   - `growthModal.js` (729L) — Growth V2 split-view + async-gated server-verified hold-to-upgrade + `UPGRADE ALL`.
   - `shopModal.js` (1319L) — Summon V2: Gear Forge, Swipeable GOD Hero Banner (`5,000` GOD pity), 4-Hero `XMAS 2026` Limited Cookie Banner (`10,000` XMAS pity), and Supply 3-pack (all server-verified spends).
   - `gearModal.js` (973L) — Gear Armory V2 (50/50 duo + live CP delta + 9-tier × 5-rank 45-tile vault; `.gr2-left-scroll` keeps `.gr2-orn-crest` & corner ornaments unclipped).
   - `missionModal.js` (316L) — Daily Missions, Daily Chest, Achievements, and Roadmap Milestones (`ensureDailyReset()`, server-verified claims + anti-double-click Claim All).
   - `afkModal.js` (65L · server-verified `afk` claim), `audioModal.js` (102L), `dungeonModal.js` (1008L · Tab 1–5 incl. `XMAS TOWER ∞`, `WORLD BOSS`, and server-verified sweep ticket guard), `saveModal.js` (148L), `catalogModal.js` (20L).
   - `cloudModal.js` (175L) — Account & Cloud Progress Sync modal (live server wallet, Sync Now, Email Sign-In / Sign-Up, Guest sign-in, Sign Out; 100% native game copy).
   - `profileModal.js` (640L) — Hunter License Player Profile modal (2-column layout, 100% custom inline SVG vector frames with zero UI-kit assets, animated 4-color jewel orb avatar halo, welded CP wings, editable Commander name, custom hero avatar picker, Player ID copy, Endgame Records, Stat Breakdown, Active Squad & Loadout).
   - `index.js` (31L) — Modal router (`MODAL_RENDERERS`, `renderModalContent()`).
65. `src/ui/unlockShowcase.js` (299L) — Deferred milestone unlock celebration queue + Forged Crimson Defeat Dossier (`#defeat-dossier-overlay`).
66. `src/ui/telemetry.js` (223L) — Collapsible 288px floating live DPS breakdown (dynamic 22-hero roster) & combat log dock.
67. `src/core/i18n.js` (260L) — EN/ID dictionary (`t`, `tr`, `applyLanguageToDom`, clean badge-free `showToast()`, 100% native game wording).
68. `src/systems/event7dSystem.js` (210L) — 7-day login rewards poster modal using `getLocalDateKey()` + server-verified `login7d` claims (Day 5 = `150 Relic Shards`, Day 7 = `UR+ Utsuro`).
69. `src/main.js` (52L) — Final entrypoint (`bootstrapGame()` with `SupabaseOnline.init()`, pure `1×` normal-speed RAF `loop()`).

### Styles (`styles/`), Database (`supabase/`) & Tooling (`scripts/`)
- `styles/assets.css` (43L) — `--u-*` CSS image URL variables.
- `styles/base.css` (1196L) — Tokens (`--font-ui`), resets, HUD layout, 10-tier custom SVG badge styles (`.sb-tier-svg`, `COMMON`–`GOD` + `XMAS`), loading curtain, 7D event overlay.
- `styles/modals-core.css` (2312L) — Core modal layouts (Hero, Shop, Summon Reveal, Growth, Gear, Mission, Unlock, Telemetry).
- `styles/uikit-polish.css` (1701L) — Neo-pixel UI kit v2/v3 polish & bottom nav dock.
- `styles/gear-cards.css` (144L) — Canonical Gear Relic Card styling.
- `styles/animations-responsive.css` (64L) — Keyframes & responsive breakpoints.
- `styles/sanctum-screens.css` (12075L) — **Loads last** (safe override layer): Growth V2, Gear Armory V2 (`.gr2-left-panel` `overflow: visible` + `.gr2-left-scroll` + welded `.gr2-orn-crest`), Summon V2, Dungeon V2 (`XMAS TOWER ∞` + `WORLD BOSS`), **Hunter License Profile Modal (`.pf-*`, 100% custom vector SVG styling + container queries)**, Account Cloud Modal (`.cld-*`), **zero-collision responsive desktop landscape HUD (`auto minmax(0,1fr) auto`)**, clean toast icons, Chapter Banner, Defeat Dossier, Hero Shrine, Codex, Relic Vault & Telemetry.
- `supabase/migrations/20261218_online_economy_rls_rpc.sql` (991L) — Initial authoritative economy schema (`player_wallets`, `player_saves`, `player_claims`, `currency_ledger`), strict RLS policies (`authenticated` SELECT own rows only; zero direct write), and initial 5 `security definer` RPCs.
- `supabase/migrations/20261218_fix_online_economy_v2.sql` (953L) — Economy v2 patch: unbounded `numeric` gold (fixes `CH 200+` `22003` overflow), one-time `migrated_at` high-stage local save migration in `rpc_bootstrap_player`, separate mode cooldown columns (`dungeon`, `xmas`, `wb`, `relic`), local `dateKey` (`±1` day UTC) for WIB midnight resets, exact `PROMOTION_RANKS` / `DUNGEON_MODES` / `ms_wt_3..500` formulas.
- `scripts/verify.mjs` (240L) — Static integrity gate (7 CSS, 69 JS, zero Base64, 590 assets, `window.__A` keys, CSS braces, combined global JS compile, 110 hero skills across 22 modules + 11 templates, 22 Tag-In handlers, 22 registered & preloaded permanent hero floor circles, 22 calibrated `scaleCfg` & `footPad`).
- `scripts/dev-server.mjs` (82L) — Zero-dependency local HTTP server (`127.0.0.1:8080`, random-port fallback).

---

## 3. 22-Hero Roster Index

**18 standard heroes** (3 per tier across `SSR`–`GOD`; 6 per faction across `Vanguard`, `Shrine`, `Pantheon`) + **4 Limited Christmas 2026 `XMAS` (`20×` stat) heroes**. Character sprites run at **6 FPS** (`vesper_run_4f` & `kross_run_4f` head-locked); all bespoke 4-frame VFX run at **8 FPS**.

| Idx | ID | Name | Tier (Mult) | Faction | Frames (I/R/B) | Bespoke VFX | Skill File | `entryKind` |
|---:|---|---|---|---|---|---|---|---|
| 0 | `zack` | ZACK | SSR (`1×`) | Vanguard | 4 / 4 / 4 | `vfx_zack_*_4f` (Gothic Cross) | `src/engine/skills/zack.js` | `smoke_nova` (`default`) |
| 1 | `kronos` | KRONOS | SSR (`1×`) | Vanguard | 4 / 4 / 4 | `vfx_kronos_*_4f` (Frostfire Chain) | `src/engine/skills/kronos.js` | `time_stop_domain` |
| 2 | `kael` | KAEL | SSR (`1×`) | Vanguard | 4 / 4 / 4 | `vfx_kael_*_4f` (Shadow-Ink Bone) | `src/engine/skills/kael.js` | `bone_dragon_roar` |
| 3 | `tamamo` | TAMAMO | UR (`2.5×`) | Shrine | 4 / 4 / 4 | `vfx_tamamo_*_4f` (Kinetic Cyan) | `src/engine/skills/tamamo.js` | `nine_tail_barrage` |
| 4 | `yomi` | YOMI | UR (`2.5×`) | Shrine | 4 / 4 / 4 | `vfx_yomi_*_4f` (Frost-Moon Scythe) | `src/engine/skills/yomi.js` | `yomi_ink_eclipse` |
| 5 | `utsuro` | UTSURO | UR+ (`5×`) | Shrine | 4 / 4 / 4 | `vfx_utsuro_*_4f` (Astral Black-Gold) | `src/engine/skills/utsuro.js` | `utsuro_void_eclipse` |
| 6 | `seraphina` | SERAPH | LR (`7.5×`) | Pantheon | 4 / 4 / 4 | `vfx_seraph_*_4f` (Violet Crystal) | `src/engine/skills/seraphina.js` | `seraph_judgment` |
| 7 | `astralis` | ASTRALIS | LR+ (`10×`) | Pantheon | 4 / 4 / 4 | `vfx_astralis_*_4f` (Golden Orbital) | `src/engine/skills/astralis.js` | `astralis_collapse` |
| 8 | `omega_zero` | OMEGA-ZERO | GOD (`15×`) | Pantheon | 4 / 4 / 4 | `vfx_omega_*_4f` (Void Singularity) | `src/engine/skills/omegaZero.js` | `omega_genesis` |
| 9 | `ignis` | IGNIS | LR (`7.5×`) | Vanguard | 4 / 4 / 4 | `vfx_ignis_*_4f` (Crimson Pyro) | `src/engine/skills/ignis.js` | `ignis_nova` |
| 10 | `wuji` | WUJI | GOD (`15×`) | Shrine | 4 / 4 / 4 | `vfx_wuji_*_4f` (Yin-Yang Dual-Sword) | `src/engine/skills/wuji.js` | `wuji_sovereign` |
| 11 | `raijin` | RAIJIN | GOD (`15×`) | Vanguard | 4 / 4 / 4 | `vfx_raijin_*_4f` (Void-Thunder Fist) | `src/engine/skills/raijin.js` | `raijin_cataclysm` |
| 12 | `lyra` | LYRA | LR+ (`10×`) | Pantheon | 4 / 4 / 4 | `vfx_lyra_*_4f` (Starlight Archer) | `src/engine/skills/lyra.js` | `lyra_nova_barrage` |
| 13 | `scarlet` | SCARLET | LR+ (`10×`) | Shrine | 4 / 4 / 4 | `vfx_scarlet_*_4f` (Blood-Rose Crystal) | `src/engine/skills/scarlet.js` | `scarlet_crimson_bloom` |
| 14 | `shura` | SHURA | LR (`7.5×`) | Shrine | 4 / 4 / 4 | `vfx_shura_*_4f` (Cursed-Flame Blade) | `src/engine/skills/shura.js` | `shura_unsealed_inferno` |
| 15 | `vesper` | VESPER | UR+ (`5×`) | Pantheon | 4 / 4 / 4 | `vfx_vesper_*_4f` (Crowned Mask Scythe) | `src/engine/skills/vesper.js` | `vesper_crown_singularity` |
| 16 | `kross` | KROSS | UR (`2.5×`) | Vanguard | 4 / 4 / 4 | `vfx_kross_*_4f` (Crimson Deadeye) | `src/engine/skills/kross.js` | `kross_killzone` |
| 17 | `arsene` | ARSENE | UR+ (`5×`) | Pantheon | 4 / 4 / 4 | `vfx_arsene_*_4f` (Arcane Detective) | `src/engine/skills/arsene.js` | `arsene_grand_deduction` |
| 18 | `fenris` | FENRIS | **XMAS (`20×`)** | Vanguard | 4 / 4 / 4 | `vfx_fenris_*_4f` (Aurora Chain-Blade) | `src/engine/skills/fenris.js` | `fenris_aurora_cataclysm` |
| 19 | `noel` | NOEL | **XMAS (`20×`)** | Shrine | 4 / 4 / 4 | `vfx_noel_*_4f` (Void-Frost Singularity) | `src/engine/skills/noel.js` | `noel_zero_singularity` |
| 20 | `claire` | CLAIRE | **XMAS (`20×`)** | Pantheon | 4 / 4 / 4 | `vfx_claire_*_4f` (Crimson Seraph Paladin) | `src/engine/skills/claire.js` | `claire_seraph_eclipse` |
| 21 | `belle` | BELLE | **XMAS (`20×`)** | Shrine | 4 / 4 / 4 | `vfx_belle_*_4f` (Chained Shadow Doll) | `src/engine/skills/belle.js` | `belle_shadow_shackles` |

---

## 4. Runtime Flow Summary

1. **Startup (`src/main.js`):** `loadGameState()` (auto browser `localStorage`) -> `resize()` -> spawn 18 swarm mobs -> `rebuildSkillBar()` / `rebuildSquadStrip()` -> `initControls()` / `initEvent7d()` -> `applyLanguageToDom()` -> `switchHeroTo(activeHeroIdx, false)` -> `SupabaseOnline.init()` (auto guest/stored session + `rpc_bootstrap_player` one-time save migration & server wallet lock) -> `requestAnimationFrame(loop)`.
2. **Per-Frame Loop (`src/main.js`):** Runs at pure normal `1×` speed (`dt = rawDt`). If `unlockPopupActive` or battle transition is active, simulation pauses; else if `hitstopTimer > 0`, hitstop ticks down; else `update(dt)` (`src/engine/updateLoop.js`) -> `render()` (`src/engine/renderer.js`) -> `syncHudThrottled(now)` (`src/ui/hud.js`).
3. **Server-Authoritative Online Economy (`src/core/supabaseOnline.js` + `supabase/migrations/`):**
   - **Combat & Rewards:** Kills batch via `queueCombatDelta()` -> `rpc_claim_combat_batch` (`800ms` min cadence). Missions, Daily Chest, Roadmap Milestones, Achievements, Dungeons/Sweeps, Xmas Tower, World Boss, Promo Trials, Relics, AFK, and 7D Login route through `claimRewardVerified()` -> `rpc_claim_reward` (with automatic local `dateKey` & per-mode cooldowns).
   - **Spends:** Growth upgrades (including async-gated hold-to-upgrade), Hero LvUp, Gear/Hero/XMAS Summons, Supply packs, and Core Trait rerolls serialize through `spendVerified()` FIFO queue -> `rpc_spend_currency` (unbounded `numeric` gold).
   - **Auto-Sync & Anti-Tamper:** Non-currency progress auto-syncs via `rpc_sync_save` (5s dirty-checked throttle + `pagehide`/`visibilitychange`), while `enforceWalletIntegrity()` (1.5s timer) snaps back tampered client currency values to server truth.
4. **Campaign, 3-Phase Xmas Infinite Tower & World Boss Flow:**
   - **Campaign:** Hero sprints (`225 px/s`, `6 FPS` sprite cadence) -> engagement gate (`≤ 215px`, `0.36s` GCD) triggers bespoke `8 FPS` VFX `castSkill()` / `triggerTagBurst()` -> `killEnemy()` fills `stageMobHpPool` toward `killsTarget` -> `spawnBossOverlord()` -> Boss clear advances `subStage`/`chapter`, triggers `showChapterBanner()` + 1.45s `startBiomeCrossfade()`, and auto-saves.
   - **Christmas Infinite Tower (`XMAS TOWER ∞`):** Enters 3-layer frost arena (Krampus Frost Sovereign + 2× `-30%` scaled Frost Hands confined to L/R halves):
     1. **Phase 1 (Horde):** Clear Frost Goblins & Snowman Wraiths (Krampus Hands stay invulnerable with HP bars hidden; mobs drop `X-Mas Cookies`).
     2. **Phase 2 (Mini-Boss):** Nutcracker Warlord sky-drops (Krampus Hands remain invulnerable & hidden-HP).
     3. **Phase 3 (Krampus Hands Exposed):** Defeating the Mini-Boss exposes both hands (HP bars appear, no hand regeneration). Shattering both hands clears the floor & auto-ascends to `Floor + 1` (`CH F-10` CP scaling).
     - **Defeat / Timeout:** Resets `climbFloor` & `selectedFloor` back to **Floor 1** (`bestFloor` preserved). Exiting scrubs `_enemyPool` & stale boss telegraph/leap state before restoring Campaign Arena.
   - **World Boss (`WORLD BOSS · AZATHOR`):** Triggered from `#btn-event-wb` (below `#btn-event-xmas`) or Dungeon Tab 5. 60s DPS trial inside the 3-layer Abyssal Eclipse arena against immortal Azathor Core & infinite-HP (`1e18`) Abyssal Gauntlets. Escalates through 3 Rage Phases (P1 60–40s `1.0×`, P2 40–20s Enraged `1.15×`, P3 20–0s Cataclysm `1.35×` + faster hand slams). Total damage climbs 9 Gear-aligned tiers (`COMMON: 1B` → `GOD: 1AC`), awarding 3 daily trial loot runs + unlimited Free Practice + one-time tier milestone claims.
   - **Banners & Profile:** Spend Diamonds on Hero Banner (**`5,000` GOD pity**) and X-Mas Cookies on the 4-hero `XMAS 2026` Limited Banner (**`10,000` XMAS pity**). Tap top-left HUD hero portrait (`#hud-avatar-btn`) anytime for the Hunter License Profile modal (`profileModal.js`).
