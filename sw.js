// Mở từ bản đã lưu cho nhanh, đồng thời tải bản mới về cho lần mở sau
const C='ghi-nhanh-v2',F=['./','style.css','app.js','manifest.json','icon2-192.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('ghi-nhanh-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const q=e.request;if(q.method!=='GET'||new URL(q.url).origin!==location.origin)return;
  const k=q.mode==='navigate'?'./':q;
  const net=fetch(q.mode==='navigate'?'./':q.url,{cache:'no-cache'}).then(async r=>{if(r.ok)await(await caches.open(C)).put(k,r.clone());return r});
  e.waitUntil(net.catch(()=>{}));
  e.respondWith(caches.open(C).then(c=>c.match(k)).then(r=>r||net));
});
