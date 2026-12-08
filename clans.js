// Clans (the six teams of the camp). Everything here is shared by the whole clan:
// cleared missions, best test progress, score, hints and the code being written.
//
// Which clan a request belongs to is decided in ONE place: clanOf(req),
// from the logged-in student (students.js, roster in data/students.json).

const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const students = require('./students');
const live = require('./live');   // tells open pages that something changed

const CLANS = [
  { id: 'erawan', no: 1, name: 'Erawan', thai: 'เอราวัณ', color: '#8E86BE' },
  { id: 'mayurawentai', no: 2, name: 'Mayurawentai', thai: 'มยุรเวนไตย', color: '#7DD0DC' },
  { id: 'nakkharat', no: 3, name: 'Nakkharat', thai: 'นาคราช', color: '#8ED1BC' },
  { id: 'bandhu-ratchasi', no: 4, name: 'Bandhu Ratchasi', thai: 'บัณฑุราชสีห์', color: '#F7CB7A' },
  { id: 'kilen', no: 5, name: 'Kilen', thai: 'กิเลน', color: '#E58873' },
  { id: 'khrutha', no: 6, name: 'Khrutha', thai: 'ครุฑา', color: '#E5675A' },
];
const CLAN_IDS = new Set(CLANS.map((c) => c.id));
// Every clan has Team A and Team B (3 students each). Everything below is kept PER TEAM, under the key "erawan-a":
// cleared missions, score, money, hints, shared code and the Player 1 / Player 2 picks. The clan is only the name, colour and logo.
const TEAMS = CLANS.flatMap((c) => ['a', 'b'].map((t) => ({
  ...c, id: `${c.id}-${t}`, clan: c.id, team: t, name: `${c.name} · Team ${t.toUpperCase()}`, thai: `${c.thai} · ทีม ${t.toUpperCase()}`,
})));
const TEAM_IDS = new Set(TEAMS.map((t) => t.id));
const clanIdOf = (teamId) => String(teamId || '').replace(/-[ab]$/, '');

// Points for a mission (never shown per mission, only the clan's total).
// Normal missions: points × the share of hidden tests passed in the clan's best Submit, rounded down
// (every test counts the same: team tests and each player's own tests). 100% = full points + cleared.
// Special missions are all-or-nothing. The first team to clear one gets SPECIAL_FIRST and that starts the mission's clock:
// what a later clear is worth falls in a straight line to SPECIAL_FLOOR after SPECIAL_DECAY_MS and stays there.
// A team's points are fixed by WHEN it cleared; they never shrink afterwards.
const POINTS = { 0: 0, 1: 5, 2: 20, 3: 30, 4: 60, 5: 120, 6: 200 };   // level 0 = example missions, no points
const SPECIAL_FIRST = 50;
const SPECIAL_FLOOR = 25;
const SPECIAL_DECAY_MS = 30 * 60 * 1000;
// firstAt / at = ISO times of the first team's clear and this team's clear
const specialPoints = (firstAt, at) => Math.round(SPECIAL_FIRST - (SPECIAL_FIRST - SPECIAL_FLOOR)
  * Math.min(1, Math.max(0, Date.parse(at) - Date.parse(firstAt)) / SPECIAL_DECAY_MS));
const HINTS_PER_CLAN = 3;
// co-op: Player 1 / Player 2 boxes; solo: the one box. The 4D matrix mission (maze.js) keeps one box per player
// per stage: p1s1 ... p2s9 (a player's own code only; the server never sends the partner's).
const CODE_SLOTS = ['p1', 'p2', 'c', ...['p1', 'p2'].flatMap((p) => Array.from({ length: 10 }, (_, i) => `${p}s${i}`))];

let STATE_FILE, CODE_FILE;
// clanId -> { solved: {pid: iso}, progress: {pid: {passed, total}}, suites: {pid: {team|p1|p2: {passed, total}}},
//             hintsUsed, revealed: {"pid:scope": iso} }
// progress is the best whole Submit; suites keeps each test set's own best (once full, it stays full).
let state = {};
let code = {};    // clanId -> { pid -> { slot -> { code, v } } }

