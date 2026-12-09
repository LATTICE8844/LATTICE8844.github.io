import { startSnakeDismissal } from "./admin-snakes.js";

export const ADMIN_ID = "system-admin";
export const CREATURE_ID = "creature-identity";
// All output is predetermined fiction. No device, permission, storage or transport APIs.
export const ADMIN_SCRIPT = Object.freeze([
  ["latticeOS // system admin", 450, "header"],
  ["initializing diagnostics...", 500, "diagnostics"],
  ["enumerating interfaces...", 600, "diagnostics"],
  ["optical device located.", 650, "diagnostics"],
  ["> camera access: granted", 650, "stream"],
  ["establishing stream...", 700, "stream"],
  ["rec ●", 800, "stream"],
  ["capturing subject...", 1800, "capture"],
  ["capture complete.", 650, "capture"],
  ["packaging media...", 750, "transmission"],
  ["encrypting data...", 800, "transmission"],
  ["routing to creature...", 1400, "transmission"],
  ["transmission complete.", 800, "transmission"],
  ["comparing against archived identity...", 2000, "identity"],
  ["> identity mismatch_", 900, "identity"],
].map(([text, wait, group]) => Object.freeze({ text, wait, group })));

export class SystemAdminEncounter {
  constructor(desktop, manager, {
    setTimer = (callback, delay) => globalThis.setTimeout(callback, delay),
    clearTimer = id => globalThis.clearTimeout(id),
    now = () => globalThis.performance.now(),
    media = desktop.ownerDocument.defaultView.matchMedia?.("(prefers-reduced-motion: reduce)"),
    scatter = startSnakeDismissal,
  } = {}) {
    Object.assign(this, { desktop, manager, setTimer, clearTimer, now, scatter });
    this.document = desktop.ownerDocument;
    this.view = this.document.defaultView;
    this.media = media || { matches: false };
    this.phase = "idle";
    this.index = 0;
    this.group = null;
    this.generation = 0;
    this.timer = null;
    this.pending = null;
    this.animation = null;
    this.stabilized = this.document.documentElement.dataset.stabilized === "true";
    this.disposers = [];
    manager.apps[ADMIN_ID] = {
      title: "SYSTEM ADMIN", task: "SYSTEM ADMIN", contentClass: "system-admin-content",
      content: () => '<div class="boot-log system-admin-log"><div class="system-admin-link" data-stage="header" aria-hidden="true"><span>(._.)&gt;</span><span class="system-admin-link-path">............<span class="system-admin-packet">[::]</span></span><span>&lt;\\(._.)/&gt;</span></div><div class="system-admin-transcript" role="log" aria-label="SYSTEM ADMIN terminal" aria-live="polite" aria-relevant="additions" tabindex="0"></div></div>',
    };
    manager.apps[CREATURE_ID] = {
      title: "CREATURE", task: "CREATURE", className: "creature-identity-window",
      contentClass: "creature-identity-content",
      content: () => '<p class="creature-identity-message">YOU\'RE NOT LATTICE GIRL</p><button type="button" class="effects-toggle" data-admin-exit>EXIT</button>',
    };
    if (!this.document.getElementById("system-admin-style")) {
      const link = this.document.createElement("link");
      link.id = "system-admin-style";
      link.rel = "stylesheet";
      link.href = new URL("../system-admin.css", import.meta.url).href;
      this.document.head.append(link);
    }
    this.icon = this.document.createElement("button");
    this.icon.type = "button";
    this.icon.className = "desktop-icon system-admin-icon";
    this.icon.dataset.open = ADMIN_ID;
    this.icon.title = "Open SYSTEM ADMIN";
    this.icon.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h18v16H3zM3 8h18M6 11l3 3-3 3M12 17h5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="miter"/></svg><span>SYSTEM ADMIN</span>';
    desktop.prepend(this.icon);
    this.listen(this.icon, "click", () => {
      this.restart();
      manager.open(ADMIN_ID, { keyboard: true });
    });
    this.listen(desktop, "windowopened", event => this.opened(event.detail.id));
    this.listen(desktop, "windowclosed", event => {
      if (event.detail.id === ADMIN_ID && ["running", "awaiting"].includes(this.phase)) this.reset();
      if (event.detail.id === CREATURE_ID && this.phase !== "scattering") this.returnFocus();
    });
    this.listen(desktop, "windowminimized", () => this.sync());
    this.listen(this.document, "visibilitychange", () => this.sync());
    this.listen(this.view, "pagehide", () => this.reset(true));
    this.listen(this.view, "resize", () => this.animation?.resize());
    const stabilize = this.document.querySelector("[data-stabilize-lattice]");
    if (stabilize) this.listen(stabilize, "click", () => this.reset(true));
    if (this.media.addEventListener) this.listen(this.media, "change", () => this.sync());
    if (this.view.MutationObserver) {
      this.observer = new this.view.MutationObserver(() => this.sync());
      this.observer.observe(this.document.documentElement, { attributes: true, attributeFilter: ["data-effects", "data-stabilized"] });
    }
  }

  listen(target, event, callback) {
    target.addEventListener(event, callback);
    this.disposers.push(() => target.removeEventListener(event, callback));
  }

  visible() {
    const win = this.manager.windows.get(ADMIN_ID);
    return win?.open && !win.minimized && !this.document.hidden;
  }

