import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
// Fixed test data: artist-edited archive content must never break deployment checks.
const archive = { settings: { about: {
  title: 'Hong Shu-ying 方舒颖 (b. 1997)', artistName: 'hoards images and stories to make sense of how things are learned and passed on.',
  biography: 'Existing full biography.', shortBiography: 'Short biography shown by default.',
  contactTitle: 'Contact', contactText: '',
  highlights: ['Solo exhibitions','Recognition','Education and residency'].map((title,i)=>({id:`highlight-${i}`,title,text:'Editable credentials.'})),
  sections: [
    {id:'cv-links',title:'CV',text:'[View CV](https://example.org/cv.pdf)',items:[]},
    {id:'structure',role:'statement',title:'Statement',text:'',items:Array.from({length:6},(_,i)=>({id:`point-${i}`,title:`${i+1}] A statement heading`,text:'Statement body.'}))}
  ]
} } };
import { AboutView } from '../src/components/AboutView';
import { githubFailureMessage } from '../src/services/githubPublishing';
import type { SiteSettings } from '../src/types';

test('About starts with a collapsed full biography, three summary columns, six statement rows and the existing CV', () => {
  const html = renderToStaticMarkup(React.createElement(AboutView, { siteSettings: { ...archive.settings, about: { ...archive.settings.about, introImage: undefined } } as unknown as SiteSettings, onNavigateView() {} }));
  assert.match(html, /aria-expanded="false"/);
  assert.match(html, /hidden="" class="space-y-5"/);
  assert.match(html, /Short biography shown by default/);
  assert.match(html, /Annotated score image slot/);
  assert.match(html, /Solo exhibitions/);
  assert.match(html, /Recognition/);
  assert.match(html, /Education and residency/);
  assert.match(html, /Full CV/);
  assert.equal((html.match(/class="about-statement-row"/g) || []).length, 6);
});

test('GitHub failures identify the blocked operation, retain the draft, distinguish rate limits and redact tokens', () => {
  const denied = githubFailureMessage(403, 'Resource not accessible by personal access token', '/git/blobs', 'POST', '4999', null);
  assert.match(denied, /uploading archive\/media content/);
  assert.match(denied, /Resource not accessible by personal access token/);
  assert.match(denied, /Contents: Read and write/);
  assert.match(denied, /draft is retained/);
  const limited = githubFailureMessage(403, 'API rate limit exceeded', '/git/commits', 'POST', '0', '1800000000');
  assert.match(limited, /rate limit blocked creating the commit/);
  assert.doesNotMatch(limited, /Contents: Read and write/);
  assert.doesNotMatch(githubFailureMessage(403, 'github_pat_fakeSecret', '', 'GET', null, null), /github_pat_fakeSecret/);
});

test('About has one lead h1, separate statement numbers, preserved credentials and safe emphasis', () => {
  const settings = structuredClone(archive.settings) as unknown as SiteSettings;
  settings.about!.sections.find(s=>s.id==='structure')!.items[0].text='A **shared system** stays useful.';
  const html=renderToStaticMarkup(React.createElement(AboutView,{siteSettings:settings,onNavigateView(){}}));
  assert.equal((html.match(/<h1\b/g)||[]).length,1);
  assert.ok(html.includes('class="about-label mb-4">About</p>'));
  assert.doesNotMatch(html, /b\. 1997/);
  assert.ok(html.includes('hoards images and stories'));
  assert.doesNotMatch(html,/>1\] I think/);
  assert.match(html,/<strong[^>]*font-medium[^>]*>shared system<\/strong>/);
  assert.ok(!html.includes('**shared system**'));
  assert.match(html,/Read more ↓/);
  assert.match(html,/aria-controls=/);
  assert.match(html,/about-sidebar/);
});


test('editing credential labels or emptying a credential block remains valid', () => {
  const settings=structuredClone(archive.settings) as unknown as SiteSettings;
  settings.about!.highlights![2]={id:'education',title:'Education & Recognition',text:''};
  const html=renderToStaticMarkup(React.createElement(AboutView,{siteSettings:settings,onNavigateView(){}}));
  assert.match(html,/Education &amp; Recognition/);
  assert.equal((html.match(/<h1\b/g)||[]).length,1);
});
