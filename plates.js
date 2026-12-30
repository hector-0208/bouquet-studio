import { normalizeHex, resolveFlowerPalette } from './flowers-svg.js';

const manifestURL = new URL('./assets/plates/manifest.json', import.meta.url);
let manifestRequest;
const decoded = new Map();

export function loadManifest() {
  return manifestRequest ??= fetch(manifestURL, { signal: AbortSignal.timeout?.(10000) })
    .then(async response => {
      if (!response.ok) throw new Error('Plate index unavailable');
      const data = await response.json();
      if (data.version !== 2 || !Array.isArray(data.plates)) throw new Error('Unknown plate index');
      return data;
    }).catch(() => null);
}

export function choosePlate(manifest, stem) {
  const role = stem.type === 'rose' ? (stem.shape === 'garden' ? 'gardenRose' : 'classicRose') : stem.type;
  const views = role && manifest?.activeViews?.[role];
  if (!views?.length) return null;
  // The view order is part of the shared-link contract. No dependency on layer or UID.
  const index = ((stem.seed || 1) - 1) % views.length;
  return manifest.plates.find(p => p?.id === views[index]) ?? null;
}

export function createLRU(limit) {
  const entries = new Map();
  return {
    get size() { return entries.size; },
    get(key, make) {
      const value = entries.has(key) ? entries.get(key) : make();
      entries.delete(key);
      entries.set(key, value);
      if (entries.size > limit) entries.delete(entries.keys().next().value);
      return value;
    }
  };
}

export const TINT_LIMIT = 18;
const tinted = createLRU(TINT_LIMIT);

async function decodeLayer(plate, layer) {
  if (!/^[a-z0-9-]+$/.test(plate.id) || plate[layer] !== `${plate.id}-${layer}.webp`) {
    throw new Error('Invalid plate asset');
  }
  const image = new Image();
  image.src = new URL(plate[layer], manifestURL).href;
  const timer = setTimeout(() => image.removeAttribute('src'), 10000);
  try {
    await image.decode();
    if (image.naturalWidth !== plate.width || image.naturalHeight !== plate.height) {
      throw new Error('Plate dimensions do not match');
    }
    return image;
  } finally {
    clearTimeout(timer);
  }
}

// Convert just the 256 lookup-table entries, never the entire scan, through OKLab.
function toLab(hex) {
  const [r, g, b] = hex.slice(1).match(/../g).map(channel => {
    const x = parseInt(channel, 16) / 255;
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.41222147*r + 0.53633254*g + 0.05144599*b);
  const m = Math.cbrt(0.21190350*r + 0.68069955*g + 0.10739696*b);
  const s = Math.cbrt(0.08830246*r + 0.28171884*g + 0.62997870*b);
  return [
    0.21045426*l + 0.79361779*m - 0.00407205*s,
    1.97799850*l - 2.42859221*m + 0.45059371*s,
    0.02590404*l + 0.78277177*m - 0.80867577*s
  ];
}

function toRGB([L, a, b]) {
  const l = (L + 0.39633778*a + 0.21580376*b) ** 3;
  const m = (L - 0.10556135*a - 0.06385417*b) ** 3;
  const s = (L - 0.08948418*a - 1.29148555*b) ** 3;
  return [
    4.07674166*l - 3.30771159*m + 0.23096993*s,
    -1.26843800*l + 2.60975740*m - 0.34131940*s,
    -0.00419609*l - 0.70341861*m + 1.70761470*s
  ].map(x => 255 * (x <= 0.0031308 ? 12.92*x : 1.055*x ** (1/2.4) - 0.055));
}

// Match the 1/5/15/30/50/70/85/95/99th percentiles across all scans.
// The median is the actual swatch. Keep paper white for the brightest ridges.
export function tintRamp(hex, luminance) {
  const mid = toLab(hex);
  const pale = mid[0] >= 0.88 && Math.hypot(mid[1], mid[2]) < 0.13;
  const shadow = pale ? toLab('#98794F') : [mid[0]*0.46, mid[1]*0.65, mid[2]*0.65];
  const paper = toLab(pale ? '#FFFDF6' : '#FFF5E3');
  const stops = [0, 0.13, 0.26, 0.39, 0.5, 0.59, 0.69, 0.82, 1];
  const lut = new Uint8ClampedArray(256 * 3);
  let i = 0;
  for (let gray = 0; gray < 256; gray++) {
    while (i < stops.length - 2 && gray > luminance[i+1]) i++;
    const fraction = (gray - luminance[i]) / (luminance[i+1] - luminance[i]);
    const value = stops[i] + Math.min(1, Math.max(0, fraction)) * (stops[i+1] - stops[i]);
    const end = value < 0.5 ? shadow : paper;
    const distance = Math.abs(value * 2 - 1);
    const weight = pale && value < 0.5 ? distance ** 0.75 : distance;
    lut.set(toRGB(mid.map((v, c) => v + (end[c] - v)*weight)), gray * 3);
  }
  return lut;
}

function composite(plate, [base, petals], hex, height) {
  const canvas = document.createElement('canvas');
  canvas.height = height;
  canvas.width = Math.round(height * plate.width / plate.height);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(petals, 0, 0, canvas.width, height);
  const pixels = ctx.getImageData(0, 0, canvas.width, height);
  const lut = tintRamp(hex, plate.luminance);
  const data = pixels.data;
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i+3]) continue;
    const offset = data[i] * 3;
    data[i] = lut[offset];
    data[i+1] = lut[offset+1];
    data[i+2] = lut[offset+2];
  }
  ctx.putImageData(pixels, 0, 0);
  ctx.globalCompositeOperation = 'destination-over';
  ctx.drawImage(base, 0, 0, canvas.width, height);
  ctx.globalCompositeOperation = 'source-over';
  return canvas;
}

export async function getPlateArt(stem, thumbnail = false) {
  const plate = choosePlate(await loadManifest(), stem);
  if (!plate?.anchor || !plate.bloom) return null;
  const untinted = plate.tintable === false;
  if (!untinted && plate.luminance?.length !== 9) return null;
  try {
    if (!decoded.has(plate.id)) {
      const keys = untinted ? ['base'] : ['base', 'petals'];
      decoded.set(plate.id, Promise.all(keys.map(key => decodeLayer(plate, key))));
    }
    const layers = await decoded.get(plate.id);
    if (untinted) return { image: layers[0], plate };
    const hex = normalizeHex(resolveFlowerPalette(stem.type, stem.variant).swatch);
    const bucket = thumbnail ? 240 : 960;
    const image = tinted.get(`${plate.id}:${hex}:${bucket}`, () => composite(plate, layers, hex, bucket));
    return { image, plate };
  } catch {
    // Keep the failed plate out of all three render targets for this session.
    return null;
  }
}
