// Small lookup tables and pure helpers. No DOM access here, so all of it is unit tested.

/** "Europe/Sofia" -> "Sofia". Zones like "UTC" or "Etc/GMT+2" say nothing about a city. */
export function cityFromTimeZone(tz) {
  if (!tz || !tz.includes('/') || /^(Etc|UTC|GMT)\b/i.test(tz)) return null;
  return tz.split('/').pop().replace(/_/g, ' ');
}

/** "+02:00" style offset for a Date, as seen by the visitor's clock. */
export function utcOffset(date = new Date()) {
  const minutes = -date.getTimezoneOffset();
  const sign = minutes >= 0 ? '+' : '-';
  const abs = Math.abs(minutes);
  return `UTC${sign}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
}

/** Turns raw WebGL renderer strings into the name people know. */
export function cleanGpu(raw) {
  if (!raw) return null;
  let s = String(raw).trim();
  if (/swiftshader|llvmpipe|softpipe|software/i.test(s)) return 'Software renderer (no real GPU)';
  // What browsers say when they keep the real name to themselves.
  if (/^(WebKit WebGL|WebKit|Mozilla|Google Inc\.?|Generic Renderer)$/i.test(s)) return null;
  const angle = s.match(/^ANGLE \((.*)\)$/);
  if (angle) {
    const parts = angle[1].split(', ');
    s = parts.length >= 2 ? parts[1] : parts[0];
  }
  s = s
    .replace(/^ANGLE Metal Renderer:\s*/i, '')
    .replace(/\s*\(0x[0-9a-f]+\)/gi, '')
    .replace(/\s+(Direct3D|vs_\d|OpenGL|Vulkan|Metal).*$/i, '')
    .replace(/\((TM|R)\)/gi, '')
    .replace(/^Mesa\s+/i, '')
    .replace(/\s+\([A-Z]{2,4} GT\d\)$/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return s || null;
}

// Logical screen size (portrait) and pixel ratio of each iPhone family.
const IPHONES = {
  '320x568@2': 'iPhone SE (1st gen) or 5s',
  '375x667@2': 'iPhone SE (2nd or 3rd gen), 6, 7 or 8',
  '414x736@3': 'iPhone 6, 7 or 8 Plus',
  '375x812@3': 'iPhone X, XS, 11 Pro, 12 mini or 13 mini',
  '414x896@2': 'iPhone XR or 11',
  '414x896@3': 'iPhone XS Max or 11 Pro Max',
  '390x844@3': 'iPhone 12, 13, 14 or 16e',
  '428x926@3': 'iPhone 12 Pro Max, 13 Pro Max or 14 Plus',
  '393x852@3': 'iPhone 14 Pro, 15, 15 Pro or 16',
  '430x932@3': 'iPhone 14 Pro Max, 15 Plus, 15 Pro Max or 16 Plus',
  '402x874@3': 'iPhone 16 Pro, 17 or 17 Pro',
  '420x912@3': 'iPhone Air',
  '440x956@3': 'iPhone 16 Pro Max or 17 Pro Max',
};

export function iphoneFromScreen(width, height, ratio) {
  const w = Math.min(width, height);
  const h = Math.max(width, height);
  return IPHONES[`${w}x${h}@${Math.round(ratio)}`] || null;
}

const ANDROID_BRANDS = [
  [/^SM-/i, 'Samsung'],
  [/^Pixel/i, 'Google'],
  [/^(CPH|PH[A-Z]\d{3}|PJ[A-Z]\d{3})/i, 'OPPO or OnePlus'],
  [/^RMX/i, 'realme'],
  [/^V2\d{3}/i, 'vivo'],
  [/^(moto|motorola|XT\d{4})/i, 'Motorola'],
  [/^(XQ-|SO-)/i, 'Sony'],
  [/^ASUS/i, 'ASUS'],
  [/^(2[0-9]{3}[0-9A-Z]{3,}|M2\d{3}[A-Z0-9]+|Redmi|POCO|Mi )/i, 'Xiaomi, Redmi or POCO'],
  [/^(HUAWEI|[A-Z]{3}-[A-Z]{0,2}\d{2}[A-Z]?)$/i, 'Huawei or Honor'],
  [/^A0\d{2}$/i, 'Nothing'],
  [/^(LM-|LG-)/i, 'LG'],
  [/^(Nokia|TA-\d{4})/i, 'Nokia'],
  [/^(TECNO|Infinix|itel)/i, 'Transsion (TECNO, Infinix or itel)'],
];

// Model codes of popular Samsung phones (first 7 characters, region letter removed).
const SAMSUNG = {
  'SM-G991': 'Galaxy S21', 'SM-G996': 'Galaxy S21+', 'SM-G998': 'Galaxy S21 Ultra', 'SM-G990': 'Galaxy S21 FE',
  'SM-S901': 'Galaxy S22', 'SM-S906': 'Galaxy S22+', 'SM-S908': 'Galaxy S22 Ultra',
  'SM-S911': 'Galaxy S23', 'SM-S916': 'Galaxy S23+', 'SM-S918': 'Galaxy S23 Ultra', 'SM-S711': 'Galaxy S23 FE',
  'SM-S921': 'Galaxy S24', 'SM-S926': 'Galaxy S24+', 'SM-S928': 'Galaxy S24 Ultra', 'SM-S721': 'Galaxy S24 FE',
  'SM-S931': 'Galaxy S25', 'SM-S936': 'Galaxy S25+', 'SM-S938': 'Galaxy S25 Ultra', 'SM-S937': 'Galaxy S25 Edge',
  'SM-A125': 'Galaxy A12', 'SM-A135': 'Galaxy A13', 'SM-A136': 'Galaxy A13 5G',
  'SM-A145': 'Galaxy A14', 'SM-A146': 'Galaxy A14 5G', 'SM-A155': 'Galaxy A15', 'SM-A156': 'Galaxy A15 5G',
  'SM-A165': 'Galaxy A16', 'SM-A166': 'Galaxy A16 5G', 'SM-A256': 'Galaxy A25', 'SM-A266': 'Galaxy A26',
  'SM-A346': 'Galaxy A34', 'SM-A356': 'Galaxy A35', 'SM-A366': 'Galaxy A36',
  'SM-A525': 'Galaxy A52', 'SM-A526': 'Galaxy A52 5G', 'SM-A528': 'Galaxy A52s', 'SM-A536': 'Galaxy A53',
  'SM-A546': 'Galaxy A54', 'SM-A556': 'Galaxy A55', 'SM-A566': 'Galaxy A56',
  'SM-F721': 'Galaxy Z Flip4', 'SM-F936': 'Galaxy Z Fold4', 'SM-F731': 'Galaxy Z Flip5', 'SM-F946': 'Galaxy Z Fold5',
  'SM-F741': 'Galaxy Z Flip6', 'SM-F956': 'Galaxy Z Fold6',
};

/** "SM-S928B" -> "Samsung Galaxy S24 Ultra (SM-S928B)". */
export function androidName(model) {
  if (!model) return null;
  const code = model.trim();
  const samsung = SAMSUNG[code.toUpperCase().slice(0, 7)];
  if (samsung) return `Samsung ${samsung} (${code})`;
  const brand = ANDROID_BRANDS.find(([re]) => re.test(code));
  if (!brand) return code;
  return code.toLowerCase().startsWith(brand[1].toLowerCase()) ? code : `${brand[1]} ${code}`;
}

/** Browser and system from a user agent string, for browsers without client hints. */
export function parseUserAgent(ua = '') {
  const pick = (re) => (ua.match(re) || [])[1];
  let browser = 'Unknown browser';
  let version = '';
  const browsers = [
    ['Edge', /Edg(?:e|A|iOS)?\/([\d.]+)/],
    ['Opera', /(?:OPR|OPT)\/([\d.]+)/],
    ['Samsung Internet', /SamsungBrowser\/([\d.]+)/],
    ['Firefox', /(?:Firefox|FxiOS)\/([\d.]+)/],
    ['Chrome', /(?:CriOS|Chrome)\/([\d.]+)/],
    ['Safari', /Version\/([\d.]+).*Safari/],
  ];
  for (const [name, re] of browsers) {
    const v = pick(re);
    if (v) { browser = name; version = v.split('.')[0]; break; }
  }
  let os = 'Unknown system';
  let osVersion = '';
  if (/iPhone|iPad|iPod/.test(ua)) {
    os = /iPad/.test(ua) ? 'iPadOS' : 'iOS';
    osVersion = (pick(/OS (\d+[_.]\d+(?:[_.]\d+)?)/) || '').replace(/_/g, '.');
  } else if (/Android/.test(ua)) {
    os = 'Android';
    osVersion = pick(/Android (\d+(?:\.\d+)?)/) || '';
  } else if (/Windows NT/.test(ua)) {
    os = 'Windows';
    osVersion = pick(/Windows NT ([\d.]+)/) === '10.0' ? '10 or 11' : '';
  } else if (/Mac OS X|Macintosh/.test(ua)) {
    os = 'macOS';
  } else if (/CrOS/.test(ua)) {
    os = 'ChromeOS';
  } else if (/Linux/.test(ua)) {
    os = 'Linux';
  }
  return { browser, version, os, osVersion, mobile: /Mobi|iPhone|Android/.test(ua) };
}

/** Windows 11 reports platform version 13 or higher through client hints. */
export function windowsName(platformVersion) {
  const major = parseInt(platformVersion, 10);
  if (Number.isNaN(major)) return 'Windows';
  return major >= 13 ? 'Windows 11' : major > 0 ? 'Windows 10' : 'Windows 7, 8 or 8.1';
}

/** What the installed fonts suggest about the software on the device. */
export function fontHints(fonts) {
  const has = (name) => fonts.includes(name);
  const hints = [];
  if (has('Calibri') || has('Cambria') || has('Candara')) hints.push('Microsoft Office');
  if (has('Myriad Pro') || has('Minion Pro') || has('Adobe Garamond Pro')) hints.push('Adobe apps');
  if (has('Ubuntu')) hints.push('Ubuntu Linux');
  if (has('Segoe UI') && !hints.includes('Windows')) hints.push('Windows');
  if (has('Helvetica Neue') || has('Apple Color Emoji') || has('Menlo')) hints.push('an Apple device');
  if (has('Comic Sans MS') && has('Impact')) hints.push('the classic Windows font pack');
  return hints;
}

export const FONT_CANDIDATES = [
  'Arial', 'Arial Black', 'Arial Narrow', 'Bahnschrift', 'Book Antiqua', 'Bookman Old Style', 'Calibri', 'Cambria',
  'Candara', 'Century Gothic', 'Comic Sans MS', 'Consolas', 'Constantia', 'Corbel', 'Courier New', 'Franklin Gothic Medium',
  'Gabriola', 'Garamond', 'Georgia', 'Impact', 'Lucida Console', 'Lucida Sans Unicode', 'Palatino Linotype', 'Segoe Print',
  'Segoe Script', 'Segoe UI', 'Segoe UI Emoji', 'Sitka Text', 'Tahoma', 'Times New Roman', 'Trebuchet MS', 'Verdana',
  'Helvetica', 'Helvetica Neue', 'Avenir', 'Avenir Next', 'Futura', 'Gill Sans', 'Menlo', 'Monaco', 'Optima', 'Baskerville',
  'Didot', 'American Typewriter', 'Apple Color Emoji', 'Chalkboard SE', 'Noteworthy', 'Papyrus', 'Marker Felt',
  'Roboto', 'Noto Sans', 'Noto Color Emoji', 'Ubuntu', 'DejaVu Sans', 'Liberation Sans', 'Cantarell', 'Fira Sans',
  'Open Sans', 'Lato', 'Montserrat', 'Source Sans Pro', 'Myriad Pro', 'Minion Pro', 'Adobe Garamond Pro', 'Wingdings',
];

/** "3f9ac21b77d0..." -> "3F9A-C21B-77D0-12AB". */
export function formatId(hex) {
  return hex.slice(0, 16).toUpperCase().match(/.{4}/g).join('-');
}

// How much each kind of exposed detail adds to the score. The total is 100.
export const SCORE_WEIGHTS = {
  fingerprint: 20, gpu: 10, device: 10, location: 10, fonts: 10, ip: 10,
  battery: 5, network: 5, hardware: 5, media: 5, privacySignals: 5, languages: 5,
};

/** 0..100 from the ids of the details this browser gave away. */
export function exposureScore(exposedIds) {
  const total = [...new Set(exposedIds)].reduce((sum, id) => sum + (SCORE_WEIGHTS[id] || 0), 0);
  return Math.min(100, total);
}

export function scoreLabel(score) {
  if (score >= 70) return 'High';
  if (score >= 40) return 'Medium';
  return 'Low';
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return null;
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  let n = bytes;
  while (n >= 1000 && i < units.length - 1) { n /= 1000; i++; }
  return `${n >= 100 || i === 0 ? Math.round(n) : n.toFixed(1)} ${units[i]}`;
}

export function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return null;
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  return h ? `${h} h ${m} min` : `${m} min`;
}

/** Rounds a measured frame rate to the refresh rate screens actually use. */
export function refreshRate(fps) {
  if (!Number.isFinite(fps) || fps <= 0) return null;
  const common = [30, 48, 50, 60, 75, 90, 100, 120, 144, 165, 240];
  return common.reduce((best, r) => (Math.abs(r - fps) < Math.abs(best - fps) ? r : best), common[0]);
}

// Networks that rent out servers: clouds, hosting companies and the ones VPN companies use.
// Home and mobile internet never comes from these, so an address here almost always means a VPN, proxy or relay.
// The numbers are checked against Mullvad's public server list and the biggest clouds.
const SERVER_NETWORKS = new Set([
  9009, 212238, 60068, 136557, 43357, 197854, 21859, 11878, 394256, 39351, 51852, 203020, 50304, 51765, 3170, 197706,
  16509, 14618, 15169, 396982, 8075, 14061, 20473, 63949, 24940, 16276, 51167, 60781, 28753, 13335, 62240, 3223,
  8100, 46562, 32097, 36352, 53667, 202425, 207137, 136787, 62371, 209103, 9312, 40676, 147049,
]);
const SERVER_WORDS = new RegExp([
  String.raw`\b(hosting|hoster|datacenter|data cent(er|re)|vps|colo(cation)?|dedicated|servers?)\b`,
  'M247', 'Datacamp', 'DataPacket', 'CDN77', 'Hetzner', 'OVH', 'DigitalOcean', 'Vultr', 'Choopa', 'Linode', 'Akamai',
  'Amazon', 'Google (LLC|Cloud)', 'Microsoft', 'Oracle', 'Contabo', 'Leaseweb', 'Zenlayer', 'tzulo', 'xTom', 'Clouvider',
  'PacketHub', 'Tefincom', 'Proton AG', 'Mullvad', '31173 Services', 'NordVPN', 'Surfshark', 'ExpressVPN',
  'Private Internet Access', 'Windscribe', 'Cloudflare', 'QuadraNet', 'Psychz', 'Sharktech', 'ColoCrossing', 'FranTech',
  'BuyVM', 'Hostwinds', 'Interserver', 'Voxility', 'IP Volume', 'Aeza', 'Stark Industries', 'Blix Solutions', 'Eisenia',
  'Crea ?Nova', 'HostRoyale', 'Private Layer', 'VeloxServ', 'Tech Futures', 'Owl Limited', 'Keminet', 'Performive',
  'Total Server', 'Host Universal',
].join('|'), 'i');

/** True when an IP address belongs to a company that rents out servers, not to a home or mobile provider. */
export function isServerNetwork(org, asn) {
  return SERVER_NETWORKS.has(Number(asn)) || Boolean(org && SERVER_WORDS.test(org));
}

/** Minutes ahead of UTC in a time zone at a moment, or null for an unknown zone. */
export function zoneOffset(timeZone, date = new Date()) {
  try {
    const name = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' })
      .formatToParts(date).find((p) => p.type === 'timeZoneName')?.value || '';
    const m = /^GMT(?:([+-])(\d{1,2}):?(\d{2})?)?$/.exec(name);
    if (!m) return null;
    return m[1] ? (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] || 0)) : 0;
  } catch {
    return null;
  }
}

// Countries whose own internet addresses can land in a different time zone than the person.
const WIDE_COUNTRIES = new Set(['US', 'CA', 'RU', 'AU', 'BR', 'MX', 'ID', 'KZ', 'CL', 'CD', 'MN', 'ES', 'PT', 'FR', 'NZ', 'EC']);

/**
 * Does it look like the visitor uses a VPN, proxy or relay?
 * - their address belongs to a server company, or
 * - their clock is set to a different time zone than the place their address is in.
 */
export function vpnCheck({ org, asn, ipTimeZone, ipCountry, timeZone, date = new Date() }) {
  const server = isServerNetwork(org, asn);
  let otherZone = false;
  const realZone = timeZone && cityFromTimeZone(timeZone) !== null;
  if (realZone && ipTimeZone && ipTimeZone !== timeZone) {
    const mine = zoneOffset(timeZone, date);
    const theirs = zoneOffset(ipTimeZone, date);
    const differentRegion = timeZone.split('/')[0] !== ipTimeZone.split('/')[0];
    otherZone = mine !== null && theirs !== null && mine !== theirs
      && (differentRegion || !WIDE_COUNTRIES.has(String(ipCountry || '').toUpperCase()));
  }
  return { vpn: server || otherZone, server, otherZone };
}
