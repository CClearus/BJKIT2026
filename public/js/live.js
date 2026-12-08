/* Live updates from the server (live.js on the server, GET /api/live).
   Live.on('board', fn) runs fn as soon as something of that topic is saved:
     state    any team's progress, hints (Verity), money, parts, inventory, specials
     code     shared co-op code
     board    team positions on the board, map edits
     timer    camp timer
     problems a mission added, changed or hidden
   The message carries no data: fn reloads what it shows through the page's normal routes.
   A page inside a frame (a mission over the map) uses its parent's connection, so a tab holds one.
   While the tab is hidden nothing runs; each waiting topic runs once when it comes back.
   After a dropped connection every handler runs once (something may have changed meanwhile).
   Live.connected is true only while messages really arrive ('hello' on connect, a 'ping' every 20 s):
   behind a proxy that holds messages back it stays false, and pages fall back to their quick timers.
   The pages' own timers stay as a slow backup. */
(function () {
  if (window.Live) return;
  // Live.every(fast, slow, fn): fn every `fast` ms while messages don't get through, every `slow` ms while they do
  // (the backup); never while the tab is hidden.
  function every(fast, slow, fn, isOn) {
    let last = Date.now();
    return setInterval(() => {
      if (document.hidden || Date.now() - last < (isOn() ? slow : fast) - 50) return;
      last = Date.now();
      try { fn(); } catch (e) { console.warn('[live]', e); }
    }, Math.min(fast, slow));
  }
  try {
    if (window.top !== window && window.top.Live) {
      const top = window.top.Live;
      const mine = [];
      window.Live = {
        on(topic, fn) { const off = top.on(topic, fn); mine.push(off); return off; },
        get connected() { return top.connected; },
        every: (fast, slow, fn) => every(fast, slow, fn, () => top.connected),
      };
      addEventListener('pagehide', () => mine.forEach((off) => off()));   // the frame closed: stop calling into it
      return;
    }
  } catch {}

  const handlers = {};          // topic -> Set of functions
  const waiting = new Set();    // topics that arrived while the tab was hidden
  let es = null, wasOpen = false, dropped = false, planned = false, lastSeen = 0;
  const seen = () => { lastSeen = Date.now(); };

  function run(topic) {
    if (document.hidden) { waiting.add(topic); return; }
    for (const fn of [...(handlers[topic] || [])]) { try { fn(topic); } catch (e) { console.warn('[live]', topic, e); } }
  }
  function listen(topic) { if (es) es.addEventListener(topic, () => { seen(); run(topic); }); }

  function connect() {
    if (typeof EventSource === 'undefined') return;
    es = new EventSource('/api/live');
    Object.keys(handlers).forEach(listen);
    es.addEventListener('bye', () => { planned = true; });   // the server's routine 100 s close
    es.addEventListener('ping', seen);
    es.addEventListener('hello', () => {
      seen();
      Live.connected = true;
      if (wasOpen && dropped) Object.keys(handlers).forEach(run);   // catch up on whatever was missed
      wasOpen = true; dropped = false;
    });
    es.onerror = () => { Live.connected = false; if (!planned) dropped = true; planned = false; };   // the browser reconnects by itself
  }

  window.Live = {
    connected: false,
    every: (fast, slow, fn) => every(fast, slow, fn, () => window.Live.connected),
    on(topic, fn) {
      if (!handlers[topic]) { handlers[topic] = new Set(); listen(topic); }
      handlers[topic].add(fn);
      return () => handlers[topic].delete(fn);
    },
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    const list = [...waiting]; waiting.clear(); list.forEach(run);
  });
  // pings stopped (a proxy holds them, or the line is dead): count as offline so pages poll again
  setInterval(() => { if (Live.connected && Date.now() - lastSeen > 45000) { Live.connected = false; dropped = true; } }, 5000);
  connect();
})();
