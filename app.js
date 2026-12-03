/**
 * app.js
 * State management, interactive DOM binding, custom color creator,
 * URL/localStorage persistence, and PNG/print keepsake export for Atelier Flora.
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
  WRAP_ORDER,
  WRAP_STYLES,
  RIBBON_ORDER,
  RIBBON_STYLES,
  arrangeBouquet,
  renderWrapBackSVG,
  renderWrapFrontSVG,
  renderRibbonSVG
} from './arranger.js';

const STORAGE_KEY = 'atelier_flora_state_v1';
const CUSTOM_COLORS_KEY = 'atelier_flora_custom_colors_v1';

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

function loadCustomColors() {
  try {
    const raw = window.localStorage.getItem(CUSTOM_COLORS_KEY);
    if (!raw) return { rose: [], tulip: [] };
    const parsed = JSON.parse(raw);
    const cleanList = (arr) =>
      Array.isArray(arr)
        ? arr
            .map((item) => {
              const hex = normalizeHex(item?.hex);
              if (!hex) return null;
              return {
                hex,
                label: String(item?.label || '').trim().slice(0, 22)
              };
            })
            .filter(Boolean)
        : [];
    return {
      rose: cleanList(parsed?.rose),
      tulip: cleanList(parsed?.tulip)
    };
  } catch {
    return { rose: [], tulip: [] };
  }
}

function saveCustomColors(customColors) {
  try {
    window.localStorage.setItem(CUSTOM_COLORS_KEY, JSON.stringify(customColors));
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

function decodeStemToken(rawCode, customNameMap = {}) {
  const code = String(rawCode || '').trim();
  if (!code) return null;

  if (LEGACY_SHORT_TO_SPEC[code.toLowerCase()]) {
    return { ...LEGACY_SHORT_TO_SPEC[code.toLowerCase()], customLabel: '' };
  }

  // Custom Rose hex: rxD46A7E (classic) or rxgD46A7E (garden)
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

  // Custom Tulip hex: tx9A7BC2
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

  // Built-in Rose: rc, rcg, rw, rwg, rb, rbg, etc.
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

  // Built-in Tulip: tc, tb, tp, tk, ti, tl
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

function createSampleStems() {
  return [
    { uid: 's1', type: 'eucalyptus', variant: null, shape: null, customLabel: '', seed: 1, angleOffset: -5, zOffset: 0 },
    { uid: 's2', type: 'eucalyptus', variant: null, shape: null, customLabel: '', seed: 2, angleOffset: 5, zOffset: 0 },
    { uid: 's3', type: 'tulip', variant: 'coral', shape: null, customLabel: '', seed: 3, angleOffset: 3, zOffset: 0 },
    { uid: 's4', type: 'rose', variant: 'white', shape: 'garden', customLabel: '', seed: 4, angleOffset: -2, zOffset: 0 },
    { uid: 's5', type: 'rose', variant: 'blush', shape: 'classic', customLabel: '', seed: 5, angleOffset: 2, zOffset: 0 },
    { uid: 's6', type: 'babysBreath', variant: null, shape: null, customLabel: '', seed: 6, angleOffset: -4, zOffset: 0 }
  ];
}

function createInitialState(customColors) {
  return {
    stems: createSampleStems(),
    wrap: 'kraft',
    ribbon: 'ballet',
    roseVariant: 'blush',
    roseShape: 'classic',
    tulipVariant: 'coral',
    customColors,
    customPickerFor: null,
    customDraftHex: '#D88B9A',
    customDraftLabel: '',
    note: {
      to: 'Clara',
      body: 'Gathered at first light — blush & alabaster roses, coral tulip, and silver eucalyptus.',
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

  return {
    uid: String(raw.uid || `s${idx + 1}`),
    type,
    variant,
    shape,
    customLabel,
    seed: Number(raw.seed) || idx + 1,
    angleOffset: Number(raw.angleOffset) || 0,
    zOffset: Number(raw.zOffset) || 0
  };
}

function loadStateFromURL(customColors) {
  const params = new URLSearchParams(window.location.search);
  if (!params.has('b') && !params.has('w') && !params.has('rb') && !params.has('note')) {
    return null;
  }

  // Parse optional custom color names (?cn=D46A7E:Mauve|9A7BC2:Lilac)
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

  const base = createInitialState(customColors);
  base.stems = [];
  base.note = { to: '', body: '', from: '' };
  let counter = 1;

  const rawB = params.get('b');
  if (rawB && rawB !== 'none' && rawB !== 'empty') {
    if (rawB.includes('-')) {
      // Shorthand count syntax, e.g. ?b=r3-wr2-t4
      const groups = rawB.split('-').filter(Boolean);
      for (const grp of groups) {
        const match = grp.match(/^([a-z]+)(\d*)$/i);
        if (!match) continue;
        const spec = decodeStemToken(match[1], customNameMap);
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
            zOffset: 0
          });
          counter++;
        }
      }
    } else {
      const tokens = rawB.split('.').filter(Boolean);
      for (const tok of tokens) {
        if (base.stems.length >= MAX_STEMS) break;
        const [code, angStr, zStr] = tok.split('~');
        const spec = decodeStemToken(code, customNameMap);
        if (!spec) continue;
        base.stems.push({
          uid: `s${counter}`,
          type: spec.type,
          variant: spec.variant,
          shape: spec.shape,
          customLabel: spec.customLabel || '',
          seed: counter,
          angleOffset: Number(angStr) || 0,
          zOffset: Number(zStr) || 0
        });
        counter++;
      }
    }
  }

  const wrapParam = params.get('w');
  if (wrapParam && WRAP_STYLES[wrapParam]) {
    base.wrap = wrapParam;
  }

  const ribbonParam = params.get('rb');
  if (ribbonParam && RIBBON_STYLES[ribbonParam]) {
    base.ribbon = ribbonParam;
  }

  base.note.to = (params.get('to') || '').slice(0, 32);
  base.note.body = (params.get('note') || '').slice(0, 140);
  base.note.from = (params.get('from') || '').slice(0, 32);
  base.nextUidCounter = counter;
  base.nextSeed = counter;
  return base;
}

function loadStateFromStorage(customColors) {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.stems)) return null;

    const validStems = parsed.stems
      .map((s, idx) => normalizeStemRecord(s, idx, customColors))
      .filter(Boolean)
      .slice(0, MAX_STEMS);

    const roseHex = normalizeHex(parsed.roseVariant);
    const tulipHex = normalizeHex(parsed.tulipVariant);

    return {
      stems: validStems,
      wrap: WRAP_STYLES[parsed.wrap] ? parsed.wrap : 'kraft',
      ribbon: RIBBON_STYLES[parsed.ribbon] ? parsed.ribbon : 'ballet',
      roseVariant: roseHex || (ROSE_PALETTES[parsed.roseVariant] ? parsed.roseVariant : 'blush'),
      roseShape: parsed.roseShape === 'garden' ? 'garden' : 'classic',
      tulipVariant: tulipHex || (TULIP_PALETTES[parsed.tulipVariant] ? parsed.tulipVariant : 'coral'),
      customColors,
      customPickerFor: null,
      customDraftHex: '#D88B9A',
      customDraftLabel: '',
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

function buildShareURL(currentState) {
  const url = new URL(window.location.href);
  const params = new URLSearchParams();
  const customLabelPairs = new Map();

  if (currentState.stems.length === 0) {
    params.set('b', 'none');
  } else {
    const encodedStems = currentState.stems.map((stem) => {
      const code = getSpecCode(stem);
      const hex = normalizeHex(stem.variant);
      if (hex && stem.customLabel) {
        customLabelPairs.set(hex.slice(1), stem.customLabel);
      }
      const ang = Math.round(stem.angleOffset || 0);
      const z = Math.round(stem.zOffset || 0);
      if (ang !== 0 || z !== 0) {
        return `${code}~${ang}~${z}`;
      }
      return code;
    });
    params.set('b', encodedStems.join('.'));
  }

  if (customLabelPairs.size > 0) {
    const cnStr = Array.from(customLabelPairs.entries())
      .map(([hexBody, lbl]) => `${hexBody}:${lbl}`)
      .join('|');
    params.set('cn', cnStr);
  }

  if (currentState.wrap !== 'kraft') params.set('w', currentState.wrap);
  if (currentState.ribbon !== 'ballet') params.set('rb', currentState.ribbon);
  if (currentState.note.to.trim()) params.set('to', currentState.note.to.trim());
  if (currentState.note.body.trim()) params.set('note', currentState.note.body.trim());
  if (currentState.note.from.trim()) params.set('from', currentState.note.from.trim());

  url.search = params.toString();
  return url.toString();
}

// Application State Initialization
const initialCustomColors = loadCustomColors();
let state =
  loadStateFromURL(initialCustomColors) ||
  loadStateFromStorage(initialCustomColors) ||
  createInitialState(initialCustomColors);
let statusTimer = null;

// DOM References
const dom = {
  specimenList: document.getElementById('specimen-list'),
  wrapOptions: document.getElementById('wrap-options'),
  ribbonOptions: document.getElementById('ribbon-options'),
  wrapActiveLabel: document.getElementById('wrap-active-label'),
  noteTo: document.getElementById('note-to'),
  noteFrom: document.getElementById('note-from'),
  noteBody: document.getElementById('note-body'),
  noteCharCount: document.getElementById('note-char-count'),
  recipeMeta: document.getElementById('recipe-meta'),
  recipeList: document.getElementById('recipe-list'),
  stemCounter: document.getElementById('stem-counter'),
  counterValue: document.getElementById('counter-value'),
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
  inspectorIdle: document.getElementById('inspector-idle'),
  inspectorActive: document.getElementById('inspector-active'),
  statusMessage: document.getElementById('status-message'),
  inspName: document.getElementById('insp-name'),
  inspLatin: document.getElementById('insp-latin'),
  inspCoords: document.getElementById('insp-coords'),
  inspAngleSlider: document.getElementById('insp-angle-slider'),
  btnRotLeft: document.getElementById('btn-rot-left'),
  btnRotRight: document.getElementById('btn-rot-right'),
  btnZBack: document.getElementById('btn-z-back'),
  btnZFront: document.getElementById('btn-z-front'),
  btnRemoveStem: document.getElementById('btn-remove-stem'),
  btnDeselect: document.getElementById('btn-deselect'),
  btnClear: document.getElementById('btn-clear'),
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
    const shareURL = buildShareURL(state);
    window.history.replaceState(null, '', shareURL);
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

function getStemDisplayDetails(stem) {
  const spec = FLOWER_CATALOG[stem.type];
  if (stem.type === 'rose') {
    const pal = resolveFlowerPalette('rose', stem.variant, stem.customLabel);
    const shapeTitle = stem.shape === 'garden' ? 'Garden Rose' : 'Rose';
    const latin = stem.shape === 'garden' ? 'Rosa alba' : 'Rosa gallica';
    return {
      name: `${pal.label} ${shapeTitle}`,
      latin
    };
  }
  if (stem.type === 'tulip') {
    const pal = resolveFlowerPalette('tulip', stem.variant, stem.customLabel);
    return {
      name: `${spec.name} (${pal.label})`,
      latin: spec.latin
    };
  }
  return {
    name: spec.name,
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

  state.stems.push({
    uid,
    type,
    variant,
    shape,
    customLabel,
    seed,
    angleOffset: 0,
    zOffset: 0
  });
  state.selectedUid = uid;
  persistState();
  renderAll();
}

function removeStem(uid) {
  const idx = state.stems.findIndex((s) => s.uid === uid);
  if (idx === -1) return;
  state.stems.splice(idx, 1);
  if (state.selectedUid === uid) {
    state.selectedUid = null;
  }
  persistState();
  renderAll();
}

function selectStem(uid) {
  if (state.selectedUid === uid) return;
  state.selectedUid = uid;
  syncSelectionUI();
}

function updateSelectedStem(updater, { skipFullRender = false } = {}) {
  const stem = state.stems.find((s) => s.uid === state.selectedUid);
  if (!stem) return;
  updater(stem);
  persistState();
  if (skipFullRender) {
    syncStemTransforms();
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
    stem.zOffset = 0;
  });
  persistState();
  renderAll();
  showStatus('Fan angles and depth layers re-balanced');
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

function renderNoteAndRecipe() {
  if (dom.noteTo.value !== state.note.to) dom.noteTo.value = state.note.to;
  if (dom.noteFrom.value !== state.note.from) dom.noteFrom.value = state.note.from;
  if (dom.noteBody.value !== state.note.body) dom.noteBody.value = state.note.body;
  dom.noteCharCount.textContent = `${state.note.body.length} / 140`;

  const total = state.stems.length;
  dom.recipeMeta.textContent = `${total} ${total === 1 ? 'stem' : 'stems'} · ${WRAP_STYLES[state.wrap].shortLabel}`;

  const entries = getGroupedRecipeEntries();
  if (entries.length === 0) {
    dom.recipeList.innerHTML = `<li class="recipe-item"><span class="recipe-item-name" style="color: var(--ink-muted);">No stems placed yet</span></li>`;
  } else {
    dom.recipeList.innerHTML = entries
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
  }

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

function computeShadowStyleVars(zIndex) {
  const depthRatio = Math.max(0, Math.min(1, zIndex / 55));
  const y = (1.5 + depthRatio * 5.2).toFixed(1);
  const blur = (2.5 + depthRatio * 7.2).toFixed(1);
  const alpha = (0.07 + depthRatio * 0.13).toFixed(3);
  return `--shadow-y: ${y}px; --shadow-blur: ${blur}px; --shadow-alpha: ${alpha};`;
}

function renderStems() {
  const arranged = arrangeBouquet(state.stems, FLOWER_CATALOG);
  const isEmpty = arranged.length === 0;

  dom.emptyState.hidden = !isEmpty;
  dom.stemsLayer.classList.toggle('has-selection', Boolean(state.selectedUid));

  dom.stemsLayer.innerHTML = arranged
    .map((stem) => {
      const selected = stem.uid === state.selectedUid;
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
          style="z-index: ${stem.zIndex}; ${computeShadowStyleVars(stem.zIndex)} transform: rotate(${stem.angle}deg) translateY(${stem.yOffset}px) scale(${stem.scale});"
        >
          ${svg}
          <span class="stem-selection-pin" aria-hidden="true"></span>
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
    const depthRatio = Math.max(0, Math.min(1, item.zIndex / 55));
    el.style.setProperty('--shadow-y', `${(1.5 + depthRatio * 5.2).toFixed(1)}px`);
    el.style.setProperty('--shadow-blur', `${(2.5 + depthRatio * 7.2).toFixed(1)}px`);
    el.style.setProperty('--shadow-alpha', (0.07 + depthRatio * 0.13).toFixed(3));
    el.style.transform = `rotate(${item.angle}deg) translateY(${item.yOffset}px) scale(${item.scale})`;
  });
}

function syncSelectionUI() {
  const hasSel = Boolean(state.selectedUid && state.stems.some((s) => s.uid === state.selectedUid));
  if (!hasSel) state.selectedUid = null;

  dom.stemsLayer.classList.toggle('has-selection', hasSel);
  dom.stemsLayer.querySelectorAll('.stem-slot').forEach((el) => {
    const match = el.dataset.stemUid === state.selectedUid;
    el.classList.toggle('is-selected', match);
    el.setAttribute('aria-pressed', String(match));
  });

  renderInspector();
}

function renderInspector() {
  const arranged = arrangeBouquet(state.stems, FLOWER_CATALOG);
  const current = arranged.find((s) => s.uid === state.selectedUid);

  if (!current) {
    dom.inspectorIdle.hidden = false;
    dom.inspectorActive.hidden = true;
    return;
  }

  dom.inspectorIdle.hidden = true;
  dom.inspectorActive.hidden = false;

  const details = getStemDisplayDetails(current);
  dom.inspName.textContent = details.name;
  dom.inspLatin.textContent = details.latin;
  dom.inspCoords.textContent = `θ ${current.angle > 0 ? '+' : ''}${current.angle}° · Z ${current.zIndex}`;
  dom.inspAngleSlider.value = String(Math.round(current.angle));
}

function renderHeaderStatus() {
  const count = state.stems.length;
  dom.counterValue.textContent = String(count).padStart(2, '0');
  dom.stemCounter.classList.toggle('is-full', count >= MAX_STEMS);
  dom.btnClear.disabled = count === 0;
  dom.btnRebalance.disabled = count === 0;
  dom.btnExport.disabled = count === 0;
  dom.btnPrint.disabled = count === 0;
}

function renderAll() {
  renderHeaderStatus();
  renderSpecimenDrawer();
  renderWrapAndRibbonControls();
  renderNoteAndRecipe();
  renderStageWraps();
  renderStems();
  renderInspector();
}

// Direct Pointer Selection & Horizontal Drag-to-Fan on Canvas Stems
function attachStemPointerHandlers() {
  dom.stemsLayer.querySelectorAll('.stem-slot').forEach((el) => {
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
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
        }
      };

      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerUp);
    });

    el.addEventListener('keydown', (e) => {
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
 * paper-tooth filter + back wrap collar & pocket + z-sorted stems + front fold + hand-tied ribbon.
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
      return `<g transform="translate(220, 445) rotate(${stem.angle}) translate(0, ${stem.yOffset}) scale(${stem.scale}) translate(-120, -405)">${inner}</g>`;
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

    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 1520;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#F6F3EC';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#D8D3C8';
    ctx.lineWidth = 2;
    ctx.strokeRect(38, 38, canvas.width - 76, canvas.height - 76);

    ctx.fillStyle = '#1F241F';
    ctx.font = '600 44px "Cormorant Garamond", Georgia, serif';
    ctx.fillText('Atelier Flora', 76, 106);

    ctx.fillStyle = '#5C6158';
    ctx.font = '400 17px "JetBrains Mono", monospace';
    ctx.fillText('BOTANICAL KEEPSAKE RECIPE  ·  HAND-TIED COMPOSITION', 76, 138);

    ctx.strokeStyle = '#D8D3C8';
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

    const footerTop = 1246;
    ctx.fillStyle = '#EFECE4';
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

  const itemsHTML = dom.recipeList.innerHTML;
  const toText = escapeHTML(state.note.to.trim());
  const msgText = escapeHTML(state.note.body.trim());
  const fromText = escapeHTML(state.note.from.trim());

  dom.printDetails.innerHTML = `
    <p><strong>Wrapping:</strong> ${escapeHTML(WRAP_STYLES[state.wrap].label)} &nbsp;&middot;&nbsp; <strong>Ribbon:</strong> ${escapeHTML(RIBBON_STYLES[state.ribbon].label)}</p>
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
  const shareURL = buildShareURL(state);
  try {
    await navigator.clipboard.writeText(shareURL);
    showStatus('Shareable bouquet link copied to clipboard');
  } catch {
    showStatus('URL updated in address bar for sharing');
  }
}

function bindEvents() {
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
    // Keep clicks inside inline custom color popover from adding stems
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

  const onNoteInput = () => {
    state.note.to = dom.noteTo.value;
    state.note.from = dom.noteFrom.value;
    state.note.body = dom.noteBody.value;
    persistState();
    renderNoteAndRecipe();
  };
  dom.noteTo.addEventListener('input', onNoteInput);
  dom.noteFrom.addEventListener('input', onNoteInput);
  dom.noteBody.addEventListener('input', onNoteInput);

  dom.stageViewport.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('.stem-slot')) {
      selectStem(null);
    }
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

  dom.btnZBack.addEventListener('click', () => {
    updateSelectedStem((stem) => {
      stem.zOffset = Math.max(-35, (stem.zOffset || 0) - 3);
    }, { skipFullRender: true });
  });

  dom.btnZFront.addEventListener('click', () => {
    updateSelectedStem((stem) => {
      stem.zOffset = Math.min(35, (stem.zOffset || 0) + 3);
    }, { skipFullRender: true });
  });

  dom.btnRemoveStem.addEventListener('click', () => {
    if (state.selectedUid) removeStem(state.selectedUid);
  });

  dom.btnDeselect.addEventListener('click', () => selectStem(null));

  dom.btnClear.addEventListener('click', clearBouquet);
  dom.btnSample.addEventListener('click', loadSampleStudy);
  dom.btnEmptySample.addEventListener('click', loadSampleStudy);
  dom.btnRebalance.addEventListener('click', rebalanceBouquet);
  dom.btnShare.addEventListener('click', copyShareLink);
  dom.btnExport.addEventListener('click', exportBouquetCard);
  dom.btnPrint.addEventListener('click', handlePrintRecipe);

  window.addEventListener('keydown', (e) => {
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
