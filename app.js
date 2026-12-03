/**
 * app.js
 * State management, interactive DOM binding, custom color & stationery creator,
 * Arranged Stems layer manager, in-place flower editing, Keepsake reveal mode,
 * URL/localStorage persistence, and PNG/print export for Atelier Flora.
 */

import {
  FLOWER_CATALOG,
  FLOWER_ORDER,
  ROSE_PALETTES,
  TULIP_PALETTES,
  normalizeHex,
  resolveFlowerPalette,
  getFlowerSVG
} from './flowers-svg.js';
import {
  MAX_STEMS,
  ROLE_TIER_PRIORITY,
  BG_ORDER,
  BG_STYLES,
  WRAP_ORDER,
  WRAP_STYLES,
  RIBBON_ORDER,
  RIBBON_STYLES,
  WAX_SEAL_ORDER,
  WAX_SEAL_STYLES,
  resolveBackgroundTheme,
  arrangeBouquet,
  renderWrapBackSVG,
  renderWrapFrontSVG,
  renderRibbonSVG,
  renderWaxSealSVG
} from './arranger.js';
import {
  detectBackendMode,
  saveBouquetToBackend,
  loadBouquetFromBackend
} from './storage-backend.js';

const STORAGE_KEY = 'atelier_flora_state_v1';
const CUSTOM_COLORS_KEY = 'atelier_flora_custom_colors_v1';
const CUSTOM_BG_KEY = 'atelier_flora_custom_bg_v1';

const ROSE_KEY_TO_CODE = {
  crimson: 'rc',
  white: 'rw',
  blush: 'rb',
  dusty: 'rd',
  champagne: 'rp',
  buttercream: 'ry'
};

const ROSE_CODE_TO_KEY = Object.fromEntries(
  Object.entries(ROSE_KEY_TO_CODE).map(([k, v]) => [v, k])
);

const TULIP_KEY_TO_CODE = {
  coral: 'tc',
  butter: 'tb',
  plum: 'tp',
  pink: 'tk',
  ivory: 'ti',
  lavender: 'tl'
};

const TULIP_CODE_TO_KEY = Object.fromEntries(
  Object.entries(TULIP_KEY_TO_CODE).map(([k, v]) => [v, k])
);

const LEGACY_SHORT_TO_SPEC = {
  r: { type: 'rose', variant: 'crimson', shape: 'classic' },
  wr: { type: 'rose', variant: 'white', shape: 'garden' },
  t: { type: 'tulip', variant: 'coral', shape: null },
  bb: { type: 'babysBreath', variant: null, shape: null },
  eu: { type: 'eucalyptus', variant: null, shape: null }
};

function escapeHTML(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function loadCustomList(storageKey) {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function cleanColorList(arr) {
  if (!Array.isArray(arr)) return [];
  return arr
    .map((item) => {
      const hex = normalizeHex(item?.hex);
      if (!hex) return null;
      return {
        hex,
        label: String(item?.label || '').trim().slice(0, 22)
      };
    })
    .filter(Boolean);
}

function loadCustomColors() {
  const parsed = loadCustomList(CUSTOM_COLORS_KEY);
  return {
    rose: cleanColorList(parsed?.rose),
    tulip: cleanColorList(parsed?.tulip)
  };
}

function saveCustomColors(customColors) {
  try {
    window.localStorage.setItem(CUSTOM_COLORS_KEY, JSON.stringify(customColors));
  } catch {
    // Ignore storage quota restrictions
  }
}

function loadCustomBackgrounds() {
  return cleanColorList(loadCustomList(CUSTOM_BG_KEY));
}

function saveCustomBackgrounds(customBgs) {
  try {
    window.localStorage.setItem(CUSTOM_BG_KEY, JSON.stringify(customBgs));
  } catch {
    // Ignore storage quota restrictions
  }
}

function findCustomColorLabel(customColors, type, hex) {
  const norm = normalizeHex(hex);
  if (!norm) return '';
  const list = type === 'rose' ? customColors.rose : customColors.tulip;
  const hit = list.find((c) => c.hex === norm);
  return hit?.label || '';
}

function getSpecCode(stem) {
  if (stem.type === 'rose') {
    const shapeSuffix = stem.shape === 'garden' ? 'g' : '';
    const hex = normalizeHex(stem.variant);
    if (hex) {
      return `rx${shapeSuffix}${hex.slice(1)}`;
    }
    const baseCode = ROSE_KEY_TO_CODE[stem.variant] || 'rc';
    return `${baseCode}${shapeSuffix}`;
  }

  if (stem.type === 'tulip') {
    const hex = normalizeHex(stem.variant);
    if (hex) {
      return `tx${hex.slice(1)}`;
    }
    return TULIP_KEY_TO_CODE[stem.variant] || 'tc';
  }

  return FLOWER_CATALOG[stem.type]?.shortCode || 'rc';
}

function decodeStemBaseCode(rawCode, customNameMap = {}) {
  const code = String(rawCode || '').trim();
  if (!code) return null;

  if (LEGACY_SHORT_TO_SPEC[code.toLowerCase()]) {
    return { ...LEGACY_SHORT_TO_SPEC[code.toLowerCase()], customLabel: '' };
  }

  const roseHexMatch = code.match(/^rx(g?)([0-9a-fA-F]{6})$/i);
  if (roseHexMatch) {
    const hex = `#${roseHexMatch[2].toUpperCase()}`;
    return {
      type: 'rose',
      variant: hex,
      shape: roseHexMatch[1].toLowerCase() === 'g' ? 'garden' : 'classic',
      customLabel: customNameMap[hex] || ''
    };
  }

  const tulipHexMatch = code.match(/^tx([0-9a-fA-F]{6})$/i);
  if (tulipHexMatch) {
    const hex = `#${tulipHexMatch[1].toUpperCase()}`;
    return {
      type: 'tulip',
      variant: hex,
      shape: null,
      customLabel: customNameMap[hex] || ''
    };
  }

  const rosePresetMatch = code.match(/^(r[cwbdpy])(g?)$/i);
  if (rosePresetMatch) {
    const key = ROSE_CODE_TO_KEY[rosePresetMatch[1].toLowerCase()];
    if (key) {
      return {
        type: 'rose',
        variant: key,
        shape: rosePresetMatch[2].toLowerCase() === 'g' ? 'garden' : 'classic',
        customLabel: ''
      };
    }
  }

  const tulipKey = TULIP_CODE_TO_KEY[code.toLowerCase()];
  if (tulipKey) {
    return {
      type: 'tulip',
      variant: tulipKey,
      shape: null,
      customLabel: ''
    };
  }

  return null;
}

function getDefaultScaleForIndex(index, role) {
  const presets =
    role === 'foliage'
      ? [1.04, 0.96, 1.07, 0.92]
      : role === 'filler'
        ? [0.98, 0.91, 1.03, 0.94]
        : [1.01, 0.94, 1.05, 0.96];
  return presets[index % presets.length];
}

function getTodayISODate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatPolaroidDate(value) {
  const raw = String(value || '').trim() || getTodayISODate();
  const isoMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    const dt = new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
    return dt.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  }
  return raw.slice(0, 24);
}

const SAMPLE_STUDIES = [
  {
    name: 'Morning Blush',
    bg: 'cotton',
    wrap: 'kraft',
    ribbon: 'ballet',
    waxSeal: 'crimson',
    caption: 'Morning Blush',
    roseVariant: 'blush',
    roseShape: 'classic',
    tulipVariant: 'coral',
    note: {
      to: 'Hana',
      body: 'For quiet mornings — blush & alabaster roses, coral tulip, and silver eucalyptus.',
      from: 'Atelier Flora'
    },
    stems: [
      { type: 'eucalyptus', variant: null, shape: null, angleOffset: -5, flipX: false, scale: 1.03 },
      { type: 'eucalyptus', variant: null, shape: null, angleOffset: 5, flipX: true, scale: 0.96 },
      { type: 'babysBreath', variant: null, shape: null, angleOffset: -4, flipX: false, scale: 0.98 },
      { type: 'tulip', variant: 'coral', shape: null, angleOffset: 3, flipX: false, scale: 1.0 },
      { type: 'rose', variant: 'white', shape: 'garden', angleOffset: -2, flipX: false, scale: 1.0 },
      { type: 'rose', variant: 'blush', shape: 'classic', angleOffset: 2, flipX: true, scale: 0.96 }
    ]
  },
  {
    name: 'Midnight Velvet',
    bg: 'slate',
    wrap: 'charcoal',
    ribbon: 'burgundy',
    waxSeal: 'gold',
    caption: 'Midnight Velvet',
    roseVariant: 'crimson',
    roseShape: 'classic',
    tulipVariant: 'plum',
    note: {
      to: 'Nora',
      body: 'Velvet crimson roses, deep plum tulips, and buttercream petals kept for late dusk.',
      from: 'Atelier Flora'
    },
    stems: [
      { type: 'eucalyptus', variant: null, shape: null, angleOffset: -6, flipX: false, scale: 1.05 },
      { type: 'eucalyptus', variant: null, shape: null, angleOffset: 6, flipX: true, scale: 0.95 },
      { type: 'babysBreath', variant: null, shape: null, angleOffset: 3, flipX: true, scale: 0.96 },
      { type: 'tulip', variant: 'plum', shape: null, angleOffset: -4, flipX: false, scale: 1.02 },
      { type: 'rose', variant: 'dusty', shape: 'garden', angleOffset: 5, flipX: false, scale: 0.97 },
      { type: 'rose', variant: 'buttercream', shape: 'garden', angleOffset: -3, flipX: true, scale: 0.95 },
      { type: 'rose', variant: 'crimson', shape: 'classic', angleOffset: 1, flipX: false, scale: 1.04 }
    ]
  },
  {
    name: 'Sunlit Garden',
    bg: 'ginghamMat',
    wrap: 'linen',
    ribbon: 'ginghamRibbon',
    waxSeal: 'sage',
    caption: 'Sunlit Garden',
    roseVariant: 'champagne',
    roseShape: 'garden',
    tulipVariant: 'butter',
    note: {
      to: 'Mina',
      body: 'Gathered fresh after rain — peach champagne roses, butter yellow tulips, and greenhouse greens.',
      from: 'Atelier Flora'
    },
    stems: [
      { type: 'eucalyptus', variant: null, shape: null, angleOffset: -4, flipX: false, scale: 1.04 },
      { type: 'eucalyptus', variant: null, shape: null, angleOffset: 5, flipX: true, scale: 0.97 },
      { type: 'babysBreath', variant: null, shape: null, angleOffset: -2, flipX: false, scale: 0.99 },
      { type: 'tulip', variant: 'butter', shape: null, angleOffset: -5, flipX: false, scale: 1.01 },
      { type: 'tulip', variant: 'pink', shape: null, angleOffset: 4, flipX: true, scale: 0.96 },
      { type: 'rose', variant: 'champagne', shape: 'garden', angleOffset: 2, flipX: false, scale: 1.02 },
      { type: 'rose', variant: 'blush', shape: 'classic', angleOffset: -1, flipX: true, scale: 0.97 }
    ]
  },
  {
    name: 'Ivory Classic',
    bg: 'sage',
    wrap: 'pinstripe',
    ribbon: 'olive',
    waxSeal: 'navy',
    caption: 'Ivory Classic',
    roseVariant: 'white',
    roseShape: 'garden',
    tulipVariant: 'lavender',
    note: {
      to: 'Sora',
      body: 'Alabaster garden roses beside lavender and ivory tulips folded in French pinstripe paper.',
      from: 'Atelier Flora'
    },
    stems: [
      { type: 'eucalyptus', variant: null, shape: null, angleOffset: -5, flipX: false, scale: 1.03 },
      { type: 'eucalyptus', variant: null, shape: null, angleOffset: 5, flipX: true, scale: 0.95 },
      { type: 'babysBreath', variant: null, shape: null, angleOffset: 2, flipX: true, scale: 0.98 },
      { type: 'tulip', variant: 'ivory', shape: null, angleOffset: -4, flipX: false, scale: 1.01 },
      { type: 'tulip', variant: 'lavender', shape: null, angleOffset: 4, flipX: true, scale: 0.97 },
      { type: 'rose', variant: 'white', shape: 'garden', angleOffset: -2, flipX: false, scale: 1.03 },
      { type: 'rose', variant: 'white', shape: 'classic', angleOffset: 2, flipX: true, scale: 0.96 }
    ]
  }
];

function createSampleStems(studyIndex = 0) {
  const study = SAMPLE_STUDIES[studyIndex % SAMPLE_STUDIES.length] || SAMPLE_STUDIES[0];
  return study.stems.map((spec, idx) => ({
    uid: `s${idx + 1}`,
    type: spec.type,
    variant: spec.variant,
    shape: spec.shape,
    customLabel: '',
    seed: idx + 1,
    angleOffset: spec.angleOffset,
    flipX: spec.flipX,
    scale: spec.scale,
    layerOrder: idx
  }));
}

function normalizeLayerOrders(stems) {
  const sorted = stems
    .map((stem, idx) => ({ stem, idx }))
    .sort((a, b) => {
      const la = typeof a.stem.layerOrder === 'number' ? a.stem.layerOrder : a.idx;
      const lb = typeof b.stem.layerOrder === 'number' ? b.stem.layerOrder : b.idx;
      if (la !== lb) return la - lb;
      return a.idx - b.idx;
    });
  sorted.forEach(({ stem }, rank) => {
    stem.layerOrder = rank;
  });
}

function getRoleTier(type) {
  const role = FLOWER_CATALOG[type]?.role || 'focal';
  return ROLE_TIER_PRIORITY[role] ?? 3;
}

function createInitialState(customColors, customBgs) {
  const firstStudy = SAMPLE_STUDIES[0];
  return {
    stems: createSampleStems(0),
    sampleStudyCursor: 0,
    bg: firstStudy.bg,
    wrap: firstStudy.wrap,
    ribbon: firstStudy.ribbon,
    roseVariant: firstStudy.roseVariant,
    roseShape: firstStudy.roseShape,
    tulipVariant: firstStudy.tulipVariant,
    customColors,
    customBgs,
    customPickerFor: null,
    customDraftHex: '#D88B9A',
    customDraftLabel: '',
    bgPickerOpen: false,
    bgDraftHex: '#E8E2D6',
    bgDraftLabel: '',
    keepsakeMode: false,
    note: {
      to: firstStudy.note.to,
      body: firstStudy.note.body,
      from: firstStudy.note.from
    },
    polaroid: {
      photoDataUrl: null,
      photoUrl: null,
      caption: firstStudy.caption,
      date: getTodayISODate(),
      waxSeal: firstStudy.waxSeal
    },
    selectedUid: null,
    nextUidCounter: firstStudy.stems.length + 1,
    nextSeed: firstStudy.stems.length + 1
  };
}

function normalizeStemRecord(raw, idx, customColors, customNameMap = {}) {
  if (!raw) return null;

  let type = raw.type;
  let variant = raw.variant || null;
  let shape = raw.shape || null;

  if (type === 'redRose') {
    type = 'rose';
    variant = 'crimson';
    shape = 'classic';
  } else if (type === 'whiteRose') {
    type = 'rose';
    variant = 'white';
    shape = 'garden';
  }

  if (!FLOWER_CATALOG[type]) return null;

  if (type === 'rose') {
    const hex = normalizeHex(variant);
    variant = hex || (ROSE_PALETTES[variant] ? variant : 'crimson');
    shape = shape === 'garden' ? 'garden' : 'classic';
  } else if (type === 'tulip') {
    const hex = normalizeHex(variant);
    variant = hex || (TULIP_PALETTES[variant] ? variant : 'coral');
    shape = null;
  } else {
    variant = null;
    shape = null;
  }

  const hex = normalizeHex(variant);
  const customLabel = hex
    ? String(raw.customLabel || customNameMap[hex] || findCustomColorLabel(customColors, type, hex) || '').slice(0, 22)
    : '';

  const layerOrder =
    typeof raw.layerOrder === 'number' && Number.isFinite(raw.layerOrder)
      ? raw.layerOrder
      : getRoleTier(type) * 100 + idx;

  return {
    uid: String(raw.uid || `s${idx + 1}`),
    type,
    variant,
    shape,
    customLabel,
    seed: Number(raw.seed) || idx + 1,
    angleOffset: Number(raw.angleOffset) || 0,
    flipX: Boolean(raw.flipX),
    scale:
      typeof raw.scale === 'number' && Number.isFinite(raw.scale)
        ? Number(Math.max(0.84, Math.min(1.16, raw.scale)).toFixed(2))
        : 1,
    layerOrder
  };
}

function loadStateFromURL(customColors, customBgs) {
  const params = new URLSearchParams(window.location.search);
  if (!params.has('b') && !params.has('w') && !params.has('rb') && !params.has('bg') && !params.has('note')) {
    return null;
  }

  const customNameMap = {};
  const rawCn = params.get('cn');
  if (rawCn) {
    rawCn.split('|').forEach((pair) => {
      const idx = pair.indexOf(':');
      if (idx === -1) return;
      const hex = normalizeHex(pair.slice(0, idx));
      const lbl = pair.slice(idx + 1).trim().slice(0, 22);
      if (hex && lbl) customNameMap[hex] = lbl;
    });
  }

  const base = createInitialState(customColors, customBgs);
  base.stems = [];
  base.note = { to: '', body: '', from: '' };
  let counter = 1;

  const rawB = params.get('b');
  if (rawB && rawB !== 'none' && rawB !== 'empty') {
    const isCountShorthand =
      !rawB.includes('.') &&
      !rawB.includes('~') &&
      !/^(rx|tx)/i.test(rawB) &&
      (rawB.includes('-') || /^[a-z]{1,2}\d+$/i.test(rawB));

    if (isCountShorthand) {
      // Shorthand count syntax, e.g. ?b=r3-wr2-t4 or ?b=r3
      const groups = rawB.split('-').filter(Boolean);
      for (const grp of groups) {
        const match = grp.match(/^([a-z]+)(\d*)$/i);
        if (!match) continue;
        const spec = decodeStemBaseCode(match[1], customNameMap);
        if (!spec) continue;
        const qty = Math.min(MAX_STEMS, Math.max(1, Number(match[2] || 1)));
        for (let i = 0; i < qty && base.stems.length < MAX_STEMS; i++) {
          base.stems.push({
            uid: `s${counter}`,
            type: spec.type,
            variant: spec.variant,
            shape: spec.shape,
            customLabel: spec.customLabel || '',
            seed: counter,
            angleOffset: 0,
            flipX: i % 2 === 1,
            scale: getDefaultScaleForIndex(i, FLOWER_CATALOG[spec.type].role),
            layerOrder: getRoleTier(spec.type) * 100 + counter
          });
          counter++;
        }
      }
    } else {
      const tokens = rawB.split('.').filter(Boolean);
      for (const tok of tokens) {
        if (base.stems.length >= MAX_STEMS) break;
        const parts = tok.split('~');
        const spec = decodeStemBaseCode(parts[0], customNameMap);
        if (!spec) continue;

        let angleOffset = 0;
        let flipX = false;
        let scale = 1;
        let layerOrder = getRoleTier(spec.type) * 100 + counter;

        // Parse tagged modifiers (~a12, ~s96, ~f, ~z3) or legacy positional (~ang~z)
        if (parts.length > 1) {
          const isTagged = parts.slice(1).some((p) => /^[asfz]/i.test(p));
          if (isTagged) {
            for (const mod of parts.slice(1)) {
              if (/^a-?\d+(\.\d+)?$/i.test(mod)) {
                angleOffset = Number(mod.slice(1)) || 0;
              } else if (/^s\d+$/i.test(mod)) {
                scale = Math.max(0.84, Math.min(1.16, Number(mod.slice(1)) / 100));
              } else if (mod === 'f' || mod === 'f1') {
                flipX = true;
              } else if (/^z\d+$/i.test(mod)) {
                layerOrder = Number(mod.slice(1));
              }
            }
          } else {
            angleOffset = Number(parts[1]) || 0;
            if (parts[2] !== undefined) {
              layerOrder = getRoleTier(spec.type) * 100 + counter + (Number(parts[2]) || 0);
            }
          }
        }

        base.stems.push({
          uid: `s${counter}`,
          type: spec.type,
          variant: spec.variant,
          shape: spec.shape,
          customLabel: spec.customLabel || '',
          seed: counter,
          angleOffset,
          flipX,
          scale,
          layerOrder
        });
        counter++;
      }
    }
  }

  normalizeLayerOrders(base.stems);

  const wrapParam = params.get('w');
  if (wrapParam && WRAP_STYLES[wrapParam]) {
    base.wrap = wrapParam;
  }

  const ribbonParam = params.get('rb');
  if (ribbonParam && RIBBON_STYLES[ribbonParam]) {
    base.ribbon = ribbonParam;
  }

  const bgParam = params.get('bg');
  if (bgParam) {
    if (BG_STYLES[bgParam]) {
      base.bg = bgParam;
    } else if (/^x?[0-9a-fA-F]{6}$/i.test(bgParam)) {
      base.bg = `#${bgParam.replace(/^x/i, '').toUpperCase()}`;
    }
  }

  base.note.to = (params.get('to') || '').slice(0, 32);
  base.note.body = (params.get('note') || '').slice(0, 140);
  base.note.from = (params.get('from') || '').slice(0, 32);

  const sealParam = params.get('seal');
  base.polaroid = {
    photoDataUrl: null,
    photoUrl: null,
    caption: (params.get('cap') || '').slice(0, 44),
    date: (params.get('dt') || getTodayISODate()).slice(0, 24),
    waxSeal: sealParam && WAX_SEAL_STYLES[sealParam] ? sealParam : 'crimson'
  };
  base.nextUidCounter = counter;
  base.nextSeed = counter;

  // Open in Recipient Keepsake Mode whenever opened from a shared bouquet link without &edit=1
  base.keepsakeMode = Boolean(rawB && rawB !== 'none' && rawB !== 'empty' && params.get('edit') !== '1');
  return base;
}

function loadStateFromStorage(customColors, customBgs) {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.stems)) return null;

    const validStems = parsed.stems
      .map((s, idx) => normalizeStemRecord(s, idx, customColors))
      .filter(Boolean)
      .slice(0, MAX_STEMS);

    normalizeLayerOrders(validStems);

    const roseHex = normalizeHex(parsed.roseVariant);
    const tulipHex = normalizeHex(parsed.tulipVariant);
    const bgHex = normalizeHex(parsed.bg);
    const rawSeal = parsed.polaroid?.waxSeal;

    return {
      stems: validStems,
      sampleStudyCursor: Number(parsed.sampleStudyCursor) || 0,
      bg: BG_STYLES[parsed.bg] ? parsed.bg : bgHex || 'cotton',
      wrap: WRAP_STYLES[parsed.wrap] ? parsed.wrap : 'kraft',
      ribbon: RIBBON_STYLES[parsed.ribbon] ? parsed.ribbon : 'ballet',
      roseVariant: roseHex || (ROSE_PALETTES[parsed.roseVariant] ? parsed.roseVariant : 'blush'),
      roseShape: parsed.roseShape === 'garden' ? 'garden' : 'classic',
      tulipVariant: tulipHex || (TULIP_PALETTES[parsed.tulipVariant] ? parsed.tulipVariant : 'coral'),
      customColors,
      customBgs,
      customPickerFor: null,
      customDraftHex: '#D88B9A',
      customDraftLabel: '',
      bgPickerOpen: false,
      bgDraftHex: '#E8E2D6',
      bgDraftLabel: '',
      keepsakeMode: false,
      note: {
        to: String(parsed.note?.to || '').slice(0, 32),
        body: String(parsed.note?.body || '').slice(0, 140),
        from: String(parsed.note?.from || '').slice(0, 32)
      },
      polaroid: {
        photoDataUrl: typeof parsed.polaroid?.photoDataUrl === 'string' && parsed.polaroid.photoDataUrl.startsWith('data:image/')
          ? parsed.polaroid.photoDataUrl
          : null,
        photoUrl: typeof parsed.polaroid?.photoUrl === 'string' && parsed.polaroid.photoUrl
          ? parsed.polaroid.photoUrl
          : null,
        caption: String(parsed.polaroid?.caption || '').slice(0, 44),
        date: String(parsed.polaroid?.date || getTodayISODate()).slice(0, 24),
        waxSeal: rawSeal && WAX_SEAL_STYLES[rawSeal] ? rawSeal : 'crimson'
      },
      selectedUid: null,
      nextUidCounter: Number(parsed.nextUidCounter) || validStems.length + 1,
      nextSeed: Number(parsed.nextSeed) || validStems.length + 1
    };
  } catch {
    return null;
  }
}

