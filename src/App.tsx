import { isPubliclyVisible, isListed } from './services/visibility';
import {pageMetadata,updatePageMetadata} from './services/seo';
import {currentRoute, navigateRoute, routePath, installRouteScrollMemory, restoreRouteScroll} from './services/routes';
import { installCursor } from './services/cursor';
import { fontVariables, loadGoogleFont, resolveFonts } from './services/siteFonts';
import { entryMatches } from './services/entryIdentity';
import { ArchiveBundle } from './services/githubPublishing';
import { lazy, Suspense, useState, useEffect, useLayoutEffect, useMemo, useCallback, useRef } from 'react';
import { Entry, ViewMode, SiteSettings, Tag } from './types';
import {
  fetchEntries,
  fetchSiteSettings,
  fetchTags,
  saveEntry,
  saveEntriesBatch,
  deleteEntryById,
  updateSiteSettings,
  saveTag,
  deleteTagById,
  mergeTags,
  getEditorAuthState,
  setEditorAuthState,
  DEFAULT_SITE_SETTINGS,
  PUBLISHED_ARCHIVE,
  beginGitHubEditorSession,
  getLocalTags,
  getLocalSettings,
} from './services/storage';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { IndexView, type IndexViewState } from './components/IndexView';
import { TagView } from './components/TagView';
import { AboutView } from './components/AboutView';
import { EntryDetail } from './components/EntryDetail';
const EditorView = lazy(() => import('./components/EditorView').then(module => ({ default: module.EditorView })));
const EditorAuthModal = lazy(() => import('./components/EditorAuthModal').then(module => ({ default: module.EditorAuthModal })));
const EntryEditorModal = lazy(() => import('./components/EntryEditorModal').then(module => ({ default: module.EntryEditorModal })));

