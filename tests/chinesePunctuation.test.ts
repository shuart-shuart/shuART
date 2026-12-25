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
