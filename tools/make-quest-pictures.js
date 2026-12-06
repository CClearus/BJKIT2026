// Draws the quest pictures (SVG -> PNG through headless Edge) and writes them into imports/<quest>.json.
// run from the project root: node tools/make-quest-pictures.js          (preview only: PNGs in tools/pics-out)
//                            node tools/make-quest-pictures.js write    (also data/uploads + imports/)
const fs=require('fs'),path=require('path'),cp=require('child_process'),crypto=require('crypto'),assert=require('assert'),url=require('url');
const ID='pe54a80d1db', OUT=path.join(__dirname,'pics-out');
fs.mkdirSync(OUT,{recursive:true});
const BG='#17171c', INK='#ececf1', DIM='#a3a3ad', LINE='#3b3b45', FILL='#23232b';
const C1='#7dd3fc', C2='#f9a8d4', ACC='#c4b5fd', GOLD='#fbbf24';
const W=600;
const t=(x,y,s,o={})=>`<text x="${x}" y="${y}" font-size="${o.size||18}" fill="${o.fill||INK}" text-anchor="${o.anchor||'middle'}" font-weight="${o.weight||500}" dominant-baseline="central">${s}</text>`;
const r=(x,y,w,h,o={})=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${o.rx??8}" fill="${o.fill||FILL}" stroke="${o.stroke||LINE}" stroke-width="${o.sw||1.5}"/>`;
const c=(x,y,rad,o={})=>`<circle cx="${x}" cy="${y}" r="${rad}" fill="${o.fill||FILL}" stroke="${o.stroke||LINE}" stroke-width="${o.sw||1.5}"/>`;
const l=(x1,y1,x2,y2,o={})=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${o.stroke||LINE}" stroke-width="${o.sw||2}" stroke-linecap="round"${o.dash?` stroke-dasharray="${o.dash}"`:''}/>`;
const arrow=(x1,y1,x2,y2,col)=>{const a=Math.atan2(y2-y1,x2-x1),p=(d)=>`${x2-10*Math.cos(a+d)},${y2-10*Math.sin(a+d)}`;return l(x1,y1,x2,y2,{stroke:col})+`<polyline points="${p(.5)} ${x2},${y2} ${p(-.5)}" fill="none" stroke="${col}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;};
// 1: a pile of stone slabs (a stack). Stage 1 is written here in full: change ARRIVE / CMDS to change the puzzle
const ARRIVE=[4,1,6,2,5,3], CMDS='PPTPPTTPTPTT';   // P = put the next slab on the pile, T = take the top one
const run=(arrive,cmds)=>{const q=[...arrive],pile=[],out=[];for(const m of cmds){if(m==='P'){assert(q.length);pile.push(q.shift());}else{assert(pile.length);out.push(pile.pop());}}return out;};
// flat and square, white on the card; gold = the thing that moves / comes out. TH Sarabun is small, so large sizes
const slab=(x,y,label,moved,w=44)=>r(x-w/2,y-14,w,28,{rx:2,fill:moved?GOLD:'none',stroke:moved?GOLD:INK,sw:1.5})+t(x,y,label,{weight:700,size:28,fill:moved?BG:INK});
const word=(m)=>m==='P'?'วาง':'หยิบ';
// one row per command, showing all three places after it
function pileStory(){
  const ex=['ก','ข','ค'], moves='PPTPTT';
  const q=[...ex], pile=[], out=[];
  let s=t(24,24,'คำสั่ง',{fill:DIM,size:25,anchor:'start'})+t(142,24,'คิว',{fill:DIM,size:25,anchor:'start'})+t(350,24,'กอง',{fill:DIM,size:25})+t(430,24,'ออกจากถ้ำแล้ว',{fill:DIM,size:25,anchor:'start'})+l(16,44,584,44,{stroke:DIM,sw:1.5});
  ['',...moves].forEach((m,i)=>{
    let moved='';
    if(m==='P'){moved=q.shift();pile.push(moved);} if(m==='T'){moved=pile.pop();out.push(moved);}
    const top=46+i*72, mid=top+36;
    s+=t(24,mid,m?i+'.  '+word(m):'ตอนเริ่ม',{size:29,weight:700,anchor:'start',fill:m?INK:DIM});
    q.forEach((p,k)=>{s+=slab(162+k*50,mid,p,false);});
    s+=l(310,top+66,390,top+66,{stroke:DIM,sw:3});
    pile.forEach((p,k)=>{s+=slab(350,top+50-k*30,p,m==='P'&&p===moved,60);});
    out.forEach((p,k)=>{s+=slab(452+k*50,mid,p,m==='T'&&p===moved);});
    s+=l(16,top+72,584,top+72,{sw:1});
  });
  const end=46+7*72;
  s+=t(300,end+30,'คำตอบของตัวอย่างนี้คือ  '+out.join(''),{size:31,weight:700,fill:GOLD});
  return [s,end+58];
}
function queuePic(nums){
  let s='';
  nums.forEach((n,i)=>{s+=slab(75+i*90,34,n,false,64);});
  s+=t(75,78,'หน้าคิว',{size:27,weight:700})+t(75,104,'(วางก่อน)',{size:25,fill:DIM})+t(525,78,'ท้ายคิว',{size:27,fill:DIM});
  return [s,124];
}
// read down the left column, then the right
function cmdPic(cmds){
  let s='';
  [...cmds].forEach((m,i)=>{const x=i<6?90:370,y=28+(i%6)*40;
    s+=t(x+26,y,i+1+'.',{size:27,fill:DIM,anchor:'end'})+t(x+46,y,word(m),{size:31,weight:700,anchor:'start',fill:m==='P'?INK:GOLD})+l(x,y+20,x+140,y+20,{sw:1});});
  s+=t(300,282,'วาง = แผ่นหน้าคิว ขึ้นไปบนยอดกอง',{size:27})+t(300,314,'หยิบ = แผ่นบนยอดกอง ออกจากถ้ำ',{size:27,fill:GOLD});
  return [s,336];
}

// 2: sorting network
const lane=(i)=>100+i*100;
const lanesBg=(top,bot)=>[0,1,2,3,4].map((i)=>l(lane(i),top,lane(i),bot,{sw:3})+t(lane(i),top-18,'เลน '+(i+1),{fill:DIM,size:15})).join('');
function scaleStory(){
  let s=t(150,26,'ก่อนเข้าตาชั่ง',{fill:DIM,size:15})+t(450,26,'หลังตาชั่ง',{fill:DIM,size:15});
  for(const [x0,a,b] of [[150,2,5],[450,5,2]]){
    s+=l(x0-60,48,x0-60,180,{sw:3})+l(x0+60,48,x0+60,180,{sw:3});
    s+=l(x0-60,114,x0+60,114,{stroke:ACC,sw:6})+c(x0-60,114,7,{fill:ACC,stroke:'none'})+c(x0+60,114,7,{fill:ACC,stroke:'none'});
    const y=x0<300?72:156;
    s+=r(x0-82,y-20,44,40,{stroke:GOLD})+t(x0-60,y,a,{weight:700})+r(x0+38,y-20,44,40,{stroke:GOLD})+t(x0+60,y,b,{weight:700});
  }
  s+=arrow(265,114,335,114,INK)+t(300,206,'ตัวอย่าง: หีบที่หนักกว่าไปเลนซ้าย',{fill:DIM,size:15});
  return [s,228];
}
function startPic(w){
  let s=lanesBg(44,150);
  w.forEach((n,i)=>{s+=r(lane(i)-27,66,54,50,{stroke:GOLD})+t(lane(i),91,n,{weight:700,size:22});});
  s+=arrow(40,70,40,140,DIM)+t(300,166,'ตัวเลขบนหีบ = น้ำหนัก',{fill:DIM,size:15});
  return [s,188];
}
function netPic(gates){
  let s=lanesBg(44,80+gates.length*52);
  gates.forEach(([a,b],i)=>{const y=82+i*52;
    s+=l(lane(a-1),y,lane(b-1),y,{stroke:ACC,sw:6})+c(lane(a-1),y,8,{fill:ACC,stroke:'none'})+c(lane(b-1),y,8,{fill:ACC,stroke:'none'})+t(40,y,i+1,{fill:ACC,weight:700});});
  s+=arrow(565,70,565,60+gates.length*52,DIM);
  return [s,100+gates.length*52];
}

// 3: floor
function floorPic(){
  let s='';
  for(let i=0;i<5;i++){ s+=t(180+i*70,28,'หลัก '+(i+1),{fill:DIM,size:15})+t(90,76+i*62,'แถว '+(i+1),{fill:DIM,size:15});
    for(let k=0;k<5;k++) s+=r(148+k*70,48+i*62,64,56,{rx:6}); }
  return [s,366];
}

// 4: levers
const L='ABCDE';
const lamp=(x,y,on,label)=>(on===true?c(x,y,26,{fill:'#fbbf2433',stroke:'none'})+c(x,y,17,{fill:GOLD,stroke:GOLD}):c(x,y,17,{fill:on===false?BG:FILL,stroke:DIM,sw:2}))+(label?t(x,y,label,{fill:on===true?BG:INK,weight:700,size:16}):'');
const leverIcon=(x,y,n)=>r(x-26,y+12,52,16,{rx:5})+l(x,y+14,x+13,y-18,{stroke:ACC,sw:5})+c(x+13,y-18,7,{fill:ACC,stroke:'none'})+t(x,y+46,n,{weight:700});
function leverStory(){
  let s='';
  [...L].forEach((ch,i)=>{s+=lamp(100+i*100,50,null,ch);});
  for(let i=0;i<5;i++) s+=leverIcon(100+i*100,128,i+1);
  s+=t(300,206,'ดึงคันโยกหนึ่งครั้ง: ติด ⇄ ดับ (เฉพาะดวงที่ต่อกับคันโยกนั้น)',{fill:DIM,size:15});
  return [s,230];
}
function wiringPic(levers){
  let s='';
  [...L].forEach((ch,i)=>{s+=t(210+i*76,30,ch,{weight:700})+l(210+i*76,48,210+i*76,286,{sw:1,dash:'3 6'});});
  levers.forEach((set,k)=>{const y=72+k*48,xs=[...set].map((ch)=>210+L.indexOf(ch)*76);
    s+=t(92,y,'คันโยก '+(k+1),{size:16})+l(150,y,570,y,{sw:1})+l(Math.min(...xs),y,Math.max(...xs),y,{stroke:ACC,sw:3});
    for(const x of xs) s+=c(x,y,11,{fill:ACC,stroke:'none'});});
  return [s,294];
}
function lampsPic(from,to){
  let s='';
  for(const [y,label,state] of [[56,'ตอนนี้',from],[156,'ต้องการ',to]]){
    s+=t(66,y,label,{fill:DIM,size:16});
    [...state].forEach((b,i)=>{s+=lamp(170+i*90,y,b==='1',L[i])+t(170+i*90,y+38,b==='1'?'ติด':'ดับ',{fill:b==='1'?GOLD:DIM,size:14});});
  }
  return [s,218];
}

// 5: tunnels. Same room positions in all three pictures
const P={1:[50,160],2:[170,58],3:[170,268],4:[305,160],5:[430,268],6:[430,58],7:[550,160]};
function mapPic(tunnels,col){
  let s='';
  for(const [a,b,w] of tunnels){const [x1,y1]=P[a],[x2,y2]=P[b],mx=(x1+x2)/2,my=(y1+y2)/2;
    s+=l(x1,y1,x2,y2,{stroke:col,sw:4})+r(mx-27,my-13,54,26,{fill:BG,stroke:col,rx:13})+t(mx,my,w+' น.',{size:14,weight:700});}
  for(const n in P){const [x,y]=P[n],end=n==='7';s+=c(x,y,24,{fill:end?'#3a2f10':FILL,stroke:end?GOLD:DIM,sw:2})+t(x,y,n,{weight:700,size:20,fill:end?GOLD:INK});}
  s+=t(50,202,'น้อง',{fill:DIM,size:14})+t(550,202,'สมบัติ',{fill:GOLD,size:14});
  if(!tunnels.length) s+=t(300,218,'อุโมงค์ต่อกันอย่างไร ถามยาม',{fill:DIM,size:15});
  return [s,308];
}

// ---- stages 2-5: data read back from the quest's own texts (only while they have no pictures yet) ----
const j=JSON.parse(fs.readFileSync(process.env.BASE||path.join('data/problems',fs.readdirSync('data/problems').find((n)=>n.endsWith('.json')&&JSON.parse(fs.readFileSync('data/problems/'+n,'utf8')).id===ID)),'utf8'));
const st=j.quest.stages;
const text=(h)=>h.replace(/<\/(li|p)>/g,'\n').replace(/<[^>]*>/g,'');
const done=(i)=>/<img/.test(JSON.stringify(st[i]));
let weights,gates,levers,from,to,T1,T2;
const bits=(line)=>[...line.matchAll(/[A-E] (ติด|ดับ)/g)].map((m)=>m[1]==='ติด'?'1':'0').join('');
const tun=(h)=>[...text(h).matchAll(/ห้อง (\d) – ห้อง (\d): (\d+) นาที/g)].map((m)=>[+m[1],+m[2],+m[3]]);
const rest=![1,2,3,4].every(done);
if(rest){
  weights=text(st[1].p1.task).match(/\d, \d, \d, \d, \d/)[0].split(', ').map(Number);
  gates=[...text(st[1].p2.task).matchAll(/คร่อมเลน (\d) กับเลน (\d)/g)].map((m)=>[+m[1],+m[2]]);
  levers=[...text(st[3].p1.task).matchAll(/คันโยก \d: ([A-E, ]+)/g)].map((m)=>m[1].replace(/[^A-E]/g,''));
  const lines=text(st[3].p2.task).split('\n');
  from=bits(lines.find((x)=>x.startsWith('ตอนนี้')));to=bits(lines.find((x)=>x.startsWith('ที่ต้องการ')));
  T1=tun(st[4].p1.task);T2=tun(st[4].p2.task);
  assert.deepStrictEqual([weights.length,gates.length,levers.length,from.length,to.length,T1.length,T2.length],[5,6,5,5,5,5,5]);
}

const EDGE='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const write=process.argv[2]==='write';
const font=(n)=>url.pathToFileURL(path.resolve('public/fonts/'+n+'.ttf')).href;
function img(name,[svg,h],alt){
  const html=path.join(OUT,name+'.html'),png=path.join(OUT,name+'.png');
  fs.writeFileSync(html,`<!doctype html><meta charset="utf-8"><style>@font-face{font-family:S;src:url(${font('THSarabun')})}@font-face{font-family:S;font-weight:700;src:url(${font('THSarabun-Bold')})}html,body{margin:0;padding:0;overflow:hidden}</style><svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${h}" viewBox="0 0 ${W} ${h}" style="display:block;font-family:S,sans-serif;background:${BG}">${svg}</svg>`);
  cp.execFileSync(EDGE,['--headless','--disable-gpu','--hide-scrollbars','--virtual-time-budget=3000','--allow-file-access-from-files','--force-device-scale-factor=2',`--user-data-dir=${path.join(OUT,'edge')}`,`--window-size=${W},${h}`,`--screenshot=${png}`,url.pathToFileURL(html).href],{stdio:'ignore'});
  const buf=fs.readFileSync(png), file=crypto.createHash('md5').update(buf).digest('hex')+'.png';
  if(write) fs.writeFileSync(path.join('data','uploads',file),buf);
  return `<p style="text-align: center"><img src="uploads/${file}" alt="${alt}"></p>`;
}
const before=(h,mark,add)=>{assert(h.includes(mark),'no '+mark);return h.replace(mark,add+mark);};
const head=(h)=>h.match(/^<p>.*?<\/p>/)[0];   // the "guard whispers" line stays as text
const Q='<p><b>คำถาม:</b>';

