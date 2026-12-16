import React from 'react';
import type { Entry, IndexContent } from '../../../types';
import { FormattedField } from '../FormattedField';
import { SitePanel } from './siteFields';

export function HomepagePage({ index, onIndexChange, showAbout, onShowAbout, showWander, onShowWander, entries }: {
  index: IndexContent; onIndexChange: (index: IndexContent) => void;
  showAbout: boolean; onShowAbout: (value: boolean) => void;
  showWander: boolean; onShowWander: (value: boolean) => void;
  entries: Entry[];
}) {
  return (
    <div className="space-y-8">
      <SitePanel title="Index heading" description="The heading and sentence above the list of works on the home page.">
        <FormattedField label="Heading" value={index.title} onChange={title => onIndexChange({ ...index, title })} allEntries={entries} />
        <FormattedField label="Introduction" value={index.description} onChange={description => onIndexChange({ ...index, description })} multiline rows={3} allEntries={entries} />
      </SitePanel>
      <SitePanel title="Menu" description="Items in the site header besides Index.">
        <label className="flex items-center gap-3 text-sm"><input type="checkbox" checked={showAbout} onChange={event => onShowAbout(event.target.checked)} /> About page</label>
        <label className="flex items-center gap-3 text-sm"><input type="checkbox" checked={showWander} onChange={event => onShowWander(event.target.checked)} /> Shuffle (jump to a random entry)</label>
      </SitePanel>
    </div>
  );
}
