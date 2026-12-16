import { renderWaxSealSVG } from './arranger.js';
import { formatPolaroidDate } from './state.js';

export function createPolaroidModal(dom, getState, getPhotoSrc) {
  const dialog = dom.polaroidModal;
  let flipped = false;

  function sync() {
    const state = getState();
    if (!dom.polaroidModal) return;
    const photoSrc = getPhotoSrc();
    const captionText = (state.polaroid?.caption || '').trim() || 'Hand-tied seasonal study';
    const dateDisplay = formatPolaroidDate(state.polaroid?.date);
    const sealId = state.polaroid?.waxSeal || 'crimson';
    const toText = state.note.to.trim();
    const msgText = state.note.body.trim();
    const fromText = state.note.from.trim();

    if (photoSrc) {
      if (dom.polaroidFrontImg.getAttribute('src') !== photoSrc) {
        dom.polaroidFrontImg.src = photoSrc;
      }
      dom.polaroidFrontImg.hidden = false;
      dom.polaroidCrestEmpty.hidden = true;
    } else {
      dom.polaroidFrontImg.removeAttribute('src');
      dom.polaroidFrontImg.hidden = true;
      dom.polaroidCrestEmpty.hidden = false;
    }

    dom.polaroidFrontCaption.textContent = captionText;
    dom.polaroidFrontDate.textContent = dateDisplay;
    dom.polaroidBackTo.textContent = toText ? `Dear ${toText},` : 'Seasonal Keepsake,';
    dom.polaroidBackBody.textContent =
      msgText || 'Hand-gathered botanical stems, pressed and wrapped with ribbon.';
    dom.polaroidBackFrom.textContent = fromText ? `— ${fromText}` : '— Atelier Flora';
    dom.polaroidWaxMount.innerHTML = renderWaxSealSVG(sealId, 'modal');

    dom.polaroidCard3d.classList.toggle('is-flipped', flipped);
    for (const [selector, inactive] of [['.polaroid-face--front', flipped], ['.polaroid-face--back', !flipped]]) {
      const face = dialog.querySelector(selector);
      face.inert = inactive;
      face.setAttribute('aria-hidden', String(inactive));
    }
    dom.btnPolaroidFlip.textContent = flipped ? 'Flip to Photo' : 'Flip to Note';
  }

  function flip() {
    if (!dialog.open) return;
    flipped = !flipped;
    sync();
  }

  function open() {
    if (dialog.open) return;
    flipped = false;
    sync();
    dialog.showModal();
    dom.btnPolaroidFlip.focus();
  }

  function close() {
    if (dialog.open) dialog.close();
  }

  dialog.addEventListener('close', () => dom.canvasGiftCard.focus());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) close();
  });
  dom.polaroidCard3d.addEventListener('click', flip);
  dom.btnPolaroidFlip.addEventListener('click', flip);
  dom.btnPolaroidClose.addEventListener('click', close);
  return { open, close, sync, get isOpen() { return dialog.open; } };
}
