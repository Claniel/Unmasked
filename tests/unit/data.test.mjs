import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  androidName, cityFromTimeZone, cleanGpu, exposureScore, fontHints, formatBytes, formatDuration, formatId,
  iphoneFromScreen, parseUserAgent, refreshRate, SCORE_WEIGHTS, scoreLabel, utcOffset, windowsName,
} from '../../web/js/data.js';

test('city comes from the time zone, but generic zones give nothing', () => {
  assert.equal(cityFromTimeZone('Europe/Sofia'), 'Sofia');
  assert.equal(cityFromTimeZone('America/Argentina/Buenos_Aires'), 'Buenos Aires');
  assert.equal(cityFromTimeZone('America/New_York'), 'New York');
  assert.equal(cityFromTimeZone('UTC'), null);
  assert.equal(cityFromTimeZone('Etc/GMT+2'), null);
  assert.equal(cityFromTimeZone(undefined), null);
});

test('UTC offset is formatted from the clock', () => {
  const fake = (offset) => ({ getTimezoneOffset: () => offset });
  assert.equal(utcOffset(fake(-120)), 'UTC+02:00');
  assert.equal(utcOffset(fake(300)), 'UTC-05:00');
  assert.equal(utcOffset(fake(-330)), 'UTC+05:30');
});

test('GPU names are cleaned up from real WebGL strings', () => {
  const cases = {
    'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x00002504) Direct3D11 vs_5_0 ps_5_0, D3D11)': 'NVIDIA GeForce RTX 3060',
    'ANGLE (Intel, Intel(R) UHD Graphics 620 (0x00005917) Direct3D11 vs_5_0 ps_5_0, D3D11)': 'Intel UHD Graphics 620',
    'ANGLE (AMD, AMD Radeon RX 6700 XT (0x000073DF) Direct3D11 vs_5_0 ps_5_0, D3D11)': 'AMD Radeon RX 6700 XT',
    'ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)': 'Apple M2',
    'Adreno (TM) 740': 'Adreno 740',
    'Mali-G78 MP20': 'Mali-G78 MP20',
    'Apple GPU': 'Apple GPU',
    'Mesa Intel(R) UHD Graphics 630 (CFL GT2)': 'Intel UHD Graphics 630',
    'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)': 'Software renderer (no real GPU)',
    'llvmpipe (LLVM 15.0.7, 256 bits)': 'Software renderer (no real GPU)',
  };
  for (const [raw, expected] of Object.entries(cases)) assert.equal(cleanGpu(raw), expected, raw);
  assert.equal(cleanGpu(''), null);
  for (const generic of ['WebKit WebGL', 'Mozilla', 'WebKit']) assert.equal(cleanGpu(generic), null, generic);
});

test('iPhone families are found from screen size in either orientation', () => {
  assert.equal(iphoneFromScreen(393, 852, 3), 'iPhone 14 Pro, 15, 15 Pro or 16');
  assert.equal(iphoneFromScreen(852, 393, 3), 'iPhone 14 Pro, 15, 15 Pro or 16');
  assert.equal(iphoneFromScreen(440, 956, 3), 'iPhone 16 Pro Max or 17 Pro Max');
  assert.equal(iphoneFromScreen(414, 896, 2), 'iPhone XR or 11');
  assert.equal(iphoneFromScreen(414, 896, 3), 'iPhone XS Max or 11 Pro Max');
  assert.equal(iphoneFromScreen(1000, 700, 2), null);
});

test('Android model codes become phone names', () => {
  assert.equal(androidName('SM-S928B'), 'Samsung Galaxy S24 Ultra (SM-S928B)');
  assert.equal(androidName('SM-A546B'), 'Samsung Galaxy A54 (SM-A546B)');
  assert.equal(androidName('SM-X999'), 'Samsung SM-X999');
  assert.equal(androidName('Pixel 8 Pro'), 'Google Pixel 8 Pro');
  assert.equal(androidName('CPH2581'), 'OPPO or OnePlus CPH2581');
  assert.equal(androidName('2312DRA50G'), 'Xiaomi, Redmi or POCO 2312DRA50G');
  assert.equal(androidName('RMX3771'), 'realme RMX3771');
  assert.equal(androidName('unknown-thing'), 'unknown-thing');
  assert.equal(androidName(''), null);
});

