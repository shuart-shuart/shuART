import { PanelActive } from '../StudioSession';
import React from 'react';
import type { EntryImage } from '../../../types';
import {
  info,
  saleText,
  type Page,
  type DescriptionMode,
  type ContentOptions,
  type Override,
  type SaleFields,
} from './model';
export const WIDTH = 960,
  HEIGHT = 540,
  leading = 1.25;
export type Box = { p: string; k: string; x: number; y: number; w: number; h: number };
export type Element = Box &
  ({ im: EntryImage } | { t: string; n: number; italic: boolean; end: boolean; serif: boolean });
export type Presentation = {
  revisionId?: string;
  presentationId: string;
  pageSize: { width: { magnitude: number; unit: string }; height: { magnitude: number; unit: string } };
  slides?: { objectId: string }[];
};
export function layout(
  pages: Page[],
  title: string,
  recipient: string,
  date: string,
  descriptionMode: DescriptionMode,
  content: ContentOptions,
  overrides: Record<string, Override>,
  salesMode = false,
  saleFields: SaleFields = { size: true, edition: true, price: true, availability: true },
  compact = false,
): Element[][] {
  return pages.map((a, i) => {
    const elements: Element[] = [];
    const txt = (
      p: string,
      k: string,
      t: string,
      x: number,
      y: number,
      w: number,
      h: number,
      n: number,
      italic = false,
      end = false,
      serif = false,
    ) => {
      if (t.trim())
        elements.push({ p, k, t, x, y, w, h, n: k === 'body' && compact ? 12 : n, italic, end, serif });
    };
    const photo = (p: string, k: string, im: EntryImage, x: number, y: number, w: number, h: number) =>
      elements.push({ p, k, im, x, y, w, h });
    const p = 'studio_page_' + String(i).padStart(3, '0');
    txt(p, 'number', String(i + 1).padStart(2, '0'), 882, 507, 52, 26, 10, false, true);
    if (a.kind === 'cover') {
      txt(p, 'name', 'Hong Shu-ying 方舒颖', 46, 120, 850, 58, 29.5, false, false, true);
      txt(p, 'title', title, 46, 190, 850, 50, 22, false, false, true);
      txt(
        p,
        'purpose',
        [
          recipient ? 'Prepared for: ' + recipient : '',
          date,
          salesMode ? 'Sales portfolio' : 'Application portfolio',
        ]
          .filter(Boolean)
          .join('\n'),
        46,
        250,
        850,
        90,
        15.6,
      );
      txt(p, 'contact', 'hongshuying.art · shuart.shuart@gmail.com', 46, 450, 850, 35, 13);
      return elements;
    }
    if (a.kind === 'text') {
      txt(p, 'header', 'Hong Shu-ying 方舒颖', 26, 13, 350, 27, 10);
      txt(p, 'title', a.title, 46, 65, 850, 50, 20.2, false, false, true);
      txt(p, 'body', a.text, 46, 130, 850, 365, 15.6);
      return elements;
    }
    if (a.kind === 'sale') {
      txt(p, 'header', 'Hong Shu-ying 方舒颖', 26, 13, 350, 27, 10);
      txt(p, 'title', a.object.title, 26, 54, 220, 105, 20.2, true, false, true);
      txt(
        p,
        'information',
        [a.entry.title, a.entry.date, a.entry.medium, saleText(a.object, saleFields)]
          .filter(Boolean)
          .join('\n\n'),
        26,
        170,
        220,
        325,
        12.9,
      );
      if (a.images[0]) photo(p, 'photo', a.images[0], 270, 38, 664, 462);
      if (a.images[0])
        txt(
          p,
          'caption',
          [
            a.images[0].caption,
            a.images[0].credit ? 'Photo: ' + a.images[0].credit : '',
            'Series reference image — confirm individual object',
          ]
            .filter(Boolean)
            .join(' · '),
          270,
          505,
          600,
          29,
          10,
        );
      return elements;
    }
    const e = a.entry;
    const fields = { ...content, ...overrides[e.id]?.fields };
    const mode = overrides[e.id]?.description || descriptionMode;
    const heading = [e.titleZh && !e.title.startsWith(e.titleZh) ? e.titleZh : '', e.title]
      .filter(Boolean)
      .join('\n');
    txt(p, 'header', 'Hong Shu-ying 方舒颖', 26, 13, 350, 27, 10);
    if (a.kind === 'intro') {
      txt(p, 'title', heading, 26, 54, 220, 105, 20.2, true, false, true);
      const body = info(e, mode, content, overrides[e.id]);
      txt(p, 'information', body, 26, 170, 220, 325, 12.9);

      if (a.images[0]) photo(p, 'photo', a.images[0], 270, 38, 664, 462);
    } else {
      txt(p, 'running', e.title, 450, 13, 484, 27, 10, true, true);
      if (a.kind === 'full') photo(p, 'photo', a.images[0], 26, 38, 908, 462);
      else {
        photo(p, 'left', a.images[0], 26, 38, 442, 462);
        photo(p, 'right', a.images[1], 492, 38, 442, 462);
      }
    }
    const caption = a.images
      .map((im) =>
        [fields.captions ? im.caption : '', fields.photoCredits && im.credit ? 'Photo: ' + im.credit : '']
          .filter(Boolean)
          .join(' · '),
      )
      .filter(Boolean)
      .join(' / ');
    txt(p, 'caption', caption, a.kind === 'intro' ? 270 : 26, 505, a.kind === 'intro' ? 600 : 850, 29, 10);

    return elements;
  });
}
export function makeRequests(plan: Element[][], deck: Presentation) {
  const pt = (d: { magnitude: number; unit: string }) =>
    d.unit === 'EMU' ? d.magnitude / 12700 : d.magnitude;
  const scale = Math.min(pt(deck.pageSize.width) / WIDTH, pt(deck.pageSize.height) / HEIGHT);
  const q: Record<string, unknown>[] = [];
  const rect = (p: string, x: number, y: number, w: number, h: number) => ({
    pageObjectId: p,
    size: { width: { magnitude: w * scale, unit: 'PT' }, height: { magnitude: h * scale, unit: 'PT' } },
    transform: { scaleX: 1, scaleY: 1, translateX: x * scale, translateY: y * scale, unit: 'PT' },
  });
  const txt = (
    p: string,
    k: string,
    t: string,
    x: number,
    y: number,
    w: number,
    h: number,
    n: number,
    italic = false,
    end = false,
    serif = false,
  ) => {
    if (!t.trim()) return;
    const objectId = p + '_' + k;
    q.push(
      { createShape: { objectId, shapeType: 'TEXT_BOX', elementProperties: rect(p, x, y, w, h) } },
      { insertText: { objectId, text: t } },
      {
        updateTextStyle: {
          objectId,
          textRange: { type: 'ALL' },
          style: {
            fontFamily: serif ? 'Georgia' : 'Arial',
            fontSize: { magnitude: n * scale, unit: 'PT' },
            italic,
          },
          fields: 'fontFamily,fontSize,italic',
        },
      },
    );
    if (italic)
      for (const m of t.matchAll(/[\u3400-\u9fff\u3000-\u303f\uff00-\uffef]+/g))
        q.push({
          updateTextStyle: {
            objectId,
            textRange: { type: 'FIXED_RANGE', startIndex: m.index!, endIndex: m.index! + m[0].length },
            style: { italic: false },
            fields: 'italic',
          },
        });

    q.push(
      {
        updateShapeProperties: {
          objectId,
          shapeProperties: { contentAlignment: 'TOP', autofit: { autofitType: 'NONE' } },
          fields: 'contentAlignment,autofit.autofitType',
        },
      },
      {
        updateParagraphStyle: {
          objectId,
          textRange: { type: 'ALL' },
          style: {
            alignment: end ? 'END' : 'START',
            lineSpacing: leading * 100,
            spaceAbove: { magnitude: 0, unit: 'PT' },
            spaceBelow: { magnitude: 0, unit: 'PT' },
          },
          fields: 'alignment,lineSpacing,spaceAbove,spaceBelow',
        },
      },
    );
  };
  const photo = (p: string, k: string, im: EntryImage, x: number, y: number, w: number, h: number) =>
    q.push({ createImage: { objectId: p + '_' + k, url: im.url, elementProperties: rect(p, x, y, w, h) } });
  plan.forEach((elements, i) => {
    const p = 'studio_page_' + String(i).padStart(3, '0');
    q.push(
      { createSlide: { objectId: p, slideLayoutReference: { predefinedLayout: 'BLANK' } } },
      {
        updatePageProperties: {
          objectId: p,
          pageProperties: {
            pageBackgroundFill: {
              solidFill: { color: { rgbColor: { red: 1, green: 1, blue: 1 } }, alpha: 1 },
            },
          },
          fields: 'pageBackgroundFill',
        },
      },
    );

    for (const el of elements) {
      const { p, k, x, y, w, h } = el;
      if ('im' in el) photo(p, k, el.im, x, y, w, h);
      else txt(p, k, el.t, x, y, w, h, el.n, el.italic, el.end, el.serif);
    }
  });
  for (const old of deck.slides || []) q.push({ deleteObject: { objectId: old.objectId } });
  return q;
}

