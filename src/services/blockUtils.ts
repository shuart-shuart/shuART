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
    } else if (block.type === 'bandcamp') {
      if (block.label) textParts.push(block.label);
      if (block.title) textParts.push(block.title);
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

const newBlockId = () => `block-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`;

/** An empty block of the given type, as the editor's Insert menu creates it. */
export function createBlock(type: ContentBlock['type']): ContentBlock {
  const id = newBlockId();
  switch (type) {
    case 'text': return { id, type: 'text', content: '' };
    case 'html': return { id, type: 'html', content: '' };
    case 'website': return { id, type: 'website', url: '', title: '', caption: '', height: 640, clickToLoad: true };
    case 'image_gallery': return { id, type: 'image_gallery', title: '', images: [], layout: 'stacked' };
    case 'document_reader': return { id, type: 'document_reader', title: 'New Document Reader', sourceType: 'pdf', pageType: 'individual_pages', pages: [] };
    case 'video': return { id, type: 'video', provider: 'youtube', originalUrl: '', embedUrl: '', title: '' };
    case 'bandcamp': return { id, type: 'bandcamp', embed: '', label: '', title: '' };
  }
}

/**
 * Inserts `block` where the cursor is: inside text block `textBlockId` at
 * character `caret`, splitting it into the text before and after (empty parts
 * are dropped). Without a text cursor the block goes at the end.
 */
export function insertBlockAtCursor(blocks: ContentBlock[], block: ContentBlock, cursor?: { blockId: string; caret: number } | null): ContentBlock[] {
  const index = cursor ? blocks.findIndex(item => item.id === cursor.blockId) : -1;
  const target = blocks[index];
  if (!target || target.type !== 'text') return [...blocks, block];
  const caret = Math.max(0, Math.min(cursor!.caret, target.content.length));
  const before = target.content.slice(0, caret).replace(/\s+$/, '');
  const after = target.content.slice(caret).replace(/^\s+/, '');
  const parts: ContentBlock[] = [];
  if (before) parts.push({ ...target, content: before });
  parts.push(block);
  if (after) parts.push({ id: newBlockId(), type: 'text', content: after });
  return [...blocks.slice(0, index), ...parts, ...blocks.slice(index + 1)];
}

/** Joins text blocks that end up next to each other (e.g. after removing the media between them). */
export function mergeAdjacentTextBlocks(blocks: ContentBlock[]): ContentBlock[] {
  const result: ContentBlock[] = [];
  for (const block of blocks) {
    const previous = result[result.length - 1];
    if (block.type === 'text' && previous?.type === 'text') {
      result[result.length - 1] = { ...previous, content: [previous.content.trimEnd(), block.content.trimStart()].filter(Boolean).join('\n\n') };
    } else result.push(block);
  }
  return result;
}
