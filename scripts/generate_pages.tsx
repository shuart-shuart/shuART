import React from 'react';
import {renderToString} from 'react-dom/server';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import archive from '../src/data/archive.json';
import {IndexView} from '../src/components/IndexView';
import {AboutView} from '../src/components/AboutView';
import {EntryDetail} from '../src/components/EntryDetail';
import {TagView} from '../src/components/TagView';
import {Footer} from '../src/components/Footer';
import {pageMetadata,ARTIST,SITE_ORIGIN} from '../src/services/seo';
import {routePath} from '../src/services/routes';
import {fontVariables} from '../src/services/siteFonts';
import type {Entry,Tag,SiteSettings} from '../src/types';
const {entries:all,tags:allTags,settings}=archive as unknown as {entries:Entry[],tags:Tag[],settings:SiteSettings};
const entries=all.filter(e=>e.status==='published');
const tags=allTags.filter(tag=>entries.some(entry=>entry.tagIds?.includes(tag.id)));
const template=readFileSync('dist/index.html','utf8');
const noop=()=>{};
const escape=(value:string)=>value.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const pages:[string,React.ReactNode][]=[['',<IndexView entries={entries} tags={tags} indexContent={settings.index} onSelectEntry={noop} state={{displayMode:'cards',selectedType:'all',searchQuery:'',sort:{key:'year',direction:'descending'}}}/>],['about',<AboutView siteSettings={settings} allEntries={entries} onNavigateView={noop}/>]];
for(const entry of entries)pages.push(['entry/'+entry.slug,<EntryDetail entry={entry} allEntries={entries} tags={tags} onSelectEntry={noop} onFilterBySubject={noop} onNavigateBack={noop} onRandomWander={noop} showWander={!!settings.showWander} isEditorLoggedIn={false} onEditEntry={noop}/>]);
for(const tag of tags)pages.push(['tag/'+tag.id,<TagView tag={tag} tags={tags} linkedNote={entries.find(e=>e.id===tag.linkedNoteId)||null} associatedEntries={entries.filter(e=>e.tagIds?.includes(tag.id))} allEntries={entries} onSelectEntry={noop} onSelectTag={noop} onNavigateBack={noop}/>]);
for(const [route,component] of pages){
 const data=pageMetadata(route,entries,tags,settings);
 let html=template.replace(/<title>[\s\S]*?<\/title>/,'').replace(/<meta\b[^>]*(?:name="(?:description|twitter:[^"]*)"|property="og:[^"]*")[^>]*>/g,'');
 const meta=(key:string,value:string,property=false)=>`<meta ${property?'property':'name'}="${key}" content="${escape(value)}">`;
 const head=`<title>${escape(data.title)}</title><link rel="canonical" href="${escape(data.url)}">`+meta('description',data.description)+meta('robots','index, follow, max-image-preview:large')+Object.entries({'og:title':data.title,'og:description':data.description,'og:url':data.url,'og:type':'website','og:site_name':ARTIST,...(data.image?{'og:image':data.image,'og:image:alt':data.imageAlt}:{})}).map(([k,v])=>meta(k,v,true)).join('')+meta('twitter:card',data.image?'summary_large_image':'summary')+meta('twitter:title',data.title)+meta('twitter:description',data.description)+(data.image?meta('twitter:image',data.image):'')+`<script id="page-schema" type="application/ld+json">${JSON.stringify(data.schema).replace(/</g,'\\u003c')}</script>`;
 const content=renderToString(<div data-public-site="true" style={fontVariables(settings.fonts)} className="font-combo-c"><header className="max-w-7xl mx-auto px-5 sm:px-8 py-5"><a href="/">{ARTIST}</a><nav><a href="/">Index</a> · <a href="/about/">About</a></nav></header><main>{component}</main><Footer siteSettings={settings} onNavigateView={noop}/></div>);
 html=html.replace('</head>',head+'<noscript><style>.index-masonry {grid-auto-rows:auto;row-gap:24px}.index-masonry-item {grid-row-end:auto}</style></noscript></head>').replace('<div id="root"></div>',`<div id="root">${content}</div>`);
 const dir=join('dist',route);mkdirSync(dir,{recursive:true});writeFileSync(join(dir,'index.html'),html);
}
writeFileSync('dist/sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.map(([route])=>`<url><loc>${escape(SITE_ORIGIN+routePath(route))}</loc></url>`).join('')}</urlset>`);
writeFileSync('dist/robots.txt',`User-agent: *\nAllow: /\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`);
console.log(`Generated ${pages.length} published pages and sitemap; drafts excluded.`);

writeFileSync('dist/404.html','<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Page not found — Hong Shu-ying</title></head><body><h1>Page not found</h1><p>This page may have moved.</p><a href="/">Return to the index</a></body></html>');