test('user agents are read for browsers without client hints', () => {
  const iphone = parseUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1');
  assert.deepEqual(iphone, { browser: 'Safari', version: '18', os: 'iOS', osVersion: '18.2', mobile: true });
  const firefox = parseUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0');
  assert.equal(firefox.browser, 'Firefox');
  assert.equal(firefox.os, 'Windows');
  assert.equal(firefox.osVersion, '10 or 11');
  const edge = parseUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0');
  assert.equal(edge.browser, 'Edge');
  const samsung = parseUserAgent('Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36');
  assert.equal(samsung.browser, 'Samsung Internet');
  assert.equal(samsung.os, 'Android');
  assert.equal(samsung.osVersion, '14');
  const chromeIos = parseUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.6478.54 Mobile/15E148 Safari/604.1');
  assert.equal(chromeIos.browser, 'Chrome');
  assert.equal(chromeIos.os, 'iOS');
  assert.equal(parseUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15').os, 'macOS');
});

test('Windows 11 is told apart from Windows 10 by client hints', () => {
  assert.equal(windowsName('15.0.0'), 'Windows 11');
  assert.equal(windowsName('10.0.0'), 'Windows 10');
  assert.equal(windowsName('0.3.0'), 'Windows 7, 8 or 8.1');
  assert.equal(windowsName(undefined), 'Windows');
});

test('fonts hint at installed software', () => {
  assert.deepEqual(fontHints(['Calibri', 'Segoe UI']), ['Microsoft Office', 'Windows']);
  assert.deepEqual(fontHints(['Helvetica Neue', 'Menlo']), ['an Apple device']);
  assert.deepEqual(fontHints([]), []);
});

test('fingerprint IDs are short and readable', () => {
  assert.equal(formatId('3f9ac21b77d012abffff'), '3F9A-C21B-77D0-12AB');
});

test('the score adds up to 100 and ignores repeats and unknown ids', () => {
  assert.equal(Object.values(SCORE_WEIGHTS).reduce((a, b) => a + b, 0), 100);
  assert.equal(exposureScore(Object.keys(SCORE_WEIGHTS)), 100);
  assert.equal(exposureScore(['fingerprint', 'fingerprint', 'nope']), 20);
  assert.equal(exposureScore([]), 0);
  assert.equal(scoreLabel(80), 'High');
  assert.equal(scoreLabel(55), 'Medium');
  assert.equal(scoreLabel(10), 'Low');
});

test('numbers are formatted for people', () => {
  assert.equal(formatBytes(10_700_000_000), '10.7 GB');
  assert.equal(formatBytes(287_000_000_000), '287 GB');
  assert.equal(formatBytes(0), null);
  assert.equal(formatDuration(3900), '1 h 5 min');
  assert.equal(formatDuration(600), '10 min');
  assert.equal(formatDuration(Infinity), null);
  assert.equal(refreshRate(119.6), 120);
  assert.equal(refreshRate(59.9), 60);
  assert.equal(refreshRate(143), 144);
  assert.equal(refreshRate(null), null);
});

test('server networks are told apart from home and mobile internet', async () => {
  const { isServerNetwork } = await import('../../web/js/data.js');
  assert.equal(isServerNetwork('M247 Europe SRL', 9009), true);
  assert.equal(isServerNetwork('31173 Services AB', 39351), true);
  assert.equal(isServerNetwork('Owl Limited', 43357), true);
  assert.equal(isServerNetwork('Hetzner Online GmbH', 24940), true);
  assert.equal(isServerNetwork('Some New Hosting Ltd', 1), true);
  assert.equal(isServerNetwork('Vivacom', 8866), false);
  assert.equal(isServerNetwork('Google Fiber Inc.', 16591), false);
  assert.equal(isServerNetwork('Deutsche Telekom AG', 3320), false);
  assert.equal(isServerNetwork(null, undefined), false);
});

test('time zone offsets come from the zone name', async () => {
  const { zoneOffset } = await import('../../web/js/data.js');
  const winter = new Date('2026-01-15T12:00:00Z');
  assert.equal(zoneOffset('Europe/Sofia', winter), 120);
  assert.equal(zoneOffset('America/New_York', winter), -300);
  assert.equal(zoneOffset('Asia/Kolkata', winter), 330);
  assert.equal(zoneOffset('UTC', winter), 0);
  assert.equal(zoneOffset('Not/AZone', winter), null);
});

test('a VPN shows up by its network or by a clock in another time zone', async () => {
  const { vpnCheck } = await import('../../web/js/data.js');
  const date = new Date('2026-01-15T12:00:00Z');
  const home = { org: 'Vivacom', asn: 8866, ipTimeZone: 'Europe/Sofia', ipCountry: 'BG', timeZone: 'Europe/Sofia', date };
  assert.deepEqual(vpnCheck(home), { vpn: false, server: false, otherZone: false });
  // a VPN server in a data center
  assert.equal(vpnCheck({ ...home, org: 'M247 Europe SRL', asn: 9009, ipTimeZone: 'Europe/Bucharest', ipCountry: 'RO' }).server, true);
  // an unknown network, but the address is in New York while the clock says Sofia
  const far = vpnCheck({ ...home, org: 'Unknown Net', asn: 1, ipTimeZone: 'America/New_York', ipCountry: 'US' });
  assert.deepEqual(far, { vpn: true, server: false, otherZone: true });
  // a neighbour country in the same time zone tells nothing
  assert.equal(vpnCheck({ ...home, org: 'Unknown Net', asn: 1, ipTimeZone: 'Europe/Bucharest', ipCountry: 'RO' }).vpn, false);
  // inside a wide country a mobile address can land one zone over
  assert.equal(vpnCheck({ ...home, org: 'T-Mobile USA', asn: 21928, timeZone: 'America/Chicago', ipTimeZone: 'America/Denver', ipCountry: 'US' }).vpn, false);
  // a clock on UTC (Tor Browser, Mullvad Browser, the Shield's time zone switch) cannot be compared
  assert.equal(vpnCheck({ ...home, org: 'Unknown Net', asn: 1, timeZone: 'UTC', ipTimeZone: 'America/New_York', ipCountry: 'US' }).vpn, false);
});
