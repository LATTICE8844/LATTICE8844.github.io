import { installNetSlides } from './net-slides.js';

export const FILES_ID = "files";
export const NET_ID = "lattice-net";
export const TERMINAL_PATH = "./prototype/lattice-net/";

// Local presentation only: retain the original iframe, audio node and handlers.
export function installNetPresentation(desktop, manager, target) {
  const child = target.contentDocument, terminal = target.contentWindow?.latticeNet;
  const document = desktop.ownerDocument, view = document.defaultView;
  if (!child?.querySelector || !terminal || !child.defaultView?.MutationObserver) return null;
  const win = manager.windows.get(NET_ID), log = child.querySelector('.net-log');
  if (!win || !log) return null;
  const wrapper = child.createElement('div'); wrapper.className = 'net-log-frame';
  const gate = terminal.gate, gateParent = gate.parentNode, gateNext = gate.nextSibling;
  log.before(wrapper); wrapper.append(log, gate);
  const originalTitle = manager.apps[NET_ID].title;
  const title = win.el.querySelector('.window-title'), taskLabel = win.task.lastElementChild;
  let disposed = false, incoming = null, lastPhase = null, following = true, lastHeight = log.clientHeight;
  const distanceFromTail = () => log.scrollHeight - log.clientHeight - log.scrollTop;
  const tolerance = () => 1 / (child.defaultView.devicePixelRatio || 1);
  const onScroll = () => {
    if (log.clientHeight === lastHeight) following = distanceFromTail() <= tolerance();
  };
  log.addEventListener('scroll', onScroll);
  const alignTail = (force = false) => {
    if (!child.body.classList.contains('net-normal') || !log.clientHeight) return;
    if (force) following = true;
    if (distanceFromTail() <= tolerance()) following = true;
    if (!following) return;
    log.style.setProperty('--net-tail-gap', '0px');
    log.scrollTop = log.scrollHeight;
    const top = log.getBoundingClientRect().top, bottom = top + log.clientHeight, lines = [];
    for (const node of log.querySelectorAll('p,header')) {
      const range = child.createRange(); range.selectNodeContents(node);
      for (const rect of range.getClientRects()) if (rect.bottom > top && rect.top < bottom) lines.push(rect);
    }
    if (lines[0]?.top < top) {
      const next = lines.find(rect => rect.top >= top);
      if (next) {
        log.style.setProperty('--net-tail-gap', `${next.top - top}px`);
        log.scrollTop = log.scrollHeight;
      }
    }
  };
  const geometry = (force = false) => {
    if (disposed || !child.defaultView.getComputedStyle) return;
    const style = child.defaultView.getComputedStyle(log), clearance = parseFloat(style.fontSize) / 2;
    const frameStyle = child.defaultView.getComputedStyle(wrapper);
    const borders = (parseFloat(frameStyle.borderTopWidth) || 0) + (parseFloat(frameStyle.borderBottomWidth) || 0);
    wrapper.style.setProperty('--net-clearance', `${clearance}px`);
    wrapper.style.setProperty('--net-log-font', style.fontSize);
    const gateStyle = child.defaultView.getComputedStyle(gate), gateHeight = gate.getBoundingClientRect().height;
    const gateSpace = gateHeight ? gateHeight + (parseFloat(gateStyle.marginTop) || 0) + (parseFloat(gateStyle.marginBottom) || 0) : 0;
    const lastTurn = log.querySelector('.net-turn:last-of-type');
    const turnGap = lastTurn ? parseFloat(child.defaultView.getComputedStyle(lastTurn).marginBottom) || 0 : 0;
    // Reserve readable space for a speaker, current text line and the cursor.
    const minimum = parseFloat(style.lineHeight) * 3 + turnGap + clearance * 2 + borders + gateSpace;
    wrapper.style.setProperty('--net-log-min', `${minimum}px`);
    for (const figure of child.querySelectorAll('.net-peers figure')) {
      const panel = figure.querySelector('.net-portrait'), border = parseFloat(child.defaultView.getComputedStyle(panel).borderTopWidth);
      const height = panel.getBoundingClientRect().height;
      if (!height || !figure.clientWidth) continue;
      figure.style.setProperty('--net-canvas-width', `${figure.getBoundingClientRect().width - border * 2}px`);
      figure.style.setProperty('--net-face-width', `${Math.min(figure.getBoundingClientRect().width, Math.max(0, height - border * 2) * 4 / 3 + border * 2)}px`);
    }
    const fixed = [...terminal.shell.children].filter(node => node !== wrapper).reduce((sum, node) => {
      const s = child.defaultView.getComputedStyle(node);
      return sum + node.getBoundingClientRect().height + (parseFloat(s.marginTop) || 0) + (parseFloat(s.marginBottom) || 0);
    }, 0);
    terminal.shell.style.setProperty('--net-shell-min', `${fixed + minimum}px`);
    alignTail(force); lastHeight = log.clientHeight;
  };
  const sync = () => {
    if (disposed) return;
    const phaseChanged = terminal.phase !== lastPhase; lastPhase = terminal.phase;
    const next = ['boot', 'preparing', 'connection', 'connecting'].includes(terminal.phase);
    child.body.classList.toggle('net-incoming', next);
    child.body.classList.toggle('net-normal', !win.maximized);
    if (next !== incoming) {
      incoming = next;
      const label = next ? 'latticeOS // INCOMING COMMUNICATION' : originalTitle;
      title.textContent = label; manager.apps[NET_ID].title = label;
      if (taskLabel) taskLabel.textContent = next ? 'INCOMING COMMUNICATION' : manager.apps[NET_ID].task;
      win.task.setAttribute('aria-label', `Show ${label}`);
    }
    geometry(phaseChanged);
  };
  const observer = new child.defaultView.MutationObserver(sync);
  observer.observe(terminal.status, { childList: true, characterData: true, subtree: true });
  observer.observe(log, { childList: true, characterData: true, subtree: true });
  observer.observe(terminal.shell, { attributes: true, attributeFilter: ['hidden'] });
  const chromeObserver = new view.MutationObserver(sync);
  chromeObserver.observe(win.el, { attributes: true, attributeFilter: ['class'] });
  const resizeObserver = new view.ResizeObserver(() => geometry()); resizeObserver.observe(win.el);
  sync();
  return { destroy() {
    if (disposed) return; disposed = true;
    observer.disconnect(); chromeObserver.disconnect(); resizeObserver.disconnect();
    child.body.classList.remove('net-incoming', 'net-normal');
    log.removeEventListener('scroll', onScroll);
    log.style.removeProperty('--net-tail-gap'); wrapper.before(log);
    gateParent.insertBefore(gate, gateNext?.parentNode === gateParent ? gateNext : null); wrapper.remove();
    for (const figure of child.querySelectorAll('.net-peers figure')) {
      figure.style.removeProperty('--net-canvas-width'); figure.style.removeProperty('--net-face-width');
    }
    terminal.shell.style.removeProperty('--net-shell-min');
    manager.apps[NET_ID].title = originalTitle; title.textContent = originalTitle;
    if (taskLabel) taskLabel.textContent = manager.apps[NET_ID].task;
    win.task.setAttribute('aria-label', `Show ${originalTitle}`);
  } };
}

