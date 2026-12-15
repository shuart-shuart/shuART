import test from 'node:test';
import assert from 'node:assert/strict';
import { blocksToSource, sourceToBlocks } from '../src/services/blockSource';
import type { ContentBlock } from '../src/types';

const base: ContentBlock[] = [
  { id: 't1', type: 'text', content: 'Opening.\n\nSecond paragraph.' },
  { id: 'g1', type: 'image_gallery', images: [{ id: 'a', url: 'x' }, { id: 'b', url: 'y' }], layout: 'stacked' } as ContentBlock,
  { id: 't2', type: 'text', content: 'Closing.' },
  { id: 'v1', type: 'video', provider: 'vimeo', originalUrl: 'https://vimeo.com/1', embedUrl: 'e' } as ContentBlock,
];

test('round trip: blocks become text with marker lines and come back unchanged', () => {
  const source = blocksToSource(base);
  assert.equal(source, 'Opening.\n\nSecond paragraph.\n\n⟦#2 Gallery · 2 images⟧\n\nClosing.\n\n⟦#4 Video · https://vimeo.com/1⟧');
  const parsed = sourceToBlocks(source, base);
  assert.deepEqual(parsed.blocks, base);
  assert.deepEqual(parsed.missing, []); assert.deepEqual(parsed.invalid, []);
});

test('moving a marker moves the media and splits the text around it; edits keep block IDs', () => {
  const source = 'Opening.\n\n⟦#4 Video · https://vimeo.com/1⟧\n\nSecond paragraph, edited.\n\n⟦#2 Gallery · 2 images⟧\n\nClosing.';
  const { blocks } = sourceToBlocks(source, base);
  assert.deepEqual(blocks.map(b => b.type), ['text', 'video', 'text', 'image_gallery', 'text']);
  assert.equal(blocks[1], base[3], 'media blocks are the same objects, untouched');
  assert.deepEqual(blocks.filter(b => b.type === 'text').map(b => b.id).slice(0, 2), ['t1', 't2']);
  assert.equal((blocks[2] as any).content, 'Second paragraph, edited.');
});

test('deleted markers are reported as missing; unknown or repeated markers are invalid', () => {
  const removed = sourceToBlocks('Opening.\n\n⟦#2 Gallery · 2 images⟧', base);
  assert.deepEqual(removed.missing.map(b => b.id), ['v1']);
  const bad = sourceToBlocks('⟦#2 Gallery⟧\n⟦#2 Gallery⟧\n⟦#9 Nothing⟧\n⟦#1 Text⟧', base);
  assert.deepEqual(bad.invalid, ['⟦#2 Gallery⟧', '⟦#9 Nothing⟧', '⟦#1 Text⟧']);
});
