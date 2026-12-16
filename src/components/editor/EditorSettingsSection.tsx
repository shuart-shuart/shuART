import {EditorGlossarySection} from './EditorGlossarySection';
import {DEFAULT_GLOSSARY} from '../../data/glossary';
import type {Tag} from '../../types';
import { EditorTypographySection } from './EditorTypographySection';
import { cleanFontFamily, resolveFonts } from '../../services/siteFonts';
import { DEFAULT_ABOUT, DEFAULT_FOOTER, DEFAULT_INDEX } from '../../data/siteContent';
import { footerLinkHref } from '../Footer';
import { normalizeAbout } from '../../services/aboutProfile';
import { websiteEmbedUrl } from '../../services/websiteEmbed';
import { ProfilePage } from './site/ProfilePage';
import { BackgroundPage } from './site/BackgroundPage';
import { StatementPage } from './site/StatementPage';
import { LinksPage } from './site/LinksPage';
import { HomepagePage } from './site/HomepagePage';
import React, { useState, useEffect, useRef } from 'react';
import { SiteSettings, NavItemConfig, Entry } from '../../types';
import { equalArchiveValue } from '../../services/archiveMerge';
import { DESIGNATED_EDITOR_EMAIL } from '../../services/storage';

const aboutOf = (settings: SiteSettings) => settings.about ? normalizeAbout(settings.about) : DEFAULT_ABOUT;
const footerOf = (settings: SiteSettings) => ({ links: (settings.footer ?? DEFAULT_FOOTER).links });

const PAGES = [
  { id: 'profile', label: 'Profile', group: 'About page' },
  { id: 'background', label: 'CV & background', group: 'About page' },
  { id: 'statement', label: 'Statement', group: 'About page' },
  { id: 'links', label: 'Contact & links', group: 'Whole site' },
  { id: 'homepage', label: 'Homepage & menu', group: 'Whole site' },
  { id: 'inline', label: 'Inline links', group: 'Whole site' },
  { id: 'fonts', label: 'Fonts', group: 'Whole site' },
] as const;
export type SitePageId = typeof PAGES[number]['id'];

interface EditorSettingsSectionProps {
  onDirtyChange: (dirty: boolean) => void;
  siteSettings: SiteSettings;
  entries: Entry[];
  tags?:Tag[];
  onUpdateSiteSettings: (settings: SiteSettings) => Promise<void> | void;
}

