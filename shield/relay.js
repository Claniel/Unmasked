// Unmasked Shield: passes the list of things this page tried to read to the toolbar button. Nothing else.
(() => {
  const api = globalThis.browser ?? globalThis.chrome;
  const KNOWN = new Set(['canvas', 'webgl', 'audio', 'gpu', 'hardware', 'screen', 'languages',
    'battery', 'network', 'media', 'storage', 'hints', 'timezone']);
  const send = (message) => {
    try { api.runtime.sendMessage(message).catch(() => {}); } catch { /* the extension was reloaded */ }
  };
  if (window === window.top) send({ type: 'page' });
  document.addEventListener('unmasked-shield', (event) => {
    if (typeof event.detail !== 'string' || event.detail.length > 1000) return;
    let list;
    try { list = JSON.parse(event.detail); } catch { return; }
    if (!Array.isArray(list)) return;
    const kinds = list.filter((k) => KNOWN.has(k));
    if (kinds.length) send({ type: 'seen', kinds });
  }, true);
})();
