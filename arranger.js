/**
 * arranger.js
 * Organic golden-angle / bilateral radial arrangement engine,
 * 3-layer patterned wrapping paper cones, and hand-tied bow SVG generators.
 */

export const MAX_STEMS = 15;

export const ROLE_TIER_PRIORITY = {
  foliage: 0,
  filler: 1,
  secondary: 2,
  focal: 3
};

export const BG_ORDER = [
  'cotton',
  'blush',
  'sage',
  'slate',
  'parchment',
  'ginghamMat'
];

export const BG_STYLES = {
  cotton: {
    id: 'cotton',
    label: 'Warm Cotton',
    shortLabel: 'Warm Cotton',
    color: '#F6F3EC',
    isDark: false,
    isGingham: false,
    swatchCSS: 'background-color: #F6F3EC;'
  },
  blush: {
    id: 'blush',
    label: 'Blush Stationery',
    shortLabel: 'Blush',
    color: '#F4E6E8',
    isDark: false,
    isGingham: false,
    swatchCSS: 'background-color: #F4E6E8;'
  },
  sage: {
    id: 'sage',
    label: 'Sage Linen',
    shortLabel: 'Sage Linen',
    color: '#E4EBE3',
    isDark: false,
    isGingham: false,
    swatchCSS: 'background-color: #E4EBE3;'
  },
  slate: {
    id: 'slate',
    label: 'Botanical Slate',
    shortLabel: 'Slate',
    color: '#2F3834',
    isDark: true,
    isGingham: false,
    swatchCSS: 'background-color: #2F3834;'
  },
  parchment: {
    id: 'parchment',
    label: 'Warm Parchment',
    shortLabel: 'Parchment',
    color: '#EFE3CE',
    isDark: false,
    isGingham: false,
    swatchCSS: 'background-color: #EFE3CE;'
  },
  ginghamMat: {
    id: 'ginghamMat',
    label: 'Subtle Gingham Mat',
    shortLabel: 'Gingham Mat',
    color: '#F5F1E7',
    isDark: false,
    isGingham: true,
    swatchCSS: 'background-color: #F5F1E7; background-image: repeating-linear-gradient(0deg, rgba(164,155,137,0.18) 0 5px, transparent 5px 10px), repeating-linear-gradient(90deg, rgba(164,155,137,0.18) 0 5px, transparent 5px 10px);'
  }
};

export function isDarkHex(hex) {
  const cleaned = String(hex || '').trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) return false;
  const r = parseInt(cleaned.slice(0, 2), 16) / 255;
  const g = parseInt(cleaned.slice(2, 4), 16) / 255;
  const b = parseInt(cleaned.slice(4, 6), 16) / 255;
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum < 0.42;
}

