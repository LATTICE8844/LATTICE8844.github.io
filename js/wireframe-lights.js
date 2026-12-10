import { SongLightProfiles, profileVisual } from "./song-light-profiles.js?v=song-profiles-1";

// Decorative only. The existing player owns every audio node and playback call.
export const LIGHT_SETTINGS = Object.freeze({
  speed: 30, radius: 20, trail: 12, sampleMs: 80,
  thresholdTwo: .32, thresholdThree: .68, hysteresis: .09,
  countHold: 1.1, attack: .22, release: .85, rmsFullScale: .35,
});
const SVG = 'http://www.w3.org/2000/svg';
const MAIN = '.system-bar, .sidebar, .boot-log, .archive-browser, .system-info, .archive-banner, .taskbar';
const installations = new WeakMap();
const stylesheets = new WeakMap();
let sequence = 0;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const modulo = (n, length) => ((n % length) + length) % length;

// Safari (including other iPhone browsers) gets the owner's lighter two-point cap.
export function maxLightsFor(userAgent = '') {
  return /AppleWebKit\//.test(userAgent) && !/(?:Chrome|Chromium|Edg|OPR)\//.test(userAgent) ? 2 : 3;
}

export function makeBorderPath(width, height, sides = [true, true, true, true]) {
  const w = Math.max(0, Number(width) || 0), h = Math.max(0, Number(height) || 0);
  if (!w || !h) return { d: '', segments: [], length: 0, closed: false };
  const edges = [[0, 0, w, 0], [w, 0, w, h], [w, h, 0, h], [0, h, 0, 0]];
  const segments = []; let d = '', length = 0, previous;
  edges.forEach(([x1, y1, x2, y2], i) => {
    if (!sides[i]) return;
    const size = Math.hypot(x2 - x1, y2 - y1);
    if (!previous || previous.x2 !== x1 || previous.y2 !== y1) d += `M${x1} ${y1}`;
    d += `L${x2} ${y2}`;
    const part = { x1, y1, x2, y2, length: size };
    segments.push(part); previous = part; length += size;
  });
  const closed = segments.length === 4;
  return { d: d + (closed ? 'Z' : ''), segments, length, closed };
}

export function pointAtDistance(path, distance) {
  if (!path.length) return { x: 0, y: 0 };
  let at = !path.closed && distance === path.length ? path.length : modulo(distance, path.length);
  for (const segment of path.segments) {
    if (at <= segment.length) {
      const t = at / segment.length;
      return { x: segment.x1 + (segment.x2 - segment.x1) * t, y: segment.y1 + (segment.y2 - segment.y1) * t };
    }
    at -= segment.length;
  }
  const last = path.segments[path.segments.length - 1];
  return { x: last.x2, y: last.y2 };
}

export function travelPoint(path, distance, index = 0) {
  if (!path.length) return { x: 0, y: 0 };
  let at = (index === 1 ? -distance : distance) + (index === 1 ? path.length / 2 : index === 2 ? path.length / 3 : 0);
  // Single-sided existing dividers reflect at their ends; no new sides are drawn.
  if (!path.closed) { at = modulo(at, path.length * 2); if (at > path.length) at = path.length * 2 - at; }
  return pointAtDistance(path, at);
}

export class MusicEnvelope {
  constructor(maxLights = 3) { this.maxLights = maxLights === 2 ? 2 : 3; this.reset(); }
  reset() { this.level = 0; this.count = 1; this.age = 0; this.pending = null; }
  update(rms, dt) {
    const target = clamp((Number(rms) || 0) / LIGHT_SETTINGS.rmsFullScale, 0, 1);
    const elapsed = Math.max(0, Number(dt) || 0);
    const time = target > this.level ? LIGHT_SETTINGS.attack : LIGHT_SETTINGS.release;
    this.level += (target - this.level) * (1 - Math.exp(-elapsed / time));
    const { thresholdTwo: two, thresholdThree: three, hysteresis: margin } = LIGHT_SETTINGS;
    let next = this.count;
    if (this.count === 1 && this.level >= two) next = 2;
    else if (this.count === 2 && this.level >= three && this.maxLights > 2) next = 3;
    else if (this.count === 3 && this.level < three - margin) next = 2;
    else if (this.count === 2 && this.level < two - margin) next = 1;
    if (next === this.count) { this.pending = null; this.age = 0; }
    else {
      if (this.pending !== next) { this.pending = next; this.age = 0; }
      this.age += elapsed;
      if (this.age >= LIGHT_SETTINGS.countHold) { this.count = next; this.pending = null; this.age = 0; }
    }
    return this;
  }
}

