import test from 'node:test';
import assert from 'node:assert/strict';
import {
  acceptLanguage, commonScreen, majorOnly, mix, noisePixels, noiseSamples, quotaBucket, trimLanguages,
} from '../../shield/lib.js';

// A 64 x 8 picture: a plain block on the left, a soft gradient (like the edge of text) on the right.
function picture() {
  const data = new Uint8ClampedArray(64 * 8 * 4);
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 64; x++) {
      const i = (y * 64 + x) * 4;
      const v = x < 32 ? 120 : (x * 7 + y * 13) % 256;
      data.set([v, 255 - v, 40, 255], i);
    }
  }
  return data;
}

test('pixel noise: plain areas stay exact, edges move by at most 1', () => {
  const real = picture();
  const noisy = picture();
  noisePixels(noisy, 12345, 0, noisy.length);
  let changed = 0;
  for (let i = 0; i < real.length; i++) {
    const d = Math.abs(real[i] - noisy[i]);
    assert.ok(d <= 1, `value ${i} moved by ${d}`);
    if (d) {
      changed++;
      assert.ok((i / 4) % 64 >= 32, `plain pixel ${i / 4} changed`);
    }
  }
  assert.ok(changed > 5, `only ${changed} values changed`);
});

test('pixel noise: same seed gives the same picture, another seed another one', () => {
  const a = picture();
  const b = picture();
  const c = picture();
  noisePixels(a, 1, 0, a.length);
  noisePixels(b, 1, 0, b.length);
  noisePixels(c, 2, 0, c.length);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
});

test('pixel noise leaves transparent pixels alone', () => {
  const data = new Uint8ClampedArray(400);
  for (let i = 0; i < 400; i += 4) data.set([i % 255, (i * 3) % 255, 7, 0], i);
  const before = data.slice();
  noisePixels(data, 99, 0, data.length);
  assert.deepEqual(data, before);
});

test('sound noise is tiny and keeps silence silent', () => {
  const data = new Float32Array(1000).map((_, i) => (i % 10 === 0 ? 0 : Math.sin(i)));
  const before = data.slice();
  noiseSamples(data, new Uint32Array(data.buffer), 7, data.length);
  let changed = 0;
  for (let i = 0; i < data.length; i++) {
    if (before[i] === 0) assert.equal(data[i], 0);
    else assert.ok(Math.abs(data[i] - before[i]) <= Math.abs(before[i]) * 1.1e-6);
    if (data[i] !== before[i]) changed++;
  }
  assert.ok(changed > 500, `only ${changed} samples changed`);
});

test('languages are cut to the main one', () => {
  assert.deepEqual(trimLanguages(['en-US', 'en', 'bg']), ['en-US', 'en']);
  assert.deepEqual(trimLanguages(['en-US', 'bg', 'en']), ['en-US', 'en']);
  assert.deepEqual(trimLanguages(['bg', 'en-US', 'en']), ['bg']);
  assert.deepEqual(trimLanguages(['pt-PT', 'fr']), ['pt-PT']);
  assert.deepEqual(trimLanguages([]), []);
  assert.equal(acceptLanguage(['bg-BG', 'bg', 'en-US', 'en']), 'bg-BG,bg;q=0.9');
  assert.equal(acceptLanguage(['de']), 'de');
  assert.equal(acceptLanguage([]), '');
});

test('versions keep only the major number', () => {
  assert.equal(majorOnly('15.0.1', 3), '15.0.0');
  assert.equal(majorOnly('131.0.6778.86', 4), '131.0.0.0');
  assert.equal(majorOnly('10', 3), '10.0.0');
  assert.equal(majorOnly('', 3), '');
});

test('screen becomes the smallest common size the window fits in', () => {
  assert.deepEqual(commonScreen(2560, 1440, 1200, 800, false), [1440, 900]);
  assert.deepEqual(commonScreen(1920, 1080, 1920, 1040, false), [1920, 1080]);
  assert.deepEqual(commonScreen(1080, 1920, 1000, 1800, false), [1080, 1920]);
  assert.deepEqual(commonScreen(5120, 1440, 5120, 1400, false), [5120, 1440]);
  assert.deepEqual(commonScreen(412, 892, 412, 892, true), [412, 915]);
  assert.deepEqual(commonScreen(1920, 1080, 0, 0, false), [1920, 1080]);
});

test('storage quota is rounded down to a power of two', () => {
  const GB = 2 ** 30;
  assert.equal(quotaBucket(300 * GB), 256 * GB);
  assert.equal(quotaBucket(10 * GB), 8 * GB);
  assert.equal(quotaBucket(0.5 * GB), 0.5 * GB);
  assert.equal(quotaBucket(undefined), undefined);
});

test('the hash spreads values evenly', () => {
  const buckets = new Array(8).fill(0);
  for (let i = 0; i < 8000; i++) buckets[mix(42, i) & 7]++;
  for (const n of buckets) assert.ok(n > 850 && n < 1150, `uneven: ${buckets}`);
});
