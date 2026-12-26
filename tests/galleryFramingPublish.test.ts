import test from 'node:test';
import assert from 'node:assert/strict';
import type { ArchiveBundle } from '../src/services/githubPublishing';
import { prepareArchiveMedia } from '../src/services/githubPublishing';
import { preserveGalleryFraming, usesConsistentImageHeights } from '../src/services/galleryFraming';
import { mergeArchive } from '../src/services/archiveMerge';

const fixture = (): ArchiveBundle => ({ version: 3, tags: [], settings: {} as any, entries: [{
  id:'note',slug:'note',title:'Note',type:'note',status:'published',shortDescription:'',tagIds:[],subjects:[],relatedEntryIds:[],createdAt:'2026-01-01T00:00:00Z',updatedAt:'2026-01-01T00:00:00Z',blocks:[{
    id:'cards',type:'image_gallery',layout:'grid',images:[
      {id:'a',url:'https://example.org/a.jpg',caption:'A'},
      {id:'b',url:'https://example.org/b.jpg',caption:'B'},
      {id:'detail',url:'https://example.org/detail.jpg',caption:'Detail'},
    ],
  }],
}] });
const saved = () => {
  const archive=fixture(), gallery=archive.entries[0].blocks![0] as any;
  gallery.equalImageHeights=true;
  gallery.images[0].crop={ratio:0.7,zoom:1.05,x:40,y:50};
  gallery.images[1].crop={ratio:1.5,zoom:1.02,x:60,y:50};
  return archive;
};

test('grid styling defaults to consistent heights while retaining explicit opt-outs and non-grid layouts', () => {
  for (const layout of ['grid', 'grid-3'] as const) {
    assert.equal(usesConsistentImageHeights({ layout }), true);
    assert.equal(usesConsistentImageHeights({ layout, equalImageHeights: true }), true);
    assert.equal(usesConsistentImageHeights({ layout, equalImageHeights: false }), false);
  }
  for (const layout of ['stacked', 'carousel'] as const) {
    assert.equal(usesConsistentImageHeights({ layout }), false);
    assert.equal(usesConsistentImageHeights({ layout, equalImageHeights: true }), false);
  }
});

test('a reordered older draft preserves framing by image ID without restoring a deleted detail', async () => {
  const base=fixture(), local=fixture(), remote=saved();
  const gallery=local.entries[0].blocks![0] as any;
  gallery.images=[gallery.images[1],gallery.images[0]];
  gallery.images[0].caption='New caption';
  const refreshed=preserveGalleryFraming(local,remote);
  const merged=mergeArchive(preserveGalleryFraming(base,remote),refreshed,remote);
  const out=(await prepareArchiveMedia(merged,remote)).bundle.entries[0].blocks![0] as any;
  assert.deepEqual(out.images.map((image:any)=>image.id),['b','a']);
  assert.deepEqual(out.images[0].crop,{ratio:1.5,zoom:1.02,x:60,y:50});
  assert.deepEqual(out.images[1].crop,{ratio:0.7,zoom:1.05,x:40,y:50});
  assert.equal(out.images[0].caption,'New caption');
  assert.equal(out.equalImageHeights,true);
  assert.equal((local.entries[0].blocks![0] as any).images[0].crop,undefined);
});

test('publication preserves missing framing even with a current baseline or a whole-gallery choice', async () => {
  const local=fixture(), remote=saved();
  const out=(await prepareArchiveMedia(local,remote)).bundle.entries[0].blocks![0] as any;
  assert.equal(out.equalImageHeights,true);
  assert.deepEqual(out.images[0].crop,(remote.entries[0].blocks![0] as any).images[0].crop);
});

test('explicit resets, layout changes and replacing a source are respected', async () => {
  const local=fixture(), remote=saved(), gallery=local.entries[0].blocks![0] as any;
  gallery.equalImageHeights=false;
  gallery.images[0].crop=null;
  gallery.images[1].url='https://example.org/replacement.jpg';
  const out=(await prepareArchiveMedia(local,remote)).bundle.entries[0].blocks![0] as any;
  assert.equal(out.equalImageHeights,false);
  assert.equal(out.images[0].crop,null);
  assert.equal(out.images[1].crop,undefined);
  delete gallery.equalImageHeights;gallery.layout='stacked';
  assert.equal((preserveGalleryFraming(local,remote).entries[0].blocks![0] as any).equalImageHeights,undefined);
});
