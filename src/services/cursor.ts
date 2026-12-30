// A dot sits on the pointer; a ring closes part of the gap to it on every frame.
// Over anything clickable the ring opens and both take the site's ochre;
// over images that open larger the dot becomes a plus.
// Styles: "Trailing cursor" in src/index.css.
const EASE = 0.1; // share of the gap closed per 60Hz frame: lower floats, higher snaps
const MEDIA = '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) and (forced-colors: none)';
const CLICKABLE = 'a[href], button, summary, label, [role="button"], input[type="checkbox"], input[type="radio"], .cursor-pointer, .cursor-zoom-in, .cursor-zoom-out';
// The system cursor says more here: typing, turning or dragging pages, disabled
// controls, native menus. Embedded pages report no pointer movement at all.
const NATIVE = 'input:not([type="checkbox"], [type="radio"]), textarea, select, [contenteditable="true"], :disabled, iframe, .cursor-w-resize, .cursor-e-resize, .cursor-grab';

export function installCursor(): () => void {
  const root = document.documentElement;
  const allowed = window.matchMedia(MEDIA);
  const cursor = document.createElement('div');
  cursor.className = 'site-cursor';
  cursor.setAttribute('aria-hidden', 'true');
  const ring = document.createElement('span');
  ring.className = 'site-cursor-ring';
  const dot = document.createElement('span');
  dot.className = 'site-cursor-dot';
  cursor.append(ring, dot);

  let x = 0, y = 0; // pointer
  let ringX = 0, ringY = 0;
  let last = 0; // time of the previous frame; 0 while the ring is at rest
  let frame = 0;
  let recheck = 0;

  const place = (element: HTMLElement, left: number, top: number) => {
    element.style.transform = `translate3d(${left}px, ${top}px, 0)`;
  };

  const follow = (now: number) => {
    // Time-based, so the trail feels the same on 60Hz and 120Hz screens.
    const share = 1 - (1 - EASE) ** (Math.max(0, now - last) / (1000 / 60));
    last = now;
    ringX += (x - ringX) * share;
    ringY += (y - ringY) * share;
    if (Math.hypot(x - ringX, y - ringY) < 0.1) {
      ringX = x;
      ringY = y;
      last = 0;
    } else frame = requestAnimationFrame(follow);
    place(ring, ringX, ringY);
  };

  const hide = () => root.classList.remove('has-site-cursor');

  const update = (target: EventTarget | null) => {
    if (!allowed.matches || !(target instanceof Element) || !target.closest('[data-public-site="true"]') || target.closest(NATIVE)) return hide();
    // Only the fullscreen element's own contents are painted in fullscreen.
    const host = document.fullscreenElement ?? document.body;
    if (cursor.parentNode !== host) host.append(cursor);
    // An enlarged image sits on a click-to-close backdrop but isn't clickable itself.
    const nearest = target.closest(`${CLICKABLE}, .cursor-default`);
    cursor.classList.toggle('is-over', Boolean(nearest?.matches(CLICKABLE)));
    cursor.classList.toggle('is-zoom', Boolean(nearest?.matches('.cursor-zoom-in')));
    if (!root.classList.contains('has-site-cursor')) {
      // Start under the pointer rather than sliding in from where it was last seen.
      ringX = x;
      ringY = y;
      place(ring, x, y);
      root.classList.add('has-site-cursor');
    }
    place(dot, x, y);
    if (!last && (x !== ringX || y !== ringY)) {
      last = performance.now();
      frame = requestAnimationFrame(follow);
    }
  };

  const track = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return hide();
    x = event.clientX;
    y = event.clientY;
    update(event.target);
  };
  // Pages, the lightbox and fullscreen change under a still pointer.
  const refresh = () => {
    cancelAnimationFrame(recheck);
    recheck = requestAnimationFrame(() => {
      if (root.classList.contains('has-site-cursor')) update(document.elementFromPoint(x, y));
    });
  };

  window.addEventListener('pointermove', track, { passive: true });
  // Also fires when the page scrolls under a still pointer.
  window.addEventListener('pointerover', track, { passive: true });
  window.addEventListener('click', refresh);
  document.addEventListener('fullscreenchange', refresh);
  root.addEventListener('pointerleave', hide);
  allowed.addEventListener('change', hide);

  return () => {
    window.removeEventListener('pointermove', track);
    window.removeEventListener('pointerover', track);
    window.removeEventListener('click', refresh);
    document.removeEventListener('fullscreenchange', refresh);
    root.removeEventListener('pointerleave', hide);
    allowed.removeEventListener('change', hide);
    cancelAnimationFrame(frame);
    cancelAnimationFrame(recheck);
    hide();
    cursor.remove();
  };
}
