// First-time walkthrough of the first mission (play.html): the screen is darkened and blurred, with a clear hole over
// the part being explained. Tutorial.maybeShow(username) shows it once per account.
// shortcut: "seen" is remembered in this browser only; keep it on the server if it must not repeat on a second device.
window.Tutorial = (function () {
  // Animated pictures. data-s = whose turn (same number = together); inside a turn an element is typed
  // (data-type), flies in from the element with data-key (data-from), fills like a clock (data-bar) or just appears.
  const kw = (t) => `<em>${t}</em>`;
  const line = (n, html) => `<div class="tg-line"><i>${n}</i><span>${html}</span></div>`;
  const T = (s, html) => `<span data-s="${s}" data-type>${html}</span>`;
  const A = (s, html, cls = '') => `<span data-s="${s}" class="${cls}">${html}</span>`;
  const F = (s, from, text, cls = '') => `<mark data-s="${s}" data-from="${from}" class="${cls}">${text}</mark>`;
  const K = (key, text, cls = '') => `<mark data-key="${key}" class="${cls}">${text}</mark>`;
  // a variable drawn as a named box; its value arrives on turn s, flying from `from`
  const BOX = (name, value, s, from, key, cls = '') => `<span class="vbox"><mark class="${cls}">${name}</mark><b data-s="${s}" data-from="${from}" data-key="${key}">${value}</b></span>`;
  const N = '<mark>n</mark>', D = '<mark class="d">d</mark>';

  // variable names travel from the problem's sentence into the code, then the numbers into their boxes
  const INPUT = `
    <div class="ex">
      <div class="ex-h">สมมติโจทย์บอกว่า: รับจำนวนเต็ม ${K('pw', 'w')} และ ${K('ph', 'h', 'd')}<br>ระบบจะป้อน 2 บรรทัด:<div class="feed"><b data-key="i3">3</b><b data-key="i4">4</b></div></div>
<pre><s>// 1. ประกาศตัวแปร</s>
${T(1, kw('int') + ' ')}${F(2, 'pw', 'w')}${T(3, ', ')}${F(4, 'ph', 'h', 'd')}${T(5, ';')}
<s>// 2. อ่านค่า</s>
${T(6, 'scanf("%d %d", &amp;')}${F(7, 'pw', 'w')}${T(8, ', &amp;')}${F(9, 'ph', 'h', 'd')}${T(10, ');')}</pre>
      <div class="ex-f mem">ค่าที่เก็บ: ${BOX('w', 3, 11, 'i3', 'bw')}${BOX('h', 4, 12, 'i4', 'bh', 'd')}</div>
    </div>`;

  // each test: the input goes in, what we printed comes out, then the verdict
  const row = (s, a, got, want, ok) => `<tr><td><span data-key="t${s}">${a}</span></td><td><span data-s="${s}" data-from="t${s}">${got}</span></td><td>${A(s + 1, want)}</td><td>${A(s + 2, ok ? 'P' : 'F', ok ? 'ok' : 'no')}</td></tr>`;
  const TESTS = `
    <div class="ex"><div class="ex-h">ตัวอย่างโจทย์: พิมพ์ w × h</div>
      <table><tr><th>input</th><th>น้องพิมพ์</th><th>คำตอบ</th><th>ผล</th></tr>${row(1, '3 4', 12, 12, true)}${row(4, '0 5', 0, 0, true)}${row(7, '7 2', 9, 14, false)}</table>
      <div class="ex-f">${A(10, 'ข้อ 3 ผิดเพราะเขียน <code>w + h</code> แทน <code>w * h</code>')}</div></div>`;

  // i never changes, the printing goes on, the clock runs out
  const LOOP = `
    <div class="ex"><div class="ex-h">สาเหตุที่เจอบ่อย: loop ไม่รู้จบ</div>
<pre>${T(1, kw('int') + ' i = 0;')}
${T(2, kw('while') + ' (i &lt; 10) {')}
${T(3, '    printf("hi");')}     <s>${A(4, '// ลืม i++')}</s>
${T(3, '}')}</pre>
      <div class="ex-f mem"><span class="vbox"><mark>i</mark><b>0</b></span><span class="spam">${T(5, 'hihihihihihihihihihihi…')}</span></div>
      <div class="ex-f clock"><span>เวลา 1 วินาที</span><i><u data-s="5" data-bar></u></i>${A(6, 'T', 'no')}</div></div>`;

  // one main.c: Player 1's lines, the variables in the middle (they live on), Player 2's lines
  const GRAPH = `
    <figure class="tg" aria-label="Player 1 อ่านค่า n และคำนวณ d โดยไม่พิมพ์อะไร Player 2 พิมพ์ d ถ้า input คือ 5 output คือ 10">
      <div class="tg-bar"><u></u><u></u><u></u><b>main.c</b><span>Input: <b data-key="in">5</b></span></div>
      <div class="tg-part p1"><b class="tg-who">Player 1</b>
        <div class="tg-task"><b>โจทย์:</b> อ่าน ${K('qn', 'n')} แล้วเก็บ ${N} × 2 ไว้ในตัวแปร ${K('qd', 'd', 'd')}</div>
        ${line(1, T(1, kw('#include') + ' &lt;stdio.h&gt;'))}${line(2, T(2, kw('int') + ' main(' + kw('void') + ') {'))}${line(3, T(3, '    ' + kw('int') + ' ') + F(4, 'qn', 'n') + T(5, ', ') + F(6, 'qd', 'd', 'd') + T(7, ';'))}${line(4, T(8, '    scanf("%d", &amp;' + N + ');'))}${line(5, T(10, '    ' + D + ' = ' + N + ' * 2;'))}
        <div class="tg-result"><b>Output:</b> ${A(12, '<i>(ว่าง ไม่ต้องพิมพ์อะไร)</i>')}</div>
      </div>
      <div class="tg-seam"><span>${BOX('n', 5, 9, 'in', 'vn')}${BOX('d', 10, 11, 'vn', 'vd', 'd')}</span></div>
      <div class="tg-part p2"><b class="tg-who">Player 2</b>
        <div class="tg-task"><b>โจทย์:</b> พิมพ์ค่า ${D}</div>
        ${line(6, T(13, '    printf("%d", ') + F(14, 'vd', 'd', 'd') + T(15, ');'))}${line(7, T(16, '    ' + kw('return') + ' 0;'))}${line(8, T(17, '}'))}
        <div class="tg-result"><b>Output:</b> <span class="tg-out" data-s="18" data-from="vd">10</span></div>
      </div>
    </figure>
    <p class="tg-note">ถึง output ว่าง ระบบก็ยังตรวจค่าในตัวแปร ต้องตั้ง<b>ชื่อตัวแปรตามที่โจทย์สั่ง</b></p>`;

  // marks as they appear after Submit; turn by turn so the zero and the fix are seen happening
  const marks = (who, cls, list, s) => `<div class="sc-row"><b class="${cls}">${who}</b>${[...list].map((m, k) => `<span class="sc-m ${m === 'P' ? 'p' : 'f'}" data-s="${s + k}" data-pop>${m}</span>`).join('')}</div>`;
  const SCORE = `
    <div class="ex">
      <div class="ex-h">Submit ครั้งแรก</div>
      ${marks('ทีม', '', 'PPPP', 1)}${marks('Player 1', 'one', 'FFFF', 5)}${marks('Player 2', 'two', 'PPFP', 9)}
      <div class="ex-f sc-sum"><span data-s="14" data-pop class="no">Player 1 ไม่ผ่านเลย → 0 คะแนน</span></div>
      <div class="ex-h sc-again"><span data-s="16">Player 1 แก้โค้ด แล้ว Submit ใหม่</span></div>
      ${marks('Player 1', 'one', 'PFFF', 17)}
      <div class="ex-f sc-sum"><span data-s="22" data-pop class="ok">ทั้งสองคนผ่านอย่างน้อย 1 ข้อ → ได้คะแนน ✓</span></div>
    </div>`;

  // most students learned "void main" with no return; here the 0 is seen leaving the program
  const MAIN = `
    <div class="tg">
      <div class="tg-part p1">${line(1, T(1, kw('int') + ' main(' + kw('void') + ') {'))}
        <div class="tg-why">${A(2, '<b>int</b> = พอจบแล้ว <code>main</code> จะส่งตัวเลขกลับไป 1 ตัว<br><b>(void)</b> = ไม่รับค่าอะไรเข้ามา')}</div>
      </div>
      <div class="tg-part p2">${line(8, T(3, '    ' + kw('return') + ' ') + '<span data-s="3" data-type data-key="r0">0</span>' + T(3, ';'))}${line(9, T(4, '}'))}
        <div class="tg-why">${A(5, 'ตัวเลขที่ส่งกลับคือ <b>0</b> = "จบแบบปกติ ไม่มีอะไรผิด"')}</div>
      </div>
      <div class="tg-io">ระบบได้รับ: <span class="vbox"><b data-s="6" data-from="r0">0</b></span> ${A(7, '✓ จบปกติ', 'ok')}</div>
    </div>
    <p class="tg-note">เคยเขียน <code>void main()</code> ที่ไม่มี <code>return</code>? แบบนั้นไม่ใช่ C มาตรฐาน ที่นี่ใช้ <code>int main</code></p>
    <p class="tg-note">โค้ดเริ่มต้นใส่ให้แล้ว: Player 1 มี <code>int main</code> ส่วน Player 2 มี <code>return 0; }</code> <b>อย่าลบ</b> และไม่ต้องเขียน <code>main</code> ซ้ำ</p>`;

  const CENS = '<span class="cens" role="img" aria-label="ถูกเซ็นเซอร์"></span>';   // never put the real thing in the page
  const VERITY = `<div class="vr"><img src="icons/verity.png" alt="" draggable="false"></div>
    <p><b>Hey, it's me! I'm Verity!</b></p>
    <p>I'm your new friend. Stuck? Just ask me, tap me twice.</p>
    <p>You can ask me 3 times. Want more of me? ${CENS}</p>`;

  const STEPS = [
    { title: 'ยินดีต้อนรับ!', html: '<p>ภารกิจจริงเล่นกัน <b>2 คน</b> (Player 1 และ Player 2) รอบทดลองนี้เล่นคนเดียวได้ น้อง ๆ มาดูวิธีทำทีละขั้นกัน</p><p>และสิ่งที่ทำที่นี่ จะมีผลกับ ' + CENS + '</p>' },
    { at: '#code-area', tall: true, title: 'เลือกว่าจะเป็นใคร', html: `<p>กดปุ่ม <b>Choose Player 1</b> หรือ <b>Choose Player 2</b> น้องพิมพ์ได้เฉพาะช่องของตัวเอง</p><p>รอบทดลองนี้ ระบบจะ<b>เติมโค้ดของอีกคนให้</b>เอง</p>
      <p>อยากสลับตำแหน่ง? หลังเลือกแล้วจะมีปุ่ม <b>Leave</b> อยู่ที่หัวช่องของน้อง</p>
      <div class="box pl1 leave-demo" aria-hidden="true"><div class="box-head"><span class="box-toggle">▾ <span class="name">ชื่อของน้อง</span> <span class="file">main.c (top)</span></span><span class="part-act"><button type="button" class="danger" tabindex="-1">Leave</button></span></div></div>
      <p>กด Leave แล้ว<b>โค้ดทั้งสองช่องจะถูกล้าง</b> จากนั้นเลือกใหม่ได้</p>` },
    { sub: true, part: 'story', title: 'ใบโจทย์: เรื่องราว', html: '<p>แท็บ <b>Global</b> คือภาพรวมของทั้งโปรแกรม เริ่มจากอ่านเรื่องราวว่าต้องทำอะไร ทั้งสองคนควรอ่าน</p>' },
    { sub: true, part: 'Input', title: 'Input: ข้อมูลที่ระบบป้อนให้', html: `<p>ระบบเป็นคนป้อนค่า แต่น้องต้อง<b>ประกาศตัวแปรเอง</b> และ<b>อ่านด้วย scanf เอง</b></p>${INPUT}
      <p><code>%d %d</code> อ่านได้แม้อยู่คนละบรรทัด <b>ใช้ชื่อตัวแปรตามโจทย์</b> และอย่าลืม <code>&amp;</code></p>` },
    { sub: true, part: 'Output', title: 'Output: สิ่งที่ต้องพิมพ์', html: `<p>ต้องตรง<b>ทุกตัวอักษร</b> ทั้งตัวพิมพ์เล็ก-ใหญ่ เว้นวรรค และการขึ้นบรรทัด</p>
      <div class="ex"><div class="ex-h">โจทย์ต้องการ: <code>Area = 12</code></div>
        <table><tr><td><code>Area = 12</code></td><td class="ok">✓ ถูก</td></tr><tr><td><code>area = 12</code></td><td class="no">✗ a ตัวเล็ก</td></tr><tr><td><code>Area=12</code></td><td class="no">✗ ไม่เว้นวรรค</td></tr><tr><td><code>Enter w: Area = 12</code></td><td class="no">✗ มีข้อความเกิน</td></tr></table></div>
      <p>ไม่ต้อง printf ถามค่า เช่น "Enter w:" ระบบนับเป็น output ด้วย</p>` },
    { sub: true, part: 'Constraints', title: 'Constraints: ขอบเขต', html: `<p>บอกว่าค่าที่ระบบจะป้อน (หรือสิ่งที่น้องพิมพ์) ต้องอยู่ในเงื่อนไขไหน ใช้เลือกชนิดตัวแปร</p>
      <div class="ex"><div class="ex-h">ตัวอย่าง: 0 ≤ w, h ≤ 1000</div>
        <table><tr><td>ค่ามากสุดของ w × h</td><td>1,000,000</td></tr><tr><td><code>int</code> เก็บได้ราว</td><td>±2,100,000,000</td></tr><tr><td>สรุป</td><td class="ok">int พอ</td></tr></table>
        <div class="ex-f">ถ้าเกินกว่า int ให้ใช้ <code>long long</code></div></div>
      <p>ลองคิดค่าขอบด้วย เช่น 0 และ 1000</p>` },
    { sub: true, part: 'Example', title: 'Example: ตัวอย่าง', html: `<p>ช่อง <b>Input</b> คือสิ่งที่ระบบป้อน ช่อง <b>Output</b> คือสิ่งที่โปรแกรมต้องพิมพ์ออกมาเมื่อได้ input นั้น</p><p>ตัวอย่างไว้ให้เข้าใจโจทย์ ตอนตรวจจริงระบบใช้ค่าอื่นด้วย</p><p>กด <b>Copy</b> เพื่อคัดลอกตัวอย่างได้</p>` },
    { sub: true, part: 'Example', title: 'Test case ทำงานยังไง', html: `<p>ระบบ<b>รันโปรแกรมใหม่ทีละ test case</b> ป้อน input แล้วเอาสิ่งที่น้องพิมพ์ไปเทียบกับคำตอบ</p>${TESTS}
      <p>Test case ตอน Submit <b>ถูกซ่อนไว้</b> และไม่ได้มีแค่ในตัวอย่าง มีทั้งของทีม ของ Player 1 และของ Player 2</p>` },
    { sub: true, at: '#paper .p-meta', scroll: true, title: 'Time limit และ Memory limit', html: `<p><b>Time limit</b>: โปรแกรมต้องจบภายในเวลานี้ ต่อ 1 test case (ข้อนี้ 1 วินาที) ถ้าเกินจะได้ <b class="no">T</b></p>${LOOP}
      <p><b>Memory limit</b>: หน่วยความจำที่โจทย์ให้ใช้ <code>int</code> 1 ตัวใช้ 4 ไบต์ 1 MB จึงเก็บ int ได้ราว 250,000 ตัว สำคัญตอนสร้าง array ใหญ่ ๆ</p>` },
    { at: '#problem-pane', preview: true, title: 'อ่านแท็บของตัวเอง', html: '<p>สมมติว่าน้องเลือก <b>Player 1</b> ใบโจทย์จะมีแท็บชื่อน้องขึ้นมาแบบนี้ ข้างในคืองานที่ <b>น้อง</b> ต้องเขียน</p><p>เพื่อนที่เป็น Player 2 เห็นงานอีกชุด และน้องไม่เห็นของเพื่อน ต้องคุยกัน!</p>' },
    { title: 'โค้ดสองส่วนต่อกัน', html: `<p>สองช่องรวมเป็น<b>โปรแกรมเดียว</b> โค้ดของ Player 2 ต่อท้าย Player 1</p>${GRAPH}` },
    { title: 'int main กับ return 0', html: MAIN },
    { at: '#run-samples', tall: true, title: 'Run examples', html: '<p>กดเพื่อลองรันโปรแกรมกับตัวอย่าง (แก้หรือเพิ่มตัวอย่างเองได้) แล้วกด <b>Run all</b> ผลจะแสดงในช่อง <b>Output</b></p><p>ปุ่มนี้แค่ลอง <b>ยังไม่นับผล</b></p><div class="ex"><div class="ex-h">ถ้าเขียนผิดจะขึ้น <b class="no">Compile error</b> เช่น</div><pre>main.c:7: [Player 1]\nerror: expected \';\' before \'printf\'</pre><div class="ex-f">ดูเลขบรรทัด (<b>7</b>) และชื่อคนเขียน ตัวอย่างนี้ Player 1 ลืม <code>;</code></div></div>' },
    { at: '#submit', title: 'Submit', html: '<p>กดเพื่อส่งตรวจกับ test case ที่ซ่อนอยู่ <b>P</b> = ผ่าน, <b>F</b> = ผิด ผลของแต่ละคนขึ้นที่หัวช่องโค้ดของคนนั้น</p><p>ผ่านครบทุกข้อ = <b>Cleared</b> แล้วข้อถัดไปจะปลดล็อก ส่งใหม่ได้เรื่อย ๆ ระบบเก็บผลที่ดีที่สุด</p>' },
    { title: 'สำคัญมาก!', tall: true, html: `<p>จะได้คะแนน <b>Player 1 และ Player 2 ต้องผ่าน test case ในส่วนของตัวเองอย่างน้อยคนละ 1 ข้อ</b></p>${SCORE}<p>เก็บคะแนนไว้ให้ดี คะแนนเอาไปใช้ ${CENS} ได้</p>` },
    { at: '#paper .p-hint-btn', scroll: true, tall: true, title: 'Verity', html: VERITY },
    { at: '#tutorial-btn', title: 'ดูอีกครั้งได้เสมอ', html: '<p>ลืมตรงไหน กดปุ่ม <b>Tutorial</b> นี้เพื่อดูตั้งแต่ต้นอีกรอบ</p>' },
  ];

  const mk = (m, cls) => `<span class="sc-m ${cls}">${m}</span>`;
  const meaning = [
    ['P', 'p', 'ผ่าน'], ['F', 'f', 'พิมพ์ออกมาแล้ว แต่ไม่ตรงคำตอบ'], ['-', 'b', 'ไม่ได้พิมพ์อะไรเลย'],
    ['C', 'c', 'Compile error: โค้ดผิดไวยากรณ์'], ['T', 't', 'เกินเวลา เช่น loop ไม่จบ'], ['X', 'x', 'โปรแกรมพัง เช่น scanf ลืม <code>&amp;</code>'],
    ['E', 'e', 'จบด้วยเลขที่ไม่ใช่ 0 เช่น <code>return 1;</code>'], ['O', 'o', 'พิมพ์ยาวเกินไป'], ['S', 'b', 'ถูกข้าม ไม่ได้รัน'],
  ];
  const MARKS_STEP = [{
    at: '#box-out', tall: true, title: 'ผลตรวจแปลว่าอะไร',
    html: `<p>กล่อง 1 อัน = test case 1 ข้อ เรียงตามลำดับ</p>
      <div class="ex"><table>${meaning.map(([m, c, text]) => `<tr><td>${mk(m, c)}</td><td>${text}</td></tr>`).join('')}</table></div>
      <div class="ex"><div class="ex-h">ตัวอย่าง: ${mk('P', 'p')} ${mk('P', 'p')} ${mk('F', 'f')} ${mk('-', 'b')}</div><div class="ex-f">ข้อ 1-2 ผ่าน ข้อ 3 คำตอบผิด ข้อ 4 ไม่พิมพ์อะไร = ผ่าน 2 จาก 4</div></div>
      <p>ผลของแต่ละคนอยู่ที่หัวช่องโค้ดของคนนั้น ชี้ที่กล่องเพื่อดูชื่อผล</p>`,
  }];

  const CSS = `
    .tut-shade { position: fixed; inset: 0; z-index: 900; background: rgba(0,0,0,.72); -webkit-backdrop-filter: blur(5px); backdrop-filter: blur(5px); }
    .tut-ring { position: fixed; z-index: 901; border: 3px solid #ffc21a; border-radius: 10px; pointer-events: none; }
    .tut-card {
      position: fixed; z-index: 902; display: flex; flex-direction: column; width: min(420px, calc(100vw - 24px)); max-height: calc(100vh - 24px);
      background: var(--surface); color: var(--text); border: 1px solid var(--border); border-radius: 14px; box-shadow: 0 20px 60px rgba(0,0,0,.5);
      font-family: Sarabun, var(--font-ui); line-height: 1.6;
    }
    .tut-card h2 { margin: 0; padding: 14px 18px 0; font-size: 1.15rem; }
    .tut-body { overflow: auto; padding: 0 18px; }
    .tut-body p { margin: 10px 0; }
    .tut-foot { display: flex; align-items: center; gap: 8px; padding: 12px 18px; }
    .tut-foot .n { margin-right: auto; color: var(--muted); font-size: .85rem; }
    .tg { margin: 12px 0 0; text-align: left; border-radius: 12px; overflow: hidden; border: 1px solid var(--border); background: var(--code-bg); box-shadow: 0 10px 24px rgba(0,0,0,.35); }
    .tg-bar { display: flex; align-items: center; gap: 6px; padding: 7px 12px; border-bottom: 1px solid var(--border); font: 600 .78rem var(--font-mono); color: var(--muted); }
    .tg-bar u { width: 9px; height: 9px; border-radius: 50%; background: var(--border); }
    .tg-bar b { margin-left: 6px; }
    .tg-part { --c: var(--p1); position: relative; padding: 8px 0; border-left: 4px solid var(--c); background: linear-gradient(90deg, color-mix(in srgb, var(--c) 18%, transparent), color-mix(in srgb, var(--c) 4%, transparent)); }
    .tg-part.p2 { --c: var(--p2); }
    .tg-who { position: absolute; right: 10px; top: 8px; padding: 1px 10px; border-radius: 999px; font: 700 .72rem/1.6 var(--font-ui); background: var(--c); color: var(--bg); }
    .tg-line { display: flex; font: 13px/1.55 var(--font-mono); color: var(--syn-text); white-space: pre; }
    .tg-line i { width: 30px; flex: none; padding-right: 10px; text-align: right; font-style: normal; color: var(--muted); opacity: .7; }
    .tg-line em { font-style: normal; color: var(--syn-type); }
    .tut-body mark, .tut-fly { padding: 0 5px; border-radius: 4px; font: 700 13px var(--font-mono); background: #ffc21a; color: #1b1b1f; }
    .tut-body mark.d, .tut-fly.d { background: #4ade80; }   /* each variable has its own colour: n yellow, d green */
    .tg-seam { position: relative; height: 32px; display: flex; justify-content: center; align-items: center; }
    .tg-seam::before { content: ''; position: absolute; left: 0; right: 0; top: 50%; border-top: 2px dashed #ffc21a; }
    .tg-seam > span { position: relative; padding: 0 12px; border-radius: 999px; border: 2px solid #ffc21a; background: var(--code-bg); color: var(--text); font-size: .74rem; font-weight: 700; line-height: 1.5; }
    .tg-note { font-size: .9rem; }
    .tg-bar span { margin-left: auto; color: var(--text); }
    .tg-task, .tg-result { padding: 2px 12px; font-size: .82rem; }
    .tg-task { padding-right: 90px; margin-bottom: 4px; }
    .tg-result { margin-top: 4px; font-family: var(--font-mono); }
    .tg-result i { color: var(--muted); font-style: normal; }
    .tg-out { font-weight: 700; }
    .ex { margin: 10px 0; border: 1px solid var(--border); border-radius: 8px; background: var(--code-bg); font-size: .85rem; }
    .ex-h, .ex-f { padding: 5px 10px; }
    .ex-h { border-bottom: 1px solid var(--border); }
    .ex-f { border-top: 1px solid var(--border); }
    .ex pre { margin: 0; padding: 7px 10px; overflow-x: auto; font: 12.5px/1.6 var(--font-mono); color: var(--syn-text); }
    .ex pre em { font-style: normal; color: var(--syn-type); }
    .ex pre s { text-decoration: none; color: var(--muted); }
    .ex table { width: 100%; border-collapse: collapse; }
    .ex td, .ex th { padding: 3px 10px; text-align: left; }
    .ex tr + tr td { border-top: 1px solid var(--border); }
    .tut-body .ok { color: var(--ok); font-weight: 700; }
    .tut-body .no { color: var(--err); font-weight: 700; }
    .tg-why { padding: 4px 12px 0 30px; font-size: .86rem; }
    .tg-note u { text-underline-offset: 3px; }
    [data-type] { display: inline-block; white-space: pre; }
    .tut-body [data-from], .tut-body [data-key], .tut-body [data-pop] { display: inline-block; }
    .tut-dot { position: fixed; z-index: 902; width: 6px; height: 6px; border-radius: 50%; pointer-events: none; opacity: 0; }
    .feed { display: inline-flex; flex-direction: column; vertical-align: top; margin-left: 8px; font-family: var(--font-mono); margin-top: 2px; }
    .feed b { min-width: 2.4em; padding: 0 8px; border-left: 3px solid var(--muted); }
    .sc-row { display: flex; align-items: center; gap: 4px; padding: 3px 10px; }
    .sc-row > b { width: 70px; flex: none; }
    .sc-row > b.one { color: var(--p1); } .sc-row > b.two { color: var(--p2); }
    .tut-body .sc-m { display: inline-flex; justify-content: center; width: 1.7em; border: 1px solid currentColor; border-radius: 4px; font: 700 .8rem/1.7 var(--font-mono); }
    .sc-m.p { color: var(--ok); } .sc-m.f { color: var(--err); } .sc-m.b { color: var(--muted); } .sc-m.c { color: var(--syn-type); }
    .sc-m.t { color: var(--lv3); } .sc-m.x { color: var(--lv5); } .sc-m.e { color: var(--lv4); } .sc-m.o { color: var(--lv6); }
    .sc-sum { font-weight: 700; }
    .sc-again { border-top: 2px solid var(--border); }
    .tut-fly { position: fixed; left: 0; top: 0; z-index: 903; pointer-events: none; white-space: pre; box-shadow: 0 4px 10px rgba(0,0,0,.5); }
    .vbox { display: inline-flex; align-items: center; gap: 4px; margin: 0 4px; font-family: var(--font-mono); }
    .vbox b { min-width: 2.4em; padding: 0 6px; text-align: center; border: 1px solid var(--muted); border-radius: 3px; background: var(--code-bg); color: var(--text); }
    .vbox b[data-s] { border-color: var(--text); }
    .vbox:has(b[data-s]) { outline: 1px dashed var(--border); outline-offset: 2px; border-radius: 3px; }
    .mem { display: flex; align-items: center; flex-wrap: wrap; gap: 4px; }
    .spam { flex: 1; min-width: 0; overflow: hidden; white-space: nowrap; font-family: var(--font-mono); }
    .clock { display: flex; align-items: center; gap: 8px; }
    .clock i { flex: 1; height: 8px; border: 1px solid var(--border); border-radius: 4px; overflow: hidden; }
    .clock u { display: block; height: 100%; width: 100%; background: var(--err); transform-origin: left; }
    .leave-demo button { outline: 3px solid #ffc21a; outline-offset: 2px; pointer-events: none; margin-right: 4px; }
    .vr { text-align: center; padding-top: 10px; }
    .vr img { width: 90px; height: 90px; }
    .tg-io { padding: 6px 12px; border-top: 1px solid var(--border); font-size: .85rem; }
    @media (max-width: 900px) {   /* the results card has to fit under the output box on a phone */
      .tut-body .ex { margin: 6px 0; line-height: 1.4; }
      .ex td { padding-top: 1px; padding-bottom: 1px; }
      .ex td .sc-m { line-height: 1.4; }
      .tut-body p { margin: 6px 0; }
    }
`;

  // preview(on): the page draws its sheet as Player 1 would see it (a step with preview: true)
  function show(STEPS, preview, done) {
    const el = (tag, cls) => { const e = document.createElement(tag); e.className = cls; return e; };
    const style = document.createElement('style'); style.textContent = CSS;
    const shade = el('div', 'tut-shade'), ring = el('div', 'tut-ring'), card = el('div', 'tut-card');
    card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true'); card.setAttribute('aria-labelledby', 'tut-title');
    card.innerHTML = '<h2 id="tut-title"></h2><div class="tut-body"></div><div class="tut-foot"><span class="n"></span><button type="button" class="replay" title="เล่นภาพเคลื่อนไหวอีกครั้ง" aria-label="เล่นภาพเคลื่อนไหวอีกครั้ง">↻</button><button type="button" class="skip">ข้าม</button><button type="button" class="back">ย้อนกลับ</button><button type="button" class="primary next"></button></div>';
    const q = (s) => card.querySelector(s);
    const behind = [...document.body.children].filter((e) => !/^(SCRIPT|STYLE)$/.test(e.tagName));
    for (const e of behind) e.inert = true;
    document.body.append(style, shade, ring, card);
    let i = 0, main = 0, minor = 0;
    // 1, 2, 3.1, 3.2 ... : a run of `sub` steps shares one main number
    const labels = STEPS.map((s, k) => {
      if (!s.sub) return String(++main);
      if (!(STEPS[k - 1] && STEPS[k - 1].sub)) { main++; minor = 0; }
      return `${main}.${++minor}`;
    });

    // what a step points at: a selector, or one part of the sheet (its heading and everything under it)
    function targets(s) {
      if (!s.part) return s.at ? [document.querySelector(s.at)].filter(Boolean) : [];
      const body = document.querySelector('#paper .p-body');
      if (s.part === 'story') return [body.firstElementChild];
      const h = [...body.querySelectorAll(':scope > h2')].find((x) => x.textContent.startsWith(s.part));
      if (!h) return [body];
      const out = [h];
      for (let e = h.nextElementSibling; e && e.tagName !== 'H2'; e = e.nextElementSibling) out.push(e);
      return out;
    }

    function place() {
      const step = STEPS[i], els = targets(step);
      const narrow = innerWidth <= 900;
      card.style.maxHeight = narrow && els.length ? (step.sub || step.tall ? '66vh' : '48vh') : '';
      let r = null;
      if (els.length) {
        const rs = els.map((e) => e.getBoundingClientRect());
        let left = Math.min(...rs.map((x) => x.left)), top = Math.min(...rs.map((x) => x.top));
        let right = Math.max(...rs.map((x) => x.right)), bottom = Math.max(...rs.map((x) => x.bottom));
        if (!narrow && (step.part || step.scroll)) {   // stay inside the scrolling sheet
          const pane = document.getElementById('problem-pane').getBoundingClientRect();
          top = Math.max(top, pane.top + 5); bottom = Math.min(bottom, pane.bottom - 5);
        }
        r = { left, top, right, bottom, width: right - left, height: bottom - top };
      }
      ring.hidden = !r;
      if (!r) {
        shade.style.clipPath = '';
        card.style.left = (innerWidth - card.offsetWidth) / 2 + 'px';
        card.style.top = Math.max(12, (innerHeight - card.offsetHeight) / 2) + 'px';
        return;
      }
      const pad = 5;
      const x1 = Math.max(0, r.left - pad), y1 = Math.max(0, r.top - pad);
      const x2 = Math.min(innerWidth, r.right + pad), y2 = Math.min(narrow ? innerHeight - card.offsetHeight - 24 : innerHeight, r.bottom + pad);   // phone: stop above the card
      shade.style.clipPath = `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${x1}px ${y1}px, ${x2}px ${y1}px, ${x2}px ${y2}px, ${x1}px ${y2}px, ${x1}px ${y1}px)`;
      Object.assign(ring.style, { left: x1 + 'px', top: y1 + 'px', width: x2 - x1 + 'px', height: y2 - y1 + 'px' });
      const w = card.offsetWidth, h = card.offsetHeight;
      let left = (innerWidth - w) / 2, top = innerHeight - h - 12;            // phone: bottom sheet
      if (!narrow) {
        if (r.height < 100 && r.width < 220) { left = Math.min(innerWidth - w - 12, Math.max(12, r.right - w)); top = y2 + 12; }   // a button: below it
        else { left = r.left + r.width / 2 > innerWidth / 2 ? Math.max(12, x1 - w - 14) : Math.min(innerWidth - w - 12, x2 + 14); top = Math.max(12, (innerHeight - h) / 2); }
      }
      card.style.left = left + 'px';
      card.style.top = top + 'px';
    }
    // plays the picture of the current step; a new step (or ↻) abandons the one still running
    let turn = 0, flying = [];
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const ended = (a) => a.finished.catch(() => {});
    function stop() { turn++; for (const f of flying) f.remove(); flying = []; }
    const colourOf = (el) => (el && el.classList.contains('d') ? '#4ade80' : '#ffc21a');
    // lands with a small bounce and a ring in the value's colour
    function pop(e, colour) {
      return ended(e.animate([
        { opacity: 0, transform: 'scale(1.7)', boxShadow: `0 0 0 0 ${colour}` },
        { opacity: 1, transform: 'scale(.88)', boxShadow: `0 0 0 4px ${colour}`, offset: .45 },
        { transform: 'scale(1.08)', offset: .72 },
        { opacity: 1, transform: 'scale(1)', boxShadow: '0 0 0 14px transparent' },
      ], { duration: 420, easing: 'ease-out' }));
    }
    async function fly(e) {
      const from = q(`[data-key="${e.dataset.from}"]`);
      e.scrollIntoView({ block: 'nearest' });
      const a = from.getBoundingClientRect(), b = e.getBoundingClientRect();
      const colour = colourOf(from.classList.contains('d') ? from : e);
      const ghost = document.createElement('mark');
      ghost.className = 'tut-fly' + (colour === '#4ade80' ? ' d' : '');
      ghost.textContent = from.textContent;
      document.body.appendChild(ghost);
      flying.push(ghost);
      // a curve between the two centres, bowed upwards, sampled so the speed can ease in and out along it
      const p0 = [a.left + a.width / 2, a.top + a.height / 2], p2 = [b.left + b.width / 2, b.top + b.height / 2];
      const far = Math.hypot(p2[0] - p0[0], p2[1] - p0[1]);
      const p1 = [(p0[0] + p2[0]) / 2 + (p2[1] > p0[1] ? 1 : -1) * far * .18, Math.min(p0[1], p2[1]) - 24 - far * .12];
      const at = (t) => [0, 1].map((k) => (1 - t) * (1 - t) * p0[k] + 2 * (1 - t) * t * p1[k] + t * t * p2[k]);
      const ease = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(2 - 2 * t, 3) / 2);
      const time = Math.min(1100, 650 + far * 1.4), N = 36, w = ghost.offsetWidth, h = ghost.offsetHeight;
      const frames = [];
      for (let k = 0; k <= N; k++) {
        const t = ease(k / N), [x, y] = at(t);
        frames.push({ transform: `translate(${x - w / 2}px, ${y - h / 2}px) scale(${1 + .45 * Math.sin(Math.PI * t)})` });
        if (k % 2 || k < 3 || k > N - 3) continue;
        const dot = document.createElement('i');
        dot.className = 'tut-dot';
        Object.assign(dot.style, { left: x - 3 + 'px', top: y - 3 + 'px', background: colour });
        document.body.appendChild(dot);
        flying.push(dot);
        dot.animate([{ opacity: 0, transform: 'scale(.3)' }, { opacity: .9, transform: 'scale(1)', offset: .15 }, { opacity: 0, transform: 'scale(.5)' }],
          { delay: time * k / N, duration: 850, fill: 'both' }).finished.then(() => dot.remove(), () => {});
      }
      from.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: 260 });
      await ended(ghost.animate(frames, { duration: time, easing: 'linear', fill: 'forwards' }));
      ghost.remove();
      e.style.visibility = '';
      await pop(e, colour);
    }
    async function act(e) {
      if (e.dataset.from) return fly(e);
      e.style.visibility = '';
      if ('pop' in e.dataset) return pop(e, e.matches('.p, .ok') ? '#4ade80' : '#f87171');
      if ('type' in e.dataset) {
        e.scrollIntoView({ block: 'nearest' });
        const n = Math.max(1, e.textContent.length);
        return ended(e.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: Math.max(120, n * 32), easing: `steps(${n})` }));
      }
      if ('bar' in e.dataset) return ended(e.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 2200, easing: 'linear' }));
      return ended(e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 }));
    }
    async function play() {
      stop();
      const mine = turn, els = [...card.querySelectorAll('.tut-body [data-s]')];
      q('.replay').hidden = !els.length || still.matches;
      if (!els.length || still.matches) return;   // reduced motion: the finished picture
      for (const e of els) { e.getAnimations().forEach((a) => a.cancel()); e.style.visibility = 'hidden'; }
      q('.tut-body').scrollTop = 0;
      await new Promise((r) => setTimeout(r, 450));
      for (const n of [...new Set(els.map((e) => +e.dataset.s))].sort((a, b) => a - b)) {
        if (mine !== turn) return;
        await Promise.all(els.filter((e) => +e.dataset.s === n).map(act));
      }
    }

    function draw() {
      q('h2').textContent = STEPS[i].title;
      q('.tut-body').innerHTML = STEPS[i].html;   // our own fixed text above
      const one = STEPS.length === 1;
      q('.n').textContent = one ? '' : `${labels[i]} / ${main}`;
      q('.skip').hidden = one;
      q('.back').hidden = i === 0;
      q('.next').textContent = one ? 'เข้าใจแล้ว' : i === STEPS.length - 1 ? 'เริ่มเลย!' : 'ต่อไป';
      preview(!!STEPS[i].preview);
      q('.tut-body').scrollTop = 0;
      place();   // sizes the card; the scroll listener keeps the highlight on the part while it moves
      const s = STEPS[i], first = targets(s)[0];
      if (first && (s.part || s.scroll || innerWidth <= 900)) first.scrollIntoView({ block: s.scroll && innerWidth > 900 ? 'center' : 'start', behavior: 'smooth' });
      q('.next').focus({ preventScroll: true });
      play();
    }
    function close() {
      preview(false);
      stop();
      removeEventListener('resize', place);
      removeEventListener('scroll', onScroll, true);
      if (STEPS.length > 1) { document.getElementById('problem-pane').scrollTop = 0; scrollTo(0, 0); }
      removeEventListener('keydown', keys, true);
      for (const e of [style, shade, ring, card]) e.remove();
      for (const e of behind) e.inert = false;
      done();
    }
    // the page's own shortcuts (Ctrl+Enter runs the code, ` opens Admin) stay off meanwhile
    function keys(e) { e.stopPropagation(); if (e.key === 'Escape') close(); }
    function onScroll(e) { if (!card.contains(e.target)) place(); }
    q('.next').onclick = () => { if (i === STEPS.length - 1) return close(); i++; draw(); };
    q('.back').onclick = () => { i--; draw(); };
    q('.skip').onclick = close;
    q('.replay').onclick = play;
    addEventListener('resize', place);
    addEventListener('scroll', onScroll, true);
    addEventListener('keydown', keys, true);
    draw();
  }

  let open = false;
  // account = username + the clan's last reset, so an admin "reset all" shows it to everyone again
  function start(preview, done) {
    if (open) return;
    open = true;
    show(STEPS, preview, () => { open = false; if (done) done(); });
  }
  function maybeShow(account, preview) {
    const key = 'tutorial:' + account;
    try { if (localStorage.getItem(key)) return; } catch { return; }
    start(preview, () => { try { localStorage.setItem(key, '1'); } catch {} });
  }
  // after the very first Submit: one card on what the result boxes mean
  function maybeMarks(account) {
    const key = 'marks:' + account;
    try { if (open || localStorage.getItem(key)) return; } catch { return; }
    open = true;
    show(MARKS_STEP, () => {}, () => { open = false; try { localStorage.setItem(key, '1'); } catch {} });
  }
  return { maybeShow, maybeMarks, start };
})();
