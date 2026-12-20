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
/** Wide (1200 × 630) image for link previews of the Index, About and subject pages. */
export const HOME_SHARE_IMAGE='/og-home.jpg';
/** Other pages about the artist, so search engines connect them to this site. */
export const EXTERNAL_PROFILES=['https://artandmarket.net/profiles/2025/1/28/hong-shu-ying','https://it.adm.ntu.edu.sg/2021/portfolio/hong-shu-ying-mmiy/'];
/** "Hong Shu-ying" → also "Hong Shuying" and "Shu-ying Hong", the spellings people search for. */
export function nameVariants(name:string,nameZh?:string):string[]{
 const parts=name.trim().split(/\s+/);
 const variants=[nameZh||'',name.replace(/-/g,''),parts.length===2?`${parts[1]} ${parts[0]}`:'',parts.length===2?`${parts[1].replace(/-/g,'')} ${parts[0]}`:''];
 return [...new Set(variants.filter(v=>v&&v!==name))];
}
export function pageMetadata(route:string,entries:Entry[],tags:Tag[],settings:SiteSettings){
 const ARTIST=siteArtistName(settings),SITE_DESCRIPTION=siteDescription(ARTIST),profile=profileOf(settings.about);
 const published=entries.filter(e=>isPubliclyVisible(e));
 const entry=route.startsWith('entry/')?published.find(e=>e.slug===route.slice(6)||e.id===route.slice(6)):undefined;
 const tag=route.startsWith('tag/')?tags.find(t=>t.id===route.slice(4)):undefined;
 const title=entry?[entry.titleZh&&!entry.title.startsWith(entry.titleZh)?entry.titleZh:'',plain(entry.title)].filter(Boolean).join(' ')+` — ${ARTIST}`:route==='about'?`About — ${ARTIST}`:route==='catalogue'?`Catalogue of works — ${ARTIST}`:tag?`${plain(tag.label)} — ${ARTIST}`:`${ARTIST} — Artist & evolving index`;
 const description=entry?excerpt(entry.shortDescription)||`${plain(entry.title)}${entry.date?' ('+entry.date+')':''}, a ${entry.type} by ${ARTIST}.`:route==='about'?excerpt(settings.about?.shortBiography||settings.about?.biography||'')||SITE_DESCRIPTION:route==='catalogue'?`Artworks and publications by ${ARTIST}, with year, medium, dimensions and edition.`:tag?`Explore ${plain(tag.label)} through works, publications and notes by ${ARTIST}.`:SITE_DESCRIPTION;
 const image=entry?getEntryBlocks(entry).flatMap(b=>b.type==='image_gallery'?b.images:[]).find(i=>imageUrl(i.url)):settings.about?.introImage;
 const url=SITE_ORIGIN+routePath(entry?'entry/'+entry.slug:route==='about'||route==='catalogue'?route:tag?'tag/'+tag.id:'');
 const noindex=!!route&&route!=='index'&&route!=='about'&&route!=='catalogue'&&!entry&&!tag;
 const personName=profile.name||'Hong Shu-ying',personZh=profile.name?profile.nameZh:'方舒颖';
 const sameAs=[...new Set([...(settings.footer?.links||[]).map(l=>l.url).filter(u=>/^https:\/\//.test(u||'')),...EXTERNAL_PROFILES])];
 const bio=plain(settings.about?.biography||settings.about?.shortBiography||'');
 const person={'@type':'Person','@id':SITE_ORIGIN+'/#artist',name:personName,alternateName:nameVariants(personName,personZh),jobTitle:'Artist',...(profile.born?{birthDate:profile.born}:{}),...(/Singapore/.test(bio)?{homeLocation:{'@type':'Place',name:'Singapore'}}:{}),url:SITE_ORIGIN+'/about/',...(sameAs.length?{sameAs}:{})};
 const workType=entry?(entry.type==='work'?'VisualArtwork':entry.type==='publication'?'Book':entry.type==='note'?'Article':'CreativeWork'):'';
 const year=entry?.date?.match(/\d{4}/)?.[0];
 const keywords=entry?tags.filter(t=>entry.tagIds?.includes(t.id)).map(t=>plain(t.label)):[];
 const pageImage=entry?imageUrl(image?.url):SITE_ORIGIN+HOME_SHARE_IMAGE;
 const schema={'@context':'https://schema.org','@graph':[person,entry?{'@type':workType,'@id':url,name:plain(entry.title),...(entry.titleZh?{alternateName:entry.titleZh}:{}),url,description,creator:{'@id':SITE_ORIGIN+'/#artist'},...(workType==='Article'?{author:{'@id':SITE_ORIGIN+'/#artist'}}:{}),...(year?{dateCreated:year}:{}),...(workType==='VisualArtwork'&&entry.medium?{artMedium:plain(entry.medium)}:{}),...(keywords.length?{keywords:keywords.join(', ')}:{}),inLanguage:'en',...(imageUrl(image?.url)?{image:imageUrl(image?.url)}:{})}:{'@type':route==='about'?'AboutPage':'CollectionPage','@id':url,url,name:title,description,about:{'@id':SITE_ORIGIN+'/#artist'}}]};
 return {siteName:ARTIST,title,description,url,image:pageImage,imageAlt:plain((entry?image?.alt||image?.caption:'')||entry?.title||ARTIST),ogType:entry?'article':'website',noindex,schema};
}
export function updatePageMetadata(data:ReturnType<typeof pageMetadata>){
 document.title=data.title;
 const meta=(key:string,value:string,property=false)=>{const attr=property?'property':'name';let el=document.head.querySelector(`meta[${attr}="${key}"]`);if(!el){el=document.createElement('meta');el.setAttribute(attr,key);document.head.append(el);}el.setAttribute('content',value);};
 meta('description',data.description);meta('robots',data.noindex?'noindex, nofollow':'index, follow, max-image-preview:large');
 for(const [key,value] of Object.entries({'og:title':data.title,'og:description':data.description,'og:url':data.url,'og:type':data.ogType,'og:site_name':data.siteName,'og:image':data.image||'','og:image:alt':data.imageAlt}))meta(key,value,true);
 meta('twitter:card',data.image?'summary_large_image':'summary');meta('twitter:title',data.title);meta('twitter:description',data.description);meta('twitter:image',data.image||'');meta('twitter:image:alt',data.imageAlt);
 let canonical=document.head.querySelector('link[rel="canonical"]');if(!canonical){canonical=document.createElement('link');canonical.setAttribute('rel','canonical');document.head.append(canonical);}canonical.setAttribute('href',data.url);
 let schema=document.getElementById('page-schema');if(!schema){schema=document.createElement('script');schema.id='page-schema';schema.setAttribute('type','application/ld+json');document.head.append(schema);}schema.textContent=JSON.stringify(data.schema);
}
