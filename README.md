# Atelier Flora — Interactive Bouquet Composer

A lightweight, tactile single-page botanical bouquet composer built with zero-bloat vanilla HTML5, CSS3, and ES Modules. Inspired by [digibouquet.com](https://www.digibouquet.com) and styled as a warm, cotton-paper keepsake studio.

## Features

- **Specimen Drawer & Unified Color System:** Compose arrangements up to 15 stems from curated botanical plates and layered SVG illustrations:
  - **Garden & Classic Rose** (*Rosa gallica · alba*) — Classic high-centered and open Garden Cup forms in Crimson, Alabaster White, Blush Pink, Dusty Rose, Peach Champagne, and Buttercream
  - **Dutch Tulip** (*Tulipa*, three views) — Arching bloom in Soft Coral, Butter Yellow, Plum, Petal Pink, Ivory White, and Lavender
  - **Baby's Breath** (*Gypsophila paniculata*) — Delicate 5-petaled cloud filler
  - **Eucalyptus** (*Eucalyptus macrocarpa*) — Base greenery
- **Custom Color Creator:** Presets and saved hex colors tint the normalized petal engraving through a three-stop OKLab ramp, with parchment shadows for pale flowers. The original foliage retains its color.
- **Organic Radial Arrangement & Depth:** Each stem seed selects a view. Rotation, scale and mirroring preserve the binding at the ribbon. The same canvas painter handles the interactive stage, print and PNG.
- **Plate Credits:** Open the editor or Keepsake credits for all eleven sources. Printed recipes credit only the artists whose plates were used.
- **Arranged Stems Manager & In-Place Editing:** Reorder stem depth (`Front`/`Back`) with deterministic `layerOrder`, or adjust angle, horizontal mirror flip, scale, rose shape, and color on any placed stem.
- **Stationery Background Mats & Multi-Layered Wraps:** Choose Cotton, Blush, Sage, Slate, Parchment, Subtle Gingham, or a `+ Custom Mat` color paired with 8 wrapping paper styles (Kraft, Pressed Linen, Sage Gingham, Blush Polka Dot, Vintage Newsprint, French Pinstripe, Charcoal Tissue, or Bare Stems) and 6 hand-tied ribbons.
- **3D Flippable Polaroid Card, Wax Seals & Photo Memory:** Upload and auto-compress a photo right in the browser, customize caption & archival date stamp, stamp a hand-poured SVG Wax Seal (Crimson Wax, Antique Gold, Sage Wax, Rose Quartz, Dusty Navy), pull the card out over the bouquet, and flip it in 3D between the Polaroid front and the stationery note back.
- **Curated Sample Studies & Exports:** Cycle 4 built-in curated studies (**Morning Blush**, **Midnight Velvet**, **Sunlit Garden**, **Ivory Classic**), print a keepsake recipe sheet, or export a `1200×1540` archival PNG card including the Polaroid frame and wax seal.
- **Persistent Keepsake Sharing (`?id=` + `?b=` Fallback):** Share short `?id=...` keepsake links (including uploaded photos via the included zero-dependency Node server or Supabase slot) opening directly into full-screen Keepsake Mode, with automatic `?b=...` query-string fallback on static hosts.

## Project Structure

- `index.html` — Semantic workbench, two-stage 3D Polaroid modal, SVG paper grain, and print sheet container
- `styles.css` — Cotton-paper tokens, 3D card perspective flip styles, Keepsake Mode, and responsive mobile portrait styles
- `flowers-svg.js` — Dedicated botanical SVG artwork and `generateBotanicalPalette()` HSL shade engine
- `arranger.js` — Radial stem distribution, 3-layer patterned wrapping cones, hand-tied ribbons, stationery themes, and SVG wax seals
- `app.js` — Workbench interactions, print, and recipient routing
- `state.js`, `codec.js`, `draft-photo.js` — Draft and recipient normalization, versioned and legacy links, and IndexedDB photo storage
- `plates.js` and `assets/plates/manifest.json` — View selection, plate registration, tinting and bounded canvas reuse
- `scripts/build_plates.py` — Build the flower pairs and single-layer foliage from local scans using Pillow, NumPy and SciPy. Run `python scripts/build_plates.py --foliage-only` to refresh the two foliage WebPs, manifest and credits without rebuilding the roses or tulips.
- `scene.js`, `export.js`, `modal.js` — Shared artwork composition, PNG export and native Polaroid and credits dialogs
- `storage-backend.js` — Pluggable keepsake storage adapter with local API, Supabase, and static query links
- `server.mjs` — Zero-dependency Node HTTP server serving the app and `/api/bouquets` + `/uploads/` photo storage

## Running Locally

Start the built-in Node server (serves the studio UI plus photo upload & short `?id=` share persistence in `data/`):

```bash
node server.mjs
```

Open `http://127.0.0.1:8175/`. Use `PORT` to change the port and `HOST` to bind to a different interface. The default is loopback. Run `node scripts/verify.mjs` for the plate, layout, codec, module and local API checks.

## Sharing on GitHub Pages

Publish the static files using a project site. Relative assets and generated links preserve the site subpath. The default adapter uses the Node API locally and the configured Supabase project on Pages.

Apply the migration in `supabase/migrations/` when deploying this client. It replaces anonymous table reads with an exact-ID RPC. New records are capped at 30 per hour across the project and 2,500 in total. Photos remain available to anyone with their public object URL. Bucket limits constrain each upload. The row trigger does not limit abandoned object uploads.

An `id` query parameter takes precedence over `b`. Existing query links still open, and new versioned links preserve per-stem seeds, angle precision, and individual color names. If a photo cannot be shared, the studio asks before copying a fallback link without it. Draft text and composition stay in local storage and the photo blob stays in IndexedDB. Received bouquets use a separate session.
