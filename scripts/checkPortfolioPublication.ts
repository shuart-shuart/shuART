import archive from '../src/data/archive.json' with { type: 'json' };
import { isPubliclyVisible } from '../src/services/visibility.ts';
import type { Entry } from '../src/types';

// The editor also imports the complete archive. Client-side filtering cannot
// protect a draft once it reaches the bundler.
export function checkPublication(entries: Pick<Entry, 'status' | 'publishAt'>[]) {
  if (
    entries.some((e) => !isPubliclyVisible(e) || (e.publishAt && !Number.isFinite(Date.parse(e.publishAt))))
  )
    throw Error(
      'Build stopped: archive contains unpublished, scheduled or invalidly dated work. Keep private material outside the public repository.',
    );
}
checkPublication(archive.entries as Entry[]);
