// Original PNG header/control coordinates, measured without altering the artwork.
export const SLIDE_CHROME = [
  { width: 1671, height: 941, header: 60, controls: [[1515, 9, 47, 42], [1563, 9, 47, 42], [1613, 9, 47, 42]] },
  { width: 1672, height: 941, header: 60, controls: [[1553, 10, 37, 40], [1590, 10, 35, 40], [1625, 10, 37, 40]] },
  { width: 1671, height: 941, header: 60, controls: [[1546, 10, 38, 40], [1584, 10, 36, 40], [1620, 10, 38, 40]] },
  { width: 1670, height: 941, header: 60, controls: [[1546, 10, 37, 40], [1583, 10, 37, 40], [1620, 10, 37, 40]] },
  { width: 1672, height: 941, header: 60, controls: [[1518, 9, 47, 42], [1565, 9, 47, 42], [1614, 9, 47, 42]] },
  { width: 1670, height: 941, header: 54, controls: [[1542, 2, 42, 42], [1584, 2, 38, 42], [1622, 2, 40, 42]] },
  { width: 1672, height: 941, header: 54, controls: [[1540, 2, 44, 42], [1584, 2, 38, 42], [1622, 2, 42, 42]] },
  { width: 1672, height: 941, header: 54, controls: [[1537, 2, 43, 42], [1580, 2, 37, 42], [1617, 2, 43, 42]] },
];

export const SLIDE_ART_STYLE = `
.app-window.net-slide-window,
.app-window.net-slide-window.is-focused {
  display: block;
  border: 0;
  box-shadow: none;
  background: transparent;
  height: auto !important;
  aspect-ratio: var(--slide-ratio);
}
.net-slide-window:not([data-art-ready]) { visibility: hidden; pointer-events: none; }
.net-slide-window .window-content { position: absolute; inset: 0; padding: 0; overflow: hidden; }
.net-slide-window .net-slide-image { display: block; margin: 0; width: 100%; height: 100%; }
.net-slide-window .net-slide-image img {
  display: block; width: 100%; height: 100%; object-fit: contain;
  user-select: none; pointer-events: none;
}
.net-slide-window .window-titlebar,
.net-slide-window.is-focused .window-titlebar {
  position: absolute; inset: 0 0 auto; height: var(--slide-header);
  min-height: 0; padding: 0; gap: 0; border: 0; background: transparent; z-index: 4;
}
.net-slide-window .window-chevron,
.net-slide-window .window-title-rule { display: none; }
.net-slide-window .window-title {
  position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%);
}
.net-slide-window .window-actions {
  display: block; position: absolute; inset: 0; margin: 0; z-index: 7; pointer-events: none; touch-action: none;
}
.net-slide-window .window-action,
.net-slide-window .window-action:hover {
  position: absolute; min-width: 0; min-height: 0; padding: 0; border: 0;
  background: transparent; color: transparent; font-size: 0; pointer-events: auto;
}
.net-slide-window .window-action::before { display: none; }
.net-slide-window .window-action:focus-visible { outline-color: var(--line); outline-offset: 0; }
.net-slide-window .window-resize,
.net-slide-window .window-resize-edge { background: none; z-index: 6; }
`;

// Decode independently of the terminal/audio startup. The same decoded image is
// later moved into its window, so a second image request cannot flash a placeholder.
export function prepareSlideImage(document, src, options = {}) {
  const view = document.defaultView;
  const setTimer = options.setTimer || ((fn, ms) => view.setTimeout(fn, ms));
  const clearTimer = options.clearTimer || (id => view.clearTimeout(id));
  const image = document.createElement('img');
  const asset = { image, ready: false, error: null, promise: null, dispose: null };
  let settled = false, timer, resolve;
  asset.promise = new Promise(done => { resolve = done; });
  const finish = error => {
    if (settled) return;
    settled = true; clearTimer(timer); image.removeEventListener('load', loaded); image.removeEventListener('error', failed);
    if (error) image.removeAttribute('src');
    asset.error = error; asset.ready = !error; resolve(asset);
  };
  const failed = () => finish(new Error('Slide image unavailable'));
  const loaded = () => {
    Promise.resolve().then(() => image.decode?.()).then(() => {
      if (!image.naturalWidth || !image.naturalHeight) failed(); else finish(null);
    }, failed);
  };
  asset.dispose = () => { finish(new Error('Slide image disposed')); image.removeAttribute('src'); };
  image.addEventListener('load', loaded); image.addEventListener('error', failed);
  timer = setTimer(failed, options.timeoutMs ?? 15_000);
  try {
    const url = new URL(src, document.baseURI);
    if (!src || url.origin !== new URL(document.baseURI).origin) throw new Error('Use local slide images');
    image.src = url.href;
    if (image.complete && image.naturalWidth) loaded();
  } catch { failed(); }
  return asset;
}

