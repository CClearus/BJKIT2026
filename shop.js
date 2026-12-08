'use strict';
// The board shop: what a team can buy when it ends its move on a shop space (the admin buys for it on the board window).
// Kept in data/shop.json, edited in public/shop-editor.html. An item becomes one entry in the team's bag (clans.putItem).
// item { id, name, pic, price, desc, kind, effect, minutes, qty, stock, target, upgrade, level }   stock '' = unlimited
//   kind item / buff / debuff = an entry in a bag: the buyer's, or with target 'pick' another team's (a curse on a rival)
//   kind upgrade = a permanent upgrade (clans.setUpgrade): upgrade 'dice', level 1 or 2; a team can't buy what it has
// Self-check: node shop.js
const fs = require('fs'), path = require('path'), crypto = require('crypto');

const KINDS = ['item', 'buff', 'debuff', 'upgrade'];
const UPGRADES = { dice: 2 };   // = clans.js UPGRADES
const EFFECTS = ['', 'curse', 'shield'];
const PIC_OK = /^uploads\/[0-9a-f]{32}\.(png|jpe?g|gif|webp)$/;
const DEFAULT = { items: [
  { id: 'defence-card', name: 'Defence Card', pic: '', price: 50, kind: 'item', effect: 'shield', minutes: '', qty: 1, stock: '', target: 'self',
    desc: 'การ์ดป้องกัน: เมื่อทีมของน้องโดนดีบัฟ (เช่น พายุทราย หรือคำสาปฟาโรห์) การ์ดใบนี้จะรับไว้แทน แล้วหายไป' },
  { id: 'pharaoh-curse', name: "Pharaoh's Curse", pic: '', price: 80, kind: 'debuff', effect: 'curse', minutes: 3, qty: 1, stock: '', target: 'pick',
    desc: 'คำสาปฟาโรห์: ทีมที่โดนสาปทำอะไรไม่ได้เลย 3 นาที (การ์ดป้องกันกันได้)' },
  { id: 'dice-lucky', name: 'Lucky Six', pic: '', price: 150, kind: 'upgrade', upgrade: 'dice', level: 1, stock: '',
    desc: 'อัปเกรดลูกเต๋าถาวร: ออก 6 ได้บ่อยขึ้น (10%)' },
  { id: 'dice-proper', name: 'Proper Die', pic: '', price: 250, kind: 'upgrade', upgrade: 'dice', level: 2, stock: '',
    desc: 'อัปเกรดลูกเต๋าถาวร: ทุกหน้ามีโอกาสออกเท่ากัน (ประมาณ 1 ใน 6)' },
] };

let file = '', data = DEFAULT;
function init(dataDir) {
  file = path.join(dataDir, 'shop.json');
  try { data = clean(JSON.parse(fs.readFileSync(file, 'utf8'))); }
  catch (e) { if (fs.existsSync(file)) console.log('shop.json not valid, using the built-in shop:', e.message); data = clean(DEFAULT); }
}
const all = () => data;

const str = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
const num = (v, what, lo, hi) => { const x = Number(v); if (!Number.isFinite(x) || x < lo || x > hi) throw new Error(`${what}: a number from ${lo} to ${hi}.`); return x; };
function clean(raw) {
  const list = raw && Array.isArray(raw.items) ? raw.items : null;
  if (!list || list.length > 120) throw new Error('Send up to 120 items.');
  const ids = new Set();
  const items = list.map((i, n) => {
    const name = str(i && i.name, 40), at = `Item ${n + 1}${name ? ` “${name}”` : ''}`;
    if (!name) throw new Error(`${at}: needs a name.`);
    let id = /^[\w-]{1,40}$/.test(i.id) ? i.id : crypto.randomBytes(4).toString('hex');
    while (ids.has(id)) id = crypto.randomBytes(4).toString('hex');
    ids.add(id);
    const pic = str(i.pic, 80);
    if (pic && !PIC_OK.test(pic)) throw new Error(`${at}: picture must be an uploaded picture.`);
    if (!KINDS.includes(i.kind)) throw new Error(`${at}: kind must be item, buff, debuff or upgrade.`);
    const base = { id, name, pic, price: Math.round(num(i.price, `${at}, price`, 0, 1e6)), desc: str(i.desc, 400), kind: i.kind,
      stock: i.stock === '' || i.stock == null ? '' : Math.round(num(i.stock, `${at}, stock`, 0, 9999)) };
    if (i.kind === 'upgrade') {
      if (!(i.upgrade in UPGRADES)) throw new Error(`${at}: unknown upgrade.`);
      return { ...base, upgrade: i.upgrade, level: Math.round(num(i.level, `${at}, level`, 1, UPGRADES[i.upgrade])) };
    }
    if (!EFFECTS.includes(i.effect || '')) throw new Error(`${at}: unknown effect.`);
    return { ...base, target: i.target === 'pick' ? 'pick' : 'self',
      effect: i.effect || '',
      minutes: i.minutes === '' || i.minutes == null ? '' : num(i.minutes, `${at}, minutes`, 0.05, 1e5),
      qty: Math.round(num(i.qty == null ? 1 : i.qty, `${at}, quantity`, 1, 999)),
    };
  });
  return { items, updatedAt: raw.updatedAt || null };
}
function save(raw) {
  const next = clean(raw);
  next.updatedAt = new Date().toISOString();
  fs.writeFileSync(file + '.tmp', JSON.stringify(next, null, 1));
  fs.renameSync(file + '.tmp', file);
  data = next;
  return data;
}

