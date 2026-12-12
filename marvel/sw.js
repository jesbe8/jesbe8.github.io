var C='marvel-page-v1',IC='marvel-img-v1';
self.addEventListener('install',function(e){e.waitUntil(caches.open(C).then(function(c){return c.addAll(['./','./manifest.json','./icon.png']);}).catch(function(){}).then(function(){return self.skipWaiting();}));});
self.addEventListener('activate',function(e){e.waitUntil(self.clients.claim());});
/* Aktualisieren im Hintergrund (Android-Chrome, installierte App; Android bestimmt, wie oft): Liste vom PC holen und
   als __list ablegen, die Seite übernimmt sie beim Öffnen, wenn sie neuer ist. Schlüssel/Speicher legt die Seite als __conf ab. */
var CC='marvel-conf';
function confUrl(n){return new URL(n,self.registration.scope).href;}
function bgRefresh(){
return caches.open(CC).then(function(c){return c.match(confUrl('__conf')).then(function(r){return r?r.json():null;}).then(function(conf){
if(!conf||!conf.token||!conf.gist)return;
return fetch((conf.api||'https://api.github.com')+'/gists/'+conf.gist,{headers:{'Accept':'application/vnd.github+json','Authorization':'token '+conf.token},cache:'no-store'}).then(function(r){return r.ok?r.json():null;}).then(function(g){
var f=g&&g.files&&g.files['marvel-tracker-list.json'];
if(!f||!f.content)return;
var list;try{list=JSON.parse(f.content);}catch(x){return;}
return c.put(confUrl('__list'),new Response(f.content,{headers:{'Content-Type':'application/json'}})).then(function(){return bgNotify(list,c,conf);}).then(function(){return bgWarm(list);});
});
});}).catch(function(){});
}
/* Benachrichtigung „Heute neu“ (nur wenn in der App eingeschaltet und erlaubt): heutige Folgen (list.eps) noch nicht gesehener
   Folgen und heutige Releases (list.rel) offener Titel, je Titel/Tag/Folge nur einmal (gemerkt in __notified). */
function isoToday(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function bgNotify(list,c,conf){
if(!conf.notify||!self.Notification||Notification.permission!=='granted')return;
var today=isoToday(),byT={},msgs={};
(list.items||[]).forEach(function(it){byT[it[0]]=it;});
(list.eps||[]).forEach(function(e){var it=byT[e[0]];if(!it||e[1]!==today||e[2]<=(it[6]||1)+it[2]-1)return;(msgs[e[0]]=msgs[e[0]]||{t:e[0],eps:[],k:''}).eps.push(e[2]);});
(list.rel||[]).forEach(function(r){var it=byT[r[0]];if(!it||r[1]!==today||it[2]>=it[1]||msgs[r[0]])return;msgs[r[0]]={t:r[0],eps:[],rel:1};});
return c.match(confUrl('__notified')).then(function(r){return r?r.json():{};}).catch(function(){return {};}).then(function(done){
Object.keys(done).forEach(function(k){if(k.slice(0,10)<today)delete done[k];});
var shows=[];
Object.keys(msgs).forEach(function(t){var m=msgs[t],key=today+'|'+t+'|'+(m.rel?'r':m.eps.join(','));if(done[key])return;done[key]=1;
shows.push(self.registration.showNotification(m.rel?'🎬 Heute erscheint: '+t:'📺 Heute neu: '+t,{body:m.rel?'Ab heute verfügbar':(m.eps.length>1?'Folgen '+m.eps.join(', '):'Folge '+m.eps[0]),tag:key,icon:'icon.png',badge:'icon.png',data:{t:t}}));});
return Promise.all(shows).then(function(){return c.put(confUrl('__notified'),new Response(JSON.stringify(done),{headers:{'Content-Type':'application/json'}}));});
});
}
/* Tippen auf die Benachrichtigung: App öffnen (vorhandenes Fenster nach vorn), Titel in die Suche */
self.addEventListener('notificationclick',function(e){
e.notification.close();
var u=new URL('./?q='+encodeURIComponent((e.notification.data&&e.notification.data.t)||''),self.registration.scope).href;
e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(function(cl){for(var i=0;i<cl.length;i++){if('focus' in cl[i]){cl[i].postMessage({q:(e.notification.data&&e.notification.data.t)||''});return cl[i].focus();}}return self.clients.openWindow(u);}));
});
/* fehlende Poster der Liste gleich mit ablegen */
function bgWarm(list){
var B='https://image.tmdb.org/t/p/',urls=[],seen={};
(list.items||[]).forEach(function(it){if(it[3])['w92','w185'].forEach(function(w){var u=B+w+it[3];if(!seen[u]){seen[u]=1;urls.push(u);}});});
urls=urls.slice(0,800);
return caches.open(IC).then(function(c){
var i=0;
function next(){if(i>=urls.length)return Promise.resolve();var u=urls[i++];return c.match(u,{ignoreVary:true}).then(function(hit){if(hit)return;return fetch(u,{mode:'cors'}).then(function(r){if(r.ok)return c.put(u,r);}).catch(function(){});}).then(next);}
return Promise.all([next(),next(),next()]);
});
}
self.addEventListener('periodicsync',function(e){if(e.tag==='mt-refresh')e.waitUntil(bgRefresh());});
self.addEventListener('message',function(e){if(e.data==='mt-refresh')e.waitUntil(bgRefresh().then(function(){if(e.source)e.source.postMessage('mt-refreshed');}));});
self.addEventListener('fetch',function(e){
var req=e.request,u=new URL(req.url),scope=new URL(self.registration.scope);
/* Poster/Logos von TMDB: erst Zwischenspeicher (Bilder ändern sich unter derselben Adresse nicht), sonst laden und merken */
if(req.method==='GET'&&u.hostname==='image.tmdb.org'){
e.respondWith(caches.open(IC).then(function(c){return c.match(req,{ignoreVary:true,ignoreSearch:true}).then(function(hit){
return hit||fetch(req).then(function(r){if(r&&(r.ok||r.type==='opaque'))c.put(req,r.clone()).catch(function(){});return r;});
});}));
return;
}
if(req.method!=='GET'||u.origin!==scope.origin||u.pathname.indexOf(scope.pathname)!==0)return;
e.respondWith(new Promise(function(resolve){
var done=false;
var fallback=function(){if(done)return;done=true;caches.match(req,{ignoreSearch:true}).then(function(r){resolve(r||caches.match('./').then(function(x){return x||Response.error();}));});};
var timer=setTimeout(fallback,4000);
fetch(req,{cache:'no-cache'}).then(function(r){
if(r&&r.ok){var cp=r.clone();caches.open(C).then(function(c){c.put(req,cp);});}
if(!done){done=true;clearTimeout(timer);resolve(r);}
}).catch(function(){clearTimeout(timer);fallback();});
}));
});