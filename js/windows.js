import { fitRect, clamp, initialLayout } from "./layout.js";

export class WindowManager {
  constructor(desktop, taskbar, apps, onCreate) {
    this.desktop = desktop;
    this.taskbar = taskbar;
    this.apps = apps;
    this.onCreate = onCreate;
    this.windows = new Map();
    this.zIndex = 10;
    this.focused = null;
    this.announcer = document.querySelector("#announcer");
    this.initialSize = this.area();
    this.osLayout = desktop.closest(".os-layout");
    this.systemTaskbar = taskbar.closest(".taskbar");
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(desktop);
    if (this.osLayout) this.resizeObserver.observe(this.osLayout);
    this.viewportFrame = null;
    const updateViewport = () => {
      cancelAnimationFrame(this.viewportFrame);
      this.viewportFrame = requestAnimationFrame(() => this.resize());
    };
    window.addEventListener("resize", updateViewport);
    document.addEventListener("fullscreenchange", updateViewport);
    document.addEventListener("webkitfullscreenchange", updateViewport);
    window.visualViewport?.addEventListener("resize", updateViewport);
  }

  area() {
    return {
      width: this.desktop.clientWidth,
      height: this.desktop.clientHeight,
    };
  }

  maximizedRect() {
    const bounds = this.osLayout.getBoundingClientRect();
    const taskbarHeight = this.systemTaskbar.getBoundingClientRect().height;
    return {
      x: bounds.left,
      y: bounds.top,
      width: bounds.width,
      height: Math.max(0, bounds.height - taskbarHeight),
    };
  }

  fitWindowRect(rect, floating) {
    if (!floating) return fitRect(rect, this.area());
    const bounds = this.maximizedRect();
    const fitted = fitRect(
      { ...rect, x: rect.x - bounds.x, y: rect.y - bounds.y },
      bounds,
    );
    return { ...fitted, x: fitted.x + bounds.x, y: fitted.y + bounds.y };
  }

  viewportRect(win) {
    if (win.floating || win.maximized) return { ...win.rect };
    const origin = this.desktop.getBoundingClientRect();
    return {
      ...win.rect,
      x: origin.left + win.rect.x,
      y: origin.top + win.rect.y,
    };
  }

  defaultRect(id) {
    const area = this.area();
    if (id === "player") {
      const width = Math.min(620, area.width - 8),
        height = Math.min(568, area.height - 10);
      return {
        x: Math.floor((area.width - width) / 2),
        y: Math.max(4, Math.floor((area.height - height) * 0.32)),
        width,
        height,
      };
    }
    return initialLayout(area.width, area.height)[id];
  }

  create(id) {
    const app = this.apps[id];
    if (!app) return null;
    const el = document.createElement("section");
    el.className = `app-window ${app.className || ""}`;
    el.dataset.app = id;
    el.setAttribute("role", "region");
    el.setAttribute("aria-labelledby", `title-${id}`);
    el.tabIndex = -1;
    el.innerHTML = `<header class="window-titlebar"><span class="window-chevron" aria-hidden="true">&gt;&gt;</span><h3 class="window-title" id="title-${id}">${app.title}</h3><span class="window-title-rule" aria-hidden="true"></span><div class="window-actions"><button class="window-action" data-action="minimize" aria-label="Minimize ${app.title}" title="Minimize">−</button><button class="window-action" data-action="maximize" aria-label="Maximize ${app.title}" title="Maximize"></button><button class="window-action" data-action="close" aria-label="Close ${app.title}" title="Close">×</button></div></header><div class="window-content ${app.contentClass || ""}">${app.content()}</div><div class="window-resize" aria-hidden="true"></div>`;
    el.querySelector(".window-resize").dataset.resize = "se";
    for (const edge of ["n", "s", "e", "w", "nw", "ne", "sw"]) {
      const handle = document.createElement("div");
      handle.className = "window-resize-edge";
      handle.dataset.resize = edge;
      handle.setAttribute("aria-hidden", "true");
      el.append(handle);
    }
    const task = document.createElement("button");
    task.className = "task-button";
    task.innerHTML = `<span class="task-dot" aria-hidden="true"></span><span>${app.task}</span>`;
    task.setAttribute("aria-label", `Show ${app.title}`);
    task.setAttribute("aria-controls", `window-${id}`);
    el.id = `window-${id}`;
    const win = {
      id,
      el,
      task,
      rect: fitRect(this.defaultRect(id), this.area()),
      open: false,
      minimized: false,
      maximized: false,
      floating: false,
      previousRect: null,
      previousFloating: false,
    };
    this.windows.set(id, win);
    this.desktop.append(el);
    this.taskbar.append(task);
    el.addEventListener("pointerdown", () => this.focus(id));
    el.addEventListener("focusin", () => this.focus(id));
    task.addEventListener("click", () => {
      if (this.focused === id && !win.minimized) this.minimize(id);
      else this.open(id, { keyboard: true });
    });
    el.querySelectorAll("[data-action]").forEach((button) =>
      button.addEventListener("click", (e) => {
        e.stopPropagation();
        const action = button.dataset.action;
        if (action === "minimize") this.minimize(id);
        if (action === "maximize") this.maximize(id);
        if (action === "close") this.close(id);
      }),
    );
    const titlebar = el.querySelector(".window-titlebar");
    titlebar.addEventListener("dblclick", (e) => {
      if (!e.target.closest("button")) this.maximize(id);
    });
    this.bindDrag(win, titlebar);
    el.querySelectorAll("[data-resize]").forEach((handle) =>
      this.bindResize(win, handle),
    );
    this.applyRect(win);
    this.onCreate?.(id, el.querySelector(".window-content"));
    return win;
  }