// The admin buys `item` for `team` (and for a target 'pick' item, puts it on team `on`): the bag or upgrade first, then the
// money; stock goes down by one. Returns { money, item, blocked } or { error } (an error costs nothing).
function buy(team, itemId, clans, problems, on) {
  const it = data.items.find((x) => x.id === itemId);
  if (!it) return { error: 'That item is gone from the shop.' };
  if (!clans.TEAMS.some((t) => t.id === team)) return { error: 'No such team.' };
  if (it.stock !== '' && it.stock <= 0) return { error: 'Sold out.' };
  const money = clans.stateFor(team, problems).money;
  if (money < it.price) return { error: `Not enough money: ${money} of ${it.price}.` };
  let blocked = false;
  if (it.kind === 'upgrade') {
    const now = clans.upgradesOf(team)[it.upgrade] || 0;
    if (now >= it.level) return { error: 'The team already has this upgrade (or a better one).' };
    const r = clans.setUpgrade(team, it.upgrade, it.level);
    if (r && r.error) return r;
  } else {
    const dest = it.target === 'pick' ? on : team;
    if (it.target === 'pick' && (!clans.TEAMS.some((t) => t.id === dest) || dest === team)) return { error: 'Pick another team.' };
    const put = clans.putItem(dest, { name: it.name, kind: it.kind, effect: it.effect, minutes: it.minutes, qty: it.qty, desc: it.desc, pic: it.pic });
    if (put.error) return put;   // e.g. the bag is full: nothing is paid
    blocked = !!put.blocked;
  }
  const after = clans.addMoney(team, -it.price, problems);
  if (it.stock !== '') { it.stock -= 1; save(data); }
  return { money: after, item: it, blocked };
}

module.exports = { init, all, save, buy, clean, DEFAULT };

if (require.main === module) {
  const assert = require('assert'), os = require('os');
  init(fs.mkdtempSync(path.join(os.tmpdir(), 'shop-')));
  save({ items: [...DEFAULT.items, { name: 'Rare', price: 10, kind: 'item', stock: 1 }] });
  let money = 55; const bag = [];
  const fake = { TEAMS: [{ id: 'a-a' }], stateFor: () => ({ money }), addMoney: (id, d) => (money += d), putItem: (id, e) => { bag.push(e.name); return {}; } };
  assert.equal(buy('a-a', 'defence-card', fake, []).money, 5);
  assert.match(buy('a-a', 'defence-card', fake, []).error, /Not enough/);
  const rare = data.items.find((x) => x.name === 'Rare').id;
  money = 100; buy('a-a', rare, fake, []);
  assert.match(buy('a-a', rare, fake, []).error, /Sold out/);
  assert.deepEqual(bag, ['Defence Card', 'Rare']);
  assert.throws(() => clean({ items: [{ name: 'x', price: 1, kind: 'nope' }] }), /kind/);
  // a curse on another team, an upgrade once only
  save(DEFAULT); money = 1000; bag.length = 0; const ups = {}; const onto = [];
  Object.assign(fake, { TEAMS: [{ id: 'a-a' }, { id: 'b-a' }], upgradesOf: (id) => ({ dice: ups[id] || 0 }), setUpgrade: (id, n, l) => { ups[id] = l; return {}; },
    putItem: (id, e) => { onto.push(id + ':' + e.name); return {}; } });
  assert.match(buy('a-a', 'pharaoh-curse', fake, [], 'a-a').error, /another team/);
  buy('a-a', 'pharaoh-curse', fake, [], 'b-a'); assert.deepEqual(onto, ["b-a:Pharaoh's Curse"]);
  assert.equal(buy('a-a', 'dice-proper', fake, []).error, undefined); assert.equal(ups['a-a'], 2);
  assert.match(buy('a-a', 'dice-lucky', fake, []).error, /already/);
  console.log('shop.js ok');
}
