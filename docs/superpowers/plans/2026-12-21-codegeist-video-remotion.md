# Axentra Codegeist 2026 Remotion Video Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an isolated Remotion Studio workspace (`video_axentra/`) implementing all 7 modular 30-second Cinematic Product Demo batches (`Batch01HookMap`–`Batch07ScaleOutro`) and the stitched `MasterCodegeistFilm` (`3:27.6`), complete with MapLibre+Turf network plates, 6-asset UI SFX palette, real clip drop-in slots, and automated verification.

**Architecture:** Standalone Remotion `4.0.526` + React `19.2.3` + Zod `4.5.4` project initialized via `.agents/skills/project-motion-video/scripts/init-studio.mjs` into `d:\Project\axentra\video_axentra\`, completely isolated from `frontend_axentra`, `backend_axentra`, and `forge_axentra`. Shared theme, motion, camera, and audio primitives drive 7 independent `900`-frame compositions stitched via `<TransitionSeries>` with `12f` overlaps (`6,228` total frames).

**Tech Stack:** Remotion `4.0.526` (`remotion`, `@remotion/cli`, `@remotion/bundler`, `@remotion/renderer`, `@remotion/transitions`, `@remotion/google-fonts`), React `19.2.3`, TypeScript `5.9.3`, Zod `4.5.4`, `maplibre-gl`, `@turf/turf`, Node `>=22` (`node --test`).

**Spec:** [2026-12-21-codegeist-video-storyboard-design.md](file:///d:/Project/axentra/docs/superpowers/specs/2026-12-21-codegeist-video-storyboard-design.md)

## Global Constraints

- Canvas: `1920 × 1080` (16:9), `30 fps`, 7 batches × `900` frames (`30.0s`), 6 × `12f` `<TransitionSeries>` overlaps = **`6,228` frames (`3:27.6`)**.
- Workspace isolation: everything lives in `d:\Project\axentra\video_axentra\`; never modify `frontend_axentra`, `backend_axentra`, or `forge_axentra` source files, manifests, or lockfiles.
- Dependency pins: keep every Remotion package aligned at `4.0.526`; do **not** install `@types/maplibre-gl` (MapLibre ships its own types).
- Brand tokens: Navy `#101C36`, Card `#162544`, Elevated `#1B2B4B`, Border `#283C63`, Royal `#315CEB`, Teal `#37C9D0`, Light `#FFFFFF` / `#F8FAFC` / `#EAEFF7` / `#5B6784`, Blocked `#F43F5E`.
- Fonts: `Manrope` (`500/600/700/800`) and `JetBrains Mono` (`500`) loaded via `@remotion/google-fonts`.
- Dark-stage logo: `video_axentra/public/brand/Axentra-dark.svg` derived from `frontend_axentra/public/Axentra.svg` (`.fil1 { fill: #051B3E }` → `#FFFFFF`, keeping `.fil2 { fill: #06BBD6 }`).
- Camera envelope: `perspective: 1600px`, max `rotateY: ±8deg` / `rotateX: ±4deg` strictly during entry/exit, mandatory **`0deg` flat reading lock** during UI/text holds, `1.50×` hard zoom cap, `96px` horizontal / `64px` top / `120px` bottom safe areas.
- Audio buses: Bus 3 (6-asset `.wav` SFX palette) active in every batch from Day 1; Bus 1 (VO, `-16 LUFS`) & Bus 2 (music, ducked `-22 to -24 dB`, lifting to `-16 dB` on intro/outro) deferred to `MasterCodegeistFilm`; Bus 4 (raw clip audio) permanently `volume={0}` / `muted`. Max 2 simultaneous SFX cues; master fade-in `10f`, fade-out `30f`.
- MapLibre rules: free dark vector style URL with visible attribution, `interactive: false`, `fadeDuration: 0`, `canvasContextAttributes: { preserveDrawingBuffer: true }`, `delayRender()` / `continueRender()`, `jumpTo()` before `idle`, **no** `mapInstance.remove()` cleanup, rendered with `--gl=angle`.
- Truthfulness: grounded strictly in `demo.service.js` (8 English articles, 4 personas incl. `PT Gamma`), `en.json` (`Guide unavailable`, `Need human support? Open a request`, `Submit request`), `verifyFit.js` (`401 Unauthorized`), `audienceFilter.service.js`, and `manifest.yml` (no Rovo/MCP/embedding claims).
- Versioned exports only: `scripts/render.mjs` refuses to overwrite existing `.mp4` or `.mp4.json` sidecars.

## Review Focus

1. **Missing `.mp4` clip in `public/clips/` during batch previews** — `BrowserFrame3D` must render an annotated `ClipSlot` stand-in instead of crashing; final master export preflight (`--require-clips`) must report missing clip files loudly (pinned in Task 2 & Task 8).
2. **MapLibre tile load stall or blank/shimmering WebGL frame** — `MapLibreNetworkPlate` uses a static plate + error fallback path around `delayRender()` + `--gl=angle` + pixel-inspected stills (pinned in Task 3 & Task 7).
3. **`LeakMatrixGrid` truth drift from `demo.service.js` / `audienceFilter.service.js`** — unit test must verify all `32` persona × article cells, including `Internal notes` and `New draft` blocked for all 4 personas and `Rina` seeing `alfa+beta` union (pinned in Task 6).
4. **`SpotlightZoomRig` exceeding `1.50×` zoom cap or retaining non-zero tilt during reading holds** — pure helper clamps scale to `[1.0, 1.5]` and forces `rotateX = 0, rotateY = 0` inside reading windows (pinned in Task 2).
5. **SFX cue stacking (`> 2` simultaneous cues) or raw clip audio leaking onto the mix** — cue scheduler validation test rejects any frame with `> 2` concurrent SFX cues, and `BrowserFrame3D` enforces `muted` + `volume={0}` on `<OffthreadVideo>` (pinned in Task 2).

