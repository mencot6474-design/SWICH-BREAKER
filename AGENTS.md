---
description: SWITCHBREAKER hero asset slicing, sprite-faithful bespoke VFX choreography (8 FPS VFX / 6 FPS character), and arena AoE rules.
---

# SWITCHBREAKER Hero & Skill Authoring Rules

Follow these standards whenever adding a new hero, swapping an existing hero's sprites/VFX, or editing hero skill scripts so every character has **bespoke, sprite-faithful skill choreography**, smooth 8 FPS VFX & 6 FPS character cadence, uniform on-screen proportions, and bounded arena combat feel.

---

## 1. Character Sprite & Asset Pipeline (Zero Height-Pop & Zero Run-Jitter Standard)

When slicing a new hero pack (2 transparent RGBA source sheets: Character Sheet + Icons/VFX Sheet):

1. **Portrait (`<id>_portrait.webp`):**
   - Crop top-left portrait box to a head-aligned square and resize to `256×256` WebP (`quality=92`).
2. **Equalized 4-Frame Character Strips (`frameCounts: { idle: 4, run: 4, burst: 4 }`):**
   - Always measure **actual head/face-to-foot body height** per row (Idle, Run, Burst) before scaling — do **NOT** scale blindly by total bounding box if tall weapons/scythes/halos/crowns arch above the head or if rows were generated at different scales.
   - **Mandatory On-Screen Rendered Body-Height Targets (Arena Uniformity Standard):**
     - **Idle:** **`96–100px`** head-to-foot on screen (default `scaleCfg.idle = 0.59`; adjust within `0.56–0.65` only if the head sits outside `96–100px`, e.g. tall crown/weapon padding).
     - **Run:** **`91–97px`** (`92–98%` of Idle — never allow visible shrink below `88px` when transitioning from Idle to Run).
     - **Burst:** **`92–99px`** (`92–100%` of Idle — compensate `scaleCfg.burst` upward if wide/tall weapons or crouched stances shrink the body below `90px`).
     - Baseline `scaleCfg` template in `src/data/heroes.js`:
       ```js
       frameCounts: { idle: 4, run: 4, burst: 4 },
       scaleCfg: { idle: 0.59, run: 0.59, burst: 0.56, footPad: { idle: 6, run: 6, burst: 8 } }
       ```
     - Every hero MUST declare explicit `frameCounts` and `scaleCfg` (`idle`, `run`, `burst`, and `footPad: { idle, run, burst }`), enforced by `scripts/verify.mjs`.
   - **Mandatory Run-Strip Head-Lock Alignment (Zero Hop/Teleport Standard):**
     - Align all 4 Run frames horizontally by **head/crown centroid (`head_cx`)** — NEVER center blindly by total bounding box (flowing capes/scythes/tails shift the bounding box and cause violent horizontal teleporting).
     - Keep horizontal `head_cx` drift **`≤ 2.0px`** across all 4 Run frames and vertical head rhythm to a smooth **`~2px` alternating stride bob** (e.g. `F0: 27 -> F1: 25 -> F2: 27 -> F3: 25`), never a 2-up / 2-down lurch.
   - Strip canvas dimensions:
     - **Idle (`<id>_idle_4f.webp`):** `960×192` (`240×192`/frame), or `960×216` if weapon arches overhead. Target standing body height **`~162–168px`**.
     - **Run (`<id>_run_6f.webp` or `<id>_run_4f.webp`):** `960×192` (or `960×216`), 4 frames. Equalize running body height to **`~94–97%`** of Idle (`~154–164px`) so there is zero shrink/pop between Idle and Run.
     - **Burst (`<id>_burst_4f.webp`):** `1280×240` (`320×240`/frame). Scale all 4 frames by the **same** body scale factor (`target_body ≈ 164–177px` compensating for `burst: 0.56`) and pin every frame to the exact bottom baseline (`footPad = 8`).
   - **Locked Animation Frame Rates (`src/data/progression.js`):**
     - **Character Sprites:** Globally locked at **`SPRITE_ANIM_FPS = 6`** (`idle` uses `5.0 FPS` in `updateLoop.js`). Do **NOT** raise character sprite FPS above `6`.
     - **4-Frame VFX Strips:** Globally locked at **`VFX_ANIM_FPS = 8`** (`VFX_BASE_FPS = 6`). `spawnVfx()` (`src/engine/vfx.js`) automatically scales one-shot animated 4-frame VFX durations by `6/8` (`0.75×`) and caps max duration to `4 / VFX_ANIM_FPS = 0.50s` (`≥ 8 FPS`, `125ms`/frame) while compensating `vx`, `vy`, `rotSpeed`, and `fallDur` proportionally so projectile travel distances and meteor drops stay exact. Looping VFX (`orbitR > 0` / `boomerang`) advance frames at exact `VFX_ANIM_FPS` (`8 FPS`) in `drawVfxItem()` (`src/engine/renderer.js`). `fixedFrame` spawns, `kronosExec`, `keepDuration` spawns, and boss telegraph dodge windows preserve their exact durations.
   - If the hero also appears as a Rival Duel boss (e.g., Tamamo, Yomi), confirm `src/engine/renderer.js` uses `totalFrames = 4`.
   - **Mandatory Side-by-Side Lineup Audit:** Before finishing any new hero, render a side-by-side lineup contact sheet in scratch at exact arena `scaleCfg` next to reference heroes (`zack`, `kronos`, `kael`) across all 3 states (**Idle, Run, Burst**) with `96px` and `100px` ruler lines, plus an onion-skin Run overlay confirming zero horizontal head jitter.
