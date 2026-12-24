const CACHE = 'rifter-v115';
const ASSETS = ['./index.html','./manifest.json','./rifter-192.png','./rifter-512.png'];
// Sync library: cached when possible so the app can reconnect after an offline start.
// Optional — a failure here never blocks the install.
// v97: the chart library is optional too, so a slow CDN can never block an update
const OPTIONAL = ['https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.js',
  'https://www.gstatic.com/firebasejs/10.7.0/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/10.7.0/firebase-auth-compat.js',
  'https://www.gstatic.com/firebasejs/10.7.0/firebase-firestore-compat.js'];

self.addEventListener('install', e => {
  // v97: bypass the browser cache so the new version never stores the previous page
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, {cache:'reload'}))).then(() =>
    Promise.all(OPTIONAL.map(u => fetch(u, {mode:'cors'}).then(r => { if(r && r.ok) return c.put(u, r); }).catch(() => {})))
  )).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k=>k!==CACHE&&/^(8day-tracker|rifter)-/.test(k)).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = e.request.url;
  if(e.request.method !== 'GET') return;
  // Sync library scripts: cache first, network as fallback
  if(url.includes('gstatic.com/firebasejs/')){
    e.respondWith(caches.match(url).then(c => c || fetch(e.request)));
    return;
  }
  // Live sync traffic is never cached
  if(url.includes('firebase')||url.includes('googleapis')||url.includes('firestore')) return;
  // Network-first for the app page so updates arrive immediately; cache as offline fallback
  if(e.request.mode==='navigate'||url.endsWith('/index.html')){
    e.respondWith(fetch(e.request).then(r=>{
      if(r&&r.status===200){const c=r.clone();caches.open(CACHE).then(ca=>ca.put(e.request,c));}
      return r;
    }).catch(()=>caches.match(e.request).then(c=>c||caches.match('./index.html'))));
    return;
  }
  e.respondWith(caches.match(e.request).then(cached => {
    if(cached) return cached;
    return fetch(e.request).then(r => {
      if(!r||r.status!==200||r.type==='opaque') return r;
      const cl=r.clone();
      caches.open(CACHE).then(c=>c.put(e.request,cl));
      return r;
    }).catch(()=>Response.error());
  }));
});
// v113: tapping "Rest is over" opens the app
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(l => {
    const c=l.find(x=>x.url.includes('/8day-tracker/'));
    return c ? c.focus() : self.clients.openWindow('./index.html');
  }));
});
