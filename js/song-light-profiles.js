// Decorative data reader only. Never creates, starts, seeks or rewires audio.
const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
const smooth = (low, high, value) => { const x = clamp((value - low) / (high - low)); return x * x * (3 - 2 * x); };
const emptyCues = () => ({ sub: 0, bass: 0, percussion: 0, high: 0 });
const BAND_RANGES = [[20, 60], [60, 250], [150, 600], [1500, 6000], [6000, 11000]];

export function profileKey(track) {
  return track?.originalSrc?.split('/').pop()?.replace(/\.wav$/i, '') || null;
}

export function validateProfiles(data) {
  if (data?.version !== 1 || !data.tracks || typeof data.tracks !== 'object') throw Error('Unsupported light profile data');
  for (const track of Object.values(data.tracks)) {
    if (!(track.duration > 0) || !(track.step > 0) || track.step > 1 || !track.source?.verified || !/^[a-f0-9]{64}$/.test(track.source.sha256)
      || !Array.isArray(track.frames) || track.frames.length < 2 || Math.abs((track.frames.length - 1) * track.step - track.duration) > track.step + .01)
      throw Error('Invalid light profile');
    for (const frame of track.frames) if (!Array.isArray(frame) || frame.length !== 5 || frame.some(v => !Number.isFinite(v) || v < 0 || v > 1000)) throw Error('Invalid profile frame');
    let last = -1;
    if (!Array.isArray(track.events)) throw Error('Invalid profile accents');
    for (const event of track.events) {
      if (!Array.isArray(event) || event.length !== 3 || !event.every(Number.isFinite) || event[0] < last || event[0] < 0 || event[0] > track.duration || !Number.isInteger(event[1]) || event[1] < 0 || event[1] > 3 || event[2] < 0 || event[2] > 1000) throw Error('Invalid profile accent');
      last = event[0];
    }
  }
  return data;
}

// Lookup follows native currentTime; seeking never replays a queue of old events.
export function sampleProfile(track, seconds) {
  if (!Number.isFinite(seconds) || seconds < 0 || seconds > track.duration) return { intensity: 0, cues: emptyCues() };
  const at = seconds / track.step, first = Math.min(track.frames.length - 1, Math.floor(at));
  const next = Math.min(first + 1, track.frames.length - 1), blend = at - first;
  const values = track.frames[first].map((v, i) => (v + (track.frames[next][i] - v) * blend) / 1000);
  const pulse = [0, 0, 0, 0], decay = [.32, .22, .14, .17];
  let lo = 0, hi = track.events.length;
  while (lo < hi) { const mid = (lo + hi) >>> 1; if (track.events[mid][0] <= seconds) lo = mid + 1; else hi = mid; }
  for (let i = lo - 1; i >= 0 && seconds - track.events[i][0] < .6; i--) {
    const [time, kind, strength] = track.events[i];
    pulse[kind] = Math.max(pulse[kind], strength / 1000 * Math.exp(-(seconds - time) / decay[kind]));
  }
  return {
    intensity: clamp(values[0]),
    cues: { sub: Math.max(values[1] * .65, pulse[0]), bass: Math.max(values[2] * .55, pulse[1]), percussion: Math.max(values[3] * .3, pulse[2]), high: Math.max(values[4] * .4, pulse[3]) },
  };
}

// Each range has its own live reference, so mids cannot set the bass threshold.
export class LiveBandAccents {
  constructor() { this.reset(); }
  reset() { this.mean = null; this.previous = null; this.cues = emptyCues(); }
  update(spectrum, sampleRate, fftSize, dt) {
    if (!spectrum?.length) { this.reset(); return this.cues; }
    const hz = sampleRate / fftSize;
    const levels = BAND_RANGES.map(([low, high]) => {
      const start = Math.max(0, Math.floor(low / hz)), end = Math.min(spectrum.length, Math.ceil(high / hz));
      let sum = 0; for (let i = start; i < end; i++) sum += spectrum[i] / 255;
      return sum / Math.max(1, end - start);
    });
    if (!this.mean) { this.mean = levels.slice(); this.previous = levels; return this.cues; }
    const rise = levels.map((v, i) => clamp((v - this.previous[i]) / Math.max(.025, this.mean[i] * .3)));
    const sustained = i => clamp((levels[i] / Math.max(.025, this.mean[i]) - 1) * 2);
    const target = { sub: Math.max(rise[0], sustained(0)), bass: Math.max(rise[1], sustained(1)), percussion: Math.sqrt(rise[2] * rise[3]), high: rise[4] };
    for (const key of Object.keys(this.cues)) {
      const tau = target[key] > this.cues[key] ? .035 : key === 'sub' || key === 'bass' ? .4 : .2;
      this.cues[key] += (target[key] - this.cues[key]) * (1 - Math.exp(-dt / tau));
    }
    this.mean = this.mean.map((v, i) => v + (levels[i] - v) * (1 - Math.exp(-dt / 3)));
    this.previous = levels;
    return this.cues;
  }
}

