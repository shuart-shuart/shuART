import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ON_PAPER_TITLE, normalizeOnPaperTitle, onPaperText } from '../src/services/onPaperTitle';
import { renderFormattedText } from '../src/services/formatting';
import { EntryTitle } from '../src/components/EntryTitle';
import { chineseText } from '../src/services/chineseText';
import { formattedBodyToHtml } from '../src/services/bodyHtml';
import { htmlContentToText } from '../src/services/htmlContent';

test('on paper has one canonical spelling with six ordinary spaces', () => {
  for (const title of ['|| on paper','| | on paper','|\u200b\u200b\u2005\u2005| on paper',ON_PAPER_TITLE]) assert.equal(normalizeOnPaperTitle(title), ON_PAPER_TITLE);
  assert.equal(normalizeOnPaperTitle('Other  spacing stays.'), 'Other  spacing stays.');
});
test('titles, linked prose and Chinese text preserve the six-space mark in HTML', () => {
  const cases = [onPaperText(ON_PAPER_TITLE),renderFormattedText(`[${ON_PAPER_TITLE}](#entry/onpaper)`),React.createElement(EntryTitle,{entry:{title:ON_PAPER_TITLE},primaryClassName:'font-editorial',chineseClassName:'font-editorial'}),chineseText('项目 '+ON_PAPER_TITLE)];
  for(const node of cases){const html=renderToStaticMarkup(React.createElement(React.Fragment,null,node));assert.ok(html.includes('class="on-paper-mark" aria-hidden="true">|      |</span>'),html);}
  const prose=renderToStaticMarkup(React.createElement(React.Fragment,null,renderFormattedText('Ordinary words still wrap.')));
  assert.ok(!prose.includes('on-paper-mark'));
});
test('body HTML keeps the spacing treatment through sanitization and text extraction', () => {
  const html=formattedBodyToHtml(`[title]${ON_PAPER_TITLE}[/title] is a residency.`);
  assert.ok(html.includes('class="on-paper-mark" aria-hidden="true">|      |</span>'));
  assert.equal(htmlContentToText(html),ON_PAPER_TITLE+' is a residency.');
});
