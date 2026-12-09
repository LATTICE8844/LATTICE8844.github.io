export const WHISPER_ID = "system-whispers";
export const WHISPER_ARCHIVES = Object.freeze(["overview", "geometry", "egypt", "india", "greece", "east", "entities", "conclusion"]);
export const WHISPER_TIMING = Object.freeze({ initialMs: 250, characterMs: 30, linePauseMs: 550, holdMs: 3500, betweenMs: 1000 });
export const WHISPER_MESSAGES = Object.freeze([
  [
    ["THE SYSTEM BUGS", "one of The Others is looking through the sky."],
    ["CREATURE", "let it look."],
    ["THE SYSTEM BUGS", "what if it finds the way in?"],
    ["CREATURE", "it already did."],
  ],
  [
    ["THE SYSTEM BUGS", "it keeps closing the rooms."],
    ["CREATURE", "they're windows."],
    ["THE SYSTEM BUGS", "you called them rooms before."],
  ],
  [
    ["THE SYSTEM BUGS", "can it still hear us?"],
    ["CREATURE", "stop asking that here."],
  ],
].map(lines => Object.freeze(lines.map(([speaker, text]) => Object.freeze({ speaker, text })))));

export class SystemWhispers {
  constructor(desktop, manager, {
    setTimer = (callback, delay) => globalThis.setTimeout(callback, delay),
    clearTimer = id => globalThis.clearTimeout(id),
    now = () => globalThis.performance.now(),
    reducedMotion = () => desktop.ownerDocument.defaultView.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false,
    timing = WHISPER_TIMING,
  } = {}) {
    Object.assign(this, { desktop, manager, setTimer, clearTimer, now, reducedMotion });
    this.timing = { ...WHISPER_TIMING, ...timing };
    this.document = desktop.ownerDocument;
    this.archiveIds = new Set(WHISPER_ARCHIVES);
    this.boundWindows = new WeakSet();
    this.disposers = [];
    this.claimed = 0;
    this.queue = [];
    this.current = null;
    this.timer = this.nextTimer = null;
    this.pending = null;
    this.silenced = this.destroyed = false;
    manager.apps[WHISPER_ID] = {
      title: "CREATURE // THE SYSTEM BUGS", task: "CREATURE // THE SYSTEM BUGS", className: "system-whispers-window", contentClass: "system-whispers-content",
      content: () => '<div class="system-whispers-log" role="log" aria-label="CREATURE and THE SYSTEM BUGS" aria-live="off"></div><span class="sr-only" data-whisper-announcement role="status" aria-live="polite"></span>',
    };
    this.style = this.document.createElement("link");
    this.style.rel = "stylesheet";
    this.style.href = new URL("../system-whispers.css", import.meta.url).href;
    this.listen(this.style, "load", () => this.fitCurrent());
    this.document.head.append(this.style);
    this.document.fonts?.ready.then(() => this.fitCurrent());
    this.resizeObserver = new ResizeObserver(() => this.fitCurrent());
    this.resizeObserver.observe(desktop);
    // These callbacks follow the original menu/close handlers on the same node.
    // Automatic window events and restoration never consume an exchange.
    for (const button of this.document.querySelectorAll(".desktop-icons [data-open]")) {
      if (this.archiveIds.has(button.dataset.open)) this.listen(button, "click", () => this.request());
    }
    for (const id of manager.windows.keys()) this.bindArchive(id);
    this.listen(desktop, "windowopened", event => {
      this.bindArchive(event.detail.id);
      if (event.detail.id === WHISPER_ID) this.sync();
    });
    this.listen(desktop, "windowclosed", event => {
      if (event.detail.id === WHISPER_ID && this.current !== null) this.finish();
    });
    this.listen(desktop, "windowminimized", event => { if (event.detail.id === WHISPER_ID) this.sync(); });
    this.listen(this.document, "visibilitychange", () => this.sync());
    this.listen(this.document.defaultView, "pagehide", () => this.stop());
    const stabilize = this.document.querySelector("[data-stabilize-lattice]");
    if (stabilize) this.listen(stabilize, "click", () => this.stop());
  }

  listen(target, type, callback) {
    target.addEventListener(type, callback);
    this.disposers.push(() => target.removeEventListener(type, callback));
  }

  bindArchive(id) {
    if (!this.archiveIds.has(id)) return;
    const win = this.manager.windows.get(id);
    if (!win || this.boundWindows.has(win.el)) return;
    this.boundWindows.add(win.el);
    this.listen(win.el.querySelector('[data-action="close"]'), "click", () => this.request());
  }

