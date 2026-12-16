import test from 'node:test';
import assert from 'node:assert/strict';
import { historySentence } from '../src/components/editor/entry/PresentationHistorySection';
import { creditRoleText } from '../src/components/editor/entry/CreditsSection';

test('history rows preview the sentence the entry page writes', () => {
  const base = { id: 'r', title: '', venue: '', location: '', date: '' };
  assert.equal(historySentence({ ...base, action: 'screened', title: 'Fest', venue: 'Hall', location: 'Singapore', date: '2026' }), 'screened at Fest (Hall, Singapore, 2026).');
  assert.equal(historySentence({ ...base, venue: 'Esplanade', date: '2024' }), 'presented at Esplanade (2024).');
  assert.equal(historySentence({ ...base, action: 'shown', title: 'Show', curator: 'A. Curator', attribution: 'curated' }), 'shown at Show, curated by A. Curator.');
  assert.equal(historySentence(base), '');
});

test('credit roles read the same whether they were chosen from the old list or typed', () => {
  assert.equal(creditRoleText({ id: 'a', role: 'publisher', name: 'X' }), 'Publisher');
  assert.equal(creditRoleText({ id: 'b', role: 'custom', customRole: 'Special Thanks', name: 'Y' }), 'Special Thanks');
});
