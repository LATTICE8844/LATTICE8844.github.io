import test from 'node:test';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parseHTML } from 'linkedom';
import { WindowManager } from '../dist/js/windows.js';
import { initialLayout } from '../dist/js/layout.js';
import { installFiles } from '../dist/js/files.js';
import { installLayer004Presentation } from '../dist/js/layer004-presentation.js';
import { installLayer009Presentation } from '../dist/js/layer009-presentation.js';
import { installCalendarPresentation as installExistingCalendar } from '../dist/js/calendar-presentation.js';
import { installNoahPresentation } from '../dist/js/noah-presentation.js';
import { ConnectedLatticeNet } from '../dist/prototype/lattice-net-layer009/connection.js';
import { installNetSlides, SLIDES, SLIDE_DISPLAY_MS, SLIDE_STYLE } from '../dist/js/layer009-slides.js';
import { SLIDE_CHROME } from '../dist/js/layer009-slide-art.js';

function clock() {
  let time = 0, serial = 0;
  const jobs = new Map();
  return {
    jobs, now: () => time,
    setTimer(fn, ms) { jobs.set(++serial, { fn, at: time + ms }); return serial; },
    clearTimer(id) { jobs.delete(id); },
    advance(ms) {
      const end = time + ms;
      while (true) {
        const next = [...jobs].sort((a, b) => a[1].at - b[1].at)[0];
        if (!next || next[1].at > end) break;
        time = next[1].at; jobs.delete(next[0]); next[1].fn();
      }
      time = end;
    },
    jump(ms) { time += ms; },
  };
}
async function fixture(entries = SLIDES, integration = false, viewport = { width: 1440, height: 900 }, assetSettings = {}) {
  const { document, window } = parseHTML('<html><head></head><body><div class="os-layout"><div id="desktop"><button class="system-admin-icon">ADMIN</button></div><div class="taskbar"><div id="tasks"></div></div></div><button data-stabilize-lattice>Stabilize</button><div id="announcer"></div></body></html>');
  Object.defineProperty(document, 'baseURI', { value: 'https://lattice.test/home.html' });
  Object.assign(globalThis, { document, window, CustomEvent: window.CustomEvent,
    ResizeObserver: class { observe() {} disconnect() {} } });
  // LinkeDOM does not load/decode images. Model cached native images for the
  // unchanged FILES integration; browser checks separately use actual PNGs.
  const createElement = document.createElement.bind(document);
  document.createElement = name => {
    const node = createElement(name);
    if (name === 'img') {
      Object.defineProperties(node, {
        complete: { get: () => true },
        naturalWidth: { get: () => SLIDE_CHROME[Number(node.src?.match(/slide-(\d+)/)?.[1] || 1) - 1].width },
        naturalHeight: { get: () => SLIDE_CHROME[Number(node.src?.match(/slide-(\d+)/)?.[1] || 1) - 1].height },
      });
      node.decode = () => Promise.resolve();
    }
    return node;
  };
  const phoneListeners = new Set();
  const phoneMedia = {
    matches: viewport.width <= 640 || !!viewport.coarse && viewport.width <= 960 && viewport.height <= 640,
    addEventListener(type, fn) { if (type === 'change') phoneListeners.add(fn); },
    removeEventListener(type, fn) { if (type === 'change') phoneListeners.delete(fn); },
  };
  window.matchMedia = () => phoneMedia;
  const desktop = document.querySelector('#desktop');
  Object.defineProperties(desktop, { clientWidth: { value: 1120 }, clientHeight: { value: 680 } });
  desktop.getBoundingClientRect = () => ({ left: 0, top: 34 });
  document.querySelector('.os-layout').getBoundingClientRect = () => ({ left: 0, top: 34, width: viewport.width, height: viewport.height - 34 });
  document.querySelector('.taskbar').getBoundingClientRect = () => ({ height: 29 });
  const manager = new WindowManager(desktop, document.querySelector('#tasks'), {});
  const createWindow = manager.create.bind(manager);
  manager.create = id => {
    const win = createWindow(id);
    win.el.querySelector('.window-titlebar').getBoundingClientRect = () => ({ height: 30 });
    return win;
  };
  const files = installFiles(desktop, manager); const noah = installNoahPresentation(desktop, manager); const existingCalendar = installExistingCalendar(desktop, manager); const layer004 = installLayer004Presentation(desktop, manager); const layer009 = installLayer009Presentation(desktop, manager); files.icon.click();
  const child = parseHTML(await readFile(new URL('../dist/prototype/lattice-net-layer009/index.html', import.meta.url), 'utf8'));
  Object.defineProperty(child.document, 'baseURI', { value: 'https://lattice.test/prototype/lattice-net-layer009/?managed&standby' });
  const c = clock(), audio = child.document.querySelector('audio'), calls = { play: 0, pause: 0, load: 0 };
  Object.defineProperties(audio, { currentTime: { value: 0, writable: true }, paused: { value: true, writable: true }, ended: { value: false, writable: true } });
  let resolve, reject;
  audio.load = () => calls.load++;
  audio.pause = () => { calls.pause++; audio.paused = true; };
  audio.play = () => { calls.play++; return new Promise((a, b) => { resolve = () => { audio.paused = false; a(); }; reject = b; }); };
  const terminal = new ConnectedLatticeNet(child.document, { turns: [], alignmentAvailable: true }, {
    audio, setTimer: c.setTimer, clearTimer: c.clearTimer, requestFrame: () => 1, cancelFrame() {},
  });
  const originalView = Object.create(child.window);
  Object.defineProperty(originalView, 'latticeNet', { value: terminal });
  Object.defineProperty(child.document, 'defaultView', { value: originalView, configurable: true });
  const frame = desktop.querySelector('[data-layer009-net-frame]');
  Object.defineProperties(frame, { contentWindow: { value: originalView, configurable: true }, contentDocument: { value: child.document, configurable: true } });
  let controller;
  const assets = [];
  const prepareImage = (doc, src) => {
    const index = Number(src?.match(/slide-(\d+)/)?.[1] || 1) - 1;
    const image = doc.createElement('img'); if (src) image.src = src;
    let resolve;
    const asset = { image, index, ready: !assetSettings.defer?.includes(index), error: null, promise: new Promise(done => { resolve = done; }), dispose() { this.disposed = true; } };
    asset.complete = (error = null) => { asset.error = error; asset.ready = !error; resolve(asset); };
    if (asset.ready) resolve(asset); assets.push(asset); return asset;
  };
  const flush = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };
  if (integration) frame.dispatchEvent(new CustomEvent('lattice-net-ready', { detail: child.document }));
  else controller = installNetSlides(desktop, manager, child.document, { entries, now: c.now, setTimer: c.setTimer, clearTimer: c.clearTimer, prepareImage });
  await flush();
  const finishBoot = () => {
    while (terminal.phase === 'boot') {
      const next = [...c.jobs.values()].sort((a, b) => a.at - b.at)[0];
      assert.ok(next); c.advance(next.at - c.now());
    }
  };
  const boot = () => { terminal.start(); finishBoot(); };
  const media = (time, event = 'timeupdate') => { audio.currentTime = time; audio.dispatchEvent(new child.window.Event(event)); };
  const connect = async () => { terminal.connect(); resolve(); await flush(); };
  const row = () => child.document.querySelector('.net-slide-recall');
  const button = index => row().children[index];
  const win = index => manager.windows.get(entries[index].id);
  return { document, window, desktop, child, manager, files, noah, frame, terminal, audio, calls, c, boot, finishBoot, media, connect, row, button, win, controller, assets, flush,
    resolve: () => resolve(), reject: () => reject(new Error('playback rejected')),
    destroy() { controller?.destroy(); layer009.destroy(); layer004.destroy(); existingCalendar.destroy(); noah.destroy(); files.destroy(); terminal.destroy(); } };
}

