import { initialLayout } from './layout.js';
import { SLIDE_CHROME, SLIDE_ART_STYLE, prepareSlideImage } from './net-slide-art.js';
import { mountSlideArt } from './noah-slide-art.js';

// TEMPORARY PUBLIC-TEST SCHEDULE: native audio seconds, not final timestamps.
// Set imageSrc to './media/slide-01.png', relative to the terminal document.
// Edit each atSeconds independently; null disables that automatic trigger.
// Slide 08 at 20:10 is intentional; Slide 07 remains at 21:00.
export const SLIDES = [
  { id: 'lattice-slide-01', label: 'SLIDE 01', atSeconds: 180, imageSrc: './media/slide-01.png' },
  { id: 'lattice-slide-02', label: 'SLIDE 02', atSeconds: 360, imageSrc: './media/slide-02.png' },
  { id: 'lattice-slide-03', label: 'SLIDE 03', atSeconds: 540, imageSrc: './media/slide-03.png' },
  { id: 'lattice-slide-04', label: 'SLIDE 04', atSeconds: 720, imageSrc: './media/slide-04.png' },
  { id: 'lattice-slide-05', label: 'SLIDE 05', atSeconds: 900, imageSrc: './media/slide-05.png' },
  { id: 'lattice-slide-06', label: 'SLIDE 06', atSeconds: 1080, imageSrc: './media/slide-06.png' },
  { id: 'lattice-slide-07', label: 'SLIDE 07', atSeconds: 1260, imageSrc: './media/slide-07.png' },
  { id: 'lattice-slide-08', label: 'SLIDE 08', atSeconds: 1210, imageSrc: './media/slide-08.png' },
];
export const SLIDE_DISPLAY_MS = 90_000;
export const SLIDE_STYLE = `
/* Buttons inherit the existing .track-selector rules; the player is untouched. */
.net-slide-recall {
  flex: none;
  grid-template-columns: repeat(8, minmax(0, 1fr));
  margin: .5em 1em;
}
.net-slide-recall[hidden], .net-slide-recall [hidden], .net-slide-image [hidden] { display: none; }
.net-slide-content { display: grid; padding: 0; overflow: hidden; }
.net-slide-image {
  display: grid;
  place-items: center;
  min-width: 0;
  min-height: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  overflow: hidden;
}
.net-slide-image p { padding: 1em; text-align: center; }
.net-slide-image img { width: 100%; height: 100%; min-height: 0; object-fit: contain; }
@media (max-width: 40em) {
  .net-slide-recall { grid-template-columns: repeat(4, minmax(0, 1fr)); margin-inline: .5em; }
}
`;

