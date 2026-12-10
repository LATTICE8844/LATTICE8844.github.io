import { originalWavSource } from "./original-wav-source.js";
import { TRACKS, BONUS_TRACKS } from "./tracks.js";
import { Waveform, decodeWaveform } from "./waveform.js";
import { clamp } from "./layout.js";
import { PlaylistWarning } from "./playlist-warning.js";

const BONUS_STYLE = `
.player-bonus-tracks { flex: none; }
.player-bonus-tracks .track-selector { animation: player-bonus-glow 3.8s ease-in-out infinite; }
@keyframes player-bonus-glow {
  0%, 100% { filter: drop-shadow(0 0 .1em currentColor); }
  50% { filter: drop-shadow(0 0 .35em currentColor); }
}
@media (prefers-reduced-motion: reduce) {
  .player-bonus-tracks .track-selector { animation: none; filter: drop-shadow(0 0 .1em currentColor); }
}`;

export function formatTime(seconds) {
  const safe = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  return `${String(Math.floor(safe / 60)).padStart(2, "0")}:${String(safe % 60).padStart(2, "0")}`;
}

export class AudioPlayer {
  constructor(container) {
    this.container = container;
    this.tracks = TRACKS.map((track) => ({ ...track }));
    this.index = 0;
    this.requestId = 0;
    this.autoAdvanceToken = 0;
    this.waveformCache = new Map();
    this.duration = 0;
    this.animation = null;
    this.audioContext = null;
    this.audioSource = null;
    this.analyser = null;
    container.innerHTML = `<div class="player-top">
      <figure class="player-art"><img src="./assets/lattice-girl.png" alt="The supplied LATTICE GIRL head, in black-and-white dithered pixel art" width="188" height="188"><figcaption>LATTICE GIRL</figcaption></figure>
      <div class="player-details"><div class="player-heading"><h2>LATTICE GIRL</h2><span class="player-indicator" aria-hidden="true"></span></div>
        <div class="player-file-label">NOW SELECTED / <span data-current-number>01</span></div>
        <div class="player-track-title" data-track-title></div><div class="player-track-info" data-track-info></div>
        <div class="player-time"><span data-current-time>00:00</span><span class="time-divider">/</span><span class="player-total-time" data-total-time>--:--</span></div>
        <div class="transport" aria-label="Audio playback controls"><button class="skip" data-control="previous" title="Previous track" aria-label="Previous track"><span class="skip-symbol">|◀</span></button><button data-control="play" aria-label="Play" title="Play" aria-pressed="false"><span class="play-symbol"></span></button><button data-control="pause" aria-label="Pause" title="Pause" aria-pressed="false"><span class="pause-symbol"></span></button><button data-control="stop" aria-label="Stop" title="Stop"><span class="stop-symbol"></span></button><button class="skip" data-control="next" title="Next track" aria-label="Next track"><span class="skip-symbol">▶|</span></button></div>
      </div></div>
      <div class="waveform-section"><div class="waveform-label"><span>WAVEFORM / LIVE</span><span data-waveform-format>DECODING…</span></div><div class="waveform-wrap"><canvas class="waveform-canvas" tabindex="0" role="slider" aria-label="Live audio waveform and track progress; use left and right arrows to seek" aria-valuemin="0" aria-valuemax="0" aria-valuenow="0" aria-disabled="true"></canvas><div class="waveform-loading" data-waveform-message>DECODING AUDIO…</div></div><input class="audio-seek" aria-label="Track progress" type="range" min="0" max="1000" step="1" value="0" disabled><div class="waveform-ticks"><span>00:00</span><span data-mid-time>--:--</span><span data-end-time>--:--</span></div></div>
      <div class="player-playlist"><div class="playlist-heading"><span>TRACK SELECT</span><span>01—07</span></div><div class="track-selectors" aria-label="Select a track">${this.tracks.map((track, i) => `<button class="track-selector" data-track="${i}" aria-label="Select track ${track.id}${track.src ? ", available" : ", not yet available"}" aria-pressed="${i === 0}" title="Track ${track.id}${track.src ? " — available" : " — not yet available"}">${String(track.id).padStart(2, "0")}</button>`).join("")}</div></div>
      <div class="player-footnote"><span class="player-message" data-message role="status" aria-live="polite">reading audio file…</span><span class="player-transport-status" data-transport-status>stopped</span></div>
      <div class="player-status-line"><span>audio_player.exe</span><span>NO AUTOPLAY</span></div><audio preload="metadata"></audio>`;
    this.audio = container.querySelector("audio");
    this.waveform = new Waveform(
      container.querySelector("canvas"),
      (fraction) => this.seek(fraction),
    );
    this.seekInput = container.querySelector(".audio-seek");
    this.bindEvents();
    this.selectTrack(0);
  }

