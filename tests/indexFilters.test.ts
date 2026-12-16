import test from 'node:test';import assert from 'node:assert/strict';
import {readIndexFilters,indexFilterQuery,filterIndexEntries} from '../src/services/indexFilters';
import type {Tag,Entry} from '../src/types';
const tags=[{id:'tag-copy',label:'copying and copies'},{id:'tag-score',label:'scores and notation'}] as Tag[];
const entries=[{id:'a',title:'A',type:'work',tagIds:['tag-copy'],medium:'Print',fullText:''},{id:'b',title:'B',type:'project',tagIds:['tag-score'],fullText:'',blocks:[{type:'text',content:'A musical experiment'}]},{id:'c',title:'C',type:'work',tagIds:[],fullText:'',medium:'Print'}] as unknown as Entry[];
test('subject filters are OR; search and type narrow those results with AND',()=>{
 const filters=readIndexFilters('?subject=copying-and-copies&subject=scores-and-notation',tags);
 assert.deepEqual(filterIndexEntries(entries,tags,filters).map(e=>e.id),['a','b']);
 assert.deepEqual(filterIndexEntries(entries,tags,{...filters,selectedTypes:['work']}).map(e=>e.id),['a']);
 assert.deepEqual(filterIndexEntries(entries,tags,{...filters,searchQuery:'experiment'}).map(e=>e.id),['b']);
});
test('shareable query round trips selections, sorting and search without removing unrelated parameters',()=>{
 const filters=readIndexFilters('?subject=copying-and-copies&subject=tag-copy&subject=missing&type=work&sort=title&q=Print',tags);
 assert.deepEqual(filters.subjectIds,['tag-copy']);
 const query=indexFilterQuery('?utm_source=test',filters,tags);
 assert.ok(query.includes('utm_source=test'));assert.ok(query.includes('subject=copying-and-copies'));
 assert.deepEqual(readIndexFilters(query,tags),filters);
 assert.deepEqual(readIndexFilters('',tags).sort,{key:'year',direction:'descending'});
 assert.equal(indexFilterQuery('',readIndexFilters('',tags),tags),'');
});


test('type selections are OR, empty means every type, and search/subjects remain AND constraints',()=>{
 const archive=(['work','project','publication','note'] as const).map((type,index)=>({id:String(index),title:`Paper ${type}`,type,tagIds:['tag-copy']} as unknown as Entry));
 const all=readIndexFilters('',tags);
 assert.equal(filterIndexEntries(archive,tags,all).length,4);
 const mixed=readIndexFilters('?type=work&type=publication&subject=copying-and-copies&q=paper',tags);
 assert.deepEqual(mixed.selectedTypes,['work','publication']);
 assert.deepEqual(filterIndexEntries(archive,tags,mixed).map(e=>e.type),['work','publication']);
 assert.equal(filterIndexEntries(archive,tags,{...mixed,searchQuery:'nothing matches'}).length,0);
 assert.equal(filterIndexEntries(archive,tags,{...mixed,selectedTypes:[]}).length,4);
 assert.equal(filterIndexEntries(archive,tags,{...mixed,subjectIds:['tag-score']}).length,0);
});
test('legacy single-type URLs, repeated types, invalid values and multi-type URL round trips stay compatible',()=>{
 assert.deepEqual(readIndexFilters('?type=project',tags).selectedTypes,['project']);
 assert.deepEqual(readIndexFilters('?type=note&type=work&type=work&type=unknown',tags).selectedTypes,['work','note']);
 assert.deepEqual(readIndexFilters('?type=work,publication',tags).selectedTypes,['work','publication']);
 assert.deepEqual(readIndexFilters('?type=unknown',tags).selectedTypes,[]);
 const mixed=readIndexFilters('?q=paper&type=note&type=work&subject=tag-copy&sort=type&direction=descending',tags);
 assert.deepEqual(readIndexFilters(indexFilterQuery('?utm_source=test',mixed,tags),tags),mixed);
 assert.ok(indexFilterQuery('?utm_source=test',mixed,tags).includes('utm_source=test'));
});
test('the subject filter recognises the same label on row tags even when imported IDs differ',()=>{
 const duplicateTags=[...tags,{id:'copy-import',label:'Copying and copies'}] as Tag[];
 const filters=readIndexFilters('?subject=tag-copy',duplicateTags);
 assert.deepEqual(filterIndexEntries([{id:'x',title:'X',type:'note',tagIds:['copy-import']} as unknown as Entry],duplicateTags,filters).map(e=>e.id),['x']);
});

test('visible body phrases remain searchable across inline formatting and link markup',()=>{
 const archive=[{id:'styled',title:'Notes',type:'note',tagIds:[],fullText:'[bold]found[/bold] images and [Source](https://example.org) material'}] as unknown as Entry[];
 for(const q of ['found images','Source material','https://example.org'])assert.equal(filterIndexEntries(archive,tags,readIndexFilters('?q='+encodeURIComponent(q),tags)).length,1,q);
});

test('search ignores zero-width characters and unusual title spacing',()=>{ const archive=[{id:'paper',title:'|\u200b\u200b\u2005\u2005| on paper',type:'project',tagIds:[]} as unknown as Entry]; assert.equal(filterIndexEntries(archive,tags,readIndexFilters('?q=on+paper',tags)).length,1); });
