import React from 'react';
import type { ContentBlock, Entry } from '../../../types';
import { renderFormattedText } from '../../../services/formatting';
import { chineseText } from '../../../services/chineseText';
import { HtmlContent } from '../../HtmlContent';
import { blockMarkerLabel } from '../../../services/blockSource';

/** Live preview beside the plain-text view: text rendered as on the site, media as compact cards. */
export function PlainTextPreview({ blocks, allEntries }: { blocks: ContentBlock[]; allEntries: Entry[] }) {
  const render = (text: string) => chineseText(renderFormattedText(text, { allEntries }));
  return (
    <div aria-label="Preview of the content" className="border border-black/15 bg-white p-4 space-y-5 text-sm leading-[1.6] text-black/90 max-h-[70vh] overflow-y-auto">
      {blocks.length === 0 && <p className="text-xs text-black/40 italic">Nothing to preview yet.</p>}
      {blocks.map((block, index) => {
        if (block.type === 'text') return <section key={block.id} className="space-y-4">
          {block.content.split('\n\n').map((paragraph, i) => {
            if (!paragraph.trim()) return null;
            if (paragraph.trim().startsWith('- ')) return <ul key={i} className="list-disc pl-5 space-y-1">
              {paragraph.split('\n').filter(line => line.trim().startsWith('- ')).map((line, j) => <li key={j}>{render(line.replace(/^\s*- /, ''))}</li>)}
            </ul>;
            return <p key={i} className="whitespace-pre-line">{render(paragraph)}</p>;
          })}
        </section>;
        if (block.type === 'html') return <section key={block.id}><HtmlContent content={block.content} /></section>;
        const label = <p className="text-[11px] font-mono-quiet text-black/50">#{index + 1} · {blockMarkerLabel(block)}</p>;
        if (block.type === 'image_gallery') return <figure key={block.id} className="border border-black/10 p-2 space-y-1.5">
          {label}
          <div className="flex gap-1.5 overflow-hidden">{block.images.slice(0, 6).map(image => <img key={image.id} src={image.url} alt="" className="h-16 w-16 object-cover bg-black/5" />)}
            {block.images.length > 6 && <span className="self-center text-[11px] text-black/50">+{block.images.length - 6}</span>}</div>
        </figure>;
        return <div key={block.id} className="border border-black/10 bg-black/[0.02] p-2">{label}</div>;
      })}
    </div>
  );
}
