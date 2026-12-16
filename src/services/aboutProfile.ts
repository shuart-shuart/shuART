import type { AboutContent, SiteSettings } from '../types';

/** Fallback used when no profile has been entered (also used by tests). */
export const DEFAULT_ARTIST = 'Hong Shu-ying 方舒颖';

export interface ArtistProfile { name: string; nameZh: string; born: string }

const HAN = /[\p{Script=Han}]+/gu;

/** The artist's name, Chinese name and birth year. Older saves stored these together
 *  in one "page title" such as "Hong Shu-ying 方舒颖 (b. 1997)". */
export function profileOf(about?: Partial<AboutContent>): ArtistProfile {
  if (!about) return { name: '', nameZh: '', born: '' };
  if (typeof about.name === 'string') return { name: about.name.trim(), nameZh: (about.nameZh || '').trim(), born: (about.born || '').trim() };
  const title = about.title || '';
  const born = title.match(/\(b\.\s*(\d{4})\)/i)?.[1] || '';
  const rest = title.replace(/\s*\(b\.\s*\d{4}\)\s*/i, ' ').trim();
  if (!rest || /^about$/i.test(rest)) return { name: '', nameZh: '', born };
  return { name: rest.replace(HAN, '').replace(/\s+/g, ' ').trim(), nameZh: (rest.match(HAN) || []).join(''), born };
}

/** "Hong Shu-ying 方舒颖": used in the About heading, page titles and search previews. */
export function artistDisplayName(about?: Partial<AboutContent>): string {
  const { name, nameZh } = profileOf(about);
  return [name, nameZh].filter(Boolean).join(' ');
}

export function siteArtistName(settings?: Partial<SiteSettings>): string {
  return artistDisplayName(settings?.about) || DEFAULT_ARTIST;
}

/** The sentence that follows the name on the About page. Older saves sometimes began with the name. */
export function taglineOf(about?: Partial<AboutContent>): string {
  if (!about) return '';
  if (typeof about.tagline === 'string') return about.tagline.trim();
  let tagline = (about.artistName || '').trim();
  const display = artistDisplayName(about);
  const latin = profileOf(about).name;
  for (const prefix of [display, latin].filter(Boolean).sort((a, b) => b.length - a.length)) {
    if (tagline.toLocaleLowerCase().startsWith(prefix.toLocaleLowerCase()) && (!tagline[prefix.length] || /\s/u.test(tagline[prefix.length]))) {
      tagline = tagline.slice(prefix.length).trim();
      break;
    }
  }
  return tagline;
}

const GOOGLE_DOC = /^https:\/\/docs\.google\.com\/document\/d\/([^/?#]+)(?:[/?#]|$)/;

/** The CV link. Older saves kept it as text such as "[View CV](…) · [Download CV (PDF)](…)". */
export function cvUrlOf(about?: Partial<AboutContent>): string {
  if (!about) return '';
  if (typeof about.cvUrl === 'string') return about.cvUrl.trim();
  const section = about.sections?.find(section => section.id === 'cv-links');
  const links = [...(section?.text || '').matchAll(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g)];
  const download = links.find(link => /download/i.test(link[1]) || /[?&]format=pdf/.test(link[2]));
  const view = links.find(link => link !== download);
  const url = download?.[2] || view?.[2] || '';
  const doc = url.match(GOOGLE_DOC);
  return doc ? `https://docs.google.com/document/d/${doc[1]}/edit` : url;
}

export const googleDocId = (url: string) => url.trim().match(GOOGLE_DOC)?.[1];

export const stripStatementNumber = (title: string) => title.replace(/^\s*\d+\]\s*/, '');

type Section = AboutContent['sections'][number];
const untitled = (section: Section) => !section.title.trim() && section.items.every(item => !item.title.trim());

/** Converts any older About save to the current shape. Public text renders the same. */
export function normalizeAbout(about: AboutContent): AboutContent {
  const profile = profileOf(about);
  // Leading untitled "biography continuation" sections become part of the full bio.
  const folded = new Set<string>();
  for (const section of about.sections.filter(section => section.role === 'biography')) {
    if (!untitled(section)) break;
    folded.add(section.id);
  }
  const extra = about.sections.filter(section => folded.has(section.id)).flatMap(section => [section.text, ...section.items.map(item => item.text)]);
  const biography = [about.biography, ...extra].filter(text => text.trim()).join('\n\n');
  const sections = about.sections
    .filter(section => section.id !== 'cv-links' && !folded.has(section.id))
    .map(section => ({ ...section, items: section.items.map(item => ({ ...item, title: stripStatementNumber(item.title).trimEnd() })) }));
  const result: AboutContent = {
    name: profile.name, nameZh: profile.nameZh, born: profile.born,
    tagline: taglineOf(about),
    shortBiography: about.shortBiography || '',
    biography,
    ...(about.introImage ? { introImage: about.introImage } : {}),
    cvUrl: cvUrlOf(about),
    highlights: about.highlights || [],
    sections,
  };
  return result;
}

export function normalizeSiteSettings(settings: SiteSettings): SiteSettings {
  const next = { ...settings };
  if (next.about) next.about = normalizeAbout(next.about);
  if (next.footer) next.footer = { links: next.footer.links };
  return next;
}

/** Brings an archive's site settings up to date (drafts and GitHub copies may be older). */
export function withCurrentSettings<T extends { settings?: SiteSettings }>(bundle: T): T {
  return bundle.settings ? { ...bundle, settings: normalizeSiteSettings(bundle.settings) } : bundle;
}