export function resolveBackgroundTheme(bgId, customBgs = []) {
  if (bgId && Object.hasOwn(BG_STYLES, bgId)) {
    return BG_STYLES[bgId];
  }
  const str = String(bgId || '').trim();
  const hexMatch = str.match(/^#?([0-9a-fA-F]{6})$/);
  if (hexMatch) {
    const hex = `#${hexMatch[1].toUpperCase()}`;
    const hit = customBgs.find((b) => b.hex === hex);
    return {
      id: hex,
      label: hit?.label || hex,
      shortLabel: hit?.label || hex,
      color: hex,
      isDark: isDarkHex(hex),
      isGingham: false
    };
  }
  return BG_STYLES.cotton;
}

// All artwork is registered to this binding point in the 440 × 540 scene.
export const STAGE_TIE_POINT = { x: 220, y: 445 };

export const WRAP_ORDER = [
  'kraft',
  'linen',
  'gingham',
  'polka',
  'newsprint',
  'pinstripe',
  'charcoal',
  'bare'
];

export const WRAP_STYLES = {
  kraft: {
    id: 'kraft',
    label: 'Unbleached Kraft',
    shortLabel: 'Kraft Paper',
    swatch: '#C5AC87',
    swatchCSS: 'background-color: #C5AC87;',
    description: 'Warm recycled botanical kraft'
  },
  linen: {
    id: 'linen',
    label: 'Pressed Linen',
    shortLabel: 'Pressed Linen',
    swatch: '#E8E0CD',
    swatchCSS: 'background-color: #E8E0CD; background-image: repeating-linear-gradient(0deg, rgba(180,168,142,0.22) 0 1px, transparent 1px 4px), repeating-linear-gradient(90deg, rgba(180,168,142,0.22) 0 1px, transparent 1px 4px);',
    description: 'Textured ivory woven paper'
  },
  gingham: {
    id: 'gingham',
    label: 'Sage Gingham',
    shortLabel: 'Sage Gingham',
    swatch: '#A7BA9F',
    swatchCSS: 'background-color: #F7F3E9; background-image: repeating-linear-gradient(45deg, rgba(104,130,107,0.34) 0 5px, transparent 5px 10px), repeating-linear-gradient(-45deg, rgba(104,130,107,0.34) 0 5px, transparent 5px 10px);',
    description: '45° translucent sage gingham on cream'
  },
  polka: {
    id: 'polka',
    label: 'Blush Polka Dot',
    shortLabel: 'Blush Polka',
    swatch: '#F1D7DA',
    swatchCSS: 'background-color: #F1D7DA; background-image: radial-gradient(circle at 4px 4px, #FFFDF8 2px, transparent 2.3px); background-size: 9px 9px;',
    description: 'Soft blush tissue with cream dots'
  },
  newsprint: {
    id: 'newsprint',
    label: 'Vintage Newsprint',
    shortLabel: 'Newsprint',
    swatch: '#ECE4D3',
    swatchCSS: 'background-color: #ECE4D3; background-image: repeating-linear-gradient(180deg, rgba(92,97,88,0.28) 0 1px, transparent 1px 4px);',
    description: 'Aged ivory paper with editorial print'
  },
  pinstripe: {
    id: 'pinstripe',
    label: 'French Pinstripe',
    shortLabel: 'Pinstripe',
    swatch: '#F3EFE4',
    swatchCSS: 'background-color: #F3EFE4; background-image: repeating-linear-gradient(90deg, rgba(94,104,90,0.42) 0 1px, transparent 1px 5px);',
    description: 'Fine vertical stripes on off-white linen'
  },
  charcoal: {
    id: 'charcoal',
    label: 'Charcoal Tissue',
    shortLabel: 'Charcoal',
    swatch: '#2F332E',
    swatchCSS: 'background-color: #2F332E;',
    description: 'Matte smoky archival tissue'
  },
  bare: {
    id: 'bare',
    label: 'Bare Tied Stems',
    shortLabel: 'Bare Stems',
    swatch: '#5E725C',
    swatchCSS: 'background-color: #5E725C;',
    description: 'Exposed stems tied at the waist'
  }
};

export const RIBBON_ORDER = [
  'ballet',
  'burgundy',
  'olive',
  'twine',
  'organza',
  'ginghamRibbon'
];

export const RIBBON_STYLES = {
  ballet: {
    id: 'ballet',
    label: 'Ballet Pink Satin',
    shortLabel: 'Ballet Satin',
    swatch: '#E8B2BE',
    swatchCSS: 'background-color: #E8B2BE;',
    main: '#E8B2BE',
    dark: '#C48494',
    deep: '#9F6272',
    light: '#F9E3E8',
    edge: '#A36575'
  },
  burgundy: {
    id: 'burgundy',
    label: 'Burgundy Velvet',
    shortLabel: 'Burgundy',
    swatch: '#6E232D',
    swatchCSS: 'background-color: #6E232D;',
    main: '#6E232D',
    dark: '#4D141C',
    deep: '#380C12',
    light: '#933D49',
    edge: '#380C12'
  },
  olive: {
    id: 'olive',
    label: 'Olive Silk',
    shortLabel: 'Olive Silk',
    swatch: '#617259',
    swatchCSS: 'background-color: #617259;',
    main: '#617259',
    dark: '#465440',
    deep: '#34402F',
    light: '#86997D',
    edge: '#34402F'
  },
  twine: {
    id: 'twine',
    label: 'Raw Twine',
    shortLabel: 'Raw Twine',
    swatch: '#A68C64',
    swatchCSS: 'background-color: #A68C64;',
    main: '#A88E66',
    dark: '#7E6745',
    deep: '#5E4B2E',
    light: '#CCBA97',
    edge: '#5E4B2E'
  },
  organza: {
    id: 'organza',
    label: 'Sheer Organza',
    shortLabel: 'Organza',
    swatch: '#EFE8DA',
    swatchCSS: 'background-color: #EFE8DA; border-style: dashed;',
    main: '#F4EFE4',
    dark: '#DDD4C3',
    deep: '#C7BCA8',
    light: '#FFFFFF',
    edge: '#BEB29C'
  },
  ginghamRibbon: {
    id: 'ginghamRibbon',
    label: 'Gingham Ribbon',
    shortLabel: 'Gingham',
    swatch: '#C96D59',
    swatchCSS: 'background-color: #F7F2E8; background-image: repeating-linear-gradient(0deg, rgba(184,93,67,0.45) 0 3px, transparent 3px 6px), repeating-linear-gradient(90deg, rgba(184,93,67,0.45) 0 3px, transparent 3px 6px);',
    main: '#C96D59',
    dark: '#A44D3B',
    deep: '#7E3526',
    light: '#F7F2E8',
    edge: '#8C3F2F'
  }
};

const ROLE_CONFIG = {
  foliage: {
    maxSpread: 29,
    singleBias: -16,
    scaleRange: [0.96, 1.08],
    yRange: [-12, -2]
  },
  filler: {
    maxSpread: 25,
    singleBias: -11,
    scaleRange: [0.92, 1.04],
    yRange: [-2, 14]
  },
  secondary: {
    maxSpread: 32,
    singleBias: 15,
    scaleRange: [0.95, 1.05],
    yRange: [-6, 8]
  },
  focal: {
    maxSpread: 22,
    singleBias: -3,
    scaleRange: [0.94, 1.04],
    yRange: [2, 20]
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
 * Fan angles remain stable per stem seed/creation order while zIndex strictly obeys layerOrder.
 * @param {Array<Object>} stems - Array of stem state objects
 * @param {Object} catalog - FLOWER_CATALOG metadata keyed by stem.type
 * @returns {Array<Object>} Arranged stem layout objects
 */
export function arrangeBouquet(stems, catalog) {
  const buckets = {
    foliage: [],
    filler: [],
    secondary: [],
    focal: []
  };

  // Sort deterministically by creation sequence/seed for stable fan positions
  const fanOrdered = stems
    .map((stem, idx) => ({ stem, idx }))
    .sort((a, b) => (a.stem.seed ?? a.idx) - (b.stem.seed ?? b.idx));

  fanOrdered.forEach(({ stem, idx }) => {
    const spec = Object.hasOwn(catalog, stem.type) ? catalog[stem.type] : null;
    const role = spec ? spec.role : 'focal';
    if (!buckets[role]) buckets[role] = [];
    buckets[role].push({ stem, spec, orderIndex: idx });
  });

  // Compute exact normalized layerOrder -> contiguous zIndex (10 .. 10+N-1)
  const stackOrdered = stems
    .map((stem, idx) => ({ stem, idx }))
    .sort((a, b) => {
      const la = typeof a.stem.layerOrder === 'number' ? a.stem.layerOrder : a.idx;
      const lb = typeof b.stem.layerOrder === 'number' ? b.stem.layerOrder : b.idx;
      if (la !== lb) return la - lb;
      return a.idx - b.idx;
    });

  const layerRankByUid = new Map();
  stackOrdered.forEach(({ stem }, rank) => {
    layerRankByUid.set(stem.uid, rank);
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
        const goldenPhase = (((slotIndex * 1.6180339) % 1) - 0.5) * 3.0;
        baseAngle = norm * cfg.maxSpread + goldenPhase + jitterAngle;
      }

      const manualAngle = Number(stem.angleOffset) || 0;
      const angle = Math.max(-44, Math.min(44, baseAngle + manualAngle));

      const [minY, maxY] = cfg.yRange;
      const centerFactor = 1 - Math.min(1, Math.abs(angle) / 30);
      const yOffset =
        role === 'focal'
          ? minY + (1 - centerFactor) * (maxY - minY) * 0.65 + (slotIndex % 2) * 5 + jitterY
          : minY + ((slotIndex % 3) / 2) * (maxY - minY) + jitterY;

      // Lift the center bloom of a fan clear of its neighbors' leaves.
      const crown = role === 'focal' && total >= 3 ? 48 * Math.max(0, 1 - Math.abs(baseAngle) / 14) : 0;
      const [minS, maxS] = cfg.scaleRange;
      const autoScale = Number(
        (minS + ((jitterScale + 1) / 2) * (maxS - minS)).toFixed(3)
      );
      const scale =
        typeof stem.scale === 'number' && Number.isFinite(stem.scale)
          ? Number(Math.max(0.84, Math.min(1.16, stem.scale)).toFixed(3))
          : autoScale;

      const flipX = Boolean(stem.flipX);
      const layerOrder = layerRankByUid.get(stem.uid) ?? 0;
      const zIndex = 10 + layerOrder;

      computedByUid.set(stem.uid, {
        ...stem,
        spec,
        role,
        baseAngle: Number(baseAngle.toFixed(1)),
        angle: Number(angle.toFixed(1)),
        yOffset: Number((yOffset - crown).toFixed(1)),
        scale,
        flipX,
        layerOrder,
        zIndex
      });
    });
  });

  return stems.map((stem) => computedByUid.get(stem.uid));
}