  $(selector) {
    return this.container.querySelector(selector);
  }
  text(selector, value) {
    this.$(selector).textContent = value;
  }

  bindEvents() {
    this.$('[data-control="play"]').addEventListener("click", () =>
      this.play(),
    );
    this.$('[data-control="pause"]').addEventListener("click", () =>
      this.pause(),
    );
    this.$('[data-control="stop"]').addEventListener("click", () =>
      this.stop(),
    );
    this.$('[data-control="previous"]').addEventListener("click", () =>
      this.stepTrack(-1),
    );
    this.$('[data-control="next"]').addEventListener("click", () =>
      this.stepTrack(1),
    );
    this.container
      .querySelectorAll("[data-track]")
      .forEach((button) =>
        button.addEventListener("click", () =>
          this.selectTrack(Number(button.dataset.track), { autoplay: true }),
        ),
      );
    this.seekInput.addEventListener("input", () =>
      this.seek(Number(this.seekInput.value) / 1000),
    );
    this.audio.addEventListener("loadedmetadata", () => {
      if (Number.isFinite(this.audio.duration)) {
        this.duration = this.audio.duration;
        this.updateDuration();
      }
    });
    this.audio.addEventListener("durationchange", () => {
      if (Number.isFinite(this.audio.duration)) {
        this.duration = this.audio.duration;
        this.updateDuration();
      }
    });
    this.audio.addEventListener("play", () => {
      this.setState("playing");
      this.tick();
    });
    this.audio.addEventListener("playing", () =>
      this.prepareNextTrack(this.tracks[(this.index + 1) % TRACKS.length]),
    );
    this.audio.addEventListener("pause", () => {
      this.setState(this.audio.currentTime === 0 ? "stopped" : "paused");
      cancelAnimationFrame(this.animation);
      this.updateTime();
    });
    this.audio.addEventListener("ended", async () => {
      this.setState("stopped");
      cancelAnimationFrame(this.animation);
      this.updateTime();
      const intent = this.autoAdvanceToken;
      const final = this.index === TRACKS.length - 1;
      const selection = final ? this.selectTrack(0) : this.stepTrack(1);
      const request = this.requestId;
      await selection;
      if (intent !== this.autoAdvanceToken || request !== this.requestId) return;
      if (final) this.showPlaylistWarning();
      else this.play();
    });
    this.audio.addEventListener("timeupdate", () => this.updateTime());
    this.audio.addEventListener("seeked", () => this.updateTime());
    this.audio.addEventListener("error", () => {
      if (this.tracks[this.index].src) {
        this.text(
          "[data-message]",
          "Audio could not be played. Please try again.",
        );
        this.setPlaybackEnabled(false);
        this.setState("error");
      }
    });
    window.addEventListener("pagehide", () => {
      this.autoAdvanceToken++; originalWavSource.cancelWarm();
      this.warning?.close();
      this.audio.pause();
      if (this.audioContext?.state === "running") this.audioContext.suspend();
    });
  }

  prepareNextTrack(track) {
    originalWavSource.warm(track);
    const source = track?.originalWaveformSrc;
    if (!track?.originalStreamSrc || !globalThis.isSecureContext || !source || this.waveformCache.has(source)) return;
    // The transition must not wait for the next song's waveform JSON either.
    fetch(source).then(response => {
      if (!response.ok) throw new Error("Next waveform unavailable");
      return response.json();
    }).then(decoded => {
      if (Array.isArray(decoded.peaks) && decoded.peaks.length && Number.isFinite(decoded.duration))
        this.waveformCache.set(source, decoded);
    }).catch(() => {});
  }