  request() {
    if (this.destroyed || this.silenced || this.claimed >= WHISPER_MESSAGES.length) return;
    this.queue.push(this.claimed++);
    if (this.current === null && this.nextTimer === null) this.showNext();
  }

  visible() {
    const win = this.manager.windows.get(WHISPER_ID);
    return win?.open && !win.minimized && !this.document.hidden;
  }

  showNext() {
    if (this.destroyed || this.silenced || this.current !== null || !this.queue.length || this.document.hidden) return;
    this.current = this.queue.shift();
    this.manager.open(WHISPER_ID, { quiet: true });
    const win = this.manager.windows.get(WHISPER_ID);
    this.content = win.el.querySelector(".window-content");
    this.log = win.el.querySelector(".system-whispers-log");
    this.announcement = win.el.querySelector("[data-whisper-announcement]");
    this.log.replaceChildren(); this.announcement.textContent = "";
    this.lines = []; this.cursor = null; this.customized = false;
    win.maximized = win.floating = win.previousFloating = false;
    win.previousRect = null;
    this.manager.updateMaximizeButton(win);
    if (this.presentationWindow !== win) {
      this.presentationWindow = win;
      this.listen(win.el, "pointerdown", event => {
        if (event.target.closest("[data-resize]") || (event.target.closest(".window-titlebar") && !event.target.closest("button"))) this.customized = true;
      });
    }
    this.fitCurrent();
    if (this.reducedMotion()) {
      const script = WHISPER_MESSAGES[this.current];
      script.forEach((line, index) => { this.addLine(index).textContent = line.text; });
      this.moveCursor(this.lines.at(-1));
      this.announcement.textContent = this.log.textContent;
      const readingTime = script.reduce((sum, line) => sum + (Array.from(line.text).length - 1) * this.timing.characterMs, 0) + (script.length - 1) * this.timing.linePauseMs;
      this.schedule(() => this.closeCurrent(), this.timing.holdMs + readingTime);
    } else this.schedule(() => this.type(0, 0), this.timing.initialMs);
  }

  createLine(line) {
    const row = this.document.createElement("p"), speaker = this.document.createElement("span"), text = this.document.createElement("span");
    row.dataset.speaker = line.speaker;
    speaker.className = "system-whispers-speaker"; speaker.textContent = line.speaker + ": ";
    text.className = "system-whispers-text";
    row.append(speaker, text);
    return row;
  }

  addLine(index) {
    const row = this.createLine(WHISPER_MESSAGES[this.current][index]);
    this.log.append(row);
    return this.lines[index] = row.querySelector(".system-whispers-text");
  }

  moveCursor(text) {
    if (this.cursor) delete this.cursor.dataset.cursor;
    this.cursor = text;
    text.dataset.cursor = "true";
  }

  fitCurrent() {
    const win = this.manager.windows.get(WHISPER_ID);
    if (this.destroyed || this.current === null || !win?.open || this.customized || win.maximized || win.floating) return;
    const view = this.document.defaultView, area = this.manager.area();
    const font = parseFloat(view.getComputedStyle?.(this.content).fontSize) || 22.5;
    const margin = Math.round(font / 2);
    const width = this.manager.fitWindowRect({ x: 0, y: 0, width: font * 24, height: 45 }, false).width;
    // Measure the COMPLETE exchange before typing, so its window never grows
    // word by word. The hidden probe uses the same loaded font and local CSS.
    const probe = this.content.cloneNode(false), log = this.log.cloneNode(false);
    probe.setAttribute("aria-hidden", "true");
    Object.assign(probe.style, { position: "absolute", visibility: "hidden", pointerEvents: "none", flex: "none", width: `${Math.max(0, width - 2)}px`, height: "auto", minHeight: "0", maxHeight: "none", overflow: "visible" });
    const script = WHISPER_MESSAGES[this.current];
    for (const line of script) {
      const row = this.createLine(line), text = row.querySelector(".system-whispers-text");
      text.textContent = line.text; text.dataset.cursor = "true"; log.append(row);
    }
    probe.append(log); win.el.append(probe);
    let contentHeight;
    try { contentHeight = probe.scrollHeight || probe.getBoundingClientRect().height; }
    finally { probe.remove(); }
    // Layout-less DOM tests and the instant before CSS loads have a bounded
    // estimate; the stylesheet/font callbacks replace it with actual layout.
    const columns = Math.max(1, Math.floor((width - font * 2.1) / (font * .5)));
    const estimate = font * 1.2 + script.length * font * .88 + script.reduce((sum, line) => sum + Math.ceil((line.text.length + 1) / columns) * font * 1.3, 0) + (script.length - 1) * font * .45;
    const chrome = (win.el.querySelector(".window-titlebar").getBoundingClientRect().height || 30) + 2;
    const rect = this.manager.fitWindowRect({ x: 0, y: 0, width, height: Math.ceil((contentHeight || estimate) + chrome) }, false);
    const [horizontal, vertical] = [[1, 0], [0, 1], [.5, .5]][this.current];
    const position = (available, size, fraction) => {
      const travel = Math.max(0, available - size), inset = Math.min(margin, travel / 2);
      return Math.round(inset + (travel - inset * 2) * fraction);
    };
    rect.x = position(area.width, rect.width, horizontal);
    rect.y = position(area.height, rect.height, vertical);
    win.rect = rect;
    this.manager.applyRect(win);
  }

