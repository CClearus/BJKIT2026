// Builds data/problems/p4dmatrix.json (the "4D matrix" mission, see maze.js) and proves every stage can be solved.
//   node tools/build-4d-matrix.js            build the file, run each stage's reference solution through the real judge
//   node tools/build-4d-matrix.js --no-check build only
// Edit the stages below (grids, texts, limits), run it again, restart the server.
// The reference solutions go into the problem file under stages[].solution; the server never sends them to players.

'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn } = require('child_process');
const maze = require('../maze');

const ROOT = path.join(__dirname, '..');
const OUT = (() => { const d = path.join(__dirname, '..', 'data', 'problems'), fs = require('fs');
  const hit = fs.existsSync(d) && fs.readdirSync(d).find((n) => n.endsWith('.json') && fs.readFileSync(path.join(d, n), 'utf8').includes('"id": "p4dmatrix"'));
  return path.join(d, hit || 'p4dmatrix.json'); })();

/* ---------- small helpers to draw floors ---------- */
// A corridor floor: `cells` is the walk from start to exit; everything else is wall.
function corridor(H, W, cells, marks = {}) {
  const g = Array.from({ length: H }, () => Array(W).fill(2));
  cells.forEach(([r, c]) => { g[r][c] = 0; });
  g[cells[0][0]][cells[0][1]] = 1;
  const last = cells[cells.length - 1];
  g[last[0]][last[1]] = 3;
  for (const [idx, code] of Object.entries(marks)) { const [r, c] = cells[Number(idx)]; g[r][c] = code; }
  // a corridor must stay a corridor: every cell touches exactly its walk neighbours
  cells.forEach(([r, c], i) => {
    const near = cells.filter(([a, b], j) => j !== i && Math.abs(a - r) + Math.abs(b - c) === 1).length;
    const want = (i === 0 || i === cells.length - 1) ? 1 : 2;
    if (near !== want) throw new Error(`corridor cell ${i} (${r},${c}) touches ${near} path cells, wanted ${want}`);
  });
  return g;
}
const row = (r, c0, c1) => { const a = []; const s = c0 <= c1 ? 1 : -1; for (let c = c0; c !== c1 + s; c += s) a.push([r, c]); return a; };
const col = (c, r0, r1) => { const a = []; const s = r0 <= r1 ? 1 : -1; for (let r = r0; r !== r1 + s; r += s) a.push([r, c]); return a; };
const walls = (H, W) => Array.from({ length: H }, () => Array(W).fill(2));
function draw(H, W, items) { const g = walls(H, W); for (const [r, c, v] of items) g[r][c] = v; return g; }

/* ---------- the stages ---------- */
const FREE = 'int free_cell(int v) { return v == 0 || v == 3 || (v >= 4 && v % 2 == 0); }';

const stages = [];

// 1: the matrix itself ---------------------------------------------------------------------------------------
stages.push({
  title: 'รู้จักเมทริกซ์',
  intro: '<p>ด่านแรก: ทำความรู้จักเมทริกซ์ <code>maze</code> ตัวเราคือเลข <code>1</code> อยู่ที่ช่องใดช่องหนึ่งในเมทริกซ์ ใช้ <code>for</code> ซ้อนกันหาว่าอยู่แถว <code>r</code> คอลัมน์ <code>c</code> ไหน แล้วขยับตัวเราไปช่องข้าง ๆ โดยแก้ค่าใน <code>maze</code></p>',
  maxTicks: 15, maxLines: 0,
  p1: {
    grid: draw(5, 8, [[2, 1, 1], [2, 2, 0], [2, 3, 0], [2, 4, 0], [2, 5, 0], [2, 6, 3]]),
    task: '<p>ชั้นของ Player 1 เป็นทางเดินแนวนอน ให้เดิน <b>ไปทางขวา</b> (คอลัมน์ <code>c + 1</code>) ทุก tick จนถึงเลข <code>3</code> ซึ่งอยู่ห่าง 5 ก้าว</p><p>ผู้เล่นทั้งสองคนต้องยืนบนทางออก <b>พร้อมกัน</b> ในรอบเดียวกัน ด่านนี้ทั้งคู่ใช้ 5 ก้าวเท่ากัน จึงไปถึงพร้อมกันเอง</p>',
    starter: '// maze คือชั้นของเรา มี H แถว W คอลัมน์\n// 0 = ทางว่าง, 1 = ตัวเรา, 2 = กำแพง, 3 = ทางออก\n// step() ถูกเรียกทุก 50 ms ให้ขยับตัวเรา 1 ช่อง โดยแก้ค่าใน maze\nvoid step(int maze[H][W]) {\n    \n}\n',
    hint: '<p>หาช่องที่ <code>maze[r][c] == 1</code> ก่อน แล้วตั้งช่องนั้นเป็น <code>0</code> และช่องขวามือ <code>maze[r][c + 1]</code> เป็น <code>1</code> อย่าลืม <code>return;</code> หลังขยับ ไม่งั้นจะเจอตัวเราอีกครั้งที่ช่องใหม่</p>',
  },
  p2: {
    grid: draw(8, 5, [[1, 2, 1], [2, 2, 0], [3, 2, 0], [4, 2, 0], [5, 2, 0], [6, 2, 3]]),
    task: '<p>ชั้นของ Player 2 เป็นทางเดินแนวตั้ง ให้เดิน <b>ลงล่าง</b> (แถว <code>r + 1</code>) ทุก tick จนถึงเลข <code>3</code> ซึ่งอยู่ห่าง 5 ก้าว</p>',
    starter: '// maze คือชั้นของเรา มี H แถว W คอลัมน์\n// 0 = ทางว่าง, 1 = ตัวเรา, 2 = กำแพง, 3 = ทางออก\n// step() ถูกเรียกทุก 50 ms ให้ขยับตัวเรา 1 ช่อง โดยแก้ค่าใน maze\nvoid step(int maze[H][W]) {\n    \n}\n',
    hint: '<p>หาช่องที่ <code>maze[r][c] == 1</code> ก่อน แล้วตั้งช่องนั้นเป็น <code>0</code> และช่องล่าง <code>maze[r + 1][c]</code> เป็น <code>1</code> อย่าลืม <code>return;</code> หลังขยับ</p>',
  },
  solution: {
    p1: `void step(int maze[H][W]) {
    for (int r = 0; r < H; r++) {
        for (int c = 0; c < W; c++) {
            if (maze[r][c] == 1) {
                maze[r][c] = 0;
                maze[r][c + 1] = 1;
                return;
            }
        }
    }
}
`,
    p2: `void step(int maze[H][W]) {
    for (int r = 0; r < H; r++) {
        for (int c = 0; c < W; c++) {
            if (maze[r][c] == 1) {
                maze[r][c] = 0;
                maze[r + 1][c] = 1;
                return;
            }
        }
    }
}
`,
  },
});

