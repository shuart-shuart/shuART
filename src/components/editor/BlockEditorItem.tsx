import { BodyTextEditor } from './BodyTextEditor';
import { WebsiteEmbed } from '../WebsiteEmbed';
import { BandcampPlayer } from '../BandcampPlayer';
import { bandcampEmbedUrl } from '../../services/bandcampEmbed';
import { websiteEmbedUrl } from '../../services/websiteEmbed';
import React, { useState } from 'react';
import {
  ContentBlock,
  ImageGalleryBlock,
  DocumentReaderBlock,
  VideoBlock,
  Entry,
} from '../../types';
import { FormattedField } from './FormattedField';
import { GalleryBlockEditor } from './blocks/GalleryBlockEditor';
import { DocumentBlockEditor } from './blocks/DocumentBlockEditor';
import { VideoBlockEditor } from './blocks/VideoBlockEditor';
import type { BlockUploadState } from './blocks/uploadState';

interface BlockEditorItemProps {
  block: ContentBlock;
  index: number;
  totalBlocks: number;
  entryId: string;
  allEntries?: Entry[];
  onUpdateBlock: (updated: ContentBlock) => void;
  onMoveBlock: (index: number, direction: 'up' | 'down') => void;
  onRemoveBlock: (index: number) => void;
  /** Extra controls for a text block's toolbar (Insert here). */
  textToolbarExtra?: React.ReactNode;
}

