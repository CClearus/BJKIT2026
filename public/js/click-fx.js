// Click feedback: two lights leave the point you pressed, run round the control's own edge and meet on
// the far side, where the edge closes with one flash. Colour = the part you hold, else your clan.
// Empty space: a small white ripple.
// ClickFx.win(el) = the slower green one for a pass.
window.ClickFx = (() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const PRESSABLE = 'button, a[href], summary, [role="button"], input[type="checkbox"], input[type="radio"], input[type="submit"], .clan-chip';
  const QUIET = 'input, textarea, select, label, [contenteditable="true"], .CodeMirror, .splitter';   // nothing where students type or drag
  const NS = 'http://www.w3.org/2000/svg';

  const style = document.createElement('style');
  style.textContent = `
    .fx { position: fixed; z-index: 2147483000; pointer-events: none; overflow: visible; }
    .fx rect { fill: none; stroke: var(--fx); stroke-linecap: round; }
    .fx-tap { width: 28px; height: 28px; box-sizing: border-box; border: 1.5px solid #fff; border-radius: 50%; box-shadow: 0 0 2px rgba(0,0,0,.45); }   /* the shadow keeps it visible on white */
    /* every passed test lights up as it lands */
    .pmarks span.m-P, .judge-marks span.m-P { animation: markIn .22s ease-out both, fxPass .55s ease-out; }
    @keyframes fxPass { 45% { box-shadow: 0 0 12px 2px var(--c); filter: brightness(1.6); } }
    @media (prefers-reduced-motion: reduce) { .pmarks span.m-P, .judge-marks span.m-P { animation: markIn .22s ease-out both; } }`;
  (document.head || document.documentElement).appendChild(style);

  let clanColour = null, asked = false;
  function colour() {
    if (!asked && window.Clan) { asked = true; Clan.info().then((c) => { if (c) clanColour = c.color; }).catch(() => {}); }
    const part = window.Cursors && Cursors.holding();
    return part ? `var(--${part})` : clanColour || 'var(--text, #fff)';
  }

  const ease = (t) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;

  function rim(el, x, y, { tint, width, ms }) {
    const box = el.getBoundingClientRect();
    if (box.width < 4 || box.height < 4) return;
    const radius = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, box.width / 2, box.height / 2);
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'fx');
    svg.setAttribute('width', box.width);
    svg.setAttribute('height', box.height);
    svg.style.cssText = `left:${box.left}px;top:${box.top}px;--fx:${tint};filter:drop-shadow(0 0 ${width * 2}px ${tint})`;
    const lines = [0, 1, 2].map(() => {   // the two runners and the closing flash
      const r = svg.appendChild(document.createElementNS(NS, 'rect'));
      for (const [k, v] of Object.entries({ x: width / 2, y: width / 2, width: Math.max(1, box.width - width), height: Math.max(1, box.height - width), rx: radius, 'stroke-width': width, pathLength: 1000 })) r.setAttribute(k, v);
      r.style.opacity = 0;
      return r;
    });
    document.documentElement.appendChild(svg);

    // where on the edge (0..1000) is nearest to the press
    const total = lines[0].getTotalLength() / 1000;
    let start = 0, best = Infinity;
    for (let at = 0; at < 1000; at += 5) {
      const p = lines[0].getPointAtLength(at * total), d = Math.hypot(p.x - (x - box.left), p.y - (y - box.top));
      if (d < best) { best = d; start = at; }
    }

    const draw = (line, from, length) => {
      line.style.opacity = length > 0.5 ? 1 : 0;
      line.style.strokeDasharray = `${length} ${1000 - length}`;
      line.style.strokeDashoffset = -from;
    };
    const t0 = performance.now();
    (function frame(now) {
      const t = (now - t0) / ms;
      if (t >= 1) return svg.remove();
      const head = 500 * ease(t / 0.6), tail = 500 * ease((t - 0.18) / 0.6);
      draw(lines[0], start + tail, head - tail);
      draw(lines[1], start - head, head - tail);
      const flash = (t - 0.55) / 0.45;
      if (flash > 0) { lines[2].style.opacity = Math.sin(Math.PI * Math.min(1, flash)) * 0.85; }
      requestAnimationFrame(frame);
    })(t0);
  }

  function ripple(x, y) {
    const el = document.createElement('div');
    el.className = 'fx fx-tap';
    el.style.cssText = `left:${x - 14}px;top:${y - 14}px`;
    document.documentElement.appendChild(el);
    el.animate([{ transform: 'scale(.2)', opacity: .8 }, { transform: 'scale(1)', opacity: 0 }], { duration: 360, easing: 'ease-out', fill: 'forwards' }).onfinish = () => el.remove();
  }

  function press(el, x, y) {
    rim(el, x, y, { tint: colour(), width: 2, ms: 460 });
    // sinks and springs back; not on wide things (looks heavy) or the leaderboard's rotated tab
    if (el.offsetWidth < 240 && !String(el.className).startsWith('lb-')) el.animate([{ scale: '.95' }, { scale: '1.025' }, { scale: '1' }], { duration: 300, easing: 'ease-out' });
  }
  const target = (e) => {
    const hit = e.isTrusted && !still.matches && e.target instanceof Element && e.target.closest(PRESSABLE);
    return hit && !hit.matches(':disabled') ? hit : null;
  };
  // on the way down, so it answers at once (and before the control's own handler moves or removes it)
  let downAt = [0, 0];
  addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; const el = e.button === 0 && target(e); if (el) press(el, e.clientX, e.clientY); }, true);
  addEventListener('click', (e) => {
    if (!e.detail) {   // keyboard press (no pointer)
      const el = target(e);
      if (el) { const b = el.getBoundingClientRect(); press(el, b.left + b.width / 2, b.bottom); }
      return;
    }
    // empty space: on release, so dragging the board or selecting text stays quiet
    if (!e.isTrusted || still.matches || !(e.target instanceof Element) || e.target.closest(`${PRESSABLE}, ${QUIET}`)) return;
    if (Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) <= 6) ripple(e.clientX, e.clientY);
  }, true);
  colour();

  return {
    win(el) {
      if (still.matches || !el) return;
      const tint = getComputedStyle(el).getPropertyValue('--ok').trim() || '#7ddc6f';
      const b = el.getBoundingClientRect();
      rim(el, b.left + b.width / 2, b.bottom, { tint, width: 3, ms: 1200 });
    },
  };
})();