const openAll = f => { for (const slide of SLIDES) f.media(slide.atSeconds); };

test('FILES adds exactly one Layer 009 icon with the supplied layer identity beside an unchanged CANAAN icon; readiness and launch are independent', async () => {
  const f = await fixture(SLIDES, true);
  const folder = f.manager.windows.get('files'), icons = folder.el.querySelectorAll('.files-disk');
  assert.equal(icons.length, 5); assert.equal(icons[1].getAttribute('aria-label'), 'NOAH//THE 360 STORY');
  assert.equal(icons[0].getAttribute('aria-label'), 'CANAAN LATTICE//NET');
  assert.equal(icons[4].querySelector('span').innerHTML, 'LAYER // 009');
  assert.equal(icons[4].getAttribute('aria-label'), 'Layer 009');
  assert.equal(icons[2].querySelector('span').innerHTML, 'Calendar<br>// Layer 006');
  assert.equal(icons[4].dataset.open, 'lattice-net-layer009');
  assert.equal(icons[4].querySelectorAll('svg').length, 1);
  assert.equal(icons[0].disabled, true); assert.equal(icons[4].disabled, false);
  assert.equal(f.frame.getAttribute('src'), './prototype/lattice-net-layer009/?managed&standby');
  let inGesture = false, starts = 0;
  const start = f.terminal.start.bind(f.terminal);
  f.terminal.start = () => { assert.equal(inGesture, true); starts++; start(); };
  inGesture = true; icons[4].click(); inGesture = false;
  assert.equal(starts, 1); assert.equal(f.terminal.phase, 'boot'); f.finishBoot();
  assert.equal(f.terminal.phase, 'connection'); assert.equal(f.calls.play, 0);
  assert.equal(f.manager.windows.get('lattice-net-layer009').open, true);
  assert.equal(f.manager.windows.get('lattice-net').open, false);
  inGesture = true; icons[4].click(); inGesture = false; assert.equal(starts, 1);
  assert.equal(f.child.document.querySelector('.net-slide-recall').children.length, 8);
  f.destroy();
});

