// Tallentaa sovelluksen laitteelle, jotta se toimii ilman verkkoa. Nosta versiota, kun tiedostot muuttuvat.
const V='kuitit-2',F=['./','index.html','luokat.js','lukija.js','sovellus.js','manifest.json','kuvake.png','lib/outfit.woff2','lib/pdf.js','lib/pdf-worker.js','lib/tesseract.js','lib/tess-worker.js','lib/fin.js'];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('kuitit-')&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method==='GET'&&new URL(e.request.url).origin===location.origin)e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))});
