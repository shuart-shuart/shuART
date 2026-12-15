import React from 'react';
import type { ContentBlock, Entry, VideoBlock } from '../../../types';
import { parseVideoUrl } from '../../../services/videoEmbed';
import { videoAspectRatio, videoFrameStyle } from '../../../services/videoAspectRatio';
import { FormattedField } from '../FormattedField';
import type { BlockUploadState } from './uploadState';

interface Props {
  block: VideoBlock;
  entryId: string;
  allEntries: Entry[];
  onUpdateBlock: (updated: ContentBlock) => void;
  upload: BlockUploadState;
}

/** Editor for a video block: provider URL, captions and embed preview. */
export function VideoBlockEditor({ block, entryId, allEntries, onUpdateBlock, upload }: Props) {
  const { isUploading, setIsUploading, setUploadError, setUploadProgressMsg } = upload;
  // ---------------- Handlers for Video Block ----------------
  const handleVideoUrlChange = (url: string) => {
    const videoBlock = block as VideoBlock;
    const parsed = parseVideoUrl(url);

    if (parsed) {
      setUploadError(null);
      onUpdateBlock({
        ...videoBlock,
        originalUrl: url,
        embedUrl: parsed.embedUrl,
        provider: parsed.provider,
      });
    } else {
      onUpdateBlock({
        ...videoBlock,
        originalUrl: url,
      });
      if (url.trim()) {
        setUploadError(
          'Please enter a supported video URL from Vimeo, YouTube, or Google Drive. Raw HTML embed tags are not accepted.'
        );
      } else {
        setUploadError(null);
      }
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-[11px] font-mono-quiet text-black/60">
          Video URL (Vimeo, YouTube, or Google Drive) *
        </label>
        <input
          type="text"
          value={(block as VideoBlock).originalUrl || ''}
          onChange={(e) => handleVideoUrlChange(e.target.value)}
          placeholder="e.g. https://vimeo.com/... or https://youtu.be/... or https://drive.google.com/file/d/.../view"
          className="w-full p-2 border border-black/25 text-xs font-mono-quiet bg-white focus:outline-none focus:border-black"
          required
        />
        <p className="text-[10px] font-mono-quiet text-black/40 pt-1">
          Supports: YouTube (watch, youtu.be, shorts), Vimeo, and Google Drive links. Arbitrary HTML embed code is rejected for security.
        </p>
      </div>

      <label className="block text-xs font-mono-quiet text-black/65">
        Video proportions (width:height)
        <input type="text" value={(block as VideoBlock).aspectRatio || ''}
          onChange={event => onUpdateBlock({ ...block, aspectRatio: event.target.value } as VideoBlock)}
          placeholder="Auto · e.g. 1920:1080, 4:3, 9:16"
          pattern="[0-9]+([.][0-9]+)? *[:/] *[0-9]+([.][0-9]+)?"
          className="mt-1 w-full p-2 border border-black/25 text-xs bg-white" />
        <span className="block pt-1">Leave empty for 16:9, or 9:16 for YouTube Shorts. Enter the original video dimensions for an exact fit.</span>
      </label>

      <div className="space-y-3">
        <FormattedField
          label="Video Title (Optional)"
          value={(block as VideoBlock).title || ''}
          onChange={(val) => onUpdateBlock({ ...block, title: val } as VideoBlock)}
          placeholder="Video title…"
          allEntries={allEntries}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormattedField
            label="Caption (Optional)"
            value={(block as VideoBlock).caption || ''}
            onChange={(val) => onUpdateBlock({ ...block, caption: val } as VideoBlock)}
            placeholder="Brief caption…"
            allEntries={allEntries}
          />
          <FormattedField
            label="Credit / Camera (Optional)"
            value={(block as VideoBlock).credit || ''}
            onChange={(val) => onUpdateBlock({ ...block, credit: val } as VideoBlock)}
            placeholder="Documentation credit…"
            allEntries={allEntries}
          />
        </div>
      </div>

      {/* Embed Preview */}
      {(block as VideoBlock).embedUrl && (
        <div className="p-3 border border-black/15 bg-black/[0.015] space-y-2">
          <div className="text-[10px] font-mono-quiet uppercase text-black/40 tracking-wider flex items-center justify-between">
            <span>Embed Preview ({(block as VideoBlock).provider})</span>
            <span className="text-emerald-700">Valid URL</span>
          </div>
          <div style={videoFrameStyle(videoAspectRatio(block as VideoBlock))} className="relative max-w-md bg-white overflow-hidden">
            <iframe
              src={(block as VideoBlock).embedUrl}
              title="Editor preview"
              className="absolute inset-0 w-full h-full border-0"
              allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
            />
          </div>
          {(block as VideoBlock).provider === 'google_drive' && (
            <p className="text-[10px] font-mono-quiet text-black/50">
              Note: Remember to configure Google Drive permissions to "Anyone with the link can view".
            </p>
          )}
        </div>
      )}
    </div>
  );
}
