/**
 * app.js
 * State management, interactive DOM binding, URL/localStorage persistence,
 * and PNG/print botanical recipe card export for Atelier Flora.
 */

import {
  FLOWER_CATALOG,
  FLOWER_ORDER,
  TULIP_PALETTES,
  getFlowerSVG
} from './flowers-svg.js';
import {
  MAX_STEMS,
  WRAP_STYLES,
  RIBBON_STYLES,
  arrangeBouquet,
  renderWrapBackSVG,
  renderWrapFrontSVG,
  renderRibbonSVG
} from './arranger.js';

const STORAGE_KEY = 'atelier_flora_state_v1';

const SHORT_TO_SPEC = {
  r: { type: 'redRose', variant: null },
  wr: { type: 'whiteRose', variant: null },
  t: { type: 'tulip', variant: 'coral' },
  tc: { type: 'tulip', variant: 'coral' },
  tb: { type: 'tulip', variant: 'butter' },
  tp: { type: 'tulip', variant: 'plum' },
  bb: { type: 'babysBreath', variant: null },
  eu: { type: 'eucalyptus', variant: null }
};

function getSpecCode(stem) {
  if (stem.type === 'tulip') {
    if (stem.variant === 'butter') return 'tb';
    if (stem.variant === 'plum') return 'tp';
    return 'tc';
  }
  return FLOWER_CATALOG[stem.type]?.shortCode || 'r';
}

function createSampleStems() {
  return [
    { uid: 's1', type: 'eucalyptus', variant: null, seed: 1, angleOffset: -5, zOffset: 0 },
    { uid: 's2', type: 'eucalyptus', variant: null, seed: 2, angleOffset: 5, zOffset: 0 },
    { uid: 's3', type: 'tulip', variant: 'coral', seed: 3, angleOffset: 3, zOffset: 0 },
    { uid: 's4', type: 'whiteRose', variant: null, seed: 4, angleOffset: -2, zOffset: 0 },
    { uid: 's5', type: 'redRose', variant: null, seed: 5, angleOffset: 2, zOffset: 0 },
    { uid: 's6', type: 'babysBreath', variant: null, seed: 6, angleOffset: -4, zOffset: 0 }
  ];
}

function createInitialState() {
  return {
    stems: createSampleStems(),
    wrap: 'kraft',
    ribbon: 'burgundy',
    tulipVariant: 'coral',
    note: {
      to: 'Clara',
      body: 'Gathered at first light — crimson rose, alabaster bloom, and silver eucalyptus.',
      from: 'Atelier Flora'
    },
    selectedUid: null,
    nextUidCounter: 7,
    nextSeed: 7
  };
}

/**
 * Parse compact query string (?b=...&w=...&rb=...&to=...&note=...&from=...)
 * Supports both lossless tokens (eu.tc.wr~-2~1) and shorthand counts (r3-wr2-t4).
 */
