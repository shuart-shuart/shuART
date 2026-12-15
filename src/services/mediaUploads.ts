import type { EntryImage } from '../types';
import { stageMediaFile } from './githubPublishing';

/** "IMG_4821-final.jpg" -> "IMG 4821 final": a readable starting caption for a new upload. */
export function captionFromFileName(name: string): string {
  return name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
}

export async function uploadEntryImageToStorage(file: File, entryId: string): Promise<EntryImage> {
  // The file name starts as the caption (edit it in the gallery); alt text is left for a real description.
  return { id: crypto.randomUUID(), url: await stageMediaFile(file), caption: captionFromFileName(file.name), alt: '', credit: '' };
}
export async function uploadEntryFileToStorage(file: File, entryId: string, subFolder: 'images' | 'documents' | 'pages' = 'documents'): Promise<{ id: string; url: string; fileName: string; fileSize: string; storagePath?: string }> {
  return { id: crypto.randomUUID(), url: await stageMediaFile(file), fileName: file.name,
    fileSize: file.size > 1024 * 1024 ? `${(file.size / (1024 * 1024)).toFixed(1)} MB` : `${Math.round(file.size / 1024)} KB` };
}