3. **5 Skill Icons (`128×128` WebP):**
   - Slice Row 0 (5 square icons) cleanly (`128×128` each) and map each icon 1:1 to the matching skill slot visual.
4. **4 Bespoke VFX Strips (`1024×256` WebP, 4 frames of `256×256`):**
   - Use **uniform per-row scaling** (`236 / max_dim` across all 4 frames) so the effect grows cleanly (`F0 wind-up -> F2 climax -> F3 disperse`). If a dispersing ring frame splits into two horizontal islands, slice the row into 4 equal width quarters (`w // 4`) instead of gap-splitting.
   - **Never overwrite shared system/boss VFX** (`vfx_smoke_4f`, `vfx_overdrive_4f`, `vfx_thunder_4f`, `vfx_meteor_4f`); add dedicated `vfx_<hero>_*_4f.webp` keys in `src/core/assetManifest.js`, `src/core/assetLoader.js`, and `src/engine/renderer.js`.
   - **Anchor & Layer Classification (`src/engine/vfx.js`):**
     - **Bottom-anchored upward ground eruptions / pillars** (`dy = 256 - 8 - nh`): add kind to `PILLAR_VFX_KINDS`, spawn with `{ anchor: 'bottom', popIn: true }` at `y + 14..20`.
     - **Bottom-anchored sky-beams / sky-portals / floating crowns / lenses / orbital lasers** (any pillar whose upper artwork hovers in the sky or drops straight down into a floor seal): add kind to `PILLAR_VFX_KINDS`, spawn with `{ anchor: 'bottom' }` and **OMIT `popIn: true`** so the floating top element never bounces vertically.
     - **Floor rings / wards / auras** (center-anchored): add kind to `FLOOR_VFX_KINDS`, spawn with `{ grounded: true, squishY: 0.48 }`.
     - **Moving slashes / projectiles / portal blasts** (center-anchored): add kind to `AERIAL_SHADOW_KINDS`; match `vx`, `drag`, `trailCount`, and `fixedFrame` strictly to the actual sprite art (see Section 2B).
     - **Center-screen star/nova/orb detonations** (center-anchored): do **NOT** put in `PILLAR_VFX_KINDS`; spawn at `(tgt.x, tgt.y - 18..24)` (omit `popIn` on hovering-crown/lens/moon novas).
   - **Preserve dark/ink silhouettes:** Omit `additive: true` on bespoke VFX that have dark cores, black outlines, or monochrome ink contrast so they stay sharp instead of washing out.

