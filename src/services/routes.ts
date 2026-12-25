/** Public pages have real URLs; old bookmarks and the private editor still work. */
export function routePath(route: string): string {
 const value=route.replace(/^#\/?/,'').replace(/^\/+|\/+$/g,'');
 if(!value||value==='index'||value==='works')return '/';
 if(value==='editor'||value==='wander'||value==='ss')return `/#${value}`;
 return '/'+value.split('/').map(part=>{try{return encodeURIComponent(decodeURIComponent(part));}catch{return encodeURIComponent(part);}}).join('/')+'/';
}
export function currentRoute():string {
 const hash=window.location.hash.replace(/^#\/?/,'');
 if(hash==='colophon'&&window.location.pathname.replace(/^\/+|\/+$/g,'')==='about')return 'about';
 if(hash)return hash;
 try{return decodeURIComponent(window.location.pathname.replace(/^\/+|\/+$/g,''));}catch{return '';}
}
let timer:ReturnType<typeof setTimeout>|undefined;
export function navigateRoute(route:string):void {
 const path=routePath(route);
 if(timer){clearTimeout(timer);timer=undefined;}
 if(window.location.pathname+window.location.hash!==path){
  window.history.replaceState({...window.history.state,archiveScroll:[window.scrollX||0,window.scrollY||0]},'',window.location.href);
  window.history.pushState({archiveScroll:[0,0]},'',path);
  window.dispatchEvent(new PopStateEvent('popstate'));
 }
}

/** Save each history entry separately, including navigation between two works. */
export function installRouteScrollMemory():()=>void {
 const previous=window.history.scrollRestoration;
 window.history.scrollRestoration='manual';
 // Safari throws after ~100 replaceState calls in 30 seconds, so record the
 // position once scrolling settles rather than on every scroll event.
 const save=()=>{timer=undefined;try{window.history.replaceState({...window.history.state,archiveScroll:[window.scrollX,window.scrollY]},'',window.location.href);}catch{/* rate-limited; keep the last saved position */}};
 const remember=()=>{if(timer)clearTimeout(timer);timer=setTimeout(save,200);};
 window.addEventListener('scroll',remember,{passive:true});
 window.addEventListener('pagehide',save);
 return ()=>{if(timer)clearTimeout(timer);window.removeEventListener('scroll',remember);window.removeEventListener('pagehide',save);window.history.scrollRestoration=previous;};
}

export function restoreRouteScroll():void {
 const position=window.history.state?.archiveScroll;
 if(Array.isArray(position)&&position.length===2&&position.every(Number.isFinite))window.scrollTo({left:position[0],top:position[1],behavior:'instant'});
}

