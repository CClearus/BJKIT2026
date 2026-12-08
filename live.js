// Live updates (Server-Sent Events, no packages): GET /api/live keeps a connection open and the server
// writes one word whenever something is saved, so pages refresh at once instead of waiting for their timer.
// Topics: state (any team's progress, hints, money, parts, inventory), code (shared co-op code),
// board (team positions, map edits), timer, problems (added / changed / hidden).
// Only the topic name is sent, never data: each page then asks its normal routes, which check who may see what.
const clients = new Set();
const pending = new Set();
let flushTimer = null;

function emit(topic) {
  pending.add(topic);
  if (flushTimer) return;
  flushTimer = setTimeout(() => {          // many saves in a burst = one message per topic
    flushTimer = null;
    const msg = [...pending].map((t) => `event: ${t}\ndata: 1\n\n`).join('');
    pending.clear();
    for (const res of clients) res.write(msg);
  }, 120);
}

function open(req, res) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no',            // nginx: don't hold the stream back
  });
  // 2 KB of padding pushes the first bytes through a proxy that buffers (Hostinger's front server may);
  // 'hello' and the 20 s 'ping' are real events, so the page knows messages really get through
  res.write(`retry: 1500\n:${' '.repeat(2048)}\n\nevent: hello\ndata: 1\n\n`);
  clients.add(res);
  const ping = setInterval(() => res.write('event: ping\ndata: 1\n\n'), 20000);
  // close after 100 s: hosts that cut long requests (Hostinger: 120 s) never see one; the browser reconnects
  const end = setTimeout(() => res.end('event: bye\ndata: 1\n\n'), 100000);   // 'bye' = planned, nothing was missed
  const done = () => { clearInterval(ping); clearTimeout(end); clients.delete(res); };
  req.on('close', done);
  res.on('close', done);
}

module.exports = { emit, open, count: () => clients.size };
