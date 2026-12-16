/**
 * flowers-svg.js
 * High-detail, multi-layered botanical SVG illustrations for Atelier Flora.
 * Dedicated exclusively to floral specimen artwork (petals, calyx, curved stems, foliage).
 * All stems share a 240x460 viewBox with a common binding tie-point at (120, 405) (~88% height).
 */

export function normalizeHex(hex) {
  if (typeof hex !== 'string') return null;
  const cleaned = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    return (
      '#' +
      cleaned
        .split('')
        .map((ch) => ch + ch)
        .join('')
        .toUpperCase()
    );
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return '#' + cleaned.toUpperCase();
  }
  return null;
}

function hexToRgb(hex) {
  const norm = normalizeHex(hex) || '#B85D43';
  const num = parseInt(norm.slice(1), 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255
  };
}

function hexToHsl(hex) {
  const { r: r255, g: g255, b: b255 } = hexToRgb(hex);
  const r = r255 / 255;
  const g = g255 / 255;
  const b = b255 / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
        break;
    }
    h *= 60;
  }

  return { h, s: s * 100, l: l * 100 };
}

function hslToHex(h, s, l) {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, s)) / 100;
  const lig = Math.max(0, Math.min(100, l)) / 100;

  const c = (1 - Math.abs(2 * lig - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lig - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;

  if (hue < 60) {
    r = c; g = x; b = 0;
  } else if (hue < 120) {
    r = x; g = c; b = 0;
  } else if (hue < 180) {
    r = 0; g = c; b = x;
  } else if (hue < 240) {
    r = 0; g = x; b = c;
  } else if (hue < 300) {
    r = x; g = 0; b = c;
  } else {
    r = c; g = 0; b = x;
  }

  const toHex = (v) => Math.round((v + m) * 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

/**
 * Derive a realistic 6-tone shaded botanical petal palette + tonal crease from any hex color.
 * Keeps highlights luminous and petal shadow pockets rich rather than flat pastel.
 */
export function generateBotanicalPalette(hex, label) {
  const norm = normalizeHex(hex) || '#E89EB0';
  const { h, s, l } = hexToHsl(norm);

  const shadowSatBoost = s < 14 ? 16 : clamp(s * 1.12, 12, 94);
  const shadowHue = s < 12 ? 36 : h;
  const isVeryLight = l > 82;
  const isVeryDark = l < 24;

  const rimLight = hslToHex(
    h,
    isVeryLight ? clamp(s * 0.55, 4, 28) : clamp(s * 0.76, 8, 86),
    clamp(isVeryLight ? Math.min(99, l + 7) : l + 19, 38, 98)
  );

  const frontLeft = hslToHex(
    h,
    clamp(s * 0.96, 6, 92),
    clamp(isVeryLight ? l + 2 : l + 7, 20, 96)
  );

  const frontRight = norm;

  const midCenter = hslToHex(
    shadowHue,
    isVeryLight ? clamp(s + 9, 13, 32) : clamp(s * 1.06, 12, 95),
    clamp(isVeryDark ? l + 3 : l - (isVeryLight ? 10 : 9), 11, 86)
  );

  const backLeft = hslToHex(
    shadowHue,
    shadowSatBoost,
    clamp(isVeryDark ? l - 5 : l - (isVeryLight ? 19 : 19), 7, 79)
  );

  const backRight = hslToHex(
    shadowHue,
    shadowSatBoost,
    clamp(isVeryDark ? l - 3 : l - (isVeryLight ? 15 : 15), 9, 82)
  );

  const crease = hslToHex(
    shadowHue,
    clamp(shadowSatBoost * 1.08, 16, 95),
    clamp(l - (isVeryLight ? 31 : 28), 6, 68)
  );

  return {
    label: (label && label.trim()) || norm,
    swatch: norm,
    rimLight,
    frontLeft,
    frontRight,
    midCenter,
    backLeft,
    backRight,
    crease
  };
}

export const ROSE_PALETTES = {
  crimson: {
    label: 'Crimson',
    swatch: '#9E1F28',
    rimLight: '#ED7881',
    frontLeft: '#C6343F',
    frontRight: '#AD242F',
    midCenter: '#88151E',
    backLeft: '#5B0B12',
    backRight: '#6C1018',
    crease: '#380509'
  },
  white: {
    label: 'Alabaster White',
    swatch: '#FAF7F0',
    rimLight: '#FFFFFF',
    frontLeft: '#FFFDF8',
    frontRight: '#F5EFE1',
    midCenter: '#E6DCC5',
    backLeft: '#D0C4A9',
    backRight: '#DBD0B8',
    crease: '#A89A7C'
  },
  blush: generateBotanicalPalette('#E89EB0', 'Blush Pink'),
  dusty: generateBotanicalPalette('#C97A88', 'Dusty Rose'),
  champagne: generateBotanicalPalette('#EAB89B', 'Peach Champagne'),
  buttercream: generateBotanicalPalette('#F0DCA8', 'Buttercream')
};

export const TULIP_PALETTES = {
  coral: {
    label: 'Soft Coral',
    swatch: '#DE7563',
    rimLight: '#F5B7AA',
    frontLeft: '#E68371',
    frontRight: '#DE7563',
    midCenter: '#CE5F4C',
    backLeft: '#A83E30',
    backRight: '#BA4A3B',
    crease: '#82291D'
  },
  butter: {
    label: 'Butter Yellow',
    swatch: '#E4BC57',
    rimLight: '#F8E6A8',
    frontLeft: '#ECC666',
    frontRight: '#E4BC57',
    midCenter: '#D4A53C',
    backLeft: '#AE7F21',
    backRight: '#C1912D',
    crease: '#825B13'
  },
  plum: {
    label: 'Plum',
    swatch: '#683A5B',
    rimLight: '#AC7D9F',
    frontLeft: '#7C496E',
    frontRight: '#714063',
    midCenter: '#5A2F4F',
    backLeft: '#3B1D33',
    backRight: '#4B2741',
    crease: '#261020'
  },
  pink: generateBotanicalPalette('#F0A6B8', 'Petal Pink'),
  ivory: generateBotanicalPalette('#F7F4EB', 'Ivory White'),
  lavender: generateBotanicalPalette('#B89FD1', 'Lavender')
};

export function resolveFlowerPalette(flowerType, variant = '', customLabel = '') {
  const isRose = flowerType === 'rose' || flowerType === 'redRose' || flowerType === 'whiteRose';
  const presets = isRose ? ROSE_PALETTES : TULIP_PALETTES;
  const fallbackKey = flowerType === 'whiteRose' ? 'white' : isRose ? 'crimson' : 'coral';

  if (typeof variant === 'string' && Object.hasOwn(presets, variant)) {
    return presets[variant];
  }

  const hex = normalizeHex(variant);
  if (hex) {
    return generateBotanicalPalette(hex, customLabel);
  }

  return presets[fallbackKey];
}

export const FLOWER_ORDER = [
  'rose',
  'tulip',
  'babysBreath',
  'eucalyptus'
];

function renderRoseSVG({
  variant = 'crimson',
  shape = 'classic',
  customLabel = '',
  idSuffix = '0'
} = {}) {
  const p = resolveFlowerPalette('rose', variant, customLabel);
  const isGarden = shape === 'garden';

  const foliageMarkup = isGarden
    ? `
        <!-- Asymmetric Garden Rose Compound Foliage (100% opaque leaves with basal depth) -->
        <g class="rose-foliage">
          <path d="M 122 232 Q 148 220 169 202" fill="none" stroke="#3D543F" stroke-width="2.1" stroke-linecap="round"/>
          <path d="M 166 204 C 179 202, 190 194, 194 183 C 197 175, 195 167, 190 160 C 180 164, 171 171, 166 180 C 161 188, 162 197, 166 204 Z" fill="url(#rs-leaf-b-${idSuffix})" stroke="#2B3D2C" stroke-opacity="0.22" stroke-width="0.75"/>
          <path d="M 190 160 Q 176 183 166 204 M 182 173 L 174 174 M 177 183 L 169 184" fill="none" stroke="#759478" stroke-width="0.8" opacity="0.62"/>
          <path d="M 146 218 C 160 227, 174 223, 178 213 C 168 205, 154 209, 146 218 Z" fill="#354C37" stroke="#2B3D2C" stroke-opacity="0.22" stroke-width="0.75"/>

          <path d="M 118 286 Q 91 275 72 257" fill="none" stroke="#3D543F" stroke-width="2.1" stroke-linecap="round"/>
          <path d="M 74 259 C 61 257, 51 249, 47 239 C 44 231, 46 223, 51 216 C 61 220, 70 227, 74 236 C 79 244, 78 252, 74 259 Z" fill="url(#rs-leaf-a-${idSuffix})" stroke="#2B3D2C" stroke-opacity="0.22" stroke-width="0.75"/>
          <path d="M 51 216 Q 64 238 74 259 M 59 229 L 67 230 M 64 239 L 72 240" fill="none" stroke="#759478" stroke-width="0.8" opacity="0.62"/>
          <path d="M 94 273 C 81 283, 68 279, 64 269 C 74 262, 87 265, 94 273 Z" fill="#2E4330" stroke="#2B3D2C" stroke-opacity="0.22" stroke-width="0.75"/>
        </g>

        <path d="M 120 144 C 126 220, 114 318, 120 446" fill="none" stroke="url(#rs-stem-${idSuffix})" stroke-width="5.2" stroke-linecap="round"/>
        <path d="M 123 192 C 127 194, 130 196, 129 198 C 126 199, 124 199, 122 201 Z" fill="#5D6B58"/>
        <path d="M 117 312 C 113 314, 110 316, 111 318 C 114 319, 116 319, 118 321 Z" fill="#5D6B58"/>

        <g fill="#425B44" stroke="#2A3C2C" stroke-opacity="0.22" stroke-width="0.75">
          <path d="M 106 140 C 86 144, 70 130, 64 116 C 78 122, 95 130, 110 135 Z"/>
          <path d="M 134 140 C 154 144, 170 130, 176 116 C 162 122, 145 130, 130 135 Z"/>
          <path d="M 112 139 C 115 153, 125 153, 128 139 C 123 132, 117 132, 112 139 Z"/>
        </g>
      `
    : `
        <!-- Compound Serrated Classic Rose Foliage (100% opaque leaves with basal depth) -->
        <g class="rose-foliage">
          <path d="M 116 248 Q 92 240 73 224" fill="none" stroke="#374D39" stroke-width="2.1" stroke-linecap="round"/>
          <path d="M 75 225 C 63 224, 54 218, 49 210 C 46 204, 46 195, 50 187 C 59 190, 68 195, 74 203 C 79 210, 80 218, 75 225 Z" fill="url(#rs-leaf-a-${idSuffix})" stroke="#253626" stroke-opacity="0.22" stroke-width="0.75"/>
          <path d="M 50 187 Q 63 207 75 225 M 58 200 L 66 201 M 63 208 L 71 208 M 56 205 L 54 212" fill="none" stroke="#648266" stroke-width="0.8" opacity="0.62"/>
          <path d="M 94 236 C 81 247, 67 243, 62 233 C 72 227, 86 229, 94 236 Z" fill="#2E4230" stroke="#253626" stroke-opacity="0.22" stroke-width="0.75"/>
          <path d="M 96 234 C 98 220, 89 208, 79 208 C 80 220, 88 230, 96 234 Z" fill="#3E5740" stroke="#253626" stroke-opacity="0.22" stroke-width="0.75"/>

          <path d="M 119 292 Q 146 280 167 261" fill="none" stroke="#374D39" stroke-width="2.1" stroke-linecap="round"/>
          <path d="M 164 263 C 177 261, 188 253, 192 242 C 195 234, 193 226, 189 218 C 179 222, 170 228, 165 237 C 160 245, 160 255, 164 263 Z" fill="url(#rs-leaf-b-${idSuffix})" stroke="#253626" stroke-opacity="0.22" stroke-width="0.75"/>
          <path d="M 189 218 Q 175 241 164 263 M 181 231 L 173 232 M 176 241 L 167 242 M 184 240 L 185 248" fill="none" stroke="#6A896D" stroke-width="0.8" opacity="0.62"/>
          <path d="M 145 276 C 158 286, 174 282, 178 271 C 168 263, 154 267, 145 276 Z" fill="#2F4431" stroke="#253626" stroke-opacity="0.22" stroke-width="0.75"/>
          <path d="M 144 274 C 143 260, 152 248, 161 249 C 159 261, 152 270, 144 274 Z" fill="#445E46" stroke="#253626" stroke-opacity="0.22" stroke-width="0.75"/>
        </g>

        <path d="M 120 146 C 114 225, 117 315, 120 446" fill="none" stroke="url(#rs-stem-${idSuffix})" stroke-width="5.4" stroke-linecap="round"/>
        <path d="M 116 204 C 111 206, 108 208, 109 210 C 112 211, 114 211, 116 213 Z" fill="#5A403B"/>
        <path d="M 121 267 C 126 269, 129 271, 128 273 C 125 274, 123 274, 121 276 Z" fill="#5A403B"/>
        <path d="M 117 338 C 112 340, 109 342, 110 344 C 113 345, 115 345, 117 347 Z" fill="#5A403B"/>

        <g class="rose-calyx" fill="#374F39" stroke="#243525" stroke-opacity="0.22" stroke-width="0.75">
          <path d="M 108 144 C 92 148, 76 136, 68 122 C 82 128, 98 134, 112 138 Z"/>
          <path d="M 132 144 C 148 148, 164 136, 172 122 C 158 128, 142 134, 128 138 Z"/>
          <path d="M 112 141 C 114 156, 126 156, 128 141 C 124 133, 116 133, 112 141 Z"/>
        </g>
      `;

  const bloomMarkup = isGarden
    ? `
        <!-- Garden Cup Bloom: 100% Opaque Silhouette Base + Deep Velvet Cup Shadows -->
        <g class="rose-bloom rose-bloom--garden">
          <!-- Solid Opaque Under-Silhouette so behind-stems never bleed through seams -->
          <path d="M 64 94 C 50 70, 62 34, 96 30 C 114 26, 126 26, 144 30 C 178 34, 190 70, 176 94 C 174 126, 148 140, 120 139 C 92 140, 66 126, 64 94 Z" fill="${p.backLeft}"/>

          <!-- Wide Ruffled Outer Guard Petals -->
          <path d="M 70 100 C 44 82, 54 44, 88 38 C 106 35, 118 50, 116 74 Z" fill="url(#rs-outer-l-${idSuffix})" stroke="${p.crease}" stroke-opacity="0.22" stroke-width="0.75"/>
          <path d="M 170 100 C 196 82, 186 44, 152 38 C 134 35, 122 50, 124 74 Z" fill="url(#rs-outer-r-${idSuffix})" stroke="${p.crease}" stroke-opacity="0.22" stroke-width="0.75"/>
          <path d="M 86 42 C 104 22, 136 22, 154 42 C 142 64, 98 64, 86 42 Z" fill="url(#rs-throat-${idSuffix})" stroke="${p.crease}" stroke-opacity="0.18" stroke-width="0.7"/>

          <!-- Lower Wide Cupping Petals -->
          <path d="M 64 92 C 54 118, 84 142, 118 138 C 110 116, 88 94, 64 92 Z" fill="url(#rs-outer-l-${idSuffix})" stroke="${p.crease}" stroke-opacity="0.24" stroke-width="0.75"/>
          <path d="M 176 92 C 186 118, 156 142, 122 138 C 130 116, 152 94, 176 92 Z" fill="url(#rs-outer-r-${idSuffix})" stroke="${p.crease}" stroke-opacity="0.24" stroke-width="0.75"/>

          <!-- Mid Quartered Petals with Radial Depth -->
          <path d="M 74 84 C 70 54, 98 40, 122 48 C 124 74, 96 98, 74 84 Z" fill="url(#rs-mid-${idSuffix})" stroke="${p.crease}" stroke-opacity="0.24" stroke-width="0.7"/>
          <path d="M 166 84 C 170 54, 142 40, 118 48 C 116 74, 144 98, 166 84 Z" fill="url(#rs-mid-${idSuffix})" stroke="${p.crease}" stroke-opacity="0.24" stroke-width="0.7"/>
          <path d="M 76 110 C 90 136, 150 136, 164 110 C 146 92, 94 92, 76 110 Z" fill="url(#rs-mid-${idSuffix})" stroke="${p.crease}" stroke-opacity="0.25" stroke-width="0.75"/>

          <!-- Deep Shadow Pocket Behind Inner Cup -->
          <path d="M 88 78 C 92 54, 148 54, 152 78 C 146 108, 94 108, 88 78 Z" fill="url(#rs-throat-${idSuffix})"/>

          <!-- Quartered Rosette Inner Petals -->
          <path d="M 86 78 C 86 58, 108 46, 124 56 C 128 72, 106 90, 86 78 Z" fill="url(#rs-core-${idSuffix})" stroke="${p.crease}" stroke-opacity="0.22" stroke-width="0.7"/>
          <path d="M 154 80 C 154 60, 134 48, 118 58 C 114 74, 134 92, 154 80 Z" fill="url(#rs-core-${idSuffix})" stroke="${p.crease}" stroke-opacity="0.22" stroke-width="0.7"/>
          <path d="M 90 96 C 104 120, 136 120, 150 96 C 136 82, 104 82, 90 96 Z" fill="url(#rs-core-${idSuffix})" stroke="${p.crease}" stroke-opacity="0.24" stroke-width="0.7"/>

          <!-- Warm Folded Petal Eye -->
          <path d="M 102 74 C 106 60, 124 56, 136 66 C 140 78, 118 86, 102 74 Z" fill="${p.crease}"/>
          <path d="M 107 74 C 112 64, 127 64, 132 73 C 126 82, 112 81, 107 74 Z" fill="url(#rs-core-${idSuffix})" stroke="${p.rimLight}" stroke-opacity="0.58" stroke-width="0.7"/>
          <path d="M 115 72 C 118 68, 124 69, 125 73 C 121 77, 116 76, 115 72 Z" fill="${p.crease}"/>

          <!-- Delicate Organic Petal Fold Veins & Rim Highlights -->
          <path d="M 78 109 C 102 96, 138 96, 162 109" fill="none" stroke="${p.rimLight}" stroke-width="1.35" stroke-linecap="round" opacity="0.82"/>
          <path d="M 92 94 C 108 84, 132 84, 148 94" fill="none" stroke="${p.rimLight}" stroke-width="1.2" stroke-linecap="round" opacity="0.8"/>
          <path d="M 74 82 C 74 58, 98 44, 120 49" fill="none" stroke="${p.rimLight}" stroke-width="1.05" stroke-linecap="round" opacity="0.7"/>
          <path d="M 166 82 C 166 58, 142 44, 120 49" fill="none" stroke="${p.rimLight}" stroke-width="1.05" stroke-linecap="round" opacity="0.7"/>
          <path d="M 96 124 Q 109 112 114 102 M 144 124 Q 131 112 126 102" fill="none" stroke="${p.crease}" stroke-width="0.7" opacity="0.22"/>
        </g>
      `
    : `
        <!-- High-Centered Bloom: 100% Opaque Silhouette Base + Deep Spiral Shadow Pocket -->
        <g class="rose-bloom rose-bloom--classic">
          <!-- Solid Opaque Under-Silhouette so behind-stems never bleed through seams -->
          <path d="M 68 96 C 56 72, 66 36, 98 32 C 115 28, 125 28, 142 32 C 174 36, 184 72, 172 96 C 172 128, 146 142, 120 140 C 94 142, 68 128, 68 96 Z" fill="${p.backLeft}"/>

          <!-- Back Guard Petals -->
          <path d="M 78 104 C 54 84, 62 46, 94 42 C 112 40, 122 56, 118 78 Z" fill="url(#rs-outer-l-${idSuffix})" stroke="${p.crease}" stroke-opacity="0.22" stroke-width="0.75"/>
          <path d="M 162 104 C 186 84, 178 46, 146 42 C 128 40, 118 56, 122 78 Z" fill="url(#rs-outer-r-${idSuffix})" stroke="${p.crease}" stroke-opacity="0.22" stroke-width="0.75"/>
          <path d="M 92 48 C 106 28, 134 28, 148 48 C 138 68, 102 68, 92 48 Z" fill="url(#rs-throat-${idSuffix})" stroke="${p.crease}" stroke-opacity="0.18" stroke-width="0.7"/>

          <!-- Outer Cupping Left & Right Petals -->
          <path d="M 70 96 C 58 118, 84 142, 116 140 C 108 118, 92 98, 70 96 Z" fill="url(#rs-outer-l-${idSuffix})" stroke="${p.crease}" stroke-opacity="0.24" stroke-width="0.75"/>
          <path d="M 170 96 C 182 118, 156 142, 124 140 C 132 118, 148 98, 170 96 Z" fill="url(#rs-outer-r-${idSuffix})" stroke="${p.crease}" stroke-opacity="0.24" stroke-width="0.75"/>

          <!-- Mid-Ring Overlapping Petals -->
          <path d="M 76 88 C 72 60, 96 44, 120 52 C 122 78, 98 102, 76 88 Z" fill="url(#rs-mid-${idSuffix})" stroke="${p.crease}" stroke-opacity="0.24" stroke-width="0.7"/>
          <path d="M 164 88 C 168 60, 144 44, 120 52 C 118 78, 142 102, 164 88 Z" fill="url(#rs-mid-${idSuffix})" stroke="${p.crease}" stroke-opacity="0.24" stroke-width="0.7"/>
          <path d="M 80 112 C 92 138, 148 138, 160 112 C 144 96, 96 96, 80 112 Z" fill="url(#rs-mid-${idSuffix})" stroke="${p.crease}" stroke-opacity="0.25" stroke-width="0.75"/>

          <!-- Deep Shadow Pocket Under Spiral Heart -->
          <path d="M 90 82 C 94 56, 146 56, 150 82 C 144 108, 96 108, 90 82 Z" fill="url(#rs-throat-${idSuffix})"/>

          <!-- Inner Whorl & Spiral Heart -->
          <path d="M 90 84 C 88 62, 110 50, 128 58 C 134 74, 112 96, 90 84 Z" fill="url(#rs-core-${idSuffix})" stroke="${p.crease}" stroke-opacity="0.22" stroke-width="0.65"/>
          <path d="M 150 86 C 152 64, 132 54, 114 62 C 108 78, 128 98, 150 86 Z" fill="url(#rs-core-${idSuffix})" stroke="${p.crease}" stroke-opacity="0.22" stroke-width="0.65"/>
          <path d="M 92 98 C 104 122, 138 122, 148 98 C 134 86, 106 86, 92 98 Z" fill="url(#rs-core-${idSuffix})" stroke="${p.crease}" stroke-opacity="0.24" stroke-width="0.7"/>

          <!-- Tight Velvety Spiral Bud Core -->
          <path d="M 103 76 C 105 60, 125 56, 135 68 C 139 81, 117 90, 103 76 Z" fill="${p.crease}"/>
          <path d="M 108 74 C 114 65, 127 65, 131 74 C 124 83, 112 81, 108 74 Z" fill="${p.midCenter}" stroke="${p.rimLight}" stroke-opacity="0.62" stroke-width="0.7"/>
          <path d="M 114 73 C 118 69, 124 70, 125 74 C 121 77, 116 76, 114 73 Z" fill="${p.crease}"/>

          <!-- Delicate Rim Highlights & Petal Fold Veins -->
          <path d="M 76 86 C 74 64, 96 48, 118 53" fill="none" stroke="${p.rimLight}" stroke-width="1.2" stroke-linecap="round" opacity="0.76"/>
          <path d="M 164 86 C 166 64, 144 48, 122 53" fill="none" stroke="${p.rimLight}" stroke-width="1.2" stroke-linecap="round" opacity="0.76"/>
          <path d="M 82 111 C 102 100, 138 100, 158 111" fill="none" stroke="${p.rimLight}" stroke-width="1.35" stroke-linecap="round" opacity="0.82"/>
          <path d="M 94 97 C 108 88, 132 88, 146 97" fill="none" stroke="${p.rimLight}" stroke-width="1.15" stroke-linecap="round" opacity="0.85"/>
          <path d="M 102 128 Q 112 116 116 105 M 138 128 Q 128 116 124 105" fill="none" stroke="${p.crease}" stroke-width="0.7" opacity="0.24"/>
        </g>
      `;

  return `
    <svg viewBox="0 0 240 460" class="botanical-svg flower-rose" xmlns="http://www.w3.org/2000/svg" aria-label="Rose (${p.label})">
      <defs>
        <radialGradient id="rs-throat-${idSuffix}" cx="50%" cy="48%" r="54%">
          <stop offset="0%" stop-color="${p.crease}" />
          <stop offset="58%" stop-color="${p.backLeft}" />
          <stop offset="100%" stop-color="${p.midCenter}" />
        </radialGradient>
        <linearGradient id="rs-outer-l-${idSuffix}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${p.frontLeft}" />
          <stop offset="56%" stop-color="${p.midCenter}" />
          <stop offset="100%" stop-color="${p.backLeft}" />
        </linearGradient>
        <linearGradient id="rs-outer-r-${idSuffix}" x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="${p.frontRight}" />
          <stop offset="56%" stop-color="${p.midCenter}" />
          <stop offset="100%" stop-color="${p.backRight}" />
        </linearGradient>
        <linearGradient id="rs-mid-${idSuffix}" x1="20%" y1="0%" x2="80%" y2="100%">
          <stop offset="0%" stop-color="${p.rimLight}" />
          <stop offset="30%" stop-color="${p.frontLeft}" />
          <stop offset="72%" stop-color="${p.midCenter}" />
          <stop offset="100%" stop-color="${p.backLeft}" />
        </linearGradient>
        <linearGradient id="rs-core-${idSuffix}" x1="10%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stop-color="${p.rimLight}" />
          <stop offset="44%" stop-color="${p.frontRight}" />
          <stop offset="88%" stop-color="${p.midCenter}" />
          <stop offset="100%" stop-color="${p.backRight}" />
        </linearGradient>
        <linearGradient id="rs-stem-${idSuffix}" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#2E4130" />
          <stop offset="50%" stop-color="#476049" />
          <stop offset="100%" stop-color="#283929" />
        </linearGradient>
        <linearGradient id="rs-leaf-a-${idSuffix}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#4E6A50" />
          <stop offset="65%" stop-color="#39513B" />
          <stop offset="100%" stop-color="#293C2B" />
        </linearGradient>
        <linearGradient id="rs-leaf-b-${idSuffix}" x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#557257" />
          <stop offset="65%" stop-color="#3E5840" />
          <stop offset="100%" stop-color="#2B3F2D" />
        </linearGradient>
      </defs>

      ${foliageMarkup}
      ${bloomMarkup}
    </svg>
  `;
}

function renderTulipSVG({ variant = 'coral', customLabel = '', idSuffix = '0' } = {}) {
  const p = resolveFlowerPalette('tulip', variant, customLabel);
  return `
    <svg viewBox="0 0 240 460" class="botanical-svg flower-tulip" xmlns="http://www.w3.org/2000/svg" aria-label="Dutch Tulip (${p.label})">
      <defs>
        <radialGradient id="tl-cup-pocket-${idSuffix}" cx="50%" cy="62%" r="56%">
          <stop offset="0%" stop-color="${p.crease}" />
          <stop offset="62%" stop-color="${p.backLeft}" />
          <stop offset="100%" stop-color="${p.midCenter}" />
        </radialGradient>
        <linearGradient id="tl-front-l-${idSuffix}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${p.rimLight}" />
          <stop offset="32%" stop-color="${p.frontLeft}" />
          <stop offset="82%" stop-color="${p.midCenter}" />
          <stop offset="100%" stop-color="${p.backLeft}" />
        </linearGradient>
        <linearGradient id="tl-front-r-${idSuffix}" x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="${p.rimLight}" />
          <stop offset="36%" stop-color="${p.frontRight}" />
          <stop offset="85%" stop-color="${p.midCenter}" />
          <stop offset="100%" stop-color="${p.backRight}" />
        </linearGradient>
        <linearGradient id="tl-mid-${idSuffix}" x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stop-color="${p.frontLeft}" />
          <stop offset="65%" stop-color="${p.midCenter}" />
          <stop offset="100%" stop-color="${p.backLeft}" />
        </linearGradient>
        <linearGradient id="tl-leaf-l-${idSuffix}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#4F6C51" />
          <stop offset="60%" stop-color="#3B543D" />
          <stop offset="100%" stop-color="#293D2B" />
        </linearGradient>
        <linearGradient id="tl-leaf-r-${idSuffix}" x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#5B7A5D" />
          <stop offset="65%" stop-color="#456248" />
          <stop offset="100%" stop-color="#2E4330" />
        </linearGradient>
      </defs>

      <!-- Long Lanceolate Wrapping Stem Leaves (100% Opaque) -->
      <g class="tulip-leaves">
        <path d="M 118 345 C 94 275, 72 205, 78 138 C 94 185, 108 255, 121 325 Z" fill="url(#tl-leaf-l-${idSuffix})" stroke="#263928" stroke-opacity="0.22" stroke-width="0.75"/>
        <path d="M 78 138 C 90 205, 104 265, 118 335" fill="none" stroke="#719273" stroke-width="0.95" opacity="0.58"/>

        <path d="M 122 365 C 148 300, 168 228, 158 156 C 140 205, 128 275, 118 345 Z" fill="url(#tl-leaf-r-${idSuffix})" stroke="#263928" stroke-opacity="0.22" stroke-width="0.75"/>
        <path d="M 158 156 C 146 218, 134 282, 121 350" fill="none" stroke="#80A183" stroke-width="0.95" opacity="0.62"/>
      </g>

      <!-- Graceful S-Curved Tulip Stem -->
      <path d="M 122 134 C 132 210, 112 310, 120 446" fill="none" stroke="#4D6B50" stroke-width="5.4" stroke-linecap="round"/>

      <!-- Tulip Cup (6-Tepal Botanical Structure with Opaque Backing Cup & Deep Throat) -->
      <g class="tulip-cup" transform="rotate(-4, 122, 110)">
        <!-- Opaque Base Silhouette behind all tepals -->
        <path d="M 85 52 C 90 30, 108 24, 122 24 C 136 24, 154 30, 159 52 C 166 96, 154 134, 122 134 C 90 134, 78 96, 85 52 Z" fill="url(#tl-cup-pocket-${idSuffix})"/>

        <!-- Inner Back Tepals -->
        <path d="M 96 76 C 92 48, 104 32, 114 28 C 122 36, 124 56, 120 82 Z" fill="${p.backLeft}" stroke="${p.crease}" stroke-opacity="0.2" stroke-width="0.7"/>
        <path d="M 146 76 C 150 48, 138 32, 128 28 C 120 36, 118 56, 122 82 Z" fill="${p.backRight}" stroke="${p.crease}" stroke-opacity="0.2" stroke-width="0.7"/>

        <!-- Center Dorsal Tepal -->
        <path d="M 98 118 C 90 78, 102 36, 122 24 C 142 36, 154 78, 146 118 C 136 132, 108 132, 98 118 Z" fill="url(#tl-mid-${idSuffix})" stroke="${p.crease}" stroke-opacity="0.22" stroke-width="0.75"/>

        <!-- Front Overlapping Tepals -->
        <path d="M 122 134 C 90 134, 78 96, 86 52 C 92 34, 106 38, 116 58 C 124 76, 126 110, 122 134 Z" fill="url(#tl-front-l-${idSuffix})" stroke="${p.crease}" stroke-opacity="0.22" stroke-width="0.75"/>
        <path d="M 122 134 C 154 134, 166 96, 158 52 C 152 34, 138 38, 128 58 C 120 76, 118 110, 122 134 Z" fill="url(#tl-front-r-${idSuffix})" stroke="${p.crease}" stroke-opacity="0.22" stroke-width="0.75"/>

        <!-- Subtle Basal Cup Shadow & Organic Tepal Veins -->
        <path d="M 104 128 C 110 116, 134 116, 140 128 C 132 135, 112 135, 104 128 Z" fill="${p.crease}" opacity="0.28"/>
        <path d="M 122 26 L 122 126" fill="none" stroke="${p.rimLight}" stroke-width="0.95" opacity="0.52"/>
        <path d="M 96 58 C 94 84, 98 108, 112 126" fill="none" stroke="${p.crease}" stroke-width="0.75" opacity="0.22"/>
        <path d="M 148 58 C 150 84, 146 108, 132 126" fill="none" stroke="${p.crease}" stroke-width="0.75" opacity="0.22"/>
        <path d="M 88 50 C 96 36, 108 42, 116 60" fill="none" stroke="${p.rimLight}" stroke-width="1.35" stroke-linecap="round" opacity="0.82"/>
        <path d="M 156 50 C 148 36, 136 42, 128 60" fill="none" stroke="${p.rimLight}" stroke-width="1.35" stroke-linecap="round" opacity="0.82"/>

        <path d="M 116 133 C 119 140, 125 140, 128 133 C 124 131, 120 131, 116 133 Z" fill="#5E7E61"/>
      </g>
    </svg>
  `;
}

export const FLOWER_CATALOG = {
  rose: {
    id: 'rose',
    shortCode: 'r',
    name: 'Garden & Classic Rose',
    latin: 'Rosa gallica · alba',
    role: 'focal',
    roleLabel: 'Focal Bloom',
    defaultZIndex: 31,
    stemLength: 390,
    renderSVG: renderRoseSVG
  },

  redRose: {
    id: 'redRose',
    shortCode: 'r',
    name: 'Crimson Rose',
    latin: 'Rosa gallica',
    role: 'focal',
    roleLabel: 'Focal Bloom',
    defaultZIndex: 32,
    stemLength: 390,
    renderSVG: ({ idSuffix = '0' } = {}) =>
      renderRoseSVG({ variant: 'crimson', shape: 'classic', idSuffix })
  },

  whiteRose: {
    id: 'whiteRose',
    shortCode: 'wr',
    name: 'Alabaster White Rose',
    latin: 'Rosa alba',
    role: 'focal',
    roleLabel: 'Focal Bloom',
    defaultZIndex: 30,
    stemLength: 385,
    renderSVG: ({ idSuffix = '0' } = {}) =>
      renderRoseSVG({ variant: 'white', shape: 'garden', idSuffix })
  },

  tulip: {
    id: 'tulip',
    shortCode: 't',
    name: 'Dutch Tulip',
    latin: 'Tulipa gesneriana',
    role: 'secondary',
    roleLabel: 'Arching Bloom',
    defaultZIndex: 24,
    stemLength: 400,
    renderSVG: renderTulipSVG
  },

  babysBreath: {
    id: 'babysBreath',
    shortCode: 'bb',
    name: "Baby's Breath",
    latin: 'Gypsophila paniculata',
    role: 'filler',
    roleLabel: 'Cloud Filler',
    defaultZIndex: 18,
    stemLength: 395,
    renderSVG: () => {
      const florets = [
        { x: 72, y: 78, s: 1.0, rot: -18 }, { x: 58, y: 94, s: 0.82, rot: 22 }, { x: 86, y: 64, s: 0.9, rot: 8 },
        { x: 104, y: 50, s: 1.04, rot: -12 }, { x: 124, y: 44, s: 0.95, rot: 26 }, { x: 144, y: 54, s: 1.0, rot: -24 },
        { x: 164, y: 68, s: 0.9, rot: 14 }, { x: 178, y: 88, s: 0.84, rot: -8 }, { x: 154, y: 92, s: 0.98, rot: 30 },
        { x: 132, y: 74, s: 1.08, rot: -6 }, { x: 108, y: 80, s: 1.02, rot: 18 }, { x: 88, y: 102, s: 0.94, rot: -28 },
        { x: 68, y: 122, s: 0.86, rot: 12 }, { x: 96, y: 128, s: 1.0, rot: -14 }, { x: 122, y: 108, s: 1.12, rot: 6 },
        { x: 146, y: 118, s: 0.98, rot: -20 }, { x: 170, y: 114, s: 0.82, rot: 25 }, { x: 112, y: 146, s: 0.92, rot: 10 },
        { x: 138, y: 142, s: 0.9, rot: -16 }, { x: 82, y: 148, s: 0.78, rot: 20 }, { x: 158, y: 144, s: 0.8, rot: -10 }
      ];

      const buds = [
        { x: 52, y: 78, s: 0.9, rot: -35 }, { x: 76, y: 50, s: 0.95, rot: -20 }, { x: 114, y: 34, s: 0.9, rot: 5 },
        { x: 156, y: 42, s: 0.95, rot: 25 }, { x: 184, y: 72, s: 0.85, rot: 40 }, { x: 60, y: 110, s: 0.88, rot: -28 },
        { x: 178, y: 102, s: 0.9, rot: 32 }, { x: 102, y: 64, s: 1.0, rot: -8 }, { x: 140, y: 88, s: 1.0, rot: 16 }
      ];

      // Opaque 5-petaled notched rosette paths (zero geometric circles)
      const renderFloret = ({ x, y, s, rot }) => `
        <g transform="translate(${x}, ${y}) rotate(${rot}) scale(${s})">
          <path d="M -2.6 2.5 C -1 5.6, 1 5.6, 2.6 2.5 C 1.2 1, -1.2 1, -2.6 2.5 Z" fill="#5F765E"/>
          <path d="M 0 -5.6 C 2.1 -6.2, 2.8 -3.8, 1.1 -1.8 C 3.4 -3.2, 5.8 -2.4, 5.4 -0.4 C 5.0 1.4, 2.8 1.2, 1.5 0.9 C 3.5 2.6, 3.8 5.2, 2.0 5.6 C 0.4 6.0, -0.4 3.4, 0.1 1.6 C -0.9 3.6, -2.8 5.5, -4.3 4.3 C -5.6 3.1, -3.5 1.1, -1.5 0.5 C -3.8 0.8, -6.0 -0.6, -5.3 -2.5 C -4.7 -4.2, -2.2 -3.1, -0.8 -1.5 C -1.8 -3.8, -1.6 -5.1, 0 -5.6 Z" fill="#EAE3D2" stroke="#B6AB94" stroke-opacity="0.24" stroke-width="0.5"/>
          <path d="M 0 -4.8 C 1.8 -5.2, 2.3 -3.2, 0.9 -1.5 C 2.9 -2.7, 4.9 -2.0, 4.6 -0.3 C 4.2 1.2, 2.3 1.0, 1.2 0.7 C 3.0 2.2, 3.2 4.4, 1.7 4.8 C 0.3 5.1, -0.3 2.9, 0.1 1.3 C -0.8 3.1, -2.4 4.7, -3.7 3.7 C -4.8 2.6, -3.0 0.9, -1.3 0.4 C -3.2 0.7, -5.1 -0.5, -4.5 -2.1 C -4.0 -3.6, -1.9 -2.6, -0.7 -1.3 C -1.5 -3.2, -1.4 -4.3, 0 -4.8 Z" fill="#FFFDF8"/>
          <path d="M -1.1 -0.6 C -0.4 -1.4, 0.8 -1.4, 1.2 -0.3 C 1.4 0.8, 0.4 1.5, -0.7 1.1 C -1.4 0.7, -1.5 -0.1, -1.1 -0.6 Z" fill="#D4C38F"/>
        </g>
      `;

      const renderBud = ({ x, y, s, rot }) => `
        <g transform="translate(${x}, ${y}) rotate(${rot}) scale(${s})">
          <path d="M 0 3.2 C -2.2 2.4, -2.8 -0.6, 0 -3.2 C 2.8 -0.6, 2.2 2.4, 0 3.2 Z" fill="#EFEAE0" stroke="#6E826A" stroke-opacity="0.25" stroke-width="0.6"/>
          <path d="M -2.2 1.2 C -1 3.6, 1 3.6, 2.2 1.2 C 1 2.2, -1 2.2, -2.2 1.2 Z" fill="#5F765E"/>
        </g>
      `;

      return `
        <svg viewBox="0 0 240 460" class="botanical-svg flower-babys-breath" xmlns="http://www.w3.org/2000/svg" aria-label="Baby's Breath">
          <g fill="none" stroke="#536B52" stroke-linecap="round">
            <path d="M 120 165 C 118 250, 121 340, 120 446" stroke-width="3.5"/>
            <path d="M 120 210 C 102 175, 86 140, 72 78" stroke-width="2.0"/>
            <path d="M 120 195 C 138 165, 156 130, 164 68" stroke-width="2.0"/>
            <path d="M 120 170 C 118 125, 122 85, 124 44" stroke-width="1.9"/>
            <path d="M 96 162 Q 80 144 68 122 M 88 145 Q 70 120 58 94 M 80 112 Q 82 88 86 64 M 76 92 Q 62 86 52 78" stroke-width="1.15"/>
            <path d="M 102 152 Q 98 140 96 128 M 96 128 Q 88 138 82 148 M 96 128 Q 92 114 88 102" stroke-width="1.05"/>
            <path d="M 119 140 Q 112 110 108 80 M 108 80 Q 105 64 104 50 M 104 50 Q 90 48 76 50 M 104 50 Q 109 41 114 34" stroke-width="1.15"/>
            <path d="M 120 150 Q 122 128 122 108 M 122 108 Q 116 128 112 146 M 121 95 Q 127 84 132 74" stroke-width="1.15"/>
            <path d="M 138 158 Q 144 138 146 118 M 146 118 Q 142 130 138 142 M 146 118 Q 153 132 158 144" stroke-width="1.05"/>
            <path d="M 148 134 Q 152 112 154 92 M 154 92 Q 150 72 144 54 M 144 54 Q 150 47 156 42" stroke-width="1.15"/>
            <path d="M 156 110 Q 168 100 178 88 M 160 120 Q 166 118 170 114 M 168 82 Q 177 77 184 72" stroke-width="1.05"/>
          </g>

          <g fill="#4D664C">
            <path d="M 119 236 C 108 232, 102 226, 98 220 C 106 224, 114 228, 120 233 Z"/>
            <path d="M 121 268 C 132 264, 138 258, 142 252 C 134 256, 126 260, 120 265 Z"/>
          </g>

          <g class="gypsophila-buds">
            ${buds.map(renderBud).join('')}
          </g>

          <g class="gypsophila-florets">
            ${florets.map(renderFloret).join('')}
          </g>
        </svg>
      `;
    }
  },

  eucalyptus: {
    id: 'eucalyptus',
    shortCode: 'eu',
    name: 'Silver Dollar Eucalyptus',
    latin: 'Eucalyptus cinerea',
    role: 'foliage',
    roleLabel: 'Base Greenery',
    defaultZIndex: 10,
    stemLength: 410,
    renderSVG: ({ idSuffix = '0' } = {}) => `
      <svg viewBox="0 0 240 460" class="botanical-svg flower-eucalyptus" xmlns="http://www.w3.org/2000/svg" aria-label="Silver Dollar Eucalyptus">
        <defs>
          <linearGradient id="euc-leaf-l-${idSuffix}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#A6BDB1" />
            <stop offset="58%" stop-color="#708E80" />
            <stop offset="100%" stop-color="#4A6457" />
          </linearGradient>
          <linearGradient id="euc-leaf-r-${idSuffix}" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#B0C7BB" />
            <stop offset="56%" stop-color="#7A9688" />
            <stop offset="100%" stop-color="#506A5D" />
          </linearGradient>
        </defs>

        <path d="M 118 42 C 112 155, 126 275, 120 446" fill="none" stroke="#625A51" stroke-width="4.1" stroke-linecap="round"/>
        <path d="M 118 228 Q 92 204 72 178" fill="none" stroke="#6B6359" stroke-width="2.0" stroke-linecap="round"/>

        <g class="eucalyptus-leaves">
          <path d="M 76 184 C 54 186, 40 168, 48 150 C 56 134, 74 146, 76 176 Z" fill="url(#euc-leaf-l-${idSuffix})" stroke="#3E5449" stroke-opacity="0.22" stroke-width="0.75"/>
          <path d="M 72 178 C 70 160, 82 146, 94 152 C 102 162, 92 178, 72 178 Z" fill="url(#euc-leaf-r-${idSuffix})" stroke="#3E5449" stroke-opacity="0.22" stroke-width="0.75"/>

          <path d="M 119 268 C 82 276, 52 252, 58 220 C 64 192, 98 202, 118 242 Z" fill="url(#euc-leaf-l-${idSuffix})" stroke="#3E5449" stroke-opacity="0.22" stroke-width="0.75"/>
          <path d="M 118 256 Q 86 238 62 222 M 94 242 L 82 250 M 84 236 L 76 226" fill="none" stroke="#C8D9CF" stroke-width="0.8" opacity="0.62"/>

          <path d="M 122 254 C 158 262, 188 238, 182 206 C 176 178, 142 188, 121 228 Z" fill="url(#euc-leaf-r-${idSuffix})" stroke="#3E5449" stroke-opacity="0.22" stroke-width="0.75"/>
          <path d="M 122 242 Q 154 224 178 208 M 146 228 L 158 236 M 156 222 L 164 212" fill="none" stroke="#C8D9CF" stroke-width="0.8" opacity="0.62"/>

          <path d="M 117 206 C 76 212, 46 186, 54 152 C 62 124, 98 136, 116 180 Z" fill="url(#euc-leaf-l-${idSuffix})" stroke="#3E5449" stroke-opacity="0.22" stroke-width="0.75"/>
          <path d="M 116 194 Q 82 174 58 156 M 90 179 L 76 186 M 80 172 L 73 160" fill="none" stroke="#CCDDD3" stroke-width="0.8" opacity="0.65"/>

          <path d="M 119 192 C 160 198, 190 172, 182 138 C 174 110, 138 122, 118 166 Z" fill="url(#euc-leaf-r-${idSuffix})" stroke="#3E5449" stroke-opacity="0.22" stroke-width="0.75"/>
          <path d="M 119 180 Q 152 160 176 142 M 146 164 L 160 171 M 156 157 L 163 145" fill="none" stroke="#CCDDD3" stroke-width="0.8" opacity="0.65"/>

          <path d="M 115 142 C 78 146, 52 120, 62 90 C 70 66, 102 78, 115 118 Z" fill="url(#euc-leaf-l-${idSuffix})" stroke="#3E5449" stroke-opacity="0.22" stroke-width="0.75"/>
          <path d="M 115 130 Q 86 112 66 94 M 90 115 L 78 120" fill="none" stroke="#D2E3D9" stroke-width="0.8" opacity="0.68"/>

          <path d="M 117 128 C 154 132, 180 106, 170 76 C 162 52, 130 64, 117 104 Z" fill="url(#euc-leaf-r-${idSuffix})" stroke="#3E5449" stroke-opacity="0.22" stroke-width="0.75"/>
          <path d="M 117 116 Q 146 98 166 80 M 142 101 L 154 106" fill="none" stroke="#D2E3D9" stroke-width="0.8" opacity="0.68"/>

          <path d="M 116 82 C 88 84, 70 64, 78 42 C 86 24, 108 34, 116 64 Z" fill="url(#euc-leaf-l-${idSuffix})" stroke="#3E5449" stroke-opacity="0.2" stroke-width="0.75"/>
          <path d="M 118 72 C 146 74, 164 54, 156 32 C 148 14, 126 24, 118 54 Z" fill="url(#euc-leaf-r-${idSuffix})" stroke="#3E5449" stroke-opacity="0.2" stroke-width="0.75"/>

          <path d="M 118 46 C 106 32, 108 14, 118 8 C 128 14, 130 32, 118 46 Z" fill="#B0C7BB" stroke="#3E5449" stroke-opacity="0.2" stroke-width="0.75"/>
        </g>
      </svg>
    `
  }
};

/**
 * Helper function to render any flower stem SVG by ID.
 * @param {string} flowerId - 'rose' | 'redRose' | 'whiteRose' | 'tulip' | 'babysBreath' | 'eucalyptus'
 * @param {Object} options - { variant, shape: 'classic'|'garden', customLabel, idSuffix }
 * @returns {string} Inline SVG markup string
 */
export function getFlowerSVG(flowerId, options = {}) {
  if (typeof flowerId !== 'string' || !Object.hasOwn(FLOWER_CATALOG, flowerId)) {
    throw new Error(`Unknown flower ID: "${flowerId}"`);
  }
  const suffix = options.idSuffix;
  const idSuffix = typeof suffix === 'string' && /^[A-Za-z0-9_-]+$/.test(suffix) ? suffix : '0';
  return FLOWER_CATALOG[flowerId].renderSVG({ ...options, idSuffix });
}