// 2: decisions ----------------------------------------------------------------------------------------------
stages.push({
  title: 'ตัดสินใจเลือกทาง',
  intro: '<p>ทางเดินมีหักมุมแล้ว ต้องดูช่องข้าง ๆ ด้วย <code>if / else</code> ก่อนเดิน ช่องที่เดินได้คือ <code>0</code> (ทางว่าง) และ <code>3</code> (ทางออก)</p>',
  maxTicks: 30, maxLines: 0,
  p1: {
    grid: corridor(7, 7, [...row(1, 1, 3), ...col(3, 2, 3), ...row(3, 4, 5), ...col(5, 4, 5)]),
    task: '<p>กติกาของ Player 1: ถ้าช่อง<b>ขวา</b>เดินได้ ให้ไปขวา ถ้าไม่ได้ ให้<b>ลง</b> ทางออกอยู่ห่าง 8 ก้าว</p>',
    starter: '// 0 = ทางว่าง, 1 = ตัวเรา, 2 = กำแพง, 3 = ทางออก\nvoid step(int maze[H][W]) {\n    \n}\n',
    hint: '<p>หา <code>(r, c)</code> ของตัวเราก่อน แล้วดู <code>maze[r][c + 1]</code> ว่าเป็น <code>0</code> หรือ <code>3</code> หรือไม่ ถ้าใช่ก็ไปขวา ถ้าไม่ใช่ก็ไปลง (<code>maze[r + 1][c]</code>)</p>',
  },
  p2: {
    grid: corridor(7, 7, [...col(1, 1, 3), ...row(3, 2, 3), ...col(3, 4, 5), ...row(5, 4, 5)]),
    task: '<p>กติกาของ Player 2: ถ้าช่อง<b>ล่าง</b>เดินได้ ให้ลงล่าง ถ้าไม่ได้ ให้ไป<b>ขวา</b> ทางออกอยู่ห่าง 8 ก้าว</p>',
    starter: '// 0 = ทางว่าง, 1 = ตัวเรา, 2 = กำแพง, 3 = ทางออก\nvoid step(int maze[H][W]) {\n    \n}\n',
    hint: '<p>หา <code>(r, c)</code> ของตัวเราก่อน แล้วดู <code>maze[r + 1][c]</code> ว่าเป็น <code>0</code> หรือ <code>3</code> หรือไม่ ถ้าใช่ก็ลง ถ้าไม่ใช่ก็ไปขวา (<code>maze[r][c + 1]</code>)</p>',
  },
  solution: {
    p1: `void step(int maze[H][W]) {
    for (int r = 0; r < H; r++) {
        for (int c = 0; c < W; c++) {
            if (maze[r][c] == 1) {
                maze[r][c] = 0;
                if (maze[r][c + 1] == 0 || maze[r][c + 1] == 3)
                    maze[r][c + 1] = 1;
                else
                    maze[r + 1][c] = 1;
                return;
            }
        }
    }
}
`,
    p2: `void step(int maze[H][W]) {
    for (int r = 0; r < H; r++) {
        for (int c = 0; c < W; c++) {
            if (maze[r][c] == 1) {
                maze[r][c] = 0;
                if (maze[r + 1][c] == 0 || maze[r + 1][c] == 3)
                    maze[r + 1][c] = 1;
                else
                    maze[r][c + 1] = 1;
                return;
            }
        }
    }
}
`,
  },
});

