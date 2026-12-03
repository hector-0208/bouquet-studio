/**
 * arranger.js
 * Organic golden-angle / bilateral radial arrangement engine and
 * tactile wrapping paper / ribbon SVG generators for Atelier Flora.
 */

export const MAX_STEMS = 15;

/**
 * Shared stage tie-point coordinates:
 * Stage viewBox is 440 x 540.
 * Stem SVG (240 x 460) sits at left: 22.727%, top: 7.407%, width: 54.545%, height: 85.185%.
 * Stem transform-origin (50% 88%) corresponds exactly to stage (220, 444.8).
 */
export const STAGE_TIE_POINT = {
  x: 220,
  y: 445,
  stemOriginX: '50%',
  stemOriginY: '88%'
};

export const WRAP_STYLES = {
  kraft: {
    id: 'kraft',
    label: 'Unbleached Kraft',
    shortLabel: 'Kraft Paper',
    swatch: '#C5AC87',
    description: 'Warm recycled botanical kraft'
  },
  linen: {
    id: 'linen',
    label: 'Pressed Linen',
    shortLabel: 'Pressed Linen',
    swatch: '#E8E0CD',
    description: 'Textured ivory woven paper'
  },
  charcoal: {
    id: 'charcoal',
    label: 'Charcoal Tissue',
    shortLabel: 'Charcoal Tissue',
    swatch: '#2F332E',
    description: 'Matte smoky archival tissue'
  },
  bare: {
    id: 'bare',
    label: 'Bare Tied Stems',
    shortLabel: 'Bare Stems',
    swatch: '#5E725C',
    description: 'Exposed stems tied at the waist'
  }
};

export const RIBBON_STYLES = {
  burgundy: {
    id: 'burgundy',
    label: 'Burgundy Velvet',
    swatch: '#6E232D',
    main: '#6E232D',
    dark: '#48131A',
    light: '#8E3843',
    edge: '#360C11'
  },
  twine: {
    id: 'twine',
    label: 'Raw Twine',
    swatch: '#A68C64',
    main: '#A88E66',
    dark: '#7C6543',
    light: '#C8B28D',
    edge: '#5E4B2E'
  },
  olive: {
    id: 'olive',
    label: 'Olive Silk',
    swatch: '#5D6C55',
    main: '#5D6C55',
    dark: '#414D3B',
    light: '#7A8B71',
    edge: '#2F392A'
  }
};

const ROLE_CONFIG = {
  foliage: {
    baseZ: 10,
    maxSpread: 29,
    singleBias: -16,
    scaleRange: [1.02, 1.08],
    yRange: [-12, -2]
  },
  secondary: {
    baseZ: 20,
    maxSpread: 26,
    singleBias: 15,
    scaleRange: [0.98, 1.04],
    yRange: [-6, 8]
  },
  focal: {
    baseZ: 30,
    maxSpread: 19,
    singleBias: -3,
    scaleRange: [0.95, 1.03],
    yRange: [2, 20]
  },
  filler: {
    baseZ: 40,
    maxSpread: 24,
    singleBias: -11,
    scaleRange: [0.92, 1.01],
    yRange: [0, 16]
  }
};

/**
 * Deterministic pseudo-random float in [-1, 1] from an integer seed.
 */