---

## 2. Bespoke Sprite-Faithful Skill Choreography & Arena AoE Standard

Every hero kit (`src/engine/skills/<hero>.js`) MUST be authored for **that hero's unique weapon fantasy and actual 4-frame artwork** — do **NOT** copy-paste one shared Kael S1–S5 template across heroes.

### A. Mandatory Targeting, Bounds & Safety Invariants
1. **No Spawn-Edge Sniping:** Never target or spawn VFX on enemies outside the playable floor. Always use:
   - `findNearestEnemy(zack.x, zack.y, 265) || findNearestEnemy()` for directional aim.
   - `findDensestTarget(205)` for cluster-targeted bursts.
   - `getEnemiesInRange(maxRange)` (`235–275` for S2/S3, `280–290` for Ult/Tag-In) for multi-target strikes.
   - **Mandatory Pull/Root Guard:** Before mutating `e.vx` / `e.vy` directly on any pull, vortex, or root, ALWAYS guard with:
     ```js
     !e.isBoss && !e.isTitanCore && !e.isTitanHand && isEnemyInCombatZone(e)
     ```
2. **Always Clamp World VFX Inside Arena Floor:** Wrap computed world coordinates in `clampVfxPos(x, y, padX, padTop, padBot, minHeroDist)` (`src/engine/vfx.js`) so pillars and blasts never clip into the sky/borders. Pass `allowOnHero: true` when launching fast projectiles cleanly from hero muzzle/hand standoff (`40–54px`), or for enemy/boss telegraphs.
3. **Visuals Must Match Bounded AoE (`SKILL_MAX_AOE_REACH = 295`):**
   - `dealDamage()` (`src/engine/combat.js`) rejects hits on enemies outside `isEnemyInCombatZone(e)` or farther than `295px` from `zack` (`430px` for Titan Core/Hand).
   - Keep every skill's VFX reach and damage radius within `290px` of `zack` so players never see VFX erupt on invulnerable far-edge mobs.
4. **Non-Overwriting Buffs & Snappy Cast Lock:**
   - Always use `Math.max(...)` when applying `zack.shieldHp`, `zack.shieldTimer`, `zack.lifestealTimer`, and `state.overdriveTimer` so skills/Tag-Ins never downgrade an active stronger shield or longer buff.
   - Keep normal skill `zack.burstTimer` short (`0.42–0.64s`) and Tag-In/Ult at `0.86–0.96s` so `updateLoop.js` breaks into sprint-chase immediately when nearby mobs clear.

### B. Non-Negotiable Sprite-Faithful Choreography & Spawning Rules

1. **Zero Procedural Vector Lines or Rings in Hero Skills:**
   - **NEVER** call `spawnRelicBeam(...)` or `spawnRelicRing(...)` inside hero skill files (`src/engine/skills/*.js`). Rely 100% on hand-drawn 4-frame sprite VFX plus subtle `spawnRelicSparks(...)` / `spawnRelicHeroGhost(...)` accents.
