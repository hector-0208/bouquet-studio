# Atelier Flora — Interactive Bouquet Composer

A lightweight, tactile single-page botanical bouquet composer built with zero-bloat vanilla HTML5, CSS3, and ES Modules. Inspired by [digibouquet.com](https://www.digibouquet.com) and styled as a warm, cotton-paper keepsake studio.

## Features

- **Specimen Drawer & Unified Color System:** Compose arrangements up to 15 stems from multi-layered botanical SVG illustrations:
  - **Garden & Classic Rose** (*Rosa gallica · alba*) — Classic high-centered and open Garden Cup forms in Crimson, Alabaster White, Blush Pink, Dusty Rose, Peach Champagne, and Buttercream
  - **Dutch Tulip** (*Tulipa gesneriana*) — Arching bloom in Soft Coral, Butter Yellow, Plum, Petal Pink, Ivory White, and Lavender
  - **Baby's Breath** (*Gypsophila paniculata*) — Delicate 5-petaled cloud filler
  - **Silver Dollar Eucalyptus** (*Eucalyptus cinerea*) — Base greenery
- **Custom Color Creator:** Pick any custom hex color for Roses or Tulips (with optional color name); `generateBotanicalPalette()` automatically derives a shaded 6-tone botanical palette, persists saved swatches in `localStorage`, and encodes custom hexes directly in shareable `?b=...` URLs.
- **Organic Radial Arrangement & Depth:** Stems fan around a shared tie-point (`transform-origin: 50% 88%`) with layered soft contact shadows, subtle SVG paper-tooth edge texture, direct click/drag-to-fan tilting, and z-layer reordering.
- **Arranged Stems Manager & In-Place Editing:** Reorder stem depth (`Front`/`Back`) with deterministic `layerOrder`, or adjust angle, horizontal mirror flip, scale, rose shape, and color on any placed stem.
- **Stationery Background Mats & Multi-Layered Wraps:** Choose Cotton, Blush, Sage, Slate, Parchment, Subtle Gingham, or a `+ Custom Mat` color paired with 8 wrapping paper styles (Kraft, Pressed Linen, Sage Gingham, Blush Polka Dot, Vintage Newsprint, French Pinstripe, Charcoal Tissue, or Bare Stems) and 6 hand-tied ribbons.
- **3D Flippable Polaroid Card, Wax Seals & Photo Memory:** Upload and auto-compress a photo right in the browser, customize caption & archival date stamp, stamp a hand-poured SVG Wax Seal (Crimson Wax, Antique Gold, Sage Wax, Rose Quartz, Dusty Navy), pull the card out over the bouquet, and flip it in 3D between the Polaroid front and the stationery note back.
- **Curated Sample Studies & Exports:** Cycle 4 built-in curated studies (**Morning Blush**, **Midnight Velvet**, **Sunlit Garden**, **Ivory Classic**), print a keepsake recipe sheet, or export a `1200×1540` archival PNG card including the Polaroid frame and wax seal.
- **Persistent Keepsake Sharing (`?id=` + `?b=` Fallback):** Share short `?id=...` keepsake links (including uploaded photos via the included zero-dependency Node server or Supabase slot) opening directly into full-screen Keepsake Mode, with automatic `?b=...` query-string fallback on static hosts.

## Project Structure

- `index.html` — Semantic workbench, two-stage 3D Polaroid modal, SVG paper filters, and print sheet container
- `styles.css` — Cotton-paper tokens, 3D card perspective flip styles, Keepsake Mode, and responsive mobile portrait styles
- `flowers-svg.js` — Dedicated botanical SVG artwork and `generateBotanicalPalette()` HSL shade engine
- `arranger.js` — Radial stem distribution, 3-layer patterned wrapping cones, hand-tied ribbons, stationery themes, and SVG wax seals
- `app.js` — State persistence (`localStorage`, URL `?b=` & `?id=`), 4 Sample Study presets, client-side `<canvas>` photo compression, Polaroid interaction, and PNG/print export
- `storage-backend.js` — Pluggable keepsake storage adapter (`localApi`, `supabase` config slot, and static URL fallback)
- `server.mjs` — Zero-dependency Node HTTP server serving the app and `/api/bouquets` + `/uploads/` photo storage

## Running Locally

Start the built-in Node server (serves the studio UI plus photo upload & short `?id=` share persistence in `data/`):

```bash
node server.mjs
```

Then open `http://localhost:8175/` in your browser (or set `PORT=...` to customize the port). Static-only hosts (without `POST /api/bouquets`) automatically fall back to compact `?b=...` share links.
