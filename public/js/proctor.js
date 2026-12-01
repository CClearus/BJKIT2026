// Reports what this browser does while a student is on the play page (see proctor.js on the server).
// Events: away (tab/window left, with how long), printscreen, copy attempt, right-click, print, big paste,
// dev tools. Sent in small batches; a heartbeat every 20 s tells the admin who is online.
(function () {
  const events = [];
  let awaySince = 0;
  const problem = () => (location.hash.match(/problem=([^&]+)/) || [])[1] || '';
  const add = (type, extra) => { events.push({ type, t: Date.now(), p: problem(), ...extra }); if (events.length >= 15) flush(); };

  function flush(sync, force) {
    if (!events.length && !sync && !force) return;
    const body = JSON.stringify({ problem: problem(), events: events.splice(0, 40) });
    try {
      if (sync && navigator.sendBeacon) { navigator.sendBeacon('api/proctor', new Blob([body], { type: 'application/json' })); return; }
      fetch('api/proctor', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
    } catch (_) { /* offline: drop */ }
  }

  // away = window not focused or tab hidden
  function leave() { if (!awaySince) awaySince = Date.now(); }
  function back() { if (!awaySince) return; const ms = Date.now() - awaySince; awaySince = 0; if (ms > 1500) add('away', { ms }); }
  window.addEventListener('blur', leave);
  window.addEventListener('focus', back);
  document.addEventListener('visibilitychange', () => (document.hidden ? leave() : back()));

  document.addEventListener('keyup', (e) => { if (e.key === 'PrintScreen') add('printscreen'); });
  document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') add('print'); });
  window.addEventListener('beforeprint', () => add('print'));

  const pane = () => document.getElementById('problem-pane');
  document.addEventListener('copy', (e) => {
    const p = pane(), s = getSelection();
    if (p && ((s && s.rangeCount && p.contains(s.getRangeAt(0).commonAncestorContainer)) || p.contains(e.target))) add('copy');
  }, true);
  document.addEventListener('contextmenu', (e) => { const p = pane(); if (p && p.contains(e.target)) add('menu'); }, true);

  // paste into a code editor: how many characters
  document.addEventListener('paste', (e) => {
    if (!e.target.closest || !e.target.closest('.CodeMirror')) return;
    const n = ((e.clipboardData && e.clipboardData.getData('text')) || '').length;
    if (n >= 30) add('paste', { n });
  }, true);

  // dev tools (docked): the window is much bigger than its page area. Reported once per 5 minutes.
  let lastDev = 0;
  setInterval(() => {
    const open = window.outerWidth - window.innerWidth > 200 || window.outerHeight - window.innerHeight > 260;
    if (open && Date.now() - lastDev > 5 * 60 * 1000) { lastDev = Date.now(); add('devtools'); }
  }, 3000);

  setInterval(() => flush(false, true), 20000);   // also the heartbeat when there is nothing to report
  window.addEventListener('pagehide', () => { back(); flush(true); });
  flush();
})();
