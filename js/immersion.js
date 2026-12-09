import { DiagnosticMonitor, monitorMarkup } from "./diagnostics.js";
import { decorateArchiveWindow, restoreArchiveWindow, beginArchiveDisturbance, endArchiveDisturbance, archiveWindowIsExposed } from "./window-signals.js";

const EFFECTS_KEY = "latticeos.effects";
const interferenceGlyphs = "01/_:<>";
export const SIGNAL_GROUPS = Object.freeze([
  { id: "a", apps: ["overview", "egypt", "east"], first: 900 },
  { id: "b", apps: ["geometry", "india", "conclusion"], first: 3900 },
  { id: "c", apps: ["entities", "greece"], first: 6900 },
]);
export const SIGNAL_DURATION = 1480;

export class Immersion {
  constructor(desktop, {
    random = Math.random,
    setTimer = (callback, delay) => globalThis.setTimeout(callback, delay),
    clearTimer = timer => globalThis.clearTimeout(timer),
    media,
    storage,
  } = {}) {
    Object.assign(this, { desktop, random, setTimer, clearTimer });
    this.document = desktop.ownerDocument;
    this.root = this.document.documentElement;
    this.button = this.document.querySelector("[data-effects-toggle]");
    this.media = media || window.matchMedia?.("(prefers-reduced-motion: reduce)") || { matches: false };
    this.enabled = true;
    try {
      this.storage = storage === undefined ? window.localStorage : storage;
    } catch { /* A blocked storage API must not prevent desktop startup. */ }
    this.groups = SIGNAL_GROUPS.map(group => ({ ...group, timer: null, cycles: 0 }));
    this.recoveryTimer = null;
    this.phaseTimer = null;
    this.monitor = null;
    this.faultSurface = null;
    this.faultSurfaces = [];
    this.faultGroup = null;
    this.faultLabels = [];
    this.destroyed = false;
    this.stabilized = false;
    this.onToggle = () => this.setEnabled(!this.enabled);
    this.onChange = () => this.sync();
    this.button?.addEventListener("click", this.onToggle);
    this.document.addEventListener("visibilitychange", this.onChange);
    for (const event of ["windowopened", "windowclosed", "windowminimized"]) desktop.addEventListener(event, this.onChange);
    if (this.media.addEventListener) this.media.addEventListener("change", this.onChange);
    else this.media.addListener?.(this.onChange);
    this.sync();
  }

  attach(id, content) {
    decorateArchiveWindow(id, content);
    if (id !== "monitor") return;
    this.monitor = new DiagnosticMonitor(content, {
      isActive: () => this.active && !content.closest(".app-window").hidden,
      readWindows: () => this.desktop.querySelectorAll(".app-window:not([hidden])").length,
      random: this.random,
      setTimer: this.setTimer,
      clearTimer: this.clearTimer,
    });
  }

  setEnabled(enabled) {
    if (enabled && this.stabilized) {
      this.stabilized = false;
      this.root.removeAttribute("data-stabilized");
      for (const [id, win] of this.manager?.windows || []) decorateArchiveWindow(id, win.el.querySelector(".window-content"));
    }
    this.enabled = enabled;
    try { this.storage?.setItem(EFFECTS_KEY, enabled ? "on" : "off"); } catch { /* Session-only fallback. */ }
    this.sync();
  }

  sync() {
    this.active = !this.destroyed && this.enabled && !this.media.matches && !this.document.hidden;
    this.root.dataset.effects = this.active ? "on" : "off";
    if (this.button) {
      this.button.disabled = !!this.media.matches;
      this.button.textContent = this.media.matches ? "FX QUIET" : this.enabled ? "FX OFF" : "FX ON";
      this.button.setAttribute("aria-pressed", String(this.enabled && !this.media.matches));
      this.button.setAttribute("aria-label", this.enabled ? "Turn repeating archive effects off" : "Turn repeating archive effects on");
      this.button.title = this.media.matches ? "Your device requests reduced motion" : this.button.getAttribute("aria-label");
    }
    if (!this.active) {
      for (const group of this.groups) {
        this.clearTimer(group.timer);
        group.timer = null;
      }
      this.recover(false);
    } else {
      if (this.faultSurfaces.some(surface => surface.closest("[hidden]"))) this.recover(false);
      for (const group of this.groups) {
        if (group.timer === null) this.schedule(group, group.first + this.random() * 650);
      }
    }
    this.monitor?.sync();
  }

  schedule(group, delay = 15000 + this.random() * 10000) {
    this.clearTimer(group.timer);
    group.timer = null;
    if (this.active) group.timer = this.setTimer(() => {
      group.timer = null;
      this.disturb(group);
    }, delay);
  }

