// Only cache the application files. The wardrobe database stays in IndexedDB.
const base=self.registration.scope, prefix='yijian:'+base+':', VERSION=prefix+'pages-3'
const files=['/','/style.css?v=closet3','/app.js?v=closet3','/extension.js?v=closet3','/vision.js?v=2','/viewer.js','/three.min.js','/avatar.js?v=closet3','/cat.svg','/app.webmanifest',
 '/apple-touch-icon.png','/cat192.png','/cat512.png','/qr.js','/qr-license.txt','/LICENSE.txt','/dress.png',
 ...['pure_white','haze_blue','sage_green','sakura_pink'].map(c=>'/'+c+'_interior.jpg'),
 ...['1_top','2_outer','3_bottom','4_outer','5_shoes','6_bag'].flatMap(f=>['/cutout/demo_'+f+'.png','/models/demo_'+f+'.glb'])].map(f=>new URL(f.slice(1),base).href)
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(VERSION)
 await cache.addAll(files.map(url=>new Request(url,{cache:'reload'})))
 await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith(prefix+'pages-')&&k!==VERSION)await caches.delete(k)
 await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url)
 if(r.method!=='GET'||u.origin!==location.origin)return
 const key=r.mode==='navigate'&&[base,new URL('index.html',base).href].includes(u.origin+u.pathname)?base:u.href
 // Cache only the requested public model files after first use.
 if(['pose/tf.min.js','pose/model.json','pose/group1-shard1of2.bin','pose/group1-shard2of2.bin','matte/ort.wasm.min.js','matte/ort-wasm.wasm','matte/u2netp.onnx'].some(f=>key===base+f)){
  e.respondWith((async()=>{
   const c=await caches.open(prefix+'models-v1'),old=await c.match(key)
   if(old)return old
   const res=await fetch(r)
   if(res.ok)try{await c.put(key,res.clone())}catch{}
   return res
  })())
  return
 }
 if(!files.includes(key))return
 e.respondWith((async()=>{
  const c=await caches.open(VERSION)
  if(key===base){
   try{
    let res=await fetch(r,typeof AbortSignal.timeout==='function'?{signal:AbortSignal.timeout(4500)}:{})
    if(res.ok&&!res.redirected)return res
   }catch{}
  }
  return (await c.match(key))||fetch(r)
 })())
})
