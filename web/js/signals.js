// Everything a normal web page can read without asking. Each collector returns one card.
import {
  androidName, cityFromTimeZone, cleanGpu, exposureScore, fontHints, formatBytes, formatDuration, formatId,
  FONT_CANDIDATES, iphoneFromScreen, parseUserAgent, refreshRate, utcOffset, windowsName,
} from './data.js';

const nav = navigator;
const withTimeout = (promise, ms, fallback = null) =>
  Promise.race([promise, new Promise((resolve) => setTimeout(() => resolve(fallback), ms))]).catch(() => fallback);

async function sha256(text) {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function clientHints() {
  if (!nav.userAgentData?.getHighEntropyValues) return null;
  return withTimeout(
    nav.userAgentData.getHighEntropyValues(['model', 'platformVersion', 'architecture', 'bitness', 'fullVersionList']),
    1500,
  );
}

function webgl() {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (!gl) return null;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return {
      renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      vendor: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR),
      maxTexture: gl.getParameter(gl.MAX_TEXTURE_SIZE),
    };
  } catch {
    return null;
  }
}

function canvasImage() {
  const canvas = document.createElement('canvas');
  canvas.width = 280;
  canvas.height = 60;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const g = ctx.createLinearGradient(0, 0, 280, 60);
  g.addColorStop(0, '#ff3d7f');
  g.addColorStop(1, '#3dd6ff');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 280, 60);
  ctx.textBaseline = 'top';
  ctx.font = '600 18px "Times New Roman", serif';
  ctx.fillStyle = 'rgba(10, 20, 30, 0.85)';
  ctx.fillText('Unmasked \u{1F576} ñ 漢 ✓ 0.1+0.2', 6, 8);
  ctx.font = '15px Arial, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.fillText('Cwm fjordbank glyphs vext quiz', 10, 34);
  ctx.beginPath();
  ctx.arc(250, 30, 18, 0, Math.PI * 1.7);
  ctx.strokeStyle = '#0f0';
  ctx.stroke();
  return canvas.toDataURL();
}

// Black to red: green and blue stay exactly 0 in every browser, unless something adds noise to protect you.
function canvasNoise() {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 1;
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;
    const g = ctx.createLinearGradient(0, 0, 256, 0);
    g.addColorStop(0, '#000');
    g.addColorStop(1, '#f00');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 1);
    const data = ctx.getImageData(0, 0, 256, 1).data;
    for (let i = 0; i < data.length; i += 4) if (data[i + 1] || data[i + 2]) return true;
  } catch {
    // blocked canvas: nothing to read
  }
  return false;
}

async function audioValue() {
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!Offline) return null;
  try {
    const ctx = new Offline(1, 5000, 44100);
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = 10000;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -50;
    comp.knee.value = 40;
    comp.ratio.value = 12;
    comp.attack.value = 0;
    comp.release.value = 0.25;
    osc.connect(comp);
    comp.connect(ctx.destination);
    osc.start(0);
    const buffer = await withTimeout(ctx.startRendering(), 2000);
    if (!buffer) return null;
    const data = buffer.getChannelData(0);
    let sum = 0;
    for (let i = 4500; i < 5000; i++) sum += Math.abs(data[i]);
    return sum.toFixed(10);
  } catch {
    return null;
  }
}

function installedFonts() {
  const ctx = document.createElement('canvas').getContext('2d');
  if (!ctx) return [];
  const sample = 'mmmmmmmmmmlli WwQq 1234567890';
  const bases = ['monospace', 'serif', 'sans-serif'];
  const width = (font) => { ctx.font = `48px ${font}`; return ctx.measureText(sample).width; };
  const baseWidths = bases.map((b) => width(b));
  return FONT_CANDIDATES.filter((name) => bases.some((b, i) => width(`"${name}", ${b}`) !== baseWidths[i]));
}

function measureFps() {
  return new Promise((resolve) => {
    if (document.hidden || !window.requestAnimationFrame) return resolve(null);
    const times = [];
    const step = (t) => {
      times.push(t);
      if (times.length < 40) return requestAnimationFrame(step);
      const gaps = times.slice(1).map((v, i) => v - times[i]).sort((a, b) => a - b);
      const median = gaps[Math.floor(gaps.length / 2)];
      resolve(median > 0 ? 1000 / median : null);
    };
    requestAnimationFrame(step);
    setTimeout(() => resolve(null), 1500);
  });
}