const say=(who)=>'<p>'+who+'กระซิบบอกน้อง (ข้อนี้<b>พูดจริงทุกคำ</b>)</p>';
st[0]={title:'กองแผ่นหิน',
  story:'<p>ยามให้ย้ายแผ่นหินสลักออกจากถ้ำ แผ่นหินรอคิวอยู่ น้องทำได้แค่ 2 อย่างตามที่ยามสั่ง</p><ul><li><b>วาง</b>: เอาแผ่นถัดไปในคิว ซ้อนบนยอดกอง</li><li><b>หยิบ</b>: เอาแผ่น<b>บนสุด</b>ของกอง ออกจากถ้ำ</li></ul>'
    +img('1-story',pileStory(),'ตัวอย่าง: คิว ก ข ค คำสั่ง วาง วาง หยิบ วาง หยิบ หยิบ ได้ลำดับที่หยิบออก '+run(['ก','ข','ค'],'PPTPTT').join(' '))
    +'<p><b>คำถาม:</b> แผ่นหินถูกหยิบออกจากถ้ำตามลำดับใด ตอบหมายเลขแผ่นติดกันเป็นเลข 6 หลัก</p>',
  answer:run(ARRIVE,CMDS).join(''),
  p1:{task:say('Bebras ')+'<p>คิวแผ่นหิน (หมายเลขสลักบนแผ่น)</p>'+img('1-p1',queuePic(ARRIVE),'คิวแผ่นหินตามลำดับ: '+ARRIVE.join(', '))},
  p2:{task:say('Beber ')+'<p>คำสั่งของข้ามี 12 คำสั่ง</p>'+img('1-p2',cmdPic(CMDS),'คำสั่งตามลำดับ: '+[...CMDS].map(word).join(', '))}};
