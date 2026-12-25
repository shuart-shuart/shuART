import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import { readAnnotationSelection, watchAnnotationSelection } from '../src/services/annotationSelection';
import type { Entry } from '../src/types';

test('selection can use an entire block boundary while unrelated and multi-block selections are rejected', () => {
  const window = new Window();
  const document = window.document;
  document.body.innerHTML = '<main><div data-annotation-block="a"><p>First <em>marks and dust</em>.</p></div><div data-annotation-block="b"><p>Second block.</p></div></main><footer>Outside</footer>';
  const preview = document.querySelector('main')!;
  const block = document.querySelector('[data-annotation-block="a"]')!;
  const selection = window.getSelection()!;
  const range = document.createRange();
  range.selectNode(block);
  selection.addRange(range);
  const anchor = readAnnotationSelection(preview as unknown as HTMLElement, selection as unknown as Selection);
  assert.equal(anchor?.exact, 'First marks and dust.');
  assert.equal(anchor?.blockId, 'a');
  selection.removeAllRanges(); range.selectNodeContents(preview); selection.addRange(range);
  assert.throws(() => readAnnotationSelection(preview as unknown as HTMLElement, selection as unknown as Selection), /single text block/);
  selection.removeAllRanges(); range.selectNodeContents(document.querySelector('footer')!); selection.addRange(range);
  assert.equal(readAnnotationSelection(preview as unknown as HTMLElement, selection as unknown as Selection), null);
  window.happyDOM.abort();
});

test('document selection tracking covers touch adjustment and pointer release outside the preview, and cleans up', () => {
  const window = new Window();
  let count = 0;
  const stop = watchAnnotationSelection(window.document as unknown as Document, () => count++);
  for (const name of ['selectionchange', 'pointerup', 'keyup']) window.document.dispatchEvent(new window.Event(name));
  assert.equal(count, 3);
  stop(); window.document.dispatchEvent(new window.Event('selectionchange'));
  assert.equal(count, 3);
  window.happyDOM.abort();
});

for (const type of ['note', 'work', 'project'] as const) test(`the ${type} editor preserves selection through footer actions and saves its annotation`, async () => {
  const window = new Window({ url: 'https://hongshuying.art/#editor' });
  const keys = ['window', 'document', 'HTMLElement', 'HTMLInputElement', 'HTMLTextAreaElement', 'Element', 'Node', 'Event', 'MouseEvent', 'KeyboardEvent', 'MutationObserver', 'navigator', 'localStorage', 'requestAnimationFrame', 'IS_REACT_ACT_ENVIRONMENT'];
  const previous = new Map(keys.map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  for (const key of keys) Object.defineProperty(globalThis, key, { configurable: true, writable: true, value: key === 'window' ? window : key === 'requestAnimationFrame' ? (fn: () => void) => setTimeout(fn, 0) : key === 'IS_REACT_ACT_ENVIRONMENT' ? true : (window as any)[key] });
  (window.HTMLElement.prototype as any).scrollIntoView = function () {};
  const React = await import('react');
  const { createRoot } = await import('react-dom/client');
  const { EntryEditorModal } = await import('../src/components/EntryEditorModal');
  const entry: Entry = { id: `test-${type}`, slug: `test-${type}`, title: 'Test entry', type, status: 'published', shortDescription: '', fullText: '', blocks: [{ id: 'body', type: 'html', content: '<p>First <em>marks and dust</em>.</p>' }], tagIds: [], subjects: [], relatedEntryIds: [], createdAt: '', updatedAt: '' };
  let saved: Entry | undefined;
  const root = createRoot(window.document.body.appendChild(window.document.createElement('div')) as unknown as HTMLElement);
  const click = async (selector: string) => {
    const element = window.document.querySelector(selector);
    assert.ok(element, selector);
    await React.act(async () => { element.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true })); });
  };
  try {
    await React.act(async () => root.render(React.createElement(EntryEditorModal, { isOpen: true, entryToEdit: entry, allEntries: [entry], onClose() {}, onOpenEntry() {}, onSave(value) { saved = value; } })));
    await click('#note-annotations-tab');
    const block = window.document.querySelector('[data-annotation-block="body"]')!;
    // Touch handles may adjust the range only after touchend has already fired.
    await React.act(async () => { block.dispatchEvent(new window.Event('touchend', { bubbles: true })); });
    const selection = window.getSelection()!;
    const range = window.document.createRange(); range.selectNodeContents(block.querySelector('em')!);
    await React.act(async () => { selection.removeAllRanges(); selection.addRange(range); window.document.dispatchEvent(new window.Event('selectionchange')); });
    assert.equal(window.document.querySelector('.note-annotation-selection')?.textContent, 'Selected: “marks and dust”');
    // Clicking the toolbar must not discard an already captured passage.
    await React.act(async () => { selection.removeAllRanges(); window.document.dispatchEvent(new window.Event('selectionchange')); });
    await click('.entry-annotation-footer button');
    assert.equal(window.document.querySelector('.note-annotation-composer blockquote')?.textContent, 'marks and dust');
    assert.equal((window.document.querySelector('button[form="entry-editor-form"]') as any).disabled, true);
    const textarea = window.document.querySelector('.note-annotation-composer textarea')!;
    await React.act(async () => {
      Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value')!.set!.call(textarea, 'A later thought');
      textarea.dispatchEvent(new window.Event('input', { bubbles: true }));
    });
    const buttons = [...window.document.querySelectorAll('.entry-annotation-footer button')];
    const add = buttons.find(button => button.textContent === 'Add annotation')!;
    assert.ok(add);
    await React.act(async () => { add.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true })); });
    assert.equal((window.document.querySelector('button[form="entry-editor-form"]') as any).disabled, false);
    await React.act(async () => { window.document.querySelector('#entry-editor-form')!.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true })); });
    assert.equal(saved?.annotations?.[0].text, 'A later thought');
    assert.equal(saved?.annotations?.[0].anchor?.exact, 'marks and dust');
  } finally {
    await React.act(async () => root.unmount());
    window.happyDOM.abort();
    for (const key of keys) { const descriptor = previous.get(key); if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete (globalThis as any)[key]; }
  }
});

