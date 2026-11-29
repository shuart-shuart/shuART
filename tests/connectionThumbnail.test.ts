import assert from 'node:assert/strict';
import test from 'node:test';
import type { ContentBlock } from '../src/types';
import { defaultConnectionCrop, resolveConnectionThumbnail } from '../src/services/connectionThumbnail';

test('connection thumbnails keep a selected crop through reordering and fall back when the selected image is removed', () => {
  const first = { id: 'first', url: '/first.jpg' };
  const second = { id: 'second', url: '/second.jpg' };
  const makeGallery = (images: typeof first[]): ContentBlock[] => [
    { id: 'gallery', type: 'image_gallery', images, layout: 'stacked' },
  ];
  const crop = { ...defaultConnectionCrop, zoom: 1.4, x: 20 };
  const selection = { imageId: second.id, crop };
  assert.deepEqual(resolveConnectionThumbnail(makeGallery([first, second])), { image: first, crop: undefined });
  assert.deepEqual(resolveConnectionThumbnail(makeGallery([second, first]), selection), { image: second, crop });
  assert.deepEqual(resolveConnectionThumbnail(makeGallery([first]), selection), { image: first, crop: undefined });
  assert.deepEqual(resolveConnectionThumbnail([], selection), { image: undefined, crop: undefined });
});
