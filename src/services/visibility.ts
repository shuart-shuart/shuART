import type { Entry } from '../types';

/**
 * Whether visitors may see an entry right now. A Published entry with a
 * future `publishAt` is committed to GitHub but stays hidden until that time.
 */
export function isPubliclyVisible(entry: Pick<Entry, 'status' | 'publishAt'>, now = Date.now()): boolean {
  if (entry.status !== 'published') return false;
  if (!entry.publishAt) return true;
  const at = Date.parse(entry.publishAt);
  return !Number.isFinite(at) || at <= now;
}

/** Published with a publish time still in the future. */
export function isScheduled(entry: Pick<Entry, 'status' | 'publishAt'>, now = Date.now()): boolean {
  return entry.status === 'published' && !isPubliclyVisible(entry, now);
}

const pad = (n: number) => String(n).padStart(2, '0');

/** ISO timestamp -> value for <input type="datetime-local"> in the browser's time zone. */
export function toDateTimeLocal(iso: string | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return '';
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** <input type="datetime-local"> value (browser's time zone) -> ISO timestamp. */
export function fromDateTimeLocal(value: string): string | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString() : undefined;
}

export function formatPublishAt(iso: string): string {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return iso;
  return date.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function localTimeZoneName(): string {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'your local time'; } catch { return 'your local time'; }
}
