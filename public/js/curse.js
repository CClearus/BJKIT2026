// Pharaoh's curse: while the team holds an inventory entry with effect "curse", the whole site is blocked for it.
// A full-screen curse covers every student page (no clicks, no keys) and counts down; the server also refuses
// every action the team sends (server.js, "Pharaoh's curse"). Pages may Curse.watch((cursed) => ...) as well.
(() => {
  let until = 0, tick = null, was = false;
  const fns = [];
  const veil = document.createElement('div');
  veil.setAttribute('role', 'alertdialog');
  veil.setAttribute('aria-live', 'assertive');
  veil.hidden = true;
  veil.style.cssText = 'position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;'
    + 'background:radial-gradient(circle at 50% 45%, rgba(90,20,8,.94), rgba(10,2,0,.97));color:#ffd77a;text-align:center;font-weight:700;'
    + 'cursor:not-allowed;user-select:none;';
  veil.innerHTML = '<div data-icon style="font-size:5rem;line-height:1">𓂀</div><div data-name style="font-size:2.2rem;letter-spacing:.04em;text-transform:uppercase"></div>'
    + '<div data-desc style="font-size:1.1rem;color:#e9c98a;font-weight:400;max-width:34em;padding:0 20px"></div>'
    + '<div data-left style="font-size:3rem;font-variant-numeric:tabular-nums"></div>';
  const leftEl = veil.querySelector('[data-left]');
  const RED = veil.style.background;
  // the blocking entry decides the words (Pharaoh's Curse, Sandstorm from an event, …); a sandstorm gets a sand look
  function look(e) {
    const sand = /sand|ทราย/i.test(e.name);
    veil.querySelector('[data-icon]').textContent = sand ? '≋' : '𓂀';
    veil.querySelector('[data-name]').textContent = e.name;
    veil.querySelector('[data-desc]').textContent = e.desc || 'Your team can do nothing until it ends.';
    veil.style.background = sand ? 'radial-gradient(circle at 50% 45%, rgb(150,104,44), rgb(40,24,8))' : RED;
  }
  const active = () => until > Date.now();
  function apply() {
    const on = active();
    veil.hidden = !on;
    if (on) {
      const s = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      leftEl.textContent = until === Infinity ? '…' : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    }
    if (on !== was) { was = on; fns.forEach((f) => f(on)); }
    clearInterval(tick); tick = on ? setInterval(apply, 1000) : null;
  }
  // no typing, shortcuts or wheel while cursed (the veil already takes every click)
  for (const ev of ['keydown', 'keypress', 'keyup', 'paste', 'wheel']) addEventListener(ev, (e) => { if (active()) { e.preventDefault(); e.stopImmediatePropagation(); } }, { capture: true, passive: false });
  async function check() {
    try {
      const curses = ((await Clan.state()).inventory || []).filter((e) => e.effect === 'curse');
      until = curses.length ? Math.max(...curses.map((e) => e.expiresAt || Infinity)) : 0;
      if (curses.length) look(curses.find((e) => (e.expiresAt || Infinity) === until));
    } catch { return; }
    apply();
  }
  window.Curse = { active, watch(fn) { fns.push(fn); if (was) fn(true); } };
  const start = () => {
    document.body.append(veil);
    check();
    if (window.Live) Live.on('state', check);   // the admin cursed or freed the team
    setInterval(check, 20000);                  // backup if the live connection is down
  };
  if (document.body) start(); else addEventListener('DOMContentLoaded', start);
})();