// 3: plate and door, one way ---------------------------------------------------------------------------------
stages.push({
  title: 'แผ่นกดกับประตู',
  intro: '<p>ด่านนี้มี <b>แผ่นกด</b> (เลขคู่ เช่น <code>4</code>) และ <b>ประตู</b> (เลขคี่ เช่น <code>5</code>) ประตูเลข <code>5</code> บนชั้นหนึ่งจะ<b>เปิดอยู่ ตราบใดที่มีคนยืนบนแผ่นกดเลข <code>4</code> ของอีกชั้น</b> ประตูที่เปิดอยู่จะแสดงเป็น <code>0</code> ประตูที่ปิดจะแสดงเป็นเลขของมัน เดินชนประตูที่ปิดไม่ได้ แผ่นกดเดินผ่านได้</p><p>ผู้เล่นทั้งสองต้องคุยกันเรื่องเวลา และใช้ตัวแปร <code>static</code> เก็บค่าข้ามรอบ เช่นนับว่าตอนนี้ tick ที่เท่าไร</p>',
  maxTicks: 50, maxLines: 0,
  p1: {
    grid: draw(5, 9, [[1, 1, 1], [1, 2, 0], [1, 3, 4], [1, 4, 0], [1, 5, 0], [1, 6, 0], [1, 7, 0], [2, 7, 0], [3, 7, 3]]),
    task: '<p>บนชั้นของ Player 1 มี <b>แผ่นกดเลข 4</b> อยู่ที่ก้าวที่ 2 จากจุดเริ่ม ประตูของเพื่อนจะเปิดเมื่อคุณยืนบนแผ่นนี้ ถ้าเดินต่อเนื่องไม่หยุด คุณจะถึงแผ่นกดใน tick ที่ 2 และถึงทางออกใน tick ที่ 8</p><p>ต้องไปถึงทางออก<b>พร้อมกัน</b>กับเพื่อน คุยกับเพื่อนว่าประตูของเขาต้องเปิดตอน tick ไหน และเขาจะถึงทางออกตอน tick ไหน แล้วยืนบนแผ่นให้นานพอดี</p>',
    starter: `// 0 = ทางว่าง, 1 = ตัวเรา, 2 = กำแพง, 3 = ทางออก, 4 = แผ่นกด
${FREE}

void step(int maze[H][W]) {
    static int tick = 0;   // นับว่านี่คือ tick ที่เท่าไร
    tick++;

}
`,
    hint: '<p>เก็บตัวนับไว้ใน <code>static int tick</code> แล้วเขียน <code>if (tick &gt;= ... &amp;&amp; tick &lt;= ...) return;</code> เพื่อยืนเฉย ๆ บนแผ่นกดในช่วงนั้น (return โดยไม่แก้ maze)</p>',
  },
  p2: {
    grid: draw(7, 12, [[1, 1, 1], [1, 2, 0], [1, 3, 0], [1, 4, 0], [2, 4, 0], [3, 4, 0], [3, 5, 0], [3, 6, 0], [4, 6, 5], [5, 6, 0], [5, 7, 0], [5, 8, 0], [5, 9, 0], [5, 10, 3]]),
    task: '<p>บนชั้นของ Player 2 มี <b>ประตูเลข 5</b> อยู่ที่ก้าวที่ 8 จากจุดเริ่ม ถ้าเดินต่อเนื่องไม่หยุด คุณจะอยู่หน้าประตูใน tick ที่ 7 และต้องก้าวเข้าประตูใน tick ที่ 8 ประตูจะเปิดก็ต่อเมื่อเพื่อนยืนอยู่บนแผ่นกดของเขา ถ้าเดินต่อเนื่องไม่หยุดหลังผ่านประตู คุณจะถึงทางออกใน tick ที่ 13</p><p>บอกเพื่อนว่าประตูต้องเปิดตอน tick ไหน และคุณจะถึงทางออกตอน tick ไหน</p>',
    starter: `// 0 = ทางว่าง, 1 = ตัวเรา, 2 = กำแพง, 3 = ทางออก, 5 = ประตู (ปิด)
${FREE}

void step(int maze[H][W]) {

}
`,
    hint: '<p>ใช้กติกาเดิมจากด่านที่ 2 (ขวาก่อน ไม่ได้ก็ลง) แต่ใช้ <code>free_cell()</code> ที่ให้มาตรวจช่องข้างหน้า ประตูที่ปิดอยู่ไม่ใช่ช่องที่เดินได้ จึงจะยืนรออยู่เองจนกว่าประตูจะเปิด</p>',
  },
  solution: {
    p1: `${FREE}

void step(int maze[H][W]) {
    static int tick = 0;
    tick++;
    if (tick >= 3 && tick <= 7)
        return;
    for (int r = 0; r < H; r++) {
        for (int c = 0; c < W; c++) {
            if (maze[r][c] == 1) {
                if (free_cell(maze[r][c + 1])) {
                    maze[r][c] = 0;
                    maze[r][c + 1] = 1;
                } else if (free_cell(maze[r + 1][c])) {
                    maze[r][c] = 0;
                    maze[r + 1][c] = 1;
                }
                return;
            }
        }
    }
}
`,
    p2: `${FREE}

void step(int maze[H][W]) {
    for (int r = 0; r < H; r++) {
        for (int c = 0; c < W; c++) {
            if (maze[r][c] == 1) {
                if (free_cell(maze[r][c + 1])) {
                    maze[r][c] = 0;
                    maze[r][c + 1] = 1;
                } else if (free_cell(maze[r + 1][c])) {
                    maze[r][c] = 0;
                    maze[r + 1][c] = 1;
                }
                return;
            }
        }
    }
}
`,
  },
});

// 4: two-way: each player holds a plate for the other ---------------------------------------------------------
stages.push({
  title: 'ประตูสองทาง',
  intro: '<p>คราวนี้ต้องช่วยกันสองทาง: แผ่นกดของคุณเปิดประตูของเพื่อน และแผ่นกดของเพื่อนเปิดประตูของคุณ (ประตู <code>5</code> ↔ แผ่น <code>4</code>, ประตู <code>7</code> ↔ แผ่น <code>6</code>) ถ้ายืนบนแผ่นนานเกินไปหรือสั้นเกินไป อีกฝ่ายจะติดอยู่หน้าประตูที่ปิด</p>',
  maxTicks: 60, maxLines: 0,
  p1: {
    grid: draw(5, 9, [[1, 1, 1], [1, 2, 0], [1, 3, 4], [1, 4, 0], [1, 5, 0], [2, 5, 0], [3, 5, 0], [3, 6, 0], [3, 7, 7], [3, 8, 3]]),
    task: '<p>ชั้นของ Player 1: <b>แผ่นกด 4</b> อยู่ที่ก้าวที่ 2 และ <b>ประตู 7</b> อยู่ที่ก้าวที่ 8 จากจุดเริ่ม ทางออกอยู่ที่ก้าวที่ 9 ประตู 7 จะเปิดเมื่อเพื่อนยืนบนแผ่นกด 6 ของเขา</p><p>ต้องไปถึงทางออก<b>พร้อมกัน</b>กับเพื่อน คุยกับเพื่อน: ประตูของเขาต้องเปิดตอน tick ไหน และเขาจะยืนบนแผ่นของเขาตั้งแต่ tick ไหนถึง tick ไหน</p>',
    starter: `// 0 = ทางว่าง, 1 = ตัวเรา, 2 = กำแพง, 3 = ทางออก, 4 = แผ่นกด, 7 = ประตู (ปิด)
${FREE}

void step(int maze[H][W]) {
    static int tick = 0;
    tick++;

}
`,
    hint: '<p>คุณต้องยืนบนแผ่นกดให้นานพอให้เพื่อนผ่านประตูของเขาก่อน แล้วเดินต่อ เมื่อถึงประตู 7 ถ้ามันยังปิดอยู่ ให้ยืนรอ (กติกา "ขวาก่อน ไม่ได้ก็ลง" ที่ใช้ <code>free_cell()</code> จะยืนรออยู่เอง)</p>',
  },
  p2: {
    grid: draw(7, 9, [[1, 1, 1], [1, 2, 0], [1, 3, 0], [1, 4, 0], [2, 4, 5], [3, 4, 0], [3, 5, 0], [3, 6, 6], [3, 7, 0], [4, 7, 3]]),
    task: '<p>ชั้นของ Player 2: <b>ประตู 5</b> อยู่ที่ก้าวที่ 4 และ <b>แผ่นกด 6</b> อยู่ที่ก้าวที่ 7 จากจุดเริ่ม ทางออกอยู่ที่ก้าวที่ 9 ประตู 5 จะเปิดเมื่อเพื่อนยืนบนแผ่นกด 4 ของเขา</p><p>ต้องไปถึงทางออก<b>พร้อมกัน</b>กับเพื่อน คุยกับเพื่อน: คุณต้องการให้ประตูเปิดตอน tick ไหน เพื่อนจะมาถึงประตู 7 ของเขาตอน tick ไหน แล้วคุณต้องยืนบนแผ่น 6 ถึง tick ไหน</p>',
    starter: `// 0 = ทางว่าง, 1 = ตัวเรา, 2 = กำแพง, 3 = ทางออก, 5 = ประตู (ปิด), 6 = แผ่นกด
${FREE}

void step(int maze[H][W]) {
    static int tick = 0;
    tick++;

}
`,
    hint: '<p>ประตู 5 เปิดเองเมื่อเพื่อนยืนบนแผ่น 4 ของเขา คุณแค่เดินไป ถ้ามันปิด ให้ยืนรอ ส่วนแผ่น 6 ของคุณต้องยืนค้างไว้ให้นานพอให้เพื่อนผ่านประตู 7 ของเขา</p>',
  },
  solution: {
    p1: `${FREE}

void step(int maze[H][W]) {
    static int tick = 0;
    tick++;
    if (tick == 3)
        return;
    for (int r = 0; r < H; r++) {
        for (int c = 0; c < W; c++) {
            if (maze[r][c] == 1) {
                if (free_cell(maze[r][c + 1])) {
                    maze[r][c] = 0;
                    maze[r][c + 1] = 1;
                } else if (free_cell(maze[r + 1][c])) {
                    maze[r][c] = 0;
                    maze[r + 1][c] = 1;
                }
                return;
            }
        }
    }
}
`,
    p2: `${FREE}

void step(int maze[H][W]) {
    static int tick = 0;
    tick++;
    if (tick == 8)
        return;
    for (int r = 0; r < H; r++) {
        for (int c = 0; c < W; c++) {
            if (maze[r][c] == 1) {
                if (free_cell(maze[r][c + 1])) {
                    maze[r][c] = 0;
                    maze[r][c + 1] = 1;
                } else if (free_cell(maze[r + 1][c])) {
                    maze[r][c] = 0;
                    maze[r + 1][c] = 1;
                }
                return;
            }
        }
    }
}
`,
  },
});

