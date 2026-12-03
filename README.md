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
- **Multi-Layered Patterned Wraps & Hand-Tied Ribbons:**
  - Wraps: Unbleached Kraft, Pressed Linen, Sage Gingham, Blush Polka Dot, Vintage Newsprint, French Pinstripe, Charcoal Tissue, or Bare Tied Stems (with crinkled back collar, shaded inner pocket, and overlapping front fold).
  - Ribbons: Ballet Pink Satin, Burgundy Velvet, Olive Silk, Raw Twine, Sheer Organza, and Gingham Ribbon with asymmetric drooping loops and swallowtail ends.
- **Gift Note, Sharing & Export:** Tuck a tilted typographic gift card into the bouquet, copy shareable links (`?b=...`), print a clean recipe sheet, or download a `1200×1520` PNG botanical recipe card.

## Project Structure

- `index.html` — Semantic keepsake workbench layout, SVG paper filters, and print sheet container
- `styles.css` — Cotton-paper tokens, layered contact shadows, custom color popover, and responsive styles
- `flowers-svg.js` — Dedicated botanical SVG artwork and `generateBotanicalPalette()` HSL shade engine
- `arranger.js` — Radial stem distribution, 3-layer patterned wrapping cones, and hand-tied ribbon SVGs
- `app.js` — State persistence (`localStorage` + URL query serialization), custom color manager, canvas drag/tilt, and PNG/print export

## Running Locally

Serve the workspace directory with any static HTTP server (ES Modules require HTTP rather than `file://`):

```bash
python -m http.server 8173
```

Then open `http://localhost:8173/` in your browser.
