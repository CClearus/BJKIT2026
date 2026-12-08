'use strict';
// Team A / Team B of every clan on the board. Each team is one pawn ("team card") on the Unity board.
// Saved in data/board-teams.json: { "<clan>-a": { node, from }, "<clan>-b": { ... } }.
// node = board node id (n01...), from = the node it arrived from (so it never turns back), as in data/board.json.
const fs = require('fs');
const path = require('path');
const live = require('./live');

const TEAMS = ['a', 'b'];
let file = '';
let clanIds = [];
let nodeIds = new Set();
let labels = {};   // node id -> player-facing name (Saloon, the stations, the specials)
let start = 'n53';
let state = {};

let boardFile = '', boardStamp = 0;
let specialNodes = [];   // [{ id, label }] the yellow nodes of the current board
let baseNodes = [];      // nodes as Unity exported them: { id, type, label, links, x, z }

// Admin map edits on top of Unity's board.json (Unity rewrites board.json on every scene save, so edits live apart):
// data/board-edits.json = { "<node id>": { type, label?, warpTo?, warpCost? } }
let editsFile = '';
let edits = {};
const EDITABLE = ['normal', 'event', 'shop', 'warp'];   // specials and the start stay as Unity has them
const LOCKED = ['special', 'start'];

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
    baseNodes = (b.nodes || []).map((n) => ({ id: n.id, type: n.type, label: n.label || '', links: n.links || [], x: n.x, z: n.z }));
    boardStamp = st.mtimeMs;
  } catch { /* half-written file: try again on the next request */ }
}

function load(dataDir, ids) {
  file = path.join(dataDir, 'board-teams.json');
  boardFile = path.join(dataDir, 'board.json');
  clanIds = ids;
  editsFile = path.join(dataDir, 'board-edits.json');
  readBoard();
  try { state = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { state = {}; }
  try { edits = JSON.parse(fs.readFileSync(editsFile, 'utf8')); } catch { edits = {}; }
}

// a node as it plays now: Unity's node with the admin's edit on top (an edit on a node Unity removed is ignored)
function merged(n) {
  const e = !LOCKED.includes(n.type) && edits[n.id];
  const type = e ? e.type : n.type;
  const out = { id: n.id, type, baseType: n.type, label: (e && e.label != null ? e.label : n.label) || '', links: n.links, x: n.x, z: n.z };
  if (type === 'warp') { out.warpTo = (e && e.warpTo) || ''; out.warpCost = (e && e.warpCost) || 0; }
  return out;
}
function layout() { readBoard(); return { start, nodes: baseNodes.map(merged) }; }
const nodeOf = (id) => { const n = baseNodes.find((x) => x.id === id); return n ? merged(n) : null; };
// what Unity needs to colour the tokens: every node's type now
const nodeTypes = () => { readBoard(); return baseNodes.map((n) => ({ id: n.id, type: merged(n).type })); };

function saveEdits() {
  const tmp = editsFile + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(edits, null, 2));
  fs.renameSync(tmp, editsFile);
  live.emit('board');
}

// admin: change a node's type (normal / event / shop / warp), its name, and for a warp its target and price
function editNode(id, body) {
  readBoard();
  const n = baseNodes.find((x) => x.id === id);
  if (!n) return { error: 'No such node on the board.' };
  if (LOCKED.includes(n.type)) return { error: 'Specials and the start are set in Unity.' };
  const type = String(body.type || '');
  if (!EDITABLE.includes(type)) return { error: 'Type must be normal, event, shop or warp.' };
  const label = body.label == null ? null : String(body.label).trim().slice(0, 40);
  const e = { type };
  if (label !== null && label !== (n.label || '')) e.label = label;
  if (type === 'warp') {
    const to = String(body.warpTo || ''), cost = Number(body.warpCost);
    if (!baseNodes.some((x) => x.id === to) || to === id) return { error: 'Pick the node this warp sends teams to.' };
    if (!Number.isInteger(cost) || cost < 0 || cost > 100000) return { error: 'The warp price must be a whole number, 0 or more.' };
    e.warpTo = to; e.warpCost = cost;
  }
  if (type === n.type && !('label' in e) && type !== 'warp') delete edits[id];   // back to what Unity has
  else edits[id] = e;
  saveEdits();
  return { node: merged(n) };
}

// admin: send a team standing on a warp to its target (the caller charges the price first)
function warp(id) {
  const t = all().find((x) => x.id === id);
  if (!t) return { error: 'No such team.' };
  const n = nodeOf(t.node);
  if (!n || n.type !== 'warp' || !n.warpTo) return { error: 'This team is not on a warp.' };
  state[id] = { node: n.warpTo, from: '' };
  save();
  return { to: n.warpTo, cost: n.warpCost };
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
      const node = s.node || start, n = nodeOf(node);
      const row = { id: teamId(clan, t), clan, team: t.toUpperCase(), node, from: s.from || '', place: (n && n.label) || labels[node] || '' };
      if (n && n.type === 'warp' && n.warpTo) { const to = nodeOf(n.warpTo); row.warp = { to: n.warpTo, cost: n.warpCost, place: (to && to.label) || '' }; }
      out.push(row);
    }
  }
  return out;
}

function save() {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2));
  fs.renameSync(tmp, file);
  live.emit('board');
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

module.exports = { load, all, startNode, move, reset, specials, layout, nodeOf, nodeTypes, editNode, warp };
