import { PDFDocument } from 'pdf-lib';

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
const SANS = '"DM Sans", "Noto Sans SC", "Noto Sans CJK SC", "PingFang SC", "Microsoft YaHei", sans-serif';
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
    ...['400 10px "Source Serif 4"', 'italic 400 10px "Source Serif 4"', '400 10px "DM Sans"', '500 10px "DM Sans"'].map((f) =>
      document.fonts.load(f).catch(() => []),
    ),
  ]);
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
    /** Draws wrapped, centred text with its first baseline one line below y, and moves y down. */
    function text(value: string, style: Style = {}, cx = centre) {
      const { size = 9, lead = 1.5, w = inner, limit = bottom } = style;
      set(style);
      ctx.textAlign = 'center';
      for (const line of lines(value, (v) => ctx.measureText(v).width <= w)) {
        y += size * lead;
        if (y > limit) throw Error('Page overflow');
        ctx.fillText(line, cx, baseline(size, lead));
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
    const VALUE: Style = { size: 8.2, lead: 1.75 };
    /** A centred "label  value" line; a value too long for one line wraps, centred, below its label. */
    function pair(en: string, zh: string, value: string) {
      const name = en + ' ' + zh + '   ';
      set(LABEL);
      const lw = ctx.measureText(name).width;
      set(VALUE);
      const vw = ctx.measureText(value).width;
      if (lw + vw <= inner && !/\n/.test(value)) {
        y += VALUE.size! * VALUE.lead!;
        if (y > bottom) throw Error('Page overflow');
        const left = centre - (lw + vw) / 2,
          at = baseline(VALUE.size!, VALUE.lead!);
        set(LABEL);
        ctx.fillText(name, left, at);
        set(VALUE);
        ctx.fillText(value, left + lw, at);
        set({});
      } else {
        y += 3;
        text(en + ' ' + zh, LABEL);
        text(value, { ...VALUE, lead: 1.5, w: inner - 40 });
      }
    }

    // Header: name and site, centred, with a short rule below.
    text('HONG SHU-YING', { size: 7, track: 1.4, weight: 500, lead: 1.2 });
    text('hongshuying.art', { size: 6.4, color: MUTED, lead: 1.6 });
    y += 7;
    rule(y, centre - 9, 18, MUTED);
    y += 12;

    text(side ? 'Artwork notes' : 'Certificate of Authenticity   作品证明', { font: SERIF, size: 11, lead: 1.3 });
    y += 13;

    if (!side) {
      const box = 60 * mm;
      const factor = Math.min((inner - 16) / image.naturalWidth, box / image.naturalHeight);
      const w = image.naturalWidth * factor,
        h = image.naturalHeight * factor;
      ctx.drawImage(image, centre - w / 2, y + (box - h) / 2, w, h);
      y += box + 13;
    }

    text(d.title, { font: SERIF, size: 10.5, italic: true, lead: 1.35, w: inner - 20 });
    y += side ? 14 : 6;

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
      for (const [en, zh, value] of [
        ['Year', '年份', d.year],
        ['Medium', '材料', d.medium],
        ['Dimensions', '尺寸', d.size],
        ['Edition', '版次', d.edition],
      ])
        if (value.trim()) pair(en, zh, value.trim());
      // Leave room to sign above the lines; the statement sits quietly below them.
      const line = bottom - 66;
      if (y > line - 38) throw Error('Front overflow');
      const total = inner * 0.84,
        gap = 9 * mm,
        sigW = (total - gap) * 0.64,
        dateW = total - gap - sigW,
        left = centre - total / 2;
      rule(line, left, sigW, MUTED);
      rule(line, left + sigW + gap, dateW, MUTED);
      y = line + 1;
      text('Artist’s signature 艺术家签名', { ...LABEL, w: sigW }, left + sigW / 2);
      y = line + 1;
      text('Date 日期', { ...LABEL, w: dateW }, left + sigW + gap + dateW / 2);
      y = line + 16;
      const quiet: Style = { font: SERIF, size: 6.4, lead: 1.5, color: '#9a978f', w: inner - 30 };
      text('This certifies that the work described above is an original work by Hong Shu-ying.\nValid only when signed by the artist.', quiet);
      text('兹证明上述作品为艺术家原创作品。艺术家签署后方为有效。', quiet);
    }
    if (y > bottom - 11) throw Error('Footer overflow');
    y = bottom - 12;
    text('© Hong Shu-ying. All copyright and reproduction rights reserved.' + (side ? '' : '  版权及复制权均归艺术家所有。'), { size: 6.4, color: MUTED, lead: 1.5 });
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