  open(id, { keyboard = false, quiet = false } = {}) {
    const win = this.windows.get(id) || this.create(id);
    if (!win) return;
    win.open = true;
    win.minimized = false;
    win.el.hidden = false;
    win.task.hidden = false;
    win.task.classList.remove("is-minimized");
    win.rect = win.maximized
      ? this.maximizedRect()
      : this.fitWindowRect(win.rect, win.floating);
    this.applyRect(win);
    this.focus(id);
    if (keyboard) win.el.focus({ preventScroll: true });
    if (!quiet) this.announce(`${this.apps[id].title} opened`);
    this.desktop.dispatchEvent(
      new CustomEvent("windowopened", { detail: { id } }),
    );
  }

  focus(id) {
    const win = this.windows.get(id);
    if (!win || win.minimized || !win.open) return;
    if (this.focused === id) return;
    this.focused = id;
    win.el.style.zIndex = ++this.zIndex;
    for (const [key, item] of this.windows) {
      item.el.classList.toggle("is-focused", key === id);
      item.task.classList.toggle("is-focused", key === id);
      item.task.setAttribute("aria-pressed", String(key === id));
    }
    document
      .querySelectorAll("[data-open]")
      .forEach((icon) =>
        icon.classList.toggle("is-selected", icon.dataset.open === id),
      );
  }

  close(id) {
    const win = this.windows.get(id);
    if (!win) return;
    const heldFocus = win.el.contains(document.activeElement);
    win.open = false;
    win.minimized = false;
    win.el.hidden = true;
    win.task.hidden = true;
    this.desktop.dispatchEvent(
      new CustomEvent("windowclosed", { detail: { id } }),
    );
    this.focusNext(id);
    if (heldFocus) this.returnFocus(id);
    this.announce(`${this.apps[id].title} closed`);
  }

  minimize(id) {
    const win = this.windows.get(id);
    if (!win) return;
    const heldFocus = win.el.contains(document.activeElement);
    win.minimized = true;
    win.el.hidden = true;
    win.task.classList.add("is-minimized");
    this.desktop.dispatchEvent(
      new CustomEvent("windowminimized", { detail: { id } }),
    );
    this.focusNext(id);
    if (heldFocus) win.task.focus({ preventScroll: true });
    this.announce(
      `${this.apps[id].title} minimized; use its taskbar button to restore`,
    );
  }

  focusNext(exclude) {
    if (this.focused !== exclude) return;
    const candidates = [...this.windows.values()]
      .filter((w) => w.open && !w.minimized && w.id !== exclude)
      .sort((a, b) => Number(b.el.style.zIndex) - Number(a.el.style.zIndex));
    const previous = this.windows.get(exclude);
    previous?.el.classList.remove("is-focused");
    previous?.task.classList.remove("is-focused");
    previous?.task.setAttribute("aria-pressed", "false");
    this.focused = null;
    if (candidates.length) this.focus(candidates[0].id);
    else
      document
        .querySelectorAll("[data-open]")
        .forEach((icon) => icon.classList.remove("is-selected"));
  }

  returnFocus(id) {
    document
      .querySelector(`[data-open="${id}"]`)
      ?.focus({ preventScroll: true });
  }

  maximize(id) {
    const win = this.windows.get(id);
    if (!win) return;
    this.focus(id);
    if (win.maximized) {
      win.floating = win.previousFloating;
      win.rect = this.fitWindowRect(win.previousRect, win.floating);
      win.maximized = false;
    } else {
      win.previousRect = { ...win.rect };
      win.previousFloating = win.floating;
      win.rect = this.maximizedRect();
      win.maximized = true;
    }
    this.updateMaximizeButton(win);
    this.applyRect(win);
  }

