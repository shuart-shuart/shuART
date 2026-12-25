import { PDFDocument } from 'pdf-lib';
import { loadGoogleFont } from '../../../services/siteFonts';

const mm = 72 / 25.4;
export const A5 = [148 * mm, 210 * mm] as const;
export type Draft = {
  title: string;
  year: string;
  medium: string;
  size: string;
  edition: string;
  objectId: string;
  id: string;
  url: string;
  description: string;
  care: string;
  reverse: boolean;
};
const CLOSING = /^[，。、；：！？）」』》〉%,.;:!?)\]]+$/;
const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
const CJK_RUN = /([\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]+)/u;
/** Breaks text into lines that fit, at word boundaries (Chinese breaks between characters).
 *  Only a single word wider than the line is split between characters. */
export function lines(text: string, fits: (line: string) => boolean) {
  const result: string[] = [];
  const words = new Intl.Segmenter(undefined, { granularity: 'word' });
  const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  for (const paragraph of text.split(/\r\n?|\n/)) {
    let line = '';
    const push = () => { result.push(line.trimEnd()); line = ''; };
    for (const { segment } of words.segment(paragraph)) {
      if (fits(line + segment)) { line += segment; continue; }
      // Closing punctuation hangs at the end of the line rather than starting the next one.
      if (CLOSING.test(segment) && line.trim()) { line += segment; continue; }
      if (line.trim()) push();
      if (!segment.trim()) continue; // no space at the start of a line
      if (fits(segment)) { line = segment; continue; }
      for (const { segment: g } of graphemes.segment(segment)) {
        if (!fits(line + g)) {
          if (!line || !fits(g)) throw Error('Character too wide.');
          push();
        }
        line += g;
      }
    }
    result.push(line.trimEnd());
  }
  return result;
}

const SERIF = '"Source Serif 4", "Noto Serif SC", "Noto Serif CJK SC", "Songti SC", STSong, SimSun, serif';
const SANS = '"Chakra Petch", "Noto Sans SC", "Noto Sans CJK SC", "PingFang SC", "Microsoft YaHei", sans-serif';
const INK = '#1d1d1b',
  MUTED = '#77756f',
  RULE = '#bdbab2';

/** File name for a downloaded certificate: HONG Shu-ying_Artist Certificate_<work>.pdf */
export function certificateFileName(title: string) {
  const work = title
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}\p{M} ._-]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[.\s]+|[.\s]+$/g, '')
    .slice(0, 120);
  return 'HONG Shu-ying_Artist Certificate' + (work ? '_' + work : '') + '.pdf';
}

