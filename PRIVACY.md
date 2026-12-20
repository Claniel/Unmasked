# Privacy

Unmasked is a page that shows you what websites can learn about you. It would be strange if it collected anything itself, so it does not.

## What Unmasked collects

**Nothing.** There is no server, no account, no analytics, no cookies, no localStorage and no IndexedDB. Everything the page shows is worked out by your own browser, stays in that tab, and disappears when you close it.

## The one optional request

When you tap **Reveal my IP and city**, your browser asks [GeoJS](https://www.geojs.io/) (`get.geojs.io`) which IP address, city and internet provider it sees. That request:

- only happens after you tap the button
- goes straight from your browser to GeoJS, with no cookies and no referrer
- is covered by [GeoJS's own privacy policy](https://www.geojs.io/)

No other address is allowed: the page's Content Security Policy blocks every other connection.

## Hosting

The page is hosted on GitHub Pages. Like any web host, GitHub may keep technical logs such as your IP address when you load the page. See the [GitHub Privacy Statement](https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement).

## Sharing

The share button uses your device's own share menu, or copies the link. Unmasked never sees what you share or with whom.

## Unmasked Shield (the browser extension)

The Shield collects nothing either. It has no server, no analytics and no remote code, and it makes no network requests of its own.

- **Settings** (on or off, the sites you paused, the time zone switch) are kept in your browser's extension storage, on your device.
- **What a page tried to read** (for example "canvas" or "battery") is kept in your browser's memory for that tab only, to show it in the popup. It is never sent anywhere and is gone when you close the tab or the browser.
- **What it changes:** the answers web pages get from your browser, and three request headers: it adds `Sec-GPC: 1`, shortens `Accept-Language` to your main language, and removes the exact model and version client hints.
- **WebRTC:** it sets your browser's WebRTC policy so video calls only use the network you browse through. Turning the Shield off puts the setting back.
- **The Unmasked page:** only on `claniel.github.io/Unmasked/` (and a copy you run on `localhost`) the Shield tells the page that it is on, its version, and which details it changes, so the page can mark them as hidden. Every other site gets nothing, so the Shield cannot be used to pick out the people who use it.

## Changes

Any change to this policy will be made in this file, so its history is public.
