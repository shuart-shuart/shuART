import React from 'react';
import { ArrowDown, ArrowUp, X } from 'lucide-react';

export const inputClass = 'w-full border border-black/20 bg-white p-2 text-sm focus:border-black';
export const linkButtonClass = 'text-xs underline decoration-dotted underline-offset-4 hover:text-black/60 disabled:opacity-40 disabled:no-underline';
export const newId = () => crypto.randomUUID();

/** A titled block within a Site page. */
export function SitePanel({ title, description, children, actions }: { title: string; description?: React.ReactNode; children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <section className="space-y-4 border-t border-black/10 pt-5 first:border-t-0 first:pt-0" aria-label={title}>
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h3 className="font-editorial text-lg leading-tight text-black">{title}</h3>
          {description && <p className="mt-1 text-xs text-black/60">{description}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

export function TextInput({ label, value, onChange, placeholder, hint, type = 'text', inputMode, className = '' }: {
  label: string; value: string; onChange: (value: string) => void; placeholder?: string; hint?: string; type?: string; inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode']; className?: string;
}) {
  const id = React.useId();
  return (
    <div className={`space-y-1 ${className}`}>
      <label htmlFor={id} className="block font-mono-quiet text-[11px] text-black/60">{label}</label>
      <input id={id} type={type} inputMode={inputMode} className={inputClass} value={value} placeholder={placeholder} onChange={event => onChange(event.target.value)} aria-describedby={hint ? `${id}-hint` : undefined} />
      {hint && <p id={`${id}-hint`} className="text-[11px] text-black/55">{hint}</p>}
    </div>
  );
}

function move<T>(items: T[], from: number, to: number) {
  const next = [...items];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

/** Rows that can be reordered, removed and added to. */
export function ListEditor<T>({ items, onChange, render, create, addLabel, itemName, numbered = false, itemKey = (_item, index) => String(index) }: {
  items: T[];
  onChange: (items: T[]) => void;
  render: (item: T, update: (item: T) => void, index: number) => React.ReactNode;
  create: () => T;
  addLabel: string;
  itemName: string;
  numbered?: boolean;
  itemKey?: (item: T, index: number) => string;
}) {
  const iconButton = 'p-1.5 text-black/55 hover:bg-black/5 hover:text-black disabled:opacity-25 disabled:hover:bg-transparent';
  return (
    <div className="space-y-2">
      {items.length > 0 && <ol className="divide-y divide-black/10 border-y border-black/10">
        {items.map((item, index) => (
          <li key={itemKey(item, index)} className="flex items-start gap-2 py-3">
            {numbered && <span aria-hidden="true" className="w-5 shrink-0 pt-1 text-right font-editorial text-sm text-black/50">{index + 1}</span>}
            <div className="min-w-0 flex-1 space-y-2">{render(item, value => onChange(items.map((existing, i) => i === index ? value : existing)), index)}</div>
            <div className="flex shrink-0 flex-col sm:flex-row">
              <button type="button" className={iconButton} disabled={index === 0} aria-label={`Move ${itemName} ${index + 1} up`} title="Move up" onClick={() => onChange(move(items, index, index - 1))}><ArrowUp size={14} /></button>
              <button type="button" className={iconButton} disabled={index === items.length - 1} aria-label={`Move ${itemName} ${index + 1} down`} title="Move down" onClick={() => onChange(move(items, index, index + 1))}><ArrowDown size={14} /></button>
              <button type="button" className={iconButton} aria-label={`Remove ${itemName} ${index + 1}`} title="Remove" onClick={() => onChange(items.filter((_, i) => i !== index))}><X size={14} /></button>
            </div>
          </li>
        ))}
      </ol>}
      <button type="button" className={linkButtonClass} onClick={() => onChange([...items, create()])}>{addLabel}</button>
    </div>
  );
}
