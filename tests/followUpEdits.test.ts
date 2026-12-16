import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { chineseText } from '../src/services/chineseText';

test('hyphenated words never break at the hyphen', () => {
  const html = renderToStaticMarkup(React.createElement('p', null, chineseText('Accordion book, Self-published, 16-page folio 方')));
  assert.ok(html.includes('<span class="whitespace-nowrap">Self-published</span>'));
  assert.ok(html.includes('<span class="whitespace-nowrap">16-page</span>'));
  assert.ok(html.includes('<span lang="zh-Hans">方</span>'));
  assert.equal(renderToStaticMarkup(React.createElement('p', null, chineseText('no hyphens - here'))), '<p>no hyphens - here</p>');
});