## File Structure Map

```text
video_axentra/
├── package.json                       # Pinned Remotion 4.0.526, maplibre-gl, @turf/turf
├── tsconfig.json
├── asset-sources.md                   # Procedural SFX + dark logo + MapLibre attribution record
├── verification.md                    # Still/MP4/ffprobe/loudnorm/Studio persistence log
├── README.md                          # Exact edit, clip-drop, preview, and render commands
├── scripts/
│   ├── generate-sfx.mjs               # Deterministic PCM WAV synthesizer for the 6 UI SFX files
│   ├── render.mjs                     # Safe versioned renderer (--composition, --gl, --require-clips)
│   └── render-stills.mjs              # Batch frame-capture helper for visual QA
├── public/
│   ├── brand/Axentra-dark.svg         # White-ink + #06BBD6 cyan dark-stage logo copy
│   ├── clips/                         # Drop-in folder for the 10 viewport-only .mp4 clips
│   ├── sfx/                           # ui-tap, chip-tick, glass-whoosh, sync-chime, shield-block, resolve-chord (.wav)
│   └── audio/                         # Reserved for optional voiceover.wav + music.mp3
├── src/
│   ├── index.ts                       # Remotion entry point
│   ├── Root.tsx                       # Registers 7 batch comps + MasterCodegeistFilm with inline defaultProps
│   ├── schema.ts                      # Shared Zod props schema (clips, audio buses, brandColors, flags)
│   ├── MasterFilm.tsx                 # <TransitionSeries> (6×12f = 6,228f) + Bus 1/2 ducking envelope
│   ├── data/
│   │   ├── demoTruth.ts               # Ground-truth 4 personas × 8 demo.service.js articles & visibility matrix
│   │   └── geoRoutes.ts               # Illustrative SEA GeoJSON coords + Turf great-circle helpers
│   ├── theme/
│   │   ├── tokens.ts                  # Exact colors, audience pills, safe areas
│   │   ├── motion.ts                  # MOTION presets, clampZoom, computeTilt, reading-lock helpers
│   │   └── typography.ts              # Manrope + JetBrains Mono loaders & 6-tier type styles
│   ├── components/
│   │   ├── CinemaStage.tsx            # Navy radial stage, parallax grid, rim light, grain
│   │   ├── BrowserFrame3D.tsx         # 2.5D/3D frame, simulated URL pill, muted OffthreadVideo or ClipSlot
│   │   ├── SpotlightZoomRig.tsx       # Clamped zoom/pan rig (≤1.50×) + focus ring & outer dim
│   │   ├── ClipSlot.tsx               # Annotated stand-in showing filename, state, and capture instructions
│   │   ├── KineticHeadline.tsx        # Masked vertical headline reveal (14–18f, 4f stagger)
│   │   ├── CaptionPill.tsx            # Bottom safe-lane pill (EN translation & optional captions)
│   │   ├── AudienceChip.tsx           # aud-all, aud-org-*, aud-internal, Unlabeled pills
│   │   ├── AudioCueTrack.tsx          # Frame-accurate Bus 3 SFX renderer + <=2 simultaneous validator
│   │   ├── MapLibreNetworkPlate.tsx   # Static MapLibre GL JS + Turf GeoJSON arcs/markers
│   │   ├── ShieldGate.tsx             # Hero PostgreSQL default-deny gate + packet physics
│   │   └── LeakMatrixGrid.tsx         # Animated 4×8 persona×article verification grid
│   └── batches/
│       ├── Batch01HookMap.tsx
│       ├── Batch02AdminSync.tsx
│       ├── Batch03SplitProof.tsx
│       ├── Batch04BilingualAI.tsx
│       ├── Batch05EscalationPreview.tsx
│       ├── Batch06Architecture.tsx
│       └── Batch07ScaleOutro.tsx
└── tests/
    ├── foundation.test.mjs            # Schema, MOTION, SFX palette & duration math
    ├── primitives.test.mjs            # Zoom clamp, 0° lock, ClipSlot fallback, SFX concurrency, muted video
    ├── geoRoutes.test.mjs             # Turf great-circle validity & non-empty slice at progress 0
    ├── demoTruth.test.mjs             # 32-cell visibility matrix matching demo.service.js / audienceFilter.service.js
    └── masterTiming.test.mjs          # 6,228f total duration & music ducking envelope curves
```

---

### Task 1: Workspace Scaffold, Pinned Dependencies, Assets & Theme Core

