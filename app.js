'use strict';
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const key=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const toDate=k=>{const[y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d)};
const shift=(k,n)=>{const d=toDate(k);d.setDate(d.getDate()+n);return key(d)};
const today=()=>key(new Date());
const hm=t=>{const d=new Date(t);return pad(d.getHours())+':'+pad(d.getMinutes())};
const WD=['CN','T2','T3','T4','T5','T6','T7'];
const WDL=['Chủ nhật','Thứ hai','Thứ ba','Thứ tư','Thứ năm','Thứ sáu','Thứ bảy'];
const dm=k=>{const d=toDate(k);return d.getDate()+'/'+(d.getMonth()+1)};
const dayName=k=>({[today()]:'Hôm nay',[shift(today(),-1)]:'Hôm qua',[shift(today(),1)]:'Ngày mai'}[k]||WDL[toDate(k).getDay()]);
const TICK='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
const STAR='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z"/></svg>';
const COLORS=['#2f6fed','#0f9d8a','#c98a00','#e0529c','#f0653a','#7d55e0','#3f9b35','#b0492f'];

/* ---------- Dữ liệu (chỉ nằm trên máy này) ---------- */
const DEF_CATS=[
 {id:'khach',e:'📞',n:'Khách hàng',c:'#0f9d8a',k:'khách, gọi, gọi điện, gọi lại, nhắn tin, zalo, hẹn, tư vấn, xem xe'},
 {id:'viec',e:'💼',n:'Công việc',c:'#2f6fed',k:'cửa hàng, tiệm, xe, điện thoại, sửa, giao, giấy tờ, hợp đồng, họp, đăng bài, quay video, chụp ảnh, máy'},
 {id:'tien',e:'💰',n:'Tiền bạc',c:'#c98a00',k:'tiền, trả tiền, thu tiền, chuyển khoản, ngân hàng, nợ, lãi, đóng lãi, thanh toán, hóa đơn, hoá đơn, triệu, nghìn, ngàn, tiền điện, tiền nước, lương'},
 {id:'mua',e:'🛒',n:'Mua sắm',c:'#e0529c',k:'mua, đi chợ, siêu thị, đặt hàng, shopee, lazada, hết sữa, đồ ăn'},
 {id:'nha',e:'🏠',n:'Gia đình',c:'#f0653a',k:'nhà, vợ, chồng, ba mẹ, bố mẹ, mẹ, con trai, con gái, đón con, đưa con, đi học, sinh nhật, ông bà, đám cưới, đám giỗ, nấu cơm'},
 {id:'ytuong',e:'💡',n:'Ý tưởng',c:'#7d55e0',k:'ý tưởng, nghĩ ra, hay là, thử làm, có thể làm, kế hoạch'},
 {id:'khac',e:'📌',n:'Khác',c:'#64748b',k:''}
];
const DEF_VOICE={mode:'auto',groqKey:'',geminiKey:'',pauseMs:1400,vocab:'',fixes:''};
const LS='ghi-nhanh';
let db;
function load(){
  try{db=JSON.parse(localStorage.getItem(LS))}catch{db=null}
  db=Object.assign({notes:[],cats:structuredClone(DEF_CATS),auto:true,loop:false},db||{});
  db.voice=Object.assign({},DEF_VOICE,db.voice||{});
  db.voice.pauseMs=Math.min(4000,Math.max(800,+db.voice.pauseMs||1400));
}
function save(){
  try{localStorage.setItem(LS,JSON.stringify(db));return true}
  catch{hint('Bộ nhớ máy đã đầy, chưa lưu được. Hãy sao lưu rồi xoá bớt ghi chú cũ.');return false}
}
load();
const cat=id=>db.cats.find(c=>c.id===id)||db.cats.find(c=>c.id==='khac');

/* ---------- Hậu xử lý & Tự xếp mục ---------- */
const norm=s=>' '+s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()+' ';
const rxEsc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
function parseFixes(){
  const out=[];
  for(const line of String(db.voice.fixes||'').split(/\r?\n/)){
    const m=line.match(/^\s*(.+?)\s*(?:=|=>|->)\s*(.+?)\s*$/);
    if(m&&m[1])out.push([m[1],m[2]]);
  }
  return out;
}
function postProcess(raw){
  let s=String(raw||'').normalize('NFC').trim().replace(/\s+/g,' ');
  if(!s)return'';
  for(const[from,to]of parseFixes()){
    try{s=s.replace(new RegExp(`(?<![\\p{L}\\p{N}])${rxEsc(from)}(?![\\p{L}\\p{N}])`,'giu'),to)}
    catch{s=s.replace(new RegExp(rxEsc(from),'gi'),to)}
  }
  s=s.replace(/\s+([,.;:!?])/g,'$1').replace(/\s+/g,' ').trim();
  if(/^[\s.,;:!?…-]+$/.test(s))return'';
  return s;
}
function vocabTerms(){
  const set=new Set();
  for(const w of String(db.voice.vocab||'').split(/[,\n;]+/)){const k=norm(w).trim();if(k)set.add(k)}
  for(const c of db.cats){
    const n=norm(c.n).trim();if(n)set.add(n);
    for(const w of c.k.split(',')){const k=norm(w).trim();if(k)set.add(k)}
  }
  return[...set];
}
function buildWhisperPrompt(){
  const items=[];
  for(const w of String(db.voice.vocab||'').split(/[,\n;]+/)){const t=w.trim();if(t)items.push(t)}
  for(const c of db.cats)if(c.id!=='khac')items.push(c.n);
  const list=[...new Set(items)].join(', ');
  return list?`Ghi chú tiếng Việt: ${list}.`.slice(0,220):'Ghi chú công việc tiếng Việt ngắn gọn.';
}
function classify(text){
  const s=norm(text);
  // Nói tên mục ở đầu câu thì vào thẳng mục đó
  for(const c of db.cats)if(s.startsWith(norm(c.n))&&s.length>norm(c.n).length){
    return{cat:c.id,text:text.trim().split(/\s+/).slice(norm(c.n).trim().split(' ').length).join(' ').replace(/^[\s:,.-]+/,'')||text};
  }
  let best='khac',top=0;
  for(const c of db.cats){
    let p=0;
    for(const w of c.k.split(',')){const k=norm(w);if(k.trim()&&s.includes(k))p+=k.trim().split(' ').length*2+(s.startsWith(k)?1:0)}
    if(p>top){top=p;best=c.id}
  }
  return{cat:best,text};
}