export function buildShareURL(currentState, { forSharing = false } = {}) {
  const url = new URL(window.location.href);
  const params = new URLSearchParams();
  const customLabelPairs = new Map();

  if (currentState.stems.length === 0) {
    params.set('b', 'none');
  } else {
    const encodedStems = currentState.stems.map((stem) => {
      const mods = [getSpecCode(stem)];
      const hex = normalizeHex(stem.variant);
      if (hex && stem.customLabel) {
        customLabelPairs.set(hex.slice(1), stem.customLabel);
      }
      const ang = Math.round(stem.angleOffset || 0);
      if (ang !== 0) mods.push(`a${ang}`);
      const scalePct = Math.round((stem.scale ?? 1) * 100);
      if (scalePct !== 100) mods.push(`s${scalePct}`);
      if (stem.flipX) mods.push('f');
      if (typeof stem.layerOrder === 'number') mods.push(`z${stem.layerOrder}`);
      return mods.join('~');
    });
    params.set('b', encodedStems.join('.'));
  }

  if (customLabelPairs.size > 0) {
    const cnStr = Array.from(customLabelPairs.entries())
      .map(([hexBody, lbl]) => `${hexBody}:${lbl}`)
      .join('|');
    params.set('cn', cnStr);
  }

  if (currentState.bg && currentState.bg !== 'cotton') {
    const bgHex = normalizeHex(currentState.bg);
    params.set('bg', bgHex ? `x${bgHex.slice(1)}` : currentState.bg);
  }
  if (currentState.wrap !== 'kraft') params.set('w', currentState.wrap);
  if (currentState.ribbon !== 'ballet') params.set('rb', currentState.ribbon);
  if (currentState.note.to.trim()) params.set('to', currentState.note.to.trim());
  if (currentState.note.body.trim()) params.set('note', currentState.note.body.trim());
  if (currentState.note.from.trim()) params.set('from', currentState.note.from.trim());

  const cap = (currentState.polaroid?.caption || '').trim();
  const dt = (currentState.polaroid?.date || '').trim();
  const seal = currentState.polaroid?.waxSeal;
  if (cap) params.set('cap', cap);
  if (dt) params.set('dt', dt);
  if (seal && seal !== 'crimson' && WAX_SEAL_STYLES[seal]) params.set('seal', seal);

  if (!forSharing && !currentState.keepsakeMode) {
    params.set('edit', '1');
  }

  url.search = params.toString();
  return url.toString();
}

const initialUrlParams = new URLSearchParams(window.location.search);
const pendingRemoteId = initialUrlParams.get('id') || null;
const hasExplicitQueryPayload =
  initialUrlParams.has('b') ||
  initialUrlParams.has('w') ||
  initialUrlParams.has('rb') ||
  initialUrlParams.has('bg') ||
  initialUrlParams.has('note');

// Application State Initialization
const initialCustomColors = loadCustomColors();
const initialCustomBgs = loadCustomBackgrounds();
let state =
  loadStateFromURL(initialCustomColors, initialCustomBgs) ||
  loadStateFromStorage(initialCustomColors, initialCustomBgs) ||
  createInitialState(initialCustomColors, initialCustomBgs);
let statusTimer = null;
const polaroidModalState = { open: false, flipped: false };
let activeRemoteId = !hasExplicitQueryPayload ? pendingRemoteId : null;
if (activeRemoteId) {
  state.keepsakeMode = initialUrlParams.get('edit') !== '1';
}

