'use strict';
// Board events (a team ends its move on an event space). Kept in data/events.json, edited in public/events.html.
// event   { id, name, pic, weight, story, choices: [choice] }      weight = how often the reel lands on it (0 = never)
// choice  { label, outcomes: [outcome] }                            outcome chances in one choice add up to 100
// outcome { chance, result, effects: [effect] }                     result = what the admin reads out after the choice
// effect  { type: 'item', target, item: { name, kind, qty, minutes, effect, desc, pic } }   into the bag (a debuff hits a shield first)
//         { type: 'money', target, amount }                                                 + gives, - takes (never below 0)
// target  self = the team on the space, others = every other team, all = every team
// The server rolls the outcome (resolve), so nobody can pick the result in a browser. Self-check: node events.js
const fs = require('fs'), path = require('path'), crypto = require('crypto');

const TARGETS = ['self', 'others', 'all'];
const KINDS = ['item', 'buff', 'debuff'];
const EFFECTS = ['', 'curse', 'shield'];
const PIC_OK = /^uploads\/[0-9a-f]{32}\.(png|jpe?g|gif|webp)$/;

const SANDSTORM = { name: 'Sandstorm', kind: 'debuff', qty: 1, minutes: 1, effect: 'curse', desc: 'พายุทรายถล่ม! ทีมของน้องทำอะไรไม่ได้จนกว่าพายุจะสงบ', pic: '' };
const DEFAULT = { events: [{
  id: 'sandstorm', name: 'Sandstorm', pic: '', weight: 1,
  story: 'ในระหว่างที่น้องกำลังเดินสำรวจอยู่กับทีมอยู่นอกเมือง น้องก็ได้ไปสังเกตเห็นธงตรวจภัยพิบัติและได้เห็นว่าพายุทรายกำลังมา',
  choices: [
    { label: 'หาที่หลบซ่อนให้บ้านเรารอด แล้วทิ้งให้ทีมอื่นโดนพายุทรายจัดการ', outcomes: [
      { chance: 50, result: 'หลบไม่ทัน! พายุทรายกลืนทั้งกระดาน ทุกทีมรวมทั้งทีมของน้องโดนพายุทราย 1 นาที', effects: [{ type: 'item', target: 'all', item: SANDSTORM }] },
      { chance: 50, result: 'หลบทัน! บ้านของน้องรอด แต่ทีมอื่นทุกทีมโดนพายุทราย 1 นาที', effects: [{ type: 'item', target: 'others', item: SANDSTORM }] },
    ] },
    { label: 'รีบวิ่งกลับไปร่วมกันเอาตัวรอด', outcomes: [
      { chance: 100, result: 'ทุกคนรอดปลอดภัย ชาวเมืองต่างชื่นชมในน้ำใจของทีมน้อง', effects: [] },
    ] },
  ],
}] };

let file = '', data = DEFAULT;
function init(dataDir) {
  file = path.join(dataDir, 'events.json');
  try { data = clean(JSON.parse(fs.readFileSync(file, 'utf8'))); }
  catch (e) { if (fs.existsSync(file)) console.log('events.json not valid, using the built-in events:', e.message); data = clean(DEFAULT); }
}
const all = () => data;

const str = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
const num = (v, what, lo, hi) => { const x = Number(v); if (!Number.isFinite(x) || x < lo || x > hi) throw new Error(`${what}: a number from ${lo} to ${hi}.`); return x; };
// Checks the whole list from the editor; throws an Error with a message the admin can act on.
function clean(raw) {
  const list = raw && Array.isArray(raw.events) ? raw.events : null;
  if (!list || list.length > 200) throw new Error('Send up to 200 events.');
  const ids = new Set();
  const events = list.map((e, ei) => {
    const name = str(e && e.name, 60) || `Event ${ei + 1}`, at = `“${name}”`;
    let id = /^[\w-]{1,40}$/.test(e && e.id) ? e.id : crypto.randomBytes(4).toString('hex');
    while (ids.has(id)) id = crypto.randomBytes(4).toString('hex');
    ids.add(id);
    const pic = str(e.pic, 80);
    if (pic && !PIC_OK.test(pic)) throw new Error(`${at}: picture must be an uploaded picture.`);
    const choices = (Array.isArray(e.choices) ? e.choices : []).slice(0, 8).map((c, ci) => {
      const label = str(c && c.label, 300), cat = `${at}, choice ${ci + 1}`;
      if (!label) throw new Error(`${cat}: write the choice.`);
      const outcomes = (Array.isArray(c.outcomes) ? c.outcomes : []).slice(0, 10).map((o, oi) => ({
        chance: num(o && o.chance, `${cat}, result ${oi + 1} chance`, 0, 100),
        result: str(o.result, 1000),
        effects: (Array.isArray(o.effects) ? o.effects : []).slice(0, 10).map((f) => cleanEffect(f, `${cat}, result ${oi + 1}`)),
      }));
      if (!outcomes.length) throw new Error(`${cat}: needs at least one result.`);
      const sum = outcomes.reduce((a, o) => a + o.chance, 0);
      if (Math.abs(sum - 100) > 0.001) throw new Error(`${cat}: result chances add up to ${sum}%, not 100%.`);
      return { label, outcomes };
    });
    if (!choices.length) throw new Error(`${at}: needs at least one choice.`);
    return { id, name, pic, weight: num(e.weight == null ? 1 : e.weight, `${at} chance`, 0, 1000), story: str(e.story, 3000), choices };
  });
  return { events, updatedAt: raw.updatedAt || null };
}
function cleanEffect(f, at) {
  const target = TARGETS.includes(f && f.target) ? f.target : 'self';
  if (f && f.type === 'money') return { type: 'money', target, amount: Math.round(num(f.amount, `${at}, money`, -100000, 100000)) };
  if (!f || f.type !== 'item') throw new Error(`${at}: unknown effect.`);
  const i = f.item || {}, name = str(i.name, 40);
  if (!name) throw new Error(`${at}: the bag entry needs a name.`);
  if (!KINDS.includes(i.kind)) throw new Error(`${at}: kind must be item, buff or debuff.`);
  if (!EFFECTS.includes(i.effect || '')) throw new Error(`${at}: unknown bag effect.`);
  const pic = str(i.pic, 80);
  if (pic && !PIC_OK.test(pic)) throw new Error(`${at}: the bag picture must be an uploaded picture.`);
  const minutes = i.minutes === '' || i.minutes == null ? '' : num(i.minutes, `${at}, minutes`, 0.05, 100000);
  return { type: 'item', target, item: { name, kind: i.kind, qty: Math.round(num(i.qty == null ? 1 : i.qty, `${at}, quantity`, 1, 999)), minutes, effect: i.effect || '', desc: str(i.desc, 400), pic } };
}

