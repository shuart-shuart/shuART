import { ArtworkImage } from './ArtworkImage';
import { sortIndexEntries, type IndexSort, type IndexSortKey } from '../services/indexSorting';
import { DEFAULT_INDEX } from '../data/siteContent';
import { formattedTextToPlainText, renderFormattedText } from '../services/formatting';
import { getEntryBlocks } from '../services/blockUtils';
import { publicAssetUrl } from '../services/publicAssetUrl';
import { entryTags, tagCounts } from '../services/canonicalTags';
import { EntryTitle } from './EntryTitle';
import { IndexCardSubjects } from './IndexCardSubjects';
import { useStickyHeight } from '../services/useStickyHeight';
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { List, LayoutGrid, Search, ChevronDown } from 'lucide-react';
import { Entry, EntryType, Tag, IndexContent } from '../types';

export interface IndexViewState { searchQuery: string; selectedType: 'all' | EntryType; displayMode: 'directory' | 'cards'; sort: IndexSort | null }

interface IndexViewProps {
  state?: IndexViewState;
  onStateChange?: (state: IndexViewState) => void;
  entries: Entry[];
  indexContent?: IndexContent;
  tags?: Tag[];
  onSelectEntry: (slugOrId: string) => void;
  selectedSubject?: string | null;
  onClearSubjectFilter?: () => void;
  onFilterBySubject?: (subject: string) => void;
  onSelectTag?: (tagId: string) => void;
  initialType?: 'all' | EntryType;
}

const TYPE_OPTIONS: { value: 'all' | EntryType; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'work', label: 'Works' },
  { value: 'project', label: 'Projects' },
  { value: 'publication', label: 'Publications' },
  { value: 'note', label: 'Notes' },
];

const TYPE_HOVER: Record<EntryType, string> = {
  project: 'hover:bg-[#e9edf0] focus-within:bg-[#e9edf0]',
  work: 'hover:bg-[#ededed] focus-within:bg-[#ededed]',
  publication: 'hover:bg-[#efede7] focus-within:bg-[#efede7]',
  note: 'hover:bg-[#eee9ed] focus-within:bg-[#eee9ed]',
};

