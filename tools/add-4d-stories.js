// Adds a short story to the top of every stage of data/problems/p4dmatrix.json (and a one-line world label to each
// player's objective). Safe to run again: a stage that already has its story is left alone.
//   Player 1 = the pirate world (ComCamp 2025), Player 2 = the Steampunk world (ComCamp 2027),
//   the third member of the team (the observer) = the present, watching both.
// Run it again after `build-4d-matrix.js --update-stage0` (that rewrites stage 0 without its story).
'use strict';
const fs = require('fs');
const path = require('path');
const FILE = (() => { const d = path.join(__dirname, '..', 'data', 'problems'), fs = require('fs');
  const hit = fs.existsSync(d) && fs.readdirSync(d).find((n) => n.endsWith('.json') && fs.readFileSync(path.join(d, n), 'utf8').includes('"id": "p4dmatrix"'));
  return path.join(d, hit || 'p4dmatrix.json'); })();

const STORIES = [
  // 0 practice
  'ทันทีที่ตกลงมาในห้วงอวกาศ ทุกอย่างก็กลายเป็นตัวเลข! พื้นกลายเป็น 0 กำแพงกลายเป็น 2 ทางออกกลายเป็นดาวสีเขียว (3) ส่วนน้อง ๆ กลายเป็นเลข 1 ตัวเดียวในตาราง เสียงลึกลับดังขึ้นว่า "ยินดีต้อนรับสู่เมทริกซ์ ลองขยับดูก่อนนะ ที่นี่ฝึกก่อนไม่เสียคะแนน" แล้วเสียงนั้นก็ไอแค่ก ๆ เพราะมันก็เพิ่งกลายเป็นเลขเหมือนกัน',
  // 1
  'ในโลกโจรสลัด ทางเดินไม้กระดานทอดยาวไปสุดเรือ กัปตันนกแก้วที่พูดได้แค่ 2 คำตะโกนว่า "ตรงไป! ตรงไป!" ส่วนในโลก Steampunk สายพานทองเหลืองแสนสุภาพพาลงไปชั้นล่างทีละช่อง บัตเลอร์หุ่นยนต์ประกาศว่า "ท่านครับ ผมเดินได้ทางเดียว คือลง" ทั้งสองโลกเต้นตามจังหวะเดียวกัน ทุก 50 มิลลิวินาที เหมือนหัวใจของผึ้งที่ดื่มกาแฟมาเกินแก้ว',
  // 2
  'กัปตันนกแก้วสั่งให้ลูกเรือเอาลังไม้มาวางเป็นขั้นบันไดคดเคี้ยว แต่ลืมบอกว่าวางยังไง เรือเลยกลายเป็นเขาวงกตลังไม้ ฝั่ง Steampunk ก็วุ่นไม่แพ้กัน เฟืองทุกอันหมุนผิดทิศ ทางเดินจึงหักศอกไปมา นกแก้วมีกฎข้อเดียว "ขวาได้ก็ขวา ไม่ได้ก็ลง" ส่วนบัตเลอร์มีกฎข้อเดียวเหมือนกัน แต่ดื้อกว่า "ลงได้ก็ลง ไม่ได้ก็ขวา" (ทั้งสองเถียงกันไม่เลิกว่ากฎของใครเท่กว่า)',
  // 3
  'ประตูทองเหลืองบานใหญ่ในโลก Steampunk ปิดสนิท แถมขี้งอนมาก ไม่ยอมเปิดให้ใครทั้งนั้น! จนบัตเลอร์เปิดคู่มือเจอว่าประตูนี้ต่อท่อไอน้ำไปหาแผ่นกดสีฟ้าในโลกโจรสลัด ที่ลูกเรือเรียกกันว่า "แพนเค้กวิเศษ" ใครยืนบนแพนเค้กนานพอ ประตูก็เปิด ปัญหาคือโจรสลัดมองไม่เห็นว่าเพื่อนเดินถึงประตูตอนไหน ต้องแอบนับ tick ในใจแล้วยืนนิ่ง ๆ (กัปตันนกแก้วทนไม่ไหว ร้องว่า "เมื่อไหร่ ๆ ๆ")',
  // 4
  'คราวนี้ทั้งสองโลกต่อท่อไขว้กัน! ประตูของคุณเปิดด้วยแผ่นกดของเพื่อน และประตูของเพื่อนเปิดด้วยแผ่นกดของคุณ เหมือนสองคนที่ค้ำประตูให้กัน "เชิญก่อนครับ" "ไม่ ๆ เชิญก่อนเลย" ถ้าทั้งคู่สุภาพเกินไป จะไม่มีใครได้ออกไปสักที! ต้องตกลงกันให้ชัดว่าใครกดก่อน ใครเดินก่อน และใครยืนค้างนานแค่ไหน (แนะนำให้ตะโกนคุยกันในโลกจริง)',
  // 5
  'ทางเดินที่ยาวที่สุดในจักรวาลคู่ขนาน ถูกออกแบบโดยสถาปนิกที่ลืมวาดทางลัด และลืมวาดห้องน้ำด้วย ทางคดเคี้ยวไปมาในทั้งสองโลก มีทั้งแผ่นกดและประตูสลับกัน ทางออกคือประตูมิติรูปดาวสีเขียวที่จะเปิดก็ต่อเมื่อทั้งสองคนยืนบนดาวพร้อมกัน เหมือนถ่ายรูปหมู่ที่ต้องรอให้ทุกคนพร้อม ส่วนสมาชิกคนที่สามที่ยืนอยู่ในโลกปัจจุบัน ได้แต่เฝ้ามองแล้วเอามือกุมหัว',
];
const WORLD = { p1: 'โลกโจรสลัด ComCamp 2025', p2: 'โลก Steampunk ComCamp 2027' };

const p = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const stages = p.maze.stages;
if (stages.length !== STORIES.length) throw new Error(`The problem has ${stages.length} stages but there are ${STORIES.length} stories.`);
let changed = 0;
stages.forEach((st, i) => {
  const story = `<p><i>${STORIES[i]}</i></p>`;
  if (!String(st.intro || '').includes(STORIES[i].slice(0, 30))) { st.intro = story + (st.intro || ''); changed++; }
  for (const part of ['p1', 'p2']) {
    const t = String((st[part] || {}).task || '');
    if (t && !t.includes(WORLD[part])) { st[part].task = t.replace(/^<p>/, `<p><b>${WORLD[part]}</b> · `); changed++; }
  }
});
fs.writeFileSync(FILE, JSON.stringify(p, null, 2));
console.log(changed ? `Added ${changed} story/label pieces to ${stages.length} stages.` : 'Every stage already has its story.');
