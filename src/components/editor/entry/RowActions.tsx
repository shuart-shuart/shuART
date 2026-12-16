import React from 'react';
import { ArrowDown, ArrowUp, X } from 'lucide-react';

export const tableInput = 'block w-full min-w-0 border border-black/20 bg-white px-2 py-1.5 text-sm focus:border-black focus:outline-none';
export const tableHead = 'font-mono-quiet text-[11px] font-normal text-black/55';

/** Move up / move down / remove buttons for one table row. */
export function RowActions({ index, count, name, onMove, onRemove }: { index: number; count: number; name: string; onMove: (index: number, direction: 'up' | 'down') => void; onRemove: (index: number) => void }) {
  const button = 'p-1.5 text-black/55 hover:bg-black/5 hover:text-black disabled:opacity-25 disabled:hover:bg-transparent';
  return (
    <div className="flex shrink-0 items-center">
      <button type="button" className={button} disabled={index === 0} aria-label={`Move ${name} ${index + 1} up`} title="Move up" onClick={() => onMove(index, 'up')}><ArrowUp size={14} /></button>
      <button type="button" className={button} disabled={index === count - 1} aria-label={`Move ${name} ${index + 1} down`} title="Move down" onClick={() => onMove(index, 'down')}><ArrowDown size={14} /></button>
      <button type="button" className={button} aria-label={`Remove ${name} ${index + 1}`} title="Remove" onClick={() => onRemove(index)}><X size={14} /></button>
    </div>
  );
}
