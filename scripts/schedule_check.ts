// Run by the scheduled workflow (bun scripts/schedule_check.ts). Decides whether a
// rebuild is due: some entry is now live (its publish time has passed) but the
// deployed sitemap does not list its page yet. Writes needed=true|false to
// $GITHUB_OUTPUT. Any failure to read the live sitemap errs on the side of rebuilding.
import { readFileSync, appendFileSync } from 'node:fs';
import { isListed, isPubliclyVisible } from '../src/services/visibility';
import { routePath } from '../src/services/routes';
import { SITE_ORIGIN } from '../src/services/site';

const archive = JSON.parse(readFileSync('src/data/archive.json', 'utf8'));
const scheduled = archive.entries.filter((entry: any) => entry.status === 'published' && entry.publishAt);
const due = scheduled.filter((entry: any) => isPubliclyVisible(entry));
const pageUrl = (entry: any) => SITE_ORIGIN + routePath('entry/' + entry.slug);
const live = due.filter(isListed).map(pageUrl);
// Unlisted entries are left out of the sitemap, so their page itself is checked.
const unlisted = due.filter((entry: any) => !isListed(entry)).map(pageUrl);
let needed = false;
let reason = 'no scheduled entries are due';
if (due.length) {
  try {
    const response = await fetch(`${SITE_ORIGIN}/sitemap.xml`, { cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const sitemap = await response.text();
    const missing = live.filter((url: string) => !sitemap.includes(`<loc>${url}</loc>`));
    for (const url of unlisted) {
      const page = await fetch(url, { cache: 'no-store' });
      if (page.status === 404) missing.push(url);
      else if (!page.ok) throw new Error(`HTTP ${page.status}`);
    }
    needed = missing.length > 0;
    reason = needed ? `now live but not deployed: ${missing.join(', ')}` : 'every due entry is already deployed';
  } catch (error) {
    needed = true;
    reason = `could not read the deployed sitemap (${error instanceof Error ? error.message : error})`;
  }
}
console.log(`Scheduled publishing: ${needed ? 'rebuild' : 'skip'} — ${reason}.`);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `needed=${needed}\n`);