// The preview and PDF share the same high-resolution raster, including CJK fallback fonts.
export async function renderDraft(d: Draft) {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.referrerPolicy = 'no-referrer';
  image.src = d.url;
  await Promise.all([
    image.decode(),
    ...['400 10px "Source Serif 4"', 'italic 400 10px "Source Serif 4"', '400 10px "Chakra Petch"', '500 10px "Chakra Petch"'].map((f) =>
      document.fonts.load(f).catch(() => []),
    ),
  ]);
  // Chinese headings use Noto Serif SC and labels Noto Sans SC; load both in full (the site only self-hosts what it uses).
  await Promise.all(['Noto Serif SC', 'Noto Sans SC'].map((family) => loadGoogleFont(family).catch(() => undefined)));
  await Promise.all(['400 10px "Noto Serif SC"', '400 10px "Noto Sans SC"'].map((f) => document.fonts.load(f, '作品证明').catch(() => [])));
  await document.fonts.ready;
  return Array.from({ length: d.reverse ? 2 : 1 }, (_, side) => {
    const sheet = document.createElement('canvas');
    const [width, height] = A5;
    const margin = 16 * mm,
      inner = width - 2 * margin,
      bottom = height - margin;
    sheet.width = Math.round((width * 300) / 72);
    sheet.height = Math.round((height * 300) / 72);
    const ctx = sheet.getContext('2d')!;
    ctx.scale(sheet.width / width, sheet.height / height);
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, width, height);
    let y = margin;
    const centre = width / 2;
    type Style = { font?: string; size?: number; lead?: number; color?: string; w?: number; track?: number; limit?: number; italic?: boolean; weight?: number };
    function set({ font = SANS, size = 9, color = INK, track = 0, italic = false, weight = 400 }: Style) {
      ctx.font = (italic ? 'italic ' : '') + weight + ' ' + size + 'px ' + font;
      ctx.fillStyle = color;
      (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = track + 'px';
    }
    const baseline = (size: number, lead: number) => y - size * (lead - 1) * 0.5 - size * 0.22;
    // Keep CJK title characters upright while italicising the Latin title.
    function runs(value: string, style: Style) {
      return style.italic
        ? value.split(CJK_RUN).filter(Boolean).map((value) => ({ value, italic: !CJK.test(value) }))
        : [{ value, italic: false }];
    }
    function measure(value: string, style: Style) {
      return runs(value, style).reduce((sum, run) => {
        set({ ...style, italic: run.italic });
        return sum + ctx.measureText(run.value).width;
      }, 0);
    }
    /** Draws wrapped, centred text with its first baseline one line below y, and moves y down. */
    function text(value: string, style: Style = {}, cx = centre) {
      const { size = 9, lead = 1.5, w = inner, limit = bottom } = style;
      ctx.textAlign = 'left';
      for (const line of lines(value, (v) => measure(v, style) <= w)) {
        y += size * lead;
        if (y > limit) throw Error('Page overflow');
        let x = cx - measure(line, style) / 2;
        for (const run of runs(line, style)) {
          set({ ...style, italic: run.italic });
          ctx.fillText(run.value, x, baseline(size, lead));
          x += ctx.measureText(run.value).width;
        }
      }
      ctx.textAlign = 'left';
      set({});
    }
    function rule(at: number, x: number, w: number, color = RULE) {
      ctx.fillStyle = color;
      ctx.fillRect(x, at, w, 0.5);
      ctx.fillStyle = INK;
    }
    const LABEL: Style = { size: 6.8, color: MUTED, lead: 1.4 };
    const VALUE: Style = { size: 8.2, lead: 1.5, w: inner - 24 };

    // A centred, uncluttered header shared by the front and optional reverse.
    text('HONG SHU-YING', { size: 12.5, track: 0.8, weight: 500, lead: 1.2 });
    y += 6;

    text(side ? 'Artwork notes' : 'Certificate of Authenticity', { font: SERIF, size: 9.5, lead: 1.3 });
    y += 18;

    if (!side) {
      const box = 60 * mm;
      const factor = Math.min((inner - 16) / image.naturalWidth, box / image.naturalHeight);
      const w = image.naturalWidth * factor,
        h = image.naturalHeight * factor;
      ctx.drawImage(image, centre - w / 2, y, w, h);
      y += h + 12;
    }

    text(d.title, { font: SERIF, size: 10.5, italic: true, lead: 1.35, w: inner - 20 });
    y += side ? 14 : 2;

    if (side) {
      const PROSE: Style = { font: SERIF, size: 8.6, lead: 1.6, limit: bottom - 30, w: inner - 20 };
      text('About the work', LABEL);
      y += 1;
      text(d.description, PROSE);
      y += 14;
      text('Installation and care', LABEL);
      y += 1;
      text(d.care, PROSE);
    } else {
      if (d.year.trim()) text(d.year.trim(), { ...VALUE, size: 8, color: MUTED });
      if (d.medium.trim()) {
        y += 7;
        text(d.medium.trim(), VALUE);
      }
      if (d.size.trim()) {
        y += 7;
        // Semicolon-separated components get their own lines; explicit breaks survive.
        text(d.size.trim().replace(/;[ \t]*/g, '\n'), VALUE);
      }
      if (d.edition.trim()) {
        y += 3;
        text(d.edition.trim(), VALUE);
      }
      // Three separate footer groups: signing fields, certification, then copyright.
      // Reserve the lower 27 mm for clear gaps between those groups.
      const line = bottom - 27 * mm;
      if (y > line - 38) throw Error('Front overflow');
      const total = inner * 0.84,
        gap = 9 * mm,
        sigW = (total - gap) * 0.64,
        dateW = total - gap - sigW,
        left = centre - total / 2;
      rule(line, left, sigW, MUTED);
      rule(line, left + sigW + gap, dateW, MUTED);
      y = line + 1;
      text('Artist’s signature', { ...LABEL, w: sigW }, left + sigW / 2);
      y = line + 1;
      text('Date', { ...LABEL, w: dateW }, left + sigW + gap + dateW / 2);
      y = line + 9 * mm;
      const quiet: Style = { size: 6.4, lead: 1.4, color: MUTED, w: inner };
      text('I certify that the artwork described above is an original work by me.\nValid when signed.', quiet);
    }
    if (y > bottom - 11) throw Error('Footer overflow');
    y = bottom - 12;
    text('© Hong Shu-ying. All rights reserved.', { size: 6.4, color: MUTED, lead: 1.5 });
    return sheet.toDataURL('image/jpeg', 0.96);
  });
}
export async function draftPDF(sheets: string[]) {
  if (!sheets.length || sheets.length > 2) throw Error('Invalid draft.');
  const doc = await PDFDocument.create();
  doc.setTitle('Artist certificate (to be signed)');
  doc.setAuthor('Hong Shu-ying');
  for (const sheet of sheets) {
    const [width, height] = A5;
    const jpg = await doc.embedJpg(sheet);
    doc.addPage([width, height]).drawImage(jpg, { x: 0, y: 0, width, height });
  }
  return new Blob([new Uint8Array(await doc.save())], { type: 'application/pdf' });
}