export class SongLightProfiles {
  constructor({ fetch: fetcher = globalThis.fetch?.bind(globalThis), url = new URL('../assets/music-light-profiles.json?v=song-profiles-1', import.meta.url) } = {}) {
    this.fetcher = fetcher; this.url = url; this.data = null; this.pending = null; this.error = null;
    this.abort = new AbortController(); this.live = new LiveBandAccents(); this.reset();
  }
  reset() { this.trackKey = null; this.lastTime = null; this.current = null; this.live.reset(); }
  load() {
    if (!this.pending && this.fetcher) this.pending = Promise.resolve().then(() => this.fetcher(this.url, { signal: this.abort.signal, priority: 'low' }))
      .then(response => { if (!response.ok) throw Error('Light profiles unavailable'); return response.json(); })
      .then(validateProfiles).then(data => { if (!this.abort.signal.aborted) this.data = data; return data; })
      .catch(error => { this.error = error.message; return null; });
    return this.pending;
  }
  sample(player, spectrum, rms = 0, dt = .08) {
    const key = profileKey(player?.tracks?.[player.index]);
    if (!key) return this.current = null;
    this.load(); // Never awaited by playback or selection.
    const track = this.data?.tracks[key], audio = player.audio;
    if (!track || !audio) return this.current = null;
    if (Number.isFinite(audio.duration) && audio.duration > 0 && Math.abs(audio.duration - track.duration) > .5) return this.current = null;
    const time = audio.currentTime;
    if (key !== this.trackKey || this.lastTime === null || Math.abs(time - this.lastTime) > .75) this.live.reset();
    this.trackKey = key; this.lastTime = time;
    if (audio.paused || audio.ended || audio.muted || audio.volume === 0 || audio.seeking || (Number.isFinite(audio.readyState) && audio.readyState < 3) || !Number.isFinite(time)) {
      this.live.reset(); return this.current = { profiled: true, key, time, intensity: 0, cues: emptyCues() };
    }
    const result = sampleProfile(track, time);
    let live = emptyCues();
    if (rms >= .0015 && player.audioContext?.state === 'running') live = this.live.update(spectrum, player.audioContext.sampleRate || 48000, player.analyser?.fftSize || 2048, dt);
    else this.live.reset();
    for (const name of Object.keys(result.cues)) result.cues[name] = Math.max(result.cues[name], live[name] * .65);
    return this.current = { profiled: true, key, time, ...result };
  }
  destroy() { this.abort.abort(); this.data = null; this.pending = null; this.fetcher = null; this.reset(); }
}

// Profile shapes the main glow; bounded band accents do not become a light show.
export function profileVisual(signal, anchors) {
  const score = clamp(signal.intensity), cues = signal.cues;
  const mix = (a, b, amount) => Object.fromEntries(Object.keys(a).map(key => [key, a[key] + (b[key] - a[key]) * amount]));
  const visual = score < .26 ? mix(anchors[0], anchors[1], smooth(0, .26, score)) : mix(anchors[1], anchors[2], smooth(.26, .9, score) * .85);
  if (score > 0) {
    const low = Math.max(cues.sub, cues.bass), percussion = cues.percussion, high = cues.high;
    visual.brightness = Math.min(1, visual.brightness + percussion * .035 + high * .015);
    visual.radius = Math.min(anchors[2].radius, visual.radius + low * 3);
    visual.halo = Math.min(1, visual.halo + low * .1);
    visual.width = Math.min(anchors[2].width, visual.width + percussion * 1.8);
    visual.trail = Math.min(anchors[2].trail, visual.trail + high * 4 + percussion * 2);
  }
  // Bound attribute churn; tiny SVG tiles and the existing renderer remain.
  visual.radius = Math.round(visual.radius * 4) / 4;
  visual.width = Math.round(visual.width * 10) / 10;
  visual.halo = Math.round(visual.halo * 50) / 50;
  visual.trail = Math.round(visual.trail * 2) / 2;
  return visual;
}
