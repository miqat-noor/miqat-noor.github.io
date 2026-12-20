const settle = (jobs) => Promise.all(jobs.map((job) => job.catch(() => null)));
const CACHE = 'miqat-noor-v62';
const root = new URL('./', self.location.href);
const index = new URL('index.html', root).href;
const reader = (url) => url.origin === root.origin && [root.pathname, new URL(index).pathname].includes(url.pathname);
const clientsForReader = async () => (await self.clients.matchAll({ type: 'window' })).filter((c) => reader(new URL(c.url)));

async function validated(response) {var _response$headers$get;
  if (response.status !== 200 || response.redirected || !((_response$headers$get = response.headers.get('content-type')) !== null && _response$headers$get !== void 0 && _response$headers$get.includes('text/html'))) throw Error('Unavailable');
  const html = await response.clone().text();
  if (!html.includes(".replace(/\\u06DA$/,'')") || !html.includes('function startSky61(g)') || !html.includes('function progress60()') || !html.includes('lastStar59') || !html.includes('id="stars58"') || !html.includes('function sample57(e)') || !html.includes('function flight56()') || !html.includes('id="modes54"') || !html.includes('id="diag53"') || !html.includes('id="compass52"') || !html.includes('id="source51"') || !html.includes('id="verse-search-v49"') || !html.includes('/* miqat-auto-update */') || !html.includes('id="verse-search-') || !html.trimEnd().endsWith('</body></html>')) throw Error('Incomplete reader');
  return html;
}

self.addEventListener('install', (event) => event.waitUntil((async () => {
  // Keep the existing offline copy across worker upgrades.
  const cache = await caches.open(CACHE);
  if (!(await cache.match(index))) {
    // Reuse the navigation response from the browser HTTP cache, including
    // deep links. Default fetch revalidates stale entries and handles misses.
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const client = windows.find((c) => reader(new URL(c.url)));
    let page;
    try {
      page = await fetch((client === null || client === void 0 ? void 0 : client.url) || root.href, {cache:'reload'});
      await validated(page);
    } catch (_unused) {
      page = await fetch(index, { cache: 'reload' });
      await validated(page);
    }
    await cache.put(index, page);
  }
  await settle(['manifest.json', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'].
  map(async (path) => {
    const url = new URL(path, root);
    if (!(await cache.match(url))) await cache.add(url);
  }));
  await settle(['atlas56.webp','places56.json'].map(async name=>{
    const url=new URL(name,root).href;
    const saved=await caches.match(url,{cacheName:'miqat-noor-v61'});
    if(saved)await cache.put(url,saved);
  }));
  await self.skipWaiting();
})()));

function supportsRefresh(client) {
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    const timer = setTimeout(() => {channel.port1.close();resolve(false);}, 1800);
    channel.port1.onmessage = () => {clearTimeout(timer);channel.port1.close();resolve(true);};
    client.postMessage('miqat:probe', [channel.port2]);
  });
}

self.addEventListener('activate', (event) => event.waitUntil((async () => {
  const old = (await caches.keys()).filter((k) => k.startsWith('miqat-noor-') && k !== CACHE);
  await self.clients.claim();
  if (old.length) {
    // Legacy readers cannot listen for updates. Schedule navigation without
    // awaiting the fetch, which itself must wait for activation to finish.
    await settle((await clientsForReader()).map(async (c) => {
      if (await supportsRefresh(c)) c.postMessage('miqat:refresh');else c.navigate(c.url).catch(() => {});
    }));
    await Promise.all(old.map((k) => caches.delete(k)));
  }
})()));

let pending;
async function syncReader() {
  const cache = await caches.open(CACHE),old = await cache.match(index);
  const headers = new Headers();
  const etag = old === null || old === void 0 ? void 0 : old.headers.get('etag');
  if (etag) headers.set('If-None-Match', etag);
  const page = await fetch(index, { cache: 'no-store', headers });
  if (page.status === 304 || etag && page.headers.get('etag') === etag) return;
  if (old && Date.parse(page.headers.get('last-modified')) < Date.parse(old.headers.get('last-modified'))) return;
  const content = await validated(page);
  if (old && content === (await old.text())) return;
  await cache.put(index, page);
  for (const tab of await clientsForReader()) tab.postMessage('miqat:refresh');
}
self.addEventListener('message', (event) => {
  if (event.data !== 'miqat:check') return;
  if (!pending) pending = syncReader().catch(() => {}).then(() => {pending = null;});
  event.waitUntil(pending);
});
self.addEventListener('fetch', (event) => {
  const req = event.request,url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== root.origin) return;
  if (['places56.json','atlas56.webp'].some(name=>url.href===new URL(name,root).href)) {
    event.respondWith(caches.open(CACHE).then(async c=>{
      const hit=await c.match(req);
      if(hit)return hit;
      const res=await fetch(req);
      if(res.ok&&!res.redirected&&/^(image[/]webp|application[/]json)/i.test(res.headers.get('content-type')||'')){
        try{await c.put(req,res.clone())}catch(_){}
      }
      return res;
    }));
    return;
  }
  const page = req.mode === 'navigate' && reader(url);
  event.respondWith(caches.open(CACHE).then(async (cache) =>
  (await cache.match(page ? index : req)) || fetch(req)));
});
