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
  window.history.pushState(null,'',path);
  window.dispatchEvent(new PopStateEvent('popstate'));
 }
}