// DOM References
const dom = {
  specimenList: document.getElementById('specimen-list'),
  bgOptions: document.getElementById('bg-options'),
  bgActiveLabel: document.getElementById('bg-active-label'),
  bgCustomPopoverHost: document.getElementById('bg-custom-popover-host'),
  wrapOptions: document.getElementById('wrap-options'),
  ribbonOptions: document.getElementById('ribbon-options'),
  wrapActiveLabel: document.getElementById('wrap-active-label'),
  arrangedStemsList: document.getElementById('arranged-stems-list'),
  layersMeta: document.getElementById('layers-meta'),
  noteTo: document.getElementById('note-to'),
  noteFrom: document.getElementById('note-from'),
  noteBody: document.getElementById('note-body'),
  noteCharCount: document.getElementById('note-char-count'),
  stemCounter: document.getElementById('stem-counter'),
  counterValue: document.getElementById('counter-value'),
  canvasPane: document.getElementById('canvas-pane'),
  bouquetStage: document.getElementById('bouquet-stage'),
  stageViewport: document.getElementById('stage-viewport'),
  emptyState: document.getElementById('empty-state'),
  wrapBackLayer: document.getElementById('wrap-back-layer'),
  stemsLayer: document.getElementById('stems-layer'),
  wrapFrontLayer: document.getElementById('wrap-front-layer'),
  ribbonLayer: document.getElementById('ribbon-layer'),
  canvasGiftCard: document.getElementById('canvas-gift-card'),
  previewTo: document.getElementById('preview-to'),
  previewMessage: document.getElementById('preview-message'),
  previewFrom: document.getElementById('preview-from'),
  photoUpload: document.getElementById('photo-upload'),
  photoUploadLabel: document.getElementById('photo-upload-label'),
  btnRemovePhoto: document.getElementById('btn-remove-photo'),
  photoStatusMeta: document.getElementById('photo-status-meta'),
  photoCaption: document.getElementById('photo-caption'),
  photoDate: document.getElementById('photo-date'),
  sealOptions: document.getElementById('seal-options'),
  tuckedPhotoImg: document.getElementById('tucked-photo-img'),
  tuckedNotePreview: document.getElementById('tucked-note-preview'),
  tuckedCaption: document.getElementById('tucked-caption'),
  tuckedDate: document.getElementById('tucked-date'),
  tuckedWaxPip: document.getElementById('tucked-wax-pip'),
  polaroidModal: document.getElementById('polaroid-modal'),
  polaroidScrim: document.getElementById('polaroid-scrim'),
  polaroidCard3d: document.getElementById('polaroid-card-3d'),
  polaroidFrontImg: document.getElementById('polaroid-front-img'),
  polaroidCrestEmpty: document.getElementById('polaroid-crest-empty'),
  polaroidFrontCaption: document.getElementById('polaroid-front-caption'),
  polaroidFrontDate: document.getElementById('polaroid-front-date'),
  polaroidBackTo: document.getElementById('polaroid-back-to'),
  polaroidBackBody: document.getElementById('polaroid-back-body'),
  polaroidBackFrom: document.getElementById('polaroid-back-from'),
  polaroidWaxMount: document.getElementById('polaroid-wax-mount'),
  btnPolaroidFlip: document.getElementById('btn-polaroid-flip'),
  btnPolaroidClose: document.getElementById('btn-polaroid-close'),
  keepsakeHeader: document.getElementById('keepsake-header'),
  keepsakeHeading: document.getElementById('keepsake-heading'),
  keepsakeActions: document.getElementById('keepsake-actions'),
  btnKeepsakeDownload: document.getElementById('btn-keepsake-download'),
  btnKeepsakeCreate: document.getElementById('btn-keepsake-create'),
  inspectorIdle: document.getElementById('inspector-idle'),
  inspectorActive: document.getElementById('inspector-active'),
  statusMessage: document.getElementById('status-message'),
  inspName: document.getElementById('insp-name'),
  inspLatin: document.getElementById('insp-latin'),
  inspCoords: document.getElementById('insp-coords'),
  inspRoseShape: document.getElementById('insp-rose-shape'),
  inspColorSwatches: document.getElementById('insp-color-swatches'),
  inspAngleSlider: document.getElementById('insp-angle-slider'),
  inspScaleSlider: document.getElementById('insp-scale-slider'),
  btnFlipStem: document.getElementById('btn-flip-stem'),
  btnRotLeft: document.getElementById('btn-rot-left'),
  btnRotRight: document.getElementById('btn-rot-right'),
  btnZBack: document.getElementById('btn-z-back'),
  btnZFront: document.getElementById('btn-z-front'),
  btnRemoveStem: document.getElementById('btn-remove-stem'),
  btnDeselect: document.getElementById('btn-deselect'),
  btnClear: document.getElementById('btn-clear'),
  btnPreviewKeepsake: document.getElementById('btn-preview-keepsake'),
  btnPrint: document.getElementById('btn-print'),
  btnShare: document.getElementById('btn-share'),
  btnExport: document.getElementById('btn-export'),
  btnSample: document.getElementById('btn-sample'),
  btnEmptySample: document.getElementById('btn-empty-sample'),
  btnRebalance: document.getElementById('btn-rebalance'),
  printBouquetClone: document.getElementById('print-bouquet-clone'),
  printDetails: document.getElementById('print-details')
};

function persistState({ preserveRemoteUrl = false } = {}) {
  if (!preserveRemoteUrl) {
    activeRemoteId = null;
  }

  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        stems: state.stems,
        sampleStudyCursor: state.sampleStudyCursor,
        bg: state.bg,
        wrap: state.wrap,
        ribbon: state.ribbon,
        roseVariant: state.roseVariant,
        roseShape: state.roseShape,
        tulipVariant: state.tulipVariant,
        note: state.note,
        polaroid: state.polaroid,
        nextUidCounter: state.nextUidCounter,
        nextSeed: state.nextSeed
      })
    );
  } catch {
    // Ignore storage quota restrictions (e.g., large photoDataUrl)
  }

  if (preserveRemoteUrl && activeRemoteId) {
    return;
  }

  try {
    const url = buildShareURL(state, { forSharing: state.keepsakeMode });
    window.history.replaceState(null, '', url);
  } catch {
    // Ignore history restriction on file:// origins
  }
}

function showStatus(message, isAlert = false) {
  if (!dom.statusMessage) return;
  dom.statusMessage.textContent = message;
  dom.statusMessage.classList.toggle('is-alert', isAlert);
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => {
    if (dom.statusMessage) {
      dom.statusMessage.textContent = '';
      dom.statusMessage.classList.remove('is-alert');
    }
  }, 3200);
}

function getStemCounts() {
  const counts = {};
  for (const id of FLOWER_ORDER) counts[id] = 0;
  for (const stem of state.stems) {
    counts[stem.type] = (counts[stem.type] || 0) + 1;
  }
  return counts;
}

function getStemSwatchColor(stem) {
  if (stem.type === 'rose' || stem.type === 'tulip') {
    return resolveFlowerPalette(stem.type, stem.variant, stem.customLabel).swatch;
  }
  if (stem.type === 'babysBreath') return '#F6F2E7';
  return '#6F8C7E';
}

function getStemDisplayDetails(stem) {
  const spec = FLOWER_CATALOG[stem.type];
  if (stem.type === 'rose') {
    const pal = resolveFlowerPalette('rose', stem.variant, stem.customLabel);
    const shapeTitle = stem.shape === 'garden' ? 'Garden Rose' : 'Rose';
    const latin = stem.shape === 'garden' ? 'Rosa alba' : 'Rosa gallica';
    return {
      name: `${pal.label} ${shapeTitle}`,
      shortName: `${pal.label} Rose`,
      latin
    };
  }
  if (stem.type === 'tulip') {
    const pal = resolveFlowerPalette('tulip', stem.variant, stem.customLabel);
    return {
      name: `${spec.name} (${pal.label})`,
      shortName: `${pal.label} Tulip`,
      latin: spec.latin
    };
  }
  return {
    name: spec.name,
    shortName: stem.type === 'eucalyptus' ? 'Eucalyptus' : spec.name,
    latin: spec.latin
  };
}

function addStem(type) {
  if (state.stems.length >= MAX_STEMS) {
    showStatus('Maximum 15 stems reached on mat', true);
    return;
  }
  const spec = FLOWER_CATALOG[type];
  if (!spec) return;

  const uid = `s${state.nextUidCounter++}`;
  const seed = state.nextSeed++;

  const sameTypeCount = state.stems.filter((s) => s.type === type).length;
  const autoFlip = sameTypeCount % 2 === 1;
  const autoScale = getDefaultScaleForIndex(sameTypeCount, spec.role);

  let variant = null;
  let shape = null;
  let customLabel = '';

  if (type === 'rose') {
    variant = state.roseVariant;
    shape = state.roseShape;
    customLabel = findCustomColorLabel(state.customColors, 'rose', variant);
  } else if (type === 'tulip') {
    variant = state.tulipVariant;
    customLabel = findCustomColorLabel(state.customColors, 'tulip', variant);
  }

  // Insert into natural botanical depth tier (behind roses if filler/foliage)
  const newTier = getRoleTier(type);
  const sorted = state.stems
    .slice()
    .sort((a, b) => a.layerOrder - b.layerOrder);
  let insertAt = 0;
  for (let i = 0; i < sorted.length; i++) {
    if (getRoleTier(sorted[i].type) <= newTier) {
      insertAt = i + 1;
    }
  }

  const newStem = {
    uid,
    type,
    variant,
    shape,
    customLabel,
    seed,
    angleOffset: 0,
    flipX: autoFlip,
    scale: autoScale,
    layerOrder: insertAt
  };

  sorted.splice(insertAt, 0, newStem);
  sorted.forEach((s, rank) => {
    s.layerOrder = rank;
  });

  state.stems.push(newStem);
  state.selectedUid = uid;
  persistState();
  renderAll();
}

function removeStem(uid) {
  const idx = state.stems.findIndex((s) => s.uid === uid);
  if (idx === -1) return;
  state.stems.splice(idx, 1);
  normalizeLayerOrders(state.stems);
  if (state.selectedUid === uid) {
    state.selectedUid = null;
  }
  persistState();
  renderAll();
}

function moveStemLayer(uid, direction) {
  // direction: +1 = toward front (higher layerOrder), -1 = toward back (lower layerOrder)
  const sorted = state.stems
    .slice()
    .sort((a, b) => a.layerOrder - b.layerOrder);
  const pos = sorted.findIndex((s) => s.uid === uid);
  if (pos === -1) return;
  const targetPos = pos + direction;
  if (targetPos < 0 || targetPos >= sorted.length) return;

  const tmpOrder = sorted[pos].layerOrder;
  sorted[pos].layerOrder = sorted[targetPos].layerOrder;
  sorted[targetPos].layerOrder = tmpOrder;
  normalizeLayerOrders(state.stems);

  persistState();
  syncStemTransforms();
  renderArrangedStems();
  renderInspector();
}

function selectStem(uid) {
  if (state.selectedUid === uid) return;
  state.selectedUid = uid;
  syncSelectionUI();
}

function updateSelectedStem(updater, { skipFullRender = false, reRenderSVG = false } = {}) {
  const stem = state.stems.find((s) => s.uid === state.selectedUid);
  if (!stem) return;
  updater(stem);
  persistState();

  if (reRenderSVG) {
    renderStems();
    renderArrangedStems();
    renderInspector();
    renderHeaderStatus();
  } else if (skipFullRender) {
    syncStemTransforms();
    renderArrangedStems();
    renderInspector();
  } else {
    renderAll();
  }
}

function clearBouquet() {
  state.stems = [];
  state.selectedUid = null;
  persistState();
  renderAll();
  showStatus('Bouquet mat cleared');
}

function loadSampleStudy() {
  const nextIdx =
    state.stems.length === 0
      ? 0
      : ((Number(state.sampleStudyCursor) || 0) + 1) % SAMPLE_STUDIES.length;
  const study = SAMPLE_STUDIES[nextIdx];

  state.sampleStudyCursor = nextIdx;
  state.stems = createSampleStems(nextIdx);
  state.bg = study.bg;
  state.wrap = study.wrap;
  state.ribbon = study.ribbon;
  state.roseVariant = study.roseVariant;
  state.roseShape = study.roseShape;
  state.tulipVariant = study.tulipVariant;
  state.note = { ...study.note };

  if (!state.polaroid) {
    state.polaroid = {
      photoDataUrl: null,
      photoUrl: null,
      caption: study.caption,
      date: getTodayISODate(),
      waxSeal: study.waxSeal
    };
  } else {
    state.polaroid.caption = study.caption;
    if (!state.polaroid.date) state.polaroid.date = getTodayISODate();
    state.polaroid.waxSeal = study.waxSeal;
  }

  state.selectedUid = null;
  state.nextUidCounter = study.stems.length + 1;
  state.nextSeed = study.stems.length + 1;
  persistState();
  renderAll();
  showStatus(`Study ${nextIdx + 1}/${SAMPLE_STUDIES.length}: ${study.name}`);
}

function rebalanceBouquet() {
  if (!state.stems.length) return;
  state.stems.forEach((stem) => {
    stem.angleOffset = 0;
  });
  persistState();
  renderAll();
  showStatus('Fan angles re-balanced');
}

function renderPaletteRow(kind, activeVariant) {
  const builtIn = kind === 'rose' ? ROSE_PALETTES : TULIP_PALETTES;
  const customList = state.customColors[kind] || [];

  const builtInHTML = Object.entries(builtIn)
    .map(([key, pal]) => {
      const active = activeVariant === key;
      return `
        <button
          type="button"
          class="petal-swatch-btn ${active ? 'is-active' : ''}"
          data-palette-kind="${kind}"
          data-palette-value="${key}"
          role="radio"
          aria-checked="${active}"
          title="${escapeHTML(pal.label)}"
        >
          <span class="swatch-dot" style="background-color: ${pal.swatch};"></span>
          <span>${escapeHTML(pal.label)}</span>
        </button>
      `;
    })
    .join('');

  const customHTML = customList
    .map((item, idx) => {
      const active = normalizeHex(activeVariant) === item.hex;
      const displayLabel = item.label || item.hex;
      return `
        <span class="petal-swatch-wrap">
          <button
            type="button"
            class="petal-swatch-btn petal-swatch-btn--custom ${active ? 'is-active' : ''}"
            data-palette-kind="${kind}"
            data-palette-value="${item.hex}"
            role="radio"
            aria-checked="${active}"
            title="${escapeHTML(displayLabel)} (${item.hex})"
          >
            <span class="swatch-dot" style="background-color: ${item.hex};"></span>
            <span>${escapeHTML(displayLabel)}</span>
          </button>
          <button
            type="button"
            class="swatch-delete-btn"
            data-delete-custom="${kind}:${idx}"
            aria-label="Remove custom color ${escapeHTML(displayLabel)}"
            title="Delete custom color"
          >&times;</button>
        </span>
      `;
    })
    .join('');

  const triggerHTML = `
    <button
      type="button"
      class="custom-trigger-btn"
      data-open-custom="${kind}"
      aria-expanded="${state.customPickerFor === kind}"
    >+ Custom</button>
  `;

  return `
    <div class="palette-swatches" role="radiogroup" aria-label="${kind === 'rose' ? 'Rose color' : 'Dutch Tulip color'}">
      ${builtInHTML}
      ${customHTML}
      ${triggerHTML}
    </div>
  `;
}