export function Preview({
  plan,
  visible,
  onOverflow,
}: {
  plan: Element[][];
  visible: boolean;
  onOverflow: (issues: string[]) => void;
}) {
  const active = React.useContext(PanelActive);
  const ref = React.useRef<HTMLDivElement>(null);
  React.useLayoutEffect(() => {
    if (!active) return;
    const root = ref.current!;
    function measure() {
      const errors = Array.from(root.querySelectorAll<HTMLElement>('[data-box]'))
        .filter((el) => el.scrollHeight > el.clientHeight || el.scrollWidth > el.clientWidth)
        .map((el) => el.dataset.box!);
      onOverflow(errors);
    }
    measure();
    document.fonts?.addEventListener('loadingdone', measure);
    return () => document.fonts?.removeEventListener('loadingdone', measure);
  }, [plan, onOverflow, active]);
  return (
    <div
      ref={ref}
      aria-hidden={!visible}
      style={
        visible ? {} : { position: 'absolute', visibility: 'hidden', width: 1, height: 1, overflow: 'hidden' }
      }
    >
      {plan.map((elements, i) => (
        <svg key={i} className="w-full bg-white border my-3" viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
          {elements.map((el) => {
            const { x, y, w, h, k } = el;
            if ('im' in el)
              return visible ? (
                <image
                  key={k}
                  href={el.im.url}
                  x={x}
                  y={y}
                  width={w}
                  height={h}
                  preserveAspectRatio="xMidYMid meet"
                />
              ) : null;
            return (
              <foreignObject key={k} x={x} y={y} width={w} height={h} overflow="visible">
                <div
                  data-box={'Page ' + (i + 1) + ' · ' + k}
                  style={{
                    boxSizing: 'border-box',
                    width: w,
                    height: h,
                    padding: '5px 10px',
                    whiteSpace: 'pre-wrap',
                    overflowWrap: 'anywhere',
                    fontSize: el.n,
                    fontFamily: el.serif ? 'Georgia' : 'Arial',
                    fontWeight: 400,
                    letterSpacing: 'normal',
                    lineHeight: leading,
                    textAlign: el.end ? 'right' : 'left',
                    color: 'black',
                  }}
                >
                  {el.t.split(/([\u3400-\u9fff\u3000-\u303f\uff00-\uffef]+)/g).map((t, j) => (
                    <span key={j} style={{ fontStyle: el.italic && j % 2 === 0 ? 'italic' : 'normal' }}>
                      {t}
                    </span>
                  ))}
                </div>
              </foreignObject>
            );
          })}
        </svg>
      ))}
    </div>
  );
}
