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
const LS='ghi-nhanh';
let db;
function load(){
  try{db=JSON.parse(localStorage.getItem(LS))}catch{db=null}
  db=Object.assign({notes:[],cats:structuredClone(DEF_CATS),auto:true,loop:false},db||{});
}
function save(){
  try{localStorage.setItem(LS,JSON.stringify(db));return true}
  catch{hint('Bộ nhớ máy đã đầy, chưa lưu được. Hãy sao lưu rồi xoá bớt ghi chú cũ.');return false}
}
load();
const cat=id=>db.cats.find(c=>c.id===id)||db.cats.find(c=>c.id==='khac');

/* ---------- Tự xếp mục ---------- */
const norm=s=>' '+s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()+' ';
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
function addNote(raw){
  raw=raw.trim().replace(/\s+/g,' ');if(!raw)return;
  const r=classify(raw),text=r.text.charAt(0).toLocaleUpperCase('vi')+r.text.slice(1),now=Date.now();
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
  const pos=x=>{const a=Math.PI*(1-Math.min(1,Math.max(0,(x-5)/18)));return[180+160*Math.cos(a),84-70*Math.sin(a)]};
  let s='<path d="M20 84A160 70 0 0 1 340 84" stroke="#fff" stroke-opacity=".5" stroke-width="2" stroke-dasharray="2 7"/>';
  s+=`<text x="22" y="101">5h</text><text x="180" y="101">Giữa ngày</text><text x="338" y="101">23h</text>`;
  if(view===today()){
    const[x,y]=pos(h),night=h<5||h>=19;
    s+=`<g stroke="none"><circle cx="${x}" cy="${y}" r="20" fill="#fff" opacity=".2"/><circle cx="${x}" cy="${y}" r="13" fill="${night?'#eef2ff':'#ffd23f'}"/></g>`;
  }
  const ns=db.notes.filter(n=>n.day===view&&key(new Date(n.t))===view);
  for(const n of ns){const d=new Date(n.t),[x,y]=pos(d.getHours()+d.getMinutes()/60);
    s+=`<circle cx="${x}" cy="${y}" r="5.5" fill="${cat(n.cat).c}" stroke="#fff" stroke-width="2"/>`}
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
  const on=el.querySelector('.on');if(on)el.scrollLeft=on.offsetLeft-el.clientWidth/2+25;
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

/* ---------- Giọng nói ---------- */
let ses=null;
const dock=$('#dock');
function transcript(res){
  // Chrome Android đôi khi trả kết quả cộng dồn, tránh ghi lặp chữ
  let out='';
  for(const r of res){const t=r[0].transcript.trim();if(!t)continue;
    out=out&&t.toLowerCase().startsWith(out.toLowerCase())?t:(out+' '+t).trim()}
  return out;
}
function listen(byUser){
  if(ses)return;
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){hint('Trình duyệt này chưa hỗ trợ nói trực tiếp. Chạm ô bên dưới rồi bấm micro trên bàn phím.');if(byUser)$('#txt').focus();return}
  if(!navigator.onLine){hint('Đang mất mạng nên chưa nhận giọng nói được. Gõ vào ô bên dưới vẫn lưu bình thường.');return}
  const r=new SR(),me={r,text:'',err:'',drop:false,byUser};
  r.lang='vi-VN';r.interimResults=true;r.continuous=false;r.maxAlternatives=1;
  r.onstart=()=>{if(ses===me)$('#heard').textContent='Đang nghe, nói đi…'};
  r.onspeechstart=()=>{if(ses===me)dock.classList.add('voice')};
  r.onspeechend=()=>dock.classList.remove('voice');
  r.onresult=e=>{if(ses!==me)return;const t=transcript(e.results);if(!t)return;
    me.text=t;dock.classList.add('voice');const h=$('#heard');h.className='';h.textContent=t;h.scrollTop=h.scrollHeight};
  r.onerror=e=>{me.err=e.error};
  r.onend=()=>finish(me);
  ses=me;hint('');$('#txt').blur();
  dock.classList.add('rec');$('#heard').className='wait';$('#heard').textContent='Đang mở micro…';
  $('#mic').setAttribute('aria-label','Xong, lưu ghi chú');
  try{r.start()}catch{me.err='start';finish(me)}
}
function finish(me){
  if(ses!==me)return;
  ses=null;clearTimeout(me.w);dock.classList.remove('rec','voice');$('#mic').setAttribute('aria-label','Nói để ghi chú');
  if(me.drop)return;
  if(me.text){addNote(me.text);if(db.loop&&!me.stopped&&!document.hidden)setTimeout(()=>{if(canAuto())listen()},350);return}
  if(me.stopped)return;
  if(me.err==='not-allowed'||me.err==='service-not-allowed'||me.err==='start')
    hint(me.byUser?'Micro đang bị chặn. Vào cài đặt trang web của trình duyệt, mục Micro, chọn Cho phép.':'Chạm nút micro và chọn Cho phép để bắt đầu nói.');
  else if(me.err==='network')hint('Mạng yếu, chưa nhận được giọng nói. Chạm micro để thử lại hoặc gõ vào ô bên dưới.');
  else if(me.err==='audio-capture')hint('Không tìm thấy micro, hoặc ứng dụng khác đang dùng micro.');
  else if(me.err==='language-not-supported')hint('Máy này chưa nhận giọng nói tiếng Việt. Hãy mở bằng Chrome.');
  else hint('Chưa nghe thấy gì. Chạm micro để nói lại.');
}
function stop(){ // Lưu ngay phần đã nói
  const me=ses;if(!me)return;me.stopped=true;
  try{me.r.stop()}catch{}
  me.w=setTimeout(()=>{finish(me);try{me.r.abort()}catch{}},1500);
}
function cancel(){const me=ses;if(!me)return;me.drop=true;finish(me);try{me.r.abort()}catch{}}
const canAuto=()=>!ses&&!document.hidden&&!document.querySelector('dialog[open]')&&!$('#txt').value&&document.activeElement!==$('#txt')&&document.activeElement!==$('#q');

