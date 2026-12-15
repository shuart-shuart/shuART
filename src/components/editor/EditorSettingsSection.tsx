import {EditorGlossarySection} from './EditorGlossarySection';
import {DEFAULT_GLOSSARY} from '../../data/glossary';
import type {Tag} from '../../types';
import { EditorTypographySection } from './EditorTypographySection';
import { cleanFontFamily, resolveFonts } from '../../services/siteFonts';
import { DEFAULT_ABOUT, DEFAULT_FOOTER, DEFAULT_INDEX } from '../../data/siteContent';
import { EditorSiteContentSection } from './EditorSiteContentSection';
import { footerLinkHref } from '../Footer';
import { SettingsGroup } from './SettingsGroup';
import React, { useState, useEffect, useRef } from 'react';
import { SiteSettings, NavItemConfig, Entry } from '../../types';
import { equalArchiveValue } from '../../services/archiveMerge';
import { DESIGNATED_EDITOR_EMAIL } from '../../services/storage';

interface EditorSettingsSectionProps {
  onDirtyChange: (dirty: boolean) => void;
  section: 'about' | 'settings';
  siteSettings: SiteSettings;
  entries: Entry[];
  tags?:Tag[];
  onUpdateSiteSettings: (settings: SiteSettings) => Promise<void> | void;
}

export const EditorSettingsSection: React.FC<EditorSettingsSectionProps> = ({
  section,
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
  const [about, setAbout] = useState(() => siteSettings.about ?? DEFAULT_ABOUT);
  const [footer, setFooter] = useState(() => siteSettings.footer ?? DEFAULT_FOOTER);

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
    setAbout(siteSettings.about ?? DEFAULT_ABOUT);
    setFooter(siteSettings.footer ?? DEFAULT_FOOTER);
    setFonts(resolveFonts(siteSettings.fonts));
    setShowWander(siteSettings.showWander ?? true);
    setShowAbout(siteSettings.navOrder?.find(item => item.id === 'about')?.visible ?? true);
  }, [siteSettings]);

  useEffect(() => {
    onDirtyChange(
      !equalArchiveValue(index, siteSettings.index ?? DEFAULT_INDEX) ||
      !equalArchiveValue(about, siteSettings.about ?? DEFAULT_ABOUT) ||
      !equalArchiveValue(footer, siteSettings.footer ?? DEFAULT_FOOTER) ||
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
    if (invalidLink) return `Please enter a valid destination for footer link “${invalidLink.label || 'Untitled'}”. Changes are saved once it is fixed.`;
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
    !equalArchiveValue(about, siteSettings.about ?? DEFAULT_ABOUT) ||
    !equalArchiveValue(footer, siteSettings.footer ?? DEFAULT_FOOTER) ||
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

  return (
    <div className="max-w-4xl space-y-6 animate-fadeIn font-sans">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-black/10 pb-4">
        <div>
          <h2 className="font-editorial text-2xl text-black">{section === 'about' ? 'About page' : 'Site settings'}</h2>
          <p className="mt-1 text-xs text-black/60">Edits save to your draft as you go. Use Publish to GitHub to make them public.</p>
        </div>
        <p role="status" className="shrink-0 text-xs text-black/60">{isSaving ? 'Saving to draft…' : savedAt ? `Saved to draft ${savedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Changes save to your draft automatically'}</p>
      </div>

      {saveMessage && (
        <div className="flex items-start justify-between gap-4 bg-black p-3 text-xs text-white">
          <span role="status">{saveMessage}</span>
          <button type="button" onClick={() => setSaveMessage(null)} className="shrink-0 text-white/70 hover:text-white">
            Dismiss
          </button>
        </div>
      )}

      <div className="divide-y divide-black/10 border-y border-black/10">
        <EditorSiteContentSection section={section} index={index} onIndexChange={setIndex} about={about} footer={footer} entries={entries} onAboutChange={setAbout} onFooterChange={setFooter} />

        {section === 'settings' && (
          <>
            <SettingsGroup title="Navigation" description="About and Wander in the public header">
              <div className="space-y-3">
                <label className="flex items-center gap-3 text-sm">
                  <input type="checkbox" checked={showAbout} onChange={event => setShowAbout(event.target.checked)} />
                  Show About
                </label>
                <label className="flex items-center gap-3 text-sm">
                  <input type="checkbox" checked={showWander} onChange={event => setShowWander(event.target.checked)} />
                  Enable Wander
                </label>
              </div>
            </SettingsGroup>

            <SettingsGroup title="Inline links" description="Automatic links and phrase aliases">
              <EditorGlossarySection records={glossary} entries={entries} tags={tags} onChange={setGlossary} />
            </SettingsGroup>

            <SettingsGroup title="Typography" description="Font choices and preview">
              <EditorTypographySection fonts={fonts} onChange={setFonts} />
            </SettingsGroup>
          </>
        )}
      </div>
    </div>
  );
};
