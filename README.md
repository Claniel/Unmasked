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

[**Try it**](https://claniel.github.io/Unmasked/) · [What it finds](#-what-it-finds) · [**Shield extension**](#%EF%B8%8F-unmasked-shield) · [How to hide](#%EF%B8%8F-how-to-give-away-less) · [How it works](#-how-it-works) · [Contribute](#-help-make-it-better)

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
| 🌍 | **Your IP, city and internet provider** | Only if you tap the button. It also tells you when you are on a VPN |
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

## 🛡️ Unmasked Shield

**A free browser extension that stops websites from fingerprinting you.** Unmasked shows what sites can read. The Shield changes what they get: it hides the details that point at you, blends the rest in with millions of other people, and gives every page slightly random answers, so trackers see **a different you on every visit**.

<p align="center">
  <img src="docs/images/shield-popup.png" alt="Unmasked Shield popup on a shop website: hidden drawing test randomized, graphics chip hidden, CPU cores common values, battery hidden and more" width="340">
</p>

| What sites try to read | What the Shield gives them |
|---|---|
| 🖌️ Hidden canvas drawing, 🧊 WebGL pixels, 🔊 silent audio test | Tiny random changes, new on every visit. Plain colors stay exact, so nothing looks different |
| 🎮 Graphics chip name | Hidden |
| 🔋 Battery | What every plugged in computer says |
| 🧠 CPU cores and memory | 4 or 8, picked again on every visit |
| 🖥️ Screen size | The most common size that fits your window |
| 🗣️ Languages | Only your main one, in pages and in request headers |
| 📱 Phone model, exact system and browser versions | Hidden, also from the headers sites can ask for |
| 📶 Connection speed | Only the rough class (4G, 3G) |
| 🎥 Cameras and microphones | One of each for everyone, until you allow access |
| 💾 Disk size | Rounded |
| 📍 Time zone | UTC, if you turn it on |
| 🛑 Global Privacy Control | Sent to every site, telling it not to sell or share your data |
| 🌍 WebRTC | Cannot leak the IP address of another network, like the one behind your VPN |

**Does it work?** [FingerprintJS](https://github.com/fingerprintjs/fingerprintjs), the most used open source fingerprinting library, gives the same visitor ID on every visit without the Shield. With the Shield it gives a new ID every time. Unmasked itself shows a new fingerprint ID on every reload.

### Install it

It is not in the extension stores yet. Until then it takes two minutes:

**Chrome, Edge, Brave, Opera**
1. Download `unmasked-shield-chrome-*.zip` from the [latest release](https://github.com/Claniel/Unmasked/releases/latest) and unzip it.
2. Open `chrome://extensions` (in Edge `edge://extensions`) and turn on **Developer mode**.
3. Click **Load unpacked** and pick the unzipped folder.

**Firefox** only keeps signed extensions, so until the Shield is on Firefox Add-ons you can try it for one session: open `about:debugging`, go to **This Firefox**, click **Load Temporary Add-on** and pick `unmasked-shield-firefox-*.zip`.

Then open [Unmasked](https://claniel.github.io/Unmasked/), reload it and watch your fingerprint ID change.

### Good to know

- **YouTube starts paused.** YouTube stops videos after about a minute with *Something went wrong* when it sees fingerprint protection, and Firefox's own protection runs into the same wall. So the Shield starts paused on YouTube and in YouTube videos on other sites. You can still turn it on from the popup.
- **Something looks wrong on a site?** Turn the Shield off for that site with the switch in its popup. Some banks remember your device by its fingerprint and may ask you to confirm it is you more often.
- **It collects nothing.** No server, no analytics, no remote code. It has no network requests of its own. The list of what a page tried to read stays in your browser's memory, only to show it in the popup. See [PRIVACY.md](PRIVACY.md).
- **Why the permissions:** *Read and change data on websites* is needed to give pages the changed answers. *Change privacy settings* is only for the WebRTC protection. Header rules add Global Privacy Control, the short language list, and remove the exact version and model headers.
- **On the Unmasked page** the Shield says it is on, so the page marks what it hides with a 🛡️ *Shielded* badge. Only this page (and a copy on `localhost`) gets that; every other site sees nothing.
- **What it cannot do:** it cannot hide your IP address (use a VPN or Tor for that). Sites can still measure installed fonts through the page layout. Scripts in web workers still see your real CPU core count. A site can notice that some protection is on, but not who you are. For the strongest protection use [Tor Browser](https://www.torproject.org/) or [Mullvad Browser](https://mullvad.net/browser).

## 🛡️ How to give away less

1. **Use a privacy browser.** [Firefox](https://www.mozilla.org/firefox/), [Brave](https://brave.com/) or [Mullvad Browser](https://mullvad.net/browser) hide many of these details. [Tor Browser](https://www.torproject.org/) hides almost all of them.
2. **Block trackers.** Install [uBlock Origin](https://ublockorigin.com/). Most fingerprinting scripts come from ad and tracking companies.
3. **Blur your fingerprint.** Add [Unmasked Shield](#%EF%B8%8F-unmasked-shield), so the scripts that get through see a new you on every visit.
4. **Hide your IP.** A trustworthy VPN such as [Mullvad VPN](https://mullvad.net/en/vpn), or Tor, stops sites from seeing your real city and internet provider. Stay away from free VPNs: many of them log or sell what you do.
5. **Say no to permissions.** Only allow location, camera, microphone and notifications on sites you really trust.
6. **Check again.** Open Unmasked in your new setup or in a private window and compare your score and fingerprint ID.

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
| VPN | After the IP tap: the network your address belongs to (clouds, hosting and the companies VPNs rent from, checked against Mullvad's public server list), or an address in a different time zone than your clock |

Unmasked also notices when your browser **fights back**: it draws the hidden canvas twice and checks for random noise (Brave, Safari private mode), and it knows that Firefox changes that noise in every session, so it does not wrongly mark you as exposed.

```
web/
├── index.html      the page, with a strict Content Security Policy
├── css/style.css   the look
└── js/
    ├── data.js     pure helpers: GPU names, phone tables, user agent parsing, VPN check, score
    ├── signals.js  everything the browser reveals, one card per detail
    ├── live.js     the live log of what you do on the page
    └── app.js      puts it all on screen

shield/             the browser extension
├── inject.js       runs in every page before its own scripts and changes the answers
├── lib.js          the noise and rounding helpers, shared with the tests
├── background.js   settings, header rules, WebRTC protection and the badge
├── relay.js        tells the badge what the page tried to read
└── popup.*         the toolbar popup
```

The Shield replaces the browser functions that fingerprinting scripts call. The replacements keep the real name, length and `[native code]` text, fail the same way on bad input, and also cover a fresh frame the moment a page reaches into it. The noise only touches pixels that differ from their neighbours, like the soft edges of text, and only by 1, so plain fills, color pickers and paint buckets keep working.

## 🧪 Tests

Unit tests run in Node. Browser tests open the real page in **Chromium, Firefox and WebKit (Safari)** and check that:

- the page loads with no errors and makes **no network request** until you tap the IP button
- the fingerprint ID stays the same after a reload and in a **brand-new private context**
- Firefox's session noise is explained instead of marked as exposed
- the IP lookup works, fails gracefully, and updates the score
- a VPN is recognised, and the page points out a clock that still gives away your real area
- the cards the Shield hides are marked, and only when the Shield is really there
- the live log sees copying and tab switching
- a Samsung phone is named from client hints and an iPhone from its screen size
- sharing falls back to copying the link

The Shield is tested the same way: its page script in **Chromium, Firefox and WebKit** against the same browser without it (every answer changed, plain areas exact, functions that look native, a fresh frame covered, UTC mode with dates still right), then the real extension in **Chromium and Firefox**: badge, popup, pausing a site, header rules, the Unmasked page itself, and that no other site learns the Shield is on.

```bash
npm test                                   # unit tests
pip install playwright && python -m playwright install chromium
node scripts/serve.mjs &                    # http://localhost:8080
python3 tests/e2e/test_site.py              # BROWSER=firefox or webkit for the others

node scripts/build-shield.mjs               # builds dist/shield-chrome and dist/shield-firefox
npm i --no-save playwright && npx playwright install chromium firefox webkit
node tests/shield/page.mjs                  # page script in all three engines
node tests/shield/extension.mjs             # the extension in Chromium
pip install selenium && python3 tests/shield/firefox.py   # the extension in Firefox
```

## 🙌 Help make it better

New phone models, GPUs and browsers come out all the time. The easiest way to help is to add them to the tables in [`web/js/data.js`](web/js/data.js) with a test. See [CONTRIBUTING.md](CONTRIBUTING.md).

If Unmasked surprised you, **share it with someone who should see it** and leave a ⭐ so more people find it. To keep it free and growing, you can support it on [GitHub Sponsors](https://github.com/sponsors/Claniel).

## 🔗 More free privacy tools

- [**PostSafe**](https://github.com/Claniel/PostSafe): see what your photo gives away before you post it
- [**StealthPixAI**](https://github.com/Claniel/StealthPixAI): hide a secret message inside an image

## 📄 License

[MIT](LICENSE). Unmasked is for education and self-checking. It only reads what your own browser already gives to every website.