// Keep the full image as the window bounds, including after native free resizing.
// Existing WindowManager handlers still own pointer capture, movement and state.
export function fitSlideArtRect(rect, bounds, ratio, resize = null, maximized = false) {
  let width = rect.width, x = rect.x, y = rect.y;
  if (maximized) width = Math.min(bounds.width, bounds.height * ratio);
  else if (resize) {
    const { edge, origin } = resize;
    if (!/[ew]/.test(edge)) width = rect.height * ratio;
    else if (/[ns]/.test(edge) && Math.abs(rect.height - origin.height) * ratio > Math.abs(rect.width - origin.width)) width = rect.height * ratio;
  }
  width = Math.max(1, Math.min(width, bounds.width, bounds.height * ratio));
  width = Math.max(1, Math.floor(width));
  const height = width / ratio;
  if (maximized) { x = bounds.x + (bounds.width - width) / 2; y = bounds.y + (bounds.height - height) / 2; }
  else if (resize) {
    const { edge, origin } = resize;
    x = edge.includes('w') ? origin.x + origin.width - width : edge.includes('e') ? origin.x : origin.x + (origin.width - width) / 2;
    y = edge.includes('n') ? origin.y + origin.height - height : edge.includes('s') ? origin.y : origin.y + (origin.height - height) / 2;
  }
  return { x: Math.max(bounds.x, Math.min(x, bounds.x + bounds.width - width)), y: Math.max(bounds.y, Math.min(y, bounds.y + bounds.height - height)), width, height };
}

export function mountSlideArt(manager, win, asset, chrome) {
  const el = win.el, view = el.ownerDocument.defaultView, image = asset.image;
  const ratio = image.naturalWidth / image.naturalHeight;
  el.style.setProperty('--slide-ratio', String(ratio));
  el.style.setProperty('--slide-header', `${chrome.header / chrome.height * 100}%`);
  image.alt = manager.apps[win.id].title; image.draggable = false;
  el.querySelector('.net-slide-image').replaceChildren(image);
  // Preserve the original bound button nodes; only their local presentation moves.
  const actions = el.querySelector('.window-actions'); el.append(actions);
  ['minimize', 'maximize', 'close'].forEach((action, i) => {
    const [x, y, width, height] = chrome.controls[i];
    Object.assign(actions.querySelector(`[data-action="${action}"]`).style, {
      left: `${x / chrome.width * 100}%`, top: `${y / chrome.height * 100}%`,
      width: `${width / chrome.width * 100}%`, height: `${height / chrome.height * 100}%`,
    });
  });
  let disposed = false, resize = null;
  const sync = () => {
    if (disposed) return;
    const rect = fitSlideArtRect(win.rect, manager.maximizedRect(), ratio, resize, win.maximized);
    if (Object.keys(rect).some(key => Math.abs(rect[key] - win.rect[key]) > .001)) {
      win.rect = rect; manager.applyRect(win);
    }
  };
  const down = event => {
    // Touch browsers can retarget a border contact to a nearby button. Keep
    // the existing resize hotspot and let its original manager handler run.
    if (event.isTrusted && event.pointerType === 'touch' && event.target.closest('button')) {
      const hit = el.ownerDocument.elementFromPoint(event.clientX, event.clientY);
      if (hit?.dataset.resize && el.contains(hit)) {
        event.preventDefault(); event.stopImmediatePropagation();
        hit.dispatchEvent(new view.PointerEvent('pointerdown', {
          bubbles: true, cancelable: true, pointerId: event.pointerId, pointerType: event.pointerType,
          isPrimary: event.isPrimary, button: event.button, buttons: event.buttons,
          clientX: event.clientX, clientY: event.clientY,
        }));
        return;
      }
    }
    const handle = event.target.closest('[data-resize]');
    if (handle) resize = { id: event.pointerId, edge: handle.dataset.resize, origin: manager.viewportRect(win) };
  };
  const move = event => { if (resize?.id === event.pointerId) sync(); };
  const end = () => { resize = null; sync(); };
  el.addEventListener('pointerdown', down, true); el.addEventListener('pointermove', move);
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(event, end);
  const observer = new view.MutationObserver(sync);
  observer.observe(el, { attributes: true, attributeFilter: ['style', 'class'] });
  sync(); el.dataset.artReady = 'true';
  return { sync, destroy() {
    if (disposed) return; disposed = true; observer.disconnect();
    el.removeEventListener('pointerdown', down, true); el.removeEventListener('pointermove', move);
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) el.removeEventListener(event, end);
  } };
}
