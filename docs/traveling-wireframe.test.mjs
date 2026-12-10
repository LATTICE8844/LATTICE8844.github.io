import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LIGHT_SETTINGS,
  makeBorderPath,
  pointAtDistance,
  travelPoint,
  MusicEnvelope,
  readMusicRms,
  TravelingWireframe,
  installWireframeLights,
  localBorderPath,
  maxLightsFor,
  MusicActivity, REACTIVE_STYLES,
} from '../js/wireframe-lights.js';

const near = (actual, expected, epsilon = 1e-6) => {
  assert.ok(Number.isFinite(actual), `Expected a finite value, got ${actual}`);
  assert.ok(Math.abs(actual - expected) <= epsilon, `${actual} differs from ${expected}`);
};
const nearPoint = (actual, x, y) => {
  near(actual.x, x);
  near(actual.y, y);
};
function sustain(envelope, normalizedLevel, seconds, step = .02) {
  let remaining = seconds;
  while (remaining > 1e-9) {
    const dt = Math.min(step, remaining);
    envelope.update(normalizedLevel * .35, dt);
    remaining -= dt;
  }
  return envelope;
}

test('Safari and iPhone WebKit use two points while Chromium and Firefox retain three', () => {
  for (const ua of [
    'Mozilla/5.0 AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15',
    'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 CriOS/140.0 Mobile Safari/604.1',
    'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 EdgiOS/140.0 Mobile Safari/604.1',
  ]) assert.equal(maxLightsFor(ua), 2, ua);
  for (const ua of [
    'Mozilla/5.0 AppleWebKit/537.36 Chrome/140.0 Safari/537.36',
    'Mozilla/5.0 AppleWebKit/537.36 Chromium/140.0 Safari/537.36',
    'Mozilla/5.0 Gecko/20100101 Firefox/140.0', '',
  ]) assert.equal(maxLightsFor(ua), 3, ua);
  const light = new MusicEnvelope(2);
  sustain(light, 1, 8);
  assert.equal(light.count, 2);
  light.reset();
  assert.equal(light.count, 1);
  assert.equal(light.maxLights, 2);
  sustain(light, 0, 8);
  assert.equal(light.count, 1);
});

test('a complete border follows the rectangle, with distance measured in pixels', () => {
  const path = makeBorderPath(100, 60);
  assert.equal(path.closed, true);
  assert.equal(path.length, 320);
  assert.equal(path.segments.length, 4);
  assert.ok(typeof path.d === 'string' && path.d.length > 0);
  assert.deepEqual(path.segments.map(segment => segment.length), [100, 60, 100, 60]);
  nearPoint(pointAtDistance(path, 0), 0, 0);
  nearPoint(pointAtDistance(path, 45), 45, 0);
  nearPoint(pointAtDistance(path, 120), 100, 20);
  nearPoint(pointAtDistance(path, 195), 65, 60);
  nearPoint(pointAtDistance(path, 280), 0, 40);
});

test('travel wraps cleanly in both directions, including complete revolutions', () => {
  const path = makeBorderPath(100, 60);
  nearPoint(pointAtDistance(path, path.length), 0, 0);
  nearPoint(pointAtDistance(path, path.length * 100 + 45), 45, 0);
  nearPoint(pointAtDistance(path, -10), 0, 10);
  nearPoint(pointAtDistance(path, -path.length * 100 - 10), 0, 10);
});

test('omitted sides contribute no travel distance or diagonal connector', () => {
  const path = makeBorderPath(100, 60, [true, false, true, false]);
  assert.equal(path.closed, false);
  assert.equal(path.length, 200);
  assert.equal(path.segments.length, 2);
  assert.deepEqual(path.segments, [
    {x1: 0, y1: 0, x2: 100, y2: 0, length: 100},
    {x1: 100, y1: 60, x2: 0, y2: 60, length: 100},
  ]);
  nearPoint(pointAtDistance(path, 40), 40, 0);
  nearPoint(pointAtDistance(path, 110), 90, 60);
  nearPoint(pointAtDistance(path, 225), 25, 0);
});

test('empty and zero-size borders have a finite, safe fallback point', () => {
  for (const path of [makeBorderPath(0, 0), makeBorderPath(100, 60, [false, false, false, false])]) {
    assert.equal(path.length, 0);
    for (const distance of [0, 30, -30]) nearPoint(pointAtDistance(path, distance), 0, 0);
  }
});