function adBlockerActive() {
  return new Promise((resolve) => {
    const bait = document.createElement('div');
    bait.className = 'adsbox ad-banner ad-unit pub_300x250 textads';
    bait.setAttribute('aria-hidden', 'true');
    bait.style.cssText = 'position:absolute;left:-9999px;top:-9999px;width:300px;height:250px;';
    document.body.appendChild(bait);
    setTimeout(() => {
      const hidden = bait.offsetHeight === 0 || getComputedStyle(bait).display === 'none';
      bait.remove();
      resolve(hidden);
    }, 120);
  });
}

const media = (query) => window.matchMedia?.(query).matches;

/** Collects every card. Fast collectors run in parallel; nothing leaves the page. */
export async function collect() {
  const started = performance.now();
  const ua = parseUserAgent(nav.userAgent);
  const isAppleMobile = /iPhone|iPad|iPod/.test(nav.userAgent) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
  const [hints, battery, fps, devices, storage, adBlock, audio] = await Promise.all([
    isAppleMobile ? null : clientHints(),
    nav.getBattery ? withTimeout(nav.getBattery(), 1000) : null,
    measureFps(),
    nav.mediaDevices?.enumerateDevices ? withTimeout(nav.mediaDevices.enumerateDevices(), 1000, []) : [],
    nav.storage?.estimate ? withTimeout(nav.storage.estimate(), 1000) : null,
    adBlockerActive(),
    audioValue(),
  ]);
  const gl = webgl();
  const gpu = cleanGpu(gl?.renderer);
  const fonts = installedFonts();
  const canvasA = canvasImage();
  const canvasB = canvasImage();
  const canvasHash = canvasA ? (await sha256(canvasA)).slice(0, 12) : null;
  // Noise that changes on every draw, or noise that a browser or extension adds once per visit or session.
  const canvasRandom = canvasA !== canvasB || canvasNoise();
  // Firefox and Brave add noise that stays the same within a session but changes in the next one.
  const sessionNoise = !canvasRandom && (ua.browser === 'Firefox' || Boolean(nav.brave));
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const scr = window.screen;
  const ratio = window.devicePixelRatio || 1;

  const cards = [];
  const add = (card) => cards.push(card);

  // Where you are
  const city = cityFromTimeZone(tz);
  add({
    id: 'location', group: 'where', icon: '📍', title: 'Your area',
    value: city ? `Near ${city}` : 'Hidden',
    detail: `Time zone ${tz || 'unknown'} (${utcOffset()}). Read from your clock, no GPS needed.`,
    exposed: Boolean(city),
    tip: 'Every site can read your time zone. Tor Browser and Mullvad Browser report UTC instead.',
  });
  add({
    id: 'ip', group: 'where', icon: '🌍', title: 'Your IP address and city',
    value: 'Tap to reveal', detail: 'Every server you connect to sees your IP. Tap to see what it reveals.',
    exposed: null, action: 'ip',
    tip: 'A trustworthy VPN or Tor hides your real IP address and the city that comes with it.',
  });
  const names = (() => {
    try {
      const dn = new Intl.DisplayNames(['en'], { type: 'language' });
      return (nav.languages || [nav.language]).filter(Boolean).map((l) => dn.of(l));
    } catch {
      return nav.languages || [nav.language];
    }
  })();
  add({
    id: 'languages', group: 'where', icon: '🗣️', title: 'Languages you speak',
    value: [...new Set(names)].slice(0, 4).join(', ') || 'Hidden',
    detail: 'Your browser sends this list to every site so it can pick a language.',
    exposed: names.length > 0,
    tip: 'Keep only one language in your browser settings to blend in with more people.',
  });

  // Your device
  let device = 'Unknown device';
  let deviceExposed = null;
  const iphone = /iPhone/.test(nav.userAgent) ? iphoneFromScreen(scr.width, scr.height, ratio) : null;
  if (iphone) { device = `${iphone} (probably)`; deviceExposed = true; }
  else if (/iPhone/.test(nav.userAgent)) { device = 'An iPhone'; deviceExposed = true; }
  else if (isAppleMobile) { device = 'An iPad'; deviceExposed = true; }
  else if (hints?.model) { device = androidName(hints.model); deviceExposed = true; }
  else if (ua.mobile) device = `An ${ua.os} phone (exact model hidden)`;
  else device = `A ${ua.os === 'macOS' ? 'Mac' : ua.os === 'Windows' ? 'Windows PC' : `${ua.os} computer`}`;
  add({
    id: 'device', group: 'device', icon: '📱', title: 'Your device', value: device,
    detail: hints?.model ? `Your browser shares the exact model code "${hints.model}" with every site that asks.`
      : iphone ? 'Worked out from your exact screen size and pixel density.' : 'From your browser\'s user agent.',
    exposed: deviceExposed,
    tip: 'Chrome on Android sends your phone model to any site that asks. Firefox does not.',
  });

  let system = `${ua.os}${ua.osVersion ? ` ${ua.osVersion}` : ''}`;
  if (ua.os === 'Windows' && hints?.platformVersion) system = windowsName(hints.platformVersion);
  // Chrome on Android always says "Android 10" in the user agent; the real version comes from client hints.
  if (ua.os === 'Android' && hints?.platformVersion) system = `Android ${hints.platformVersion.split('.')[0]}`;
  const brand = hints?.fullVersionList?.find((b) => !/Not.?A.?Brand|Chromium/i.test(b.brand));
  const browserName = brand ? `${brand.brand.replace('Google ', '')} ${brand.version.split('.')[0]}` : `${ua.browser} ${ua.version}`.trim();
  add({
    id: 'system', group: 'device', icon: '💻', title: 'System and browser',
    value: `${system} · ${browserName}`,
    detail: hints?.architecture ? `${hints.architecture} processor, ${hints.bitness || '?'}-bit.` : 'From your user agent.',
    exposed: null,
    tip: 'This is needed for sites to work, but it narrows down who you are.',
  });

  const hz = refreshRate(fps);
  const extras = [hz ? `${hz} Hz` : null, media('(dynamic-range: high)') ? 'HDR' : null, media('(color-gamut: p3)') ? 'wide color' : null].filter(Boolean);
  add({
    id: 'screen', group: 'device', icon: '🖥️', title: 'Your screen',
    value: `${scr.width} × ${scr.height} · ${+ratio.toFixed(2)}x${extras.length ? ` · ${extras.join(' · ')}` : ''}`,
    detail: `Window ${window.innerWidth} × ${window.innerHeight}, ${scr.colorDepth}-bit color.`,
    exposed: null,
    tip: 'Screen size is one of the strongest fingerprint signals. A maximized window helps a little.',
  });

  add({
    id: 'gpu', group: 'device', icon: '🎮', title: 'Your graphics chip',
    value: gpu || 'Hidden',
    detail: gpu ? `Read through WebGL${gl?.vendor ? ` (vendor: ${cleanGpu(gl.vendor) || gl.vendor})` : ''}.`
      : gl ? 'Your browser hides the real name of your GPU.' : 'WebGL is off or blocked here, so sites cannot read your GPU.',
    exposed: Boolean(gpu && !/^(Apple GPU|Software renderer)/.test(gpu)),
    tip: 'Firefox with resistFingerprinting and Tor Browser hide the GPU name.',
  });

  const cores = nav.hardwareConcurrency;
  const memory = nav.deviceMemory;
  add({
    id: 'hardware', group: 'device', icon: '🧠', title: 'Processor and memory',
    value: [cores ? `${cores} CPU cores` : null, memory ? `${memory >= 8 ? 'at least 8' : memory} GB RAM` : null].filter(Boolean).join(' · ') || 'Hidden',
    detail: memory ? 'Chrome rounds memory to protect you a little, but it still tells.' : 'Your browser hides the amount of memory.',
    exposed: Boolean(cores),
    tip: 'Tor Browser always reports the same number of cores for everyone.',
  });

  // A full battery that is charging with no time left is what desktops (and privacy tools) report: nothing to learn.
  const plugged = battery && battery.level === 1 && battery.charging && battery.chargingTime === 0;
  if (battery) {
    const left = battery.charging ? battery.chargingTime : battery.dischargingTime;
    const time = formatDuration(left);
    add({
      id: 'battery', group: 'device', icon: '🔋', title: 'Your battery',
      value: `${Math.round(battery.level * 100)}% · ${battery.charging ? 'charging' : 'not charging'}`,
      detail: plugged ? 'This is what a plugged-in computer reports, so it tells sites very little.'
        : time && Number.isFinite(left) ? `${battery.charging ? 'Full' : 'Empty'} in about ${time}.` : 'Sites can watch it change live.',
      exposed: !plugged,
      tip: 'Firefox and Safari removed the battery API. Chrome still shares it.',
    });
  } else {
    add({
      id: 'battery', group: 'device', icon: '🔋', title: 'Your battery', value: 'Hidden ✓',
      detail: 'Your browser does not share battery level.', exposed: false, tip: 'Nice, nothing to do here.',
    });
  }

  const conn = nav.connection;
  if (conn?.effectiveType) {
    add({
      id: 'network', group: 'device', icon: '📶', title: 'Your connection',
      value: [conn.type && conn.type !== 'unknown' ? conn.type : null, conn.effectiveType.toUpperCase(), conn.downlink ? `~${conn.downlink} Mbps` : null, conn.rtt ? `${conn.rtt} ms` : null].filter(Boolean).join(' · '),
      detail: conn.saveData ? 'Data saver is on.' : 'Speed and delay are rounded, but still differ between people.',
      exposed: true,
      tip: 'Firefox and Safari do not share connection details.',
    });
  }

  const kinds = { videoinput: 0, audioinput: 0, audiooutput: 0 };
  for (const d of devices || []) if (d.kind in kinds) kinds[d.kind]++;
  const counted = Object.values(kinds).some((n) => n > 0);
  add({
    id: 'media', group: 'device', icon: '🎥', title: 'Cameras and microphones',
    value: counted ? `${kinds.videoinput} camera${kinds.videoinput === 1 ? '' : 's'} · ${kinds.audioinput} mic${kinds.audioinput === 1 ? '' : 's'} · ${kinds.audiooutput} speaker${kinds.audiooutput === 1 ? '' : 's'}` : 'Hidden ✓',
    detail: counted ? 'Counted without asking you. The names stay hidden until you allow access.' : 'Your browser hides your devices until you give permission.',
    exposed: counted,
    tip: 'Only allow camera and microphone on sites you trust.',
  });

  if (storage?.quota) {
    add({
      id: 'storage', group: 'device', icon: '💾', title: 'Storage this site may use',
      value: formatBytes(storage.quota),
      detail: 'Browsers set this from your disk size, so it hints at how big your disk is.',
      exposed: null,
      tip: 'Private windows usually give a much smaller number.',
    });
  }

  // Your settings
  const prefs = [
    media('(prefers-color-scheme: dark)') ? 'Dark mode' : 'Light mode',
    media('(prefers-reduced-motion: reduce)') ? 'reduced motion' : null,
    media('(prefers-contrast: more)') ? 'high contrast' : null,
    media('(forced-colors: active)') ? 'forced colors' : null,
    media('(pointer: coarse)') ? 'touch screen' : 'mouse',
  ].filter(Boolean);
  add({
    id: 'prefs', group: 'settings', icon: '🎨', title: 'Your settings', value: prefs.join(' · '),
    detail: `${nav.maxTouchPoints || 0} touch points. Accessibility settings are visible to every site.`,
    exposed: null, tip: 'These help sites look right. They also make you a bit more unique.',
  });

  const gpc = nav.globalPrivacyControl === true;
  const dnt = nav.doNotTrack === '1' || window.doNotTrack === '1';
  add({
    id: 'privacySignals', group: 'settings', icon: '🛡️', title: 'Privacy signals',
    value: [gpc ? 'Global Privacy Control ON' : 'Global Privacy Control off', adBlock ? 'ad blocker ON' : 'no ad blocker'].join(' · '),
    detail: dnt ? 'Do Not Track is on (most sites ignore it).' : 'Do Not Track is off.',
    exposed: !gpc && !adBlock,
    tip: 'Install uBlock Origin and turn on Global Privacy Control where your browser offers it.',
  });

  const hints2 = fontHints(fonts);
  add({
    id: 'fonts', group: 'settings', icon: '🔤', title: 'Your installed fonts',
    value: `${fonts.length} found`,
    detail: hints2.length ? `They suggest you use ${hints2.join(', ')}.` : 'Fonts tell sites which apps you have installed.',
    exposed: fonts.length > 12,
    tip: 'Firefox and Safari only show system fonts to sites, which protects you.',
    list: fonts,
  });

  // Fingerprint
  const parts = [
    tz, (nav.languages || []).join(','), `${scr.width}x${scr.height}@${ratio}`, scr.colorDepth, cores, memory,
    nav.maxTouchPoints, gl?.renderer, gl?.vendor, gl?.maxTexture, fonts.join(','), canvasHash, audio, ua.os, ua.browser,
  ];
  const id = formatId(await sha256(parts.map((p) => String(p ?? '')).join('|')));
  add({
    id: 'fingerprint', group: 'fingerprint', icon: '🧬', title: 'Your fingerprint ID', value: id,
    detail: `Built from ${parts.filter((p) => p !== undefined && p !== null && p !== '').length} signals above. No cookies, no login, and clearing your history does not change it.`,
    exposed: canvasRandom || sessionNoise ? null : true,
    tip: sessionNoise
      ? 'Your browser changes part of this ID in every new session. Close it, open this page again and compare.'
      : 'Open this page in a private window. If you see the same ID, sites can follow you there too.',
    big: true,
  });
  add({
    id: 'canvas', group: 'fingerprint', icon: '🖌️', title: 'Hidden drawing test',
    value: canvasRandom ? 'Randomized ✓' : `Canvas ${canvasHash || 'blocked'} · Audio ${audio ? audio.slice(0, 8) : 'blocked'}`,
    detail: canvasRandom ? 'Your browser adds noise so this test is useless for tracking.'
      : sessionNoise ? 'Your browser adds a little noise to this drawing, so it should look different in your next session.'
        : 'The page drew an image and played a silent sound. Tiny differences in your hardware make the result unique.',
    exposed: canvasRandom || sessionNoise ? false : Boolean(canvasHash),
    tip: 'Brave and Safari private windows add noise to these tests.',
  });

  const shield = shieldOn();
  if (shield) markShielded(cards, shield);

  const exposed = cards.filter((c) => c.exposed === true).map((c) => c.id);
  return {
    cards,
    shield,
    elapsed: performance.now() - started,
    score: exposureScore(exposed),
    found: cards.filter((c) => c.exposed !== false).length,
  };
}

