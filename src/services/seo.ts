import {isPubliclyVisible} from './visibility';
import type {Entry,SiteSettings,Tag} from '../types';
import {formattedTextToPlainText} from './formatting';
import {getEntryBlocks} from './blockUtils';
import {routePath} from './routes';
import {siteMediaUrl,mediaFileName} from './imageVariants';
import {SITE_ORIGIN} from './site';
export {SITE_ORIGIN};
import {DEFAULT_ARTIST,profileOf,siteArtistName} from './aboutProfile';
export const ARTIST=DEFAULT_ARTIST;
export const siteDescription=(artist:string)=>`An evolving index of works, publications and working notes by ${artist}, working across moving images, prints and printed matter.`;
export const SITE_DESCRIPTION=siteDescription(ARTIST);
export function plain(text:string=''):string{return formattedTextToPlainText(text).replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();}
function excerpt(text:string):string {const value=plain(text);if(value.length<=180)return value;return value.slice(0,177).replace(/\s+\S*$/,'')+'…';}
function imageUrl(raw?:string):string|undefined {
 const file=raw?mediaFileName(raw):null;
 const value=file?`/media/${encodeURIComponent(file)}`:siteMediaUrl(raw);
 if(!value||!/^https?:\/\/|^\/(?!\/)/.test(value))return;
 return new URL(value,SITE_ORIGIN).href;
}
export function pageMetadata(route:string,entries:Entry[],tags:Tag[],settings:SiteSettings){
 const ARTIST=siteArtistName(settings),SITE_DESCRIPTION=siteDescription(ARTIST),profile=profileOf(settings.about);
 const published=entries.filter(e=>isPubliclyVisible(e));
 const entry=route.startsWith('entry/')?published.find(e=>e.slug===route.slice(6)||e.id===route.slice(6)):undefined;
 const tag=route.startsWith('tag/')?tags.find(t=>t.id===route.slice(4)):undefined;
 const title=entry?[entry.titleZh&&!entry.title.startsWith(entry.titleZh)?entry.titleZh:'',plain(entry.title)].filter(Boolean).join(' ')+` — ${ARTIST}`:route==='about'?`About — ${ARTIST}`:tag?`${plain(tag.label)} — ${ARTIST}`:`${ARTIST} — Artist & evolving index`;
 const description=entry?excerpt(entry.shortDescription)||`${plain(entry.title)}${entry.date?' ('+entry.date+')':''}, a ${entry.type} by ${ARTIST}.`:route==='about'?excerpt(settings.about?.shortBiography||settings.about?.biography||'')||SITE_DESCRIPTION:tag?`Explore ${plain(tag.label)} through works, publications and notes by ${ARTIST}.`:SITE_DESCRIPTION;
 const image=entry?getEntryBlocks(entry).flatMap(b=>b.type==='image_gallery'?b.images:[]).find(i=>imageUrl(i.url)):settings.about?.introImage;
 const url=SITE_ORIGIN+routePath(entry?'entry/'+entry.slug:route==='about'?'about':tag?'tag/'+tag.id:'');
 const noindex=!!route&&route!=='index'&&route!=='about'&&!entry&&!tag;
 const person={'@type':'Person','@id':SITE_ORIGIN+'/#artist',name:profile.name||'Hong Shu-ying',alternateName:profile.name?profile.nameZh||undefined:'方舒颖',...(profile.born?{birthDate:profile.born}:{}),url:SITE_ORIGIN+'/about/'};
 const schema={'@context':'https://schema.org','@graph':[person,entry?{'@type':'CreativeWork','@id':url,name:plain(entry.title),url,description,creator:{'@id':SITE_ORIGIN+'/#artist'},...(imageUrl(image?.url)?{image:imageUrl(image?.url)}:{})}:{'@type':route==='about'?'AboutPage':'CollectionPage','@id':url,url,name:title,description,about:{'@id':SITE_ORIGIN+'/#artist'}}]};
 return {siteName:ARTIST,title,description,url,image:imageUrl(image?.url),imageAlt:plain(image?.alt||image?.caption||entry?.title||ARTIST),noindex,schema};
}
export function updatePageMetadata(data:ReturnType<typeof pageMetadata>){
 document.title=data.title;
 const meta=(key:string,value:string,property=false)=>{const attr=property?'property':'name';let el=document.head.querySelector(`meta[${attr}="${key}"]`);if(!el){el=document.createElement('meta');el.setAttribute(attr,key);document.head.append(el);}el.setAttribute('content',value);};
 meta('description',data.description);meta('robots',data.noindex?'noindex, nofollow':'index, follow, max-image-preview:large');
 for(const [key,value] of Object.entries({'og:title':data.title,'og:description':data.description,'og:url':data.url,'og:type':'website','og:site_name':data.siteName,'og:image':data.image||'','og:image:alt':data.imageAlt}))meta(key,value,true);
 meta('twitter:card',data.image?'summary_large_image':'summary');meta('twitter:title',data.title);meta('twitter:description',data.description);meta('twitter:image',data.image||'');meta('twitter:image:alt',data.imageAlt);
 let canonical=document.head.querySelector('link[rel="canonical"]');if(!canonical){canonical=document.createElement('link');canonical.setAttribute('rel','canonical');document.head.append(canonical);}canonical.setAttribute('href',data.url);
 let schema=document.getElementById('page-schema');if(!schema){schema=document.createElement('script');schema.id='page-schema';schema.setAttribute('type','application/ld+json');document.head.append(schema);}schema.textContent=JSON.stringify(data.schema);
}
