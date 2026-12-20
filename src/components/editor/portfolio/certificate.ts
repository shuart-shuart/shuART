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
    type Style = { font?: string; size?: number; lead?: number; color?: string; x?: number; w?: number; track?: number; limit?: number; italic?: boolean; weight?: number };
    function set({ font = SANS, size = 9, color = INK, track = 0, italic = false, weight = 400 }: Style) {
      ctx.font = (italic ? 'italic ' : '') + weight + ' ' + size + 'px ' + font;
      ctx.fillStyle = color;
      (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = track + 'px';
    }
    /** Draws wrapped text with its first baseline one line below y, and moves y down. */
    function text(value: string, style: Style = {}) {
      const { size = 9, lead = 1.5, x = margin, w = inner, limit = bottom } = style;
      set(style);
      for (const line of lines(value, (v) => ctx.measureText(v).width <= w)) {
        y += size * lead;
        if (y > limit) throw Error('Page overflow');
        ctx.fillText(line, x, y - size * (lead - 1) * 0.5 - size * 0.22);
      }
      set({});
    }
    function rule(at = y, x = margin, w = inner, color = RULE) {
      ctx.fillStyle = color;
      ctx.fillRect(x, at, w, 0.5);
      ctx.fillStyle = INK;
    }
    const label = (en: string, zh: string, x = margin, w = inner) => text(en.toUpperCase() + '  ' + zh, { size: 6.2, track: 0.9, color: MUTED, weight: 500, x, w, lead: 1.4 });

    // Header: name left, site right, hairline below.
    set({ size: 6.8, track: 1.6, weight: 500 });
    ctx.fillText('HONG SHU-YING', margin, y + 6);
    set({ size: 6.8, track: 0.4, color: MUTED });
    ctx.textAlign = 'right';
    ctx.fillText('hongshuying.art', width - margin, y + 6);
    ctx.textAlign = 'left';
    set({});
    y += 11;
    rule();
    y += 14;

    text(side ? 'Artwork notes' : 'Certificate of Authenticity', { font: SERIF, size: 18, lead: 1.15 });
    text(side ? '作品说明' : '作品证明', { font: SERIF, size: 10.5, color: MUTED, lead: 1.6 });
    y += 12;

    if (!side) {
      const box = 58 * mm;
      const factor = Math.min(inner / image.naturalWidth, box / image.naturalHeight);
      const w = image.naturalWidth * factor,
        h = image.naturalHeight * factor;
      ctx.drawImage(image, margin + (inner - w) / 2, y + (box - h) / 2, w, h);
      y += box + 14;
    }

    text(d.title, { font: SERIF, size: 14, italic: true, lead: 1.25 });
    y += side ? 12 : 8;

    if (side) {
      label('About the work', '关于作品');
      y += 2;
      text(d.description, { font: SERIF, size: 9.2, lead: 1.55, limit: bottom - 30 });
      y += 14;
      label('Installation and care', '展示与保养');
      y += 2;
      text(d.care, { font: SERIF, size: 9.2, lead: 1.55, limit: bottom - 30 });
    } else {
      // Specification rows: bilingual label column, value column, hairline between rows.
      const col = 31 * mm;
      const rows = [
        ['Year', '年份', d.year],
        ['Medium', '材料', d.medium],
        ['Dimensions', '尺寸', d.size],
        ['Edition', '版次', d.edition],
      ].filter((r) => r[2].trim());
      rule();
      rows.forEach(([en, zh, value]) => {
        const top = y + 3;
        y = top;
        text(value, { size: 8.6, x: margin + col, w: inner - col, lead: 1.55 });
        const end = y;
        y = top + 1.2;
        label(en, zh, margin, col - 4);
        y = Math.max(end, y) + 3;
        rule();
      });
      y += 8;
      text('This certifies that the work described above is an original work by Hong Shu-ying. Valid only when signed by the artist.', {
        font: SERIF,
        size: 7.8,
        lead: 1.5,
        color: MUTED,
      });
      text('兹证明上述作品为艺术家原创作品。艺术家签署后方为有效。', { font: SERIF, size: 7.6, lead: 1.6, color: MUTED });
      // Signature and date lines sit above the footer.
      const line = bottom - 40;
      if (y > line - 26) throw Error('Front overflow');
      const sigW = inner * 0.62,
        gap = 10 * mm;
      rule(line, margin, sigW, INK);
      rule(line, margin + sigW + gap, inner - sigW - gap, INK);
      y = line + 2;
      label('Artist’s signature', '艺术家签名', margin, sigW);
      y = line + 2;
      label('Date', '日期', margin + sigW + gap, inner - sigW - gap);
    }
    if (y > bottom - 20) throw Error('Footer overflow');
    y = bottom - 16;
    rule();
    y += 2;
    text('© Hong Shu-ying. All copyright and reproduction rights reserved.  版权及复制权均归艺术家所有。', { size: 6, color: MUTED, lead: 1.5, track: 0.1 });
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
