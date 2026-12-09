export const OLD_WAYS_ID = "old-ways";
export const OLD_WAYS_MESSAGES = Object.freeze([
  "Before you enter, ask yourself: If something here recognizes you, will you recognize it back?",
  "Can you ever return to a place that no longer remembers you?",
]);
export const OLD_WAYS_TIMING = Object.freeze({ initialMs: 300, characterMs: 32, paragraphMs: 900, sliderMs: 450 });

// Keep the tab handle until it is secured and navigation is requested. Opening
// directly with noopener/noreferrer returns null even on success, hiding blocks.
export function openOldWays(url, view) {
  let tab;
  try {
    tab = view.open("about:blank", "_blank");
    if (!tab) return false;
    tab.opener = null;
    const policy = tab.document.createElement("meta");
    policy.name = "referrer"; policy.content = "no-referrer";
    tab.document.head.append(policy);
    tab.location.replace(url);
    return true;
  } catch {
    tab?.close();
    return false;
  }
}

export const isOldWaysPhone = view => /iPhone|iPod|Android.*Mobile|Windows Phone/i.test(view.navigator?.userAgent || "") || Boolean(view.matchMedia?.("(max-width: 600px) and (pointer: coarse)")?.matches);

export class LegacyEncounter {
  constructor(desktop, manager, {
    setTimer = (callback, delay) => globalThis.setTimeout(callback, delay),
    clearTimer = id => globalThis.clearTimeout(id),
    now = () => globalThis.performance.now(),
    timing = OLD_WAYS_TIMING,
    reducedMotion = () => desktop.ownerDocument.defaultView.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false,
    navigate = null,
    phone = () => isOldWaysPhone(desktop.ownerDocument.defaultView),
  } = {}) {
    Object.assign(this, { desktop, manager, setTimer, clearTimer, now, reducedMotion, navigate, phone });
    this.timing = { ...OLD_WAYS_TIMING, ...timing };
    this.document = desktop.ownerDocument;
    this.view = this.document.defaultView;
    this.launcher = desktop.querySelector("[data-legacy-site]");
    this.url = this.launcher.dataset.legacyUrl || this.launcher.getAttribute("href");
    this.phase = "idle";
    this.timer = null;
    this.pending = null;
    this.disposers = [];
    manager.apps[OLD_WAYS_ID] = {
      title: "CREATURE", task: "THE OLD WAYS", contentClass: "old-ways-content",
      content: () => `<div class="old-ways-log" role="log" aria-label="Creature message" aria-live="off"><p data-old-line></p><p data-old-line></p></div><span class="sr-only" data-old-announcement role="status" aria-live="polite"></span><section class="old-ways-gate" data-old-gate hidden aria-label="Confirm entering THE OLD WAYS"><div>ARE YOU SURE?</div><div class="old-ways-track"><span class="old-ways-label" aria-hidden="true">SLIDE TO ENTER &gt;&gt;&gt;</span><span class="old-ways-destination" aria-hidden="true"></span><a class="old-ways-ghost" target="_blank" rel="noopener noreferrer" draggable="false" role="slider" tabindex="0" aria-label="Enter THE OLD WAYS; slide right or press Enter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff" d="M8 2h8v2h3v3h2v15h-4v-3h-3v3h-4v-3H7v3H3V7h2V4h3Z"/><path fill="#000" d="M7 8h3v4H7ZM14 8h3v4h-3Z"/></svg><span class="old-ways-tap" aria-hidden="true" hidden>TAP</span></a></div></section>`,
    };
    this.style = this.document.createElement("link");
    this.style.rel = "stylesheet";
    this.style.href = new URL("../legacy-encounter.css", import.meta.url).href;
    this.document.head.append(this.style);
    this.launcher.setAttribute("aria-controls", `window-${OLD_WAYS_ID}`);
    this.listen(this.launcher, "click", event => {
      event.preventDefault(); manager.open(OLD_WAYS_ID, { keyboard: true });
    });
    this.listen(desktop, "windowopened", event => {
      if (event.detail.id !== OLD_WAYS_ID) return;
      if (this.phase === "idle") this.start(); else this.sync();
    });
    this.listen(desktop, "windowclosed", event => { if (event.detail.id === OLD_WAYS_ID) this.reset(); });
    this.listen(desktop, "windowminimized", event => { if (event.detail.id === OLD_WAYS_ID) this.sync(); });
    this.listen(this.document, "visibilitychange", () => this.sync());
    this.listen(this.view, "pagehide", () => this.close());
    const stabilize = this.document.querySelector("[data-stabilize-lattice]");
    if (stabilize) this.listen(stabilize, "click", () => this.close());
  }