const blank = () => ({ solved: {}, progress: {}, suites: {}, hintsUsed: 0, revealed: {} });
const clanState = (id) => (state[id] ||= blank());

function load(dataDir) {
  STATE_FILE = path.join(dataDir, 'clans.json');
  CODE_FILE = path.join(dataDir, 'clan-code.json');
  try { state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) || {}; } catch { state = {}; }
  try { code = JSON.parse(fs.readFileSync(CODE_FILE, 'utf8')) || {}; } catch { code = {}; }
}

// Writes are batched: many players type at once, so save at most every 400 ms.
const timers = {};
let writing = Promise.resolve();
function persist(which) {
  live.emit(which === 'code' ? 'code' : 'state');
  if (timers[which]) return;
  timers[which] = setTimeout(() => {
    timers[which] = null;
    const file = which === 'code' ? CODE_FILE : STATE_FILE;
    const data = JSON.stringify(which === 'code' ? code : state);
    writing = writing.then(async () => {
      await fsp.writeFile(file + '.tmp', data);
      await fsp.rename(file + '.tmp', file);
    }).catch((e) => console.error('Could not save clans:', e));
  }, 400);
}

// The one place that decides who a request plays for: the logged-in student's clan (data/students.json).
function clanOf(req) {
  const u = students.userOf(req);
  return u && CLAN_IDS.has(u.clan) ? u.clan : null;
}
// The key of the logged-in student's TEAM ("khrutha-b"): what progress, hints, code and parts are stored under.
function teamOf(req) {
  const u = students.userOf(req);
  const id = u && CLAN_IDS.has(u.clan) ? `${u.clan}-${u.team === 'b' ? 'b' : 'a'}` : null;
  return id && TEAM_IDS.has(id) ? id : null;
}

/* ---------- score ---------- */
// Special missions: which team cleared each one first, and when.
function firstClears(problems) {
  const out = {};
  for (const p of problems) {
    if (p.difficulty !== 'special') continue;
    let best = null;
    for (const c of TEAMS) {
      const at = state[c.id] && state[c.id].solved[p.id];
      if (at && (!best || at < best.at)) best = { id: c.id, at };
    }
    if (best) out[p.id] = best;
  }
  return out;
}
function earnedOf(id, problems, firsts = firstClears(problems)) {
  const s = state[id];
  if (!s) return 0;
  let total = 0;
  for (const p of problems) {
    if (p.difficulty === 'special') {
      if (s.solved[p.id]) total += specialPoints(firsts[p.id].at, s.solved[p.id]);
      continue;
    }
    const pts = POINTS[p.difficulty] || 0;
    const best = s.progress[p.id];
    // Co-op rule: a mission scores only if EACH player passed at least one of their own tests (best result so far).
    // A player's test set that has no tests is never recorded, so it cannot block anything.
    if (p.mode === 'coop' && p.engine !== 'maze') {
      const mine = (s.suites && s.suites[p.id]) || {};
      if ((mine.p1 && mine.p1.total > 0 && mine.p1.passed < 1) || (mine.p2 && mine.p2.total > 0 && mine.p2.passed < 1)) continue;
    }
    if (s.solved[p.id]) total += pts;
    // multiply first, then divide: whole numbers, so 29% of 100 is 29 (not 28.999…)
    else if (best && best.total > 0) total += Math.floor((pts * best.passed) / best.total);
  }
  return total;
}
// Points shown and ranked = earned + the admin's hand change (scoreAdjust). Never below 0.
function scoreOf(id, problems, firsts) {
  const s = state[id];
  return Math.max(0, earnedOf(id, problems, firsts) + ((s && s.scoreAdjust) || 0));
}
// Money: every point the clan earns is also 1 money, plus whatever the admin adds or takes away by
// hand (moneyAdjust). Never below 0. Nothing can be bought with it yet.
function moneyOf(id, problems, firsts) {
  const s = state[id];
  return Math.max(0, earnedOf(id, problems, firsts) + ((s && s.moneyAdjust) || 0));   // the admin's point changes don't touch money
}
// Admin: add (or, with a negative amount, take away) money. Returns the new amount.
function addMoney(id, amount, problems) {
  const s = clanState(id);
  const before = moneyOf(id, problems);
  const delta = Math.max(-before, Math.round(Number(amount) || 0));   // can't go below 0
  s.moneyAdjust = (s.moneyAdjust || 0) + delta;
  persist('state');
  return moneyOf(id, problems);
}
// Admin, Board control: money / points / hints by hand. { amount } adds (negative takes away) or { set } sets it.
// Each one changes only itself; none goes below 0. Returns the new value.
function adjust(id, what, { amount, set }, problems) {
  const s = clanState(id);
  if (what === 'money') return addMoney(id, set != null ? set - moneyOf(id, problems) : amount, problems);
  if (what === 'points') {
    const now = scoreOf(id, problems), to = Math.max(0, set != null ? set : now + amount);
    s.scoreAdjust = to - earnedOf(id, problems);
    persist('state');
    return scoreOf(id, problems);
  }
  if (what === 'hints') {
    const to = Math.max(0, set != null ? set : hintsLeft(id) + amount);
    s.hintsUsed = HINTS_PER_CLAN - to;   // negative = extra hints given
    persist('state');
    return hintsLeft(id);
  }
  throw new Error('adjust: ' + what);
}

