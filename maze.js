// "4D matrix": two players, two 2D mazes ("floors"), ONE clock.
//
// Each player writes   void step(int maze[H][W])   in C. Every 50 ms tick the judge hands each player their
// own floor as a matrix, calls step(), and reads the matrix back. The student moves their player (the 1)
// by editing the matrix directly; the judge only looks at where the 1 ended up and rebuilds everything else,
// so nothing but a legal one-cell move can change the floor.
//
// Tiles:  0 empty · 1 the player · 2 wall · 3 exit · even >= 4 pressure plate · odd >= 5 door.
// A door (code d) is open while the OTHER floor's player stands on plate d-1. So the two players must
// match their timing. A closed door shows up as its number; an open door shows up as 0.
// WIN: both players are standing on their exit in the SAME tick (so whoever is early has to wait), the code is
// within the stage's line limit, and it happens within the stage's tick limit.
//
// The two players run as two separate programs (one process each), so a player's code, globals and
// static variables are private, and the server never sends one player's code to the other.
//
// A problem opts in with  engine: 'maze'  and a  maze  field (see data/problems and tools/build-4d-matrix.js):
//   maze = { tickMs, stages: [ { title, intro, maxTicks, maxLines, maxMoves?,
//                                p1: { grid, task, starter, hint }, p2: { ... }, solution: { p1, p2 } } ] }
// "solution" is the admin's reference code and is never sent to players.

'use strict';
const fs = require('fs');
const fsp = fs.promises;
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const guard = require('./guard');

const EMPTY = 0, PLAYER = 1, WALL = 2, EXIT = 3;
const isPlate = (v) => v >= 4 && v % 2 === 0;
const isDoor = (v) => v >= 5 && v % 2 === 1;
const passable = (v) => v === EMPTY || v === EXIT || isPlate(v);   // what a player may step onto (as shown to them)
const PARTS = ['p1', 'p2'];
const IS_WIN = process.platform === 'win32';

/* ---------- floors ---------- */
function parseGrid(rows) {
  if (!Array.isArray(rows) || !rows.length) throw new Error('empty grid');
  const W = rows[0].length;
  let start = null;
  const tiles = rows.map((row, r) => {
    if (!Array.isArray(row) || row.length !== W) throw new Error('grid rows differ in length');
    return row.map((v, c) => {
      if (!Number.isInteger(v) || v < 0) throw new Error('bad tile');
      if (v === PLAYER) { if (start) throw new Error('two players on one floor'); start = [r, c]; return EMPTY; }
      return v;
    });
  });
  if (!start) throw new Error('no player (1) on the floor');
  return { H: rows.length, W, tiles, start };
}

class Sim {
  constructor(stage) {
    this.floor = PARTS.map((p) => parseGrid(stage[p].grid));
    this.pos = this.floor.map((f) => [...f.start]);
    this.moves = [0, 0];
  }
  tile(f, [r, c]) { return this.floor[f].tiles[r][c]; }
  // which door codes are open on floor f: door d is open while the other floor's player stands on plate d-1
  openDoors(f) {
    const o = 1 - f, open = [];
    const here = this.tile(o, this.pos[o]);
    if (isPlate(here)) open.push(here + 1);
    return open;
  }
  // the matrix floor f's player gets
  view(f) {
    const { tiles } = this.floor[f];
    const open = this.openDoors(f);
    const m = tiles.map((row) => row.map((v) => (isDoor(v) && open.includes(v) ? EMPTY : v)));
    m[this.pos[f][0]][this.pos[f][1]] = PLAYER;
    return m;
  }
  // reads what step() left in the matrix; applies a legal one-cell move, otherwise the player stays ("bump")
  apply(f, returned, shown) {
    const { H, W } = this.floor[f];
    let found = null, count = 0;
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (returned[r][c] === PLAYER) { count++; found = [r, c]; }
    const [pr, pc] = this.pos[f];
    if (count === 1 && found[0] === pr && found[1] === pc) return { moved: false, bump: false };
    if (count !== 1) return { moved: false, bump: true, why: 'There must be exactly one 1 (you) in the matrix.' };
    const dist = Math.abs(found[0] - pr) + Math.abs(found[1] - pc);
    if (dist !== 1) return { moved: false, bump: true, why: 'You can only move one cell (up, down, left or right) per tick.' };
    if (!passable(shown[found[0]][found[1]])) return { moved: false, bump: true, why: 'Blocked: you walked into a wall or a closed door.' };
    this.pos[f] = found;
    this.moves[f]++;
    return { moved: true, bump: false };
  }
}

