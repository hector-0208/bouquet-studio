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
    swatch: '#B48D5C',
    swatchCSS: 'background-color: #B48D5C; background-image: radial-gradient(rgba(74,52,28,0.28) 1px, transparent 1px); background-size: 6px 6px;',
    description: 'Fibrous unbleached botanical kraft'
  },
  linen: {
    id: 'linen',
    label: 'Pressed Linen',
    shortLabel: 'Pressed Linen',
    swatch: '#CFC0A0',
    swatchCSS: 'background-color: #D5C7AA; background-image: repeating-linear-gradient(0deg, rgba(112,96,68,0.24) 0 1px, transparent 1px 4px), repeating-linear-gradient(90deg, rgba(112,96,68,0.24) 0 1px, transparent 1px 4px);',
    description: 'Heavy oatmeal flax woven paper'
  },
  gingham: {
    id: 'gingham',
    label: 'Sage Gingham',
    shortLabel: 'Sage Gingham',
    swatch: '#7A9679',
    swatchCSS: 'background-color: #EFE7D4; background-image: repeating-linear-gradient(45deg, rgba(78,108,82,0.44) 0 5px, transparent 5px 10px), repeating-linear-gradient(-45deg, rgba(78,108,82,0.44) 0 5px, transparent 5px 10px);',
    description: '45° woven sage gingham on warm ecru'
  },
  polka: {
    id: 'polka',
    label: 'Blush Polka Dot',
    shortLabel: 'Blush Polka',
    swatch: '#D8A3AD',
    swatchCSS: 'background-color: #DDA8B2; background-image: radial-gradient(at 4px 4px, #FCF7EF 1.9px, transparent 2.2px); background-size: 9px 9px;',
    description: 'Antique rosewood tissue with ivory dots'
  },
  newsprint: {
    id: 'newsprint',
    label: 'Vintage Newsprint',
    shortLabel: 'Newsprint',
    swatch: '#D5C6A7',
    swatchCSS: 'background-color: #DDD0B4; background-image: repeating-linear-gradient(180deg, rgba(58,53,45,0.34) 0 1px, transparent 1px 4px);',
    description: 'Aged botanical broadsheet journal'
  },
  pinstripe: {
    id: 'pinstripe',
    label: 'French Pinstripe',
    shortLabel: 'Pinstripe',
    swatch: '#DFD3B9',
    swatchCSS: 'background-color: #E7DCC5; background-image: repeating-linear-gradient(90deg, rgba(74,88,73,0.48) 0 1px, transparent 1px 5px);',
    description: 'Crisp slate ticks on stone parchment'
  },
  charcoal: {
    id: 'charcoal',
    label: 'Charcoal Tissue',
    shortLabel: 'Charcoal',
    swatch: '#2B2F2A',
    swatchCSS: 'background-color: #2B2F2A;',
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
    label: 'Ballet Pink Silk',
    shortLabel: 'Ballet Silk',
    swatch: '#D3929F',
    swatchCSS: 'background-color: #D3929F; background-image: repeating-linear-gradient(0deg, rgba(112,56,68,0.14) 0 1px, transparent 1px 3px);',
    main: '#D3929F',
    dark: '#AF6E7C',
    deep: '#884B59',
    light: '#E3B2BC',
    edge: '#824653'
  },
  burgundy: {
    id: 'burgundy',
    label: 'Burgundy Velvet',
    shortLabel: 'Burgundy',
    swatch: '#64222B',
    swatchCSS: 'background-color: #64222B;',
    main: '#64222B',
    dark: '#48151C',
    deep: '#310B11',
    light: '#7E353F',
    edge: '#2C0A0F'
  },
  olive: {
    id: 'olive',
    label: 'Olive Grosgrain',
    shortLabel: 'Olive Silk',
    swatch: '#586A50',
    swatchCSS: 'background-color: #586A50; background-image: repeating-linear-gradient(0deg, rgba(28,36,24,0.18) 0 1px, transparent 1px 3px);',
    main: '#586A50',
    dark: '#3F4E38',
    deep: '#2B3626',
    light: '#728669',
    edge: '#2D3828'
  },
  twine: {
    id: 'twine',
    label: 'Raw Twine',
    shortLabel: 'Raw Twine',
    swatch: '#9B8058',
    swatchCSS: 'background-color: #9B8058;',
    main: '#9B8058',
    dark: '#755D3A',
    deep: '#534025',
    light: '#B9A179',
    edge: '#4F3C22'
  },
  organza: {
    id: 'organza',
    label: 'Sheer Organza',
    shortLabel: 'Organza',
    swatch: '#EAE2D2',
    swatchCSS: 'background-color: #EAE2D2; border-style: dashed;',
    main: '#ECE5D6',
    dark: '#CFC4B0',
    deep: '#B3A690',
    light: '#F7F3EA',
    edge: '#9C8F79'
  },
  ginghamRibbon: {
    id: 'ginghamRibbon',
    label: 'Gingham Ribbon',
    shortLabel: 'Gingham',
    swatch: '#BE6450',
    swatchCSS: 'background-color: #F1E9DA; background-image: repeating-linear-gradient(0deg, rgba(168,78,58,0.52) 0 3px, transparent 3px 6px), repeating-linear-gradient(90deg, rgba(168,78,58,0.52) 0 3px, transparent 3px 6px);',
    main: '#BE6450',
    dark: '#964534',
    deep: '#6F2F21',
    light: '#F1E9DA',
    edge: '#7A3527'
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
 * Deterministic seamless botanical paper fiber & fleck texture markup (zero <circle> tags).
 */
function buildPaperGrainMarkup(darkHex, lightHex, { density = 26, tile = 44, seed = 13, hairOpacity = 0.2, speckOpacity = 0.28 } = {}) {
  const parts = [];
  for (let i = 0; i < density; i++) {
    const x = (((seededSigned(seed + i, 2) + 1) * 0.5) * (tile - 4) + 2).toFixed(1);
    const y = (((seededSigned(seed + i, 5) + 1) * 0.5) * (tile - 4) + 2).toFixed(1);
    const dx = (seededSigned(seed + i, 7) * 3.8).toFixed(1);
    const dy = (seededSigned(seed + i, 11) * 2.2).toFixed(1);
    const nx = Number(x);
    const ny = Number(y);
    if (i % 3 === 0) {
      parts.push(`<path d="M${x} ${y} l${dx} ${dy}" stroke="${lightHex}" stroke-width="0.6" stroke-linecap="round" opacity="${(hairOpacity * 0.9).toFixed(2)}"/>`);
    } else if (i % 2 === 0) {
      parts.push(`<path d="M${x} ${y} q${(Number(dx) * 0.5).toFixed(1)} ${(Number(dy) * 0.8).toFixed(1)} ${dx} ${dy}" stroke="${darkHex}" stroke-width="0.65" stroke-linecap="round" fill="none" opacity="${hairOpacity.toFixed(2)}"/>`);
    } else {
      parts.push(`<path d="M${nx.toFixed(1)} ${ny.toFixed(1)} l1.1 -0.3 l0.4 0.9 l-1.1 0.4 z" fill="${darkHex}" opacity="${speckOpacity.toFixed(2)}"/>`);
    }
  }
  return parts.join('');
}

/**
 * Build paper <defs> (gradients + native SVG <pattern> textures) scoped by suffix ('back' | 'front')
 * so back and front wrap layers never collide on IDs.
 */
function buildWrapTheme(wrapId, layerSuffix) {
  const s = layerSuffix;
  switch (wrapId) {
    case 'linen': {
      const grain = buildPaperGrainMarkup('#6E5D40', '#FBF6EA', { density: 20, tile: 48, seed: 21, hairOpacity: 0.16, speckOpacity: 0.2 });
      return {
        backFill: `url(#linen-base-${s})`,
        patternOverlay: `url(#linen-pat-${s})`,
        leftFill: `url(#linen-flap-l-${s})`,
        rightFill: `url(#linen-flap-r-${s})`,
        skirtFill: `url(#linen-flap-l-${s})`,
        pocketTop: 'rgba(62, 52, 36, 0.24)',
        pocketDeep: 'rgba(42, 34, 22, 0.62)',
        strokeColor: '#8B7957',
        creaseLine: '#7C6B4B',
        creaseRidge: '#F8F2E2',
        rimHighlight: '#FAF4E6',
        tissueFill: '#F7F1E2',
        tissueShade: '#DDD1B8',
        tissueEdge: '#AEA082',
        defs: `
          <pattern id="linen-pat-${s}" width="48" height="48" patternUnits="userSpaceOnUse">
            <path d="M0 3H48M0 9H48M0 15H48M0 21H48M0 27H48M0 33H48M0 39H48M0 45H48" stroke="#7E6C4D" stroke-width="0.55" opacity="0.24"/>
            <path d="M3 0V48M9 0V48M15 0V48M21 0V48M27 0V48M33 0V48M39 0V48M45 0V48" stroke="#6E5D40" stroke-width="0.5" opacity="0.22"/>
            <path d="M6 0V48M18 0V48M30 0V48M42 0V48M0 12H48M0 36H48" stroke="#F8F3E6" stroke-width="0.5" opacity="0.34"/>
            <path d="M11 9h7M28 21h9M7 33h6M33 45h8" stroke="#6A583C" stroke-width="1" stroke-linecap="round" opacity="0.22"/>
            ${grain}
          </pattern>
          <linearGradient id="linen-base-${s}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#DFD2B7" />
            <stop offset="56%" stop-color="#CBB996" />
            <stop offset="100%" stop-color="#B09A73" />
          </linearGradient>
          <linearGradient id="linen-flap-l-${s}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#DFD1B5" />
            <stop offset="100%" stop-color="#B5A079" />
          </linearGradient>
          <linearGradient id="linen-flap-r-${s}" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#EDE3CD" />
            <stop offset="58%" stop-color="#D4C4A3" />
            <stop offset="100%" stop-color="#B5A079" />
          </linearGradient>
        `
      };
    }

    case 'gingham': {
      const grain = buildPaperGrainMarkup('#4A5C48', '#FAF6EB', { density: 18, tile: 42, seed: 34, hairOpacity: 0.14, speckOpacity: 0.16 });
      return {
        backFill: `url(#gingham-base-${s})`,
        patternOverlay: `url(#gingham-pat-${s})`,
        leftFill: `url(#gingham-flap-l-${s})`,
        rightFill: `url(#gingham-base-${s})`,
        skirtFill: `url(#gingham-flap-l-${s})`,
        pocketTop: 'rgba(38, 54, 41, 0.28)',
        pocketDeep: 'rgba(24, 38, 28, 0.64)',
        strokeColor: '#697F68',
        creaseLine: '#516952',
        creaseRidge: '#FAF6EB',
        rimHighlight: '#FAF5E8',
        tissueFill: '#FAF4E7',
        tissueShade: '#DFD5BE',
        tissueEdge: '#9AA892',
        defs: `
          <pattern id="gingham-pat-${s}" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(44)">
            <rect width="22" height="22" fill="none" />
            <rect x="0" y="0" width="11" height="22" fill="#5F7E62" fill-opacity="0.32" />
            <rect x="0" y="0" width="22" height="11" fill="#5F7E62" fill-opacity="0.32" />
            <path d="M0 3H22M0 7H22M3 0V22M7 0V22" stroke="#3F5B42" stroke-width="0.45" opacity="0.28"/>
            <path d="M14 0V22M18 0V22M0 14H22M0 18H22" stroke="#FCF8EE" stroke-width="0.45" opacity="0.32"/>
            ${grain}
          </pattern>
          <linearGradient id="gingham-base-${s}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#F1E9D6" />
            <stop offset="66%" stop-color="#DFD4BA" />
            <stop offset="100%" stop-color="#C5B698" />
          </linearGradient>
          <linearGradient id="gingham-flap-l-${s}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#E5DBC4" />
            <stop offset="100%" stop-color="#BFAF90" />
          </linearGradient>
        `
      };
    }

    case 'polka': {
      const grain = buildPaperGrainMarkup('#7C4C55', '#FCF6F1', { density: 18, tile: 42, seed: 55, hairOpacity: 0.14, speckOpacity: 0.16 });
      return {
        backFill: `url(#polka-base-${s})`,
        patternOverlay: `url(#polka-pat-${s})`,
        leftFill: `url(#polka-base-${s})`,
        rightFill: `url(#polka-flap-r-${s})`,
        skirtFill: `url(#polka-base-${s})`,
        pocketTop: 'rgba(110, 62, 71, 0.28)',
        pocketDeep: 'rgba(68, 34, 41, 0.62)',
        strokeColor: '#A97882',
        creaseLine: '#8F5E68',
        creaseRidge: '#FDF5F2',
        rimHighlight: '#FCF6F3',
        tissueFill: '#FCF3F3',
        tissueShade: '#E6CDD1',
        tissueEdge: '#BA8B94',
        defs: `
          <pattern id="polka-pat-${s}" width="28" height="28" patternUnits="userSpaceOnUse">
            <path d="M 7.2 4.3 C 8.9 4.2, 10.1 5.4, 10.0 7.0 C 9.9 8.6, 8.7 9.7, 7.0 9.6 C 5.4 9.5, 4.3 8.3, 4.4 6.7 C 4.5 5.2, 5.7 4.3, 7.2 4.3 Z" fill="#FCF7EE" fill-opacity="0.82"/>
            <path d="M 21.1 18.2 C 22.8 18.3, 23.9 19.4, 23.8 21.0 C 23.7 22.6, 22.5 23.7, 20.8 23.6 C 19.2 23.5, 18.1 22.3, 18.2 20.7 C 18.3 19.2, 19.5 18.2, 21.1 18.2 Z" fill="#FCF7EE" fill-opacity="0.78"/>
            ${grain}
          </pattern>
          <linearGradient id="polka-base-${s}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#DFB4BD" />
            <stop offset="62%" stop-color="#CB96A1" />
            <stop offset="100%" stop-color="#B07783" />
          </linearGradient>
          <linearGradient id="polka-flap-r-${s}" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#E7C2C9" />
            <stop offset="64%" stop-color="#D29FA9" />
            <stop offset="100%" stop-color="#B67D89" />
          </linearGradient>
        `
      };
    }

    case 'newsprint': {
      const grain = buildPaperGrainMarkup('#534B3E', '#F8F2E4', { density: 26, tile: 48, seed: 71, hairOpacity: 0.16, speckOpacity: 0.22 });
      return {
        backFill: `url(#news-base-${s})`,
        patternOverlay: `url(#news-pat-${s})`,
        leftFill: `url(#news-base-${s})`,
        rightFill: `url(#news-flap-r-${s})`,
        skirtFill: `url(#news-base-${s})`,
        pocketTop: 'rgba(54, 49, 40, 0.28)',
        pocketDeep: 'rgba(36, 32, 25, 0.65)',
        strokeColor: '#91856F',
        creaseLine: '#7E725C',
        creaseRidge: '#F7F1E2',
        rimHighlight: '#F7F1E3',
        tissueFill: '#F5EFE0',
        tissueShade: '#DDD1B7',
        tissueEdge: '#A3977F',
        defs: `
          <pattern id="news-pat-${s}" width="56" height="60" patternUnits="userSpaceOnUse" patternTransform="rotate(-9)">
            <rect width="56" height="60" fill="none"/>
            <!-- Masthead & Column Borders -->
            <path d="M2 3.5H54M2 5.2H54M28 7V58M2 22.5H26M30 23.5H54" stroke="#36322B" stroke-width="0.65" opacity="0.34"/>
            <!-- Crisp Condensed Letterpress Copy Columns -->
            <path d="M2.5 8.5H25M2.5 11.5H22.5M2.5 14.5H25.5M2.5 17.5H24M2.5 20H18" stroke="#3D3931" stroke-width="1.05" opacity="0.32"/>
            <path d="M2.5 26H25M2.5 29H23M2.5 32H25M2.5 35H20M2.5 38H24.5M2.5 41H16" stroke="#3D3931" stroke-width="0.95" opacity="0.3"/>
            <path d="M30.5 8.5H53.5M30.5 11.5H50M30.5 14.5H53M30.5 17.5H46M30.5 20.5H52" stroke="#3D3931" stroke-width="1.05" opacity="0.32"/>
            <path d="M30.5 42H53M30.5 45H48.5M30.5 48H53.5M30.5 51H46M30.5 54H51" stroke="#3D3931" stroke-width="0.95" opacity="0.3"/>
            <!-- Fine Botanical Vignette Engraving -->
            <path d="M41 39C41 32 43 28 46 25M42 34C38 33 36 30 39 28C41 29 42 31 42 34ZM43 30C46 29 48 31 46 33C44 33 43 32 43 30Z" fill="none" stroke="#344B37" stroke-width="0.85" opacity="0.38"/>
            <path d="M11 56C12 49 15 46 18 43M13 51C9 50 8 47 10 45C12 46 13 48 13 51Z" fill="none" stroke="#3D3931" stroke-width="0.8" opacity="0.3"/>
            ${grain}
          </pattern>
          <linearGradient id="news-base-${s}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#E3D8BF" />
            <stop offset="58%" stop-color="#D1C2A3" />
            <stop offset="100%" stop-color="#B6A37E" />
          </linearGradient>
          <linearGradient id="news-flap-r-${s}" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#ECE2CC" />
            <stop offset="58%" stop-color="#D9CAA9" />
            <stop offset="100%" stop-color="#B9A581" />
          </linearGradient>
        `
      };
    }

    case 'pinstripe': {
      const grain = buildPaperGrainMarkup('#686B5E', '#FAF6EC', { density: 18, tile: 44, seed: 83, hairOpacity: 0.14, speckOpacity: 0.16 });
      return {
        backFill: `url(#pin-base-${s})`,
        patternOverlay: `url(#pin-pat-${s})`,
        leftFill: `url(#pin-base-${s})`,
        rightFill: `url(#pin-flap-r-${s})`,
        skirtFill: `url(#pin-base-${s})`,
        pocketTop: 'rgba(66, 71, 61, 0.24)',
        pocketDeep: 'rgba(42, 46, 39, 0.6)',
        strokeColor: '#979180',
        creaseLine: '#807B6B',
        creaseRidge: '#FCF9F2',
        rimHighlight: '#FCF9F1',
        tissueFill: '#FAF6EB',
        tissueShade: '#E0D8C4',
        tissueEdge: '#ACA592',
        defs: `
          <pattern id="pin-pat-${s}" width="22" height="44" patternUnits="userSpaceOnUse">
            <path d="M3 0V44M14 0V44" stroke="#4D5A4B" stroke-width="1" opacity="0.48"/>
            <path d="M5.5 0V44M16.5 0V44" stroke="#7A8375" stroke-width="0.6" opacity="0.34"/>
            <path d="M0 11H22M0 33H22" stroke="#F8F4E9" stroke-width="0.4" opacity="0.3"/>
            ${grain}
          </pattern>
          <linearGradient id="pin-base-${s}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#EAE1CC" />
            <stop offset="62%" stop-color="#D7CAAF" />
            <stop offset="100%" stop-color="#BDAD8D" />
          </linearGradient>
          <linearGradient id="pin-flap-r-${s}" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#F2EBDA" />
            <stop offset="62%" stop-color="#DFD3B9" />
            <stop offset="100%" stop-color="#C0B091" />
          </linearGradient>
        `
      };
    }

    case 'charcoal': {
      const grain = buildPaperGrainMarkup('#101310', '#7E8879', { density: 30, tile: 46, seed: 97, hairOpacity: 0.24, speckOpacity: 0.28 });
      return {
        backFill: `url(#char-base-${s})`,
        patternOverlay: `url(#char-pat-${s})`,
        leftFill: `url(#char-flap-l-${s})`,
        rightFill: `url(#char-flap-r-${s})`,
        skirtFill: `url(#char-flap-l-${s})`,
        pocketTop: 'rgba(8, 10, 8, 0.5)',
        pocketDeep: 'rgba(5, 7, 5, 0.88)',
        strokeColor: '#4E564B',
        creaseLine: '#111410',
        creaseRidge: '#788274',
        rimHighlight: '#909B8A',
        tissueFill: '#F2ECE0',
        tissueShade: '#D3C9B3',
        tissueEdge: '#978E7A',
        defs: `
          <pattern id="char-pat-${s}" width="46" height="46" patternUnits="userSpaceOnUse">
            <path d="M0 15L46 14M0 36L46 37" stroke="#687264" stroke-width="0.4" opacity="0.16"/>
            ${grain}
          </pattern>
          <linearGradient id="char-base-${s}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#3E443C" />
            <stop offset="56%" stop-color="#292D27" />
            <stop offset="100%" stop-color="#191C18" />
          </linearGradient>
          <linearGradient id="char-flap-l-${s}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#42493F" />
            <stop offset="100%" stop-color="#21251F" />
          </linearGradient>
          <linearGradient id="char-flap-r-${s}" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#4F574B" />
            <stop offset="60%" stop-color="#2F352E" />
            <stop offset="100%" stop-color="#1C201B" />
          </linearGradient>
        `
      };
    }

    case 'kraft':
    default: {
      const grain = buildPaperGrainMarkup('#463018', '#F2E2C4', { density: 42, tile: 44, seed: 11, hairOpacity: 0.28, speckOpacity: 0.4 });
      return {
        backFill: `url(#kraft-base-${s})`,
        patternOverlay: `url(#kraft-pat-${s})`,
        leftFill: `url(#kraft-flap-l-${s})`,
        rightFill: `url(#kraft-flap-r-${s})`,
        skirtFill: `url(#kraft-flap-l-${s})`,
        pocketTop: 'rgba(58, 39, 17, 0.34)',
        pocketDeep: 'rgba(36, 22, 9, 0.72)',
        strokeColor: '#6D4F2D',
        creaseLine: '#5E4121',
        creaseRidge: '#EED6B0',
        rimHighlight: '#F4E3C5',
        tissueFill: '#F7F1E4',
        tissueShade: '#DDD1B8',
        tissueEdge: '#A69375',
        defs: `
          <pattern id="kraft-pat-${s}" width="44" height="44" patternUnits="userSpaceOnUse">
            <path d="M0 11L44 9M0 24L44 23M0 37L44 35" stroke="#53391D" stroke-width="0.45" opacity="0.18"/>
            ${grain}
          </pattern>
          <linearGradient id="kraft-base-${s}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#CBA879" />
            <stop offset="56%" stop-color="#AF8654" />
            <stop offset="100%" stop-color="#876136" />
          </linearGradient>
          <linearGradient id="kraft-flap-l-${s}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#C49E6C" />
            <stop offset="100%" stop-color="#926C3F" />
          </linearGradient>
          <linearGradient id="kraft-flap-r-${s}" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#D9BA8E" />
            <stop offset="56%" stop-color="#BA9260" />
            <stop offset="100%" stop-color="#8C6539" />
          </linearGradient>
        `
      };
    }
  }
}

/**
 * Render Crinkled Back Collar + Pleated Inner Tissue Collar + Deep Directional Pocket behind stems.
 */
export function renderWrapBackSVG(wrapId = 'kraft') {
  if (wrapId === 'bare') {
    return '';
  }

  const theme = buildWrapTheme(wrapId, 'back');

  // Crisp hand-folded asymmetric paper collar tapering into the pinched waist (188..252)
  const backCollarPath =
    'M 64 238 L 136 154 Q 140 150, 146 153 L 216 184 L 296 148 Q 302 145, 307 150 L 374 232 C 344 306, 294 382, 254 446 L 186 446 C 146 384, 94 308, 64 238 Z';

  // Softly pleated angular inner tissue collar sitting quietly behind stems without hard dome halos
  const tissueLeft =
    'M 66 248 L 90 184 L 106 164 Q 109 160, 114 163 L 154 192 L 194 352 L 104 312 Z';
  const tissueMidLeft =
    'M 122 222 L 166 156 Q 170 150, 176 154 L 214 182 L 240 368 L 162 354 Z';
  const tissueRight =
    'M 228 202 L 284 159 Q 290 154, 296 158 L 346 198 L 368 232 L 320 322 L 236 356 Z';

  // Deep directional pocket hollow behind stems descending to pinched tie point
  const innerPocketPath =
    'M 94 252 C 142 222, 298 222, 346 252 C 314 326, 274 390, 250 446 L 190 446 C 166 390, 126 326, 94 252 Z';

  return `
    <svg viewBox="0 0 440 540" class="wrap-svg wrap-back-svg" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        ${theme.defs}
        <linearGradient id="tissue-grad-back" x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stop-color="${theme.tissueFill}" stop-opacity="0.92" />
          <stop offset="65%" stop-color="${theme.tissueShade}" stop-opacity="0.88" />
          <stop offset="100%" stop-color="${theme.tissueEdge}" stop-opacity="0.72" />
        </linearGradient>
        <linearGradient id="pocket-depth-grad-back" x1="20%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stop-color="${theme.pocketTop}" />
          <stop offset="46%" stop-color="${theme.pocketDeep}" stop-opacity="0.74" />
          <stop offset="100%" stop-color="${theme.pocketDeep}" stop-opacity="0.96" />
        </linearGradient>
      </defs>

      <!-- (a) Hand-Folded Back Paper Collar -->
      <path d="${backCollarPath}" fill="${theme.backFill}" stroke="${theme.strokeColor}" stroke-opacity="0.24" stroke-width="0.65" stroke-linejoin="round"/>
      ${theme.patternOverlay ? `<path d="${backCollarPath}" fill="${theme.patternOverlay}"/>` : ''}
      <!-- Subtle Folded Top Edge Light + Vertical Pleat Creases -->
      <path d="M 67 235 L 137 155 Q 141 151, 146 154 L 216 184" fill="none" stroke="${theme.rimHighlight}" stroke-width="1.05" stroke-linecap="round" opacity="0.48"/>
      <path d="M 142 156 C 160 238, 180 340, 198 442 M 300 153 C 282 238, 260 340, 242 442" fill="none" stroke="${theme.creaseLine}" stroke-width="1.05" opacity="0.38"/>
      <path d="M 144 157 C 162 239, 182 341, 200 443" fill="none" stroke="${theme.creaseRidge}" stroke-width="0.85" opacity="0.4"/>

      <!-- (b) Softly Pleated Inner Tissue-Paper Collar (Halo-Free) -->
      <path d="${tissueLeft}" fill="url(#tissue-grad-back)" fill-opacity="0.84" stroke="${theme.tissueEdge}" stroke-opacity="0.14" stroke-width="0.45" stroke-linejoin="round"/>
      <path d="${tissueRight}" fill="url(#tissue-grad-back)" fill-opacity="0.82" stroke="${theme.tissueEdge}" stroke-opacity="0.14" stroke-width="0.45" stroke-linejoin="round"/>
      <path d="${tissueMidLeft}" fill="url(#tissue-grad-back)" fill-opacity="0.86" stroke="${theme.tissueEdge}" stroke-opacity="0.14" stroke-width="0.45" stroke-linejoin="round"/>
      <!-- Delicate Tissue Pleat Fold Creases -->
      <path d="M 110 164 C 128 214, 148 274, 166 340 M 172 154 C 182 214, 192 282, 202 362 M 290 159 C 276 218, 260 278, 248 346" fill="none" stroke="${theme.tissueEdge}" stroke-width="0.75" opacity="0.34"/>
      <path d="M 112 165 C 130 215, 150 275, 168 341 M 174 155 C 184 215, 194 283, 204 363" fill="none" stroke="#FFFFFF" stroke-width="0.65" opacity="0.38"/>

      <!-- (c) Deep Directional Pocket Cavity Behind Stems -->
      <path d="${innerPocketPath}" fill="url(#pocket-depth-grad-back)"/>
    </svg>
  `;
}

/**
 * Render Hand-Folded Front Sleeve (Crisp Folded Corners + Tighter Pinched Waist + Flared Skirt).
 */
export function renderWrapFrontSVG(wrapId = 'kraft') {
  if (wrapId === 'bare') {
    return '';
  }

  const theme = buildWrapTheme(wrapId, 'front');
  // Crisp folded paper wing tips (~2-3px corner turns) hugging into the waist
  const liner =
    'M 28 239 Q 25 234, 30 232 C 62 246, 144 302, 218 362 C 292 300, 376 242, 409 229 Q 414 228, 412 233 C 388 294, 320 368, 252 444 L 188 444 C 122 372, 52 306, 28 239 Z';
  // Under-fold left flap: crisp fold bevel -> pinched waist (188) -> flared paper skirt bottom (180..254)
  const leftFlapPath =
    'M 74 260 C 112 288, 156 316, 194 342 C 218 358, 234 374, 246 390 L 244 445 L 254 503 C 242 511, 224 515, 206 509 L 180 502 L 188 445 C 144 392, 100 326, 74 260 Z';
  // Overlapping right front fold: crisp diagonal fold -> tight pinch at waist (188..252) -> flared skirt (180..258)
  const rightFlapPath =
    'M 366 254 C 330 290, 280 326, 226 360 C 204 374, 190 386, 179 396 L 188 445 L 180 504 C 198 513, 216 515, 232 510 L 258 502 L 252 445 C 298 388, 340 320, 366 254 Z';

  return `
    <svg viewBox="0 0 440 540" class="wrap-svg wrap-front-svg" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        ${theme.defs}
        <linearGradient id="fold-crease-shadow-front" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="rgba(22, 25, 21, 0)" />
          <stop offset="46%" stop-color="rgba(22, 25, 21, 0.25)" />
          <stop offset="100%" stop-color="rgba(22, 25, 21, 0.4)" />
        </linearGradient>
        <linearGradient id="waist-pinch-shadow-front" x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stop-color="rgba(22, 25, 21, 0)" />
          <stop offset="50%" stop-color="rgba(22, 25, 21, 0.28)" />
          <stop offset="100%" stop-color="rgba(22, 25, 21, 0)" />
        </linearGradient>
      </defs>

      <!-- Crisp Folded Side Liner Wings -->
      <path d="${liner}" fill="${theme.backFill}" stroke="${theme.strokeColor}" stroke-opacity="0.22" stroke-width="0.65" stroke-linejoin="round"/>
      ${theme.patternOverlay ? `<path d="${liner}" fill="${theme.patternOverlay}"/>` : ''}
      <!-- Subtle Cuff Edge Light + Lip Contact Shadow onto Stems -->
      <path d="M 31 233 C 56 244, 114 282, 168 322 M 266 322 C 322 280, 378 242, 408 230" fill="none" stroke="${theme.rimHighlight}" stroke-width="0.95" stroke-linecap="round" opacity="0.52"/>
      <path d="M 78 264 Q 150 314 218 358 Q 298 300 362 256" fill="none" stroke="#1F241F" stroke-opacity="0.16" stroke-width="11"/>
      <path d="M 80 265 Q 150 316 218 360 Q 298 302 362 257" fill="none" stroke="#1F241F" stroke-opacity="0.25" stroke-width="4.5"/>

      <!-- Left Under-Fold Flap -->
      <path d="${leftFlapPath}" fill="${theme.leftFill}" stroke="${theme.strokeColor}" stroke-opacity="0.24" stroke-width="0.68" stroke-linejoin="round"/>
      ${theme.patternOverlay ? `<path d="${leftFlapPath}" fill="${theme.patternOverlay}"/>` : ''}
      <path d="M 114 306 C 138 356, 164 400, 190 442 M 88 272 C 118 294, 154 318, 192 344" fill="none" stroke="${theme.creaseLine}" stroke-width="1.05" opacity="0.45"/>

      <!-- Deep Fold Shadow Cast Beneath Overlapping Right Flap -->
      <path d="M 356 264 C 316 308, 252 348, 182 398 L 190 448 L 246 442 C 288 390, 326 326, 356 264 Z" fill="url(#fold-crease-shadow-front)" opacity="0.88"/>

      <!-- Asymmetric Overlapping Right Front Flap -->
      <path d="${rightFlapPath}" fill="${theme.rightFill}" stroke="${theme.strokeColor}" stroke-opacity="0.28" stroke-width="0.7" stroke-linejoin="round"/>
      ${theme.patternOverlay ? `<path d="${rightFlapPath}" fill="${theme.patternOverlay}"/>` : ''}

      <!-- Overlapping Fold Highlight + Parallel Shadow Ridge -->
      <path d="M 362 258 C 324 294, 276 328, 226 362 C 204 376, 190 388, 181 397" fill="none" stroke="${theme.rimHighlight}" stroke-width="1.4" stroke-linecap="round" opacity="0.75"/>
      <path d="M 332 296 C 300 346, 272 396, 250 442" fill="none" stroke="${theme.creaseLine}" stroke-width="1.05" opacity="0.4"/>
      <path d="M 334 297 C 302 347, 274 397, 252 443" fill="none" stroke="${theme.creaseRidge}" stroke-width="0.95" opacity="0.44"/>

      <!-- Tight Waist Pinch Shadow & Fanning Gathered Lower Skirt Pleats -->
      <path d="M 184 436 Q 220 447 256 436 L 254 456 Q 220 467 186 456 Z" fill="url(#waist-pinch-shadow-front)"/>
      <path d="M 196 449 C 192 468, 188 486, 185 501 M 212 451 C 210 472, 208 492, 207 509 M 229 451 C 231 472, 232 492, 233 509 M 244 449 C 248 468, 251 486, 253 501" fill="none" stroke="${theme.creaseLine}" stroke-width="1.05" opacity="0.48"/>
      <path d="M 198 449 C 194 468, 190 486, 187 501 M 214 451 C 212 472, 210 492, 209 509 M 231 451 C 233 472, 234 492, 235 509" fill="none" stroke="${theme.creaseRidge}" stroke-width="0.85" opacity="0.44"/>
    </svg>
  `;
}

/**
 * Render matte, hand-tied woven fabric bows, grosgrain pleats, and natural twine around (220, 445).
 * Uses zero <circle> primitives.
 */
export function renderRibbonSVG(ribbonId = 'ballet', wrapId = 'kraft') {
  const r = Object.hasOwn(RIBBON_STYLES, ribbonId) ? RIBBON_STYLES[ribbonId] : RIBBON_STYLES.ballet;
  const bandHalfWidth = wrapId === 'bare' ? 20 : 34;
  const leftX = 220 - bandHalfWidth;
  const rightX = 220 + bandHalfWidth;

  // Short cast shadow pressing onto the front wrap directly beneath band, bow loops, knot, and upper tails
  const castShadowMarkup = `
    <path d="M ${leftX + 1} 443 Q 220 450 ${rightX - 1} 443 L ${rightX - 1} 457 Q 220 464 ${leftX + 1} 457 Z" fill="#1F241F" fill-opacity="0.24"/>
    <path d="M 216 451 C 194 434, 166 446, 170 464 C 174 476, 199 472, 218 455 C 238 475, 267 476, 270 461 C 272 444, 246 435, 224 450 Z" fill="#1F241F" fill-opacity="0.18"/>
    <path d="M 218 454 C 206 474, 192 496, 181 519 L 194 514 L 201 522 C 208 498, 216 476, 221 456 C 228 478, 234 500, 242 526 L 250 519 L 261 525 C 252 498, 240 474, 225 454 Z" fill="#1F241F" fill-opacity="0.14"/>
  `;

  if (ribbonId === 'twine') {
    return `
      <svg viewBox="0 0 440 540" class="wrap-svg ribbon-svg" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <!-- Short Cast Shadow Onto Paper Fold -->
        <path d="M ${leftX + 1} 442 Q 220 451 ${rightX} 442 L ${rightX - 1} 456 Q 220 464 ${leftX + 2} 456 Z" fill="#1F241F" fill-opacity="0.2"/>
        <path d="M 215 449 C 188 438, 174 452, 186 465 C 194 473, 209 465, 218 452 C 228 465, 242 474, 251 467 C 264 455, 249 441, 224 449 Z" fill="#1F241F" fill-opacity="0.16"/>

        <!-- Multi-Strand Wrapped Matte Jute Twine -->
        <g fill="none" stroke-linecap="round">
          <path d="M ${leftX} 439 Q 220 445 ${rightX} 439" stroke="${r.dark}" stroke-width="3.2"/>
          <path d="M ${leftX} 444 Q 220 450 ${rightX} 444" stroke="${r.main}" stroke-width="3.4"/>
          <path d="M ${leftX} 449 Q 220 455 ${rightX} 449" stroke="${r.light}" stroke-width="2.6"/>
          <path d="M ${leftX + 2} 440 Q 220 446 ${rightX - 2} 440 M ${leftX + 4} 445 Q 220 451 ${rightX - 4} 445" stroke="${r.deep}" stroke-width="1" stroke-dasharray="2.2 3.8" opacity="0.62"/>
        </g>

        <!-- Asymmetric Drooping Rustic Twine Loops + Twist Ply -->
        <path d="M 216 446 C 190 432, 172 448, 185 463 C 193 472, 208 463, 217 449" fill="none" stroke="${r.main}" stroke-width="3.4" stroke-linecap="round"/>
        <path d="M 216 446 C 190 432, 172 448, 185 463" fill="none" stroke="${r.light}" stroke-width="1.5" stroke-dasharray="2.4 3.4" stroke-linecap="round" opacity="0.88"/>
        <path d="M 224 446 C 249 437, 265 452, 250 466 C 241 474, 229 463, 222 449" fill="none" stroke="${r.light}" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M 224 446 C 249 437, 265 452, 250 466" fill="none" stroke="${r.deep}" stroke-width="1.2" stroke-dasharray="2 3.8" stroke-linecap="round" opacity="0.62"/>

        <!-- Natural Jute Tails with Frayed Cord Tips -->
        <path d="M 218 449 C 206 472, 198 494, 188 516" fill="none" stroke="${r.main}" stroke-width="3.0" stroke-linecap="round"/>
        <path d="M 218 449 C 206 472, 198 494, 188 516" fill="none" stroke="${r.light}" stroke-width="1.35" stroke-dasharray="2.5 3.6" opacity="0.86"/>
        <path d="M 222 449 C 234 472, 246 492, 256 510" fill="none" stroke="${r.light}" stroke-width="2.9" stroke-linecap="round"/>
        <path d="M 222 449 C 234 472, 246 492, 256 510" fill="none" stroke="${r.deep}" stroke-width="1.1" stroke-dasharray="2 3.8" opacity="0.6"/>
        <path d="M 188 516 L 184 522 M 188 516 L 189 523 M 188 516 L 193 521 M 256 510 L 260 516 M 256 510 L 256 518 M 256 510 L 252 515" fill="none" stroke="${r.light}" stroke-width="1.15" stroke-linecap="round"/>

        <!-- Matte Bound Center Knot -->
        <path d="M 212 442 C 215 436, 225 436, 228 442 C 230 447, 226 453, 220 454 C 214 453, 210 447, 212 442 Z" fill="${r.main}" stroke="${r.edge}" stroke-opacity="0.65" stroke-width="0.9"/>
        <path d="M 215 441 Q 220 445 225 442 M 214 447 Q 220 450 226 447" fill="none" stroke="${r.deep}" stroke-width="0.95" opacity="0.65"/>
      </svg>
    `;
  }

  const isOrganza = ribbonId === 'organza';
  const isGingham = ribbonId === 'ginghamRibbon';

  const weavePattern = isGingham
    ? `
      <pattern id="ribbon-weave-bow" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(24)">
        <rect width="12" height="12" fill="#F1E9DA" />
        <rect x="0" y="0" width="6" height="12" fill="${r.main}" fill-opacity="0.52" />
        <rect x="0" y="0" width="12" height="6" fill="${r.main}" fill-opacity="0.52" />
        <path d="M0 3H12M0 9H12M3 0V12M9 0V12" stroke="${r.deep}" stroke-width="0.45" opacity="0.22"/>
      </pattern>
    `
    : `
      <pattern id="ribbon-weave-bow" width="8" height="6" patternUnits="userSpaceOnUse">
        <path d="M0 1.5H8M0 4.5H8" stroke="${r.deep}" stroke-width="0.65" opacity="${isOrganza ? '0.16' : '0.2'}"/>
        <path d="M2 0V6M6 0V6" stroke="${r.light}" stroke-width="0.45" opacity="${isOrganza ? '0.28' : '0.12'}"/>
      </pattern>
    `;

  const defs = `
    <defs>
      ${weavePattern}
      <linearGradient id="ribbon-matte-l-bow" x1="10%" y1="0%" x2="90%" y2="100%">
        <stop offset="0%" stop-color="${r.light}" />
        <stop offset="48%" stop-color="${r.main}" />
        <stop offset="100%" stop-color="${r.dark}" />
      </linearGradient>
      <linearGradient id="ribbon-matte-r-bow" x1="15%" y1="0%" x2="85%" y2="100%">
        <stop offset="0%" stop-color="${r.main}" />
        <stop offset="62%" stop-color="${r.dark}" />
        <stop offset="100%" stop-color="${r.deep}" />
      </linearGradient>
      <linearGradient id="ribbon-tail-grad-bow" x1="50%" y1="0%" x2="50%" y2="100%">
        <stop offset="0%" stop-color="${r.dark}" />
        <stop offset="32%" stop-color="${r.main}" />
        <stop offset="100%" stop-color="${r.dark}" />
      </linearGradient>
    </defs>
  `;

  const bandFill = isGingham ? 'url(#ribbon-weave-bow)' : r.main;
  const loopLeftFill = isGingham ? 'url(#ribbon-weave-bow)' : 'url(#ribbon-matte-l-bow)';
  const loopRightFill = isGingham ? 'url(#ribbon-weave-bow)' : 'url(#ribbon-matte-r-bow)';
  const tailRightFill = isGingham ? 'url(#ribbon-weave-bow)' : 'url(#ribbon-tail-grad-bow)';
  const loopOpacity = isOrganza ? '0.46' : '1';
  const bandOpacity = isOrganza ? '0.52' : '1';
  const tailOpacity = isOrganza ? '0.44' : '1';
  const stitchAttr = isOrganza
    ? `stroke="${r.edge}" stroke-width="0.95" stroke-dasharray="2.2 1.8"`
    : `stroke="${r.edge}" stroke-opacity="0.58" stroke-width="0.85"`;

  const weaveOverlay = (pathD, opacity = '1') =>
    isGingham ? '' : `<path d="${pathD}" fill="url(#ribbon-weave-bow)" fill-opacity="${opacity}"/>`;

  const waistBandD = `M ${leftX} 437 Q 220 443 ${rightX} 437 L ${rightX - 1} 453 Q 220 459 ${leftX + 1} 453 Z`;
  const leftTailD = 'M 216 449 C 204 468, 190 490, 179 517 L 191 510 L 198 521 C 206 496, 214 474, 220 452 Z';
  const rightTailD = 'M 224 449 C 237 472, 249 496, 259 524 L 246 516 L 239 526 C 232 499, 226 474, 220 452 Z';
  const leftLoopD = 'M 216 444 C 191 423, 165 435, 168 454 C 170 470, 199 467, 217 449 Z';
  const rightLoopD = 'M 224 445 C 249 430, 274 442, 270 460 C 266 474, 239 469, 223 450 Z';

  return `
    <svg viewBox="0 0 440 540" class="wrap-svg ribbon-svg" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      ${defs}

      <!-- Short Cast Shadow Onto Paper Fold Below Tie -->
      ${castShadowMarkup}

      <!-- Tight Matte Waist Band with Pinch Creases -->
      <path d="${waistBandD}" fill="${bandFill}" fill-opacity="${bandOpacity}" ${stitchAttr}/>
      ${weaveOverlay(waistBandD, bandOpacity)}
      <path d="M ${leftX + 4} 441 Q 220 446 ${rightX - 4} 441 M ${leftX + 6} 448 Q 220 453 ${rightX - 6} 448" fill="none" stroke="${r.deep}" stroke-width="0.75" opacity="${isOrganza ? '0.42' : '0.35'}"/>

      <!-- Softly Tapered & V-Notched Flowing Matte Tails -->
      <path d="${leftTailD}" fill="${isGingham ? bandFill : r.dark}" fill-opacity="${tailOpacity}" ${stitchAttr} stroke-linejoin="round"/>
      ${weaveOverlay(leftTailD, tailOpacity)}
      <path d="M 216 454 C 207 474, 198 494, 190 510" fill="none" stroke="${r.deep}" stroke-width="0.85" opacity="0.45"/>

      <path d="${rightTailD}" fill="${tailRightFill}" fill-opacity="${tailOpacity}" ${stitchAttr} stroke-linejoin="round"/>
      ${weaveOverlay(rightTailD, tailOpacity)}
      <path d="M 224 454 C 234 475, 243 496, 249 514" fill="none" stroke="${r.deep}" stroke-width="0.85" opacity="0.38"/>
      <path d="M 227 458 C 236 476, 244 494, 250 510" fill="none" stroke="${r.light}" stroke-width="0.7" opacity="${isOrganza ? '0.55' : '0.26'}"/>

      <!-- Deep Back Inner Fold Cavities Inside Bow Loops -->
      <path d="M 215 445 C 193 428, 170 436, 173 452 C 175 464, 198 463, 216 449 Z" fill="${r.deep}" fill-opacity="${isOrganza ? '0.26' : '0.92'}"/>
      <path d="M 225 446 C 247 433, 269 441, 266 457 C 263 468, 240 465, 224 450 Z" fill="${r.deep}" fill-opacity="${isOrganza ? '0.26' : '0.92'}"/>

      <!-- Asymmetric Hand-Tied Matte Front Loops -->
      <path d="${leftLoopD}" fill="${loopLeftFill}" fill-opacity="${loopOpacity}" ${stitchAttr}/>
      ${weaveOverlay(leftLoopD, loopOpacity)}
      <path d="M 180 450 C 188 442, 202 444, 212 448 C 202 454, 190 456, 180 450 Z" fill="${r.deep}" opacity="${isOrganza ? '0.22' : '0.45'}"/>
      <!-- Tight Pinched Fold Lines Entering Left Knot -->
      <path d="M 213 445 C 202 440, 192 438, 184 440 M 214 448 C 202 449, 192 451, 185 454" fill="none" stroke="${r.deep}" stroke-width="0.85" opacity="0.52"/>

      <path d="${rightLoopD}" fill="${loopRightFill}" fill-opacity="${loopOpacity}" ${stitchAttr}/>
      ${weaveOverlay(rightLoopD, loopOpacity)}
      <path d="M 258 454 C 250 446, 238 447, 228 450 C 238 456, 249 459, 258 454 Z" fill="${r.deep}" opacity="${isOrganza ? '0.22' : '0.45'}"/>
      <!-- Tight Pinched Fold Lines Entering Right Knot -->
      <path d="M 227 446 C 238 441, 248 440, 256 442 M 226 449 C 238 450, 248 453, 254 456" fill="none" stroke="${r.deep}" stroke-width="0.85" opacity="0.52"/>

      <!-- Subtle Muted Matte Edge Light (Never Glossy) -->
      <path d="M 176 441 C 186 433, 200 435, 211 441 M 262 446 C 253 438, 240 439, 229 444" fill="none" stroke="${r.light}" stroke-width="0.85" stroke-linecap="round" opacity="${isOrganza ? '0.68' : '0.32'}"/>

      <!-- Tightly Pinched Hand-Tied Center Knot with Gather Creases -->
      <path d="M 212 438 C 216 433, 224 433, 228 438 C 231 445, 229 452, 220 454 C 211 452, 209 445, 212 438 Z" fill="${isGingham ? bandFill : r.dark}" fill-opacity="${isOrganza ? '0.62' : '1'}" ${stitchAttr}/>
      ${weaveOverlay('M 212 438 C 216 433, 224 433, 228 438 C 231 445, 229 452, 220 454 C 211 452, 209 445, 212 438 Z', isOrganza ? '0.62' : '0.9')}
      <path d="M 215 441 Q 220 439 225 441 M 214 446 Q 220 448 226 446 M 216 450 Q 220 452 224 450" fill="none" stroke="${r.deep}" stroke-width="0.9" stroke-linecap="round" opacity="0.55"/>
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