export default function App() {
  const [entries, setEntries] = useState<Entry[]>(PUBLISHED_ARCHIVE.entries);
  const [tags, setTags] = useState<Tag[]>(PUBLISHED_ARCHIVE.tags);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [isLoading, setIsLoading] = useState(false);
  const [currentView, setCurrentView] = useState<ViewMode>(()=>{const route=currentRoute();return route.startsWith('entry/')?'entry':route.startsWith('tag/')?'tag':route==='about'?'about':'index';});
  const [indexState, setIndexState] = useState<IndexViewState>();
  // The public site uses the trimmed, self-hosted Chinese fonts; the editor loads them in full so any new text previews.
  const fullFonts = currentView === 'editor';
  useEffect(() => {
    for (const family of new Set(Object.values(resolveFonts(siteSettings.fonts)))) loadGoogleFont(family, fullFonts).catch(() => {});
  }, [siteSettings.fonts, fullFonts]);
  const indexScroll = useRef(0);
  const indexScrollPaused = useRef(false);
  const currentViewRef = useRef(currentView);
  currentViewRef.current = currentView;
  const rememberIndex = useCallback(() => { if (currentViewRef.current === 'index' && !indexScrollPaused.current) { indexScroll.current = window.scrollY; indexScrollPaused.current = true; } }, []);
  useEffect(() => {
    if (currentView !== 'index') return;
    const remember = () => { if (!indexScrollPaused.current) indexScroll.current = window.scrollY; };
    window.addEventListener('scroll', remember, { passive: true });
    return () => window.removeEventListener('scroll', remember);
  }, [currentView]);
  useLayoutEffect(() => {
    if (currentView !== 'index' || isLoading) return;
    const frame = requestAnimationFrame(() => { window.scrollTo({ top: indexScroll.current, behavior: 'instant' }); indexScrollPaused.current = false; });
    return () => cancelAnimationFrame(frame);
  }, [currentView, isLoading]);
  const [selectedEntrySlug, setSelectedEntrySlug] = useState<string | null>(()=>currentRoute().startsWith('entry/')?currentRoute().slice(6):null);
  const [selectedTagId, setSelectedTagId] = useState<string | null>(()=>currentRoute().startsWith('tag/')?currentRoute().slice(4):null);
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);


  // Authentication state
  const [isEditorLoggedIn, setIsEditorLoggedIn] = useState<boolean>(() => {
    return getEditorAuthState().isAuthenticated;
  });
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  // Editor Modal state
  const [isEntryEditorModalOpen, setIsEntryEditorModalOpen] = useState(false);
  // Incremented by the entry editor's Save & publish; the publish bar reacts to it.
  const [publishRequest, setPublishRequest] = useState(0);
  const [entryBeingEdited, setEntryBeingEdited] = useState<Entry | null>(null);

  // Initial Data Fetch
  useEffect(() => {
    async function initData() {
      try {
        const [loadedEntries, loadedSettings, loadedTags] = await Promise.all([
          fetchEntries(),
          fetchSiteSettings(),
          fetchTags(),
        ]);
        setEntries(loadedEntries);
        setSiteSettings(loadedSettings);
        setTags(loadedTags);
      } catch (err) {
        console.error('Failed to initialize archive data:', err);
      } finally {
        setIsLoading(false);
      }
    }
    initData();
  }, []);

  // Filter entries visible to user:
  // Public visitors see published entries only; Editor sees all entries.
  const visibleEntries = useMemo(() => {
    if (isEditorLoggedIn) {
      return entries;
    }
    return entries.filter((e) => isPubliclyVisible(e));
  }, [entries, isEditorLoggedIn]);

  // Entries visitors can currently see (strictly used for public Wander selection)
  const publishedEntries = useMemo(() => {
    return entries.filter((e) => isPubliclyVisible(e) && isListed(e));
  }, [entries]);

  // Entries shown in the index and subject pages; unlisted ones stay reachable by link.
  // The editor still sees unlisted entries in the index, marked as such.
  const listedEntries = useMemo(() => {
    return isEditorLoggedIn ? visibleEntries : visibleEntries.filter(isListed);
  }, [visibleEntries, isEditorLoggedIn]);

  const handleSelectEntry = useCallback((slugOrId: string) => {
    rememberIndex();
    const target = entries.find(
      (e) =>
        entryMatches(e, slugOrId) ||
        e.title.toLowerCase() === slugOrId.toLowerCase()
    );

    if (target) {
      // If target is draft and user is not logged in as editor, do not show
      if (!isPubliclyVisible(target) && !isEditorLoggedIn) {
        setSelectedEntrySlug(null);
        setSelectedTagId(null);
        setCurrentView('entry');
        navigateRoute(`#entry/${slugOrId}`);
        return;
      }

      setSelectedEntrySlug(target.slug);
      setSelectedTagId(null);
      setCurrentView('entry');
      navigateRoute(`#entry/${target.slug}`);
      window.scrollTo({ top: 0, behavior: 'instant' });
    } else {
      setSelectedEntrySlug(slugOrId);
      setSelectedTagId(null);
      setCurrentView('entry');
      navigateRoute(`#entry/${slugOrId}`);
    }
  }, [entries, isEditorLoggedIn]);

  const handleSelectTag = useCallback((tagIdOrLabel: string) => {
    rememberIndex();
    const norm = tagIdOrLabel.trim();
    const matched = tags.find(
      (t) => t.id === norm || t.label.toLowerCase() === norm.toLowerCase() || t.id === 'tag-' + norm
    );
    if (!matched) return;
    const targetId = matched.id;

    setSelectedTagId(targetId);
    setSelectedEntrySlug(null);
    setCurrentView('tag');
    navigateRoute(`#tag/${targetId}`);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [tags]);

  // Random entry wanderer: Strictly chooses from published entries
  const handleRandomWander = useCallback(() => {
    if (!siteSettings.showWander && !isEditorLoggedIn) {
      // Wander is disabled by site settings for public visitors
      return;
    }

    const pool = publishedEntries.filter((e) => e.slug !== selectedEntrySlug);
    const candidates = pool.length > 0 ? pool : publishedEntries;

    if (candidates.length === 0) return;
    const randomOne = candidates[Math.floor(Math.random() * candidates.length)];
    handleSelectEntry(randomOne.slug);
  }, [siteSettings.showWander, isEditorLoggedIn, publishedEntries, selectedEntrySlug, handleSelectEntry]);

  // URL Hash Routing with Show Wander protection & redirects
  useEffect(() => {
    const handleHash = () => {
      const hash = currentRoute();
      if(window.location.hash && window.location.hash!=='#credits' && hash!=='editor' && hash!=='wander' && hash!=='ss') window.history.replaceState(null,'',routePath(hash));
      if (!hash || hash === 'index') {
        setCurrentView('index');
        setSelectedEntrySlug(null);
        setSelectedTagId(null);
      } else if (hash === 'works') {
        // Redirect legacy #works to index
        setCurrentView('index');
        setSelectedEntrySlug(null);
        setSelectedTagId(null);
        navigateRoute('#index');
      } else if (hash === 'ss') {
        // Redirect legacy #ss route to the SS project entry
        handleSelectEntry('ss-between-books-and-libraries');
      } else if (hash === 'about') {
        setCurrentView('about');
        setSelectedEntrySlug(null);
        setSelectedTagId(null);
      } else if (hash === 'wander') {
        // Direct route to Wander: check if Wander is enabled or user is editor
        if (siteSettings.showWander || isEditorLoggedIn) {
          handleRandomWander();
        } else {
          // Direct public access to wander route is blocked when Show Wander is off
          setCurrentView('index');
          setSelectedEntrySlug(null);
          setSelectedTagId(null);
          navigateRoute('');
        }
      } else if (hash === 'editor') {
        if (isEditorLoggedIn) {
          setCurrentView('editor');
          setSelectedEntrySlug(null);
          setSelectedTagId(null);
        } else {
          setIsAuthModalOpen(true);
        }
      } else if (hash.startsWith('entry/')) {
        const slug = hash.replace('entry/', '');
        setSelectedEntrySlug(slug);
        setSelectedTagId(null);
        setCurrentView('entry');
      } else if (hash.startsWith('tag/')) {
        const tagId = hash.replace('tag/', '');
        setSelectedTagId(tagId);
        setSelectedEntrySlug(null);
        setCurrentView('tag');
      } else if (hash.startsWith('subject/')) {
        // Redirect old subject route to canonical tag route
        const subj = hash.replace('subject/', '');
        const tagId = 'tag-' + subj.toLowerCase().trim().replace(/[^\w\s-]/g, '').replace(/[\s_-]+/g, '-');
        setSelectedTagId(tagId);
        setSelectedEntrySlug(null);
        setCurrentView('tag');
        navigateRoute(`#tag/${tagId}`);
      }
    };

    window.addEventListener('hashchange', handleHash);
    window.addEventListener('popstate', handleHash);
    handleHash();

    return () => {window.removeEventListener('hashchange', handleHash);window.removeEventListener('popstate', handleHash);};
  }, [isEditorLoggedIn, siteSettings.showWander, handleRandomWander, handleSelectEntry]);

  const navigateToView = (view: ViewMode) => {
    rememberIndex();
    if (view === 'index' && currentViewRef.current === 'index') indexScrollPaused.current = false;
    setCurrentView(view);
    setSelectedEntrySlug(null);
    setSelectedTagId(null);
    navigateRoute(view === 'index' ? '' : `#${view}`);
    if (view !== 'index') window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleFilterBySubject = (subject: string) => {
    setSelectedSubject(subject);
    navigateToView('index');
  };

  // Auth actions
  const handleEditorLoginSuccess = async (bundle: ArchiveBundle, sha: string) => {
    const draft = await beginGitHubEditorSession(bundle, sha);
    setEntries(draft.entries);
    setTags(draft.tags);
    setSiteSettings(draft.settings);
    setIsEditorLoggedIn(true);
    setCurrentView('editor');
    navigateRoute('#editor');
  };

  const handleEditorSignOut = () => {
    setIsEditorLoggedIn(false);
    setEditorAuthState(false);
    setEntries(PUBLISHED_ARCHIVE.entries);
    setTags(PUBLISHED_ARCHIVE.tags);
    setSiteSettings(PUBLISHED_ARCHIVE.settings);
    if (currentView === 'editor') {
      navigateToView('index');
    }
  };

  // Entry CRUD handlers
  const handleCreateNewEntry = () => {
    setEntryBeingEdited(null);
    setIsEntryEditorModalOpen(true);
  };

  const handleEditEntry = (entry: Entry) => {
    setEntryBeingEdited(entry);
    setIsEntryEditorModalOpen(true);
  };

  const handleSaveEntry = async (savedEntry: Entry) => {
    const updated = await saveEntry(savedEntry, entries, entryBeingEdited?.id);
    setEntries(updated);
    setTags(getLocalTags());
    setSiteSettings(getLocalSettings());

    // The editor owns its active form until it confirms and closes.
    // Replacing its source entry here resets its fields and save feedback.

    // Keep URL and selectedEntrySlug in sync if currently viewing this entry
    if (selectedEntrySlug) {
      const isCurrentViewedEntry =
        savedEntry.id.toLowerCase() === selectedEntrySlug.toLowerCase() ||
        savedEntry.slug.toLowerCase() === selectedEntrySlug.toLowerCase() ||
        (entryBeingEdited && entryBeingEdited.slug.toLowerCase() === selectedEntrySlug.toLowerCase());

      if (isCurrentViewedEntry) {
        setSelectedEntrySlug(savedEntry.slug);
        navigateRoute(`#entry/${savedEntry.slug}`);
      }
    }
  };

  const handleBatchSaveEntries = async (updatedBatch: Entry[]) => {
    const updated = await saveEntriesBatch(updatedBatch, entries);
    setEntries(updated);
  };

  const handleDeleteEntry = async (id: string) => {
    const updated = await deleteEntryById(id, entries);
    setEntries(updated);
    setTags(getLocalTags());
    if (selectedEntrySlug && entries.find((e) => e.id === id)?.slug === selectedEntrySlug) {
      navigateToView('index');
    }
  };

  const handleToggleStatus = async (id: string) => {
    const target = entries.find((e) => e.id === id);
    if (!target) return;
    const makingDraft = target.status === 'published';
    const question = makingDraft
      ? `Change “${target.title}” to Draft?\n\nIt will be removed from the public site the next time you publish to GitHub.`
      : `Mark “${target.title}” as Published?\n\n${target.publishAt !== undefined ? 'The reminder stays local. Edit the entry and select Published to release it.' : 'It goes live the next time you publish to GitHub.'}`;
    if (!window.confirm(question)) return;

    const updatedEntry: Entry = {
      ...target,
      status: target.status === 'published' ? 'draft' : 'published',
      updatedAt: new Date().toISOString(),
    };

    const updated = await saveEntry(updatedEntry, entries);
    setEntries(updated);
  };

  // Tag CRUD handlers
  const handleSaveTag = async (tag: Tag) => {
    const updated = await saveTag(tag, tags);
    setTags(updated);
    return updated;
  };

  const handleDeleteTag = async (tagId: string) => {
    const result = await deleteTagById(tagId, tags, entries);
    setTags(result.tags);
    setEntries(result.entries);
  };

  const handleMergeTags = async (sourceTagId: string, targetTagId: string) => {
    const result = await mergeTags(sourceTagId, targetTagId, tags, entries);
    setTags(result.tags);
    setEntries(result.entries);
  };

  const handleUpdateSiteSettings = async (newSettings: SiteSettings) => {
    await updateSiteSettings(newSettings);
    setSiteSettings(newSettings);
  };

  // Resolve current active entry for EntryDetail view
  const currentActiveEntry = useMemo(() => {
    if (!selectedEntrySlug) return null;
    const target = entries.find(
      (e) =>
        entryMatches(e, selectedEntrySlug) ||
        e.id.toLowerCase() === selectedEntrySlug.toLowerCase()
    );

    // If draft and not editor, block viewing
    if (target && !isPubliclyVisible(target) && !isEditorLoggedIn) {
      return null;
    }
    return target || null;
  }, [entries, selectedEntrySlug, isEditorLoggedIn]);

  // Resolve current active tag for TagView
  const currentActiveTag = useMemo(() => {
    if (!selectedTagId) return null;
    const found = tags.find(
      (t) =>
        t.id.toLowerCase() === selectedTagId.toLowerCase() ||
        t.label.toLowerCase() === selectedTagId.toLowerCase() ||
        t.id.toLowerCase() === ('tag-' + selectedTagId).toLowerCase()
    );
    if (found) return found;
    return null;
  }, [tags, selectedTagId]);

  // Resolve linked note for the active tag (must be published unless editor)
  const currentLinkedNote = useMemo(() => {
    if (!currentActiveTag || !currentActiveTag.linkedNoteId) return null;
    const note = entries.find((e) => e.id === currentActiveTag.linkedNoteId);
    if (!note) return null;
    if (!isPubliclyVisible(note) && !isEditorLoggedIn) return null;
    return note;
  }, [currentActiveTag, entries, isEditorLoggedIn]);

  // Associated published entries for the active tag (excludes drafts for public visitors)
  const tagAssociatedEntries = useMemo(() => {
    if (!currentActiveTag) return [];
    return listedEntries.filter((e) => {
      const hasTagId = e.tagIds?.includes(currentActiveTag.id);
      return hasTagId;
    });
  }, [currentActiveTag, listedEntries]);

  useEffect(()=>installRouteScrollMemory(),[]);
  useEffect(()=>installCursor(),[]);
  useLayoutEffect(()=>{
    if(!isLoading&&currentView!=='index'){
      restoreRouteScroll();
    }
  },[isLoading,currentView,selectedEntrySlug,selectedTagId]);

  useEffect(()=>{
    if(!isLoading)updatePageMetadata(pageMetadata(currentView==='entry'?`entry/${selectedEntrySlug}`:currentView==='tag'?`tag/${selectedTagId}`:currentView,entries,tags,siteSettings));
  },[isLoading,currentView,selectedEntrySlug,selectedTagId,entries,tags,siteSettings]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-white text-black flex items-center justify-center p-6 font-mono-quiet text-xs text-black/50">
        Loading Hong Shu-ying archive…
      </div>
    );
  }

  const typographyClass = siteSettings.fonts || siteSettings.typography === 'c' ? 'font-combo-c' : 'font-combo-a';

  return (
    <div data-public-site={currentView === 'editor' ? undefined : 'true'} data-custom-fonts={siteSettings.fonts ? 'true' : undefined} style={fontVariables(siteSettings.fonts)} className={`min-h-screen bg-white text-black/90 flex flex-col justify-between selection:bg-black selection:text-white ${typographyClass}`}>
      <div>
        {/* Moves focus without changing the URL hash, which the router treats as a legacy route. */}
        <a href="#main-content" className="skip-link" onClick={event => { event.preventDefault(); const main = document.getElementById('main-content'); main?.focus(); main?.scrollIntoView(); }}>Skip to content</a>
        {/* Main Site Header */}
        <Header
          currentView={currentView}
          onNavigateView={navigateToView}
          onRandomWander={handleRandomWander}
          showWander={siteSettings.showWander}
          navOrder={siteSettings.navOrder}
          about={siteSettings.about}
        />

        {/* Primary Page Views */}
        <main id="main-content" tabIndex={-1} className={currentView === 'editor' ? undefined : 'public-content'}>
          <Suspense fallback={<p role="status" className="p-8 text-sm text-black/65">Loading…</p>}>
          {currentView === 'index' && (
            <IndexView
              state={indexState}
              onStateChange={setIndexState}
              indexContent={siteSettings.index}
              entries={listedEntries}
              tags={tags}
              onSelectEntry={handleSelectEntry}
              selectedSubject={selectedSubject}
              onClearSubjectFilter={() => setSelectedSubject(null)}
              onFilterBySubject={handleFilterBySubject}
              onSelectTag={handleSelectTag}
            />
          )}

          {currentView === 'about' && (
            <AboutView
              tags={tags}
              siteSettings={siteSettings}
              allEntries={visibleEntries}
              onNavigateView={navigateToView}
            />
          )}

          {currentView === 'tag' && currentActiveTag && (
            <TagView
              tag={currentActiveTag}
              tags={tags}
              linkedNote={currentLinkedNote}
              associatedEntries={tagAssociatedEntries}
              allEntries={visibleEntries}
              onSelectEntry={handleSelectEntry}
              onSelectTag={handleSelectTag}
              onNavigateBack={() => navigateToView('index')}
            />
          )}

          {currentView === 'entry' && currentActiveEntry && (
            <EntryDetail
              glossary={siteSettings.glossary}
              entry={currentActiveEntry}
              allEntries={visibleEntries}
              tags={tags}
              onSelectEntry={handleSelectEntry}
              onFilterBySubject={handleFilterBySubject}
              onSelectTag={handleSelectTag}
              onNavigateBack={() => navigateToView('index')}
              onRandomWander={handleRandomWander}
              showWander={siteSettings.showWander}
              isEditorLoggedIn={isEditorLoggedIn}
              onEditEntry={handleEditEntry}
              onToggleStatus={handleToggleStatus}
            />
          )}

          {currentView === 'entry' && !currentActiveEntry && (
            <div className="max-w-2xl mx-auto px-6 py-20 text-center space-y-4">
              <h2 className="font-editorial text-2xl text-black">Entry not found</h2>
              <p className="text-sm font-sans text-black/60 leading-relaxed">
                The requested entry may have been moved, unpublished, or is a draft under review.
              </p>
              <button
                onClick={() => navigateToView('index')}
                className="text-xs font-mono-quiet underline text-black"
              >
                Return to archive index →
              </button>
            </div>
          )}

          {currentView === 'editor' && isEditorLoggedIn && (
            <EditorView
              entries={entries}
              tags={tags}
              siteSettings={siteSettings}
              publishRequest={publishRequest}
              onArchivePublished={(bundle) => {
                setEntries(bundle.entries); setTags(bundle.tags); setSiteSettings(bundle.settings);
              }}
              onUpdateSiteSettings={handleUpdateSiteSettings}
              onAddNewEntry={handleCreateNewEntry}
              onEditEntry={handleEditEntry}
              onDeleteEntry={handleDeleteEntry}
              onToggleStatus={handleToggleStatus}
              onSelectEntry={handleSelectEntry}
              onSaveEntry={handleSaveEntry}
              onBatchSaveEntries={handleBatchSaveEntries}
              onSaveTag={handleSaveTag}
              onDeleteTag={handleDeleteTag}
              onMergeTags={handleMergeTags}
              onSignOut={handleEditorSignOut}
              onReturnToPublic={() => navigateToView('index')}
            />
          )}
          </Suspense>
        </main>
      </div>

      {/* Main Site Footer */}
      <Footer
        siteSettings={siteSettings}
        onNavigateView={navigateToView}
      />

      <Suspense fallback={<p role="status" className="fixed bottom-4 right-4 bg-white p-4">Loading editor…</p>}>
      {/* Editor Sign In Modal */}
      {isAuthModalOpen && (
      <EditorAuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onSuccess={handleEditorLoginSuccess}
      />)}

      {/* Entry Editor Modal */}
      {isEntryEditorModalOpen && (
        <EntryEditorModal
          key={entryBeingEdited ? `edit-${entryBeingEdited.id}` : 'new-entry'}
          isOpen={isEntryEditorModalOpen}
          entryToEdit={entryBeingEdited}
          allEntries={entries}
          tags={tags}
          onClose={() => {
            setIsEntryEditorModalOpen(false);
            setEntryBeingEdited(null);
          }}
          onSave={handleSaveEntry}
          onOpenEntry={handleEditEntry}
          glossary={siteSettings.glossary}
          onPublishRequest={currentView === 'editor' ? () => setPublishRequest(count => count + 1) : undefined}
        />
      )}
      </Suspense>
    </div>
  );
}

