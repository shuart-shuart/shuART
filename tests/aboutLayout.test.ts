import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import archive from '../src/data/archive.json';
import { AboutView } from '../src/components/AboutView';
import { githubFailureMessage } from '../src/services/githubPublishing';
import type { SiteSettings } from '../src/types';

test('About starts with a collapsed full biography, three summary columns, six statement rows and the existing CV', () => {
  const html = renderToStaticMarkup(React.createElement(AboutView, { siteSettings: { ...archive.settings, about: { ...archive.settings.about, introImage: undefined } } as SiteSettings, onNavigateView() {} }));
  assert.match(html, /aria-expanded="false"/);
  assert.match(html, /hidden="" class="space-y-6"/);
  assert.match(html, /Working across moving images, prints and printed matter/);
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
