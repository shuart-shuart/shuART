import React from 'react';
import { stripStatementNumber } from '../../../services/aboutProfile';
import type { AboutContent, Entry } from '../../../types';
import { FormattedField } from '../FormattedField';
import { ListEditor, SitePanel, TextInput, linkButtonClass, newId } from './siteFields';

type Section = AboutContent['sections'][number];
type Point = Section['items'][number];

export function StatementPage({ about, onChange, entries }: { about: AboutContent; onChange: (about: AboutContent) => void; entries: Entry[] }) {
  const updateSection = (section: Section) => onChange({ ...about, sections: about.sections.map(value => value.id === section.id ? section : value) });
  return (
    <div className="space-y-8">
      {about.sections.map((section, index) => (
        <SitePanel key={section.id}
          title={section.title.trim() || (index === 0 ? 'Statement' : `Section ${index + 1}`)}
          description={section.role === 'biography' ? 'Shown at the end of the full bio.' : 'Points are numbered automatically on the About page, in this order.'}
          actions={<div className="flex gap-4">
            {index > 0 && <button type="button" className={linkButtonClass} onClick={() => {
              const sections = [...about.sections];
              [sections[index - 1], sections[index]] = [sections[index], sections[index - 1]];
              onChange({ ...about, sections });
            }}>Move section up</button>}
            <button type="button" className={linkButtonClass} onClick={() => {
              if (section.items.length && !window.confirm(`Remove “${section.title.trim() || 'this section'}” and its ${section.items.length} points?`)) return;
              onChange({ ...about, sections: about.sections.filter(value => value.id !== section.id) });
            }}>Remove section</button>
          </div>}>
          <TextInput label="Section heading" value={section.title} onChange={title => updateSection({ ...section, title })} placeholder="Statement" />
          {section.text.trim() !== '' && <FormattedField label="Introduction" value={section.text} onChange={text => updateSection({ ...section, text })} multiline rows={4} allEntries={entries} />}
          <ListEditor<Point>
            items={section.items}
            numbered
            itemName="point"
            itemKey={point => point.id}
            addLabel="Add point"
            create={() => ({ id: newId(), title: '', text: '' })}
            onChange={items => updateSection({ ...section, items })}
            render={(point, update) => <>
              <FormattedField label="Opening line (shown large)" value={point.title} onChange={title => update({ ...point, title: stripStatementNumber(title) })} allEntries={entries} />
              <FormattedField label="Text" value={point.text} onChange={text => update({ ...point, text })} multiline rows={5} allEntries={entries} />
            </>}
          />
        </SitePanel>
      ))}
      <button type="button" className={linkButtonClass} onClick={() => onChange({ ...about, sections: [...about.sections, { id: newId(), title: '', text: '', role: 'statement', items: [] }] })}>
        {about.sections.length ? 'Add another section' : 'Add statement'}
      </button>
    </div>
  );
}
