import {validateArchive} from '../src/services/githubPublishing';
import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {parseDocument} from 'htmlparser2';
import {createGlossaryLinker,parsedHtml,pageAuthoredLinks,validateGlossary} from '../src/services/glossary';
import {renderFormattedText} from '../src/services/formatting';
import {AboutView} from '../src/components/AboutView';
import {EntryDetail} from '../src/components/EntryDetail';
import type {Entry,Tag,GlossaryRecord,SiteSettings} from '../src/types';
const entries=[{id:'sight-reading',slug:'sight-reading',title:'Sight reading',status:'published',type:'work',tagIds:[],relatedEntryIds:[],subjects:[],fullText:'',shortDescription:'',createdAt:'',updatedAt:''}] as Entry[];
const tags=[{id:'score',label:'Scores and notation'},{id:'copy',label:'Copying'}] as Tag[];
const records:GlossaryRecord[]=[{id:'score',destination:'tag/score',aliases:['jianpu','简谱','musical scores','photocopied scores']},{id:'sight',destination:'entry/sight-reading',aliases:['视奏 sight reading','sight reading','视奏']},{id:'copy',destination:'tag/copy',aliases:['photocopied']}];
const make=(page='about',extra:Partial<Parameters<typeof createGlossaryLinker>[0]>={})=>createGlossaryLinker({records,entries,tags,page,...extra});
const html=(node:React.ReactNode)=>renderToStaticMarkup(React.createElement(React.Fragment,null,node));
const count=(s:string)=>(s.match(/data-glossary-link=/g)||[]).length;
const text=(s:string)=>{const walk=(n:any):string=>n.type==='text'?n.data:(n.children||[]).map(walk).join('');return walk(parseDocument(s));};
test('one destination per page across aliases and successive prose chunks; Chinese needs no spaces',()=>{
 const linker=make();const first=html(linker.link('前简谱后 JIANPU musical scores.'));const second=html(linker.link('jianpu and sight reading, then 视奏.'));
 assert.equal(count(first),1);assert.match(first,/>简谱(?:<\/span>)?<\/a>/);assert.equal(count(second),1);assert.match(second,/href="\/entry\/sight-reading\/"/);
 assert.equal(count(html(make().link('unjianpu jianpus'))),0);
});
test('longest eligible overlapping phrase wins, including different start offsets',()=>{
 assert.match(html(make().link('photocopied scores')), /data-glossary-link="score"[^>]*>photocopied scores<\/a>/);
 const overlap=[{id:'short',destination:'tag/copy',aliases:['art books']},{id:'long',destination:'tag/score',aliases:['books and bookish things']}];
 const output=html(make('about',{records:overlap}).link('art books and bookish things'));
 assert.match(output,/art <a[^>]*>books and bookish things<\/a>/);assert.equal(count(output),1);
});
test('author links anywhere in the page reserve destinations before earlier prose is linked',()=>{
 const authored=pageAuthoredLinks(['Later [[sight-reading|a work]].','[score](/tag/score/)'],[],entries,tags);
 assert.equal(count(html(make('about',{authored}).link('jianpu and sight reading'))),0);
});
test('existing HTML anchors, headings, captions, navigation and code remain untouched',()=>{
 const source='<h2>jianpu</h2><nav>jianpu</nav><p><a href="/tag/score/">jianpu</a></p><figcaption>jianpu</figcaption><code>jianpu</code><p>视奏</p>';
 const output=html(make().link(parsedHtml(source)));
 assert.equal(count(output),1);assert.ok(!/<a[^>]*>[^]*?<a/.test(output.split('</a>')[0]));assert.match(output,/<h2>jianpu<\/h2>/);
});
test('formatting, punctuation, entities and images survive matching across inline text nodes',()=>{
 const node=parsedHtml('<p>Before &amp; <em>musical</em> scores, <br>after.<img src="/media/a.jpg" alt="score"></p>');
 const before=html(node),after=html(make().link(node));
 assert.equal(text(after),text(before));assert.match(after,/<a[^>]*><em>musical<\/em> scores<\/a>/);assert.match(after,/<br\/>/);assert.match(after,/<img/);
 const formatted=renderFormattedText('Read [title]sight[/title] reading!');
 assert.equal(text(html(make().link(formatted))),'Read sight reading!');assert.equal(count(html(make().link(formatted))),1);
});
test('self links and page suppressions are skipped; other pages still link',()=>{
 assert.equal(count(html(make('entry/sight-reading').link('视奏 sight reading'))),0);
 const suppressed=records.map(r=>({...r,suppressedPages:['about']}));assert.equal(count(html(make('about',{records:suppressed}).link('jianpu'))),0);
 assert.equal(count(html(make('entry/other',{records:suppressed}).link('jianpu'))),1);
});
test('missing destinations and ambiguous aliases are flagged and never automatically linked',()=>{
 const bad=[...records,{id:'missing',destination:'entry/missing',aliases:['missing']},{id:'ambiguous',destination:'tag/copy',aliases:['JIANPU']}];
 assert.equal(validateGlossary(bad,entries,tags).warnings.length,2);assert.equal(count(html(make('about',{records:bad}).link('missing jianpu'))),0);
 assert.equal(count(html(make('about',{records:bad}).link('简谱'))),1);
});
test('About scopes link only visible biography and statement prose, resetting when expanded',()=>{
 const settings={about:{title:'jianpu',artistName:'jianpu',biography:'musical scores',shortBiography:'简谱',highlights:[{id:'c',title:'jianpu',text:'jianpu'}],sections:[{id:'statement',title:'Statement',text:'',items:[{id:'one',title:'jianpu',text:'jianpu and sight reading'}]}],contactTitle:'',contactText:''},glossary:records} as SiteSettings;
 for(const initialBioExpanded of [false,true]){
  const output=renderToStaticMarkup(React.createElement(AboutView,{siteSettings:settings,allEntries:entries,tags,initialBioExpanded,onNavigateView(){}}));
  assert.equal(count(output),2);assert.match(output,/<h1[^>]*>jianpu<\/h1>/);assert.match(output,initialBioExpanded?/>musical scores<\/a>/:/>简谱(?:<\/span>)?<\/a>/);
 }
});
test('entry description and text/HTML share first-use tracking; captions and Connections are unchanged',()=>{
 const entry={...entries[0],id:'other',slug:'other',title:'jianpu',shortDescription:'简谱',blocks:[{id:'text',type:'text',content:'JIANPU and 视奏'},{id:'html',type:'html',content:'<p>jianpu sight reading</p><h2>jianpu</h2>'}]} as Entry;
 const output=renderToStaticMarkup(React.createElement(EntryDetail,{entry,allEntries:[...entries,entry],tags,glossary:records,onSelectEntry(){},onFilterBySubject(){},onNavigateBack(){},onRandomWander(){},showWander:false,isEditorLoggedIn:false,onEditEntry(){}}));
 assert.equal(count(output),2);assert.match(output,/<h2>jianpu<\/h2>/);
});

