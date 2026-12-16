# PRD: Atelier Flora — Interactive Bouquet Composer

## 1. Overview
A lightweight, tactile single-page web application that lets a user hand-pick individual flower stems (Red Rose, White Rose, Tulip, Baby's Breath, Eucalyptus) and compose a custom visual bouquet on an interactive canvas, complete with wrapping paper styles and a printable/shareable "Botanical Recipe Card" or note.

## 2. Tech Stack (Zero-Bloat Architecture)
- **Core:** Vanilla HTML5, CSS3, and ES6+ JavaScript (or Vite minimal setup—no heavy UI component libraries like Bootstrap or Material UI).
- **Graphics:** Curated public-domain or CC0 botanical WebPs pair a natural foliage base with a tintable petal mask. Retain detailed SVG filler stems, fallbacks, wrapping paper and ribbon. The stage, print and PNG share one canvas renderer.
- **Storage:** `localStorage` to persist the current bouquet state plus URL query-string encoding (`?b=r3-wr2-t4...`) so a bouquet + note can be shared via a single link without a backend database.

## 3. Core Features & User Flow
1. **Specimen Drawer (Flower Selector):**
   - Displays botanical cards with common name, Latin name and a preview of the next seeded view.
     - **Classic and Garden Cup roses** (*Rosa alba* and *Rosa gallica*) — Two full-flower views per form
     - **Tulips** (*Tulipa*) — Three arching views
     - Rose and tulip swatches accept presets or custom hex values. Normalize luminance across scans while retaining petal detail.
     - **Baby's Breath** (*Gypsophila*) — Delicate cloud filler
     - **Silver Dollar Eucalyptus** (*Eucalyptus cinerea*) — Base greenery
2. **Interactive Bouquet Canvas (The Workbench):**
   - Clicking a flower adds a stem to the arrangement (up to 15 stems).
   - **Smart Radial Stem Arrangement:** Seat the measured lower stem of each plate at the ribbon. Use seeded view selection independent of depth, with default greenery and filler behind tulips and roses.
   - Clicking an individual stem on the canvas allows nudging its rotation angle, bringing it forward/backward, or removing it.
3. **Wrapping & Ribbon Station:**
   - Toggle between **Unbleached Kraft Paper**, **Pressed Linen (Ivory)**, **Charcoal Tissue**, or **Bare Tied Stems**, plus ribbon color (Burgundy Velvet, Raw Twine, Olive Silk).
4. **Gift Note & Share/Export:**
   - Attach a short typographic card note tucked into the bouquet.
   - Offer a Plate Credits dialog in the editor and keepsake. Credit only the artists whose plates were drawn on the printed sheet.
   - Generate a shareable link or download a clean snapshot card of the finished bouquet.

## 4. Non-Goals
- No e-commerce checkout, fake prices, shopping carts, login modals, or popups.
## git
- after every long work session, give a short one line git commit message