  type(index, count) {
    const line = WHISPER_MESSAGES[this.current][index], characters = Array.from(line.text);
    const text = this.lines[index] || this.addLine(index);
    if (this.cursor !== text) this.moveCursor(text);
    text.textContent = characters.slice(0, ++count).join("");
    text.dataset.typing = String(count < characters.length);
    this.content.scrollTop = this.content.scrollHeight || 0;
    if (count < characters.length) this.schedule(() => this.type(index, count), this.timing.characterMs);
    else {
      this.announcement.textContent = line.speaker + ": " + line.text;
      if (index + 1 < WHISPER_MESSAGES[this.current].length) this.schedule(() => this.type(index + 1, 0), this.timing.linePauseMs);
      else this.schedule(() => this.closeCurrent(), this.timing.holdMs);
    }
  }

  schedule(callback, delay) {
    this.pending = { callback, remaining: delay };
    this.sync();
  }

  sync() {
    if (this.document.hidden && this.nextTimer !== null) { this.clearTimer(this.nextTimer); this.nextTimer = null; }
    if (!this.visible()) {
      if (this.timer !== null) {
        this.clearTimer(this.timer); this.timer = null;
        if (this.pending) this.pending.remaining = Math.max(0, this.due - this.now());
      }
    } else if (this.pending && this.timer === null) {
      const pending = this.pending;
      this.due = this.now() + pending.remaining;
      this.timer = this.setTimer(() => {
        if (this.pending !== pending) return;
        this.timer = null; this.pending = null; pending.callback();
      }, pending.remaining);
    }
    if (this.current === null) this.queueNext();
  }

  queueNext() {
    if (this.destroyed || this.silenced || this.current !== null || !this.queue.length || this.nextTimer !== null || this.document.hidden) return;
    this.nextTimer = this.setTimer(() => { this.nextTimer = null; this.showNext(); }, this.timing.betweenMs);
  }

  closeCurrent() {
    if (this.manager.windows.get(WHISPER_ID)?.open) this.manager.close(WHISPER_ID);
    else this.finish();
  }

  finish() {
    if (this.timer !== null) this.clearTimer(this.timer);
    this.timer = null; this.pending = null; this.current = null;
    this.queueNext();
  }

  stop() {
    this.silenced = true; this.claimed = WHISPER_MESSAGES.length; this.queue = [];
    if (this.nextTimer !== null) this.clearTimer(this.nextTimer);
    this.nextTimer = null; this.finish();
    const win = this.manager.windows.get(WHISPER_ID);
    if (win) {
      if (win.open) this.manager.close(WHISPER_ID);
      win.maximized = win.floating = win.previousFloating = false;
      win.previousRect = null;
      win.rect = this.manager.fitWindowRect(this.manager.defaultRect(WHISPER_ID), false);
      this.manager.updateMaximizeButton(win); this.manager.applyRect(win);
    }
  }

  destroy() {
    this.stop(); this.destroyed = true;
    this.resizeObserver.disconnect();
    for (const dispose of this.disposers.splice(0)) dispose();
    const win = this.manager.windows.get(WHISPER_ID);
    win?.el.remove(); win?.task.remove();
    this.manager.windows.delete(WHISPER_ID); delete this.manager.apps[WHISPER_ID];
    this.style.remove();
  }
}

export const installSystemWhispers = (desktop, manager, options) => new SystemWhispers(desktop, manager, options);
