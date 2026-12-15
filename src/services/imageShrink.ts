/**
 * Photos over the upload limit are scaled down and re-compressed in the browser
 * (no server involved) until they fit. JPEG for photos; WebP when the image has
 * transparency. Animated GIFs are left alone (re-encoding would drop the animation).
 */
const SHRINKABLE = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);

export function canShrink(file: File): boolean {
  return SHRINKABLE.has(file.type);
}

async function hasTransparency(bitmap: ImageBitmap): Promise<boolean> {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size; canvas.height = size;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return false;
  context.drawImage(bitmap, 0, 0, size, size);
  const data = context.getImageData(0, 0, size, size).data;
  for (let i = 3; i < data.length; i += 4) if (data[i] < 250) return true;
  return false;
}

function encode(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise(resolve => canvas.toBlob(resolve, type, quality));
}

/** Returns a file under `maxBytes`, or throws if the image cannot be made small enough. */
export async function shrinkImageToLimit(file: File, maxBytes: number): Promise<File> {
  if (file.size <= maxBytes || !canShrink(file)) return file;
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions);
  try {
    const type = file.type === 'image/jpeg' ? 'image/jpeg' : (await hasTransparency(bitmap)) ? 'image/webp' : 'image/jpeg';
    let longest = Math.min(Math.max(bitmap.width, bitmap.height), 3000);
    const canvas = document.createElement('canvas');
    for (let attempt = 0; attempt < 8; attempt++) {
      const scale = longest / Math.max(bitmap.width, bitmap.height);
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext('2d');
      if (!context) break;
      if (type === 'image/jpeg') { context.fillStyle = '#fff'; context.fillRect(0, 0, canvas.width, canvas.height); }
      context.imageSmoothingQuality = 'high';
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.9, 0.82, 0.74]) {
        const blob = await encode(canvas, type, quality);
        if (blob && blob.size <= maxBytes) {
          const name = file.name.replace(/\.[^/.]+$/, '') + (type === 'image/jpeg' ? '.jpg' : '.webp');
          return new File([blob], name, { type, lastModified: file.lastModified });
        }
      }
      longest = Math.round(longest * 0.8);
    }
  } finally {
    bitmap.close();
  }
  throw new Error('This image could not be made smaller than 2 MB. Please reduce it before uploading.');
}
