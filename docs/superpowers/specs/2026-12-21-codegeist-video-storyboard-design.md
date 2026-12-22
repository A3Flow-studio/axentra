# Axentra — Codegeist 2026 Video Storyboard & Cinematic Production Spec

**Date:** 2026-12-21  
**Approach:** Approach A — *"Zero-Leakage Cinema"* (Cinematic Product Demo · Dark Navy Stage + Crisp Light UI)  
**Status:** Ready for user approval (Builder Check + Cinematic Product Demo refinement complete)

---

## 1. Video Brief & Submission Constraints

| Field | Specification |
|---|---|
| **Project** | **Axentra** — Multi-Client Isolated Knowledge Base & Scoped AI Portal for Confluence & Jira Service Management |
| **Event & Category** | **Atlassian Codegeist 2026** — *Apps for Business Teams* |
| **Judging Criteria** | Equal weight across 5 criteria: **Technological Implementation**, **Design**, **Potential Impact**, **Innovation**, **Presentation** |
| **Dimensions & FPS** | `1920 × 1080` (16:9), `30 fps` |
| **Language & Distribution** | English, public YouTube submission (linked on Devpost) |
| **Target Runtime** | **3:30** across 7 × 30s modular batches (`900` frames each = `6,300` raw frames). With 6 × 12-frame `<TransitionSeries>` overlaps, **`MasterCodegeistFilm`** runs **`6,228` frames (`3:27.6`)**, safely under the 5-minute Codegeist ceiling. |
| **Batch Architecture** | 7 independently previewable & renderable Remotion Studio compositions (`Batch01HookMap` … `Batch07ScaleOutro`) + 1 stitched master composition (`MasterCodegeistFilm`). |
| **Audio Strategy (Current Stage)** | **Crisp UI SFX only** (Bus 3, 6-asset palette) during batch production, synced directly to frame cues (`sfxVolume` prop). No background music or voiceover files are required to iterate and approve batches. |
| **Audio Strategy (Final Master Cut)** | Continuous English voiceover (Bus 1: `voSrc`, `voVolume`) + continuous royalty-free ambient music bed (Bus 2: `musicSrc`, `musicVolume`) added once onto `MasterCodegeistFilm` after all 7 visual batches lock. Each batch carries a reserved 63–70 word English script (~130–145 WPM) so visual timing already has narration breathing room. |
| **Compliance** | No copyrighted music, no unauthorized third-party logos/trademarks, and no unshipped feature claims (no Rovo Agent / MCP / semantic embeddings claims). Only verified shipped behavior and demo data are shown. |

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
1. Unmistakably prove **zero-leakage per-client KB isolation** — Alfa and Beta ask the same question and get different answers; direct URL access renders the exact same **`Guide unavailable`** screen with zero existence hints.
2. Satisfy Codegeist's **"see the real running app"** requirement by featuring authentic Confluence Admin Console, Client Portal, and JSM Agent Queue recordings framed in studio-grade motion graphics.
3. Keep production fast and high-craft via **modular 30-second batches**, allowing each batch to be reviewed, refined, and re-rendered independently without rebuilding the full 3:30 film.
4. Keep visual pacing ready for a single continuous English voiceover + music bed at final assembly.

### Non-Goals
- **No embedding Remotion inside Axentra:** `remotion-saas` (embedding `<Player>` or server-side rendering inside the app) is explicitly out of scope for a hackathon submission MP4. A standalone Remotion Studio workspace (`video_axentra/`) is cleaner and isolates dependencies from `frontend_axentra`, `backend_axentra`, and `forge_axentra`.
- **No unshipped roadmap features:** Do not mention or mock Rovo agents, `rovo:mcp`, Confluence event triggers, or vector embeddings.
- **No fabricated metrics:** Use real architecture, real test matrix facts, and illustrative demo data (`Nusa Support`, `PT Alfa`, `PT Beta`, `PT Gamma`). Do not invent customer counts, revenue, or benchmark claims.

### Anti-Goals (Failure Conditions)
- **No PowerPoint slide feel:** Zero bullet-point walls, zero full paragraphs on screen, zero flat static box-and-arrow diagrams, zero identical fade-in slides.
- **No unreadable UI recordings:** Never leave full 1080p browser captures skewed in 3D or unzoomed when judges need to read a label, search result, or chat citation.
- **No repetitive motion spam:** Do not apply identical bounce, whoosh, or idle floating to every element; reserve kinetic accents strictly for meaningful state changes.

---

## 3. Approaches Considered & Reference Direction

| Approach | Summary | Trade-Offs | Status |
|---|---|---|---|
| **Approach A — "Zero-Leakage Cinema"** | Dark Navy (`#101C36`) studio stage with glowing Royal/Teal accents framing bright light-mode UI recordings in 2.5D/3D glass browser frames. 7 × 30s batches (3:30). Opens with `remotion-maps` multi-client story, peaks with split-screen proof and pure-motion SQL/FIT engine. | Strongest visual contrast and balance across all 5 Codegeist criteria; requires extra motion polish in Batches 1 and 6, made manageable by 30s batching. | **Selected** |
| **Approach B — "Proof-First Cold Open"** | Same dark/light visual language, opening immediately on the split-screen Alfa vs. Beta `"VPN"` leak test, then rewinding. 6 × 30s batches (3:00). | Hooks technical judges in 10s, shorter runtime, but reduces room for business framing in the *Apps for Business Teams* category. | Not chosen |
| **Approach C — "Atlassian Editorial Light"** | Bright studio palette (`#EAEFF7` / `#F8FAFC`) matching the portal's light surface tokens with soft shadows and pastel chips. 7 × 30s batches (3:30). | Feels natively editorial/Atlassian, but light-on-light UI recordings have softer visual pop than a Dark Navy stage. | Not chosen |

**Why Approach A:** It pairs maximum studio contrast for Axentra's light-mode UI recordings with a natural *Apps for Business Teams* opening (`remotion-maps`), delivers an unmistakable split-screen proof, and elevates the Forge/FIT/PostgreSQL architecture into pure motion cinema rather than static slides.

### 3.5 Visual Reference Direction — *Cinematic Product Demo*

Synthesized from verified public descriptions and motion-design patterns of the four supplied YouTube reference videos *(note: distilled as directional principles from public metadata/descriptions without claiming direct frame-by-frame playback/audio auditioning or copying protected footage, layouts, or brand assets)*:

| Reference Benchmark | Borrowed Principle | How Axentra Applies It |
|---|---|---|
| **Introducing Google Vids** (`4SCjXcBeW1E`) | Purposeful progressive reveals, restrained narration-synced typography, subtle media zooms, zero decorative clutter. | Every scene reveals information in `Lead-in → Subject → Support` order with tight `3–6` word headlines and long clean reading holds. |
| **Numtera — AI SaaS Launch** (`awUYikrGsKk`) | B2B support *"Chaos to Clarity"* narrative arc, hero conceptual metaphors, confident minimal pacing, tactile UI-first choreography. | Batch 1 turns fragmented multi-client spaces into clean isolated lanes; Batch 6 anchors security in the physical **`ShieldGate`** metaphor. |
| **Lovio — AI Product Video** (`pZv7me6dFns`) | Modern AI SaaS glassmorphic depth, crisp AI-response spotlighting, clean typographic hierarchy, smooth scene continuity. | Elevated glass `BrowserFrame3D` panels on Dark Navy, spotlight focus rings on Batch 4's grounded AI reply and source chips, seamless `12f` transitions. |
| **StoreTrack — SaaS Explainer** (`M8tXsQ34f30`) | Clean handoff from multi-location map visuals into software walkthroughs with direct pain-point-to-proof pacing. | `MapLibreNetworkPlate` opens multi-client MSP reality in Batch 1 and returns for scale pullback in Batch 7, bridging seamlessly to real UI proof in Batches 2–5. |