test('every light travels at the same fixed pixel speed, with the second reversing direction', () => {
  const path = makeBorderPath(100, 60);
  const distanceOnBorder = ({x, y}) => {
    if (y === 0) return x;
    if (x === 100) return 100 + y;
    if (y === 60) return 160 + 100 - x;
    assert.equal(x, 0, 'A traveling light must remain on the border');
    return 260 + 60 - y;
  };
  const wrap = distance => ((distance % path.length) + path.length) % path.length;
  for (const index of [0, 1, 2]) {
    const origin = distanceOnBorder(travelPoint(path, 0, index));
    for (const seconds of [.1, .47, 1, 3.25, 14, 97]) {
      const actual = distanceOnBorder(travelPoint(path, LIGHT_SETTINGS.speed * seconds, index));
      const expected = wrap(origin + (index === 1 ? -1 : 1) * LIGHT_SETTINGS.speed * seconds);
      const difference = Math.abs(actual - expected);
      near(Math.min(difference, path.length - difference), 0);
    }
  }
});

test('a light reflects at the ends of an existing open divider without teleporting', () => {
  const path = makeBorderPath(100, 60, [true, false, false, false]);
  for (const [distance, x] of [[0, 0], [99, 99], [100, 100], [101, 99], [130, 70], [199, 1], [200, 0], [201, 1]]) {
    nearPoint(travelPoint(path, distance), x, 0);
  }
  const empty = makeBorderPath(0, 0);
  for (const index of [0, 1, 2]) nearPoint(travelPoint(empty, 123, index), 0, 0);
});

test('opposite points pass through their meeting position without stopping or reversing', () => {
  const path = makeBorderPath(100, 60), meeting = path.length / 4;
  const a = travelPoint(path, meeting, 0), b = travelPoint(path, meeting, 1);
  nearPoint(a, b.x, b.y);
  nearPoint(travelPoint(path, meeting - 1, 0), a.x - 1, a.y);
  nearPoint(travelPoint(path, meeting + 1, 0), a.x + 1, a.y);
  nearPoint(travelPoint(path, meeting - 1, 1), a.x + 1, a.y);
  nearPoint(travelPoint(path, meeting + 1, 1), a.x - 1, a.y);
});

test('painting is clipped to a small point tile while retaining only actual border segments', () => {
  for (const head of [{x: 0, y: 0}, {x: 100, y: 0}, {x: 100, y: 30}, {x: 45, y: 60}]) {
    const d = localBorderPath(makeBorderPath(100, 60), head, 72);
    assert.ok(d.length);
    assert.ok(d.match(/-?\d+(?:\.\d+)?/g).every(value => +value >= 0 && +value <= 72));
  }
  const d = localBorderPath(makeBorderPath(1000, 500, [true, false, false, false]), {x: 400, y: 0}, 72);
  assert.equal(d, 'M0.000 36.000L72.000 36.000');
});

test('the music envelope starts at one quiet light and responds gradually to real amplitude', () => {
  const envelope = new MusicEnvelope();
  assert.equal(envelope.count, 1);
  assert.equal(envelope.level, 0);
  envelope.update(.175, .02);
  assert.ok(envelope.level > 0 && envelope.level < .5);
  assert.equal(envelope.count, 1);
  sustain(envelope, .5, 4);
  near(envelope.level, .5, 1e-5);
  assert.equal(envelope.count, 2);
  sustain(envelope, 0, 10);
  assert.ok(envelope.level < .001);
  assert.equal(envelope.count, 1);
});

test('amplitude smoothing is independent of update frequency', () => {
  const coarse = new MusicEnvelope(), fine = new MusicEnvelope();
  sustain(coarse, .8, .2, .1);
  sustain(fine, .8, .2, .01);
  near(coarse.level, fine.level);
  sustain(coarse, 0, .2, .1);
  sustain(fine, 0, .2, .01);
  near(coarse.level, fine.level);
});

test('release falls more gently than attack rises', () => {
  const attacking = new MusicEnvelope();
  sustain(attacking, 1, .2);
  const releasing = new MusicEnvelope();
  sustain(releasing, 1, 8);
  const before = releasing.level;
  sustain(releasing, 0, .2);
  assert.ok(attacking.level > before - releasing.level);
  assert.ok(releasing.level > .5);
});

