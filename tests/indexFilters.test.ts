import test from 'node:test';import assert from 'node:assert/strict';
import {readIndexFilters,indexFilterQuery,filterIndexEntries} from '../src/services/indexFilters';
import type {Tag,Entry} from '../src/types';
const tags=[{id:'tag-copy',label:'copying and copies'},{id:'tag-score',label:'scores and notation'}] as Tag[];
const entries=[{id:'a',title:'A',type:'work',tagIds:['tag-copy'],medium:'Print',fullText:''},{id:'b',title:'B',type:'project',tagIds:['tag-score'],fullText:'',blocks:[{type:'text',content:'A musical experiment'}]},{id:'c',title:'C',type:'work',tagIds:[],fullText:'',medium:'Print'}] as Entry[];
test('subject filters are OR; search and type narrow those results with AND',()=>{
 const filters=readIndexFilters('?subject=copying-and-copies&subject=scores-and-notation',tags);
 assert.deepEqual(filterIndexEntries(entries,tags,filters).map(e=>e.id),['a','b']);
 assert.deepEqual(filterIndexEntries(entries,tags,{...filters,selectedType:'work'}).map(e=>e.id),['a']);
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