/* ---------- Ghi chú ---------- */
let view=today(),filter='',query='',seenDay=today(),fresh='';
function addNote(raw,forcedCat){
  raw=postProcess(raw);if(!raw)return;
  const useCat=forcedCat&&db.cats.some(c=>c.id===forcedCat);
  const r=useCat?{cat:forcedCat,text:raw}:classify(raw);
  const text=r.text.charAt(0).toLocaleUpperCase('vi')+r.text.slice(1),now=Date.now();
  const n={id:now.toString(36)+Math.random().toString(36).slice(2,6),t:now,day:view>today()?view:today(),cat:r.cat,text,done:0,star:0};
  db.notes.push(n);
  if(!save()){db.notes.pop();$('#txt').value=raw;syncTyping();return}
  view=n.day;filter='';closeSearch();fresh=n.id;render();fresh='';
  scrollTo({top:0,behavior:'smooth'});navigator.vibrate?.(40);
  toast(`Đã ghi vào ${cat(n.cat).e} ${cat(n.cat).n}`,()=>{db.notes=db.notes.filter(x=>x.id!==n.id);save();render()});
}
const find=id=>db.notes.find(n=>n.id===id);
function removeNote(id){
  const n=find(id);if(!n)return;
  db.notes=db.notes.filter(x=>x.id!==id);save();render();
  toast('Đã xoá ghi chú',()=>{db.notes.push(n);save();render()});
}
// Việc chưa xong của ngày gần nhất có ghi chú (trong 7 ngày), phòng khi nghỉ một hôm
const lastDay=()=>db.notes.map(n=>n.day).filter(d=>d<today()&&d>=shift(today(),-7)).sort().pop();
const carry=()=>{const k=lastDay();return db.notes.filter(n=>!n.done&&n.day===k)};

/* ---------- Hiển thị ---------- */
function drawArc(){
  const now=new Date(),h=now.getHours()+now.getMinutes()/60;
  $('#sky').dataset.p=h<5||h>=19?'night':h<7.5?'dawn':h<16.5?'day':'dusk';
  document.querySelector('meta[name=theme-color]').content=getComputedStyle($('#sky')).getPropertyValue('--sky1').trim();
  // Cung mặt trời: 5h sáng -> 23h
  const pos=x=>{const a=Math.PI*(1-Math.min(1,Math.max(0,(x-5)/18)));return[180+160*Math.cos(a),54-40*Math.sin(a)]};
  let s='<path d="M20 54A160 40 0 0 1 340 54" stroke="#fff" stroke-opacity=".5" stroke-width="2" stroke-dasharray="2 7"/>';
  s+=`<text x="42" y="60">5h</text><text x="315" y="60">23h</text>`;
  if(view===today()){
    const[x,y]=pos(h),night=h<5||h>=19;
    s+=`<g stroke="none"><circle cx="${x}" cy="${y}" r="14" fill="#fff" opacity=".2"/><circle cx="${x}" cy="${y}" r="9.5" fill="${night?'#eef2ff':'#ffd23f'}"/></g>`;
  }
  const ns=db.notes.filter(n=>n.day===view&&key(new Date(n.t))===view);
  for(const n of ns){const d=new Date(n.t),[x,y]=pos(d.getHours()+d.getMinutes()/60);
    s+=`<circle cx="${x}" cy="${y}" r="4.5" fill="${cat(n.cat).c}" stroke="#fff" stroke-width="2"/>`}
  $('#arc').innerHTML=s;$('#arc').setAttribute('aria-label',`${ns.length} ghi chú trong ngày, đánh dấu theo giờ`);
}
function drawDays(){
  const has=new Set(db.notes.map(n=>n.day)),t=today();let s='';
  const first=[...has].sort()[0]||t;
  let k=first<shift(t,-6)?first:shift(t,-6);
  if(k<shift(t,-365))k=shift(t,-365);
  for(;k<=shift(t,1);k=shift(k,1)){
    const d=toDate(k);
    s+=`<button data-k="${k}" class="${k===view?'on ':''}${has.has(k)?'has':''}" aria-label="${dayName(k)} ${dm(k)}"${k===view?' aria-current="date"':''}>${WD[d.getDay()]}<b>${d.getDate()}</b></button>`;
  }
  const el=$('#days');el.innerHTML=s;
  const on=el.querySelector('.on');if(on)el.scrollLeft=on.offsetLeft-el.clientWidth/2+22;
}
function card(n){
  const c=cat(n.cat),k=key(new Date(n.t));
  return`<article class="card${n.done?' done':''}${n.id===fresh?' new':''}" data-id="${n.id}" style="--c:${esc(c.c)}">
    <button class="tick" data-a="done" aria-pressed="${!!n.done}" aria-label="Đánh dấu xong">${TICK}</button>
    <div class="meta"><span class="time">${hm(n.t)}</span>${k!==n.day?`<span class="from">ghi ngày ${dm(k)}</span>`:''}<span class="catname">${esc(c.e)} ${esc(c.n)}</span></div>
    <button class="body" data-a="edit">${esc(n.text)}</button>
    <button class="star${n.star?' on':''}" data-a="star" aria-pressed="${!!n.star}" aria-label="Quan trọng">${STAR}</button>
  </article>`;
}
const order=(a,b)=>!!a.done-!!b.done||b.star-a.star||b.t-a.t;
function render(){
  $('#dayTitle').textContent=`${dayName(view)}, ${dm(view)}`;
  drawArc();drawDays();
  const q=norm(query).trim();
  const base=q?db.notes.filter(n=>norm(n.text).includes(q)):db.notes.filter(n=>n.day===view);
  if(filter&&!base.some(n=>cat(n.cat).id===filter))filter='';
  const used=db.cats.map(c=>[c,base.filter(n=>cat(n.cat).id===c.id).length]).filter(x=>x[1]);
  $('#cats').innerHTML=used.length<2?'':`<button data-c="" class="${filter?'':'on'}" style="--c:var(--ink)">Tất cả ${base.length}</button>`+
    used.map(([c,n])=>`<button data-c="${esc(c.id)}" class="${filter===c.id?'on':''}" style="--c:${esc(c.c)}">${esc(c.e)} ${esc(c.n)} ${n}</button>`).join('');
  $('#cats').hidden=used.length<2;

  let b='';
  if(!q&&view===today()){
    const y=carry().length;
    if(y)b+=`<button data-b="carry"><span>${dayName(lastDay())} còn ${y} việc chưa xong</span><span>Đưa sang hôm nay →</span></button>`;
  }
  if(!q&&base.length&&(view<today()||(view===today()&&new Date().getHours()>=17)))
    b+=`<button data-b="review"><span>${view===today()?'🌙 Cuối ngày rồi, xem lại nhé':'Tổng kết ngày này'}</span><span>${base.filter(n=>n.done).length}/${base.length} xong →</span></button>`;
  else if(!q&&base.length&&view===today())
    b+=`<button data-b="review"><span>Xem lại trong ngày</span><span>${base.filter(n=>n.done).length}/${base.length} xong →</span></button>`;
  $('#banner').innerHTML=b;

  const ns=base.filter(n=>!filter||cat(n.cat).id===filter);
  if(!ns.length){
    $('#list').innerHTML=q?'<p class="empty"><b>Không tìm thấy</b>Thử một từ khác.</p>':
      `<p class="empty"><b>${view<today()?'Ngày này chưa ghi gì':'Chưa có ghi chú nào'}</b>${view<today()?'':'Chạm nút micro rồi nói, ví dụ “Chiều mua thêm nhớt xe”. Nói xong là tự lưu.'}</p>`;
  }else if(q){
    let s='',last='';
    for(const n of ns.sort((a,b)=>b.day.localeCompare(a.day)||b.t-a.t)){if(n.day!==last){last=n.day;s+=`<p class="sep">${dayName(n.day)}, ${dm(n.day)}</p>`}s+=card(n)}
    $('#list').innerHTML=s;
  }else $('#list').innerHTML=ns.sort(order).map(card).join('');
}