test('brief peaks do not change light count, sustained peaks reach three step by step', () => {
  const envelope = new MusicEnvelope();
  sustain(envelope, 1, LIGHT_SETTINGS.countHold * .5);
  assert.equal(envelope.count, 1);
  const counts = [envelope.count];
  for (let i = 0; i < 500; i++) {
    envelope.update(.35, .02);
    counts.push(envelope.count);
    assert.ok(Number.isInteger(envelope.count) && envelope.count >= 1 && envelope.count <= 3);
  }
  assert.equal(envelope.count, 3);
  for (let i = 1; i < counts.length; i++) assert.ok(Math.abs(counts[i] - counts[i - 1]) <= 1);
  assert.ok(counts.includes(2));
  for (let i = 0; i < 600; i++) {
    const previous = envelope.count;
    envelope.update(0, .02);
    assert.ok(Math.abs(envelope.count - previous) <= 1);
  }
  assert.equal(envelope.count, 1);
});

test('time spent quiet does not make a later short transient count as sustained activity', () => {
  const envelope = new MusicEnvelope();
  sustain(envelope, 0, 10);
  sustain(envelope, 1, .2);
  assert.equal(envelope.count, 1);
  sustain(envelope, 0, 8);
  assert.equal(envelope.count, 1);
  sustain(envelope, .5, 4);
  assert.equal(envelope.count, 2);
});

test('hysteresis prevents two-light and three-light states chattering around their thresholds', () => {
  const envelope = new MusicEnvelope();
  sustain(envelope, .5, 4);
  assert.equal(envelope.count, 2);
  sustain(envelope, LIGHT_SETTINGS.thresholdTwo - LIGHT_SETTINGS.hysteresis / 2, 5);
  assert.equal(envelope.count, 2);
  sustain(envelope, 1, 6);
  assert.equal(envelope.count, 3);
  sustain(envelope, LIGHT_SETTINGS.thresholdThree - LIGHT_SETTINGS.hysteresis / 2, 5);
  assert.equal(envelope.count, 3);
  sustain(envelope, LIGHT_SETTINGS.thresholdTwo - LIGHT_SETTINGS.hysteresis * 1.5, 10);
  assert.equal(envelope.count, 1);
});

function musicPlayer(samples = [.5, -.5, .5, -.5]) {
  const calls = {reads: 0, mutations: 0};
  const forbidden = () => { calls.mutations++; throw new Error('The visual effect must not mutate playback'); };
  const audio = Object.freeze({paused: false, ended: false, play: forbidden, pause: forbidden});
  const audioContext = Object.freeze({state: 'running', resume: forbidden, suspend: forbidden, close: forbidden, createAnalyser: forbidden, createMediaElementSource: forbidden});
  const analyser = Object.freeze({
    fftSize: samples.length,
    getFloatTimeDomainData(buffer) { calls.reads++; buffer.set(samples); },
    connect: forbidden,
    disconnect: forbidden,
  });
  return {calls, player: Object.freeze({audio, audioContext, analyser, ensureAudioGraph: forbidden})};
}

test('RMS reads the existing time-domain analyser without cancellation between opposite samples', () => {
  const {player, calls} = musicPlayer();
  const buffer = new Float32Array(player.analyser.fftSize);
  near(readMusicRms(player, buffer), .5);
  near(readMusicRms(player, buffer), .5);
  assert.equal(calls.reads, 2);
  assert.equal(calls.mutations, 0);
  assert.deepEqual([...buffer], [.5, -.5, .5, -.5]);
});

test('quiet music produces zero, rather than an invented activity signal', () => {
  const {player, calls} = musicPlayer([0, 0, 0, 0]);
  assert.equal(readMusicRms(player, new Float32Array(4)), 0);
  assert.equal(calls.reads, 1);
  assert.equal(calls.mutations, 0);
});

test('missing, paused, ended, or suspended music fails quiet without reading stale samples', () => {
  const {player, calls} = musicPlayer();
  const buffer = new Float32Array(4).fill(.8);
  const inactive = [
    null,
    {},
    {...player, analyser: null},
    {...player, audioContext: null},
    {...player, audio: {...player.audio, paused: true}},
    {...player, audio: {...player.audio, ended: true}},
    ...['suspended', 'interrupted', 'closed'].map(state => ({...player, audioContext: {...player.audioContext, state}})),
  ];
  for (const value of inactive) assert.equal(readMusicRms(value, buffer), 0);
  assert.equal(calls.reads, 0);
  assert.equal(calls.mutations, 0);
});

