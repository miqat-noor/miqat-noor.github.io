const VERSION='v15', CACHE='miqat-noor-'+VERSION;
const root=new URL('./',self.location.href);
const index=new URL('index.html',root).href;

self.addEventListener('install',event=>event.waitUntil((async()=>{
  // Pin a complete, self-contained reader even if a CDN still has the old page.
  const page=await fetch(index+'?release='+VERSION,{cache:'no-store'});
  if(!page.ok || !(await page.clone().text()).includes('id="verse-search-'+VERSION+'"'))
    throw Error('Reader update is not ready');
  const cache=await caches.open(CACHE);
  await cache.put(index,page);
  await Promise.allSettled(['manifest.json','icon-192.png','icon-512.png','apple-touch-icon.png']
    .map(path=>cache.add(new URL(path,root))));
  await self.skipWaiting();
})()));

self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const keys=await caches.keys();
  await self.clients.claim();
  // Refresh only an explicitly requested search, never interrupt a reading session.
  const tabs=await self.clients.matchAll({type:'window'});
  Promise.allSettled(tabs.filter(tab=>new URL(tab.url).searchParams.has('search'))
    .map(tab=>tab.navigate(tab.url)));
  await Promise.all(keys.filter(k=>k.startsWith('miqat-noor-')&&k!==CACHE).map(k=>caches.delete(k)));
})()));

self.addEventListener('fetch',event=>{
  const req=event.request, url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==root.origin) return;
  const reader=req.mode==='navigate' && [root.pathname,new URL(index).pathname].includes(url.pathname);
  event.respondWith(caches.open(CACHE).then(async cache=>
    (await cache.match(reader?index:req)) || fetch(req)));
});