let toastT;
function toast(msg,undo){
  const el=$('#toast');el.innerHTML=`<span>${esc(msg)}</span>${undo?'<button>Hoàn tác</button>':'<span></span>'}`;
  if(undo)el.querySelector('button').onclick=()=>{undo();el.classList.remove('on')};
  el.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>el.classList.remove('on'),5000);
}
const hint=s=>{$('#hint').textContent=s||''};

/* ---------- Giọng nói (Chế độ kết hợp: AI + Trình duyệt) ---------- */
let ses=null,aiFailUntil=0;
const dock=$('#dock'),bars=[...document.querySelectorAll('#bars i')];
const BAR_W=[.55,.85,1.05,1.2,1.05,.85,.55];
const canAI=()=>!!(navigator.mediaDevices?.getUserMedia&&typeof MediaRecorder!=='undefined');
const engineLabel=e=>e==='groq'?'⚡ Groq AI · nhanh & chuẩn':e==='gemini'?'✨ Gemini AI · hiểu ngữ cảnh':'🎙️ Trình duyệt';
function pickEngine(forceBrowser){
  if(forceBrowser||!canAI())return'browser';
  const v=db.voice,gk=v.groqKey.trim(),mk=v.geminiKey.trim();
  if(v.mode==='browser')return'browser';
  if(v.mode==='groq')return gk?'groq':'browser';
  if(v.mode==='gemini')return mk?'gemini':'browser';
  if(Date.now()<aiFailUntil)return'browser';
  return gk?'groq':mk?'gemini':'browser';
}
function pickMime(){
  if(typeof MediaRecorder==='undefined')return'';
  for(const m of['audio/webm;codecs=opus','audio/webm','audio/mp4','audio/ogg;codecs=opus'])
    if(MediaRecorder.isTypeSupported?.(m))return m;
  return'';
}
function resetBars(){bars.forEach(b=>b.style.transform='')}
function setBarsLevel(lvl){
  const base=Math.min(1,Math.max(.18,lvl));
  bars.forEach((b,i)=>{
    const jitter=.88+Math.random()*.24;
    b.style.transform=`scaleY(${Math.min(1,Math.max(.18,base*BAR_W[i]*jitter)).toFixed(2)})`;
  });
}
function isHallucination(text,spokenMs){
  const s=norm(text).trim();
  if(!s)return true;
  const bad=['cảm ơn các bạn đã xem','cám ơn các bạn đã xem','hãy subscribe','đăng ký kênh','ghiền mì gõ','hẹn gặp lại các bạn','thanks for watching','thank you for watching','subtitles by','amara org','like và share','bấm chuông','chào tạm biệt và hẹn gặp lại'];
  if(s.length<95&&bad.some(b=>s.includes(b)))return true;
  if(spokenMs<900&&/^(cảm ơn|cám ơn|xin chào|tạm biệt|vâng|ừ|à|ờ)\b/.test(s)&&s.split(' ').length<=3)return true;
  return false;
}
function blobToBase64(blob){
  return new Promise((res,rej)=>{
    const fr=new FileReader();
    fr.onload=()=>{const s=String(fr.result||'');res(s.slice(s.indexOf(',')+1))};
    fr.onerror=()=>rej(new Error('read'));
    fr.readAsDataURL(blob);
  });
}
async function callGroq(blob,mime,apiKey,signal){
  const ext=mime.includes('mp4')?'m4a':mime.includes('ogg')?'ogg':'webm';
  const fd=new FormData();
  fd.append('file',blob,'voice.'+ext);
  fd.append('model','whisper-large-v3-turbo');
  fd.append('language','vi');
  fd.append('temperature','0');
  const pr=buildWhisperPrompt();if(pr)fd.append('prompt',pr);
  const r=await fetch('https://api.groq.com/openai/v1/audio/transcriptions',{
    method:'POST',headers:{Authorization:'Bearer '+apiKey},body:fd,signal
  });
  if(!r.ok){const e=new Error('groq:'+r.status);e.status=r.status;e.provider='Groq';throw e}
  const d=await r.json();
  return{text:String(d.text||'').trim(),cat:''};
}
async function callGemini(blob,mime,apiKey,signal){
  const b64=await blobToBase64(blob);
  const cleanMime=(mime||'audio/webm').split(';')[0];
  const cats=db.cats.map(c=>`${c.id}: ${c.n}`).join(', ');
  const voc=String(db.voice.vocab||'').trim();
  const prompt=`Chép lại chính xác lời nói tiếng Việt thành ghi chú ngắn gọn, thêm dấu câu chuẩn, giữ nguyên số/giờ/tiền, không bịa thêm.\nCác mục (id: tên): ${cats}.\n${voc?`Từ hay dùng: ${voc}.\n`:''}Trả về đúng JSON: {"text":"nội dung","cat":"id mục"}. Nếu câu bắt đầu bằng tên mục thì bỏ tên mục khỏi text. Nếu không có tiếng nói rõ ràng trả {"text":"","cat":"khac"}.`;
  const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({
      contents:[{parts:[{text:prompt},{inline_data:{mime_type:cleanMime,data:b64}}]}],
      generationConfig:{temperature:0,responseMimeType:'application/json',thinkingConfig:{thinkingBudget:0}}
    }),
    signal
  });
  if(!r.ok){const e=new Error('gemini:'+r.status);e.status=r.status;e.provider='Gemini';throw e}
  const d=await r.json();
  const raw=(d.candidates?.[0]?.content?.parts||[]).map(p=>p.text||'').join('').trim();
  if(!raw)return{text:'',cat:''};
  try{
    const o=JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/g,''));
    return{text:String(o.text||'').trim(),cat:String(o.cat||'').trim()};
  }catch{return{text:raw,cat:''}}
}
function aiErrMsg(err,fallbackUsed){
  const p=err?.provider||'AI',tail=fallbackUsed?' Tạm chuyển sang nhận giọng trình duyệt.':'';
  if(err?.status===401||err?.status===403)return`Khoá ${p} không hợp lệ. Kiểm tra lại trong Cài đặt.${tail}`;
  if(err?.status===429)return`${p} tạm quá lượt miễn phí.${tail}`;
  return`Không gọi được ${p} (mạng chậm hoặc mất kết nối).${tail}`;
}
function cleanupAI(me){
  clearInterval(me.iv);me.iv=0;
  clearTimeout(me.maxT);me.maxT=0;
  try{me.stream?.getTracks().forEach(t=>t.stop())}catch{}
  me.stream=null;
  try{me.ac?.close?.()}catch{}
  me.ac=null;
  resetBars();
}
function endSession(me){
  if(ses!==me)return;
  ses=null;clearTimeout(me.w);clearTimeout(me.silT);
  dock.classList.remove('rec','voice','busy');
  $('#modeBadge').textContent='';
  $('#mic').setAttribute('aria-label','Nói để ghi chú');
  resetBars();
}
async function listenAI(byUser,engine){
  if(!navigator.onLine){hint('Đang mất mạng nên chưa nhận giọng nói được. Gõ vào ô bên dưới vẫn lưu bình thường.');return}
  const me={kind:'ai',engine,byUser,drop:false,stopped:false,manualStop:false,spoke:false,chunks:[],
    startAt:Date.now(),firstVoice:0,lastVoice:0,spokenMs:0,rec:null,stream:null,ac:null,iv:0,maxT:0,ctrl:null};
  ses=me;hint('');$('#txt').blur();
  dock.classList.add('rec');
  $('#modeBadge').textContent=engineLabel(engine);
  $('#heard').className='wait';$('#heard').textContent='Đang mở micro…';
  $('#mic').setAttribute('aria-label','Xong, lưu ghi chú');
  try{
    me.stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
  }catch(e){
    cleanupAI(me);endSession(me);
    const n=e?.name||'';
    if(n==='NotAllowedError'||n==='PermissionDeniedError')
      hint(byUser?'Micro đang bị chặn. Vào cài đặt trang web của trình duyệt, mục Micro, chọn Cho phép.':'Chạm nút micro và chọn Cho phép để bắt đầu nói.');
    else if(n==='NotFoundError'||n==='DevicesNotFoundError')
      hint('Không tìm thấy micro, hoặc ứng dụng khác đang dùng micro.');
    else listenBrowser(byUser);
    return;
  }
  if(ses!==me||me.drop){cleanupAI(me);return}
  const mime=pickMime();
  let rec;
  try{rec=new MediaRecorder(me.stream,mime?{mimeType:mime,audioBitsPerSecond:32000}:{audioBitsPerSecond:32000})}
  catch{try{rec=new MediaRecorder(me.stream,mime?{mimeType:mime}:{})}catch{rec=new MediaRecorder(me.stream)}}
  me.rec=rec;me.mime=rec.mimeType||mime||'audio/webm';
  rec.ondataavailable=e=>{if(e.data&&e.data.size>0)me.chunks.push(e.data)};
  rec.onstop=()=>finishAI(me);

  // Tự phát hiện giọng nói & im lặng (Adaptive VAD)
  const AC=window.AudioContext||window.webkitAudioContext;
  if(AC){
    try{
      const ac=new AC();me.ac=ac;
      const src=ac.createMediaStreamSource(me.stream);
      const an=ac.createAnalyser();an.fftSize=1024;src.connect(an);
      const buf=new Uint8Array(an.fftSize);
      let floor=.012,samples=0;
      const pauseMs=db.voice.pauseMs;
      me.iv=setInterval(()=>{
        if(ses!==me||me.stopped||me.drop)return;
        an.getByteTimeDomainData(buf);
        let sum=0;for(let i=0;i<buf.length;i++){const v=(buf[i]-128)/128;sum+=v*v}
        const rms=Math.sqrt(sum/buf.length);
        const now=Date.now(),el=now-me.startAt;
        if(el<350){floor=(floor*samples+rms)/(++samples)}
        else if(!me.spoke&&rms<floor*1.8){floor=floor*.92+rms*.08}
        const onTh=Math.min(.085,Math.max(.017,floor*2.4));
        const offTh=Math.min(.065,Math.max(.013,floor*1.8));
        const talking=me.spoke?rms>offTh:rms>onTh;
        if(talking){
          if(!me.spoke){me.spoke=true;me.firstVoice=now;const h=$('#heard');h.className=''}
          me.lastVoice=now;me.spokenMs=now-me.firstVoice;
          setBarsLevel(Math.min(1,(rms-floor*0.6)*9));
        }else{
          setBarsLevel(.18);
        }
        if(me.spoke){
          const sec=Math.max(1,Math.round((now-me.firstVoice)/1000));
          $('#heard').textContent=`Đang nghe… ${sec} giây`;
          if(now-me.lastVoice>=pauseMs&&now-me.firstVoice>=350){me.stopped=true;stop()}
        }else if(el>=7000){
          me.stopped=true;me.timeout=true;stop();
        }
      },60);
    }catch{}
  }
  me.maxT=setTimeout(()=>{if(ses===me&&!me.stopped){me.stopped=true;stop()}},60000);
  try{rec.start(250)}catch{cleanupAI(me);endSession(me);listenBrowser(byUser);return}
  $('#heard').textContent='Mời bạn nói…';
}
async function finishAI(me){
  cleanupAI(me);
  if(ses!==me)return;
  if(me.drop){endSession(me);return}
  if(me.timeout||(!me.spoke&&!me.manualStop)){
    endSession(me);hint('Chưa nghe thấy gì. Chạm micro để nói lại.');return;
  }
  const blob=new Blob(me.chunks,{type:me.mime});
  if(blob.size<700){endSession(me);hint('Chưa nghe thấy gì. Chạm micro để nói lại.');return}

  dock.classList.add('busy');
  $('#heard').className='wait';$('#heard').textContent='Đang nhận dạng…';
  const ctrl=new AbortController();me.ctrl=ctrl;
  const to=setTimeout(()=>ctrl.abort(),15000);
  const v=db.voice,gk=v.groqKey.trim(),mk=v.geminiKey.trim();
  const tryOrder=[me.engine];
  if(v.mode==='auto'){
    if(me.engine==='groq'&&mk)tryOrder.push('gemini');
    else if(me.engine==='gemini'&&gk)tryOrder.push('groq');
  }
  let res=null,lastErr=null;
  for(const eng of tryOrder){
    try{
      res=eng==='groq'?await callGroq(blob,me.mime,gk,ctrl.signal):await callGemini(blob,me.mime,mk,ctrl.signal);
      aiFailUntil=0;break;
    }catch(e){
      if(me.drop||ctrl.signal.aborted){clearTimeout(to);endSession(me);return}
      lastErr=e;
    }
  }
  clearTimeout(to);
  if(ses!==me||me.drop){endSession(me);return}
  endSession(me);
  if(!res){
    const fb=v.mode==='auto';
    if(fb)aiFailUntil=Date.now()+5*60*1000;
    hint(aiErrMsg(lastErr,fb));
    return;
  }
  const txt=postProcess(res.text);
  if(!txt||isHallucination(txt,me.spokenMs||1200)){
    hint('Chưa nghe rõ lời nói. Chạm micro để nói lại.');return;
  }
  addNote(txt,res.cat);
  if(db.loop&&!me.manualStop&&!document.hidden)setTimeout(()=>{if(canAuto())listen()},350);
}

