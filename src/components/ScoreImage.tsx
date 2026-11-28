import React from 'react';
import { ArtworkImage } from './ArtworkImage';
import type { EntryImage } from '../types';

// Store framing separately so the original upload can always be reframed.
export function ScoreImage({ image }: { image: EntryImage }) {
  const crop = image.crop;
  const position = `${crop?.x ?? 50}% ${crop?.y ?? 50}%`;
  return <div className="overflow-hidden w-full" style={crop ? { aspectRatio: crop.ratio } : undefined}>
    <ArtworkImage src={image.url} alt={image.alt || 'Annotated score'} loading="eager"
      sizes="(min-width: 1024px) 420px, 100vw" className={crop ? 'block w-full h-full object-cover' : 'block w-full h-auto'}
      style={crop ? { objectPosition: position, transform: `scale(${crop.zoom})`, transformOrigin: position } : undefined} />
  </div>;
}
