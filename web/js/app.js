import { collect, lookupIp } from './signals.js';
import { exposureScore, scoreLabel } from './data.js';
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

function badgeFor(exposed) {
  if (exposed === true) return el('span', 'badge exposed', 'Exposed');
  if (exposed === false) return el('span', 'badge hidden', 'Hidden');
  return el('span', 'badge info', 'Visible');
}

function renderCard(card, index) {
  const article = el('article', `card${card.big ? ' big' : ''}`);
  article.dataset.id = card.id;
  article.dataset.state = card.exposed === true ? 'exposed' : card.exposed === false ? 'hidden' : 'info';
  article.style.setProperty('--delay', `${Math.min(index * 60, 900)}ms`);
  const head = el('header');
  head.append(el('span', 'icon', card.icon), el('h3', null, card.title), badgeFor(card.exposed));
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
      card.querySelector('.value').textContent = info.place || info.ip;
      card.querySelector('.detail').textContent = `IP ${info.ip}${info.isp ? ` · Internet provider: ${info.isp}` : ''}. Every site you visit sees this.`;
      card.dataset.state = 'exposed';
      card.querySelector('.badge').replaceWith(badgeFor(true));
      ipBtn.remove();
      card.querySelector('.note')?.remove();
      animateScore(exposureScore([...exposedIds, 'ip']));
      feed.log('🌍', `Your IP points to ${info.place || 'your area'}.`);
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
