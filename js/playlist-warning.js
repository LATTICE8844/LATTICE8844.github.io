import { PLAYLIST_WARNING_TIMING } from "./playlist-warning-settings.js";

const MESSAGE = "DO YOU KNOW WHAT YOU HAVE DONE";
const SYMBOLS = "#$%&*+/:;<=>?@[]{}|\\~01";
const STYLE = `
.playlist-warning {
  --warning-bg: #0b0711;
  --warning-ink: #ecdcfa;
  width: min(620px, calc(100vw - 24px));
  max-width: none;
  max-height: calc(100dvh - 24px);
  padding: 0;
  border: 1px solid #dfb5fb;
  background: var(--warning-bg);
  color: var(--warning-ink);
  box-shadow: 0 0 5px #bd72f05a, 3px 3px 0 #000;
  font-family: Terminal, "Courier New", monospace;
  font-weight: 400;
  overflow: auto;
}
.playlist-warning::backdrop { background: #09060e99; }
.playlist-warning .playlist-warning-bar {
  display: flex; align-items: center; gap: 8px;
  min-height: 26px; padding: 3px 7px;
  border-bottom: 1px solid currentColor;
  font-size: 17px; line-height: 1;
}
.playlist-warning .playlist-warning-rule {
  flex: 1; height: 10px;
  background: repeating-linear-gradient(to bottom, transparent 0 2px, currentColor 2px 3px);
  opacity: .3;
}
.playlist-warning .playlist-warning-body {
  padding: 38px 20px 30px;
  background-image: repeating-linear-gradient(transparent 0 3px, #ba86df08 3px 4px);
}
.playlist-warning .playlist-warning-message {
  display: grid; justify-content: center; gap: 6px;
  margin: 0; line-height: 1.15;
  font-weight: 400; text-shadow: var(--warning-label-shadow, none);
}
.playlist-warning .playlist-warning-row { display: flex; justify-content: center; gap: 1ch; }
.playlist-warning .playlist-warning-word { display: inline-flex; flex: none; white-space: nowrap; }
.playlist-warning .playlist-warning-cell { display: inline-block; width: 1ch; text-align: center; }
.playlist-warning .playlist-warning-choices {
  display: grid; grid-template-columns: minmax(0, 1fr) 2ch minmax(0, 1fr);
  align-items: center; gap: 20px; margin: 34px auto 0; max-width: 400px;
}
.playlist-warning .playlist-warning-message,
.playlist-warning .playlist-warning-choices { font-size: 25px; }
.playlist-warning .playlist-warning-choice {
  opacity: 0; visibility: hidden;
  transition: opacity var(--warning-fade) linear;
}
.playlist-warning .playlist-warning-choice.is-visible { opacity: 1; visibility: visible; }
.playlist-warning button {
  width: 100%; padding: 7px 12px; border: 1px solid #ba86df;
  background: #110a18; color: #ecdcfa; font: inherit;
  border-radius: 0; text-shadow: 0 0 5px #ba86df55;
}
.playlist-warning button:hover, .playlist-warning button:focus-visible {
  background: #251232; border-color: #ecdcfa;
}
@media (max-width: 400px) {
  .playlist-warning .playlist-warning-body { padding: 28px 12px 24px; }
  .playlist-warning .playlist-warning-choices { gap: 12px; }
  .playlist-warning .playlist-warning-message,
  .playlist-warning .playlist-warning-choices { font-size: 22px; }
}
@media (prefers-reduced-motion: reduce) {
  .playlist-warning .playlist-warning-choice { transition: none; }
}`;

export class PlaylistWarning {
  constructor(document, { onPlay, onRun, timing = PLAYLIST_WARNING_TIMING,
    setTimer = (callback, delay) => globalThis.setTimeout(callback, delay),
    clearTimer = (id) => globalThis.clearTimeout(id), random = Math.random,
    reducedMotion = () => globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false,
  }) {
    this.timing = { ...PLAYLIST_WARNING_TIMING, ...timing };
    this.setTimer = setTimer;
    this.clearTimer = clearTimer;
    this.random = random;
    this.reducedMotion = reducedMotion;
    this.timers = new Set();
    if (!document.getElementById("playlist-warning-style")) {
      const style = document.createElement("style");
      style.id = "playlist-warning-style";
      style.textContent = STYLE;
      document.head.append(style);
    }
    this.dialog = document.createElement("dialog");
    this.dialog.className = "playlist-warning";
    this.dialog.setAttribute("aria-label", "LatticeOS warning");
    this.dialog.innerHTML = `<header class="playlist-warning-bar" aria-hidden="true"><span>&gt;&gt;</span><span>WARNING</span><span class="playlist-warning-rule"></span><span>[!]</span></header>
      <div class="playlist-warning-body"><h2 class="playlist-warning-message" aria-label="${MESSAGE}"></h2>
      <div class="playlist-warning-choices"><button type="button" class="playlist-warning-choice" data-warning-play disabled>PLAY?</button><span class="playlist-warning-choice playlist-warning-word" data-warning-or aria-label="OR"></span><button type="button" class="playlist-warning-choice" data-warning-run disabled>RUN?</button></div></div>`;
    const heading = this.dialog.querySelector("h2");
    this.words = [];
    for (const line of ["DO YOU KNOW WHAT", "YOU HAVE DONE"]) {
      const row = document.createElement("span");
      row.className = "playlist-warning-row";
      row.setAttribute("aria-hidden", "true");
      for (const word of line.split(" ")) this.words.push(this.makeWord(document, row, word));
      heading.append(row);
    }
    this.playButton = this.dialog.querySelector("[data-warning-play]");
    this.runButton = this.dialog.querySelector("[data-warning-run]");
    this.or = this.makeWord(document, this.dialog.querySelector("[data-warning-or]"), "OR", false);
    this.dialog.addEventListener("cancel", (event) => event.preventDefault());
    this.playButton.addEventListener("click", () => { this.close(); onPlay(); });
    this.runButton.addEventListener("click", () => { this.close(); onRun(); });
    document.body.append(this.dialog);
  }

