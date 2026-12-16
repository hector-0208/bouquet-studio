---
name: botanical-editorial-ui
description: Enforces a warm, tactile, artisanal botanical design system and prevents generic AI UI patterns. Use whenever creating, styling, animating, or modifying HTML, CSS, SVG, or UI components for the bouquet builder.
---

# Botanical Editorial UI Skill

When designing or coding any frontend interface for this project, strictly adhere to these rules to ensure the web page looks crafted by a boutique human design studio, NEVER like an AI template.

## 1. Banned "AI Slop" Patterns (Zero Tolerance)
- **NO** purple, indigo, or neon cyan gradients (`#6366f1`, `#8b5cf6`, `linear-gradient` backgrounds).
- **NO** emojis anywhere in the UI (`🌹`, `🌷`, `✨`, `💐`). Use curated public-domain or CC0 botanical WebP plates for flowers, layered SVG fallbacks and custom SVG or typographic controls.
- **NO** generic system/SaaS fonts (`Inter`, `Roboto`, `Poppins`, `Arial`).
- **NO** uniform glowing drop-shadows (`box-shadow: 0 10px 25px rgba(0,0,0,0.1)`), neon borders, or glassmorphism (`backdrop-filter: blur`).
- **NO** generic marketing copy ("Unleash your floral creativity", "Craft the perfect arrangement seamlessly").

## 2. Color Palette (Warm Herbarium Paper & Natural Pigments)
Use CSS custom properties exclusively from this palette:
- `--bg-paper`: `#F6F3EC` (Warm unbleached cotton paper)
- `--bg-panel`: `#EFECE4` (Stone studio tray)
- `--ink-primary`: `#1F241F` (Deep charcoal moss — never pure `#000000`)
- `--ink-muted`: `#5C6158` (Dried sage grey)
- `--border-hairline`: `#D8D3C8` (1px exposed architectural grid lines)
- `--accent-terracotta`: `#B85D43` (Interactive active state)
- `--stem-green`: `#3E5641` (Botanical foliage)

## 3. Typography & Layout Architecture
- **Headings:** High-contrast editorial serif (`'Cormorant Garamond'` or `'Instrument Serif'`, italic accents for botanical Latin names like *Rosa rubiginosa* or *Tulipa gesneriana*).
- **Body & Controls:** Crisp grotesque sans (`'DM Sans'` or `'Plus Jakarta Sans'`) paired with a monospace (`'JetBrains Mono'`) for stem counts, angles, and recipe tags.
- **Layout:** Asymmetric split-screen workbench. Left/Bottom: Specimen drawer with visible `1px solid var(--border-hairline)` borders. Center/Right: Tactile drafting canvas with subtle SVG paper grain overlay.

## 4. Botanical artwork and arrangement
- Favor the credited WebP plates for roses and tulips. Preserve engraving detail and alpha edges. Tint normalized petal luminance with a watercolor ramp and keep foliage in its original color. No displacement filters on scans.
- Retain detailed botanical SVGs for filler, greenery and failed plate loads. Keep the paper folds, ribbon and seals in SVG.
- Choose the plate view from the stem seed. Rotate, mirror and scale about the registered lower stem at the ribbon. Use a natural fan, gentle shadows falling to the lower right and contact shade at pocket and knot.
- Keep the stage, print and PNG in register. Offer a quiet Plate Credits dialog and a print colophon for artists used.