/* ---------- Web Speech API tối ưu (dự phòng / không cần khoá) ---------- */
function bestAlt(item,terms){
  let best=item[0].transcript.trim(),bestScore=-1;
  if(!terms.length||item.length<2)return best;
  for(let i=0;i<item.length;i++){
    const t=item[i].transcript.trim();if(!t)continue;
    const s=norm(t);let sc=0;
    for(const w of terms)if(s.includes(' '+w+' '))sc+=w.split(' ').length*3;
    // Giữ ưu thế nhẹ cho lựa chọn đứng đầu của trình duyệt
    if(i===0)sc+=1;
    if(sc>bestScore){bestScore=sc;best=t}
  }
  return best;
}
function mergeSeg(acc,seg){
  if(!seg)return acc;
  if(!acc)return seg;
  const al=acc.toLowerCase(),sl=seg.toLowerCase();
  if(sl.startsWith(al))return seg;
  if(al.endsWith(sl))return acc;
  // Chống trùng phần đuôi của acc với phần đầu của seg (hay gặp trên Chrome Android)
  const aw=acc.split(/\s+/),sw=seg.split(/\s+/),max=Math.min(aw.length,sw.length,6);
  for(let k=max;k>=1;k--){
    if(aw.slice(-k).join(' ').toLowerCase()===sw.slice(0,k).join(' ').toLowerCase())
      return aw.concat(sw.slice(k)).join(' ');
  }
  return acc+' '+seg;
}
function transcript(res,terms){
  let fin='',int='';
  for(const r of res){
    const t=bestAlt(r,terms);if(!t)continue;
    if(r.isFinal)fin=mergeSeg(fin,t);
    else int=mergeSeg(int,t);
  }
  return mergeSeg(fin,int);
}
function listenBrowser(byUser){
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){hint('Trình duyệt này chưa hỗ trợ nói trực tiếp. Chạm ô bên dưới rồi bấm micro trên bàn phím.');if(byUser)$('#txt').focus();return}
  if(!navigator.onLine){hint('Đang mất mạng nên chưa nhận giọng nói được. Gõ vào ô bên dưới vẫn lưu bình thường.');return}
  const terms=vocabTerms();
  const r=new SR(),me={kind:'browser',r,text:'',err:'',drop:false,stopped:false,manualStop:false,byUser,silT:0};
  r.lang='vi-VN';r.interimResults=true;r.continuous=true;r.maxAlternatives=3;
  r.onstart=()=>{if(ses===me)$('#heard').textContent='Mời bạn nói…'};
  r.onspeechstart=()=>{if(ses===me)dock.classList.add('voice')};
  r.onspeechend=()=>dock.classList.remove('voice');
  r.onresult=e=>{
    if(ses!==me)return;
    const t=transcript(e.results,terms);if(!t)return;
    me.text=t;dock.classList.add('voice');
    const h=$('#heard');h.className='';h.textContent=t;h.scrollTop=h.scrollHeight;
    clearTimeout(me.silT);
    me.silT=setTimeout(()=>{if(ses===me&&me.text&&!me.stopped){me.stopped=true;stop()}},db.voice.pauseMs);
  };
  r.onerror=e=>{me.err=e.error};
  r.onend=()=>finishBrowser(me);
  ses=me;hint('');$('#txt').blur();
  dock.classList.add('rec');
  $('#modeBadge').textContent=engineLabel('browser');
  $('#heard').className='wait';$('#heard').textContent='Đang mở micro…';
  $('#mic').setAttribute('aria-label','Xong, lưu ghi chú');
  try{r.start()}catch{me.err='start';finishBrowser(me)}
}
function finishBrowser(me){
  if(ses!==me)return;
  endSession(me);
  if(me.drop)return;
  if(me.text){
    addNote(me.text);
    if(db.loop&&!me.manualStop&&!document.hidden)setTimeout(()=>{if(canAuto())listen()},350);
    return;
  }
  if(me.manualStop)return;
  if(me.err==='not-allowed'||me.err==='service-not-allowed'||me.err==='start')
    hint(me.byUser?'Micro đang bị chặn. Vào cài đặt trang web của trình duyệt, mục Micro, chọn Cho phép.':'Chạm nút micro và chọn Cho phép để bắt đầu nói.');
  else if(me.err==='network')hint('Mạng yếu, chưa nhận được giọng nói. Chạm micro để thử lại hoặc gõ vào ô bên dưới.');
  else if(me.err==='audio-capture')hint('Không tìm thấy micro, hoặc ứng dụng khác đang dùng micro.');
  else if(me.err==='language-not-supported')hint('Máy này chưa nhận giọng nói tiếng Việt. Hãy mở bằng Chrome.');
  else hint('Chưa nghe thấy gì. Chạm micro để nói lại.');
}