function renderCustomPopover(kind) {
  if (state.customPickerFor !== kind) return '';
  const defaultHex = normalizeHex(state.customDraftHex) || (kind === 'rose' ? '#D88B9A' : '#B89FD1');
  return `
    <div class="custom-color-popover" data-popover-kind="${kind}">
      <input
        type="color"
        class="custom-color-input"
        id="custom-color-picker"
        value="${defaultHex}"
        aria-label="Pick custom petal color"
      />
      <input
        type="text"
        class="custom-name-input"
        id="custom-color-name"
        maxlength="22"
        value="${escapeHTML(state.customDraftLabel)}"
        placeholder="Color name (optional)"
        aria-label="Custom color name"
      />
      <div class="custom-pop-actions">
        <button type="button" class="custom-save-btn" data-save-custom="${kind}">Save</button>
        <button type="button" class="custom-cancel-btn" data-cancel-custom="1">Cancel</button>
      </div>
    </div>
  `;
}

function renderSpecimenDrawer() {
  const counts = getStemCounts();
  const atLimit = state.stems.length >= MAX_STEMS;

  dom.specimenList.innerHTML = FLOWER_ORDER.map((id) => {
    const spec = FLOWER_CATALOG[id];
    const count = counts[id] || 0;

    let svgOptions = { idSuffix: `card-${id}` };
    let shapeControlHTML = '';
    let swatchesHTML = '';
    let popoverHTML = '';

    if (id === 'rose') {
      const customLbl = findCustomColorLabel(state.customColors, 'rose', state.roseVariant);
      svgOptions = {
        variant: state.roseVariant,
        shape: state.roseShape,
        customLabel: customLbl,
        idSuffix: 'card-rose'
      };
      shapeControlHTML = `
        <div class="shape-toggle-group" role="radiogroup" aria-label="Rose bloom form">
          <button
            type="button"
            class="shape-toggle-btn ${state.roseShape === 'classic' ? 'is-active' : ''}"
            data-rose-shape="classic"
            role="radio"
            aria-checked="${state.roseShape === 'classic'}"
          >Classic</button>
          <button
            type="button"
            class="shape-toggle-btn ${state.roseShape === 'garden' ? 'is-active' : ''}"
            data-rose-shape="garden"
            role="radio"
            aria-checked="${state.roseShape === 'garden'}"
          >Garden Cup</button>
        </div>
      `;
      swatchesHTML = renderPaletteRow('rose', state.roseVariant);
      popoverHTML = renderCustomPopover('rose');
    } else if (id === 'tulip') {
      const customLbl = findCustomColorLabel(state.customColors, 'tulip', state.tulipVariant);
      svgOptions = {
        variant: state.tulipVariant,
        customLabel: customLbl,
        idSuffix: 'card-tulip'
      };
      swatchesHTML = renderPaletteRow('tulip', state.tulipVariant);
      popoverHTML = renderCustomPopover('tulip');
    }

    const svgHTML = getFlowerSVG(id, svgOptions);

    return `
      <div class="specimen-card ${atLimit ? 'is-at-limit' : ''}" data-flower-card="${id}">
        <div class="specimen-thumb" aria-hidden="true">${svgHTML}</div>
        <div class="specimen-info">
          <div class="specimen-top-line">
            <span class="specimen-name">${spec.name}</span>
            <em class="specimen-latin">${spec.latin}</em>
          </div>
          <div class="specimen-meta-row">
            <span class="role-tag">${spec.roleLabel}</span>
            ${shapeControlHTML}
          </div>
          ${swatchesHTML}
        </div>
        <div class="specimen-right">
          <span class="stem-qty-badge ${count > 0 ? 'has-stems' : ''}">${count > 0 ? `&times;${count}` : '0'}</span>
          <button
            type="button"
            class="add-chip"
            data-add-flower="${id}"
            ${atLimit ? 'disabled' : ''}
            aria-label="Add ${spec.name}"
          >
            ${atLimit ? 'Full' : '+ Add'}
          </button>
        </div>
        ${popoverHTML}
      </div>
    `;
  }).join('');
}

function renderBackgroundControls() {
  const theme = resolveBackgroundTheme(state.bg, state.customBgs);
  dom.bgActiveLabel.textContent = theme.label;

  // Apply stationery background & contrast class to live canvas
  dom.canvasPane.style.setProperty('--mat-bg', theme.color);
  dom.canvasPane.classList.toggle('is-gingham-mat', Boolean(theme.isGingham));
  dom.canvasPane.classList.toggle('is-dark-mat', Boolean(theme.isDark));

  const presetHTML = BG_ORDER.map((id) => {
    const bg = BG_STYLES[id];
    const active = state.bg === bg.id;
    return `
      <button
        type="button"
        class="option-chip ${active ? 'is-active' : ''}"
        data-bg-id="${bg.id}"
        role="radio"
        aria-checked="${active}"
      >
        <span class="chip-swatch" style="${bg.swatchCSS}"></span>
        <span class="option-chip-label">${escapeHTML(bg.shortLabel)}</span>
      </button>
    `;
  }).join('');

  const customHTML = state.customBgs
    .map((item, idx) => {
      const active = normalizeHex(state.bg) === item.hex;
      const lbl = item.label || item.hex;
      return `
        <div class="option-chip-wrap">
          <button
            type="button"
            class="option-chip option-chip--custom ${active ? 'is-active' : ''}"
            data-bg-id="${item.hex}"
            role="radio"
            aria-checked="${active}"
          >
            <span class="chip-swatch" style="background-color: ${item.hex};"></span>
            <span class="option-chip-label">${escapeHTML(lbl)}</span>
          </button>
          <button
            type="button"
            class="swatch-delete-btn"
            data-delete-bg="${idx}"
            aria-label="Remove custom mat ${escapeHTML(lbl)}"
            title="Delete custom background"
          >&times;</button>
        </div>
      `;
    })
    .join('');

  const sharedHexBg =
    normalizeHex(state.bg) && !state.customBgs.some((b) => b.hex === normalizeHex(state.bg))
      ? `
        <button
          type="button"
          class="option-chip is-active"
          data-bg-id="${normalizeHex(state.bg)}"
          role="radio"
          aria-checked="true"
        >
          <span class="chip-swatch" style="background-color: ${normalizeHex(state.bg)};"></span>
          <span class="option-chip-label">${normalizeHex(state.bg)}</span>
        </button>
      `
      : '';

  const triggerHTML = `
    <button
      type="button"
      class="option-chip option-chip--dashed"
      id="btn-open-bg-custom"
      aria-expanded="${state.bgPickerOpen}"
    >+ Custom Mat</button>
  `;

  dom.bgOptions.innerHTML = presetHTML + customHTML + sharedHexBg + triggerHTML;

  if (state.bgPickerOpen) {
    const defHex = normalizeHex(state.bgDraftHex) || '#E8E2D6';
    dom.bgCustomPopoverHost.innerHTML = `
      <div class="custom-color-popover" id="bg-custom-popover">
        <input
          type="color"
          class="custom-color-input"
          id="bg-custom-picker"
          value="${defHex}"
          aria-label="Pick custom background color"
        />
        <input
          type="text"
          class="custom-name-input"
          id="bg-custom-name"
          maxlength="22"
          value="${escapeHTML(state.bgDraftLabel)}"
          placeholder="Mat name (optional)"
          aria-label="Custom background name"
        />
        <div class="custom-pop-actions">
          <button type="button" class="custom-save-btn" id="btn-save-bg-custom">Save</button>
          <button type="button" class="custom-cancel-btn" id="btn-cancel-bg-custom">Cancel</button>
        </div>
      </div>
    `;
  } else {
    dom.bgCustomPopoverHost.innerHTML = '';
  }
}

function renderWrapAndRibbonControls() {
  dom.wrapActiveLabel.textContent = WRAP_STYLES[state.wrap]?.label || '';

  dom.wrapOptions.innerHTML = WRAP_ORDER.map((id) => {
    const wrap = WRAP_STYLES[id];
    const active = state.wrap === wrap.id;
    return `
      <button
        type="button"
        class="option-chip ${active ? 'is-active' : ''}"
        data-wrap-id="${wrap.id}"
        role="radio"
        aria-checked="${active}"
        title="${escapeHTML(wrap.description)}"
      >
        <span class="chip-swatch" style="${wrap.swatchCSS}"></span>
        <span class="option-chip-label">${escapeHTML(wrap.shortLabel)}</span>
      </button>
    `;
  }).join('');

  dom.ribbonOptions.innerHTML = RIBBON_ORDER.map((id) => {
    const rib = RIBBON_STYLES[id];
    const active = state.ribbon === rib.id;
    return `
      <button
        type="button"
        class="option-chip ${active ? 'is-active' : ''}"
        data-ribbon-id="${rib.id}"
        role="radio"
        aria-checked="${active}"
        title="${escapeHTML(rib.label)}"
      >
        <span class="chip-swatch" style="${rib.swatchCSS}"></span>
        <span class="option-chip-label">${escapeHTML(rib.shortLabel)}</span>
      </button>
    `;
  }).join('');
}

function renderArrangedStems() {
  const arranged = arrangeBouquet(state.stems, FLOWER_CATALOG)
    .slice()
    .sort((a, b) => b.layerOrder - a.layerOrder); // Frontmost first

  dom.layersMeta.textContent = `${arranged.length} ${arranged.length === 1 ? 'stem' : 'stems'} · Front → Back`;

  if (arranged.length === 0) {
    dom.arrangedStemsList.innerHTML = `<li class="arranged-empty">No stems added yet</li>`;
    return;
  }

  dom.arrangedStemsList.innerHTML = arranged
    .map((stem, idx) => {
      const selected = stem.uid === state.selectedUid;
      const details = getStemDisplayDetails(stem);
      const swatchColor = getStemSwatchColor(stem);
      const isFrontmost = idx === 0;
      const isBackmost = idx === arranged.length - 1;
      const angleStr = `${stem.angle > 0 ? '+' : ''}${stem.angle}°`;

      return `
        <li class="arranged-stem-row ${selected ? 'is-selected' : ''}" data-layer-uid="${stem.uid}">
          <span class="arranged-dot" style="background-color: ${swatchColor};"></span>
          <div class="arranged-stem-info">
            <span class="arranged-stem-name">${escapeHTML(details.shortName)}</span>
            <span class="arranged-stem-meta">${angleStr}${stem.flipX ? ' ⇄' : ''}</span>
          </div>
          <div class="arranged-stem-actions">
            <button
              type="button"
              class="layer-mini-btn"
              data-layer-up="${stem.uid}"
              ${isFrontmost ? 'disabled' : ''}
              title="Bring forward"
              aria-label="Move ${escapeHTML(details.shortName)} forward"
            >&uarr;</button>
            <button
              type="button"
              class="layer-mini-btn"
              data-layer-down="${stem.uid}"
              ${isBackmost ? 'disabled' : ''}
              title="Send backward"
              aria-label="Move ${escapeHTML(details.shortName)} backward"
            >&darr;</button>
            <button
              type="button"
              class="layer-mini-btn layer-mini-btn--remove"
              data-layer-remove="${stem.uid}"
              title="Remove stem"
              aria-label="Remove ${escapeHTML(details.shortName)}"
            >&times;</button>
          </div>
        </li>
      `;
    })
    .join('');
}

function getGroupedRecipeEntries() {
  const grouped = new Map();
  for (const stem of state.stems) {
    const key =
      stem.type === 'rose'
        ? `rose:${stem.shape || 'classic'}:${stem.variant || 'crimson'}`
        : stem.type === 'tulip'
          ? `tulip:${stem.variant || 'coral'}`
          : stem.type;

    if (!grouped.has(key)) {
      const info = getStemDisplayDetails(stem);
      grouped.set(key, {
        name: info.name,
        latin: info.latin,
        count: 0
      });
    }
    grouped.get(key).count++;
  }
  return Array.from(grouped.values());
}

function getActivePolaroidPhotoSrc() {
  return state.polaroid?.photoDataUrl || state.polaroid?.photoUrl || null;
}

function renderWaxSealSelector() {
  if (!dom.sealOptions) return;
  const activeSeal = state.polaroid?.waxSeal || 'crimson';
  dom.sealOptions.innerHTML = WAX_SEAL_ORDER.map((sealId) => {
    const seal = WAX_SEAL_STYLES[sealId];
    const isActive = activeSeal === sealId;
    return `
      <button
        type="button"
        class="petal-swatch-btn ${isActive ? 'is-active' : ''}"
        data-seal-id="${sealId}"
        role="radio"
        aria-checked="${isActive}"
        title="${escapeHTML(seal.label)}"
      >
        <span class="swatch-dot" style="background-color: ${seal.swatch};"></span>
        <span>${escapeHTML(seal.label.replace(' Wax', ''))}</span>
      </button>
    `;
  }).join('');
}

function syncPolaroidModalContent() {
  if (!dom.polaroidModal) return;
  const photoSrc = getActivePolaroidPhotoSrc();
  const captionText = (state.polaroid?.caption || '').trim() || 'Hand-tied seasonal study';
  const dateDisplay = formatPolaroidDate(state.polaroid?.date);
  const sealId = state.polaroid?.waxSeal || 'crimson';
  const toText = state.note.to.trim();
  const msgText = state.note.body.trim();
  const fromText = state.note.from.trim();

  if (photoSrc) {
    if (dom.polaroidFrontImg.getAttribute('src') !== photoSrc) {
      dom.polaroidFrontImg.src = photoSrc;
    }
    dom.polaroidFrontImg.hidden = false;
    dom.polaroidCrestEmpty.hidden = true;
  } else {
    dom.polaroidFrontImg.removeAttribute('src');
    dom.polaroidFrontImg.hidden = true;
    dom.polaroidCrestEmpty.hidden = false;
  }

  dom.polaroidFrontCaption.textContent = captionText;
  dom.polaroidFrontDate.textContent = dateDisplay;
  dom.polaroidBackTo.textContent = toText ? `Dear ${toText},` : 'Seasonal Keepsake,';
  dom.polaroidBackBody.textContent =
    msgText || 'Hand-gathered botanical stems, pressed and wrapped with ribbon.';
  dom.polaroidBackFrom.textContent = fromText ? `— ${fromText}` : '— Atelier Flora';
  dom.polaroidWaxMount.innerHTML = renderWaxSealSVG(sealId, 'modal');

  dom.polaroidCard3d.classList.toggle('is-flipped', polaroidModalState.flipped);
  dom.polaroidCard3d.setAttribute('aria-pressed', String(polaroidModalState.flipped));
  dom.btnPolaroidFlip.textContent = polaroidModalState.flipped ? 'Flip to Photo' : 'Flip to Note';
}