  disturb(group) {
    if (!this.active) return false;
    const visible = [...this.desktop.querySelectorAll("[data-signal-surface]")].filter(surface => !surface.closest('[data-app="player"], [data-app="monitor"]') && archiveWindowIsExposed(surface));
    group ||= this.groups.find(candidate => visible.some(surface => candidate.apps.includes(surface.closest('.app-window')?.dataset.app)));
    if (!group) return false;
    this.clearTimer(group.timer);
    group.timer = null;
    if (this.faultSurface || this.document.body.classList.contains("is-dragging")) {
      this.schedule(group, 500 + this.random() * 500);
      return false;
    }
    this.faultSurfaces = visible.filter(surface => group.apps.includes(surface.closest('.app-window')?.dataset.app));
    if (!this.faultSurfaces.length) {
      this.schedule(group, 1800 + this.random() * 1000);
      return false;
    }
    this.faultGroup = group.id;
    this.faultSurface = this.faultSurfaces[0];
    group.cycles++;
    const pattern = Math.floor(this.random() * 3);
    for (const surface of this.faultSurfaces) {
      beginArchiveDisturbance(surface, pattern);
      surface.classList.add("is-signal-fault");
    }
    // Each group keeps its own clock; another group's recovery cannot reset it.
    this.schedule(group);
    const localLabel = this.faultSurface.closest(".window-content")?.querySelector("[data-signal-label]");
    const systemLabel = this.document.querySelector(".taskbar-status [data-signal-label]") || this.document.querySelector(".sidebar-footer [data-signal-label]");
    this.faultLabels = [...new Set([localLabel, systemLabel].filter(Boolean))].map(element => ({ element, text: element.textContent, scrambled: null }));
    const scramble = () => {
      for (const label of this.faultLabels) {
        const { element, text } = label;
        label.scrambled = [...text].map((letter, i) => letter !== " " && i % 3 === 1 ? interferenceGlyphs[Math.floor(this.random() * interferenceGlyphs.length)] : letter).join("");
        element.textContent = label.scrambled;
        element.classList.add("is-signal-text");
      }
    };
    scramble();
    this.phaseTimer = this.setTimer(scramble, 180);
    this.monitor?.noteInterference();
    this.recoveryTimer = this.setTimer(() => this.recover(), SIGNAL_DURATION);
    return true;
  }

  recover(reschedule = true) {
    this.clearTimer(this.phaseTimer);
    this.clearTimer(this.recoveryTimer);
    this.phaseTimer = this.recoveryTimer = null;
    for (const surface of this.faultSurfaces) {
      endArchiveDisturbance(surface);
      surface.classList.remove("is-signal-fault");
    }
    this.faultSurfaces = [];
    this.faultSurface = null;
    this.faultGroup = null;
    for (const { element, text, scrambled } of this.faultLabels) {
      if (element.textContent === scrambled) element.textContent = text;
      element.classList.remove("is-signal-text");
    }
    this.faultLabels = [];
  }

  destroy() {
    this.destroyed = true;
    this.sync();
    this.monitor?.destroy();
    this.button?.removeEventListener("click", this.onToggle);
    this.document.removeEventListener("visibilitychange", this.onChange);
    for (const event of ["windowopened", "windowclosed", "windowminimized"]) this.desktop.removeEventListener(event, this.onChange);
    if (this.media.removeEventListener) this.media.removeEventListener("change", this.onChange);
    else this.media.removeListener?.(this.onChange);
  }

  stabilize() {
    this.setEnabled(false);
    this.stabilized = true;
    this.root.dataset.stabilized = "true";
    if (!this.manager) return;
    for (const win of this.manager.windows.values()) restoreArchiveWindow(win.el.querySelector(".window-content"));
    this.manager.close("monitor");
    const narrow = this.desktop.clientWidth < 650;
    for (const id of ["overview", "geometry", "entities", "egypt", "india", "greece", "east", "conclusion"]) {
      let win = this.manager.windows.get(id);
      if (!win && (narrow && id !== "overview")) continue;
      win ||= this.manager.create(id);
      win.maximized = false;
      win.floating = false;
      win.previousRect = null;
      win.previousFloating = false;
      win.rect = this.manager.fitWindowRect(this.manager.defaultRect(id), false);
      this.manager.updateMaximizeButton(win);
      this.manager.applyRect(win);
      if (!narrow || id === "overview") this.manager.open(id, { quiet: true });
      else this.manager.close(id);
    }
    this.manager.focus("overview");
  }
}

// The desktop is already running before this optional module is imported.
export function startImmersion(desktop, manager) {
  manager.apps.monitor = {
    title: "Creature",
    task: "Creature",
    contentClass: "monitor-content",
    className: "monitor-window",
    content: monitorMarkup,
  };
  const immersion = new Immersion(desktop);
  immersion.manager = manager;
  for (const [id, win] of manager.windows) immersion.attach(id, win.el.querySelector(".window-content"));
  const open = event => {
    const win = manager.windows.get(event.detail.id);
    if (win && !immersion.stabilized) {
      // Existing media is initialized by the desktop before artwork is decorated.
      decorateArchiveWindow(win.id, win.el.querySelector(".window-content"));
    }
  };
  desktop.addEventListener("windowopened", open);
  const stabilizeButton = desktop.ownerDocument.querySelector("[data-stabilize-lattice]");
  const stabilize = () => immersion.stabilize();
  stabilizeButton?.addEventListener("click", stabilize);
  const destroy = immersion.destroy.bind(immersion);
  immersion.destroy = () => {
    desktop.removeEventListener("windowopened", open);
    stabilizeButton?.removeEventListener("click", stabilize);
    destroy();
  };
  const focused = manager.focused;
  const bottom = Math.min(...[...manager.windows.values()].map(win => Number(win.el.style.zIndex)));
  manager.open("monitor", { quiet: true });
  immersion.attach("monitor", manager.windows.get("monitor").el.querySelector(".window-content"));
  manager.windows.get("monitor").el.style.zIndex = String(Math.max(1, bottom - 1));
  if (focused) manager.focus(focused);
  for (const button of desktop.ownerDocument.querySelectorAll('[data-open="monitor"], [data-effects-toggle], [data-stabilize-lattice]')) button.disabled = false;
  immersion.sync();
  return immersion;
}
