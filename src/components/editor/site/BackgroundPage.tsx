import React from 'react';
import { googleDocId } from '../../../services/aboutProfile';
import { websiteEmbedUrl } from '../../../services/websiteEmbed';
import type { AboutContent, Entry } from '../../../types';
import { FormattedField } from '../FormattedField';
import { ListEditor, SitePanel, TextInput, newId } from './siteFields';

type Column = NonNullable<AboutContent['highlights']>[number];

/** Column items are stored as paragraphs separated by a blank line. */
export const columnItems = (text: string) => text.split(/\n\s*\n/).map(item => item.trim()).filter(Boolean);
export const columnText = (items: string[]) => items.map(item => item.trim()).filter(Boolean).join('\n\n');

export function BackgroundPage({ about, onChange, entries }: { about: AboutContent; onChange: (about: AboutContent) => void; entries: Entry[] }) {
  const columns = about.highlights || [];
  const cv = about.cvUrl || '';
  const cvProblem = cv.trim() && !websiteEmbedUrl(cv) ? 'Enter a full https:// link.' : '';
  return (
    <div className="space-y-8">
      <SitePanel title="CV" description="Shown as “CV ↗” in the site header and as “Full CV” on the About page.">
        <TextInput label="CV link" value={cv} onChange={cvUrl => onChange({ ...about, cvUrl })} placeholder="https://docs.google.com/document/d/…" type="url"
          hint={cvProblem || (googleDocId(cv) ? 'Google Doc: each time the site is published, a fresh PDF copy is made from it, so edits to the Doc appear without changing this link.' : 'Paste a Google Doc link or a link to a PDF. Leave empty to hide the CV link.')} />
      </SitePanel>

      <SitePanel title="Background columns" description="Short lists beside the About image. On a laptop screen the first three items of each column are shown; the full CV has the rest.">
        <ListEditor<Column>
          items={columns}
          itemName="column"
          itemKey={column => column.id}
          addLabel="Add column"
          create={() => ({ id: newId(), title: '', text: '' })}
          onChange={highlights => onChange({ ...about, highlights })}
          render={(column, update) => (
            <div className="space-y-3">
              <TextInput label="Column heading" value={column.title} onChange={title => update({ ...column, title })} placeholder="Solo exhibitions" />
              <div className="space-y-1">
                <p className="font-mono-quiet text-[11px] text-black/60">Items (most important first)</p>
                <ColumnItems text={column.text} onChange={text => update({ ...column, text })} entries={entries} />
              </div>
            </div>
          )}
        />
        {columns.length === 0 && <p className="text-xs text-black/55">No columns yet.</p>}
      </SitePanel>
    </div>
  );
}

/** Keeps blank rows while they are being filled in; only filled items are saved. */
function ColumnItems({ text, onChange, entries }: { text: string; onChange: (text: string) => void; entries: Entry[] }) {
  const [items, setItems] = React.useState(() => columnItems(text));
  React.useEffect(() => { if (columnText(items) !== columnText(columnItems(text))) setItems(columnItems(text)); }, [text]);
  const change = (next: string[]) => { setItems(next); const value = columnText(next); if (value !== columnText(columnItems(text))) onChange(value); };
  return (
    <ListEditor<string>
      items={items}
      itemName="item"
      addLabel="Add item"
      create={() => ''}
      onChange={change}
      render={(item, updateItem, index) => (
        <FormattedField label={`Item ${index + 1}`} value={item} onChange={value => updateItem(value.replace(/\n\s*\n/g, '\n'))} multiline rows={Math.max(2, item.split('\n').length)} allEntries={entries} placeholder={'Title of show,\nVenue (Country, Year)'} />
      )}
    />
  );
}
