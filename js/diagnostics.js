import { wireframeInstrument } from "./instruments.js";

export const MAX_DIAGNOSTIC_LINES = 48;

export function monitorMarkup() {
  return `<div class="monitor-heading"><span data-signal-label>creature://lattice/observer</span><span class="monitor-state" data-monitor-state>STANDBY</span></div>
    <div class="monitor-body">
      <div class="monitor-log" data-monitor-log tabindex="0" role="region" aria-label="Creature diagnostic output" aria-live="off"><div class="monitor-line"><time>0000.00</time><span>[Creature] observer process mounted</span></div><div class="monitor-line"><time>0000.01</time><span>[mode] local diagnostics / relay simulation</span></div></div>
      <aside class="monitor-instrument" aria-label="Decorative signal instrument"><div class="monitor-instrument-visual" data-signal-surface>${wireframeInstrument()}</div><span class="monitor-channel">RELAY / 03</span><div class="monitor-registers"><span>SYNC <b data-monitor-sync>STABLE</b></span><span>PASS <b data-monitor-cycle>000</b></span><span>OPEN <b data-monitor-windows>00</b></span></div><div class="monitor-bitstream" aria-hidden="true">0100 : 1101<br>0011 : 0101<br>1010 : 0010</div></aside>
    </div>
    <div class="monitor-footer"><span>LOCAL / SIMULATED NETWORK</span><span class="monitor-heartbeat" aria-hidden="true">▰ ▱ ▱</span></div>
    <div class="monitor-ticker" aria-hidden="true"><div class="signal-motion monitor-ticker-track"><span>ARCHIVE MOUNTED · OBSERVER ONLINE · AWAITING ECHO · SIGNAL RETURNS · </span><span>ARCHIVE MOUNTED · OBSERVER ONLINE · AWAITING ECHO · SIGNAL RETURNS · </span></div></div>`;
}

// The relay is fiction; the open-window count comes from the actual desktop.
// One bounded log and one timer; no requests, scraping, audio, or background loops.
export class DiagnosticMonitor {
  constructor(content, {
    isActive = () => true,
    readWindows = () => 0,
    random = Math.random,
    setTimer = (callback, delay) => globalThis.setTimeout(callback, delay),
    clearTimer = timer => globalThis.clearTimeout(timer),
    now = Date.now,
  } = {}) {
    Object.assign(this, { content, isActive, readWindows, random, setTimer, clearTimer, now });
    this.log = content.querySelector("[data-monitor-log]");
    this.state = content.querySelector("[data-monitor-state]");
    this.cycle = 0;
    this.index = 0;
    this.started = now();
    this.timer = null;
    this.pending = null;
    this.interference = false;
    this.destroyed = false;
  }

  sync() {
    this.clearTimer(this.timer);
    this.timer = null;
    if (this.destroyed || !this.isActive()) {
      this.finishLine();
      this.state.textContent = "IDLE";
      return;
    }
    this.state.textContent = "LISTENING";
    this.timer = this.setTimer(() => this.step(), 450);
  }

  nextMessage() {
    if (this.interference) {
      this.interference = false;
      return { text: "[signal] phase slip / recovering alignment... restored", phase: "RESYNC", wait: 2500 };
    }
    const messages = [
      { text: "[archive] reading /astronomy/draco.catalog", phase: "INDEX", wait: 900 },
      { text: "[index] reference geometry ........ aligned", phase: "VERIFY", wait: 1600 },
      { text: () => `[desktop] ${String(this.readWindows()).padStart(2, "0")} windows attached / focus retained`, phase: "LOCAL", wait: 1100 },
      { text: "[relay/03] negotiating echo channel...", phase: "LINK", wait: 3200 },
      { text: "[relay/03] response delayed / awaiting carrier_", phase: "WAIT", wait: 3800 },
      { text: "[relay/03] retry 01 ........ echo received", phase: "RETRY", wait: 1200 },
      { text: "[memory] comparing archive fragments... coherent", phase: "VERIFY", wait: 1700 },
      { text: "[observer] no pending changes / listening_", phase: "LISTEN", wait: 4600 },
    ];
    if (this.index >= messages.length) {
      this.index = 0;
      this.cycle++;
    }
    const entry = messages[this.index++];
    return { ...entry, text: typeof entry.text === "function" ? entry.text() : entry.text };
  }

  step() {
    this.timer = null;
    if (this.destroyed || !this.isActive()) return;
    const follow = this.log.scrollHeight - this.log.scrollTop - this.log.clientHeight < 36 || !this.log.clientHeight;
    if (!this.pending) {
      const message = this.nextMessage();
      const row = this.content.ownerDocument.createElement("div");
      row.className = "monitor-line is-typing";
      const time = this.content.ownerDocument.createElement("time");
      time.textContent = ((this.now() - this.started) / 1000).toFixed(2).padStart(7, "0");
      const text = this.content.ownerDocument.createElement("span");
      row.append(time, text);
      this.log.append(row);
      while (this.log.children.length > MAX_DIAGNOSTIC_LINES) this.log.firstElementChild.remove();
      this.pending = { ...message, row, textNode: text, offset: 0 };
      this.state.textContent = message.phase;
      this.content.querySelector("[data-monitor-cycle]").textContent = String(this.cycle).padStart(3, "0");
      this.content.querySelector("[data-monitor-windows]").textContent = String(this.readWindows()).padStart(2, "0");
      this.content.querySelector("[data-monitor-sync]").textContent = message.phase === "RESYNC" ? "RELOCK" : "STABLE";
    }
    const current = this.pending;
    current.offset += 2 + Math.floor(this.random() * 4);
    current.textNode.textContent = current.text.slice(0, current.offset);
    if (follow) this.log.scrollTop = this.log.scrollHeight;
    if (current.offset >= current.text.length) {
      const delay = current.wait + this.random() * 1100;
      this.finishLine();
      this.timer = this.setTimer(() => this.step(), delay);
    } else {
      this.timer = this.setTimer(() => this.step(), 38 + this.random() * 65);
    }
  }

  finishLine() {
    if (!this.pending) return;
    this.pending.textNode.textContent = this.pending.text;
    this.pending.row.classList.remove("is-typing");
    this.pending = null;
  }

  noteInterference() {
    this.interference = true;
  }

  destroy() {
    this.destroyed = true;
    this.sync();
  }
}