export const EditorSettingsSection: React.FC<EditorSettingsSectionProps> = ({
  onDirtyChange,
  siteSettings,
  entries,
  tags=[],
  onUpdateSiteSettings,
}) => {
  const [glossary,setGlossary]=useState(()=>siteSettings.glossary??DEFAULT_GLOSSARY);
  const [fonts, setFonts] = useState(() => resolveFonts(siteSettings.fonts));
  const [showWander, setShowWander] = useState<boolean>(siteSettings.showWander ?? true);
  const [showAbout, setShowAbout] = useState<boolean>(() => {
    const aboutItem = siteSettings.navOrder?.find((n) => n.id === 'about');
    return aboutItem ? aboutItem.visible : true;
  });

  const [index, setIndex] = useState(() => siteSettings.index ?? DEFAULT_INDEX);
  const [about, setAbout] = useState(() => aboutOf(siteSettings));
  const [footer, setFooter] = useState(() => footerOf(siteSettings));

  const previousSettings = useRef(siteSettings);
  // The last settings this form auto-saved: when they come back as props, keep
  // the form as it is, so typing during a save is never overwritten.
  const lastSaved = useRef<SiteSettings | null>(null);
  useEffect(() => {
    if (equalArchiveValue(previousSettings.current, siteSettings)) return;
    if (lastSaved.current && equalArchiveValue(lastSaved.current, siteSettings)) { previousSettings.current = siteSettings; return; }
    previousSettings.current = siteSettings;
    setGlossary(siteSettings.glossary??DEFAULT_GLOSSARY);
    setIndex(siteSettings.index ?? DEFAULT_INDEX);
    setAbout(aboutOf(siteSettings));
    setFooter(footerOf(siteSettings));
    setFonts(resolveFonts(siteSettings.fonts));
    setShowWander(siteSettings.showWander ?? true);
    setShowAbout(siteSettings.navOrder?.find(item => item.id === 'about')?.visible ?? true);
  }, [siteSettings]);

  useEffect(() => {
    onDirtyChange(
      !equalArchiveValue(index, siteSettings.index ?? DEFAULT_INDEX) ||
      !equalArchiveValue(about, aboutOf(siteSettings)) ||
      !equalArchiveValue(footer, footerOf(siteSettings)) ||
      !equalArchiveValue(glossary, siteSettings.glossary ?? DEFAULT_GLOSSARY) ||
      !equalArchiveValue(fonts, resolveFonts(siteSettings.fonts)) ||
      showWander !== (siteSettings.showWander ?? true) ||
      showAbout !== (siteSettings.navOrder?.find(item => item.id === 'about')?.visible ?? true)
    );
  }, [index, about, footer, glossary, fonts, showWander, showAbout, siteSettings, onDirtyChange]);

  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const validationProblem = () => {
    const invalidLink = footer.links.find(link => link.url.trim() && !footerLinkHref(link.url));
    if (invalidLink) return `Contact & links: “${invalidLink.url}” is not an email address or web address. Changes are saved once it is fixed.`;
    if (about.cvUrl?.trim() && !websiteEmbedUrl(about.cvUrl)) return 'CV & background: the CV link must be a full https:// address. Changes are saved once it is fixed.';
    if (Object.values(fonts).some(value => !cleanFontFamily(value))) return 'Please enter a valid Google Fonts family name for each font. Changes are saved once it is fixed.';
    return null;
  };

  const buildSettings = (): SiteSettings => ({
    ...siteSettings,
    index,
    glossary: glossary.map(record => ({ ...record, aliases: record.aliases.map(alias => alias.trim()).filter(Boolean) })),
    about,
    footer,
    showWander,
    typography: 'c',
    fonts: resolveFonts(fonts),
    navOrder: [
      { id: 'index', label: 'Index', view: 'index', visible: true },
      { id: 'about', label: 'About', view: 'about', visible: showAbout },
      { id: 'wander', label: 'Wander', view: 'wander', visible: showWander },
    ] as NavItemConfig[],
    updatedAt: new Date().toISOString(),
    updatedBy: DESIGNATED_EDITOR_EMAIL,
  });

  // Auto-save: shortly after edits stop, valid changes are written to the browser draft.
  const isDirty = () =>
    !equalArchiveValue(index, siteSettings.index ?? DEFAULT_INDEX) ||
    !equalArchiveValue(about, aboutOf(siteSettings)) ||
    !equalArchiveValue(footer, footerOf(siteSettings)) ||
    !equalArchiveValue(glossary, siteSettings.glossary ?? DEFAULT_GLOSSARY) ||
    !equalArchiveValue(fonts, resolveFonts(siteSettings.fonts)) ||
    showWander !== (siteSettings.showWander ?? true) ||
    showAbout !== (siteSettings.navOrder?.find(item => item.id === 'about')?.visible ?? true);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  useEffect(() => {
    if (!isDirty()) return;
    const problem = validationProblem();
    if (problem) { setSaveMessage(problem); return; }
    setSaveMessage(null);
    const timer = setTimeout(async () => {
      const updated = buildSettings();
      setIsSaving(true);
      try {
        lastSaved.current = updated;
        previousSettings.current = updated;
        await onUpdateSiteSettings(updated);
        setSavedAt(new Date());
      } catch (err: any) {
        setSaveMessage(`Could not save to your draft: ${err.message || String(err)}`);
      } finally {
        setIsSaving(false);
      }
    }, 700);
    return () => clearTimeout(timer);
  }, [index, about, footer, glossary, fonts, showWander, showAbout, siteSettings]);

  const [page, setPage] = useState<SitePageId>('profile');
  const current = PAGES.find(item => item.id === page)!;
  const groups = [...new Set(PAGES.map(item => item.group))];

  return (
    <div className="space-y-5 animate-fadeIn font-sans">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-black/10 pb-4">
        <div>
          <h2 className="font-editorial text-2xl text-black">Site</h2>
          <p className="mt-1 text-xs text-black/60">The About page and settings that apply across the site. Edits save to your draft as you go; Publish makes them public.</p>
        </div>
        <p role="status" className="shrink-0 text-xs text-black/60">{isSaving ? 'Saving to draft…' : savedAt ? `Saved to draft ${savedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Changes save to your draft automatically'}</p>
      </div>

      {saveMessage && (
        <div className="flex items-start justify-between gap-4 bg-black p-3 text-xs text-white">
          <span role="status">{saveMessage}</span>
          <button type="button" onClick={() => setSaveMessage(null)} className="shrink-0 text-white/70 hover:text-white">Dismiss</button>
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-[11rem_minmax(0,1fr)] md:gap-10">
        <nav aria-label="Site sections" className="md:sticky md:top-24 md:self-start">
          {groups.map(group => (
            <div key={group} className="mb-1 inline-block align-top md:mb-5 md:block">
              <p className="hidden pb-1 font-mono-quiet text-[10px] uppercase tracking-wide text-black/45 md:block">{group}</p>
              <ul className="flex flex-wrap gap-x-1 md:block">
                {PAGES.filter(item => item.group === group).map(item => (
                  <li key={item.id}>
                    <button type="button" onClick={() => setPage(item.id)} aria-current={page === item.id ? 'page' : undefined}
                      className={`w-full px-2 py-1.5 text-left text-sm md:-mx-2 ${page === item.id ? 'bg-black text-white' : 'text-black/70 hover:bg-black/5 hover:text-black'}`}>
                      {item.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <div className="min-w-0 max-w-3xl">
          <h2 className="sr-only">{current.label}</h2>
          {page === 'profile' && <ProfilePage about={about} onChange={setAbout} entries={entries} />}
          {page === 'background' && <BackgroundPage about={about} onChange={setAbout} entries={entries} />}
          {page === 'statement' && <StatementPage about={about} onChange={setAbout} entries={entries} />}
          {page === 'links' && <LinksPage footer={footer} onChange={setFooter} />}
          {page === 'homepage' && <HomepagePage index={index} onIndexChange={setIndex} showAbout={showAbout} onShowAbout={setShowAbout} showWander={showWander} onShowWander={setShowWander} entries={entries} />}
          {page === 'inline' && <EditorGlossarySection records={glossary} entries={entries} tags={tags} onChange={setGlossary} />}
          {page === 'fonts' && <EditorTypographySection fonts={fonts} onChange={setFonts} />}
        </div>
      </div>
    </div>
  );
};
