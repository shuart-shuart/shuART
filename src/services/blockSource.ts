import type { ContentBlock } from '../types';
import { htmlContentToText } from './htmlContent';

/**
 * Plain-text view of an entry's content. Text blocks appear as their text;
 * every other block appears as one marker line, e.g. `⟦#2 Gallery · 13 images⟧`.
 * The number refers to the block as it was when the view opened, so markers can
 * be cut, pasted or deleted to move or remove media.
 */
const MARKER = /^⟦#(\d+)\b[^⟧]*⟧$/;

export function blockMarkerLabel(block: ContentBlock): string {
  switch (block.type) {
    case 'image_gallery': return `Gallery · ${block.images?.length || 0} image${block.images?.length === 1 ? '' : 's'}${block.title ? ` · ${block.title}` : ''}`;
    case 'document_reader': return `Document · ${block.originalFileName || block.pdfFileName || block.title || 'PDF'}`;
    case 'video': return `Video · ${block.originalUrl || 'no link yet'}`;
    case 'bandcamp': return `Bandcamp · ${block.title || block.label || 'no player yet'}`;
    case 'website': return `Website · ${block.url || 'no address yet'}`;
    case 'html': { const text = htmlContentToText(block.content).replace(/\s+/g, ' ').trim(); return `HTML · ${text ? text.slice(0, 40) + (text.length > 40 ? '…' : '') : 'empty'}`; }
    case 'text': return 'Text';
  }
}

export function blocksToSource(blocks: ContentBlock[]): string {
  return blocks.map((block, index) => block.type === 'text' ? block.content.trim() : `⟦#${index + 1} ${blockMarkerLabel(block)}⟧`)
    .filter(Boolean).join('\n\n');
}

export interface SourceParse {
  blocks: ContentBlock[];
  /** Media from `base` whose marker is no longer in the text. */
  missing: ContentBlock[];
  /** Marker lines that do not refer to a block (unknown number, or used twice). */
  invalid: string[];
}

/** Rebuilds blocks from the plain-text view. `base` is the block list the view was opened with. */
export function sourceToBlocks(source: string, base: ContentBlock[]): SourceParse {
  const textIds = base.filter(block => block.type === 'text').map(block => block.id);
  const used = new Set<number>();
  const blocks: ContentBlock[] = [];
  const invalid: string[] = [];
  let lines: string[] = [];
  const flush = () => {
    const content = lines.join('\n').replace(/^\s*\n|\n\s*$/g, '').trim();
    lines = [];
    if (!content) return;
    const id = textIds.shift() || `block-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    blocks.push({ id, type: 'text', content });
  };
  for (const line of source.replace(/\r\n?/g, '\n').split('\n')) {
    const match = line.trim().match(MARKER);
    if (!match) { lines.push(line); continue; }
    const number = Number(match[1]);
    const block = base[number - 1];
    if (!block || block.type === 'text' || used.has(number)) { invalid.push(line.trim()); lines.push(line); continue; }
    flush();
    used.add(number);
    blocks.push(block);
  }
  flush();
  const missing = base.filter((block, index) => block.type !== 'text' && !used.has(index + 1));
  return { blocks, missing, invalid };
}