  updateMaximizeButton(win) {
    win.el.classList.toggle("is-maximized", win.maximized);
    const button = win.el.querySelector('[data-action="maximize"]');
    button.setAttribute(
      "aria-label",
      `${win.maximized ? "Restore" : "Maximize"} ${this.apps[win.id].title}`,
    );
    button.title = win.maximized ? "Restore" : "Maximize";
  }

  applyRect(win) {
    const { x, y, width, height } = win.rect;
    Object.assign(win.el.style, {
      position: win.maximized || win.floating ? "fixed" : "absolute",
      left: `${Math.round(x)}px`,
      top: `${Math.round(y)}px`,
      width: `${Math.round(width)}px`,
      height: `${Math.round(height)}px`,
    });
  }

  bindDrag(win, handle) {
    let drag = null;
    handle.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || e.target.closest("button")) return;
      e.preventDefault();
      this.focus(win.id);
      drag = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        rect: this.viewportRect(win),
        started: false,
      };
      handle.setPointerCapture(e.pointerId);
      document.body.classList.add("is-dragging");
    });
    handle.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.pointerId) return;
      const dx = e.clientX - drag.startX,
        dy = e.clientY - drag.startY;
      if (!drag.started) {
        if (Math.abs(dx) + Math.abs(dy) < 3) return;
        if (win.maximized) {
          const ratio = clamp(
            (drag.startX - drag.rect.x) / drag.rect.width,
            0,
            1,
          );
          const grabY = clamp(
            drag.startY - drag.rect.y,
            0,
            handle.getBoundingClientRect().height || 25,
          );
          const restored = this.fitWindowRect(win.previousRect, true);
          drag.rect = {
            ...restored,
            x: drag.startX - restored.width * ratio,
            y: drag.startY - grabY,
          };
          win.maximized = false;
          this.updateMaximizeButton(win);
        }
        win.floating = true;
        drag.started = true;
      }
      win.rect = this.fitWindowRect(
        {
          ...drag.rect,
          x: drag.rect.x + dx,
          y: drag.rect.y + dy,
        },
        true,
      );
      this.applyRect(win);
    });
    const end = () => {
      drag = null;
      document.body.classList.remove("is-dragging");
    };
    handle.addEventListener("pointerup", end);
    handle.addEventListener("pointercancel", end);
    handle.addEventListener("lostpointercapture", end);
  }

  bindResize(win, handle) {
    let drag = null;
    handle.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      win.rect = this.fitWindowRect(this.viewportRect(win), true);
      win.floating = true;
      win.maximized = false;
      this.updateMaximizeButton(win);
      this.applyRect(win);
      drag = {
        pointerId: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        rect: { ...win.rect },
        edge: handle.dataset.resize,
      };
      handle.setPointerCapture(e.pointerId);
      this.focus(win.id);
    });
    handle.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.pointerId) return;
      const bounds = this.maximizedRect();
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y;
      const minWidth = Math.min(250, drag.rect.width, bounds.width);
      const minHeight = Math.min(110, drag.rect.height, bounds.height);
      let left = drag.rect.x,
        top = drag.rect.y;
      let right = left + drag.rect.width,
        bottom = top + drag.rect.height;
      if (drag.edge.includes("w"))
        left = clamp(left + dx, bounds.x, right - minWidth);
      if (drag.edge.includes("e"))
        right = clamp(right + dx, left + minWidth, bounds.x + bounds.width);
      if (drag.edge.includes("n"))
        top = clamp(top + dy, bounds.y, bottom - minHeight);
      if (drag.edge.includes("s"))
        bottom = clamp(bottom + dy, top + minHeight, bounds.y + bounds.height);
      win.rect = { x: left, y: top, width: right - left, height: bottom - top };
      this.applyRect(win);
    });
    const end = () => {
      drag = null;
    };
    handle.addEventListener("pointerup", end);
    handle.addEventListener("pointercancel", end);
    handle.addEventListener("lostpointercapture", end);
  }

  resize() {
    const area = this.area();
    if (!area.width || !area.height) return;
    for (const win of this.windows.values()) {
      if (win.maximized) win.rect = this.maximizedRect();
      else if (win.floating) win.rect = this.fitWindowRect(win.rect, true);
      else {
        win.rect = fitRect(this.defaultRect(win.id), area);
      }
      this.applyRect(win);
    }
  }

  announce(text) {
    if (this.announcer) this.announcer.textContent = text;
  }
}
