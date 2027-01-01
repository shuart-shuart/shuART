import React from 'react';
import type { BandcampBlock } from '../types';
import { BANDCAMP_SLIM_HEIGHT, bandcampEmbedUrl } from '../services/bandcampEmbed';
import { formattedTextToSpokenText, renderFormattedText } from '../services/formatting';

/** One slim Bandcamp player, with an optional label above it. */
export function BandcampPlayer({ block }: { block: BandcampBlock }) {
  const url = bandcampEmbedUrl(block.embed);
  if (!url) return null;
  return <figure className="mx-auto w-full max-w-[30rem] space-y-2">
    {block.label && <figcaption className="body-copy text-center italic font-semibold text-[#396f9d]">{renderFormattedText(block.label)}</figcaption>}
    <iframe
      src={url}
      title={[formattedTextToSpokenText(block.label), formattedTextToSpokenText(block.title)].filter(Boolean).join(': ') || 'Bandcamp player'}
      loading="lazy"
      style={{ height: BANDCAMP_SLIM_HEIGHT }}
      className="block w-full border-0"
    />
  </figure>;
}
