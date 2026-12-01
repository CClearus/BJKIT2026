// Best-effort anti-cheating for the problem text (play.html): no selecting, copying, dragging, printing,
// and the text is hidden while the window is not focused or while PrintScreen is pressed.
// A web page cannot truly block screenshots (phones, a second camera, OS tools), so this only makes it hard.
// The code editors are NOT covered: students can copy their own code.
(function () {
  const pane = document.getElementById('problem-pane');
  if (!pane) return;

  const style = document.createElement('style');
  style.textContent = `
    #problem-pane, #problem-pane * { -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
    #problem-pane img, #problem-pane video { -webkit-user-drag: none; }
    #problem-pane.shield > * { visibility: hidden; }
    #problem-pane.shield::after {
      content: 'Problem hidden while this window is not in focus'; position: absolute; inset: 0; z-index: 9;
      display: flex; align-items: center; justify-content: center; text-align: center; padding: 24px;
      font: 500 1rem var(--font-ui, system-ui); color: var(--muted, #888); background: var(--bg, #fff);
    }
    @media print { #problem-pane { display: none !important; } body::before { content: 'Printing is disabled.'; } }`;
  document.head.appendChild(style);
  if (getComputedStyle(pane).position === 'static') pane.style.position = 'relative';

  const stop = (e) => { e.preventDefault(); };
  ['copy', 'cut', 'contextmenu', 'dragstart', 'selectstart'].forEach((t) => pane.addEventListener(t, stop));
  // a selection that started elsewhere and swept into the problem text
  document.addEventListener('copy', (e) => {
    const s = getSelection();
    if (s && s.rangeCount && s.toString() && pane.contains(s.getRangeAt(0).commonAncestorContainer)) e.preventDefault();
  });

  // hide while the window is unfocused (the snipping tool / screenshot overlay takes focus) or the tab is hidden
  const shield = (on) => pane.classList.toggle('shield', on);
  window.addEventListener('blur', () => shield(true));
  window.addEventListener('focus', () => shield(false));
  document.addEventListener('visibilitychange', () => shield(document.hidden));

  // PrintScreen: hide, empty the clipboard, restore a moment later
  document.addEventListener('keyup', (e) => {
    if (e.key !== 'PrintScreen') return;
    shield(true);
    try { navigator.clipboard.writeText(''); } catch (_) { /* needs focus + permission */ }
    setTimeout(() => shield(!document.hasFocus()), 1500);
  });
  document.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (e.key === 'PrintScreen') shield(true);
    if ((e.ctrlKey || e.metaKey) && (k === 'p' || k === 's' || k === 'u')) e.preventDefault(); // print / save page / view source
  });
})();