/* ---------- the C program each player gets ---------- */
function prelude(H, W) {
  return `#define _POSIX_C_SOURCE 200809L
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#ifdef _WIN32
#include <io.h>
#define BJ_DUP _dup
#define BJ_DUP2 _dup2
#define BJ_FDOPEN _fdopen
#else
#include <unistd.h>
#define BJ_DUP dup
#define BJ_DUP2 dup2
#define BJ_FDOPEN fdopen
#endif
#define H ${H}
#define W ${W}
#define EMPTY 0
#define PLAYER 1
#define WALL 2
#define EXIT 3
`;
}
const RUNNER = `
int main(void) {
    /* the judge talks on a private copy of stdout: anything the student prints goes to stderr and is ignored */
    FILE *bj_out = BJ_FDOPEN(BJ_DUP(1), "w");
    BJ_DUP2(2, 1);
    static int bj_m[H][W];
    for (;;) {
        for (int r = 0; r < H; r++)
            for (int c = 0; c < W; c++)
                if (scanf("%d", &bj_m[r][c]) != 1) return 0;
        step(bj_m);
        for (int r = 0; r < H; r++)
            for (int c = 0; c < W; c++)
                fprintf(bj_out, c || r ? " %d" : "%d", bj_m[r][c]);
        fprintf(bj_out, "\\n");
        fflush(bj_out);
    }
}
`;

