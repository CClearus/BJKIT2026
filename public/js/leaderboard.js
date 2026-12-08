/* Per-mission leaderboard. A thin rail on the left of the problem pane holds two sideways tabs: Problem | Leaderboard.
   The Leaderboard tab takes the problem's place: all 12 teams, one full-width bar each (bar = share of hidden tests passed;
   ties = who got there first). Use: Leaderboard.init({ getId: () => problemId, title: () => 'name' }). */
window.Leaderboard = (() => {
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let opts = null, rail = null, panel = null, timer = null, on = false, lastId = null;

  const css = `
  .problem-pane.has-lb { display: grid; grid-template-columns: 38px minmax(0, 1fr); gap: 0 14px; align-content: start; }
  .problem-pane.has-lb > :not(.lb-rail) { grid-column: 2; }
  /* no scrollbars on the left pane (the wheel and touch still scroll it); nothing there should ever scroll sideways */
  .problem-pane.has-lb { overflow-x: hidden; scrollbar-width: none; -ms-overflow-style: none; }
  .problem-pane.has-lb::-webkit-scrollbar { display: none; }
  /* folder tabs glued to the left edge of the sheet; the selected one merges into it */
  .problem-pane.has-lb { column-gap: 0; }
  .lb-rail { grid-column: 1; grid-row: 1 / span 6; position: sticky; top: 0; z-index: 2; align-self: start; display: flex; flex-direction: column; align-items: flex-end; gap: 6px; padding-top: 22px; }
  /* the sheet sits hard against the rail, whatever the pane width (its max-width would otherwise centre it) */
  .problem-pane.has-lb > .paper { margin-left: 0; }
  /* only the label inside is turned (180deg, so it reads bottom-to-top): the button itself is never transformed,
     so the site-wide button:active { transform: scale() } can't flip it while it is pressed */
  .lb-tab { position: relative; display: flex; justify-content: center; padding: 16px 0; width: 36px; border: 1px solid var(--border); border-right: 0; border-radius: 10px 0 0 10px; background: var(--surface-2);
    color: var(--muted); font: 600 .84rem var(--font-ui, system-ui); letter-spacing: .04em; cursor: var(--cur-pointer); transition: background .15s, color .15s; }
  .lb-tab span { display: block; width: max-content; line-height: 1.2; writing-mode: vertical-rl; transform: rotate(180deg); white-space: nowrap; }   /* centred by the button's flex: Firefox ignored margin: 0 auto here */
  .lb-tab:hover { color: var(--text); border-color: var(--border); border-right: 0; }
  .lb-tab:active { transform: none; }
  .lb-tab[aria-selected="true"] { background: var(--paper); color: var(--paper-text); width: 37px; margin-right: -1px; }   /* 1px wider: covers the sheet's border and keeps both left edges in line */
  .lb-tab[aria-selected="true"]::before { content: ''; position: absolute; left: 0; top: 10px; bottom: 10px; width: 3px; border-radius: 0 3px 3px 0; background: var(--accent); }
  .lb-tab:focus-visible { outline: 2px solid var(--accent); outline-offset: -3px; }

  .lb-panel { background: var(--paper); border: 1px solid var(--border); border-radius: 6px; box-shadow: var(--shadow);
    padding: 26px 28px 22px; font-family: var(--font-ui, system-ui); color: var(--paper-text); }
  .lb-panel[hidden] { display: none; }
  .lb-top { display: flex; align-items: baseline; gap: 14px; flex-wrap: wrap; padding-bottom: 14px; margin-bottom: 16px; border-bottom: 2px solid var(--paper-text); }
  .lb-top h2 { margin: 0; font: 700 1.5rem/1.2 var(--font-paper, serif); border: 0; padding: 0; }
  .lb-top .sub { color: var(--paper-muted); font-size: .9rem; flex: 1; min-width: 0; }
  .lb-top .live { color: var(--paper-muted); font-size: .78rem; }
  .lb-list { display: grid; gap: 8px; }
  .lb-row { position: relative; border: 1px solid var(--paper-rule); border-radius: 8px; background: var(--surface-2); }
  .lb-clip { position: absolute; inset: 0; overflow: hidden; border-radius: 7px; pointer-events: none; }   /* only the bar is clipped, so the tooltips can stick out of the row */
  .lb-row.me { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent); }
  .lb-fill { position: absolute; inset: 0 auto 0 0; background: var(--c); opacity: .42; transition: width .6s cubic-bezier(.2,.7,.2,1); }
  .lb-row.top1 .lb-fill { opacity: .6; }
  .lb-in { position: relative; display: grid; grid-template-columns: 44px 30px minmax(110px, 1fr) fit-content(290px) 72px; align-items: center; gap: 12px; padding: 10px 14px; min-height: 58px; }
  .lb-rank { font: 700 1.3rem var(--font-mono, monospace); text-align: center; }
  .lb-row.zero .lb-rank { color: var(--paper-muted); font-weight: 500; }
  .lb-row img { width: 28px; height: 28px; object-fit: contain; }
  .lb-name b { display: flex; align-items: center; gap: 8px; font-size: 1rem; }
  .lb-name span.n { display: block; font-size: .76rem; color: var(--paper-muted); }
  .lb-badge { padding: 0 7px; border-radius: 5px; font-weight: 700; font-size: .72rem; line-height: 1.5; white-space: nowrap; background: var(--c); color: #111; }
  .lb-tests { display: grid; gap: 4px; font: 500 .78rem var(--font-mono, monospace); }
  .lb-set { display: block; }
  .lb-set em { font-style: normal; color: var(--paper-muted); font-size: .76rem; }
  /* the same symbol boxes as the Output panel */
  .lb-marks { display: inline-flex; flex-wrap: wrap; gap: 3px; font: 700 .74rem/1 var(--font-mono, monospace); }
  .lb-marks span { --c: var(--muted); position: relative; cursor: var(--cur-help); display: inline-flex; align-items: center; justify-content: center;
    width: 1.45em; height: 1.6em; border-radius: 5px; color: var(--c);
    background: color-mix(in srgb, var(--c) 18%, transparent); border: 1px solid color-mix(in srgb, var(--c) 50%, transparent); }
  .lb-marks span:hover { box-shadow: 0 0 0 2px var(--c); }
  .lb-marks .m-P { --c: var(--ok); } .lb-marks .m-F { --c: var(--err); } .lb-marks .m-B { --c: var(--muted); }
  .lb-marks .m-T { --c: var(--lv3); } .lb-marks .m-X { --c: var(--lv5); } .lb-marks .m-E { --c: var(--lv4); }
  .lb-marks .m-O { --c: var(--lv6); } .lb-marks .m-C { --c: var(--syn-type); } .lb-marks .m-S { --c: var(--muted); }
  .lb-marks span::after { content: attr(data-tip); position: absolute; left: 0; bottom: calc(100% + 6px); z-index: 10; opacity: 0; pointer-events: none; white-space: nowrap;
    font: 500 .74rem/1.35 var(--font-ui, system-ui); color: var(--bg); background: var(--text); padding: 4px 8px; border-radius: 6px; transition: opacity .12s; }
  .lb-marks span:hover::after { opacity: 1; }
  .lb-legend { display: flex; flex-wrap: wrap; gap: 4px 14px; margin-top: 14px; font: .76rem/1.5 var(--font-ui, system-ui); color: var(--paper-muted); }
  .lb-legend span { display: inline-flex; align-items: center; gap: 5px; }
  .lb-legend b { font: 700 .8rem var(--font-mono, monospace); color: var(--c); }
  .lb-legend .m-P { --c: var(--ok); } .lb-legend .m-F { --c: var(--err); } .lb-legend .m-B { --c: var(--muted); } .lb-legend .m-T { --c: var(--lv3); }
  .lb-legend .m-X { --c: var(--lv5); } .lb-legend .m-E { --c: var(--lv4); } .lb-legend .m-O { --c: var(--lv6); } .lb-legend .m-C { --c: var(--syn-type); } .lb-legend .m-S { --c: var(--muted); }
  .lb-pts { text-align: right; font: 500 .8rem var(--font-mono, monospace); color: var(--paper-muted); }
  .lb-pts b { display: block; color: var(--paper-text); font-size: 1rem; }
  .lb-row.zero { background: transparent; }
  .lb-row.zero .lb-in { opacity: .7; }
  .lb-foot { margin-top: 14px; color: var(--paper-muted); font-size: .78rem; }
  @media (max-width: 760px) {
    .lb-in { grid-template-columns: 34px 26px 1fr 70px; } .lb-tests { grid-column: 2 / -1; order: 9; }
    .lb-panel { padding: 18px 14px; }
  }
  @media (prefers-reduced-motion: reduce) { .lb-fill { transition: none; } }`;

  const MARKS = { P: ['P', 'Passed'], F: ['F', 'Failed'], '-': ['B', 'Blank'], T: ['T', 'Time limit'], X: ['X', 'Crashed'], E: ['E', 'Error exit'], O: ['O', 'Output too long'], C: ['C', 'Compile error'], S: ['S', 'Skipped'] };
  const withMarks = (r) => (r && !r.marks && r.total > 0 && r.total <= 60 ? { ...r, guess: true, marks: 'P'.repeat(r.passed) + 'F'.repeat(r.total - r.passed) } : r);
  const marksHtml = (r) => (r && r.marks
    ? `<span class="lb-marks">${Array.from(r.marks, (ch, i) => { const m = MARKS[ch] || ['S', ch]; return `<span class="m-${m[0]}" data-tip="Test ${i + 1}: ${m[1]}${r.guess ? ' (order shown after the next Submit)' : ''}">${esc(ch)}</span>`; }).join('')}</span>`
    : '');
  const setHtml = (label, r0) => { const r = withMarks(r0); return r ? `<div class="lb-set" title="${label}: ${r.passed}/${r.total} passed">${marksHtml(r)}</div>` : ''; };
  const t = (r) => (r ? `${r.passed}/${r.total}` : '–');
  const clock = (iso) => (iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }) : '');

  function rowHtml(r, mine) {
    const tests = r.stages !== undefined
      ? `<div class="lb-set"><i>Stages</i><em>${r.stages} cleared</em></div>`
      : setHtml('Global', r.team_tests) + (r.p1 || r.p2 ? setHtml('Player 1', r.p1) + setHtml('Player 2', r.p2) : '');
    const note = r.blocked ? 'a player has 0 passes: no score' : r.solved ? 'cleared' : r.pct > 0 ? 'in progress' : 'no score yet';
    return `<div class="lb-row${r.id === mine ? ' me' : ''}${r.rank ? '' : ' zero'}${r.rank === 1 ? ' top1' : ''}" style="--c:${esc(r.color)}">
      <div class="lb-clip"><div class="lb-fill" style="width:${Math.round(r.pct * 100)}%"></div></div>
      <div class="lb-in">
        <div class="lb-rank">${r.rank || '–'}</div>
        <img src="clans/${esc(r.clan)}.svg" alt="" onerror="this.style.visibility='hidden'">
        <div class="lb-name"><b>${esc(r.name.split(' · ')[0])}<span class="lb-badge">Team ${esc(r.team.toUpperCase())}</span></b><span class="n">${note} · ${Math.round(r.pct * 100)}%</span></div>
        <div class="lb-tests">${tests}</div>
        <div class="lb-pts"><b>${r.points} pts</b>${esc(clock(r.at))}</div>
      </div></div>`;
  }

  const cache = {};   // problem id -> last list HTML: the tab opens with it at once, then updates in place
  async function refresh() {
    if (!on || !panel) return;
    const id = opts.getId();
    const list = panel.querySelector('.lb-list');
    panel.querySelector('.sub').textContent = opts.title ? opts.title() : '';
    if (!id) { list.innerHTML = '<div style="color:var(--paper-muted)">No problem selected.</div>'; return; }
    let j;
    try {
      const res = await fetch('api/leaderboard/' + encodeURIComponent(id), { cache: 'no-store' });
      const txt = await res.text();
      try { j = JSON.parse(txt); } catch { throw new Error('the server has no leaderboard yet: restart it'); }
      if (!res.ok) throw new Error(j.error || 'Error');
    } catch (e) { list.innerHTML = `<div style="color:var(--paper-muted)">Could not load: ${esc(e.message)}</div>`; return; }
    if (id !== opts.getId() || !on) return;
    const html = j.rows.map((r) => rowHtml(r, j.mine)).join('');
    cache[id] = html;
    if (list.dataset.html !== html) { list.innerHTML = html; list.dataset.html = html; }
  }

  const others = () => Array.from(document.getElementById('problem-pane').children).filter((e) => e !== rail && e !== panel);

  function show(leaderboard) {
    on = leaderboard;
    rail.querySelectorAll('.lb-tab').forEach((b) => b.setAttribute('aria-selected', String((b.dataset.tab === 'lb') === on)));
    panel.hidden = !on;
    // the problem sheet and the "no problems" note keep their own hidden state: remember it, hide while the board is up
    for (const e of others()) {
      if (on) { if (e.dataset.lbWas === undefined) e.dataset.lbWas = e.hidden ? '1' : '0'; e.hidden = true; }
      else if (e.dataset.lbWas !== undefined) { e.hidden = e.dataset.lbWas === '1'; delete e.dataset.lbWas; }
    }
    clearInterval(timer); timer = null;
    if (on) { const id = opts.getId(); const list = panel.querySelector('.lb-list'); if (cache[id] && list.dataset.html !== cache[id]) { list.innerHTML = cache[id]; list.dataset.html = cache[id]; } refresh(); timer = setInterval(refresh, 10000); }
  }

  function init(o) {
    opts = o;
    if (window.Live) Live.on('state', () => { if (timer) refresh(); });   // another team submitted: re-rank at once
    const pane = document.getElementById('problem-pane');
    if (!pane || document.getElementById('lb-rail')) return;
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    pane.classList.add('has-lb');
    rail = document.createElement('div');
    rail.id = 'lb-rail'; rail.className = 'lb-rail'; rail.setAttribute('role', 'tablist'); rail.setAttribute('aria-orientation', 'vertical');
    rail.innerHTML = '<button class="lb-tab" role="tab" data-tab="p" aria-selected="true"><span>Problem</span></button>'
      + '<button class="lb-tab" role="tab" data-tab="lb" aria-selected="false" title="Leaderboard for this problem"><span>Leaderboard</span></button>';
    rail.addEventListener('click', (e) => { const b = e.target.closest('.lb-tab'); if (b) show(b.dataset.tab === 'lb'); });
    panel = document.createElement('section');
    panel.className = 'lb-panel'; panel.hidden = true; panel.setAttribute('role', 'tabpanel');
    panel.innerHTML = '<div class="lb-top"><h2>Leaderboard</h2><span class="sub"></span><span class="live">updates every 10 s</span></div>'
      + '<div class="lb-list"></div>'
      + '<div class="lb-legend">' + Object.entries(MARKS).map(([k, m]) => `<span class="m-${m[0]}"><b>${k}</b> ${m[1]}</span>`).join('') + '</div>'
      + '<p class="lb-foot">Ranked by the share of hidden tests passed. If tied, the team that reached it first ranks higher. Each row of boxes is one test set, top to bottom: Global (team tests), Player 1, Player 2. Hover a box for its result.</p>';
    pane.prepend(panel); pane.prepend(rail);
    setTimeout(() => { const id = opts.getId(); if (id) fetch('api/leaderboard/' + encodeURIComponent(id), { cache: 'no-store' }).then((r) => r.json()).then((j) => { if (j.rows) cache[id] = j.rows.map((r) => rowHtml(r, j.mine)).join(''); }).catch(() => {}); }, 2500);
  }
  return { init, show: (v) => show(!!v) };
})();
