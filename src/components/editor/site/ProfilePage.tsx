import React, { useRef, useState } from 'react';
import { ScoreImage } from '../../ScoreImage';
import { stageMediaFile } from '../../../services/githubPublishing';
import { artistDisplayName } from '../../../services/aboutProfile';
import type { AboutContent, Entry } from '../../../types';
import { FormattedField } from '../FormattedField';
import { SitePanel, TextInput, linkButtonClass } from './siteFields';

export function ProfilePage({ about, onChange, entries }: { about: AboutContent; onChange: (about: AboutContent) => void; entries: Entry[] }) {
  const set = (patch: Partial<AboutContent>) => onChange({ ...about, ...patch });
  const display = artistDisplayName(about);
  return (
    <div className="space-y-8">
      <SitePanel title="Name" description="Entered once and used in the About heading, browser tab titles and search-engine previews.">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_7rem]">
          <TextInput label="Name" value={about.name || ''} onChange={name => set({ name })} placeholder="Hong Shu-ying" />
          <TextInput label="Chinese name" value={about.nameZh || ''} onChange={nameZh => set({ nameZh })} placeholder="方舒颖" />
          <TextInput label="Year of birth" value={about.born || ''} onChange={born => set({ born: born.replace(/\D/g, '').slice(0, 4) })} inputMode="numeric" placeholder="1997" hint="Search data only" />
        </div>
      </SitePanel>

      <SitePanel title="Introduction" description="The About page opens with your name followed by this sentence.">
        <FormattedField label="Sentence after your name" value={about.tagline || ''} onChange={tagline => set({ tagline })} allEntries={entries} />
        <p className="border-l-2 border-black/15 pl-3 font-editorial text-base text-black/80"><span className="sr-only">Preview: </span>{[display, about.tagline].filter(Boolean).join(' ') || 'Your name and introduction appear here.'}</p>
      </SitePanel>

      <SitePanel title="Biography" description="The short bio shows first; the full bio opens with “Read more”. Leave a blank line between paragraphs.">
        <FormattedField label="Short bio" value={about.shortBiography || ''} onChange={shortBiography => set({ shortBiography })} multiline rows={5} allEntries={entries} />
        <FormattedField label="Full bio" value={about.biography} onChange={biography => set({ biography })} multiline rows={12} allEntries={entries} />
      </SitePanel>

      <PortraitPanel about={about} onChange={onChange} entries={entries} />
    </div>
  );
}

function PortraitPanel({ about, onChange, entries }: { about: AboutContent; onChange: (about: AboutContent) => void; entries: Entry[] }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const image = about.introImage ?? { id: 'about-score', url: '', alt: '', caption: '' };
  const crop = { zoom: 1, x: 50, y: 50, ...image.crop, ratio: 3 / 2 };
  const setImage = (patch: Partial<typeof image>) => onChange({ ...about, introImage: { ...image, ...patch } });
  return (
    <SitePanel title="About image" description="Shown beside the biography in a 3:2 landscape frame.">
      <div className="grid gap-5 sm:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
        <div className="space-y-2">
          {image.url ? <div className="border border-black/10"><ScoreImage image={image} /></div> : <div className="flex aspect-[3/2] items-center justify-center border border-dashed border-black/20 text-xs text-black/50">No image</div>}
          <div className="flex flex-wrap gap-4">
            <button type="button" className={linkButtonClass} disabled={busy} onClick={() => input.current?.click()}>{image.url ? 'Replace image' : 'Choose image'}</button>
            {image.url && <button type="button" className={linkButtonClass} onClick={() => onChange({ ...about, introImage: undefined })}>Remove</button>}
          </div>
          <input ref={input} hidden type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" disabled={busy} onChange={async event => {
            const file = event.target.files?.[0]; event.target.value = ''; if (!file) return;
            setBusy(true); setError('');
            try { const url = await stageMediaFile(file); setImage({ url, crop: undefined }); }
            catch (err) { setError(err instanceof Error ? err.message : 'Image upload failed.'); }
            finally { setBusy(false); }
          }} />
          {busy && <p role="status" className="text-xs">Preparing image…</p>}
          {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
        </div>
        <div className="space-y-4">
          {image.url && <fieldset className="space-y-2">
            <legend className="font-mono-quiet text-[11px] text-black/60">Framing</legend>
            {([{ key: 'zoom', label: 'Zoom', min: 1, max: 3, step: 0.05 }, { key: 'x', label: 'Horizontal position', min: 0, max: 100, step: 1 }, { key: 'y', label: 'Vertical position', min: 0, max: 100, step: 1 }] as const).map(control => (
              <label key={control.key} className="flex items-center gap-3 text-xs"><span className="w-32 shrink-0">{control.label}</span>
                <input type="range" className="min-w-0 flex-1" min={control.min} max={control.max} step={control.step} value={crop[control.key]} onChange={event => setImage({ crop: { ...crop, [control.key]: Number(event.target.value) } })} />
              </label>
            ))}
            <button type="button" className={linkButtonClass} onClick={() => setImage({ crop: { ...crop, zoom: 1, x: 50, y: 50 } })}>Reset framing</button>
          </fieldset>}
          {image.url ? <>
            <TextInput label="Alt text (describe the image for screen readers)" value={image.alt || ''} onChange={alt => setImage({ alt })} />
            <FormattedField label="Caption" value={image.caption || ''} onChange={caption => setImage({ caption })} allEntries={entries} />
          </> : <p className="text-xs text-black/55">Choose an image to add its framing, alt text and caption.</p>}
        </div>
      </div>
    </SitePanel>
  );
}