/**
 * Build paper <defs> (gradients + native SVG <pattern> textures) scoped by suffix ('back' | 'front')
 * so back and front wrap layers never collide on IDs.
 */
function buildWrapTheme(wrapId, layerSuffix) {
  const s = layerSuffix;
  switch (wrapId) {
    case 'linen':
      return {
        backFill: `url(#linen-base-${s})`,
        patternOverlay: `url(#linen-pat-${s})`,
        leftFill: `url(#linen-flap-l-${s})`,
        rightFill: `url(#linen-flap-r-${s})`,
        pocketColor: 'rgba(136, 122, 95, 0.22)',
        strokeColor: '#BDB298',
        creaseLine: '#B5A88C',
        rimHighlight: '#FFFDF7',
        defs: `
          <pattern id="linen-pat-${s}" width="8" height="8" patternUnits="userSpaceOnUse">
            <path d="M 0 2 L 8 2 M 0 6 L 8 6 M 2 0 L 2 8 M 6 0 L 6 8" stroke="#C8BD9F" stroke-width="0.55" opacity="0.5"/>
          </pattern>
          <linearGradient id="linen-base-${s}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#ECE5D3" />
            <stop offset="58%" stop-color="#DFD6BF" />
            <stop offset="100%" stop-color="#CCC1A5" />
          </linearGradient>
          <linearGradient id="linen-flap-l-${s}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#F1EBDC" />
            <stop offset="100%" stop-color="#D8CEB6" />
          </linearGradient>
          <linearGradient id="linen-flap-r-${s}" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#FAF6EC" />
            <stop offset="60%" stop-color="#E7DFCB" />
            <stop offset="100%" stop-color="#D2C7AE" />
          </linearGradient>
        `
      };

    case 'gingham':
      return {
        backFill: `url(#gingham-base-${s})`,
        patternOverlay: `url(#gingham-pat-${s})`,
        leftFill: `url(#gingham-base-${s})`,
        rightFill: `url(#gingham-base-${s})`,
        pocketColor: 'rgba(62, 86, 65, 0.2)',
        strokeColor: '#9FB099',
        creaseLine: '#7E9178',
        rimHighlight: '#FFFDF9',
        defs: `
          <pattern id="gingham-pat-${s}" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="18" height="18" fill="none" />
            <rect x="0" y="0" width="9" height="18" fill="#6D8B6F" fill-opacity="0.22" />
            <rect x="0" y="0" width="18" height="9" fill="#6D8B6F" fill-opacity="0.22" />
          </pattern>
          <linearGradient id="gingham-base-${s}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#FAF6EE" />
            <stop offset="68%" stop-color="#F2ECE0" />
            <stop offset="100%" stop-color="#E2DAC8" />
          </linearGradient>
        `
      };

    case 'polka':
      return {
        backFill: `url(#polka-base-${s})`,
        patternOverlay: `url(#polka-pat-${s})`,
        leftFill: `url(#polka-base-${s})`,
        rightFill: `url(#polka-flap-r-${s})`,
        pocketColor: 'rgba(154, 102, 110, 0.2)',
        strokeColor: '#D6B1B7',
        creaseLine: '#C69BA2',
        rimHighlight: '#FFF9FA',
        defs: `
          <pattern id="polka-pat-${s}" width="26" height="26" patternUnits="userSpaceOnUse">
            <path d="M 6.5 4 C 8.1 4, 9.2 5.1, 9.1 6.6 C 9.0 8.1, 7.9 9.1, 6.4 9.0 C 4.9 8.9, 3.9 7.8, 4.0 6.3 C 4.1 4.9, 5.1 4.0, 6.5 4 Z" fill="#FFFDF8" fill-opacity="0.78"/>
            <path d="M 19.6 17 C 21.1 17.1, 22.1 18.1, 22.0 19.6 C 21.9 21.1, 20.8 22.0, 19.3 21.9 C 17.8 21.8, 16.9 20.7, 17.0 19.2 C 17.1 17.8, 18.2 16.9, 19.6 17 Z" fill="#FFFDF8" fill-opacity="0.72"/>
          </pattern>
          <linearGradient id="polka-base-${s}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#F5DFE2" />
            <stop offset="65%" stop-color="#ECD0D4" />
            <stop offset="100%" stop-color="#DFBAC0" />
          </linearGradient>
          <linearGradient id="polka-flap-r-${s}" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#F7E4E7" />
            <stop offset="65%" stop-color="#EED4D8" />
            <stop offset="100%" stop-color="#DFBCC2" />
          </linearGradient>
        `
      };

    case 'newsprint':
      return {
        backFill: `url(#news-base-${s})`,
        patternOverlay: `url(#news-pat-${s})`,
        leftFill: `url(#news-base-${s})`,
        rightFill: `url(#news-flap-r-${s})`,
        pocketColor: 'rgba(84, 78, 68, 0.22)',
        strokeColor: '#C5BCAA',
        creaseLine: '#B4AA96',
        rimHighlight: '#F9F5EA',
        defs: `
          <pattern id="news-pat-${s}" width="54" height="58" patternUnits="userSpaceOnUse" patternTransform="rotate(-8)">
            <rect width="54" height="58" fill="none"/>
            <!-- Editorial Column Rules & Faint Typography Lines -->
            <path d="M 3 5 H 24 M 3 9 H 22 M 3 13 H 25 M 3 17 H 19 M 3 23 H 24 M 3 27 H 21 M 3 31 H 24 M 3 35 H 16" stroke="#4D4A43" stroke-width="0.9" opacity="0.16"/>
            <path d="M 29 5 H 51 M 29 9 H 48 M 29 13 H 50 M 29 17 H 44 M 29 41 H 50 M 29 45 H 46 M 29 49 H 51 M 29 53 H 42" stroke="#4D4A43" stroke-width="0.9" opacity="0.15"/>
            <path d="M 26.5 3 V 55 M 3 20 H 25 M 29 21 H 51" stroke="#4D4A43" stroke-width="0.5" opacity="0.18"/>
            <!-- Delicate Botanical Engraving Motif -->
            <path d="M 39 36 C 39 30, 41 26, 44 23 M 40 31 C 36 30, 35 28, 37 26 C 39 27, 40 29, 40 31 Z M 41 28 C 44 27, 46 29, 44 31 C 42 31, 41 30, 41 28 Z" fill="none" stroke="#3E5641" stroke-width="0.7" opacity="0.22"/>
            <path d="M 12 52 C 13 46, 15 43, 18 40 M 14 47 C 10 46, 9 44, 11 42 C 13 43, 14 45, 14 47 Z" fill="none" stroke="#4D4A43" stroke-width="0.7" opacity="0.18"/>
          </pattern>
          <linearGradient id="news-base-${s}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#EFE8D9" />
            <stop offset="60%" stop-color="#E6DEC9" />
            <stop offset="100%" stop-color="#D4C9B1" />
          </linearGradient>
          <linearGradient id="news-flap-r-${s}" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#F5EFE2" />
            <stop offset="60%" stop-color="#EAE1CE" />
            <stop offset="100%" stop-color="#D7CCB5" />
          </linearGradient>
        `
      };

    case 'pinstripe':
      return {
        backFill: `url(#pin-base-${s})`,
        patternOverlay: `url(#pin-pat-${s})`,
        leftFill: `url(#pin-base-${s})`,
        rightFill: `url(#pin-flap-r-${s})`,
        pocketColor: 'rgba(110, 112, 102, 0.2)',
        strokeColor: '#C8C2B3',
        creaseLine: '#B5AEA0',
        rimHighlight: '#FFFFFF',
        defs: `
          <pattern id="pin-pat-${s}" width="11" height="24" patternUnits="userSpaceOnUse">
            <path d="M 2 0 V 24" stroke="#7E867B" stroke-width="0.85" opacity="0.34"/>
            <path d="M 4.2 0 V 24" stroke="#A6ABA0" stroke-width="0.5" opacity="0.25"/>
          </pattern>
          <linearGradient id="pin-base-${s}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#F6F2E8" />
            <stop offset="65%" stop-color="#ECE7D9" />
            <stop offset="100%" stop-color="#DDD6C5" />
          </linearGradient>
          <linearGradient id="pin-flap-r-${s}" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#FAF7F0" />
            <stop offset="65%" stop-color="#F1ECE0" />
            <stop offset="100%" stop-color="#DFD8C6" />
          </linearGradient>
        `
      };

    case 'charcoal':
      return {
        backFill: `url(#char-base-${s})`,
        patternOverlay: '',
        leftFill: `url(#char-flap-l-${s})`,
        rightFill: `url(#char-flap-r-${s})`,
        pocketColor: 'rgba(12, 14, 12, 0.42)',
        strokeColor: '#1B1E1A',
        creaseLine: '#151814',
        rimHighlight: '#646D61',
        defs: `
          <linearGradient id="char-base-${s}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#363B35" />
            <stop offset="60%" stop-color="#282C27" />
            <stop offset="100%" stop-color="#1D201C" />
          </linearGradient>
          <linearGradient id="char-flap-l-${s}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#3C423A" />
            <stop offset="100%" stop-color="#252924" />
          </linearGradient>
          <linearGradient id="char-flap-r-${s}" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#474E44" />
            <stop offset="65%" stop-color="#2F342E" />
            <stop offset="100%" stop-color="#1E221D" />
          </linearGradient>
        `
      };

    case 'kraft':
    default:
      return {
        backFill: `url(#kraft-base-${s})`,
        patternOverlay: `url(#kraft-pat-${s})`,
        leftFill: `url(#kraft-flap-l-${s})`,
        rightFill: `url(#kraft-flap-r-${s})`,
        pocketColor: 'rgba(104, 80, 48, 0.25)',
        strokeColor: '#9A7D56',
        creaseLine: '#8D714B',
        rimHighlight: '#EFE1C6',
        defs: `
          <pattern id="kraft-pat-${s}" width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M 5 7 L 7 8 M 19 4 L 20 6 M 26 17 L 28 16 M 11 23 L 13 24 M 22 28 L 24 27" stroke="#7A5F3B" stroke-width="0.7" stroke-linecap="round" opacity="0.22"/>
          </pattern>
          <linearGradient id="kraft-base-${s}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#D1BA95" />
            <stop offset="60%" stop-color="#BD9F76" />
            <stop offset="100%" stop-color="#A3855C" />
          </linearGradient>
          <linearGradient id="kraft-flap-l-${s}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#D6BF99" />
            <stop offset="100%" stop-color="#B5976E" />
          </linearGradient>
          <linearGradient id="kraft-flap-r-${s}" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#E1CBA8" />
            <stop offset="65%" stop-color="#C8AD84" />
            <stop offset="100%" stop-color="#A88B62" />
          </linearGradient>
        `
      };
  }
}