export function readMusicRms(player, samples) {
  if (!player?.analyser || !samples?.length || player.audio?.paused !== false || player.audio?.ended || player.audioContext?.state !== 'running') return 0;
  try {
    player.analyser.getFloatTimeDomainData(samples);
    let sum = 0;
    for (const value of samples) { if (!Number.isFinite(value)) return 0; sum += value * value; }
    return Math.sqrt(sum / samples.length);
  } catch { return 0; }
}

function element(document, tag, attributes = {}) {
  const node = document.createElementNS(SVG, tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
  return node;
}

// Only paint a tiny tile around each point, not a full-window animated SVG.
export function localBorderPath(path, head, size) {
  const dx = size / 2 - head.x, dy = size / 2 - head.y;
  let d = '';
  for (const segment of path.segments) {
    let x1 = segment.x1 + dx, x2 = segment.x2 + dx, y1 = segment.y1 + dy, y2 = segment.y2 + dy;
    if (y1 === y2) {
      if (y1 < 0 || y1 > size || Math.max(x1, x2) < 0 || Math.min(x1, x2) > size) continue;
      x1 = clamp(x1, 0, size); x2 = clamp(x2, 0, size);
    } else {
      if (x1 < 0 || x1 > size || Math.max(y1, y2) < 0 || Math.min(y1, y2) > size) continue;
      y1 = clamp(y1, 0, size); y2 = clamp(y2, 0, size);
    }
    d += `M${x1.toFixed(3)} ${y1.toFixed(3)}L${x2.toFixed(3)} ${y2.toFixed(3)}`;
  }
  return d;
}

// Local visual analysis only: relative loudness plus positive band-energy change.
export class MusicActivity {
  constructor() { this.reset(); }
  reset() { this.tier = 0; this.reference = 0; this.previous = [0, 0, 0]; this.hold = 0; }
  update(rms, bands, dt) {
    if (rms < .0015) { this.reset(); return this.tier; }
    const prior = this.reference || rms;
    const flux = bands.reduce((sum, v, i) => sum + Math.max(0, v - this.previous[i]), 0) / 3;
    this.previous = bands.slice();
    this.reference = prior + (rms - prior) * (1 - Math.exp(-dt / 3));
    if (rms > Math.max(.025, prior * 1.28) || (this.tier > 0 && flux > .045)) this.hold = .65;
    else this.hold = Math.max(0, this.hold - dt);
    this.tier = this.hold > 0 ? 2 : 1;
    return this.tier;
  }
}
export const REACTIVE_STYLES = Object.freeze([
  { brightness: .72, radius: 20, trail: 12, halo: .24, width: 3.5 },
  { brightness: .94, radius: 24, trail: 16, halo: .48, width: 5 },
  { brightness: 1, radius: 36, trail: 30, halo: 1, width: 10 },
]);

export class TravelingWireframe {
  constructor(desktop, manager, { readPlayer = () => null } = {}) {
    this.desktop = desktop; this.manager = manager; this.readPlayer = readPlayer;
    this.document = desktop.ownerDocument; this.view = this.document.defaultView;
    this.root = this.document.documentElement; this.records = new Map();
    this.envelope = new MusicEnvelope(maxLightsFor(this.view.navigator?.userAgent)); this.alphas = [1, 0, 0];
    this.activity = new MusicActivity(); this.intensity = .72;
    this.profiles = new SongLightProfiles(); this.profileState = null; this.profileAppearance = null;
    this.frequencySamples = new Uint8Array(1024);
    this.distance = 0; this.rms = 0; this.samples = new Float32Array(2048);
    this.frameId = null; this.last = null; this.sampleAt = 0; this.visibilityAt = 0;
    this.destroyed = false; this.active = false;
    this.media = this.view.matchMedia('(prefers-reduced-motion: reduce)');
    this.resizeObserver = new this.view.ResizeObserver(entries => {
      for (const entry of entries) { const record = this.records.get(entry.target); if (record) this.resize(record); }
      this.refreshVisibility();
    });
    this.hostObserver = new this.view.MutationObserver(() => { this.positionWindows(); this.refreshVisibility(); });
    this.rootObserver = new this.view.MutationObserver(() => this.sync());
    this.rootObserver.observe(this.root, { attributes: true, attributeFilter: ['data-effects', 'data-stabilized'] });
    this.onChange = () => this.sync();
    this.onViewport = () => this.positionWindows();
    this.view.addEventListener?.('scroll', this.onViewport, true);
    this.view.addEventListener?.('resize', this.onViewport);
    this.onWindow = () => { this.collect(); this.refreshVisibility(); };
    for (const name of ['windowopened', 'windowclosed', 'windowminimized']) desktop.addEventListener(name, this.onWindow);
    this.document.addEventListener('visibilitychange', this.onChange);
    this.media.addEventListener?.('change', this.onChange);
    this.collect(); this.sync();
  }

  collect() {
    for (const host of this.document.querySelectorAll(MAIN)) this.attach(host);
    for (const win of this.manager.windows.values()) {
      const host = win.el;
      if (host.matches('.net-slide-window') || host.querySelector('.lattice-net-content, iframe')) continue;
      this.attach(host);
      if (win.task) this.attach(win.task);
    }
  }

  attach(host) {
    if (this.records.has(host)) return;
    host.classList.add('wireframe-light-host');
    const svg = this.document.createElement('div');
    svg.className = 'wireframe-light-overlay'; svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('hidden', '');
    const single = host.matches('.task-button');
    const lights = Array.from({ length: single ? 1 : this.envelope.maxLights }, (_, index) => {
      const size = (36 + 30 + 4) * 2;
      const sprite = this.document.createElement('div'); sprite.className = 'wireframe-light-sprite';
      sprite.style.width = `${size}px`; sprite.style.height = `${size}px`;
      const drawing = element(this.document, 'svg', { width: size, height: size, viewBox: `0 0 ${size} ${size}`, focusable: 'false' });
      sprite.append(drawing);
      const defs = element(this.document, 'defs'); drawing.append(defs);
      const id = `lattice-wire-light-${++sequence}`;
      const gradient = element(this.document, 'radialGradient', { id, gradientUnits: 'userSpaceOnUse', r: LIGHT_SETTINGS.radius, fx: size / 2, fy: size / 2, 'color-interpolation': 'sRGB' });
      for (const [offset, opacity, name] of [[0, 1, 'point'], [.2, .8, 'point'], [.64, .22, 'trail'], [1, 0, 'trail']])
        gradient.append(element(this.document, 'stop', { offset, 'stop-opacity': opacity, class: `wireframe-light-${name}` }));
      defs.append(gradient);
      const group = element(this.document, 'g');
      sprite.style.opacity = index ? '0' : '.72';
      const halo = element(this.document, 'path', { class: 'wireframe-light-halo', stroke: `url(#${id})`, fill: 'none' });
      const core = element(this.document, 'path', { class: 'wireframe-light-core', stroke: `url(#${id})`, fill: 'none' });
      group.append(halo, core); drawing.append(group); svg.append(sprite);
      return { group, gradient, halo, core, sprite, drawing, size };
    });
    const floating = single || host.matches('.app-window');
    if (floating) {
      svg.classList.add('wireframe-light-floating');
      svg.style.setProperty('--wireframe-light-orange', this.view.getComputedStyle(host).getPropertyValue('--wireframe-light-orange'));
    }
    (floating ? this.document.body : host).append(svg);
    const onScroll = () => { if (!floating) svg.style.transform = `translate(${host.scrollLeft}px, ${host.scrollTop}px)`; };
    host.addEventListener('scroll', onScroll, { passive: true }); onScroll();
    const record = { host, svg, lights, floating, single, onScroll, path: makeBorderPath(0, 0), visible: false, seed: (sequence * 61) % 499 };
    this.records.set(host, record); this.resize(record);
    this.resizeObserver.observe(host);
    this.hostObserver.observe(host, { attributes: true, attributeFilter: ['hidden', 'class', 'style'] });
  }

  resize(record) {
    const style = this.view.getComputedStyle(record.host);
    const sides = ['Top', 'Right', 'Bottom', 'Left'].map(side => parseFloat(style[`border${side}Width`]) > 0 && style[`border${side}Style`] !== 'none');
    const width = record.host.clientWidth, height = record.host.clientHeight;
    record.path = makeBorderPath(Math.max(0, width - 1), Math.max(0, height - 1), sides);
    this.positionWindow(record);
  }

  positionWindow(record) {
    if (!record.floating) return;
    const r = record.host.getBoundingClientRect();
    record.svg.style.left = `${r.left + record.host.clientLeft}px`;
    record.svg.style.top = `${r.top + record.host.clientTop}px`;
    record.svg.style.width = `${record.host.clientWidth}px`;
    record.svg.style.height = `${record.host.clientHeight}px`;
    if (record.single) {
      const strip = record.host.closest('.taskbar-windows').getBoundingClientRect();
      record.svg.style.clipPath = `inset(0 ${Math.max(0, r.right - strip.right)}px 0 ${Math.max(0, strip.left - r.left)}px)`;
    }
  }

  positionWindows() {
    for (const record of this.records.values()) this.positionWindow(record);
  }

  exposed(host) {
    if (!host.isConnected || host.hidden || host.closest('[hidden]')) return false;
    const r = host.getBoundingClientRect(), w = this.view.innerWidth, h = this.view.innerHeight;
    if (!r.width || !r.height || r.right <= 0 || r.bottom <= 0 || r.left >= w || r.top >= h) return false;
    // Covered ordinary windows still contribute their orange traces.
    if (host.matches('.app-window') || !this.document.elementFromPoint) return true;
    const points = [[.5, .5], [.5, .01], [.99, .5], [.5, .99], [.01, .5]];
    return points.some(([x, y]) => {
      const px = r.left + clamp(r.width * x, 2, Math.max(2, r.width - 2));
      const py = r.top + clamp(r.height * y, 2, Math.max(2, r.height - 2));
      return px >= 0 && py >= 0 && px < w && py < h && host.contains(this.document.elementFromPoint(px, py));
    });
  }

  refreshVisibility() {
    for (const record of this.records.values()) {
      record.visible = this.active && record.path.length > 0 && this.exposed(record.host);
      record.svg.toggleAttribute('hidden', !record.visible);
    }
    if (this.active && [...this.records.values()].some(record => record.visible)) this.start();
    else this.stop();
  }

  sync() {
    this.active = !this.destroyed && !this.document.hidden && !this.media.matches && this.root.dataset.effects === 'on' && this.root.dataset.stabilized !== 'true';
    if (!this.active) { this.profiles?.reset(); this.profileState = null; this.profileAppearance = null; this.activity?.reset(); this.intensity = .72; this.envelope.reset(); this.alphas = [1, 0, 0]; this.rms = 0; }
    this.refreshVisibility();
  }

  start() {
    if (this.active && !this.destroyed && this.frameId === null && [...this.records.values()].some(record => record.visible))
      this.frameId = this.view.requestAnimationFrame(now => this.frame(now));
  }
  stop() { this.view.cancelAnimationFrame(this.frameId); this.frameId = null; this.last = null; }

  frame(now) {
    this.frameId = null;
    if (!this.active || this.destroyed) return;
    const dt = this.last === null ? 0 : Math.max(0, (now - this.last) / 1000); this.last = now;
    this.distance += dt * LIGHT_SETTINGS.speed; // Deliberately independent of music.
    if (now >= this.sampleAt) {
      const player = this.readPlayer();
      const size = player?.analyser?.fftSize || 2048;
      if (this.samples.length !== size) this.samples = new Float32Array(size);
      this.rms = readMusicRms(player, this.samples);
      const bands = [0, 0, 0];
      if (this.rms >= .0015 && player?.analyser?.getByteFrequencyData) {
        const length = player.analyser.frequencyBinCount || size / 2;
        if (this.frequencySamples.length !== length) this.frequencySamples = new Uint8Array(length);
        try {
          player.analyser.getByteFrequencyData(this.frequencySamples);
          const hz = (player.audioContext.sampleRate || 48000) / size;
          for (const [i, low, high] of [[0, 20, 250], [1, 250, 2000], [2, 2000, 10000]]) {
            const first = Math.max(0, Math.floor(low / hz)), last = Math.min(length, Math.ceil(high / hz));
            for (let bin = first; bin < last; bin++) bands[i] += this.frequencySamples[bin] / 255;
            bands[i] /= Math.max(1, last - first);
          }
        } catch {} // Analysis failure must never affect playback.
      }
      this.activity?.update(this.rms, bands, LIGHT_SETTINGS.sampleMs / 1000);
      this.profileState = this.profiles?.sample(player, this.frequencySamples, this.rms, LIGHT_SETTINGS.sampleMs / 1000) || null;
      this.profileAppearance = this.profileState ? profileVisual(this.profileState, REACTIVE_STYLES) : null;
      this.sampleAt = now + LIGHT_SETTINGS.sampleMs;
    }
    const tier = this.profileState ? this.profileState.intensity >= .72 ? 2 : this.profileState.intensity > .02 ? 1 : 0 : this.activity?.tier || 0;
    const visual = this.profileAppearance || REACTIVE_STYLES[tier];
    // Existing point caps remain: quiet one, music two, peaks three (WebKit two).
    const targetRms = this.profileState ? this.profileState.intensity * .35 : tier === 2 ? .35 : tier === 1 ? .18 : 0;
    this.envelope.update(targetRms, dt);
    for (let i = 0; i < 3; i++) this.alphas[i] += ((i < this.envelope.count ? 1 : 0) - this.alphas[i]) * (1 - Math.exp(-dt / .45));
    this.intensity = (this.intensity ?? .72) + (visual.brightness - (this.intensity ?? .72)) * (1 - Math.exp(-dt / .4));
    const brightness = this.intensity;
    const visualKey = `${visual.radius}/${visual.halo}/${visual.width}/${!!this.profileState}`;
    for (const record of this.records.values()) {
      if (!record.visible) continue;
      record.lights.forEach((light, i) => {
        const opacity = (this.alphas[i] * brightness).toFixed(4);
        if (light.sprite.style.opacity !== opacity) light.sprite.style.opacity = opacity;
        if (this.alphas[i] < .002) return;
        if (light.visualKey !== visualKey) {
          light.gradient.setAttribute('r', visual.radius);
          light.halo.style.opacity = String(visual.halo);
          light.halo.style.strokeWidth = String(visual.width);
          light.halo.style.transition = this.profileState ? 'opacity .12s ease-out, stroke-width .12s ease-out' : '';
          light.tier = tier; light.visualKey = visualKey;
        }
        const at = this.distance + record.seed;
        const head = travelPoint(record.path, at, i), tail = travelPoint(record.path, at - visual.trail, i);
        const half = light.size / 2;
        light.sprite.style.transform = `translate3d(${(head.x - half).toFixed(3)}px, ${(head.y - half).toFixed(3)}px, 0)`;
        const cx = (tail.x - head.x + half).toFixed(3), cy = (tail.y - head.y + half).toFixed(3);
        if (light.cx !== cx) { light.gradient.setAttribute('cx', cx); light.cx = cx; }
        if (light.cy !== cy) { light.gradient.setAttribute('cy', cy); light.cy = cy; }
        const d = localBorderPath(record.path, head, light.size);
        if (light.d !== d) { light.core.setAttribute('d', d); light.halo.setAttribute('d', d); light.d = d; }
      });
    }
    if (now >= this.visibilityAt) { this.visibilityAt = now + 500; this.refreshVisibility(); }
    this.start();
  }

  destroy() {
    this.destroyed = true; this.stop(); this.profiles?.destroy();
    this.resizeObserver.disconnect(); this.hostObserver.disconnect(); this.rootObserver.disconnect();
    for (const name of ['windowopened', 'windowclosed', 'windowminimized']) this.desktop.removeEventListener(name, this.onWindow);
    this.view.removeEventListener?.('scroll', this.onViewport, true);
    this.view.removeEventListener?.('resize', this.onViewport);
    this.document.removeEventListener('visibilitychange', this.onChange); this.media.removeEventListener?.('change', this.onChange);
    for (const record of this.records.values()) {
      record.host.removeEventListener('scroll', record.onScroll);
      record.svg.remove(); record.host.classList.remove('wireframe-light-host');
    }
    this.records.clear(); installations.delete(this.desktop);
  }
}

export async function installWireframeLights(desktop, manager, options) {
  if (installations.has(desktop)) return installations.get(desktop);
  const document = desktop.ownerDocument;
  if (!stylesheets.has(document)) {
    const link = document.createElement('link'); link.rel = 'stylesheet';
    link.href = new URL('../wireframe-lights.css?v=song-profiles-1', import.meta.url).href;
    link.setAttribute('data-wireframe-light-style', '');
    const ready = new Promise((resolve, reject) => {
      link.addEventListener('load', resolve, { once: true });
      link.addEventListener('error', () => { link.remove(); reject(new Error('Wireframe lighting stylesheet unavailable')); }, { once: true });
      document.head.append(link);
    }).catch(error => { stylesheets.delete(document); throw error; });
    stylesheets.set(document, ready);
  }
  const pending = stylesheets.get(document).then(() => {
    const controller = new TravelingWireframe(desktop, manager, options);
    installations.set(desktop, controller); return controller;
  }).catch(error => { installations.delete(desktop); throw error; });
  installations.set(desktop, pending); return pending;
}
