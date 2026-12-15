import manifest from '../data/imageVariants.json';
import deployedMedia from '../data/deployedMedia.json';
import { publicAssetUrl } from './publicAssetUrl';

interface ImageVariant { animated?: boolean; width: number; height: number; thumbnail: string; thumbnailWidth: number; display: string; displayWidth: number }
const variants = manifest as Record<string, ImageVariant>;
const otherDeployed = new Set<string>(deployedMedia);

export function mediaFileName(url: string): string | null {
  try {
    const value = new URL(url, 'https://shuart-shuart.github.io/shuART/');
    const local = url.startsWith('/') || value.origin === 'https://shuart-shuart.github.io' || value.origin === 'https://raw.githubusercontent.com';
    if (value.origin === 'https://raw.githubusercontent.com' && !value.pathname.startsWith('/shuart-shuart/shuART/main/public/media/')) return null;
    const match = value.pathname.match(/(?:\/media\/|\/shuART\/media\/|\/shuart-shuart\/shuART\/main\/public\/media\/)([^/]+)$/);
    return local && match ? decodeURIComponent(match[1]) : null;
  } catch { return null; }
}

/** Files the last build deployed are served from the site; newer uploads keep their GitHub raw URL until the next deploy. */
function isDeployed(name: string, url: string) {
  return Boolean(variants[name]) || otherDeployed.has(name) || url.startsWith('/');
}

/** URL for any archive media file (images, PDFs, SVGs), preferring the site's own copy. */
export function siteMediaUrl(url: string): string;
export function siteMediaUrl(url: string | undefined): string | undefined;
export function siteMediaUrl(url: string | undefined) {
  if (!url) return url;
  const name = mediaFileName(url);
  return name && isDeployed(name, url) ? publicAssetUrl(`/media/${encodeURIComponent(name)}`) : publicAssetUrl(url);
}

export function imageSource(url: string, thumbnail = false) {
  const name = mediaFileName(url);
  const variant = name ? variants[name] : undefined;
  const original = siteMediaUrl(url);
  if (!variant) return { src: original, original };
  const display = publicAssetUrl(variant.display)!;
  const small = publicAssetUrl(variant.thumbnail)!;
  return {
    src: thumbnail ? small : display,
    srcSet: thumbnail || variant.animated ? undefined : [...new Map([[variant.thumbnailWidth, small], [variant.displayWidth, display]]).entries()].map(([width, src]) => `${src} ${width}w`).join(', '),
    width: variant.width, height: variant.height, original,
  };
}
