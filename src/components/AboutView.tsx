import React, { useId, useState } from 'react';
import { Entry, SiteSettings, ViewMode } from '../types';
import { DEFAULT_ABOUT } from '../data/siteContent';
import { renderFormattedText } from '../services/formatting';
import { ArtworkImage } from './ArtworkImage';
import { CvLinks } from './CvLinks';

interface AboutViewProps {
  siteSettings: SiteSettings;
  allEntries?: Entry[];
  onNavigateView: (view: ViewMode) => void;
}

export const AboutView: React.FC<AboutViewProps> = ({ siteSettings, allEntries = [] }) => {
  const content = siteSettings.about ?? DEFAULT_ABOUT;
  const [expanded, setExpanded] = useState(false);
  const biographyId = useId();
  const proseClassName = 'about-prose font-sans text-black/85';
  const contactEmail = content.contactText.trim().match(/^\[[^\]]+\]\((mailto:[^)]+)\)$/i)?.[1];
  const contactInFooter = contactEmail && siteSettings.footer?.links.some(link => link.label.trim() && link.url.trim().toLowerCase() === contactEmail.toLowerCase());
  const render = (text: string) => renderFormattedText(text, { allEntries });
  const paragraphs = (text: string) => text.split(/\n\s*\n/).filter(p => p.trim()).map((p, i) => (
    <p key={i} className="whitespace-pre-line">{render(p)}</p>
  ));
  const biographySections = content.sections.filter(section => section.role === 'biography');
  const hasShortBio = !!content.shortBiography?.trim();

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 pt-8 sm:pt-14 pb-4 sm:pb-6 animate-fadeIn">
      <article className="about-page space-y-12">
        <div className="about-intro grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(240px,420px)] gap-8 lg:gap-12 items-start">
          <div className="min-w-0 space-y-8">
            <header className="space-y-3">
              <h1 className="font-editorial text-[24px] sm:text-[26px] text-black font-normal tracking-tight">{render(content.title)}</h1>
              <p className={proseClassName}>{render(content.artistName)}</p>
            </header>
            {(content.biography.trim() || hasShortBio || biographySections.length > 0) && <section aria-label="Biography" className={`${proseClassName} max-w-[65ch] space-y-5`}>
              {hasShortBio && <div hidden={expanded} className="space-y-6">{paragraphs(content.shortBiography!)}</div>}
              <div id={biographyId} hidden={hasShortBio && !expanded} className="space-y-6">
                {paragraphs(content.biography)}
                {biographySections.map(section => <React.Fragment key={section.id}>
                  {section.title && <h2 className="font-editorial text-[20px] font-normal">{render(section.title)}</h2>}
                  {section.text.trim() && <div className="space-y-6">{paragraphs(section.text)}</div>}
                  {section.items.map(item => <div key={item.id} className="space-y-3">
                    {item.title.trim() && <h3 className="font-sans text-[18px] font-normal">{render(item.title)}</h3>}
                    <div className="space-y-6">{paragraphs(item.text)}</div>
                  </div>)}
                </React.Fragment>)}
              </div>
              {hasShortBio && <button type="button" aria-expanded={expanded} aria-controls={biographyId} onClick={() => setExpanded(value => !value)}
                className="text-sm font-sans text-black/65 underline decoration-dotted underline-offset-4 hover:text-black focus-visible:outline focus-visible:outline-1">
                {expanded ? 'Show less' : 'Read more'}
              </button>}
            </section>}
          </div>
          <figure className="w-full max-w-[420px] lg:justify-self-end space-y-2">
            {content.introImage?.url ? <ArtworkImage src={content.introImage.url} alt={content.introImage.alt || 'Annotated score'}
              className="block w-full h-auto" sizes="(min-width: 1024px) 420px, 100vw" loading="eager" /> :
              <div className="aspect-[4/3] border border-black/10 bg-black/[0.025] flex items-center justify-center" aria-label="Annotated score image slot">
                <span className="text-xs font-mono-quiet text-black/45">Annotated score</span>
              </div>}
            {content.introImage?.caption && <figcaption className="text-xs font-mono-quiet text-black/60">{render(content.introImage.caption)}</figcaption>}
          </figure>
        </div>

        {!!content.highlights?.length && <section aria-label="Selected background" className="border-t border-black/10 pt-8 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {content.highlights.map(item => <div key={item.id} className="space-y-3">
              <h2 className="text-xs font-mono-quiet uppercase tracking-wider text-black/60">{render(item.title)}</h2>
              <div className="font-sans text-base leading-relaxed text-black/85 space-y-4">{paragraphs(item.text)}</div>
            </div>)}
          </div>
          <CvLinks content={content} label="Full CV" />
        </section>}

        {content.sections.filter(section => section.id !== 'cv-links' && section.role !== 'biography').map(section => {
          const statement = section.role === 'statement' || section.id === 'structure';
          return <section key={section.id} className={`${proseClassName} pt-8 border-t border-black/10 space-y-6`}>
            {section.title && <h2 className="font-editorial text-[18px] sm:text-[20px] text-black font-normal">{render(section.title)}</h2>}
            {section.text.trim() && <div className="space-y-6 max-w-[65ch]">{paragraphs(section.text)}</div>}
            {section.items.length > 0 && <div className={statement ? 'about-statement' : 'space-y-8 max-w-[65ch]'}>
              {section.items.map(item => <div key={item.id} className={statement ? 'about-statement-row' : 'space-y-3.5'}>
                {item.title.trim() && <h3 className="font-sans text-[18px] leading-[1.4] font-normal tracking-[-0.015em] text-black">{render(item.title)}</h3>}
                <div className="space-y-6">{paragraphs(item.text)}</div>
              </div>)}
            </div>}
          </section>;
        })}
        {content.contactText.trim() && !contactInFooter && <section className={`${proseClassName} pt-8 border-t border-black/10 space-y-3`}>
          <h2 className="font-mono-quiet text-[14px] uppercase tracking-wider text-black/60">{render(content.contactTitle)}</h2>
          <div className="space-y-6">{paragraphs(content.contactText)}</div>
        </section>}
      </article>
    </div>
  );
};
