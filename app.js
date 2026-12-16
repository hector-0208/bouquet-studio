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
  loadBouquetFromBackend,
  validatePhotoUrl
} from './storage-backend.js';

import {
  normalizeRemoteBouquet,
  normalizeCalendarDate,
  limitText,
  STORAGE_KEY,
  escapeHTML,
  loadCustomColors,
  saveCustomColors,
  loadCustomBackgrounds,
  saveCustomBackgrounds,
  findCustomColorLabel,
  getDefaultScaleForIndex,
  getTodayISODate,
  formatPolaroidDate,
  SAMPLE_STUDIES,
  createSampleStems,
  normalizeLayerOrders,
  getRoleTier,
  createInitialState,
  loadStateFromStorage
} from './state.js';
import { buildShareURL, loadStateFromURL } from './codec.js';
import { buildCompositeBouquetSVGString } from './scene.js';
import { exportBouquetCardWithPolaroid as renderExport } from './export.js';
import { createPolaroidModal } from './modal.js';
import { storeDraftPhoto, readDraftPhoto, removeDraftPhoto, blobToDataUrl } from './draft-photo.js';

export function startStudio() {
  const initialUrlParams = new URLSearchParams(window.location.search);
  const remoteId = initialUrlParams.get('id');
  const initialCustomColors = loadCustomColors();
  const initialCustomBgs = loadCustomBackgrounds();
  const queryState = remoteId === null ? loadStateFromURL(initialCustomColors, initialCustomBgs) : null;
  let sharedSession = remoteId !== null || Boolean(queryState);
  let recipientStatus = remoteId !== null ? 'loading' : queryState ? 'ready' : null;
  let state = queryState || (sharedSession ? createInitialState(initialCustomColors, initialCustomBgs) : readStudioDraft());
  if (remoteId !== null) {
    state.stems = [];
    state.note = { to: '', body: '', from: '' };
    state.keepsakeMode = true;
  }
  let statusTimer;
  let photoGeneration = 0;
  let shareGeneration = 0;
  let exportGeneration = 0;
  let hydrationGeneration = 0;
  let cancelDrag;

  function readStudioDraft() {
    return loadStateFromStorage(initialCustomColors, initialCustomBgs) || createInitialState(initialCustomColors, initialCustomBgs);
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
    recipientStatus: document.getElementById('recipient-status'),
    recipientMessage: document.getElementById('recipient-message'),
    recipientRetry: document.getElementById('recipient-retry'),
    recipientStudio: document.getElementById('recipient-studio'),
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

  const modal = createPolaroidModal(dom, () => state, getActivePolaroidPhotoSrc);

  function persistState() {
    if (sharedSession) return true;
    const { photoDataUrl, ...polaroid } = state.polaroid;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
        stems: state.stems, sampleStudyCursor: state.sampleStudyCursor,
        bg: state.bg, wrap: state.wrap, ribbon: state.ribbon,
        roseVariant: state.roseVariant, roseShape: state.roseShape, tulipVariant: state.tulipVariant,
        note: state.note, polaroid, nextSeed: state.nextSeed
      }));
      return true;
    } catch {
      showStatus('Changes could not be saved on this device.', true);
      return false;
    }
  }

  async function restoreDraftPhoto() {
    const current = state.polaroid;
    const generation = ++photoGeneration;
    if (!current?.photoKey && !current?.photoDataUrl) return;
    try {
      if (current.photoKey) {
        const dataUrl = await readDraftPhoto(current.photoKey);
        if (generation !== photoGeneration) return;
        if (!dataUrl) throw new Error('Draft photo missing');
        current.photoDataUrl = dataUrl;
      } else {
        // Migrate an existing base64 draft only after the blob has been saved.
        const blob = await (await fetch(current.photoDataUrl)).blob();
        if (generation !== photoGeneration) return;
        await attachDraftPhoto(current.photoDataUrl, blob, generation);
      }
      renderNotePreview();
    } catch {
      if (generation === photoGeneration) showStatus('The saved photo could not be restored on this device.', true);
    }
  }

  async function attachDraftPhoto(dataUrl, blob, generation) {
    const key = sharedSession ? null : crypto.randomUUID();
    if (key) await storeDraftPhoto(key, blob);
    if (generation !== photoGeneration) {
      if (key) await removeDraftPhoto(key);
      return false;
    }
    const oldKey = state.polaroid.photoKey;
    state.polaroid = { ...state.polaroid, photoDataUrl: dataUrl, photoUrl: null, photoKey: key, photoRejected: false };
    if (persistState()) {
      if (oldKey) removeDraftPhoto(oldKey).catch(console.warn);
    } else {
      showStatus('Photo attached for this session. The draft could not be saved.', true);
      return false;
    }
    return true;
  }

  function showStatus(message, isAlert = false) {
    if (!dom.statusMessage) return;
    dom.statusMessage.textContent = message;
    dom.statusMessage.classList.toggle('is-alert', isAlert);
    clearTimeout(statusTimer);
    if (isAlert) return;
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
    if (!Object.hasOwn(FLOWER_CATALOG, type)) return;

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
    photoGeneration++;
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
          <li class="arranged-stem-row ${selected ? 'is-selected' : ''}">
            <span class="arranged-dot" style="background-color: ${swatchColor};"></span>
            <div class="arranged-stem-info">
              <span class="arranged-stem-name">${escapeHTML(details.shortName)}</span>
              <span class="arranged-stem-meta">${angleStr}${stem.flipX ? ' ⇄' : ''}</span>
            </div>
            <div class="arranged-stem-actions">
              <button
                type="button"
                class="layer-mini-btn"
                data-layer-up
                ${isFrontmost ? 'disabled' : ''}
                title="Bring forward"
                aria-label="Move ${escapeHTML(details.shortName)} forward"
              >&uarr;</button>
              <button
                type="button"
                class="layer-mini-btn"
                data-layer-down
                ${isBackmost ? 'disabled' : ''}
                title="Send backward"
                aria-label="Move ${escapeHTML(details.shortName)} backward"
              >&darr;</button>
              <button
                type="button"
                class="layer-mini-btn layer-mini-btn--remove"
                data-layer-remove
                title="Remove stem"
                aria-label="Remove ${escapeHTML(details.shortName)}"
              >&times;</button>
            </div>
          </li>
        `;
      })
      .join('');
    Array.from(dom.arrangedStemsList.children).forEach((row, index) => {
      const { uid } = arranged[index];
      row.dataset.layerUid = uid;
      row.querySelector('[data-layer-up]').dataset.layerUp = uid;
      row.querySelector('[data-layer-down]').dataset.layerDown = uid;
      row.querySelector('[data-layer-remove]').dataset.layerRemove = uid;
    });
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
    const photo = state.polaroid?.photoDataUrl;
    return /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(photo || '')
      ? photo
      : validatePhotoUrl(state.polaroid?.photoUrl);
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

    if (modal.isOpen) {
      modal.sync();
    }
  }

  async function compressImageFile(file) {
    if (file.size > 20 * 1024 * 1024) throw new Error('Choose a photo smaller than 20 MB.');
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

      if (srcW * srcH > 64_000_000) throw new Error('This photo has too many pixels.');
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');

      const qualitySteps = [0.82, 0.74, 0.65, 0.56];

      for (const q of qualitySteps) {
        const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
        const targetW = Math.max(1, Math.round(srcW * scale));
        const targetH = Math.max(1, Math.round(srcH * scale));
        canvas.width = targetW;
        canvas.height = targetH;
        ctx.fillStyle = '#FAF8F3';
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);

        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', q));
        if (blob && blob.size <= 155 * 1024) return blob;
        maxDim = Math.round(maxDim * 0.85);
      }

      throw new Error('This photo could not be compressed to the draft size limit.');
    } finally {
      URL.revokeObjectURL(objectUrl);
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
    const pending = ['loading', 'not-found', 'temporarily-unavailable'].includes(recipientStatus);
    const active = Boolean(state.keepsakeMode || pending);
    dom.stageViewport.hidden = pending;
    dom.recipientStatus.hidden = !sharedSession;
    dom.recipientStatus.dataset.state = recipientStatus || '';
    dom.recipientMessage.textContent = ({
      loading: 'Opening your keepsake…',
      ready: 'Keepsake ready',
      'not-found': 'This keepsake could not be found.',
      'temporarily-unavailable': 'The keepsake service is temporarily unavailable.'
    })[recipientStatus] || '';
    dom.recipientRetry.hidden = recipientStatus !== 'temporarily-unavailable';
    dom.recipientStudio.hidden = active && recipientStatus === 'ready';
    document.body.classList.toggle('is-keepsake-mode', active);
    dom.keepsakeHeader.hidden = !active || pending;
    dom.keepsakeActions.hidden = !active || pending;
    dom.btnKeepsakeDownload.disabled = !state.stems.length;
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

    cancelDrag?.();
    dom.stemsLayer.innerHTML = arranged
      .map((stem, index) => {
        const selected = !state.keepsakeMode && stem.uid === state.selectedUid;
        const svg = getFlowerSVG(stem.type, {
          variant: stem.variant || undefined,
          shape: stem.shape || undefined,
          customLabel: stem.customLabel || '',
          idSuffix: `stage-${index}`
        });
        const details = getStemDisplayDetails(stem);
        const label = `${details.name}, angle ${stem.angle} degrees`;

        return `
          <div
            class="stem-slot ${selected ? 'is-selected' : ''}"
            data-role="${stem.role}"
            tabindex="${state.keepsakeMode ? -1 : 0}"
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
    Array.from(dom.stemsLayer.children).forEach((element, index) => {
      element.dataset.stemUid = arranged[index].uid;
    });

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
        if (state.keepsakeMode || cancelDrag || !e.isPrimary || e.button !== 0) return;
        e.stopPropagation();

        const uid = el.dataset.stemUid;
        selectStem(uid);

        const stem = state.stems.find((s) => s.uid === uid);
        if (!stem) return;

        const pointerId = e.pointerId;
        el.setPointerCapture(pointerId);
        const drag = new AbortController();
        const options = { signal: drag.signal };
        const startX = e.clientX;
        const startAngleOffset = Number(stem.angleOffset) || 0;
        const arrangedBefore = arrangeBouquet(state.stems, FLOWER_CATALOG).find((s) => s.uid === uid);
        const baseAngle = arrangedBefore ? arrangedBefore.baseAngle : 0;
        let dragging = false;

        const onPointerMove = (moveEvent) => {
          if (moveEvent.pointerId !== pointerId) return;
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

        cancelDrag = event => {
          if (event?.pointerId !== undefined && event.pointerId !== pointerId) return;
          cancelDrag = null;
          drag.abort();
          if (el.hasPointerCapture(pointerId)) el.releasePointerCapture(pointerId);
          el.classList.remove('is-dragging');
          if (dragging && state.stems.includes(stem)) {
            persistState();
            renderArrangedStems();
          }
        };
        el.addEventListener('pointermove', onPointerMove, options);
        for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
          el.addEventListener(name, cancelDrag, options);
        }
        window.addEventListener('blur', cancelDrag, options);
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

  function handlePrintRecipe() {
    if (!state.stems.length) return;
    dom.printBouquetClone.innerHTML = buildCompositeBouquetSVGString(380, 466, state);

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

    const details = dom.printDetails;
    details.innerHTML = '<p></p><ul class="recipe-list">' + itemsHTML + '</ul>';
    details.firstElementChild.textContent = [resolveBackgroundTheme(state.bg, state.customBgs).label,
      WRAP_STYLES[state.wrap].label, RIBBON_STYLES[state.ribbon].label,
      WAX_SEAL_STYLES[state.polaroid.waxSeal].label].join(' · ');
    const photo = getActivePolaroidPhotoSrc();
    if (photo || state.polaroid.caption) {
      const figure = document.createElement('figure');
      figure.className = 'print-polaroid';
      if (photo) {
        const image = document.createElement('img');
        image.src = photo;
        image.alt = 'Keepsake photo';
        figure.append(image);
      }
      const caption = document.createElement('figcaption');
      caption.textContent = [state.polaroid.caption, formatPolaroidDate(state.polaroid.date)].filter(Boolean).join(' · ');
      figure.append(caption);
      details.append(figure);
    }
    const note = [state.note.to && 'For ' + state.note.to, state.note.body, state.note.from && '— ' + state.note.from].filter(Boolean);
    if (note.length) {
      const quote = document.createElement('blockquote');
      quote.className = 'print-note';
      quote.textContent = note.join('\n');
      details.append(quote);
    }

    window.print();
  }

  async function copyShareLink() {
    const generation = ++shareGeneration;
    const snapshot = structuredClone(state);
    const photo = getActivePolaroidPhotoSrc();
    const hasPhoto = Boolean(photo || snapshot.polaroid.photoKey || snapshot.polaroid.photoRejected);
    const mode = detectBackendMode();
    let url = buildShareURL(snapshot, { forSharing: true });
    let saved = false;
    const button = dom.btnShare;
    const label = button.textContent;
    button.disabled = true;
    button.textContent = 'Saving…';
    try {
      if (mode !== 'urlFallback' && (!hasPhoto || photo)) {
        try {
          const result = await saveBouquetToBackend({
            state: snapshot, photoDataUrl: photo?.startsWith('data:') ? photo : null,
            photoUrl: photo?.startsWith('data:') ? null : photo
          });
          const short = new URL(window.location.href);
          short.search = '';
          short.hash = '';
          short.searchParams.set('id', result.id);
          url = short.href;
          saved = true;
        } catch {
          // The self-contained bouquet remains available without a photo.
        }
      }
      if (generation !== shareGeneration) return;
      if (hasPhoto && !saved && !window.confirm('This link will omit the Polaroid photo because it could not be shared. Copy the bouquet link anyway?')) {
        showStatus('Link was not copied. The original draft is still available.');
        return;
      }
      try {
        await navigator.clipboard.writeText(url);
        if (generation === shareGeneration) showStatus(hasPhoto && !saved ? 'Bouquet link copied without the photo' : 'Keepsake link copied');
      } catch {
        if (generation === shareGeneration) window.prompt('Copy your keepsake link:', url);
      }
    } finally {
      button.disabled = false;
      button.textContent = label;
    }
  }

  async function exportBouquetCardWithPolaroid() {
    const generation = ++exportGeneration;
    const snapshot = structuredClone(state);
    const photoSrc = getActivePolaroidPhotoSrc();
    if (!photoSrc && (snapshot.polaroid.photoRejected || snapshot.polaroid.photoKey)) {
      showStatus('The attached photo is unavailable. No PNG was downloaded.', true);
      return;
    }
    const cors = Boolean(photoSrc && !photoSrc.startsWith('data:') &&
      new URL(photoSrc, location.href).origin !== location.origin);
    await renderExport(snapshot, {
      photoSrc, cors, recipeEntries: getGroupedRecipeEntries(), showStatus,
      isCurrent: () => generation === exportGeneration
    });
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
      if (Object.hasOwn(WRAP_STYLES, wrapId)) {
        state.wrap = wrapId;
        persistState();
        renderAll();
      }
    });

    dom.ribbonOptions.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-ribbon-id]');
      if (!btn) return;
      const ribId = btn.dataset.ribbonId;
      if (Object.hasOwn(RIBBON_STYLES, ribId)) {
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
        const generation = ++photoGeneration;
        e.target.value = '';
        try {
          showStatus('Optimizing Polaroid photo…');
          const blob = await compressImageFile(file);
          const dataUrl = await blobToDataUrl(blob);
          if (generation !== photoGeneration) return;
          const saved = await attachDraftPhoto(dataUrl, blob, generation);
          if (generation !== photoGeneration) return;
          renderNotePreview();
          if (saved) showStatus('Polaroid photo attached (~' + Math.ceil(blob.size / 1024) + ' KB)');
        } catch (error) {
          if (generation === photoGeneration) showStatus(error.message || 'Could not read that image file', true);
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
        photoGeneration++;
        const key = state.polaroid.photoKey;
        state.polaroid.photoKey = null;
        state.polaroid.photoRejected = false;
        state.polaroid.photoDataUrl = null;
        state.polaroid.photoUrl = null;
        if (persistState() && key) removeDraftPhoto(key).catch(console.warn);
        persistState();
        renderNotePreview();
        showStatus('Polaroid photo removed');
      });
    }

    const onPolaroidMetaInput = () => {
      state.polaroid.caption = limitText(dom.photoCaption?.value, 44);
      state.polaroid.date = normalizeCalendarDate(dom.photoDate?.value) || getTodayISODate();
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
      if (Object.hasOwn(WAX_SEAL_STYLES, sealId)) {
        state.polaroid.waxSeal = sealId;
        persistState();
        renderNotePreview();
      }
    });

    // Two-Stage Tucked Polaroid Card & 3D Flip Modal Handlers
    dom.canvasGiftCard?.addEventListener('click', (e) => {
      e.stopPropagation();
      modal.open();
    });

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
    dom.btnKeepsakeCreate.addEventListener('click', returnToStudio);
    dom.recipientStudio.addEventListener('click', returnToStudio);
    dom.recipientRetry.addEventListener('click', () => hydrateRemoteBouquet(remoteId));

    window.addEventListener('keydown', (e) => {
      if (modal.isOpen) return;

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

  function returnToStudio() {
    modal.close();
    if (sharedSession) {
      hydrationGeneration++;
      shareGeneration++;
      exportGeneration++;
      photoGeneration++;
      sharedSession = false;
      recipientStatus = null;
      const url = new URL(location.href);
      for (const name of ['id', 'b', 'w', 'rb', 'bg', 'note', 'to', 'from', 'cn', 'cap', 'dt', 'seal', 'edit']) url.searchParams.delete(name);
      history.replaceState(null, '', url);
      state = readStudioDraft();
      restoreDraftPhoto();
    }
    state.keepsakeMode = false;
    renderAll();
  }

  async function hydrateRemoteBouquet(id) {
    const generation = ++hydrationGeneration;
    recipientStatus = 'loading';
    renderKeepsakeMode();
    try {
      const loaded = await loadBouquetFromBackend(id);
      if (generation !== hydrationGeneration) return;
      if (!loaded?.state) {
        recipientStatus = 'not-found';
        renderKeepsakeMode();
        return;
      }
      state = normalizeRemoteBouquet(loaded, state.customColors, state.customBgs);
      state.keepsakeMode = initialUrlParams.get('edit') !== '1';
      recipientStatus = 'ready';
      renderAll();
    } catch (error) {
      if (generation !== hydrationGeneration) return;
      console.error('Could not open keepsake:', error);
      recipientStatus = 'temporarily-unavailable';
      renderKeepsakeMode();
    }
  }

  bindEvents();
  renderAll();
  if (remoteId !== null) hydrateRemoteBouquet(remoteId);
  else if (!sharedSession) restoreDraftPhoto();
}

if (typeof document !== 'undefined') startStudio();