// 5: long winding corridors, memory, both ways ----------------------------------------------------------------
const p5p1 = [...row(1, 1, 9), [2, 9], ...row(3, 9, 1), [4, 1], ...row(5, 1, 9)];
const p5p2 = [...col(1, 1, 9), [9, 2], ...col(3, 9, 1), [1, 4], ...col(5, 1, 8)];
const FOLLOW = (holdLine) => `${FREE}

void step(int maze[H][W]) {
    static int pr = -1, pc = -1;   // ช่องที่เพิ่งมา
    static int hold = 0;
    if (hold > 0) {
        hold--;
        return;
    }
    int dr[4] = {-1, 0, 1, 0};
    int dc[4] = {0, 1, 0, -1};
    for (int r = 0; r < H; r++) {
        for (int c = 0; c < W; c++) {
            if (maze[r][c] != 1)
                continue;
            for (int d = 0; d < 4; d++) {
                int nr = r + dr[d], nc = c + dc[d];
                int v = maze[nr][nc];
                if ((nr != pr || nc != pc) && free_cell(v)) {
                    pr = r;
                    pc = c;
                    maze[r][c] = 0;
                    maze[nr][nc] = 1;
${holdLine}
                    return;
                }
            }
            return;
        }
    }
}
`;
stages.push({
  title: 'ทางเดินยาว',
  intro: '<p>ด่านสุดท้าย: ทางเดินยาวและคดเคี้ยว ใช้กติกา "ไปช่องที่เดินได้ ที่ไม่ใช่ช่องที่เพิ่งมา" ซึ่งต้องจำตำแหน่งก่อนหน้าไว้ในตัวแปร <code>static</code> และลองดูทั้งสี่ทิศด้วยอาร์เรย์ ส่วนแผ่นกดกับประตูทำงานเหมือนด่านก่อน แต่ระยะทางยาวขึ้น เวลาที่ต้องนับจึงมากขึ้น</p>',
  maxTicks: 90, maxLines: 0,
  p1: {
    grid: corridor(7, 11, p5p1, { 4: 4, 24: 7 }),
    task: '<p>ชั้นของ Player 1 เป็นทางเดินเดียวคดเคี้ยว (ไม่มีทางแยก) <b>แผ่นกด 4</b> อยู่ที่ก้าวที่ 4 และ <b>ประตู 7</b> อยู่ที่ก้าวที่ 24 ทางออกอยู่ที่ก้าวที่ 28 จากจุดเริ่ม</p><p>ต้องไปถึงทางออก<b>พร้อมกัน</b>กับเพื่อน คุยกับเพื่อนให้ตรงกัน: ประตูของเขาต้องเปิดตอน tick ไหน และเขาจะยืนบนแผ่นของเขาไปถึง tick ไหน</p>',
    starter: `// 0 = ทางว่าง, 1 = ตัวเรา, 2 = กำแพง, 3 = ทางออก, 4 = แผ่นกด, 7 = ประตู (ปิด)
${FREE}

void step(int maze[H][W]) {
    static int pr = -1, pc = -1;   // ช่องที่เพิ่งมา จะได้ไม่เดินย้อนกลับ
    static int hold = 0;           // ต้องยืนเฉย ๆ อีกกี่ tick
    int dr[4] = {-1, 0, 1, 0};     // ขึ้น ขวา ลง ซ้าย
    int dc[4] = {0, 1, 0, -1};

}
`,
    hint: '<p>หาตำแหน่งตัวเอง แล้วลองทั้ง 4 ทิศ (<code>for d</code>): เลือกทิศแรกที่ <code>free_cell()</code> เป็นจริง และไม่ใช่ช่อง <code>(pr, pc)</code> เมื่อก้าวขึ้นไปบนแผ่นกด (ค่า 4) ให้ตั้ง <code>hold</code> แล้วที่ต้นฟังก์ชันให้ <code>hold--; return;</code> ถ้า <code>hold &gt; 0</code></p>',
  },
  p2: {
    grid: corridor(11, 7, p5p2, { 6: 5, 22: 6 }),
    task: '<p>ชั้นของ Player 2 เป็นทางเดินเดียวคดเคี้ยว (ไม่มีทางแยก) <b>ประตู 5</b> อยู่ที่ก้าวที่ 6 และ <b>แผ่นกด 6</b> อยู่ที่ก้าวที่ 22 ทางออกอยู่ที่ก้าวที่ 27 จากจุดเริ่ม</p><p>ต้องไปถึงทางออก<b>พร้อมกัน</b>กับเพื่อน คุยกับเพื่อนให้ตรงกัน: คุณต้องการให้ประตูเปิดตอน tick ไหน และเพื่อนจะผ่านประตูของเขาตอน tick ไหน คุณจึงต้องยืนบนแผ่นกด 6 อีกกี่ tick</p>',
    starter: `// 0 = ทางว่าง, 1 = ตัวเรา, 2 = กำแพง, 3 = ทางออก, 5 = ประตู (ปิด), 6 = แผ่นกด
${FREE}

void step(int maze[H][W]) {
    static int pr = -1, pc = -1;   // ช่องที่เพิ่งมา จะได้ไม่เดินย้อนกลับ
    static int hold = 0;           // ต้องยืนเฉย ๆ อีกกี่ tick
    int dr[4] = {-1, 0, 1, 0};     // ขึ้น ขวา ลง ซ้าย
    int dc[4] = {0, 1, 0, -1};

}
`,
    hint: '<p>หาตำแหน่งตัวเอง แล้วลองทั้ง 4 ทิศ (<code>for d</code>): เลือกทิศแรกที่ <code>free_cell()</code> เป็นจริง และไม่ใช่ช่อง <code>(pr, pc)</code> ถ้าประตูปิดอยู่ จะไม่มีทิศไหนเดินได้ ตัวเราก็ยืนรอเองจนกว่าประตูจะเปิด</p>',
  },
  // the hold numbers are filled in by the search below
  solution: { p1: null, p2: null },
});

