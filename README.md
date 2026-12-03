# Atelier Flora — Interactive Bouquet Composer

A lightweight, tactile single-page botanical bouquet composer built with zero-bloat vanilla HTML5, CSS3, and ES Modules. Inspired by [digibouquet.com](https://www.digibouquet.com) and styled as an archival herbarium workbench.

## Features

- **Specimen Drawer:** Compose arrangements up to 15 stems from five multi-layered botanical SVG illustrations:
  - **Crimson Rose** (*Rosa gallica*) — Focal bloom
  - **Alabaster White Rose** (*Rosa alba*) — Focal bloom
  - **Dutch Tulip** (*Tulipa gesneriana*) — Arching bloom in Soft Coral, Butter Yellow, or Plum
  - **Baby's Breath** (*Gypsophila paniculata*) — Delicate cloud filler
  - **Silver Dollar Eucalyptus** (*Eucalyptus cinerea*) — Base greenery
- **Organic Radial Arrangement:** Stems fan around a shared binding tie-point (`transform-origin: 50% 88%`) with automatic depth layering (foliage, arching blooms, focal roses, and filler sprigs).
- **Direct Canvas Editing:** Click any stem to tilt, drag horizontally to fan, bring forward/send backward, or remove individual stems.
- **Wrapping & Ribbon Station:** Switch between Unbleached Kraft, Pressed Linen, Charcoal Tissue, or Bare Tied Stems paired with Burgundy Velvet, Raw Twine, or Olive Silk ribbon.
- **Gift Note, Sharing & Export:** Tuck a typographic gift note into the bouquet, share arrangements via compact URL parameters (`?b=...`), print a clean recipe sheet, or export a `1200×1520` PNG botanical recipe card.

## Project Structure

- `index.html` — Semantic workbench layout and print sheet container
- `styles.css` — Herbarium cotton-paper design tokens, hairline grid layout, and responsive styles
- `flowers-svg.js` — Dedicated multi-layered botanical SVG artwork for all five specimen types
- `arranger.js` — Golden-angle/bilateral stem distribution engine and wrapping/ribbon SVG generators
- `app.js` — State persistence (`localStorage` + URL query serialization), canvas interactions, and PNG/print export

## Running Locally

Serve the workspace directory with any static HTTP server (ES Modules require HTTP rather than `file://`):

```bash
python -m http.server 8173
```

Then open `http://localhost:8173/` in your browser.
