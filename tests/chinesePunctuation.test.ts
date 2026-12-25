import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { chineseText } from '../src/services/chineseText';

const html = (text: string) => renderToStaticMarkup(React.createElement(React.Fragment, null, chineseText(text)));

test('Chinese punctuation stays inside the Chinese run', () => {
  assert.equal(html('留下的是“白”——空白的白。'), '<span lang="zh-Hans">留下的是“白”——空白的白。</span>');
  assert.equal(html('花·瓶·画 flower'), '<span lang="zh-Hans">花·瓶·画</span> flower');
});
test('English quotation marks and dashes are left alone', () => {
  assert.equal(html('the “white” of a blank — after'), 'the “white” of a blank — after');
  assert.equal(html('尘惦 · chen dian'), '<span lang="zh-Hans">尘惦</span> · chen dian');
});

import { onPaperText } from '../src/services/onPaperTitle';
import { formattedTextToSpokenText, formattedTextToPlainText } from '../src/services/formatting';
test('on paper is read as "on paper": the bars are hidden from screen readers', () => {
  const out = renderToStaticMarkup(React.createElement(React.Fragment, null, onPaperText('|      | on paper')));
  assert.equal(out, '<span class="on-paper-mark" aria-hidden="true">|      |</span> on paper');
  assert.equal(formattedTextToSpokenText('|      | on paper — documentation image 1'), 'on paper — documentation image 1');
  // Sorting and editing still see the stored title.
  assert.equal(formattedTextToPlainText('|      | on paper'), '|      | on paper');
});
