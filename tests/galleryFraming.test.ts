import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ImageGalleryBlock } from '../src/types';
import { GalleryArtwork, galleryImageRatio } from '../src/components/GalleryArtwork';
import { blocksToSource, sourceToBlocks } from '../src/services/blockSource';

test('reversible gallery framing survives source editing and retains the original image and accessible description', () => {
  const block: ImageGalleryBlock = { id: 'postcards', type: 'image_gallery', layout: 'grid', equalImageHeights: true,
    images: [{ id: 'portrait', url: 'https://example.org/original.jpg', caption: 'Found postcard',
      crop: { ratio: 987 / 1411, zoom: 1500 / 1411, x: 100 * 47 / 85, y: 100 * 43 / 89 } }] };
  const parsed = sourceToBlocks(blocksToSource([block]), [block]);
  assert.deepEqual(parsed.blocks, [block]);
  assert.equal(galleryImageRatio(block.images[0]), 987 / 1411);
  const html = renderToStaticMarkup(React.createElement(GalleryArtwork, { image: block.images[0], alt: 'A blue illustrated postcard', uniformRatio: 1.6 }));
  assert.match(html, /data-gallery-uniform-frame="true"/);
  assert.match(html, /data-gallery-crop="true"/);
  assert.match(html, /src="https:\/\/example.org\/original.jpg"/);
  assert.match(html, /alt="A blue illustrated postcard"/);
  assert.equal(block.images[0].url, 'https://example.org/original.jpg');
});

test('unframed galleries keep their natural layout and malformed crop metadata is ignored', () => {
  const image = { id: 'natural', url: 'https://example.org/natural.jpg' };
  const natural = renderToStaticMarkup(React.createElement(GalleryArtwork, { image, alt: 'Natural image' }));
  const invalid = renderToStaticMarkup(React.createElement(GalleryArtwork, { image: { ...image, crop: { ratio: -1, zoom: 99, x: 50, y: 50 } }, alt: 'Natural image' }));
  assert.equal(invalid, natural);
  assert.ok(!natural.includes('data-gallery-crop'));
  assert.ok(!natural.includes('data-gallery-uniform-frame'));
});
