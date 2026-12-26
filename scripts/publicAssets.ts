import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { join, parse } from 'node:path';

// Copy only media referenced by the publication-checked archive. Never copy
// the whole working media directory or stale derivatives into the site.
export function copyPublicAssets(out: string) {
  const archive = readFileSync('src/data/archive.json', 'utf8');
  const stems = new Set<string>();
  function copy(folder: string, name: string) {
    mkdirSync(join(out, folder), { recursive: true });
    copyFileSync(join('public', folder, name), join(out, folder, name));
  }
  for (const file of ['17.webp', '19.webp', '35.webp', '38.webp', '39.webp', '41.webp', '43.webp', '6.webp', '7.webp', '8.webp', 'index.html', 'index.png']) copy('passing-registers', file);
  for (const file of ['favicon.png', 'pdf.worker.min.mjs', 'og-home.jpg']) copy('', file);
  for (const file of readdirSync('public/fonts')) if (/\.(woff2|css|txt)$/.test(file)) copy('fonts', file);
  // Chinese fonts trimmed at build time (scripts/cjk_fonts.py), with their licences.
  if (existsSync('public/fonts/cjk')) for (const file of readdirSync('public/fonts/cjk')) if (/\.(woff2|txt)$/.test(file)) copy('fonts/cjk', file);
  for (const file of readdirSync('public/media')) {
    if (!archive.includes('/media/' + file)) continue;
    stems.add(parse(file).name);
    copy('media', file);
  }
  for (const file of readdirSync('public/derived-media')) {
    const match = /^v1-(.+)-(thumbnail|display)\.webp$/.exec(file);
    if (match && stems.has(match[1])) copy('derived-media', file);
  }
}