test('headers without drawn buttons keep visible desktop control affordances on the original bound nodes, while phones retain native frames', async () => {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844, coarse: true }, { width: 844, height: 390, coarse: true }]) {
    const f = await fixture(SLIDES, false, viewport); f.boot(); await f.connect(); openAll(f);
    const phone = viewport.width <= 640 || viewport.coarse && viewport.height <= 640;
    for (let i = 0; i < 8; i++) {
      const win = f.win(i), buttons = [...win.el.querySelectorAll('[data-action]')];
      assert.equal(win.el.hasAttribute('data-layer009-controls'), true);
      assert.equal(win.el.classList.contains('net-slide-window'), !phone);
      assert.equal(win.el.querySelector('.window-actions').parentNode, phone ? win.el.querySelector('.window-titlebar') : win.el);
      buttons[1].click(); assert.equal(win.maximized, true);
      buttons[1].click(); assert.equal(win.maximized, false);
      assert.deepEqual([...win.el.querySelectorAll('[data-action]')], buttons);
      buttons[0].click(); assert.equal(f.button(i).hidden, false);
      f.button(i).click(); assert.equal(win.minimized, false);
      buttons[2].click(); assert.equal(f.button(i).hidden, false); assert.equal(win.open, false);
    }
    f.destroy();
  }
});

