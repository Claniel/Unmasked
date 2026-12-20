import { collect, lookupIp } from './signals.js';
import { cityFromTimeZone, exposureScore, scoreLabel, vpnCheck } from './data.js';
import { startLiveFeed } from './live.js';

const GROUPS = {
  where: 'Where you are',
  device: 'Your device',
  settings: 'Your settings and apps',
  fingerprint: 'Your fingerprint',
};
const $ = (sel) => document.querySelector(sel);
const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

function badgeFor(exposed, shielded) {
  if (shielded) return el('span', 'badge hidden shielded', '🛡️ Shielded');
  if (exposed === true) return el('span', 'badge exposed', 'Exposed');
  if (exposed === false) return el('span', 'badge hidden', 'Hidden');
  return el('span', 'badge info', 'Visible');
}

function link(text, href) {
  const a = el('a', null, text);
  a.href = href;
  a.rel = 'noopener';
  return a;
}

// A short warning or advice line inside a card.
function advice(className, ...parts) {
  const p = el('p', className);
  p.append(...parts);
  return p;
}

const MULLVAD = 'https://mullvad.net/en/vpn';

function renderCard(card, index) {
  const article = el('article', `card${card.big ? ' big' : ''}${card.shielded ? ' shielded' : ''}`);
  article.dataset.id = card.id;
  article.dataset.state = card.exposed === true ? 'exposed' : card.exposed === false ? 'hidden' : 'info';
  article.style.setProperty('--delay', `${Math.min(index * 60, 900)}ms`);
  const head = el('header');
  head.append(el('span', 'icon', card.icon), el('h3', null, card.title), badgeFor(card.exposed, card.shielded));
  const value = el('p', 'value', card.value);
  const detail = el('p', 'detail', card.detail);
  article.append(head, value, detail);
  if (card.list?.length) {
    const more = el('details', 'list');
    more.append(el('summary', null, 'Show the list'), el('p', null, card.list.join(', ')));
    article.append(more);
  }
  if (card.action === 'ip') {
    const button = el('button', 'btn primary', 'Reveal my IP and city');
    button.type = 'button';
    button.id = 'ipBtn';
    const note = el('p', 'note', 'This sends one request to get.geojs.io, the same thing any site can do. Nothing else ever leaves your device.');
    article.append(button, note);
  }
  article.append(el('p', 'tip', `🛡️ ${card.tip}`));
  return article;
}

