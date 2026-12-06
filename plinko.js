'use strict';
// Plinko: the ball makes ROWS left/right choices (a fair coin each), so the slot is binomial. The server draws, the page only animates the path.
// Bet levels: each bet has its own prize table (credits per bucket); the outer buckets hold the top prize. Self-check: node plinko.js
const ROWS = 8;
const WAYS = [1, 8, 28, 56, 70, 56, 28, 8, 1];          // ways to land in each slot, out of 2^ROWS = 256
const LEVELS = [                                         // RTP about 92% each (see the self-check)
  { bet: 20, pay: [40, 30, 26, 18, 10, 18, 26, 30, 40] },
  { bet: 40, pay: [80, 60, 52, 36, 20, 36, 52, 60, 80] },
  { bet: 60, pay: [100, 88, 78, 54, 30, 54, 78, 88, 100] },
];
const BETS = LEVELS.map((l) => l.bet);

function drop(bet, rnd = Math.random) {
  const level = LEVELS.find((l) => l.bet === bet);
  if (!level) throw new Error('bad bet');
  const path = [];                                       // 1 = right
  for (let i = 0; i < ROWS; i++) path.push(rnd() < 0.5 ? 1 : 0);
  const slot = path.reduce((a, b) => a + b, 0);
  const win = level.pay[slot];
  return { path, slot, win, mult: Math.round(win / bet * 100) / 100 };
}

module.exports = { ROWS, WAYS, LEVELS, BETS, drop };

if (require.main === module) {
  for (const l of LEVELS) {
    const rtp = WAYS.reduce((a, w, i) => a + w * l.pay[i], 0) / 256 / l.bet;
    console.log('bet', l.bet, 'top', l.pay[0], 'RTP', rtp.toFixed(3));
    if (!(rtp > 0.85 && rtp < 1)) { console.log('RTP out of range'); process.exit(1); }
  }
  const d = drop(60, () => 0.1);                         // always right: far edge = top prize
  if (d.slot !== ROWS || d.win !== 100) { console.log('edge wrong', d); process.exit(1); }
  console.log('plinko.js ok');
}