/**
 * Render Back Collar + Shaded Inner Pocket behind all stems (z-index: 2).
 */
export function renderWrapBackSVG(wrapId = 'kraft') {
  if (wrapId === 'bare') {
    return '';
  }

  const theme = buildWrapTheme(wrapId, 'back');

  // Softly crinkled / organic scalloped upper paper silhouette
  const backCollarPath =
    'M 76 238 C 94 202, 126 172, 160 166 C 182 162, 202 178, 222 176 C 242 174, 266 158, 290 165 C 322 174, 348 202, 366 236 C 344 306, 308 380, 274 448 L 168 448 C 134 382, 98 308, 76 238 Z';

  // Inner pocket depth crescent behind the flowers
  const innerPocketPath =
    'M 118 258 C 154 236, 286 236, 322 258 C 302 328, 276 392, 256 446 L 184 446 C 164 392, 138 328, 118 258 Z';

  return `
    <svg viewBox="0 0 440 540" class="wrap-svg wrap-back-svg" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        ${theme.defs}
        <linearGradient id="pocket-depth-grad-back" x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stop-color="${theme.pocketColor}" stop-opacity="0.2" />
          <stop offset="55%" stop-color="${theme.pocketColor}" stop-opacity="0.72" />
          <stop offset="100%" stop-color="${theme.pocketColor}" stop-opacity="0.95" />
        </linearGradient>
      </defs>

      <!-- (a) Softly Crinkled Back Paper Collar -->
      <path d="${backCollarPath}" fill="${theme.backFill}" stroke="${theme.strokeColor}" stroke-opacity="0.45" stroke-width="1" stroke-linejoin="round"/>
      ${theme.patternOverlay ? `<path d="${backCollarPath}" fill="${theme.patternOverlay}"/>` : ''}

      <!-- Gentle Ruffle & Paper Pleat Lines -->
      <path d="M 152 172 C 168 242, 186 338, 200 442 M 292 170 C 274 242, 256 338, 242 442 M 222 178 C 222 252, 221 344, 220 442" fill="none" stroke="${theme.creaseLine}" stroke-width="0.9" opacity="0.35"/>

      <!-- (b) Shaded Inner Pocket for 3D Sleeve Depth -->
      <path d="${innerPocketPath}" fill="url(#pocket-depth-grad-back)"/>
    </svg>
  `;
}