test('inline anchors navigate to their canonical destination and Back restores each page position',async()=>{
 const {navigateRoute,currentRoute,restoreRouteScroll}=await import('../src/services/routes');
 const savedWindow=Object.getOwnPropertyDescriptor(globalThis,'window');const savedEvent=Object.getOwnPropertyDescriptor(globalThis,'PopStateEvent');
 const location={pathname:'/about/',hash:'',href:'https://hongshuying.art/about/'};
 const stack=[{url:'/about/',state:{archiveScroll:[0,720]}}];let index=0;
 const sync=()=>{location.pathname=stack[index].url;location.href='https://hongshuying.art'+location.pathname;};
 const mock={location,scrollX:0,scrollY:720,history:{get state(){return stack[index].state;},replaceState(state:any){stack[index].state=state;},pushState(state:any,_title:string,url:string){stack.splice(++index,Infinity,{url,state});sync();}},dispatchEvent(){return true;},scrollTo(position:any){mock.scrollX=position.left;mock.scrollY=position.top;}};
 Object.defineProperty(globalThis,'window',{configurable:true,value:mock});Object.defineProperty(globalThis,'PopStateEvent',{configurable:true,value:class extends Event{}});
 try{
  const link=make().link('视奏');const find=(node:React.ReactNode):React.ReactElement<any>|undefined=>Array.isArray(node)?node.map(find).find(Boolean):React.isValidElement<any>(node)?node.type==='a'?node:find((node as React.ReactElement<any>).props.children):undefined;
  const anchor=find(link)!;assert.equal(anchor.props.href,'/entry/sight-reading/');
  anchor.props.onClick({button:0,preventDefault(){}});restoreRouteScroll();assert.equal(currentRoute(),'entry/sight-reading');assert.equal(mock.scrollY,0);
  mock.scrollY=460;navigateRoute('tag/score');restoreRouteScroll();assert.equal(mock.scrollY,0);
  index--;sync();restoreRouteScroll();assert.equal(currentRoute(),'entry/sight-reading');assert.equal(mock.scrollY,460);
  index--;sync();restoreRouteScroll();assert.equal(currentRoute(),'about');assert.equal(mock.scrollY,720);
 }finally{if(savedWindow)Object.defineProperty(globalThis,'window',savedWindow);else Reflect.deleteProperty(globalThis,'window');if(savedEvent)Object.defineProperty(globalThis,'PopStateEvent',savedEvent);else Reflect.deleteProperty(globalThis,'PopStateEvent');}
});
test('glossary settings, aliases and suppressions survive archive validation without changing prose',async()=>{
 const settings={glossary:[{...records[0],suppressedPages:['about']}]};
 const bundle={version:3,entries,tags,settings};const before=JSON.stringify(bundle);validateArchive(bundle);assert.equal(JSON.stringify(bundle),before);
 assert.throws(()=>validateArchive({...bundle,settings:{glossary:[{...records[0],aliases:null}]}}),/glossary/);
});

test('glossary targets follow the archive’s retained identifiers after a slug edit',()=>{
 const renamed=[{...entries[0],id:'new-sight',slug:'new-sight',aliases:['sight-reading']}];
 const output=html(make('about',{entries:renamed}).link('视奏'));
 assert.match(output,/href="\/entry\/new-sight\/"/);
 assert.equal(validateGlossary(records,renamed,tags).warnings.length,0);
});
