import test from 'node:test';
import assert from 'node:assert/strict';
import { createBlock, insertBlockAtCursor, mergeAdjacentTextBlocks } from '../src/services/blockUtils';
import type { ContentBlock } from '../src/types';

const text = (id: string, content: string) => ({ id, type: 'text', content }) as ContentBlock;

test('inserting at the cursor splits the text block around the new media', () => {
  const gallery = createBlock('image_gallery');
  const blocks = [text('a', 'First paragraph.\n\nSecond paragraph.')];
  const caret = 'First paragraph.'.length;
  const result = insertBlockAtCursor(blocks, gallery, { blockId: 'a', caret });
  assert.deepEqual(result.map(b => b.type), ['text', 'image_gallery', 'text']);
  assert.equal((result[0] as any).content, 'First paragraph.');
  assert.equal(result[0].id, 'a', 'the text before keeps its block');
  assert.equal((result[2] as any).content, 'Second paragraph.');
});

test('cursor at the start or end does not leave empty text blocks; no cursor appends', () => {
  const video = createBlock('video');
  assert.deepEqual(insertBlockAtCursor([text('a', 'Body')], video, { blockId: 'a', caret: 0 }).map(b => b.type), ['video', 'text']);
  assert.deepEqual(insertBlockAtCursor([text('a', 'Body')], video, { blockId: 'a', caret: 4 }).map(b => b.type), ['text', 'video']);
  assert.deepEqual(insertBlockAtCursor([text('a', 'Body')], video, null).map(b => b.type), ['text', 'video']);
  assert.deepEqual(insertBlockAtCursor([text('a', 'Body')], video, { blockId: 'missing', caret: 1 }).map(b => b.type), ['text', 'video']);
});

test('removing media between two texts joins them; other neighbours are untouched', () => {
  const html = createBlock('html');
  const joined = mergeAdjacentTextBlocks([text('a', 'One'), text('b', 'Two'), html, text('c', 'Three')]);
  assert.deepEqual(joined.map(b => b.type), ['text', 'html', 'text']);
  assert.equal((joined[0] as any).content, 'One\n\nTwo');
  for (const type of ['text', 'html', 'website', 'image_gallery', 'document_reader', 'video', 'bandcamp'] as const) assert.equal(createBlock(type).type, type);
});

test('new uploads get a readable caption from the file name', async () => {
  const { captionFromFileName } = await import('../src/services/mediaUploads');
  assert.equal(captionFromFileName('IMG_4821-final.jpg'), 'IMG 4821 final');
  assert.equal(captionFromFileName('彼觸 install view__02.PNG'), '彼觸 install view 02');
});
