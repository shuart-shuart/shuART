import React from 'react';
import type { Entry } from '../types';
import catalogue from '../data/catalogue.json';
import { ArtworkImage } from './ArtworkImage';
import { EntryTitle } from './EntryTitle';
import { routePath } from '../services/routes';
import { formattedTextToPlainText } from '../services/formatting';
import { catalogueGroups, coverImage, workImage, type CatalogueData, type CatalogueWork } from '../services/catalogue';

const TITLE_ZH = /^([\p{Script=Han}·\s/–—-]+?)\s+(.+)$/u;

function WorkTitle({ title }: { title: string }) {
  const match = title.match(TITLE_ZH);
  if (!match) return <>{title}</>;
  return <><span lang="zh-Hans">{match[1]}</span> {match[2]}</>;
}

const key = (v: string) => v.normalize('NFKC').toLowerCase().replace(/[\s\p{P}]+/gu, '');

function isProjectTitle(text: string, entry: Entry) {
  const t = formattedTextToPlainText(entry.title);
  return [t, (entry.titleZh || '') + t].some(v => key(v) === key(text));
}

function details(work: CatalogueWork) {
  return [work.medium, work.dimensions, work.edition && (/^(unique|open)/i.test(work.edition) ? work.edition : 'Edition of ' + work.edition)].filter(Boolean);
}

export const CatalogueView: React.FC<{ entries: Entry[]; onSelectEntry: (slug: string) => void }> = ({ entries, onSelectEntry }) => {
  const groups = catalogueGroups(catalogue as CatalogueData, entries);
  const count = groups.reduce((n, g) => n + g.works.length, 0);
  const follow = (event: React.MouseEvent<HTMLAnchorElement>, slug: string) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onSelectEntry(slug);
  };
  return <div className="site-container catalogue-page animate-fadeIn">
    <header className="catalogue-intro">
      <h1 className="font-editorial font-normal">Catalogue of works</h1>
      <p>{count} works and publications, grouped by project, most recent first. For availability and enquiries, please get in touch.</p>
    </header>
    {groups.map(group => {
      const entry = group.entry!;
      const cover = coverImage(entry);
      const href = routePath('entry/' + entry.slug);
      return <section key={group.key} className="catalogue-group" aria-labelledby={'cat-' + entry.slug}>
        <a href={href} onClick={event => follow(event, entry.slug)} className="catalogue-cover" tabIndex={-1} aria-hidden="true">
          {cover && <ArtworkImage thumbnail src={cover.url} alt="" loading="lazy" sizes="(min-width: 860px) 240px, 40vw" className="block w-full h-auto" />}
        </a>
        <div className="catalogue-body">
          <h2 id={'cat-' + entry.slug} className="catalogue-project">
            <a href={href} onClick={event => follow(event, entry.slug)}>
              <EntryTitle entry={entry} primaryClassName="" chineseClassName="" inline />
            </a>
            {entry.date && <span className="catalogue-year">{entry.date}</span>}
          </h2>
          <ol className="catalogue-works">
            {group.works.map((work, index) => {
              const image = workImage(work, entry);
              return <li key={index} className="catalogue-work">
                {image && <ArtworkImage thumbnail src={image.url} alt={formattedTextToPlainText(image.alt || image.caption || work.title)} loading="lazy" sizes="96px" className="catalogue-work-image" />}
                <div>
                  <p className={'catalogue-work-title' + (group.works.length === 1 && isProjectTitle(work.title, entry) ? ' sr-only' : '')}><WorkTitle title={work.title} />{work.year && work.year !== entry.date && <span className="catalogue-year">{work.year}</span>}</p>
                  {work.series && !isProjectTitle(work.series, entry) && <p className="catalogue-meta">from <WorkTitle title={work.series} /></p>}
                  <p className="catalogue-meta">{details(work).join(' · ')}</p>
                </div>
              </li>;
            })}
          </ol>
        </div>
      </section>;
    })}
  </div>;
};