export function installFiles(desktop, manager) {
  const document = desktop.ownerDocument;
  const view = document.defaultView;
  manager.apps[FILES_ID] = {
    title: "FILES", task: "FILES", contentClass: "files-content",
    content: () => `<button type="button" class="desktop-icon files-disk" disabled data-net-open data-open="${NET_ID}" aria-label="CANAAN LATTICE//NET"><svg viewBox="0 0 48 64" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="miter"><path d="M3 2h42v60H3z"/><circle cx="24" cy="23" r="17"/><circle cx="24" cy="23" r="5"/><path d="M10 50l25-17-17 25z"/><circle cx="13" cy="52" r="5"/><circle cx="13" cy="52" r="2"/><path d="M29 55l11-10v12H29z"/><path d="M7 6h2v2H7zM39 6h2v2h-2zM7 56h2v2H7zM39 56h2v2h-2z"/></g></svg><span>CANAAN<br>LATTICE//NET</span></button>`,
  };
  manager.apps[NET_ID] = {
    title: "latticeOS // LATTICE NET", task: "LATTICE NET", contentClass: "lattice-net-content",
    content: () => '<iframe data-net-frame title="LATTICE NET terminal" allow="autoplay"></iframe>',
  };
  const frame = () => manager.windows.get(NET_ID)?.el.querySelector("[data-net-frame]");
  let preparedFrame = null;
  let slides = null, slideDocument = null, presentation = null;
  const clearSlides = () => { presentation?.destroy(); presentation = null; slides?.destroy(); slides = null; slideDocument = null; };
  const ready = () => {
    const available = frame()?.dataset.netReady === "true" && !!frame()?.contentWindow?.latticeNet;
    for (const button of desktop.querySelectorAll("[data-net-open]")) button.disabled = !available;
  };
  const markReady = event => {
    if (!event.detail || event.detail !== event.currentTarget.contentDocument) return;
    if (manager.windows.get(NET_ID)?.open && slideDocument !== event.detail) {
      clearSlides(); slideDocument = event.detail;
      slides = installNetSlides(desktop, manager, event.detail);
      presentation = installNetPresentation(desktop, manager, event.currentTarget);
    }
    event.currentTarget.dataset.netReady = "true";
    ready();
  };
  const prepare = () => {
    const win = manager.windows.get(NET_ID) || manager.create(NET_ID);
    if (!win.open) { win.el.hidden = true; win.task.hidden = true; }
    const target = frame();
    if (preparedFrame !== target) {
      preparedFrame = target;
      target.addEventListener("lattice-net-ready", markReady);
    }
    if (!target.getAttribute("src")) {
      target.dataset.netReady = "false";
      target.src = TERMINAL_PATH + "?managed&standby";
    }
    ready();
  };
  const launch = event => {
    if (!event.target.closest("[data-net-open]")) return;
    const terminal = frame()?.contentWindow?.latticeNet;
    if (frame()?.dataset.netReady !== "true" || !terminal) return;
    // Exactly the existing Reset initialization, synchronously in CANAAN's click.
    // The frame/audio already exist, so Safari can associate them with this gesture.
    if (terminal.phase === "closed") terminal.start();
    manager.open(NET_ID, { keyboard: event.detail === 0 });
  };
  const opened = event => {
    if (event.detail.id === FILES_ID) prepare();
    if (event.detail.id === NET_ID && frame()?.dataset.netReady === "true")
      markReady({ detail: frame().contentDocument, currentTarget: frame() });
  };
  const closed = event => {
    if (event.detail.id === NET_ID) {
      clearSlides();
      frame().dataset.netReady = "false";
      frame()?.contentWindow?.latticeNet?.close();
      frame()?.removeAttribute("src");
      if (manager.windows.get(FILES_ID)?.open) prepare();
    } else if (event.detail.id === FILES_ID && !manager.windows.get(NET_ID)?.open) {
      clearSlides();
      if (frame()) frame().dataset.netReady = "false";
      frame()?.removeAttribute("src");
    }
    ready();
  };
  desktop.addEventListener("click", launch);
  desktop.addEventListener("windowopened", opened);
  desktop.addEventListener("windowclosed", closed);
  const style = document.createElement("link");
  style.rel = "stylesheet";
  style.href = new URL("../files.css", import.meta.url).href;
  document.head.append(style);

  const admin = desktop.querySelector(".system-admin-icon");
  const icon = document.createElement("button");
  icon.type = "button";
  icon.className = "desktop-icon files-icon";
  icon.dataset.open = FILES_ID;
  icon.title = "Open FILES";
  icon.innerHTML = '<svg viewBox="0 0 24 20" aria-hidden="true"><use href="#folder-icon"/></svg><span>FILES</span>';
  admin.after(icon);
  const open = event => manager.open(FILES_ID, { keyboard: event.detail === 0 });
  icon.addEventListener("click", open);

  const stabilize = document.querySelector("[data-stabilize-lattice]");
  const reset = () => {
    for (const id of [NET_ID, FILES_ID]) {
    const win = manager.windows.get(id);
    if (!win) continue;
    win.maximized = win.floating = win.previousFloating = false;
    win.previousRect = null;
    win.rect = manager.fitWindowRect(manager.defaultRect(id), false);
    manager.updateMaximizeButton(win);
    manager.applyRect(win);
    if (win.open) manager.close(id);
    }
  };
  stabilize?.addEventListener("click", reset);

  const position = () => {
    const gap = (Number.parseFloat(view.getComputedStyle?.(admin)?.fontSize) || 0) / 2;
    const left = (admin.offsetLeft || 0) + (admin.offsetWidth || 0) + gap;
    const fits = left + (icon.offsetWidth || 0) <= desktop.clientWidth;
    icon.style.insetInlineStart = `${fits ? left : admin.offsetLeft || 0}px`;
    icon.style.insetBlockStart = `${(admin.offsetTop || 0) + (fits ? 0 : (admin.offsetHeight || 0) + gap)}px`;
  };
  const observer = new ResizeObserver(position);
  for (const element of [admin, icon, desktop]) observer.observe(element);
  position();

  return { icon, prepare, destroy() { clearSlides(); observer.disconnect(); frame()?.contentWindow?.latticeNet?.close(); frame()?.removeAttribute("src"); preparedFrame?.removeEventListener("lattice-net-ready", markReady); desktop.removeEventListener("click", launch); desktop.removeEventListener("windowopened", opened); desktop.removeEventListener("windowclosed", closed); stabilize?.removeEventListener("click", reset); icon.removeEventListener("click", open); icon.remove(); style.remove(); } };
}
