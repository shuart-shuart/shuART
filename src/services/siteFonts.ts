import type { CSSProperties } from 'react';
import type { FontRole, FontSettings } from '../types';

export const DEFAULT_FONTS: FontSettings = { body: 'Chakra Petch', title: 'Source Serif 4', label: 'Chakra Petch', chinese: 'Noto Sans SC', chineseTitle: 'Smiley Sans' };
export const FONT_CHOICES: Record<FontRole, string[]> = {
  body: ['Chakra Petch', 'Source Sans 3', 'Inter', 'DM Sans', 'Work Sans', 'Source Serif 4', 'Newsreader'],
  title: ['Newsreader', 'EB Garamond', 'Source Serif 4', 'Libre Baskerville', 'Cormorant Garamond', 'DM Serif Display'],
  label: ['Chakra Petch', 'DM Sans', 'IBM Plex Mono', 'Roboto Mono', 'Space Mono', 'Inconsolata', 'DM Mono'],
  chinese: ['Noto Sans SC', 'Noto Serif SC', 'LXGW WenKai', 'ZCOOL XiaoWei'],
  chineseTitle: ['Smiley Sans', 'Noto Sans SC', 'Noto Serif SC', 'LXGW WenKai', 'ZCOOL XiaoWei'],
};
/** Chinese families the build trims and hosts on the site (scripts/cjk_fonts.py); the public site never asks Google for these. */
export const SELF_HOSTED_CHINESE = ['Noto Sans SC', 'Noto Serif SC', 'Smiley Sans'];
/** Trimmed copies served under another name, as the font's licence requires (see scripts/cjk_fonts.py). */
export const SELF_HOSTED_ALIAS: Record<string, string> = { 'Smiley Sans': 'HSY Display CJK', 'Noto Sans SC': 'HSY Text CJK', 'Noto Serif SC': 'HSY Serif CJK' };
const withAlias = (names: string[]) => names.flatMap(name => SELF_HOSTED_ALIAS[name] ? [SELF_HOSTED_ALIAS[name], name] : [name]);
/** Latin families served from /fonts/fonts.css. */
const SELF_HOSTED_LATIN = ['Chakra Petch', 'Source Serif 4', 'DM Sans'];
const normalAndItalic = 'ital,wght@0,400;0,500;0,600;1,400';
const specs: Record<string,string> = {
  'Chakra Petch': normalAndItalic, 'Source Sans 3': normalAndItalic, 'Inter': normalAndItalic, 'DM Sans': normalAndItalic, 'Work Sans': normalAndItalic,
  'Newsreader': normalAndItalic, 'Source Serif 4': normalAndItalic, 'EB Garamond': normalAndItalic, 'Cormorant Garamond': normalAndItalic,
  'Libre Baskerville': 'ital,wght@0,400;0,700;1,400', 'DM Serif Display': 'ital@0;1',
  'IBM Plex Mono': 'ital,wght@0,400;0,500;1,400', 'Roboto Mono': 'ital,wght@0,400;0,500;1,400',
  'Space Mono': 'ital,wght@0,400;0,700;1,400', 'Inconsolata': 'wght@400;500', 'DM Mono': 'ital,wght@0,400;0,500;1,400',
  'Noto Sans SC': 'wght@400;500;600', 'Noto Serif SC': 'wght@400;500;600', 'ZCOOL XiaoWei': 'wght@400',
  'Smiley Sans': 'ital@1', 'LXGW WenKai': 'wght@400;700',
};

export function cleanFontFamily(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const family = value.trim().replace(/\s+/g, ' ');
  return /^[\p{L}\p{N}][\p{L}\p{N} .’'\-]{0,79}$/u.test(family) ? family : null;
}
export function resolveFonts(value?: Partial<FontSettings>): FontSettings {
  return Object.fromEntries(Object.entries(DEFAULT_FONTS).map(([role, fallback]) => [role, cleanFontFamily(value?.[role as FontRole]) || fallback])) as unknown as FontSettings;
}
export function googleFontUrl(value: string): string {
  const family = cleanFontFamily(value);
  if (!family) throw new Error('Enter a Google Fonts family name, such as Source Sans 3.');
  return `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, '+')}${specs[family] ? ':' + specs[family] : ''}&display=swap`;
}
export function fontVariables(value?: Partial<FontSettings>): CSSProperties {
  const fonts = resolveFonts(value);
  const list = (names: string[], generic: string) => [...new Set(names)].map(name => JSON.stringify(name)).join(', ') + ', ' + generic;
  // Chinese text: the body Chinese font; Chinese in titles: the title Chinese font, then the body one.
  const bodyCjk = withAlias([fonts.chinese, DEFAULT_FONTS.chinese]);
  const titleCjk = withAlias([fonts.chineseTitle, fonts.chinese, DEFAULT_FONTS.chinese]);
  const latin = (role: 'title' | 'body' | 'label') => [fonts[role], DEFAULT_FONTS[role]];
  const title = list([...latin('title'), ...titleCjk], 'serif'), body = list([...latin('body'), ...bodyCjk], 'sans-serif'), label = list([...latin('label'), ...bodyCjk], 'sans-serif');
  // Runs marked lang="zh-…" put the Chinese font first, so their punctuation (“”——…) is drawn in it too.
  const zhSans = list([...bodyCjk, ...latin('body')], 'sans-serif'), zhTitle = list([...titleCjk, ...latin('title')], 'serif');
  return {'--font-chinese': list(bodyCjk, 'sans-serif'), '--font-display-serif': title, '--font-serif': title,
    '--font-sans': body, '--font-mono': label, '--font-combo-a': title, '--font-combo-c': body,
    '--font-zh-sans': zhSans, '--font-zh-title': zhTitle} as CSSProperties;
}

const requests = new Map<string, Promise<void>>();
/** Loads a family from Google Fonts. Self-hosted Latin fonts are skipped; self-hosted Chinese ones too unless `full` (the editor wants every character). */
export function loadGoogleFont(value: string, full = true): Promise<void> {
  const family = cleanFontFamily(value);
  if (!family) return Promise.reject(new Error('Enter a font family name.'));
  if (SELF_HOSTED_LATIN.includes(family) || (!full && SELF_HOSTED_CHINESE.includes(family))) return Promise.resolve();
  const existing = requests.get(family);
  if (existing) return existing;
  const request = new Promise<void>((resolve,reject) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet'; link.href = googleFontUrl(family); link.dataset.siteFont = family;
    const timer = window.setTimeout(fail, 20000);
    function fail() { window.clearTimeout(timer); link.remove(); reject(new Error(`Could not load ${family}. Check its Google Fonts family name.`)); }
    link.onload = () => { window.clearTimeout(timer); resolve(); };
    link.onerror = fail;
    document.head.append(link);
  });
  requests.set(family, request);
  request.catch(() => { if (requests.get(family) === request) requests.delete(family); });
  return request;
}
