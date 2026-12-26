import React, { useState } from 'react';
import type { ContentBlock, Entry, EntryImage, ImageGalleryBlock } from '../../../types';
import { uploadEntryImageToStorage } from '../../../services/mediaUploads';
import { usesConsistentImageHeights } from '../../../services/galleryFraming';
import { FormattedField } from '../FormattedField';
import type { BlockUploadState } from './uploadState';

interface Props {
  block: ImageGalleryBlock;
  entryId: string;
  allEntries: Entry[];
  onUpdateBlock: (updated: ContentBlock) => void;
  upload: BlockUploadState;
}

/** Editor for an image gallery block: uploads, order, captions and layout. */
export function GalleryBlockEditor({ block, entryId, allEntries, onUpdateBlock, upload }: Props) {
  const { isUploading, setIsUploading, setUploadError, setUploadProgressMsg } = upload;
  // Images show as compact rows; Edit expands one to its caption, alt text and credit.
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const toggleExpanded = (key: string) => setExpanded(current => { const next = new Set(current); if (next.has(key)) next.delete(key); else next.add(key); return next; });
  const missingAlt = (block as ImageGalleryBlock).images?.filter(image => !image.alt?.trim() && image.caption?.trim()) || [];
  const plainCaption = (text: string) => text.replace(/\[\/?[a-z]+[^\]]*\]/gi, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').trim();
  const fillAltFromCaptions = () => {
    const galleryBlock = block as ImageGalleryBlock;
    onUpdateBlock({ ...galleryBlock, images: galleryBlock.images.map(image => !image.alt?.trim() && image.caption?.trim() ? { ...image, alt: plainCaption(image.caption) } : image) });
  };
  const applyCreditToAll = (credit: string) => {
    const galleryBlock = block as ImageGalleryBlock;
    if (!window.confirm(`Set the photo credit of all ${galleryBlock.images.length} images to “${credit}”?`)) return;
    onUpdateBlock({ ...galleryBlock, images: galleryBlock.images.map(image => ({ ...image, credit })) });
  };
  // ---------------- Handlers for Gallery Block ----------------
  const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);
    setUploadError(null);
    setUploadProgressMsg(`Uploading ${files.length} image(s)…`);

    const galleryBlock = block as ImageGalleryBlock;
    const newImages: EntryImage[] = [...(galleryBlock.images || [])];
    const credits = [...new Set((galleryBlock.images || []).map(image => image.credit || ''))];
    const sharedCredit = credits.length === 1 ? credits[0] : '';

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setUploadProgressMsg(`Uploading image ${i + 1} of ${files.length} (${file.name})…`);
        const uploaded = await uploadEntryImageToStorage(file, entryId);
        // New images take the gallery's credit when all existing images share one.
        if (sharedCredit && !uploaded.credit) uploaded.credit = sharedCredit;
        newImages.push(uploaded);
      }
      onUpdateBlock({
        ...galleryBlock,
        images: newImages,
      });
      setUploadProgressMsg(null);
    } catch (err: any) {
      setUploadError('Failed to upload image: ' + (err.message || String(err)));
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const moveGalleryImage = (imgIdx: number, dir: 'up' | 'down') => {
    const galleryBlock = block as ImageGalleryBlock;
    const imgs = [...galleryBlock.images];
    const targetIdx = dir === 'up' ? imgIdx - 1 : imgIdx + 1;
    if (targetIdx < 0 || targetIdx >= imgs.length) return;
    const temp = imgs[imgIdx];
    imgs[imgIdx] = imgs[targetIdx];
    imgs[targetIdx] = temp;
    onUpdateBlock({ ...galleryBlock, images: imgs });
  };

  const removeGalleryImage = (imgIdx: number) => {
    const galleryBlock = block as ImageGalleryBlock;
    const imgs = galleryBlock.images.filter((_, i) => i !== imgIdx);
    onUpdateBlock({ ...galleryBlock, images: imgs });
  };

  const updateGalleryImage = (imgIdx: number, field: keyof EntryImage, val: string) => {
    const galleryBlock = block as ImageGalleryBlock;
    const imgs = galleryBlock.images.map((img, i) => (i === imgIdx ? { ...img, [field]: val } : img));
    onUpdateBlock({ ...galleryBlock, images: imgs });
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-[11px] font-mono-quiet text-black/60">
            Gallery Title (Optional)
          </label>
          <input
            type="text"
            value={(block as ImageGalleryBlock).title || ''}
            onChange={(e) => onUpdateBlock({ ...block, title: e.target.value } as ImageGalleryBlock)}
            placeholder="e.g. Installation documentation or Paper studies"
            className="w-full p-2 border border-black/25 text-xs font-sans focus:outline-none focus:border-black"
          />
        </div>
        <div>
          <label className="block text-[11px] font-mono-quiet text-black/60">
            Display Layout
          </label>
          <select
            value={(block as ImageGalleryBlock).layout || 'stacked'}
            onChange={(e) =>
              onUpdateBlock({
                ...block,
                layout: e.target.value as ImageGalleryBlock['layout'],
                autoPlay: e.target.value === 'carousel' ? ((block as ImageGalleryBlock).autoPlay ?? true) : (block as ImageGalleryBlock).autoPlay,
              } as ImageGalleryBlock)
            }
            className="w-full p-2 border border-black/25 text-xs font-mono-quiet bg-white focus:outline-none focus:border-black"
          >
            <option value="stacked">Stacked (Single-column vertical)</option>
            <option value="grid">Grid (Two-column layout)</option>
            <option value="grid-3">Grid (Three columns; two on tablet, one on mobile)</option>
            <option value="carousel">Slideshow (One image at a time)</option>
          </select>
        </div>
      {(block as ImageGalleryBlock).layout === 'carousel' && <div className="flex flex-wrap items-center gap-4 text-xs">
        <label className="flex gap-2 items-center"><input type="checkbox" checked={!!(block as ImageGalleryBlock).autoPlay} onChange={e=>onUpdateBlock({...block,autoPlay:e.target.checked} as ImageGalleryBlock)} />Auto play</label>
        <label className="flex gap-2 items-center">Seconds per image <input type="number" min={2} max={20} value={(block as ImageGalleryBlock).intervalSeconds || 5} onChange={e=>onUpdateBlock({...block,intervalSeconds:Math.min(20,Math.max(2,Number(e.target.value)||5))} as ImageGalleryBlock)} className="w-16 border border-black/25 p-1" /></label>
      </div>}

      </div>

      {(block.layout === 'grid' || block.layout === 'grid-3') && <label className="flex items-center gap-2 text-xs">
        <input type="checkbox" checked={usesConsistentImageHeights(block)} onChange={event => onUpdateBlock({ ...block, equalImageHeights: event.target.checked })} />
        Consistent image heights in grids
      </label>}

      <label className="flex items-center gap-2 text-xs">
        <input type="checkbox" checked={!!(block as ImageGalleryBlock).showOutline} onChange={event => onUpdateBlock({ ...block, showOutline: event.target.checked } as ImageGalleryBlock)} />
        Grey outlines around images
      </label>

      {/* Upload Button */}
      <div>
        <label className="inline-flex items-center px-4 py-2 border border-black text-xs font-mono-quiet cursor-pointer hover:bg-black hover:text-white transition-colors">
          <span>+ Upload Documentation Images</span>
          <input
            type="file"
            multiple
            accept="image/*"
            onChange={handleGalleryUpload}
            disabled={isUploading}
            className="hidden"
          />
        </label>
      </div>

      {/* Images List */}
      {missingAlt.length > 0 && <p className="text-[11px] text-black/60">
        {missingAlt.length} image{missingAlt.length === 1 ? ' has' : 's have'} a caption but no alt text (the description screen readers and search engines use).{' '}
        <button type="button" onClick={fillAltFromCaptions} className="underline decoration-dotted">Use captions as alt text</button>
      </p>}
      {(block as ImageGalleryBlock).images?.length > 0 ? (
        <ol className="pt-2 border border-black/15 divide-y divide-black/10 bg-white">
          {(block as ImageGalleryBlock).images.map((img, imgIdx) => {
            const total = (block as ImageGalleryBlock).images.length;
            const open = expanded.has(img.id || String(imgIdx));
            const key = img.id || String(imgIdx);
            const plain = (text?: string) => (text || '').replace(/\[\/?[a-z]+[^\]]*\]/gi, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').trim();
            return (
            <li key={key} className={open ? 'bg-black/[0.015]' : ''}>
              <div className="flex items-center gap-3 p-2">
                <img src={img.url} alt="" className="w-12 h-12 object-cover border border-black/10 shrink-0 bg-white" />
                <button type="button" onClick={() => toggleExpanded(key)} aria-expanded={open} className="flex-1 min-w-0 text-left">
                  <span className="block text-xs truncate">{plain(img.caption) || <span className="text-black/40">No caption</span>}</span>
                  <span className="block text-[11px] text-black/50 truncate">
                    {img.credit ? `Photo: ${plain(img.credit)}` : 'No credit'}
                    {!img.alt?.trim() && <span className="ml-2 text-amber-700">· no alt text</span>}
                  </span>
                </button>
                <div className="flex items-center gap-1 text-[10px] font-mono-quiet shrink-0">
                  <button type="button" onClick={() => toggleExpanded(key)} className="px-2 py-0.5 border border-black/20">{open ? 'Done' : 'Edit'}</button>
                  <button type="button" aria-label={`Move image ${imgIdx + 1} up`} onClick={() => moveGalleryImage(imgIdx, 'up')} disabled={imgIdx === 0} className="px-1.5 py-0.5 border border-black/20 disabled:opacity-20">↑</button>
                  <button type="button" aria-label={`Move image ${imgIdx + 1} down`} onClick={() => moveGalleryImage(imgIdx, 'down')} disabled={imgIdx === total - 1} className="px-1.5 py-0.5 border border-black/20 disabled:opacity-20">↓</button>
                  <button type="button" aria-label={`Remove image ${imgIdx + 1}`} onClick={() => { if (window.confirm(`Remove image ${imgIdx + 1} from this gallery?`)) removeGalleryImage(imgIdx); }} className="px-1.5 py-0.5 border border-red-200 text-red-700">×</button>
                </div>
              </div>
              {open && <div className="px-3 pb-3 space-y-2">
                {img.crop && <button type="button" className="text-[11px] underline decoration-dotted"
                  onClick={() => onUpdateBlock({ ...block, images: block.images.map((image, index) => index === imgIdx ? { ...image, crop: null } : image) })}>
                  Reset crop to original scan
                </button>}
                <FormattedField
                  label="Caption"
                  placeholder="Caption (select text for Title Style or Hyperlink)…"
                  value={img.caption || ''}
                  onChange={(val) => updateGalleryImage(imgIdx, 'caption', val)}
                  allEntries={allEntries}
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <div className="space-y-1">
                    <label className="block text-[10px] font-mono-quiet text-black/50">Alt text (describes the image for screen readers)
                    <input
                      type="text"
                      placeholder="Alt description for accessibility…"
                      value={img.alt || ''}
                      onChange={(e) => updateGalleryImage(imgIdx, 'alt', e.target.value)}
                      className="mt-1 w-full p-1.5 border border-black/15 text-[11px] bg-white focus:outline-none"
                    /></label>
                  </div>
                  <div className="space-y-1">
                    <FormattedField
                      label="Photo credit"
                      placeholder="Photo credit…"
                      value={img.credit || ''}
                      onChange={(val) => updateGalleryImage(imgIdx, 'credit', val)}
                      allEntries={allEntries}
                    />
                    {total > 1 && img.credit?.trim() && (block as ImageGalleryBlock).images.some(other => other.credit !== img.credit) &&
                      <button type="button" onClick={() => applyCreditToAll(img.credit!)} className="text-[11px] underline decoration-dotted">Use this credit for all {total} images</button>}
                  </div>
                </div>
              </div>}
            </li>);
          })}
        </ol>
      ) : (
        <div className="text-xs font-editorial italic text-black/40 py-2">
          No images in this gallery yet. Click upload above to add documentation.
        </div>
      )}
    </div>
  );
}