test('Layer009 copies the approved engine, slider, opening, typography and portraits byte-for-byte; only media and seek length differ in HTML', async () => {
  for (const name of ['terminal.js', 'connection.js', 'style.css', 'connection.css', 'media/creature-loop.gif', 'media/Diane_placeholder.png']) {
    assert.deepEqual(await readFile(new URL('../dist/prototype/lattice-net-layer009/' + name, import.meta.url)), await readFile(new URL('../dist/prototype/lattice-net/' + name, import.meta.url)), name);
  }
  const old = await readFile(new URL('../dist/prototype/lattice-net/index.html', import.meta.url), 'utf8');
  const next = await readFile(new URL('../dist/prototype/lattice-net-layer009/index.html', import.meta.url), 'utf8');
  assert.equal(next.replaceAll('Layer_009_Cosmic_Censorship.m4a', 'Canaan_Was_Jerusalem_s_Rightful_King.m4a').replaceAll('2146.057868', '1407.454331'), old);
  const slides = await readFile(new URL('../dist/js/layer009-slides.js', import.meta.url), 'utf8');
  const original = await readFile(new URL('../dist/js/net-slides.js', import.meta.url), 'utf8');
  assert.equal(slides.slice(slides.indexOf('export const SLIDE_DISPLAY_MS')), original.slice(original.indexOf('export const SLIDE_DISPLAY_MS')));
});

test('new recording and all eight supplied PNGs have valid independent configuration and their original proportions', async () => {
  assert.deepEqual(SLIDES.map(s => s.atSeconds), [162, 538, 936, 1131, 1391, 1535, 1651, 1875]);
  assert.equal(new Set(SLIDES.map(s => s.id)).size, 8); assert.equal(SLIDE_DISPLAY_MS, 90_000);
  for (let i = 0; i < 8; i++) {
    const bytes = await readFile(new URL('../dist/prototype/lattice-net-layer009/media/slide-' + String(i + 1).padStart(2, '0') + '.png', import.meta.url));
    assert.equal(bytes.toString('hex', 0, 8), '89504e470d0a1a0a');
    assert.equal(bytes.readUInt32BE(16), SLIDE_CHROME[i].width); assert.equal(bytes.readUInt32BE(20), SLIDE_CHROME[i].height);
    for (const [x, y, width, height] of SLIDE_CHROME[i].controls) {
      assert.ok(x >= 0 && x + width <= SLIDE_CHROME[i].width && y >= 0 && y + height <= SLIDE_CHROME[i].header);
    }
  }
  const data = JSON.parse(await readFile(new URL('../dist/prototype/lattice-net-layer009/transcript.json', import.meta.url)));
  const bytes = await readFile(new URL('../dist/prototype/lattice-net-layer009/media/Layer_009_Cosmic_Censorship.m4a', import.meta.url));
  assert.equal(createHash('sha256').update(bytes).digest('hex'), data.sourceAudioSha256);
  assert.equal(data.duration, 2146.057868); assert.equal(data.turns.length, 265);
  assert.deepEqual(data.speakerMap, { Creature: 'CREATURE', 'Lattice Girl': 'LATTICE GIRL' });
  let last = 0;
  for (const turn of data.turns) {
    assert.ok(turn.start >= last); last = turn.start; assert.ok(turn.start <= turn.end && turn.end <= data.duration);
    let cursor = 0, previous = turn.start;
    for (const word of turn.words) {
      assert.ok(word.start >= previous && word.end >= word.start && word.end <= turn.end);
      assert.equal(turn.text.slice(word.offset, word.offset + word.text.length), word.text);
      assert.equal(turn.text.slice(cursor, word.offset).trim(), ''); cursor = word.offset + word.text.length; previous = word.end;
    }
    assert.equal(turn.text.slice(cursor).trim(), '');
  }
  assert.ok(data.turns.at(-1).end > 2143);
});

