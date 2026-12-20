// Loads the built Chrome extension into Chromium and checks it end to end: page answers, headers, frames,
// the toolbar badge and popup, pausing a site, UTC mode and switching it off.
//
//   node scripts/build-shield.mjs
//   npm i --no-save playwright && npx playwright install chromium
//   node tests/shield/extension.mjs          # SCREENSHOT=docs/images/shield-popup.png to save the popup
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const EXT = join(root, 'dist', 'shield-chrome');
let failures = 0;
const check = (ok, message) => { if (!ok) throw new Error(message); };
async function test(title, fn) {
  try {
    await fn();
    console.log(`  PASS ${title}`);
  } catch (e) {
    failures++;
    console.log(`  FAIL ${title}: ${e.message}`);
  }
}

const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://x').pathname;
  if (path === '/headers') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
    return res.end(JSON.stringify(req.headers));
  }
  if (path === '/blank' || path === '/hints') {
    const headers = { 'Content-Type': 'text/html' };
    if (path === '/hints') headers['Accept-CH'] = 'Sec-CH-UA-Model, Sec-CH-UA-Platform-Version, Sec-CH-UA-Full-Version-List';
    res.writeHead(200, headers);
    return res.end('<!DOCTYPE html><title>probe</title><body></body>');
  }
  try {
    const file = join(root, 'web', path.endsWith('/') ? `${path}index.html` : path);
    const body = await readFile(file);
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };
    res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const PORT = server.address().port;
const SITE = `http://127.0.0.1:${PORT}`;
const OTHER = `http://localhost:${PORT}`;

const context = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'shield-')), {
  channel: 'chromium', // the headless shell cannot load extensions
  headless: true,
  timezoneId: 'Europe/Sofia',
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--accept-lang=bg-BG,bg,en-US,en', '--lang=bg-BG',
    // A made-up shop name for the screenshot, treated as https so every browser feature is there.
    '--host-resolver-rules=MAP shop.example 127.0.0.1', `--unsafely-treat-insecure-origin-as-secure=http://shop.example:${PORT}`],
});
const worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
const extensionId = worker.url().split('/')[2];
await worker.evaluate(async () => {
  for (let i = 0; i < 100; i++) {
    if ((await chrome.scripting.getRegisteredContentScripts()).length === 2) return;
    await new Promise((ok) => setTimeout(ok, 100));
  }
  throw new Error('page scripts were never registered');
});
console.log(`extension ${extensionId} loaded`);

const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));

const read = () => page.evaluate(async () => {
  const g = document.createElement('canvas');
  g.width = 256;
  g.height = 1;
  const ctx = g.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, '#000');
  grad.addColorStop(1, '#f00');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 1);
  const noise = Array.from(ctx.getImageData(0, 0, 256, 1).data).some((v, i) => (i % 4 === 1 || i % 4 === 2) && v !== 0);
  const frame = document.createElement('iframe');
  document.body.append(frame);
  const frameCores = frame.contentWindow.navigator.hardwareConcurrency;
  frame.remove();
  const headers = await (await fetch('/headers')).json();
  return {
    noise,
    cores: navigator.hardwareConcurrency,
    frameCores,
    gpc: navigator.globalPrivacyControl,
    languages: [...navigator.languages],
    zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    headers,
  };
});
const tabId = () => worker.evaluate(async (url) => (await chrome.tabs.query({ url: `${url}/*` }))[0]?.id, SITE);
const badge = async () => worker.evaluate(async (id) => chrome.action.getBadgeText({ tabId: id }), await tabId());
const realCores = await worker.evaluate(() => navigator.hardwareConcurrency);

async function openPopup() {
  const popup = await context.newPage();
  await popup.setViewportSize({ width: 356, height: 560 });
  await popup.goto(`chrome-extension://${extensionId}/popup.html?tab=${await tabId()}`);
  await popup.waitForSelector('body[data-state="ready"]');
  return popup;
}
// The popup reloads the tab after a change; wait for that load, then for the page script to settle.
async function flip(selector) {
  const popup = await openPopup();
  await popup.evaluate(() => { document.querySelector('details').open = true; });
  await popup.waitForTimeout(500); // the settings slide open
  const reloaded = page.waitForEvent('load');
  await popup.click(`${selector} + span`, { force: true });
  await reloaded;
  await popup.close();
}

console.log('chromium extension');
await page.goto(`${SITE}/hints`);
let on = await read();

await test('pages get common values and noise', () => {
  check(on.noise, 'no canvas noise');
  check([4, 8].includes(on.cores) && [4, 8].includes(on.frameCores), `cores ${on.cores}, frame ${on.frameCores}`);
  check(on.gpc === true, `gpc ${on.gpc}`);
});
await test('languages: only the main one, in the page and in the header', () => {
  check(JSON.stringify(on.languages) === '["bg-BG","bg"]', JSON.stringify(on.languages));
  check(on.headers['accept-language'] === 'bg-BG,bg;q=0.9', on.headers['accept-language']);
});
await test('Global Privacy Control header is sent', () => check(on.headers['sec-gpc'] === '1', JSON.stringify(on.headers)));
await test('exact versions and model are not sent even when a site asks', () => {
  check(on.headers['sec-ch-ua'], 'client hints are off in this browser, nothing to check');
  for (const h of ['sec-ch-ua-model', 'sec-ch-ua-platform-version', 'sec-ch-ua-full-version-list']) check(!(h in on.headers), `${h} was sent`);
});
await test('a frame from another site is protected by its own copy', async () => {
  const inner = await page.evaluate(async (src) => {
    const frame = document.createElement('iframe');
    frame.src = src;
    document.body.append(frame);
    await new Promise((ok) => { frame.onload = ok; });
    return true;
  }, `${OTHER}/blank`);
  check(inner, 'frame did not load');
  const frame = page.frames().find((f) => f.url().startsWith(OTHER));
  const values = await frame.evaluate(() => [navigator.hardwareConcurrency, navigator.globalPrivacyControl]);
  check([4, 8].includes(values[0]) && values[1] === true, JSON.stringify(values));
});
await test('the toolbar badge counts what the page tried to read', async () => {
  await page.waitForTimeout(800);
  const text = await badge();
  check(Number(text) >= 3, `badge "${text}"`);
});
await test('the popup lists it and says protected', async () => {
  const popup = await openPopup();
  const status = await popup.innerText('#statusTitle');
  const list = await popup.innerText('#seen');
  check(/Protected/.test(status), status);
  check(/Hidden drawing test/.test(list) && /CPU cores/.test(list), list);
  await popup.close();
});