/* ---------- inventory ---------- */
// A team's bag: any number of entries { uid, name, kind: item|buff|debuff, desc, pic, qty, stats: [{name, value}],
// expiresAt (ms, null = permanent) }. Only the admin puts things in (the item catalogue comes later); an entry whose time
// has run out is dropped the next time anyone looks. The clock is wall time (it does not stop with the camp timer).
const INV_KINDS = ['item', 'buff', 'debuff'];
// effects the game acts on: curse = the team cannot change any code while it lasts; shield = eats the next debuff given
const INV_EFFECTS = ['', 'curse', 'shield'];
const INV_MAX = 60;
const PIC_OK = /^uploads\/[0-9a-f]{32}\.(png|jpe?g|gif|webp)$/;
function inventoryOf(id) {
  const s = state[id];
  if (!s || !s.inventory) return [];
  const now = Date.now();
  if (s.inventory.some((e) => e.expiresAt && e.expiresAt <= now)) { s.inventory = s.inventory.filter((e) => !e.expiresAt || e.expiresAt > now); persist('state'); }
  return s.inventory;
}
// Checks one entry from the admin; returns { entry } or { error }. `minutes`: undefined = keep the time, '' / null = permanent.
function cleanItem(raw, old) {
  const r = raw || {}, str = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
  const name = str(r.name, 40);
  if (!name) return { error: 'The item needs a name.' };
  if (!INV_KINDS.includes(r.kind)) return { error: 'Kind must be item, buff or debuff.' };
  const qty = Number(r.qty == null ? 1 : r.qty);
  if (!Number.isInteger(qty) || qty < 1 || qty > 999) return { error: 'Quantity: a whole number from 1 to 999.' };
  const pic = str(r.pic, 80);
  if (pic && !PIC_OK.test(pic)) return { error: 'Picture: leave empty or use an uploaded picture path (uploads/…).' };
  const stats = [];
  for (const x of Array.isArray(r.stats) ? r.stats.slice(0, 10) : []) {
    const n = str(x && x.name, 24), v = Number(x && x.value);
    if (!n) continue;
    if (!Number.isFinite(v) || Math.abs(v) > 1e6) return { error: `Stat “${n}” needs a number.` };
    stats.push({ name: n, value: v });
  }
  const effect = r.effect === undefined && old ? old.effect || '' : String(r.effect || '');
  if (!INV_EFFECTS.includes(effect)) return { error: 'Unknown effect.' };
  let expiresAt = old ? old.expiresAt || null : null;
  if (r.minutes !== undefined) {
    if (r.minutes === '' || r.minutes === null) expiresAt = null;
    else {
      const m = Number(r.minutes);
      if (!Number.isFinite(m) || m <= 0 || m > 1e5) return { error: 'Time: minutes above 0, or empty for no limit.' };
      expiresAt = Date.now() + Math.round(m * 60000);
    }
  }
  return { entry: { uid: old ? old.uid : Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name, kind: r.kind, desc: str(r.desc, 400), pic, qty, stats, expiresAt, effect } };
}
// Add (no uid) or change (uid) one entry. Returns { items } or { error }.
function putItem(id, raw) {
  const s = clanState(id), list = inventoryOf(id);
  const old = raw && raw.uid ? list.find((e) => e.uid === raw.uid) : null;
  if (raw && raw.uid && !old) return { error: 'That item is gone (it may have just run out).' };
  if (!old && list.length >= INV_MAX) return { error: `The bag is full (${INV_MAX}).` };
  const c = cleanItem(raw, old);
  if (c.error) return c;
  // a new debuff hits a shield first: one shield is used up and the debuff never lands
  const shield = !old && c.entry.kind === 'debuff' && list.find((e) => e.effect === 'shield');
  if (shield) {
    s.inventory = shield.qty > 1 ? list.map((e) => (e === shield ? { ...e, qty: e.qty - 1 } : e)) : list.filter((e) => e !== shield);
    persist('state');
    return { items: s.inventory, blocked: true };
  }
  // blocks stack: a new timed block starts when the team's current one ends (two 1-minute sandstorms = 2 minutes)
  const until = !old && c.entry.effect === 'curse' && c.entry.expiresAt ? curseUntil(id) : 0;
  if (until > Date.now() && until !== Infinity) c.entry.expiresAt += until - Date.now();
  s.inventory = old ? list.map((e) => (e === old ? c.entry : e)) : [...list, c.entry];
  persist('state');
  return { items: s.inventory };
}
// when the team's curse ends (ms), 0 = not cursed; a curse with no time limit lasts until the admin removes it
function curseUntil(id) {
  const c = inventoryOf(id).filter((e) => e.effect === 'curse');
  return c.length ? Math.max(...c.map((e) => e.expiresAt || Infinity)) : 0;
}
/* ---------- upgrades: permanent levels the admin gives a team (only the dice for now) ---------- */
// dice: 0 normal, 1 a better chance of 6, 2 a proper (fair) die. Board control picks the odds from the level.
const UPGRADES = { dice: 2 };   // name -> highest level
const upgradesOf = (id) => ({ dice: 0, ...((state[id] && state[id].upgrades) || {}) });
function setUpgrade(id, name, level) {
  if (!(name in UPGRADES)) return { error: 'No such upgrade.' };
  if (!Number.isInteger(level) || level < 0 || level > UPGRADES[name]) return { error: `Level 0 to ${UPGRADES[name]}.` };
  const s = clanState(id);
  s.upgrades = { ...(s.upgrades || {}), [name]: level };
  persist('state');
  return { upgrades: upgradesOf(id) };
}
function removeItem(id, uid) {
  const s = clanState(id), before = inventoryOf(id);
  s.inventory = before.filter((e) => e.uid !== uid);
  persist('state');
  return { items: s.inventory, removed: before.length - s.inventory.length };
}
const better = (a, b) => !b || !b.total || a.passed / a.total >= b.passed / b.total;