test('first-connection native touch completion requests Layer009 audio in the same event and only successful playback reveals GIF and synchronized text', async () => {
  const f = await fixture(SLIDES, true); f.desktop.querySelector('[data-layer009-net-open]').click(); f.finishBoot();
  const before = f.terminal.log.textContent, missing = f.child.document.querySelector('.net-missing:not([data-portrait])').innerHTML;
  assert.equal(f.terminal.phase, 'connection'); assert.ok(before.includes('Who cares? Just boot…'));
  assert.equal(f.child.document.querySelector('[data-portrait] img'), null);
  let inTouch = false; const play = f.audio.play;
  f.audio.play = () => { assert.equal(inTouch, true); return play(); };
  f.terminal.touchPending = true; inTouch = true; f.terminal.handle.dispatchEvent(new f.child.window.Event('touchend')); inTouch = false;
  assert.equal(f.calls.play, 1); assert.equal(f.terminal.phase, 'connecting'); assert.equal(f.terminal.log.textContent, before);
  f.resolve(); await f.flush(); assert.equal(f.terminal.phase, 'dialogue'); assert.equal(f.terminal.gate.hidden, true);
  assert.match(f.child.document.querySelector('[data-portrait] img').src, /lattice-net-layer009\/media\/creature-loop.gif$/);
  f.media(1); assert.equal(f.audio.currentTime, 1); assert.equal(f.audio.paused, false);
  f.child.document.querySelector('[data-reset]').click(); f.finishBoot();
  assert.equal(f.terminal.phase, 'connection'); assert.equal(f.child.document.querySelector('[data-portrait] img'), null);
  assert.equal(f.child.document.querySelector('.net-missing:not([data-portrait])').innerHTML, missing);
  f.destroy();
});

test('all eight new slides trigger separately, retain native controls, close/recall independently and repeat a fresh 90-second period', async () => {
  const f = await fixture(); f.boot(); await f.connect(); openAll(f);
  for (let i = 0; i < 8; i++) {
    const win = f.win(i); assert.equal(win.open, true); assert.equal(win.el.querySelectorAll('[data-action]').length, 3);
    assert.equal(win.el.querySelectorAll('[data-resize]').length, 8); assert.equal(win.el.querySelector('.net-slide-image img').naturalWidth, SLIDE_CHROME[i].width);
    assert.equal(win.el.style.getPropertyValue('--slide-ratio'), String(SLIDE_CHROME[i].width / SLIDE_CHROME[i].height));
  }
  f.manager.close(SLIDES[0].id); assert.equal(f.button(0).hidden, false); assert.equal(f.win(1).open, true);
  f.button(0).click(); assert.equal(f.win(0).open, true); f.button(0).click(); assert.equal(f.win(0).open, false);
  f.c.advance(89_999); assert.equal(f.win(1).open, true); f.c.advance(1);
  assert.ok(SLIDES.every((s, i) => !f.win(i).open && !f.button(i).hidden)); assert.equal(f.c.jobs.size, 0);
  f.button(0).click(); f.c.advance(89_999); assert.equal(f.win(0).open, true); f.c.advance(1); assert.equal(f.win(0).open, false);
  f.destroy();
});

test('new slides remain compact and alternate corners on phones and desktops; native maximize/restore and resize handles remain available', async () => {
  for (const width of [320, 390, 640, 1440, 1920]) {
    const f = await fixture(SLIDES, false, { width, height: 900 }); f.boot(); await f.connect(); openAll(f);
    const area = f.manager.maximizedRect();
    for (let i = 0; i < 8; i++) {
      const win = f.win(i), rect = { ...win.rect };
      assert.equal(rect.y, area.y); assert.equal(rect.x, i % 2 ? area.x : area.x + area.width - rect.width);
      assert.ok(rect.width <= area.width * 2 / 3); assert.ok(Math.abs(rect.width / (rect.height - (width <= 640 ? 30 : 0)) - SLIDE_CHROME[i].width / SLIDE_CHROME[i].height) < .0001);
      assert.equal(win.el.classList.contains('net-slide-window'), width > 640);
      assert.equal(win.el.querySelector('.window-actions').parentNode, width <= 640 ? win.el.querySelector('.window-titlebar') : win.el);
      f.manager.maximize(win.id); assert.equal(win.maximized, true); f.manager.maximize(win.id); assert.equal(win.maximized, false);
      assert.deepEqual(win.rect, rect); f.manager.minimize(win.id); f.manager.open(win.id); assert.equal(win.minimized, false);
    }
    f.destroy();
  }
});