**Files:**
- Create: `video_axentra/` via `node d:\Project\axentra\.agents\skills\project-motion-video\scripts\init-studio.mjs d:\Project\axentra\video_axentra`
- Create: `video_axentra/public/brand/Axentra-dark.svg`
- Create: `video_axentra/scripts/generate-sfx.mjs` (outputs 6 `.wav` files to `video_axentra/public/sfx/`)
- Create: `video_axentra/asset-sources.md`
- Modify: `video_axentra/scripts/render.mjs`
- Create: `video_axentra/scripts/render-stills.mjs`
- Create: `video_axentra/src/schema.ts`, `video_axentra/src/theme/tokens.ts`, `video_axentra/src/theme/motion.ts`, `video_axentra/src/theme/typography.ts`
- Test: `video_axentra/tests/foundation.test.mjs`

**Interfaces:**
- Produces:
  - `VideoPropsSchema` & `DEFAULT_VIDEO_PROPS` (`src/schema.ts`): `{ clips, sfxVolume: 0.7, voSrc: '', voVolume: 1.0, musicSrc: '', musicVolume: 0.28, musicDuckVolume: 0.16, masterFadeInFrames: 10, masterFadeOutFrames: 30, showCaptions: false, portalUrl: 'axentra.a3flow.studio', brandColors: { navy, royal, teal } }`.
  - `TOKENS` & `AUDIENCE_STYLES` & `SAFE_AREA` (`src/theme/tokens.ts`).
  - `MOTION` (`cinematicReveal`, `uiTactile`, `dataFlow`, `cameraGlide`, `transition`), `BATCH_FRAMES = 900`, `TRANSITION_FRAMES = 12`, `MASTER_FRAMES = 6228`, `SFX_PALETTE` (`src/theme/motion.ts`).
  - `TYPE` (`heroDisplay`, `sceneHeadline`, `beatSubhead`, `uiCalloutPill`, `monoTechnical`, `captionPill`) & font family exports (`src/theme/typography.ts`).

- [ ] **Step 1: Scaffold `video_axentra/` and install pinned dependencies**
  - Run `node d:\Project\axentra\.agents\skills\project-motion-video\scripts\init-studio.mjs d:\Project\axentra\video_axentra`.
  - Inside `video_axentra/`, run `npm ci` (starter baseline), then install `@remotion/transitions@4.0.526 @remotion/google-fonts@4.0.526 maplibre-gl @turf/turf` (keeping all Remotion packages at `4.0.526`; do **not** install `@types/maplibre-gl`). Use `BypassSandbox: true` only if registry access is blocked in the sandbox.
  - Add `"test": "node --experimental-strip-types --test tests/*.test.mjs"` to `video_axentra/package.json` scripts.

- [ ] **Step 2: Generate `Axentra-dark.svg`, procedural 6-asset SFX palette, and `asset-sources.md`**
  - Copy `frontend_axentra/public/Axentra.svg` to `video_axentra/public/brand/Axentra-dark.svg` and replace `.fil1 {fill:#051B3E}` with `.fil1 {fill:#FFFFFF}` (leave `.fil2 {fill:#06BBD6}` and original repo asset untouched).
  - Implement `scripts/generate-sfx.mjs` synthesizing clean, dry 48kHz 16-bit mono WAVs matching spec §4.5 lengths/levels (`ui-tap.wav` ~60ms / -14dB, `chip-tick.wav` ~45ms / -18dB, `glass-whoosh.wav` ~280ms / -20dB low-pass noise sweep, `sync-chime.wav` ~450ms / -14dB soft sine fifth, `shield-block.wav` ~180ms / -15dB damped low tone, `resolve-chord.wav` ~900ms / -16dB warm chord) and run `node scripts/generate-sfx.mjs`.
  - Record all generated SFX, dark logo derivation, and MapLibre attribution terms placeholder in `asset-sources.md`.

- [ ] **Step 3: Write failing test `video_axentra/tests/foundation.test.mjs`**
  - Assert `BATCH_FRAMES === 900`, `TRANSITION_FRAMES === 12`, `MASTER_FRAMES === 6228`.
  - Assert `VideoPropsSchema.parse(DEFAULT_VIDEO_PROPS)` succeeds with `sfxVolume === 0.7`, `musicVolume === 0.28`, `musicDuckVolume === 0.16`, `masterFadeInFrames === 10`, `masterFadeOutFrames === 30`, `showCaptions === false`, and all 10 clip keys present.
  - Assert all 6 files in `SFX_PALETTE` exist in `public/sfx/` and start with RIFF/WAVE header bytes.
  - Assert `Axentra-dark.svg` contains `#FFFFFF` and `#06BBD6` and does not contain `#051B3E`.

- [ ] **Step 4: Run test to verify it fails**
  - Run `npm test` in `video_axentra/`. Expected: FAIL (`src/schema.ts` / `src/theme/motion.ts` missing).

- [ ] **Step 5: Implement `src/schema.ts`, `src/theme/tokens.ts`, `src/theme/motion.ts`, `src/theme/typography.ts`, `scripts/render.mjs`, and `scripts/render-stills.mjs`**
  - Extend `scripts/render.mjs` to accept `--composition <id>` (default `MasterCodegeistFilm`), `--gl <angle|swiftshader|swangle>` (optional, passed to `openBrowser`/`renderMedia`), and `--require-clips` (verifies every clip path referenced by that composition exists in `public/clips/`, throwing a clear list of missing filenames if absent).
  - Create `scripts/render-stills.mjs` accepting `--composition <id>`, `--frames <csv>`, `--out-dir <dir>`, `--gl <mode>` using `renderStill`.

