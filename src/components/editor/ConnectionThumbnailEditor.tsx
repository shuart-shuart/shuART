import React from 'react';
import type { ContentBlock, Entry } from '../../types';
import { connectionImages, defaultConnectionCrop, resolveConnectionThumbnail } from '../../services/connectionThumbnail';
import { formattedTextToPlainText } from '../../services/formatting';
import { ConnectionThumbnail } from '../ConnectionThumbnail';

const cropControls = [
  { key: 'zoom', label: 'Zoom', min: 1, max: 3, step: 0.05 },
  { key: 'x', label: 'Horizontal position', min: 0, max: 100, step: 1 },
  { key: 'y', label: 'Vertical position', min: 0, max: 100, step: 1 },
] as const;

export function ConnectionThumbnailEditor({ blocks, selection, onChange }: {
  blocks: ContentBlock[];
  selection: Entry['connectionThumbnail'];
  onChange: (selection: Entry['connectionThumbnail']) => void;
}) {
  const images = connectionImages(blocks);
  const { image, crop } = resolveConnectionThumbnail(blocks, selection);
  return (
    <details className="border-y border-black/10 py-3">
      <summary className="cursor-pointer text-sm font-medium">Connection thumbnail</summary>
      <div className="space-y-4 pt-3">
        <p className="text-xs text-black/65">Choose the image other entries show when they link to this one. The crop only applies to connection cards.</p>
        {images.length ? (
          <>
            <div className="flex flex-wrap items-start gap-4">
              <div className="size-[84px] shrink-0 bg-[#f5f5f3] p-1.5" aria-label="Thumbnail preview">
                <ConnectionThumbnail image={image} crop={crop} />
              </div>
              <div className="min-w-0 flex-1 space-y-2">
                <button
                  type="button"
                  aria-pressed={!crop}
                  className="border border-black/15 px-2 py-1.5 text-xs aria-pressed:border-black"
                  onClick={() => onChange(undefined)}
                >
                  Automatic · first gallery image
                </button>
                <div aria-label="Gallery images" className="flex gap-2 overflow-x-auto p-1">
                  {images.map((option, index) => {
                    const label = formattedTextToPlainText(option.caption || option.alt);
                    return (
                      <button
                        key={option.id}
                        type="button"
                        aria-label={label ? `Image ${index + 1}: ${label}` : `Gallery image ${index + 1}`}
                        aria-pressed={Boolean(crop && image?.id === option.id)}
                        className="size-14 shrink-0 border border-black/15 bg-[#f5f5f3] p-1 aria-pressed:border-black aria-pressed:ring-1 aria-pressed:ring-black"
                        onClick={() => {
                          if (image?.id !== option.id || !crop) {
                            onChange({ imageId: option.id, crop: { ...defaultConnectionCrop } });
                          }
                        }}
                      >
                        <ConnectionThumbnail image={option} />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            {crop && image && (
              <div className="space-y-3">
                {cropControls.map(({ key, label, ...range }) => (
                  <label key={key} className="block space-y-1 text-xs">
                    <span className="block">{label}</span>
                    <input
                      type="range"
                      {...range}
                      className="block w-full max-w-sm"
                      value={crop[key]}
                      onChange={event => onChange({ imageId: image.id, crop: { ...crop, [key]: Number(event.target.value) } })}
                    />
                  </label>
                ))}
                <button type="button" className="text-xs underline" onClick={() => onChange({ imageId: image.id, crop: { ...defaultConnectionCrop } })}>
                  Reset crop
                </button>
              </div>
            )}
          </>
        ) : <p className="text-xs text-black/65">Add an image to a gallery in this entry to choose a thumbnail.</p>}
      </div>
    </details>
  );
}