/* ---------- submit ---------- */
// Keeps the best progress, each test set's best (sets = { team, p1, p2 } -> { passed, total })
// and the FIRST time the clan cleared the mission.
function recordSubmit(id, pid, passed, total, accepted, sets = {}) {
  const s = clanState(id);
  if (total > 0 && better({ passed, total }, s.progress[pid])) {
    // progressAt = when the team FIRST reached its best score (the leaderboard's tiebreaker); only a strictly better result moves it
    const cur = s.progress[pid];
    if (!cur || !cur.total || passed / total > cur.passed / cur.total) (s.progressAt ||= {})[pid] = new Date().toISOString();
    s.progress[pid] = { passed, total };
  }
  const mine = ((s.suites ||= {})[pid] ||= {});
  for (const [suite, r] of Object.entries(sets)) {
    // marks = one symbol per hidden test of that best result ("PPF-T"), shown on the mission's leaderboard
    if (r && r.total > 0 && better(r, mine[suite])) mine[suite] = { passed: r.passed, total: r.total, ...(r.result ? { marks: String(r.result).slice(0, 300) } : {}) };
  }
  if (accepted && !s.solved[pid]) s.solved[pid] = new Date().toISOString();
  persist('state');
}

// The clan's best result per test set of a mission ({ team|p1|p2|s1..: { passed, total } }); the maze mission uses s1..sN.
const suitesOf = (id, pid) => ((state[id] && state[id].suites && state[id].suites[pid]) || {});
const hintRevealed = (id, pid, scope) => !!(state[id] && state[id].revealed && state[id].revealed[`${pid}:${scope}`]);