- [ ] **Step 6: Verify tests and TypeScript check**
  - Run `npm test` and `npm run check` in `video_axentra/`. Expected: PASS (0 errors).

- [ ] **Step 7: Commit**
  - Commit `video_axentra/` foundation files (`feat(video): scaffold isolated Remotion studio and theme tokens`).

---

### Task 2: Shared Cinematic, Browser, Caption & Audio Primitives

**Files:**
- Create: `video_axentra/src/components/CinemaStage.tsx`
- Create: `video_axentra/src/components/ClipSlot.tsx`
- Create: `video_axentra/src/components/BrowserFrame3D.tsx`
- Create: `video_axentra/src/components/SpotlightZoomRig.tsx`
- Create: `video_axentra/src/components/KineticHeadline.tsx`
- Create: `video_axentra/src/components/CaptionPill.tsx`
- Create: `video_axentra/src/components/AudienceChip.tsx`
- Create: `video_axentra/src/components/AudioCueTrack.tsx`
- Test: `video_axentra/tests/primitives.test.mjs`

**Interfaces:**
- Consumes: `TOKENS`, `AUDIENCE_STYLES`, `SAFE_AREA`, `MOTION`, `TYPE`, `SFX_PALETTE` (Task 1).
- Produces:
  - `clampSpotlightScale(scale: number): number` — clamps to `[1.0, 1.5]`.
  - `computeFrameTilt(frame: number, durationInFrames: number, entry: { rotateY: number; rotateX: number }, readingWindows: Array<[number, number]>): { rotateY: number; rotateX: number }` — caps entry/exit to `±8° Y / ±4° X` and forces exact `0°` inside every reading window.
  - `validateSfxConcurrency(cues: SfxCue[], fps?: number): { ok: boolean; maxConcurrent: number; violations: number[] }` — flags any frame where `> 2` cues overlap within a `6`-frame (`200ms`) active window.
  - `resolveClipPlayback(clipPath: string, availableClips: Record<string, boolean>): { mode: 'video' | 'placeholder'; src?: string }`.
  - `<CinemaStage>`, `<BrowserFrame3D>`, `<SpotlightZoomRig>`, `<ClipSlot>`, `<KineticHeadline>`, `<CaptionPill>`, `<AudienceChip>`, `<AudioCueTrack>`.

- [ ] **Step 1: Write failing test `video_axentra/tests/primitives.test.mjs`**
  - Review Focus #4: `clampSpotlightScale(1.85) === 1.5`, `clampSpotlightScale(0.8) === 1.0`, `computeFrameTilt(100, 900, { rotateY: -12, rotateX: 9 }, [[40, 800]])` equals `{ rotateY: 0, rotateX: 0 }`, and entry frame `0` is clamped to `{ rotateY: -8, rotateX: 4 }`.
  - Review Focus #1: `resolveClipPlayback('clips/b2_admin_labels_sync.mp4', {})` returns `{ mode: 'placeholder' }`; with `{ 'clips/b2_admin_labels_sync.mp4': true }` returns `{ mode: 'video', src: 'clips/b2_admin_labels_sync.mp4' }`.
  - Review Focus #5: `validateSfxConcurrency` passes on 2 simultaneous cues at frame `100` and fails on 3 cues overlapping at frame `100`; assert `BrowserFrame3D.tsx` source sets `muted` and `volume={0}` on `<OffthreadVideo>`.

- [ ] **Step 2: Run test to verify it fails**
  - Run `npm test` in `video_axentra/`. Expected: FAIL.

- [ ] **Step 3: Implement the 8 primitive components and pure helpers**
  - `CinemaStage`: Navy radial gradient, subtle grid, Royal/Teal ambient glow, `perspective: 1600px`, subtle film grain.
  - `BrowserFrame3D`: chrome with simulated `JetBrains Mono` URL pill (optional animated typing for Shot 3.3), `0°` reading lock via `computeFrameTilt`, muted `<OffthreadVideo>` when clip present (via Remotion `availableClips` flag or `calculateMetadata` HEAD check), annotated `<ClipSlot>` when absent.
  - `SpotlightZoomRig`: interpolates `{ frame, x, y, scale }` keyframes with `MOTION.cameraGlide`, `clampSpotlightScale`, optional `rgba(16,28,54,0.38)` outer dim and `1.5px` Royal/Teal border.
  - `KineticHeadline`: masked vertical slide (`overflow: hidden`, `translateY(16px → 0)`, `opacity(0 → 1)`, `16f`, `4f` line stagger).
  - `CaptionPill`: bottom safe-lane (`56px` above bottom edge, inside `120px` lane), `rgba(16,28,54,0.88)` pill, `1px solid #283C63`, `maxWidth` enforcing `≤ 62` chars/line, max `2` lines.
  - `AudienceChip`: `aud-all`, `aud-org-alfa`, `aud-org-beta`, `aud-org-gamma`, `aud-internal`, `Unlabeled` using `AUDIENCE_STYLES`.
  - `AudioCueTrack`: renders `<Sequence>` + `<Audio>` from `public/sfx/<name>.wav` with `sfxVolume` scaling and optional `playbackRate` step.