test('an unavailable analyser read cannot break playback or the visual controller', () => {
  const {player, calls} = musicPlayer();
  const unavailable = {...player, analyser: {...player.analyser, getFloatTimeDomainData() { throw new Error('Analysis unavailable'); }}};
  assert.equal(readMusicRms(unavailable, new Float32Array(4)), 0);
  assert.equal(calls.mutations, 0);
});

test('collection includes the music player and regular windows but excludes presentation parents and slides', () => {
  const main = {name: 'taskbar'};
  const windowHost = (name, presentation = false, slide = false) => ({
    name,
    matches(selector) { return slide && selector.includes('.net-slide-window'); },
    querySelector(selector) { return presentation && selector.includes('.lattice-net-content') ? {} : null; },
  });
  const player = windowHost('player'), archive = windowHost('overview');
  const presentations = ['canaan', 'noah', 'calendar', 'layer004', 'layer001'].map(name => windowHost(name, true));
  const slide = windowHost('slide', false, true);
  const attached = [];
  TravelingWireframe.prototype.collect.call({
    document: {querySelectorAll() { return [main]; }},
    manager: {windows: new Map([player, archive, ...presentations, slide].map(host => [host.name, {el: host}]))},
    attach(host) { attached.push(host); },
  });
  assert.deepEqual(attached, [main, player, archive]);
});

test('FX off, reduced motion, hidden pages, stabilization, and teardown all disable the visual controller', () => {
  for (const blockedBy of ['effects', 'motion', 'hidden', 'stabilized', 'destroyed']) {
    let resets = 0, refreshes = 0;
    const controller = {
      destroyed: blockedBy === 'destroyed',
      document: {hidden: blockedBy === 'hidden'},
      media: {matches: blockedBy === 'motion'},
      root: {dataset: {effects: blockedBy === 'effects' ? 'off' : 'on', stabilized: blockedBy === 'stabilized' ? 'true' : undefined}},
      envelope: {reset() { resets++; }},
      alphas: [1, 1, 1], rms: .3,
      refreshVisibility() { refreshes++; },
    };
    TravelingWireframe.prototype.sync.call(controller);
    assert.equal(controller.active, false, blockedBy);
    assert.equal(resets, 1, blockedBy);
    assert.equal(refreshes, 1, blockedBy);
    assert.deepEqual(controller.alphas, [1, 0, 0], blockedBy);
    assert.equal(controller.rms, 0, blockedBy);
  }
});

test('a frame stops scheduling work when its last exposed surface becomes covered', () => {
  let scheduled = 0;
  const host = {};
  const attributes = new Set();
  const svg = {toggleAttribute(name, force) { if (force) attributes.add(name); else attributes.delete(name); }};
  const record = {host, svg, visible: true, path: makeBorderPath(100, 60), lights: [], seed: 0};
  const controller = Object.assign(Object.create(TravelingWireframe.prototype), {
    active: true, destroyed: false, frameId: 7, last: 0,
    distance: 0, sampleAt: Infinity, visibilityAt: 0,
    rms: 0, envelope: new MusicEnvelope(), alphas: [1, 0, 0],
    records: new Map([[host, record]]),
    exposed() { return false; },
    view: {
      requestAnimationFrame() { scheduled++; return 8; },
      cancelAnimationFrame() {},
    },
  });
  controller.frame(100);
  assert.equal(record.visible, false);
  assert.equal(attributes.has('hidden'), true);
  assert.equal(scheduled, 0);
  assert.equal(controller.frameId, null);
});

