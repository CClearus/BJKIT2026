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

function load(dataDir, ids) {
  file = path.join(dataDir, 'board-teams.json');
  clanIds = ids;
  try {   // the board's graph (Unity: Tools > Board > Export board.json): used to check node ids
    const b = JSON.parse(fs.readFileSync(path.join(dataDir, 'board.json'), 'utf8'));
    start = b.start || start;
    nodeIds = new Set((b.nodes || []).map((n) => n.id));
    labels = Object.fromEntries((b.nodes || []).filter((n) => n.label).map((n) => [n.id, n.label]));
  } catch { /* no board.json yet: any id is accepted */ }
  try { state = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { state = {}; }
}

const startNode = () => start;
const teamId = (clan, t) => `${clan}-${t}`;

function all() {
  const out = [];
  for (const clan of clanIds) {
    for (const t of TEAMS) {
      const s = state[teamId(clan, t)] || {};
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

module.exports = { load, all, startNode, move, reset };
