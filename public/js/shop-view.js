'use strict';
// The board shop on the board window: a grid of items (picture, name, price under the name) and, on the right, the picked
// item in full with Buy. The admin buys for the team (POST /api/admin/shop/buy: money first, then the bag).
//   ShopView.open({ team, label, key, onClose })   ShopView.close()
(function () {
  const CSS = `
  .shop{position:fixed;inset:0;z-index:58;display:grid;place-items:center;padding:3vh 3vw;background:rgba(6,7,12,.72);backdrop-filter:blur(7px);
    font-family:var(--font-ui);color:#ececec;opacity:0;transition:opacity .3s}
  .shop.on{opacity:1}
  .shop-box{width:min(1280px,100%);height:min(780px,100%);display:grid;grid-template-rows:auto minmax(0,1fr);border-radius:18px;overflow:hidden;
    background:linear-gradient(160deg,rgba(28,28,38,.97),rgba(14,14,20,.97));border:1px solid rgba(255,255,255,.08);box-shadow:0 30px 80px rgba(0,0,0,.6)}
  .shop-top{display:flex;align-items:center;gap:14px;padding:16px 22px;border-bottom:1px solid rgba(255,255,255,.07)}
  .shop-mark{width:34px;height:34px;display:grid;place-items:center;border:1px solid rgba(232,196,120,.5);transform:rotate(45deg);border-radius:6px}
  .shop-mark i{transform:rotate(-45deg);font-style:normal;color:#e8c478;font-weight:700}
  .shop-title small{display:block;font-size:.75rem;color:#a0a0a8;letter-spacing:.06em}
  .shop-title b{font-size:1.25rem}
  .shop-money{margin-left:auto;display:flex;align-items:baseline;gap:8px;color:#a0a0a8;font-size:.9rem}
  .shop-money b{font:700 1.5rem var(--font-mono);color:#f3d58a}
  .shop-x{margin-left:10px}
  .shop-body{display:grid;grid-template-columns:minmax(0,1fr) 380px;min-height:0}
  .shop-left{min-height:0;overflow:auto;padding:18px 22px}
  .shop-count{margin:0 0 12px;font-size:.85rem;color:#a0a0a8}
  .shop-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(124px,1fr));gap:12px}
  .shop-tile{position:relative;display:flex;flex-direction:column;padding:0;border-radius:10px;overflow:hidden;text-align:center;color:inherit;font:inherit;
    background:linear-gradient(180deg,#2b2c38,#1d1e27);border:2px solid rgba(255,255,255,.06);cursor:var(--cur-pointer);transition:border-color .15s,transform .15s}
  .shop-tile:hover{border-color:rgba(232,196,120,.45)}
  .shop-tile[aria-pressed="true"]{border-color:#e8c478;box-shadow:0 0 0 1px #e8c478,0 0 24px rgba(232,196,120,.25)}
  .shop-tile[aria-pressed="true"]::before{content:"";position:absolute;top:4px;left:50%;width:8px;height:8px;background:#e8c478;transform:translateX(-50%) rotate(45deg)}
  .shop-pic{aspect-ratio:3/4;background:radial-gradient(circle at 50% 40%,rgba(255,255,255,.08),transparent 70%) center/cover no-repeat;display:grid;place-items:center;font-size:2.4rem;color:rgba(255,255,255,.14)}
  .shop-pic.has{background-size:cover}
  .shop-name{padding:7px 8px 2px;font-weight:600;font-size:.92rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;background:rgba(0,0,0,.25)}
  .shop-price{padding:0 8px 8px;font:700 .9rem var(--font-mono);color:#f3d58a;background:rgba(0,0,0,.25)}
  .shop-price.short{color:#f87171}
  .shop-tile.out{opacity:.45}
  .shop-tile.out .shop-price{color:#a0a0a8}
  .shop-empty{aspect-ratio:3/4.75;border-radius:10px;border:2px dashed rgba(255,255,255,.05)}
  .shop-right{display:flex;flex-direction:column;gap:12px;padding:18px 22px;border-left:1px solid rgba(255,255,255,.07);background:rgba(0,0,0,.18);min-height:0;overflow:auto}
  .shop-big{align-self:center;width:min(220px,70%);aspect-ratio:3/4;border-radius:12px;box-shadow:0 14px 40px rgba(0,0,0,.45);border:1px solid rgba(255,255,255,.08);background:#16161d center/cover no-repeat;display:grid;place-items:center;font-size:4rem;color:rgba(255,255,255,.12)}
  .shop-right h3{margin:4px 0 0;font-size:1.5rem}
  .shop-tags{display:flex;gap:6px;flex-wrap:wrap}
  .shop-tags span{padding:2px 9px;border-radius:999px;font-size:.78rem;background:rgba(255,255,255,.07);color:#cfcfd6}
  .shop-tags .debuff{background:rgba(248,113,113,.15);color:#fca5a5}
  .shop-tags .upgrade{background:rgba(232,196,120,.15);color:#f3d58a}
  .shop-tile.owned .shop-price{color:#86efac}
  .shop-target{display:grid;gap:4px;font-size:.85rem;color:#a0a0a8}
  .shop-target select{font:inherit;font-size:1rem;color:#ececec;background:#111116;border:1px solid rgba(255,255,255,.15);border-radius:8px;padding:9px}
  .shop-tags .buff{background:rgba(110,231,183,.13);color:#86efac}
  .shop-desc{margin:0;line-height:1.6;color:#d6d6dc;white-space:pre-line}
  .shop-buy{margin-top:auto;display:grid;gap:8px}
  .shop-cost{display:flex;justify-content:space-between;align-items:baseline;color:#a0a0a8}
  .shop-cost b{font:700 1.6rem var(--font-mono);color:#f3d58a}
  .shop-buy button{padding:14px;font-size:1.1rem;font-weight:700;border-radius:10px}
  .shop-buy button.sure{background:#e8c478;border-color:#e8c478;color:#241a05}
  .shop-msg{min-height:1.3em;font-size:.92rem;color:#a0a0a8}
  .shop-msg.ok{color:#86efac}.shop-msg.bad{color:#f87171}
  @media (prefers-reduced-motion:reduce){.shop{transition:none}}
  `;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const KIND = { item: 'Item', buff: 'Buff', debuff: 'Debuff', upgrade: 'Permanent upgrade' };
  const DOES = { curse: 'Blocks the whole site', shield: 'Eats the next debuff' };
  let open = null;

  function close() { if (!open) return; const o = open; open = null; removeEventListener('keydown', o.onKey); o.root.classList.remove('on'); setTimeout(() => o.root.remove(), 300); if (o.onClose) o.onClose(); }

  async function show({ team, label = '', key = '', onClose } = {}) {
    if (open) close();   // its onClose still runs (a walk waiting at a shop walks on)
    if (!document.getElementById('shop-css')) { const s = el('style'); s.id = 'shop-css'; s.textContent = CSS; document.head.append(s); }
    const H = { 'X-Admin-Key': key };
    const root = el('div', 'shop'); root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Shop');
    const box = el('div', 'shop-box'), top = el('div', 'shop-top'), body = el('div', 'shop-body');
    const mark = el('span', 'shop-mark'); mark.append(el('i', '', '$'));
    const title = el('div', 'shop-title'); title.append(el('small', '', 'Board Shop'), el('b', '', label || 'Shop'));
    const moneyBox = el('div', 'shop-money'), moneyNum = el('b', '', '…'); moneyBox.append('Money', moneyNum);
    const x = el('button', 'shop-x', 'Close'); x.type = 'button'; x.onclick = close;
    top.append(mark, title, moneyBox, x);
    const left = el('div', 'shop-left'), count = el('p', 'shop-count'), grid = el('div', 'shop-grid'), right = el('div', 'shop-right');
    left.append(count, grid); body.append(left, right); box.append(top, body); root.append(box);
    document.body.append(root);
    requestAnimationFrame(() => root.classList.add('on'));
    const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); close(); } };
    addEventListener('keydown', onKey);
    open = { root, onKey, onClose };
    const me = open;

    let items = [], money = 0, ups = {}, teams = [], target = '', pick = 0, sure = false, sureTimer = 0, note = { text: '', cls: '' };
    async function load() {
      const [s, c] = await Promise.all([fetch('api/admin/shop', { headers: H, cache: 'no-store' }), fetch('api/admin/clans', { headers: H, cache: 'no-store' })].map((p) => p.then((r) => (r.ok ? r.json() : null)).catch(() => null)));
      if (open !== me) return;
      if (!s || !c) { count.textContent = 'Could not load the shop (log in on the Admin page, restart the server).'; return; }
      items = s.items; teams = c.clans || [];
      const me2 = teams.find((t) => t.id === team) || {}; money = me2.money ?? 0; ups = me2.upgrades || {};
      draw();
    }
    function draw() {
      moneyNum.textContent = money;
      count.textContent = `All items [${items.length}]`;
      grid.textContent = '';
      items.forEach((it, i) => {
        const out = it.stock !== '' && it.stock <= 0, owned = owns(it);
        const t = el('button', 'shop-tile' + (out ? ' out' : '') + (owned ? ' owned' : '')); t.type = 'button'; t.setAttribute('aria-pressed', String(i === pick));
        const pic = el('div', 'shop-pic' + (it.pic ? ' has' : ''), it.pic ? '' : '?'); if (it.pic) pic.style.backgroundImage = `url("${it.pic}")`;
        t.append(pic, el('div', 'shop-name', it.name), el('div', 'shop-price' + (!out && !owned && money < it.price ? ' short' : ''), owned ? 'Owned' : out ? 'Sold out' : `$ ${it.price}`));
        t.onclick = () => { pick = i; sure = false; target = ''; note = { text: '', cls: '' }; draw(); };
        grid.append(t);
      });
      for (let i = items.length; i < Math.max(12, Math.ceil(items.length / 6) * 6); i++) grid.append(el('div', 'shop-empty'));
      side();
    }
    // an upgrade the team already has (or a better one) can't be bought again
    function owns(it) { return it.kind === 'upgrade' && (ups[it.upgrade] || 0) >= it.level; }
    function side() {
      right.textContent = '';
      const it = items[pick];
      if (!it) { right.append(el('p', 'shop-desc', 'The shop is empty. Add items in Admin → Shop.')); return; }
      const out = it.stock !== '' && it.stock <= 0, short = money < it.price, owned = owns(it), aim = it.target === 'pick';
      const big = el('div', 'shop-big', it.pic ? '' : '?'); if (it.pic) big.style.backgroundImage = `url("${it.pic}")`;
      const tags = el('div', 'shop-tags');
      tags.append(el('span', it.kind, KIND[it.kind]));
      if (DOES[it.effect]) tags.append(el('span', '', DOES[it.effect]));
      if (aim) tags.append(el('span', 'debuff', 'Used on another team'));
      if (it.kind !== 'upgrade') tags.append(el('span', '', it.minutes ? `Lasts ${it.minutes} min` : 'No time limit'));
      if (it.qty > 1) tags.append(el('span', '', `×${it.qty}`));
      if (it.stock !== '') tags.append(el('span', '', out ? 'Sold out' : `${it.stock} left`));
      const buy = el('div', 'shop-buy'), cost = el('div', 'shop-cost'); cost.append('Price', el('b', '', `$ ${it.price}`));
      // two presses: Buy, then Confirm (no pop-up on the projector)
      // a curse is aimed at another team: pick it before buying
      let picker = null;
      if (aim) {
        picker = el('label', 'shop-target', 'Use it on');
        const sel = el('select'); sel.append(el('option', '', 'Pick a team…'));
        for (const t of teams.filter((x) => x.id !== team)) { const o = el('option', '', t.name); o.value = t.id; sel.append(o); }
        sel.value = target; sel.onchange = () => { target = sel.value; sure = false; side(); };
        picker.append(sel);
      }
      const who = aim && target ? (teams.find((t) => t.id === target) || {}).name : '';
      const b = el('button', 'primary' + (sure ? ' sure' : ''), owned ? 'Already owned' : out ? 'Sold out' : short ? `Needs ${it.price - money} more` : aim && !target ? 'Pick a team first' : sure ? `Confirm: pay ${it.price}${who ? ` · on ${who}` : ''}` : 'Buy'); b.type = 'button';
      b.disabled = owned || out || short || (aim && !target);
      b.onclick = async () => {
        if (!sure) { sure = true; clearTimeout(sureTimer); sureTimer = setTimeout(() => { sure = false; if (open === me) side(); }, 4000); side(); return; }
        sure = false; b.disabled = true;
        const r = await fetch('api/admin/shop/buy', { method: 'POST', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify({ team, item: it.id, on: target }) }).catch(() => null);
        const d = r ? await r.json().catch(() => ({})) : {};
        note = !r || !r.ok ? { text: d.error || 'Could not reach the server.', cls: 'bad' }
          : it.kind === 'upgrade' ? { text: `Bought ${it.name}: the team's dice are upgraded for good.`, cls: 'ok' }
          : aim ? { text: d.blocked ? `${who}'s Defence Card blocked the ${it.name}.` : `${it.name} is on ${who}.`, cls: 'ok' }
          : { text: d.blocked ? `Bought ${it.name}, but a Defence Card ate it.` : `Bought ${it.name}: it is in the team's bag.`, cls: 'ok' };
        if (r && r.ok) target = '';
        await load();
      };
      const msg = el('div', 'shop-msg ' + note.cls, note.text); msg.setAttribute('role', 'status');
      if (picker) buy.append(picker);
      buy.append(cost, b, msg);
      right.append(big, el('h3', '', it.name), tags, el('p', 'shop-desc', it.desc || ''), buy);
    }
    load();
  }

  window.ShopView = { open: show, close, get isOpen() { return !!open; } };
})();
