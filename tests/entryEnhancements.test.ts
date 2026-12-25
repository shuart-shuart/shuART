import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Window } from 'happy-dom';
import { EntryDetail } from '../src/components/EntryDetail';
import { Footer } from '../src/components/Footer';
import { AboutView } from '../src/components/AboutView';
import { currentRoute } from '../src/services/routes';
import { focusPublicAnnotation, annotationId } from '../src/components/NoteAnnotations';
import { blocksToSource, sourceToBlocks } from '../src/services/blockSource';
import type { Entry, ImageGalleryBlock, SiteSettings } from '../src/types';

test('three-column galleries retain their layout through source editing and render responsive image buttons', () => {
  const block: ImageGalleryBlock = { id:'gallery',type:'image_gallery',layout:'grid-3',images:[1,2,3].map(n=>({id:String(n),url:`https://example.org/${n}.jpg`,alt:`Image ${n}`})) };
  assert.equal(sourceToBlocks(blocksToSource([block]),[block]).blocks[0].type, 'image_gallery');
  assert.equal((JSON.parse(JSON.stringify(sourceToBlocks(blocksToSource([block]),[block]).blocks))[0] as ImageGalleryBlock).layout, 'grid-3');
  const entry = { id:'example',slug:'example',title:'Example',type:'work',status:'published',blocks:[block],tagIds:[],subjects:[],relatedEntryIds:[] } as unknown as Entry;
  const output=renderToStaticMarkup(React.createElement(EntryDetail,{entry,allEntries:[entry],tags:[],onSelectEntry(){},onFilterBySubject(){},onNavigateBack(){},onRandomWander(){},showWander:false,isEditorLoggedIn:false,onEditEntry(){}}));
  assert.ok(output.includes('grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'));
  assert.equal((output.match(/aria-label="Enlarge image /g)||[]).length,3);
});
test('font credits are linked from the footer and available as an About page anchor', () => {
  const settings={showWander:true,typography:'c'} as SiteSettings;
  const footer=renderToStaticMarkup(React.createElement(Footer,{siteSettings:settings,onNavigateView(){}}));
  assert.ok(footer.includes('href="/about/#credits">credited</a>'));
  assert.ok(!footer.includes('>Colophon</a>'));
  assert.ok(!footer.includes('>Credits</a>'));
  const about=renderToStaticMarkup(React.createElement(AboutView,{siteSettings:settings,onNavigateView(){}}));
  for(const text of ['id="credits"','Chakra Petch','Cadson Demak','Source Serif 4','Smiley Sans','atelierAnchor','atelier-anchor.com/typefaces/smiley-sans','BV1sP411g7PZ','Noto Sans SC','SIL Open Font License'])assert.ok(about.includes(text),text);
  const previous=Object.getOwnPropertyDescriptor(globalThis,'window');
  Object.defineProperty(globalThis,'window',{configurable:true,value:{location:{pathname:'/about/',hash:'#credits'}}});
  try{assert.equal(currentRoute(),'about');}finally{if(previous)Object.defineProperty(globalThis,'window',previous);else delete (globalThis as any).window;}
});
test('desktop deep links open expandable work/project annotations without a margin rail', () => {
  const window=new Window();const previous=Object.getOwnPropertyDescriptor(globalThis,'window'),doc=Object.getOwnPropertyDescriptor(globalThis,'document');
  Object.assign(window,{matchMedia:()=>({matches:false})});
  const details=window.document.createElement('details');const target=window.document.createElement('div');target.id=annotationId('example',true);target.tabIndex=-1;details.append(target);window.document.body.append(details);
  let scrolled=false;(target as any).scrollIntoView=()=>{scrolled=true;};
  Object.defineProperty(globalThis,'window',{configurable:true,value:window});Object.defineProperty(globalThis,'document',{configurable:true,value:window.document});
  try{focusPublicAnnotation('example',false);assert.equal(details.open,true);assert.equal(scrolled,true);}finally{window.happyDOM.abort();if(previous)Object.defineProperty(globalThis,'window',previous);else delete (globalThis as any).window;if(doc)Object.defineProperty(globalThis,'document',doc);else delete (globalThis as any).document;}
});