- [ ] **Step 4: Run verification**
  - Run `npm test` and `npm run check` in `video_axentra/`. Expected: PASS.

- [ ] **Step 5: Commit**
  - `feat(video): add shared cinematic, browser, caption, and audio primitives`

---

### Task 3: `MapLibreNetworkPlate` & Batch 1 (`Batch01HookMap`)

**Files:**
- Create: `video_axentra/src/data/geoRoutes.ts`
- Create: `video_axentra/src/components/MapLibreNetworkPlate.tsx`
- Create: `video_axentra/src/batches/Batch01HookMap.tsx`
- Modify: `video_axentra/src/Root.tsx`
- Test: `video_axentra/tests/geoRoutes.test.mjs`

**Interfaces:**
- Consumes: Task 1–2 primitives, `maplibre-gl`, `@turf/turf`.
- Produces:
  - `DEMO_HUB`, `DEMO_CLIENTS_B1` (Jakarta `[106.8456, -6.2088]` → Surabaya, Singapore, Bandung), `SCALE_NODES_B7` (18 illustrative regional nodes), `buildGreatCircleRoute(from, to)`, `sliceRouteProgress(route, progress)` (`src/data/geoRoutes.ts`).
  - `<MapLibreNetworkPlate center zoom routes progressNodes showScaleArcs />`.
  - `<Batch01HookMap>` (`900f`, Shots 1.1–1.5 + SFX cues `resolve-chord.wav`, `chip-tick.wav ×3`, `glass-whoosh.wav`, `ui-tap.wav`, `shield-block.wav`, `sync-chime.wav`).

- [ ] **Step 1: Write failing test `video_axentra/tests/geoRoutes.test.mjs`**
  - Review Focus #2: Verify `buildGreatCircleRoute(DEMO_HUB, DEMO_CLIENTS_B1[0].coords)` returns a valid `LineString` with `> 10` coordinates; verify `sliceRouteProgress(route, 0)` does not throw (non-empty minimum slice) and `sliceRouteProgress(route, 1)` matches full length within tolerance; verify `SCALE_NODES_B7.length >= 18`.

- [ ] **Step 2: Run test to verify it fails**
  - Run `npm test`. Expected: FAIL.

- [ ] **Step 3: Verify a free dark MapLibre style URL & implement `geoRoutes.ts` + `MapLibreNetworkPlate.tsx`**
  - Follow `remotion-maps/techniques/maplibre/TECHNIQUE.md` verbatim: `interactive: false`, `fadeDuration: 0`, `preserveDrawingBuffer: true`, `delayRender()` / `continueRender()`, `jumpTo()` before `idle`, **no** `mapInstance.remove()`, Turf GeoJSON sources/layers, visible attribution pill in bottom corner (outside bottom caption lane conflict), worker URL configured via Blob URL or local asset. Record the chosen style URL, license, and date in `asset-sources.md`.
  - Add defensive `error` listener so a tile failure cancels cleanly with an informative error instead of hanging render forever.

- [ ] **Step 4: Implement `Batch01HookMap.tsx` and register in `src/Root.tsx`**
  - Shots 1.1 (`0–119`), 1.2 (`120–389`), 1.3 (`390–629`), 1.4 (`630–779`), 1.5 (`780–899`) using exact copy, `Axentra-dark.svg`, `MOTION.*` presets, reading holds, and `AudioCueTrack` cues from spec §7.
  - Note: run `validateSfxConcurrency` check inside `geoRoutes.test.mjs` or a batch cue assertion so Batch 1 passes `≤ 2` concurrent SFX.

- [ ] **Step 5: Verify tests, TypeScript, stills & MP4 export (`--gl=angle`)**
  - Run `npm test && npm run check`.
  - Run `node scripts/render-stills.mjs --composition Batch01HookMap --frames 30,240,500,700,860 --out-dir output/stills/b1 --gl angle`.
  - Visually inspect rendered PNGs via `read_file` to verify `Axentra-dark.svg` contrast, MapLibre dark basemap + Turf arcs + attribution, zero overlap with `120px` bottom lane, and readable headline holds.
  - Export `npm run render -- --composition Batch01HookMap --out output/batch-01-v1.mp4 --gl angle` and verify with `ffprobe` / `ffmpeg -v error -i output/batch-01-v1.mp4 -f null -` (if `ffmpeg` is available; record exact status otherwise).

- [ ] **Step 6: Commit**
  - `feat(video): implement MapLibre network plate and Batch 1 hook`

---

### Task 4: Batch 2 (`Batch02AdminSync`) & Batch 3 (`Batch03SplitProof`)

**Files:**
- Create: `video_axentra/src/batches/Batch02AdminSync.tsx`
- Create: `video_axentra/src/batches/Batch03SplitProof.tsx`
- Modify: `video_axentra/src/Root.tsx`

**Interfaces:**
- Consumes: Task 1–2 primitives (`BrowserFrame3D`, `SpotlightZoomRig`, `AudienceChip`, `KineticHeadline`, `AudioCueTrack`), clip keys `b2_admin_labels_sync`, `b3_login_demo`, `b3_alfa_vpn`, `b3_beta_vpn`, `b3_beta_404`.
- Produces: `<Batch02AdminSync>` (`900f`) and `<Batch03SplitProof>` (`900f`) registered in `src/Root.tsx`.