/* ---------- hints: one pool per clan; a revealed hint is open to the whole clan ---------- */
const hintKey = (pid, scope) => `${pid}:${scope}`;
const hintsLeft = (id) => Math.max(0, HINTS_PER_CLAN - (clanState(id).hintsUsed || 0));
// Returns true when the clan may see this hint (already revealed, or a hint was spent on it now).
function useHint(id, pid, scope) {
  const s = clanState(id);
  if (s.revealed[hintKey(pid, scope)]) return true;
  if (hintsLeft(id) <= 0) return false;
  s.hintsUsed = (s.hintsUsed || 0) + 1;
  s.revealed[hintKey(pid, scope)] = new Date().toISOString();
  persist('state');
  return true;
}

/* ---------- shared code: last save wins, per box ---------- */
function getCode(id, pid) {
  return (code[id] && code[id][pid]) || {};
}
function putCode(id, pid, slot, text) {
  const forClan = (code[id] ||= {});
  const forProblem = (forClan[pid] ||= {});
  const v = Math.max(Date.now(), ((forProblem[slot] && forProblem[slot].v) || 0) + 1);
  forProblem[slot] = { code: text, v };
  persist('code');
  return v;
}

/* ---------- co-op parts: who in the clan is Player 1 / Player 2 of each problem ---------- */
// state[clan].roles[pid] = { p1: { u: username, name }, p2: { ... } }  (saved)
// lastSeen: when the part's owner last had the problem open (memory only; their page checks in every 2 s).
// A part whose owner has been away for AWAY_MS can be freed by a teammate (its code is kept).
const PARTS = ['p1', 'p2'];
const AWAY_MS = Number(process.env.PART_AWAY_MS) || 5 * 60 * 1000;   // (PART_AWAY_MS only for testing)
const lastSeen = new Map();   // "clan:pid:part" -> ms
const startedAt = Date.now();
const seenKey = (id, pid, part) => `${id}:${pid}:${part}`;
const rolesOf = (id, pid) => ((clanState(id).roles ||= {})[pid] ||= {});