function listen(byUser){
  if(ses)return;
  const eng=pickEngine();
  if(eng==='browser')listenBrowser(byUser);
  else listenAI(byUser,eng);
}
function stop(manual){ // Lưu ngay phần đã nói
  const me=ses;if(!me)return;
  if(manual)me.manualStop=true;
  me.stopped=true;clearTimeout(me.silT);
  if(me.kind==='ai'){
    if(me.rec&&me.rec.state==='recording'){try{me.rec.stop()}catch{finishAI(me)}}
    else if(!me.rec){me.drop=true;cleanupAI(me);endSession(me)}
    return;
  }
  try{me.r.stop()}catch{}
  me.w=setTimeout(()=>{finishBrowser(me);try{me.r.abort()}catch{}},1500);
}
function cancel(){
  const me=ses;if(!me)return;
  me.drop=true;me.stopped=true;clearTimeout(me.silT);
  if(me.kind==='ai'){
    try{me.ctrl?.abort()}catch{}
    if(me.rec&&me.rec.state==='recording'){try{me.rec.stop()}catch{}}
    cleanupAI(me);endSession(me);return;
  }
  finishBrowser(me);try{me.r.abort()}catch{}
}
const canAuto=()=>!ses&&!document.hidden&&!document.querySelector('dialog[open]')&&!$('#txt').value&&document.activeElement!==$('#txt')&&document.activeElement!==$('#q');