function openPolaroidModal() {
  if (!dom.polaroidModal) return;
  polaroidModalState.open = true;
  polaroidModalState.flipped = false;
  syncPolaroidModalContent();
  dom.polaroidModal.hidden = false;
  requestAnimationFrame(() => {
    dom.polaroidCard3d?.focus();
  });
}

function togglePolaroidFlip() {
  if (!polaroidModalState.open) return;
  polaroidModalState.flipped = !polaroidModalState.flipped;
  syncPolaroidModalContent();
}

function closePolaroidModal() {
  if (!dom.polaroidModal) return;
  polaroidModalState.open = false;
  polaroidModalState.flipped = false;
  dom.polaroidModal.hidden = true;
}

function syncPolaroidAndSealUI() {
  renderWaxSealSelector();

  const photoSrc = getActivePolaroidPhotoSrc();
  const captionVal = state.polaroid?.caption || '';
  const dateVal = state.polaroid?.date || getTodayISODate();
  const sealId = state.polaroid?.waxSeal || 'crimson';

  if (dom.photoCaption && dom.photoCaption.value !== captionVal) {
    dom.photoCaption.value = captionVal;
  }
  if (dom.photoDate && dom.photoDate.value !== dateVal) {
    dom.photoDate.value = dateVal;
  }
  if (dom.photoUploadLabel) {
    dom.photoUploadLabel.textContent = photoSrc ? 'Change Photo' : 'Choose Photo';
  }
  if (dom.btnRemovePhoto) {
    dom.btnRemovePhoto.hidden = !photoSrc;
  }
  if (dom.photoStatusMeta) {
    if (state.polaroid?.photoDataUrl) {
      const approxKb = Math.max(1, Math.round((state.polaroid.photoDataUrl.length * 3) / 4 / 1024));
      dom.photoStatusMeta.textContent = `Ready (~${approxKb} KB)`;
    } else if (state.polaroid?.photoUrl) {
      dom.photoStatusMeta.textContent = 'Synced keepsake photo';
    } else {
      dom.photoStatusMeta.textContent = 'Optional · fits on front of card';
    }
  }

  const total = state.stems.length;
  const hasNote = Boolean(state.note.to.trim() || state.note.body.trim() || state.note.from.trim());
  const hasPhoto = Boolean(photoSrc);
  const hasCaption = Boolean(captionVal.trim());
  dom.canvasGiftCard.hidden = !(hasNote || hasPhoto || hasCaption) || total === 0;

  if (dom.tuckedPhotoImg && dom.tuckedNotePreview) {
    if (photoSrc) {
      if (dom.tuckedPhotoImg.getAttribute('src') !== photoSrc) {
        dom.tuckedPhotoImg.src = photoSrc;
      }
      dom.tuckedPhotoImg.hidden = false;
      dom.tuckedNotePreview.hidden = true;
    } else {
      dom.tuckedPhotoImg.removeAttribute('src');
      dom.tuckedPhotoImg.hidden = true;
      dom.tuckedNotePreview.hidden = false;
    }
  }

  if (dom.tuckedCaption) {
    dom.tuckedCaption.textContent = captionVal.trim() || 'Atelier Keepsake';
  }
  if (dom.tuckedDate) {
    dom.tuckedDate.textContent = formatPolaroidDate(dateVal);
  }
  if (dom.tuckedWaxPip) {
    dom.tuckedWaxPip.innerHTML = renderWaxSealSVG(sealId, 'pip');
  }

  if (polaroidModalState.open) {
    syncPolaroidModalContent();
  }
}

async function compressImageFile(file) {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode selected image'));
      el.src = objectUrl;
    });

    let maxDim = 1080;
    const srcW = img.naturalWidth || img.width || 1080;
    const srcH = img.naturalHeight || img.height || 1080;

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    const qualitySteps = [0.82, 0.74, 0.65, 0.56];
    let bestDataUrl = '';

    for (const q of qualitySteps) {
      const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
      const targetW = Math.max(1, Math.round(srcW * scale));
      const targetH = Math.max(1, Math.round(srcH * scale));
      canvas.width = targetW;
      canvas.height = targetH;
      ctx.fillStyle = '#FAF8F3';
      ctx.fillRect(0, 0, targetW, targetH);
      ctx.drawImage(img, 0, 0, targetW, targetH);

      const candidate = canvas.toDataURL('image/jpeg', q);
      bestDataUrl = candidate;
      const estimatedBytes = Math.round((candidate.length * 3) / 4);
      if (estimatedBytes <= 155 * 1024) {
        break;
      }
      maxDim = Math.round(maxDim * 0.85);
    }

    return bestDataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function loadImageForCanvas(src, { cors = false } = {}) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (cors) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image load failed'));
    img.src = src;
  });
}

function drawCanvasWaxSeal(ctx, cx, cy, radius, sealId = 'crimson') {
  const seal = WAX_SEAL_STYLES[sealId] || WAX_SEAL_STYLES.crimson;
  ctx.save();
  ctx.translate(cx, cy);

  // Drop shadow
  ctx.beginPath();
  for (let i = 0; i <= 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const wobble = 1 + 0.06 * Math.sin(a * 5 + 0.6) + 0.04 * Math.cos(a * 3);
    const rx = Math.cos(a) * radius * wobble;
    const ry = Math.sin(a) * radius * wobble;
    if (i === 0) ctx.moveTo(rx + 2, ry + 3);
    else ctx.lineTo(rx + 2, ry + 3);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(31, 36, 31, 0.24)';
  ctx.fill();

  // Organic wax pour disc
  const grad = ctx.createRadialGradient(-radius * 0.3, -radius * 0.3, radius * 0.1, 0, 0, radius);
  grad.addColorStop(0, seal.light);
  grad.addColorStop(0.55, seal.main);
  grad.addColorStop(1, seal.deep);
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const wobble = 1 + 0.06 * Math.sin(a * 5 + 0.6) + 0.04 * Math.cos(a * 3);
    const rx = Math.cos(a) * radius * wobble;
    const ry = Math.sin(a) * radius * wobble;
    if (i === 0) ctx.moveTo(rx, ry);
    else ctx.lineTo(rx, ry);
  }
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  // Inner embossed rim
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.68, 0, Math.PI * 2);
  ctx.strokeStyle = seal.deep;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Botanical stem motif
  ctx.strokeStyle = seal.emblem;
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, radius * 0.36);
  ctx.quadraticCurveTo(-1, 0, 1, -radius * 0.36);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, radius * 0.06);
  ctx.quadraticCurveTo(-radius * 0.24, 0, -radius * 0.24, -radius * 0.16);
  ctx.moveTo(0, -radius * 0.04);
  ctx.quadraticCurveTo(radius * 0.24, -radius * 0.08, radius * 0.24, -radius * 0.24);
  ctx.stroke();

  ctx.restore();
}