2. **Inspect Every VFX Sprite Sheet Before Writing Code:**
   Match motion physics strictly to what the 4 frames actually depict:

   | Sprite Visual Archetype | Required Physics & Spawning Rules | Examples |
   |---|---|---|
   | **Pure Flying Projectiles / Arrows / Waves / Crescents** *(no portal ring or ground seal inside the sprite)* | High speed + near-zero drag (**`vx: 620–860`**, **`drag: 0.985–1.0`**, `allowOnHero: true`, spawn `40–52px` from hero, `trailCount: 0`) so projectiles visibly streak `240–340px` across enemies instead of braking dead ("nempel"). **NEVER** boomerang or flip directional slashes back toward the hero. | `lyraSlash`, `fenrisSlash`, `shuraSlash`, `zackSlash`, `kaelCleave` |
   | **Multi-Role Gun/Tracer Strips** *(e.g. F0 muzzle flash, F1 flying bullets, F2 impact hit-marker)* | Split via **`fixedFrame`** so each frame plays in its true physical role: `fixedFrame: 1` zero-drag flying bullet streak (`vx: 760–900, drag: 1`) from gun barrel height, plus stationary `fixedFrame: 2` hit-marker (`vx: 0`) snapping directly onto struck enemies. | `krossSlash` |
   | **Anchored Portal Shooters & Dimensional Rift Cracks** *(sprite contains a magic portal ring or space crack)* | Keep anchored with tiny recoil (**`vx: 40–95`**, **`drag: 0.82–0.86`**, **`trailCount: 0`**). NEVER slide a portal ring `300px` across the screen; place portals in front of hero or flanking `tgt` aiming inward, and rip dimensional cracks directly on target. | `utsuroSlash`, `arseneSlash`, `vesperSlash` |
   | **Sky-Beams, Floating Crowns, Magnifying Lenses, Sky-Halo Drops, Orbital Lasers** *(tall overhead element + floor seal)* | Spawn with `{ anchor: 'bottom' }` and **NO `popIn: true`**. Never apply `fallFromX/Y` sky-drop to sprites that contain a floor seal (only sky-drop pure aerial meteors/projectiles like `ignisNova`). | `vesperPillar`, `arsenePillar`, `yomiVortex`, `krossPillar`, `lyraPillar`, `seraphBeam` |
   | **Upward Ground Eruptions / Spires / Tornadoes** | Spawn with `{ anchor: 'bottom', popIn: true }` at `y + 16..20`. | `utsuroThunder`, `tamamoTorii`, `kaelSpikes`, `zackPillar`, `kronosChains` |
   | **Spinning Circular Wheels / Blades** | Use `rotSpeed` with `trailCount: 0` so circular silhouettes stay sharp instead of smearing. | `yomiSlash`, `scarletSlash` |

3. **Anti-Overlap Spacing (`pickSpacedTargets` / `minSep: 105–118px`):**
   - Never blindly spawn 4–6 giant pillars/crowns/lenses on raw `getEnemiesInRange(...)` — clumped mobs cause identical pillars to stack on the same pixel into visual soup.
   - Filter multi-point spawns with a **`minSep` of `105–118px`** (falling back to clean geometric formations like triangles/flanks/diamonds when mobs are clumped).
   - On S5 / Tag-In Ultimates, push outer secondary pillars **`≥ 112–118px` away from the center Nova `tgt`** so the centerpiece silhouette stays 100% readable.
4. **Crisp Scales & Zero Visual Clutter:**
   - Keep normal VFX scales in **`1.00–1.48`**, S3/S4 centerpieces in **`1.52–1.68`**, and S5/Tag-In climaxes in **`1.66–1.76`** (avoid `> 1.9` over-scaling that blurs linework).
   - Do **NOT** use orbiting-ball mini-nova spam on S4/Wards, and avoid `trailCount: 2` on intricate/outlined sprites (prefer `trailCount: 0` for clean anime clarity).
   - Never double-flash `fixedFrame: 0` immediately followed by the exact same sprite starting again from `F0` unless the first spawn is a distinct hover/charge phase (`≥ 0.22s`) transitioning into a hitstop explosion.
5. **Per-Hero Distinct Kit Identity:**
   - Differentiate heroes across S1–S5 using distinct rhythms (e.g. rapid multi-round bursts, anchored cross-fire portals, X-rip dimensional cuts, sky-halo/orbital locks, 2-phase hover-charge -> hitstop shatter, twin-lane pincers, Gun-Kata radial sweeps, Time Stop delayed execution) rather than repeating Kael's 4-step straight line on every character.

---

## 3. Permanent Signature Floor Circle Standard (Mandatory Per Hero)

Every playable hero MUST permanently stand on a rotating 2.5D signature magic circle derived from their own Ring/Aura VFX sheet — rendered automatically in **both** the live battle arena (`drawZack()` in `src/engine/renderer.js`) and the Hero Shrine stage preview (`startHeroStagePreview()` in `src/ui/modalShell.js`).

