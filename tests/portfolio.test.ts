import test from 'node:test';
import assert from 'node:assert/strict';
import type { Entry, AboutContent } from '../src/types';
import {
  chosenImages,
  compose,
  info,
  DEFAULT_CONTENT,
  PRESETS,
  validateConfig,
  parseSaleCSV,
  saleText,
  fileName,
} from '../src/components/editor/portfolio/model';
import { layout, makeRequests } from '../src/components/editor/portfolio/layout';
import { api, pdfBlob } from '../src/components/editor/portfolio/google';
import { checkPublication } from '../scripts/checkPortfolioPublication';

const e = {
  id: 'a',
  title: 'Study',
  titleZh: '習作',
  date: '2025',
  medium: 'Ink',
  shortDescription: 'Words',
  images: ['1', '2', '3', '4'].map((id) => ({
    id,
    url: 'https://example.org/' + id,
    caption: 'View ' + id,
    credit: 'Artist',
  })),
} as Entry;
const raw = {
  version: 1,
  sequence: ['missing', 'a', 'a'],
  extras: { bio: true, statement: true, highlights: true },
};
const about = {
  shortBiography: 'Artist',
  sections: [
    {
      id: 's',
      role: 'statement',
      items: [
        { id: 'i', text: 'One' },
        { id: 'j', text: 'Two' },
      ],
    },
  ],
  highlights: [{ id: 'h', title: 'Show', text: 'Museum' }],
} as AboutContent;
test('preset limits and image budgets', () =>
  assert.deepEqual(
    PRESETS.map((p) => [p.name, p.limit, p.images]),
    [
      ['Residency', 15, 3],
      ['Exhibition', 20, 4],
      ['Publishing', 15, 4],
      ['Moving image', 10, 3],
    ],
  ));
test('manual order and inherited overrides', () => {
  assert.deepEqual(
    chosenImages(e, 2, { a: { imageIds: ['4', '2', '3'] } }).map((i) => i.id),
    ['4', '2'],
  );
  assert.equal(info(e, 'short', DEFAULT_CONTENT, { fields: { medium: false } }), '2025\n\nWords');
  assert.equal(
    info(e, 'short', DEFAULT_CONTENT, { description: 'custom', text: '中文' }),
    '2025\nInk\n\n中文',
  );
});
test('v1 restores known items only, removes unexpected keys and rejects invalid input', () => {
  const c = validateConfig({ ...raw, price: 'private', content: { price: true } }, [e], about);
  assert.deepEqual(c.sequence, ['a']);
  assert.ok(!JSON.stringify(c).includes('price'));
  for (const x of [
    null,
    {},
    { ...raw, mode: 'sales' },
    { ...raw, sequence: [5] },
    { ...raw, title: 'a'.repeat(501) },
  ])
    assert.throws(() => validateConfig(x, [e]));
  assert.equal(compose([], 1, {}, c.extras, about).length, 5);
  assert.equal(compose([], 1, {}, { ...c.extras, items: ['statement-s-j'] }, about)[1].kind, 'text');
});
test('native Slides use every layout string and image', () => {
  const pages = compose([e], 4, {}, raw.extras, about);
  const plan = layout(pages, 'Portfolio', 'Review', '2025', 'short', DEFAULT_CONTENT, {});
  const requests = makeRequests(plan, {
    presentationId: 'id',
    pageSize: { width: { magnitude: 720, unit: 'PT' }, height: { magnitude: 405, unit: 'PT' } },
  });
  const strings = plan.flat().flatMap((el) => ('t' in el ? [el.t] : []));
  assert.ok(strings.includes('習作\nStudy') && strings.some((s) => s.includes('Photo: Artist')));
  assert.deepEqual(
    requests.flatMap((r) => (r.insertText ? [(r.insertText as { text: string }).text] : [])),
    strings,
  );
  assert.equal(requests.filter((r) => r.createImage).length, 4);
});
test('CSV validation, unconfirmed and NFS suppression', () => {
  for (const bad of [
    '',
    'parentId,title\na,"',
    'parentId,title\nb,Test',
    'parentId,title,title\na,A,B',
    'parentId,title\na,A,B',
  ])
    assert.throws(() => parseSaleCSV(bad, [e]));
  const [o] = parseSaleCSV('parentId,title,price\r\na,"Work, A",SGD 100', [e]);
  const fields = { size: true, edition: true, price: true, availability: true };
  assert.equal(saleText(o, fields), '');
  assert.equal(
    saleText({ ...o, confirmed: true, availability: 'nfs' }, fields),
    'Availability: Not for sale',
  );
});
test('filename, PDF envelope and revoked access', async () => {
  assert.doesNotMatch(fileName('a:/?*', 'x'), /[:/?*]/);
  for (const body of ['bad', '%PDF-truncated'])
    await assert.rejects(pdfBlob(new Response(body, { headers: { 'Content-Type': 'application/pdf' } })));
  await assert.rejects(pdfBlob(new Response('%PDF- fake %%EOF')));
  await assert.rejects(pdfBlob(new Response(null, { status: 401 })), /expired/);
  await assert.rejects(api('data:application/json,invalid', 'fake'));
});
test('deployment rejects private or scheduled entries', () => {
  assert.throws(() => checkPublication([{ status: 'draft' }]));
  assert.throws(() => checkPublication([{ status: 'published', publishAt: '2999-01-01' }]));
});

import { diagnostic } from '../src/components/editor/portfolio/google';
test('stage diagnostics never echo Google messages, IDs, credentials or URLs', async (t) => {
  const secret = 'PRIVATE fake-token https://example.org/secret';
  assert.equal(diagnostic(new Error(secret), 'AUTH').includes(secret), false);
  for (const [suffix, status, detail, expected] of [
    ['', 500, secret, 'CREATE'],
    ['', 401, secret, 'EXPIRED'],
    ['', 403, secret, 'ACCESS'],
    [':batchUpdate', 400, 'Invalid requests[4].createImage ' + secret, 'IMAGE'],
    [':batchUpdate', 400, secret, 'DRAFT'],
    ['', 429, secret, 'LIMIT'],
  ] as const) {
    const stub = t.mock.method(globalThis, 'fetch', async () =>
      Response.json({ error: { message: detail } }, { status }),
    );
    try {
      await assert.rejects(api('https://example.org/' + suffix, 'fake-token', {}), (e) => {
        const msg = diagnostic(e, 'AUTH');
        assert.ok(msg.startsWith('[PB-' + expected + ' HTTP ' + status + ']'));
        assert.doesNotMatch(msg, /PRIVATE|fake-token|example.org/);
        return true;
      });
    } finally {
      stub.mock.restore();
    }
  }
  await assert.rejects(
    pdfBlob(Response.json({ error: { errors: [{ reason: 'exportSizeLimitExceeded' }] } }, { status: 403 })),
    /PB-PDF_SIZE/,
  );
  await assert.rejects(pdfBlob(new Response(secret, { status: 500 })), /PB-PDF HTTP 500/);
  await assert.rejects(pdfBlob(new Response(secret)), /PB-PDF_INVALID/);
});