function loadStateFromURL() {
  const params = new URLSearchParams(window.location.search);
  if (!params.has('b') && !params.has('w') && !params.has('rb') && !params.has('note')) {
    return null;
  }

  const base = createInitialState();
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
        const spec = SHORT_TO_SPEC[match[1].toLowerCase()];
        if (!spec) continue;
        const qty = Math.min(MAX_STEMS, Math.max(1, Number(match[2] || 1)));
        for (let i = 0; i < qty && base.stems.length < MAX_STEMS; i++) {
          base.stems.push({
            uid: `s${counter}`,
            type: spec.type,
            variant: spec.variant,
            seed: counter,
            angleOffset: 0,
            zOffset: 0
          });
          counter++;
        }
      }
    } else {
      // Ordered stem token list separated by '.'
      const tokens = rawB.split('.').filter(Boolean);
      for (const tok of tokens) {
        if (base.stems.length >= MAX_STEMS) break;
        const [code, angStr, zStr] = tok.split('~');
        const spec = SHORT_TO_SPEC[code];
        if (!spec) continue;
        base.stems.push({
          uid: `s${counter}`,
          type: spec.type,
          variant: spec.variant,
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

function loadStateFromStorage() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.stems)) return null;

    const validStems = parsed.stems
      .filter((s) => s && FLOWER_CATALOG[s.type])
      .slice(0, MAX_STEMS)
      .map((s, idx) => ({
        uid: String(s.uid || `s${idx + 1}`),
        type: s.type,
        variant: s.type === 'tulip' && TULIP_PALETTES[s.variant] ? s.variant : s.type === 'tulip' ? 'coral' : null,
        seed: Number(s.seed) || idx + 1,
        angleOffset: Number(s.angleOffset) || 0,
        zOffset: Number(s.zOffset) || 0
      }));

    return {
      stems: validStems,
      wrap: WRAP_STYLES[parsed.wrap] ? parsed.wrap : 'kraft',
      ribbon: RIBBON_STYLES[parsed.ribbon] ? parsed.ribbon : 'burgundy',
      tulipVariant: TULIP_PALETTES[parsed.tulipVariant] ? parsed.tulipVariant : 'coral',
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

function buildShareURL(state) {
  const url = new URL(window.location.href);
  const params = new URLSearchParams();

  if (state.stems.length === 0) {
    params.set('b', 'none');
  } else {
    const encodedStems = state.stems.map((stem) => {
      const code = getSpecCode(stem);
      const ang = Math.round(stem.angleOffset || 0);
      const z = Math.round(stem.zOffset || 0);
      if (ang !== 0 || z !== 0) {
        return `${code}~${ang}~${z}`;
      }
      return code;
    });
    params.set('b', encodedStems.join('.'));
  }

  if (state.wrap !== 'kraft') params.set('w', state.wrap);
  if (state.ribbon !== 'burgundy') params.set('rb', state.ribbon);
  if (state.note.to.trim()) params.set('to', state.note.to.trim());
  if (state.note.body.trim()) params.set('note', state.note.body.trim());
  if (state.note.from.trim()) params.set('from', state.note.from.trim());

  url.search = params.toString();
  return url.toString();
}

// Application State
let state = loadStateFromURL() || loadStateFromStorage() || createInitialState();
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
        tulipVariant: state.tulipVariant,
        note: state.note,
        nextUidCounter: state.nextUidCounter,
        nextSeed: state.nextSeed
      })
    );
  } catch {
    // Ignore storage quota errors cleanly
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

function addStem(type) {
  if (state.stems.length >= MAX_STEMS) {
    showStatus('Maximum 15 stems reached on bench', true);
    return;
  }
  const spec = FLOWER_CATALOG[type];
  if (!spec) return;

  const uid = `s${state.nextUidCounter++}`;
  const seed = state.nextSeed++;
  const variant = type === 'tulip' ? state.tulipVariant : null;

  state.stems.push({
    uid,
    type,
    variant,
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
  showStatus('Bench cleared');
}

function loadSampleStudy() {
  state.stems = createSampleStems();
  state.selectedUid = null;
  state.nextUidCounter = 7;
  state.nextSeed = 7;
  persistState();
  renderAll();
  showStatus('Loaded 6-stem sample study');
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

function renderSpecimenDrawer() {
  const counts = getStemCounts();
  const atLimit = state.stems.length >= MAX_STEMS;

  dom.specimenList.innerHTML = FLOWER_ORDER.map((id) => {
    const spec = FLOWER_CATALOG[id];
    const variant = id === 'tulip' ? state.tulipVariant : undefined;
    const svgHTML = getFlowerSVG(id, { variant, idSuffix: `card-${id}` });
    const count = counts[id] || 0;

    let swatchesHTML = '';
    if (id === 'tulip') {
      swatchesHTML = `
        <div class="tulip-swatches" role="radiogroup" aria-label="Dutch Tulip color">
          ${Object.entries(TULIP_PALETTES)
            .map(([key, pal]) => {
              const active = state.tulipVariant === key;
              return `
                <button
                  type="button"
                  class="tulip-swatch-btn ${active ? 'is-active' : ''}"
                  data-tulip-variant="${key}"
                  role="radio"
                  aria-checked="${active}"
                >
                  <span class="swatch-dot" style="background-color: ${pal.swatch};"></span>
                  <span>${pal.label}</span>
                </button>
              `;
            })
            .join('')}
        </div>
      `;
    }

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
      </div>
    `;
  }).join('');
}

function renderWrapAndRibbonControls() {
  dom.wrapActiveLabel.textContent = WRAP_STYLES[state.wrap]?.label || '';

  dom.wrapOptions.innerHTML = Object.values(WRAP_STYLES)
    .map((wrap) => {
      const active = state.wrap === wrap.id;
      return `
        <button
          type="button"
          class="option-chip ${active ? 'is-active' : ''}"
          data-wrap-id="${wrap.id}"
          role="radio"
          aria-checked="${active}"
          title="${wrap.description}"
        >
          <span class="chip-swatch" style="background-color: ${wrap.swatch};"></span>
          <span class="option-chip-label">${wrap.shortLabel}</span>
        </button>
      `;
    })
    .join('');

  dom.ribbonOptions.innerHTML = Object.values(RIBBON_STYLES)
    .map((rib) => {
      const active = state.ribbon === rib.id;
      return `
        <button
          type="button"
          class="option-chip ${active ? 'is-active' : ''}"
          data-ribbon-id="${rib.id}"
          role="radio"
          aria-checked="${active}"
        >
          <span class="chip-swatch" style="background-color: ${rib.swatch};"></span>
          <span class="option-chip-label">${rib.label}</span>
        </button>
      `;
    })
    .join('');
}

function renderNoteAndRecipe() {
  if (dom.noteTo.value !== state.note.to) dom.noteTo.value = state.note.to;
  if (dom.noteFrom.value !== state.note.from) dom.noteFrom.value = state.note.from;
  if (dom.noteBody.value !== state.note.body) dom.noteBody.value = state.note.body;
  dom.noteCharCount.textContent = `${state.note.body.length} / 140`;

  const total = state.stems.length;
  dom.recipeMeta.textContent = `${total} ${total === 1 ? 'stem' : 'stems'} · ${WRAP_STYLES[state.wrap].shortLabel}`;

  // Group tulips by cultivar color for exact botanical recipe card
  const grouped = new Map();
  for (const stem of state.stems) {
    const key = stem.type === 'tulip' ? `tulip:${stem.variant || 'coral'}` : stem.type;
    if (!grouped.has(key)) {
      const spec = FLOWER_CATALOG[stem.type];
      const pal = stem.type === 'tulip' ? TULIP_PALETTES[stem.variant || 'coral'] : null;
      grouped.set(key, {
        name: pal ? `${spec.name} (${pal.label})` : spec.name,
        latin: spec.latin,
        count: 0
      });
    }
    grouped.get(key).count++;
  }

  if (grouped.size === 0) {
    dom.recipeList.innerHTML = `<li class="recipe-item"><span class="recipe-item-name" style="color: var(--ink-muted);">No stems placed yet</span></li>`;
  } else {
    dom.recipeList.innerHTML = Array.from(grouped.values())
      .map(
        (entry) => `
          <li class="recipe-item">
            <span>
              <span class="recipe-item-name">${entry.name}</span>
              <em class="recipe-item-latin">${entry.latin}</em>
            </span>
            <span class="recipe-item-count">&times;${entry.count}</span>
          </li>
        `
      )
      .join('');
  }

  // Update canvas tucked gift card preview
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

function renderStems() {
  const arranged = arrangeBouquet(state.stems, FLOWER_CATALOG);
  const isEmpty = arranged.length === 0;

  dom.emptyState.hidden = !isEmpty;
  dom.stemsLayer.classList.toggle('has-selection', Boolean(state.selectedUid));

  dom.stemsLayer.innerHTML = arranged
    .map((stem) => {
      const selected = stem.uid === state.selectedUid;
      const svg = getFlowerSVG(stem.type, {
        variant: stem.variant || 'coral',
        idSuffix: stem.uid
      });
      const label = `${stem.spec.name}${stem.variant ? ` (${TULIP_PALETTES[stem.variant]?.label || ''})` : ''}, angle ${stem.angle} degrees`;

      return `
        <div
          class="stem-slot ${selected ? 'is-selected' : ''}"
          data-stem-uid="${stem.uid}"
          tabindex="0"
          role="button"
          aria-pressed="${selected}"
          aria-label="${label}"
          style="z-index: ${stem.zIndex}; transform: rotate(${stem.angle}deg) translateY(${stem.yOffset}px) scale(${stem.scale});"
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

  const variantLabel =
    current.type === 'tulip' && TULIP_PALETTES[current.variant]
      ? ` (${TULIP_PALETTES[current.variant].label})`
      : '';

  dom.inspName.textContent = `${current.spec.name}${variantLabel}`;
  dom.inspLatin.textContent = current.spec.latin;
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

/**
 * Extract the inner markup + root attributes of an inline <svg> string
 * so multiple layers can be composed cleanly into one standalone SVG document.
 */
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

function escapeHTML(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Build a standalone composite 440x540 <svg> string combining:
 * back paper wrap + z-sorted stems at exact tie-point transforms + front wrap + ribbon.
 */
function buildCompositeBouquetSVGString(width = 440, height = 540) {
  const arranged = arrangeBouquet(state.stems, FLOWER_CATALOG)
    .slice()
    .sort((a, b) => a.zIndex - b.zIndex);

  const backMarkup = state.stems.length ? extractSVGInnerContent(renderWrapBackSVG(state.wrap)) : '';
  const frontMarkup = state.stems.length ? extractSVGInnerContent(renderWrapFrontSVG(state.wrap)) : '';
  const ribbonMarkup = state.stems.length ? extractSVGInnerContent(renderRibbonSVG(state.ribbon, state.wrap)) : '';

  const stemsMarkup = arranged
    .map((stem) => {
      const stemSVG = getFlowerSVG(stem.type, {
        variant: stem.variant || 'coral',
        idSuffix: `exp-${stem.uid}`
      });
      const inner = extractSVGInnerContent(stemSVG);
      return `<g transform="translate(220, 445) rotate(${stem.angle}) translate(0, ${stem.yOffset}) scale(${stem.scale}) translate(-120, -405)">${inner}</g>`;
    })
    .join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 440 540" width="${width}" height="${height}">
    <g id="export-wrap-back">${backMarkup}</g>
    <g id="export-stems">${stemsMarkup}</g>
    <g id="export-wrap-front">${frontMarkup}</g>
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

    // Warm herbarium paper background
    ctx.fillStyle = '#F6F3EC';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Outer & inner hairline frames
    ctx.strokeStyle = '#D8D3C8';
    ctx.lineWidth = 2;
    ctx.strokeRect(38, 38, canvas.width - 76, canvas.height - 76);

    // Masthead
    ctx.fillStyle = '#1F241F';
    ctx.font = '600 44px "Cormorant Garamond", Georgia, serif';
    ctx.fillText('Atelier Flora', 76, 106);

    ctx.fillStyle = '#5C6158';
    ctx.font = '400 18px "JetBrains Mono", monospace';
    ctx.fillText('BOTANICAL RECIPE CARD  ·  HERBARIUM PLATE NO. 01', 76, 138);

    ctx.strokeStyle = '#D8D3C8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(76, 162);
    ctx.lineTo(canvas.width - 76, 162);
    ctx.stroke();

    // Render composite bouquet SVG onto canvas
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

    // Bottom Recipe & Note Strip
    const footerTop = 1246;
    ctx.fillStyle = '#EFECE4';
    ctx.fillRect(76, footerTop, canvas.width - 152, 200);
    ctx.strokeStyle = '#D8D3C8';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(76, footerTop, canvas.width - 152, 200);

    // Divider between recipe and note
    ctx.beginPath();
    ctx.moveTo(600, footerTop + 20);
    ctx.lineTo(600, footerTop + 180);
    ctx.stroke();

    // Left: Recipe Summary
    ctx.fillStyle = '#5C6158';
    ctx.font = '500 16px "JetBrains Mono", monospace';
    ctx.fillText(
      `STEMS (${state.stems.length}) · ${WRAP_STYLES[state.wrap].shortLabel.toUpperCase()} · ${RIBBON_STYLES[state.ribbon].label.toUpperCase()}`,
      104,
      footerTop + 38
    );

    const grouped = new Map();
    for (const stem of state.stems) {
      const key = stem.type === 'tulip' ? `tulip:${stem.variant || 'coral'}` : stem.type;
      if (!grouped.has(key)) {
        const spec = FLOWER_CATALOG[stem.type];
        const pal = stem.type === 'tulip' ? TULIP_PALETTES[stem.variant || 'coral'] : null;
        grouped.set(key, {
          label: `${pal ? `${spec.name} (${pal.label})` : spec.name}`,
          count: 0
        });
      }
      grouped.get(key).count++;
    }

    let lineY = footerTop + 74;
    ctx.fillStyle = '#1F241F';
    ctx.font = '400 22px "DM Sans", sans-serif';
    for (const entry of grouped.values()) {
      ctx.fillText(`×${entry.count}  ${entry.label}`, 104, lineY);
      lineY += 28;
      if (lineY > footerTop + 184) break;
    }

    // Right: Gift Note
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
    <p><strong>Wrapping:</strong> ${WRAP_STYLES[state.wrap].label} &nbsp;&middot;&nbsp; <strong>Ribbon:</strong> ${RIBBON_STYLES[state.ribbon].label}</p>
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

// Event Listeners
function bindEvents() {
  // Specimen Drawer clicks (delegated)
  dom.specimenList.addEventListener('click', (e) => {
    const swatchBtn = e.target.closest('[data-tulip-variant]');
    if (swatchBtn) {
      e.stopPropagation();
      const variant = swatchBtn.dataset.tulipVariant;
      if (TULIP_PALETTES[variant]) {
        state.tulipVariant = variant;
        persistState();
        renderSpecimenDrawer();
      }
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

  // Note Inputs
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

  // Canvas background click deselects
  dom.stageViewport.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('.stem-slot')) {
      selectStem(null);
    }
  });

  // Inspector Controls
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

  // Header & Quick Actions
  dom.btnClear.addEventListener('click', clearBouquet);
  dom.btnSample.addEventListener('click', loadSampleStudy);
  dom.btnEmptySample.addEventListener('click', loadSampleStudy);
  dom.btnRebalance.addEventListener('click', rebalanceBouquet);
  dom.btnShare.addEventListener('click', copyShareLink);
  dom.btnExport.addEventListener('click', exportBouquetCard);
  dom.btnPrint.addEventListener('click', handlePrintRecipe);

  // Keyboard shortcuts for selected stem manipulation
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

// Initialize Application
bindEvents();
renderAll();
