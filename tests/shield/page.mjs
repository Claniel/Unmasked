// Checks the shield's page script in real Chromium, Firefox and WebKit by running it the way the extension
// does: before any page script, in every frame. Compares each answer with the same browser without the shield.
//
//   npm i --no-save playwright && npx playwright install chromium firefox webkit
//   node tests/shield/page.mjs              # BROWSERS=chromium,firefox to pick
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, firefox, webkit } from 'playwright';
import { pageScript } from '../../scripts/build-shield.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SHIELD = pageScript({ utc: false });
const SHIELD_UTC = pageScript({ utc: true });
// The same script, told that this test server is the Unmasked site.
const SHIELD_HOME = pageScript({ utc: false, home: '127.0.0.1/' });
const engines = { chromium, firefox, webkit };
const wanted = (process.env.BROWSERS || 'chromium,firefox,webkit').split(',');
let failures = 0;

function check(ok, message) {
  if (!ok) throw new Error(message);
}

// Serves the website for the Unmasked check, and a blank page for the probes.
const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://x').pathname;
  if (path === '/blank') {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    return res.end('<!DOCTYPE html><title>probe</title><body></body>');
  }
  try {
    const file = join(root, 'web', path.endsWith('/') ? `${path}index.html` : path);
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const BASE = `http://127.0.0.1:${server.address().port}`;

// Everything a fingerprinting script would read, as one plain object.
async function probe(page) {
  return page.evaluate(async () => {
    const out = {};
    const draw = (doc = document) => {
      const c = doc.createElement('canvas');
      c.width = 240;
      c.height = 60;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#f60';
      ctx.fillRect(100, 1, 62, 20);
      ctx.fillStyle = '#069';
      ctx.font = '14px Arial';
      ctx.fillText('Cwm fjordbank glyphs vext quiz, 😃', 2, 15);
      ctx.fillStyle = 'rgba(102, 204, 0, 0.7)';
      ctx.font = '18px Times New Roman';
      ctx.fillText('Cwm fjordbank glyphs vext quiz, 😃', 4, 45);
      ctx.beginPath();
      ctx.arc(200, 30, 20, 0, Math.PI * 2);
      ctx.stroke();
      return c;
    };
    const c = draw();
    out.dataUrl = c.toDataURL();
    out.dataUrlAgain = draw().toDataURL();
    out.pixels = Array.from(c.getContext('2d').getImageData(0, 0, 240, 60).data);
    out.blob = await new Promise((ok) => c.toBlob(async (b) => ok(b ? [...new Uint8Array(await b.arrayBuffer())].join(',') : null)));

    // A plain area must stay exact, so paint buckets and color checks keep working.
    const flat = document.createElement('canvas');
    flat.width = 50;
    flat.height = 50;
    const fctx = flat.getContext('2d');
    fctx.fillStyle = 'rgb(10, 200, 30)';
    fctx.fillRect(0, 0, 50, 50);
    out.flatExact = Array.from(fctx.getImageData(0, 0, 50, 50).data).every((v, i) => v === [10, 200, 30, 255][i % 4]);

    // Black to red: green and blue are exactly 0 in every browser, so anything else is noise.
    const g = document.createElement('canvas');
    g.width = 256;
    g.height = 1;
    const gctx = g.getContext('2d');
    const grad = gctx.createLinearGradient(0, 0, 256, 0);
    grad.addColorStop(0, '#000');
    grad.addColorStop(1, '#f00');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, 256, 1);
    const gd = gctx.getImageData(0, 0, 256, 1).data;
    out.gradientNoise = Array.from(gd).filter((v, i) => i % 4 === 1 || i % 4 === 2).some((v) => v !== 0);

    // A fresh frame used straight away, before anything could run inside it.
    const frame = document.createElement('iframe');
    document.body.append(frame);
    out.frameDataUrl = frame.contentWindow.HTMLCanvasElement.prototype.toDataURL.call(draw(frame.contentDocument));
    out.frameCores = frame.contentWindow.navigator.hardwareConcurrency;
    frame.remove();

    const gl = document.createElement('canvas').getContext('webgl');
    if (gl) {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      out.renderer = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null;
      out.vendor = ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : null;
      out.plainRenderer = gl.getParameter(gl.RENDERER);
      out.plainVendor = gl.getParameter(gl.VENDOR);
      gl.clearColor(0.2, 0.4, 0.6, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const px = new Uint8Array(4 * 16);
      gl.readPixels(0, 0, 4, 4, gl.RGBA, gl.UNSIGNED_BYTE, px);
      out.glPixels = Array.from(px);
    }

    const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (Offline) {
      const sound = async () => {
        const ctx = new Offline(1, 5000, 44100);
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = 10000;
        const comp = ctx.createDynamicsCompressor();
        osc.connect(comp);
        comp.connect(ctx.destination);
        osc.start(0);
        const buffer = await ctx.startRendering();
        const data = buffer.getChannelData(0);
        const copy = new Float32Array(5000);
        buffer.copyFromChannel(copy, 0);
        let sum = 0;
        for (let i = 4500; i < 5000; i++) sum += Math.abs(data[i]);
        return { sum, copyMatches: copy.every((v, i) => v === data[i]), again: buffer.getChannelData(0)[4999] === data[4999] };
      };
      out.audio = await sound();
      out.audioAgain = await sound();
    }

    const n = navigator;
    out.cores = n.hardwareConcurrency;
    out.memory = n.deviceMemory;
    out.language = n.language;
    out.languages = [...n.languages];
    out.languagesStable = n.languages === n.languages;
    out.gpc = n.globalPrivacyControl;
    out.screen = { w: screen.width, h: screen.height, aw: screen.availWidth, ah: screen.availHeight, depth: screen.colorDepth };
    out.window = { w: Math.max(outerWidth, innerWidth), h: Math.max(outerHeight, innerHeight) };
    if (n.getBattery) {
      const b = await n.getBattery();
      out.battery = { level: b.level, charging: b.charging, chargingTime: b.chargingTime, dischargingTime: b.dischargingTime };
    }
    if (n.connection) out.connection = { type: n.connection.effectiveType, rtt: n.connection.rtt, downlink: n.connection.downlink };
    // Firefox in a container without sound devices can wait forever here, with or without the shield.
    const list = n.mediaDevices?.enumerateDevices
      ? await Promise.race([n.mediaDevices.enumerateDevices(), new Promise((ok) => setTimeout(() => ok(null), 3000))]) : null;
    if (list) {
      out.devices = list.map((d) => d.kind);
      out.devicesJson = JSON.stringify(list).length > 2;
    }
    if (n.storage?.estimate) out.quota = (await n.storage.estimate()).quota;
    if (n.userAgentData?.getHighEntropyValues) {
      const h = await n.userAgentData.getHighEntropyValues(['model', 'platformVersion', 'fullVersionList']);
      out.hints = { model: h.model, platformVersion: h.platformVersion, versions: h.fullVersionList?.map((b) => b.version) };
    }

    // Replaced functions must look and behave like the real ones.
    const toDataURL = HTMLCanvasElement.prototype.toDataURL;
    const coresGetter = Object.getOwnPropertyDescriptor(Navigator.prototype, 'hardwareConcurrency').get;
    out.looksNative = [toDataURL, coresGetter, Function.prototype.toString, CanvasRenderingContext2D.prototype.getImageData]
      .every((f) => /\[native code\]/.test(Function.prototype.toString.call(f)) && !('prototype' in f));
    out.names = [toDataURL.name, toDataURL.length, coresGetter.name];
    try { coresGetter.call({}); out.illegal = 'no error'; } catch (e) { out.illegal = e.constructor.name; }
    try { toDataURL.call({}); out.illegal2 = 'no error'; } catch (e) { out.illegal2 = e.constructor.name; }

    out.timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    out.offset = new Date(2026, 0, 1).getTimezoneOffset();

    // Speed: reading a large canvas must stay quick.
    const big = document.createElement('canvas');
    big.width = 1000;
    big.height = 1000;
    const bctx = big.getContext('2d');
    bctx.fillStyle = '#123';
    bctx.fillRect(0, 0, 1000, 1000);
    bctx.font = '40px serif';
    for (let y = 40; y < 1000; y += 50) bctx.fillText('Speed test text with edges', 10, y);
    const t0 = performance.now();
    bctx.getImageData(0, 0, 1000, 1000);
    out.bigReadMs = performance.now() - t0;
    return out;
  });
}

async function newPage(browser, script, options = {}) {
  const context = await browser.newContext(options);
  if (script) await context.addInitScript(script);
  const page = await context.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(String(e)));
  await page.goto(`${BASE}/blank`);
  return { context, page };
}

