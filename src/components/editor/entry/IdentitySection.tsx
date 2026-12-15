import React from 'react';
import { Entry, EntryType } from '../../../types';

import type { EntryEditorModel } from './useEntryEditor';

/** Section 1: titles, URL slug, type, associated projects, date/medium/dimensions and short description. */
export function IdentitySection({ m }: { m: EntryEditorModel }) {
  const { title, titleZh, setTitleZh, titleZhLang, setTitleZhLang, slug, setSlug, setHasManuallyEditedSlug, type, setType, status, date, setDate, datePlaceholder, setDatePlaceholder, medium, setMedium, dimensions, setDimensions, shortDescription, setShortDescription, annotations, setEditorTab, annotationPending, associatedProjectIds, isDevelopingWork, setIsDevelopingWork, setValidationError, handleTitleChange, toggleAssociatedProjectId, availableProjects } = m;
  return (
    <>
      {/* Section 1: Identity & Metadata */}
      <div className="space-y-4">
        <h3 className="font-mono-quiet text-xs uppercase tracking-wider text-black border-b border-black/10 pb-1">
          1. Identity & Core Metadata
        </h3>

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
            <label className="block text-xs text-black/60 pt-2">Chinese title script
              <select value={titleZhLang||''} onChange={event=>setTitleZhLang(event.target.value as Entry['titleZhLang']||undefined)} className="block w-full border border-black/20 px-3 py-2 mt-1 text-sm text-black">
                <option value="">Default (simplified; recognised traditional titles use traditional)</option>
                <option value="zh-Hans">Simplified · 简体</option><option value="zh-Hant">Traditional · 繁體</option>
              </select>
            </label>
          </div>
        </div>

        {/* Stable URL Slug & Entry Type */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1 sm:col-span-2">
            <div className="flex justify-between items-baseline">
              <label className="text-xs font-mono-quiet text-black/60">
                URL Slug (Stable path)
              </label>
              <span className="text-[10px] font-mono-quiet text-black/40">
                Editing title preserves this URL
              </span>
            </div>
            <div className="flex items-center">
              <span className="text-xs font-mono-quiet text-black/40 px-2.5 py-2 border border-r-0 border-black/20 bg-black/[0.02]">
                #entry/
              </span>
              <input
                type="text"
                value={slug}
                onChange={(e) => {
                  setSlug(e.target.value);
                  setHasManuallyEditedSlug(true);
                }}
                placeholder="stable-url-slug"
                className="flex-1 border border-black/20 focus:border-black px-3 py-2 text-xs font-mono-quiet text-black focus:outline-none"
                required
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-mono-quiet text-black/60">
              Entry Type *
            </label>
            <select
              value={type}
              onChange={(e) => {
                if (annotationPending) { setValidationError('Add or cancel the open annotation before changing the entry type.'); setEditorTab('annotations'); return; }
                setType(e.target.value as EntryType);
              }}
              className="w-full border border-black/20 focus:border-black px-3 py-2 text-sm text-black focus:outline-none bg-white font-mono-quiet text-xs"
            >
              <option value="work">Work</option>
              <option value="project">Project</option>
              <option value="publication">Publication</option>
              <option value="note">Note (concept, vocabulary, study)</option>
            </select>
          </div>
        </div>

        {/* Developing study & Associated Projects */}
        <div className="p-4 border border-black/10 bg-black/[0.015] space-y-4">
          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              id="developingStudy"
              checked={isDevelopingWork}
              onChange={(e) => setIsDevelopingWork(e.target.checked)}
              className="rounded-none border-black/30 text-black focus:ring-0"
            />
            <label htmlFor="developingStudy" className="text-xs text-black/80 font-sans cursor-pointer">
              <strong>Developing idea or study</strong> (Distinguished from completed artworks in the index; separate from draft/published status)
            </label>
          </div>

          {/* Associated Projects Picker */}
          <div className="pt-2 border-t border-black/10 space-y-2">
            <div className="flex justify-between items-baseline">
              <label className="text-xs font-mono-quiet text-black/70 font-medium">
                Associated Projects ({associatedProjectIds.length} assigned)
              </label>
              <span className="text-[10px] font-mono-quiet text-black/40">
                Links entry to stable project pages
              </span>
            </div>

            {type === 'project' ? (
              <p className="text-xs font-mono-quiet text-black/50 italic bg-white p-2.5 border border-black/10">
                This entry is a project entry itself. Other works, publications, and notes can be associated with it.
              </p>
            ) : availableProjects.length > 0 ? (
              <div className="border border-black/15 p-3 max-h-36 overflow-y-auto space-y-1.5 bg-white">
                {availableProjects.map((proj) => {
                  const isChecked = associatedProjectIds.includes(proj.id);
                  return (
                    <label
                      key={proj.id}
                      className="flex items-center gap-2.5 text-xs text-black/85 hover:bg-black/[0.02] p-1 cursor-pointer font-sans"
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleAssociatedProjectId(proj.id)}
                        className="rounded-none border-black/30"
                      />
                      <span className="font-editorial text-sm text-black">{proj.title}</span>
                      {proj.titleZh && (
                        <span className="text-xs text-black/50 font-editorial">
                          ({proj.titleZh})
                        </span>
                      )}
                      <span className="text-[10px] font-mono-quiet text-black/40 ml-auto">
                        ID: {proj.id}
                      </span>
                    </label>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs font-mono-quiet text-black/40 italic">
                No other projects exist in the archive to associate with.
              </p>
            )}
          </div>
        </div>

        {/* Date, Medium & Dimensions */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1">
            <div className="flex justify-between items-baseline">
              <label className="text-xs font-mono-quiet text-black/60">
                Date / Year
              </label>
              <label className="text-[10px] font-mono-quiet text-black/50 flex items-center gap-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={datePlaceholder}
                  onChange={(e) => setDatePlaceholder(e.target.checked)}
                  className="rounded-none"
                />
                Placeholder
              </label>
            </div>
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
              Medium / Materials
            </label>
            <input
              type="text"
              value={medium}
              onChange={(e) => setMedium(e.target.value)}
              placeholder="e.g. Ink on loose paper"
              className="w-full border border-black/20 focus:border-black px-3 py-2 text-sm text-black focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-mono-quiet text-black/60">
              Dimensions (optional)
            </label>
            <input
              type="text"
              value={dimensions}
              onChange={(e) => setDimensions(e.target.value)}
              placeholder="e.g. 21 × 29.7 cm"
              className="w-full border border-black/20 focus:border-black px-3 py-2 text-sm text-black focus:outline-none font-mono-quiet"
            />
          </div>
        </div>

        {/* Short Description */}
        <div className="space-y-1">
          <label className="block text-xs font-mono-quiet text-black/60">
            Short Description / Overview *
          </label>
          <textarea
            rows={2}
            value={shortDescription}
            onChange={(e) => setShortDescription(e.target.value)}
            placeholder="Brief summary of the work or inquiry for index and cards…"
            className="w-full border border-black/20 focus:border-black px-3 py-2 text-sm text-black focus:outline-none font-sans"
          />
        </div>
      </div>

    </>
  );
}
