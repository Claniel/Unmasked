// Unmasked Shield: the part that runs inside web pages, before the page's own scripts, in every frame.
//
// It changes what fingerprinting scripts can read, so every page load looks like a different, ordinary browser:
//   hidden      graphics chip name, battery, exact connection speed, phone model and exact versions, disk size
//   blended in  CPU cores, memory, screen size, languages, cameras and microphones
//   randomized  canvas drawings, WebGL pixels and audio: a tiny change that is new on every page load
// It never sends anything anywhere. The only thing it tells the extension is which of these the page tried
// to read, so the toolbar button can show it.
(() => {
  'use strict';

  const OPTIONS = /* @OPTIONS */ { utc: false, version: '0', home: 'claniel.github.io/Unmasked/' } /* @END */;

  /* @LIB */

  // Our own copies of everything we rely on, taken before any page script runs.
  const { apply, construct, getPrototypeOf } = Reflect;
  const { defineProperty, getOwnPropertyDescriptor: describe, create, keys } = Object;
  const stringify = JSON.stringify;
  const wmGet = WeakMap.prototype.get;
  const wmSet = WeakMap.prototype.set;
  const wsHas = WeakSet.prototype.has;
  const wsAdd = WeakSet.prototype.add;
  const RealProxy = Proxy;
  const topWindow = window;
  const topDocument = document;
  const RealCustomEvent = CustomEvent;
  const dispatch = EventTarget.prototype.dispatchEvent;
  const later = setTimeout;
  const tagOf = describe(getPrototypeOf(Uint8Array.prototype), Symbol.toStringTag).get;
  const typedLength = describe(getPrototypeOf(Uint8Array.prototype), 'length').get;
  const typedBuffer = describe(getPrototypeOf(Uint8Array.prototype), 'buffer').get;
  const typedOffset = describe(getPrototypeOf(Uint8Array.prototype), 'byteOffset').get;
  const RealUint32Array = Uint32Array;

  // A new secret on every page load: the same page drawn twice gives the same answer, the next visit does not.
  const seeds = new Uint32Array(4);
  crypto.getRandomValues(seeds);
  const [PIXEL_SEED, SOUND_SEED, PICK_SEED] = seeds;
  const pick = (list, salt) => list[mix(PICK_SEED, salt) % list.length];

  // What the page tried to read, sent to the toolbar button once per new kind.
  const seen = create(null);
  let flushing = false;
  function saw(kind) {
    if (seen[kind]) return;
    seen[kind] = true;
    if (flushing) return;
    flushing = true;
    apply(later, topWindow, [flush, 250]);
  }
  function flush() {
    flushing = false;
    try {
      apply(dispatch, topDocument, [new RealCustomEvent('unmasked-shield', { detail: stringify(keys(seen)) })]);
    } catch { /* the page is going away */ }
  }

  // Replaced functions keep the name, length and "[native code]" text of the real ones.
  const realOf = new WeakMap();
  const textOf = new WeakMap();
  function disguise(fake, real) {
    defineProperty(fake, 'name', { value: real.name });
    defineProperty(fake, 'length', { value: real.length });
    apply(wmSet, realOf, [fake, real]);
    return fake;
  }
  function method(target, name, build) {
    const d = target && describe(target, name);
    if (!d || typeof d.value !== 'function') return;
    const impl = build(d.value);
    const fake = { [name](...args) { return apply(impl, this, args); } }[name];
    defineProperty(target, name, { ...d, value: disguise(fake, d.value) });
  }
  function getter(target, name, build) {
    const d = target && describe(target, name);
    if (!d || typeof d.get !== 'function') return;
    const impl = build(d.get);
    const fake = describe({ get [name]() { return apply(impl, this, []); } }, name).get;
    defineProperty(target, name, { ...d, get: disguise(fake, d.get) });
  }
  // Each part is guarded on its own: if a browser lacks something, the rest still works and the page never breaks.
  function guard(part, win) {
    try { part(win); } catch { /* not available in this browser */ }
  }

  function functionText(win) {
    method(win.Function.prototype, 'toString', (real) => function () {
      const text = apply(wmGet, textOf, [this]);
      if (text !== undefined) return text;
      const native = apply(wmGet, realOf, [this]);
      return apply(real, native === undefined ? this : native, []);
    });
  }

  function canvas(win) {
    const C = win.HTMLCanvasElement.prototype;
    const C2D = win.CanvasRenderingContext2D.prototype;
    const getContext = C.getContext;
    const width = describe(C, 'width');
    const height = describe(C, 'height');
    const getImageData = C2D.getImageData;
    const putImageData = C2D.putImageData;
    const drawImage = C2D.drawImage;
    const createElement = win.Document.prototype.createElement;
    const imageData = describe(win.ImageData.prototype, 'data').get;
    const doc = win.document;

    const noiseImage = (img) => {
      const data = apply(imageData, img, []);
      noisePixels(data, PIXEL_SEED, 0, apply(typedLength, data, []));
    };
    // A copy of the canvas with our noise on it, or null when it cannot be read (empty or cross-origin).
    const noisyCopy = (source) => {
      const w = apply(width.get, source, []);
      const h = apply(height.get, source, []);
      if (!w || !h) return null;
      try {
        const copy = apply(createElement, doc, ['canvas']);
        apply(width.set, copy, [w]);
        apply(height.set, copy, [h]);
        const ctx = apply(getContext, copy, ['2d']);
        apply(drawImage, ctx, [source, 0, 0]);
        const img = apply(getImageData, ctx, [0, 0, w, h]);
        noiseImage(img);
        apply(putImageData, ctx, [img, 0, 0]);
        return copy;
      } catch {
        return null;
      }
    };

    method(C, 'toDataURL', (real) => function (...args) {
      saw('canvas');
      return apply(real, noisyCopy(this) || this, args);
    });
    method(C, 'toBlob', (real) => function (...args) {
      saw('canvas');
      return apply(real, noisyCopy(this) || this, args);
    });
    method(C2D, 'getImageData', (real) => function (...args) {
      const img = apply(real, this, args);
      saw('canvas');
      try { noiseImage(img); } catch { /* keep the real picture */ }
      return img;
    });

    const OC = win.OffscreenCanvas && win.OffscreenCanvas.prototype;
    const O2D = win.OffscreenCanvasRenderingContext2D && win.OffscreenCanvasRenderingContext2D.prototype;
    if (O2D) {
      method(O2D, 'getImageData', (real) => function (...args) {
        const img = apply(real, this, args);
        saw('canvas');
        try { noiseImage(img); } catch { /* keep the real picture */ }
        return img;
      });
    }
    if (OC && O2D) {
      const OffscreenCanvas = win.OffscreenCanvas;
      const oWidth = describe(OC, 'width').get;
      const oHeight = describe(OC, 'height').get;
      const oGetContext = OC.getContext;
      const oGetImageData = describe(O2D, 'getImageData').value;
      method(OC, 'convertToBlob', (real) => function (...args) {
        saw('canvas');
        let source = this;
        try {
          const w = apply(oWidth, this, []);
          const h = apply(oHeight, this, []);
          if (w && h) {
            const copy = new OffscreenCanvas(w, h);
            const ctx = apply(oGetContext, copy, ['2d']);
            apply(O2D.drawImage, ctx, [this, 0, 0]);
            const img = apply(apply(wmGet, realOf, [oGetImageData]) || oGetImageData, ctx, [0, 0, w, h]);
            noiseImage(img);
            apply(O2D.putImageData, ctx, [img, 0, 0]);
            source = copy;
          }
        } catch { /* read the real one */ }
        return apply(real, source, args);
      });
    }
  }

  function webgl(win) {
    for (const G of [win.WebGLRenderingContext, win.WebGL2RenderingContext]) {
      if (!G) continue;
      const proto = G.prototype;
      method(proto, 'getParameter', (real) => function (...args) {
        // The real name of the graphics chip becomes the same plain name every browser gives without the debug extension.
        if (args[0] === 0x9245 || args[0] === 0x9246) {
          saw('gpu');
          args = [args[0] === 0x9245 ? 0x1f00 : 0x1f01];
        }
        return apply(real, this, args);
      });
      method(proto, 'readPixels', (real) => function (...args) {
        const result = apply(real, this, args);
        saw('webgl');
        try {
          const pixels = args[6];
          if (pixels && typeof pixels === 'object' && apply(tagOf, pixels, []) === 'Uint8Array') {
            const start = (args[7] >>> 0) || 0;
            const end = Math.min(apply(typedLength, pixels, []), start + Math.abs(args[2] * args[3] * 4));
            noisePixels(pixels, PIXEL_SEED, start, end);
          }
        } catch { /* keep the real pixels */ }
        return result;
      });
    }
    const info = win.GPUAdapterInfo && win.GPUAdapterInfo.prototype;
    for (const name of ['vendor', 'architecture', 'device', 'description']) {
      getter(info, name, (real) => function () {
        apply(real, this, []);
        saw('gpu');
        return '';
      });
    }
  }

  function audio(win) {
    const AB = win.AudioBuffer.prototype;
    const done = new WeakSet();
    method(AB, 'getChannelData', (real) => function (...args) {
      const data = apply(real, this, args);
      saw('audio');
      try {
        if (!apply(wsHas, done, [data])) {
          apply(wsAdd, done, [data]);
          const n = apply(typedLength, data, []);
          const bits = new RealUint32Array(apply(typedBuffer, data, []), apply(typedOffset, data, []), n);
          noiseSamples(data, bits, SOUND_SEED, n);
        }
      } catch { /* keep the real sound */ }
      return data;
    });
    // The noise lives in the buffer itself, so copying out of it first makes sure it is there.
    const noisyChannel = describe(AB, 'getChannelData').value;
    method(AB, 'copyFromChannel', (real) => function (...args) {
      try { apply(noisyChannel, this, [args[1] >>> 0]); } catch { /* the real call reports the error */ }
      return apply(real, this, args);
    });
    const AN = win.AnalyserNode && win.AnalyserNode.prototype;
    method(AN, 'getFloatFrequencyData', (real) => function (...args) {
      const result = apply(real, this, args);
      saw('audio');
      try {
        const data = args[0];
        const n = apply(typedLength, data, []);
        for (let i = 0; i < n; i++) data[i] += ((mix(SOUND_SEED ^ i, 7) & 255) - 127.5) * 1e-6;
      } catch { /* keep the real data */ }
      return result;
    });
  }

  function hardware(win) {
    const N = win.Navigator.prototype;
    const cores = pick([4, 8], 1);
    const memory = pick([4, 8], 2);
    getter(N, 'hardwareConcurrency', (real) => function () {
      apply(real, this, []);
      saw('hardware');
      return cores;
    });
    getter(N, 'deviceMemory', (real) => function () {
      apply(real, this, []);
      saw('hardware');
      return memory;
    });
  }

  function languages(win) {
    const N = win.Navigator.prototype;
    const freeze = win.Object.freeze;
    const RealArray = win.Array;
    let from;
    let answer;
    getter(N, 'languages', (real) => function () {
      const list = apply(real, this, []);
      saw('languages');
      if (list !== from) {
        from = list;
        const short = trimLanguages(list);
        const out = new RealArray();
        for (let i = 0; i < short.length; i++) out[i] = short[i];
        answer = freeze(out);
      }
      return answer;
    });
  }

  function privacySignal(win) {
    const N = win.Navigator.prototype;
    if (describe(N, 'globalPrivacyControl')) {
      getter(N, 'globalPrivacyControl', (real) => function () {
        apply(real, this, []);
        return true;
      });
      return;
    }
    // Chrome has no Global Privacy Control of its own, so we add it, looking like the built-in one in Firefox and Brave.
    const userAgent = describe(N, 'userAgent').get;
    const fake = describe({ get globalPrivacyControl() { return true; } }, 'globalPrivacyControl').get;
    const text = apply(describe(win.Function.prototype, 'toString').value, userAgent, []);
    apply(wmSet, textOf, [fake, text.replace('userAgent', 'globalPrivacyControl')]);
    defineProperty(N, 'globalPrivacyControl', { get: fake, set: undefined, enumerable: true, configurable: true });
  }

  function screens(win) {
    const S = win.Screen.prototype;
    const scr = win.screen;
    const read = (name) => apply(describe(S, name).get, scr, []);
    const real = create(null);
    for (const name of ['width', 'height', 'availWidth', 'availHeight', 'availLeft', 'availTop']) {
      try { real[name] = read(name); } catch { real[name] = 0; }
    }
    const touch = apply(describe(win.Navigator.prototype, 'maxTouchPoints').get, win.navigator, []) > 0;
    const phone = touch && Math.min(real.width, real.height) < 600;
    // outerWidth is the browser window even inside a frame, so every frame of a page gives the same answer.
    const size = { outerWidth: win.outerWidth, outerHeight: win.outerHeight, innerWidth: win.innerWidth, innerHeight: win.innerHeight };
    const values = screenValues(real, size, phone);
    for (const name of keys(values)) {
      getter(S, name, (real) => function () {
        apply(real, this, []);
        saw('screen');
        return values[name];
      });
    }
  }

  function battery(win) {
    const B = win.BatteryManager && win.BatteryManager.prototype;
    // What a plugged-in desktop computer reports: nothing to learn from it.
    const values = { charging: true, level: 1, chargingTime: 0, dischargingTime: Infinity };
    for (const name of keys(values)) {
      getter(B, name, (real) => function () {
        apply(real, this, []);
        saw('battery');
        return values[name];
      });
    }
  }

  function network(win) {
    const NI = win.NetworkInformation && win.NetworkInformation.prototype;
    if (!NI) return;
    const kind = describe(NI, 'effectiveType').get;
    // Only the rough speed class stays (4g, 3g...), the exact numbers come from it.
    const RTT = { 'slow-2g': 2000, '2g': 1400, '3g': 300, '4g': 50 };
    const DOWN = { 'slow-2g': 0.05, '2g': 0.25, '3g': 0.7, '4g': 10 };
    const rough = (table, self) => table[apply(kind, self, [])] ?? table['4g'];
    getter(NI, 'rtt', (real) => function () { apply(real, this, []); saw('network'); return rough(RTT, this); });
    getter(NI, 'downlink', (real) => function () { apply(real, this, []); saw('network'); return rough(DOWN, this); });
    getter(NI, 'downlinkMax', (real) => function () { apply(real, this, []); saw('network'); return Infinity; });
    getter(NI, 'type', (real) => function () { apply(real, this, []); saw('network'); return 'unknown'; });
  }

  function mediaDevices(win) {
    const MD = win.MediaDevices && win.MediaDevices.prototype;
    const MDI = win.MediaDeviceInfo && win.MediaDeviceInfo.prototype;
    if (!MD || !MDI) return;
    const IDI = (win.InputDeviceInfo && win.InputDeviceInfo.prototype) || MDI;
    const label = describe(MDI, 'label').get;
    const kind = describe(MDI, 'kind').get;
    const then = win.Promise.prototype.then;
    const RealArray = win.Array;
    const plain = win.Object;
    const stand = (type) => {
      const device = create(type === 'audiooutput' ? MDI : IDI);
      const fields = { deviceId: '', kind: type, label: '', groupId: '' };
      for (const key of keys(fields)) defineProperty(device, key, { value: fields[key], enumerable: true });
      defineProperty(device, 'toJSON', { value() { const out = new plain(); for (const key of keys(fields)) out[key] = fields[key]; return out; } });
      if (type !== 'audiooutput') defineProperty(device, 'getCapabilities', { value() { return new plain(); } });
      return device;
    };
    // Until you allow the camera or microphone, every site sees the same: one camera, one microphone, at most one speaker.
    const blend = (list) => {
      const n = list.length;
      for (let i = 0; i < n; i++) if (apply(label, list[i], [])) return list;
      const first = create(null);
      for (let i = 0; i < n; i++) {
        const type = apply(kind, list[i], []);
        if (!first[type]) first[type] = list[i];
      }
      const out = new RealArray();
      let at = 0;
      out[at++] = first.audioinput || stand('audioinput');
      out[at++] = first.videoinput || stand('videoinput');
      if (first.audiooutput) out[at++] = first.audiooutput;
      return out;
    };
    method(MD, 'enumerateDevices', (real) => function (...args) {
      saw('media');
      return apply(then, apply(real, this, args), [blend]);
    });
  }

  function storage(win) {
    const SM = win.StorageManager && win.StorageManager.prototype;
    const then = win.Promise.prototype.then;
    method(SM, 'estimate', (real) => function (...args) {
      saw('storage');
      return apply(then, apply(real, this, args), [(estimate) => {
        try { estimate.quota = quotaBucket(estimate.quota); } catch { /* keep it */ }
        return estimate;
      }]);
    });
  }

  function clientHints(win) {
    const UAD = win.NavigatorUAData && win.NavigatorUAData.prototype;
    const then = win.Promise.prototype.then;
    const plain = win.Object;
    const RealArray = win.Array;
    method(UAD, 'getHighEntropyValues', (real) => function (...args) {
      saw('hints');
      return apply(then, apply(real, this, args), [(values) => {
        try {
          if ('model' in values) values.model = '';
          if (typeof values.platformVersion === 'string') values.platformVersion = majorOnly(values.platformVersion, 3);
          if (typeof values.uaFullVersion === 'string') values.uaFullVersion = majorOnly(values.uaFullVersion, 4);
          const list = values.fullVersionList;
          if (list) {
            const out = new RealArray();
            for (let i = 0; i < list.length; i++) {
              const brand = new plain();
              brand.brand = list[i].brand;
              brand.version = majorOnly(list[i].version, 4);
              out[i] = brand;
            }
            values.fullVersionList = out;
          }
        } catch { /* keep them */ }
        return values;
      }]);
    });
  }

  // A page could make a fresh frame and use its untouched functions. We protect a frame the moment a page reaches into it.
  function frames(win) {
    const view = describe(win.Document.prototype, 'defaultView').get;
    for (const E of [win.HTMLIFrameElement, win.HTMLFrameElement, win.HTMLObjectElement]) {
      if (!E) continue;
      getter(E.prototype, 'contentWindow', (real) => function () {
        const child = apply(real, this, []);
        if (child) protect(child);
        return child;
      });
      getter(E.prototype, 'contentDocument', (real) => function () {
        const doc = apply(real, this, []);
        if (doc) {
          const child = apply(view, doc, []);
          if (child) protect(child);
        }
        return doc;
      });
    }
    const opener = describe(win, 'open') ? win : win.Window.prototype;
    method(opener, 'open', (real) => function (...args) {
      const child = apply(real, this, args);
      if (child) protect(child);
      return child;
    });
  }

  // Optional: every site sees UTC instead of your time zone. Clocks on websites then show UTC time.
  function timeZone(win) {
    const D = win.Date;
    const DP = D.prototype;
    const realParse = D.parse;
    const realUTC = D.UTC;
    const realOffset = DP.getTimezoneOffset;
    const realTime = DP.getTime;
    const utc = {};
    for (const n of ['FullYear', 'Month', 'Date', 'Day', 'Hours', 'Minutes', 'Seconds', 'Milliseconds']) utc[n] = DP[`getUTC${n}`];

    const withUTC = (options) => {
      saw('timezone');
      if (options === undefined) return { timeZone: 'UTC' };
      if (options === null || typeof options !== 'object' || options.timeZone !== undefined) return options;
      const copy = create(options);
      defineProperty(copy, 'timeZone', { value: 'UTC', enumerable: true });
      return copy;
    };

    const DTF = win.Intl.DateTimeFormat;
    const FakeDTF = new RealProxy(DTF, {
      construct: (t, args, nt) => construct(t, [args[0], withUTC(args[1])], nt),
      apply: (t, self, args) => apply(t, self, [args[0], withUTC(args[1])]),
    });
    apply(wmSet, realOf, [FakeDTF, DTF]);
    defineProperty(DTF.prototype, 'constructor', { ...describe(DTF.prototype, 'constructor'), value: FakeDTF });
    defineProperty(win.Intl, 'DateTimeFormat', { ...describe(win.Intl, 'DateTimeFormat'), value: FakeDTF });

    for (const n of ['toLocaleString', 'toLocaleDateString', 'toLocaleTimeString']) {
      method(DP, n, (real) => function (...args) { return apply(real, this, [args[0], withUTC(args[1])]); });
    }
    for (const n of keys(utc)) {
      method(DP, `get${n}`, () => function () { saw('timezone'); return apply(utc[n], this, []); });
      if (n !== 'Day') {
        const set = DP[`setUTC${n}`];
        method(DP, `set${n}`, () => function (...args) { return apply(set, this, args); });
      }
    }
    method(DP, 'getYear', () => function () { return apply(utc.FullYear, this, []) - 1900; });
    method(DP, 'getTimezoneOffset', (real) => function () {
      const offset = apply(real, this, []);
      saw('timezone');
      return offset === offset ? 0 : NaN;
    });

    let zoneName = 'Coordinated Universal Time';
    try {
      const parts = new DTF(undefined, { timeZone: 'UTC', timeZoneName: 'long' }).formatToParts(0);
      for (const p of parts) if (p.type === 'timeZoneName') zoneName = p.value;
    } catch { /* keep English */ }
    const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const pad = (n, width = 2) => { let s = `${n}`; while (s.length < width) s = `0${s}`; return s; };
    const dateText = (d) => {
      const y = apply(utc.FullYear, d, []);
      return `${DAYS[apply(utc.Day, d, [])]} ${MONTHS[apply(utc.Month, d, [])]} ${pad(apply(utc.Date, d, []))} ${y < 0 ? `-${pad(-y, 6)}` : pad(y, 4)}`;
    };
    const timeText = (d) => `${pad(apply(utc.Hours, d, []))}:${pad(apply(utc.Minutes, d, []))}:${pad(apply(utc.Seconds, d, []))} GMT+0000 (${zoneName})`;
    const valid = (d) => { const t = apply(realTime, d, []); return t === t; };
    method(DP, 'toString', () => function () { return valid(this) ? `${dateText(this)} ${timeText(this)}` : 'Invalid Date'; });
    method(DP, 'toDateString', () => function () { return valid(this) ? dateText(this) : 'Invalid Date'; });
    method(DP, 'toTimeString', () => function () { return valid(this) ? timeText(this) : 'Invalid Date'; });
    const dateToString = describe(DP, 'toString').value;

    // Text without a time zone ("2026-12-20T10:00", "Dec 20 2026 10:00") means local time, which is now UTC.
    const DATE_ONLY = /^[+-]?\d{4,6}(-\d\d(-\d\d)?)?$/;
    const HAS_ZONE = /(Z|[+-]\d\d:?\d\d|\b(GMT|UTC|UT|[ECMP][SD]T)\b[+-]?[\d:]*)(\s*\(.*\))?$/i;
    const parseAsUTC = (text) => {
      const s = `${text}`.trim();
      const t = apply(realParse, D, [s]);
      if (t !== t || DATE_ONLY.test(s) || HAS_ZONE.test(s)) return t;
      return t - apply(realOffset, construct(D, [t]), []) * 60000;
    };
    method(D, 'parse', () => function (text) { return parseAsUTC(text); });
    const FakeDate = new RealProxy(D, {
      construct: (t, args, nt) => {
        if (args.length >= 2) args = [apply(realUTC, D, args)];
        else if (args.length === 1 && typeof args[0] === 'string') args = [parseAsUTC(args[0])];
        return construct(t, args, nt);
      },
      apply: (t) => apply(dateToString, construct(t, []), []),
    });
    apply(wmSet, realOf, [FakeDate, D]);
    defineProperty(DP, 'constructor', { ...describe(DP, 'constructor'), value: FakeDate });
    defineProperty(win, 'Date', { ...describe(win, 'Date'), value: FakeDate });

    const now = win.Temporal && win.Temporal.Now;
    if (now) {
      method(now, 'timeZoneId', () => function () { saw('timezone'); return 'UTC'; });
      for (const n of ['zonedDateTimeISO', 'plainDateTimeISO', 'plainDateISO', 'plainTimeISO']) {
        method(now, n, (real) => function (...args) { return apply(real, this, args.length ? args : ['UTC']); });
      }
    }
  }

  const done = new WeakSet();
  function protect(win) {
    let fn;
    try {
      fn = win.Function; // throws for frames from other sites, which get their own copy of the shield
    } catch {
      return;
    }
    // A frame keeps its window object when it loads a new page, so we remember each page's own Function instead.
    if (!fn || apply(wsHas, done, [fn])) return;
    apply(wsAdd, done, [fn]);
    guard(functionText, win);
    for (const part of [canvas, webgl, audio, hardware, languages, privacySignal, screens, battery, network,
      mediaDevices, storage, clientHints, frames]) guard(part, win);
    if (OPTIONS.utc) guard(timeZone, win);
  }

  // A frame the parent page already reached into was protected from there, with the same secret.
  const toString = describe(Function.prototype, 'toString').value;
  if (getPrototypeOf(toString) === Function.prototype) protect(window);

  // Only the Unmasked page itself (and a copy you run on localhost) learns that the shield is on, so it can mark
  // the details it hides. No other site sees this, so it cannot be used to single out people who use the shield.
  try {
    const { hostname, pathname } = topWindow.location;
    if (topWindow.top === topWindow && (`${hostname}${pathname}`.startsWith(OPTIONS.home) || hostname === 'localhost')) {
      const protects = KINDS.filter((kind) => kind !== 'timezone' || OPTIONS.utc);
      defineProperty(topWindow, 'unmaskedShield', {
        value: Object.freeze({ version: OPTIONS.version, utc: OPTIONS.utc, protects: Object.freeze(protects) }),
      });
    }
  } catch { /* nothing to tell */ }
})();
