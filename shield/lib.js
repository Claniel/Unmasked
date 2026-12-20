// Small pure helpers. The build copies them into inject.js (without `export`), and the unit tests import them.
// Copies of Math functions are taken once, so a page cannot change them later and switch the noise off.
const imul = Math.imul;
const floor = Math.floor;
const log2 = Math.log2;

/** Fast 32-bit hash of two numbers. */
export function mix(a, b) {
  let h = imul((a ^ 0x9e3779b9) >>> 0, 0x85ebca6b) ^ b;
  h = imul(h ^ (h >>> 16), 0x7feb352d);
  h = imul(h ^ (h >>> 15), 0x846ca68b);
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * Flips the lowest bit of one color in about one in eight "edge" pixels: pixels that differ from both
 * neighbours, like the soft edges of text and shapes, which is exactly where graphics chips and fonts leave
 * their trace. Plain areas stay exact, so fills, color pickers and paint buckets keep working.
 * Which pixels change depends on the secret seed, the position and the color itself, so the same picture
 * always gets the same noise during one page load, and the noise cannot be measured on one picture and
 * taken off another. A color channel only ever moves by 1, even after many reads.
 */
export function noisePixels(data, seed, start, end) {
  let pr = -1;
  let pg = -1;
  let pb = -1;
  let pa = -1;
  for (let i = start; i + 3 < end; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const a = data[i + 3];
    const likePrevious = r === pr && g === pg && b === pb && a === pa;
    pr = r; pg = g; pb = b; pa = a;
    if (likePrevious || a === 0) continue;
    if (i + 7 < end && data[i + 4] === r && data[i + 5] === g && data[i + 6] === b && data[i + 7] === a) continue;
    const h = mix(seed ^ (i >>> 2), (r << 16) | (g << 8) | b);
    if ((h & 7) !== 0) continue;
    data[i + ((h >>> 3) % 3)] ^= 1;
  }
}

/** Changes every sound sample by about one part in a million, far below anything you could hear. */
export function noiseSamples(data, bits, seed, n) {
  for (let i = 0; i < n; i++) {
    const v = data[i];
    if (v === 0 || v !== v) continue;
    const h = mix(seed ^ i, bits[i]);
    data[i] = v * (1 + ((h & 1023) - 511.5) * 2e-9);
  }
}

/** Keeps only your main language (plus its base, like en-US and en), which millions of people share. */
export function trimLanguages(list) {
  const first = list && list[0];
  if (!first) return [];
  const dash = first.indexOf('-');
  const base = dash > 0 ? first.slice(0, dash) : '';
  for (let i = 1; base && i < list.length; i++) if (list[i] === base) return [first, base];
  return [first];
}

/** The Accept-Language header that matches trimLanguages. */
export function acceptLanguage(list) {
  const [first, base] = trimLanguages(list);
  if (!first) return '';
  return base ? `${first},${base};q=0.9` : first;
}

/** "15.0.1" -> "15.0.0", "131.0.6778.86" -> "131.0.0.0". */
export function majorOnly(version, parts) {
  const text = `${version}`;
  if (!text) return text;
  const dot = text.indexOf('.');
  let out = dot < 0 ? text : text.slice(0, dot);
  for (let i = 1; i < parts; i++) out += '.0';
  return out;
}

// The most common screen sizes, smallest first (desktop in landscape, phones in portrait).
export const DESKTOP_SCREENS = [
  [1280, 720], [1366, 768], [1440, 900], [1536, 864], [1600, 900], [1680, 1050],
  [1920, 1080], [1920, 1200], [2560, 1440], [3840, 2160],
];
export const PHONE_SCREENS = [[360, 640], [360, 800], [375, 812], [390, 844], [393, 873], [412, 915], [430, 932]];

/**
 * The smallest common screen that the window still fits in, so the answer looks normal and does not
 * contradict the window size. Unusual screens fall back to the real size.
 */
export function commonScreen(realW, realH, needW, needH, phone) {
  if (!(needW > 0 && needH > 0)) return [realW, realH];
  const portrait = realH > realW;
  for (const [a, b] of phone ? PHONE_SCREENS : DESKTOP_SCREENS) {
    const w = portrait === b > a ? a : b;
    const h = portrait === b > a ? b : a;
    if (w >= needW && h >= needH) return [w, h];
  }
  return [realW, realH];
}

/** Rounds storage quota down to a power of two in GB, so it no longer tells your exact disk size. */
export function quotaBucket(quota) {
  const GB = 2 ** 30;
  if (!(quota > GB)) return quota;
  return 2 ** floor(log2(quota / GB)) * GB;
}

/** Things a page can try to read, in the order the popup lists them. */
export const KINDS = [
  'canvas', 'webgl', 'audio', 'gpu', 'hardware', 'screen', 'languages',
  'battery', 'network', 'media', 'storage', 'hints', 'timezone',
];
