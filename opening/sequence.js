// This module never imports or modifies the existing desktop.
export function copySettings(value) { return JSON.parse(JSON.stringify(value)); }

function merge(base, patch) {
  const result = copySettings(base);
  for (const key of Object.keys(patch)) {
    if (!Object.hasOwn(result, key)) throw new Error(`Unknown opening setting: ${key}`);
    const value = patch[key];
    result[key] = value && typeof value === "object" && !Array.isArray(value)
      ? merge(result[key], value) : copySettings(value);
  }
  return result;
}

export function validateSettings(settings) {
  const duration = (value, name, minimum = 0) => {
    if (!Number.isFinite(value) || value < minimum) throw new Error(`Invalid ${name}`);
  };
  duration(settings.artwork.width, "artwork width", 1);
  duration(settings.artwork.height, "artwork height", 1);
  duration(settings.water.frameMs, "water frame duration", 16);
  if (!Array.isArray(settings.water.motionRegion) || settings.water.motionRegion.length < 3 || settings.water.motionRegion.some(point => !Array.isArray(point) || point.length !== 2 || point.some(value => !Number.isFinite(value) || value < 0 || value > 1))) throw new Error("Water motion region must remain inside the artwork");
  duration(settings.dialogue.initialDelayMs, "initial dialogue delay");
  duration(settings.dialogue.fontPx, "dialogue font size", 1);
  duration(settings.dialogue.lineHeight, "dialogue line height", 1);
  const area = settings.dialogue.area;
  for (const name of ["left", "top", "width", "height"]) duration(area[name], `dialogue ${name}`);
  if (area.width <= 0 || area.height <= 0 || area.left + area.width > 1 || area.top + area.height > 1) throw new Error("Dialogue area must remain inside the artwork");
  if (!settings.dialogue.messages.length) throw new Error("At least one dialogue message is required");
  for (const message of settings.dialogue.messages) {
    if (typeof message.text !== "string" || !message.text.length) throw new Error("Empty dialogue message");
    if (message.lineBreakAfter !== undefined && (!Number.isInteger(message.lineBreakAfter) || message.lineBreakAfter < 1 || message.lineBreakAfter >= message.text.length - 1 || message.text[message.lineBreakAfter] !== " ")) throw new Error("Dialogue line breaks must fall between words");
    duration(message.typingMs, "typing speed", 1);
    duration(message.holdMs, "message hold");
    duration(message.pauseAfterMs, "message pause");
  }
  duration(settings.entrance.delayMs, "entrance delay");
  duration(settings.entrance.pulseMs, "entrance pulse", 100);
  duration(settings.entrance.glowPx, "entrance glow");
  if (!Number.isFinite(settings.entrance.glowOpacity) || settings.entrance.glowOpacity < 0 || settings.entrance.glowOpacity > 1) throw new Error("Glow opacity must be between zero and one");
  if (settings.entrance.href !== "/home.html") throw new Error("The entrance must lead to the protected homepage alias");
  return settings;
}

export async function preloadFrames(frames) {
  if (frames.length !== 2) throw new Error("Exactly two original PNG frames are required");
  await Promise.all(frames.map(async frame => {
    if (!frame.complete) await new Promise((resolve, reject) => {
      frame.addEventListener("load", resolve, { once: true });
      frame.addEventListener("error", () => reject(new Error("An original opening PNG is missing or could not load")), { once: true });
    });
    if (!frame.naturalWidth || !frame.naturalHeight) throw new Error("An original opening PNG is missing or could not load");
    // A loaded PNG is ready. Safari's optional decode promise can reject or
    // remain unsettled on cache/navigation changes; it must not gate the story.
    try { frame.decode?.().catch(() => {}); } catch {}
  }));
  if (frames[0].naturalWidth !== frames[1].naturalWidth || frames[0].naturalHeight !== frames[1].naturalHeight) throw new Error("Opening frames must have identical dimensions to prevent movement");
  return { width: frames[0].naturalWidth, height: frames[0].naturalHeight };
}

export class OpeningSequence {
  constructor({ stage, dialogue, announcement, entrance }, settings, {
    setTimer = (callback, delay) => globalThis.setTimeout(callback, delay),
    clearTimer = timer => globalThis.clearTimeout(timer),
  } = {}) {
    Object.assign(this, { stage, dialogue, announcement, entrance, setTimer, clearTimer });
    this.settings = validateSettings(copySettings(settings));
    this.waterTimer = this.narrativeTimer = null;
    this.running = false;
    this.frame = 0;
    this.messageIndex = -1;
    this.characterIndex = 0;
    this.applyPresentation();
  }

