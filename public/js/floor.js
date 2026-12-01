// A 4D-matrix floor drawn as boxes (shared by maze.html and the admin preview).
// Floor.draw(g, m, base, cell, labels): m = the matrix to show, base = the floor as designed (to find the doors), cell = pixels per cell.
// labels (the practice stage): also write each number in its cell and the row numbers (left) and column numbers (top), counted from 0.
// Floor.size(grid, cell, labels) = the canvas size in CSS pixels (a margin is added for the row/column numbers when labelled).
// Empty = open, wall = grey block, you = bright block, exit = green, plate = small colour square, door = colour block (open = dashed outline).
(function () {
  const PAL = { 4: '#3b82f6', 5: '#3b82f6', 6: '#f59e0b', 7: '#f59e0b', 8: '#a855f7', 9: '#a855f7' };
  const isDoor = (v) => v >= 5 && v % 2 === 1;
  const margin = (cell, labels) => (labels ? Math.round(cell * .9) : 0);
  function size(grid, cell, labels) {
    return { w: grid[0].length * cell + margin(cell, labels) + 2, h: grid.length * cell + margin(cell, labels) + 2 };
  }
  function draw(g, m, base, cell, labels) {
    const css = getComputedStyle(document.documentElement);
    const text = css.getPropertyValue('--text').trim() || '#fff', ok = css.getPropertyValue('--ok').trim() || '#4ade80';
    const H = m.length, W = m[0].length, pad = Math.max(2, Math.round(cell * .12));
    const off = margin(cell, labels);
    g.clearRect(-1, -1, W * cell + off + 3, H * cell + off + 3);
    g.save(); g.translate(off, off);
    for (let i = 0; i < H; i++) for (let j = 0; j < W; j++) {
      const v = m[i][j], x = j * cell, y = i * cell;
      g.globalAlpha = 1;
      if (v === 2) { g.globalAlpha = .3; g.fillStyle = text; g.fillRect(x, y, cell, cell); }
      else if (v === 1) { g.fillStyle = text; g.fillRect(x + pad, y + pad, cell - 2 * pad, cell - 2 * pad); }
      else if (v === 3) { g.fillStyle = ok; g.fillRect(x + pad, y + pad, cell - 2 * pad, cell - 2 * pad); }
      else if (v >= 4 && v % 2 === 0) { g.fillStyle = PAL[v] || '#3b82f6'; const q = Math.round(cell * .3); g.fillRect(x + q, y + q, cell - 2 * q, cell - 2 * q); }
      else if (isDoor(v)) { g.fillStyle = PAL[v] || '#3b82f6'; g.fillRect(x + pad, y + pad, cell - 2 * pad, cell - 2 * pad); }
      g.globalAlpha = 1;
    }
    for (let i = 0; i < H; i++) for (let j = 0; j < W; j++) {   // an open door: a dashed outline where it stands
      const o = base[i][j];
      if (isDoor(o) && m[i][j] === 0) {
        g.strokeStyle = PAL[o] || '#3b82f6'; g.lineWidth = 2; g.setLineDash([4, 3]);
        g.strokeRect(j * cell + pad, i * cell + pad, cell - 2 * pad, cell - 2 * pad); g.setLineDash([]);
      }
    }
    g.strokeStyle = text; g.globalAlpha = .45; g.lineWidth = 1;
    for (let i = 0; i < H; i++) for (let j = 0; j < W; j++) g.strokeRect(j * cell + .5, i * cell + .5, cell, cell);
    g.globalAlpha = 1;
    if (labels) {
      g.font = `700 ${Math.round(cell * .44)}px JetBrains Mono, monospace`; g.textAlign = 'center'; g.textBaseline = 'middle';
      const bg = css.getPropertyValue('--bg').trim() || '#111', muted = css.getPropertyValue('--muted').trim() || '#aaa';
      for (let i = 0; i < H; i++) for (let j = 0; j < W; j++) {   // the number in every cell (dark on the white "you" block)
        g.fillStyle = m[i][j] === 1 ? bg : text;
        g.fillText(String(m[i][j]), j * cell + cell / 2, i * cell + cell / 2 + 1);
      }
      g.fillStyle = muted;
      for (let j = 0; j < W; j++) g.fillText(String(j), j * cell + cell / 2, -off / 2);
      for (let i = 0; i < H; i++) g.fillText(String(i), -off / 2, i * cell + cell / 2 + 1);
    }
    g.restore();
  }
  window.Floor = { draw, size };
})();
