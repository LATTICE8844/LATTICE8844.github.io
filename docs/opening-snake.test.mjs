import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { preloadFrames } from '../opening/sequence.js';
import { createSnakeField, advanceSnakeField, resizeSnakeField, cellOutside } from '../js/admin-snakes.js';
const seed = (n = 42) => () => ((n = (1664525 * n + 1013904223) >>> 0) / 4294967296);
const rect = { x: 200, y: 180, width: 320, height: 140 }, viewport = { width: 1200, height: 850 };
const image = decode => ({ complete: true, naturalWidth: 1448, naturalHeight: 1086, decode });

test('valid loaded PNGs do not depend on rejected, unsettled, absent or synchronous-failing optional decode', async () => {
 for (const decode of [() => Promise.reject(Error('EncodingError')), () => new Promise(() => {}), undefined, () => { throw Error('decode unavailable'); }]) {
  const result = await Promise.race([preloadFrames([image(decode), image(decode)]), new Promise((_, reject) => { const timer = setTimeout(() => reject(Error('Decode blocked startup')), 100); timer.unref(); })]);
  assert.deepEqual(result, { width: 1448, height: 1086 });
 }
});

test('uncached PNGs still wait for both native loads and reject missing or mismatched artwork', async () => {
 const frame = () => Object.assign(new EventTarget(), image(() => Promise.resolve()), { complete: false });
 const a = frame(), b = frame(); let ready = false;
 const job = preloadFrames([a, b]).then(result => { ready = true; return result; });
 a.dispatchEvent(new Event('load')); await Promise.resolve(); assert.equal(ready, false);
 b.dispatchEvent(new Event('load')); assert.equal((await job).width, 1448);
 await assert.rejects(preloadFrames([{ ...image(), naturalWidth: 0 }, image()]), /missing/);
 await assert.rejects(preloadFrames([image(), { ...image(), naturalHeight: 1087 }]), /identical/);
 const broken = frame(), error = preloadFrames([broken, image()]); broken.dispatchEvent(new Event('error')); await assert.rejects(error, /missing/);
});

test('default SYSTEM ADMIN paths and timing remain byte-identical to protected 1e39a43', () => {
 const field = createSnakeField(rect, viewport, 25, seed(), .5);
 assert.equal(createHash('sha256').update(JSON.stringify(field)).digest('hex'), '76e58f16816c984065f88e70f1c0f8d858c53d8fb4747a060fde72e3dd41f8b3');
});

test('three directional patterns preserve every window tile, connected bodies and right-angle motion', () => {
 const maps = [];
 for (let pattern = 0; pattern < 3; pattern++) {
  const field = createSnakeField(rect, viewport, 25, seed(), .5, { pattern });
  const tiles = field.snakes.flatMap(s => s.tiles.map(p => `${p.x},${p.y}`));
  assert.equal(new Set(tiles).size, Math.ceil(rect.width / 25) * Math.ceil(rect.height / 25));
  assert.equal(tiles.length, new Set(tiles).size);
  const departures = new Set(field.snakes.map(s => `${s.departure.x},${s.departure.y}`));
  assert.deepEqual([...departures].sort(), (pattern === 0 ? ['1,0', '-1,0'] : pattern === 1 ? ['0,1', '0,-1'] : ['1,0', '0,1', '-1,0', '0,-1']).sort());
  for (const snake of field.snakes) {
   assert.ok(snake.tiles.length > 1);
   let last = snake.positions[0], direction = { x: last.x - snake.positions[1].x, y: last.y - snake.positions[1].y };
   for (const next of snake.path) {
    const d = { x: next.x - last.x, y: next.y - last.y };
    assert.equal(Math.abs(d.x) + Math.abs(d.y), 1);
    assert.notEqual(d.x * direction.x + d.y * direction.y, -1, 'No reversing through own neck'); last = next; direction = d;
   }
  }
  maps.push(JSON.stringify(field.snakes.map(s => s.path)));
 }
 assert.equal(new Set(maps).size, 3);
});

test('each snake deadline increases by exactly 200 real milliseconds with original fast duration preserved', () => {
 for (let pattern = 0; pattern < 3; pattern++) {
  const options = { pattern, durationScale: 1 / 2.8 };
  const before = createSnakeField(rect, viewport, 25, seed(), .5, options);
  const after = createSnakeField(rect, viewport, 25, seed(), .5, { ...options, extraDurationMs: 200 });
  before.snakes.forEach((s, i) => { assert.ok(Math.abs(after.snakes[i].deadline - s.deadline - 200) < 1e-9); assert.deepEqual(after.snakes[i].path, s.path); });
  const end = Math.max(...after.snakes.map(s => s.deadline));
  assert.equal(advanceSnakeField(after, end - .01), false); assert.equal(advanceSnakeField(after, end + .01), true);
  assert.ok(end <= 4800 / 2.8 + 200);
 }
});

test('all patterns physically leave desktop and mobile, including after a viewport resize', () => {
 for (const view of [{ width: 390, height: 844 }, viewport]) for (let pattern = 0; pattern < 3; pattern++) for (let n = 1; n <= 12; n++) {
  const field = createSnakeField({ ...rect, x: 10, y: 100 }, view, 25, seed(n), .5, { pattern, durationScale: 1 / 2.8, extraDurationMs: 200 });
  advanceSnakeField(field, 250);
  resizeSnakeField(field, { width: view.width + 100, height: view.height + 80 }, 250);
  assert.equal(advanceSnakeField(field, 2000), true);
  assert.ok(field.snakes.every(s => s.positions.every(p => cellOutside(field, p))));
 }
});
