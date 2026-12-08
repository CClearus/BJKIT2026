'use strict';
// Event roll: a reel of portrait event cards spins and stops on one (same pick + seed in every window, like dice.js).
//   EventRoll.show({ events, pick, seed, label, mode: 'board' | 'admin', onChoose(i, event), onClose() })
//   events = the list from GET /api/admin/events (the sender passes it, so every window builds the same reel)
//   board = the reel with the names, no story or choices; after the stop only the chosen card stays, in the middle, until close()
//   admin = names on the cards; after the stop the card moves left and the story + choices (with each result's chance)
//           appear on the right. onChoose returns a promise of the server's { result, applied } (or { error }), shown in place.
(function () {
  const BLANK = { name: '', pic: '' };   // filler card when there are only a few events, so the reel still looks like a reel
  const SPIN_MS = 5600, STRIP = 46, TARGET = 38, START = 3;
  const CSS = `
  .ev{position:fixed;inset:0;z-index:60;display:grid;place-items:center;background:rgba(9,9,11,.78);backdrop-filter:blur(6px);
    font-family:var(--font-ui);color:#ececec;opacity:0;transition:opacity .35s;overflow:hidden}
  .ev.on{opacity:1}
  .ev-head{position:absolute;top:9vh;left:0;right:0;text-align:center;letter-spacing:.32em;font:700 .8rem var(--font-ui);color:#c4b5fd;text-transform:uppercase}
  .ev-head b{display:block;margin-top:8px;letter-spacing:.04em;text-transform:none;font-size:1.5rem;color:#ececec}
  .ev-reel{position:absolute;left:0;right:0;top:50%;height:0}
  .ev-card{position:absolute;top:0;left:0;width:var(--cw);aspect-ratio:3/4;margin:calc(var(--cw)*-2/3) 0 0 calc(var(--cw)/-2);
    display:flex;flex-direction:column;border-radius:12px;background:#1b1b1e;border:1px solid #3a3a42;overflow:hidden;will-change:transform,opacity;
    box-shadow:0 14px 40px rgba(0,0,0,.45)}
  .ev-pic{flex:1;position:relative;background:#141417 center/cover no-repeat}
  .ev-pic.blank{background-image:repeating-linear-gradient(135deg,rgba(196,181,253,.06) 0 2px,transparent 2px 12px)}
  .ev-pic.blank::after{content:"?";position:absolute;inset:0;display:grid;place-items:center;font:700 calc(var(--cw)*.42) var(--font-ui);color:rgba(196,181,253,.16)}
  .ev-name{padding:9px 10px 10px;font-weight:700;font-size:calc(var(--cw)*.085);text-align:center;border-top:1px solid #2e2e33;background:#19191c;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .ev-mark{position:absolute;left:50%;width:0;height:0;border:9px solid transparent;transform:translateX(-50%);transition:filter .08s}
  .ev-mark.t{top:calc(50% - var(--cw)*2/3*1.22 - 26px);border-top-color:#c4b5fd}
  .ev-mark.b{top:calc(50% + var(--cw)*2/3*1.22 + 8px);border-bottom-color:#c4b5fd}
  .ev-mark.tick{filter:brightness(1.8) drop-shadow(0 0 6px #c4b5fd)}
  .ev-card.won{border-color:#c4b5fd;box-shadow:0 0 0 2px rgba(196,181,253,.55),0 0 60px rgba(196,181,253,.35),0 18px 50px rgba(0,0,0,.5)}
  .ev-card.won::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;
    background:linear-gradient(115deg,transparent 35%,rgba(255,255,255,.22) 50%,transparent 65%) -150% 0/250% 100% no-repeat;animation:ev-shine 1.1s .1s ease-out both}
  @keyframes ev-shine{to{background-position:150% 0}}
  /* admin: card left, story + choices right */
  .ev-result{position:absolute;inset:0;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.25fr);align-items:center;gap:clamp(24px,5vw,72px);
    padding:0 clamp(24px,7vw,110px);pointer-events:none}
  .ev-slot{justify-self:end;width:calc(var(--cw)*1.3);aspect-ratio:3/4;position:relative}
  .ev-slot .ev-card{position:absolute;inset:0;width:100%;margin:0}
  .ev-slot .ev-name{font-size:calc(var(--cw)*.11)}
  .ev-text{max-width:560px;pointer-events:auto;opacity:0;transform:translateX(16px);transition:opacity .4s .25s,transform .4s .25s}
  .ev.done .ev-text{opacity:1;transform:none}
  .ev-text small{display:block;letter-spacing:.3em;text-transform:uppercase;font-size:.75rem;color:#c4b5fd}
  .ev-text h2{margin:6px 0 14px;font-size:2rem;line-height:1.15}
  .ev-text p{margin:0 0 26px;font-size:1.15rem;line-height:1.6;color:#d6d6dc;padding-left:14px;border-left:2px solid #3a3a42}
  .ev-choices{display:flex;flex-direction:column;gap:10px}
  .ev-choices button{display:flex;align-items:center;gap:14px;width:100%;padding:13px 18px;text-align:left;font:600 1.05rem var(--font-ui);color:#ececec;
    background:linear-gradient(90deg,rgba(27,27,30,.95),rgba(27,27,30,.6));border:1px solid #2e2e33;border-radius:4px;cursor:var(--cur-pointer);
    opacity:0;transform:translateX(18px);transition:border-color .15s,background .15s}
  .ev.done .ev-choices button{animation:ev-in .35s ease-out both}
  @keyframes ev-in{to{opacity:1;transform:none}}
  .ev-choices button::before{content:"";flex:none;width:9px;height:9px;transform:rotate(45deg);border:1.5px solid #c4b5fd}
  .ev-choices button:hover,.ev-choices button:focus-visible{border-color:#c4b5fd;background:linear-gradient(90deg,rgba(196,181,253,.16),rgba(27,27,30,.6));outline:none}
  .ev-choices button:hover::before{background:#c4b5fd}
  .ev-choices kbd{margin-left:auto;font:600 .75rem var(--font-mono);color:#a0a0a8}
  .ev-label{flex:1}
  .ev-odds{display:flex;gap:6px}
  .ev-odds i{font:600 .78rem var(--font-mono);font-style:normal;padding:2px 7px;border-radius:999px;background:rgba(196,181,253,.12);color:#c4b5fd}
  .ev-choices kbd{margin-left:0}
  .ev-choices button:disabled{cursor:default}
  .ev-choices button.picked{border-color:#c4b5fd;background:linear-gradient(90deg,rgba(196,181,253,.2),rgba(27,27,30,.6))}
  .ev-choices button.picked::before{background:#c4b5fd}
  .ev-out{margin-top:18px;padding:16px 18px;border:1px solid #3a3a42;border-radius:6px;background:rgba(20,20,23,.9);animation:ev-in .35s ease-out both;opacity:0;transform:translateY(8px)}
  .ev-out small{display:block;letter-spacing:.25em;text-transform:uppercase;font-size:.72rem;color:#c4b5fd}
  .ev-out p{margin:6px 0 10px;border:0;padding:0;font-size:1.2rem;color:#ececec}
  .ev-fx{font-size:.9rem;color:#a0a0a8}
  .ev-done{margin-top:14px}
  .ev-close{position:absolute;top:14px;right:16px;pointer-events:auto}
  .ev-note{margin-top:18px;font-size:.85rem;color:#a0a0a8}
  @media (prefers-reduced-motion:reduce){.ev,.ev-text,.ev-choices button{transition:none;animation:none!important;opacity:1;transform:none}}
  `;

  // same random numbers in every window for one seed
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  function card(ev) {
    const c = el('div', 'ev-card'), pic = el('div', 'ev-pic' + (ev.pic ? '' : ' blank'));
    if (ev.pic) pic.style.backgroundImage = `url("${ev.pic}")`;
    c.append(pic, el('div', 'ev-name', ev.name || '?'));
    return c;
  }

  let open = null;   // { root, stop() }
  function close() { if (!open) return; const o = open; open = null; o.stop(); if (o.onClose) o.onClose(); o.root.classList.remove('on'); setTimeout(() => o.root.remove(), 350); }

  function show({ events = [], pick = 0, seed = 1, label = '', mode = 'board', onChoose, onClose } = {}) {
    if (open) { open.onClose = null; close(); }
    if (!document.getElementById('ev-css')) { const s = el('style'); s.id = 'ev-css'; s.textContent = CSS; document.head.append(s); }
    const ev = events[pick], r = rng(seed);
    if (!ev) return;
    const pool = events.length < 4 ? [...events, BLANK, BLANK] : events;
    const root = el('div', 'ev ' + mode); root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Event');
    root.style.setProperty('--cw', 'clamp(130px, min(15vw, 24vh), 230px)');
    const head = el('div', 'ev-head', 'Event'); if (label) head.append(el('b', '', label));
    const reel = el('div', 'ev-reel'), mt = el('div', 'ev-mark t'), mb = el('div', 'ev-mark b');
    const strip = Array.from({ length: STRIP }, (_, i) => (i === TARGET ? ev : pool[Math.floor(r() * pool.length)]));
    const cards = strip.map((e) => { const c = card(e); reel.append(c); return c; });
    root.append(head, reel, mt, mb);
    document.body.append(root);
    requestAnimationFrame(() => root.classList.add('on'));

    const cw = cards[0].offsetWidth, pitch = cw * 1.08;
    const jitter = (r() - 0.5) * 0.7 * pitch;          // where inside the card the reel slows down
    const from = START * pitch, to = TARGET * pitch;
    let raf = 0, lastIdx = -1, stopped = false;
    function place(pos) {
      const mid = innerWidth / 2;
      cards.forEach((c, k) => {
        const dx = k * pitch - pos, far = Math.min(1, Math.abs(dx) / (pitch * 2.4));
        if (Math.abs(dx) > innerWidth) { c.style.opacity = 0; return; }
        // the middle card is the big one (user's sketch); neighbours shrink and fade
        c.style.transform = `translateX(${mid + dx * (1 + 0.12 * (1 - far))}px) scale(${1.22 - 0.42 * far})`;
        c.style.opacity = 1 - 0.65 * far;
        c.style.zIndex = 100 - Math.round(far * 50);
      });
      const idx = Math.round(pos / pitch);
      if (idx !== lastIdx) { lastIdx = idx; mt.classList.add('tick'); mb.classList.add('tick'); setTimeout(() => { mt.classList.remove('tick'); mb.classList.remove('tick'); }, 70); }
    }
    const ease = (t) => 1 - Math.pow(1 - t, 4);
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t0 = performance.now();
    function frame(now) {
      const t = reduce ? 1 : Math.min(1, (now - t0) / SPIN_MS);
      if (t < 1) { place(from + (to + jitter - from) * ease(t)); raf = requestAnimationFrame(frame); return; }
      // a short settle from the jitter onto the exact middle
      const s0 = now;
      (function settle(n) {
        const u = reduce ? 1 : Math.min(1, (n - s0) / 380);
        place(to + jitter * (1 - (1 - Math.pow(1 - u, 3))));
        if (u < 1) { raf = requestAnimationFrame(settle); return; }
        landed();
      })(now);
    }
    raf = requestAnimationFrame(frame);
    addEventListener('resize', onResize);
    function onResize() { if (stopped) place(to); }

    function landed() {
      stopped = true;
      const won = cards[TARGET];
      won.classList.add('won');
      if (mode !== 'admin') {   // the board keeps only the chosen card, in the middle, nothing else
        setTimeout(() => { cards.forEach((c) => { if (c !== won) c.animate([{ opacity: c.style.opacity }, { opacity: 0 }], { duration: 500, fill: 'forwards' }); }); mt.remove(); mb.remove(); }, reduce ? 0 : 700);
        return;
      }
      setTimeout(() => {
        if (open?.root !== root) return;
        const before = won.getBoundingClientRect();
        cards.forEach((c) => { if (c !== won) c.animate([{ opacity: c.style.opacity }, { opacity: 0 }], { duration: 300, fill: 'forwards' }); });
        mt.remove(); mb.remove();
        const res = el('div', 'ev-result'), slot = el('div', 'ev-slot'), text = el('div', 'ev-text');
        text.append(el('small', '', 'Event' + (label ? ' · ' + label : '')), el('h2', '', ev.name), el('p', '', ev.story));
        const list = el('div', 'ev-choices'), note = el('div', 'ev-note', 'อ่านให้น้อง ๆ ฟัง แล้วกดข้อที่น้องเลือก · Esc = ปิด');
        ev.choices.forEach((ch, i) => {
          const b = el('button'); b.type = 'button';
          // admin only: the chance of each result (the results themselves show after the choice)
          const odds = el('span', 'ev-odds'); if (ch.outcomes.length > 1) ch.outcomes.forEach((o) => odds.append(el('i', '', `${o.chance}%`)));
          b.append(el('span', 'ev-label', ch.label), odds, el('kbd', '', String(i + 1)));
          b.style.animationDelay = `${0.45 + i * 0.09}s`;
          b.onclick = () => choose(i, b);
          list.append(b);
        });
        text.append(list, note);
        async function choose(i, b) {
          if (list.dataset.busy) return;
          list.dataset.busy = 1;
          list.querySelectorAll('button').forEach((x) => { x.disabled = true; x.classList.toggle('picked', x === b); });
          note.textContent = 'กำลังสุ่มผล…';
          const r = onChoose ? await Promise.resolve(onChoose(i, ev)).catch(() => ({ error: 'Could not reach the server.' })) : null;
          if (open?.root !== root) return;
          if (!r || r.error) { note.textContent = (r && r.error) || ''; delete list.dataset.busy; list.querySelectorAll('button').forEach((x) => { x.disabled = false; x.classList.remove('picked'); }); return; }
          list.querySelectorAll('button:not(.picked)').forEach((x) => x.remove());
          const out = el('div', 'ev-out');
          out.append(el('small', '', `Result${r.chance != null && ev.choices[i].outcomes.length > 1 ? ` · ${r.chance}%` : ''}${r.dry ? ' · test, nothing given' : ''}`), el('p', '', r.result || '—'));
          for (const a of r.applied || []) out.append(el('div', 'ev-fx', `${a.what} → ${a.target === 'self' ? 'this team' : a.target === 'all' ? 'every team' : 'every other team'} (${a.teams})${a.blocked && a.blocked.length ? ` · blocked by a shield: ${a.blocked.join(', ')}` : ''}`));
          const done = el('button', 'ev-done', 'Done'); done.type = 'button'; done.onclick = close;
          out.append(done);
          note.replaceWith(out);
          done.focus({ preventScroll: true });
        }
        const x = el('button', 'ev-close', 'Close'); x.type = 'button'; x.onclick = close;
        res.append(slot, text); root.append(res, x);
        head.style.opacity = 0;
        slot.append(won);
        won.style.transform = ''; won.style.opacity = 1;   // the reel's inline place, gone in the slot (an !important rule would also block the FLIP)
        const after = won.getBoundingClientRect();
        // FLIP: from where it stopped in the middle to its place on the left
        won.animate([{ transform: `translate(${before.left - after.left}px, ${before.top - after.top}px) scale(${before.width / after.width})`, transformOrigin: 'top left' },
          { transform: 'none', transformOrigin: 'top left' }], { duration: reduce ? 0 : 650, easing: 'cubic-bezier(.2,.8,.2,1)' });
        root.classList.add('done');
        setTimeout(() => list.querySelector('button')?.focus({ preventScroll: true }), 500);
      }, reduce ? 0 : 900);
    }
    function onKey(e) {
      if (e.key === 'Escape' && mode === 'admin') { e.preventDefault(); close(); return; }
      const b = root.querySelectorAll('.ev-choices button:not(:disabled)')[Number(e.key) - 1];
      if (b) { e.preventDefault(); b.click(); }
    }
    addEventListener('keydown', onKey);
    open = { root, onClose, stop() { cancelAnimationFrame(raf); removeEventListener('resize', onResize); removeEventListener('keydown', onKey); } };
  }

  // index of an event by weight (0 = never); -1 when every weight is 0
  function pick(events) {
    const total = events.reduce((a, e) => a + Math.max(0, e.weight || 0), 0);
    let r = Math.random() * total;
    for (let i = 0; i < events.length; i++) { r -= Math.max(0, events[i].weight || 0); if (r < 0) return i; }
    return -1;
  }
  window.EventRoll = { show, close, pick, get open() { return !!open; } };
})();