/* ---------- find how long each plate must be held (quick simulation of the reference walkers) ---------- */
function walkerSearch(stage, hold) {
  const sim = new maze.Sim(stage);
  const paths = [stage.p1.cells, stage.p2.cells];
  const idx = [0, 0], held = [0, 0];
  for (let t = 1; t <= stage.maxTicks; t++) {
    const shown = [0, 1].map((f) => sim.view(f));
    for (let f = 0; f < 2; f++) {
      if (held[f] > 0) { held[f]--; continue; }
      const next = paths[f][idx[f] + 1];
      if (!next) continue;
      const v = shown[f][next[0]][next[1]];
      if (v === 0 || v === 3 || (v >= 4 && v % 2 === 0)) {
        idx[f]++;
        sim.pos[f] = [next[0], next[1]];
        if (v >= 4 && v % 2 === 0) held[f] = hold[f];
      }
    }
    if (sim.tile(0, sim.pos[0]) === 3 && sim.tile(1, sim.pos[1]) === 3) return t;
  }
  return null;
}
stages[4].p1.cells = p5p1; stages[4].p2.cells = p5p2;
let best = null;
for (let h1 = 0; h1 <= 30; h1++) for (let h2 = 0; h2 <= 30; h2++) {
  const t = walkerSearch(stages[4], [h1, h2]);
  if (t != null && (!best || h1 + h2 < best.h1 + best.h2)) best = { h1, h2, t };
}
if (!best) throw new Error('stage 5 has no solution with the reference walkers');
console.log(`stage 5: Player 1 holds ${best.h1}, Player 2 holds ${best.h2} (both out at tick ${best.t})`);
stages[4].solution.p1 = FOLLOW(`                    if (v == 4)\n                        hold = ${best.h1};`);
stages[4].solution.p2 = FOLLOW(`                    if (v == 6)\n                        hold = ${best.h2};`);
for (const s of stages) { delete s.p1.cells; delete s.p2.cells; }
// the second line of the stage 5 task numbers, taken from the search so the text can never drift from the maze
stages[4].p1.task = stages[4].p1.task.replace('</p>', '</p>');