  makeWord(document, parent, text, wrap = true) {
    const element = wrap ? document.createElement("span") : parent;
    element.classList.add("playlist-warning-word");
    const cells = Array.from(text, () => {
      const cell = document.createElement("span");
      cell.className = "playlist-warning-cell";
      cell.setAttribute("aria-hidden", "true");
      element.append(cell);
      return cell;
    });
    if (wrap) parent.append(element);
    return { element, cells, text, locked: false };
  }

  later(callback, delay) {
    const id = this.setTimer(() => { this.timers.delete(id); callback(); }, Math.max(0, delay));
    this.timers.add(id);
  }

  scramble(word) {
    if (word.locked) return;
    word.cells.forEach((cell) => {
      cell.textContent = SYMBOLS[Math.floor(this.random() * SYMBOLS.length)];
    });
  }

  lock(word) {
    word.locked = true;
    word.cells.forEach((cell, index) => { cell.textContent = word.text[index]; });
  }

  reveal(element) {
    element.classList.add("is-visible");
    if (element.tagName === "BUTTON") element.disabled = false;
  }

  show() {
    this.close();
    const t = this.timing;
    const quiet = this.reducedMotion();
    this.active = true;
    this.dialog.style.setProperty("--warning-fade", `${t.buttonFadeMs}ms`);
    for (const word of [...this.words, this.or]) { word.locked = false; this.scramble(word); }
    for (const element of [this.playButton, this.runButton, this.or.element]) element.classList.remove("is-visible");
    this.playButton.disabled = this.runButton.disabled = true;
    if (this.dialog.showModal) this.dialog.showModal();
    else this.dialog.setAttribute("open", "");
    const view = this.dialog.ownerDocument.defaultView;
    if (view.getComputedStyle) this.dialog.style.setProperty(
      "--warning-label-shadow", view.getComputedStyle(this.playButton).textShadow,
    );
    // Seed the hidden state before the later button fades.
    this.dialog.getBoundingClientRect();
    if (!quiet && t.flashDurationMs > 0) {
      const colors = [["#b60016", "#fff"], ["#fff", "#000"], ["#000", "#fff"]];
      const flash = (elapsed = 0, phase = 0) => {
        const [background, ink] = colors[phase % colors.length];
        this.dialog.style.setProperty("--warning-bg", background);
        this.dialog.style.setProperty("--warning-ink", ink);
        const remaining = t.flashDurationMs - elapsed;
        this.later(() => {
          if (remaining <= Math.max(1, t.flashStepMs)) this.clearFlash();
          else flash(elapsed + Math.max(1, t.flashStepMs), phase + 1);
        }, Math.min(remaining, Math.max(1, t.flashStepMs)));
      };
      flash();
    }
    const flip = () => {
      if (!this.active || quiet) return;
      this.words.forEach((word) => this.scramble(word));
      if (this.or.element.classList.contains("is-visible")) this.scramble(this.or);
      if (!this.or.locked) this.later(flip, Math.max(1, t.symbolFlipMs));
    };
    flip();
    let at = t.initialDelayMs;
    for (const word of this.words) {
      at += t.decryptionDelayMs;
      this.later(() => this.lock(word), at);
      at += t.typingSpeedMs;
    }
    at -= t.typingSpeedMs;
    at += t.buttonDelayMs;
    this.later(() => { this.reveal(this.playButton); this.playButton.focus(); }, at);
    at += t.buttonFadeMs + t.orDelayMs;
    this.later(() => this.reveal(this.or.element), at);
    at += t.decryptionDelayMs;
    this.later(() => this.lock(this.or), at);
    at += t.runDelayMs;
    this.later(() => this.reveal(this.runButton), at);
  }

  clearFlash() {
    this.dialog.style.removeProperty("--warning-bg");
    this.dialog.style.removeProperty("--warning-ink");
  }

  close() {
    this.active = false;
    for (const id of this.timers) this.clearTimer(id);
    this.timers.clear();
    this.clearFlash();
    if (this.dialog.hasAttribute("open")) {
      if (this.dialog.close) this.dialog.close();
      else this.dialog.removeAttribute("open");
    }
  }
}
