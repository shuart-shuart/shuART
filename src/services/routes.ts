/** Public pages have real URLs; old bookmarks and the private editor still work. */
export function routePath(route: string): string {
 const value=route.replace(/^#\/?/,'').replace(/^\/+|\/+$/g,'');
 if(!value||value==='index'||value==='works')return '/';
 if(value==='editor'||value==='wander'||value==='ss')return `/#${value}`;
 return '/'+value.split('/').map(part=>{try{return encodeURIComponent(decodeURIComponent(part));}catch{return encodeURIComponent(part);}}).join('/')+'/';
}
export function currentRoute():string {
 const hash=window.location.hash.replace(/^#\/?/,'');
 if(hash)return hash;
 try{return decodeURIComponent(window.location.pathname.replace(/^\/+|\/+$/g,''));}catch{return '';}
}
export function navigateRoute(route:string):void {
 const path=routePath(route);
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
 const remember=()=>window.history.replaceState({...window.history.state,archiveScroll:[window.scrollX,window.scrollY]},'',window.location.href);
 window.addEventListener('scroll',remember,{passive:true});
 return ()=>{window.removeEventListener('scroll',remember);window.history.scrollRestoration=previous;};
}

export function restoreRouteScroll():void {
 const position=window.history.state?.archiveScroll;
 if(Array.isArray(position)&&position.length===2&&position.every(Number.isFinite))window.scrollTo({left:position[0],top:position[1],behavior:'instant'});
}