export const IndexView: React.FC<IndexViewProps> = ({
  entries,
  indexContent = DEFAULT_INDEX,
  tags = [],
  onSelectEntry,
  selectedSubject,
  onClearSubjectFilter,
  onFilterBySubject,
  onSelectTag,
  initialType = 'all',
  state, onStateChange,
}) => {
  const [mobilePanel, setMobilePanel] = useState<'subjects' | 'search' | null>(null);
  const mobileSearchRef = useRef<HTMLInputElement>(null);
  useEffect(() => { if (mobilePanel === 'search') mobileSearchRef.current?.focus(); }, [mobilePanel]);
  const controlsRef = useStickyHeight<HTMLDivElement>('--index-controls-height');
  const followEntry = (event: React.MouseEvent<HTMLAnchorElement>, slug: string) => {
    event.stopPropagation();
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onSelectEntry(slug);
  };
  const [searchQuery, setSearchQuery] = useState(state?.searchQuery || '');
  const [selectedType, setSelectedType] = useState<'all' | EntryType>(state?.selectedType || initialType);
  const [displayMode, setDisplayMode] = useState<'directory' | 'cards'>(() =>
    state?.displayMode || (typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches ? 'cards' : 'directory')
  );

  const [sort, setSort] = useState<IndexSort | null>(state?.sort ?? { key: 'year', direction: 'descending' });
  useEffect(() => { onStateChange?.({ searchQuery, selectedType, displayMode, sort }); }, [searchQuery, selectedType, displayMode, sort, onStateChange]);
  const toggleSort = (key: IndexSortKey) => setSort(current => ({
    key,
    direction: current?.key === key
      ? (current.direction === 'ascending' ? 'descending' : 'ascending')
      : key === 'year' ? 'descending' : 'ascending',
  }));
  const sortControl = (key: IndexSortKey, label: string) => (
    <button
      type="button"
      onClick={() => toggleSort(key)}
      className="inline-flex items-center gap-1.5 uppercase hover:text-black focus-visible:text-black transition-colors"
      aria-label={`Sort by ${label.toLowerCase()}${sort?.key === key ? `, currently ${sort.direction}` : ''}`}
    >
      {label}
      <span aria-hidden="true" className={sort?.key === key ? 'text-black/60' : 'text-black/25'}>
        {sort?.key === key ? (sort.direction === 'ascending' ? '↑' : '↓') : '↕'}
      </span>
    </button>
  );

  // Build project title lookup
  const projectLookup = useMemo(() => {
    const map = new Map<string, string>();
    entries.filter((e) => e.type === 'project').forEach((p) => {
      map.set(p.id, p.title);
    });
    return map;
  }, [entries]);

  // Filter entries
  const filteredEntries = useMemo(() => {
    return entries.filter((entry) => {
      // Type filter
      if (selectedType !== 'all' && entry.type !== selectedType) {
        return false;
      }

      // Subject / Tag filter
      if (selectedSubject) {
        const matchesSubject = entryTags(entry, tags).some(tag => tag.label === selectedSubject);
        const matchesTagId = entry.tagIds?.includes(selectedSubject) || entry.tagIds?.includes('tag-' + selectedSubject);
        if (!matchesSubject && !matchesTagId) {
          return false;
        }
      }

      // Text search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTitle = entry.title.toLowerCase().includes(q);
        const matchTitleZh = entry.titleZh?.toLowerCase().includes(q) || false;
        const matchDesc = entry.shortDescription?.toLowerCase().includes(q) || false;
        const matchFull = entry.fullText?.toLowerCase().includes(q) || false;
        const matchMedium = entry.medium?.toLowerCase().includes(q) || false;
        const matchSubject = entry.subjects?.some((s) => s.toLowerCase().includes(q)) || false;
        if (!matchTitle && !matchTitleZh && !matchDesc && !matchFull && !matchMedium && !matchSubject) {
          return false;
        }
      }

      return true;
    });
  }, [entries, tags, selectedType, selectedSubject, searchQuery]);

  const sortedEntries = useMemo(() => sortIndexEntries(filteredEntries, sort), [filteredEntries, sort]);

  const availableTags = useMemo(() => tagCounts(entries, tags), [entries, tags]);

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-8 sm:py-12 animate-fadeIn">
      {/* Intro Header */}
      <div className="mb-10 space-y-3">
        <h1 className="font-editorial text-3xl sm:text-4xl text-black font-normal tracking-tight">
          {renderFormattedText(indexContent.title, { allEntries: entries, onSelectEntry })}
          <span className="md:hidden ml-2 inline-block align-baseline text-[13px] font-sans font-normal tracking-normal text-black/60" aria-live="polite">({filteredEntries.length} {filteredEntries.length === 1 ? 'entry' : 'entries'})</span>
        </h1>
        <p className="font-editorial body-copy text-black/70 max-w-[65ch] whitespace-pre-line">
          {renderFormattedText(indexContent.description, { allEntries: entries, onSelectEntry })}
        </p>
      </div>

      {/* Controls & Filters Bar */}
      <div ref={controlsRef} className="sticky z-20 bg-white border-y border-black/10 py-2 sm:py-3 my-6 space-y-2 sm:space-y-3 font-sans text-sm" style={{top:'var(--site-header-height, 80px)'}}>
        {/* Search input & layout mode switcher */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 sm:gap-4">
          <div className="relative flex-1 max-w-lg hidden md:block">
            <input
              type="search"
              aria-label="Search entries"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by title, term, medium, or concept…"
              className="w-full bg-white border border-black/20 focus:border-black px-3.5 py-2 text-sm text-black placeholder:text-black/35 font-sans focus:outline-none transition-colors"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-mono-quiet text-black/60 hover:text-black"
              >
                Clear
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 md:gap-4 text-xs font-mono-quiet justify-end">
            <button type="button" className="md:hidden mr-auto flex min-h-11 items-center gap-2 text-sm font-sans text-left" aria-expanded={mobilePanel === 'subjects'} aria-controls="mobile-index-subjects" onClick={() => setMobilePanel(value => value === 'subjects' ? null : 'subjects')}>Browse subjects <ChevronDown size={14} aria-hidden="true" className={mobilePanel === 'subjects' ? 'rotate-180' : ''} /></button>
            <button type="button" className="md:hidden flex min-h-11 w-9 shrink-0 items-center justify-center" aria-label={mobilePanel === 'search' ? 'Close search' : 'Open search'} aria-expanded={mobilePanel === 'search'} aria-controls="mobile-index-search" onClick={() => setMobilePanel(value => value === 'search' ? null : 'search')}><Search size={18} strokeWidth={1.5} aria-hidden="true" /></button>
            <div className="hidden md:block text-black/65">
              {filteredEntries.length} {filteredEntries.length === 1 ? 'entry' : 'entries'}
            </div>
            <div role="group" aria-label="Index view" className="flex items-center gap-1 md:gap-2 md:border-l border-black/15 md:pl-3">
              <button
                onClick={() => setDisplayMode('directory')}
                aria-label="Directory view"
                aria-pressed={displayMode === 'directory'}
                title="Directory view"
                className={`p-2 border-b transition-colors focus-visible:outline focus-visible:outline-1 ${
                  displayMode === 'directory' ? 'text-black border-black' : 'text-black/60 border-transparent hover:text-black'
                }`}
              >
                <List size={18} strokeWidth={1.5} aria-hidden="true" />
              </button>
              <button
                onClick={() => setDisplayMode('cards')}
                aria-label="Tiles view"
                aria-pressed={displayMode === 'cards'}
                title="Tiles view"
                className={`p-2 border-b transition-colors focus-visible:outline focus-visible:outline-1 ${
                  displayMode === 'cards' ? 'text-black border-black' : 'text-black/60 border-transparent hover:text-black'
                }`}
              >
                <LayoutGrid size={18} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        <div id="mobile-index-search" className="md:hidden" hidden={mobilePanel !== 'search'}>
          <div className="relative">
            <input ref={mobileSearchRef} type="search" aria-label="Search entries on mobile" value={searchQuery} onChange={event => setSearchQuery(event.target.value)}
              onKeyDown={event => { if (event.key === 'Escape') setMobilePanel(null); }} placeholder="Search by title, term or concept…"
              className="w-full border border-black/20 bg-white px-3.5 py-2 pr-14 text-base font-sans text-black focus:border-black focus:outline-none" />
            {searchQuery && <button type="button" onClick={() => setSearchQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-xs">Clear</button>}
          </div>
        </div>
        <div id="mobile-index-subjects" className="md:hidden flex flex-wrap gap-2 pb-2" hidden={mobilePanel !== 'subjects'} style={{ display: mobilePanel === 'subjects' ? undefined : 'none' }}>
          {availableTags.map(item => <button key={item.id} type="button" onClick={() => { if (onFilterBySubject) onFilterBySubject(item.label); else onSelectTag?.(item.id); setMobilePanel(null); }} aria-pressed={selectedSubject === item.label || selectedSubject === item.id}
            className="inline-flex min-h-11 max-w-full items-baseline gap-1.5 rounded-full border border-black/20 px-3 py-2 text-left font-serif italic text-base text-black/75 hover:text-black aria-pressed:bg-black aria-pressed:text-white">
            <span>{item.label}</span><span className="shrink-0 text-xs not-italic">{item.count}</span>
          </button>)}
        </div>

        {/* Type filters (Clean typographic zero-pill discipline) */}
        <div className="flex items-center gap-x-3 sm:gap-x-5 gap-y-2 flex-wrap text-xs font-mono-quiet">
          <span className="text-black/60 uppercase tracking-wider text-xs">Type:</span>
          {TYPE_OPTIONS.map((opt) => {
            const isActive = selectedType === opt.value;
            return (
              <button
                key={opt.value}
                onClick={() => setSelectedType(opt.value)}
                className={`transition-colors ${
                  isActive
                    ? 'text-black font-medium underline underline-offset-4 decoration-black'
                    : 'text-black/65 hover:text-black'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {displayMode === 'cards' && (
          <div className="flex flex-wrap items-center gap-4 text-xs font-mono-quiet text-black/60">
            <span>Sort:</span>
            {sortControl('title', 'Title')}
            {sortControl('year', 'Year')}
            {sortControl('type', 'Type')}
          </div>
        )}

        {/* Active subject indicator */}
        {selectedSubject && (
          <div className="flex items-center gap-2 pt-1 text-xs font-mono-quiet text-black/80">
            <span>Filtered by subject:</span>
            <span className="font-editorial italic text-black font-medium">"{selectedSubject}"</span>
            <button
              onClick={onClearSubjectFilter}
              className="text-black/65 hover:text-black underline ml-2"
            >
              (show all subjects)
            </button>
          </div>
        )}
      </div>

      {/* Desktop subject vocabulary */}
      <div className="hidden md:block mb-8 pb-6 border-b border-black/10">
        <h3 className="font-mono-quiet text-xs uppercase tracking-wider text-black/60 mb-3">
          Browse by subject
        </h3>
        <div className="flex flex-wrap items-baseline gap-x-5 gap-y-3 text-black/70">
          {availableTags.map((item, idx) => (
            <React.Fragment key={item.id}>
              <button
                onClick={() => {
                  if (onSelectTag) {
                    onSelectTag(item.id);
                  } else if (onFilterBySubject) {
                    onFilterBySubject(item.label);
                  }
                }}
                className={`inline-flex items-baseline gap-1.5 max-w-full text-left hover:text-black font-serif italic text-base sm:text-lg ${
                  selectedSubject === item.label || selectedSubject === item.id ? 'text-black font-medium underline' : 'text-black/75'
                }`}
                title={`Open subject view for ${item.label}`}
              >
                <span>{item.label}</span><span className="shrink-0 font-mono-quiet text-xs text-black/65 not-italic">({item.count})</span>
              </button>
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* Directory Mode (Table / Clean Line Format) */}
      {displayMode === 'directory' ? (
        <div>
          <table className="w-full table-fixed text-left text-sm font-sans border-collapse index-directory">
            <thead>
              <tr className="border-b border-black/20 text-xs font-mono-quiet text-black/60 uppercase tracking-wider">
                <th aria-sort={sort?.key === 'title' ? sort.direction : 'none'} className="py-3 px-4 font-normal w-[60%] sm:w-[50%] md:w-[50%] lg:w-[38%]">{sortControl('title', 'Title')}</th>
                <th aria-sort={sort?.key === 'type' ? sort.direction : 'none'} className="py-3 px-1 sm:px-4 font-normal w-[20%] sm:w-[25%] md:w-[15%] lg:w-[12%]">{sortControl('type', 'Type')}</th>
                <th aria-sort={sort?.key === 'year' ? sort.direction : 'none'} className="py-3 px-1 sm:px-4 font-normal w-[20%] sm:w-[25%] md:w-[15%] lg:w-[12%]">{sortControl('year', 'Year')}</th>
                <th className="py-3 px-4 font-normal hidden lg:table-cell lg:w-[23%]">Medium / Scope</th>
                <th className="py-3 px-4 font-normal text-right hidden md:table-cell md:w-[20%] lg:w-[15%]">Reference</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/10">
              {sortedEntries.map((entry) => (
                <tr
                  key={entry.id}
                  onClick={() => onSelectEntry(entry.slug)}
                  className={`group cursor-pointer transition-colors ${TYPE_HOVER[entry.type]}`}
                >
                  {/* Title & Chinese */}
                  <td className="py-4 px-4 align-baseline">
                    <div>
                      <a href={`#entry/${entry.slug}`} onClick={event=>followEntry(event,entry.slug)} className="block leading-[1.2] focus-visible:underline underline-offset-2">
                        <EntryTitle inline entry={entry} primaryClassName="font-editorial text-[15px] sm:text-base text-black group-hover:underline" chineseClassName="font-editorial text-[15px] sm:text-base text-black/70 group-hover:underline" />
                      </a>
                      {entry.isDevelopingWork && (
                        <div className="text-xs font-mono-quiet text-[#c18f32] italic mt-1">
                          [study / fragment]
                        </div>
                      )}
                    </div>
                  </td>

                  {/* Type */}
                  <td className="py-4 px-1 sm:px-4 align-baseline text-xs sm:text-xs font-mono-quiet text-black/60 capitalize index-entry-type">
                    {entry.type}
                  </td>

                  {/* Date */}
                  <td className="py-4 px-1 sm:px-4 align-baseline text-xs sm:text-xs font-mono-quiet text-black/60 index-entry-year">
                    {entry.date || '—'}
                  </td>

                  {/* Medium / Scope */}
                  <td className="py-4 px-4 align-baseline text-xs text-black/60 hidden lg:table-cell max-w-xs truncate">
                    {entry.medium || entry.shortDescription || '—'}
                  </td>

                  {/* Link */}
                  <td className="py-4 px-4 align-baseline text-right hidden md:table-cell">
                    <span className="font-mono-quiet text-xs text-black/60 group-hover:text-black">
                      View →
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {filteredEntries.length === 0 && (
            <div className="py-16 text-center text-sm font-editorial text-black/65 italic">
              No entries found matching current filter or search criteria.
            </div>
          )}
        </div>
      ) : (
        /* Thumbnail Tiles Mode */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 pt-4">
          {sortedEntries.map((entry, index) => {
            const thumbnail = getEntryBlocks(entry)
              .flatMap(block => block.type === 'image_gallery' ? block.images : [])
              .find(image => image.url);
            const subjects = entryTags(entry, tags);
            return (
            <article
              key={entry.id}
              onClick={() => onSelectEntry(entry.slug)}
              className={`group cursor-pointer p-4 border border-black/10 hover:border-black transition-colors flex flex-col justify-between overflow-hidden bg-white ${TYPE_HOVER[entry.type]}`}
            >
              <div>
                {thumbnail && (
                  <a href={`#entry/${entry.slug}`} onClick={event => followEntry(event, entry.slug)} className="block -mx-4 -mt-4 mb-4" aria-label={`Open ${entry.title}`}>
                    <ArtworkImage
                      thumbnail
                      src={thumbnail.url}
                      alt={formattedTextToPlainText(thumbnail.alt || thumbnail.caption || entry.title)}
                      className="block w-full h-auto"
                      loading={index < 3 ? 'eager' : 'lazy'}
                    />
                  </a>
                )}
                <div className="flex items-center gap-2 text-xs font-mono-quiet text-black/65">
                  <span className="capitalize text-black font-medium">{entry.type}</span>
                  {entry.date && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{entry.date}</span>
                    </>
                  )}
                  {entry.isDevelopingWork && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="italic text-[#c18f32]">[study / fragment]</span>
                    </>
                  )}
                </div>

                <h3 className="leading-[1.2] mt-2">
                  <a href={`#entry/${entry.slug}`} onClick={event=>followEntry(event,entry.slug)} className="block focus-visible:underline underline-offset-2">
                    <EntryTitle inline entry={entry} primaryClassName="font-editorial text-[15px] sm:text-base text-black group-hover:underline" chineseClassName="font-editorial text-[15px] sm:text-base text-black/70 group-hover:underline" />
                  </a>
                </h3>

              </div>

              {/* The footer grows up to two lines of complete subject links. */}
              <div className="mt-4 pt-3 border-t border-black/10 space-y-2 text-xs font-mono-quiet text-black/55">
                {!!entry.associatedProjectIds?.length && <span className="inline-block max-w-full text-xs uppercase tracking-wider text-black font-medium border border-black/25 px-1">
                  {projectLookup.get(entry.associatedProjectIds[0]) || 'Project'}
                </span>}
                <IndexCardSubjects subjects={subjects} entryTitle={formattedTextToPlainText(entry.title)} entrySlug={entry.slug}
                  onEntryClick={event => followEntry(event, entry.slug)}
                  onSubjectClick={(event, tag) => {
                    event.stopPropagation();
                    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                    if (onSelectTag || onFilterBySubject) {
                      event.preventDefault();
                      if (onSelectTag) onSelectTag(tag.id);
                      else onFilterBySubject?.(tag.label);
                    }
                  }} />
              </div>
            </article>
            );
          })}

          {filteredEntries.length === 0 && (
            <div className="col-span-full py-16 text-center text-sm font-editorial text-black/65 italic">
              No entries found matching current filter or search criteria.
            </div>
          )}
        </div>
      )}


    </div>
  );
};
