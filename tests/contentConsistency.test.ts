import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import archive from '../src/data/archive.json';
import {EntryDetail} from '../src/components/EntryDetail';
import {EntryHistory} from '../src/components/EntryHistory';
import {annotationBlockText,resolveAnnotationAnchor} from '../src/services/annotations';
import {validateArchive} from '../src/services/githubPublishing';
import type {Entry} from '../src/types';

test('the archive remains publishable and every saved annotation resolves after typography edits',()=>{
 validateArchive(archive);
 for(const entry of archive.entries as unknown as Entry[]) for(const note of entry.annotations||[]){
  if(!note.anchor)continue;
  const block=entry.blocks?.find(b=>b.id===note.anchor?.blockId);
  assert.ok(block,`${entry.id}: missing annotation block`);
  assert.notEqual(resolveAnnotationAnchor(note.anchor,annotationBlockText(block,archive.entries as unknown as Entry[])),null,`${entry.id}: detached annotation`);
 }
});
test('accessibility descriptions remain in alt attributes without introducing visible captions',()=>{
 const entry={id:'example',slug:'example',title:'Example',type:'work',blocks:[{id:'gallery',type:'image_gallery',layout:'stacked',images:[{id:'image',url:'https://example.org/image.jpg',alt:'Example — annotated page'}]}]} as Entry;
 const html=renderToStaticMarkup(React.createElement(EntryDetail,{entry,allEntries:[entry],tags:[],onSelectEntry(){},onFilterBySubject(){},onNavigateBack(){},onRandomWander(){},showWander:false,isEditorLoggedIn:false,onEditEntry(){}}));
 assert.ok(html.includes('alt="Example — annotated page"'));
 assert.ok(!html.includes('<figcaption'));
});
test('credit labels use actual title case while role enums stay lowercase',()=>{
 const entry={title:'Example',credits:[{id:'designer',role:'designer',name:'gideon-jamie'}]} as Entry;
 const html=renderToStaticMarkup(React.createElement(EntryHistory,{entry,allEntries:[],onSelectEntry(){}}));
 assert.match(html,/>Designer<\/dt>/);
 assert.equal(entry.credits?.[0].role,'designer');
});
