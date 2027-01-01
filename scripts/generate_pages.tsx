import {isPubliclyVisible,isListed} from '../src/services/visibility';
import {DEFAULT_GLOSSARY} from '../src/data/glossary';
import {canonicalDestination,validateGlossary,type GlossaryMatch} from '../src/services/glossary';
import React from 'react';
import {renderToString} from 'react-dom/server';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import archive from '../src/data/archive.json';
import {IndexView} from '../src/components/IndexView';
import {AboutView} from '../src/components/AboutView';
import {EntryDetail} from '../src/components/EntryDetail';
import {TagView} from '../src/components/TagView';
import {Header} from '../src/components/Header';
import {Footer} from '../src/components/Footer';
import {pageMetadata,SITE_ORIGIN} from '../src/services/seo';
import {siteArtistName} from '../src/services/aboutProfile';
import {routePath} from '../src/services/routes';
import {fontVariables} from '../src/services/siteFonts';
import type {Entry,Tag,SiteSettings} from '../src/types';
const {entries:all,tags:allTags,settings}=archive as unknown as {entries:Entry[],tags:Tag[],settings:SiteSettings};
// Scheduled entries get their pages on the first build after their publish time.
const entries=all.filter(e=>isPubliclyVisible(e));
const listed=entries.filter(isListed);
const tags=allTags.filter(tag=>listed.some(entry=>entry.tagIds?.includes(tag.id)));
const template=readFileSync('dist/index.html','utf8');
const noop=()=>{};
const escape=(value:string)=>value.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const pages:[string,React.ReactNode][]=[['',<IndexView entries={listed} tags={tags} indexContent={settings.index} onSelectEntry={noop} state={{displayMode:'directory',selectedTypes:[],searchQuery:'',sort:{key:'year',direction:'descending'}}}/>],['about',<AboutView tags={tags} siteSettings={settings} allEntries={entries} onNavigateView={noop}/>]];
for(const entry of entries)pages.push(['entry/'+entry.slug,<EntryDetail glossary={settings.glossary} entry={entry} allEntries={entries} tags={tags} onSelectEntry={noop} onFilterBySubject={noop} onNavigateBack={noop} onRandomWander={noop} showWander={!!settings.showWander} isEditorLoggedIn={false} onEditEntry={noop}/>]);
for(const tag of tags)pages.push(['tag/'+tag.id,<TagView tag={tag} tags={tags} linkedNote={entries.find(e=>e.id===tag.linkedNoteId)||null} associatedEntries={listed.filter(e=>e.tagIds?.includes(tag.id))} allEntries={entries} onSelectEntry={noop} onSelectTag={noop} onNavigateBack={noop}/>]);
const report:{page:string;view:string;matches:GlossaryMatch[]}[]=[];
for(const [route,originalComponent] of pages){
 const matches:GlossaryMatch[]=[];
 const component=(route==='about'||route.startsWith('entry/'))?React.cloneElement(originalComponent as React.ReactElement<any>,{onGlossaryMatch:(match:GlossaryMatch)=>matches.push(match)}):originalComponent;
 const data=pageMetadata(route,entries,tags,settings);
 let html=template.replace(/<title>[\s\S]*?<\/title>/,'').replace(/<meta\b[^>]*(?:name="(?:description|twitter:[^"]*)"|property="og:[^"]*")[^>]*>/g,'');
 const meta=(key:string,value:string,property=false)=>`<meta ${property?'property':'name'}="${key}" content="${escape(value)}">`;
 const head=`<title>${escape(data.title)}</title><link rel="canonical" href="${escape(data.url)}">`+meta('description',data.description)+meta('robots',data.noindex?'noindex, nofollow':'index, follow, max-image-preview:large')+Object.entries({'og:title':data.title,'og:description':data.description,'og:url':data.url,'og:type':data.ogType,'og:site_name':data.siteName,...(data.image?{'og:image':data.image,'og:image:alt':data.imageAlt}:{})}).map(([k,v])=>meta(k,v,true)).join('')+meta('twitter:card',data.image?'summary_large_image':'summary')+meta('twitter:title',data.title)+meta('twitter:description',data.description)+(data.image?meta('twitter:image',data.image)+meta('twitter:image:alt',data.imageAlt):'')+`<script id="page-schema" type="application/ld+json">${JSON.stringify(data.schema).replace(/</g,'\\u003c')}</script>`;
 const content=renderToString(<div data-public-site="true" style={fontVariables(settings.fonts)} className="font-combo-c"><Header currentView={route==='about'?'about':route===''?'index':'entry'} onNavigateView={noop} onRandomWander={noop} showWander={!!settings.showWander} navOrder={settings.navOrder} about={settings.about}/><main>{component}</main><Footer siteSettings={settings} onNavigateView={noop}/></div>);
 html=html.replace('</head>',head+'<noscript><style>.index-masonry {grid-auto-rows:auto;row-gap:24px}.index-masonry-item {grid-row-end:auto}</style></noscript></head>').replace('<div id="root"></div>',`<div id="root">${content}</div>`);
 if(route==='about'||route.startsWith('entry/'))report.push({page:route,view:route==='about'?'About — short biography':'Entry',matches});
 const dir=join('dist',route);mkdirSync(dir,{recursive:true});writeFileSync(join(dir,'index.html'),html);
}
// lastmod: an entry's own last update; the Index, About and subject pages take their newest entry's.
const day=(value?:string)=>value&&/^\d{4}-\d{2}-\d{2}/.test(value)?value.slice(0,10):'';
const newest=(list:Entry[])=>list.map(e=>day(e.updatedAt)).filter(Boolean).sort().pop()||'';
const lastmod=(route:string)=>route.startsWith('entry/')?day(entries.find(e=>'entry/'+e.slug===route)?.updatedAt):route.startsWith('tag/')?newest(listed.filter(e=>e.tagIds?.includes(route.slice(4)))):newest(listed);
// Unlisted entries keep their page but are not announced to search engines.
const unlistedRoutes=new Set(entries.filter(e=>!isListed(e)).map(e=>'entry/'+e.slug));
writeFileSync('dist/sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.filter(([route])=>!unlistedRoutes.has(route)).map(([route])=>{const mod=lastmod(route);return `<url><loc>${escape(SITE_ORIGIN+routePath(route))}</loc>${mod?`<lastmod>${mod}</lastmod>`:''}</url>`;}).join('')}</urlset>`);
writeFileSync('dist/robots.txt',`User-agent: *\nAllow: /\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`);
console.log(`Generated ${pages.length} published pages and sitemap; drafts excluded.`);

// Styled like the site (self-hosted fonts, quiet header) and usable offline from any path depth.
writeFileSync('dist/404.html',`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Page not found — ${escape(siteArtistName(settings))}</title><link rel="icon" href="/favicon.png"><link rel="stylesheet" href="/fonts/fonts.css"><style>
body{margin:0;background:#fcfcfa;color:rgb(0 0 0/.9);font:16px/1.6 'Chakra Petch',system-ui,sans-serif}
.wrap{max-width:1216px;margin:0 auto;padding:0 32px}
header{display:flex;justify-content:space-between;align-items:center;padding:28px 0 18px;border-bottom:1px solid rgb(0 0 0/.12)}
.logo{font:400 24px/1.2 'Source Serif 4',Georgia,serif;color:inherit;text-decoration:none}
nav a{margin-left:28px;color:rgb(0 0 0/.65);text-decoration:none}nav a:hover{color:#000}
main{max-width:640px;margin:96px auto;padding:0 32px}
h1{font:400 32px/1.25 'Source Serif 4',Georgia,serif;margin:0 0 16px}
p{color:rgb(0 0 0/.65);margin:0 0 24px}
main a{color:#000;text-underline-offset:4px;text-decoration-style:dotted}
a:focus-visible{outline:2px solid #444;outline-offset:3px}
@media(max-width:600px){.wrap,main{padding:0 20px}.logo{font-size:20px}nav a{margin-left:16px}main{margin:56px auto}}
</style></head><body><div class="wrap"><header><a class="logo" href="/">Hong Shu-ying <span lang="zh-Hans">方舒颖</span></a><nav><a href="/">Index</a><a href="/about/">About</a></nav></header></div>
<main><h1>Page not found</h1><p>This page may have moved, or the entry may no longer be published.</p><p><a href="/">Return to the index →</a></p></main></body></html>`);

const expandedMatches:GlossaryMatch[]=[];
renderToString(<AboutView tags={tags} siteSettings={settings} allEntries={entries} onNavigateView={noop} initialBioExpanded onGlossaryMatch={match=>expandedMatches.push(match)}/>);
report.splice(1,0,{page:'about',view:'About — expanded biography',matches:expandedMatches});
const records=settings.glossary??DEFAULT_GLOSSARY;
const warnings=validateGlossary(records,entries,tags).warnings;
writeFileSync('dist/glossary-report.html',`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Inline-link review — Hong Shu-ying</title><style>body{font:16px/1.6 system-ui;color:#242424;max-width:960px;margin:40px auto;padding:0 20px}a{color:inherit;text-decoration:underline dotted;text-underline-offset:4px}a:focus-visible{outline:2px solid #444;outline-offset:4px}td,th{text-align:left;padding:8px 16px 8px 0;vertical-align:top}section{margin:40px 0}li{margin:8px 0}</style></head><body><h1>Inline-link review</h1><p>Generated from the actual published page render. About is listed separately for its short and expanded biographies. Existing hand-authored links, curated destinations, self-links and suppressed records take priority and are excluded below. Text and Connections remain unchanged.</p><p>Edit the glossary in <a href="/#editor">Editor → Settings → Inline-link glossary</a>. This report updates after publishing.</p><h2>Validation</h2>${warnings.length?'<ul>'+warnings.map(w=>'<li>'+escape(w)+'</li>').join('')+'</ul>':'<p>No missing destinations or ambiguous aliases.</p>'}<h2>Glossary</h2><ul>${records.map(r=>'<li><a href="'+escape(routePath(canonicalDestination(r.destination,entries,tags)||r.destination))+'">'+escape(r.destination)+'</a>: '+r.aliases.map(escape).join(' · ')+(r.suppressedPages?.length?' — suppressed on '+r.suppressedPages.map(escape).join(', '):'')+'</li>').join('')}</ul><h2>Matches by page</h2>${report.map(row=>'<section><h3><a href="'+escape(routePath(row.page))+'">'+escape(row.page)+'</a> — '+escape(row.view)+'</h3>'+(row.matches.length?'<table><thead><tr><th>Matched phrase</th><th>Destination</th></tr></thead><tbody>'+row.matches.map(m=>'<tr><td>'+escape(m.phrase)+'</td><td><a href="'+escape(routePath(m.destination))+'">'+escape(m.destination)+'</a></td></tr>').join('')+'</tbody></table>':'<p>No automatic links.</p>')+'</section>').join('')}</body></html>`);
console.log(`Glossary review: ${report.reduce((sum,row)=>sum+row.matches.length,0)} matches across ${report.length} page views; ${warnings.length} warnings.`);
