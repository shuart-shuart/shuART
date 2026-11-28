import React, { useLayoutEffect, useRef } from 'react';

/** CSS Grid keeps DOM/sort order; measured spans let each card end naturally. */
export function IndexMasonryItem({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const wrapper = ref.current;
    const card = wrapper?.firstElementChild;
    if (!wrapper || !card) return;
    const measure = () => {
      const gap = parseFloat(getComputedStyle(wrapper.parentElement!).getPropertyValue('--index-card-gap')) || 16;
      wrapper.style.gridRowEnd = `span ${Math.ceil(card.getBoundingClientRect().height + gap)}`;
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure);
    observer?.observe(card);
    window.addEventListener('resize', measure);
    return () => { observer?.disconnect(); window.removeEventListener('resize', measure); };
  }, []);
  return <div ref={ref} className={`index-masonry-item min-w-0 ${className}`}>{children}</div>;
}