async function exportBouquetCardWithPolaroid() {
  const total = state.stems.length;
  if (total === 0) return;

  showStatus('Rendering archival keepsake card...');

  const svgStr = buildCompositeBouquetSVGString(880, 1080);
  const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(svgBlob);

  try {
    const bouquetImg = await loadImageForCanvas(svgUrl);
    const width = 1200;
    const height = 1540;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    const bgTheme = resolveBackgroundTheme(state.bg, state.customBgs);
    const isDarkMat = bgTheme.isDark;
    const inkColor = isDarkMat ? '#F3EFE6' : '#1F241F';
    const mutedColor = isDarkMat ? '#C5CBC1' : '#5C6158';
    const borderColor = isDarkMat ? 'rgba(243, 239, 230, 0.28)' : '#D8D3C8';

    ctx.fillStyle = bgTheme.color;
    ctx.fillRect(0, 0, width, height);

    if (state.bg === 'ginghamMat') {
      ctx.fillStyle = 'rgba(164, 155, 137, 0.12)';
      for (let gx = 0; gx < width; gx += 36) ctx.fillRect(gx, 0, 18, height);
      for (let gy = 0; gy < height; gy += 36) ctx.fillRect(0, gy, width, 18);
    }

    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 2;
    ctx.strokeRect(32, 32, width - 64, height - 64);

    // Top Editorial Masthead
    ctx.fillStyle = inkColor;
    ctx.font = '500 34px "Cormorant Garamond", Georgia, serif';
    ctx.fillText('Atelier Flora', 68, 86);

    ctx.fillStyle = mutedColor;
    ctx.font = '400 18px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(
      `HERBARIUM KEEPSAKE  ·  ${formatPolaroidDate(state.polaroid?.date).toUpperCase()}`,
      width - 68,
      82
    );
    ctx.textAlign = 'left';

    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(68, 110);
    ctx.lineTo(width - 68, 110);
    ctx.stroke();

    // Composite Bouquet Artwork
    ctx.drawImage(bouquetImg, 140, 128, 880, 1080);

    // Tilted Polaroid Keepsake Frame (overlapping neatly on bottom-right side)
    const photoSrc = getActivePolaroidPhotoSrc();
    const captionText = (state.polaroid?.caption || '').trim() || 'Hand-tied seasonal study';
    const dateStamp = formatPolaroidDate(state.polaroid?.date);
    const hasPolaroidDetail = Boolean(
      photoSrc || captionText || state.note.to.trim() || state.note.body.trim()
    );

    if (hasPolaroidDetail) {
      let loadedPhoto = null;
      if (photoSrc) {
        try {
          const isExternal = /^https?:\/\//i.test(photoSrc) && !photoSrc.startsWith(window.location.origin);
          loadedPhoto = await loadImageForCanvas(photoSrc, { cors: isExternal });
        } catch {
          loadedPhoto = null;
        }
      }

      ctx.save();
      ctx.translate(970, 965);
      ctx.rotate(-0.055);
      const pw = 290;
      const ph = 354;
      const px = -pw / 2;
      const py = -ph / 2;

      ctx.shadowColor = 'rgba(20, 24, 20, 0.24)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetX = 4;
      ctx.shadowOffsetY = 10;
      ctx.fillStyle = '#FAF8F3';
      ctx.fillRect(px, py, pw, ph);
      ctx.shadowColor = 'transparent';

      ctx.strokeStyle = '#CFC7B6';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px, py, pw, ph);

      const wx = px + 18;
      const wy = py + 18;
      const ww = pw - 36;
      const wh = 250;

      ctx.fillStyle = '#EDE8DA';
      ctx.fillRect(wx, wy, ww, wh);

      if (loadedPhoto) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(wx, wy, ww, wh);
        ctx.clip();
        const iw = loadedPhoto.naturalWidth || loadedPhoto.width;
        const ih = loadedPhoto.naturalHeight || loadedPhoto.height;
        const coverScale = Math.max(ww / iw, wh / ih);
        const dw = iw * coverScale;
        const dh = ih * coverScale;
        ctx.drawImage(loadedPhoto, wx + (ww - dw) / 2, wy + (wh - dh) / 2, dw, dh);
        ctx.restore();
      } else {
        ctx.fillStyle = '#5E705D';
        ctx.font = 'italic 500 22px "Cormorant Garamond", Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText('Atelier Flora', wx + ww / 2, wy + wh / 2 - 4);
        ctx.fillStyle = '#6B7066';
        ctx.font = '400 13px "JetBrains Mono", monospace';
        ctx.fillText('PRESSED KEEPSAKE', wx + ww / 2, wy + wh / 2 + 22);
        ctx.textAlign = 'left';
      }

      ctx.strokeStyle = '#DDD6C5';
      ctx.lineWidth = 1;
      ctx.strokeRect(wx, wy, ww, wh);

      ctx.fillStyle = '#1F241F';
      ctx.font = 'italic 500 24px "Cormorant Garamond", Georgia, serif';
      ctx.fillText(captionText.slice(0, 26), wx, wy + wh + 38);

      ctx.fillStyle = '#6B7066';
      ctx.font = '400 14px "JetBrains Mono", monospace';
      ctx.fillText(dateStamp, wx, wy + wh + 62);

      drawCanvasWaxSeal(ctx, px + pw - 36, py + ph - 32, 24, state.polaroid?.waxSeal || 'crimson');
      ctx.restore();
    }

    // Bottom Archival Tray (Recipe + Wax-Sealed Note)
    ctx.fillStyle = isDarkMat ? 'rgba(20, 24, 21, 0.72)' : '#EFECE4';
    ctx.fillRect(68, 1252, width - 136, 224);
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1;
    ctx.strokeRect(68, 1252, width - 136, 224);

    ctx.fillStyle = mutedColor;
    ctx.font = '500 16px "JetBrains Mono", monospace';
    ctx.fillText(`BOTANICAL RECIPE  ·  ${total} STEMS`, 94, 1290);

    const recipeEntries = getGroupedRecipeEntries().slice(0, 5);
    ctx.fillStyle = inkColor;
    ctx.font = '400 22px "DM Sans", sans-serif';
    recipeEntries.forEach((entry, idx) => {
      ctx.fillText(`${entry.count}  ${entry.label}`, 94, 1330 + idx * 30);
    });

    const toLine = state.note.to.trim();
    const noteBody = state.note.body.trim();
    const fromLine = state.note.from.trim();
    const noteX = 560;
    const maxNoteWidth = 470;

    if (toLine || noteBody || fromLine) {
      ctx.fillStyle = inkColor;
      ctx.font = 'italic 500 26px "Cormorant Garamond", Georgia, serif';
      if (toLine) {
        ctx.fillText(`For ${toLine}`, noteX, 1296);
      }

      if (noteBody) {
        ctx.fillStyle = isDarkMat ? '#E5E1D6' : '#363B34';
        ctx.font = '400 21px "DM Sans", sans-serif';
        const words = noteBody.split(/\s+/);
        let line = '';
        let lineY = toLine ? 1332 : 1298;
        for (const word of words) {
          const test = line ? `${line} ${word}` : word;
          if (ctx.measureText(test).width > maxNoteWidth && line) {
            ctx.fillText(line, noteX, lineY);
            line = word;
            lineY += 28;
            if (lineY > 1420) break;
          } else {
            line = test;
          }
        }
        if (line && lineY <= 1420) ctx.fillText(line, noteX, lineY);
      }

      if (fromLine) {
        ctx.fillStyle = mutedColor;
        ctx.font = '400 18px "JetBrains Mono", monospace';
        ctx.fillText(`— ${fromLine}`, noteX, 1450);
      }
    }

    drawCanvasWaxSeal(ctx, width - 122, 1364, 34, state.polaroid?.waxSeal || 'crimson');

    const pngUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = pngUrl;
    a.download = `atelier-flora-${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    showStatus('Archival keepsake PNG downloaded');
  } catch (err) {
    console.error('[exportBouquetCardWithPolaroid] Export error:', err);
    showStatus('Could not export card PNG', true);
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}

function renderNotePreview() {
  renderBaseNoteFields();
  syncPolaroidAndSealUI();
}

function renderBaseNoteFields() {
  if (dom.noteTo.value !== state.note.to) dom.noteTo.value = state.note.to;
  if (dom.noteFrom.value !== state.note.from) dom.noteFrom.value = state.note.from;
  if (dom.noteBody.value !== state.note.body) dom.noteBody.value = state.note.body;
  dom.noteCharCount.textContent = `${state.note.body.length} / 140`;

  const total = state.stems.length;
  const toText = state.note.to.trim();
  const msgText = state.note.body.trim();
  const fromText = state.note.from.trim();
  const hasNote = Boolean(toText || msgText || fromText);

  dom.canvasGiftCard.hidden = !hasNote || total === 0;
  dom.previewTo.textContent = toText ? `For ${toText}` : '';
  dom.previewTo.hidden = !toText;
  dom.previewMessage.textContent = msgText || '';
  dom.previewMessage.hidden = !msgText;
  dom.previewFrom.textContent = fromText ? `— ${fromText}` : '';
  dom.previewFrom.hidden = !fromText;

  dom.keepsakeHeading.textContent = toText ? `A bouquet for ${toText}` : 'A hand-tied keepsake';
}

function renderKeepsakeMode() {
  const active = Boolean(state.keepsakeMode);
  document.body.classList.toggle('is-keepsake-mode', active);
  dom.keepsakeHeader.hidden = !active;
  dom.keepsakeActions.hidden = !active;
  if (active && state.selectedUid) {
    state.selectedUid = null;
    syncSelectionUI();
  }
}

function renderStageWraps() {
  if (state.stems.length === 0) {
    dom.wrapBackLayer.innerHTML = '';
    dom.wrapFrontLayer.innerHTML = '';
    dom.ribbonLayer.innerHTML = '';
    return;
  }

  dom.wrapBackLayer.innerHTML = renderWrapBackSVG(state.wrap);
  dom.wrapFrontLayer.innerHTML = renderWrapFrontSVG(state.wrap);
  dom.ribbonLayer.innerHTML = renderRibbonSVG(state.ribbon, state.wrap);
}

function computeShadowStyleVars(zIndex, totalStems) {
  const denom = Math.max(1, totalStems - 1);
  const rank = Math.max(0, zIndex - 10);
  const depthRatio = Math.max(0, Math.min(1, rank / denom));
  const y = (1.8 + depthRatio * 5.2).toFixed(1);
  const blur = (2.6 + depthRatio * 6.8).toFixed(1);
  const alpha = (0.09 + depthRatio * 0.14).toFixed(3);
  return `--shadow-y: ${y}px; --shadow-blur: ${blur}px; --shadow-alpha: ${alpha};`;
}

function formatStemTransform(stem) {
  const sx = stem.flipX ? -stem.scale : stem.scale;
  return `rotate(${stem.angle}deg) translateY(${stem.yOffset}px) scale(${sx}, ${stem.scale})`;
}

function renderStems() {
  const arranged = arrangeBouquet(state.stems, FLOWER_CATALOG);
  const isEmpty = arranged.length === 0;

  dom.emptyState.hidden = !isEmpty;

  dom.stemsLayer.innerHTML = arranged
    .map((stem) => {
      const selected = !state.keepsakeMode && stem.uid === state.selectedUid;
      const svg = getFlowerSVG(stem.type, {
        variant: stem.variant || undefined,
        shape: stem.shape || undefined,
        customLabel: stem.customLabel || '',
        idSuffix: stem.uid
      });
      const details = getStemDisplayDetails(stem);
      const label = `${details.name}, angle ${stem.angle} degrees`;

      return `
        <div
          class="stem-slot ${selected ? 'is-selected' : ''}"
          data-stem-uid="${stem.uid}"
          data-role="${stem.role}"
          tabindex="0"
          role="button"
          aria-pressed="${selected}"
          aria-label="${escapeHTML(label)}"
          style="z-index: ${stem.zIndex}; ${computeShadowStyleVars(stem.zIndex, arranged.length)} transform: ${formatStemTransform(stem)};"
        >
          ${svg}
        </div>
      `;
    })
    .join('');

  attachStemPointerHandlers();
}

function syncStemTransforms() {
  const arranged = arrangeBouquet(state.stems, FLOWER_CATALOG);
  const byUid = new Map(arranged.map((s) => [s.uid, s]));

  dom.stemsLayer.querySelectorAll('.stem-slot').forEach((el) => {
    const uid = el.dataset.stemUid;
    const item = byUid.get(uid);
    if (!item) return;
    el.style.zIndex = String(item.zIndex);
    const denom = Math.max(1, arranged.length - 1);
    const depthRatio = Math.max(0, Math.min(1, (item.zIndex - 10) / denom));
    el.style.setProperty('--shadow-y', `${(1.8 + depthRatio * 5.2).toFixed(1)}px`);
    el.style.setProperty('--shadow-blur', `${(2.6 + depthRatio * 6.8).toFixed(1)}px`);
    el.style.setProperty('--shadow-alpha', (0.09 + depthRatio * 0.14).toFixed(3));
    el.style.transform = formatStemTransform(item);
  });
}

function syncSelectionUI() {
  const hasSel = Boolean(!state.keepsakeMode && state.selectedUid && state.stems.some((s) => s.uid === state.selectedUid));
  if (!hasSel) state.selectedUid = null;

  dom.stemsLayer.querySelectorAll('.stem-slot').forEach((el) => {
    const match = el.dataset.stemUid === state.selectedUid;
    el.classList.toggle('is-selected', match);
    el.setAttribute('aria-pressed', String(match));
  });

  dom.arrangedStemsList.querySelectorAll('.arranged-stem-row').forEach((row) => {
    row.classList.toggle('is-selected', row.dataset.layerUid === state.selectedUid);
  });

  renderInspector();
}

function renderInspector() {
  const arranged = arrangeBouquet(state.stems, FLOWER_CATALOG);
  const current = arranged.find((s) => s.uid === state.selectedUid);

  if (!current || state.keepsakeMode) {
    dom.inspectorIdle.hidden = false;
    dom.inspectorActive.hidden = true;
    return;
  }

  dom.inspectorIdle.hidden = true;
  dom.inspectorActive.hidden = false;

  const details = getStemDisplayDetails(current);
  const total = arranged.length;
  const frontRank = total - current.layerOrder;
  dom.inspName.textContent = details.name;
  dom.inspLatin.textContent = details.latin;
  dom.inspCoords.textContent = `θ ${current.angle > 0 ? '+' : ''}${current.angle}° · Layer ${frontRank}/${total}`;

  dom.inspAngleSlider.value = String(Math.round(current.angle));
  dom.inspScaleSlider.value = String(current.scale);
  dom.btnFlipStem.classList.toggle('is-active', Boolean(current.flipX));
  dom.btnFlipStem.setAttribute('aria-pressed', String(Boolean(current.flipX)));

  dom.btnZBack.disabled = current.layerOrder <= 0;
  dom.btnZFront.disabled = current.layerOrder >= total - 1;

  // In-place Rose Style toggle
  if (current.type === 'rose') {
    dom.inspRoseShape.hidden = false;
    dom.inspRoseShape.querySelectorAll('[data-insp-shape]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.inspShape === (current.shape || 'classic'));
    });
  } else {
    dom.inspRoseShape.hidden = true;
  }

  // In-place Color Swatches for Rose / Tulip
  if (current.type === 'rose' || current.type === 'tulip') {
    dom.inspColorSwatches.hidden = false;
    const builtIn = current.type === 'rose' ? ROSE_PALETTES : TULIP_PALETTES;
    const customList = state.customColors[current.type] || [];

    const dots = [
      ...Object.entries(builtIn).map(([key, pal]) => ({
        val: key,
        hex: pal.swatch,
        label: pal.label,
        active: current.variant === key
      })),
      ...customList.map((c) => ({
        val: c.hex,
        hex: c.hex,
        label: c.label || c.hex,
        active: normalizeHex(current.variant) === c.hex
      }))
    ];

    dom.inspColorSwatches.innerHTML = dots
      .map(
        (d) => `
          <button
            type="button"
            class="insp-color-dot ${d.active ? 'is-active' : ''}"
            data-insp-color="${d.val}"
            style="background-color: ${d.hex};"
            title="${escapeHTML(d.label)}"
            aria-label="Set color to ${escapeHTML(d.label)}"
            aria-checked="${d.active}"
            role="radio"
          ></button>
        `
      )
      .join('');
  } else {
    dom.inspColorSwatches.hidden = true;
    dom.inspColorSwatches.innerHTML = '';
  }
}

function renderHeaderStatus() {
  const count = state.stems.length;
  dom.counterValue.textContent = String(count).padStart(2, '0');
  dom.stemCounter.classList.toggle('is-full', count >= MAX_STEMS);
  dom.btnClear.disabled = count === 0;
  dom.btnRebalance.disabled = count === 0;
  dom.btnExport.disabled = count === 0;
  dom.btnPrint.disabled = count === 0;
  dom.btnPreviewKeepsake.disabled = count === 0;
}

function renderAll() {
  renderHeaderStatus();
  renderSpecimenDrawer();
  renderBackgroundControls();
  renderWrapAndRibbonControls();
  renderArrangedStems();
  renderNotePreview();
  renderStageWraps();
  renderStems();
  renderInspector();
  renderKeepsakeMode();
}

// Direct Pointer Selection & Horizontal Drag-to-Fan on Canvas Stems
function attachStemPointerHandlers() {
  dom.stemsLayer.querySelectorAll('.stem-slot').forEach((el) => {
    el.addEventListener('pointerdown', (e) => {
      if (state.keepsakeMode || e.button !== 0) return;
      e.stopPropagation();

      const uid = el.dataset.stemUid;
      selectStem(uid);

      const stem = state.stems.find((s) => s.uid === uid);
      if (!stem) return;

      const startX = e.clientX;
      const startAngleOffset = Number(stem.angleOffset) || 0;
      const arrangedBefore = arrangeBouquet(state.stems, FLOWER_CATALOG).find((s) => s.uid === uid);
      const baseAngle = arrangedBefore ? arrangedBefore.baseAngle : 0;
      let dragging = false;

      const onPointerMove = (moveEvent) => {
        const dx = moveEvent.clientX - startX;
        if (!dragging && Math.abs(dx) > 4) {
          dragging = true;
          el.classList.add('is-dragging');
        }
        if (!dragging) return;

        const desiredTotal = Math.max(-42, Math.min(42, baseAngle + startAngleOffset + dx * 0.25));
        stem.angleOffset = Number((desiredTotal - baseAngle).toFixed(1));
        syncStemTransforms();
        renderInspector();
      };

      const onPointerUp = () => {
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerUp);
        el.classList.remove('is-dragging');
        if (dragging) {
          persistState();
          renderArrangedStems();
        }
      };

      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerUp);
    });

    el.addEventListener('keydown', (e) => {
      if (state.keepsakeMode) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        selectStem(el.dataset.stemUid);
      }
    });
  });
}

function extractSVGInnerContent(svgMarkup) {
  if (!svgMarkup) return '';
  const parser = new DOMParser();
  const doc = parser.parseFromString(svgMarkup.trim(), 'image/svg+xml');
  const root = doc.documentElement;
  const serializer = new XMLSerializer();
  let inner = '';
  for (const child of root.childNodes) {
    inner += serializer.serializeToString(child);
  }
  return inner;
}

/**
 * Build a standalone composite 440x540 <svg> string combining:
 * paper-tooth filter + back wrap collar & pocket + z-sorted stems (with flipX & scale) + front fold + ribbon.
 */
export function buildCompositeBouquetSVGString(width = 440, height = 540, targetState = state) {
  const arranged = arrangeBouquet(targetState.stems, FLOWER_CATALOG)
    .slice()
    .sort((a, b) => a.zIndex - b.zIndex);

  const backMarkup = targetState.stems.length
    ? extractSVGInnerContent(renderWrapBackSVG(targetState.wrap))
    : '';
  const frontMarkup = targetState.stems.length
    ? extractSVGInnerContent(renderWrapFrontSVG(targetState.wrap))
    : '';
  const ribbonMarkup = targetState.stems.length
    ? extractSVGInnerContent(renderRibbonSVG(targetState.ribbon, targetState.wrap))
    : '';

  const stemsMarkup = arranged
    .map((stem) => {
      const stemSVG = getFlowerSVG(stem.type, {
        variant: stem.variant || undefined,
        shape: stem.shape || undefined,
        customLabel: stem.customLabel || '',
        idSuffix: `exp-${stem.uid}`
      });
      const inner = extractSVGInnerContent(stemSVG);
      const sx = stem.flipX ? -stem.scale : stem.scale;
      return `<g transform="translate(220, 445) rotate(${stem.angle}) translate(0, ${stem.yOffset}) scale(${sx}, ${stem.scale}) translate(-120, -405)">${inner}</g>`;
    })
    .join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 440 540" width="${width}" height="${height}">
    <defs>
      <filter id="export-paper-tooth" x="-8%" y="-8%" width="116%" height="116%">
        <feTurbulence type="fractalNoise" baseFrequency="0.042" numOctaves="2" seed="7" result="toothNoise" />
        <feDisplacementMap in="SourceGraphic" in2="toothNoise" scale="1.35" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </defs>
    <g filter="url(#export-paper-tooth)">
      <g id="export-wrap-back">${backMarkup}</g>
      <g id="export-stems">${stemsMarkup}</g>
      <g id="export-wrap-front">${frontMarkup}</g>
    </g>
    <g id="export-ribbon">${ribbonMarkup}</g>
  </svg>`;
}