  listen(target, type, callback) {
    target.addEventListener(type, callback);
    this.disposers.push(() => target.removeEventListener(type, callback));
  }

  visible() {
    const win = this.manager.windows.get(OLD_WAYS_ID);
    return win?.open && !win.minimized && !this.document.hidden;
  }

  schedule(callback, delay) {
    this.pending = { callback, remaining: delay };
    this.sync();
  }

  sync() {
    if (!this.visible()) {
      if (this.timer !== null) {
        this.clearTimer(this.timer); this.timer = null;
        if (this.pending) this.pending.remaining = Math.max(0, this.due - this.now());
      }
      this.drag = null; this.touchPending = false;
      this.tapPressed = false;
      if (this.handle) this.position(this.phase === "tap" ? 1 : 0);
      return;
    }
    if (!this.pending || this.timer !== null) return;
    const pending = this.pending;
    this.due = this.now() + pending.remaining;
    this.timer = this.setTimer(() => {
      if (this.pending !== pending) return;
      this.timer = null; this.pending = null;
      pending.callback();
    }, pending.remaining);
  }

  start() {
    const win = this.manager.windows.get(OLD_WAYS_ID);
    if (this.boundWindow !== win) {
      this.boundWindow = win;
      win.el.setAttribute("role", "dialog");
      this.lines = [...win.el.querySelectorAll("[data-old-line]")];
      this.announcement = win.el.querySelector("[data-old-announcement]");
      this.gate = win.el.querySelector("[data-old-gate]");
      this.handle = win.el.querySelector("[role=slider]");
      this.track = win.el.querySelector(".old-ways-track");
      this.tapLabel = win.el.querySelector(".old-ways-tap");
      this.sliderLabel = this.handle.getAttribute("aria-label");
      // Prepare the real hyperlink during the stump click, not after a timer.
      this.handle.href = this.url;
      this.bindSlider();
    }
    this.reset();
    this.phase = "typing";
    if (this.reducedMotion()) {
      this.lines.forEach((line, index) => { line.textContent = OLD_WAYS_MESSAGES[index]; });
      this.ready();
    } else this.schedule(() => this.type(0, 0), this.timing.initialMs);
  }

  type(index, count) {
    const characters = Array.from(OLD_WAYS_MESSAGES[index]);
    this.lines[index].textContent = characters.slice(0, ++count).join("");
    this.lines[index].dataset.typing = String(count < characters.length);
    if (count < characters.length) this.schedule(() => this.type(index, count), this.timing.characterMs);
    else {
      this.announcement.textContent = OLD_WAYS_MESSAGES[index];
      if (index + 1 < this.lines.length) this.schedule(() => this.type(index + 1, 0), this.timing.paragraphMs);
      else this.schedule(() => this.ready(), this.timing.sliderMs);
    }
  }

  ready() {
    this.phase = "ready";
    this.gate.hidden = false;
    this.position(0);
    this.announcement.textContent = "ARE YOU SURE? Slide right or press Enter to open THE OLD WAYS in a new tab.";
    if (this.manager.focused === OLD_WAYS_ID && this.visible()) this.handle.focus({ preventScroll: true });
  }

  position(value) {
    this.progress = Math.max(0, Math.min(1, value));
    const distance = Math.max(0, this.track.clientWidth - this.handle.offsetWidth);
    this.handle.style.transform = this.phase === "tap" ? "none" : `translateX(${this.progress * distance}px)`;
    if (this.phase !== "tap") this.handle.setAttribute("aria-valuenow", String(Math.round(this.progress * 100)));
  }