$('#mic').onclick=()=>ses?stop(true):listen(true);
$('#bCancel').onclick=cancel;
const syncTyping=()=>dock.classList.toggle('typing',!!$('#txt').value.trim());
$('#txt').oninput=syncTyping;
$('#form').onsubmit=e=>{e.preventDefault();const v=$('#txt').value;$('#txt').value='';syncTyping();hint('');addNote(v)};

document.addEventListener('visibilitychange',()=>{
  if(document.hidden){ // Rời app giữa chừng: giữ lại phần đã nói
    if(ses){
      const me=ses;
      if(me.kind==='ai'){if(me.spoke)stop(true);else cancel()}
      else{me.manualStop=true;finishBrowser(me);try{me.r.abort()}catch{}}
    }
    return;
  }
  if(seenDay!==today()){if(view===seenDay)view=today();seenDay=today()}
  render();
  if(db.auto)setTimeout(()=>{if(canAuto())listen()},150);
});
setInterval(()=>{if(!document.hidden)drawArc()},60000);
addEventListener('storage',e=>{if(e.key===LS){load();render()}});

/* ---------- Bấm trong danh sách ---------- */
$('#days').onclick=e=>{const b=e.target.closest('button');if(b){view=b.dataset.k;filter='';closeSearch();render()}};
$('#cats').onclick=e=>{const b=e.target.closest('button');if(b){filter=b.dataset.c;render()}};
$('#banner').onclick=e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.b==='review')return openReview();
  const from=lastDay(),ns=carry();ns.forEach(n=>n.day=today());save();render();
  toast(`Đã đưa ${ns.length} việc sang hôm nay`,()=>{ns.forEach(n=>{const x=find(n.id);if(x)x.day=from});save();render()});
};
$('#list').onclick=e=>{const b=e.target.closest('[data-a]');if(!b)return;
  const n=find(b.closest('.card').dataset.id);if(!n)return;
  if(b.dataset.a==='edit')return openEdit(n.id);
  if(b.dataset.a==='done'){n.done=n.done?0:Date.now();navigator.vibrate?.(20)}else n.star=n.star?0:1;
  save();render();
};
function closeSearch(){query='';$('#q').value='';$('#q').hidden=true}
$('#bSearch').onclick=()=>{if($('#q').hidden){$('#q').hidden=false;$('#q').focus()}else{closeSearch();render()}};
$('#q').oninput=e=>{query=e.target.value;filter='';render()};

/* ---------- Bảng: sửa ghi chú ---------- */
for(const d of document.querySelectorAll('dialog'))d.addEventListener('click',e=>{if(e.target===d&&e.clientY<d.getBoundingClientRect().top)d.close()});
function openEdit(id){
  cancel();
  const d=$('#dEdit'),n=find(id);
  const prev=db.notes.filter(x=>x.day===n.day&&x.t<n.t).sort((a,b)=>b.t-a.t)[0];
  d.innerHTML=`<h2>Ghi lúc ${hm(n.t)}, ${dm(key(new Date(n.t)))}</h2><textarea aria-label="Nội dung">${esc(n.text)}</textarea>
   <div class="pick">${db.cats.map(c=>`<button data-c="${esc(c.id)}" class="${cat(n.cat).id===c.id?'on':''}" style="--c:${esc(c.c)}">${esc(c.e)} ${esc(c.n)}</button>`).join('')}</div>
   <div class="row"><button class="btn" data-x="move">${n.day>today()?'Đưa về hôm nay':n.day<today()?'Đưa sang hôm nay':'Để ngày mai'}</button>
   ${prev?'<button class="btn" data-x="merge">Gộp vào ghi chú trước</button>':''}<button class="btn del" data-x="del">Xoá</button></div>
   <div class="row"><button class="btn main" data-x="ok">Đóng</button></div>`;
  const ta=d.querySelector('textarea');
  // Sửa tới đâu lưu tới đó
  ta.oninput=()=>{const x=find(id);if(x&&ta.value.trim()){x.text=ta.value.trim();save()}};
  d.onclick=e=>{const b=e.target.closest('button');if(!b)return;const x=find(id);if(!x)return d.close();
    if(b.dataset.c){x.cat=b.dataset.c;save();d.querySelectorAll('.pick button').forEach(p=>p.classList.toggle('on',p===b));return}
    const a=b.dataset.x;
    if(a==='move'){const old=x.day;x.day=old===today()?shift(today(),1):today();save();toast(x.day===today()?'Đã đưa sang hôm nay':'Đã để sang ngày mai',()=>{const y=find(id);if(y)y.day=old;save();render()})}
    if(a==='merge'){const p=find(prev.id);if(p){const pt=p.text,copy={...x};p.text+=' '+x.text.charAt(0).toLocaleLowerCase('vi')+x.text.slice(1);db.notes=db.notes.filter(y=>y.id!==id);save();
      toast('Đã gộp hai ghi chú',()=>{const y=find(p.id);if(y)y.text=pt;db.notes.push(copy);save();render()})}}
    d.close();if(a==='del')removeNote(id);
  };
  d.onclose=render;d.showModal();
}

