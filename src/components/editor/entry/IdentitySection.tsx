import React, { useState } from 'react';
import { X } from 'lucide-react';
import { Entry, EntryType } from '../../../types';

import type { EntryEditorModel } from './useEntryEditor';

/** Section 1: titles, URL slug, type, associated projects, date/medium/dimensions and short description. */
export function IdentitySection({ m }: { m: EntryEditorModel }) {
  const { title, titleZh, setTitleZh, titleZhLang, setTitleZhLang, slug, setSlug, setHasManuallyEditedSlug, type, setType, status, date, setDate, medium, setMedium, dimensions, setDimensions, shortDescription, setShortDescription, annotations, setEditorTab, annotationPending, associatedProjectIds, isDevelopingWork, setIsDevelopingWork, unlisted, setUnlisted, setValidationError, handleTitleChange, toggleAssociatedProjectId, availableProjects } = m;
  return (
    <>
      {/* Section 1: Identity & Metadata */}
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="block text-xs font-mono-quiet text-black/60">
              Title (English / Primary) *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder="e.g. thank you for your time"
              className="w-full border border-black/20 focus:border-black px-3 py-2 text-sm text-black focus:outline-none"
              required
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-mono-quiet text-black/60">
              Chinese Title (optional)
            </label>
            <input
              type="text"
              value={titleZh}
              onChange={(e) => setTitleZh(e.target.value)}
              placeholder="e.g. 笔迹"
              className="w-full border border-black/20 focus:border-black px-3 py-2 text-sm text-black focus:outline-none"
            />
            {(titleZh.trim() || titleZhLang) && <label className="block text-xs text-black/60 pt-2">Chinese title script
              <select value={titleZhLang||''} onChange={event=>setTitleZhLang(event.target.value as Entry['titleZhLang']||undefined)} className="block w-full border border-black/20 px-3 py-2 mt-1 text-sm text-black">
                <option value="">Default (simplified; recognised traditional titles use traditional)</option>
                <option value="zh-Hans">Simplified · 简体</option><option value="zh-Hant">Traditional · 繁體</option>
              </select>
            </label>}
          </div>
        </div>

        {/* Entry type and web address */}
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div role="radiogroup" aria-label="Entry type" className="flex flex-wrap border border-black/20 text-xs">
            {TYPES.map(([value, label, hint]) => (
              <button key={value} type="button" role="radio" aria-checked={type === value} title={hint}
                onClick={() => {
                  if (type === value) return;
                  if (annotationPending) { setValidationError('Add or cancel the open annotation before changing the entry type.'); setEditorTab('annotations'); return; }
                  setType(value);
                }}
                className={`px-3 py-1.5 ${type === value ? 'bg-black text-white' : 'text-black/70 hover:bg-black/5'}`}>{label}</button>
            ))}
          </div>
          <SlugField slug={slug} onChange={value => { setSlug(value); setHasManuallyEditedSlug(true); }} />
        </div>

        {type !== 'project' && <ProjectPicker selected={associatedProjectIds} projects={availableProjects} onToggle={toggleAssociatedProjectId} />}

        {/* Date, Medium & Dimensions */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1">
            <label className="block text-xs font-mono-quiet text-black/60">Date / Year</label>
            <input
              type="text"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              placeholder="e.g. 2023 or c. 2022"
              className="w-full border border-black/20 focus:border-black px-3 py-2 text-sm text-black focus:outline-none font-mono-quiet"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-mono-quiet text-black/60">
              {type === 'project' ? 'Format' : 'Medium / Materials'}
            </label>
            <input
              type="text"
              value={medium}
              onChange={(e) => setMedium(e.target.value)}
              placeholder={type === 'project' ? 'e.g. solo exhibition' : 'e.g. Ink on loose paper'}
              className="w-full border border-black/20 focus:border-black px-3 py-2 text-sm text-black focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-mono-quiet text-black/60">
              {type === 'project' ? 'Venue / location (optional)' : 'Dimensions (optional)'}
            </label>
            <input
              type="text"
              value={dimensions}
              onChange={(e) => setDimensions(e.target.value)}
              placeholder={type === 'project' ? 'e.g. RM Gallery, Auckland' : 'e.g. 21 × 29.7 cm'}
              className="w-full border border-black/20 focus:border-black px-3 py-2 text-sm text-black focus:outline-none font-mono-quiet"
            />
          </div>
        </div>

        {/* Short Description */}
        <div className="space-y-1">
          <div className="flex items-baseline justify-between gap-3">
            <label htmlFor="entry-short-description" className="text-xs font-mono-quiet text-black/60">Short description *</label>
            <span className={`text-[11px] font-mono-quiet ${shortDescription.length > 180 ? 'text-amber-700' : 'text-black/45'}`}>{shortDescription.length} / 180{shortDescription.length > 180 ? ' · search previews cut the rest' : ''}</span>
          </div>
          <textarea
            id="entry-short-description"
            rows={2}
            value={shortDescription}
            onChange={(e) => setShortDescription(e.target.value)}
            placeholder="One or two sentences, used on connection cards and in search previews"
            className="w-full border border-black/20 focus:border-black px-3 py-2 text-sm text-black focus:outline-none font-sans"
          />
        </div>

        <label className="flex items-start gap-2.5 text-xs text-black/80">
          <input type="checkbox" checked={isDevelopingWork} onChange={(e) => setIsDevelopingWork(e.target.checked)} className="mt-0.5 rounded-none border-black/30" />
          <span><strong className="font-medium">Developing idea or study</strong> <span className="text-black/55">· marked separately from finished works in the index</span></span>
        </label>

        <label className="flex items-start gap-2.5 text-xs text-black/80">
          <input type="checkbox" checked={unlisted} onChange={(e) => setUnlisted(e.target.checked)} className="mt-0.5 rounded-none border-black/30" />
          <span><strong className="font-medium">Unlisted</strong> <span className="text-black/55">· left out of the index, subject pages, search and shuffle; still opens from its link and from pages that connect to it</span></span>
        </label>
      </div>

    </>
  );
}

const TYPES: [EntryType, string, string][] = [
  ['work', 'Work', 'An artwork'],
  ['project', 'Project', 'An exhibition, collective or ongoing project'],
  ['publication', 'Publication', 'A book, zine or printed matter'],
  ['note', 'Note', 'A concept, vocabulary or study'],
];

/** Shows the web address; editing is one click away (it rarely changes). */
function SlugField({ slug, onChange }: { slug: string; onChange: (slug: string) => void }) {
  const [editing, setEditing] = useState(!slug);
  return (
    <div className="flex min-w-0 items-center gap-2 text-xs font-mono-quiet text-black/55">
      <span className="shrink-0">Web address</span>
      {editing ? (
        <span className="flex min-w-0 items-center">
          <span className="border border-r-0 border-black/20 bg-black/[0.02] px-2 py-1.5 text-black/45">/entry/</span>
          <input aria-label="URL slug" value={slug} onChange={event => onChange(event.target.value)} onBlur={() => slug && setEditing(false)} placeholder="stable-url-slug" required
            className="w-56 min-w-0 border border-black/20 px-2 py-1.5 text-black focus:border-black focus:outline-none" />
        </span>
      ) : (
        <>
          <span className="truncate text-black/80" title="Changing the title keeps this address">/entry/{slug}</span>
          <button type="button" onClick={() => setEditing(true)} className="shrink-0 underline decoration-dotted underline-offset-4 hover:text-black">Edit</button>
        </>
      )}
    </div>
  );
}

/** Chosen projects as removable chips, plus a menu to add another. */
function ProjectPicker({ selected, projects, onToggle }: { selected: string[]; projects: Entry[]; onToggle: (id: string) => void }) {
  const chosen = selected.map(id => projects.find(project => project.id === id)).filter((project): project is Entry => !!project);
  const rest = projects.filter(project => !selected.includes(project.id)).sort((a, b) => a.title.localeCompare(b.title));
  return (
    <div className="space-y-1.5">
      <p id="associated-projects-label" className="text-xs font-mono-quiet text-black/60">Part of project <span className="text-black/40">· listed on the project’s page</span></p>
      <div className="flex flex-wrap items-center gap-2" aria-labelledby="associated-projects-label">
        {chosen.map(project => (
          <span key={project.id} className="inline-flex items-center gap-1 border border-black/25 bg-black/[0.03] py-0.5 pl-2 pr-1 text-xs">
            <span className="font-editorial text-sm">{project.title}</span>
            <button type="button" aria-label={`Remove ${project.title}`} onClick={() => onToggle(project.id)} className="p-0.5 text-black/50 hover:text-black"><X size={12} /></button>
          </span>
        ))}
        {rest.length > 0 ? (
          <select aria-label="Add a project" value="" onChange={event => event.target.value && onToggle(event.target.value)} className="border border-black/20 bg-white px-2 py-1 text-xs text-black/70">
            <option value="">{chosen.length ? '+ Add another' : '+ Add project'}</option>
            {rest.map(project => <option key={project.id} value={project.id}>{project.title}{project.titleZh ? ` (${project.titleZh})` : ''}</option>)}
          </select>
        ) : !chosen.length && <span className="text-xs text-black/40">No projects yet.</span>}
      </div>
    </div>
  );
}