test('Layer009 seeking unlocks passed slides without bursts or duplicates; Reset hides all recall buttons and rearms triggers', async () => {
  const f = await fixture(); f.boot(); await f.connect();
  const seekAt = SLIDES[5].atSeconds + 1; f.terminal.seek.value = seekAt; f.terminal.seek.dispatchEvent(new f.child.window.Event('input'));
  f.media(seekAt, 'seeking'); f.media(seekAt); f.media(seekAt, 'seeked');
  for (let i = 0; i < 8; i++) { assert.equal(f.button(i).hidden, i >= 6); assert.equal(f.win(i), undefined); }
  f.media(1651); assert.equal(f.win(6).open, true);
  f.media(0, 'seeking'); f.media(0, 'seeked'); f.media(162); assert.equal(f.win(0), undefined);
  f.child.document.querySelector('[data-reset]').click(); f.finishBoot(); assert.equal(f.row().hidden, true); assert.equal(f.win(6).open, false);
  await f.connect(); f.media(162); assert.equal(f.win(0).open, true); f.destroy();
});

test('closing/reopening Layer009 clears only its own presentation while Canaan and its source remain independently registered', async () => {
  const f = await fixture(SLIDES, true); f.desktop.querySelector('[data-layer009-net-open]').click(); f.finishBoot(); await f.connect(); f.media(162);
  assert.equal(f.manager.windows.get('layer009-slide-01').open, true);
  const canaan = f.manager.windows.get('lattice-net'), originalSource = canaan.el.querySelector('iframe').getAttribute('src');
  f.manager.close('lattice-net-layer009');
  assert.equal(f.terminal.phase, 'closed'); assert.equal(f.manager.windows.has('layer009-slide-01'), false);
  assert.equal(canaan.el.querySelector('iframe').getAttribute('src'), originalSource);
  assert.equal(f.desktop.querySelector('[data-layer009-net-open]').disabled, true);
  f.frame.dispatchEvent(new CustomEvent('lattice-net-ready', { detail: f.child.document }));
  f.desktop.querySelector('[data-layer009-net-open]').click(); f.finishBoot(); assert.equal(f.terminal.phase, 'connection');
  assert.equal(f.child.document.querySelectorAll('.net-slide-recall').length, 1);
  assert.equal(f.manager.apps['lattice-net'].title, 'latticeOS // LATTICE NET'); f.destroy();
});

test('supplied Layer009 dialogue follows the native media clock through playback, pause and seek, including the complete final long turn', async () => {
  const f = await fixture();
  const data = JSON.parse(await readFile(new URL('../dist/prototype/lattice-net-layer009/transcript.json', import.meta.url)));
  f.terminal.data = data; f.boot(); await f.connect();
  for (const index of [0, 20, 65, 160, 264]) {
    const turn = data.turns[index], word = turn.words.find(w => w.end - w.start > .15);
    f.media(word.start + .01);
    const blocks = f.child.document.querySelectorAll('.net-turn'), last = blocks[blocks.length - 1];
    assert.ok(last.querySelector('header').textContent.endsWith(data.speakerMap[turn.speaker]));
    const content = last.querySelector('p').textContent;
    assert.ok(content.startsWith(turn.text.slice(0, word.offset + 1))); assert.ok(content.length < turn.text.length);
    f.media(turn.end, 'pause');
    assert.equal([...f.child.document.querySelectorAll('.net-turn')][index].querySelector('p').textContent, turn.text);
  }
  f.media(1, 'seeking'); f.media(1, 'seeked'); assert.equal(f.child.document.querySelectorAll('.net-turn').length, 1);
  f.media(2146.057868); assert.equal([...f.child.document.querySelectorAll('.net-turn')].at(-1).querySelector('p').textContent, data.turns.at(-1).text);
  f.destroy();
});

