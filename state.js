import { validatePhotoUrl } from './storage-backend.js';
import { FLOWER_CATALOG, ROSE_PALETTES, TULIP_PALETTES, normalizeHex } from './flowers-svg.js';
import {
  MAX_STEMS,
  ROLE_TIER_PRIORITY,
  BG_STYLES,
  WRAP_STYLES,
  RIBBON_STYLES,
  WAX_SEAL_STYLES
} from './arranger.js';
export const STORAGE_KEY = 'atelier_flora_state_v1';
const CUSTOM_COLORS_KEY = 'atelier_flora_custom_colors_v1';
const CUSTOM_BG_KEY = 'atelier_flora_custom_bg_v1';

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
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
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
    const [, year, month, day] = isoMatch.map(Number);
    const dt = new Date(0);
    dt.setHours(12, 0, 0, 0);
    dt.setFullYear(year, month - 1, day);
    if (dt.getFullYear() !== year || dt.getMonth() !== month - 1 || dt.getDate() !== day) return '';
    return dt.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  }
  return '';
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
  let variant = typeof raw.variant === 'string' ? raw.variant : null;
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

  if (typeof type !== 'string' || !Object.hasOwn(FLOWER_CATALOG, type)) return null;

  if (type === 'rose') {
    const hex = normalizeHex(variant);
    variant = hex || (Object.hasOwn(ROSE_PALETTES, variant) ? variant : 'crimson');
    shape = shape === 'garden' ? 'garden' : 'classic';
  } else if (type === 'tulip') {
    const hex = normalizeHex(variant);
    variant = hex || (Object.hasOwn(TULIP_PALETTES, variant) ? variant : 'coral');
    shape = null;
  } else {
    variant = null;
    shape = null;
  }

  const hex = normalizeHex(variant);
  const customLabel = hex
    ? limitText((typeof raw.customLabel === 'string' && raw.customLabel) || customNameMap[hex] || findCustomColorLabel(customColors, type, hex), 22)
    : '';

  const layerOrder =
    typeof raw.layerOrder === 'number' && Number.isFinite(raw.layerOrder)
      ? raw.layerOrder
      : getRoleTier(type) * 100 + idx;

  return {
    uid: `s${idx + 1}`,
    type,
    variant,
    shape,
    customLabel,
    seed: Number.isSafeInteger(raw.seed) && raw.seed > 0 && raw.seed < 1e12 ? raw.seed : idx + 1,
    angleOffset: Number.isFinite(raw.angleOffset) ? Math.max(-180, Math.min(180, raw.angleOffset)) : 0,
    flipX: Boolean(raw.flipX),
    scale:
      typeof raw.scale === 'number' && Number.isFinite(raw.scale)
        ? Number(Math.max(0.84, Math.min(1.16, raw.scale)).toFixed(2))
        : 1,
    layerOrder
  };
}

function loadStateFromStorage(customColors, customBgs) {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.stems)) return null;

    const validStems = parsed.stems
      .slice(0, MAX_STEMS)
      .map((s, idx) => normalizeStemRecord(s, idx, customColors))
      .filter(Boolean);

    normalizeLayerOrders(validStems);

    const roseHex = normalizeHex(parsed.roseVariant);
    const tulipHex = normalizeHex(parsed.tulipVariant);
    const bgHex = normalizeHex(parsed.bg);
    const rawSeal = parsed.polaroid?.waxSeal;

    return {
      stems: validStems,
      sampleStudyCursor: Number(parsed.sampleStudyCursor) || 0,
      bg: Object.hasOwn(BG_STYLES, parsed.bg) ? parsed.bg : bgHex || 'cotton',
      wrap: Object.hasOwn(WRAP_STYLES, parsed.wrap) ? parsed.wrap : 'kraft',
      ribbon: Object.hasOwn(RIBBON_STYLES, parsed.ribbon) ? parsed.ribbon : 'ballet',
      roseVariant: roseHex || (Object.hasOwn(ROSE_PALETTES, parsed.roseVariant) ? parsed.roseVariant : 'blush'),
      roseShape: parsed.roseShape === 'garden' ? 'garden' : 'classic',
      tulipVariant: tulipHex || (Object.hasOwn(TULIP_PALETTES, parsed.tulipVariant) ? parsed.tulipVariant : 'coral'),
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
        to: limitText(parsed.note?.to, 32),
        body: limitText(parsed.note?.body, 140),
        from: limitText(parsed.note?.from, 32)
      },
      polaroid: {
        photoDataUrl: typeof parsed.polaroid?.photoDataUrl === 'string' && /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(parsed.polaroid.photoDataUrl)
          ? parsed.polaroid.photoDataUrl
          : null,
        photoKey: typeof parsed.polaroid?.photoKey === 'string' ? parsed.polaroid.photoKey : null,
        photoUrl: validatePhotoUrl(parsed.polaroid?.photoUrl),
        caption: limitText(parsed.polaroid?.caption, 44),
        date: normalizeCalendarDate(parsed.polaroid?.date) || getTodayISODate(),
        waxSeal: rawSeal && Object.hasOwn(WAX_SEAL_STYLES, rawSeal) ? rawSeal : 'crimson'
      },
      selectedUid: null,
      nextUidCounter: Math.min(parsed.stems.length, MAX_STEMS) + 1,
      nextSeed: Math.max(0, ...validStems.map(stem => stem.seed)) + 1
    };
  } catch {
    return null;
  }
}