/** Unmasked Shield tells this page (and no other site) that it is on, and which details it changes. */
function shieldOn() {
  const s = window.unmaskedShield;
  if (!s || typeof s !== 'object' || !Array.isArray(s.protects)) return null;
  return { version: String(s.version || ''), utc: Boolean(s.utc), protects: s.protects.map(String) };
}

// What the Shield does to each card: the kinds it needs, the new value (null keeps the old one) and why.
const SHIELDED = {
  location: [['timezone'], 'Hidden ✓', () => 'Unmasked Shield shows every site UTC instead of your time zone.'],
  languages: [['languages'], null, () => 'Unmasked Shield only shares your main language, so you blend in with everyone who speaks it.'],
  device: [['hints'], null, () => 'Unmasked Shield hides your exact model and version numbers from every site.'],
  screen: [['screen'], 'Hidden ✓', (v) => `Sites see a common screen size (${v.split(' · ')[0]}) instead of yours.`],
  gpu: [['gpu'], 'Hidden ✓', () => 'Unmasked Shield hides the real name of your graphics chip.'],
  hardware: [['hardware'], 'Hidden ✓', (v) => `Sites see made up numbers (${v}) that change on every visit. Your real ones stay private.`],
  battery: [['battery'], 'Hidden ✓', () => 'Sites see a full battery that is plugged in, like on every desktop.'],
  network: [['network'], 'Hidden ✓', (v) => `Sites see rounded, common values (${v}).`],
  media: [['media'], 'Hidden ✓', () => 'Sites see one camera and one microphone, like on most computers.'],
  storage: [['storage'], 'Hidden ✓', (v) => `Sites see a rounded number (${v}) that says little about your disk.`],
  canvas: [['canvas', 'audio'], 'Randomized ✓', () => 'Unmasked Shield adds a tiny change that is new on every visit, so this test cannot follow you.'],
  fingerprint: [['canvas', 'audio'], null, () => 'Unmasked Shield changes it on every visit. Reload the page and watch it change.'],
};

function markShielded(cards, shield) {
  for (const card of cards) {
    const rule = SHIELDED[card.id];
    if (!rule || !rule[0].every((kind) => shield.protects.includes(kind))) continue;
    const [, value, why] = rule;
    card.detail = why(card.value);
    if (value) card.value = value;
    card.exposed = false;
    card.shielded = true;
  }
  const area = cards.find((c) => c.id === 'location');
  if (area && !area.shielded && area.exposed) area.tip = 'Turn on "Hide my time zone" in the Unmasked Shield popup, and sites see UTC instead.';
}

/** The only network request on the page, and only after a tap. */
export async function lookupIp(signal) {
  const res = await fetch('https://get.geojs.io/v1/ip/geo.json', {
    cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal,
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const d = await res.json();
  return {
    ip: d.ip,
    place: [d.city, d.region !== d.city ? d.region : null, d.country].filter(Boolean).join(', '),
    isp: d.organization_name || d.organization || null,
    asn: Number(d.asn) || null,
    timeZone: typeof d.timezone === 'string' ? d.timezone : null,
    country: d.country_code || null,
  };
}
