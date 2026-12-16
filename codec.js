import { FLOWER_CATALOG, normalizeHex } from './flowers-svg.js';
import { MAX_STEMS, BG_STYLES, WRAP_STYLES, RIBBON_STYLES, WAX_SEAL_STYLES } from './arranger.js';
import {
  createInitialState,
  getDefaultScaleForIndex,
  getRoleTier,
  getTodayISODate,
  limitText,
  normalizeCalendarDate,
  normalizeLayerOrders,
  normalizeStemRecord
} from './state.js';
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

  if (Object.hasOwn(LEGACY_SHORT_TO_SPEC, code.toLowerCase())) {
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

  const lowerCode = code.toLowerCase();
  const tulipKey = Object.hasOwn(TULIP_CODE_TO_KEY, lowerCode) ? TULIP_CODE_TO_KEY[lowerCode] : null;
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

export function loadStateFromURL(customColors, customBgs, search = window.location.search) {
  const params = new URLSearchParams(search);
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
  if (rawB?.startsWith('2:')) {
    if (rawB.length > 8192) return null;
    try {
      const records = JSON.parse(rawB.slice(2));
      if (!Array.isArray(records)) return null;
      base.stems = records.slice(0, MAX_STEMS).map(([code, seed, angle, scale, flipX, layerOrder, label], index) => {
        const spec = decodeStemBaseCode(code);
        return spec && normalizeStemRecord({ ...spec, seed, angleOffset: angle / 10, scale: scale / 100, flipX, layerOrder, customLabel: label }, index, customColors);
      }).filter(Boolean);
      counter = Math.min(records.length, MAX_STEMS) + 1;
    } catch {
      return null;
    }
  } else if (rawB && rawB !== 'none' && rawB !== 'empty') {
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
      const tokens = rawB.split(/\.(?=[a-z])/i).filter(Boolean);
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
  if (wrapParam && Object.hasOwn(WRAP_STYLES, wrapParam)) {
    base.wrap = wrapParam;
  }

  const ribbonParam = params.get('rb');
  if (ribbonParam && Object.hasOwn(RIBBON_STYLES, ribbonParam)) {
    base.ribbon = ribbonParam;
  }

  const bgParam = params.get('bg');
  if (bgParam) {
    if (Object.hasOwn(BG_STYLES, bgParam)) {
      base.bg = bgParam;
    } else if (/^x?[0-9a-fA-F]{6}$/i.test(bgParam)) {
      base.bg = `#${bgParam.replace(/^x/i, '').toUpperCase()}`;
    }
  }

  base.note.to = limitText(params.get('to'), 32);
  base.note.body = limitText(params.get('note'), 140);
  base.note.from = limitText(params.get('from'), 32);

  const sealParam = params.get('seal');
  base.polaroid = {
    photoDataUrl: null,
    photoUrl: null,
    caption: limitText(params.get('cap'), 44),
    date: normalizeCalendarDate(params.get('dt')) || getTodayISODate(),
    waxSeal: sealParam && Object.hasOwn(WAX_SEAL_STYLES, sealParam) ? sealParam : 'crimson'
  };
  base.nextUidCounter = counter;
  base.nextSeed = Math.max(0, ...base.stems.map(stem => stem.seed)) + 1;

  // Open in Recipient Keepsake Mode whenever opened from a shared bouquet link without &edit=1
  base.keepsakeMode = params.get('edit') !== '1';
  return base;
}

export function buildShareURL(currentState, { forSharing = false, href = window.location.href } = {}) {
  const url = new URL(href);
  url.hash = '';
  const params = new URLSearchParams();
  const records = currentState.stems.map(stem => [
    getSpecCode(stem), stem.seed, Math.round((stem.angleOffset || 0) * 10),
    Math.round((stem.scale ?? 1) * 100), Number(Boolean(stem.flipX)),
    stem.layerOrder, stem.customLabel || ''
  ]);
  params.set('b', '2:' + JSON.stringify(records));

  if (currentState.bg && currentState.bg !== 'cotton') {
    const bgHex = normalizeHex(currentState.bg);
    params.set('bg', bgHex ? `x${bgHex.slice(1)}` : currentState.bg);
  }
  if (currentState.wrap !== 'kraft') params.set('w', currentState.wrap);
  if (currentState.ribbon !== 'ballet') params.set('rb', currentState.ribbon);
  if (currentState.note.to.trim()) params.set('to', currentState.note.to.trim());
  if (currentState.note.body.trim()) params.set('note', currentState.note.body);
  if (currentState.note.from.trim()) params.set('from', currentState.note.from.trim());

  const cap = (currentState.polaroid?.caption || '').trim();
  const dt = (currentState.polaroid?.date || '').trim();
  const seal = currentState.polaroid?.waxSeal;
  if (cap) params.set('cap', cap);
  if (dt) params.set('dt', dt);
  if (seal && seal !== 'crimson' && Object.hasOwn(WAX_SEAL_STYLES, seal)) params.set('seal', seal);

  if (!forSharing && !currentState.keepsakeMode) {
    params.set('edit', '1');
  }

  url.search = params.toString();
  return url.toString();
}

