'use strict';
// Plinko: the ball makes ROWS left/right choices (a fair coin each), so the slot is binomial. The server draws, the page only animates the path.
// Bet levels: each bet has its own prize table (credits per bucket); the outer buckets hold the top prize. Self-check: node plinko.js
const ROWS = 8;
const WAYS = [1, 8, 28, 56, 70, 56, 28, 8, 1];          // ways to land in each slot, out of 2^ROWS = 256
// Every bucket but the middle one pays more than the bet (profit on about 73% of balls, user: give students a reason
// to play); the middle bucket keeps the return just under 100% so Plinko can't be farmed for board money.
const LEVELS = [                                         // RTP about 96-97% each (see the self-check)
  { bet: 20, pay: [40, 30, 24, 21, 10, 21, 24, 30, 40] },
  { bet: 40, pay: [80, 60, 48, 42, 20, 42, 48, 60, 80] },
  { bet: 60, pay: [100, 88, 72, 63, 30, 63, 72, 88, 100] },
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
    const profit = WAYS.reduce((a, w, i) => a + (l.pay[i] > l.bet ? w : 0), 0) / 256;
    console.log('  profit chance', (profit * 100).toFixed(1) + '%');
    if (!(rtp > 0.85 && rtp < 1)) { console.log('RTP out of range'); process.exit(1); }
    if (profit < 0.7) { console.log('profit chance too low'); process.exit(1); }
  }
  const d = drop(60, () => 0.1);                         // always right: far edge = top prize
  if (d.slot !== ROWS || d.win !== 100) { console.log('edge wrong', d); process.exit(1); }
  console.log('plinko.js ok');
}