export const BlockEditorItem: React.FC<BlockEditorItemProps> = ({
  block,
  index,
  totalBlocks,
  entryId,
  allEntries = [],
  onUpdateBlock,
  onMoveBlock,
  onRemoveBlock,
  textToolbarExtra,
}) => {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadProgressMsg, setUploadProgressMsg] = useState<string | null>(null);

  const upload: BlockUploadState = { isUploading, setIsUploading, setUploadError, setUploadProgressMsg };

  return (
    <div className="border border-black/20 bg-white p-5 space-y-4 font-sans relative shadow-2xs">
      {/* Block Header with Type Badge, Reorder, Remove */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/10 pb-3">
        <div className="flex items-center gap-2">
          <span className="font-mono-quiet text-[11px] uppercase tracking-wider px-2 py-0.5 bg-black text-white font-medium">
            Block {index + 1}: {block.type.replace('_', ' ')}
          </span>
          <span className="text-xs font-mono-quiet text-black/50">
            {block.type === 'text' && 'Prose & [[wikilinks]]'}
            {block.type === 'image_gallery' && `${(block as ImageGalleryBlock).images?.length || 0} image${(block as ImageGalleryBlock).images?.length === 1 ? '' : 's'}`}
            {block.type === 'document_reader' &&
              ((block as DocumentReaderBlock).sourceType === 'pdf'
                ? 'PDF Document'
                : `${(block as DocumentReaderBlock).pages?.length || 0} pages`)}
            {block.type === 'video' && ((block as VideoBlock).provider ? `${(block as VideoBlock).provider}` : 'Video embed')}
          </span>
        </div>

        <div className="flex items-center gap-1.5 font-mono-quiet text-xs">
          <button
            type="button"
            onClick={() => onMoveBlock(index, 'up')}
            disabled={index === 0}
            className="px-2 py-0.5 border border-black/20 disabled:text-black/20 hover:border-black"
            title="Move block up"
          >
            ↑
          </button>
          <button
            type="button"
            onClick={() => onMoveBlock(index, 'down')}
            disabled={index === totalBlocks - 1}
            className="px-2 py-0.5 border border-black/20 disabled:text-black/20 hover:border-black"
            title="Move block down"
          >
            ↓
          </button>
          <button
            type="button"
            onClick={() => onRemoveBlock(index)}
            className="px-2.5 py-0.5 border border-red-300 text-red-700 hover:bg-red-50 text-[11px]"
            title="Remove block"
          >
            × Remove
          </button>
        </div>
      </div>

      {/* Progress & Error Notices */}
      {isUploading && (
        <div className="p-2.5 bg-black/[0.03] border border-black/10 text-xs font-mono-quiet text-black animate-pulse">
          {uploadProgressMsg || 'Uploading…'}
        </div>
      )}
      {uploadError && (
        <div className="p-2.5 bg-red-50 border border-red-200 text-xs font-mono-quiet text-red-800">
          {uploadError}
        </div>
      )}

      {/* ---------------- 1. TEXT BLOCK EDITOR ---------------- */}
      {(block.type === 'text'||block.type === 'html')&&<BodyTextEditor block={block} entries={allEntries} toolbarExtra={block.type === 'text' ? textToolbarExtra : undefined} onChange={onUpdateBlock}/>}

      {block.type === 'website' && <div className="space-y-4">
        <FormattedField label="Website title" value={block.title || ''} onChange={title => onUpdateBlock({ ...block, title })} allEntries={allEntries} />
        <label className="block text-xs space-y-2">Website URL
          <input type="text" required value={block.url} onChange={event => { const url = event.target.value; event.currentTarget.setCustomValidity(url.trim() && !websiteEmbedUrl(url) ? 'Enter an HTTPS website URL or a path beginning with /.' : ''); onUpdateBlock({ ...block, url }); }} className="w-full border border-black/25 p-2 text-sm" placeholder="https://… or /archives/dingdongbeep/" aria-invalid={!!block.url && !websiteEmbedUrl(block.url)} />
        </label>
        {block.url && !websiteEmbedUrl(block.url) && <p role="alert" className="text-xs text-red-700">Use an HTTPS website address or a path beginning with /. Paste the URL, rather than iframe code.</p>}
        <FormattedField label="Caption / archive date" value={block.caption || ''} onChange={caption => onUpdateBlock({ ...block, caption })} allEntries={allEntries} multiline rows={2} />
        <div className="flex flex-wrap gap-5 items-center text-xs">
          <span>Preview proportions: 3:2</span>
          <label className="flex items-center gap-2"><input type="checkbox" checked={block.clickToLoad !== false} onChange={event => onUpdateBlock({ ...block, clickToLoad: event.target.checked })} />Load only when clicked</label>
        </div>
        <p className="text-xs text-black/60">Use the published website or Wayback capture URL. Some sites block embedding; an “open here” link stays visible. Sound starts after interacting with the embedded page.</p>
        <details><summary className="cursor-pointer text-xs">Preview website</summary><div className="mt-3"><WebsiteEmbed block={block} /></div></details>
      </div>}

      {block.type === 'bandcamp' && <div className="space-y-4">
        <FormattedField label="Title beside the player" value={block.label || ''} onChange={label => onUpdateBlock({ ...block, label })} allEntries={allEntries} />
        <FormattedField label="Extra description (for search and screen readers, optional)" value={block.title || ''} onChange={title => onUpdateBlock({ ...block, title })} allEntries={allEntries} />
        <label className="block text-xs space-y-2">Bandcamp embed code
          <textarea rows={3} value={block.embed} onChange={event => onUpdateBlock({ ...block, embed: event.target.value })} className="w-full border border-black/25 p-2 text-sm" placeholder="On Bandcamp: Share / Embed → Embed this track → copy the code" aria-invalid={!!block.embed.trim() && !bandcampEmbedUrl(block.embed)} />
        </label>
        {block.embed.trim() && !bandcampEmbedUrl(block.embed) && <p role="alert" className="text-xs text-red-700">Paste the code from Share / Embed on Bandcamp. The page address on its own does not contain the player.</p>}
        {bandcampEmbedUrl(block.embed) && <BandcampPlayer block={block} />}
      </div>}

      {/* ---------------- 2. IMAGE GALLERY BLOCK EDITOR ---------------- */}
      {block.type === 'image_gallery' && <GalleryBlockEditor block={block} entryId={entryId} allEntries={allEntries} onUpdateBlock={onUpdateBlock} upload={upload} />}

      {/* ---------------- 3. DOCUMENT READER BLOCK EDITOR ---------------- */}
      {block.type === 'document_reader' && <DocumentBlockEditor block={block} entryId={entryId} allEntries={allEntries} onUpdateBlock={onUpdateBlock} upload={upload} />}

      {/* ---------------- 4. VIDEO EMBED BLOCK EDITOR ---------------- */}
      {block.type === 'video' && <VideoBlockEditor block={block} entryId={entryId} allEntries={allEntries} onUpdateBlock={onUpdateBlock} upload={upload} />}
    </div>
  );
};
