import { FLOWER_CATALOG, getFlowerSVG } from './flowers-svg.js';
import { arrangeBouquet, renderWrapBackSVG, renderWrapFrontSVG, renderRibbonSVG, STAGE_TIE_POINT } from './arranger.js';
import { createLRU, getPlateArt } from './plates.js';

const vectors = createLRU(12);
const silhouettes = new WeakMap();
const { x: tieX, y: tieY } = STAGE_TIE_POINT;
const fallback = { width: 240, height: 460, anchor: { x: 120, y: 405 } };
const plateReach = { foliage: 390, filler: 428, secondary: 424, focal: 365 };

// Rasterize self-contained SVGs separately. No external resources inside an SVG image.
function vector(markup, width = 440, height = 540) {
  if (!markup) return null;
  return vectors.get(markup, async () => {
    const sized = markup.trim().replace('<svg ', `<svg width="${width*2}" height="${height*2}" `);
    const url = URL.createObjectURL(new Blob([sized], { type: 'image/svg+xml' }));
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const raster = document.createElement('canvas');
      raster.width = width * 2;
      raster.height = height * 2;
      raster.getContext('2d').drawImage(image, 0, 0);
      return raster;
    } finally {
      URL.revokeObjectURL(url);
    }
  });
}

// A small alpha map lets pointer events pass through holes and supplies the
// ink bounds for fitting a rotated sprig without shrinking its clear margins.
function silhouette(image) {
  if (silhouettes.has(image)) return silhouettes.get(image);
  const canvas = document.createElement('canvas');
  const h = canvas.height = 216;
  const w = canvas.width = Math.round(image.width * h / image.height);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, w, h);
  const rgba = ctx.getImageData(0, 0, w, h).data;
  const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && rgba[4*(y*w+x)+3] > 24;
  const edges = [];
  for (let y = 0; y < h; y++) {
    let left = 0, right = w - 1;
    while (left <= right && !solid(left, y)) left++;
    while (right >= left && !solid(right, y)) right--;
    if (left <= right) edges.push([left/w, y/h], [(right+1)/w, y/h]);
  }
  const result = { edges, hit: (u, v) => solid(Math.floor(u*w), Math.floor(v*h)) };
  silhouettes.set(image, result);
  return result;
}

async function stemArt(stem) {
  const art = await getPlateArt(stem);
  const image = art?.image ?? await vector(getFlowerSVG(stem.type, {
    shape: stem.shape || undefined, variant: stem.variant || undefined
  }), 240, 460);
  return { image, plate: art?.plate, mask: silhouette(image) };
}

export async function prepareScene({ stems, wrap, ribbon }) {
  if (!stems.length) return null;
  const [back, front, bow, art] = await Promise.all([
    vector(renderWrapBackSVG(wrap)), vector(renderWrapFrontSVG(wrap)),
    vector(renderRibbonSVG(ribbon, wrap)),
    Promise.all(stems.map(async stem => [stem.uid, await stemArt(stem)]))
  ]);
  return { back, front, bow, art: new Map(art) };
}

export function sceneArtists(scene) {
  const artists = new Set();
  for (const { plate } of scene?.art.values() ?? []) {
    if (plate) for (const name of plate.artist.split(', ')) artists.add(name);
  }
  return [...artists];
}

// Affine mapping in original plate pixels. Height variation changes the reach,
// never the binding point. Correct the natural lean before applying the fan.
export function seatStem(stem, plate, edges = []) {
  const { width, height, anchor, bloom } = plate ?? fallback;
  const mirror = stem.flipX ? -1 : 1;
  const lean = bloom ? Math.atan2(bloom.x - anchor.x, anchor.y - bloom.y) : 0;
  const theta = stem.angle * Math.PI / 180 - mirror * lean;
  const cos = Math.cos(theta), sin = Math.sin(theta);
  const reach = plate ? (plateReach[stem.role] ?? 365) : 405;
  let scale = (reach * stem.scale - stem.yOffset) / anchor.y;
  for (const [u, v] of edges) {
    const x = (u*width - anchor.x)*mirror, y = v*height - anchor.y;
    const dx = x*cos - y*sin, dy = x*sin + y*cos;
    scale = Math.min(scale, (tieX-7)/Math.abs(dx), dy < 0 ? (tieY-9)/-dy : 86/dy);
  }
  const a = scale*cos*mirror, b = scale*sin*mirror, c = -scale*sin, d = scale*cos;
  return [a, b, c, d, tieX - a*anchor.x - c*anchor.y, tieY - b*anchor.x - d*anchor.y];
}

export function pickStem(scene, x, y) {
  if (scene?.front && !scene.context.isPointInPath(scene.pocket, x, y)) return null;
  if (!scene?.layers || [scene.front, scene.bow].some(img => img && silhouette(img).hit(x/440, y/540))) return null;
  for (let i = scene.layers.length-1; i >= 0; i--) {
    const { uid, mask, plate, matrix: [a,b,c,d,e,f] } = scene.layers[i];
    const { width, height } = plate ?? fallback;
    const det = a*d - b*c;
    const u = (d*(x-e) - c*(y-f)) / det / width;
    const v = (a*(y-f) - b*(x-e)) / det / height;
    if (mask.hit(u, v)) return uid;
  }
  return null;
}

// The stage, print sheet and PNG all paint the same 2x scene, lit from upper left.
export function paintScene(canvas, scene, stems, selected = null) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!scene) return;
  ctx.save();
  ctx.scale(2, 2);
  ctx.imageSmoothingQuality = 'high';
  function draw(image, depth, width = 440, height = 540) {
    if (!image) return;
    ctx.shadowColor = 'rgba(31, 36, 31, 0.21)';
    ctx.shadowOffsetX = depth;
    ctx.shadowOffsetY = depth*1.65;
    ctx.shadowBlur = depth*2.5;
    ctx.drawImage(image, 0, 0, width, height);
  }
  draw(scene.back, 7);
  ctx.save();
  if (scene.front) {
    // The sleeve encloses the low leaves as well as the binding. Its sides
    // disappear under the front flaps. Bare stems keep their full silhouette.
    scene.pocket ??= new Path2D('M0 0 H440 V222 L412 231 C352 260 282 332 250 438 H190 C158 334 88 264 28 236 L0 227 Z');
    scene.context = ctx;
    ctx.clip(scene.pocket);
  }
  scene.layers = arrangeBouquet(stems, FLOWER_CATALOG).sort((a,b) => a.zIndex - b.zIndex).map(stem => {
    const { image, plate, mask } = scene.art.get(stem.uid);
    const matrix = seatStem(stem, plate, mask.edges);
    const { width, height } = plate ?? fallback;
    ctx.save();
    ctx.transform(...matrix);
    if (selected === stem.uid) {
      ctx.shadowColor = '#B85D43';
      ctx.shadowOffsetX = ctx.shadowOffsetY = 0;
      ctx.shadowBlur = 13;
      ctx.drawImage(image, 0, 0, width, height);
    }
    draw(image, 2 + 3*stem.layerOrder / Math.max(1, stems.length-1), width, height);
    ctx.restore();
    return { uid: stem.uid, mask, plate, matrix };
  });
  ctx.restore();
  draw(scene.front, 4);
  draw(scene.bow, 2);
  ctx.restore();
}
