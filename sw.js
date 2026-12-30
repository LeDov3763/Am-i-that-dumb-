/* Am I That Dumb? : permet de jouer sans connexion.
   - La page : on demande toujours la dernière version au réseau (pour recevoir les mises à jour),
     et sans réseau (ou s'il ne répond pas en 4 s) on ouvre la copie gardée sur le téléphone.
   - Le reste (icônes, manifeste) : copie gardée dès l'installation, rafraîchie en arrière-plan.
     Les polices sont intégrées à la page : rien à télécharger. */
const CACHE="jesaurai-v2";
const PRE=["./","manifest.webmanifest","icon.svg","icon-192.png","icon-512.png","icon-maskable.png","sc-rev.png","sc-qdj.png","sc-chrono.png","sc-duel.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE).then(c=>Promise.all(PRE.map(u=>c.add(u).catch(()=>{})))).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE&&k!=="jesaurai-state").map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
const timeout=(p,ms)=>Promise.race([p,new Promise((_,rej)=>setTimeout(()=>rej(new Error("lent")),ms))]);
self.addEventListener("fetch",e=>{
  const r=e.request;if(r.method!=="GET")return;
  const u=new URL(r.url);
  if(r.mode==="navigate"||(u.origin===location.origin&&/\/(index\.html)?$/.test(u.pathname))){
    e.respondWith((async()=>{
      const c=await caches.open(CACHE),net=fetch(r,{cache:"no-cache"});
      net.then(res=>{if(res&&res.ok)c.put("./",res.clone())}).catch(()=>{});
      try{const res=await timeout(net,4000);if(res&&res.ok)return res;throw new Error("http")}
      catch(err){const hit=await c.match("./");if(hit)return hit;return net}
    })());return;
  }
  if(u.origin===location.origin||u.hostname==="fonts.googleapis.com"||u.hostname==="fonts.gstatic.com"){
    e.respondWith((async()=>{
      const c=await caches.open(CACHE),hit=await c.match(r);
      const net=fetch(r).then(res=>{if(res&&(res.ok||res.type==="opaque"))c.put(r,res.clone());return res}).catch(()=>hit);
      return hit||net;
    })());
  }
});

/* Rappels : sur les appareils qui le permettent (appli installée sur Android), le navigateur réveille
   ce fichier de temps en temps ; si l'appli n'a pas été ouverte aujourd'hui, on envoie un rappel. */
const dayKey=t=>{const d=new Date(t);return d.getFullYear()+"-"+(d.getMonth()+1)+"-"+d.getDate()};
async function remind(){
  if(self.Notification&&Notification.permission!=="granted")return;
  let st={last:0,s:0};try{const r=await (await caches.open("jesaurai-state")).match("./__state");if(r)st=await r.json()}catch{}
  const now=Date.now(),h=new Date(now).getHours();
  if(dayKey(st.last)===dayKey(now)||h<10||h>21)return;
  const shown=await self.registration.getNotifications({tag:"jesaurai-rappel"});if(shown.length)return;
  const yest=dayKey(now-864e5)===dayKey(st.last);
  await self.registration.showNotification("Am I That Dumb?",{tag:"jesaurai-rappel",icon:"icon-192.png",badge:"icon-192.png",
    body:yest&&st.s>1?`Ta série de ${st.s} jours t'attend : viens récupérer tes savoirs points du jour !`:"Ta récompense du jour t'attend : quelques questions et des savoirs points à gagner !"});
}
self.addEventListener("periodicsync",e=>{if(e.tag==="rappel")e.waitUntil(remind())});
self.addEventListener("push",e=>{let d={};try{d=e.data.json()}catch{d={body:e.data&&e.data.text()}}
  e.waitUntil(self.registration.showNotification(d.title||"Am I That Dumb?",{body:d.body||"Ta récompense du jour t'attend !",icon:"icon-192.png",badge:"icon-192.png",tag:"jesaurai-rappel"}))});
self.addEventListener("notificationclick",e=>{e.notification.close();e.waitUntil((async()=>{
  const cs=await clients.matchAll({type:"window",includeUncontrolled:true});for(const c of cs){if("focus"in c)return c.focus()}
  return clients.openWindow("./")})())});