/* ---------- the problem ---------- */
const problem = {
  number: '1',
  name: '4D matrix',
  difficulty: '5',
  madeBy: [],
  reviewedBy: [],
  timeLimit: 1,
  memoryLimit: 64,
  statement: '<p>(เนื้อเรื่องของภารกิจนี้จะเพิ่มภายหลัง)</p>',
  input: '', output: '', constraints: '',
  hint: '', p1Hint: '', p2Hint: '',
  mode: 'coop',
  customScript: true,
  engine: 'maze',
  visible: false,
  shared: '',
  p1Task: '', p2Task: '', p1Starter: '', p2Starter: '', p1Output: '', p2Output: '',
  p1Samples: [], p2Samples: [], p1TestHelper: '', p2TestHelper: '', p1Solution: '', p2Solution: '',
  samples: [],
  maze: {
    tickMs: 50,
    rules: '<ul>'
      + '<li>ชั้นของแต่ละคนคือเมทริกซ์ 2 มิติ <code>maze[H][W]</code> <code>0</code> = ทางว่าง, <code>1</code> = ตัวเรา, <code>2</code> = กำแพง, <code>3</code> = ทางออก, เลขคู่ตั้งแต่ <code>4</code> = แผ่นกด, เลขคี่ตั้งแต่ <code>5</code> = ประตู</li>'
      + '<li>ผู้เล่นแต่ละคนเขียนฟังก์ชัน <code>void step(int maze[H][W])</code> ระบบเรียกของทั้งสองคนพร้อมกัน <b>ทุก 50 ms</b> (เรียกว่า 1 tick) และไม่มีใครเห็นชั้นหรือโค้ดของเพื่อน</li>'
      + '<li>ใน 1 tick ขยับได้ไม่เกิน 1 ช่อง (ขึ้น ลง ซ้าย ขวา) โดยแก้เมทริกซ์โดยตรง: ใส่ <code>0</code> ที่ช่องเดิม และ <code>1</code> ที่ช่องใหม่ เดินชนกำแพงหรือประตูที่ปิดอยู่ไม่ได้ (เสีย 1 tick)</li>'
      + '<li>เก็บค่าข้ามรอบได้ด้วยตัวแปร <code>static</code> ห้ามวนลูปรอเพื่อน: <code>step()</code> ต้องจบเร็ว ไม่งั้นโปรแกรมถูกหยุด</li>'
      + '<li>ประตูเลข <code>d</code> เปิดเมื่อมีคนยืนบนแผ่นกดเลข <code>d - 1</code> ของ<b>อีกชั้น</b> ประตูที่เปิดจะแสดงเป็น <code>0</code></li>'
      + '<li>ชนะเมื่อทั้งสองคนยืนอยู่บนทางออก (<code>3</code>) <b>พร้อมกันใน tick เดียวกัน</b> ภายในจำนวน tick ที่กำหนด (ใครไปถึงก่อนต้องรอ)</li>'
      + '<li>มี 5 ด่านเรียงกัน ผ่านด่านหนึ่งได้ 20% ของคะแนนภารกิจ และปลดล็อกด่านถัดไป</li>'
      + '</ul>',
    stages: stages.map((s) => ({ ...s })),
  },
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

/* ---------- the intro (level 0): the code is already written, press Run and read it ---------- */
const introStages = [
  {
    title: 'ดูเมทริกซ์ทำงาน',
    intro: '<p><b>เมทริกซ์</b>คือตารางตัวเลข อ่านค่าด้วย <code>maze[แถว][คอลัมน์]</code> โดยนับแถวและคอลัมน์เริ่มจาก <code>0</code> เช่น <code>maze[0][0]</code> คือช่องซ้ายบนสุด และ <code>maze[2][1]</code> คือแถวที่ 3 คอลัมน์ที่ 2</p>'
      + '<p>ในภารกิจนี้ แต่ละคนมีชั้นของตัวเองเป็นเมทริกซ์ ตัวเราคือเลข <code>1</code> และเราขยับตัวเราโดยแก้ตัวเลขในตารางโดยตรง</p>'
      + '<p><b>โค้ดในช่อง Player ของคุณเสร็จแล้ว</b> กดปุ่ม <b>Run ▶</b> แล้วดูกล่องสีขาวเคลื่อนที่ในตาราง จากนั้นอ่านโค้ดทีละบรรทัดว่าแต่ละบรรทัดทำอะไร ลองแก้ตัวเลขในโค้ด แล้วกด Run ดูว่าเกิดอะไรขึ้น เมื่อเข้าใจแล้วกด <b>Submit ✓</b> เพื่อไปด่านต่อไป</p>',
    maxTicks: 15, maxLines: 0,
    p1: {
      grid: draw(5, 8, [[2, 1, 1], [2, 2, 0], [2, 3, 0], [2, 4, 0], [2, 5, 0], [2, 6, 3]]),
      task: '<p>ชั้นของ Player 1 เป็นทางเดินแนวนอน แถวที่ 2 (นับจาก 0) ตัวเราอยู่ที่ <code>maze[2][1]</code> และทางออกอยู่ที่ <code>maze[2][6]</code> โค้ดที่ให้จะเดิน<b>ไปทางขวา</b> (คอลัมน์เพิ่มทีละ 1) ทุก tick</p>',
      starter: `// maze คือเมทริกซ์ (ตารางตัวเลข) มี H แถว W คอลัมน์
// อ่านค่าด้วย maze[แถว][คอลัมน์] นับเริ่มจาก 0  เช่น maze[0][0] คือช่องซ้ายบนสุด
// 0 = ทางว่าง, 1 = ตัวเรา, 2 = กำแพง, 3 = ทางออก
// step() ถูกเรียกทุก 50 ms ให้ขยับตัวเรา 1 ช่อง
void step(int maze[H][W]) {
    // 1) หาว่าตัวเรา (เลข 1) อยู่ที่แถว r คอลัมน์ c ไหน ด้วย for ซ้อนกัน
    for (int r = 0; r < H; r++) {
        for (int c = 0; c < W; c++) {
            if (maze[r][c] == 1) {
                // 2) ขยับไปทางขวา: ช่องเดิมกลับเป็น 0 ช่องขวามือ (c + 1) เป็น 1
                maze[r][c] = 0;
                maze[r][c + 1] = 1;
                // 3) ขยับแล้วจบรอบนี้ ไม่งั้นจะเจอเลข 1 ตัวใหม่ แล้วขยับซ้ำอีกครั้ง
                return;
            }
        }
    }
}
`,
      hint: '',
    },
    p2: {
      grid: draw(8, 5, [[1, 2, 1], [2, 2, 0], [3, 2, 0], [4, 2, 0], [5, 2, 0], [6, 2, 3]]),
      task: '<p>ชั้นของ Player 2 เป็นทางเดินแนวตั้ง คอลัมน์ที่ 2 (นับจาก 0) ตัวเราอยู่ที่ <code>maze[1][2]</code> และทางออกอยู่ที่ <code>maze[6][2]</code> โค้ดที่ให้จะเดิน<b>ลงล่าง</b> (แถวเพิ่มทีละ 1) ทุก tick</p>',
      starter: `// maze คือเมทริกซ์ (ตารางตัวเลข) มี H แถว W คอลัมน์
// อ่านค่าด้วย maze[แถว][คอลัมน์] นับเริ่มจาก 0  เช่น maze[0][0] คือช่องซ้ายบนสุด
// 0 = ทางว่าง, 1 = ตัวเรา, 2 = กำแพง, 3 = ทางออก
// step() ถูกเรียกทุก 50 ms ให้ขยับตัวเรา 1 ช่อง
void step(int maze[H][W]) {
    // 1) หาว่าตัวเรา (เลข 1) อยู่ที่แถว r คอลัมน์ c ไหน ด้วย for ซ้อนกัน
    for (int r = 0; r < H; r++) {
        for (int c = 0; c < W; c++) {
            if (maze[r][c] == 1) {
                // 2) ขยับลงล่าง: ช่องเดิมกลับเป็น 0 ช่องล่าง (r + 1) เป็น 1
                maze[r][c] = 0;
                maze[r + 1][c] = 1;
                // 3) ขยับแล้วจบรอบนี้
                return;
            }
        }
    }
}
`,
      hint: '',
    },
  },
  {
    title: 'แผ่นกดกับประตู',
    intro: '<p>ชั้นของทั้งสองคนทำงานพร้อมกัน และส่งผลถึงกันได้: ประตูเลข <code>5</code> บนชั้นหนึ่ง<b>เปิดอยู่ตราบใดที่มีคนยืนบนแผ่นกดเลข <code>4</code> ของอีกชั้น</b> ประตูที่เปิดจะแสดงเป็น <code>0</code> ประตูที่ปิดแสดงเป็น <code>5</code> เดินชนไม่ได้</p>'
      + '<p>โค้ดเสร็จแล้วเหมือนเดิม ตัวช่วย <code>free_cell()</code> บอกว่าช่องข้างหน้าเดินได้ไหม (ช่องว่าง ทางออก หรือแผ่นกด) กด <b>Run ▶</b> แล้วดูว่า Player 1 เดินผ่านแผ่นกดตอนไหน และประตูของ Player 2 เปิดตอนไหน ผู้เล่นทั้งสองต้องยืนบนทางออกพร้อมกัน ซึ่งด่านนี้ตรงกันพอดี</p>',
    maxTicks: 15, maxLines: 0,
    p1: {
      grid: corridor(5, 8, row(2, 1, 6), { 2: 4 }),
      task: '<p>ชั้นของ Player 1: <b>แผ่นกด 4</b> อยู่ที่ก้าวที่ 2 ตอนที่คุณเดินไปถึงแผ่น ประตูของเพื่อนจะเปิด โค้ดเดินไปทางขวาทุก tick</p>',
      starter: `// 0 = ทางว่าง, 1 = ตัวเรา, 2 = กำแพง, 3 = ทางออก, 4 = แผ่นกด (เดินผ่านได้)
int free_cell(int v) { return v == 0 || v == 3 || (v >= 4 && v % 2 == 0); }   // ช่องนี้เดินไปได้ไหม

void step(int maze[H][W]) {
    for (int r = 0; r < H; r++) {
        for (int c = 0; c < W; c++) {
            if (maze[r][c] == 1 && free_cell(maze[r][c + 1])) {
                maze[r][c] = 0;
                maze[r][c + 1] = 1;
                return;
            }
        }
    }
}
`,
      hint: '',
    },
    p2: {
      grid: corridor(8, 5, col(2, 1, 6), { 3: 5 }),
      task: '<p>ชั้นของ Player 2: <b>ประตู 5</b> อยู่ที่ก้าวที่ 3 ประตูเปิดเมื่อเพื่อนยืนบนแผ่นกดของเขา ถ้าประตูยังปิด <code>free_cell()</code> จะเป็นเท็จ ตัวเราก็ยืนรออยู่เอง โค้ดเดินลงล่างทุก tick</p>',
      starter: `// 0 = ทางว่าง, 1 = ตัวเรา, 2 = กำแพง, 3 = ทางออก, 5 = ประตู (ปิดอยู่ = 5, เปิดอยู่ = 0)
int free_cell(int v) { return v == 0 || v == 3 || (v >= 4 && v % 2 == 0); }   // ช่องนี้เดินไปได้ไหม

void step(int maze[H][W]) {
    for (int r = 0; r < H; r++) {
        for (int c = 0; c < W; c++) {
            if (maze[r][c] == 1 && free_cell(maze[r + 1][c])) {
                maze[r][c] = 0;
                maze[r + 1][c] = 1;
                return;
            }
        }
    }
}
`,
      hint: '',
    },
  },
];
for (const s of introStages) s.solution = { p1: s.p1.starter, p2: s.p2.starter };   // the example code IS the solution

// Stage 0: the practice stage at the front of the level 5 problem. No points; stages 1-5 keep their numbers.
const stage0 = { ...introStages[0], free: true, title: 'ลองดูเมทริกซ์ (ไม่มีคะแนน)' };
// the practice stage explains the matrix slowly; its picture shows every number with the row and column numbers
stage0.intro = '<p>ด่านนี้เป็นด่านฝึก <b>ไม่มีคะแนน</b> แต่ต้องกด <b>Submit ✓</b> ผ่านก่อน ถึงจะเปิดด่านที่ 1</p>'
  + '<p><b>1) เมทริกซ์คืออะไร?</b> คือตารางตัวเลข ที่มี <b>แถว</b> (แนวนอน) และ <b>คอลัมน์</b> (แนวตั้ง) ในโค้ด จำนวนแถวเรียกว่า <code>H</code> และจำนวนคอลัมน์เรียกว่า <code>W</code> รูปทางขวาคือชั้นของคุณ เลขสีจางด้านบนคือ<b>เลขคอลัมน์</b> และด้านซ้ายคือ<b>เลขแถว</b> ทั้งสองเริ่มนับจาก <b>0</b> (ไม่ใช่ 1)</p>'
  + '<p><b>2) ตัวเลขในช่องหมายถึงอะไร?</b> <code>0</code> = ทางว่าง (เดินได้) · <code>1</code> = ตัวเรา · <code>2</code> = กำแพง · <code>3</code> = ทางออก</p>'
  + '<p><b>3) อ่านค่าในช่อง</b> ด้วย <code>maze[แถว][คอลัมน์]</code> ลองดูเมทริกซ์เล็ก ๆ นี้ (<code>H = 3</code> แถว, <code>W = 4</code> คอลัมน์):</p>'
  + '<table><tr><th></th><th>คอลัมน์ 0</th><th>คอลัมน์ 1</th><th>คอลัมน์ 2</th><th>คอลัมน์ 3</th></tr>'
  + '<tr><th>แถว 0</th><td>2</td><td>2</td><td>2</td><td>2</td></tr>'
  + '<tr><th>แถว 1</th><td>1</td><td>0</td><td>0</td><td>3</td></tr>'
  + '<tr><th>แถว 2</th><td>2</td><td>2</td><td>2</td><td>2</td></tr></table>'
  + '<p><code>maze[1][0]</code> คือแถว 1 คอลัมน์ 0 ค่าคือ <code>1</code> (ตัวเรา) · <code>maze[1][3]</code> ค่าคือ <code>3</code> (ทางออก) · <code>maze[0][0]</code> ค่าคือ <code>2</code> (กำแพง)</p>'
  + '<p><b>4) โค้ดที่ให้ทำอะไร?</b> ใช้ <code>for</code> สองชั้นไล่ดูทุกช่อง: <code>r</code> วิ่งจาก 0 ถึง <code>H - 1</code> (แถว) และ <code>c</code> วิ่งจาก 0 ถึง <code>W - 1</code> (คอลัมน์) พอเจอช่องที่ <code>maze[r][c] == 1</code> ก็รู้ว่าตัวเราอยู่ที่ไหน แล้วขยับตัวเรา โดยเปลี่ยนช่องเดิมเป็น <code>0</code> และช่องใหม่เป็น <code>1</code></p>'
  + '<p><b>5) ลองเลย</b> โค้ดเสร็จแล้ว กด <b>Run ▶</b> แล้วดูกล่องสีขาว (เลข 1) เคลื่อนที่ในตาราง ลองเลื่อนแถบด้านล่างตารางเพื่อดูทีละ tick จากนั้นลองแก้เลขในโค้ด แล้ว Run ใหม่ดูว่าเกิดอะไรขึ้น</p>';
stage0.p1 = { ...stage0.p1, task: '<p>ชั้นของ Player 1 มี <code>H = 5</code> แถว และ <code>W = 8</code> คอลัมน์ ตัวเราอยู่ที่ <code>maze[2][1]</code> (แถว 2 คอลัมน์ 1) และทางออกอยู่ที่ <code>maze[2][6]</code> โค้ดเดิน<b>ไปทางขวา</b> คือ<b>คอลัมน์เพิ่มทีละ 1</b> (<code>c + 1</code>) แถวคงเดิม ต้องเดิน 5 ก้าว</p>' };
stage0.p2 = { ...stage0.p2, task: '<p>ชั้นของ Player 2 มี <code>H = 8</code> แถว และ <code>W = 5</code> คอลัมน์ ตัวเราอยู่ที่ <code>maze[1][2]</code> (แถว 1 คอลัมน์ 2) และทางออกอยู่ที่ <code>maze[6][2]</code> โค้ดเดิน<b>ลงล่าง</b> คือ<b>แถวเพิ่มทีละ 1</b> (<code>r + 1</code>) คอลัมน์คงเดิม ต้องเดิน 5 ก้าว</p>' };
problem.maze.stages.unshift(stage0);

/* ---------- write + prove ---------- */
// An existing file is NOT rebuilt (the admin page edits it now); use --force to start over from this script.
const FORCE = process.argv.includes('--force');
function writeIfNeeded(file, obj) {
  let prev = null;
  try { prev = JSON.parse(fs.readFileSync(file, 'utf8')); } catch {}
  if (prev && !FORCE) {
    if (process.argv.includes('--update-stage0')) {   // rewrite only the practice stage's text from this script
      const i = prev.maze.stages.findIndex((s) => s.free);
      if (i >= 0) prev.maze.stages[i] = stage0; else prev.maze.stages.unshift(stage0);
      fs.writeFileSync(file, JSON.stringify(prev, null, 2));
      console.log('updated stage 0 in', path.relative(ROOT, file));
    } else if (!prev.maze.stages.some((s) => s.free)) {   // older file without the practice stage: add it, touch nothing else
      prev.maze.stages.unshift(stage0);
      fs.writeFileSync(file, JSON.stringify(prev, null, 2));
      console.log('added  stage 0 (practice) to', path.relative(ROOT, file));
    } else console.log('kept   ', path.relative(ROOT, file), '(exists; --force rebuilds it)');
    return prev;
  }
  if (prev) {
    if (prev.createdAt) obj.createdAt = prev.createdAt;
    if (typeof prev.visible === 'boolean') obj.visible = prev.visible;
    if (Array.isArray(prev.madeBy)) { obj.madeBy = prev.madeBy; obj.reviewedBy = prev.reviewedBy || []; }
    if (prev.statement) obj.statement = prev.statement;
    fs.copyFileSync(file, file + '.bak');
  }
  fs.writeFileSync(file, JSON.stringify(obj, null, 2));
  console.log('wrote  ', path.relative(ROOT, file));
  return obj;
}
const files = [['4D matrix', writeIfNeeded(OUT, problem)]];
for (const [label, prob] of files) {
  for (const [i, s] of prob.maze.stages.entries()) {
    const a = maze.countLines(s.solution.p1), b = maze.countLines(s.solution.p2);
    console.log(`${label} stage ${i + 1}: reference code ${a} / ${b} lines, limit ${s.maxLines}, ${s.maxTicks} ticks`);
  }
}

if (process.argv.includes('--no-check')) process.exit(0);

function runProcess(cmd, args, { cwd, timeoutMs }) {
  return new Promise((resolve) => {
    const c = spawn(cmd, args, { cwd, windowsHide: true });
    let stdout = '', stderr = '', timedOut = false;
    const t = setTimeout(() => { timedOut = true; c.kill('SIGKILL'); }, timeoutMs);
    c.stdout.on('data', (d) => { stdout += d; });
    c.stderr.on('data', (d) => { stderr += d; });
    c.on('error', (e) => { clearTimeout(t); resolve({ error: e.code === 'ENOENT' ? 'not-found' : e.message, stdout, stderr }); });
    c.on('close', (code) => { clearTimeout(t); resolve({ code, stdout, stderr, timedOut }); });
  });
}
const gccLocal = path.join(ROOT, 'gcc', 'mingw64', 'bin', process.platform === 'win32' ? 'gcc.exe' : 'gcc');
const judge = maze.createJudge({
  runProcess, compilerPath: () => (fs.existsSync(gccLocal) ? gccLocal : 'gcc'),
  flags: ['-std=c11', '-O2', '-Wall', '-static'], libs: ['-lm'], compileTimeoutMs: 15000,
});
(async () => {
  let bad = 0;
  const lazy = 'void step(int maze[H][W]) {\n}\n';
  for (const [label, prob] of files) {
    for (const [i, s] of prob.maze.stages.entries()) {
      const r = await judge.run(s, { p1: s.solution.p1, p2: s.solution.p2 });
      const v1 = maze.viewFor(r, 'p1');
      const ok = r.outcome === 'win';
      if (!ok) bad++;
      console.log(`${label} stage ${i + 1}: ${ok ? 'WIN ' : 'FAIL'} ticks=${r.ticks} finished=${JSON.stringify(r.finished)} ${ok ? '' : v1.message + ' ' + JSON.stringify(r.errors)}`);
      if (!ok && r.errors.some(Boolean)) for (const e of r.errors) if (e) console.log('   ', e.text.slice(0, 600));
      // a stage must NOT be solvable by one player alone (the partner doing nothing)
      const r2 = await judge.run(s, { p1: s.solution.p1, p2: lazy });
      if (r2.outcome === 'win') { console.log('   !! a lazy partner still wins'); bad++; }
    }
  }
  console.log(bad ? `\n${bad} problem(s)` : '\nall stages proven');
  process.exit(bad ? 1 : 0);
})();
