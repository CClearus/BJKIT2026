'use strict';
// Team A / Team B of every clan on the board. Each team is one pawn ("team card") on the Unity board.
// Saved in data/board-teams.json: { "<clan>-a": { node, from }, "<clan>-b": { ... } }.
// node = board node id (n01...), from = the node it arrived from (so it never turns back), as in data/board.json.
const fs = require('fs');
const path = require('path');

const TEAMS = ['a', 'b'];
let file = '';
let clanIds = [];
let nodeIds = new Set();
let labels = {};   // node id -> player-facing name (Saloon, the stations, the specials)
let start = 'n53';
let state = {};

let boardFile = '', boardStamp = 0;
let specialNodes = [];   // [{ id, label }] the yellow nodes of the current board

// board.json is written by Unity (every scene save, or Tools > Board > Export board.json). Read it again whenever the file
// changes, so moving, removing or adding nodes in the editor reaches the server without a restart.
function readBoard() {
  let st;
  try { st = fs.statSync(boardFile); } catch { return; }   // no board.json yet: any id is accepted
  if (st.mtimeMs === boardStamp) return;
  try {
    const b = JSON.parse(fs.readFileSync(boardFile, 'utf8'));
    start = b.start || start;
    nodeIds = new Set((b.nodes || []).map((n) => n.id));
    labels = Object.fromEntries((b.nodes || []).filter((n) => n.label).map((n) => [n.id, n.label]));
    specialNodes = (b.nodes || []).filter((n) => n.type === 'special').map((n) => ({ id: n.id, label: n.label || n.id }));
    boardStamp = st.mtimeMs;
  } catch { /* half-written file: try again on the next request */ }
}

function load(dataDir, ids) {
  file = path.join(dataDir, 'board-teams.json');
  boardFile = path.join(dataDir, 'board.json');
  clanIds = ids;
  readBoard();
  try { state = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { state = {}; }
}
const specials = () => { readBoard(); return specialNodes; };

const startNode = () => { readBoard(); return start; };
const teamId = (clan, t) => `${clan}-${t}`;

// a team standing on a node that was removed from the board goes back to the start
const known = (id) => !nodeIds.size || nodeIds.has(id);
function all() {
  readBoard();
  const out = [];
  for (const clan of clanIds) {
    for (const t of TEAMS) {
      let s = state[teamId(clan, t)] || {};
      if (s.node && !known(s.node)) s = {};
      if (s.from && !known(s.from)) s = { node: s.node };
      out.push({ id: teamId(clan, t), clan, team: t.toUpperCase(), node: s.node || start, from: s.from || '', place: labels[s.node || start] || '' });
    }
  }
  return out;
}

function save() {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2));
  fs.renameSync(tmp, file);
}

function move(clan, id, node, from) {
  if (!TEAMS.some((t) => teamId(clan, t) === id)) return { error: 'Not your team.' };
  readBoard();
  if (nodeIds.size && (!nodeIds.has(node) || (from && !nodeIds.has(from)))) return { error: 'Unknown board node.' };
  state[id] = { node, from };
  save();
  return {};
}

function reset(clan) {
  for (const t of TEAMS) delete state[teamId(clan, t)];
  save();
  return {};
}

module.exports = { load, all, startNode, move, reset, specials };