- [ ] **Step 1: Implement `Batch02AdminSync.tsx`**
  - Shots 2.1 (`0–149`), 2.2 (`150–449`: 5 `AudienceChip` pills `aud-all`, `aud-org-alfa`, `aud-org-beta`, `aud-internal`, `Unlabeled` staggered `8f` at `1.28×`), 2.3 (`450–659`: org code mapping at `1.30×`), 2.4 (`660–899`: Sync click `1.42×` + Teal ripple + `8 Articles · 3 Orgs · Default Deny`). Strict `0°` reading locks on all UI holds.

- [ ] **Step 2: Implement `Batch03SplitProof.tsx`**
  - Shots 3.1 (`0–149`: passwordless login & Demo access), 3.2 (`150–569`: flat `0°` locked split-screen `868px` panes, `48px` gutter, `68px` outer margins, `Bima · PT Alfa` vs. `Cici · PT Beta`, `Query: "VPN"`, `Alfa office VPN setup`), 3.3 (`570–809`: animated URL typing in `BrowserFrame3D`'s `Mono Technical` pill → **`Guide unavailable`** screen, `1.22×`), 3.4 (`810–899`: `Zero Leakage. Zero existence hints.`).

- [ ] **Step 3: Register in `src/Root.tsx`, check types/tests, inspect stills & export**
  - Run `npm test && npm run check`.
  - Render stills for Batch 2 (`40,260,540,760,860`) and Batch 3 (`60,320,680,850`), inspect via `read_file` verifying split-screen margins, `0°` lock, and `ClipSlot` clarity (or real clip framing if already supplied).
  - Export `output/batch-02-v1.mp4` and `output/batch-03-v1.mp4` and run decode check.

- [ ] **Step 4: Commit**
  - `feat(video): implement Batch 2 admin sync and Batch 3 split-screen proof`

---

### Task 5: Batch 4 (`Batch04BilingualAI`) & Batch 5 (`Batch05EscalationPreview`)

**Files:**
- Create: `video_axentra/src/batches/Batch04BilingualAI.tsx`
- Create: `video_axentra/src/batches/Batch05EscalationPreview.tsx`
- Modify: `video_axentra/src/Root.tsx`

**Interfaces:**
- Consumes: Task 1–2 primitives, clip keys `b4_alfa_ai_id`, `b4_beta_ai_block`, `b5_jsm_escalation`, `b5_jsm_queue`, `b5_admin_preview_overview`.
- Produces: `<Batch04BilingualAI>` (`900f`, permanent EN translation `CaptionPill` always visible even when `showCaptions === false`) and `<Batch05EscalationPreview>` (`900f`).

- [ ] **Step 1: Implement `Batch04BilingualAI.tsx`**
  - Shots 4.1 (`0–119`), 4.2 (`120–509`: `EN / ID Auto-Match`, `1.30×` spotlight on Indonesian prompt/reply/source chip, **baked-in `EN Translation` pill** in bottom `120px` safe lane ≤ 62 chars/line), 4.3 (`510–779`: `36px` horizontal slide to Cici PT Beta cross-client block + calm Teal shield halo), 4.4 (`780–899`: minimal `Allowed Context → LLM` vs. `Alfa Private ✕` bar).

- [ ] **Step 2: Implement `Batch05EscalationPreview.tsx`**
  - Shots 5.1 (`0–299`: `1.34×` on **`Need human support? Open a request`** → **`Submit request`** → floating `SUP-xxx` glass badge), 5.2 (`300–539`: `1.28×` on live JSM agent queue), 5.3 (`540–779`: `1.25×` on `PreviewModeBanner` Alfa ↔ Beta), 5.4 (`780–899`: `1.25× → 1.08×` glide onto `Overview` `PortalActivityChart`).

- [ ] **Step 3: Register in `src/Root.tsx`, check types/tests, inspect stills & export**
  - Run `npm test && npm run check`.
  - Render & inspect stills for Batch 4 (`60,260,640,840`) and Batch 5 (`180,400,640,840`), verifying Batch 4's EN translation pill legibility with `showCaptions: false` and safe-lane clearance.
  - Export `output/batch-04-v1.mp4` and `output/batch-05-v1.mp4` and run decode check.

- [ ] **Step 4: Commit**
  - `feat(video): implement Batch 4 bilingual AI and Batch 5 JSM escalation`

---

### Task 6: `demoTruth.ts`, `ShieldGate`, `LeakMatrixGrid` & Batch 6 (`Batch06Architecture`)

**Files:**
- Create: `video_axentra/src/data/demoTruth.ts`
- Create: `video_axentra/src/components/ShieldGate.tsx`
- Create: `video_axentra/src/components/LeakMatrixGrid.tsx`
- Create: `video_axentra/src/batches/Batch06Architecture.tsx`
- Modify: `video_axentra/src/Root.tsx`
- Test: `video_axentra/tests/demoTruth.test.mjs`

**Interfaces:**
- Consumes: Task 1–2 primitives, grounded records from `backend_axentra/src/services/demo.service.js` and `backend_axentra/src/services/audienceFilter.service.js`.
- Produces:
  - `DEMO_PERSONAS` (4 rows: `PT Alfa`, `PT Beta`, `PT Gamma`, `Rina (Alfa + Beta)`), `DEMO_ARTICLES` (8 exact `demo.service.js` articles with short display headers + `rawLabels`), `canPersonaViewArticle(persona, article): boolean`.
  - `<ShieldGate>` (Shot 6.2 vertical Teal energy barrier with real SQL snippet in `JetBrains Mono 20px` and deterministic packet pass/deflect physics).
  - `<LeakMatrixGrid>` (`4 × 8` matrix stamping Teal Allowed checks and slate Blocked locks with `3f` stagger).
  - `<Batch06Architecture>` (`900f`, Shots 6.1 `401 Unauthorized` FIT rail, 6.2 `ShieldGate`, 6.3 `LeakMatrixGrid`).

- [ ] **Step 1: Write failing test `video_axentra/tests/demoTruth.test.mjs`**
  - Review Focus #3: Assert `DEMO_PERSONAS.length === 4` and `DEMO_ARTICLES.length === 8`.
  - Assert exact `32`-cell matrix truth:
    - `How to reset your password and log in` (`aud-all`) & `API v2 integration guide` (`aud-all`): `true` for all 4 personas.
    - `Alfa office VPN setup` (`aud-org-alfa`): `true` for `PT Alfa` & `Rina`, `false` for `PT Beta` & `PT Gamma`.
    - `Beta maintenance schedule` (`aud-org-beta`): `true` for `PT Beta` & `Rina`, `false` for `PT Alfa` & `PT Gamma`.
    - `Gamma premium service agreement` (`aud-org-gamma`): `true` only for `PT Gamma`.
    - `Alfa and Beta warehouse integration` (`aud-org-alfa`, `aud-org-beta`): `true` for `PT Alfa`, `PT Beta`, `Rina`; `false` for `PT Gamma`.
    - `Internal escalation notes` (`aud-internal`) & `New guide draft` (unlabeled): `false` for **all 4 personas**.

- [ ] **Step 2: Run test to verify it fails**
  - Run `npm test`. Expected: FAIL.

- [ ] **Step 3: Implement `demoTruth.ts`, `ShieldGate.tsx`, `LeakMatrixGrid.tsx`, and `Batch06Architecture.tsx`**
  - Shot 6.1 (`0–269`): Confluence/JSM → Forge App → Axentra Backend rail; valid FIT + `appSystemToken` passes Teal; forged packet turns `#F43F5E` and deflects with **`401 Unauthorized`** badge (`verifyFit.js`).
  - Shot 6.2 (`270–629`): `ShieldGate` showing `EXISTS (audience_type = 'all' OR client_org_id = ANY($3)) AND NOT EXISTS (audience_type = 'internal')` in `JetBrains Mono 20px`; 6 packets for **Cici · PT Beta** (`aud-all` & `aud-org-beta` pass into `LLM Context`; `aud-org-alfa`, `aud-org-gamma`, `aud-internal`, `Unlabeled` deflect downward before LLM).
  - Shot 6.3 (`630–899`): Flat `0°` `LeakMatrixGrid` cascading `3f`/cell + `CI Verified · 0 Leaks` badge (`≥ 66f` hold).

- [ ] **Step 4: Register in `src/Root.tsx`, check types/tests, inspect stills & export**
  - Run `npm test && npm run check`.
  - Render & inspect stills (`140,210,430,720,860`) verifying SQL legibility, non-overlapping deflected packets, and all 32 matrix cells inside safe margins.
  - Export `output/batch-06-v1.mp4` and run decode check.

- [ ] **Step 5: Commit**
  - `feat(video): implement Batch 6 default-deny engine and leak-test matrix`

---

### Task 7: Batch 7 (`Batch07ScaleOutro`), `MasterCodegeistFilm` & Studio Persistence Check

**Files:**
- Create: `video_axentra/src/batches/Batch07ScaleOutro.tsx`
- Create: `video_axentra/src/MasterFilm.tsx`
- Modify: `video_axentra/src/Root.tsx`
- Create: `video_axentra/verification.md`
- Test: `video_axentra/tests/masterTiming.test.mjs`

**Interfaces:**
- Consumes: All 7 batch compositions (`Batch01HookMap`–`Batch07ScaleOutro`), `MapLibreNetworkPlate`, `MOTION.transition` (`12f`), `VideoPropsSchema`.
- Produces:
  - `computeMusicGain(frame: number, totalFrames: number, opts: { musicVolume: number; musicDuckVolume: number; fadeInFrames: number; fadeOutFrames: number; voActiveRanges: Array<[number, number]> }): number` (`src/MasterFilm.tsx`).
  - `<MasterCodegeistFilm>` (`6,228` frames = `3:27.6`) stitching all 7 batches via `<TransitionSeries>` (`12f` overlaps) + optional Bus 1 VO (`voSrc`) + optional Bus 2 ducked ambient music (`musicSrc`) + master fade-in `10f` / fade-out `30f`.

- [ ] **Step 1: Write failing test `video_axentra/tests/masterTiming.test.mjs`**
  - Assert `7 * 900 - 6 * 12 === 6228`.
  - Assert `computeMusicGain` returns `0` at frame `0`, `0.28` during non-VO intro/outro hold (`f=60`), ducks smoothly to `0.16` inside a VO range (`f=600`), and fades to `0` at final frame `6227`.

- [ ] **Step 2: Run test to verify it fails**
  - Run `npm test`. Expected: FAIL.

- [ ] **Step 3: Implement `Batch07ScaleOutro.tsx`, `MasterFilm.tsx`, and register in `src/Root.tsx`**
  - Shot 7.1 (`0–299`): wider static `MapLibreNetworkPlate` fanning 3 → 18+ `turf.greatCircle` arcs to one hub.
  - Shot 7.2 (`300–599`): 3 dark-glass bento pillar cards (`Default-Deny Isolation`, `Native Forge + JSM`, `5-Minute Setup`, `8f` stagger).
  - Shot 7.3 (`600–899`): `Axentra-dark.svg` resolve, `Codegeist 2026 · Apps for Business Teams · axentra.a3flow.studio`, calm `≥ 90f` final hold.
  - `Root.tsx`: keep inline `defaultProps` object for all compositions so Remotion Studio persists edits back to source.

- [ ] **Step 4: Verify tests, TypeScript, stills, Batch 7 export & Studio persistence**
  - Run `npm test && npm run check`.
  - Render & inspect Batch 7 stills (`120,420,760,880`) with `--gl angle`.
  - Export `output/batch-07-v1.mp4 --gl angle` and verify decode.
  - Start Remotion Studio briefly (or document if headless UI isn't accessible in this environment), verify editing a prop (e.g., `portalUrl` or `sfxVolume`) persists back to `src/Root.tsx`, then revert any test tweak back to approved defaults. Log exact results in `verification.md`.

- [ ] **Step 5: Commit**
  - `feat(video): implement Batch 7 outro and MasterCodegeistFilm timeline`

---

### Task 8: Real Clip Integration, Final Audio Mix & Master Export

**Files:**
- Populate: `video_axentra/public/clips/*.mp4` (user-supplied 10 viewport-only `.mp4` captures per spec §8)
- Populate (optional): `video_axentra/public/audio/voiceover.wav` & `video_axentra/public/audio/music.mp3` (only if user provides them for the master cut)
- Modify: `video_axentra/src/batches/Batch02AdminSync.tsx` … `Batch05EscalationPreview.tsx` (trim `startFrom`, `playbackRate`, and exact `SpotlightZoomRig` `(x, y, scale)` coordinates to match real clip frames)
- Modify: `video_axentra/README.md`, `video_axentra/verification.md`, `video_axentra/asset-sources.md`

- [ ] **Step 1: Verify all 10 clips exist & run preflight**
  - Confirm `b2_admin_labels_sync.mp4`, `b3_login_demo.mp4`, `b3_alfa_vpn.mp4`, `b3_beta_vpn.mp4`, `b3_beta_404.mp4`, `b4_alfa_ai_id.mp4`, `b4_beta_ai_block.mp4`, `b5_jsm_escalation.mp4`, `b5_jsm_queue.mp4`, `b5_admin_preview_overview.mp4` are in `video_axentra/public/clips/` (and inspect codecs/resolution with `ffprobe`).
  - Run `npm run render -- --composition MasterCodegeistFilm --out output/axentra-codegeist-v1.mp4 --gl angle --require-clips` preflight check (expected to refuse only if a clip is missing or output already exists).

- [ ] **Step 2: Tune trims, spotlight coordinates & optional VO/music timing**
  - Align `startFrom`, `playbackRate`, and `{ frame, x, y, scale }` spotlight keyframes in Batches 2–5 to the exact UI transitions in the recorded footage (keeping `scale ≤ 1.50×` and `0°` lock during reads).
  - If VO/music files are supplied in `public/audio/`, set `voSrc` / `musicSrc` in `Root.tsx` `defaultProps`, credit them in `asset-sources.md`, and align `voActiveRanges`.

- [ ] **Step 3: Inspect transition seams, first/last frames & final master export**
  - Capture stills around `0`, every `894/900` transition seam, each batch peak frame, and `6227`, and inspect via `read_file`.
  - Render versioned master `output/axentra-codegeist-v1.mp4` (preserving all earlier `batch-0x-v1.mp4` files unchanged).
  - Run `ffprobe`, full `ffmpeg` decode, and `loudnorm` measurement:
    - `ffprobe -v error -show_streams -show_format -of json output/axentra-codegeist-v1.mp4`
    - `ffmpeg -v error -i output/axentra-codegeist-v1.mp4 -f null -`
    - `ffmpeg -hide_banner -i output/axentra-codegeist-v1.mp4 -vn -af loudnorm=print_format=json -f null -`
  - Record expected vs. actual numbers (dimensions, fps, `6,228` frames, H.264/yuv420p, AAC, `input_i` / `input_tp`, and note clearly whether subjective audio listening was performed or unavailable) in `video_axentra/verification.md`.

- [ ] **Step 4: Finalize `README.md` handoff and commit**
  - Document exact commands to swap clips/audio, open Studio, persist prop changes, and export a new versioned filename.
  - Commit (`feat(video): integrate live screen captures and verify master export`).