/* ---------- Bảng: tổng kết ngày ---------- */
function openReview(){
  cancel();
  const d=$('#dReview'),day=view;
  const draw=()=>{
    const ns=db.notes.filter(n=>n.day===day),ok=ns.filter(n=>n.done).length,p=ns.length?ok/ns.length:0,L=2*Math.PI*44;
    const left=ns.filter(n=>!n.done).sort((a,b)=>b.star-a.star||a.t-b.t),next=day<today()?today():shift(day,1),nl=next===today()?'Sang hôm nay':'Sang ngày mai';
    const st=db.cats.map(c=>{const a=ns.filter(n=>cat(n.cat).id===c.id);return[c,a.length,a.filter(n=>n.done).length]}).filter(x=>x[1]);
    d.innerHTML=`<h2>Tổng kết ${dayName(day).toLowerCase()}, ${dm(day)}</h2>
    <div class="sum"><svg viewBox="0 0 112 112" aria-hidden="true"><circle cx="56" cy="56" r="44" stroke="var(--bg)" stroke-width="13"/>${ok?`<circle cx="56" cy="56" r="44" stroke="#0f9d8a" stroke-width="13" stroke-dasharray="${p*L} ${L}" transform="rotate(-90 56 56)"/>`:''}<text x="56" y="66">${ok}/${ns.length}</text></svg>
    <p><b style="font-size:20px">${!ns.length?'Không còn việc nào trong ngày':!left.length?'Xong hết rồi, giỏi quá! 🎉':ok?`Xong ${ok} việc, còn ${left.length} việc`:`Còn ${left.length} việc chưa đánh dấu xong`}</b></p></div>
    ${st.length?`<h3>Theo mục</h3><div class="stat">${st.map(([c,n,k])=>`<span>${esc(c.e)} ${esc(c.n)}</span><i style="--c:${esc(c.c)};--w:${k/n*100}%"></i><span>${k}/${n}</span>`).join('')}</div>`:''}
    ${left.length?`<h3>Chưa xong</h3>${left.map(n=>`<div class="left" data-id="${n.id}" style="--c:${esc(cat(n.cat).c)}"><b>${hm(n.t)}</b> ${n.star?'⭐ ':''}${esc(n.text)}<div class="row"><button class="btn" data-x="done">✓ Xong rồi</button><button class="btn" data-x="next">${nl}</button></div></div>`).join('')}`:''}
    <div class="row">${left.length>1?`<button class="btn" data-x="all">${nl} tất cả</button>`:''}${ns.length?'<button class="btn" data-x="share">Chia sẻ</button>':''}<button class="btn main" data-x="ok">Đóng</button></div>`;
    d.onclick=async e=>{const b=e.target.closest('button');if(!b)return;const a=b.dataset.x,n=find(b.closest('.left')?.dataset.id);
      if(a==='ok')return d.close();
      if(a==='share')return share(day);
      if(a==='all')db.notes.forEach(x=>{if(x.day===day&&!x.done)x.day=next});
      if(n&&a==='done')n.done=Date.now();
      if(n&&a==='next')n.day=next;
      save();draw();
    };
  };
  draw();d.onclose=render;d.showModal();d.scrollTop=0;
}
async function share(day){
  const ns=db.notes.filter(n=>n.day===day).sort((a,b)=>a.t-b.t);
  const text=`Ghi chú ${dm(day)}\n`+db.cats.map(c=>{const a=ns.filter(n=>cat(n.cat).id===c.id);
    return a.length?`\n${c.e} ${c.n}\n`+a.map(n=>`${n.done?'✅':'⬜'} ${hm(n.t)} ${n.text}`).join('\n')+'\n':''}).join('');
  try{if(navigator.share)await navigator.share({text});else{await navigator.clipboard.writeText(text);$('#dReview').close();toast('Đã chép, dán vào Zalo là được')}}catch{}
}