function save(raw) {
  const next = clean(raw);
  next.updatedAt = new Date().toISOString();
  fs.writeFileSync(file + '.tmp', JSON.stringify(next, null, 1));
  fs.renameSync(file + '.tmp', file);
  data = next;
  return data;
}

// Roll one choice's result and (unless dry) apply its effects. clans = clans.js, problems = for money.
// Returns { result, chance, outcome, applied: [{ what, teams, blocked: [team names] }] } or { error }.
function resolve({ event, choice, team, dry }, clans, problems, rnd = Math.random) {
  const ev = data.events.find((e) => e.id === event);
  if (!ev) return { error: 'That event is gone (edited?).' };
  const ch = ev.choices[choice];
  if (!ch) return { error: 'No such choice.' };
  if (!dry && !clans.TEAMS.some((t) => t.id === team)) return { error: 'No such team.' };
  let r = rnd() * 100, k = 0;
  while (k < ch.outcomes.length - 1 && r >= ch.outcomes[k].chance) { r -= ch.outcomes[k].chance; k++; }
  const o = ch.outcomes[k], applied = [];
  for (const f of o.effects) {
    const ids = clans.TEAMS.map((t) => t.id).filter((id) => (f.target === 'all' ? true : f.target === 'self' ? id === team : id !== team));
    const what = f.type === 'money' ? `${f.amount > 0 ? '+' : ''}${f.amount} money` : f.item.name;
    const blocked = [];
    if (!dry) for (const id of ids) {
      if (f.type === 'money') clans.addMoney(id, f.amount, problems);
      else { const res = clans.putItem(id, { ...f.item, qty: f.item.qty, minutes: f.item.minutes }); if (res.blocked) blocked.push(clans.TEAMS.find((t) => t.id === id).name); }
    }
    applied.push({ what, teams: ids.length, target: f.target, blocked });
  }
  return { result: o.result, chance: o.chance, outcome: k, applied, dry: !!dry };
}

module.exports = { init, all, save, resolve, clean, DEFAULT };

if (require.main === module) {
  const assert = require('assert');
  const d = clean(DEFAULT);
  assert.equal(d.events[0].choices[0].outcomes.length, 2);
  assert.throws(() => clean({ events: [{ name: 'x', choices: [{ label: 'a', outcomes: [{ chance: 60 }] }] }] }), /not 100%/);
  data = d;
  const given = [];
  const fake = { TEAMS: [{ id: 'a-a', name: 'A' }, { id: 'b-a', name: 'B' }, { id: 'c-a', name: 'C' }],
    putItem: (id, it) => { given.push(id + ':' + it.name); return id === 'c-a' ? { blocked: true } : {}; }, addMoney: () => 0 };
  let r = resolve({ event: 'sandstorm', choice: 0, team: 'a-a' }, fake, [], () => 0.1);   // first 50% = the whole board
  assert.deepEqual(given, ['a-a:Sandstorm', 'b-a:Sandstorm', 'c-a:Sandstorm']); assert.deepEqual(r.applied[0].blocked, ['C']);
  given.length = 0;
  r = resolve({ event: 'sandstorm', choice: 0, team: 'a-a' }, fake, [], () => 0.7);       // second 50% = everyone else
  assert.deepEqual(given, ['b-a:Sandstorm', 'c-a:Sandstorm']); assert.equal(r.outcome, 1);
  given.length = 0;
  r = resolve({ event: 'sandstorm', choice: 0, dry: true }, fake, [], () => 0.1);
  assert.equal(given.length, 0); assert.equal(r.applied[0].teams, 3);
  console.log('events.js ok');
}
