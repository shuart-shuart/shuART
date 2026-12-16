import test from 'node:test';
import assert from 'node:assert/strict';
import {pageMetadata,SITE_ORIGIN} from '../src/services/seo';
import {routePath} from '../src/services/routes';
import type {Entry,SiteSettings,Tag} from '../src/types';
const settings={about:{shortBiography:'A short artist biography.',introImage:{url:'/media/about.jpg'}}} as SiteSettings;
const entry={id:'work',slug:'a-work',title:'A work',titleZh:'作品',shortDescription:'A study of [title]copies[/title].',status:'published',type:'work',blocks:[{id:'photos',type:'image_gallery',images:[{id:'photo',url:'/media/work.jpg',alt:'A printed score'}]}]} as Entry;
test('published work metadata uses its clean URL, description and own image',()=>{
 const data=pageMetadata('entry/a-work',[entry],[],settings);
 assert.equal(data.url,SITE_ORIGIN+'/entry/a-work/');assert.match(data.title,/作品 A work/);
 assert.equal(data.description,'A study of copies.');assert.equal(data.image,SITE_ORIGIN+'/media/work.jpg');assert.equal(data.noindex,false);
 assert.equal(data.schema['@graph'][1]['@type'],'VisualArtwork');assert.equal((data.schema['@graph'][1] as any).alternateName,'作品');assert.equal(data.ogType,'article');
});
test('drafts and editor cannot expose their text or images in page metadata',()=>{
 for(const route of ['entry/a-work','editor']){
 const data=pageMetadata(route,[{...entry,status:'draft'}],[],settings);
 assert.equal(data.noindex,true);assert.ok(!JSON.stringify(data).includes('work.jpg'));assert.ok(!data.title.includes('作品'));}
});
test('about and subject pages have distinct canonical URLs',()=>{
 assert.equal(pageMetadata('about',[],[],settings).description,'A short artist biography.');
 assert.equal(pageMetadata('tag/scores',[],[{id:'scores',label:'scores and notation'} as Tag],settings).url,SITE_ORIGIN+'/tag/scores/');
});
test('new routes preserve old hash bookmarks, editor address and encoded titles',()=>{
 assert.equal(routePath('#entry/a-work'),'/entry/a-work/');assert.equal(routePath('#about'),'/about/');assert.equal(routePath('#editor'),'/#editor');assert.equal(routePath('#index'),'/');assert.equal(routePath('#entry/作品'),'/entry/%E4%BD%9C%E5%93%81/');assert.equal(routePath('#entry/100%'),'/entry/100%25/');
});

test('clean routes, legacy bookmarks and navigation dispatch stay compatible',async()=>{
 const {currentRoute,navigateRoute}=await import('../src/services/routes');
 const oldWindow=Object.getOwnPropertyDescriptor(globalThis,'window');
 const oldEvent=Object.getOwnPropertyDescriptor(globalThis,'PopStateEvent');
 let pushed='',event='';
 const location={pathname:'/about/',hash:''};
 Object.defineProperty(globalThis,'window',{configurable:true,value:{location,history:{replaceState(){},pushState(_state:unknown,_title:string,url:string){pushed=url;}},dispatchEvent(e:Event){event=e.type;}}});
 Object.defineProperty(globalThis,'PopStateEvent',{configurable:true,value:class extends Event{}});
 try{
  assert.equal(currentRoute(),'about');location.hash='#entry/old-bookmark';assert.equal(currentRoute(),'entry/old-bookmark');
  navigateRoute('#entry/a-work');assert.equal(pushed,'/entry/a-work/');assert.equal(event,'popstate');
  navigateRoute('#editor');assert.equal(pushed,'/#editor');
 }finally{
  if(oldWindow)Object.defineProperty(globalThis,'window',oldWindow);else Reflect.deleteProperty(globalThis,'window');
  if(oldEvent)Object.defineProperty(globalThis,'PopStateEvent',oldEvent);else Reflect.deleteProperty(globalThis,'PopStateEvent');
 }
});

test('artist schema lists name spellings, profiles and a wide home preview image',()=>{
 const home=pageMetadata('',[],[],{about:{name:'Hong Shu-ying',nameZh:'方舒颖',biography:'Based in Singapore.'},footer:{links:[{id:'ig',label:'@ig',url:'https://www.instagram.com/example'},{id:'mail',label:'mail',url:'mailto:a@b.c'}]}} as unknown as SiteSettings);
 const person=home.schema['@graph'][0] as any;
 assert.deepEqual(person.alternateName,['方舒颖','Hong Shuying','Shu-ying Hong','Shuying Hong']);
 assert.equal(person.jobTitle,'Artist');assert.equal(person.homeLocation.name,'Singapore');
 assert.ok(person.sameAs.includes('https://www.instagram.com/example'));assert.ok(!person.sameAs.some((u:string)=>u.startsWith('mailto:')));
 assert.equal(home.image,SITE_ORIGIN+'/og-home.jpg');assert.equal(home.ogType,'website');
});