// Each of these flips a switch, checks, and always flips it back, so one failure does not spoil the next.
async function flipped(selector, checks) {
  await flip(selector);
  try {
    await checks();
  } finally {
    await flip(selector);
  }
}
await test('pausing a site gives it the real values', async () => {
  await flipped('#siteSwitch', async () => {
    const off = await read();
    check(!off.noise && off.cores === realCores, `noise ${off.noise}, cores ${off.cores} (real ${realCores})`);
    await page.waitForTimeout(300);
    check(await badge() === 'off', `badge "${await badge()}"`);
  });
  const back = await read();
  check(back.noise && [4, 8].includes(back.cores), 'did not come back on');
});
await test('UTC mode hides the time zone', async () => {
  check(on.zone === 'Europe/Sofia', `before: ${on.zone}`);
  await flipped('#utc', async () => check((await read()).zone === 'UTC', 'still the real zone'));
  check((await read()).zone === 'Europe/Sofia', 'did not go back');
});
await test('switching the shield off everywhere removes everything', async () => {
  await flipped('#enabled', async () => {
    const off = await read();
    check(!off.noise && off.cores === realCores && !off.headers['sec-gpc'], JSON.stringify({ ...off, headers: undefined }));
    check(off.languages.length === 4, JSON.stringify(off.languages));
  });
  on = await read();
  check(on.noise && on.headers['sec-gpc'] === '1', 'did not come back on');
});
await test('the Unmasked site sees a new fingerprint on every visit', async () => {
  const ids = [];
  for (let i = 0; i < 2; i++) {
    await page.goto(`${SITE}/`);
    await page.waitForSelector('body[data-state="ready"]', { timeout: 20000 });
    ids.push(await page.innerText('[data-id="fingerprint"] .value'));
  }
  check(ids[0] !== ids[1], `same id ${ids[0]}`);
  check(/Randomized/.test(await page.innerText('[data-id="canvas"] .value')), 'canvas card');
});
await test('only the Unmasked site learns that the shield is on', async () => {
  // localhost stands in for the real site here, like a copy you run yourself
  await page.goto(`${OTHER}/`);
  await page.waitForSelector('body[data-state="ready"]', { timeout: 20000 });
  check(await page.isVisible('#shieldOn'), 'no Shield banner');
  check(await page.innerText('[data-id="hardware"] .value') === 'Hidden ✓', 'hardware card not hidden');
  const marker = await page.evaluate(() => window.unmaskedShield);
  check(marker.version === JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version, JSON.stringify(marker));
  await page.goto(`${SITE}/blank`);
  check(await page.evaluate(() => !('unmaskedShield' in window)), 'another site saw the marker');
});
await test('YouTube starts paused, page script and headers alike', async () => {
  const scripts = await worker.evaluate(() => chrome.scripting.getRegisteredContentScripts());
  const shield = scripts.find((x) => x.id === 'shield');
  check(shield.excludeMatches.includes('*://*.youtube.com/*') && shield.excludeMatches.includes('*://*.youtube-nocookie.com/*'),
    JSON.stringify(shield.excludeMatches));
  const rules = await worker.evaluate(() => chrome.declarativeNetRequest.getDynamicRules());
  check(rules.length && rules.every((r) => r.condition.excludedRequestDomains?.includes('youtube.com')
    && r.condition.excludedInitiatorDomains?.includes('youtube.com')), JSON.stringify(rules.map((r) => r.condition)));
  const state = await worker.evaluate(() => chrome.storage.local.get(null));
  check(state.defaults === 1, JSON.stringify(state));
});
await test('no errors in pages', () => check(!errors.length, errors.join('; ')));

if (process.env.SCREENSHOT) {
  // The popup after visiting a page that reads everything (Unmasked itself, under a shop's name).
  await page.goto(`http://shop.example:${PORT}/`);
  await page.waitForSelector('body[data-state="ready"]', { timeout: 20000 });
  await page.waitForTimeout(1200);
  const id = await worker.evaluate(async (url) => (await chrome.tabs.query({ url }))[0]?.id, `http://shop.example:${PORT}/*`);
  const popup = await context.newPage();
  await popup.setViewportSize({ width: 356, height: 300 });
  await popup.goto(`chrome-extension://${extensionId}/popup.html?tab=${id}`);
  await popup.waitForSelector('body[data-state="ready"]');
  await popup.waitForTimeout(1500); // let the entrance animation finish
  await popup.screenshot({ path: join(root, process.env.SCREENSHOT), fullPage: true });
  console.log(`saved ${process.env.SCREENSHOT}`);
}

await context.close();
server.close();
console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exit(failures ? 1 : 0);