test('concurrent installers wait for CSS, share one controller, and clean up its listeners', async () => {
  const eventTarget = () => {
    const listeners = new Map();
    return {
      addEventListener(name, listener, options = {}) {
        if (!listeners.has(name)) listeners.set(name, new Map());
        listeners.get(name).set(listener, options);
      },
      removeEventListener(name, listener) { listeners.get(name)?.delete(listener); },
      dispatch(name) {
        for (const [listener, options] of [...(listeners.get(name) || [])]) {
          if (options.once) listeners.get(name).delete(listener);
          listener({type: name});
        }
      },
      listenerCount() { return [...listeners.values()].reduce((sum, entries) => sum + entries.size, 0); },
    };
  };
  const observers = [], links = [];
  class Observer {
    constructor() { this.disconnected = false; observers.push(this); }
    observe() {}
    disconnect() { this.disconnected = true; }
  }
  const media = Object.assign(eventTarget(), {matches: false});
  let scheduled = 0;
  const view = {
    ResizeObserver: Observer, MutationObserver: Observer,
    matchMedia() { return media; },
    requestAnimationFrame() { scheduled++; return scheduled; },
    cancelAnimationFrame() {},
  };
  const document = Object.assign(eventTarget(), {
    hidden: false, defaultView: view, documentElement: {dataset: {effects: 'on'}},
    querySelectorAll() { return []; },
    createElement(tag) {
      assert.equal(tag, 'link');
      return Object.assign(eventTarget(), {setAttribute() {}, remove() {}});
    },
    head: {append(link) { links.push(link); }},
  });
  const desktop = Object.assign(eventTarget(), {ownerDocument: document});
  const manager = {windows: new Map()};
  const first = installWireframeLights(desktop, manager);
  const second = installWireframeLights(desktop, manager);
  let settled = 0;
  first.then(() => settled++);
  second.then(() => settled++);
  await Promise.resolve();
  assert.equal(links.length, 1, 'Concurrent calls must create one stylesheet');
  assert.equal(observers.length, 0, 'No controller may exist before CSS loads');
  assert.equal(settled, 0);
  assert.equal(desktop.listenerCount(), 0);
  assert.equal(document.listenerCount(), 0);
  links[0].dispatch('load');
  const [one, two] = await Promise.all([first, second]);
  assert.ok(one instanceof TravelingWireframe);
  assert.equal(one, two);
  assert.equal(await installWireframeLights(desktop, manager), one);
  assert.equal(observers.length, 3, 'Exactly one controller owns three observers');
  assert.equal(desktop.listenerCount(), 3);
  assert.equal(document.listenerCount(), 1);
  assert.equal(media.listenerCount(), 1);
  assert.equal(scheduled, 0, 'No surfaces means no animation work');
  one.destroy();
  assert.equal(desktop.listenerCount(), 0);
  assert.equal(document.listenerCount(), 0);
  assert.equal(media.listenerCount(), 0);
  assert.ok(observers.every(observer => observer.disconnected));
  assert.equal(one.records.size, 0);
  assert.equal(one.frameId, null);
});

test('covered regular windows remain eligible while hidden taskbar buttons stay unlit', () => {
  const controller={view:{innerWidth:900,innerHeight:600},document:{elementFromPoint(){throw Error('Covered window must not be culled by hit testing')}}};
  const host={isConnected:true,hidden:false,closest(){return null},matches(s){return s==='.app-window'},getBoundingClientRect(){return{left:10,top:20,right:300,bottom:220,width:290,height:200}}};
  assert.equal(TravelingWireframe.prototype.exposed.call(controller,host),true);
  host.hidden=true;assert.equal(TravelingWireframe.prototype.exposed.call(controller,host),false);host.hidden=false;
  host.matches=s=>s==='.task-button';host.hidden=true;
  assert.equal(TravelingWireframe.prototype.exposed.call(controller,host),false);
  host.hidden=false;host.contains=node=>node===host;controller.document.elementFromPoint=()=>host;
  assert.equal(TravelingWireframe.prototype.exposed.call(controller,host),true);
});

test('detached window lights follow viewport geometry without moving the real window',()=>{
  const host={clientLeft:1,clientTop:1,clientWidth:320,clientHeight:180,getBoundingClientRect(){return{left:45,top:70}}};
  const record={host,floating:true,svg:{style:{}}};
  TravelingWireframe.prototype.positionWindow.call({},record);
  assert.deepEqual(record.svg.style,{left:'46px',top:'71px',width:'320px',height:'180px'});
  assert.equal(host.clientWidth,320);
});


test('three visual tiers distinguish silence, steady music, relative builds and band activity', () => {
 const a = new MusicActivity();
 assert.equal(a.update(0,[0,0,0],.08),0);
 assert.equal(a.update(.04,[.2,.2,.2],.08),1);
 for(let i=0;i<40;i++)a.update(.04,[.2,.2,.2],.08);
 assert.equal(a.update(.08,[.22,.22,.22],.08),2);
 for(let i=0;i<60;i++)a.update(.04,[.2,.2,.2],.08);
 assert.equal(a.tier,1);
 assert.equal(a.update(.04,[.5,.5,.5],.08),2);
 assert.equal(a.update(0,[0,0,0],.08),0);
 assert.deepEqual(REACTIVE_STYLES[0],{brightness:.72,radius:20,trail:12,halo:.24,width:3.5});
 assert.ok(REACTIVE_STYLES[2].halo>REACTIVE_STYLES[1].halo*1.5);
});