**Unified Aesthetic Pillar:** *Calm executive authority.* Dark-stage studio lighting elevates crisp light-mode product UI; **one focal action per beat** keeps judges locked on the proof; motion serves clarity, never spectacle.

---

## 4. Production System: Tokens, Motion, Camera, Typography & Audio

### 4.1 Visual Tokens & Shared Primitives (Grounded in `frontend_axentra/src/index.css`)

| Role | Token / Value | Usage |
|---|---|---|
| **Display / UI Font** | `Manrope` (via `@remotion/google-fonts/Manrope`) | Headlines, UI callouts, captions, cards |
| **Monospace Font** | `JetBrains Mono` (via `@remotion/google-fonts/JetBrains Mono`) | Confluence labels (`aud-org-alfa`), SQL filter, FIT/HTTP status, URL pills |
| **Dark Stage Base** | `#101C36` (Navy) | Primary canvas background |
| **Dark Card Surface** | `#162544` (Navy Card) | Motion diagram cards, test matrix container |
| **Dark Elevated** | `#1B2B4B` (Navy Elevated) | Floating pills, active gate frames |
| **Dark Border** | `#283C63` (Navy Border) | Hairline borders (`1px`), grid lines |
| **Primary Brand Accent** | `#315CEB` (Royal) | Key CTAs, active beams, spotlight rings, hub glow |
| **Secondary Brand Accent** | `#37C9D0` (Teal) | Verified pass states, sync ripples, PT Alfa accents |
| **Light UI Contrast** | `#FFFFFF` / `#F8FAFC` / `#EAEFF7` / `#5B6784` | Browser frame content backing, text hierarchy |
| **Label: `aud-all`** | Fill `#DCEBFE` / Text `#1D4ED8` | Public knowledge base chip |
| **Label: `aud-org-alfa`** | Fill `#CCFBF1` / Text `#0F766E` | PT Alfa exclusive chip |
| **Label: `aud-org-beta`** | Fill `#E0E7FF` / Text `#3730A3` | PT Beta exclusive chip |
| **Label: `aud-internal` / Denied** | Fill `#FEF3C7` / Text `#B45309` (Blocked beam `#F43F5E`) | Internal-only, unlabeled default-deny, forged FIT rejection |
| **Brand Mark** | `frontend_axentra/public/Axentra.svg` → dark-stage copy `video_axentra/public/brand/Axentra-dark.svg` | Source SVG uses `#051B3E` (darker than `#101C36`); recolor `.fil1` to `#FFFFFF` and keep `.fil2` (`#06BBD6` cyan) strictly in the `video_axentra/` copy, leaving the app asset untouched. |

**Shared Remotion Primitives (`video_axentra/src/components/`):**
1. **`CinemaStage`** — Deep Navy radial gradient canvas, subtle parallax blueprint grid, soft ambient Royal/Teal rim light, and restrained film grain overlay.
2. **`BrowserFrame3D` + `SpotlightZoomRig`** — Glass-beveled browser chrome displaying a clean simulated URL pill (`your-site.atlassian.net/wiki/.../axentra-admin`, `axentra.a3flow.studio/portal/nusa/...`, `your-site.atlassian.net/jira/...`). Accepts `staticFile('clips/...')` with `startFrom`, `playbackRate`, and timed spotlight keyframes (`{frame, x, y, scale}`). Renders an annotated **`ClipSlot`** placeholder while any clip is unrecorded so every batch previews cleanly immediately.
3. **`MapLibreNetworkPlate`** — Built strictly following `remotion-maps` **MapLibre GL JS + `@turf/turf`**: zero API key required, verified free dark vector style URL, `interactive: false`, `fadeDuration: 0`, `canvasContextAttributes: { preserveDrawingBuffer: true }`, `delayRender()` / `continueRender()`, `jumpTo()` before `idle`, **no** `mapInstance.remove()` cleanup, visible provider attribution badge, rendered with `--gl=angle`.
4. **`AudienceChip`** — Consistent pill rendering `aud-all`, `aud-org-alfa`, `aud-org-beta`, `aud-org-gamma`, `aud-internal`, and `Unlabeled`.
5. **`ShieldGate`** — Glowing physical gate node visualizing default-deny SQL filtering and FIT cryptographic rejection in Batch 6.
6. **`LeakMatrixGrid`** — Animated `4 × 8` persona × article matrix stamping exact Teal **Allowed** checks and slate **Blocked** locks deterministically per frame.

### 4.2 Motion Direction (Implementation-Ready Remotion Presets)

All animation is strictly deterministic and frame-driven (`useCurrentFrame()`, `spring()`, `interpolate()` — zero CSS timers, transitions, or wall-clock randomness). Export shared presets from `video_axentra/src/theme/motion.ts`:

| Preset | Remotion Curve / Spring Config | Duration | Purpose & Feel |
|---|---|---|---|
| **`MOTION.cinematicReveal`** | `Easing.bezier(0.16, 1, 0.3, 1)` *(matches `index.css` `--ease-out-expo`)* | `18–24f` (`0.6–0.8s`) | Zero-overshoot hero entrances, stage reveals, masked headline slides |
| **`MOTION.uiTactile`** | `spring({ fps: 30, config: { damping: 20, stiffness: 260, mass: 0.8 } })` | `10–14f` (`0.33–0.47s`) | Audience chips, click ripples, status badge flips, matrix stamps |
| **`MOTION.dataFlow`** | Arc draw: `Easing.bezier(0.22, 1, 0.36, 1)` (`24–36f`) · Packet travel: `Easing.linear` (`18–28f`) · Deflect: `spring({ fps: 30, config: { damping: 18, stiffness: 220, mass: 0.9 } })` | `18–36f` | Turf `lineSliceAlong` route arcs, FIT/article packets, `ShieldGate` physical deflections |
| **`MOTION.cameraGlide`** | `Easing.bezier(0.25, 0.1, 0.25, 1)` | `18–26f` | `SpotlightZoomRig` push-ins, focus pans, and 3D-to-flat frame settles |
| **`MOTION.transition`** | `<TransitionSeries>` cross-dissolve or restrained `36px` directional slide + fade | `12f` (`0.4s`) | Seamless batch-to-batch handoffs (no 3D flips, spin wipes, or flash cuts) |

**Choreography Rules (Applied Across All 7 Batches):**
- **One focal action per beat:** Stagger `Lead-in → Subject → Support` by `6–10f`. Never fire unrelated motions simultaneously on opposite corners.
- **Minimum reading holds:** Keep real UI states completely settled for **`≥ 45–75f` (`1.5–2.5s`)** and kinetic headlines settled for **`≥ 42f` (`1.4s`)**.
- **Zero idle float/bounce:** Elements enter with purpose, perform their action, and rest cleanly. No looping bobbing cards or pulsing text.
- **Batch-seam continuity:** Carry one subtle visual cue (Royal/Teal rim glow position, split gutter, or horizontal energy rail) across each `12f` transition overlap.

### 4.3 Camera Style (Controlled 2.5D/3D Envelope & Reading Lock)

