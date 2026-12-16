import React, { useCallback } from 'react';
import { imageSource } from '../services/imageVariants';

export function ArtworkImage({ src, thumbnail = false, original = false, sizes = '(min-width: 1024px) 900px, 100vw', className, onLoad, ...props }: React.ImgHTMLAttributes<HTMLImageElement> & { src: string; thumbnail?: boolean; original?: boolean }) {
  const source = imageSource(src, thumbnail);
  const markLoaded = useCallback((node: HTMLImageElement | null) => {
    if (node?.complete && node.naturalWidth > 0) node.classList.add('is-loaded');
  }, [src]);
  return <img {...props} key={src} ref={markLoaded} className={`artwork-image ${className || ''}`} src={original ? source.original : source.src} srcSet={original ? undefined : source.srcSet} sizes={!original && source.srcSet ? sizes : undefined} width={props.width ?? source.width} height={props.height ?? source.height} decoding={props.decoding || 'async'} onLoad={event => { event.currentTarget.classList.add('is-loaded'); onLoad?.(event); }} />;
}
