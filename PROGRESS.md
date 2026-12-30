# Atelier Flora — Session Progress & Architecture Log

**Last Updated:** 2026-12-30
**Project:** Atelier Flora — Interactive Bouquet Composer (`h:\Coding\Web Dev\bouquet-studio`)
**Inspiration:** `https://www.digibouquet.com`

---

## December 30 — Untinted foliage plates

- Added one public-domain view each for baby’s breath (Otto Wilhelm Thomé, 1885) and eucalyptus (Walter Hood Fitch, 1847). The drawer and recipe now identify Fitch’s species as *Eucalyptus macrocarpa*. The existing credits dialog reads both new manifest records.
- Run `python scripts/build_plates.py --foliage-only` with the two loose JPEGs in `assets/plates-candidates/`. Both match `sources.txt` and are absent from `candidates.json`. The builder pins their dimensions and SHA-256 hashes, isolates the flowering Gypsophila stem and extends the upper-left eucalyptus shoot with its own engraved stem texture.
- Each `tintable: false` view uses one transparent WebP. The drawer and shared scene use the decoded base directly, with SVG recovery on failure. The measured anchors at (233, 1320) and (289, 1300) map to (220, 445). Stage, print and PNG retain the same seeded fan and wrap pocket.
- Verified all 18 original WebPs against Git by SHA-256. A repeat selective build was byte-identical. All modified JS files passed `node --check` and `node scripts/verify.mjs` passed with foliage coverage.
- Antigravity’s preview was unavailable. The in-app browser showed clean edges on Warm Cotton (#F6F3EC), the requested slate (#273034) and the existing Slate preset (#2F3834). Inspected bare stems, drawer thumbnails, Plate Credits, forced decode failure and both 1200 × 1540 PNGs. The Morning Blush stage and print canvases matched pixel for pixel.

## December 16 — Botanical plate integration

- The manifest lists nine credited plate pairs. Seeded Classic views use 14953049 and 8672049, Garden Cup uses 8670071 and 8676079, and Tulip uses 21346665, 21346664 and 21346661. Keep these ordered lists stable for shared bouquets. The two pale spray views stay outside the rotation.
- `scripts/build_plates.py` measures nine luminance percentiles on each encoded petal mask and checks the lower stem anchor against the base alpha. Loose scans in the staging folder await individual tracing and provenance review.
- `plates.js` decodes active pairs on demand, maps the median to the chosen swatch through an OKLab watercolor ramp and caches up to 18 tinted canvases at 240 or 960 pixels high. SVGs cover baby’s breath, eucalyptus and unavailable artwork.
- `scene.js` seats mirrored and scaled stems at (220, 445) and paints the stage, print and PNG with shared pocket clipping, layer order and shadows. A low-resolution alpha map supports direct selection through gaps. The credits dialog lists the collection, while the print colophon uses only successfully drawn plates.
- `node scripts/verify.mjs` covers the manifest, WebP headers, seeded views, ramps, LRU eviction, binding transforms, credits and static allowlist alongside the previous checks. Headless Chrome previews covered all four studies, mobile Keepsake, pointer dragging, print, PNG and forced decode failure. Firefox, Waterfox and Safari remain unverified.

## December 14 hardening pass

- Separated studio drafts from recipient sessions, moved draft photos to IndexedDB, and stopped syncing draft edits to the address bar.
- Added versioned share links with per-stem seeds, tenth-degree angles, and individual color labels. Kept legacy query readers.
- Added recipient loading, missing, and retry states, a native Polaroid dialog, and explicit photo failure feedback for sharing and PNG downloads.
- Restricted local API exposure, static serving, and upload bounds. The Supabase migration and RPC client ship together. Production migration and live remote verification are pending deployment.

## 1. December 3 upgrades (3D Polaroid Card, Wax Seals, Photo Upload Backend & Sample Studies)

### 1.1 Curated Sample Study Presets & Starter Defaults (`app.js`)
- Kept clean default recipient (`To: Hana`, `From: Atelier Flora`) with zero legacy placeholder names.
- Upgraded **Sample Study** (`#btn-sample` / `#btn-empty-sample`) to cycle sequentially through **4 distinct curated studies**, updating stems, background mat, wrap, ribbon, note, Polaroid caption, and wax seal with a status pill (`Study 1/4: Morning Blush`, `Study 2/4: Midnight Velvet`, `Study 3/4: Sunlit Garden`, `Study 4/4: Ivory Classic`).

### 1.2 3D Flippable Polaroid Keepsake Card & Artisanal Wax Seals (`index.html`, `styles.css`, `arranger.js`, `app.js`)
- Replaced the flat canvas note card with a tactile **Polaroid Keepsake Card** tucked on the right side of the bouquet, with a subtle `Tap card to open & flip` hint in Keepsake Mode.
- **Stage 1 (Pull Out):** Clicking the tucked card lifts and centers the card over a translucent backdrop scrim (`#polaroid-modal`) while keeping the bouquet softly visible behind it (`Flip to Note` / `Flip to Photo` and `Tuck Back` buttons, `Esc` and scrim click close).
- **Stage 2 (CSS 3D Flip):** Springy `perspective: 1200px` / `preserve-3d` / `rotateY(180deg)` flip between:
  - **Front Face:** Attached user photo (`object-fit: cover` with paper vignette) or minimalist SVG botanical stationery crest, plus editable caption and formatted local date strip (e.g. `Dec 3, 2026`).
  - **Back Face:** Botanical stationery note (`To`, message, `From`) stamped with an embossed organic SVG **Wax Seal** (`renderWaxSealSVG()` in `arranger.js` with Crimson Wax, Antique Gold, Sage Wax, Rose Quartz, and Dusty Navy — zero `<circle>` primitives).
- Added client-side `<canvas>` photo compression (max `1080px` JPEG targeting ~150 KB) under Section **04 / Gift Note & Polaroid**, plus caption, date stamp, remove photo, and wax seal swatch controls.
- Upgraded `exportBouquetCardWithPolaroid()` (`1200×1540` PNG export) and `@media print` to render the tilted Polaroid frame (photo or crest + date strip + canvas wax seal) alongside the recipe tray.

### 1.3 Real Photo Upload Backend & Storage Adapter (`server.mjs`, `storage-backend.js`, `.gitignore`)
- Built zero-dependency **`server.mjs`** (`node:http`, `node:fs/promises`, `node:path`, `node:crypto`) listening dual-stack on `http://localhost:8175/` with `POST /api/bouquets`, `GET /api/bouquets/:id`, and `GET /uploads/:filename` storing compressed photos in `data/uploads/` and bouquet JSON in `data/bouquets/` (8-char URL-safe IDs, path-traversal guards, `403` on dotfiles / `data/` / `server.mjs`).
- Added `data/` to `.gitignore`.
- Created **`storage-backend.js`** adapter supporting `localApi` (auto-detected on localhost/LAN), ready-to-configure `supabase` REST + Storage slots, and `?b=` query-string fallback on pure static hosts.
- **Share Link** saves via backend when available and copies a clean `?id=<shortId>` URL that loads the bouquet + uploaded photo directly into **Keepsake Mode** (unless `&edit=1`).

### 1.4 Mobile Portrait Polish (`styles.css`)
- Refined `@media (max-width: 640px)` for crisp mobile portrait presentation: full above-the-fold Keepsake bouquet, sized tucked Polaroid inside stage bounds with zero horizontal overflow, responsive 3D Polaroid modal, and full-width stacked mobile action controls.

---

## 2. Previous Baseline Milestones
- **Botanical Realism & Depth:** Opaque bloom silhouettes, frosted paper-tooth SVG filter, layered contact shadows, `babysBreath` behind focal blooms, per-stem `flipX` / `scale`, no target dots on stems.
- **Arranged Stems & Stacking:** Deterministic `layerOrder` array with adjacent Front/Back moves, sidebar layer manager, in-place inspector editing (`color`, `shape`, `scale`, `flip`, `angle`).
- **Stationery Background Mats:** Cotton, Blush, Sage, Slate, Parchment, Gingham Mat, and `+ Custom Mat` with luminance-aware `is-dark-mat` contrast adaptation.
- **Unified Color System & 3-Layer Wraps:** Built-in & custom flower palettes, 8 wrap styles (including SVG pattern wraps), 6 ribbon ties.

---

## 3. Verification Status
- **JS Syntax Check:** `node --check` passed cleanly on `server.mjs`, `storage-backend.js`, `flowers-svg.js`, `arranger.js`, and `app.js`.
- **Legacy Copy & Circle Audit:** Zero `Clara` matches across source files; zero `<circle>` SVG elements across `index.html`, `flowers-svg.js`, `arranger.js`, and `app.js`.
- **Strict XML & SVG Check:** Validated **47** SVG documents strictly via PowerShell `[xml]` (5 Wax Seals, 7 Wrap backs + 8 Wrap fronts, 6 Ribbons, 12 Roses classic/garden, 6 Tulips, Baby's Breath, Eucalyptus, and the Polaroid botanical crest SVG in `index.html`).
- **Live Server & Upload API Check (`node server.mjs` on `http://localhost:8175/`):** Verified HTTP `200` on `/`, `/index.html`, `/styles.css`, `/flowers-svg.js`, `/arranger.js`, `/app.js`, and `/storage-backend.js`; HTTP `403` on `/server.mjs`, `/.env`, `/.gitignore`, and `/data/fake.json`; and end-to-end `POST /api/bouquets` -> `GET /api/bouquets/:id` -> `GET /uploads/<id>.png` round-trip (`68` bytes PNG verified, `photoDataUrl` stripped from JSON, and temporary test artifacts removed).
- **Supabase Migration, RLS & Live Connection (`atelier-flora`, ref `spatqceluwuksxmurvns`):** Applied migration `create_bouquets_table_and_rls` creating `public.bouquets` (`id text primary key`, `state jsonb not null`, `photo_url text`, `created_at timestamptz not null default now()`, format/object CHECK constraints, RLS enabled, `SELECT` & `INSERT` granted only to `anon`). Confirmed `0` lints on both `security` and `performance` advisors, configured `STORAGE_CONFIG` in `storage-backend.js` with project URL and publishable key (`sb_publishable_...`), removed `x-upsert` on storage upload to match `INSERT`-only bucket RLS, and verified live photo upload + row insert + public fetch + row readback + `401` rejection on `PATCH`/`DELETE`.
- **Console Bugfix & UI Polish (`app.js`, `index.html`, `styles.css`):** Fixed `ReferenceError: getTotalStems is not defined` inside `syncPolaroidAndSealUI()` and `exportBouquetCardWithPolaroid()` (`state.stems.length`), audited all modules for undefined calls, fixed `body.is-keepsake` -> `body.is-keepsake-mode` CSS selectors, added explicit `ATTACH PHOTO` `.field-label` + styled `Choose Photo` upload control with keyboard support, and added an inline SVG data-URI favicon in `index.html` eliminating `/favicon.ico` 404s. Executed headless Node DOM harness (`renderAll()`, 4 Sample Studies, wrap/ribbon/mat switches, Stage 1/2 3D Polaroid flip, Keepsake Mode toggle) and confirmed HTTP `200` on `http://localhost:8175/`.
- **Material Wrap & Matte Ribbon Revamp (`arranger.js`, `scene.js`, `export.js`):** Deepened contrast and baked deterministic fibrous grain, weave ribs, and kraft speckles across all 7 paper wraps (`kraft`, `linen`, `gingham`, `polka`, `newsprint`, `pinstripe`, `charcoal`) so every sleeve holds contrast on both Warm Cotton and Botanical Slate mats. Added softly rounded hand-folded sleeve shoulders, tighter pinched waist skirts, a multi-pleated inner tissue-paper collar behind stems, and aligned `scene.pocket` clipping in `scene.js`. Replaced glossy ribbon gradients with matte woven silk, velvet, gingham, sheer organza, and twisted multi-ply hemp twine with knot gathers and paper cast shadows (`zero <circle>` tags). Removed duplicate Polaroid-corner wax seal in `export.js` (`exportBouquetCardWithPolaroid()`), keeping the single seal beside the bottom archival note. Verified via `node --check`, strict XML check (`31` wrap/ribbon/seal SVGs), `node scripts/verify.mjs`, and headless Chrome CDP renders (`preview-cotton-vs-slate.png`, `preview-additional-wraps.png`, `preview-export-card.png`).
