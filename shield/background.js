// Unmasked Shield: settings, the page script registration, privacy headers and the toolbar badge.
// No data leaves your browser: there is no server, no analytics and no remote code.
import { acceptLanguage, PAUSED_BY_DEFAULT, pausedBy } from './lib.js';

const api = globalThis.browser ?? globalThis.chrome;
const DEFAULTS = { enabled: true, utc: false, paused: [], defaults: 0 };
// Bump this when PAUSED_BY_DEFAULT gets a new site, so updated copies pause it once too.
const DEFAULTS_VERSION = 1;
const WEB = ['http://*/*', 'https://*/*'];
const ALL_TYPES = ['main_frame', 'sub_frame', 'stylesheet', 'script', 'image', 'font', 'object',
  'xmlhttprequest', 'ping', 'csp_report', 'media', 'websocket', 'other'];

async function settings() {
  return { ...DEFAULTS, ...(await api.storage.local.get(Object.keys(DEFAULTS))) };
}

/** "www.example.com" -> "example.com". Pausing a site pauses all of its subdomains too. */
export function siteOf(url) {
  try {
    const { protocol, hostname } = new URL(url);
    if (protocol !== 'http:' && protocol !== 'https:') return null;
    return hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}

const patterns = (site) => [`*://${site}/*`, `*://*.${site}/*`];

async function registerScripts(s) {
  try { await api.scripting.unregisterContentScripts(); } catch { /* nothing registered yet */ }
  if (!s.enabled) return;
  const common = { matches: WEB, allFrames: true, runAt: 'document_start', persistAcrossSessions: true };
  if (s.paused.length) common.excludeMatches = s.paused.flatMap(patterns);
  const scripts = [
    { id: 'shield', js: [s.utc ? 'inject-utc.js' : 'inject.js'], world: 'MAIN', ...common },
    { id: 'relay', js: ['relay.js'], ...common },
  ];
  try {
    // Also run in blank and generated frames that a page creates, not just in real pages.
    await api.scripting.registerContentScripts(scripts.map((x) => ({ ...x, matchOriginAsFallback: true })));
  } catch {
    await api.scripting.registerContentScripts(scripts);
  }
}

async function updateHeaders(s) {
  const removeRuleIds = [1, 2, 3];
  const addRules = [];
  if (s.enabled) {
    // A paused site gets its real headers too, both for the page and for everything it loads.
    const condition = { resourceTypes: ALL_TYPES };
    if (s.paused.length) {
      condition.excludedInitiatorDomains = s.paused;
      condition.excludedRequestDomains = s.paused;
    }
    const rule = (id, requestHeaders) => ({
      id, priority: 1, action: { type: 'modifyHeaders', requestHeaders }, condition,
    });
    // Tell every site you do not want to be tracked or sold (legally binding in some places).
    addRules.push(rule(1, [{ header: 'Sec-GPC', operation: 'set', value: '1' }]));
    // Exact phone model and versions, which sites can ask for in the background.
    addRules.push(rule(2, ['sec-ch-ua-model', 'sec-ch-ua-platform-version', 'sec-ch-ua-full-version-list', 'sec-ch-ua-full-version']
      .map((header) => ({ header, operation: 'remove' }))));
    // The same short language list that pages see.
    const languages = acceptLanguage(await api.i18n.getAcceptLanguages());
    if (languages) addRules.push(rule(3, [{ header: 'Accept-Language', operation: 'set', value: languages }]));
  }
  await api.declarativeNetRequest.updateDynamicRules({ removeRuleIds, addRules });
}

async function updateWebRTC(s) {
  // Video calls keep working, but they cannot reveal the IP of a network other than the one you browse through.
  const policy = api.privacy?.network?.webRTCIPHandlingPolicy;
  if (!policy) return;
  try {
    if (s.enabled) await policy.set({ value: 'default_public_interface_only' });
    else await policy.clear({});
  } catch { /* another extension or a policy controls it */ }
}

let applying = Promise.resolve();
export function applySettings() {
  applying = applying.then(async () => {
    const s = await settings();
    await registerScripts(s);
    await updateHeaders(s);
    await updateWebRTC(s);
  }).catch((e) => console.error('Unmasked Shield:', e));
  return applying;
}

// What each tab tried to read, kept only in memory for this browser session.
const key = (tabId) => `tab:${tabId}`;
async function seenOn(tabId) {
  return (await api.storage.session.get(key(tabId)))[key(tabId)] || [];
}
async function badge(tabId, url) {
  const s = await settings();
  const site = siteOf(url);
  const off = !s.enabled || Boolean(pausedBy(site, s.paused));
  const count = (await seenOn(tabId)).length;
  await api.action.setBadgeBackgroundColor({ tabId, color: off ? '#5b6577' : '#3dffa2' });
  if (api.action.setBadgeTextColor) await api.action.setBadgeTextColor({ tabId, color: off ? '#ffffff' : '#07090d' });
  await api.action.setBadgeText({ tabId, text: off && site ? 'off' : count ? String(count) : '' });
}

api.runtime.onMessage.addListener((message, sender, reply) => {
  const tabId = sender.tab?.id;
  if (message?.type === 'page' && tabId !== undefined) {
    api.storage.session.remove(key(tabId)).then(() => badge(tabId, sender.tab.url));
    return false;
  }
  if (message?.type === 'seen' && tabId !== undefined) {
    seenOn(tabId).then(async (list) => {
      const merged = [...new Set([...list, ...message.kinds])];
      await api.storage.session.set({ [key(tabId)]: merged });
      await badge(tabId, sender.tab.url);
    });
    return false;
  }
  if (message?.type === 'state') {
    Promise.all([settings(), seenOn(message.tabId)]).then(([s, kinds]) => reply({ ...s, kinds }));
    return true;
  }
  if (message?.type === 'set') {
    (async () => {
      const s = await settings();
      const change = {};
      if (typeof message.enabled === 'boolean') change.enabled = message.enabled;
      if (typeof message.utc === 'boolean') change.utc = message.utc;
      if (typeof message.site === 'string' && typeof message.paused === 'boolean') {
        // Turning a site back on also clears a pause on its parent ("youtube.com" for "music.youtube.com").
        const others = s.paused.filter((x) => x !== pausedBy(message.site, [x]));
        change.paused = message.paused ? [...others, message.site] : others;
      }
      await api.storage.local.set(change);
      await applySettings();
      reply({ ...(await settings()) });
    })();
    return true;
  }
  return false;
});

// A new page starts with an empty list. The browser clears the badge on every load, so it is set again at the end.
api.tabs.onUpdated.addListener((tabId, info, tab) => {
  if (info.status === 'loading') api.storage.session.remove(key(tabId));
  if (info.status === 'complete') badge(tabId, tab.url);
});
api.tabs.onRemoved.addListener((tabId) => api.storage.session.remove(key(tabId)));
// Sites known to break with the Shield start paused, once: if you turn it on for one of them, it stays on.
async function pauseDefaults() {
  const s = await settings();
  if (s.defaults >= DEFAULTS_VERSION) return;
  const paused = [...new Set([...s.paused, ...Object.keys(PAUSED_BY_DEFAULT)])];
  await api.storage.local.set({ paused, defaults: DEFAULTS_VERSION });
}
api.runtime.onInstalled.addListener(() => pauseDefaults().then(applySettings));
api.runtime.onStartup.addListener(() => applySettings());