  async selectTrack(index, { autoplay = false } = {}) {
    if (!this.tracks[index]) return;
    if (index >= TRACKS.length && !this.tracks[index].src) return;
    this.warning?.close();
    if (autoplay) this.autoAdvanceToken++;
    const request = ++this.requestId;
    this.audio.pause();
    this.index = index;
    this.duration = 0;
    const track = this.tracks[index];
    this.setState("stopped");
    this.waveform.setAudio([], 0);
    this.seekInput.value = "0";
    this.seekInput.disabled = true;
    this.text("[data-track-title]", track.title);
    this.text("[data-current-number]", String(track.id).padStart(2, "0"));
    this.text(
      "[data-track-info]",
      track.test
        ? "test audio / mono"
        : track.src
          ? track.artist
          : "track not yet available",
    );
    this.text("[data-current-time]", "00:00");
    this.text("[data-total-time]", "--:--");
    this.text("[data-mid-time]", "--:--");
    this.text("[data-end-time]", "--:--");
    this.text("[data-waveform-format]", track.src ? "DECODING…" : "NO AUDIO");
    this.text(
      "[data-waveform-message]",
      track.src
        ? "DECODING AUDIO…"
        : `TRACK ${String(track.id).padStart(2, "0")} / NOT YET AVAILABLE`,
    );
    this.$("[data-waveform-message]").hidden = false;
    this.container.querySelectorAll("[data-track]").forEach((button) => {
      const active = Number(button.dataset.track) === index;
      button.setAttribute("aria-pressed", String(active));
      button.classList.toggle("is-active", active);
    });
    this.setPlaybackEnabled(Boolean(track.src));
    const canSkip = this.tracks.filter((item) => item.src).length > 1;
    this.$('[data-control="previous"]').disabled = !canSkip;
    this.$('[data-control="next"]').disabled = !canSkip;
    if (!track.src) {
      this.text("[data-message]", `Track ${track.id} has not been added yet.`);
      return;
    }
    let source = originalWavSource(track);
    if (source && typeof source.then === "function") {
      this.setPlaybackEnabled(false);
      this.text("[data-message]", "loading original audio…");
      source = await source;
      if (request !== this.requestId) return;
      this.setPlaybackEnabled(true);
    }
    if (source !== track.src) this.audio.crossOrigin = "anonymous";
    else this.audio.removeAttribute("crossorigin");
    this.audio.removeAttribute("src");
    this.audio.load();
    this.audio.src = source;
    this.audio.load();
    originalWavSource.activate(track);
    // Start inside the track-button gesture, before waiting for waveform data.
    if (autoplay) void this.play();
    this.text("[data-message]", "reading audio file…");
    try {
      const waveformSrc = source !== track.src ? track.originalWaveformSrc : track.waveformSrc;
      let decoded = this.waveformCache.get(waveformSrc || source);
      if (!decoded) {
        const response = await fetch(waveformSrc || source);
        if (!response.ok)
          throw new Error("The audio file could not be loaded.");
        decoded = waveformSrc
          ? await response.json()
          : await decodeWaveform(await response.arrayBuffer());
        if (
          !Array.isArray(decoded.peaks) ||
          !decoded.peaks.length ||
          !Number.isFinite(decoded.duration)
        )
          throw new Error("The waveform data could not be read.");
        this.waveformCache.set(waveformSrc || source, decoded);
      }
      if (request !== this.requestId) return;
      this.duration = decoded.duration;
      this.waveform.setAudio(decoded.peaks, decoded.duration);
      this.updateDuration();
      this.text(
        "[data-waveform-format]",
        `${(decoded.sampleRate / 1000).toFixed(1)} kHz · ${decoded.channels === 1 ? "MONO" : "STEREO"}`,
      );
      this.$("[data-waveform-message]").hidden = true;
      this.seekInput.disabled = false;
      this.text(
        "[data-message]",
        track.test
          ? "test signal · live waveform"
          : source !== track.src
            ? "live waveform · original WAV"
            : "live waveform · audio signal",
      );
      this.updateTime();
    } catch (error) {
      if (request !== this.requestId) return;
      this.text("[data-waveform-message]", "WAVEFORM UNAVAILABLE");
      this.text("[data-waveform-format]", "DECODE ERROR");
      this.text(
        "[data-message]",
        error.message || "Unable to decode this audio file.",
      );
    }
  }

  setPlaybackEnabled(enabled) {
    for (const name of ["play", "pause", "stop"])
      this.$(`[data-control="${name}"]`).disabled = !enabled;
  }

  stepTrack(direction) {
    for (let offset = 1; offset <= this.tracks.length; offset++) {
      const index =
        (this.index + direction * offset + this.tracks.length) %
        this.tracks.length;
      if (this.tracks[index].src) return this.selectTrack(index);
    }
  }

  showPlaylistWarning() {
    this.warning ??= new PlaylistWarning(this.container.ownerDocument, {
      onPlay: () => { this.revealBonusTracks(); this.play(); },
      onRun: () => {
        this.pause();
        this.container.closest(".app-window")
          ?.querySelector('[data-action="close"]')?.click();
      },
    });
    this.warning.show();
  }

  revealBonusTracks() {
    if (this.$("[data-bonus-tracks]")) return;
    const document = this.container.ownerDocument;
    if (!document.getElementById("player-bonus-style")) {
      const style = document.createElement("style");
      style.id = "player-bonus-style";
      style.textContent = BONUS_STYLE;
      document.head.append(style);
    }
    const first = this.tracks.length;
    this.tracks.push(...BONUS_TRACKS.map((track) => ({ ...track })));
    const section = document.createElement("section");
    section.className = "player-playlist player-bonus-tracks";
    section.dataset.bonusTracks = "";
    section.setAttribute("aria-label", "Bonus tracks 8 through 12");
    section.innerHTML = `<div class="playlist-heading"><span>BONUS TRACKS</span><span>08—12</span></div><div class="track-selectors" aria-label="Select a bonus track">${BONUS_TRACKS.map((track, i) => `<button class="track-selector" data-track="${first + i}" aria-label="Select track ${track.id}${track.src ? ", available" : ", not yet available"}" aria-pressed="false" aria-disabled="${!track.src}" title="Track ${track.id}${track.src ? " — available" : " — not yet available"}">${String(track.id).padStart(2, "0")}</button>`).join("")}</div>`;
    section.querySelectorAll("[data-track]").forEach((button) =>
      button.addEventListener("click", () => this.selectTrack(Number(button.dataset.track), { autoplay: true })),
    );
    this.$(".player-status-line").after(section);
  }

