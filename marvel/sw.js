var C='marvel-page-v1',IC='marvel-img-v1';
self.addEventListener('install',function(e){e.waitUntil(caches.open(C).then(function(c){return c.addAll(['./','./manifest.json','./icon.png']);}).catch(function(){}).then(function(){return self.skipWaiting();}));});
self.addEventListener('activate',function(e){e.waitUntil(self.clients.claim());});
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
fetch(req).then(function(r){
if(r&&r.ok){var cp=r.clone();caches.open(C).then(function(c){c.put(req,cp);});}
if(!done){done=true;clearTimeout(timer);resolve(r);}
}).catch(function(){clearTimeout(timer);fallback();});
}));
});