/**
 * Render Asymmetric Overlapping Front Fold with Soft Crease Shadow (z-index: 60).
 */
export function renderWrapFrontSVG(wrapId = 'kraft') {
  if (wrapId === 'bare') {
    return '';
  }

  const theme = buildWrapTheme(wrapId, 'front');
  // Flared inner paper corners tuck the outer leaves inside the sleeve.
  const liner = 'M 16 244 Q 127 285 218 367 Q 330 276 424 239 C 386 315 306 371 263 444 L 177 444 C 138 377 56 332 16 244 Z';
  const leftFlapPath =
    'M 86 266 C 118 292, 152 316, 188 338 C 216 356, 236 372, 252 388 L 238 514 C 218 522, 196 518, 184 508 L 176 446 C 138 394, 104 328, 86 266 Z';
  const rightFlapPath =
    'M 356 262 C 322 296, 276 328, 228 358 C 204 373, 188 386, 176 396 L 186 510 C 206 522, 234 522, 252 510 L 264 446 C 302 392, 336 324, 356 262 Z';

  return `
    <svg viewBox="0 0 440 540" class="wrap-svg wrap-front-svg" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        ${theme.defs}
        <linearGradient id="fold-crease-shadow-front" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="rgba(31, 36, 31, 0)" />
          <stop offset="55%" stop-color="rgba(31, 36, 31, 0.14)" />
          <stop offset="100%" stop-color="rgba(31, 36, 31, 0.24)" />
        </linearGradient>
      </defs>

      <path d="${liner}" fill="${theme.backFill}" stroke="${theme.strokeColor}" stroke-opacity=".4"/>
      ${theme.patternOverlay ? `<path d="${liner}" fill="${theme.patternOverlay}"/>` : ''}
      <!-- Narrow contact shade on stems just inside the folded lip -->
      <path d="M 89 267 Q 147 310 216 354 Q 304 300 353 262" fill="none" stroke="#1F241F" stroke-opacity=".09" stroke-width="9"/>
      <path d="M 89 268 Q 147 312 216 356 Q 304 302 353 263" fill="none" stroke="#1F241F" stroke-opacity=".14" stroke-width="4"/>
      <!-- Left Under-Fold Flap -->
      <path d="${leftFlapPath}" fill="${theme.leftFill}" stroke="${theme.strokeColor}" stroke-opacity="0.45" stroke-width="1" stroke-linejoin="round"/>
      ${theme.patternOverlay ? `<path d="${leftFlapPath}" fill="${theme.patternOverlay}"/>` : ''}

      <!-- Soft Diffused Crease Shadow Cast by Overlapping Right Flap -->
      <path d="M 346 270 C 308 310, 248 348, 182 398 L 186 448 L 246 442 C 282 390, 318 330, 346 270 Z" fill="url(#fold-crease-shadow-front)" opacity="0.65"/>

      <!-- (c) Asymmetric Overlapping Front Fold -->
      <path d="${rightFlapPath}" fill="${theme.rightFill}" stroke="${theme.strokeColor}" stroke-opacity="0.48" stroke-width="1" stroke-linejoin="round"/>
      ${theme.patternOverlay ? `<path d="${rightFlapPath}" fill="${theme.patternOverlay}"/>` : ''}

      <!-- Soft Fold Edge Rim & Pleat Shading -->
      <path d="M 353 265 C 318 300, 274 331, 228 360 C 206 374, 190 387, 178 396" fill="none" stroke="${theme.rimHighlight}" stroke-width="1.35" stroke-linecap="round" opacity="0.72"/>
      <path d="M 216 448 C 213 472, 210 494, 208 514 M 242 448 C 242 472, 240 494, 239 512" fill="none" stroke="${theme.creaseLine}" stroke-width="0.9" opacity="0.34"/>
    </svg>
  `;
}