  async play() {
    if (!this.tracks[this.index].src) return;
    const request = this.requestId;
    try {
      this.ensureAudioGraph();
      // Invoke both in the Play gesture so mobile autoplay policies are respected.
      await Promise.all([this.audioContext.resume(), this.audio.play()]);
    } catch (error) {
      if (request !== this.requestId) return;
      this.audio.pause();
      this.setState("error");
      this.text(
        "[data-message]",
        error.name === "NotAllowedError"
          ? "Press Play to enable audio."
          : "Audio could not be played. Press Play to try again.",
      );
    }
  }

  ensureAudioGraph() {
    // Safari's explicit media-playback session keeps analysed music eligible
    // for background playback, like the presentations' native audio elements.
    try {
      const session = globalThis.navigator?.audioSession;
      if (session && session.type !== "playback") session.type = "playback";
    } catch {}
    if (this.analyser) return;
    const AudioContextClass =
      globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AudioContextClass)
      throw new Error("Live audio analysis is unavailable.");
    const context = new AudioContextClass();
    const analyser = context.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0;
    const source = context.createMediaElementSource(this.audio);
    source.connect(analyser);
    analyser.connect(context.destination);
    this.audioContext = context;
    this.audioSource = source;
    this.analyser = analyser;
    this.waveform.setAnalyser(analyser);
    // Native presentation audio has no AudioContext to become interrupted.
    // Recover only an active music graph; never restart user-paused media.
    const recover = () => {
      try {
        const session = globalThis.navigator?.audioSession;
        if (session && session.type !== "playback") session.type = "playback";
      } catch {}
      if (this.audio.paused || this.audio.ended) return;
      if (context.state === "interrupted" || context.state === "suspended")
        void context.resume().catch(() => {});
    };
    context.addEventListener?.("statechange", recover);
    this.container?.ownerDocument?.addEventListener("visibilitychange", recover);
    recover();
  }
  pause() {
    this.autoAdvanceToken++; originalWavSource.cancelWarm();
    this.warning?.close();
    this.audio.pause();
  }
  stop() {
    this.autoAdvanceToken++; originalWavSource.cancelWarm();
    this.warning?.close();
    this.audio.pause();
    if (this.audio.src) this.audio.currentTime = 0;
    this.setState("stopped");
    this.waveform.resetLive();
    this.updateTime();
  }
  seek(fraction) {
    if (this.duration && this.tracks[this.index].src) {
      this.audio.currentTime = clamp(fraction, 0, 1) * this.duration;
      this.updateTime();
    }
  }
  tick() {
    cancelAnimationFrame(this.animation);
    this.updateTime();
    if (!this.audio.paused)
      this.animation = requestAnimationFrame(() => this.tick());
  }

  updateDuration() {
    this.text("[data-total-time]", formatTime(this.duration));
    this.text("[data-mid-time]", formatTime(this.duration / 2));
    this.text("[data-end-time]", formatTime(this.duration));
    if (this.duration) this.seekInput.disabled = false;
  }

  updateTime() {
    const current = Number.isFinite(this.audio.currentTime)
      ? this.audio.currentTime
      : 0;
    this.text("[data-current-time]", formatTime(current));
    const progress = this.duration ? clamp(current / this.duration, 0, 1) : 0;
    this.seekInput.value = String(Math.round(progress * 1000));
    this.seekInput.setAttribute(
      "aria-valuetext",
      `${formatTime(current)} of ${formatTime(this.duration)}`,
    );
    this.waveform.setProgress(progress);
  }

  setState(state) {
    this.waveform.setPlaying(state === "playing");
    this.text("[data-transport-status]", state);
    this.$('[data-control="play"]').setAttribute(
      "aria-pressed",
      String(state === "playing"),
    );
    this.$('[data-control="pause"]').setAttribute(
      "aria-pressed",
      String(state === "paused"),
    );
    this.$(".player-indicator").classList.toggle(
      "is-playing",
      state === "playing",
    );
    document.querySelector("#taskbar-status").textContent =
      state === "playing" ? "LATTICE GIRL ▸ playing" : "system ready";
  }
}
