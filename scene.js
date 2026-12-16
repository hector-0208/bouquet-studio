import { FLOWER_CATALOG, getFlowerSVG } from './flowers-svg.js';
import { arrangeBouquet, renderWrapBackSVG, renderWrapFrontSVG, renderRibbonSVG } from './arranger.js';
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
export function buildCompositeBouquetSVGString(width, height, targetState) {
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
    .map((stem, index) => {
      const stemSVG = getFlowerSVG(stem.type, {
        variant: stem.variant || undefined,
        shape: stem.shape || undefined,
        customLabel: stem.customLabel || '',
        idSuffix: `exp-${index}`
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