$('#mic').onclick=()=>ses?stop():listen(true);
$('#bCancel').onclick=cancel;
const syncTyping=()=>dock.classList.toggle('typing',!!$('#txt').value.trim());
$('#txt').oninput=syncTyping;
$('#form').onsubmit=e=>{e.preventDefault();const v=$('#txt').value;$('#txt').value='';syncTyping();hint('');addNote(v)};

document.addEventListener('visibilitychange',()=>{
  if(document.hidden){ // Rời app giữa chừng: giữ lại phần đã nói
    if(ses){const me=ses;me.stopped=true;finish(me);try{me.r.abort()}catch{}}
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
function openSet(){
  cancel();
  const d=$('#dSet');
  const draw=()=>{
    d.innerHTML=`<h2>Cài đặt</h2>
    <label class="sw"><span>Mở app là nghe luôn<small>Cả khi quay lại app từ nền</small></span><input type="checkbox" data-o="auto"${db.auto?' checked':''}></label>
    <label class="sw"><span>Nghe tiếp sau mỗi ghi chú<small>Nói liền nhiều việc, mỗi việc một ô, im lặng thì tự dừng</small></span><input type="checkbox" data-o="loop"${db.loop?' checked':''}></label>
    <h3>Các mục</h3><p style="color:var(--soft);font-size:15px;margin-bottom:12px">Câu nói có từ khoá nào thì tự vào mục đó. Các từ cách nhau bằng dấu phẩy.</p>
    ${db.cats.map((c,i)=>`<div class="ce" data-i="${i}" style="--c:${esc(c.c)}"><input data-f="e" value="${esc(c.e)}" aria-label="Biểu tượng"><input data-f="n" value="${esc(c.n)}" aria-label="Tên mục">${c.id==='khac'?'<span></span>':`<button data-x="rm" aria-label="Xoá mục ${esc(c.n)}">✕</button><input class="kw" data-f="k" value="${esc(c.k)}" placeholder="Từ khoá, ví dụ: tập gym, chạy bộ" aria-label="Từ khoá">`}</div>`).join('')}
    <button class="btn" data-x="new">+ Thêm mục</button>
    <h3>Dữ liệu</h3><p style="color:var(--soft);font-size:15px">Ghi chú chỉ lưu trên máy này. Xoá dữ liệu trình duyệt là mất, nên thỉnh thoảng hãy sao lưu.</p>
    <div class="row"><button class="btn" data-x="out">Sao lưu</button><button class="btn" data-x="in">Khôi phục</button></div>
    <div class="row"><button class="btn main" data-x="ok">Đóng</button></div>`;
  };
  d.oninput=e=>{const t=e.target;
    if(t.dataset.o)db[t.dataset.o]=t.checked;
    else if(t.dataset.f){const c=db.cats[t.closest('.ce').dataset.i],v=t.value.trim();if(v||t.dataset.f==='k')c[t.dataset.f]=v}
    save()};
  d.onclick=e=>{const a=e.target.closest('button')?.dataset.x;if(!a)return;
    if(a==='ok')d.close();
    if(a==='new'){db.cats.splice(-1,0,{id:'c'+Date.now(),e:'🏷️',n:'Mục mới',c:COLORS[db.cats.length%COLORS.length],k:''});save();draw();const x=d.querySelectorAll('[data-f=n]');x[x.length-2].focus();x[x.length-2].select()}
    if(a==='rm'){const i=+e.target.closest('.ce').dataset.i,c=db.cats[i];db.cats.splice(i,1);save();d.close();
      toast(`Đã xoá mục ${c.n}`,()=>{db.cats.splice(i,0,c);save();render()})}
    if(a==='out'){const u=URL.createObjectURL(new Blob([JSON.stringify(db)],{type:'application/json'})),l=document.createElement('a');l.href=u;l.download=`ghi-nhanh-${today()}.json`;l.click();setTimeout(()=>URL.revokeObjectURL(u),5000)}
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