/* ---------- Bảng: cài đặt ---------- */
async function testKey(provider,btn){
  const keyVal=(provider==='groq'?db.voice.groqKey:db.voice.geminiKey).trim();
  const st=$('#vstat');
  if(!keyVal){st.className='vstat err';st.textContent=`Hãy dán khoá ${provider==='groq'?'Groq':'Gemini'} trước khi thử.`;return}
  btn.disabled=true;const old=btn.textContent;btn.textContent='Đang thử…';
  try{
    const r=provider==='groq'
      ?await fetch('https://api.groq.com/openai/v1/models',{headers:{Authorization:'Bearer '+keyVal}})
      :await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash?key=${encodeURIComponent(keyVal)}`);
    if(r.ok){
      aiFailUntil=0;
      st.className='vstat ok';
      st.textContent=`✓ Khoá ${provider==='groq'?'Groq':'Gemini'} hoạt động tốt! Đang dùng: ${engineLabel(pickEngine())}`;
    }else{
      st.className='vstat err';
      st.textContent=`Khoá ${provider==='groq'?'Groq':'Gemini'} không hợp lệ (mã ${r.status}).`;
    }
  }catch{
    st.className='vstat err';st.textContent='Không kiểm tra được, hãy xem lại kết nối mạng.';
  }finally{btn.disabled=false;btn.textContent=old}
}
function voiceStatusText(){
  const eng=pickEngine();
  if(eng==='groq')return'Đang dùng: ⚡ Groq AI (nhanh ~0,5 giây, độ chuẩn cao)';
  if(eng==='gemini')return'Đang dùng: ✨ Gemini AI (chuẩn cao + tự xếp mục thông minh)';
  if(!canAI())return'Đang dùng: 🎙️ Trình duyệt (thiết bị chưa hỗ trợ ghi âm trực tiếp)';
  return'Đang dùng: 🎙️ Trình duyệt (dán khoá Groq hoặc Gemini bên dưới để nhận chuẩn hơn)';
}
function openSet(){
  cancel();
  const d=$('#dSet');
  const draw=()=>{
    const v=db.voice;
    d.innerHTML=`<h2>Cài đặt</h2>
    <label class="sw"><span>Mở app là nghe luôn<small>Cả khi quay lại app từ nền</small></span><input type="checkbox" data-o="auto"${db.auto?' checked':''}></label>
    <label class="sw"><span>Nghe tiếp sau mỗi ghi chú<small>Nói liền nhiều việc, mỗi việc một ô, im lặng thì tự dừng</small></span><input type="checkbox" data-o="loop"${db.loop?' checked':''}></label>

    <h3>Nhận giọng nói (Chế độ kết hợp)</h3>
    <div id="vstat" class="vstat${pickEngine()!=='browser'?' ok':''}">${esc(voiceStatusText())}</div>
    <div class="vf">
      <label for="vMode">Nguồn nhận diện</label>
      <select id="vMode" data-v="mode">
        <option value="auto"${v.mode==='auto'?' selected':''}>Tự động (ưu tiên Groq → Gemini → Trình duyệt)</option>
        <option value="groq"${v.mode==='groq'?' selected':''}>Groq Whisper AI (siêu nhanh, miễn phí)</option>
        <option value="gemini"${v.mode==='gemini'?' selected':''}>Gemini AI (chuẩn + tự xếp mục)</option>
        <option value="browser"${v.mode==='browser'?' selected':''}>Trình duyệt (không cần khoá)</option>
      </select>
    </div>
    <div class="vf">
      <label for="vPause">Ngừng nói bao lâu thì tự lưu</label>
      <select id="vPause" data-v="pauseMs">
        <option value="1000"${v.pauseMs===1000?' selected':''}>Nhanh (1 giây)</option>
        <option value="1400"${v.pauseMs===1400?' selected':''}>Vừa (1,4 giây — khuyên dùng)</option>
        <option value="2000"${v.pauseMs===2000?' selected':''}>Thoải mái (2 giây)</option>
        <option value="2800"${v.pauseMs===2800?' selected':''}>Chậm (2,8 giây)</option>
      </select>
    </div>
    <div class="vf">
      <label for="vGroq">Khoá Groq AI (khuyên dùng — nhanh nhất)</label>
      <div class="keyrow"><input id="vGroq" type="password" autocomplete="off" spellcheck="false" data-v="groqKey" value="${esc(v.groqKey)}" placeholder="gsk_..."><button class="btn" type="button" data-x="test-groq">Thử</button></div>
      <small>Miễn phí rất rộng · <a href="https://console.groq.com/keys" target="_blank" rel="noopener">Lấy khoá tại console.groq.com</a></small>
    </div>
    <div class="vf">
      <label for="vGem">Khoá Gemini AI (tuỳ chọn — dự phòng hoặc tự xếp mục)</label>
      <div class="keyrow"><input id="vGem" type="password" autocomplete="off" spellcheck="false" data-v="geminiKey" value="${esc(v.geminiKey)}" placeholder="AIza..."><button class="btn" type="button" data-x="test-gemini">Thử</button></div>
      <small><a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Lấy khoá tại Google AI Studio</a> · Khoá chỉ lưu trên máy này, không đưa vào tệp sao lưu.</small>
    </div>
    <div class="vf">
      <label for="vVocab">Từ hay nói (giúp nhận đúng tên riêng)</label>
      <input id="vVocab" type="text" data-v="vocab" value="${esc(v.vocab)}" placeholder="Ví dụ: Bảo Lộc, Hùng Phát, Zalo, Vision, Future, SH">
    </div>
    <div class="vf">
      <label for="vFixes">Tự sửa từ hay nghe nhầm</label>
      <textarea id="vFixes" data-v="fixes" placeholder="Mỗi dòng một cặp, ví dụ:&#10;gia lô = Zalo&#10;bảo lộc = Bảo Lộc">${esc(v.fixes)}</textarea>
    </div>

    <h3>Các mục</h3><p style="color:var(--soft);font-size:15px;margin-bottom:12px">Câu nói có từ khoá nào thì tự vào mục đó. Các từ cách nhau bằng dấu phẩy.</p>
    ${db.cats.map((c,i)=>`<div class="ce" data-i="${i}" style="--c:${esc(c.c)}"><input data-f="e" value="${esc(c.e)}" aria-label="Biểu tượng"><input data-f="n" value="${esc(c.n)}" aria-label="Tên mục">${c.id==='khac'?'<span></span>':`<button data-x="rm" aria-label="Xoá mục ${esc(c.n)}">✕</button><input class="kw" data-f="k" value="${esc(c.k)}" placeholder="Từ khoá, ví dụ: tập gym, chạy bộ" aria-label="Từ khoá">`}</div>`).join('')}
    <button class="btn" data-x="new">+ Thêm mục</button>
    <h3>Dữ liệu</h3><p style="color:var(--soft);font-size:15px">Ghi chú chỉ lưu trên máy này. Xoá dữ liệu trình duyệt là mất, nên thỉnh thoảng hãy sao lưu.</p>
    <div class="row"><button class="btn" data-x="out">Sao lưu</button><button class="btn" data-x="in">Khôi phục</button></div>
    <div class="row"><button class="btn main" data-x="ok">Đóng</button></div>`;
  };
  const onChange=e=>{const t=e.target;
    if(t.dataset.o)db[t.dataset.o]=t.checked;
    else if(t.dataset.v){
      const k=t.dataset.v;
      db.voice[k]=k==='pauseMs'?+t.value:t.value;
      if(k==='groqKey'||k==='geminiKey'||k==='mode')aiFailUntil=0;
      const st=$('#vstat');if(st){st.className='vstat'+(pickEngine()!=='browser'?' ok':'');st.textContent=voiceStatusText()}
    }
    else if(t.dataset.f){const c=db.cats[t.closest('.ce').dataset.i],v=t.value.trim();if(v||t.dataset.f==='k')c[t.dataset.f]=v}
    save();
  };
  d.oninput=onChange;d.onchange=onChange;
  d.onclick=e=>{const b=e.target.closest('button');const a=b?.dataset.x;if(!a)return;
    if(a==='ok')d.close();
    if(a==='test-groq')return testKey('groq',b);
    if(a==='test-gemini')return testKey('gemini',b);
    if(a==='new'){db.cats.splice(-1,0,{id:'c'+Date.now(),e:'🏷️',n:'Mục mới',c:COLORS[db.cats.length%COLORS.length],k:''});save();draw();const x=d.querySelectorAll('[data-f=n]');x[x.length-2].focus();x[x.length-2].select()}
    if(a==='rm'){const i=+e.target.closest('.ce').dataset.i,c=db.cats[i];db.cats.splice(i,1);save();d.close();
      toast(`Đã xoá mục ${c.n}`,()=>{db.cats.splice(i,0,c);save();render()})}
    if(a==='out'){
      const safe={notes:db.notes,cats:db.cats,auto:db.auto,loop:db.loop,voice:{mode:db.voice.mode,pauseMs:db.voice.pauseMs,vocab:db.voice.vocab,fixes:db.voice.fixes}};
      const u=URL.createObjectURL(new Blob([JSON.stringify(safe)],{type:'application/json'})),l=document.createElement('a');l.href=u;l.download=`ghi-nhanh-${today()}.json`;l.click();setTimeout(()=>URL.revokeObjectURL(u),5000);
    }
    if(a==='in')$('#file').click();
  };
  draw();d.onclose=render;d.showModal();d.scrollTop=0;
}
$('#bSet').onclick=openSet;
$('#file').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  $('#dSet').close();
  try{
    const o=JSON.parse(await f.text());if(!Array.isArray(o.notes))throw 0;
    const have=new Set(db.notes.map(n=>n.id));
    const add=o.notes.filter(n=>n&&/^\w+$/.test(n.id)&&!have.has(n.id)&&typeof n.text==='string'&&Number.isFinite(n.t)&&/^\d{4}-\d\d-\d\d$/.test(n.day))
      .map(n=>({id:n.id,t:n.t,day:n.day,cat:String(n.cat),text:n.text,done:+n.done||0,star:n.star?1:0}));
    for(const c of Array.isArray(o.cats)?o.cats:[])if(c&&/^\w+$/.test(c.id)&&!db.cats.some(x=>x.id===c.id)&&/^#[0-9a-f]{6}$/i.test(c.c))
      db.cats.splice(-1,0,{id:c.id,e:String(c.e),n:String(c.n),c:c.c,k:String(c.k||'')});
    if(o.voice&&typeof o.voice==='object'){
      if(typeof o.voice.vocab==='string'&&!db.voice.vocab)db.voice.vocab=o.voice.vocab;
      if(typeof o.voice.fixes==='string'&&!db.voice.fixes)db.voice.fixes=o.voice.fixes;
    }
    db.notes.push(...add);save();render();toast(`Đã khôi phục ${add.length} ghi chú`);
  }catch{toast('Tệp này không phải bản sao lưu của Ghi Nhanh')}
};

/* ---------- Khởi động ---------- */
render();
const go=new URLSearchParams(location.search);
if(go.has('go'))history.replaceState(null,'','./');
if(go.get('go')==='review')openReview();
else if(go.get('go')==='type')$('#txt').focus();
else if(db.auto&&!document.hidden)listen();
navigator.storage?.persist?.();
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');
