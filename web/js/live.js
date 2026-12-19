// "What this page noticed while you were here": things any site can watch, shown live.
// Nothing is stored or sent. The list disappears when you close the tab.

const MAX_ITEMS = 40;

export function startLiveFeed({ list, counters, now = () => performance.now() }) {
  const start = now();
  const stats = { moves: 0, taps: 0, keys: 0, tabs: 0, scroll: 0 };

  const stamp = () => {
    const s = Math.floor((now() - start) / 1000);
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  };
  const log = (icon, text) => {
    const li = document.createElement('li');
    const time = document.createElement('time');
    time.textContent = stamp();
    const body = document.createElement('span');
    body.textContent = `${icon} ${text}`;
    li.append(time, body);
    list.prepend(li);
    while (list.children.length > MAX_ITEMS) list.lastElementChild.remove();
  };
  const quote = (text) => {
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    return clean.length > 48 ? `"${clean.slice(0, 48)}…"` : `"${clean}"`;
  };

  const update = () => {
    const seconds = Math.floor((now() - start) / 1000);
    counters.time.textContent = seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
    counters.pointer.textContent = String(stats.taps + stats.moves);
    counters.scroll.textContent = `${stats.scroll}%`;
    counters.tabs.textContent = String(stats.tabs);
  };

  log('👀', 'You opened this page. It started watching right away.');

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stats.tabs++;
      update();
      log('🙈', 'You left this tab.');
    } else {
      log('👋', 'You came back to this tab.');
    }
  });
  window.addEventListener('blur', () => { if (!document.hidden) log('🪟', 'You clicked into another window.'); });
  document.addEventListener('copy', () => {
    const text = String(window.getSelection() || '');
    log('📋', text ? `You copied ${quote(text)}` : 'You copied something.');
  });
  document.addEventListener('paste', (e) => {
    const text = e.clipboardData?.getData('text');
    log('📥', text ? `You pasted ${quote(text)}` : 'You pasted something.');
  });
  document.addEventListener('selectionchange', debounce(() => {
    const text = String(window.getSelection() || '');
    if (text.trim().length > 2) log('🖍️', `You selected ${quote(text)}`);
  }, 700));
  document.addEventListener('contextmenu', () => log('🖱️', 'You opened the right-click menu.'));
  document.addEventListener('keydown', (e) => {
    stats.keys++;
    if (stats.keys === 1) log('⌨️', 'You started typing. Sites can measure how fast you type.');
    if (e.key === 'PrintScreen') log('📸', 'You pressed Print Screen.');
  });
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    stats.moves++;
    if (stats.moves === 1) log('🖱️', 'Your mouse moved. Every movement can be recorded.');
  }, { passive: true });
  document.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    stats.taps++;
    if (stats.taps === 1) log('👆', 'You touched the screen. Taps and swipes can be recorded too.');
  }, { passive: true });
  let lastLogged = 0;
  window.addEventListener('scroll', () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const pct = max > 0 ? Math.min(100, Math.round((window.scrollY / max) * 100)) : 100;
    if (pct > stats.scroll) stats.scroll = pct;
    const step = Math.floor(stats.scroll / 25) * 25;
    if (step > lastLogged) {
      lastLogged = step;
      log('📜', `You scrolled ${step}% of the page.`);
    }
  }, { passive: true });
  window.addEventListener('resize', debounce(() => log('↔️', `Your window is now ${window.innerWidth} × ${window.innerHeight}.`), 500));
  window.addEventListener('offline', () => log('📴', 'You went offline.'));
  window.addEventListener('online', () => log('📶', 'You are back online.'));
  screen.orientation?.addEventListener?.('change', () => log('🔄', `You turned your phone (${screen.orientation.type.split('-')[0]}).`));

  update();
  const timer = setInterval(update, 1000);
  return { log, stats, stop: () => clearInterval(timer) };
}

function debounce(fn, ms) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}
