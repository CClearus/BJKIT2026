// The dice roll: a layer over the page (dark + blurred) where the camp's die (dice-mesh.json, from the user's model, see
// tools/make-dice-mesh.py) drops and tumbles on an invisible floor, seen from straight above, so the top face is the result.
// Dice.pick() chooses, Dice.show(value, label, seed) plays it; the same seed gives the same throw in two windows.
// Self-check of the odds and the physics: node public/js/dice.js
(() => {
  const WEIGHTS = [3, 22, 25, 25, 22, 3];   // chance (%) of 1..6: 1 and 6 are rare; the average stays 3.5
  // the show, for tension: the last tumbles in slow motion, a held breath, then it closes in on the die. Always seen from above.
  const SLOW_PART = 1.3, SLOW_SPEED = 0.4, HOLD_MS = 600, PAN_MS = 1100;
  // ms on screen -> seconds of the throw (`length` seconds long)
  const throwTime = (ms, length) => {
    const t = ms / 1000, fast = Math.max(0, length - SLOW_PART);
    return t < fast ? t : Math.min(length, fast + (t - fast) * SLOW_SPEED);
  };
  const screenMs = (length) => (Math.max(0, length - SLOW_PART) + Math.min(length, SLOW_PART) / SLOW_SPEED) * 1000;

  // six whole numbers, none below 0, adding up to 100 (so each one is a percentage)
  const valid = (w) => Array.isArray(w) && w.length === 6 && w.every((x) => Number.isInteger(x) && x >= 0) && w.reduce((a, b) => a + b) === 100;
  function faceFor(r, weights = WEIGHTS) {  // r in [0, 1)
    let left = r * 100;
    return weights.findIndex((w) => (left -= w) < 0) + 1;
  }
  const pick = (weights) => faceFor(crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32, valid(weights) ? weights : WEIGHTS);

  // ---------------- quaternions [x, y, z, w] ----------------
  const turn = (axis, angle) => { const l = Math.hypot(...axis), s = Math.sin(angle / 2) / l; return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)]; };
  const mul = (a, b) => [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const rotate = (q, v) => { const t = cross(q, v).map((x, i) => x + q[3] * v[i]), u = cross(q, t); return v.map((x, i) => x + 2 * u[i]); };

  // ---------------- physics: a cube (half size 1, mass 1) on the floor y = 0 ----------------
  const GRAVITY = 30, BOUNCE = 0.65, FRICTION = 0.4, WALL_X = 7.5, WALL_Z = 4, MIN_SECONDS = 3.2, MAX_TAIL = 1.1, DT = 1 / 240, INERTIA = 2 / 3;   // a cube turns equally easily about any axis
  const CORNERS = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1]);
  const SIDES = { '+x': [1, 0, 0], '-x': [-1, 0, 0], '+y': [0, 1, 0], '-y': [0, -1, 0], '+z': [0, 0, 1], '-z': [0, 0, -1] };

  function random(seed) {   // mulberry32
    return () => { let t = (seed = (seed + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
  }

  // one throw: 60 frames a second of [position, orientation] until it lies still; null if it never lay flat
  function throwOnce(rand) {
    let p = [-5.5, 6 + rand() * 1.5, (rand() - 0.5) * 3];
    const v = [15 + rand() * 6, -1 - rand() * 2, (rand() - 0.5) * 12];
    const w = [(rand() - 0.5) * 30, (rand() - 0.5) * 30, -14 - rand() * 14];
    let q = turn([rand() - 0.5, rand() - 0.5, rand() - 0.5], rand() * Math.PI * 2);
    const frames = [];
    let still = 0;
    // push at corner r in direction n so that the corner's speed along n changes by `speed`; returns the push
    const push = (r, n, speed) => {
      const arm = cross(r, n), j = speed / (1 + (arm[0] ** 2 + arm[1] ** 2 + arm[2] ** 2) / INERTIA);
      for (let k = 0; k < 3; k++) { v[k] += n[k] * j; w[k] += arm[k] * j / INERTIA; }
      return j;
    };
    const speedAt = (r) => cross(w, r).map((x, k) => x + v[k]);

    for (let step = 0; step < 240 * 9; step++) {
      v[1] -= GRAVITY * DT;
      p = p.map((x, k) => x + v[k] * DT);
      const spin = mul([w[0], w[1], w[2], 0], q);
      q = q.map((x, k) => x + 0.5 * DT * spin[k]);
      const length = Math.hypot(...q);
      q = q.map((x) => x / length);

      const touching = CORNERS.map((c) => rotate(q, c)).filter((r) => p[1] + r[1] < 0);
      for (let pass = 0; pass < 4; pass++) for (const r of touching) {
        const down = speedAt(r)[1];
        if (down >= 0) continue;
        const j = push(r, [0, 1, 0], -down * (1 + (pass === 0 && down < -2 ? BOUNCE : 0)));
        const u = speedAt(r), slide = Math.hypot(u[0], u[2]);
        if (slide > 1e-6) push(r, [-u[0] / slide, 0, -u[2] / slide], Math.min(slide, FRICTION * j * 2));
      }
      if (touching.length) {
        p[1] -= Math.min(...touching.map((r) => p[1] + r[1])) * 0.6;   // lift it back out of the floor
        for (let k = 0; k < 3; k++) { v[k] *= 0.999; w[k] *= 0.999; }  // rolling resistance
      }
      // invisible walls: it comes bouncing back, so it can roll for long without leaving the screen
      for (const [axis, limit] of [[0, WALL_X], [2, WALL_Z]]) for (const c of CORNERS) {
        const r = rotate(q, c), over = Math.abs(p[axis] + r[axis]) - limit;
        if (over <= 0) continue;
        const n = [0, 0, 0]; n[axis] = -Math.sign(p[axis] + r[axis]);
        const into = speedAt(r)[axis] * n[axis];
        if (into < 0) push(r, n, -into * 1.7);
        p[axis] += n[axis] * over * 0.6;
      }
      if (step % 4 === 0) frames.push([p, q]);
      still = touching.length >= 3 && Math.hypot(...v) < 0.25 && Math.hypot(...w) < 0.25 ? still + 1 : 0;
      if (still > 30) {
        const top = Object.keys(SIDES).find((side) => rotate(q, SIDES[side])[1] > 0.995);
        if (!top) return null;   // leaning on an edge
        frames.push([p, q]);
        return { frames, top };
      }
    }
    return null;
  }

  // the side of the thrown cube that points up the most
  const upSide = (q) => Object.keys(SIDES).reduce((best, side) => (rotate(q, SIDES[side])[1] > rotate(q, SIDES[best])[1] ? side : best));
  // seconds between the last time another side was on top and the end: how long the result has been showing
  function tail(frames) {
    const top = upSide(frames[frames.length - 1][1]);
    let i = frames.length - 1;
    while (i > 0 && upSide(frames[i - 1][1]) === top) i--;
    return (frames.length - i) / 60;
  }

  // The throw that is played: the same seed always gives the same one. For suspense it must roll long enough AND still
  // be flipping near the end; others are thrown again.
  function simulate(seed) {
    const rand = random(seed);
    let spare = null, spareTail = 99;
    for (let tries = 0; tries < 60; tries++) {
      const t = throwOnce(rand);
      if (!t || t.frames.length < MIN_SECONDS * 60) continue;
      const shown = tail(t.frames);
      if (shown <= MAX_TAIL) return t;
      if (shown < spareTail) { spare = t; spareTail = shown; }
    }
    return spare;
  }

  // A cube moves the same however its numbers are painted on, so turn the MODEL so that `side` (of the mesh) is the
  // side `top` (of the thrown cube) that lands upwards.
  function paint(side, top) {
    const a = SIDES[side], b = SIDES[top], dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    if (dot === 1) return [0, 0, 0, 1];
    return turn(dot === -1 ? (a[0] ? [0, 1, 0] : [1, 0, 0]) : cross(a, b), Math.acos(dot));
  }

  if (typeof window === 'undefined') {      // node: the self-check
    const assert = require('assert'), seen = [0, 0, 0, 0, 0, 0];
    for (let i = 0; i < 1000; i++) seen[faceFor((i + 0.5) / 1000) - 1]++;
    assert.deepStrictEqual(seen, WEIGHTS.map((w) => w * 10));
    assert(faceFor(0) === 1 && faceFor(0.999999) === 6 && pick() >= 1);
    assert(valid(WEIGHTS) && !valid([50, 50]) && !valid([101, -1, 0, 0, 0, 0]) && !valid([1, 1, 1, 1, 1, 1]));
    for (const r of [0, 0.5, 0.999999]) assert.strictEqual(faceFor(r, [0, 0, 100, 0, 0, 0]), 3);   // a 0% face never comes up
    for (const a in SIDES) for (const b in SIDES) assert(rotate(paint(a, b), SIDES[a]).every((x, k) => Math.abs(x - SIDES[b][k]) < 1e-9), a + ' to ' + b);
    let longest = 0, shortest = 99;
    const tails = [];
    for (let seed = 1; seed <= 300; seed++) {
      const t = simulate(seed);
      assert(t, 'never lay flat, seed ' + seed);
      const rest = t.frames[t.frames.length - 1][0];
      assert(Math.abs(rest[1] - 1) < 0.1, 'not on the floor, seed ' + seed);
      longest = Math.max(longest, t.frames.length / 60);
      tails.push(tail(t.frames));
      shortest = Math.min(shortest, t.frames.length / 60);
      for (const [p] of t.frames) assert(Math.abs(p[0]) < WALL_X && Math.abs(p[2]) < WALL_Z, 'left the box, seed ' + seed);
    }
    assert(shortest >= MIN_SECONDS, 'too short: ' + shortest);
    tails.sort((a, b) => a - b);
    assert(tails[285] <= MAX_TAIL + 0.2, 'the result shows too early: ' + tails[285]);   // 95% of throws
    const length = 4;
    assert(throwTime(0, length) === 0 && Math.abs(throwTime(screenMs(length), length) - length) < 1e-9 && throwTime(1e9, length) === length);
    return console.log('dice ok: odds', seen, '| 300 throws land flat inside the box, rolling', shortest.toFixed(1), 'to', longest.toFixed(1), 's | last flip', tails[150].toFixed(1), 's before the end (median)');
  }

  // ---------------- the layer ----------------
  let box, canvas, number, who, rays, fx, gl, count = 0, at, faces, ready, frame = 0, sparkle = 0, done = true, closer = 0, closed = () => {};
  const SHOW_NUMBER_MS = 3500;   // then the layer closes by itself, so the board is free for the walk

  function build() {
    const style = document.createElement('style');
    style.textContent = `
      .dice { border: 0; padding: 0; margin: 0; width: 100vw; height: 100vh; max-width: none; max-height: none; background: rgba(0,0,0,.62); -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px); color: #fff; overflow: hidden; text-align: center; }
      .dice::backdrop { background: transparent; }
      .dice canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
      .dice p, .dice small { position: absolute; left: 0; right: 0; margin: 0; text-shadow: 0 2px 8px rgba(0,0,0,.6); }
      .dice p { top: 6vh; font: 700 clamp(1.1rem, 3vmin, 1.8rem) var(--font-ui); }
      .dice small { bottom: 2vh; opacity: .7; font-size: .9rem; }
      @font-face { font-family: "Dice Casino"; src: url("fonts/Rye-digits.woff2") format("woff2"); }
      /* the winning number: behind the die, to its right */
      .dice output { position: absolute; left: calc(50% + 28vmin); top: 50%; translate: -50% -50%; pointer-events: none; }
      .dice output { font: 52vmin/1 "Dice Casino", Georgia, serif; color: #ffcc33; -webkit-text-stroke: .6vmin #7a0c0c; paint-order: stroke fill;
        filter: drop-shadow(0 .6vmin 0 #b3141a) drop-shadow(0 1.4vmin 0 #4d0707) drop-shadow(0 0 5vmin rgba(255,190,40,.8)); }
      .dice output:empty { display: none; }
      .dice output.pop { animation: dice-slam .7s cubic-bezier(.2,.9,.25,1) both; }
      /* light rays turning around the die, behind it, out past every corner of the screen */
      .dice .rays { position: absolute; left: 50%; top: 50%; width: 240vmax; height: 240vmax; translate: -50% -50%; border-radius: 50%; pointer-events: none; opacity: 0; transition: opacity .5s;
        background: radial-gradient(closest-side, rgba(255,210,90,.55), transparent 30%), repeating-conic-gradient(rgba(255,205,70,.42) 0 7deg, rgba(255,205,70,.06) 7deg 15deg); }
      .dice .rays.on { opacity: 1; animation: dice-rays 14s linear infinite; }
      .dice canvas.fx { pointer-events: none; }
      @keyframes dice-slam { 0% { opacity: 0; transform: scale(3.2) rotate(-18deg); } 55% { opacity: 1; transform: scale(.86) rotate(5deg); } 75% { transform: scale(1.1) rotate(-2deg); } 100% { transform: none; } }
      @keyframes dice-rays { to { rotate: 360deg; } }
      @media (prefers-reduced-motion: reduce) { .dice output.pop, .dice .rays.on { animation: none; } }`;
    box = document.createElement('dialog');
    box.className = 'dice';
    box.setAttribute('aria-label', 'Dice roll');
    who = document.createElement('p');
    canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    number = document.createElement('output');
    rays = document.createElement('div');
    rays.className = 'rays';
    rays.setAttribute('aria-hidden', 'true');
    fx = document.createElement('canvas');
    fx.className = 'fx';
    fx.setAttribute('aria-hidden', 'true');
    const hint = document.createElement('small');
    hint.textContent = 'Click or press Esc to close';
    box.append(rays, number, canvas, fx, who, hint);   // later ones are drawn on top
    box.onclose = () => { cancelAnimationFrame(sparkle); clearTimeout(closer); closed(); };
    box.onclick = () => { if (done) box.close(); };
    box.oncancel = (e) => { if (!done) e.preventDefault(); };   // not while it is still rolling
    document.head.append(style);
    document.body.append(box);
  }

  async function load() {
    gl = canvas.getContext('webgl');
    if (!gl) throw new Error('no WebGL');
    const mesh = await (await fetch('dice-mesh.json')).json();
    faces = mesh.faces;
    const program = gl.createProgram();
    for (const [type, source] of [
      // q, pos: the die in the world, seen from straight above (screen up = -z). lens: (x, y scale, distance).
      [gl.VERTEX_SHADER, `attribute vec3 p, n; attribute float red; uniform vec4 q; uniform vec3 pos, lens; uniform mediump float shadow;
        varying vec3 vn; varying float vr;
        vec3 spin(vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
        void main() { vec3 v = spin(p) + pos; vn = spin(n); vr = red;
          if (shadow > 0.5) { v.xz += v.y * vec2(0.2, -0.23); v.y = 0.0; }   // cast away from the light, so height shows
          vec3 e = vec3(v.x, -v.z, v.y - 1.0);
          float d = lens.z - e.z; gl_Position = vec4(e.xy * lens.xy, -e.z * d / 40.0, d); }`],
      [gl.FRAGMENT_SHADER, `precision mediump float; uniform mediump float shadow; varying vec3 vn; varying float vr;
        void main() { if (shadow > 0.5) { gl_FragColor = vec4(0.0, 0.0, 0.0, 0.35); return; }
          float light = 0.5 + 0.5 * max(dot(normalize(vn), normalize(vec3(-0.35, 0.85, 0.4))), 0.0);
          vec3 base = mix(vec3(0.97, 0.95, 0.91), vec3(0.85, 0.07, 0.07), step(0.5, vr)); gl_FragColor = vec4(base * light, 1.0); }`]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh.data), gl.STATIC_DRAW);
    [['p', 3, 0], ['n', 3, 3], ['red', 1, 6]].forEach(([name, size, offset]) => {
      const a = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, size, gl.FLOAT, false, 28, offset * 4);
    });
    at = Object.fromEntries(['q', 'pos', 'lens', 'shadow'].map((name) => [name, gl.getUniformLocation(program, name)]));
    count = mesh.data.length / 7;
    gl.enable(gl.DEPTH_TEST);
  }

  // over: 0 = wide enough for the whole throw, 1 = close on the die at rest (the origin)
  function draw(p, q, over, near = 0) {
    const dpr = Math.min(devicePixelRatio || 1, 2), width = Math.round(canvas.clientWidth * dpr), height = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; gl.viewport(0, 0, width, height); }
    const mix = (a, b) => a + (b - a) * over;
    const half = mix(Math.max(6, 9 * height / width) * (1 - 0.15 * near), 3.4), distance = 18, small = Math.min(width, height);
    gl.uniform3f(at.lens, distance / half * small / width, distance / half * small / height, distance);
    gl.uniform3fv(at.pos, p);
    gl.uniform4fv(at.q, q);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(at.shadow, 1); gl.drawArrays(gl.TRIANGLES, 0, count);   // the die flattened on the floor
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(at.shadow, 0); gl.drawArrays(gl.TRIANGLES, 0, count);
  }

  // a jackpot burst from the number: spinning gold coins, sparks and red confetti
  function burst() {
    const pen = fx.getContext('2d'), width = fx.width = fx.clientWidth, height = fx.height = fx.clientHeight, unit = Math.min(width, height) / 100;
    const x = width / 2 + 28 * unit, y = height / 2;
    const bits = Array.from({ length: 220 }, (_, i) => {
      const angle = Math.random() * Math.PI * 2, speed = (35 + Math.random() * 95) * unit;
      return { kind: i % 3, x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 35 * unit, size: (0.8 + Math.random() * 1.6) * unit,
        spin: Math.random() * 12 - 6, wait: i < 150 ? 0 : 0.45, life: 1.6 + Math.random() * 1.4 };   // two waves
    });
    let last = performance.now(), age = 0;
    const step = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now; age += dt;
      pen.clearRect(0, 0, width, height);
      let alive = false;
      for (const b of bits) {
        const t = age - b.wait;
        if (t < 0 || t > b.life) { alive = alive || t < 0; continue; }
        alive = true;
        b.vx *= 0.975; b.vy = b.vy * 0.975 + 90 * unit * dt;   // air drag and gravity
        b.x += b.vx * dt; b.y += b.vy * dt;
        pen.save();
        pen.globalAlpha = Math.min(1, (b.life - t) * 2);
        pen.translate(b.x, b.y);
        if (b.kind === 0) {          // coin, flipping
          pen.scale(Math.max(0.12, Math.abs(Math.cos(t * b.spin * 2))), 1);
          pen.beginPath(); pen.arc(0, 0, b.size, 0, Math.PI * 2);
          pen.fillStyle = '#ffc21a'; pen.fill(); pen.lineWidth = b.size * 0.25; pen.strokeStyle = '#a96b00'; pen.stroke();
        } else if (b.kind === 1) {   // spark, stretched along its flight
          pen.rotate(Math.atan2(b.vy, b.vx));
          pen.fillStyle = '#fff4c2'; pen.fillRect(-b.size * 2, -b.size * 0.15, b.size * 4, b.size * 0.3);
        } else {                     // confetti
          pen.rotate(t * b.spin);
          pen.fillStyle = '#e0262d'; pen.fillRect(-b.size * 0.8, -b.size * 0.4, b.size * 1.6, b.size * 0.8);
        }
        pen.restore();
      }
      if (alive) sparkle = requestAnimationFrame(step);
    };
    sparkle = requestAnimationFrame(step);
  }

  // plays the roll; the promise resolves when the layer has closed
  function show(value, label, seed = 1) {
    if (!box) build();
    clearTimeout(closer);
    const over = new Promise((resolve) => { const before = closed; closed = () => { closed = () => {}; before(); resolve(); }; });
    play(value, label, seed);
    return over;
  }

  async function play(value, label, seed) {
    cancelAnimationFrame(frame);
    cancelAnimationFrame(sparkle);
    done = false;
    const mine = (show.latest = (show.latest || 0) + 1);
    who.textContent = label || '';
    number.textContent = ''; number.className = ''; rays.classList.remove('on');
    fx.width = fx.width;   // wipe the last burst
    document.fonts.load('1em "Dice Casino"', '123456').catch(() => {});
    if (!box.open) box.showModal();
    const finish = () => {
      done = true; closer = setTimeout(() => box.close(), SHOW_NUMBER_MS); void number.offsetWidth; number.textContent = value; number.className = 'pop'; rays.classList.add('on');
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) burst();
    };
    let thrown;
    try { await (ready || (ready = load())); thrown = simulate(seed); if (!thrown) throw new Error('no throw'); }
    catch (e) { console.error('dice:', e); ready = null; canvas.hidden = true; return finish(); }   // no 3D: just the number
    if (mine !== show.latest) return;
    canvas.hidden = false;
    const { frames, top } = thrown, rest = frames[frames.length - 1][0], model = paint(faces[value], top);
    const length = (frames.length - 1) / 60, rolling = screenMs(length), pan = rolling + HOLD_MS, end = pan + PAN_MS;
    const skip = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const from = performance.now();
    const step = (now) => {
      const t = skip ? end : Math.max(0, now - from);
      const [p, q] = frames[Math.min(frames.length - 1, Math.round(throwTime(t, length) * 60))];
      const ease = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
      const over = ease((t - pan) / PAN_MS);
      const near = ease((t - (length - SLOW_PART) * 1000) / (SLOW_PART / SLOW_SPEED * 1000));   // creep closer in slow motion
      draw([p[0] - rest[0] * over, p[1], p[2] - rest[2] * over], mul(q, model), over, near);
      if (t < end) frame = requestAnimationFrame(step); else finish();
    };
    step(from);
  }

  window.Dice = { pick, show, valid, defaults: WEIGHTS };
})();
