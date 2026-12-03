// Loading screen: one still picture (wagyu.jpg, black background) and one line. Nothing moves.
// Include it in <head>, right after css/theme.css:  <script src="js/loader.js"></script>
(function () {
  const MIN_SHOW_MS = 1200;  // long enough to actually see it
  const PIC_WAIT_MS = 2500;  // don't hold the page back for a slow picture
  const MAX_SHOW_MS = 8000;  // hard cap, whatever happens
  const FADE_MS = 280;

  const style = document.createElement('style');
  style.textContent = `
    .page-loader {
      position: fixed; inset: 0; z-index: 2147483647;
      display: grid; place-content: center; justify-items: center; gap: 12px;
      background: #000; color: #ddd; font: 600 1.15rem Sarabun, sans-serif;
      transition: opacity ${FADE_MS}ms ease, visibility 0s linear ${FADE_MS}ms;
    }
    .page-loader.out { opacity: 0; visibility: hidden; }
    .page-loader img { width: min(300px, 80vw); height: auto; }
    .page-loader p { position: relative; margin: 0; padding: 10px 20px; border-radius: 18px; background: #fff; color: #111; }
    .page-loader p::after { content: ''; position: absolute; left: 50%; top: 100%; margin-left: -10px; border: 10px solid transparent; border-top: 12px solid #fff; border-bottom: 0; }
    @media (prefers-reduced-motion: reduce) {
      .page-loader { transition: none; }
    }`;
  document.head.appendChild(style);

  const el = document.createElement('div');
  el.className = 'page-loader';
  el.setAttribute('role', 'status');
  el.setAttribute('aria-label', 'Loading');
  const img = document.createElement('img');
  img.alt = '';
  const line = document.createElement('p');
  line.textContent = 'ฉันชอบภาษา C';
  el.append(line, img);   // speech bubble above the cow
  document.documentElement.appendChild(el);

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  const picSettled = new Promise((settle) => {
    img.onload = img.onerror = settle;
    img.src = 'wagyu.jpg';
  });

  const pageLoaded = new Promise((r) => {
    if (document.readyState === 'complete') r();
    else window.addEventListener('load', r, { once: true });
  });

  let hidden = false;
  function hide() {
    if (hidden) return;
    hidden = true;
    el.classList.add('out');
    setTimeout(() => el.remove(), FADE_MS + 50);
  }

  // A page can keep the loader up for something slow of its own (the main page: the Unity board):
  //   PageLoader.holdUntil(promise, maxMs)  -> stays until the promise settles (or maxMs from the start)
  //   PageLoader.progress(0..1)              -> thin bar under the picture
  const startedAt = Date.now();
  const holds = [];
  let holdCapMs = MAX_SHOW_MS;
  function holdUntil(promise, maxMs) {
    holds.push(Promise.resolve(promise).catch(() => {}));
    holdCapMs = Math.max(holdCapMs, maxMs || 0);
  }
  let bar = null;
  function progress(p) {
    if (hidden) return;
    if (!bar) {
      const s = document.createElement('style');
      s.textContent = `
        .page-loader .pl-bar { width: min(240px, 60vw); height: 5px; border-radius: 99px; overflow: hidden;
          background: color-mix(in srgb, currentColor 14%, transparent); color: var(--muted, #888); }
        .page-loader .pl-bar i { display: block; height: 100%; width: 0; border-radius: inherit; background: currentColor; transition: width .25s ease; }`;
      document.head.appendChild(s);
      bar = document.createElement('div');
      bar.className = 'pl-bar';
      bar.appendChild(document.createElement('i'));
      el.appendChild(bar);
    }
    bar.firstChild.style.width = Math.round(Math.max(0, Math.min(1, p)) * 100) + '%';
  }

  Promise.race([
    Promise.all([pageLoaded, Promise.race([picSettled, wait(PIC_WAIT_MS)]), wait(MIN_SHOW_MS)]),
    wait(MAX_SHOW_MS),
  ])
    .then(() => Promise.race([Promise.all(holds), wait(Math.max(0, holdCapMs - (Date.now() - startedAt)))]))
    .then(hide);

  window.PageLoader = { hide, holdUntil, progress };
})();
