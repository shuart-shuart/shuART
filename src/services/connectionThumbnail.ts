import type { ContentBlock, Entry } from '../types';

export const defaultConnectionCrop = { zoom: 1, x: 50, y: 50 };

export function connectionImages(blocks: ContentBlock[]) {
  return blocks.flatMap(block => block.type === 'image_gallery' ? block.images : []).filter(image => image.url);
}

export function resolveConnectionThumbnail(blocks: ContentBlock[], selection?: Entry['connectionThumbnail']) {
  const images = connectionImages(blocks);
  const selected = selection && images.find(image => image.id === selection.imageId);
  return selected
    ? { image: selected, crop: selection.crop }
    : { image: images[0], crop: undefined };
}
