import React from 'react';
import type { Entry, EntryImage } from '../types';
import { ArtworkImage } from './ArtworkImage';

export function ConnectionThumbnail({ image, crop, fallback }: {
  image?: EntryImage;
  crop?: NonNullable<Entry['connectionThumbnail']>['crop'];
  fallback?: React.ReactNode;
}) {
  const position = crop ? `${crop.x}% ${crop.y}%` : undefined;
  return (
    <span className="flex h-full w-full items-center justify-center overflow-hidden">
      {image ? (
        <ArtworkImage
          thumbnail
          src={image.url}
          alt=""
          loading="lazy"
          className={`block h-full w-full ${crop ? 'object-cover' : 'object-contain'}`}
          style={crop ? { objectPosition: position, transformOrigin: position, transform: `scale(${crop.zoom})` } : undefined}
        />
      ) : fallback}
    </span>
  );
}
