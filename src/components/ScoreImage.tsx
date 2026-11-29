import React from 'react';
import { ArtworkImage } from './ArtworkImage';
import type { EntryImage } from '../types';

// Store framing separately so the original upload can always be reframed.
export function ScoreImage({ image }: { image: EntryImage }) {
  const crop = { ratio: 3 / 2, zoom: 1, x: 50, y: 50, ...image.crop };
  const position = `${crop?.x ?? 50}% ${crop?.y ?? 50}%`;
  return <div className="overflow-hidden w-full" style={{ aspectRatio: 3 / 2 }}>
    <ArtworkImage src={image.url} alt={image.alt || 'Annotated score'} loading="eager" fetchPriority="high" decoding="sync"
      sizes="(min-width: 860px) 360px, calc(100vw - 40px)" className="block w-full h-full object-cover"
      style={{ objectPosition: position, transform: `scale(${crop.zoom})`, transformOrigin: position }} />
  </div>;
}