// Code length the way the problem counts it: lines with code, without #include lines, blank lines and comments.
function countLines(code) {
  const noBlock = String(code).replace(/\/\*[\s\S]*?\*\//g, '');
  return noBlock.split(/\r?\n/)
    .map((l) => l.replace(/\/\/.*$/, '').trim())
    .filter((l) => l && !/^#\s*include\b/.test(l)).length;
}

/* ---------- one running player program, talked to line by line ---------- */
class Runner {
  constructor(exe, cwd) {
    this.dead = false; this.buf = ''; this.waiter = null; this.stderr = ''; this.exit = null;
    this.child = spawn(...guard.command(exe, []), { cwd, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    this.child.stdout.on('data', (d) => { this.buf += d.toString('utf8'); if (this.buf.length > 1e6) this.buf = ''; this._pump(); });
    this.child.stderr.on('data', (d) => { if (this.stderr.length < 4000) this.stderr += d.toString('utf8').slice(0, 4000); });
    this.child.stdin.on('error', () => {});
    this.child.on('error', () => { this.dead = true; this._pump(); });
    this.child.on('close', (code, signal) => { this.dead = true; this.exit = { code, signal }; this._pump(); });
  }
  _pump() {
    if (!this.waiter) return;
    const i = this.buf.indexOf('\n');
    if (i >= 0) { const line = this.buf.slice(0, i); this.buf = this.buf.slice(i + 1); return this._done({ line }); }
    if (this.dead) this._done({ dead: true, exit: this.exit });
  }
  _done(v) { const w = this.waiter; this.waiter = null; clearTimeout(w.timer); w.resolve(v); }
  ask(line, timeoutMs) {
    return new Promise((resolve) => {
      if (this.dead) return resolve({ dead: true, exit: this.exit });
      this.waiter = { resolve, timer: setTimeout(() => { this.kill(); this._done({ timeout: true }); }, timeoutMs) };
      this.child.stdin.write(line + '\n');
      this._pump();
    });
  }
  kill() { try { this.child.kill('SIGKILL'); } catch {} }
}

const matrixLine = (m) => m.map((row) => row.join(' ')).join(' ');
function parseMatrix(line, H, W) {
  const nums = line.trim().split(/\s+/).map(Number);
  if (nums.length !== H * W || nums.some((n) => !Number.isInteger(n))) return null;
  const m = [];
  for (let r = 0; r < H; r++) m.push(nums.slice(r * W, (r + 1) * W));
  return m;
}

/* ---------- judging ---------- */
// deps: { runProcess, compilerPath, flags, libs, compileTimeoutMs, tidy }  (the server's own compiler plumbing)
function createJudge(deps) {
  const tidy = deps.tidy || ((s) => s);

  async function compile(dir, part, code, H, W) {
    const refused = guard.badSource(code);
    if (refused) return { error: refused };
    const sub = path.join(dir, part);
    await fsp.mkdir(sub, { recursive: true });
    await fsp.writeFile(path.join(sub, 'main.c'), prelude(H, W) + '#line 1 "main.c"\n' + code + '\n#line 1 "judge"\n' + RUNNER);
    const exe = path.join(sub, IS_WIN ? 'prog.exe' : 'prog');
    // -fno-diagnostics-show-caret: gcc would quote the physical source line, which is the judge's hidden prelude
    // (e.g. "#include <stdlib.h>") instead of the student's line; the line numbers (#line) are already the student's.
    const r = await deps.runProcess(deps.compilerPath(deps.compiler || 'gcc'), [...deps.flags, '-fno-diagnostics-show-caret', 'main.c', '-o', exe, ...deps.libs],
      { cwd: sub, timeoutMs: deps.compileTimeoutMs });
    if (r.error === 'not-found') return { setup: 'gcc was not found on the server.' };
    let text = r.timedOut ? 'Compilation timed out.' : tidy((r.stderr + r.stdout).split(sub + path.sep).join(''));
    // the judge's own runner code is not the student's business: drop its diagnostics
    const mainClash = /redefinition of 'main'|multiple definition of [`']main'/.test(text);
    // warnings about the judge's own code are dropped; an ERROR there (e.g. braces that do not match) is shown as "end of your code"
    text = text.split('\n').filter((l) => !/^judge:.*(warning|In function|At top level)/.test(l)).map((l) => l.replace(/^judge:\d+(:\d+)?/, 'end of your code')).join('\n');
    if (r.code !== 0 || !fs.existsSync(exe)) {
      let msg = text.trim() || 'Compile error.';
      if (mainClash) msg = "Your code has its own main(), but the judge already has one. Write only the step() function, without main().";
      // H, W, EMPTY, PLAYER, WALL and EXIT are macros the judge defines: using one as a variable or function name breaks the code
      if (/before numeric constant|expected identifier|expected declaration specifiers/.test(msg)) {
        // the names the student declares (int H, float W, ...), not the legitimate uses such as maze[H][W]
        const decl = /\b(?:int|long|short|char|float|double|unsigned|signed|const|static)\s+\*?\s*(H|W|EMPTY|PLAYER|WALL|EXIT)\b/g;
        const hit = Array.from(new Set(Array.from(code.matchAll(decl), (m) => m[1])));
        msg += hit.length
          ? `\nHint: ${hit.join(', ')} ${hit.length > 1 ? 'are fixed names' : 'is a fixed name'} given by the judge (${hit.length > 1 ? 'numbers' : 'a number'}), so ${hit.length > 1 ? 'they' : 'it'} cannot be used as ${hit.length > 1 ? 'variable names' : 'a variable name'}. Pick another name.`
          : `\nHint: H, W, EMPTY, PLAYER, WALL and EXIT are fixed names given by the judge (numbers): do not use them as variable or function names.`;
      }
      return { error: msg.replace(/\bmain\.c\b/g, 'step.c') };
    }
    const banned = await guard.badProgram(exe, deps.runProcess);
    if (banned) return { error: banned };
    return { exe, cwd: sub, warnings: text.trim().replace(/\bmain\.c\b/g, 'step.c') };
  }

  // Runs one stage with both players' code. Returns the full result (use viewFor() to cut it down per player).
  async function run(stage, codes) {
    const out = {
      outcome: 'fail', reason: null, ticks: 0, finished: [null, null],
      frames: [[], []],            // per floor, per tick: [row, col, openDoorBits, bump]
      errors: [null, null],        // per floor: { kind: 'compile'|'runtime'|'timeout'|'length', text }
      notes: [[], []],             // per floor: bump explanations (first few)
      maxTicks: stage.maxTicks,
    };
    // code length
    for (let f = 0; f < 2; f++) {
      const n = countLines(codes[PARTS[f]]);
      if (stage.maxLines && n > stage.maxLines) out.errors[f] = { kind: 'length', text: `Code too long: ${n} lines, this stage allows ${stage.maxLines}.` };
    }
    if (out.errors.some(Boolean)) { out.reason = 'length'; return out; }

    const sim = new Sim(stage);
    const dir = await fsp.mkdtemp(path.join(os.tmpdir(), 'maze-'));
    const runners = [null, null];
    try {
      const built = await Promise.all(PARTS.map((p, f) => compile(dir, p, codes[p], sim.floor[f].H, sim.floor[f].W)));
      for (let f = 0; f < 2; f++) {
        if (built[f].setup) { out.reason = 'setup'; out.errors[f] = { kind: 'compile', text: built[f].setup }; }
        else if (built[f].error) out.errors[f] = { kind: 'compile', text: built[f].error };
      }
      if (out.errors.some(Boolean)) { out.reason = out.reason || 'compile'; return out; }
      for (let f = 0; f < 2; f++) runners[f] = new Runner(built[f].exe, built[f].cwd);

      const bits = (f) => sim.openDoors(f).reduce((b, d) => b | (1 << d), 0);
      const frame = (f, bump) => [sim.pos[f][0], sim.pos[f][1], bits(f), bump ? 1 : 0];
      for (let f = 0; f < 2; f++) out.frames[f].push(frame(f, false));   // tick 0: the start

      const deadline = Date.now() + 25000;
      for (let t = 1; t <= stage.maxTicks; t++) {
        if (Date.now() > deadline) { out.reason = 'timeout'; out.errors.forEach((e, f) => { if (!e) out.errors[f] = { kind: 'timeout', text: 'The judge ran out of time.' }; }); break; }
        const shown = [0, 1].map((f) => sim.view(f));
        const answers = await Promise.all([0, 1].map((f) => runners[f].ask(matrixLine(shown[f]), t === 1 ? 2500 : 700)));
        let broke = false;
        const bumped = [false, false];
        for (let f = 0; f < 2; f++) {
          const a = answers[f];
          if (a.timeout) { out.errors[f] = { kind: 'timeout', text: `step() took too long on tick ${t} (an endless loop?). step() must finish quickly and return.` }; broke = true; continue; }
          if (a.dead) {
            const why = runners[f].exit && runners[f].exit.signal ? `signal ${runners[f].exit.signal}` : `exit code ${runners[f].exit ? runners[f].exit.code : '?'}`;
            out.errors[f] = { kind: 'runtime', text: `Your program stopped on tick ${t} (${why}). A crash, e.g. writing outside the matrix?` };
            broke = true; continue;
          }
          const m = parseMatrix(a.line, sim.floor[f].H, sim.floor[f].W);
          if (!m) { out.errors[f] = { kind: 'runtime', text: `Your program gave a broken answer on tick ${t}.` }; broke = true; continue; }
          const r = sim.apply(f, m, shown[f]);
          bumped[f] = r.bump;
          if (r.bump && r.why && out.notes[f].length < 3) out.notes[f].push(`tick ${t}: ${r.why}`);
        }
        out.ticks = t;
        const on = [0, 1].map((f) => sim.tile(f, sim.pos[f]) === EXIT);
        for (let f = 0; f < 2; f++) {
          if (on[f] && out.finished[f] == null) out.finished[f] = t;   // first time on the exit (for the messages)
          out.frames[f].push(frame(f, bumped[f]));
        }
        if (broke) { out.reason = 'runtime'; break; }
        if (on[0] && on[1] && !out.errors.some(Boolean)) { out.outcome = 'win'; break; }
        for (let f = 0; f < 2; f++) {
          if (stage.maxMoves && sim.moves[f] > stage.maxMoves) { out.errors[f] = { kind: 'moves', text: `Too many moves: this stage allows ${stage.maxMoves}.` }; broke = true; }
        }
        if (broke) { out.reason = 'moves'; break; }
      }
      if (out.outcome !== 'win' && !out.reason) out.reason = 'timeout';
      return out;
    } finally {
      for (const r of runners) if (r) r.kill();
      fsp.rm(dir, { recursive: true, force: true }).catch(() => {});
    }
  }

  return { run };
}

// What one player may see of a run: their own floor, their own errors, and only the outcome of the partner.
function viewFor(out, part) {
  const me = PARTS.indexOf(part), other = 1 - me;
  const myErr = out.errors[me], theirErr = out.errors[other];
  let message;
  if (out.outcome === 'win') message = `Both of you are on the exit at tick ${out.ticks}. Escaped!`;
  else if (myErr) message = myErr.kind === 'compile' ? 'Your code does not compile. Fix the error below and run again.' : myErr.text;
  else if (theirErr) message = theirErr.kind === 'compile' ? "Your partner's code does not compile yet."
    : theirErr.kind === 'length' ? "Your partner's code is longer than this stage allows."
    : "Your partner's program stopped.";
  else if (out.finished[me] != null && out.finished[other] == null) message = `You reached the exit, but your partner never got there. Both of you must be on the exit in the same tick.`;
  else if (out.finished[me] != null) message = `Both of you reached the exit, but not at the same moment. Whoever is early has to wait.`;
  else message = `Time ran out (${out.maxTicks} ticks) before both of you were on the exit.`;
  return {
    outcome: out.outcome, reason: out.reason, message, ticks: out.ticks, maxTicks: out.maxTicks,
    youFinished: out.finished[me], partnerFinished: out.finished[other] != null,
    error: myErr ? { kind: myErr.kind, text: myErr.text } : null,
    notes: out.notes[me],
    frames: out.frames[me],
  };
}

/* ---------- what the server shows / records ---------- */
const slotName = (part, n) => `${part}s${n}`;
const stagesOf = (problem) => (problem && problem.engine === 'maze' && problem.maze && Array.isArray(problem.maze.stages) ? problem.maze.stages : []);
// A stage flagged `free` is the practice stage: it is numbered 0, comes first, gives no points; the others are 1, 2, 3 ...
const numOf = (stages, i) => (stages[i].free ? 0 : stages.slice(0, i + 1).filter((s) => !s.free).length);
const stageByNum = (stages, n) => stages.find((_, i) => numOf(stages, i) === n);
const scoredCount = (stages) => stages.filter((s) => !s.free).length;
const stagePassed = (suites, n) => !!(suites && suites['s' + n] && suites['s' + n].passed >= 1);
const stageLocked = (stages, suites, n) => {   // a stage opens when the one before it (in order) is cleared
  const i = stages.findIndex((_, k) => numOf(stages, k) === n);
  return i > 0 && !stagePassed(suites, numOf(stages, i - 1));
};
const hintScope = (n, part) => `s${n}${part}`;

// A player's view of the mission: locked stages show only their title; without a part nothing of the floors is shown.
// ctx = { role: 'p1'|'p2'|null, suites, revealed: (scope) => bool }
function publicView(problem, ctx) {
  const m = problem.maze, role = ctx.role;
  return {
    id: problem.id, number: problem.number, name: problem.name, statement: problem.statement || '', rules: m.rules || '', tickMs: m.tickMs || 50,
    role, stageCount: scoredCount(m.stages),
    stages: m.stages.map((s, i) => {
      const n = numOf(m.stages, i);
      const base = { n, free: !!s.free, title: s.title, passed: stagePassed(ctx.suites, n), locked: stageLocked(m.stages, ctx.suites, n) };
      if (base.locked) return base;
      const out = { ...base, intro: s.intro || '', maxTicks: s.maxTicks, maxLines: s.maxLines || 0, maxMoves: s.maxMoves || 0 };
      if (role && s[role]) {
        const mine = s[role];
        const open = !!(mine.hint && ctx.revealed(hintScope(n, role)));
        Object.assign(out, { task: mine.task || '', grid: mine.grid, starter: mine.starter || '', hasHint: !!mine.hint, hintOpen: open });
        if (open) out.hint = mine.hint;
      }
      return out;
    }),
  };
}

// Checks a maze field (as typed in the admin page). Returns an error text, or '' when it is fine.
function validateMaze(m) {
  if (!m || typeof m !== 'object' || !Array.isArray(m.stages) || !m.stages.length) return 'maze.stages must be a list with at least one stage.';
  if (m.stages.length > 10) return 'A maze mission has at most 10 stages (a practice stage + 9).';
  if (m.stages.some((s, i) => s && s.free && i !== 0)) return 'Only the first stage can be the practice stage (free: true).';
  for (const [i, st] of m.stages.entries()) {
    const at = `Stage ${i + 1}: `;
    if (!st || typeof st !== 'object') return at + 'not an object.';
    if (!Number.isInteger(st.maxTicks) || st.maxTicks < 1 || st.maxTicks > 2000) return at + 'maxTicks must be a whole number from 1 to 2000.';
    if (st.maxLines != null && (!Number.isInteger(st.maxLines) || st.maxLines < 0)) return at + 'maxLines must be a whole number.';
    for (const part of PARTS) {
      const pp = st[part];
      if (!pp || typeof pp !== 'object') return at + `${part} is missing.`;
      try { parseGrid(pp.grid); } catch (e) { return at + `${part}.grid: ${e.message}.`; }
    }
  }
  return '';
}

// The team's third member (both Player parts are taken by the other two): both floors, both tasks and both players'
// current code, read-only. This exists for the maze mission only.
// ctx = { suites, codes: clans.getCode(team, id) }
function observerView(problem, ctx) {
  const m = problem.maze;
  return {
    id: problem.id, number: problem.number, name: problem.name, statement: problem.statement || '', rules: m.rules || '', tickMs: m.tickMs || 50,
    role: null, observer: true, stageCount: scoredCount(m.stages),
    stages: m.stages.map((s, i) => {
      const n = numOf(m.stages, i);
      const base = { n, free: !!s.free, title: s.title, passed: stagePassed(ctx.suites, n), locked: stageLocked(m.stages, ctx.suites, n) };
      if (base.locked) return base;
      const codeOf = (part) => { const c = (ctx.codes[slotName(part, n)] || {}).code; return c != null && c !== '' ? c : ((s[part] || {}).starter || ''); };
      return {
        ...base, intro: s.intro || '', maxTicks: s.maxTicks, maxLines: s.maxLines || 0, maxMoves: s.maxMoves || 0,
        tasks: { p1: (s.p1 || {}).task || '', p2: (s.p2 || {}).task || '' },
        grids: { p1: (s.p1 || {}).grid, p2: (s.p2 || {}).grid },
        codes: { p1: codeOf('p1'), p2: codeOf('p2') },
      };
    }),
  };
}

module.exports = { observerView, validateMaze, slotName, stagesOf, numOf, stageByNum, scoredCount, stagePassed, stageLocked, hintScope, publicView, createJudge, viewFor, countLines, parseGrid, Sim, PARTS, EMPTY, PLAYER, WALL, EXIT };