async function run(name) {
  const browser = await engines[name].launch();
  console.log(`\n${name}`);
  const test = async (title, fn) => {
    try {
      await Promise.race([fn(), new Promise((_, no) => setTimeout(() => no(new Error('timed out')), 60000))]);
      console.log(`  PASS ${title}`);
    } catch (e) {
      failures++;
      console.log(`  FAIL ${title}: ${e.message}`);
    }
  };
  const step = (label, promise) => Promise.race([promise, new Promise((_, no) => setTimeout(() => no(new Error(`${label} timed out`)), 60000))]);

  const real = await newPage(browser, null);
  const shielded = await newPage(browser, SHIELD);
  const r = await step('reading without the shield', probe(real.page));
  const s = await step('reading with the shield', probe(shielded.page));
  await shielded.page.reload();
  const s2 = await step('reading after a reload', probe(shielded.page));

  await test('no errors in the page', () => check(!shielded.page.errors.length, shielded.page.errors.join('; ')));
  await test('canvas: different from the real one, same within a page, new on the next load', () => {
    check(s.dataUrl !== r.dataUrl, 'same as without the shield');
    check(s.dataUrl === s.dataUrlAgain, 'changes within one page load');
    check(s2.dataUrl !== s.dataUrl, 'same after a reload');
    check(s.blob !== null && s.blob !== r.blob, 'toBlob not changed');
  });
  await test('canvas: pixels move by at most 1, plain areas stay exact', () => {
    let changed = 0;
    for (let i = 0; i < r.pixels.length; i++) {
      const d = Math.abs(r.pixels[i] - s.pixels[i]);
      check(d <= 1, `pixel ${i} moved by ${d}`);
      if (d) changed++;
    }
    check(changed > 20, `only ${changed} values changed`);
    check(s.flatExact && r.flatExact, 'a plain fill changed');
  });
  await test('canvas: noise can be detected with a black to red gradient', () => {
    check(!r.gradientNoise, 'the browser itself already adds noise');
    check(s.gradientNoise, 'no noise on the gradient');
  });
  await test('a fresh frame is protected the moment the page reaches into it', () => {
    check(r.frameDataUrl === r.dataUrl, 'without the shield the frame should draw the same');
    check(s.frameDataUrl !== r.frameDataUrl, 'the frame gave the real drawing');
    check([4, 8].includes(s.frameCores), `frame cores ${s.frameCores}`);
  });
  if (r.renderer !== undefined) {
    await test('graphics chip name is hidden', () => {
      check(s.renderer === s.plainRenderer && s.vendor === s.plainVendor, `got ${s.renderer} / ${s.vendor}`);
      check(r.renderer !== s.renderer || r.renderer === r.plainRenderer, 'not changed');
    });
    await test('WebGL: a plain fill stays exact', () => {
      check(JSON.stringify(s.glPixels) === JSON.stringify(r.glPixels), 'a plain WebGL fill changed');
    });
  }
  if (r.audio) {
    await test('audio: different from the real one, same within a page, copies match', () => {
      check(s.audio.sum !== r.audio.sum, 'same as without the shield');
      check(s.audio.sum === s.audioAgain.sum, 'changes within one page load');
      check(s2.audio.sum !== s.audio.sum, 'same after a reload');
      check(s.audio.copyMatches && s.audio.again, 'copyFromChannel or a second read differs');
      check(Math.abs(s.audio.sum - r.audio.sum) / r.audio.sum < 1e-5, 'changed too much');
    });
  }
  await test('CPU cores and memory are common values', () => {
    check([4, 8].includes(s.cores), `cores ${s.cores}`);
    check(s.memory === undefined || [4, 8].includes(s.memory), `memory ${s.memory}`);
  });
  await test('languages: only the main one', () => {
    check(s.languages[0] === s.language && s.languages.length <= 2, JSON.stringify(s.languages));
    check(s.languagesStable === r.languagesStable, 'the list object behaves differently from the real one');
  });
  await test('Global Privacy Control is on', () => check(s.gpc === true, `gpc ${s.gpc}`));
  await test('screen is a common size that fits the window', () => {
    check(s.screen.w >= s.window.w && s.screen.h >= s.window.h, JSON.stringify(s));
    // the room for the taskbar is the same as on the real screen, so it never looks like a headless browser
    const gap = (size, avail) => (size - avail > 0 && size - avail <= 400 ? size - avail : 0);
    check(s.screen.w - s.screen.aw === gap(r.screen.w, r.screen.aw) && s.screen.h - s.screen.ah === gap(r.screen.h, r.screen.ah),
      JSON.stringify({ shield: s.screen, real: r.screen }));
    check(s.screen.depth === 24, JSON.stringify(s.screen));
  });
  if (r.battery) {
    await test('battery looks like a plugged in computer', () => {
      check(s.battery.level === 1 && s.battery.charging === true && s.battery.chargingTime === 0 && s.battery.dischargingTime === Infinity, JSON.stringify(s.battery));
    });
  }
  if (r.connection) {
    await test('connection numbers come only from the speed class', () => {
      check([50, 300, 1400, 2000].includes(s.connection.rtt) && [10, 0.7, 0.25, 0.05].includes(s.connection.downlink), JSON.stringify(s.connection));
    });
  }
  if (r.devices) {
    await test('one camera and one microphone, for everyone', () => {
      check(s.devices.filter((k) => k === 'videoinput').length === 1 && s.devices.filter((k) => k === 'audioinput').length === 1, JSON.stringify(s.devices));
      check(s.devicesJson, 'JSON.stringify of the list failed');
    });
  }
  if (r.quota) {
    await test('storage quota is rounded', () => {
      const gb = s.quota / 2 ** 30;
      check(s.quota <= r.quota && (s.quota < 2 ** 30 || Number.isInteger(Math.log2(gb))), `quota ${s.quota}`);
    });
  }
  if (r.hints) {
    await test('client hints: no model, major versions only', () => {
      check(s.hints.model === '' && /^(\d+\.0\.0)?$/.test(s.hints.platformVersion), JSON.stringify(s.hints));
      check(s.hints.versions.every((v) => /^\d+\.0\.0\.0$/.test(v)), JSON.stringify(s.hints.versions));
    });
  }
  await test('replaced functions look and fail like the real ones', () => {
    check(s.looksNative, 'a function does not look native');
    check(JSON.stringify(s.names) === JSON.stringify(r.names), `${s.names} vs ${r.names}`);
    check(s.illegal === r.illegal && s.illegal2 === r.illegal2, `${s.illegal}/${s.illegal2} vs ${r.illegal}/${r.illegal2}`);
  });
  await test('time zone is left alone unless asked', () => check(s.timeZone === r.timeZone, s.timeZone));
  await test('reading a 1000 x 1000 canvas stays fast', () => check(s.bigReadMs < 400, `${Math.round(s.bigReadMs)} ms`));

  await test('the page tells the extension what it tried to read', async () => {
    const { page } = await newPage(browser, SHIELD);
    const kinds = await page.evaluate(() => new Promise((ok) => {
      document.addEventListener('unmasked-shield', (e) => ok(JSON.parse(e.detail)));
      document.createElement('canvas').toDataURL();
      void navigator.hardwareConcurrency;
    }));
    check(kinds.includes('canvas') && kinds.includes('hardware'), JSON.stringify(kinds));
    await page.context().close();
  });

  await test('optional UTC mode hides the time zone and keeps dates right', async () => {
    const { page } = await newPage(browser, SHIELD_UTC, { timezoneId: 'Europe/Sofia' });
    const t = await page.evaluate(() => {
      const d = new Date(2026, 6, 1, 10, 30);
      class Later extends Date {}
      return {
        zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        offset: d.getTimezoneOffset(),
        iso: d.toISOString(),
        hours: d.getHours(),
        parsed: Date.parse('2026-07-01T10:30') === Date.UTC(2026, 6, 1, 10, 30),
        parsedZone: Date.parse('2026-07-01T10:30:00+03:00') === Date.UTC(2026, 6, 1, 7, 30),
        dateOnly: new Date('2026-07-01').toISOString(),
        text: String(d),
        local: d.toLocaleTimeString('en-GB'),
        tokyo: new Intl.DateTimeFormat('en', { timeZone: 'Asia/Tokyo' }).resolvedOptions().timeZone,
        call: typeof Date() === 'string',
        instance: new Date() instanceof Date && new Later() instanceof Date && new Later() instanceof Later,
        native: /\[native code\]/.test(Date.toString()) && /\[native code\]/.test(Intl.DateTimeFormat.toString()),
        setHours: (() => { const x = new Date(Date.UTC(2026, 0, 1)); x.setHours(5); return x.toISOString(); })(),
      };
    });
    check(t.zone === 'UTC' && t.offset === 0 && t.hours === 10, JSON.stringify(t));
    check(t.iso === '2026-07-01T10:30:00.000Z' && t.parsed && t.parsedZone && t.dateOnly === '2026-07-01T00:00:00.000Z', JSON.stringify(t));
    check(/^Wed Jul 01 2026 10:30:00 GMT\+0000 \(/.test(t.text) && t.local === '10:30:00', JSON.stringify(t));
    check(t.tokyo === 'Asia/Tokyo' && t.call && t.instance && t.native, JSON.stringify(t));
    check(t.setHours === '2026-01-01T05:00:00.000Z', t.setHours);
    check(!page.errors.length, page.errors.join('; '));
    await page.context().close();
  });

  await test('the Unmasked site sees a new fingerprint on every load and no errors', async () => {
    const context = await browser.newContext();
    await context.addInitScript(SHIELD);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    const ids = [];
    const cards = {};
    for (let i = 0; i < 2; i++) {
      await page.goto(`${BASE}/`);
      await page.waitForSelector('body[data-state="ready"]', { timeout: 20000 });
      ids.push(await page.innerText('[data-id="fingerprint"] .value'));
      for (const id of ['canvas', 'gpu', 'battery']) {
        if (await page.$(`[data-id="${id}"]`)) cards[id] = await page.innerText(`[data-id="${id}"] .value`);
      }
    }
    check(!errors.length, errors.join('; '));
    check(ids[0] !== ids[1], `same fingerprint ${ids[0]}`);
    check(/Randomized/.test(cards.canvas), `canvas card: ${cards.canvas}`);
    check(!cards.gpu || /Hidden/.test(cards.gpu), `gpu card: ${cards.gpu}`);
    // Any other site never learns that the shield is on.
    check(await page.evaluate(() => !('unmaskedShield' in window)), 'the shield told another site about itself');
    check(!(await page.isVisible('#shieldOn')), 'Shield banner on another site');
    await context.close();
  });

  await test('the Unmasked site marks what the shield hides', async () => {
    const context = await browser.newContext();
    await context.addInitScript(SHIELD_HOME);
    const page = await context.newPage();
    await page.goto(`${BASE}/`);
    await page.waitForSelector('body[data-state="ready"]', { timeout: 20000 });
    check(await page.isVisible('#shieldOn'), 'no Shield banner');
    const hardware = await page.innerText('[data-id="hardware"] .value');
    check(hardware === 'Hidden ✓', `hardware card: ${hardware}`);
    check(/Shielded/i.test(await page.innerText('[data-id="hardware"] .badge')), 'no Shielded badge');
    const marker = await page.evaluate(() => window.unmaskedShield);
    check(marker.protects.includes('hardware') && !marker.protects.includes('timezone') && marker.utc === false, JSON.stringify(marker));
    await context.close();
  });

  await browser.close();
}

for (const name of wanted) {
  try {
    await run(name);
  } catch (e) {
    failures++;
    console.log(`  FAIL ${e.message}`);
  }
}
server.close();
console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exit(failures ? 1 : 0);
