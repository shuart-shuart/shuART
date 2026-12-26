import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeArchive } from '../src/services/archiveMerge';
import type { ArchiveBundle } from '../src/services/githubPublishing';

const archive = (): ArchiveBundle => ({version:3, entries:[{id:'work',title:'Work',slug:'work',blocks:[{id:'text',type:'text',content:'Original'}]} as any], tags:[], settings:{showWander:true} as any});

test('remote deletions survive an unchanged draft, while edit versus delete conflicts', () => {
  const base=archive(), local=archive(), remote=archive(); remote.entries=[];
  assert.deepEqual(mergeArchive(base,local,remote).entries,[]);
  local.entries[0].title='Edited';
  assert.throws(()=>mergeArchive(base,local,remote),/both your draft and GitHub changed/);
});

test('independent added entries and tags are retained; competing additions conflict', () => {
  const base=archive(), local=archive(), remote=archive();
  local.entries.push({...local.entries[0],id:'local',slug:'local'});
  remote.entries.push({...remote.entries[0],id:'remote',slug:'remote'});
  local.tags.push({id:'local-tag',label:'Local'});
  remote.tags.push({id:'remote-tag',label:'Remote'});
  const merged=mergeArchive(base,local,remote);
  assert.deepEqual(new Set(merged.entries.map(entry=>entry.id)),new Set(['work','local','remote']));
  assert.equal(merged.tags.length,2);
  remote.entries.push({...remote.entries[0],id:'local',slug:'local',title:'Different'});
  assert.throws(()=>mergeArchive(base,local,remote),/both your draft and GitHub changed/);
});

test('competing text or gallery edits stop rather than selecting a side', () => {
  const base=archive(), local=archive(), remote=archive();
  (local.entries[0].blocks![0] as any).content='Local prose';
  (remote.entries[0].blocks![0] as any).content='Remote prose';
  assert.throws(()=>mergeArchive(base,local,remote),/entries\[Work\].blocks/);
  assert.equal((local.entries[0].blocks![0] as any).content,'Local prose');
});

test('an older browser draft keeps newer crop and grid settings while publishing independent prose and caption edits', () => {
  const base=archive();
  base.entries[0].blocks!.push({id:'gallery',type:'image_gallery',layout:'grid',images:[{id:'postcard',url:'https://example.org/original.jpg',caption:'Original caption'}]});
  const local=structuredClone(base), remote=structuredClone(base);
  (local.entries[0].blocks![0] as any).content='Revised prose';
  (local.entries[0].blocks![1] as any).images[0].caption='Revised caption';
  (remote.entries[0].blocks![1] as any).equalImageHeights=true;
  (remote.entries[0].blocks![1] as any).images[0].crop={ratio:0.7,zoom:1.05,x:50,y:50};
  const merged=mergeArchive(base,local,remote);
  assert.equal((merged.entries[0].blocks![0] as any).content,'Revised prose');
  const gallery=merged.entries[0].blocks![1] as any;
  assert.equal(gallery.images[0].caption,'Revised caption');
  assert.deepEqual(gallery.images[0].crop,{ratio:0.7,zoom:1.05,x:50,y:50});
  assert.equal(gallery.equalImageHeights,true);
  assert.equal(gallery.images[0].url,'https://example.org/original.jpg');
});

test('competing image edits and a reordered gallery still require a version choice', () => {
  const base=archive();base.entries[0].blocks=[{id:'gallery',type:'image_gallery',layout:'grid',images:[{id:'a',url:'https://example.org/a.jpg',caption:'A'},{id:'b',url:'https://example.org/b.jpg',caption:'B'}]}];
  const local=structuredClone(base), remote=structuredClone(base);
  (local.entries[0].blocks![0] as any).images[0].caption='Local caption';
  (remote.entries[0].blocks![0] as any).images[0].caption='Remote caption';
  assert.throws(()=>mergeArchive(base,local,remote),/both your draft and GitHub changed/);
  (local.entries[0].blocks![0] as any).images.reverse();
  assert.throws(()=>mergeArchive(base,local,remote),/both your draft and GitHub changed/);
  const chosen=mergeArchive(base,local,remote,{'entries[work].blocks':'github'});
  assert.deepEqual(chosen.entries[0].blocks,remote.entries[0].blocks);
});
