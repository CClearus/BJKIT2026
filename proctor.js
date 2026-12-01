// Activity watch (anti-cheating hints). The play page reports events (tab/window away, PrintScreen, copy
// attempts, big pastes, dev tools); this keeps them per student in data/proctor.json and turns them into a
// suspicion score for the admin "Watch" page. The score is only a hint: an admin makes the call.

const fs = require('fs');
const path = require('path');

const MAX_EVENTS = 400;          // kept per student (oldest dropped)
const MAX_BATCH = 40;
const ONLINE_MS = 60 * 1000;     // heartbeat every ~20 s

let FILE;
let data = {};                   // username -> { events: [{t,type,ms,n,p}], seen, page, problem }
let dirty = false, timer = null;

function load(dataDir) {
  FILE = path.join(dataDir, 'proctor.json');
  try { data = JSON.parse(fs.readFileSync(FILE, 'utf8')) || {}; } catch { data = {}; }
}
function save() {
  if (!dirty || !FILE) return;
  dirty = false;
  fs.writeFile(FILE, JSON.stringify(data), () => {});
}
function touch() { dirty = true; if (!timer) timer = setTimeout(() => { timer = null; save(); }, 4000); }

// points for one event
function weight(e) {
  switch (e.type) {
    case 'away': { const s = (e.ms || 0) / 1000; return s < 5 ? 0 : s < 30 ? 1 : s < 120 ? 3 : 6; }
    case 'printscreen': return 5;
    case 'copy': return 2;
    case 'menu': return 1;
    case 'print': return 3;
    case 'paste': { const n = e.n || 0; return n >= 300 ? 6 : n >= 100 ? 3 : n >= 30 ? 1 : 0; }
    case 'devtools': return 4;
    default: return 0;
  }
}

const TYPES = new Set(['away', 'printscreen', 'copy', 'menu', 'print', 'paste', 'devtools', 'hb']);

function record(username, body) {
  const d = (data[username] ||= { events: [], seen: 0 });
  const now = Date.now();
  d.seen = now;
  if (body && typeof body.problem === 'string') d.problem = body.problem.slice(0, 60);
  const list = Array.isArray(body && body.events) ? body.events.slice(0, MAX_BATCH) : [];
  for (const e of list) {
    if (!e || !TYPES.has(e.type) || e.type === 'hb') continue;
    d.events.push({
      t: Math.min(now, Math.max(now - 3600e3, Number(e.t) || now)),
      type: e.type,
      ms: e.ms ? Math.min(8 * 3600e3, Math.max(0, Number(e.ms) | 0)) : undefined,
      n: e.n ? Math.min(1e6, Math.max(0, Number(e.n) | 0)) : undefined,
      p: typeof e.p === 'string' ? e.p.slice(0, 60) : undefined,
    });
  }
  if (d.events.length > MAX_EVENTS) d.events.splice(0, d.events.length - MAX_EVENTS);
  touch();
}

function summarize(username) {
  const d = data[username];
  const out = { score: 0, counts: {}, awayMs: 0, last: 0, seen: 0, online: false, problem: '' };
  if (!d) return out;
  out.seen = d.seen || 0;
  out.online = Date.now() - out.seen < ONLINE_MS;
  out.problem = d.problem || '';
  for (const e of d.events) {
    out.score += weight(e);
    out.counts[e.type] = (out.counts[e.type] || 0) + 1;
    if (e.type === 'away') out.awayMs += e.ms || 0;
    if (e.t > out.last) out.last = e.t;
  }
  out.level = out.score >= 25 ? 'high' : out.score >= 10 ? 'watch' : 'ok';
  return out;
}

function overview(roster) {
  return roster.map((s) => ({ ...s, ...summarize(s.username) }));
}
function detail(username) {
  const d = data[username];
  return { ...summarize(username), events: d ? d.events.slice().reverse().map((e) => ({ ...e, w: weight(e) })) : [] };
}
function clear(username) { if (username) delete data[username]; else data = {}; touch(); }

function saveSync() { if (dirty && FILE) { dirty = false; try { fs.writeFileSync(FILE, JSON.stringify(data)); } catch {} } }
process.on('exit', saveSync);
process.on('SIGINT', () => { saveSync(); process.exit(0); });
process.on('SIGTERM', () => { saveSync(); process.exit(0); });

module.exports = { load, record, overview, detail, clear, save };
