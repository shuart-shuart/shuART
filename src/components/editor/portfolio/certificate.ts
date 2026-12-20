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

// The preview and PDF share the same high-resolution raster, including CJK fallback fonts.
export async function renderDraft(d: Draft) {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.referrerPolicy = 'no-referrer';
  image.src = d.url;
  await Promise.all([image.decode(), document.fonts.ready]);
  return Array.from({ length: d.reverse ? 2 : 1 }, (_, side) => {
    const sheet = document.createElement('canvas');
    const [width, height] = A5;
    const margin = 14 * mm,
      inner = width - 2 * margin;
    sheet.width = Math.round((width * 300) / 72);
    sheet.height = Math.round((height * 300) / 72);
    const ctx = sheet.getContext('2d')!;
    ctx.scale(sheet.width / width, sheet.height / height);
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#222';
    let y = margin;
    function text(value: string, size = 10, limit = height - margin) {
      ctx.font = size + 'px Arial, "Noto Sans SC", "Noto Sans CJK SC", "PingFang SC", "Microsoft YaHei", sans-serif';
      for (const line of lines(value, (v) => ctx.measureText(v).width <= inner - 2)) {
        y += size * 1.45;
        if (y > limit) throw Error('Page overflow');
        ctx.fillText(line, margin, y - size * 0.3);
      }
    }
    function rule() {
      y += 7;
      ctx.fillRect(margin, y, inner, 0.45);
      y += 7;
    }
    text('HONG SHU-YING    /    UNSIGNED DRAFT    未签署草稿', 9);
    rule();
    text(side ? 'Artwork notes  /  作品说明' : 'Certificate of Authenticity  /  作品证明', 16);
    y += 9;
    if (!side) {
      const box = 52 * mm;
      const factor = Math.min(inner / image.naturalWidth, box / image.naturalHeight);
      const w = image.naturalWidth * factor,
        h = image.naturalHeight * factor;
      ctx.drawImage(image, (width - w) / 2, y + (box - h) / 2, w, h);
      y += box + 10;
    }
    text(d.title, 13);
    y += 8;
    if (side) {
      text(d.description);
      y += 10;
      text('Installation and care  /  展示与保养', 11);
      text(d.care);
    } else {
      text(d.year + '   ·   ' + d.medium);
      text(d.size);
      text('Edition  /  版次     ' + d.edition);
      y += 9;
      text('Valid only when signed by the artist.  艺术家签署后方为有效。', 9);
      if (y > height - margin - 91) throw Error('Front overflow');
      y = height - margin - 63;
      rule();
      text('Artist’s signature  /  艺术家签名                              Date  /  日期', 9);
    }
    if (y > height - margin - 30) throw Error('Footer overflow');
    y = height - margin - 24;
    text('© HONG SHU-YING   ·   All copyright and reproduction rights reserved.', 8);
    text('版权及复制权均归艺术家所有。     hongshuying.art', 8);
    return sheet.toDataURL('image/jpeg', 0.96);
  });
}
export async function draftPDF(sheets: string[]) {
  if (!sheets.length || sheets.length > 2) throw Error('Invalid draft.');
  const doc = await PDFDocument.create();
  doc.setTitle('Unsigned certificate draft');
  for (const sheet of sheets) {
    const [width, height] = A5;
    const jpg = await doc.embedJpg(sheet);
    doc.addPage([width, height]).drawImage(jpg, { x: 0, y: 0, width, height });
  }
  return new Blob([new Uint8Array(await doc.save())], { type: 'application/pdf' });
}