function seededSigned(seed, salt = 1) {
  const x = Math.sin((seed + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  const frac = x - Math.floor(x);
  return frac * 2 - 1;
}

/**
 * Compute bilateral alternating fan slot offsets in [-1, 1]
 * so stems balance symmetrically from center/golden-angle out.
 */
function getFanSlotPosition(slotIndex, totalInRole) {
  if (totalInRole <= 1) return 0;
  if (totalInRole === 2) return slotIndex === 0 ? -0.58 : 0.58;

  // Map sequential order outward symmetrically: 0, -1, +1, -2, +2 ...
  const sequence = [];
  const half = Math.floor(totalInRole / 2);
  if (totalInRole % 2 === 1) {
    sequence.push(0);
    for (let k = 1; k <= half; k++) {
      sequence.push(-k, k);
    }
  } else {
    for (let k = 1; k <= half; k++) {
      const offset = k - 0.5;
      sequence.push(-offset, offset);
    }
  }

  const maxMagnitude = Math.max(...sequence.map((v) => Math.abs(v)), 1);
  return sequence[slotIndex] / maxMagnitude;
}

/**
 * Arrange stems into organic radial positions around the tie-point.
 * @param {Array<Object>} stems - Array of stem state objects
 * @param {Object} catalog - FLOWER_CATALOG metadata keyed by stem.type
 * @returns {Array<Object>} Arranged stem layout objects
 */
export function arrangeBouquet(stems, catalog) {
  const buckets = {
    foliage: [],
    secondary: [],
    focal: [],
    filler: []
  };

  stems.forEach((stem, index) => {
    const spec = catalog[stem.type];
    const role = spec ? spec.role : 'focal';
    if (!buckets[role]) buckets[role] = [];
    buckets[role].push({ stem, spec, orderIndex: index });
  });

  const computedByUid = new Map();

  Object.entries(buckets).forEach(([role, items]) => {
    const cfg = ROLE_CONFIG[role] || ROLE_CONFIG.focal;
    const total = items.length;

    items.forEach(({ stem, spec }, slotIndex) => {
      const seed = typeof stem.seed === 'number' ? stem.seed : slotIndex + 1;
      const jitterAngle = seededSigned(seed, 3) * 2.1;
      const jitterY = seededSigned(seed, 7) * 3.5;
      const jitterScale = seededSigned(seed, 11);

      let baseAngle;
      if (total === 1) {
        baseAngle = cfg.singleBias + jitterAngle;
      } else {
        const norm = getFanSlotPosition(slotIndex, total);
        // Golden-ratio micro-phase keeps multi-stem fans natural, never rigid
        const goldenPhase = (((slotIndex * 1.6180339) % 1) - 0.5) * 3.0;
        baseAngle = norm * cfg.maxSpread + goldenPhase + jitterAngle;
      }

      const manualAngle = Number(stem.angleOffset) || 0;
      const angle = Math.max(-44, Math.min(44, baseAngle + manualAngle));

      // Dome vertical stagger: outer stems sit slightly higher/lower naturally
      const [minY, maxY] = cfg.yRange;
      const centerFactor = 1 - Math.min(1, Math.abs(angle) / 30);
      const yOffset =
        role === 'focal'
          ? minY + (1 - centerFactor) * (maxY - minY) * 0.65 + (slotIndex % 2) * 5 + jitterY
          : minY + ((slotIndex % 3) / 2) * (maxY - minY) + jitterY;

      const [minS, maxS] = cfg.scaleRange;
      const scale = Number(
        (minS + ((jitterScale + 1) / 2) * (maxS - minS)).toFixed(3)
      );

      const defaultZ = spec ? spec.defaultZIndex : cfg.baseZ;
      const manualZ = Number(stem.zOffset) || 0;
      const zIndex = Math.max(5, Math.min(55, defaultZ + slotIndex + manualZ));

      computedByUid.set(stem.uid, {
        ...stem,
        spec,
        role,
        baseAngle: Number(baseAngle.toFixed(1)),
        angle: Number(angle.toFixed(1)),
        yOffset: Number(yOffset.toFixed(1)),
        scale,
        zIndex
      });
    });
  });

  return stems.map((stem) => computedByUid.get(stem.uid));
}

/**
 * Render the back wrapping paper collar behind all stems (z-index: 2).
 */
export function renderWrapBackSVG(wrapId = 'kraft') {
  if (wrapId === 'bare') {
    return '';
  }

  if (wrapId === 'linen') {
    return `
      <svg viewBox="0 0 440 540" class="wrap-svg wrap-back-svg" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <pattern id="linen-weave-back" width="8" height="8" patternUnits="userSpaceOnUse">
            <path d="M 0 2 L 8 2 M 0 6 L 8 6 M 2 0 L 2 8 M 6 0 L 6 8" stroke="#D1C7B0" stroke-width="0.55" opacity="0.5"/>
          </pattern>
          <linearGradient id="linen-back-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#E6DEC9" />
            <stop offset="55%" stop-color="#DDD4BD" />
            <stop offset="100%" stop-color="#CCC1A6" />
          </linearGradient>
        </defs>
        <!-- Crisp Flared Back Paper Sheet -->
        <path d="M 86 226 C 122 178, 178 164, 224 166 C 272 168, 326 184, 356 228 L 284 446 L 158 446 Z" fill="url(#linen-back-grad)" stroke="#BDB298" stroke-width="1.2"/>
        <path d="M 86 226 C 122 178, 178 164, 224 166 C 272 168, 326 184, 356 228 L 284 446 L 158 446 Z" fill="url(#linen-weave-back)"/>
        <!-- Inner Collar Fold Creases -->
        <path d="M 142 184 L 200 436 M 298 188 L 242 436" stroke="#C5B99E" stroke-width="1" opacity="0.65"/>
      </svg>
    `;
  }

  if (wrapId === 'charcoal') {
    return `
      <svg viewBox="0 0 440 540" class="wrap-svg wrap-back-svg" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="charcoal-back-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#333832" />
            <stop offset="60%" stop-color="#272B26" />
            <stop offset="100%" stop-color="#1E211D" />
          </linearGradient>
        </defs>
        <!-- Double-Peak Charcoal Tissue Back Collar -->
        <path d="M 78 230 C 110 182, 162 162, 212 174 C 258 158, 324 176, 364 226 L 286 446 L 156 446 Z" fill="url(#charcoal-back-grad)" stroke="#191C18" stroke-width="1.2"/>
        <path d="M 122 192 C 154 224, 186 320, 206 438 M 322 194 C 290 228, 256 324, 236 438" fill="none" stroke="#474E45" stroke-width="1.1" opacity="0.65"/>
      </svg>
    `;
  }

  // Default: Unbleached Kraft Paper
  return `
    <svg viewBox="0 0 440 540" class="wrap-svg wrap-back-svg" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="kraft-back-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#CBB38D" />
          <stop offset="60%" stop-color="#B99E76" />
          <stop offset="100%" stop-color="#9E825B" />
        </linearGradient>
      </defs>
      <!-- Pointed Architectural Kraft Back Sheets -->
      <path d="M 80 236 L 160 164 L 222 184 L 286 164 L 362 234 L 284 446 L 158 446 Z" fill="url(#kraft-back-grad)" stroke="#8E724D" stroke-width="1.2" stroke-linejoin="round"/>
      <!-- Subtle Kraft Fold Lines -->
      <path d="M 160 164 L 204 442 M 286 164 L 238 442" stroke="#9B7F58" stroke-width="1" opacity="0.55"/>
    </svg>
  `;
}

/**
 * Render the front folded paper cone (z-index: 60).
 */
export function renderWrapFrontSVG(wrapId = 'kraft') {
  if (wrapId === 'bare') {
    return '';
  }

  if (wrapId === 'linen') {
    return `
      <svg viewBox="0 0 440 540" class="wrap-svg wrap-front-svg" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <pattern id="linen-weave-front" width="8" height="8" patternUnits="userSpaceOnUse">
            <path d="M 0 2 L 8 2 M 0 6 L 8 6 M 2 0 L 2 8 M 6 0 L 6 8" stroke="#CFC5AE" stroke-width="0.55" opacity="0.45"/>
          </pattern>
          <linearGradient id="linen-front-l" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#F2ECE0" />
            <stop offset="100%" stop-color="#DDD4BE" />
          </linearGradient>
          <linearGradient id="linen-front-r" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#FAF6EC" />
            <stop offset="60%" stop-color="#E7DFCB" />
            <stop offset="100%" stop-color="#D2C7AE" />
          </linearGradient>
        </defs>
        <!-- Left Diagonal Flap -->
        <path d="M 92 266 C 148 308, 198 340, 248 386 L 236 514 C 216 520, 196 516, 186 508 L 178 446 C 142 396, 108 328, 92 266 Z" fill="url(#linen-front-l)" stroke="#BEB399" stroke-width="1.2" stroke-linejoin="round"/>
        <path d="M 92 266 C 148 308, 198 340, 248 386 L 236 514 C 216 520, 196 516, 186 508 L 178 446 C 142 396, 108 328, 92 266 Z" fill="url(#linen-weave-front)"/>
        <!-- Right Overlapping Front Flap -->
        <path d="M 350 264 C 296 312, 232 346, 178 394 L 188 510 C 206 520, 232 520, 250 510 L 262 446 C 298 394, 332 326, 350 264 Z" fill="url(#linen-front-r)" stroke="#B7AC91" stroke-width="1.2" stroke-linejoin="round"/>
        <path d="M 350 264 C 296 312, 232 346, 178 394 L 188 510 C 206 520, 232 520, 250 510 L 262 446 C 298 394, 332 326, 350 264 Z" fill="url(#linen-weave-front)"/>
        <!-- Fold Edge Highlight & Pleat Shadows -->
        <path d="M 348 266 C 294 313, 232 347, 180 394" fill="none" stroke="#FFFDF7" stroke-width="1.4" opacity="0.8"/>
        <path d="M 184 446 L 256 446" stroke="#C2B69B" stroke-width="0.9" opacity="0.6"/>
      </svg>
    `;
  }

  if (wrapId === 'charcoal') {
    return `
      <svg viewBox="0 0 440 540" class="wrap-svg wrap-front-svg" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="charcoal-front-l" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#3B4039" />
            <stop offset="100%" stop-color="#252924" />
          </linearGradient>
          <linearGradient id="charcoal-front-r" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#444A42" />
            <stop offset="65%" stop-color="#2E322D" />
            <stop offset="100%" stop-color="#1E211D" />
          </linearGradient>
        </defs>
        <!-- Left Tissue Fold -->
        <path d="M 86 272 C 146 312, 196 346, 248 392 L 236 514 C 216 520, 196 516, 186 508 L 178 446 C 140 396, 102 332, 86 272 Z" fill="url(#charcoal-front-l)" stroke="#191C18" stroke-width="1.2" stroke-linejoin="round"/>
        <!-- Right Tissue Fold -->
        <path d="M 356 268 C 298 316, 232 350, 178 398 L 188 510 C 206 520, 232 520, 250 510 L 262 446 C 300 394, 336 330, 356 268 Z" fill="url(#charcoal-front-r)" stroke="#191C18" stroke-width="1.2" stroke-linejoin="round"/>
        <!-- Soft Tissue Edge Rim & Pleats -->
        <path d="M 354 270 C 296 317, 232 351, 180 398" fill="none" stroke="#60685D" stroke-width="1.2" opacity="0.8"/>
        <path d="M 224 446 L 210 514 M 242 446 L 238 512" stroke="#181B17" stroke-width="1" opacity="0.6"/>
      </svg>
    `;
  }

  // Default: Unbleached Kraft Paper
  return `
    <svg viewBox="0 0 440 540" class="wrap-svg wrap-front-svg" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="kraft-front-l" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#D4BD97" />
          <stop offset="100%" stop-color="#B59970" />
        </linearGradient>
        <linearGradient id="kraft-front-r" x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#DEC8A4" />
          <stop offset="65%" stop-color="#C6AB83" />
          <stop offset="100%" stop-color="#A68B62" />
        </linearGradient>
      </defs>
      <!-- Left Kraft Wrap Fold -->
      <path d="M 88 266 C 148 308, 198 342, 248 386 L 236 514 C 216 520, 196 516, 186 508 L 178 446 C 140 394, 106 326, 88 266 Z" fill="url(#kraft-front-l)" stroke="#8F734D" stroke-width="1.2" stroke-linejoin="round"/>
      <!-- Right Overlapping Kraft Fold -->
      <path d="M 352 264 C 296 312, 232 346, 178 394 L 188 510 C 206 520, 232 520, 250 510 L 262 446 C 298 394, 334 326, 352 264 Z" fill="url(#kraft-front-r)" stroke="#8A6E49" stroke-width="1.2" stroke-linejoin="round"/>
      <!-- Crisp Crease & Kraft Edge Highlight -->
      <path d="M 350 266 C 294 313, 232 347, 180 394" fill="none" stroke="#EFE1C6" stroke-width="1.3" opacity="0.7"/>
      <path d="M 218 446 L 208 514 M 242 446 L 240 510" stroke="#9B7E57" stroke-width="1" opacity="0.5"/>
    </svg>
  `;
}

/**
 * Render the cinched ribbon band & bow right over the bouquet tie-point (y = 445).
 */
export function renderRibbonSVG(ribbonId = 'burgundy', wrapId = 'kraft') {
  const r = RIBBON_STYLES[ribbonId] || RIBBON_STYLES.burgundy;
  const bandHalfWidth = wrapId === 'bare' ? 20 : 44;
  const leftX = 220 - bandHalfWidth;
  const rightX = 220 + bandHalfWidth;

  if (ribbonId === 'twine') {
    return `
      <svg viewBox="0 0 440 540" class="wrap-svg ribbon-svg" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <!-- Multi-Strand Wrapped Hemp Twine Around Tie-Point (y = 445) -->
        <g fill="none" stroke-linecap="round">
          <path d="M ${leftX} 439 Q 220 444 ${rightX} 439" stroke="${r.dark}" stroke-width="3.6"/>
          <path d="M ${leftX} 444 Q 220 449 ${rightX} 444" stroke="${r.main}" stroke-width="3.6"/>
          <path d="M ${leftX} 449 Q 220 454 ${rightX} 449" stroke="${r.light}" stroke-width="3.2"/>
          <path d="M ${leftX} 444 Q 220 449 ${rightX} 444" stroke="${r.edge}" stroke-width="1" stroke-dasharray="3 4" opacity="0.55"/>
        </g>
        <!-- Rustic Bow Loops & Frayed Twine Tails -->
        <path d="M 216 445 C 194 434, 184 448, 198 456 C 206 460, 214 452, 218 447" fill="none" stroke="${r.main}" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M 224 445 C 246 434, 256 448, 242 456 C 234 460, 226 452, 222 447" fill="none" stroke="${r.main}" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M 218 448 C 208 468, 196 488, 190 502" fill="none" stroke="${r.dark}" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M 222 448 C 234 468, 244 486, 252 498" fill="none" stroke="${r.main}" stroke-width="2.6" stroke-linecap="round"/>
        <!-- Center Twine Knot -->
        <path d="M 214 441 C 216 437, 224 437, 226 441 C 228 446, 226 451, 220 452 C 214 451, 212 446, 214 441 Z" fill="${r.main}" stroke="${r.edge}" stroke-width="1.1"/>
      </svg>
    `;
  }

  // Velvet or Silk Sash Ribbon
  return `
    <svg viewBox="0 0 440 540" class="wrap-svg ribbon-svg" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <!-- Horizontal Waist Sash -->
      <path d="M ${leftX} 437 Q 220 442 ${rightX} 437 L ${rightX - 1} 453 Q 220 458 ${leftX + 1} 453 Z" fill="${r.main}" stroke="${r.edge}" stroke-width="1"/>
      <path d="M ${leftX + 2} 441 Q 220 446 ${rightX - 2} 441" fill="none" stroke="${r.light}" stroke-width="1.1" opacity="0.6"/>

      <!-- Draped Ribbon Tails -->
      <path d="M 216 448 C 204 468, 190 492, 182 512 L 195 508 L 200 518 C 208 498, 214 472, 220 451 Z" fill="${r.dark}" stroke="${r.edge}" stroke-width="0.95"/>
      <path d="M 224 448 C 236 468, 252 490, 260 510 L 247 506 L 242 516 C 234 496, 226 472, 220 451 Z" fill="${r.main}" stroke="${r.edge}" stroke-width="0.95"/>

      <!-- Sculpted Bow Loops -->
      <path d="M 216 443 C 194 426, 174 436, 178 450 C 182 462, 202 458, 217 447 Z" fill="${r.main}" stroke="${r.edge}" stroke-width="1"/>
      <path d="M 224 443 C 246 426, 266 436, 262 450 C 258 462, 238 458, 223 447 Z" fill="${r.main}" stroke="${r.edge}" stroke-width="1"/>
      <path d="M 184 446 C 192 440, 204 442, 214 445" fill="none" stroke="${r.light}" stroke-width="1" opacity="0.65"/>
      <path d="M 256 446 C 248 440, 236 442, 226 445" fill="none" stroke="${r.light}" stroke-width="1" opacity="0.65"/>

      <!-- Pinched Center Knot -->
      <path d="M 213 438 C 216 434, 224 434, 227 438 C 229 444, 228 450, 220 452 C 212 450, 211 444, 213 438 Z" fill="${r.dark}" stroke="${r.edge}" stroke-width="1"/>
      <path d="M 216 441 Q 220 439 224 441" fill="none" stroke="${r.light}" stroke-width="1" opacity="0.6"/>
    </svg>
  `;
}