1. **Mandatory Registration (Choose Either):**
   - Register an entry in `HERO_FLOOR_CIRCLE_CFG` (`src/engine/renderer.js`):
     ```js
     <hero_id>: { imgKey: 'vfx<Hero>Aura4f', frame: 2, size: 126, rotSpeed: 0.0012, alpha: 0.84 }
     ```
   - **OR** declare `floorCircle: { imgKey: 'vfx<Hero>Aura4f', frame: 2, size: 126, rotSpeed: 0.0012, alpha: 0.84 }` directly on the hero definition in `src/data/heroes.js`.
2. **Eager Preload Required:**
   - The circle's `imgKey` MUST be present in `ASSET_PATHS` (`src/core/assetLoader.js`) so the circle appears immediately on frame 1 with zero pop-in.
3. **Visual & Calibration Rules:**
   - **Frame Selection & Geometric Center:** Visually inspect all 4 frames of the hero's Ring/Aura strip and pick the cleanest complete symmetrical ring (almost always `frame: 2`, never a dispersing/shattering frame). Confirm the ring artwork itself is centered inside its frame (`cx ≈ 0.50`, `cy ≈ 0.50` within `±0.015`).
   - **Exact Boot-Centroid Centering:** Both the battle arena (`drawZack()` via `_getHeroSpriteFootAnchor()` in `src/engine/renderer.js`) and Hero Modal (`startHeroStagePreview()` via `_getHdHeroSheet()` in `src/ui/modalShell.js`) pin the hero's actual boot midpoint onto the exact ring center across `idle`, `run`, `burst`, and left/right facing flips. Keep `followZack` ground rings centered at `zack.y + 2`.
   - **Uniform Proportions:** Keep `size` between **`124–132px`** (screen diameter before 2.5D perspective `squishY: 0.46`), `alpha: 0.80–0.86`, and smooth `rotSpeed: ±0.0011..0.0014`.
   - **Automatic Shield Empowerment:** Do **NOT** write custom per-hero shield ring render branches in `drawZack()`. `drawHeroSignatureCircle()` automatically scales the permanent circle to `1.16×`, spins `2.4×` faster, raises alpha to `0.96`, and layers a counter-rotating inner `frame: 1` ring whenever `zack.shieldHp > 0`.
4. **Automated Gate:** `scripts/verify.mjs` enforces that every hero in `HERO_ROSTER` has a registered & preloaded permanent floor circle and valid calibrated `scaleCfg` / `frameCounts`, and fails the build if missing.

---

## 4. Sky-Drop Entries & Clean Boss Combat VFX Standard

1. **Hero Switch Sky-Drop (`switchHeroTo()` -> `executeHeroTagInImpact()`):**
   - Active hero switches cancel stale `delayedActions` from the outgoing hero, plunge from above the viewport (`0.28s`), lock movement/skills while airborne, and fire the incoming hero's Tag-In entry burst + Relic Resonance on ground impact.
2. **Boss Sky-Drop & Clean Red-Zone Telegraphs:**
   - All grounded boss spawners (`spawnBossOverlord`, `spawnPromoBoss`, `startTamamoRivalDuel`, `startYomiRivalDuel`) MUST initialize via `initBossSkyDrop()` (`0.42s` plunge; untargetable while `dropTimer > 0`).
   - Never spawn flattened `smoke` or `overdrive` floor clouds on boss spawn, attack, or death.
   - Boss telegraph attacks (`src/engine/bossTelegraph.js`) MUST spawn a **single** clean red zone (`vfx_boss_telegraph_4f`) per attack with no overlapping dual-zone or mixed explosion VFX.

---

## 5. Mandatory Verification Gate

Before finishing any hero, sprite, VFX, or skill change:
1. Run `node scripts/verify.mjs` and confirm `ALL VERIFICATION CHECKS PASSED`.
2. Ensure zero Base64 data URIs, zero missing `window.__A` manifest keys, balanced CSS braces, clean global-scope JS compilation across all scripts, zero `spawnRelicBeam`/`spawnRelicRing` in hero skills, and 100% registered hero skills, Tag-In handlers, permanent floor circles, and calibrated `scaleCfg`/`frameCounts`.