| Rule | Exact Specification |
|---|---|
| **Perspective** | `perspective: 1600px` on `CinemaStage` (natural editorial depth, never distorted fisheye) |
| **2.5D/3D Tilt Envelope** | Max `rotateY: ±8deg`, max `rotateX: ±4deg`, used **strictly** during entrance (`0–20f`) or exit (`last 12f`) |
| **Zero-Tilt Reading Lock** | Whenever viewers read real UI, labels, chats, or SQL, `BrowserFrame3D` settles strictly to **`rotateX: 0deg, rotateY: 0deg`** |
| **Spotlight Push-In / Tracking** | `1.00× → 1.25–1.45×` max (**hard cap `1.50×`** on `1920×1080` captures to protect text crispness). Transition over `20–24f` using `MOTION.cameraGlide`. Outer dim: `rgba(16, 28, 54, 0.38)` with a `1.5px` Royal (`#315CEB`) or Teal (`#37C9D0`) focus ring. Fully locked while reading. |
| **Subtle Hero Drift** | Allowed only on non-UI cinematic shots (brand mark, architecture stage): `scale 1.00 → 1.05` linearly over `60–120f`. |
| **Split-Screen Lock (Batch 3)** | Two side-by-side `868px` frames (`48px` center gutter, `68px` outer margins), strictly `0deg` flat and camera-locked once positioned. |
| **MapLibre Stability (Batches 1 & 7)** | **Static map plate** (zero per-frame WebGL pan/pitch/bearing shimmer). All movement lives in GeoJSON Turf arcs, node halos, and callout badges. |

### 4.4 Typography & Caption Rules (Preserving `Manrope` & `JetBrains Mono`)

**Safe Areas (`1920 × 1080`):** `96px` horizontal margins · `64px` top margin · **`120px` reserved bottom caption/translation lane** (browser frames, matrix rows, and floating chips never intrude into the bottom `120px`).

| Tier | Font & Weight | Size | Line Height | Tracking | Limits & Usage |
|---|---|---|---|---|---|
| **`Hero Display`** | `Manrope 800` | `72px` | `1.06` | `-0.03em` | Max `2–4` words (Batches 1 & 7 hero moments only) |
| **`Scene Headline`** | `Manrope 700` | `48px` | `1.12` | `-0.02em` | Max `3–6` words, max `2` lines (`≤ 28` chars/line) |
| **`Beat Subhead`** | `Manrope 600` | `28px` | `1.25` | `-0.01em` | Max `6–8` words (supporting context beneath headline) |
| **`UI Callout Pill`** | `Manrope 600` | `20px` | `1.20` | `0em` | Persona labels, spotlight tags, metric pills |
| **`Mono Technical`** | `JetBrains Mono 500` | `18–22px` | `1.35` | `0em` | Confluence labels, simulated URL pills, Batch 6 SQL (`20px`), `401 Unauthorized` badge |
| **`Captions / EN Translation`** | `Manrope 500` | `26px` | `1.35` | `0em` | `#F8FAFC` on `rgba(16, 28, 54, 0.88)` pill (`1px solid #283C63`, `14px 24px` padding, `12px` radius), centered `56px` from bottom edge, max `62` chars/line, max `2` lines |

- **Headline animation:** Masked vertical slide (`overflow: hidden`, `translateY(16px → 0)` + `opacity(0 → 1)` over `14–18f` with `MOTION.cinematicReveal`, `4f` stagger between lines). Zero spinning, scaling bounce, or random glitch text.
- **Character typing:** Reserved strictly for simulated search/URL bar entry (e.g., `"VPN"` and Batch 3 Shot 3.3 direct URL).
- **Contrast guarantee:** Primary text `#F8FAFC` on `#101C36` (`> 15:1`); secondary `#94A3B8` (`> 5:1`). Any text sitting over a map or screen clip uses a Navy scrim or bordered glass pill.

### 4.5 Audio Production Spec (4-Bus Remotion Mix & 6-Asset SFX Palette)

Preserves the agreed batch workflow: **Bus 3 (UI SFX) runs in every batch from Day 1; Bus 1 (VO) & Bus 2 (Music) are deferred until final `MasterCodegeistFilm` assembly; Bus 4 (raw recording audio) is permanently muted.**

| Bus | Layer | Stage Active | Target Spec & Mixing Level |
|---|---|---|---|
| **Bus 1** | **Voiceover (`voSrc`)** | Final master cut *(deferred)* | Calm, technical product-lead tone · neutral English · `130–145 WPM` · normalized **`-16 LUFS`** (true peak `≤ -1.0 dBTP`) · `voVolume: 1.0` |
| **Bus 2** | **Ambient Music (`musicSrc`)** | Final master cut *(deferred)* | Minimal warm electronic / subtle pulse underscore (`95–110 BPM`, instrumental, verified royalty-free). Ducked to **`-22 to -24 dB`** (`musicVolume: 0.16–0.18`) under VO; lifts smoothly over `18f` to **`-16 dB`** (`0.28`) on non-VO intro (`0:00–0:04`) & outro tail (`3:24–3:27.6`). |
| **Bus 3** | **UI SFX (`public/sfx/*.wav`)** | **Every batch (Day 1)** | Cohesive 6-asset palette below · subtle, dry, non-fatiguing · `sfxVolume: 0.7` |
| **Bus 4** | **Raw Screen Capture Audio** | Never | **`volume={0}` / `muted`** on every `<OffthreadVideo>` clip |

**Cohesive 6-Asset SFX Palette (`video_axentra/public/sfx/`):**

| Filename | Level | Length | Usage |
|---|---|---|---|
| `ui-tap.wav` | `-14 dB` | `~60ms` | Button clicks, toggles, URL enter presses |
| `chip-tick.wav` | `-18 dB` | `~45ms` | Staggered audience chips, matrix cell stamps (optional `playbackRate: 0.96–1.08` micro-pitch step) |
| `glass-whoosh.wav` | `-20 dB` | `~280ms` | Low-pass filtered glide for 3D frame entrances, split-screen, and `12f` transitions |
| `sync-chime.wav` | `-14 dB` | `~450ms` | Sync complete, grounded AI reply, JSM ticket created, CI verified |
| `shield-block.wav` | `-15 dB` | `~180ms` | Calm damped low tone for `Guide unavailable`, cross-client block, `401 Unauthorized`, and `ShieldGate` deflections (confident, never a harsh buzzer) |
| `resolve-chord.wav` | `-16 dB` | `~900ms` | Opening brand pulse (`Batch 1`) & closing brand resolve (`Batch 7`) |

**Mix Hygiene:** Maximum **2 simultaneous SFX cues** on any frame · Master fade-in **`10f`** (`0.33s`) · Master fade-out **`30f`** (`1.0s`) · Smooth crossfade across `12f` batch seams so zero clicks occur on cuts.

---

## 5. Project Evidence Map (Verified Truth)

Every visual and technical claim traces directly to inspected files in this repository:

| Claim Shown in Video | Verified Source File | Notes / Shipped Status |
|---|---|---|
| Native Forge app using Confluence Global Page, Forge Remote, hourly `scheduledTrigger`, `webtrigger`, and Confluence + JSM scopes | [manifest.yml](file:///d:/Project/axentra/forge_axentra/manifest.yml) | Shipped (`axentra-admin-console`, `kb-endpoint-sync`, `kb-endpoint-admin`, `kb-sync-hourly`, `kb-sync-now`, `nodejs22.x`). |
| Admin Console UI tabs (`Overview`, `Knowledge base`, `Audience`, `Questions`, `Settings`, `Setup wizard`) + `ScopeInspector` / `PreviewModeBanner` / `PortalActivityChart` | [App.tsx](file:///d:/Project/axentra/forge_axentra/static/admin-ui/src/App.tsx) | Shipped in `forge_axentra/static/admin-ui/src/`. |
| Client Portal flows (`Login`, `Home`, `Search`, `Article`, `Assistant`, `Requests`, `RequestSuccess`) | [frontend_axentra/src/features](file:///d:/Project/axentra/frontend_axentra/src/features) | Shipped in `frontend_axentra/src/features/`. |
| Single PostgreSQL visibility filter (`EXISTS` for `aud-all` or matching org + `NOT EXISTS` for `aud-internal`) | [audienceFilter.service.js](file:///d:/Project/axentra/backend_axentra/src/services/audienceFilter.service.js) | Shipped; enforces default-deny before returning rows or LLM context. |
| Automated leak-isolation, security, and FIT verification tests | [audienceFilter.test.js](file:///d:/Project/axentra/backend_axentra/tests/audienceFilter.test.js), `securityQ01.test.js`, `fit.test.js` | Shipped Node test suite under `backend_axentra/tests/`. |
| Demo personas, organizations, and 8 English seeded articles (`Nusa Support`, `PT Alfa`, `PT Beta`, `PT Gamma`; Bima Pratama, Cici Wulandari, Dodi Santoso, Rina Kusuma) | [demo.service.js](file:///d:/Project/axentra/backend_axentra/src/services/demo.service.js), [JUDGING_INSTRUCTIONS.md](file:///d:/Project/axentra/docs/JUDGING_INSTRUCTIONS.md) | Live app seed source of truth (4 personas × 8 English articles, incl. `PT Gamma`, `aud-internal`, and unlabeled draft). Note: `audienceFilter.test.js` runs a smaller 7-article Indonesian unit-test fixture. |
| Live deployment URLs | [JUDGING_INSTRUCTIONS.md](file:///d:/Project/axentra/docs/JUDGING_INSTRUCTIONS.md), [manifest.yml](file:///d:/Project/axentra/forge_axentra/manifest.yml) | Portal: `https://axentra.a3flow.studio/portal/<slug>/login`; Backend: `https://axentra-backend-0kv9.onrender.com`. |
| Problem gap & judging rules (Codegeist 2026) | [Axentra_Panduan_Lengkap.md](file:///d:/Project/axentra/docs/Axentra_Panduan_Lengkap.md) | No native per-client KB restriction for portal-only JSM customers. |

---

## 6. Master Timeline Overview

| Batch | Composition ID | Master Window | Local Frames | Focus | Primary Criteria |
|---|---|---|---|---|---|
| **1** | `Batch01HookMap` | `0:00.0 – 0:29.6` | `0 – 899` (30s) | Problem hook via MapLibre multi-client network + isolation wall | Impact, Presentation, Design |
| **2** | `Batch02AdminSync` | `0:29.6 – 0:59.2` | `0 – 899` (30s) | Confluence Admin Console, label tagging, org code mapping & Sync | Design, Technological Implementation |
| **3** | `Batch03SplitProof` | `0:59.2 – 1:28.8` | `0 – 899` (30s) | Side-by-side Alfa vs. Beta `"VPN"` search + identical **`Guide unavailable`** URL test | Innovation, Tech, Impact |
| **4** | `Batch04BilingualAI` | `1:28.8 – 1:58.4` | `0 – 899` (30s) | Grounded Indonesian AI answer w/ EN translation strip vs. Beta zero-leakage block | Innovation, Design |
| **5** | `Batch05EscalationPreview` | `1:58.4 – 2:28.0` | `0 – 899` (30s) | One-click JSM escalation, live queue ticket, View as Client & Overview | Tech, Design, Impact |
| **6** | `Batch06Architecture` | `2:28.0 – 2:57.6` | `0 – 899` (30s) | Pure motion: Forge Remote + FIT (`401`), SQL `ShieldGate`, `4×8` leak matrix | Technological Implementation |
| **7** | `Batch07ScaleOutro` | `2:57.6 – 3:27.6` | `0 – 899` (30s) | MapLibre scale pullback (3 → 18+ arcs), 3 pillars, brand resolve | Potential Impact, Presentation |

*Transitions:* Adjacent batches join via `12f` (`0.4s`) `MOTION.transition` overlaps (`7 × 900 − 6 × 12 = 6,228` frames = **`3:27.6`**).

---

## 7. Detailed 7-Batch Storyboard (Production-Ready Spec)

### Batch 1 — `Batch01HookMap` (*The Multi-Client Trap*)
- **Local duration:** `30.0s` (`900` frames @ `30 fps`) · **Clips:** None (pure Remotion + `MapLibreNetworkPlate`)
- **Illustrative MSP demo geography** *(not real customer offices)*: `Nusa Support` hub Jakarta `[106.8456, -6.2088]` · `PT Alfa` Surabaya `[112.7521, -7.2575]` · `PT Beta` Singapore `[103.8198, 1.3521]` · `PT Gamma` Bandung `[107.6191, -6.9175]`

| Shot | Time & Frames | Copy & Typography Tier | Motion Preset, Camera & Composition | Asset / Evidence | SFX Cue (`public/sfx/`) |
|---|---|---|---|---|---|
| 1.1 | `0:00–0:04` (`0–119`) | *(Pure mark — no text)* | **`MOTION.cinematicReveal`** (`22f`): `Axentra-dark.svg` scales `0.90 → 1.00` with subtle Teal radial rim pulse. Gentle hero drift (`1.00 → 1.04`, `90f`), iris reveal out (`12f`). | `brand/Axentra-dark.svg` | `resolve-chord.wav` (`f=6`) |
| 1.2 | `0:04–0:13` (`120–389`) | **`Scene Headline`:** *One IT Team.* / *Three Distinct Clients.* | Static **`MapLibreNetworkPlate`** (zero camera shimmer). **`MOTION.dataFlow`**: 3 `turf.greatCircle` arcs draw sequentially (`30f` each, `24f` stagger) to **PT Alfa** (Teal), **PT Beta** (Indigo), **PT Gamma** (Sand). **`UI Callout Pill`** badges pop via `MOTION.uiTactile`; headline holds `≥ 90f`. | `remotion-maps` (MapLibre + Turf), `JUDGING_INSTRUCTIONS.md` | `chip-tick.wav` ×3 (pitch step `0.96, 1.02, 1.08`) |
| 1.3 | `0:13–0:21` (`390–629`) | **`Scene Headline`:** *One Confluence Space.* / *Confidential Per Client.* | Map dims under Navy veil (`0.38` opacity). **`MOTION.cinematicReveal`** (`20f`): Confluence doc stack lifts center-screen showing 3 `Mono Technical` strips (`VPN Config — Alfa`, `Maintenance — Beta`, `SLA Terms — Gamma`), `10f` stagger, `≥ 75f` reading hold. | `Axentra_Panduan_Lengkap.md` §2 | `glass-whoosh.wav` (`f=392`) + `ui-tap.wav` (`f=430`) |
| 1.4 | `0:21–0:26` (`630–779`) | **`Scene Headline`:** *Zero Native Isolation.* | **`MOTION.dataFlow`**: 3 strips advance toward a single **JSM Portal** gate and meet a `#F43F5E` hairline wall; spring deflect spawns subtle faded duplicate stacks (`≤ 2` ghost layers). Hold `60f`. | Gap evidence (`Axentra_Panduan_Lengkap.md` §2) | `shield-block.wav` (`f=662`) |
| 1.5 | `0:26–0:30` (`780–899`) | **`Hero Display`:** *Meet Axentra.* · **`Beat Subhead`:** *Isolated KB Portal for Confluence & JSM* | Red wall clears; Royal/Teal divider sweeps (`MOTION.cinematicReveal`, `20f`), locking the 3 strips into clean color lanes. Settles flat with `Axentra-dark.svg` lockup (`≥ 54f` hold) into `12f` dissolve. | `brand/Axentra-dark.svg` | `sync-chime.wav` (`f=805`) + `glass-whoosh.wav` (`f=884`) |

**Reserved VO Script (Deferred — 67 words, ~27s):**
> *"Every IT service provider hits the same wall. One team, one Confluence space, and multiple clients—each with confidential guides. Yet Jira Service Management offers no native way to isolate portal articles per client organization. Creating separate spaces and projects for every customer quickly becomes unmanageable. Meet Axentra: a single, zero-leakage client portal built natively on Atlassian Forge, Confluence, and Jira Service Management."*

---

### Batch 2 — `Batch02AdminSync` (*Admin Labels & Sync*)
- **Local duration:** `30.0s` (`900` frames @ `30 fps`) · **Clips:** `public/clips/b2_admin_labels_sync.mp4` (`20–25s`, viewport-only, EN)

| Shot | Time & Frames | Copy & Typography Tier | Motion Preset, Camera & Composition | Asset / Evidence | SFX Cue (`public/sfx/`) |
|---|---|---|---|---|---|
| 2.1 | `0:00–0:05` (`0–149`) | **`Scene Headline`:** *Inside Confluence.* / **`Beat Subhead`:** *Zero extra admin login* | `BrowserFrame3D` enters at `rotateY: -7deg, rotateX: 3deg` (`MOTION.cameraGlide`, `22f`), settling strictly to **`0deg` reading lock**. URL pill (`Mono Technical`): `your-site.atlassian.net/wiki/.../axentra-admin`. Hold `≥ 72f`. | `b2_admin_labels_sync.mp4` (`Overview` / `Setup wizard`) | `glass-whoosh.wav` (`f=4`) |
| 2.2 | `0:05–0:15` (`150–449`) | **`Scene Headline`:** *Tag With Simple Labels.* · **`Mono Technical`** chips | **`SpotlightZoomRig`** glides (`MOTION.cameraGlide`, `22f`) to `1.28×` on **Knowledge base** rows, then locks. Five `AudienceChip` pills spring in (`MOTION.uiTactile`, `8f` stagger) along right rail outside bottom `120px` lane: `aud-all`, `aud-org-alfa`, `aud-org-beta`, `aud-internal`, `Unlabeled` (`Default Deny`). Hold `≥ 120f`. | `b2_admin_labels_sync.mp4` + `AudienceChip` | `chip-tick.wav` ×5 (staggered `0.96–1.08` rate) |
| 2.3 | `0:15–0:22` (`450–659`) | **`Scene Headline`:** *Map JSM Organizations.* · **`UI Callout Pill`:** `PT Alfa → alfa` | **`MOTION.cameraGlide`** (`20f`) reframes to `1.30×` on **Audience** tab org-code column (`alfa`, `beta`, `gamma`), locked flat `0deg` with `1.5px` Royal focus outline. Hold `≥ 96f`. | `b2_admin_labels_sync.mp4` (`AudiencePage`) | `ui-tap.wav` (`f=454`) |
| 2.4 | `0:22–0:30` (`660–899`) | **`Scene Headline`:** *One Sync.* / **`UI Callout Pill`:** `8 Articles · 3 Orgs · Default Deny` | **`SpotlightZoomRig`** pushes to `1.42×` (`MOTION.cameraGlide`, `20f`) on **Sync** button. Click triggers crisp Teal ring ripple (`MOTION.uiTactile`, `16f`) and status badge flip. Settle `0deg`, hold `≥ 90f`. | `b2_admin_labels_sync.mp4` | `ui-tap.wav` (`f=708`) + `sync-chime.wav` (`f=760`) |

**Reserved VO Script (Deferred — 66 words, ~27s):**
> *"Setup happens right inside Confluence through Axentra's Forge Admin Console—no separate login required. Admins simply tag Confluence pages with lightweight audience labels: aud-all for public guides, aud-org codes for specific clients, and aud-internal for staff-only runbooks. Anything left unlabeled stays hidden by default. Map each JSM organization to its code, click Sync, and Axentra pulls your knowledge base securely into its isolated index."*

---

### Batch 3 — `Batch03SplitProof` (*Split-Screen Proof: Alfa vs. Beta*)
- **Local duration:** `30.0s` (`900` frames @ `30 fps`) · **Clips:** `b3_login_demo.mp4`, `b3_alfa_vpn.mp4`, `b3_beta_vpn.mp4`, `b3_beta_404.mp4` (viewport-only, EN)

| Shot | Time & Frames | Copy & Typography Tier | Motion Preset, Camera & Composition | Asset / Evidence | SFX Cue (`public/sfx/`) |
|---|---|---|---|---|---|
| 3.1 | `0:00–0:05` (`0–149`) | **`Scene Headline`:** *Passwordless Sign-In.* | `BrowserFrame3D` enters `rotateY: 6deg → 0deg` (`MOTION.cameraGlide`, `18f`) showing `/portal/nusa/login` & **Demo access** card (`Bima Pratama`, `Cici Wulandari`). Highlight ring taps both personas (`MOTION.uiTactile`). Hold `≥ 66f`. | `b3_login_demo.mp4` | `ui-tap.wav` (`f=88`) + `glass-whoosh.wav` (`f=138`) |
| 3.2 | `0:05–0:19` (`150–569`) | **`UI Callout Pill`:** `Bima · PT Alfa` (L) / `Cici · PT Beta` (R) · **`Mono Technical`:** `Query: "VPN"` | **Split-Screen Reading Lock:** Two `0deg` flat `868px` frames (`48px` gutter, `68px` outer margins). Synchronized search `"VPN"`. Left highlights **`Alfa office VPN setup`** (`PT Alfa`) + public guides; right shows zero Alfa items. Camera locked entire hold (`≥ 180f`). | `b3_alfa_vpn.mp4`, `b3_beta_vpn.mp4` (`demo.service.js`) | `chip-tick.wav` (keystroke) + `sync-chime.wav` (`f=340`) |
| 3.3 | `0:19–0:27` (`570–809`) | **`Scene Headline`:** *Direct URL Attempt?* · **`UI Callout Pill`:** `Matches Non-Existent URL` | Left pane slides off (`MOTION.cameraGlide`, `20f`); right pane centers flat `0deg`. Simulated URL typing enters Alfa's article ID in `BrowserFrame3D`'s `Mono Technical` address pill; **`SpotlightZoomRig`** pushes gently (`1.22×`) onto real **`Guide unavailable`** card (*"This guide does not exist or is restricted to another organization."*). Hold `≥ 110f`. | `b3_beta_404.mp4` (`en.json` `notFoundTitle`) | `ui-tap.wav` (`f=645`) + `shield-block.wav` (`f=682`) |
| 3.4 | `0:27–0:30` (`810–899`) | **`Scene Headline`:** *Zero Leakage.* / **`Beat Subhead`:** *Zero existence hints* | Navy scrim dims edges around `Guide unavailable` card; crisp Teal shield hairline pops (`MOTION.uiTactile`). Hold `≥ 54f` to `12f` transition. | Kinetic lockup + shield glyph | `sync-chime.wav` (`f=824`) |

**Reserved VO Script (Deferred — 66 words, ~27s):**
> *"Clients sign in through a one-time email magic link—or judges can use one-click demo access. Now watch the exact same search from two clients side by side. Bima at PT Alfa searches for VPN and sees Alfa's private setup guide alongside public articles. Cici at PT Beta sees zero Alfa content. Even guessing Alfa's direct article URL shows the exact same Guide unavailable screen—no leakage, no hints."*

---

### Batch 4 — `Batch04BilingualAI` (*Scoped Bilingual AI*)
- **Local duration:** `30.0s` (`900` frames @ `30 fps`) · **Clips:** `b4_alfa_ai_id.mp4`, `b4_beta_ai_block.mp4` (viewport-only, EN UI chrome; ID chat content)

| Shot | Time & Frames | Copy & Typography Tier | Motion Preset, Camera & Composition | Asset / Evidence | SFX Cue (`public/sfx/`) |
|---|---|---|---|---|---|
| 4.1 | `0:00–0:04` (`0–119`) | **`Scene Headline`:** *Scoped AI Assistant.* · **`Beat Subhead`:** *Replies in any language* | Teal chat glyph settles into `BrowserFrame3D` (`rotateX: 3deg → 0deg`, `MOTION.cameraGlide`, `20f`) showing **Bima · PT Alfa** `AssistantPage`. Frame leaves bottom `120px` caption lane completely clear. | `b4_alfa_ai_id.mp4` | `glass-whoosh.wav` (`f=4`) |
| 4.2 | `0:04–0:17` (`120–509`) | **`UI Callout Pill`:** `EN / ID Auto-Match` · **`EN Translation` pill** *(always visible, even with `showCaptions: false`)* | **`SpotlightZoomRig`** pushes (`1.30×`, `MOTION.cameraGlide`, `22f`) onto Bima's Indonesian prompt (*"Bagaimana cara setting VPN kantor Alfa?"*) then pans gently to the grounded reply + clickable source chip (`Alfa office VPN setup`), locked `0deg`. Bottom `EN Translation` pill displays English gist (`"How do I set up the Alfa office VPN?"` → reply summary) keeping `≤ 62` chars/line. Hold `≥ 135f`. | `b4_alfa_ai_id.mp4` (`AssistantPage`) | `ui-tap.wav` (`f=170`) + `sync-chime.wav` (`f=330`) |
| 4.3 | `0:17–0:26` (`510–779`) | **`Scene Headline`:** *Cross-Client Prompt?* · **`Beat Subhead`:** *Blocked before the LLM* | Horizontal `36px` slide + fade (`MOTION.transition`, `12f`) to **Cici · PT Beta** (`0deg` locked). Cici asks about Alfa's VPN; restrained Teal shield halo sweeps response card as assistant reports no relevant information found. Hold `≥ 110f`. | `b4_beta_ai_block.mp4` | `ui-tap.wav` (`f=558`) + `shield-block.wav` (`f=638`) |
| 4.4 | `0:26–0:30` (`780–899`) | **`Mono Technical`:** `Allowed Context → LLM` vs. `Alfa Private ✕` | Minimal horizontal split bar settles beneath the frame (`MOTION.cinematicReveal`, `16f`) inside safe margins. Hold `≥ 60f`. | Minimal motion bar | `chip-tick.wav` (`f=802`) |

**Reserved VO Script (Deferred — 67 words, ~27s):**
> *"Axentra's assistant answers questions in the client's own language—English or Indonesian—grounded strictly in articles that client is allowed to see. When Bima asks in Indonesian about PT Alfa's VPN, he gets an accurate answer with clickable source chips. When Cici at PT Beta asks the exact same question, the answer is empty—because unauthorized articles are filtered out in PostgreSQL before context ever reaches the model."*

---

### Batch 5 — `Batch05EscalationPreview` (*JSM Escalation & View as Client*)
- **Local duration:** `30.0s` (`900` frames @ `30 fps`) · **Clips:** `b5_jsm_escalation.mp4`, `b5_jsm_queue.mp4`, `b5_admin_preview_overview.mp4` (viewport-only, EN)

| Shot | Time & Frames | Copy & Typography Tier | Motion Preset, Camera & Composition | Asset / Evidence | SFX Cue (`public/sfx/`) |
|---|---|---|---|---|---|
| 5.1 | `0:00–0:10` (`0–299`) | **`Scene Headline`:** *Unanswered?* / *One-Click JSM Request.* · **`Mono Technical`** pill: `SUP-xxx` | `BrowserFrame3D` settles `0deg`. **`SpotlightZoomRig`** glides (`1.34×`, `MOTION.cameraGlide`) onto **`Need human support? Open a request`** → auto-filled summary → **`Submit request`**. Glass key badge (`SUP-xxx`, matching real ticket) springs in (`MOTION.uiTactile`). Hold `≥ 60f`. | `b5_jsm_escalation.mp4` (`AssistantPage` → `RequestSuccessPage`) | `ui-tap.wav` (`f=92`) + `sync-chime.wav` (`f=228`) |
| 5.2 | `0:10–0:18` (`300–539`) | **`Scene Headline`:** *Live in JSM Agent Queue.* | `BrowserFrame3D` enters `rotateY: -6deg → 0deg` (`MOTION.cameraGlide`, `18f`) showing JSM queue. Spotlight (`1.28×`) locks onto the newly created customer ticket row and reporter. Hold `≥ 96f`. | `b5_jsm_queue.mp4` | `glass-whoosh.wav` (`f=304`) + `ui-tap.wav` (`f=372`) |
| 5.3 | `0:18–0:26` (`540–779`) | **`Scene Headline`:** *Verify With View as Client.* · **`UI Callout Pill`:** `PT Alfa ↔ PT Beta` | Restrained `12f` dissolve to Confluence **Axentra Admin** (`0deg` locked). **`SpotlightZoomRig`** (`1.25×`) tracks `PreviewModeBanner` toggling **PT Alfa** → **PT Beta** with live scope feedback. Hold `≥ 90f`. | `b5_admin_preview_overview.mp4` (`AudiencePage` / `ScopeInspector`) | `ui-tap.wav` (`f=620`) + `sync-chime.wav` (`f=650`) |
| 5.4 | `0:26–0:30` (`780–899`) | **`Scene Headline`:** *Track Deflection & Gaps.* | Smooth zoom-out (`1.25× → 1.08×`, `MOTION.cameraGlide`, `22f`) onto **Overview** (`PortalActivityChart` & KPIs), holding `≥ 54f` before cross-dissolve into Batch 6's dark engine stage. | `b5_admin_preview_overview.mp4` (`OverviewPage`) | `glass-whoosh.wav` (`f=876`) |

**Reserved VO Script (Deferred — 67 words, ~27s):**
> *"When the knowledge base doesn't have an answer, escalation takes one click. The conversation summary carries straight into a Jira Service Management request, appearing live in your agent queue with the right customer attached. Back in Confluence, admins can audit permissions anytime using View as Client to preview Alfa versus Beta in real time—and track portal activity, unanswered questions, and deflection right from the Overview dashboard."*

---

### Batch 6 — `Batch06Architecture` (*The Default-Deny Engine — Pure Motion*)
- **Local duration:** `30.0s` (`900` frames @ `30 fps`) · **Clips:** None (100% custom Remotion motion graphics + real SQL/test facts)

| Shot | Time & Frames | Copy & Typography Tier | Motion Preset, Camera & Composition | Asset / Evidence | SFX Cue (`public/sfx/`) |
|---|---|---|---|---|---|
| 6.1 | `0:00–0:09` (`0–269`) | **`Scene Headline`:** *Forge Remote + FIT Security* · **`Mono Technical`:** `401 Unauthorized` | Clean horizontal rail (`Confluence / JSM` → `Forge App` → `Axentra Backend`). **`MOTION.dataFlow`** linear transport carries 2 signed packets: valid **FIT JWT + `appSystemToken`** lights verifier ring Teal and passes; forged packet turns `#F43F5E` and deflects downward (`spring` impulse) with crisp **`401 Unauthorized`** badge. Hold `≥ 60f`. | `manifest.yml`, `verifyFit.js`, `fit.test.js` | `sync-chime.wav` (`f=126`) + `shield-block.wav` (`f=208`) |
| 6.2 | `0:09–0:21` (`270–629`) | **`Scene Headline`:** *One Filter. Zero Bypass.* · **`Mono Technical` (`20px`):** real SQL filter | **Hero Engine Metaphor:** Subtle drift (`1.00 → 1.04`). Center **`ShieldGate`** glows Teal with compact real SQL (`EXISTS (audience_type = 'all' OR client_org_id = ANY($3)) AND NOT EXISTS (audience_type = 'internal')`). Six labeled packets stream in for **Cici · PT Beta**: `aud-all` & `aud-org-beta` glide smoothly into `LLM Context`; `aud-org-alfa`, `aud-org-gamma`, `aud-internal`, `Unlabeled` physically deflect downward *before* the LLM. Hold `≥ 90f` at peak readability. | `audienceFilter.service.js` | `chip-tick.wav` (pass) + `shield-block.wav` (deflect, staggered cleanly) |
| 6.3 | `0:21–0:30` (`630–899`) | **`Scene Headline`:** *Automated Leak-Test Suite* · **`UI Callout Pill`:** `CI Verified · 0 Leaks` | **`MOTION.cinematicReveal`** shifts smoothly into flat `0deg` **`LeakMatrixGrid`** (`4` personas × `8` live seeded English articles from `demo.service.js`: `PT Alfa`, `PT Beta`, `PT Gamma`, `Rina (Alfa + Beta)` × `Password reset`, `API v2 guide`, `Alfa VPN`, `Beta maint.`, `Gamma SLA`, `Warehouse`, `Internal notes`, `New draft`). Cells stamp left-to-right via `MOTION.uiTactile` (`3f` stagger, `Internal notes` & `New draft` blocked for all 4 rows). Final badge holds `≥ 66f`. | `demo.service.js`, `audienceFilter.test.js` | `chip-tick.wav` (light cascade) + `sync-chime.wav` (`f=810`) |

**Reserved VO Script (Deferred — 70 words, ~28s):**
> *"Under the hood, Axentra is built for real security—not a thin wrapper. Every Forge Remote call verifies Atlassian's signed FIT identity token before touching tenant data. Portal search, direct article views, admin previews, and AI context all pass through one PostgreSQL default-deny query. Unauthorized and internal articles are physically excluded before anything reaches the model—verified continuously by automated leak tests across every client and multi-org combination."*

---

### Batch 7 — `Batch07ScaleOutro` (*Scale & Brand Resolve*)
- **Local duration:** `30.0s` (`900` frames @ `30 fps`) · **Clips:** None (pure Remotion + `MapLibreNetworkPlate`)

| Shot | Time & Frames | Copy & Typography Tier | Motion Preset, Camera & Composition | Asset / Evidence | SFX Cue (`public/sfx/`) |
|---|---|---|---|---|---|
| 7.1 | `0:00–0:10` (`0–299`) | **`Scene Headline`:** *1 Confluence Space. 1 JSM Project.* / **`Beat Subhead`:** *Scale cleanly to every client* | Static wider regional `MapLibreNetworkPlate` (zero camera shimmer). Starts with the 3 original arcs (`PT Alfa`, `PT Beta`, `PT Gamma`), then **`MOTION.dataFlow`** fans out 18+ glowing Royal/Teal/Indigo `turf.greatCircle` arcs converging on a single hub *(illustrative scaling vision, no fabricated customer count)*. Hold `≥ 75f`. | `remotion-maps` (MapLibre + Turf) | `glass-whoosh.wav` (`f=12`) + `chip-tick.wav` ×3 (subtle) |
| 7.2 | `0:10–0:20` (`300–599`) | **`UI Callout Pill` / Bento:** `Default-Deny Isolation` · `Native Forge + JSM` · `5-Minute Setup` | Map recedes cleanly beneath Navy veil. Three dark-glass bento cards rise (`MOTION.cinematicReveal`, `8f` stagger) with hairline Royal/Teal/Indigo accents and minimal animated line glyphs (shield, bridge, bolt). Max `2–3` words beneath each title. Hold `≥ 135f`. | `JUDGING_INSTRUCTIONS.md`, `Axentra_Panduan_Lengkap.md` | `chip-tick.wav` ×3 (calibrated settle) |
| 7.3 | `0:20–0:30` (`600–899`) | **`Hero Display`:** *Axentra* · **`Beat Subhead`:** *Zero-Leakage Client KB for Atlassian* · **`Mono Technical`:** `Codegeist 2026 · Apps for Business Teams · axentra.a3flow.studio` | Cards clear smoothly (`MOTION.cinematicReveal`, `18f`). **`Axentra-dark.svg`** scales `0.94 → 1.00` center-stage with subtle Royal/Teal sheen sweep; metadata locks neatly inside safe margins. Completely calm final **`≥ 90f` (3s)** hold with `30f` audio fade-out. | `brand/Axentra-dark.svg`, `JUDGING_INSTRUCTIONS.md` | `resolve-chord.wav` (`f=612`) |

**Reserved VO Script (Deferred — 63 words, ~26s):**
> *"Stop duplicating Confluence spaces and JSM projects for every customer. With Axentra, one knowledge base and one service desk cleanly serve every client organization—with zero leakage, bilingual AI grounded in real permissions, and one-click escalation back to JSM. Set up in five minutes through our native Forge Admin Console. Try the live demo today at axentra dot a3flow dot studio."*

---

## 8. Screen Recording Capture Spec (Real Clips for `video_axentra/public/clips/`)

Use these settings for every recording so footage integrates cleanly inside `BrowserFrame3D`:
- **Framing:** Record **viewport-only** (no OS window chrome, browser tab strip, or bookmarks bar) so `BrowserFrame3D` never creates double chrome or exposes personal Atlassian site domains/avatars on public YouTube. In Batch 3 Shot 3.3, direct article URL entry is animated inside `BrowserFrame3D`'s own clean address pill.
- **UI language:** Record Batches 2, 3, 4 (UI chrome), and 5 in **English (`en`)** so every button label and spotlight callout matches the narration. Only Bima's chat prompt and AI reply inside Batch 4 are in **Indonesian** (with the permanent English translation pill).
- **Resolution & FPS:** `1920 × 1080` (or `1440 × 900`), **100% browser zoom**, `30` or `60 fps`, `.mp4` (H.264).
- **Browser hygiene:** Clean incognito/demo window, no personal browser extensions visible, light mode enabled, smooth deliberate cursor movement (pause `0.5–1s` on key states before clicking).
- **No editing needed inside screen recorder:** Remotion handles trimming, speed, zoom, and overlays. Raw audio is automatically muted on Bus 4.

| Filename | Batch | Target Length | Screen & Exact Action to Record |
|---|---|---|---|
| `b2_admin_labels_sync.mp4` | 2 | `20–25s` | Confluence → **Axentra Admin**: open **Knowledge base** (scroll past `aud-all`, `aud-org-alfa`, `aud-org-beta`, `aud-internal`, unlabeled row) → click **Audience** tab (show org codes `alfa`, `beta`, `gamma`) → click **Sync** and wait for summary. |
| `b3_login_demo.mp4` | 3 | `6–8s` | Open `https://axentra.a3flow.studio/portal/<slug>/login` showing magic link input + **Demo access** card (`Bima Pratama`, `Cici Wulandari`). Hover over Bima, then click. |
| `b3_alfa_vpn.mp4` | 3 | `10–14s` | Signed in as **Bima Pratama (PT Alfa)**: type `VPN` in search, press Enter, let results load clearly (`Alfa office VPN setup` + public guides). |
| `b3_beta_vpn.mp4` | 3 | `10–14s` | Signed in as **Cici Wulandari (PT Beta)**: type `VPN` in search, press Enter, let results load clearly (zero PT Alfa articles). |
| `b3_beta_404.mp4` | 3 | `8–10s` | Signed in as **Cici Wulandari (PT Beta)**: navigate to PT Alfa's article URL directly and hold on the **`Guide unavailable`** screen for 2–3 seconds. |
| `b4_alfa_ai_id.mp4` | 4 | `12–16s` | Signed in as **Bima Pratama (PT Alfa)** on **Assistant** (EN UI chrome): ask in Indonesian (*"Bagaimana cara setting VPN kantor Alfa?"*), wait for grounded Indonesian reply + clickable source chip, hover the chip. |
| `b4_beta_ai_block.mp4` | 4 | `10–12s` | Signed in as **Cici Wulandari (PT Beta)** on **Assistant**: ask about PT Alfa's VPN, wait for the safe *"no relevant information found"* reply, hold 2 seconds. |
| `b5_jsm_escalation.mp4` | 5 | `10–14s` | From an unanswered assistant chat → click **`Need human support? Open a request`** → pause on auto-filled summary → click **`Submit request`** → hold on success screen showing the real JSM issue key (`SUP-xxx`). |
| `b5_jsm_queue.mp4` | 5 | `8–10s` | Open the real JSM agent queue showing the newly created customer ticket; briefly click/highlight it. |
| `b5_admin_preview_overview.mp4` | 5 | `12–16s` | Confluence **Axentra Admin** → **Audience** (`View as client` / `PreviewModeBanner` toggle from **PT Alfa** to **PT Beta**) → click **Overview** tab showing `PortalActivityChart` & KPIs. |

*(While clips are still being recorded, every batch renders cleanly using its annotated `ClipSlot` stand-in, and dropping a real `.mp4` into `video_axentra/public/clips/` updates Studio immediately.)*

---

## 9. Isolated Remotion Workspace & Technical Plan Notes

- **Workspace path:** `d:\Project\axentra\video_axentra\` — fully isolated `package.json`, lockfile, and `node_modules` (never touches `frontend_axentra`, `backend_axentra`, or `forge_axentra`).
- **Assets inside `video_axentra/public/`:**
  - `brand/Axentra-dark.svg` (white-ink dark-stage copy derived from `frontend_axentra/public/Axentra.svg`, keeping `#06BBD6` cyan accent)
  - `clips/*.mp4` (10 real recordings per Section 8)
  - `sfx/` — 6-asset palette: `ui-tap.wav`, `chip-tick.wav`, `glass-whoosh.wav`, `sync-chime.wav`, `shield-block.wav`, `resolve-chord.wav`
  - `audio/` *(empty during batch phase; reserved for final `voiceover.wav` and `music.mp3`)*
- **Remotion Studio editable Zod props (shared schema):**
  - `clips`: relative file paths for each batch's video slots
  - `sfxVolume` (default `0.7`)
  - `voSrc` (optional string, default `""`), `voVolume` (default `1.0`)
  - `musicSrc` (optional string, default `""`), `musicVolume` (default `0.28`), `musicDuckVolume` (default `0.16`)
  - `masterFadeInFrames` (default `10`), `masterFadeOutFrames` (default `30`)
  - `showCaptions` (boolean, default `false` during SFX-only batch stage; Batch 4's EN translation pill always stays visible)
  - `portalUrl` (default `"axentra.a3flow.studio"`)
  - `brandColors` (Navy `#101C36`, Royal `#315CEB`, Teal `#37C9D0`)
- **Rendering & QA notes:**
  - Verify current Remotion v4.0.550 APIs via `remotion-docs` before writing code (`<TransitionSeries>`, `<OffthreadVideo>`, `@remotion/google-fonts/Manrope`, `@remotion/google-fonts/JetBrainsMono`, `useDelayRender`).
  - Render `Batch01HookMap`, `Batch07ScaleOutro`, and `MasterCodegeistFilm` with `--gl=angle` for deterministic MapLibre WebGL capture.
  - Export each batch versioned (e.g., `out/batch-01-v1.mp4`) and inspect still frames at start, mid-shot, transition seams, and end frame before moving to the next batch.

### Decisions Made Here (Our Calls — Flag for User Check)
1. **7 batches × 30s (`3:27.6` master after 12-frame overlaps)** — hits the sweet spot for Codegeist judges (well under 5:00 while covering every judging criterion cleanly).
2. **MapLibre dark basemap + static plate with animated GeoJSON arcs** — guarantees zero API key requirements, zero tile shimmer during headless rendering, and crisp contrast under the Dark Navy stage.
3. **Illustrative SEA coordinates** (`Jakarta` → `Surabaya`, `Singapore`, `Bandung` in Batch 1, widening regionally in Batch 7) — grounds the `Nusa Support` demo story visually without inventing real customer locations.
4. **Standalone `video_axentra/` workspace** — skips `remotion-saas` app embedding so the hackathon submission repo stays lean and build pipelines stay unaffected.
5. **10 short focused clip files** instead of 1 long recording — lets us speed-ramp, spotlight-zoom, and swap individual shots without re-recording the whole demo.
6. **Dark-stage logo copy (`Axentra-dark.svg`)** — recolors `#051B3E` → `#FFFFFF` only inside `video_axentra/public/brand/` so the logo reads crisply on `#101C36` without modifying the production app asset.
7. **Baked-in English translation pill in Batch 4** — keeps the Indonesian AI demo accessible to Codegeist judges even while `showCaptions` defaults to `false` during SFX-only batch iteration.
8. **Viewport-only recordings + English UI locale** — eliminates double browser chrome, protects real Atlassian site domains/avatars, and keeps every on-screen button label synced to `en.json` and the reserved narration.
9. **Grounded `demo.service.js` + `en.json` + `verifyFit.js` copy** — uses the exact 8 seeded English articles (incl. `PT Gamma`), real `"Guide unavailable"` screen copy, and real `401 Unauthorized` FIT status.
10. **Strict zero-tilt reading lock + `1.50×` zoom cap + `120px` bottom safe lane** — prevents motion from compromising product readability, matching the Cinematic Product Demo benchmarks.

### Left to the Builder
- Fine-tuning exact millisecond onset offsets of SFX hits inside each shot window once real `.mp4` clip trims are locked.
- Selecting and verifying a free MapLibre dark vector style URL (and checking current attribution terms before rendering).
- Synthesizing or sourcing the 6 royalty-free `.wav` UI SFX files matching the exact levels/durations in Section 4.5.
- Exact `SpotlightZoomRig` `(x, y, scale)` coordinates once the user's real `.mp4` screen captures are dropped into `public/clips/`.
