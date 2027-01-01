import React from 'react';
import type { EntryImage } from '../types';
import { imageSource } from '../services/imageVariants';
import { ArtworkImage } from './ArtworkImage';

function framing(image: EntryImage) {
  const crop = image.crop;
  return crop && Number.isFinite(crop.ratio) && crop.ratio >= 0.1 && crop.ratio <= 10
    && Number.isFinite(crop.zoom) && crop.zoom >= 1 && crop.zoom <= 3
    && Number.isFinite(crop.x) && crop.x >= 0 && crop.x <= 100
    && Number.isFinite(crop.y) && crop.y >= 0 && crop.y <= 100 ? crop : undefined;
}

export function galleryImageRatio(image: EntryImage): number {
  const crop = framing(image);
  const source = imageSource(image.url);
  return crop?.ratio || (source.width && source.height ? source.width / source.height : 1.6);
}

/** Reversible framing: the uploaded scan and the lightbox original stay intact. */
export function GalleryArtwork({ image, alt, uniformRatio, outline = false }: {
  image: EntryImage; alt: string; uniformRatio?: number; outline?: boolean;
}) {
  const crop = framing(image);
  if (!crop && !uniformRatio) return <ArtworkImage src={image.url} alt={alt} loading="lazy"
    className={`blend-artwork mx-auto w-auto max-w-full h-auto object-contain max-h-[70vh] hover:opacity-95${outline ? ' border border-black/20' : ''}`} />;
  const ratio = galleryImageRatio(image);
  const position = `${crop?.x ?? 50}% ${crop?.y ?? 50}%`;
  const artwork = <span data-gallery-crop={crop ? 'true' : undefined}
    className={`relative block mx-auto overflow-hidden shrink-0${outline ? ' border border-black/20' : ''}`}
    style={uniformRatio ? { height: '100%', aspectRatio: String(ratio), maxWidth: '100%' }
      : { width: `min(100%, ${70 * ratio}vh)`, aspectRatio: String(ratio) }}>
    <ArtworkImage src={image.url} alt={alt} loading="lazy" className="blend-artwork block w-full h-full object-cover hover:opacity-95"
      style={{ objectPosition: position, transformOrigin: position, transform: `scale(${crop?.zoom ?? 1})` }} />
  </span>;
  return uniformRatio ? <span data-gallery-uniform-frame="true" className="gallery-uniform-frame flex w-full items-center justify-center"
    style={{ '--frame-ratio': String(uniformRatio), '--phone-frame-ratio': String(Math.max(0.8, ratio)) } as React.CSSProperties}>{artwork}</span> : artwork;
}
