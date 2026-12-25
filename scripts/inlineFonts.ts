import { existsSync, readFileSync } from 'node:fs';

/**
 * Puts the font rules straight into the page head at build time, instead of two
 * stylesheets that block rendering, and preloads the Chinese title font, which the
 * header uses on every page. The dev server keeps the plain links.
 */
export function inlineFonts(html: string, root = 'public'): string {
  const css = (file: string) => (existsSync(`${root}/fonts/${file}`) ? readFileSync(`${root}/fonts/${file}`, 'utf8') : '');
  const latin = css('fonts.css'), cjk = css('cjk.css');
  // Without the generated Chinese faces (or with a Google fallback import, which must stay a stylesheet), keep the links.
  if (!latin || !cjk || cjk.includes('@import')) return html;
  const minify = (text: string) => text.replace(/\s*\n\s*/g, '').replace(/\s*([{};:,])\s*/g, '$1');
  const title = /font-family:"([^"]+)"[^}]*?src:url\(([^)]+)\)/.exec(cjk);
  const preload = title ? `<link rel="preload" href="${title[2]}" as="font" type="font/woff2" crossorigin />` : '';
  return html
    .replace(/\s*<!--[^>]*Chinese fonts[^>]*-->/, '')
    .replace(/<link rel="stylesheet" href="\/fonts\/cjk\.css" \/>\s*/, '')
    .replace('<link rel="stylesheet" href="/fonts/fonts.css" />', `<style id="site-fonts">${minify(latin)}${cjk.trim()}</style>${preload}`);
}