  motionAllowed() {
    const root = this.document.documentElement;
    return !this.media.matches && !this.document.hidden && root.dataset.effects === "on" && root.dataset.stabilized !== "true";
  }

  opened(id) {
    if (id === ADMIN_ID) {
      if (this.phase === "complete") this.restart();
      if (this.phase === "idle") {
        this.log = this.manager.windows.get(id).el.querySelector("[role=log]");
        this.link = this.log.parentElement.querySelector(".system-admin-link");
        this.log.replaceChildren();
        this.phase = "running";
        this.index = 0;
        this.emit();
      } else this.sync();
    }
    if (id === CREATURE_ID) {
      if (this.phase === "scattering") { this.manager.close(id); return; }
      const button = this.manager.windows.get(id).el.querySelector("[data-admin-exit]");
      if (this.exit !== button) {
        this.exit = button;
        this.listen(button, "click", () => this.dismiss());
      }
      button.focus({ preventScroll: true });
    }
  }

  emit() {
    const entry = ADMIN_SCRIPT[this.index++];
    const separator = this.index === 1 ? "" : this.group === entry.group ? "\n" : "\n\n";
    this.group = entry.group;
    this.link.dataset.stage = entry.group;
    this.link.toggleAttribute("data-delivered", entry.text === "transmission complete." || entry.group === "identity");
    const cursor = this.log.querySelector(".cursor") || this.document.createElement("span");
    cursor.remove();
    cursor.className = "cursor";
    cursor.setAttribute("aria-hidden", "true");
    cursor.textContent = "_";
    this.log.append(this.document.createTextNode(separator + entry.text.replace(/_$/, "")), cursor);
    const content = this.log.closest(".window-content");
    content.scrollTop = content.scrollHeight;
    if (this.index === ADMIN_SCRIPT.length) this.phase = "awaiting";
    this.schedule(() => this.phase === "awaiting" ? this.showCreature() : this.emit(), entry.wait);
  }

  schedule(callback, delay) {
    this.pending = { callback, remaining: delay };
    this.resume();
  }

  resume() {
    if (!this.pending || this.timer !== null || !this.visible()) return;
    const pending = this.pending;
    this.due = this.now() + pending.remaining;
    this.timer = this.setTimer(() => {
      if (this.pending !== pending) return;
      this.timer = null;
      this.pending = null;
      pending.callback();
    }, pending.remaining);
  }

  sync() {
    const stabilized = this.document.documentElement.dataset.stabilized === "true";
    const newlyStabilized = stabilized && !this.stabilized;
    this.stabilized = stabilized;
    if (newlyStabilized) { this.reset(true); return; }
    if (!this.motionAllowed()) this.animation?.cancel();
    if (!this.visible() && this.timer !== null) {
      this.clearTimer(this.timer);
      this.timer = null;
      if (this.pending) this.pending = { ...this.pending, remaining: Math.max(0, this.due - this.now()) };
    } else this.resume();
  }

  showCreature() {
    this.phase = "complete";
    this.manager.close(ADMIN_ID);
    this.manager.open(CREATURE_ID, { keyboard: true });
  }

  restart() {
    this.reset();
    if (this.manager.windows.get(CREATURE_ID)?.open) this.manager.close(CREATURE_ID);
  }

  dismiss() {
    if (this.phase !== "complete") return;
    const win = this.manager.windows.get(CREATURE_ID);
    if (!win?.open || win.minimized) return;
    this.phase = "scattering";
    this.icon.disabled = true;
    const generation = this.generation;
    const finish = () => {
      if (generation !== this.generation) return;
      this.animation = null;
      if (this.phase === "scattering") this.phase = "complete";
      this.exit.disabled = this.icon.disabled = false;
    };
    if (this.motionAllowed()) this.animation = this.scatter(win.el, { onComplete: finish, zIndex: this.manager.zIndex + 1 });
    this.exit.disabled = true;
    this.manager.close(CREATURE_ID);
    this.returnFocus();
    if (!this.animation) finish();
  }

  returnFocus() {
    const admin = this.manager.windows.get(ADMIN_ID);
    if (admin?.open && !admin.minimized) admin.el.focus({ preventScroll: true });
    else {
      this.icon.disabled = false;
      this.icon.focus({ preventScroll: true });
    }
  }

  reset(close = false) {
    this.generation++;
    this.clearTimer(this.timer);
    this.timer = this.pending = null;
    this.phase = "idle";
    this.index = 0;
    this.group = null;
    this.log?.replaceChildren();
    if (this.link) {
      this.link.dataset.stage = "header";
      this.link.removeAttribute("data-delivered");
    }
    this.animation?.cancel();
    this.animation = null;
    this.icon.disabled = false;
    if (this.exit) this.exit.disabled = false;
    if (close) for (const id of [CREATURE_ID, ADMIN_ID]) {
      const win = this.manager.windows.get(id);
      if (!win) continue;
      win.maximized = win.floating = win.previousFloating = false;
      win.previousRect = null;
      win.rect = this.manager.fitWindowRect(this.manager.defaultRect(id), false);
      this.manager.updateMaximizeButton(win);
      this.manager.applyRect(win);
      if (win.open) this.manager.close(id);
    }
  }

  destroy() {
    this.reset(true);
    this.observer?.disconnect();
    this.disposers.forEach(dispose => dispose());
    this.icon.remove();
  }
}

export function installSystemAdmin(desktop, manager, options) {
  return new SystemAdminEncounter(desktop, manager, options);
}
