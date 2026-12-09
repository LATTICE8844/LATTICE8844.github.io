import { clamp } from "./layout.js";

// Peak envelopes retain short transients rather than averaging them away.
// Both sides are computed from every channel of the decoded audio file.
export function extractPeaks(channels, bucketCount = 512) {
  if (!channels.length || !channels[0].length) return [];
  const length = channels[0].length,
    count = Math.min(bucketCount, length);
  const peaks = [];
  for (let i = 0; i < count; i++) {
    const start = Math.floor((i * length) / count),
      end = Math.max(start + 1, Math.floor(((i + 1) * length) / count));
    let min = 0,
      max = 0;
    for (const channel of channels)
      for (let j = start; j < Math.min(end, channel.length); j++) {
        const value = channel[j];
        if (Number.isFinite(value)) {
          min = Math.min(min, value);
          max = Math.max(max, value);
        }
      }
    peaks.push({ min, max });
  }
  return peaks;
}

export async function decodeWaveform(data) {
  const AudioContextClass =
    globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AudioContextClass)
    throw new Error("Audio decoding is not available in this browser.");
  const context = new AudioContextClass();
  try {
    const buffer = await context.decodeAudioData(data.slice(0));
    const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) =>
      buffer.getChannelData(i),
    );
    return {
      peaks: extractPeaks(channels),
      duration: buffer.duration,
      sampleRate: buffer.sampleRate,
      channels: buffer.numberOfChannels,
    };
  } finally {
    await context.close();
  }
}

export class Waveform {
  constructor(canvas, onSeek) {
    this.canvas = canvas;
    this.onSeek = onSeek;
    this.peaks = [];
    this.progress = 0;
    this.duration = 0;
    this.analyser = null;
    this.liveData = null;
    this.playing = false;
    this.context = canvas.getContext("2d");
    this.canvas.width = 320;
    this.canvas.height = 112;
    this.dragging = false;
    this.canvas.addEventListener("pointerdown", (event) => {
      if (event.button !== 0 || !this.peaks.length) return;
      event.preventDefault();
      this.dragging = true;
      canvas.setPointerCapture(event.pointerId);
      this.seekPointer(event);
    });
    this.canvas.addEventListener("pointermove", (event) => {
      if (this.dragging) this.seekPointer(event);
    });
    const end = () => {
      this.dragging = false;
    };
    this.canvas.addEventListener("pointerup", end);
    this.canvas.addEventListener("pointercancel", end);
    this.canvas.addEventListener("lostpointercapture", end);
    this.canvas.addEventListener("keydown", (event) => {
      if (!this.duration) return;
      let target = this.progress * this.duration;
      if (event.key === "ArrowRight" || event.key === "ArrowUp") target += 5;
      else if (event.key === "ArrowLeft" || event.key === "ArrowDown")
        target -= 5;
      else if (event.key === "Home") target = 0;
      else if (event.key === "End") target = this.duration;
      else return;
      event.preventDefault();
      this.onSeek(clamp(target, 0, this.duration) / this.duration);
    });
    this.observer = new ResizeObserver(() => this.draw());
    this.observer.observe(canvas);
    this.draw();
  }

  seekPointer(event) {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width)
      this.onSeek(clamp((event.clientX - rect.left) / rect.width, 0, 1));
  }

  setAudio(peaks, duration) {
    this.peaks = peaks;
    this.duration = duration;
    this.progress = 0;
    this.resetLive();
    this.draw();
    this.canvas.setAttribute("aria-disabled", String(!peaks.length));
    this.canvas.setAttribute("aria-valuemax", String(Math.round(duration)));
  }

  setProgress(progress) {
    this.progress = clamp(progress, 0, 1);
    this.draw();
  }

  setAnalyser(analyser) {
    this.analyser = analyser;
    this.liveData = new Float32Array(analyser.fftSize);
    this.draw();
  }

  setPlaying(playing) {
    this.playing = playing;
    this.draw();
  }

  resetLive() {
    this.liveData?.fill(0);
  }

  draw() {
    const ctx = this.context;
    if (!ctx) return;
    const width = clamp(
        Math.floor((this.canvas.clientWidth || 640) / 2),
        140,
        384,
      ),
      height = 112;
    if (this.canvas.width !== width) this.canvas.width = width;
    if (this.canvas.height !== height) this.canvas.height = height;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, width, height);
    const center = 94,
      playhead = Math.round(this.progress * (width - 1));
    ctx.fillStyle = "#ffffff";
    // Read the actual playing signal. Pause holds its last samples; Stop clears them.
    if (this.playing && this.analyser && this.liveData) {
      this.analyser.getFloatTimeDomainData(this.liveData);
    }
    const samples = this.liveData;
    for (let x = 0; x < width; x += 2) {
      let min = 0,
        max = 0;
      if (samples) {
        const from = Math.floor((x * samples.length) / width);
        const to = Math.max(
          from + 1,
          Math.floor(((x + 2) * samples.length) / width),
        );
        for (let i = from; i < Math.min(to, samples.length); i++) {
          min = Math.min(min, samples[i]);
          max = Math.max(max, samples[i]);
        }
      }
      const top = 34 - Math.round(clamp(max, 0, 1) * 15) * 2;
      const bottom = 34 - Math.round(clamp(min, -1, 0) * 15) * 2;
      ctx.fillRect(x, top, 2, Math.max(2, bottom - top));
    }
    for (let x = 0; x < width; x += 4) {
      ctx.fillRect(x, 73, 2, 1);
      ctx.fillRect(x, center, 1, 1);
    }
    if (!this.peaks.length) return;
    // The lower envelope shows the whole track and is separate from the live trace.
    const maxAmplitude = this.peaks.reduce(
      (max, p) => Math.max(max, Math.abs(p.min), Math.abs(p.max)),
      0.01,
    );
    const barCount = Math.floor(width / 3);
    for (let bar = 0; bar < barCount; bar++) {
      const from = Math.floor((bar * this.peaks.length) / barCount),
        to = Math.max(
          from + 1,
          Math.floor(((bar + 1) * this.peaks.length) / barCount),
        );
      let min = 0,
        max = 0;
      for (let i = from; i < Math.min(to, this.peaks.length); i++) {
        min = Math.min(min, this.peaks[i].min);
        max = Math.max(max, this.peaks[i].max);
      }
      const upper = Math.max(1, Math.round((max / maxAmplitude) * 14)),
        lower = Math.max(1, Math.round((-min / maxAmplitude) * 14));
      const x = bar * 3,
        top = center - upper,
        bottom = center + lower;
      if (x <= playhead) ctx.fillRect(x, top, 2, bottom - top + 1);
      else
        for (let y = top; y <= bottom; y++)
          ctx.fillRect(x + ((y + bar) % 2), y, 1, 1);
    }
    ctx.fillRect(playhead, 77, 1, height - 79);
    ctx.fillRect(Math.max(0, playhead - 1), 75, 3, 3);
    ctx.fillRect(Math.max(0, playhead - 1), height - 3, 3, 3);
    this.canvas.setAttribute(
      "aria-valuenow",
      String(Math.round(this.progress * this.duration)),
    );
    this.canvas.setAttribute(
      "aria-valuetext",
      `${Math.round(this.progress * this.duration)} of ${Math.round(this.duration)} seconds`,
    );
  }
}