test('both real presentation documents can connect, seek, reset and close independently without cross-controlling media or slides', async () => {
  const f = await fixture(SLIDES, true);
  // LinkeDOM inherits arbitrary window properties from Node's shared global.
  // Real iframe Window objects are independent; model that isolation explicitly.
  const noahView = Object.create(f.child.window);
  Object.defineProperty(noahView, 'latticeNet', { value: f.terminal });
  Object.defineProperty(f.child.document, 'defaultView', { value: noahView, configurable: true });
  Object.defineProperty(f.frame, 'contentWindow', { value: noahView, configurable: true });
  const child = parseHTML(await readFile(new URL('../dist/prototype/lattice-net/index.html', import.meta.url), 'utf8'));
  Object.defineProperty(child.document, 'baseURI', { value: 'https://lattice.test/prototype/lattice-net/?managed&standby' });
  const audio = child.document.querySelector('audio'), c = clock(); let plays = 0, pauses = 0;
  Object.defineProperties(audio, { currentTime: { value: 0, writable: true }, paused: { value: true, writable: true }, ended: { value: false, writable: true } });
  audio.load = () => {}; audio.pause = () => { pauses++; audio.paused = true; }; audio.play = () => { plays++; audio.paused = false; return Promise.resolve(); };
  const { ConnectedLatticeNet: Original } = await import('../dist/prototype/lattice-net/connection.js');
  const terminal = new Original(child.document, { turns: [], alignmentAvailable: true }, { audio, setTimer: c.setTimer, clearTimer: c.clearTimer, requestFrame: () => 1, cancelFrame() {} });
  const originalView = Object.create(child.window);
  Object.defineProperty(originalView, 'latticeNet', { value: terminal });
  Object.defineProperty(child.document, 'defaultView', { value: originalView, configurable: true });
  const frame = f.desktop.querySelector('[data-net-frame]');
  Object.defineProperties(frame, { contentWindow: { value: originalView, configurable: true }, contentDocument: { value: child.document, configurable: true } });
  frame.dispatchEvent(new CustomEvent('lattice-net-ready', { detail: child.document })); await f.flush();
  f.desktop.querySelector('[data-layer009-net-open]').click(); f.finishBoot(); await f.connect(); f.media(162);
  assert.equal(terminal.phase, 'closed'); assert.equal(plays, 0);
  f.desktop.querySelector('[data-net-open]').click();
  while (terminal.phase === 'boot') { const next = [...c.jobs.values()].sort((a, b) => a.at - b.at)[0]; c.advance(next.at - c.now()); }
  terminal.touchPending = true; terminal.handle.dispatchEvent(new child.window.Event('touchend')); await f.flush();
  assert.equal(terminal.phase, 'dialogue'); assert.equal(plays, 1); assert.equal(f.terminal.phase, 'dialogue');
  audio.currentTime = 180; audio.dispatchEvent(new child.window.Event('timeupdate'));
  assert.equal(f.manager.windows.get('lattice-slide-01').open, true); assert.equal(f.manager.windows.get('layer009-slide-01').open, true);
  const before = pauses;
  f.manager.close('lattice-net-layer009'); assert.equal(pauses, before); assert.equal(terminal.phase, 'dialogue');
  assert.equal(f.manager.windows.get('lattice-slide-01').open, true); assert.equal(f.manager.windows.has('layer009-slide-01'), false);
  child.document.querySelector('[data-reset]').click();
  assert.equal(terminal.phase, 'boot'); assert.equal(f.manager.windows.get('lattice-slide-01').open, false);
  f.destroy(); terminal.destroy();
});