  bindSlider() {
    this.listen(this.handle, "click", event => {
      if (this.phase === "tap" && this.visible() && (this.tapPressed || (event.isTrusted && event.detail === 0))) {
        this.tapPressed = false;
        this.phase = "departing";
        // Leave this real tap's href default action untouched. Only window
        // cleanup waits until after the browser follows the link.
        this.schedule(() => this.close(), 0);
        return;
      }
      // Taps cannot bypass the narrative or slide; only its completion follows
      // the prepared link. Its native default action performs the navigation.
      if (!this.followingLink) event.preventDefault();
    });
    this.listen(this.handle, "pointerdown", event => {
      if (this.phase === "tap") { this.tapPressed = true; return; }
      if (this.phase !== "ready" || event.button !== 0) return;
      event.preventDefault();
      this.touchPending = false;
      this.drag = { id: event.pointerId, x: event.clientX, touch: event.pointerType === "touch" };
      this.handle.setPointerCapture?.(event.pointerId);
    });
    this.listen(this.handle, "pointermove", event => {
      if (this.drag?.id !== event.pointerId) return;
      const distance = this.track.clientWidth - this.handle.offsetWidth;
      this.position(distance > 0 ? (event.clientX - this.drag.x) / distance : 0);
    });
    this.listen(this.handle, "pointerup", event => {
      if (this.phase === "tap") return;
      if (this.drag?.id !== event.pointerId) return;
      const touch = this.drag.touch; this.drag = null;
      if (touch && this.progress >= .92 && this.phone()) { this.enter(true); return; }
      if (touch) { this.touchPending = this.progress >= .92; if (!this.touchPending) this.position(0); return; }
      if (this.progress >= .92) this.enter(); else this.position(0);
    });
    // Follow the prepared hyperlink inside Safari's native touch-ending event.
    this.listen(this.handle, "touchend", () => {
      if (this.phase === "tap") return;
      const complete = this.touchPending || (this.drag?.touch && this.progress >= .92);
      this.drag = null; this.touchPending = false;
      if (complete) this.enter(true); else if (this.phase === "ready") this.position(0);
    });
    for (const type of ["pointercancel", "touchcancel"]) this.listen(this.handle, type, () => {
      this.drag = null; this.touchPending = false; this.tapPressed = false; if (this.phase === "ready") this.position(0);
    });
    this.listen(this.handle, "lostpointercapture", () => {
      this.drag = null; if (!this.touchPending && this.phase === "ready") this.position(0);
    });
    this.listen(this.handle, "keydown", event => {
      if (this.phase === "tap") { if (event.key === "Enter") this.tapPressed = true; return; }
      if (this.phase !== "ready") return;
      if (["Enter", " ", "End"].includes(event.key)) { event.preventDefault(); this.enter(); }
      else if (["ArrowRight", "ArrowLeft", "Home"].includes(event.key)) {
        event.preventDefault(); this.position(event.key === "Home" ? 0 : this.progress + (event.key === "ArrowRight" ? .1 : -.1));
        if (this.progress >= .99) this.enter();
      }
    });
  }

  enter(touch = false) {
    if (this.phase !== "ready" || !this.visible()) return;
    if (touch && this.phone()) {
      this.phase = "tap"; this.tapPressed = false;
      this.drag = null; this.touchPending = false;
      this.position(1); this.gate.dataset.tap = "true"; this.tapLabel.hidden = false;
      this.handle.removeAttribute("role");
      for (const name of ["aria-valuemin", "aria-valuemax", "aria-valuenow"]) this.handle.removeAttribute(name);
      this.handle.setAttribute("aria-label", "Tap the ghost to open THE OLD WAYS in a new tab");
      this.announcement.textContent = "TAP the glowing ghost to open THE OLD WAYS in a new tab.";
      return true;
    }
    this.phase = "departing";
    // Synchronous within the pointer/touch/key interaction; no timer or await.
    try {
      if (this.navigate) {
        if (this.navigate(this.url) === false) throw new Error("Navigation blocked");
      } else if (touch) {
        this.followingLink = true;
        try { this.handle.click(); } finally { this.followingLink = false; }
      } else if (!openOldWays(this.url, this.view)) throw new Error("Navigation blocked");
    } catch {
      this.phase = "ready"; this.position(0);
      this.announcement.textContent = "The old site could not be opened. Please try again.";
      return false;
    }
    this.close();
    return true;
  }

  reset() {
    if (this.timer !== null) this.clearTimer(this.timer);
    this.timer = null; this.pending = null; this.drag = null; this.touchPending = false; this.followingLink = false; this.tapPressed = false; this.phase = "idle";
    if (this.gate) { this.gate.hidden = true; delete this.gate.dataset.tap; }
    if (this.tapLabel) this.tapLabel.hidden = true;
    for (const line of this.lines || []) { line.textContent = ""; delete line.dataset.typing; }
    if (this.announcement) this.announcement.textContent = "";
    if (this.handle) {
      this.handle.setAttribute("role", "slider");
      this.handle.setAttribute("aria-label", this.sliderLabel);
      this.handle.setAttribute("aria-valuemin", "0"); this.handle.setAttribute("aria-valuemax", "100");
      this.position(0);
    }
  }

  close() {
    if (this.manager.windows.get(OLD_WAYS_ID)?.open) this.manager.close(OLD_WAYS_ID);
    else this.reset();
  }

  destroy() {
    this.close();
    for (const dispose of this.disposers.splice(0)) dispose();
    const win = this.manager.windows.get(OLD_WAYS_ID);
    win?.el.remove(); win?.task.remove();
    this.manager.windows.delete(OLD_WAYS_ID); delete this.manager.apps[OLD_WAYS_ID];
    this.style.remove();
  }
}

export const installLegacyEncounter = (desktop, manager, options) => new LegacyEncounter(desktop, manager, options);
