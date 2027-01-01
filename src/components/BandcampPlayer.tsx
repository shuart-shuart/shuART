import React from 'react';
import type { BandcampBlock } from '../types';
import { BANDCAMP_ART_SIZE, bandcampEmbedUrl } from '../services/bandcampEmbed';
import { formattedTextToSpokenText, renderFormattedText } from '../services/formatting';

/**
 * Cover art with a play button, and the full title beside it. Bandcamp draws
 * the player at twice the shown size, then it is scaled down, so its play
 * button stays in proportion to the small cover.
 */
export function BandcampPlayer({ block }: { block: BandcampBlock }) {
  const url = bandcampEmbedUrl(block.embed);
  if (!url) return null;
  const caption = block.label || block.title;
  return <figure className="-my-5 mx-auto flex w-full max-w-[30rem] items-center gap-4">
    <div className="shrink-0 overflow-hidden" style={{ width: BANDCAMP_ART_SIZE, height: BANDCAMP_ART_SIZE }}>
      <iframe
        src={url}
        title={[formattedTextToSpokenText(block.label), formattedTextToSpokenText(block.title)].filter(Boolean).join(': ') || 'Bandcamp player'}
        loading="lazy"
        style={{ width: BANDCAMP_ART_SIZE * 2, height: BANDCAMP_ART_SIZE * 2, maxWidth: 'none', transform: 'scale(0.5)', transformOrigin: '0 0' }}
        className="block border-0"
      />
    </div>
    {caption && <figcaption className="body-copy min-w-0 text-[#396f9d]">{renderFormattedText(caption)}</figcaption>}
  </figure>;
}