test('manual close and minimize expose every numbered slide button immediately on phone and desktop, before the automatic deadline', async () => {
  for (const viewport of [{ width: 390, height: 844, coarse: true }, { width: 1440, height: 900 }]) for (const action of ['close', 'minimize']) {
    const f = await fixture(SLIDES, false, viewport); f.boot(); await f.connect(); openAll(f); f.c.advance(1_000);
    const calls = { ...f.calls };
    for (let i = 0; i < 8; i++) {
      const win = f.win(i);
      assert.equal(f.button(i).hidden, true);
      win.el.querySelector(`[data-action="${action}"]`).click();
      assert.equal(win.el.hidden, true);
      assert.equal(f.button(i).hidden, false, action + ' must expose numbered button immediately');
      assert.equal(f.row().hidden, false); assert.equal(f.button(i).getAttribute('aria-pressed'), 'false');
      f.button(i).click(); assert.equal(win.el.hidden, false); assert.equal(win.minimized, false); assert.equal(win.open, true);
      assert.equal(f.button(i).getAttribute('aria-pressed'), 'true');
    }
    assert.deepEqual(f.calls, calls);
    f.c.advance(action === 'close' ? 90_000 : 89_000);
    assert.ok(SLIDES.every((slide, i) => !f.win(i).open && !f.button(i).hidden));
    assert.equal(f.c.jobs.size, 0); f.destroy();
  }
});

test('each Layer009 slide opens at its exact owner timestamp, never early, on normal forward playback', async () => {
  const f = await fixture(); f.boot(); await f.connect();
  for (let i = 0; i < 8; i++) {
    const seconds = SLIDES[i].atSeconds;
    f.media(seconds - .01); assert.equal(f.win(i), undefined);
    f.media(seconds); assert.equal(f.win(i).open, true);
    assert.ok(f.win(i).el.querySelector('img').src.endsWith(`/lattice-net-layer009/media/slide-${String(i + 1).padStart(2, '0')}.${i === 7 ? 'gif' : 'png'}`));
  }
  f.destroy();
});

test('Layer009 closure and Reset leave an already launched Noah instance and its iframe source untouched', async () => {
  const f = await fixture(SLIDES, true);
  const frame = f.desktop.querySelector('[data-noah-net-frame]'), noah = { phase: 'closed', starts: 0, closes: 0, start() { this.starts++; this.phase = 'boot'; }, close() { this.closes++; this.phase = 'closed'; } }, doc = {};
  Object.defineProperties(frame, { contentWindow: { value: { latticeNet: noah }, configurable: true }, contentDocument: { value: doc, configurable: true } });
  frame.dispatchEvent(new CustomEvent('lattice-net-ready', { detail: doc }));
  f.desktop.querySelector('[data-noah-net-open]').click();
  const source = frame.getAttribute('src'); assert.equal(noah.starts, 1);
  f.desktop.querySelector('[data-layer009-net-open]').click(); f.finishBoot(); await f.connect(); f.media(162);
  f.child.document.querySelector('[data-reset]').click(); f.finishBoot();
  assert.equal(noah.phase, 'boot'); assert.equal(noah.closes, 0); assert.equal(frame.getAttribute('src'), source);
  f.manager.close('lattice-net-layer009'); assert.equal(noah.phase, 'boot'); assert.equal(noah.closes, 0);
  assert.equal(f.manager.windows.get('lattice-net-noah').open, true); f.destroy();
});


test('the supplied interjection and final passage retain their words and assigned speaker on the native media clock', async () => {
  const data = JSON.parse(await readFile(new URL('../dist/prototype/lattice-net-layer009/transcript.json', import.meta.url)));
  const f = await fixture(); f.terminal.data = data; f.boot(); await f.connect();
  for (const turn of [data.turns.find(t => t.text === 'Wow.'), data.turns.at(-1)]) {
    assert.equal(turn.speaker, 'Creature');
    const index=data.turns.indexOf(turn), word=turn.words.find(w=>w.end>w.start);
    assert.ok(Math.abs(word.start - Number(turn.sourceTimestamp.split(':')[0])*60 - Number(turn.sourceTimestamp.split(':')[1])) < 3);
    f.media(word.start+.05);
    const block=[...f.child.document.querySelectorAll('.net-turn')][index]; assert.ok(block);
    assert.ok(block.querySelector('p').textContent.length>0);
    f.media(turn.end); assert.equal(block.querySelector('p').textContent,turn.text);
  }
  f.destroy();
});