/**
 * Render asymmetric, organic hand-tied bows & ribbons around the waist (y = 445).
 */
export function renderRibbonSVG(ribbonId = 'ballet', wrapId = 'kraft') {
  const r = Object.hasOwn(RIBBON_STYLES, ribbonId) ? RIBBON_STYLES[ribbonId] : RIBBON_STYLES.ballet;
  const bandHalfWidth = wrapId === 'bare' ? 21 : 44;
  const knotShade = `<defs><radialGradient id="knot-shade">
    <stop stop-color="#1F241F" stop-opacity=".44"/><stop offset="1" stop-color="#1F241F" stop-opacity="0"/>
  </radialGradient></defs><ellipse cx="222" cy="448" rx="18" ry="12" fill="url(#knot-shade)"/>`;
  const leftX = 220 - bandHalfWidth;
  const rightX = 220 + bandHalfWidth;

  if (ribbonId === 'twine') {
    return `
      <svg viewBox="0 0 440 540" class="wrap-svg ribbon-svg" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <!-- Multi-Strand Wrapped Hemp Twine Around Waist -->
        <g fill="none" stroke-linecap="round">
          <path d="M ${leftX} 439 Q 220 445 ${rightX} 439" stroke="${r.dark}" stroke-width="3.2"/>
          <path d="M ${leftX} 444 Q 220 450 ${rightX} 444" stroke="${r.main}" stroke-width="3.4"/>
          <path d="M ${leftX} 449 Q 220 455 ${rightX} 449" stroke="${r.light}" stroke-width="2.8"/>
          <path d="M ${leftX} 444 Q 220 450 ${rightX} 444" stroke="${r.deep}" stroke-width="0.9" stroke-dasharray="2.5 4" opacity="0.5"/>
        </g>

        <!-- Asymmetric Drooping Rustic Twine Loops -->
        <path d="M 216 446 C 190 434, 174 448, 186 462 C 194 470, 208 462, 217 449" fill="none" stroke="${r.dark}" stroke-width="3.0" stroke-linecap="round"/>
        <path d="M 216 446 C 192 436, 178 449, 188 460" fill="none" stroke="${r.light}" stroke-width="1.3" stroke-linecap="round" opacity="0.7"/>
        <path d="M 224 446 C 248 438, 264 452, 250 465 C 242 472, 229 462, 222 449" fill="none" stroke="${r.main}" stroke-width="3.0" stroke-linecap="round"/>

        <!-- Gently Curving Natural Twine Tails -->
        <path d="M 218 449 C 206 472, 198 494, 188 516" fill="none" stroke="${r.dark}" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M 222 449 C 234 472, 246 492, 256 510" fill="none" stroke="${r.main}" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M 188 516 L 185 522 M 188 516 L 191 521 M 256 510 L 259 516 M 256 510 L 253 516" fill="none" stroke="${r.light}" stroke-width="1.2" stroke-linecap="round"/>

        ${knotShade}
        <!-- Pinched Twine Knot -->
        <path d="M 213 442 C 216 437, 224 437, 227 442 C 229 447, 226 452, 220 453 C 214 452, 211 447, 213 442 Z" fill="${r.main}" stroke="${r.edge}" stroke-opacity="0.45" stroke-width="0.9"/>
      </svg>
    `;
  }

  const isOrganza = ribbonId === 'organza';
  const isGingham = ribbonId === 'ginghamRibbon';

  const defs = isGingham
    ? `
      <defs>
        <pattern id="ribbon-gingham-pat" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(25)">
          <rect width="10" height="10" fill="#FAF5EB" />
          <rect x="0" y="0" width="5" height="10" fill="#C96D59" fill-opacity="0.46" />
          <rect x="0" y="0" width="10" height="5" fill="#C96D59" fill-opacity="0.46" />
        </pattern>
      </defs>
    `
    : `
      <defs>
        <linearGradient id="ribbon-loop-l" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${r.light}" />
          <stop offset="45%" stop-color="${r.main}" />
          <stop offset="100%" stop-color="${r.dark}" />
        </linearGradient>
        <linearGradient id="ribbon-loop-r" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${r.light}" />
          <stop offset="50%" stop-color="${r.main}" />
          <stop offset="100%" stop-color="${r.dark}" />
        </linearGradient>
      </defs>
    `;

  const mainFill = isGingham ? 'url(#ribbon-gingham-pat)' : r.main;
  const loopLeftFill = isGingham ? 'url(#ribbon-gingham-pat)' : 'url(#ribbon-loop-l)';
  const loopRightFill = isGingham ? 'url(#ribbon-gingham-pat)' : 'url(#ribbon-loop-r)';
  const loopOpacity = isOrganza ? '0.48' : '1';
  const bandOpacity = isOrganza ? '0.52' : '1';
  const tailOpacity = isOrganza ? '0.45' : '1';
  const stitchAttr = isOrganza
    ? `stroke="${r.edge}" stroke-width="1" stroke-dasharray="2.5 2"`
    : `stroke="${r.edge}" stroke-opacity="0.35" stroke-width="0.85"`;

  return `
    <svg viewBox="0 0 440 540" class="wrap-svg ribbon-svg" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      ${defs}

      <!-- Softly Gathered Horizontal Waist Band -->
      <path d="M ${leftX} 437 Q 220 443 ${rightX} 437 L ${rightX - 1} 454 Q 220 460 ${leftX + 1} 454 Z" fill="${mainFill}" fill-opacity="${bandOpacity}" ${stitchAttr}/>
      <path d="M ${leftX + 3} 442 Q 220 447 ${rightX - 3} 442" fill="none" stroke="${r.light}" stroke-width="1" opacity="${isOrganza ? '0.8' : '0.5'}"/>

      <!-- Gently Curving Swallowtail (V-Notched) Ribbon Tails -->
      <!-- Left Draping Swallowtail -->
      <path d="M 216 449 C 204 468, 189 490, 178 518 L 191 510 L 198 523 C 206 498, 214 474, 220 452 Z" fill="${isGingham ? mainFill : r.dark}" fill-opacity="${tailOpacity}" ${stitchAttr} stroke-linejoin="round"/>
      <!-- Right Longer Flowing Swallowtail -->
      <path d="M 224 449 C 237 472, 250 496, 260 526 L 247 517 L 239 528 C 232 500, 226 474, 220 452 Z" fill="${mainFill}" fill-opacity="${tailOpacity}" ${stitchAttr} stroke-linejoin="round"/>
      <path d="M 224 454 C 234 474, 244 494, 250 513" fill="none" stroke="${r.light}" stroke-width="0.9" opacity="0.5"/>

      <!-- Back Inner Bow Loop Shadows (Depth Layer) -->
      <path d="M 215 445 C 194 426, 170 434, 172 451 C 174 464, 198 464, 216 449 Z" fill="${isOrganza ? r.dark : r.deep}" fill-opacity="${isOrganza ? '0.28' : '0.88'}"/>
      <path d="M 225 446 C 246 430, 270 439, 267 456 C 264 468, 240 466, 224 450 Z" fill="${isOrganza ? r.dark : r.deep}" fill-opacity="${isOrganza ? '0.28' : '0.88'}"/>

      <!-- Asymmetric Drooping Front Bow Loops -->
      <!-- Left Fuller Loop -->
      <path d="M 216 444 C 192 422, 166 434, 168 453 C 170 470, 198 468, 217 449 Z" fill="${loopLeftFill}" fill-opacity="${loopOpacity}" ${stitchAttr}/>
      <!-- Inner Left Loop Crease Shadow -->
      <path d="M 181 449 C 188 441, 202 444, 212 448 C 202 453, 190 456, 181 449 Z" fill="${r.deep}" opacity="${isOrganza ? '0.18' : '0.32'}"/>

      <!-- Right Softly Drooping Loop -->
      <path d="M 224 445 C 248 428, 274 440, 270 459 C 266 474, 240 470, 223 450 Z" fill="${loopRightFill}" fill-opacity="${loopOpacity}" ${stitchAttr}/>
      <!-- Inner Right Loop Crease Shadow -->
      <path d="M 258 453 C 250 445, 238 446, 228 449 C 238 455, 249 459, 258 453 Z" fill="${r.deep}" opacity="${isOrganza ? '0.18' : '0.32'}"/>

      <!-- Satin / Silk Loop Rim Highlights -->
      <path d="M 174 444 C 184 432, 200 434, 212 442" fill="none" stroke="${r.light}" stroke-width="1.2" stroke-linecap="round" opacity="${isOrganza ? '0.85' : '0.62'}"/>
      <path d="M 264 449 C 254 437, 239 438, 228 444" fill="none" stroke="${r.light}" stroke-width="1.2" stroke-linecap="round" opacity="${isOrganza ? '0.85' : '0.62'}"/>

      ${knotShade}
      <!-- Pinched Center Knot with Soft Gather Creases -->
      <path d="M 212 438 C 216 433, 224 433, 228 438 C 231 445, 229 452, 220 454 C 211 452, 209 445, 212 438 Z" fill="${isGingham ? mainFill : r.dark}" fill-opacity="${isOrganza ? '0.65' : '1'}" ${stitchAttr}/>
      <path d="M 215 441 Q 220 439 225 441 M 216 447 Q 220 449 224 447" fill="none" stroke="${r.light}" stroke-width="0.95" stroke-linecap="round" opacity="0.6"/>
    </svg>
  `;
}

