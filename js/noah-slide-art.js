import { mountSlideArt as mountArtwork } from './net-slide-art.js';
export { SLIDE_ART_STYLE, prepareSlideImage } from './net-slide-art.js';

// Original supplied PNG dimensions and header button rectangles; artwork is unchanged.
export const SLIDE_CHROME = [
  { width: 1448, height: 1086, header: 42, controls: [[1338, 6, 32, 30], [1370, 6, 32, 30], [1402, 6, 34, 30]] },
  { width: 1448, height: 1086, header: 42, controls: [[1348, 6, 30, 30], [1378, 6, 30, 30], [1408, 6, 30, 30]] },
  { width: 1448, height: 1086, header: 42, controls: [[1336, 6, 34, 30], [1370, 6, 33, 30], [1403, 6, 34, 30]] },
  { width: 1672, height: 941, header: 60, controls: [[1518, 9, 47, 42], [1565, 9, 47, 42], [1614, 9, 47, 42]] },
  { width: 1448, height: 1086, header: 42, controls: [[1342, 6, 32, 30], [1374, 6, 32, 30], [1406, 6, 32, 30]] },
  { width: 1448, height: 1086, header: 44, controls: [[1338, 6, 33, 32], [1371, 6, 33, 32], [1404, 6, 33, 32]] },
  { width: 1671, height: 941, header: 54, controls: [[1520, 7, 43, 36], [1563, 7, 43, 36], [1606, 7, 44, 36]] },
  { width: 1670, height: 942, header: 54, controls: [[1530, 7, 42, 36], [1572, 7, 40, 36], [1612, 7, 42, 36]] },
];

// Use the parent viewport, not the narrower terminal iframe. Landscape phones
// retain native chrome; normal desktop/laptop views use the original renderer.
export const PHONE_SLIDES_QUERY = '(max-width: 40em), (pointer: coarse) and (max-width: 60em) and (max-height: 40em)';

export function mountSlideArt(manager, win, asset, chrome) {
  const el = win.el, view = el.ownerDocument.defaultView;
  const phone = view.matchMedia?.(PHONE_SLIDES_QUERY);
  const actions = el.querySelector('.window-actions'), header = actions.parentNode;
  const next = actions.nextSibling;
  const buttonStyles = [...actions.children].map(button => [button, button.getAttribute('style')]);
  let art = null, framed = null, disposed = false;
  const frameHeight = () => {
    if (!framed) return 0;
    const style = view.getComputedStyle?.(el);
    return header.getBoundingClientRect().height + (parseFloat(style?.borderTopWidth) || 0) + (parseFloat(style?.borderBottomWidth) || 0);
  };
  const update = () => {
    if (disposed || framed === !!phone?.matches) return;
    art?.destroy(); art = null; framed = !!phone?.matches;
    el.classList.toggle('net-slide-window', !framed);
    if (framed) {
      // Restore the actual existing header/buttons, including their original
      // handlers, keyboard access and touch sizes. Do not copy or replace them.
      header.insertBefore(actions, next?.parentNode === header ? next : null);
      for (const [button, style] of buttonStyles) {
        if (style === null) button.removeAttribute('style'); else button.setAttribute('style', style);
      }
      el.style.removeProperty('--slide-ratio'); el.style.removeProperty('--slide-header');
      asset.image.alt = manager.apps[win.id].title; asset.image.draggable = false;
      el.querySelector('.net-slide-image').replaceChildren(asset.image);
      el.dataset.artReady = 'true';
      win.rect = win.maximized ? manager.maximizedRect() : manager.fitWindowRect({ ...win.rect, height: win.rect.height + frameHeight() }, win.floating);
      manager.applyRect(win);
    } else art = mountArtwork(manager, win, asset, chrome);
  };
  update(); phone?.addEventListener('change', update);
  return {
    get framed() { return framed; }, frameHeight,
    sync() { art?.sync(); },
    destroy() { if (disposed) return; disposed = true; phone?.removeEventListener('change', update); art?.destroy(); },
  };
}
