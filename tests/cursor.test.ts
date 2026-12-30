import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import { installCursor } from '../src/services/cursor';

test('the trailing cursor yields to the system cursor where that says more, and cleans up', () => {
  const window = new Window();
  const { document } = window;
  (window as any).matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} });
  const names = ['window', 'document', 'Element', 'requestAnimationFrame', 'cancelAnimationFrame'] as const;
  const previous = names.map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const);
  const values: Record<string, unknown> = { window, document, Element: window.Element, requestAnimationFrame: () => 1, cancelAnimationFrame: () => {} };
  for (const name of names) Object.defineProperty(globalThis, name, { value: values[name], configurable: true, writable: true });
  try {
    document.body.innerHTML = '<div data-public-site="true"><p>Text</p><a href="/about"><b>About</b></a><input type="search"><button disabled>Next</button><iframe></iframe><button class="cursor-zoom-in"><i></i></button><div class="cursor-zoom-out"><img class="cursor-default"></div></div><section>Editor</section>';
    const root = document.documentElement;
    const move = (selector: string, pointerType = 'mouse') => {
      document.querySelector(selector)!.dispatchEvent(new window.PointerEvent('pointermove', { bubbles: true, clientX: 40, clientY: 50, pointerType }));
      return [root.classList.contains('has-site-cursor'), Boolean(document.querySelector('.site-cursor.is-over'))];
    };
    const uninstall = installCursor();
    assert.deepEqual(move('p'), [true, false]);
    assert.deepEqual(move('a b'), [true, true]);
    assert.equal(document.querySelector('.site-cursor.is-zoom'), null);
    assert.deepEqual(move('i'), [true, true]);
    assert.ok(document.querySelector('.site-cursor.is-zoom'));
    assert.deepEqual(move('.cursor-zoom-out'), [true, true]);
    assert.equal(document.querySelector('.site-cursor.is-zoom'), null);
    assert.deepEqual(move('img'), [true, false]);
    for (const selector of ['input', 'button[disabled]', 'iframe', 'section']) assert.equal(move(selector)[0], false, selector);
    assert.equal(move('p', 'touch')[0], false);
    move('p');
    uninstall();
    assert.equal(root.classList.contains('has-site-cursor'), false);
    assert.equal(document.querySelector('.site-cursor'), null);
  } finally {
    for (const [name, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete (globalThis as any)[name];
    }
    void window.happyDOM.abort();
  }
});
