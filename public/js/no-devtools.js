// Student pages: F12, Ctrl+Shift+I/J/C/K, Ctrl+U and the page's right-click menu do nothing.
// shortcut: a deterrent only; the browser menu still opens the tools and a page cannot hide its source. proctor.js reports open dev tools.
(() => {
  const BLOCK = new Set(['KeyI', 'KeyJ', 'KeyC', 'KeyK']);  // with Ctrl+Shift (Cmd+Alt on a Mac)
  addEventListener('keydown', (e) => {
    const mod = e.ctrlKey || e.metaKey;
    if (e.code === 'F12' || (mod && (e.shiftKey || e.altKey) && BLOCK.has(e.code)) || (mod && e.code === 'KeyU')) e.preventDefault();
  }, true);
  // right-click still works in text boxes and code editors (paste)
  addEventListener('contextmenu', (e) => {
    if (!e.target.closest('input, textarea, [contenteditable="true"], .CodeMirror')) e.preventDefault();
  }, true);
})();
