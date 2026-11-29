import React, { useState } from 'react';
import { ScoreImage } from '../ScoreImage';
import { stageMediaFile } from '../../services/githubPublishing';
import { AboutContent, Entry, FooterContent, IndexContent } from '../../types';
import { FormattedField } from './FormattedField';
import { SettingsGroup } from './SettingsGroup';

interface Props {
  section: 'about' | 'settings';
  index: IndexContent;
  onIndexChange: (index: IndexContent) => void;
  about: AboutContent;
  footer: FooterContent;
  entries: Entry[];
  onAboutChange: (about: AboutContent) => void;
  onFooterChange: (footer: FooterContent) => void;
}

type AboutSection = AboutContent['sections'][number];

function plainBiographySections(sections: AboutSection[]) {
  // Only fold the leading untitled continuation into the main text. Headed
  // sections retain their hierarchy and their position in the public bio.
  const continuation: AboutSection[] = [];
  for (const section of sections.filter(section => section.role === 'biography')) {
    if (section.title.trim() || section.items.some(item => item.title.trim())) break;
    continuation.push(section);
  }
  return continuation;
}

const newId = () => crypto.randomUUID();
const inputClass = 'w-full border border-black/20 p-2 text-sm bg-white focus:border-black';
const buttonClass = 'text-xs underline decoration-dotted underline-offset-4 hover:text-black/60';

