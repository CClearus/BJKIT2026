/* A Special mission was cleared: notification (+ vine boom) and the countdown above its node on the board.
   SpecialWatch.start({ headers, sound, timers(json) }) polls /api/specials. Clears already there on load are not replayed. */
window.SpecialWatch = (() => {
  function start({ headers = {}, sound = true, timers } = {}) {
    let seen = null, box = null;
    const boom = sound ? new Audio('sounds/vine-boom.mp3') : null;
    function el(tag, css, text) { const e = document.createElement(tag); e.style.cssText = css; if (text) e.textContent = text; return e; }
    function host() {
      if (!box) document.body.append(box = el('div', 'position:fixed;left:50%;top:16px;transform:translateX(-50%);z-index:100000;display:grid;gap:8px;justify-items:center;width:max-content;max-width:92vw'));
      box.setAttribute('role', 'status');
      return box;
    }
    // a browser blocks sound until the page has been clicked once (e.g. a freshly opened projector window)
    function play() {
      if (!boom) return;
      boom.currentTime = 0;
      boom.play().catch(() => {
        const b = el('button', 'padding:8px 16px;min-height:44px', '🔊 Click to turn sound on');
        b.onclick = () => { boom.play().catch(() => {}); b.remove(); };
        host().append(b);
      });
    }
    function notify(c) {
      const n = el('div', 'padding:14px 22px;border-radius:12px;border:3px solid;background:#1c1b1f;color:#fff;box-shadow:0 8px 30px rgba(0,0,0,.45);font:700 1.15rem var(--font-ui,system-ui);text-align:center');
      n.style.borderColor = c.color;
      n.textContent = `◆ ${c.name} cleared a Special mission! +${c.points}`;
      host().append(n);
      setTimeout(() => n.remove(), 8000);
    }
    async function poll() {
      let list;
      try { const r = await fetch('api/specials', { headers, cache: 'no-store' }); if (!r.ok) return; list = (await r.json()).specials; } catch { return; }
      const clears = list.flatMap((s) => s.clears);
      const fresh = seen ? clears.filter((c) => !seen.has(c.key)) : [];
      seen = new Set(clears.map((c) => c.key));
      if (fresh.length) { fresh.forEach(notify); play(); }
      if (timers) timers(JSON.stringify({ timers: list.filter((s) => s.node && s.seconds > 0).map((s) => ({ node: s.node, seconds: s.seconds })) }));
    }
    poll();
    if (window.Live) { Live.on('state', poll); Live.every(4000, 20000, poll); }   // a clear is saved as team state
    else setInterval(poll, 4000);
  }
  return { start };
})();
