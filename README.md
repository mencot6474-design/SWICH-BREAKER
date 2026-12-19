# SWITCHBREAKER

Modularized project structure refactored from the single-file prototype (`switching_heroes_16_bit_2_5d_swarm_arena_zack.html`) with 100% behavior preservation and zero build-step requirements.

## Project Structure

```text
SWITCHBREAKER/
├── index.html                  # Clean semantic HTML shell (zero embedded Base64)
├── assets/                     # 590 extracted binary image assets (.png / .webp)
├── styles/
│   ├── assets.css              # CSS --u-* asset custom properties
│   ├── base.css                # Design tokens, resets, HUD, loading, 7-day event
│   ├── modals-core.css         # Hero Shrine, Shop, Growth, Gear, Mission, Unlock, Telemetry
│   ├── uikit-polish.css        # Neo-pixel UI kit v2/v3 refinements & nav dock
│   ├── gear-cards.css          # Canonical Gear Relic Card system
│   ├── animations-responsive.css # Keyframes & responsive media queries
│   └── sanctum-screens.css     # Promotion Trial, Core Traits Sanctum, Relic Vault, 9-slice fixes
├── src/
│   ├── core/                   # Error boundary, debug flag, asset manifest/loader, Web Audio, i18n, Supabase online RPC
│   ├── data/                   # Progression curves, gear/world tiers, 22-hero roster & banner
│   ├── state/                  # Central game state, localStorage save/load & QA checkpoints
│   ├── systems/                # Promotion, Core Traits, Dungeons, Quests/AFK, Squad, Relics, Event 7D
│   ├── engine/                 # Arena canvas, VFX, combat, input, boss telegraphs, update & render loops
│   │   └── skills/             # Skill registry (index.js), templates.js (11 templates) + 22 per-hero skill kits
│   ├── ui/                     # HUD sync, controls, modal shell, summon reveal, unlock showcase, telemetry
│   │   └── modals/             # 12 dedicated per-tab modal renderers (incl. Cloud & Profile) + index router
│   └── main.js                 # Main RAF loop & deterministic startup bootstrap
├── supabase/
│   └── migrations/             # Online economy RLS & RPC SQL migrations
├── scripts/
│   ├── dev-server.mjs          # Zero-dependency local HTTP server (http://localhost:8080)
│   └── verify.mjs              # Static integrity, asset, CSS, and JS scope verification
├── AGENTS.md                   # Hero asset, VFX choreography & verification rules
└── MAP.md                      # Project architecture map
```

## Running Locally

Because the refactored project uses standard browser assets and ordered scripts with zero bundler dependencies, you can run it in either way:

- **Static HTTP server (recommended):**
  ```powershell
  node scripts/dev-server.mjs
  # or with npx / Python:
  npx serve .
  python -m http.server 8080
  ```
  Then open `http://localhost:8080` in your browser.
- **Direct file open:** Double-click `index.html` in Explorer.

## Verification

Run the automated integrity and syntax check:

```powershell
node scripts/verify.mjs
```

## Debug / QA Mode

QA tools (UR Milestone Checkpoints in the Save modal, `+1 DAY (TEST)` in the 7-Day Login Event, and the Assets Catalog button) are hidden by default. Enable them in either way:

- Append `?debug=1` to the URL (e.g. `http://localhost:8080/?debug=1`).
- Run `setDebugMode(true)` in the browser console (`setDebugMode(false)` to disable).
