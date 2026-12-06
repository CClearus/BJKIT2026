'use strict';
// Slot machine "Scarab Fire": 5 reels x 3 rows, 5 paylines, 3+ equal symbols from the left win.
// The server draws the result; the page only plays it. Self-check (RTP over a million spins): node casino.js
const SYMBOLS = ['scarab', 'ankh', 'eye', 'jackal', 'pyramid', 'pharaoh'];
const WEIGHT = [30, 24, 18, 14, 9, 5];                     // how common each symbol is on a reel
const PAY = [[5, 16, 55], [9, 28, 90], [16, 50, 170], [34, 100, 340], [66, 200, 800], [130, 440, 3300]];   // x line bet for 3 / 4 / 5
const LINES = [[1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2], [0, 1, 2, 1, 0], [2, 1, 0, 1, 2]];   // row per reel
const BETS = [5, 10, 25, 50];                              // total bet, split over the 5 lines
const TOTAL = WEIGHT.reduce((a, b) => a + b, 0);

function draw(rnd) {
  let r = rnd() * TOTAL;
  for (let i = 0; i < WEIGHT.length; i++) { r -= WEIGHT[i]; if (r < 0) return i; }
  return WEIGHT.length - 1;
}
// grid[row][reel] = symbol index
function spin(bet, rnd = Math.random) {
  const grid = [0, 1, 2].map(() => [0, 1, 2, 3, 4].map(() => draw(rnd)));
  const lineBet = bet / 5, wins = [];
  LINES.forEach((line, li) => {
    const first = grid[line[0]][0];
    let n = 1;
    while (n < 5 && grid[line[n]][n] === first) n++;
    if (n >= 3) wins.push({ line: li, symbol: first, count: n, pay: PAY[first][n - 3] * lineBet });
  });
  return { grid, wins, win: wins.reduce((a, w) => a + w.pay, 0) };
}

module.exports = { SYMBOLS, BETS, LINES, spin };

if (require.main === module) {
  let out = 0; const N = 1e6;
  for (let i = 0; i < N; i++) out += spin(5).win;
  const rtp = out / (N * 5);
  console.log('RTP', rtp.toFixed(3));
  if (!(rtp > 0.85 && rtp < 1)) { console.log('RTP out of range'); process.exit(1); }
  const s = spin(10, () => 0);                             // every cell = scarab: 5 lines x 5 of a kind
  if (s.win !== 5 * 55 * 2) { console.log('payout wrong', s.win); process.exit(1); }
  console.log('casino.js ok');
}