if(rest){
st[1].story=before(st[1].story,Q,img('2-story',scaleStory(),'ตัวอย่างตาชั่ง: หีบ 2 อยู่ซ้าย หีบ 5 อยู่ขวา หลังชั่งหีบ 5 ไปซ้าย'));
st[1].p1.task=head(st[1].p1.task)+img('2-p1',startPic(weights),'น้ำหนักหีบตอนเริ่ม เลน 1 ถึง 5: '+weights.join(', '));
st[1].p2.task=head(st[1].p2.task)+img('2-p2',netPic(gates),'ตาชั่งตามลำดับ: '+gates.map(([a,b])=>`เลน ${a}-${b}`).join(', '));
assert(/<table/.test(st[2].story));
st[2].story=st[2].story.replace(/<table[\s\S]*<\/table>/,img('3-story',floorPic(),'พื้นถ้ำ 5 แถว 5 หลัก'));
st[3].story=before(st[3].story,Q,img('4-story',leverStory(),'ตะเกียง A ถึง E และคันโยก 1 ถึง 5'));
st[3].p1.task=head(st[3].p1.task)+'<p>จุดในแต่ละแถว = ตะเกียงที่คันโยกนั้นสลับ</p>'+img('4-p1',wiringPic(levers),levers.map((s,i)=>`คันโยก ${i+1}: ${[...s].join(', ')}`).join(' · '));
const say=(b)=>[...b].map((x,i)=>`${L[i]} ${x==='1'?'ติด':'ดับ'}`).join(', ');
st[3].p2.task=head(st[3].p2.task)+img('4-p2',lampsPic(from,to),`ตอนนี้: ${say(from)} · ที่ต้องการ: ${say(to)}`);
st[4].story=before(st[4].story,Q,img('5-story',mapPic([],LINE),'แผนผังห้อง 1 ถึง 7 น้องอยู่ห้อง 1 สมบัติอยู่ห้อง 7'));
const alt=(T)=>T.map(([a,b,w])=>`ห้อง ${a}-${b} ${w} นาที`).join(', ');
const note='<p>อุโมงค์ที่ข้ารู้จัก (เดินได้ทั้งสองทิศ, น. = นาที)</p>';
st[4].p1.task=head(st[4].p1.task)+note+img('5-p1',mapPic(T1,C1),alt(T1));
st[4].p2.task=head(st[4].p2.task)+note+img('5-p2',mapPic(T2,C2),alt(T2));
}
fs.rmSync(path.join(OUT,'edge'),{recursive:true,force:true});
assert.strictEqual(require(path.resolve('quest')).validate(j.quest),null);
if(write) fs.writeFileSync('imports/'+j.name+'.json',JSON.stringify(j,null,2));
console.log(write?'written':'preview in '+OUT);