function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(/\s+/).filter(Boolean);
  let line = '';
  let currY = y;
  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, currY);
      line = words[i];
      currY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, currY);
  }
  return currY + lineHeight;
}

async function exportBouquetCard() {
  if (!state.stems.length) return;

  try {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }

    const bgTheme = resolveBackgroundTheme(state.bg, state.customBgs);
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 1520;
    const ctx = canvas.getContext('2d');

    // Fill selected stationery background
    ctx.fillStyle = bgTheme.color;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (bgTheme.isGingham) {
      ctx.fillStyle = 'rgba(164, 155, 137, 0.14)';
      for (let x = 0; x < canvas.width; x += 48) {
        ctx.fillRect(x, 0, 24, canvas.height);
      }
      for (let y = 0; y < canvas.height; y += 48) {
        ctx.fillRect(0, y, canvas.width, 24);
      }
    }

    const frameColor = bgTheme.isDark ? 'rgba(243, 239, 230, 0.28)' : '#D8D3C8';
    const titleInk = bgTheme.isDark ? '#F3EFE6' : '#1F241F';
    const subInk = bgTheme.isDark ? '#BCC4BA' : '#5C6158';

    ctx.strokeStyle = frameColor;
    ctx.lineWidth = 2;
    ctx.strokeRect(38, 38, canvas.width - 76, canvas.height - 76);

    ctx.fillStyle = titleInk;
    ctx.font = '600 44px "Cormorant Garamond", Georgia, serif';
    ctx.fillText('Atelier Flora', 76, 106);

    ctx.fillStyle = subInk;
    ctx.font = '400 17px "JetBrains Mono", monospace';
    ctx.fillText('BOTANICAL KEEPSAKE RECIPE  ·  HAND-TIED COMPOSITION', 76, 138);

    ctx.strokeStyle = frameColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(76, 162);
    ctx.lineTo(canvas.width - 76, 162);
    ctx.stroke();

    const svgString = buildCompositeBouquetSVGString(880, 1080);
    const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 160, 178, 880, 1080);
        URL.revokeObjectURL(url);
        resolve();
      };
      img.onerror = (err) => {
        URL.revokeObjectURL(url);
        reject(err);
      };
      img.src = url;
    });

    // Bottom Recipe & Gift Card Strip (always warm cotton stationery for high legibility)
    const footerTop = 1246;
    ctx.fillStyle = '#FAF8F3';
    ctx.fillRect(76, footerTop, canvas.width - 152, 200);
    ctx.strokeStyle = '#D8D3C8';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(76, footerTop, canvas.width - 152, 200);

    ctx.beginPath();
    ctx.moveTo(600, footerTop + 20);
    ctx.lineTo(600, footerTop + 180);
    ctx.stroke();

    ctx.fillStyle = '#5C6158';
    ctx.font = '500 15px "JetBrains Mono", monospace';
    ctx.fillText(
      `STEMS (${state.stems.length}) · ${WRAP_STYLES[state.wrap].shortLabel.toUpperCase()} · ${RIBBON_STYLES[state.ribbon].shortLabel.toUpperCase()}`,
      104,
      footerTop + 38
    );

    const entries = getGroupedRecipeEntries();
    let lineY = footerTop + 72;
    ctx.fillStyle = '#1F241F';
    ctx.font = '400 20px "DM Sans", sans-serif';
    for (const entry of entries) {
      ctx.fillText(`×${entry.count}  ${entry.name}`, 104, lineY);
      lineY += 26;
      if (lineY > footerTop + 184) break;
    }

    const toText = state.note.to.trim();
    const msgText = state.note.body.trim();
    const fromText = state.note.from.trim();

    ctx.fillStyle = '#B85D43';
    ctx.font = '500 16px "JetBrains Mono", monospace';
    ctx.fillText(toText ? `FOR ${toText.toUpperCase()}` : 'ATELIER NOTE', 628, footerTop + 38);

    ctx.fillStyle = '#1F241F';
    ctx.font = 'italic 27px "Cormorant Garamond", Georgia, serif';
    const nextY = wrapCanvasText(
      ctx,
      msgText || 'Hand-tied botanical arrangement composed at Atelier Flora.',
      628,
      footerTop + 78,
      468,
      32
    );

    if (fromText) {
      ctx.fillStyle = '#5C6158';
      ctx.font = '400 17px "JetBrains Mono", monospace';
      ctx.fillText(`— ${fromText}`, 628, Math.min(footerTop + 178, nextY + 10));
    }

    const link = document.createElement('a');
    link.download = 'atelier-flora-bouquet.png';
    link.href = canvas.toDataURL('image/png');
    link.click();

    showStatus('Exported atelier-flora-bouquet.png');
  } catch {
    showStatus('Could not export card image', true);
  }
}

function handlePrintRecipe() {
  if (!state.stems.length) return;
  dom.printBouquetClone.innerHTML = buildCompositeBouquetSVGString(380, 466);

  const entries = getGroupedRecipeEntries();
  const itemsHTML = entries
    .map(
      (entry) => `
        <li class="recipe-item">
          <span>
            <span class="recipe-item-name">${escapeHTML(entry.name)}</span>
            <em class="recipe-item-latin">${escapeHTML(entry.latin)}</em>
          </span>
          <span class="recipe-item-count">&times;${entry.count}</span>
        </li>
      `
    )
    .join('');

  const toText = escapeHTML(state.note.to.trim());
  const msgText = escapeHTML(state.note.body.trim());
  const fromText = escapeHTML(state.note.from.trim());
  const bgTheme = resolveBackgroundTheme(state.bg, state.customBgs);
  const photoSrc = getActivePolaroidPhotoSrc();
  const capText = escapeHTML((state.polaroid?.caption || '').trim());
  const dateText = escapeHTML(formatPolaroidDate(state.polaroid?.date));
  const sealLabel = escapeHTML(WAX_SEAL_STYLES[state.polaroid?.waxSeal || 'crimson']?.label || 'Crimson Wax');

  dom.printDetails.innerHTML = `
    <p><strong>Stationery:</strong> ${escapeHTML(bgTheme.label)} &nbsp;&middot;&nbsp; <strong>Wrapping:</strong> ${escapeHTML(WRAP_STYLES[state.wrap].label)} &nbsp;&middot;&nbsp; <strong>Ribbon:</strong> ${escapeHTML(RIBBON_STYLES[state.ribbon].label)} &nbsp;&middot;&nbsp; <strong>Seal:</strong> ${sealLabel}</p>
    <ul class="recipe-list">${itemsHTML}</ul>
    ${
      photoSrc || capText
        ? `<div style="margin-top: 14px; display: inline-flex; flex-direction: column; gap: 4px; padding: 8px; border: 1px solid #CFC7B6; background: #FAF8F3;">
            ${photoSrc ? `<img src="${escapeHTML(photoSrc)}" alt="Keepsake photo" style="width: 140px; height: 112px; object-fit: cover; display: block;" />` : ''}
            <span style="font-family: 'Cormorant Garamond', serif; font-style: italic; font-size: 0.98rem;">${capText || 'Herbarium Keepsake'} · ${dateText}</span>
          </div>`
        : ''
    }
    ${
      toText || msgText || fromText
        ? `<blockquote style="margin: 16px 0 0; padding-left: 12px; border-left: 2px solid #B85D43; font-family: 'Cormorant Garamond', serif; font-style: italic; font-size: 1.15rem;">
            ${toText ? `<div style="font-style: normal; font-size: 0.85rem; margin-bottom: 4px;">For ${toText}</div>` : ''}
            ${msgText ? `<div>${msgText}</div>` : ''}
            ${fromText ? `<div style="font-style: normal; font-size: 0.85rem; margin-top: 6px;">— ${fromText}</div>` : ''}
          </blockquote>`
        : ''
    }
  `;

  window.print();
}

async function copyShareLink() {
  const hasPhoto = Boolean(getActivePolaroidPhotoSrc());
  const mode = detectBackendMode();
  let shareURL = buildShareURL(state, { forSharing: true });
  let statusMsg = 'Recipient keepsake link copied to clipboard';
  let statusAlert = false;

  if (mode !== 'urlFallback') {
    const prevBtnText = dom.btnShare.textContent;
    dom.btnShare.disabled = true;
    dom.btnShare.textContent = 'Saving...';
    try {
      const saved = await saveBouquetToBackend({
        state,
        photoDataUrl: state.polaroid?.photoDataUrl || null,
        photoUrl: state.polaroid?.photoUrl || null
      });
      if (saved?.id) {
        if (!state.polaroid) {
          state.polaroid = {
            photoDataUrl: null,
            photoUrl: saved.photoUrl || null,
            caption: '',
            date: getTodayISODate(),
            waxSeal: 'crimson'
          };
        } else {
          state.polaroid.photoUrl = saved.photoUrl || null;
        }
        const shortUrl = new URL(window.location.href);
        shortUrl.search = '';
        shortUrl.searchParams.set('id', saved.id);
        shareURL = shortUrl.toString();
        statusMsg = `Keepsake saved (?id=${saved.id}) & link copied`;
      }
    } catch {
      if (hasPhoto) {
        statusMsg = 'Copied bouquet link (upload server unavailable for photo)';
        statusAlert = true;
      }
    } finally {
      dom.btnShare.disabled = false;
      dom.btnShare.textContent = prevBtnText;
    }
  } else if (hasPhoto) {
    statusMsg = 'Static preview: copied bouquet link (photos need upload server)';
    statusAlert = true;
  }

  try {
    await navigator.clipboard.writeText(shareURL);
    showStatus(statusMsg, statusAlert);
  } catch {
    showStatus('Share link ready (copy from prompt)', true);
    window.prompt('Copy shareable keepsake URL:', shareURL);
  }
}