// ============================================================================
// ARTISANAL WAX SEALS (Organic poured silhouette, zero circle primitives)
// ============================================================================

export const WAX_SEAL_ORDER = ['crimson', 'gold', 'sage', 'quartz', 'navy'];

export const WAX_SEAL_STYLES = {
  crimson: {
    id: 'crimson',
    label: 'Crimson Wax',
    main: '#9E2A32',
    light: '#CC5C64',
    deep: '#5E1218',
    rim: '#7C1C23',
    emblem: '#E7B0A9',
    swatch: '#9E2A32',
  },
  gold: {
    id: 'gold',
    label: 'Antique Gold',
    main: '#C19A49',
    light: '#E7CB7F',
    deep: '#7E5E1E',
    rim: '#9A762A',
    emblem: '#F9EBC1',
    swatch: '#C19A49',
  },
  sage: {
    id: 'sage',
    label: 'Sage Wax',
    main: '#526E55',
    light: '#82A085',
    deep: '#2F4532',
    rim: '#3D5740',
    emblem: '#D1E3D2',
    swatch: '#526E55',
  },
  quartz: {
    id: 'quartz',
    label: 'Rose Quartz',
    main: '#C8838F',
    light: '#E9B3BC',
    deep: '#8C4B57',
    rim: '#A6616D',
    emblem: '#FADFE4',
    swatch: '#C8838F',
  },
  navy: {
    id: 'navy',
    label: 'Dusty Navy',
    main: '#34475E',
    light: '#5F7692',
    deep: '#1B2939',
    rim: '#26384B',
    emblem: '#C2D1E3',
    swatch: '#34475E',
  },
};

