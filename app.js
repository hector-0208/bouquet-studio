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
  resolveBackgroundTheme,
  arrangeBouquet,
  renderWrapBackSVG,
  renderWrapFrontSVG,
  renderRibbonSVG
} from './arranger.js';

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

function createSampleStems() {
  return [
    { uid: 's1', type: 'eucalyptus', variant: null, shape: null, customLabel: '', seed: 1, angleOffset: -5, flipX: false, scale: 1.03, layerOrder: 0 },
    { uid: 's2', type: 'eucalyptus', variant: null, shape: null, customLabel: '', seed: 2, angleOffset: 5, flipX: true, scale: 0.96, layerOrder: 1 },
    { uid: 's3', type: 'babysBreath', variant: null, shape: null, customLabel: '', seed: 3, angleOffset: -4, flipX: false, scale: 0.98, layerOrder: 2 },
    { uid: 's4', type: 'tulip', variant: 'coral', shape: null, customLabel: '', seed: 4, angleOffset: 3, flipX: false, scale: 1.0, layerOrder: 3 },
    { uid: 's5', type: 'rose', variant: 'white', shape: 'garden', customLabel: '', seed: 5, angleOffset: -2, flipX: false, scale: 1.0, layerOrder: 4 },
    { uid: 's6', type: 'rose', variant: 'blush', shape: 'classic', customLabel: '', seed: 6, angleOffset: 2, flipX: true, scale: 0.96, layerOrder: 5 }
  ];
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
  return {
    stems: createSampleStems(),
    bg: 'cotton',
    wrap: 'kraft',
    ribbon: 'ballet',
    roseVariant: 'blush',
    roseShape: 'classic',
    tulipVariant: 'coral',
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
      to: 'Hana',
      body: 'For quiet mornings — blush & alabaster roses, coral tulip, and silver eucalyptus.',
      from: 'Atelier Flora'
    },
    selectedUid: null,
    nextUidCounter: 7,
    nextSeed: 7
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

    return {
      stems: validStems,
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

  if (!forSharing && !currentState.keepsakeMode) {
    params.set('edit', '1');
  }

  url.search = params.toString();
  return url.toString();
}

// Application State Initialization
const initialCustomColors = loadCustomColors();
const initialCustomBgs = loadCustomBackgrounds();
let state =
  loadStateFromURL(initialCustomColors, initialCustomBgs) ||
  loadStateFromStorage(initialCustomColors, initialCustomBgs) ||
  createInitialState(initialCustomColors, initialCustomBgs);
let statusTimer = null;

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

function persistState() {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        stems: state.stems,
        bg: state.bg,
        wrap: state.wrap,
        ribbon: state.ribbon,
        roseVariant: state.roseVariant,
        roseShape: state.roseShape,
        tulipVariant: state.tulipVariant,
        note: state.note,
        nextUidCounter: state.nextUidCounter,
        nextSeed: state.nextSeed
      })
    );
  } catch {
    // Ignore storage quota restrictions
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
  state.stems = createSampleStems();
  state.selectedUid = null;
  state.nextUidCounter = 7;
  state.nextSeed = 7;
  persistState();
  renderAll();
  showStatus('Loaded 6-stem keepsake study');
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

function renderNotePreview() {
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

  dom.printDetails.innerHTML = `
    <p><strong>Stationery:</strong> ${escapeHTML(bgTheme.label)} &nbsp;&middot;&nbsp; <strong>Wrapping:</strong> ${escapeHTML(WRAP_STYLES[state.wrap].label)} &nbsp;&middot;&nbsp; <strong>Ribbon:</strong> ${escapeHTML(RIBBON_STYLES[state.ribbon].label)}</p>
    <ul class="recipe-list">${itemsHTML}</ul>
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
  const shareURL = buildShareURL(state, { forSharing: true });
  try {
    await navigator.clipboard.writeText(shareURL);
    showStatus('Recipient keepsake link copied to clipboard');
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

  // Gift Note Inputs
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

  dom.stageViewport.addEventListener('pointerdown', (e) => {
    if (state.keepsakeMode) return;
    if (!e.target.closest('.stem-slot')) {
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
  dom.btnExport.addEventListener('click', exportBouquetCard);
  dom.btnPrint.addEventListener('click', handlePrintRecipe);

  dom.btnPreviewKeepsake.addEventListener('click', () => {
    if (!state.stems.length) return;
    state.keepsakeMode = true;
    state.selectedUid = null;
    renderAll();
  });

  dom.btnKeepsakeDownload.addEventListener('click', exportBouquetCard);
  dom.btnKeepsakeCreate.addEventListener('click', () => {
    state.keepsakeMode = false;
    persistState();
    renderAll();
  });

  window.addEventListener('keydown', (e) => {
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

bindEvents();
renderAll();