function bindEvents() {
  // Specimen Drawer Custom Color Inputs & Popover
  dom.specimenList.addEventListener('input', (e) => {
    if (e.target.id === 'custom-color-picker') {
      state.customDraftHex = normalizeHex(e.target.value) || state.customDraftHex;
    } else if (e.target.id === 'custom-color-name') {
      state.customDraftLabel = e.target.value;
    }
  });

  dom.specimenList.addEventListener('keydown', (e) => {
    const popover = e.target.closest('.custom-color-popover');
    if (!popover) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      popover.querySelector('[data-save-custom]')?.click();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      popover.querySelector('[data-cancel-custom]')?.click();
    }
  });

  dom.specimenList.addEventListener('click', (e) => {
    if (e.target.closest('.custom-color-popover')) {
      e.stopPropagation();

      const saveBtn = e.target.closest('[data-save-custom]');
      if (saveBtn) {
        const kind = saveBtn.dataset.saveCustom;
        const hex = normalizeHex(state.customDraftHex);
        if (!hex) return;
        const label = state.customDraftLabel.trim().slice(0, 22);
        const list = state.customColors[kind];
        const existingIdx = list.findIndex((c) => c.hex === hex);
        if (existingIdx >= 0) {
          list[existingIdx] = { hex, label };
        } else {
          list.push({ hex, label });
        }
        saveCustomColors(state.customColors);
        if (kind === 'rose') {
          state.roseVariant = hex;
        } else {
          state.tulipVariant = hex;
        }
        state.customPickerFor = null;
        state.customDraftLabel = '';
        persistState();
        renderSpecimenDrawer();
        renderInspector();
        showStatus(`Saved custom ${kind} color ${label || hex}`);
        return;
      }

      if (e.target.closest('[data-cancel-custom]')) {
        state.customPickerFor = null;
        state.customDraftLabel = '';
        renderSpecimenDrawer();
      }
      return;
    }

    const deleteCustomBtn = e.target.closest('[data-delete-custom]');
    if (deleteCustomBtn) {
      e.stopPropagation();
      const [kind, idxStr] = deleteCustomBtn.dataset.deleteCustom.split(':');
      const idx = Number(idxStr);
      const list = state.customColors[kind];
      if (list && list[idx]) {
        const removed = list.splice(idx, 1)[0];
        saveCustomColors(state.customColors);
        if (kind === 'rose' && normalizeHex(state.roseVariant) === removed.hex) {
          state.roseVariant = 'crimson';
        }
        if (kind === 'tulip' && normalizeHex(state.tulipVariant) === removed.hex) {
          state.tulipVariant = 'coral';
        }
        persistState();
        renderSpecimenDrawer();
        renderInspector();
      }
      return;
    }

    const openCustomBtn = e.target.closest('[data-open-custom]');
    if (openCustomBtn) {
      e.stopPropagation();
      const kind = openCustomBtn.dataset.openCustom;
      if (state.customPickerFor === kind) {
        state.customPickerFor = null;
      } else {
        state.customPickerFor = kind;
        const current = kind === 'rose' ? state.roseVariant : state.tulipVariant;
        state.customDraftHex = resolveFlowerPalette(kind, current).swatch;
        state.customDraftLabel = '';
      }
      renderSpecimenDrawer();
      return;
    }

    const shapeBtn = e.target.closest('[data-rose-shape]');
    if (shapeBtn) {
      e.stopPropagation();
      state.roseShape = shapeBtn.dataset.roseShape === 'garden' ? 'garden' : 'classic';
      persistState();
      renderSpecimenDrawer();
      return;
    }

    const swatchBtn = e.target.closest('[data-palette-kind]');
    if (swatchBtn) {
      e.stopPropagation();
      const { paletteKind, paletteValue } = swatchBtn.dataset;
      if (paletteKind === 'rose') {
        state.roseVariant = paletteValue;
      } else if (paletteKind === 'tulip') {
        state.tulipVariant = paletteValue;
      }
      persistState();
      renderSpecimenDrawer();
      return;
    }

    const addBtn = e.target.closest('[data-add-flower]');
    if (addBtn) {
      addStem(addBtn.dataset.addFlower);
      return;
    }

    const card = e.target.closest('[data-flower-card]');
    if (card) {
      addStem(card.dataset.flowerCard);
    }
  });

  // Stationery Background / Mat Selector & Custom Mat Popover
  dom.bgOptions.addEventListener('click', (e) => {
    const delBtn = e.target.closest('[data-delete-bg]');
    if (delBtn) {
      e.stopPropagation();
      const idx = Number(delBtn.dataset.deleteBg);
      if (state.customBgs[idx]) {
        const removed = state.customBgs.splice(idx, 1)[0];
        saveCustomBackgrounds(state.customBgs);
        if (normalizeHex(state.bg) === removed.hex) {
          state.bg = 'cotton';
        }
        persistState();
        renderBackgroundControls();
      }
      return;
    }

    if (e.target.closest('#btn-open-bg-custom')) {
      state.bgPickerOpen = !state.bgPickerOpen;
      if (state.bgPickerOpen) {
        state.bgDraftHex = resolveBackgroundTheme(state.bg, state.customBgs).color;
        state.bgDraftLabel = '';
      }
      renderBackgroundControls();
      return;
    }

    const bgBtn = e.target.closest('[data-bg-id]');
    if (bgBtn) {
      state.bg = bgBtn.dataset.bgId;
      persistState();
      renderBackgroundControls();
    }
  });

  dom.bgCustomPopoverHost.addEventListener('input', (e) => {
    if (e.target.id === 'bg-custom-picker') {
      state.bgDraftHex = normalizeHex(e.target.value) || state.bgDraftHex;
    } else if (e.target.id === 'bg-custom-name') {
      state.bgDraftLabel = e.target.value;
    }
  });

  dom.bgCustomPopoverHost.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      document.getElementById('btn-save-bg-custom')?.click();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      document.getElementById('btn-cancel-bg-custom')?.click();
    }
  });

  dom.bgCustomPopoverHost.addEventListener('click', (e) => {
    if (e.target.closest('#btn-save-bg-custom')) {
      const hex = normalizeHex(state.bgDraftHex);
      if (!hex) return;
      const label = state.bgDraftLabel.trim().slice(0, 22);
      const existing = state.customBgs.findIndex((b) => b.hex === hex);
      if (existing >= 0) {
        state.customBgs[existing] = { hex, label };
      } else {
        state.customBgs.push({ hex, label });
      }
      saveCustomBackgrounds(state.customBgs);
      state.bg = hex;
      state.bgPickerOpen = false;
      state.bgDraftLabel = '';
      persistState();
      renderBackgroundControls();
      showStatus(`Saved custom mat ${label || hex}`);
    } else if (e.target.closest('#btn-cancel-bg-custom')) {
      state.bgPickerOpen = false;
      state.bgDraftLabel = '';
      renderBackgroundControls();
    }
  });

  // Wrap & Ribbon Radio Groups
  dom.wrapOptions.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-wrap-id]');
    if (!btn) return;
    const wrapId = btn.dataset.wrapId;
    if (WRAP_STYLES[wrapId]) {
      state.wrap = wrapId;
      persistState();
      renderAll();
    }
  });

  dom.ribbonOptions.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-ribbon-id]');
    if (!btn) return;
    const ribId = btn.dataset.ribbonId;
    if (RIBBON_STYLES[ribId]) {
      state.ribbon = ribId;
      persistState();
      renderAll();
    }
  });

  // Interactive Arranged Stems (Layers) List
  dom.arrangedStemsList.addEventListener('click', (e) => {
    const upBtn = e.target.closest('[data-layer-up]');
    if (upBtn) {
      e.stopPropagation();
      moveStemLayer(upBtn.dataset.layerUp, +1);
      return;
    }
    const downBtn = e.target.closest('[data-layer-down]');
    if (downBtn) {
      e.stopPropagation();
      moveStemLayer(downBtn.dataset.layerDown, -1);
      return;
    }
    const remBtn = e.target.closest('[data-layer-remove]');
    if (remBtn) {
      e.stopPropagation();
      removeStem(remBtn.dataset.layerRemove);
      return;
    }
    const row = e.target.closest('[data-layer-uid]');
    if (row) {
      selectStem(row.dataset.layerUid);
    }
  });

  // Gift Note & Polaroid Inputs
  const onNoteInput = () => {
    state.note.to = dom.noteTo.value;
    state.note.from = dom.noteFrom.value;
    state.note.body = dom.noteBody.value;
    persistState();
    renderNotePreview();
  };
  dom.noteTo.addEventListener('input', onNoteInput);
  dom.noteFrom.addEventListener('input', onNoteInput);
  dom.noteBody.addEventListener('input', onNoteInput);

  if (dom.photoUpload) {
    dom.photoUpload.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        showStatus('Please choose an image file (JPG, PNG, or WebP)', true);
        e.target.value = '';
        return;
      }
      try {
        showStatus('Optimizing Polaroid photo...');
        const compressed = await compressImageFile(file);
        state.polaroid.photoDataUrl = compressed;
        state.polaroid.photoUrl = null;
        if (!state.polaroid.date) {
          state.polaroid.date = getTodayISODate();
        }
        persistState();
        renderNotePreview();
        const approxKb = Math.max(1, Math.round((compressed.length * 3) / 4 / 1024));
        showStatus(`Polaroid photo attached (~${approxKb} KB)`);
      } catch {
        showStatus('Could not read that image file', true);
      } finally {
        e.target.value = '';
      }
    });

    const uploadBtn = document.querySelector('label[for="photo-upload"]');
    uploadBtn?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        dom.photoUpload.click();
      }
    });
  }

  if (dom.btnRemovePhoto) {
    dom.btnRemovePhoto.addEventListener('click', () => {
      state.polaroid.photoDataUrl = null;
      state.polaroid.photoUrl = null;
      persistState();
      renderNotePreview();
      showStatus('Polaroid photo removed');
    });
  }

  const onPolaroidMetaInput = () => {
    state.polaroid.caption = (dom.photoCaption?.value || '').slice(0, 44);
    state.polaroid.date = (dom.photoDate?.value || '').slice(0, 24) || getTodayISODate();
    persistState();
    renderNotePreview();
  };
  dom.photoCaption?.addEventListener('input', onPolaroidMetaInput);
  dom.photoDate?.addEventListener('input', onPolaroidMetaInput);
  dom.photoDate?.addEventListener('change', onPolaroidMetaInput);

  dom.sealOptions?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-seal-id]');
    if (!btn) return;
    const sealId = btn.dataset.sealId;
    if (WAX_SEAL_STYLES[sealId]) {
      state.polaroid.waxSeal = sealId;
      persistState();
      renderNotePreview();
    }
  });

  // Two-Stage Tucked Polaroid Card & 3D Flip Modal Handlers
  dom.canvasGiftCard?.addEventListener('click', (e) => {
    e.stopPropagation();
    openPolaroidModal();
  });

  dom.polaroidCard3d?.addEventListener('click', togglePolaroidFlip);
  dom.polaroidCard3d?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      togglePolaroidFlip();
    }
  });
  dom.btnPolaroidFlip?.addEventListener('click', togglePolaroidFlip);
  dom.btnPolaroidClose?.addEventListener('click', closePolaroidModal);
  dom.polaroidScrim?.addEventListener('click', closePolaroidModal);

  dom.stageViewport.addEventListener('pointerdown', (e) => {
    if (state.keepsakeMode) return;
    if (!e.target.closest('.stem-slot') && !e.target.closest('.canvas-gift-card')) {
      selectStem(null);
    }
  });

  // Bottom Inspector Controls (In-Place Flower Editing)
  dom.inspRoseShape.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-insp-shape]');
    if (!btn) return;
    const nextShape = btn.dataset.inspShape === 'garden' ? 'garden' : 'classic';
    updateSelectedStem((stem) => {
      if (stem.type === 'rose') stem.shape = nextShape;
    }, { reRenderSVG: true });
  });

  dom.inspColorSwatches.addEventListener('click', (e) => {
    const dot = e.target.closest('[data-insp-color]');
    if (!dot) return;
    const val = dot.dataset.inspColor;
    updateSelectedStem((stem) => {
      stem.variant = val;
      const hex = normalizeHex(val);
      stem.customLabel = hex ? findCustomColorLabel(state.customColors, stem.type, hex) : '';
    }, { reRenderSVG: true });
  });

  dom.btnRotLeft.addEventListener('click', () => {
    updateSelectedStem((stem) => {
      const arranged = arrangeBouquet(state.stems, FLOWER_CATALOG).find((s) => s.uid === stem.uid);
      const curr = arranged ? arranged.angle : 0;
      const target = Math.max(-42, curr - 4);
      stem.angleOffset = Number((stem.angleOffset + (target - curr)).toFixed(1));
    }, { skipFullRender: true });
  });

  dom.btnRotRight.addEventListener('click', () => {
    updateSelectedStem((stem) => {
      const arranged = arrangeBouquet(state.stems, FLOWER_CATALOG).find((s) => s.uid === stem.uid);
      const curr = arranged ? arranged.angle : 0;
      const target = Math.min(42, curr + 4);
      stem.angleOffset = Number((stem.angleOffset + (target - curr)).toFixed(1));
    }, { skipFullRender: true });
  });

  dom.inspAngleSlider.addEventListener('input', (e) => {
    const targetAngle = Number(e.target.value);
    updateSelectedStem((stem) => {
      const arranged = arrangeBouquet(state.stems, FLOWER_CATALOG).find((s) => s.uid === stem.uid);
      const baseAngle = arranged ? arranged.baseAngle : 0;
      stem.angleOffset = Number((targetAngle - baseAngle).toFixed(1));
    }, { skipFullRender: true });
  });

  dom.inspScaleSlider.addEventListener('input', (e) => {
    const nextScale = Number(e.target.value);
    updateSelectedStem((stem) => {
      stem.scale = Number(Math.max(0.84, Math.min(1.16, nextScale)).toFixed(2));
    }, { skipFullRender: true });
  });

  dom.btnFlipStem.addEventListener('click', () => {
    updateSelectedStem((stem) => {
      stem.flipX = !stem.flipX;
    }, { skipFullRender: true });
  });

  dom.btnZBack.addEventListener('click', () => {
    if (state.selectedUid) moveStemLayer(state.selectedUid, -1);
  });

  dom.btnZFront.addEventListener('click', () => {
    if (state.selectedUid) moveStemLayer(state.selectedUid, +1);
  });

  dom.btnRemoveStem.addEventListener('click', () => {
    if (state.selectedUid) removeStem(state.selectedUid);
  });

  dom.btnDeselect.addEventListener('click', () => selectStem(null));

  // Header & Keepsake Mode Actions
  dom.btnClear.addEventListener('click', clearBouquet);
  dom.btnSample.addEventListener('click', loadSampleStudy);
  dom.btnEmptySample.addEventListener('click', loadSampleStudy);
  dom.btnRebalance.addEventListener('click', rebalanceBouquet);
  dom.btnShare.addEventListener('click', copyShareLink);
  dom.btnExport.addEventListener('click', exportBouquetCardWithPolaroid);
  dom.btnPrint.addEventListener('click', handlePrintRecipe);

  dom.btnPreviewKeepsake.addEventListener('click', () => {
    if (!state.stems.length) return;
    state.keepsakeMode = true;
    state.selectedUid = null;
    renderAll();
  });

  dom.btnKeepsakeDownload.addEventListener('click', exportBouquetCardWithPolaroid);
  dom.btnKeepsakeCreate.addEventListener('click', () => {
    closePolaroidModal();
    state.keepsakeMode = false;
    persistState();
    renderAll();
  });

  window.addEventListener('keydown', (e) => {
    if (polaroidModalState.open) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closePolaroidModal();
      }
      return;
    }

    if (state.keepsakeMode) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (!state.selectedUid) return;

    if (e.key === 'Escape') {
      selectStem(null);
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      removeStem(state.selectedUid);
    } else if (e.key === '[' || e.key === 'ArrowLeft') {
      e.preventDefault();
      dom.btnRotLeft.click();
    } else if (e.key === ']' || e.key === 'ArrowRight') {
      e.preventDefault();
      dom.btnRotRight.click();
    }
  });
}

async function hydrateRemoteBouquet(id) {
  showStatus('Opening shared bouquet keepsake...');
  try {
    const loaded = await loadBouquetFromBackend(id);
    if (!loaded || !loaded.state) {
      showStatus('Shared bouquet not found', true);
      state.keepsakeMode = false;
      renderAll();
      return;
    }

    const remote = loaded.state;
    const validStems = Array.isArray(remote.stems)
      ? remote.stems
          .map((s, idx) => normalizeStemRecord(s, idx, state.customColors))
          .filter(Boolean)
          .slice(0, MAX_STEMS)
      : [];
    normalizeLayerOrders(validStems);

    const roseHex = normalizeHex(remote.roseVariant);
    const tulipHex = normalizeHex(remote.tulipVariant);
    const bgHex = normalizeHex(remote.bg);
    const rawSeal = remote.polaroid?.waxSeal;

    state.stems = validStems;
    state.bg = BG_STYLES[remote.bg] ? remote.bg : bgHex || 'cotton';
    state.wrap = WRAP_STYLES[remote.wrap] ? remote.wrap : 'kraft';
    state.ribbon = RIBBON_STYLES[remote.ribbon] ? remote.ribbon : 'ballet';
    state.roseVariant = roseHex || (ROSE_PALETTES[remote.roseVariant] ? remote.roseVariant : 'blush');
    state.roseShape = remote.roseShape === 'garden' ? 'garden' : 'classic';
    state.tulipVariant = tulipHex || (TULIP_PALETTES[remote.tulipVariant] ? remote.tulipVariant : 'coral');
    state.note = {
      to: String(remote.note?.to || '').slice(0, 32),
      body: String(remote.note?.body || '').slice(0, 140),
      from: String(remote.note?.from || '').slice(0, 32)
    };
    state.polaroid = {
      photoDataUrl: null,
      photoUrl: loaded.photoUrl || remote.polaroid?.photoUrl || null,
      caption: String(remote.polaroid?.caption || '').slice(0, 44),
      date: String(remote.polaroid?.date || getTodayISODate()).slice(0, 24),
      waxSeal: rawSeal && WAX_SEAL_STYLES[rawSeal] ? rawSeal : 'crimson'
    };
    state.selectedUid = null;
    state.nextUidCounter = Number(remote.nextUidCounter) || validStems.length + 1;
    state.nextSeed = Number(remote.nextSeed) || validStems.length + 1;
    state.keepsakeMode = new URLSearchParams(window.location.search).get('edit') !== '1';

    persistState({ preserveRemoteUrl: true });
    renderAll();
    showStatus('Keepsake ready · tap card to open & flip');
  } catch (err) {
    console.error('[hydrateRemoteBouquet] Load failed:', err);
    showStatus('Could not load shared bouquet', true);
  }
}

bindEvents();
renderAll();
if (activeRemoteId) {
  hydrateRemoteBouquet(activeRemoteId);
}
