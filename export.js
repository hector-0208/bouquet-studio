
import { WAX_SEAL_STYLES, resolveBackgroundTheme } from './arranger.js';
import { formatPolaroidDate } from './state.js';
import { buildCompositeBouquetSVGString } from './scene.js';
function loadImageForCanvas(src, { cors = false } = {}) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const timer = setTimeout(() => {
      img.removeAttribute('src');
      reject(new Error('Image load timed out'));
    }, 10_000);
    if (cors) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => { clearTimeout(timer); resolve(img); };
    img.onerror = () => { clearTimeout(timer); reject(new Error('Image load failed')); };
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

export async function exportBouquetCardWithPolaroid(state, { photoSrc, cors, recipeEntries, showStatus, isCurrent }) {
  const total = state.stems.length;
  if (total === 0) return;

  showStatus('Rendering archival keepsake card...');

  const svgStr = buildCompositeBouquetSVGString(880, 1080, state);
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
    const captionText = (state.polaroid?.caption || '').trim() || 'Hand-tied seasonal study';
    const dateStamp = formatPolaroidDate(state.polaroid?.date);
    const hasPolaroidDetail = Boolean(
      photoSrc || captionText || state.note.to.trim() || state.note.body.trim()
    );

    if (hasPolaroidDetail) {
      let loadedPhoto = null;
      if (photoSrc) {
        try {
          loadedPhoto = await loadImageForCanvas(photoSrc, { cors });
        } catch {
          if (isCurrent()) showStatus('Photo could not be loaded. Retry the download once the photo is available.', true);
          return;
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
      ctx.fillText(captionText, wx, wy + wh + 38, ww);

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

    const rows = Math.max(1, Math.ceil(recipeEntries.length / 5));
    ctx.fillStyle = inkColor;
    ctx.font = '400 22px "DM Sans", sans-serif';
    recipeEntries.forEach((entry, idx) => {
      ctx.fillText(`${entry.count}  ${entry.name}`, 94 + Math.floor(idx / 5) * (440 / rows), 1330 + (idx % 5) * 30, (440 / rows) - 12);
    });

    const toLine = state.note.to.trim();
    const noteBody = state.note.body;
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
        const lines = wrapText(ctx, noteBody, maxNoteWidth);
        const lineHeight = Math.min(28, 94 / Math.max(1, lines.length - 1));
        if (lineHeight < 23) ctx.font = '400 ' + Math.max(12, Math.floor(lineHeight * 0.88)) + 'px "DM Sans", sans-serif';
        lines.forEach((line, index) => ctx.fillText(line, noteX, 1322 + index * lineHeight, maxNoteWidth));
      }

      if (fromLine) {
        ctx.fillStyle = mutedColor;
        ctx.font = '400 18px "JetBrains Mono", monospace';
        ctx.fillText(`— ${fromLine}`, noteX, 1450);
      }
    }

    drawCanvasWaxSeal(ctx, width - 122, 1364, 34, state.polaroid?.waxSeal || 'crimson');

    if (!isCurrent()) return;
    const png = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!isCurrent()) return;
    if (!png) throw new Error('PNG encoding failed');
    const pngUrl = URL.createObjectURL(png);
    const a = document.createElement('a');
    a.href = pngUrl;
    a.download = `atelier-flora-${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(pngUrl), 1000);
    showStatus('Archival keepsake PNG downloaded');
  } catch (err) {
    console.error('[exportBouquetCardWithPolaroid] Export error:', err);
    if (isCurrent()) showStatus(err.name === 'SecurityError' ? 'The photo could not be safely included. No PNG was downloaded.' : 'Could not export card PNG', true);
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}

function wrapText(ctx, text, width) {
  const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  return text.split(/\r?\n/).flatMap(paragraph => {
    const lines = [];
    let line = '';
    for (const word of paragraph.match(/\S+\s*|\s+/gu) || []) {
      if (line && ctx.measureText(line + word.trimEnd()).width > width) {
        lines.push(line.trimEnd());
        line = '';
      }
      for (const { segment } of segmenter.segment(word)) {
        if (line && ctx.measureText(line + segment).width > width) {
          lines.push(line.trimEnd());
          line = '';
        }
        line += segment;
      }
    }
    lines.push(line.trimEnd());
    return lines;
  });
}