function roleOf(id, pid, username) {
  const r = state[id] && state[id].roles && state[id].roles[pid];
  if (!r) return null;
  return PARTS.find((p) => r[p] && r[p].u === username) || null;
}
// What the page shows: { p1: { username, name, away, awayMin } | null, p2: ... }
function rolesFor(id, pid) {
  const r = (state[id] && state[id].roles && state[id].roles[pid]) || {};
  const out = {};
  for (const p of PARTS) {
    if (!r[p]) { out[p] = null; continue; }
    const idle = Date.now() - (lastSeen.get(seenKey(id, pid, p)) || startedAt);
    out[p] = { username: r[p].u, name: r[p].name, away: idle >= AWAY_MS, awayMin: Math.floor(idle / 60000) };
  }
  return out;
}
// The owner's page checked in.
function touchRole(id, pid, username) {
  const part = roleOf(id, pid, username);
  if (part) lastSeen.set(seenKey(id, pid, part), Date.now());
}
// Giving up a part wipes its code back to the starter, for the whole clan.
function wipePart(id, pid, part, starter) {
  putCode(id, pid, part, starter);
}
// Take a free part. Taking the other part gives up (and wipes) the one you had.
// Returns null, or an error message.
function takeRole(id, pid, user, part, starters) {
  if (!PARTS.includes(part)) return 'Unknown part.';
  const r = rolesOf(id, pid);
  if (r[part] && r[part].u !== user.username) return `${part === 'p1' ? 'Player 1' : 'Player 2'} is already taken by ${r[part].name}.`;
  const had = roleOf(id, pid, user.username);
  if (had === part) return null;
  if (had) { delete r[had]; wipePart(id, pid, had, starters[had]); }
  r[part] = { u: user.username, name: user.name };
  lastSeen.set(seenKey(id, pid, part), Date.now());
  persist('state');
  return null;
}
function leaveRole(id, pid, user, starters) {
  const had = roleOf(id, pid, user.username);
  if (!had) return 'You have no part on this problem.';
  delete rolesOf(id, pid)[had];
  wipePart(id, pid, had, starters[had]);
  persist('state');
  return null;
}
// A teammate frees a part whose owner has been away for 5 minutes. The code stays for whoever takes it next.
function freeRole(id, pid, part) {
  const r = rolesOf(id, pid);
  if (!r[part]) return null;
  const idle = Date.now() - (lastSeen.get(seenKey(id, pid, part)) || startedAt);
  if (idle < AWAY_MS) return `${r[part].name} is still working on this part.`;
  delete r[part];
  persist('state');
  return null;
}

/* ---------- what a clan member's browser needs ---------- */
function stateFor(id, problems) {
  const firsts = firstClears(problems);
  const firstClan = Object.fromEntries(Object.entries(firsts).map(([pid, t]) => [pid, clanIdOf(t.id)]));   // the pages show the first CLAN
  if (!id) return { clan: null, firsts: firstClan };
  const s = clanState(id);
  const ids = new Set(problems.map((p) => p.id));
  return {
    clan: clanIdOf(id), team: id.slice(-1), teamId: id,
    score: scoreOf(id, problems, firsts),
    money: moneyOf(id, problems, firsts),
    solved: Object.keys(s.solved).filter((pid) => ids.has(pid)),
    progress: s.progress,
    suites: s.suites || {},
    resetAt: s.resetAt || 0,
    started: Object.keys(code[id] || {}).filter((pid) => ids.has(pid)),
    hintsLeft: hintsLeft(id),
    inventory: inventoryOf(id),
    upgrades: upgradesOf(id),
    revealed: Object.keys(s.revealed),
    firsts: firstClan,
  };
}

/* ---------- leaderboard of one mission ---------- */
// All 12 teams ranked by the share of hidden tests passed in their best Submit (the co-op rule applies: a player with 0 own passes = 0),
// ties broken by who reached that result first. Teams with nothing yet are listed at the bottom.
function leaderboard(problem, problems) {
  const firsts = firstClears(problems);
  const rows = TEAMS.map((t, i) => {
    const s = state[t.id] || blank();
    const best = s.progress[problem.id];
    const su = (s.suites && s.suites[problem.id]) || {};
    let pct = best && best.total > 0 ? best.passed / best.total : 0;
    if (problem.difficulty === 'special') pct = s.solved[problem.id] ? 1 : 0;
    const blocked = problem.mode === 'coop' && !problem.engine
      && ((su.p1 && su.p1.total > 0 && su.p1.passed < 1) || (su.p2 && su.p2.total > 0 && su.p2.passed < 1));
    if (blocked) pct = 0;
    const pts = problem.difficulty === 'special' ? (s.solved[problem.id] ? specialPoints(firsts[problem.id].at, s.solved[problem.id]) : 0)
      : s.solved[problem.id] ? (POINTS[problem.difficulty] || 0) : Math.floor(((POINTS[problem.difficulty] || 0) * (best ? best.passed : 0)) / ((best && best.total) || 1));
    const at = pct > 0 ? ((s.progressAt && s.progressAt[problem.id]) || s.solved[problem.id] || null) : null;
    return {
      id: t.id, clan: t.clan, team: t.team, name: t.name, thai: t.thai, color: t.color,
      pct, points: blocked ? 0 : pts, solved: !!s.solved[problem.id], at, blocked, order: i,
      team_tests: su.team || best || null, p1: su.p1 || null, p2: su.p2 || null,
      stages: problem.engine ? Object.keys(su).filter((k) => /^s\d+$/.test(k)).length : undefined,
    };
  });
  rows.sort((a, b) => (b.pct - a.pct) || (a.at && b.at ? (a.at < b.at ? -1 : a.at > b.at ? 1 : 0) : a.at ? -1 : b.at ? 1 : 0) || (a.order - b.order));
  rows.forEach((r, i) => { r.rank = r.pct > 0 ? i + 1 : null; delete r.order; });
  return rows;
}

