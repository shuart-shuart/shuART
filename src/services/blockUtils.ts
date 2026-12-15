import { htmlContentToText } from './htmlContent';
import { Entry, ContentBlock } from '../types';

/**
 * Ensures an entry always returns an ordered sequence of ContentBlocks.
 * Migrates legacy fullText and images into equivalent blocks if no blocks are defined.
 */
export function getEntryBlocks(entry: Entry): ContentBlock[] {
  if (entry.blocks && entry.blocks.length > 0) {
    return entry.blocks;
  }

  const blocks: ContentBlock[] = [];

  // 1. Migrate fullText into text block
  if (entry.fullText && entry.fullText.trim()) {
    blocks.push({
      id: `text-${entry.id}-${Date.now()}-1`,
      type: 'text',
      content: entry.fullText,
    });
  }

  // 2. Migrate images into image_gallery block
  if (entry.images && entry.images.length > 0) {
    blocks.push({
      id: `gallery-${entry.id}-${Date.now()}-2`,
      type: 'image_gallery',
      images: entry.images,
      layout: 'stacked',
    });
  }

  return blocks;
}

/** Searchable plain text gathered from an entry's content blocks (or its legacy fullText). */
export function entryBodyText(entry: Entry): string {
  const textParts: string[] = [];
  getEntryBlocks(entry).forEach((block) => {
    if (block.type === 'text') {
      if (block.content) textParts.push(block.content);
    } else if (block.type === 'html') {
      textParts.push(htmlContentToText(block.content));
    } else if (block.type === 'website') {
      if (block.title) textParts.push(block.title);
      if (block.caption) textParts.push(block.caption);
    } else if (block.type === 'image_gallery') {
      if (block.title) textParts.push(block.title);
      block.images?.forEach((img) => {
        if (img.caption) textParts.push(img.caption);
        if (img.alt) textParts.push(img.alt);
      });
    } else if (block.type === 'document_reader') {
      if (block.title) textParts.push(block.title);
      if (block.description) textParts.push(block.description);
      block.pages?.forEach((p) => { if (p.caption) textParts.push(p.caption); });
    } else if (block.type === 'video') {
      if (block.title) textParts.push(block.title);
      if (block.caption) textParts.push(block.caption);
      if (block.credit) textParts.push(block.credit);
    }
  });
  return textParts.join('\n\n');
}

/**
 * Entries with content blocks no longer keep the old duplicate `fullText`/`images`
 * copies; text is derived from blocks when needed. Entries without blocks
 * (old backups) keep them, since getEntryBlocks() migrates them on read.
 */
export function withoutLegacyBodyFields<T extends Entry>(entry: T): T {
  if (!entry.blocks?.length) return entry;
  const { fullText, images, ...rest } = entry;
  return rest as T;
}
