import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {AboutView} from '../src/components/AboutView';
import {Footer,contentPublishDate} from '../src/components/Footer';
import {Header} from '../src/components/Header';
import {IndexView} from '../src/components/IndexView';
import {EntryTitle} from '../src/components/EntryTitle';
import type {Entry,SiteSettings} from '../src/types';
const render=renderToStaticMarkup;
const name='Hong Shu-ying 方舒颖';
const sentence='hoards images and stories to make sense of how things are learned and passed on.';
// An older save: the name lived in a page title and the tagline sometimes repeated it.
const settings={showWander:true,about:{title:name+' (b. 1997)',artistName:'',biography:'',sections:[]}} as unknown as SiteSettings;
test('legacy taglines and full About sentences render the name exactly once, without rewriting stored copy',()=>{
 for(const artistName of [sentence,'Hong Shu-ying '+sentence,name+' '+sentence]) {
  const original={...settings,about:{...settings.about!,artistName}};
  const markup=render(React.createElement(AboutView,{siteSettings:original,onNavigateView(){}}));
  assert.ok(markup.replace(/<[^>]+>/g,'').includes(`${name} ${sentence}`));
  assert.equal((markup.match(/<h1\b/g)||[]).length,1);
  assert.equal(original.about.artistName,artistName);
 }
});
test('an eager About photo retains its crop and reserves landscape space',()=>{
 const markup=render(React.createElement(AboutView,{siteSettings:{...settings,about:{...settings.about!,introImage:{id:'score',url:'/score.jpg',crop:{ratio:1.5,zoom:1.25,x:69,y:42}}}},onNavigateView(){}}));
 for(const text of ['loading="eager"','fetchPriority="high"','aspect-ratio:1.5','scale(1.25)','69% 42%']) assert.ok(markup.includes(text),text);
});
test('missing directory metadata produces empty cells and no placeholder separators on phones',()=>{
 const entry={id:'empty',slug:'empty',title:'Empty',type:'project',tagIds:[],subjects:[],status:'published',shortDescription:'A blurb is not a medium.'} as unknown as Entry;
 const markup=render(React.createElement(IndexView,{entries:[entry],onSelectEntry(){}}));
 assert.ok(markup.includes('<td class="index-year"></td>'));
 assert.ok(markup.includes('<td class="index-medium"></td>'));
 assert.ok(!markup.includes('—'));
 assert.ok(!markup.includes('A blurb is not a medium.'));
 assert.match(markup,/<p class="index-mobile-meta"><span class="index-type">project<\/span><\/p>/);
 assert.equal((markup.match(/<h1\b/g)||[]).length,1);
});
test('footer uses contact links and content-publish dates, without duplicating artist identity or navigation',()=>{
 const markup=render(React.createElement(Footer,{siteSettings:{...settings,footer:{artistName:name,description:'A tagline',links:[{id:'email',label:'Email',url:'mailto:artist@example.org'},{id:'social',label:'@artist',url:'https://instagram.com/artist'}]}},onNavigateView(){}}));
 assert.ok(markup.replace(/<[^>]*>/g, '').includes('Images and text by the artist unless credited'));
 assert.ok(markup.includes('href="/about/#credits">credited</a>'));
 assert.ok(markup.includes('href="mailto:artist@example.org"'));
 assert.ok(markup.includes('Index last updated'));
 assert.ok(!markup.includes(name));
 assert.ok(!markup.includes('A tagline'));
 assert.equal(contentPublishDate('2026-11-28T02:00:00Z'),'28 Nov 2026');
 assert.equal(contentPublishDate('invalid'),'');
});
test('traditional title overrides and known traditional titles select the correct language',()=>{
 assert.match(render(React.createElement(EntryTitle,{entry:{title:'临摹 copying'},inline:true,primaryClassName:'font-editorial',chineseClassName:'font-editorial'})),/lang="zh-Hans"/);
 for(const entry of [{title:'彼觸 collecting cipher'},{title:'临摹 copying',titleZhLang:'zh-Hant' as const}]) {
  assert.match(render(React.createElement(EntryTitle,{entry,inline:true,primaryClassName:'font-editorial',chineseClassName:'font-editorial'})),/lang="zh-Hant"/);
 }
});
test('shared masthead marks only Index and About active and keeps Shuffle icon labelled',()=>{
 const markup=render(React.createElement(Header,{currentView:'entry',onNavigateView(){},onRandomWander(){},showWander:true,about:settings.about}));
 assert.ok(!markup.includes('aria-current="page"'));
 assert.ok(markup.includes('aria-label="Shuffle — jump to a random entry"'));
});