// Cleared special missions, for the pop-up and the countdown above the mission's board node.
function specialEvents(problems, now = Date.now()) {
  const firsts = firstClears(problems);
  return problems.filter((p) => firsts[p.id]).map((p) => ({
    node: p.node || '',
    seconds: Math.max(0, Math.ceil((Date.parse(firsts[p.id].at) + SPECIAL_DECAY_MS - now) / 1000)),
    clears: TEAMS.filter((t) => state[t.id] && state[t.id].solved[p.id]).map((t) => ({
      key: `${p.id}:${t.id}:${state[t.id].solved[p.id]}`, name: t.name, color: t.color, points: specialPoints(firsts[p.id].at, state[t.id].solved[p.id]),
    })),
  }));
}

/* ---------- admin ---------- */
function overview(problems) {
  const firsts = firstClears(problems);
  const ids = new Set(problems.map((p) => p.id));
  return {
    points: { ...POINTS, specialFirst: SPECIAL_FIRST, specialFloor: SPECIAL_FLOOR, specialMinutes: SPECIAL_DECAY_MS / 60000 },
    hintsPerClan: HINTS_PER_CLAN,
    clans: TEAMS.map((c) => {
      const s = state[c.id] || blank();
      return {
        ...c,
        score: scoreOf(c.id, problems, firsts),
        money: moneyOf(c.id, problems, firsts),
        cleared: Object.keys(s.solved).filter((pid) => ids.has(pid)).length,
        hintsLeft: Math.max(0, HINTS_PER_CLAN - (s.hintsUsed || 0)),
        inventory: inventoryOf(c.id),
        upgrades: upgradesOf(c.id),
        // every mission the team has started or cleared: what the admin's team panel lists
        missionList: problems.filter((p) => s.solved[p.id] || (s.progress[p.id] && s.progress[p.id].passed > 0)).map((p) => {
          const g = s.progress[p.id] || {};
          return { id: p.id, name: p.name, difficulty: p.difficulty, solved: !!s.solved[p.id], passed: g.passed || 0, total: g.total || 0 };
        }),
        firsts: Object.keys(firsts).filter((pid) => firsts[pid].id === c.id),
      };
    }),
    missions: problems.length,
  };
}
// resetAt tells the students' browsers that a reset happened, so they drop their own saved copy of
// the code too (otherwise the editor would send it straight back to the server).
function reset(id) {
  state[id] = { ...blank(), resetAt: Date.now() };
  delete code[id];
  persist('state');
  persist('code');
}
// Every clan back to the start: cleared missions, scores, hints and all saved code.
function resetAll() {
  const now = Date.now();
  state = {};
  for (const c of TEAMS) state[c.id] = { ...blank(), resetAt: now };
  code = {};
  persist('state');
  persist('code');
}
const resetAtOf = (id) => (state[id] && state[id].resetAt) || 0;

module.exports = {
  specialPoints, specialEvents,
  CLANS, TEAMS, CODE_SLOTS, load, clanOf, teamOf, recordSubmit, suitesOf, hintRevealed, useHint, hintsLeft, getCode, putCode, stateFor, leaderboard, overview, reset, resetAll, resetAtOf, addMoney, adjust, inventoryOf, putItem, removeItem, curseUntil, upgradesOf, setUpgrade,
  roleOf, rolesFor, touchRole, takeRole, leaveRole, freeRole,
};
