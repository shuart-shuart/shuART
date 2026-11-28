import React, { useState } from 'react';
import { ScoreImage } from '../ScoreImage';
import { stageMediaFile } from '../../services/githubPublishing';
import { AboutContent, Entry, FooterContent, IndexContent } from '../../types';
import { FormattedField } from './FormattedField';

interface Props {
  index: IndexContent;
  onIndexChange: (index: IndexContent) => void;
  about: AboutContent;
  footer: FooterContent;
  entries: Entry[];
  onAboutChange: (about: AboutContent) => void;
  onFooterChange: (footer: FooterContent) => void;
}

const newId = () => crypto.randomUUID();
const inputClass = 'w-full border border-black/20 p-2 text-sm bg-white focus:border-black';
const buttonClass = 'text-xs underline decoration-dotted underline-offset-4 hover:text-black/60';

export const EditorSiteContentSection: React.FC<Props> = ({ index, onIndexChange, about, footer, entries, onAboutChange, onFooterChange }) => {
  const [imageBusy, setImageBusy] = useState(false);
  const [imageError, setImageError] = useState('');
  const image = about.introImage ?? { id: 'about-score', url: '', alt: '', caption: '' };
  const field = (label: string, value: string, onChange: (value: string) => void, multiline = false) => (
    <FormattedField label={label} value={value} onChange={onChange} multiline={multiline} rows={multiline ? 5 : undefined} allEntries={entries} />
  );
  const updateSection = (id: string, patch: Partial<AboutContent['sections'][number]>) => onAboutChange({
    ...about, sections: about.sections.map(section => section.id === id ? { ...section, ...patch } : section),
  });
  return (
    <>
      <section className="p-6 border border-black/15 bg-white space-y-6">
        <h3 className="font-editorial text-xl text-black">Index page</h3>
        <p className="text-xs text-black/60">Edit the heading and introduction above the entry list. Save using “Save All Settings”, then Publish to GitHub.</p>
        {field('Index heading', index.title, title => onIndexChange({ ...index, title }))}
        {field('Index introduction', index.description, description => onIndexChange({ ...index, description }), true)}
      </section>
      <section className="p-6 border border-black/15 bg-white space-y-6">
        <h3 className="font-editorial text-xl text-black">About page</h3>
        <p className="text-xs text-black/60">Edit both bio versions below. The short bio appears by default; the long bio and its continuation paragraphs appear under “Read more”. Separate paragraphs with a blank line. Save using “Save All Settings”, then Publish to GitHub.</p>
        {field('Page title', about.title, title => onAboutChange({ ...about, title }))}
        {field('Tagline below the name', about.artistName, artistName => onAboutChange({ ...about, artistName }))}
        {field('Short bio (shown by default)', about.shortBiography || '', shortBiography => onAboutChange({ ...about, shortBiography }), true)}
        {field('Long bio (opening paragraphs — Read more)', about.biography, biography => onAboutChange({ ...about, biography }), true)}
        <fieldset className="border border-black/15 p-4 space-y-3">
          <legend className="px-1 text-sm">About image</legend>
          <label className="block text-xs space-y-1">Upload annotated score
            <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" disabled={imageBusy} onChange={async event => {
              const file = event.target.files?.[0]; event.target.value = ''; if (!file) return;
              setImageBusy(true); setImageError('');
              try { const url = await stageMediaFile(file); onAboutChange({ ...about, introImage: { ...image, url, crop: undefined } }); }
              catch (error) { setImageError(error instanceof Error ? error.message : 'Image upload failed.'); }
              finally { setImageBusy(false); }
            }} />
          </label>
          {imageBusy && <p role="status" className="text-xs">Preparing image…</p>}
          {imageError && <p role="alert" className="text-xs text-red-700">{imageError}</p>}
          {image.url && <div className="space-y-3">
            <div className="max-w-sm border border-black/10"><ScoreImage image={image} /></div>
            <label className="block text-xs space-y-1">Crop shape
              <select className={inputClass} value={image.crop?.ratio || 'original'} onChange={event => onAboutChange({ ...about, introImage: { ...image, crop: event.target.value === 'original' ? undefined : { ratio: Number(event.target.value), zoom: 1, x: 50, y: 50 } } })}>
                <option value="original">Original proportions (no crop)</option><option value={4/3}>Landscape 4:3</option><option value={3/2}>Landscape 3:2</option><option value={1}>Square</option><option value={3/4}>Portrait 3:4</option>
              </select>
            </label>
            {image.crop && <>
              {([{ key: 'zoom', label: 'Zoom', min: 1, max: 3, step: 0.05 }, { key: 'x', label: 'Horizontal position', min: 0, max: 100, step: 1 }, { key: 'y', label: 'Vertical position', min: 0, max: 100, step: 1 }] as const).map(control => <label key={control.key} className="block text-xs space-y-1">{control.label}
                <input type="range" className="block w-full" min={control.min} max={control.max} step={control.step} value={image.crop![control.key]} onChange={event => onAboutChange({ ...about, introImage: { ...image, crop: { ...image.crop!, [control.key]: Number(event.target.value) } } })} />
              </label>)}
              <button type="button" className={buttonClass} onClick={() => onAboutChange({ ...about, introImage: { ...image, crop: { ...image.crop!, zoom: 1, x: 50, y: 50 } } })}>Reset framing</button>
            </>}
            <p className="text-xs text-black/60">Choose a shape, then adjust zoom and position. The original image is kept so you can change the crop later. Save All Settings, then Publish to GitHub.</p>
          </div>}
          {field('Image alternative text', image.alt || '', alt => onAboutChange({ ...about, introImage: { ...image, alt } }))}
          {field('Image caption', image.caption || '', caption => onAboutChange({ ...about, introImage: { ...image, caption } }))}
          {image.url && <button type="button" className={buttonClass} onClick={() => onAboutChange({ ...about, introImage: undefined })}>Remove About image</button>}
        </fieldset>
        <fieldset className="border border-black/15 p-4 space-y-4">
          <legend className="px-1 text-sm">Background summary columns</legend>
          {(about.highlights || []).map(item => <div key={item.id} className="space-y-3 border-b border-black/10 pb-4">
            {field('Column heading', item.title, title => onAboutChange({ ...about, highlights: about.highlights!.map(value => value.id === item.id ? { ...value, title } : value) }))}
            {field('Column text', item.text, text => onAboutChange({ ...about, highlights: about.highlights!.map(value => value.id === item.id ? { ...value, text } : value) }), true)}
            <button type="button" className={buttonClass} onClick={() => onAboutChange({ ...about, highlights: about.highlights!.filter(value => value.id !== item.id) })}>Remove summary column</button>
          </div>)}
          <button type="button" className={buttonClass} onClick={() => onAboutChange({ ...about, highlights: [...(about.highlights || []), { id: newId(), title: '', text: '' }] })}>Add summary column</button>
        </fieldset>
        {about.sections.map((section, index) => (
          <div key={section.id} className="border border-black/15 p-4 space-y-4">
            <div className="flex flex-wrap justify-between gap-3 items-center">
              <h4 className="text-sm font-medium">{section.role === 'biography' ? 'Long bio — continuation paragraphs' : `Section ${index + 1}`}</h4>
              <div className="flex gap-4">
                <button type="button" className={buttonClass} disabled={index === 0} onClick={() => {
                  const sections = [...about.sections];
                  [sections[index - 1], sections[index]] = [sections[index], sections[index - 1]];
                  onAboutChange({ ...about, sections });
                }}>Move up</button>
                <button type="button" className={buttonClass} onClick={() => onAboutChange({ ...about, sections: about.sections.filter(s => s.id !== section.id) })}>Remove section</button>
              </div>
            </div>
            <label className="block text-xs space-y-1">Section layout
              <select className={inputClass} value={section.role || (section.id === 'structure' ? 'statement' : 'content')} onChange={event => updateSection(section.id, { role: event.target.value as 'biography' | 'statement' | 'content' })}>
                <option value="content">Additional content</option><option value="biography">Full biography continuation (inside Read more)</option><option value="statement">Statement: heading and body rows</option>
              </select>
            </label>
            {field('Section heading', section.title, title => updateSection(section.id, { title }))}
            {field('Section text', section.text, text => updateSection(section.id, { text }), true)}
            {section.items.map((item, itemIndex) => (
              <div key={item.id} className="pl-4 border-l border-black/15 space-y-3">
                <div className="flex justify-between text-xs">
                  <span>Column item {itemIndex + 1}</span>
                  <button type="button" className={buttonClass} onClick={() => updateSection(section.id, { items: section.items.filter(i => i.id !== item.id) })}>Remove item</button>
                </div>
                {field('Item heading', item.title, title => updateSection(section.id, { items: section.items.map(i => i.id === item.id ? { ...i, title } : i) }))}
                {field(section.role === 'biography' ? `Long bio — continuation paragraph ${itemIndex + 1}` : 'Item text', item.text, text => updateSection(section.id, { items: section.items.map(i => i.id === item.id ? { ...i, text } : i) }), true)}
              </div>
            ))}
            <button type="button" className={buttonClass} onClick={() => updateSection(section.id, { items: [...section.items, { id: newId(), title: '', text: '' }] })}>Add column item</button>
          </div>
        ))}
        <button type="button" className={buttonClass} onClick={() => onAboutChange({ ...about, sections: [...about.sections, { id: newId(), title: '', text: '', items: [] }] })}>Add About section</button>
        {field('Contact heading', about.contactTitle, contactTitle => onAboutChange({ ...about, contactTitle }))}
        {field('Contact text and links', about.contactText, contactText => onAboutChange({ ...about, contactText }), true)}
      </section>
      <section className="p-6 border border-black/15 bg-white space-y-6">
        <h3 className="font-editorial text-xl text-black">Footer</h3>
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
      </section>
    </>
  );
};
