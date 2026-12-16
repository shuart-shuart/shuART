import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { normalizeAbout, normalizeSiteSettings, profileOf, artistDisplayName, cvUrlOf } from '../src/services/aboutProfile';
import { AboutView } from '../src/components/AboutView';
import { pageMetadata } from '../src/services/seo';
import type { AboutContent, SiteSettings } from '../src/types';

const legacy = {
  title: 'Hong Shu-ying 方舒颖 (b. 1997)',
  artistName: 'Hong Shu-ying hoards images and stories. ',
  biography: 'First paragraph.',
  shortBiography: 'Short.',
  highlights: [{ id: 'h', title: 'Solo exhibitions', text: '[title]A[/title],\nVenue (SG, 2024)\n\n[title]B[/title],\nVenue (TW, 2024)' }],
  sections: [
    { id: 'bio-more', role: 'biography', title: '', text: '', items: [{ id: 'a', title: '', text: 'Second paragraph.' }, { id: 'b', title: '', text: 'Third paragraph.' }] },
    { id: 'cv-links', title: 'CV', text: '[View CV](https://docs.google.com/document/d/DOC123/edit?usp=drivesdk) · [Download CV (PDF)](https://docs.google.com/document/d/DOC123/export?format=pdf)', items: [] },
    { id: 'structure', role: 'statement', title: 'STATEMENT', text: '', items: [{ id: 's1', title: '1] I think of copying. ', text: 'Body one.' }, { id: 's2', title: '2] Second point.', text: 'Body two.' }] },
  ],
  contactTitle: 'Contact',
  contactText: '[me@example.org](mailto:me@example.org)',
} as unknown as AboutContent;

test('older About saves are split into name, Chinese name, birth year, tagline and CV link', () => {
  assert.deepEqual(profileOf(legacy), { name: 'Hong Shu-ying', nameZh: '方舒颖', born: '1997' });
  assert.equal(artistDisplayName(legacy), 'Hong Shu-ying 方舒颖');
  assert.equal(cvUrlOf(legacy), 'https://docs.google.com/document/d/DOC123/edit');
  const about = normalizeAbout(legacy);
  assert.equal(about.tagline, 'hoards images and stories.');
  assert.equal(about.biography, 'First paragraph.\n\nSecond paragraph.\n\nThird paragraph.');
  assert.deepEqual(about.sections.map(s => s.id), ['structure']);
  assert.deepEqual(about.sections[0].items.map(i => i.title), ['I think of copying.', 'Second point.']);
  for (const key of ['title', 'artistName', 'contactTitle', 'contactText']) assert.ok(!(key in about), key);
  assert.deepEqual(normalizeAbout(about), about, 'normalising twice changes nothing');
});

test('the public About page reads the same before and after the clean-up', () => {
  // Same text, links and paragraphs; only wrapper elements (with equal spacing) differ.
  const strip = (html: string) => html.replace(/<div class="space-y-3">|<\/div>/g, '').replace(/ id="[^"]*"| aria-controls="[^"]*"/g, '').replace(/\s+</g, '<');
  const before = renderToStaticMarkup(React.createElement(AboutView, { siteSettings: { about: legacy, footer: { links: [{ id: 'e', label: 'me@example.org', url: 'mailto:me@example.org' }] } } as unknown as SiteSettings, onNavigateView() {} }));
  const after = renderToStaticMarkup(React.createElement(AboutView, { siteSettings: normalizeSiteSettings({ about: legacy, footer: { artistName: 'x', description: '', links: [{ id: 'e', label: 'me@example.org', url: 'mailto:me@example.org' }] } } as unknown as SiteSettings), onNavigateView() {} }));
  assert.equal(strip(after), strip(before));
  assert.ok(after.replace(/<[^>]+>/g, '').includes('Hong Shu-ying 方舒颖 hoards images and stories.'));
});

test('the profile name feeds page titles and search data', () => {
  const settings = { about: { name: 'Ada Lee', nameZh: '李', born: '1990', biography: '', sections: [] } } as unknown as SiteSettings;
  const about = pageMetadata('about', [], [], settings);
  assert.equal(about.title, 'About — Ada Lee 李');
  assert.equal(about.siteName, 'Ada Lee 李');
  const person = (about.schema['@graph'] as any[])[0];
  assert.equal(person.name, 'Ada Lee');
  assert.deepEqual(person.alternateName, ['李', 'Lee Ada']);
  assert.equal(person.birthDate, '1990');
});