// Reuses the desktop manager and native media events. No audio calls or wrappers.
export function installNetSlides(desktop, manager, terminalDocument, options = {}) {
  const terminal = terminalDocument.defaultView?.latticeNet;
  const audio = terminalDocument.querySelector?.('audio');
  if (!terminal || !audio) return null;
  const document = desktop.ownerDocument, view = document.defaultView;
  const entries = options.entries || SLIDES;
  const now = options.now || (() => view.performance?.now() ?? Date.now());
  const setTimer = options.setTimer || ((fn, ms) => view.setTimeout(fn, ms));
  const clearTimer = options.clearTimer || (id => view.clearTimeout(id));
  const listeners = [], styles = [];
  let generation = terminal.generation, clearing = false, disposed = false, seekPending = false;
  const listen = (target, event, fn, capture = false) => {
    target.addEventListener(event, fn, capture);
    listeners.push(() => target.removeEventListener(event, fn, capture));
  };
  for (const target of [document, terminalDocument]) {
    const style = target.createElement('style');
    style.dataset.netSlideStyle = ''; style.textContent = SLIDE_STYLE + SLIDE_ART_STYLE;
    target.head.append(style); styles.push(style);
  }
  const row = terminalDocument.createElement('section');
  row.className = 'track-selectors net-slide-recall'; row.hidden = true;
  row.setAttribute('role', 'group'); row.setAttribute('aria-label', 'Recall LATTICE NET slides');
  terminalDocument.querySelector('.net-shell').append(row);
  const items = entries.map((slide, index) => {
    const button = terminalDocument.createElement('button');
    button.type = 'button'; button.className = 'track-selector'; button.hidden = true;
    button.textContent = String(index + 1).padStart(2, '0');
    button.setAttribute('aria-label', `Reopen ${slide.label}`);
    button.setAttribute('aria-pressed', 'false'); row.append(button);
    manager.apps[slide.id] = {
      title: slide.label, task: slide.label, className: 'net-slide-window', contentClass: 'net-slide-content',
      content: () => '<figure class="net-slide-image"></figure>',
    };
    const prepare = () => {
      let src = null;
      try { if (slide.imageSrc) src = new URL(slide.imageSrc, terminalDocument.baseURI).href; } catch {}
      return (options.prepareImage || prepareSlideImage)(document, src, { setTimer, clearTimer });
    };
    return { slide, button, index, prepare, asset: prepare(), art: null, request: 0, pending: false, seen: false, period: null, placed: false, customized: false };
  });
  const itemFor = event => items.find(item => item.slide.id === event.detail.id);
  const reveal = item => { item.button.hidden = false; row.hidden = false; };
  const place = item => {
    const win = manager.windows.get(item.slide.id);
    if (!win || win.maximized || item.customized) return;
    const area = manager.maximizedRect();
    // Compact reference: about 5/8 screen width on phones, capped by the
    // existing monitor footprint on desktop; retain native window chrome.
    const width = Math.floor(initialLayout(area.width, area.height).monitor.width * 5 / 8);
    const rect = manager.fitWindowRect({
      x: area.x, y: area.y, width, height: width * SLIDE_CHROME[item.index].height / SLIDE_CHROME[item.index].width + (item.art?.frameHeight() || 0),
    }, true);
    if (item.index % 2 === 0) rect.x = area.x + area.width - rect.width;
    win.floating = true; win.rect = rect; item.art?.sync();
    if (item.index % 2 === 0) win.rect.x = area.x + area.width - win.rect.width;
    manager.applyRect(win);
  };
  const resizeObserver = new ResizeObserver(() => { if (!disposed) items.forEach(place); });
  resizeObserver.observe(manager.osLayout);
  const cancelPeriod = item => {
    if (item.period) clearTimer(item.period.timer);
    item.period = null;
  };
  const startPeriod = item => {
    const period = { deadline: now() + SLIDE_DISPLAY_MS, timer: null };
    item.period = period;
    const expire = () => {
      if (disposed || item.period !== period) return;
      const remaining = period.deadline - now();
      if (remaining > 0) period.timer = setTimer(expire, remaining);
      else manager.close(item.slide.id);
    };
    period.timer = setTimer(expire, SLIDE_DISPLAY_MS);
  };
  const cancelOpen = item => {
    item.request++; item.pending = false; item.button.removeAttribute('aria-busy');
  };
  const show = (item, keyboard) => {
    if (!manager.windows.has(item.slide.id)) {
      const win = manager.create(item.slide.id); win.el.hidden = win.task.hidden = true;
      item.art = mountSlideArt(manager, win, item.asset, SLIDE_CHROME[item.index]);
      listen(win.el, 'pointerdown', event => {
        if (!event.target.closest('button') && event.target.closest('.window-titlebar, [data-resize]')) item.customized = true;
      });
    }
    item.button.setAttribute('aria-label', `Reopen ${item.slide.label}`);
    manager.open(item.slide.id, { keyboard });
  };
  const open = (item, keyboard = false, retry = false) => {
    if (disposed || terminal.phase !== 'dialogue') return;
    if (item.asset.ready) { show(item, keyboard); return; }
    if (retry && item.asset.error) { item.asset.dispose(); item.asset = item.prepare(); }
    const request = ++item.request, encounter = terminal.generation;
    item.pending = true; item.button.setAttribute('aria-busy', 'true');
    item.asset.promise.then(asset => {
      if (disposed || !item.pending || request !== item.request || encounter !== terminal.generation || terminal.phase !== 'dialogue') return;
      item.pending = false; item.button.removeAttribute('aria-busy');
      if (asset.ready) show(item, keyboard);
      else {
        reveal(item); item.button.setAttribute('aria-label', `Retry ${item.slide.label}`);
        manager.announce(`${item.slide.label} image unavailable; use recall to retry`);
      }
    });
  };
  const reset = () => {
    if (disposed) return;
    clearing = true; generation = terminal.generation; seekPending = false;
    for (const item of items) {
      cancelOpen(item);
      cancelPeriod(item);
      if (manager.windows.get(item.slide.id)?.open) manager.close(item.slide.id);
      item.seen = false; item.button.hidden = true; item.button.setAttribute('aria-pressed', 'false');
      item.button.setAttribute('aria-label', `Reopen ${item.slide.label}`);
      item.placed = item.customized = false;
    }
    row.hidden = true; clearing = false;
  };
  const update = event => {
    if (disposed) return;
    if (generation !== terminal.generation) reset();
    if (terminal.phase !== 'dialogue' || !Number.isFinite(audio.currentTime)) return;
    // The capture listener below runs before the original range input handler.
    // Native seek events also cover other media seeks and delayed callbacks.
    const skipping = seekPending || audio.seeking || event?.type === 'seeking' || event?.type === 'seeked';
    if (event?.type === 'seeking') seekPending = true;
    for (const item of items) {
      if (!item.seen && Number.isFinite(item.slide.atSeconds) && audio.currentTime >= item.slide.atSeconds) {
        item.seen = true;
        if (skipping) reveal(item);
        else open(item);
      }
    }
    if (event?.type === 'seeked') seekPending = false;
  };
  listen(desktop, 'windowopened', event => {
    const item = itemFor(event);
    if (!item || !item.seen || disposed || clearing) return;
    if (!item.placed) { item.placed = true; place(item); }
    item.art?.sync();
    item.button.setAttribute('aria-pressed', 'true');
    // Restore/focus must not extend an already-open window's display period.
    if (!item.period) startPeriod(item);
  });
  listen(desktop, 'windowclosed', event => {
    const item = itemFor(event);
    if (!item) return;
    cancelOpen(item);
    cancelPeriod(item); item.button.setAttribute('aria-pressed', 'false');
    if (item.seen && !clearing && !disposed && terminal.phase === 'dialogue') {
      reveal(item);
      if (manager.windows.get(item.slide.id)?.el.contains(document.activeElement)) item.button.focus({ preventScroll: true });
    }
  });
  listen(desktop, 'windowminimized', event => {
    const item = itemFor(event);
    if (!item || !item.seen || clearing || disposed || terminal.phase !== 'dialogue') return;
    reveal(item); item.button.setAttribute('aria-pressed', 'false');
  });
  for (const item of items) listen(item.button, 'click', event => {
    if (!item.seen || item.button.hidden) return;
    if (item.pending) cancelOpen(item);
    else if (manager.windows.get(item.slide.id)?.open && !manager.windows.get(item.slide.id)?.minimized) manager.close(item.slide.id);
    else open(item, event.detail === 0, true);
  });
  listen(terminal.seek, 'input', () => {
    if (generation !== terminal.generation) reset();
    if (terminal.phase === 'dialogue') seekPending = true;
  }, true);
  for (const event of ['timeupdate', 'seeking', 'seeked', 'playing', 'pause', 'ended', 'emptied']) listen(audio, event, update);
  listen(terminalDocument, 'click', event => {
    if (event.target.closest('[data-reset], [data-close], [data-minimize], .net-reopen')) reset();
  });
  const resume = () => {
    update();
    for (const item of items) if (item.period && item.period.deadline <= now()) manager.close(item.slide.id);
  };
  for (const target of [document, terminalDocument]) listen(target, 'visibilitychange', resume);
  listen(view, 'focus', resume);
  const destroy = () => {
    if (disposed) return;
    reset(); disposed = true; resizeObserver.disconnect();
    listeners.forEach(remove => remove());
    for (const item of items) {
      item.art?.destroy(); item.asset.dispose();
      const win = manager.windows.get(item.slide.id);
      win?.el.remove(); win?.task.remove(); manager.windows.delete(item.slide.id); delete manager.apps[item.slide.id];
    }
    row.remove(); styles.forEach(style => style.remove());
  };
  listen(terminalDocument.defaultView, 'pagehide', destroy);
  return { reset, destroy };
}
