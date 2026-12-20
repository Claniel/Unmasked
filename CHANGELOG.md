# Changelog

## 0.3.1 (2026-12-20)

- **Fix: YouTube videos stopping after about a minute** with "Something went wrong". The Shield reported a screen with no room for a taskbar, which is what headless browsers and bots report. The screen now keeps the same taskbar room as your real one.
- **YouTube starts paused**, both on youtube.com and in YouTube videos on other sites, because YouTube stops playback when it sees fingerprint protection. The popup says why, and you can turn the Shield on there anyway.
- A paused site now also gets its real request headers, and a pause covers its subdomains in the popup and the toolbar badge too.

## 0.3.0 (2026-12-20)

- **VPN check.** After you reveal your IP, Unmasked tells you when you are on a VPN or proxy: by the network the address belongs to, or by an address in another time zone than your clock. It then warns that not every VPN is safe, recommends Mullvad VPN, and points out when your clock still gives away your real area.
- **The Shield shows up on the page.** With Unmasked Shield on, every detail it hides or blurs gets a 🛡️ Shielded badge and says what sites see instead, the score drops, and a banner at the top says the Shield is on. Only the Unmasked page (and a copy on localhost) learns that the Shield is there; other sites see nothing.

## 0.2.1 (2026-12-20)

- New look for the Shield popup: a glowing card that shows when you are protected, a color for each kind of answer (randomized, hidden, blended in), a counter, a slim scrollbar with soft fades, and gentle animations when it opens. Animations turn off when your system asks for reduced motion.

## 0.2.0 (2026-12-20)

- **New: Unmasked Shield**, a browser extension for Chrome, Edge, Brave and Firefox that stops fingerprinting. It hides the graphics chip, battery, phone model and exact versions, blends in CPU cores, memory, screen size, languages, cameras and disk size, and adds tiny random changes to canvas, WebGL and audio tests that are new on every visit. Global Privacy Control and WebRTC protection are on, and an optional switch shows UTC instead of your time zone. Pause it for any site from the popup.
- Unmasked now notices protection that adds the same noise for a whole visit, and no longer counts a generic graphics chip name or a plugged in computer's battery as exposed.

## 0.1.0 (2026-12-19)

First public version.

- Shows what any website can read: area from your time zone, languages, phone model (Android client hints and iPhone screen table), Windows 11 detection, screen and refresh rate, graphics chip, CPU and memory, battery, connection, cameras and microphones, storage, accessibility settings, privacy signals and installed fonts.
- Fingerprint ID from a canvas drawing, an audio test and all signals above, with detection of browsers that randomise them.
- Optional IP, city and internet provider lookup, only after a tap.
- Exposure score from 0 to 100 with a tip on every card.
- Live log of what the page notices while you are on it.
- Strict Content Security Policy, no storage, no dependencies.
- Tests in Chromium, Firefox and WebKit.
