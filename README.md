<div align="center">

<img src="web/social-preview.png" alt="Unmasked: what does this website know about you?" width="100%">

# Unmasked

**See what every website knows about you. In one second, without asking.**

Open the page and it shows you what any site can quietly read from your browser: the area you live in, your exact phone model, your battery, your graphics chip, your installed apps and a fingerprint ID that follows you even in private mode.<br>
**No sign-up, no cookies, no server. Nothing is uploaded.**

[![Try it now](https://img.shields.io/badge/Try_it_now-free,_no_sign--up-3dffa2?style=for-the-badge&labelColor=07090d)](https://claniel.github.io/Unmasked/)

[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![No tracking](https://img.shields.io/badge/tracking-none-22a06b)](PRIVACY.md)
[![No dependencies](https://img.shields.io/badge/dependencies-0-22a06b)](#-how-it-works)
[![Tests](https://github.com/Claniel/Unmasked/actions/workflows/test.yml/badge.svg)](https://github.com/Claniel/Unmasked/actions/workflows/test.yml)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-ff69b4)](CONTRIBUTING.md)
[![Sponsor](https://img.shields.io/badge/Sponsor-%E2%9D%A4-ea4aaa?logo=githubsponsors&logoColor=white)](https://github.com/sponsors/Claniel)

[**Try it**](https://claniel.github.io/Unmasked/) · [What it finds](#-what-it-finds) · [How to hide](#%EF%B8%8F-how-to-give-away-less) · [How it works](#-how-it-works) · [Contribute](#-help-make-it-better)

</div>

---

## 🤔 Why?

Most people think a website only knows what they type into it. In reality, every page you open can read dozens of details about you **before you click anything**, and ad and tracking companies combine them into a fingerprint that recognises you across sites, even after you clear your cookies or switch to a private window.

Unmasked does the same thing those scripts do, but shows you the result in plain words, tells you how bad it is, and explains how to give away less.

<img src="docs/images/phone.png" alt="Unmasked on a phone: near Lisbon, Samsung Galaxy S24 Ultra, battery 23 percent, Adreno 750 GPU, high exposure score 75 of 100" width="320" align="right">

## 🔎 What it finds

| | What | Example |
|---|---|---|
| 📍 | **The area you are in** | `Near Lisbon` (from your clock, no GPS) |
| 🌍 | **Your IP, city and internet provider** | Only if you tap the button |
| 🗣️ | **Languages you speak** | `European Portuguese, English` |
| 📱 | **Your exact phone model** | `Samsung Galaxy S24 Ultra`, `iPhone 16 Pro, 17 or 17 Pro` |
| 💻 | **System and browser** | `Windows 11 · Chrome 131`, `Android 15` |
| 🖥️ | **Your screen** | `2560 × 1440 · 1.5x · 144 Hz · HDR` |
| 🎮 | **Your graphics chip** | `NVIDIA GeForce RTX 3060`, `Apple M2`, `Adreno 750` |
| 🧠 | **CPU cores and memory** | `8 CPU cores · at least 8 GB RAM` |
| 🔋 | **Your battery** | `23% · not charging · empty in about 2 h 30 min` |
| 📶 | **Your connection** | `wifi · 4G · ~10 Mbps · 50 ms` |
| 🎥 | **Cameras and microphones** | Counted without asking |
| 🔤 | **Installed fonts and apps** | Microsoft Office, Adobe apps |
| 🛡️ | **Privacy settings** | Ad blocker, Global Privacy Control, Do Not Track |
| 🧬 | **A fingerprint ID** | `3F9A-C21B-77D0-12AB`, the same in a private window |

Plus a **live log** of what the page notices while you are on it: how long you stay, when you switch tabs, what you select, copy or paste, how far you scroll.

Every card says whether the detail is **Exposed**, **Visible** or **Hidden** in your browser, adds up to an **exposure score from 0 to 100**, and comes with a one-line tip to fix it.

<br clear="right">

## 🛡️ How to give away less

1. **Use a privacy browser.** [Firefox](https://www.mozilla.org/firefox/), [Brave](https://brave.com/) or [Mullvad Browser](https://mullvad.net/browser) hide many of these details. [Tor Browser](https://www.torproject.org/) hides almost all of them.
2. **Block trackers.** Install [uBlock Origin](https://ublockorigin.com/). Most fingerprinting scripts come from ad and tracking companies.
3. **Hide your IP.** A trustworthy VPN or Tor stops sites from seeing your real city and internet provider.
4. **Say no to permissions.** Only allow location, camera, microphone and notifications on sites you really trust.
5. **Check again.** Open Unmasked in your new setup or in a private window and compare your score and fingerprint ID.

## 🔒 Is it private?

Yes, and you can check it yourself:

- **No server.** It is a static page on GitHub Pages. There is no backend, no database and no analytics.
- **Nothing is stored.** No cookies, no localStorage, no IndexedDB. Close the tab and everything is gone.
- **One optional request.** The IP lookup asks [GeoJS](https://www.geojs.io/) only after you tap **Reveal my IP and city**. That is the only time the page talks to anyone, and the [Content Security Policy](web/index.html) blocks every other address.
- **Open source.** Under 1,000 lines of plain JavaScript with zero dependencies. Read it in [`web/js`](web/js).

Details in [PRIVACY.md](PRIVACY.md).

## ⚙️ How it works

Everything uses standard browser features that any website can call without asking:

| Detail | Where it comes from |
|---|---|
| Area | `Intl.DateTimeFormat().resolvedOptions().timeZone` |
| Phone model | User-Agent Client Hints (`getHighEntropyValues(['model'])`) on Android, screen size and pixel density on iPhone |
| Windows 11 vs 10 | Client Hints `platformVersion` |
| Graphics chip | WebGL `WEBGL_debug_renderer_info` |
| Battery | `navigator.getBattery()` (Chrome, Edge, Opera, Samsung Internet) |
| Connection | `navigator.connection` |
| Refresh rate | Timing `requestAnimationFrame` |
| Fonts | Measuring text with `canvas.measureText` against fallback fonts |
| Fingerprint | SHA-256 of the signals above plus a hidden canvas drawing and an `OfflineAudioContext` sound |

Unmasked also notices when your browser **fights back**: it draws the hidden canvas twice and checks for random noise (Brave, Safari private mode), and it knows that Firefox changes that noise in every session, so it does not wrongly mark you as exposed.

```
web/
├── index.html      the page, with a strict Content Security Policy
├── css/style.css   the look
└── js/
    ├── data.js     pure helpers: GPU names, phone tables, user agent parsing, score
    ├── signals.js  everything the browser reveals, one card per detail
    ├── live.js     the live log of what you do on the page
    └── app.js      puts it all on screen
```

## 🧪 Tests

Unit tests run in Node. Browser tests open the real page in **Chromium, Firefox and WebKit (Safari)** and check that:

- the page loads with no errors and makes **no network request** until you tap the IP button
- the fingerprint ID stays the same after a reload and in a **brand-new private context**
- Firefox's session noise is explained instead of marked as exposed
- the IP lookup works, fails gracefully, and updates the score
- the live log sees copying and tab switching
- a Samsung phone is named from client hints and an iPhone from its screen size
- sharing falls back to copying the link

```bash
npm test                                   # unit tests
pip install playwright && python -m playwright install chromium
node scripts/serve.mjs &                    # http://localhost:8080
python3 tests/e2e/test_site.py              # BROWSER=firefox or webkit for the others
```

## 🙌 Help make it better

New phone models, GPUs and browsers come out all the time. The easiest way to help is to add them to the tables in [`web/js/data.js`](web/js/data.js) with a test. See [CONTRIBUTING.md](CONTRIBUTING.md).

If Unmasked surprised you, **share it with someone who should see it** and leave a ⭐ so more people find it. To keep it free and growing, you can support it on [GitHub Sponsors](https://github.com/sponsors/Claniel).

## 🔗 More free privacy tools

- [**PostSafe**](https://github.com/Claniel/PostSafe): see what your photo gives away before you post it
- [**StealthPixAI**](https://github.com/Claniel/StealthPixAI): hide a secret message inside an image

## 📄 License

[MIT](LICENSE). Unmasked is for education and self-checking. It only reads what your own browser already gives to every website.