/**
 * Generates an embossed, irregular hand-poured SVG Wax Seal.
 * Uses only organic <path> geometry (zero <circle> primitives).
 */
export function renderWaxSealSVG(sealId = 'crimson', idSuffix = 'card') {
  const s = Object.hasOwn(WAX_SEAL_STYLES, sealId) ? WAX_SEAL_STYLES[sealId] : WAX_SEAL_STYLES.crimson;
  const uid = String(idSuffix).replace(/[^A-Za-z0-9_-]/g, '') || 'card';

  return `
    <svg viewBox="0 0 84 84" class="wax-seal-svg" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <radialGradient id="wax-body-${uid}" cx="36%" cy="32%" r="68%">
          <stop offset="0%" stop-color="${s.light}" />
          <stop offset="48%" stop-color="${s.main}" />
          <stop offset="100%" stop-color="${s.deep}" />
        </radialGradient>
        <radialGradient id="wax-well-${uid}" cx="62%" cy="64%" r="68%">
          <stop offset="0%" stop-color="${s.light}" stop-opacity="0.72" />
          <stop offset="55%" stop-color="${s.rim}" />
          <stop offset="100%" stop-color="${s.deep}" />
        </radialGradient>
      </defs>

      <!-- Soft Cast Drop Shadow Below Wax -->
      <path d="M 43 11 C 54 9, 64 14, 70 22 C 77 30, 79 42, 74 52 C 71 62, 65 71, 54 75 C 43 79, 31 78, 22 71 C 13 64, 8 53, 10 42 C 11 31, 17 19, 27 14 C 33 11, 38 11, 43 11 Z" fill="#1F241F" fill-opacity="0.22" transform="translate(1.5, 2.2)" />

      <!-- Irregular Hand-Poured Outer Wax Silhouette -->
      <path d="M 42 9 C 52 8, 62 12, 69 20 C 74 26, 77 35, 76 44 C 75 51, 72 56, 69 62 C 64 69, 57 74, 48 76 C 39 78, 30 77, 22 72 C 15 67, 10 59, 9 50 C 8 41, 10 31, 16 23 C 22 15, 32 10, 42 9 Z" fill="url(#wax-body-${uid})" stroke="${s.deep}" stroke-opacity="0.45" stroke-width="1" />

      <!-- Organic Rim Swell Highlights -->
      <path d="M 16 34 C 19 20, 31 12, 46 12 C 56 12, 64 16, 68 23" fill="none" stroke="${s.light}" stroke-width="1.6" stroke-linecap="round" opacity="0.55" />
      <path d="M 22 69 C 34 75, 50 75, 62 67" fill="none" stroke="${s.deep}" stroke-width="1.8" stroke-linecap="round" opacity="0.55" />

      <!-- Recessed Inner Brass-Stamp Well -->
      <path d="M 42 18 C 55 18, 66 28, 66 42 C 66 56, 55 66, 42 66 C 28 66, 18 56, 18 42 C 18 28, 28 18, 42 18 Z" fill="url(#wax-well-${uid})" stroke="${s.light}" stroke-opacity="0.45" stroke-width="1.1" />
      <path d="M 42 21 C 53 21, 63 30, 63 42 C 63 53, 53 63, 42 63 C 30 63, 21 53, 21 42 C 21 30, 30 21, 42 21 Z" fill="none" stroke="${s.deep}" stroke-opacity="0.65" stroke-width="1.2" />

      <!-- Embossed Botanical Sprig Crest Inside Seal -->
      <g fill="none" stroke-linecap="round" stroke-linejoin="round">
        <!-- Main Stem Shadow + Relief -->
        <path d="M 42 56 C 41 48, 42 38, 43 28" stroke="${s.deep}" stroke-width="2.1" opacity="0.55" transform="translate(0.7, 0.8)" />
        <path d="M 42 56 C 41 48, 42 38, 43 28" stroke="${s.emblem}" stroke-width="1.6" opacity="0.88" />
        <!-- Left & Right Botanical Leaves -->
        <path d="M 42 48 C 36 47, 32 43, 31 38 C 36 38, 40 42, 42 48 Z" fill="${s.emblem}" fill-opacity="0.82" stroke="${s.deep}" stroke-opacity="0.35" stroke-width="0.6" />
        <path d="M 42 45 C 48 44, 52 40, 53 35 C 48 35, 44 39, 42 45 Z" fill="${s.emblem}" fill-opacity="0.82" stroke="${s.deep}" stroke-opacity="0.35" stroke-width="0.6" />
        <path d="M 42 38 C 37 36, 34 32, 34 28 C 38 29, 41 33, 42 38 Z" fill="${s.emblem}" fill-opacity="0.78" stroke="${s.deep}" stroke-opacity="0.35" stroke-width="0.6" />
        <!-- Crown Petal Trio -->
        <path d="M 43 28 C 40 24, 41 21, 43 21 C 45 21, 46 24, 43 28 Z" fill="${s.emblem}" fill-opacity="0.9" />
        <path d="M 43 28 C 46 25, 49 25, 49 27 C 48 29, 45 29, 43 28 Z" fill="${s.emblem}" fill-opacity="0.78" />
      </g>
    </svg>
  `;
}
