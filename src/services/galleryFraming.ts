import type { ArchiveBundle } from './githubPublishing';
import type { ImageGalleryBlock } from '../types';

/** Grids use consistent image heights unless a gallery explicitly opts out. */
export function usesConsistentImageHeights(block: Pick<ImageGalleryBlock, 'layout' | 'equalImageHeights'>): boolean {
  return (block.layout === 'grid' || block.layout === 'grid-3') && block.equalImageHeights !== false;
}

/** Missing framing in an older draft is not a request to erase saved framing. */
export function preserveGalleryFraming(draft: ArchiveBundle, current?: ArchiveBundle): ArchiveBundle {
  if (!current) return draft;
  const remoteEntries = new Map(current.entries.map(entry => [entry.id, entry]));
  return { ...draft, entries: draft.entries.map(entry => {
    const remote = remoteEntries.get(entry.id);
    if (!remote || !entry.blocks) return entry;
    const galleries = (remote.blocks || []).filter(block => block.type === 'image_gallery');
    return { ...entry, blocks: entry.blocks.map(block => {
      if (block.type !== 'image_gallery') return block;
      const previous = galleries.find(item => item.id === block.id);
      const fallbackImages = galleries.flatMap(item => item.images);
      return { ...block,
        ...(block.equalImageHeights === undefined && previous?.equalImageHeights !== undefined
          && (block.layout === 'grid' || block.layout === 'grid-3')
          ? { equalImageHeights: previous.equalImageHeights } : {}),
        images: block.images.map(image => {
          if (image.crop !== undefined) return image; // null explicitly resets a crop.
          const saved = (previous?.images || []).find(item => item.id === image.id && item.url === image.url)
            || fallbackImages.find(item => item.id === image.id && item.url === image.url);
          return saved?.crop !== undefined ? { ...image, crop: saved.crop } : image;
        }),
      };
    }) };
  }) };
}
