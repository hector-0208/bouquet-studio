# AGENTS.md — Workspace Rules for Bouquet Studio

## Project Context
Always read `PRD.md` before planning features. Whenever generating or modifying UI, HTML, CSS, or SVGs, you MUST load and follow the `botanical-editorial-ui` skill located in `.agents/skills/botanical-editorial-ui/SKILL.md`.

## Coding & Architecture Rules
1. **Zero Framework Bloat:** Do not install React, Tailwind, Bootstrap, Lucide icons, or external icon libraries unless explicitly asked. Use clean semantic HTML5, modular CSS with custom properties, and vanilla ES Modules (`app.js`, `flowers-svg.js`, `arranger.js`).
2. **Botanical Artwork:** Use curated public-domain and CC0 WebP plate pairs from `assets/plates/manifest.json` for roses and tulips. Preserve engraved shading, untouched foliage and recorded provenance. Keep detailed SVGs in `flowers-svg.js` for baby’s breath, eucalyptus and unavailable plates. Wraps, ribbon and seals remain SVG. Avoid placeholder geometry and emojis.
3. **Organic Arrangement Math:** Keep the deterministic seed-based fan in `arranger.js`. Register the measured stem anchors in `scene.js` to (220, 445) for every size, angle and mirror setting. Use the same scene for stage, print and PNG.
4. **Verification:** After editing files, preview the page in Antigravity's built-in browser preview to inspect visual alignment and layering before marking the task complete.
