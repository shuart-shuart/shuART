import test from 'node:test';
import assert from 'node:assert/strict';
import manifest from '../src/data/imageVariants.json';
import { imageSource, mediaFileName } from '../src/services/imageVariants';

test('owned media uses optimized derivatives and dimensions while outside images remain unchanged', () => {
  const [name, variant] = Object.entries(manifest)[0];
  const raw = `https://raw.githubusercontent.com/shuart-shuart/shuART/main/public/media/${name}`;
  assert.equal(mediaFileName(raw), name);
  assert.equal(mediaFileName(`/media/${name}`), name);
  assert.equal(mediaFileName(`https://other.example/media/${name}`), null);
  const thumbnail = imageSource(raw, true);
  assert.equal(thumbnail.src, variant.thumbnail);
  assert.equal(thumbnail.width, variant.width);
  assert.equal(thumbnail.height, variant.height);
  assert.equal(thumbnail.original, `/media/${name}`);
  assert.equal(imageSource('https://example.org/image.png').src, 'https://example.org/image.png');
});

test('animated artworks keep their motion in gallery display; only index thumbnails are static', () => {
  for (const [name, variant] of Object.entries(manifest)) {
    if (!variant.animated) continue;
    const url = `/media/${name}`;
    assert.equal(imageSource(url).src, url);
    assert.equal(imageSource(url).srcSet, undefined);
    assert.ok(imageSource(url, true).src.includes('/derived-media/'));
  }
});

test('media published after the last build keeps its GitHub raw URL until deployed; SVGs always use the site copy', () => {
  const fresh = 'https://raw.githubusercontent.com/shuart-shuart/shuART/main/public/media/0000000000000000000000000000000000000000000000000000000000000000.jpg';
  assert.equal(imageSource(fresh).src, fresh);
  assert.equal(imageSource(fresh).original, fresh);
  const svg = 'https://raw.githubusercontent.com/shuart-shuart/shuART/main/public/media/02ef9ac10c9038fa4610f9a376bb4b66e6c99acd6d41184646e4c716a303f684.svg';
  assert.equal(imageSource(svg).src, '/media/02ef9ac10c9038fa4610f9a376bb4b66e6c99acd6d41184646e4c716a303f684.svg');
  assert.equal(imageSource('/media/new-upload.jpg').src, '/media/new-upload.jpg');
});

test('deployed PDFs are served from the site; PDFs newer than the last build keep their GitHub raw URL', async () => {
  const { siteMediaUrl } = await import('../src/services/imageVariants');
  const { documentDownloadUrl } = await import('../src/components/DocumentDownload');
  const deployed = 'https://raw.githubusercontent.com/shuart-shuart/shuART/main/public/media/6c47cce4b0c4f50d118b00db53507033b2d0989145fac6077fa7eccd27da19ea.pdf';
  assert.equal(siteMediaUrl(deployed), '/media/6c47cce4b0c4f50d118b00db53507033b2d0989145fac6077fa7eccd27da19ea.pdf');
  assert.equal(documentDownloadUrl({ pdfUrl: deployed } as any), '/media/6c47cce4b0c4f50d118b00db53507033b2d0989145fac6077fa7eccd27da19ea.pdf');
  const fresh = 'https://raw.githubusercontent.com/shuart-shuart/shuART/main/public/media/' + 'f'.repeat(64) + '.pdf';
  assert.equal(siteMediaUrl(fresh), fresh);
  assert.equal(siteMediaUrl('data:application/pdf;base64,AAAA'), 'data:application/pdf;base64,AAAA');
  assert.equal(siteMediaUrl('https://example.org/file.pdf'), 'https://example.org/file.pdf');
});
