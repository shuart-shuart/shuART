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
export function certificateName(title: string) {
  const safe = title
    .normalize('NFC')
    .replace(/[<>:"/\\|?*\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  let name = '';
  for (const { segment } of new Intl.Segmenter().segment(safe)) {
    if (new TextEncoder().encode(name + segment).length > 180) break;
    name += segment;
  }
  return 'HONG Shu-ying_Artist Certificate_' + (name.replace(/[. ]+$/, '') || 'work') + '.pdf';
}

export function lines(text: string, fits: (line: string) => boolean) {
  const result: string[] = [];
  const splitter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  for (const paragraph of text.split(/\r\n?|\n/)) {
    let line = '';
    for (const { segment } of splitter.segment(paragraph)) {
      if (!fits(line + segment)) {
        if (!line || !fits(segment)) throw Error('Character too wide.');
        result.push(line);
        line = '';
      }
      line += segment;
    }
    result.push(line);
  }
  return result;
}

// The preview and PDF share the same high-resolution raster, including CJK fallback fonts.
export async function renderDraft(d: Draft) {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.referrerPolicy = 'no-referrer';
  image.src = d.url;
  await Promise.all([
    image.decode(),
    document.fonts.load('16px "Source Serif 4"'),
    document.fonts.load('10px "DM Sans"'),
  ]);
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
    const ink = '#202526',
      slate = '#465e64',
      right = width - margin;
    const serif = '"Source Serif 4",Georgia,"Noto Serif CJK TC",serif';
    const sans = '"DM Sans",Arial,"Noto Sans CJK TC",sans-serif';
    function label(
      str: string,
      x: number,
      y: number,
      size = 8,
      align: 'left' | 'right' = 'left',
      color = slate,
      font = sans,
    ) {
      ctx.font = size + 'px ' + font;
      ctx.fillStyle = color;
      ctx.textAlign = align;
      ctx.fillText(str, x, y);
    }
    function rule(y: number, x = margin, end = right) {
      ctx.fillStyle = '#829491';
      ctx.fillRect(x, y, end - x, 0.48);
    }
    let y = 0;
    function block(str: string, size: number, offset = 0, font = sans) {
      ctx.font = size + 'px ' + font;
      for (const line of lines(str, (v) => ctx.measureText(v).width <= inner - offset - 1)) {
        y += size * 1.36;
        if (y > height - margin) throw Error('Text overflow');
        label(line, margin + offset, y, size, 'left', ink, font);
      }
    }
    label('HONG Shu-ying', margin, 49, 13, 'left', ink, serif);
    label('UNSIGNED DRAFT   /   未簽署草稿', right, 48, 8, 'right');
    rule(60);
    label(side ? 'Artwork notes' : 'Certificate of Authenticity', margin, 89, 21, 'left', ink, serif);
    label(side ? '作品說明' : '作品真品證明書', right, 88, 10, 'right');
    if (!side) {
      const box = 160;
      const scale = Math.min(inner / image.naturalWidth, box / image.naturalHeight);
      const w = image.naturalWidth * scale,
        h = image.naturalHeight * scale;
      ctx.drawImage(image, (width - w) / 2, 109 + (box - h) / 2, w, h);
    }
    y = side ? 106 : 278;
    block(d.title, 15, 0, serif);
    y += 8;
    rule(y);
    y += 4;
    if (side) {
      y += 16;
      block(d.description, 10);
      if (d.care.trim()) {
        y += 31;
        label('Installation and care   /   展示與保養', margin, y, 10);
        y += 6;
        block(d.care, 10);
      }
      if (y > 494) throw Error('Reverse overflow');
    } else {
      for (const [key, value] of [
        ['Year   年份', d.year],
        ['Medium   媒材', d.medium],
        ['Dimensions   尺寸', d.size],
        ['Edition   版次', d.edition],
      ]) {
        label(key, margin, y + 13.6, 8.5);
        block(value, 10, 100);
        y += 3;
      }
      if (y > 412) throw Error('Front overflow');
      label('Valid only when signed by the artist.   本證書經藝術家簽署後方為有效。', margin, 430, 8);
      rule(478, margin, 245);
      rule(478, 268);
      label('Artist’s signature   藝術家簽名', margin, 491);
      label('Date   日期', 268, 491);
    }
    rule(510);
    y = 514;
    block('Catalogue   ' + d.id + '      /      Object ID   ' + d.objectId, 7.5);
    if (y > 534) throw Error('Identifier overflow');
    label('© HONG Shu-ying. All copyright and reproduction rights reserved.', margin, 546, 7.5);
    label('版權及複製權均歸藝術家所有。', margin, 557, 7.5);
    label('hongshuying.art', right, 557, 8, 'right');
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