  applyPresentation() {
    const { artwork, dialogue, entrance } = this.settings;
    this.stage.style.setProperty("--art-ratio", String(artwork.width / artwork.height));
    this.stage.style.setProperty("--water-region", `polygon(${this.settings.water.motionRegion.map(([x,y])=>`${x*100}% ${y*100}%`).join(",")})`);
    for (const key of ["left", "top", "width", "height"]) this.dialogue.style[key] = `${dialogue.area[key] * 100}%`;
    this.dialogue.style.fontSize = `${dialogue.fontPx / artwork.width * 100}cqw`;
    this.dialogue.style.lineHeight = String(dialogue.lineHeight);
    this.entrance.href = entrance.href;
    this.entrance.style.setProperty("--entrance-pulse", `${entrance.pulseMs}ms`);
    this.entrance.style.setProperty("--entrance-glow", `${entrance.glowPx}px`);
    this.entrance.style.setProperty("--entrance-alpha", String(entrance.glowOpacity));
  }

  setPhase(phase) { this.stage.dataset.phase = phase; }

  queueNarrative(callback, delay) {
    this.clearTimer(this.narrativeTimer);
    this.narrativeTimer = this.setTimer(() => {
      this.narrativeTimer = null;
      if (this.running) callback();
    }, delay);
  }

  queueWater() {
    this.clearTimer(this.waterTimer);
    this.waterTimer = this.setTimer(() => {
      this.waterTimer = null;
      if (!this.running) return;
      this.frame = 1 - this.frame;
      this.stage.dataset.frame = String(this.frame);
      this.queueWater();
    }, this.settings.water.frameMs);
  }

  start() {
    this.stop();
    this.running = true;
    this.frame = 0;
    this.messageIndex = -1;
    this.characterIndex = 0;
    this.stage.dataset.frame = "0";
    this.dialogue.textContent = "";
    this.dialogueLines = null;
    this.announcement.textContent = "";
    this.entrance.hidden = true;
    this.setPhase("initial-delay");
    this.queueWater();
    this.queueNarrative(() => this.typeMessage(0), this.settings.dialogue.initialDelayMs);
  }

  typeMessage(index) {
    this.messageIndex = index;
    this.characterIndex = 0;
    this.dialogue.textContent = "";
    this.dialogueLines = null;
    if (Number.isInteger(this.settings.dialogue.messages[index].lineBreakAfter)) {
      this.dialogueLines = [0, 1].map(() => {
        const row = this.dialogue.ownerDocument.createElement("span");
        row.className = "opening-dialogue-line";
        this.dialogue.append(row);
        return row;
      });
    }
    this.setPhase("typing");
    this.typeCharacter();
  }

  typeCharacter() {
    const message = this.settings.dialogue.messages[this.messageIndex];
    const characters = Array.from(message.text);
    this.characterIndex++;
    const typed = characters.slice(0, this.characterIndex).join("");
    if (this.dialogueLines) {
      const split = message.lineBreakAfter + 1;
      this.dialogueLines[0].textContent = typed.slice(0, split);
      this.dialogueLines[1].textContent = typed.slice(split);
    } else {
      this.dialogue.textContent = typed;
    }
    if (this.characterIndex < characters.length) {
      this.queueNarrative(() => this.typeCharacter(), message.typingMs);
      return;
    }
    this.announcement.textContent = message.text;
    this.setPhase("message-hold");
    this.queueNarrative(() => this.finishMessage(), message.holdMs);
  }

  finishMessage() {
    const message = this.settings.dialogue.messages[this.messageIndex];
    if (this.messageIndex + 1 < this.settings.dialogue.messages.length) {
      this.dialogue.textContent = "";
      this.setPhase("message-pause");
      this.queueNarrative(() => this.typeMessage(this.messageIndex + 1), message.pauseAfterMs);
    } else {
      this.setPhase("entrance-delay");
      this.queueNarrative(() => {
        this.entrance.hidden = false;
        this.setPhase("entrance");
        // Water retains its own timer while the entrance remains available.
      }, this.settings.entrance.delayMs + message.pauseAfterMs);
    }
  }

  update(patch) {
    const candidate = validateSettings(merge(this.settings, patch));
    if (this.running && candidate.dialogue.messages.length !== this.settings.dialogue.messages.length) throw new Error("Replay the opening before changing the number of messages");
    const waterChanged = candidate.water.frameMs !== this.settings.water.frameMs;
    this.settings = candidate;
    this.applyPresentation();
    if (this.running && waterChanged) this.queueWater();
    return copySettings(this.settings);
  }

  stop() {
    this.running = false;
    this.clearTimer(this.waterTimer);
    this.clearTimer(this.narrativeTimer);
    this.waterTimer = this.narrativeTimer = null;
  }
}