function animateScore(target) {
  const ring = $('#score');
  const number = $('#scoreValue');
  const label = $('#scoreLabel');
  ring.dataset.value = String(target);
  const finish = (n) => {
    ring.style.setProperty('--score', n);
    number.textContent = String(n);
    label.textContent = `${scoreLabel(n)} exposure`;
    ring.dataset.level = scoreLabel(n).toLowerCase();
  };
  if (reduceMotion) return finish(target);
  const from = Number(number.textContent) || 0;
  const t0 = performance.now();
  const step = (t) => {
    const p = Math.min(1, (t - t0) / 900);
    const eased = 1 - (1 - p) ** 3;
    finish(Math.round(from + (target - from) * eased));
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function toast(message) {
  const box = $('#toast');
  box.textContent = message;
  box.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { box.hidden = true; }, 2600);
}

async function share() {
  const data = {
    title: 'Unmasked',
    text: 'This site showed me what every website knows about me. Try it:',
    url: location.origin + location.pathname,
  };
  try {
    if (navigator.share) return await navigator.share(data);
    await navigator.clipboard.writeText(`${data.text} ${data.url}`);
    toast('Link copied. Send it to a friend.');
  } catch {
    /* the user closed the share sheet */
  }
}

async function main() {
  const feed = startLiveFeed({
    list: $('#feed'),
    counters: { time: $('#statTime'), pointer: $('#statPointer'), scroll: $('#statScroll'), tabs: $('#statTabs') },
  });
  const result = await collect();
  const exposedIds = result.cards.filter((c) => c.exposed === true).map((c) => c.id);

  const sections = $('#results');
  let index = 0;
  for (const [group, title] of Object.entries(GROUPS)) {
    const cards = result.cards.filter((c) => c.group === group);
    if (!cards.length) continue;
    const section = el('section', 'group');
    section.setAttribute('aria-labelledby', `group-${group}`);
    const heading = el('h2', null, title);
    heading.id = `group-${group}`;
    const grid = el('div', 'grid');
    for (const card of cards) grid.append(renderCard(card, index++));
    section.append(heading, grid);
    sections.append(section);
  }

  const chips = $('#highlights');
  for (const id of ['location', 'device', 'battery', 'gpu', 'hardware']) {
    const card = result.cards.find((c) => c.id === id && c.exposed === true);
    if (card) chips.append(el('li', null, `${card.icon} ${card.value.replace(/\s*\([^)]*\)$/, '')}`));
  }
  chips.hidden = chips.children.length === 0;

  if (result.shield) {
    const count = result.cards.filter((c) => c.shielded).length;
    $('#shieldCount').textContent = `It hides or blurs ${count} of these details, and your fingerprint changes on every visit.`;
    $('#shieldOn').hidden = false;
    $('#shieldState').textContent = '✓ On in this browser';
    $('#shieldNote').textContent = 'It is protecting you right now. Reload this page and watch your fingerprint ID change.';
  }

  $('#found').textContent = String(result.found);
  $('#elapsed').textContent = result.elapsed < 1000 ? `${Math.max(1, Math.round(result.elapsed))} ms` : `${(result.elapsed / 1000).toFixed(1)} s`;
  animateScore(result.score);
  document.body.dataset.state = 'ready';
  feed.log('🔎', `The page collected ${result.found} details about you in ${$('#elapsed').textContent}.`);

  const ipBtn = $('#ipBtn');
  ipBtn?.addEventListener('click', async () => {
    const card = ipBtn.closest('.card');
    ipBtn.disabled = true;
    ipBtn.textContent = 'Looking up…';
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 8000);
    try {
      const info = await lookupIp(abort.signal);
      const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const vpn = vpnCheck({ org: info.isp, asn: info.asn, ipTimeZone: info.timeZone, ipCountry: info.country, timeZone: zone });
      const place = info.place || 'an unknown place';
      const tip = card.querySelector('.tip');
      ipBtn.remove();
      card.querySelector('.note')?.remove();
      card.querySelector('.badge').replaceWith(badgeFor(!vpn.vpn));
      if (vpn.vpn) {
        card.dataset.state = 'hidden';
        card.querySelector('.value').textContent = 'Hidden by a VPN ✓';
        const why = vpn.server
          ? `${info.isp || 'This network'} rents out servers, and home internet never comes from there, so you are on a VPN or proxy.`
          : 'This address is in a different time zone than your clock, so you are almost surely on a VPN or proxy.';
        card.querySelector('.detail').textContent = `Sites see ${info.ip} in ${place}, not your real address. ${why}`;
        tip.before(advice('warn', '⚠️ Not every VPN is safe: many free ones log or sell what you do. We recommend ',
          link('Mullvad VPN', MULLVAD), '. It needs no email and keeps no logs.'));
        const city = cityFromTimeZone(zone);
        if (vpn.otherZone && city) {
          tip.before(advice('warn', `🕒 Your clock still says you are near ${city}, and every site can read it. `,
            result.shield ? 'Turn on "Hide my time zone" in the Unmasked Shield popup.' : 'Unmasked Shield can hide it with one switch.'));
        }
        tip.textContent = '🛡️ Turn on your VPN\'s kill switch, so sites never see your real address if the VPN drops for a moment.';
        feed.log('🛡️', `You are on a VPN. Sites see ${place} instead of your real city.`);
      } else {
        card.dataset.state = 'exposed';
        card.querySelector('.value').textContent = info.place || info.ip;
        card.querySelector('.detail').textContent = `IP ${info.ip}${info.isp ? ` · Internet provider: ${info.isp}` : ''}. Every site you visit sees this. Not where you are? Then a VPN or proxy is already hiding you.`;
        tip.before(advice('advice', '🔒 Hide it with a trustworthy VPN. We recommend ', link('Mullvad VPN', MULLVAD),
          ': no email, no logs. Stay away from free VPNs, many of them sell your data.'));
        tip.textContent = '🛡️ Tor Browser hides your IP too, and it is free.';
        animateScore(exposureScore([...exposedIds, 'ip']));
        feed.log('🌍', `Your IP points to ${info.place || 'your area'}.`);
      }
    } catch {
      ipBtn.disabled = false;
      ipBtn.textContent = 'Try again';
      card.querySelector('.detail').textContent = 'The lookup did not answer. An ad blocker or a strict network may be blocking it, which is good news.';
    } finally {
      clearTimeout(timer);
    }
  });
  for (const button of document.querySelectorAll('[data-share]')) button.addEventListener('click', share);
}

main().catch((error) => {
  document.body.dataset.state = 'error';
  $('#found').textContent = '?';
  console.error(error);
});
