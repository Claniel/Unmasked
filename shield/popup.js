// The toolbar popup: protect or pause this site, see what the page tried to read, change settings.
import { KINDS } from './lib.js';

const api = globalThis.browser ?? globalThis.chrome;
const $ = (id) => document.getElementById(id);

const WHAT = {
  canvas: ['🖌️', 'Hidden drawing test', 'randomized'],
  webgl: ['🧊', '3D drawing test', 'randomized'],
  audio: ['🔊', 'Silent sound test', 'randomized'],
  gpu: ['🎮', 'Graphics chip name', 'hidden'],
  hardware: ['🧠', 'CPU cores and memory', 'common values'],
  screen: ['🖥️', 'Screen size', 'common size'],
  languages: ['🗣️', 'Your languages', 'main one only'],
  battery: ['🔋', 'Battery', 'hidden'],
  network: ['📶', 'Connection details', 'rounded'],
  media: ['🎥', 'Cameras and microphones', 'not counted'],
  storage: ['💾', 'Disk size', 'rounded'],
  hints: ['📱', 'Phone model and versions', 'hidden'],
  timezone: ['📍', 'Time zone', 'UTC'],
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
  const protectedHere = state.enabled && site && !state.paused.includes(site);
  document.body.dataset.state = 'ready';
  document.body.dataset.protected = String(Boolean(protectedHere));
  $('statusTitle').textContent = !site ? 'Works on websites' : protectedHere ? '🛡️ Protected' : state.enabled ? '⏸️ Paused here' : '⏸️ Shield is off';
  $('statusSite').textContent = site || 'Open a website to see it work';
  $('siteSwitch').checked = Boolean(protectedHere);
  $('siteSwitch').disabled = !site || !state.enabled;
  $('enabled').checked = state.enabled;
  $('utc').checked = state.utc;

  const list = $('seen');
  list.replaceChildren();
  for (const kind of KINDS.filter((k) => state.kinds.includes(k))) {
    const [icon, label, action] = WHAT[kind];
    const li = document.createElement('li');
    const b = document.createElement('b');
    b.textContent = `${icon} ${label}`;
    const em = document.createElement('em');
    em.textContent = protectedHere ? `${action} ✓` : 'real value';
    li.append(b, em);
    list.append(li);
  }
  $('empty').hidden = state.kinds.length > 0;
  $('empty').textContent = protectedHere || !site ? 'Nothing yet. This page has not tried to fingerprint you.'
    : 'The shield is paused on this site, so nothing is changed here.';
}

async function main() {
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