export const EditorSiteContentSection: React.FC<Props> = ({ section, index, onIndexChange, about, footer, entries, onAboutChange, onFooterChange }) => {
  const imageInput = React.useRef<HTMLInputElement>(null);
  const [imageBusy, setImageBusy] = useState(false);
  const [imageError, setImageError] = useState('');
  const image = about.introImage ?? { id: 'about-score', url: '', alt: '', caption: '' };
  const crop = { zoom: 1, x: 50, y: 50, ...image.crop, ratio: 3 / 2 };
  const field = (label: string, value: string, onChange: (value: string) => void, multiline = false, rows = 5) => (
    <FormattedField label={label} value={value} onChange={onChange} multiline={multiline} rows={multiline ? rows : undefined} allEntries={entries} />
  );
  const updateSection = (id: string, patch: Partial<AboutContent['sections'][number]>) => onAboutChange({
    ...about, sections: about.sections.map(section => section.id === id ? { ...section, ...patch } : section),
  });
  const plainContinuation = plainBiographySections(about.sections);
  const plainIds = new Set(plainContinuation.map(section => section.id));
  const fullBio = plainContinuation.length
    ? [about.biography, ...plainContinuation.flatMap(section => [section.text, ...section.items.map(item => item.text)])]
      .filter(text => text.trim()).join('\n\n')
    : about.biography;
  function moveSection(index: number, previous: number) {
    const sections = [...about.sections];
    [sections[index], sections[previous]] = [sections[previous], sections[index]];
    onAboutChange({ ...about, sections });
  }
  const renderAboutSections = (biography: boolean) => {
    const sections = about.sections
      .map((section, index) => ({ section, index }))
      .filter(({ section }) => (section.role === 'biography') === biography && !plainIds.has(section.id));
    return sections.map(({ section, index }, position) => (
      <div key={section.id} className="border-b border-black/10">
        <SettingsGroup title={section.title.trim() || `Section ${position + 1}`}>
          {field('Section heading', section.title, title => updateSection(section.id, { title }))}
          {(section.text || !section.items.length) && field('Section introduction', section.text, text => updateSection(section.id, { text }), true)}
          <div className="divide-y divide-black/10">
            {section.items.map((item, itemIndex) => (
              <SettingsGroup key={item.id} title={item.title.trim() || `Paragraph ${itemIndex + 1}`}>
                {field('Heading', item.title, title => updateSection(section.id, { items: section.items.map(value => value.id === item.id ? { ...value, title } : value) }))}
                {field('Text', item.text, text => updateSection(section.id, { items: section.items.map(value => value.id === item.id ? { ...value, text } : value) }), true)}
                <div className="flex flex-wrap gap-4">
                  <button type="button" className={buttonClass} disabled={itemIndex === 0} onClick={() => {
                    const items = [...section.items];
                    [items[itemIndex - 1], items[itemIndex]] = [items[itemIndex], items[itemIndex - 1]];
                    updateSection(section.id, { items });
                  }}>Move paragraph up</button>
                  <button type="button" className={buttonClass} onClick={() => updateSection(section.id, { items: section.items.filter(value => value.id !== item.id) })}>Remove paragraph</button>
                </div>
              </SettingsGroup>
            ))}
          </div>
          <div className="flex flex-wrap gap-4">
            <button type="button" className={buttonClass} onClick={() => updateSection(section.id, { items: [...section.items, { id: newId(), title: '', text: '' }] })}>Add paragraph</button>
            {position > 0 && <button type="button" className={buttonClass} onClick={() => moveSection(index, sections[position - 1].index)}>Move section up</button>}
          </div>
          <SettingsGroup title="Advanced">
            {section.items.length > 0 && !section.text && field('Section introduction', '', text => updateSection(section.id, { text }), true)}
            <label className="block space-y-1 text-xs">Section layout
              <select className={inputClass} value={section.role || (section.id === 'structure' ? 'statement' : 'content')} onChange={event => updateSection(section.id, { role: event.target.value as AboutSection['role'] })}>
                <option value="content">Additional content</option>
                <option value="biography">Full biography continuation</option>
                <option value="statement">Statement</option>
              </select>
            </label>
            <button type="button" className={buttonClass} onClick={() => onAboutChange({ ...about, sections: about.sections.filter(value => value.id !== section.id) })}>Remove section</button>
          </SettingsGroup>
        </SettingsGroup>
      </div>
    ));
  };

  return (
    <>
      <div hidden={section !== 'about'} className="divide-y divide-black/10">
        <SettingsGroup title="Biography" open>
          <p className="text-xs text-black/60">The short bio appears first. The long bio appears under “Read more”. Use a blank line between paragraphs.</p>
          {field('Page title', about.title, title => onAboutChange({ ...about, title }))}
          {field('Tagline below the name', about.artistName, artistName => onAboutChange({ ...about, artistName }))}
          {field('Short bio (shown by default)', about.shortBiography || '', shortBiography => onAboutChange({ ...about, shortBiography }), true)}
          {field('Full bio (Read more)', fullBio, biography => {
            if (biography === fullBio) return;
            onAboutChange({ ...about, biography, sections: about.sections.filter(section => !plainIds.has(section.id)) });
          }, true, 12)}
          {renderAboutSections(true)}
        </SettingsGroup>
        <SettingsGroup title="Image">
            {image.url && <div className="max-w-sm border border-black/10"><ScoreImage image={image} /></div>}
            <button type="button" className={buttonClass} disabled={imageBusy} onClick={() => imageInput.current?.click()}>
              {image.url ? 'Replace image' : 'Choose image'}
            </button>
              <input ref={imageInput} hidden type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" disabled={imageBusy} onChange={async event => {
                const file = event.target.files?.[0]; event.target.value = ''; if (!file) return;
                setImageBusy(true); setImageError('');
                try { const url = await stageMediaFile(file); onAboutChange({ ...about, introImage: { ...image, url, crop: undefined } }); }
                catch (error) { setImageError(error instanceof Error ? error.message : 'Image upload failed.'); }
                finally { setImageBusy(false); }
              }} />
            {imageBusy && <p role="status" className="text-xs">Preparing image…</p>}
            {imageError && <p role="alert" className="text-xs text-red-700">{imageError}</p>}
            <SettingsGroup title="Image details">
            {image.url && <div className="space-y-3">
              <p className="text-xs">Landscape crop · 3:2</p>
              {image.url && <>
                {([{ key: 'zoom', label: 'Zoom', min: 1, max: 3, step: 0.05 }, { key: 'x', label: 'Horizontal position', min: 0, max: 100, step: 1 }, { key: 'y', label: 'Vertical position', min: 0, max: 100, step: 1 }] as const).map(control => <label key={control.key} className="block text-xs space-y-1">{control.label}
                  <input type="range" className="block w-full" min={control.min} max={control.max} step={control.step} value={crop[control.key]} onChange={event => onAboutChange({ ...about, introImage: { ...image, crop: { ...crop, [control.key]: Number(event.target.value) } } })} />
                </label>)}
                <button type="button" className={buttonClass} onClick={() => onAboutChange({ ...about, introImage: { ...image, crop: { ...crop, zoom: 1, x: 50, y: 50 } } })}>Reset framing</button>
              </>}
              <p className="text-xs text-black/60">Adjust zoom and position within the responsive 3:2 landscape frame. The original image is kept so you can change the crop later.</p>
            </div>}
            {field('Image alternative text', image.alt || '', alt => onAboutChange({ ...about, introImage: { ...image, alt } }))}
            {field('Image caption', image.caption || '', caption => onAboutChange({ ...about, introImage: { ...image, caption } }))}
            {image.url && <button type="button" className={buttonClass} onClick={() => onAboutChange({ ...about, introImage: undefined })}>Remove About image</button>}
            </SettingsGroup>
        </SettingsGroup>
        <SettingsGroup title="Background">
            {(about.highlights || []).map(item => <SettingsGroup key={item.id} title={item.title.trim() || 'Untitled group'}>
              {field('Column heading', item.title, title => onAboutChange({ ...about, highlights: about.highlights!.map(value => value.id === item.id ? { ...value, title } : value) }))}
              {field('Column text', item.text, text => onAboutChange({ ...about, highlights: about.highlights!.map(value => value.id === item.id ? { ...value, text } : value) }), true)}
              <button type="button" className={buttonClass} onClick={() => onAboutChange({ ...about, highlights: about.highlights!.filter(value => value.id !== item.id) })}>Remove summary column</button>
            </SettingsGroup>)}
            <button type="button" className={buttonClass} onClick={() => onAboutChange({ ...about, highlights: [...(about.highlights || []), { id: newId(), title: '', text: '' }] })}>Add summary column</button>
        </SettingsGroup>
        <SettingsGroup title="Statement and other sections">
          {renderAboutSections(false)}
          <button type="button" className={buttonClass} onClick={() => onAboutChange({ ...about, sections: [...about.sections, { id: newId(), title: '', text: '', items: [] }] })}>Add About section</button>
        </SettingsGroup>
        <SettingsGroup title="Contact">
          {field('Contact text and links', about.contactText, contactText => onAboutChange({ ...about, contactText }), true)}
          <SettingsGroup title="Advanced">
            {field('Contact heading', about.contactTitle, contactTitle => onAboutChange({ ...about, contactTitle }))}
          </SettingsGroup>
        </SettingsGroup>
      </div>
      <div hidden={section !== 'settings'} className="divide-y divide-black/10">
        <SettingsGroup title="Index" description="Heading and introduction">
          {field('Index heading', index.title, title => onIndexChange({ ...index, title }))}
          {field('Index introduction', index.description, description => onIndexChange({ ...index, description }), true)}
        </SettingsGroup>
        <SettingsGroup title="Footer" description="Artist name, description and links">
          {field('Artist name in footer', footer.artistName, artistName => onFooterChange({ ...footer, artistName }))}
          {field('Footer description', footer.description, description => onFooterChange({ ...footer, description }), true)}
          <p className="text-xs text-black/60">Edit each link’s label and destination. Use #about for the About page, mailto: for email, or an https:// address. A blank destination hides the link.</p>
          {footer.links.map((link, index) => (
            <div key={link.id} className="border border-black/15 p-4 space-y-3">
              <div className="flex justify-between gap-3 items-center">
                <h4 className="text-sm font-medium">Link {index + 1}</h4>
                <div className="flex gap-4">
                  <button type="button" className={buttonClass} disabled={index === 0} onClick={() => {
                    const links = [...footer.links];
                    [links[index - 1], links[index]] = [links[index], links[index - 1]];
                    onFooterChange({ ...footer, links });
                  }}>Move up</button>
                  <button type="button" className={buttonClass} onClick={() => onFooterChange({ ...footer, links: footer.links.filter(l => l.id !== link.id) })}>Remove link</button>
                </div>
              </div>
              <label className="block text-xs space-y-1">Link label
                <input className={inputClass} value={link.label} onChange={e => onFooterChange({ ...footer, links: footer.links.map(l => l.id === link.id ? { ...l, label: e.target.value } : l) })} />
              </label>
              <label className="block text-xs space-y-1">Link destination
                <input className={inputClass} value={link.url} onChange={e => onFooterChange({ ...footer, links: footer.links.map(l => l.id === link.id ? { ...l, url: e.target.value } : l) })} placeholder="https://… or #about" />
              </label>
            </div>
          ))}
          <button type="button" className={buttonClass} onClick={() => onFooterChange({ ...footer, links: [...footer.links, { id: newId(), label: '', url: '' }] })}>Add footer link</button>
        </SettingsGroup>
      </div>
    </>
  );
};
