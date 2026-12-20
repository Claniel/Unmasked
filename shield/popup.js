// The toolbar popup: protect or pause this site, see what the page tried to read, change settings.
import { KINDS, PAUSED_BY_DEFAULT, pausedBy } from './lib.js';

const api = globalThis.browser ?? globalThis.chrome;
const $ = (id) => document.getElementById(id);

// icon, what the page tried to read, what it got, and the color of that answer
const WHAT = {
  canvas: ['🖌️', 'Hidden drawing test', 'randomized', 'randomized'],
  webgl: ['🧊', '3D drawing test', 'randomized', 'randomized'],
  audio: ['🔊', 'Silent sound test', 'randomized', 'randomized'],
  gpu: ['🎮', 'Graphics chip name', 'hidden', 'hidden'],
  hardware: ['🧠', 'CPU cores and memory', 'common values', 'blend'],
  screen: ['🖥️', 'Screen size', 'common size', 'blend'],
  languages: ['🗣️', 'Your languages', 'main one only', 'blend'],
  battery: ['🔋', 'Battery', 'hidden', 'hidden'],
  network: ['📶', 'Connection details', 'rounded', 'blend'],
  media: ['🎥', 'Cameras and microphones', 'not counted', 'blend'],
  storage: ['💾', 'Disk size', 'rounded', 'blend'],
  hints: ['📱', 'Phone model and versions', 'hidden', 'hidden'],
  timezone: ['📍', 'Time zone', 'UTC', 'blend'],
};

function siteOf(url) {
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === 'http:' || protocol === 'https:' ? hostname.replace(/^www\./, '') : null;
  } catch {
    return null;
  }
}

async function currentTab() {
  const id = Number(new URLSearchParams(location.search).get('tab'));
  if (id) return api.tabs.get(id);
  const [tab] = await api.tabs.query({ active: true, currentWindow: true });
  return tab;
}

function render(state, site) {
  const pause = pausedBy(site, state.paused);
  const protectedHere = state.enabled && site && !pause;
  const why = state.enabled && pause && PAUSED_BY_DEFAULT[pause];
  $('hint').hidden = !why;
  $('hint').textContent = why ? `Paused by default. ${why} You can still turn it on here.` : '';
  document.body.dataset.state = 'ready';
  document.body.dataset.protected = String(Boolean(protectedHere));
  $('statusTitle').textContent = !site ? 'Works on websites' : protectedHere ? 'Protected' : state.enabled ? 'Paused here' : 'Shield is off';
  $('statusSite').textContent = site || 'Open a website to see it work';
  $('siteSwitch').checked = Boolean(protectedHere);
  $('siteSwitch').disabled = !site || !state.enabled;
  $('enabled').checked = state.enabled;
  $('utc').checked = state.utc;

  const list = $('seen');
  list.replaceChildren();
  const kinds = KINDS.filter((k) => state.kinds.includes(k));
  kinds.forEach((kind, i) => {
    const [icon, label, action, tone] = WHAT[kind];
    const li = document.createElement('li');
    li.style.setProperty('--i', i);
    const ico = document.createElement('span');
    ico.className = 'ico';
    ico.textContent = icon;
    const name = document.createElement('span');
    name.className = 'label';
    name.textContent = label;
    const result = document.createElement('span');
    result.className = 'result';
    result.dataset.kind = tone;
    result.textContent = protectedHere ? `${action} ✓` : 'real value';
    li.append(ico, name, result);
    list.append(li);
  });
  $('count').hidden = kinds.length === 0;
  $('count').textContent = kinds.length;
  $('empty').hidden = kinds.length > 0;
  $('emptyText').textContent = protectedHere || !site ? 'Nothing yet. This page has not tried to fingerprint you.'
    : 'The shield is paused on this site, so nothing is changed here.';
  updateFade();
}

// Soft fades at the top and bottom of the list while there is more to scroll to.
function updateFade() {
  const list = $('seen');
  $('listWrap').classList.toggle('less', list.scrollTop > 4);
  $('listWrap').classList.toggle('more', list.scrollHeight - list.scrollTop - list.clientHeight > 4);
}

async function main() {
  $('version').textContent = `v${api.runtime.getManifest().version}`;
  $('seen').addEventListener('scroll', updateFade, { passive: true });
  const tab = await currentTab();
  const site = siteOf(tab?.url);
  let state = await api.runtime.sendMessage({ type: 'state', tabId: tab?.id });
  render(state, site);

  const change = async (message) => {
    state = { ...state, ...(await api.runtime.sendMessage({ type: 'set', ...message })), kinds: [] };
    render(state, site);
    if (tab?.id !== undefined && site) await api.tabs.reload(tab.id);
  };
  $('siteSwitch').addEventListener('change', (e) => change({ site, paused: !e.target.checked }));
  $('enabled').addEventListener('change', (e) => change({ enabled: e.target.checked }));
  $('utc').addEventListener('change', (e) => change({ utc: e.target.checked }));
}

main();
