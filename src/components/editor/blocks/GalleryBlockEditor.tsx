import React from 'react';
import type { ContentBlock, Entry, EntryImage, ImageGalleryBlock } from '../../../types';
import { uploadEntryImageToStorage } from '../../../services/mediaUploads';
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
  // ---------------- Handlers for Gallery Block ----------------
  const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);
    setUploadError(null);
    setUploadProgressMsg(`Uploading ${files.length} image(s)…`);

    const galleryBlock = block as ImageGalleryBlock;
    const newImages: EntryImage[] = [...(galleryBlock.images || [])];

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setUploadProgressMsg(`Uploading image ${i + 1} of ${files.length} (${file.name})…`);
        const uploaded = await uploadEntryImageToStorage(file, entryId);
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
                layout: e.target.value as 'stacked' | 'grid' | 'carousel',
                autoPlay: e.target.value === 'carousel' ? ((block as ImageGalleryBlock).autoPlay ?? true) : (block as ImageGalleryBlock).autoPlay,
              } as ImageGalleryBlock)
            }
            className="w-full p-2 border border-black/25 text-xs font-mono-quiet bg-white focus:outline-none focus:border-black"
          >
            <option value="stacked">Stacked (Single-column vertical)</option>
            <option value="grid">Grid (Two-column layout)</option>
            <option value="carousel">Slideshow (One image at a time)</option>
          </select>
        </div>
      {(block as ImageGalleryBlock).layout === 'carousel' && <div className="flex flex-wrap items-center gap-4 text-xs">
        <label className="flex gap-2 items-center"><input type="checkbox" checked={!!(block as ImageGalleryBlock).autoPlay} onChange={e=>onUpdateBlock({...block,autoPlay:e.target.checked} as ImageGalleryBlock)} />Auto play</label>
        <label className="flex gap-2 items-center">Seconds per image <input type="number" min={2} max={20} value={(block as ImageGalleryBlock).intervalSeconds || 5} onChange={e=>onUpdateBlock({...block,intervalSeconds:Math.min(20,Math.max(2,Number(e.target.value)||5))} as ImageGalleryBlock)} className="w-16 border border-black/25 p-1" /></label>
      </div>}

      </div>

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
      {(block as ImageGalleryBlock).images?.length > 0 ? (
        <div className="space-y-3 pt-2">
          {(block as ImageGalleryBlock).images.map((img, imgIdx) => (
            <div key={img.id || imgIdx} className="flex gap-4 p-3 border border-black/15 bg-black/[0.015] items-start">
              <img
                src={img.url}
                alt={img.alt || 'Gallery thumbnail'}
                className="w-20 h-20 object-cover border border-black/10 shrink-0 bg-white"
              />
              <div className="flex-1 space-y-2">
                <div className="flex justify-between items-center text-xs font-mono-quiet">
                  <span className="text-black/50 text-[10px]">Image {imgIdx + 1}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveGalleryImage(imgIdx, 'up')}
                      disabled={imgIdx === 0}
                      className="px-1.5 py-0.5 border border-black/20 disabled:opacity-20 text-[10px]"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      onClick={() => moveGalleryImage(imgIdx, 'down')}
                      disabled={imgIdx === (block as ImageGalleryBlock).images.length - 1}
                      className="px-1.5 py-0.5 border border-black/20 disabled:opacity-20 text-[10px]"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      onClick={() => removeGalleryImage(imgIdx)}
                      className="px-1.5 py-0.5 border border-red-200 text-red-700 text-[10px]"
                    >
                      ×
                    </button>
                  </div>
                </div>
                <FormattedField
                  label="Caption"
                  placeholder="Caption (select text for Title Style or Hyperlink)…"
                  value={img.caption || ''}
                  onChange={(val) => updateGalleryImage(imgIdx, 'caption', val)}
                  allEntries={allEntries}
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <div className="space-y-1">
                    <label className="block text-[10px] font-mono-quiet text-black/50">Alt text</label>
                    <input
                      type="text"
                      placeholder="Alt description for accessibility…"
                      value={img.alt || ''}
                      onChange={(e) => updateGalleryImage(imgIdx, 'alt', e.target.value)}
                      className="w-full p-1.5 border border-black/15 text-[11px] bg-white focus:outline-none"
                    />
                  </div>
                  <FormattedField
                    label="Photo credit"
                    placeholder="Photo credit…"
                    value={img.credit || ''}
                    onChange={(val) => updateGalleryImage(imgIdx, 'credit', val)}
                    allEntries={allEntries}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-xs font-editorial italic text-black/40 py-2">
          No images in this gallery yet. Click upload above to add documentation.
        </div>
      )}
    </div>
  );
}