export { escapeHTML, loadCustomColors, saveCustomColors, loadCustomBackgrounds, saveCustomBackgrounds, findCustomColorLabel, getDefaultScaleForIndex, getTodayISODate, formatPolaroidDate, SAMPLE_STUDIES, createSampleStems, normalizeLayerOrders, getRoleTier, createInitialState, normalizeStemRecord, loadStateFromStorage };

export function normalizeRemoteBouquet(loaded, customColors, customBgs) {
  const remote = loaded.state;
  const result = createInitialState(customColors, customBgs);
  const records = Array.isArray(remote.stems) ? remote.stems.slice(0, MAX_STEMS) : [];
  result.stems = records.map((stem, index) => normalizeStemRecord(stem, index, customColors)).filter(Boolean);
  normalizeLayerOrders(result.stems);
  result.bg = Object.hasOwn(BG_STYLES, remote.bg) ? remote.bg : normalizeHex(remote.bg) || 'cotton';
  result.wrap = Object.hasOwn(WRAP_STYLES, remote.wrap) ? remote.wrap : 'kraft';
  result.ribbon = Object.hasOwn(RIBBON_STYLES, remote.ribbon) ? remote.ribbon : 'ballet';
  result.roseVariant = normalizeHex(remote.roseVariant) || (Object.hasOwn(ROSE_PALETTES, remote.roseVariant) ? remote.roseVariant : 'blush');
  result.roseShape = remote.roseShape === 'garden' ? 'garden' : 'classic';
  result.tulipVariant = normalizeHex(remote.tulipVariant) || (Object.hasOwn(TULIP_PALETTES, remote.tulipVariant) ? remote.tulipVariant : 'coral');
  result.note = { to: limitText(remote.note?.to, 32), body: limitText(remote.note?.body, 140), from: limitText(remote.note?.from, 32) };
  const photoUrl = validatePhotoUrl(loaded.photoUrl || remote.polaroid?.photoUrl);
  const seal = remote.polaroid?.waxSeal;
  result.polaroid = {
    photoDataUrl: null, photoUrl,
    photoRejected: !photoUrl && Boolean(loaded.photoRejected || loaded.photoUrl || remote.polaroid?.photoUrl),
    caption: limitText(remote.polaroid?.caption, 44),
    date: normalizeCalendarDate(remote.polaroid?.date) || getTodayISODate(),
    waxSeal: Object.hasOwn(WAX_SEAL_STYLES, seal) ? seal : 'crimson'
  };
  result.nextUidCounter = records.length + 1;
  result.nextSeed = Math.max(0, ...result.stems.map(stem => stem.seed)) + 1;
  return result;
}

export function normalizeCalendarDate(value) {
  const date = typeof value === 'string' ? value.trim() : '';
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && formatPolaroidDate(date) ? date : '';
}

const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
export function limitText(input, limit) {
  const value = typeof input === 'string' ? input : '';
  if (value.length <= limit) return value;
  let count = 0;
  for (const { index } of graphemes.segment(value)) {
    if (count++ === limit) return value.slice(0, index);
  }
  return value;
}
