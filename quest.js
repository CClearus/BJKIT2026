// "quest" missions (engine: 'quest'): no code. Three seats: Player 1 and Player 2 each get their own guard's clues
// (some of them lies); Player 3 sees no clues and sends the one number answer of each sub-problem.
// Nothing is shown until all three seats are taken; sub-problem N opens when N-1 is answered; each wrong answer
// locks the answer button for a flat 15 s.
// problem.quest = { guards, rules, outro, stages: [{ title, story, p1: { task }, p2: { task }, answer }] }
// Progress is kept in clans.suites as s1, s2 ... Self-check: node quest.js
const PARTS = ['p1', 'p2'];
const WAITS = [15];   // seconds after any wrong answer, always the same
const MAX_STAGES = 10;

const stagesOf = (p) => (p && p.engine === 'quest' && p.quest && Array.isArray(p.quest.stages) ? p.quest.stages : []);
// digits only after dropping spaces and commas ("1,200" = "1200"); leading zeros count ("00101")
const norm = (v) => String(v ?? '').replace(/[\s,]/g, '').slice(0, 40);

function validate(q) {
  if (!q || !Array.isArray(q.stages) || !q.stages.length || q.stages.length > MAX_STAGES) return `A quest needs 1 to ${MAX_STAGES} stages.`;
  for (const [i, s] of q.stages.entries()) {
    for (const part of PARTS) if (!s || !s[part] || !String(s[part].task || '').trim()) return `Stage ${i + 1}: ${part} has no clues.`;
    if (!/^-?\d+$/.test(norm(s.answer))) return `Stage ${i + 1}: the answer must be a whole number.`;
  }
  return null;
}

const done = (suites, n) => !!(suites['s' + n] && suites['s' + n].passed);
const locked = (suites, n) => n > 1 && !done(suites, n - 1);
const passedCount = (stages, suites) => stages.filter((x, i) => done(suites, i + 1)).length;

// part = whose clues this viewer gets ('p1' | 'p2' | null). open = the viewer may see the mission (all seats taken).
// debug (the admin testing alone): every sub-problem is open and a wrong answer does not lock
function view(p, { part, open, suites, debug }) {
  const stages = stagesOf(p);
  const out = { name: p.name, number: p.number, difficulty: p.difficulty, open, stageCount: stages.length, guards: (p.quest && p.quest.guards) || {}, stages: [] };
  if (!open) return out;
  const all = passedCount(stages, suites) === stages.length;
  return {
    ...out,
    story: p.statement || '', rules: p.quest.rules || '', outro: all ? p.quest.outro || '' : '', cleared: all,
    stages: stages.map((s, i) => {
      const n = i + 1, passed = done(suites, n);
      if (!debug && locked(suites, n)) return { n, locked: true, passed: false };
      return {
        n, locked: false, passed, title: s.title || '', story: s.story || '',
        task: PARTS.includes(part) ? s[part].task : '',
        ...(passed ? { answer: norm(s.answer) } : {}),   // only sent back once it has been got right
      };
    }),
  };
}

const waiting = new Map();   // "team:problem:stage" -> { until, wrong }
const waitLeft = (key, now = Date.now()) => Math.max(0, Math.ceil((((waiting.get(key) || {}).until || 0) - now) / 1000));

// answerer = this viewer holds the Player 3 seat. -> { error, status } or { correct, wait?, sets, passed, total, cleared }
function answer(p, { team, answerer, stage, value, suites, debug, now = Date.now() }) {
  const stages = stagesOf(p), n = Math.round(Number(stage)), s = stages[n - 1];
  if (!s) return { status: 400, error: 'Unknown stage.' };
  if (!answerer) return { status: 403, error: 'Only Player 3 can answer.' };
  if (!debug && locked(suites, n)) return { status: 403, error: 'This stage is still locked. Clear the one before it first.' };
  const total = stages.length, before = passedCount(stages, suites);
  if (done(suites, n)) return { correct: true, sets: {}, passed: before, total, cleared: before === total };
  const key = `${team}:${p.id}:${n}`;
  if (!debug && waitLeft(key, now)) return { status: 429, error: `Wait ${waitLeft(key, now)} seconds before answering again.`, wait: waitLeft(key, now) };
  const got = norm(value);
  if (!got) return { status: 400, error: 'Type a number first.' };
  if (got !== norm(s.answer)) {
    if (debug) return { correct: false, wait: 0, sets: {}, passed: before, total, cleared: false };
    const wrong = ((waiting.get(key) || {}).wrong || 0) + 1, wait = WAITS[Math.min(wrong, WAITS.length) - 1];
    waiting.set(key, { until: now + wait * 1000, wrong });
    return { correct: false, wait, sets: {}, passed: before, total, cleared: false };
  }
  return { correct: true, stageCleared: true, sets: { ['s' + n]: { passed: 1, total: 1 } }, passed: before + 1, total, cleared: before + 1 === total };
}

const waitsFor = (p, team) => Object.fromEntries(stagesOf(p).map((s, i) => [i + 1, waitLeft(`${team}:${p.id}:${i + 1}`)]));

module.exports = { stagesOf, validate, view, answer, waitsFor };

if (require.main === module) {
  const assert = require('assert');
  const p = { id: 'x', engine: 'quest', quest: { stages: ['01', '1200'].map((a) => ({ p1: { task: 'one' }, p2: { task: 'two' }, answer: a })) } };
  const suites = {};
  const go = (stage, value, now, answerer = true) => { const r = answer(p, { team: 't', answerer, stage, value, suites, now }); Object.assign(suites, r.sets); return r; };
  assert.strictEqual(validate(p.quest), null);
  assert.ok(validate({ stages: [{ p1: { task: 'a' }, p2: { task: 'b' }, answer: 'x' }] }));
  assert.strictEqual(view(p, { part: 'p1', open: false, suites }).stages.length, 0);          // nothing before all are in
  assert.strictEqual(view(p, { part: 'p1', open: true, suites }).stages[0].task, 'one');
  assert.strictEqual(view(p, { part: null, open: true, suites }).stages[0].task, '');         // Player 3 gets no clues
  assert.ok(!/one|two|1200/.test(JSON.stringify(view(p, { part: null, open: true, suites }))));
  assert.strictEqual(go(1, '01', 0, false).status, 403);
  assert.strictEqual(go(2, '1200', 0).status, 403);
  assert.strictEqual(go(1, '1', 1000).wait, 15);                                             // leading zero matters
  assert.strictEqual(go(1, '01', 10000).status, 429);
  assert.strictEqual(go(1, '2', 31001).wait, 15);
  assert.strictEqual(go(1, '2', 91002).wait, 15);
  assert.strictEqual(go(1, '2', 211003).wait, 15);
  assert.strictEqual(go(1, ' 0 1', 331004).stageCleared, true);
  assert.strictEqual(go(2, '1,200', 0).cleared, true);
  assert.strictEqual(answer(p, { team: 'd', answerer: true, stage: 2, value: '9', suites: {}, debug: true }).wait, 0);
  console.log('quest.js ok');
}
