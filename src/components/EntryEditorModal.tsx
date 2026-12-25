import React, { useState } from 'react';
import { Entry, Tag } from '../types';
import { IdentitySection } from './editor/entry/IdentitySection';
import { CreditsSection } from './editor/entry/CreditsSection';
import { PresentationHistorySection } from './editor/entry/PresentationHistorySection';
import { ContentBlocksSection } from './editor/entry/ContentBlocksSection';
import { ConnectionsSection } from './editor/entry/ConnectionsSection';
import { PublicationSection } from './editor/entry/PublicationSection';
import { StatusControl } from './editor/entry/StatusControl';
import { EditorSection, SectionJumpLinks } from './editor/entry/EditorSection';
import { useEntryEditor } from './editor/entry/useEntryEditor';
import { EntryPreview } from './editor/entry/EntryPreview';
import type { GlossaryRecord } from '../types';
import { NoteAnnotationsEditor } from './editor/NoteAnnotationsEditor';
import { supportsAnnotations } from '../services/annotations';
import { onPaperText } from '../services/onPaperTitle';

export interface EntryEditorModalProps {
  isOpen: boolean;
  entryToEdit: Entry | null;
  allEntries: Entry[];
  tags?: Tag[];
  onClose: () => void;
  onOpenEntry: (entry: Entry) => void;
  onSave: (entry: Entry) => Promise<void> | void;
  onDelete?: (id: string) => Promise<void> | void;
  /** When set, the footer offers Save & publish, which calls this after a successful save. */
  onPublishRequest?: () => void;
  /** Inline-link glossary, so Preview links phrases as the public page does. */
  glossary?: GlossaryRecord[];
}

export const EntryEditorModal: React.FC<EntryEditorModalProps> = (props) => {
  const m = useEntryEditor(props);
  const [previewEntry, setPreviewEntry] = useState<Entry | null>(null);
  const [annotationFooter, setAnnotationFooter] = useState<HTMLDivElement | null>(null);
  const { credits, presentationHistory, selectedTagIds, relatedEntryIds, notesForArtist, submitForm, onPublishRequest, isNew, targetId, title, slug, type, status, medium, shortDescription, blocks, annotations, setAnnotations, editorTab, setEditorTab, setAnnotationPending, isSaving, saveSuccessMsg, validationError, setValidationError, exportUnsavedEntry, handleFormSubmit, requestClose, dialogRef, isOpen, allEntries } = m;
  if (!isOpen) return null;
  const scheduled = status === 'published' && m.scheduleEnabled;
  const canAnnotate = supportsAnnotations(type);
  const savedNotice = scheduled
    ? 'Saved locally. Select Published and publish to GitHub when ready to release.'
    : 'Saved to your browser draft. Publish to GitHub to update the live site.';

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 flex items-center justify-center p-3 sm:p-6 animate-fadeIn">
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="entry-editor-title" className="bg-white border border-black/30 w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl">
        {/* Modal Header */}
        <div className="p-5 sm:p-6 border-b border-black/10 flex justify-between items-baseline shrink-0">
          <div>
            <div className="text-[11px] font-mono-quiet uppercase tracking-wider text-black/40">
              {isNew ? `Create New Archive Entry · ID: ${slug || "set a slug below"}` : `Editing Archive Entry · ID: ${slug}`}
            </div>
            <h2 id="entry-editor-title" className="font-editorial text-2xl sm:text-3xl text-black">
              {onPaperText(title || 'Untitled Entry')}
            </h2>
          </div>
          <button
            onClick={requestClose}
            disabled={isSaving}
            className="shrink-0 whitespace-nowrap text-sm font-mono-quiet text-black/50 hover:text-black hover:underline disabled:opacity-50"
          >
            [Close ×]
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <form id="entry-editor-form" noValidate onSubmit={handleFormSubmit} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-8">
          {validationError && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-900 text-xs font-mono-quiet flex items-start justify-between">
              <div>
                <span className="font-bold">Error:</span> {validationError}
              </div>
              <button
                type="button"
                onClick={() => setValidationError('')}
                className="text-red-700 hover:underline ml-4 text-[11px]"
              >
                [Dismiss]
              </button>
            </div>
          )}

          {saveSuccessMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-mono-quiet flex items-center justify-between animate-fadeIn">
              <div className="flex items-center gap-2">
                <span className="inline-block w-2 h-2 rounded-full bg-emerald-600"></span>
                <span className="font-medium">Saved ✓</span>
                <span className="text-emerald-800">{savedNotice}</span>
              </div>
            </div>
          )}

          {canAnnotate && <div role="tablist" aria-label="Entry editor tabs" className="note-editor-tabs">
            <button type="button" id="note-content-tab" role="tab" disabled={m.annotationPending} aria-selected={editorTab === 'content'} aria-controls="note-content-panel" onClick={() => setEditorTab('content')}>Content</button>
            <button type="button" id="note-annotations-tab" role="tab" aria-selected={editorTab === 'annotations'} aria-controls="note-annotations-panel" onClick={() => setEditorTab('annotations')}>Annotations ({annotations.length})</button>
          </div>}
          <div id="note-content-panel" role={canAnnotate ? 'tabpanel' : undefined} aria-labelledby={canAnnotate ? 'note-content-tab' : undefined} hidden={canAnnotate && editorTab !== 'content'} className="space-y-8">
          <SectionJumpLinks />
          <EditorSection id="entry-section-details" title="Details" summary={type}>
            <IdentitySection m={m} />
          </EditorSection>
          <EditorSection id="entry-section-content" title="Content" summary={`${blocks.length} block${blocks.length === 1 ? '' : 's'}`}>
            <ContentBlocksSection m={m} />
          </EditorSection>
          <EditorSection id="entry-section-credits" title="Credits & history" defaultOpen={false} summary={`${credits.length} credit${credits.length === 1 ? '' : 's'} · ${presentationHistory.length} record${presentationHistory.length === 1 ? '' : 's'}`}>
            <CreditsSection m={m} />
            <PresentationHistorySection m={m} />
          </EditorSection>
          <EditorSection id="entry-section-connections" title="Subjects & connections" summary={`${selectedTagIds.length} subject${selectedTagIds.length === 1 ? '' : 's'} · ${relatedEntryIds.length} connection${relatedEntryIds.length === 1 ? '' : 's'}`}>
            <ConnectionsSection m={m} />
          </EditorSection>
          <EditorSection id="entry-section-notes" title="Review notes" defaultOpen={!!notesForArtist} summary={notesForArtist ? 'has notes' : 'private, optional'}>
            <PublicationSection m={m} />
          </EditorSection>

          </div>
          {canAnnotate && <div id="note-annotations-panel" role="tabpanel" aria-labelledby="note-annotations-tab" hidden={editorTab !== 'annotations'}>
            <NoteAnnotationsEditor key={targetId} title={title} entryId={targetId} blocks={shortDescription.trim() ? [{ id: 'entry-short-description', type: 'text', content: shortDescription }, ...blocks] : blocks} entries={allEntries} annotations={annotations} onChange={setAnnotations} onPendingChange={setAnnotationPending} footerTarget={annotationFooter} active={editorTab === 'annotations'} inline={type !== 'note'} />
          </div>}
        </form>
          {/* Keep save feedback visible while editing a long post. */}
          <div className="shrink-0 p-5 sm:p-6 border-t border-black/10 space-y-3">
            <div ref={setAnnotationFooter} hidden={!canAnnotate || editorTab !== 'annotations'} className="entry-annotation-footer" />
            {validationError && <div className="space-y-2">
              <p role="alert" className="text-xs text-red-700">{validationError}</p>
              <button type="button" onClick={exportUnsavedEntry} className="text-xs underline decoration-dotted">Export backup including unsaved entry</button>
            </div>}
            {saveSuccessMsg && <p role="status" className="text-xs text-emerald-700">{savedNotice}</p>}
          <div className="flex flex-wrap justify-between items-start gap-x-6 gap-y-3">
            <StatusControl m={m} />
            <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2 ml-auto [&>button]:whitespace-nowrap">
              <button type="button" onClick={() => setPreviewEntry(m.buildCurrentEntry())} disabled={isSaving}
                title="See the whole entry as visitors will (unsaved changes included)" className="text-xs font-mono-quiet text-black/70 hover:text-black underline decoration-dotted underline-offset-4">Preview entry</button>
              <button type="button" onClick={requestClose} disabled={isSaving}
                className="text-xs font-mono-quiet text-black/50 hover:text-black hover:underline disabled:opacity-50">Cancel</button>
              {saveSuccessMsg && <span className="text-xs font-mono-quiet text-emerald-700 font-medium">✓ Saved</span>}
              <button
                type="submit"
                form="entry-editor-form"
                title="Save to your browser draft (Ctrl/Cmd+S)"
                disabled={isSaving || m.annotationPending || !!saveSuccessMsg}
                className={`px-4 sm:px-5 py-2 text-xs font-mono-quiet font-medium transition-colors ${
                  saveSuccessMsg ? 'bg-emerald-700 text-white cursor-default' : isSaving ? 'bg-black/60 text-white cursor-wait' : onPublishRequest ? 'border border-black text-black hover:bg-black/5' : 'bg-black text-white hover:bg-black/85'
                }`}
              >
                {isSaving ? 'Saving…' : saveSuccessMsg ? 'Saved ✓' : isNew ? 'Create & Save' : 'Save'}
              </button>
              {onPublishRequest && !scheduled && !saveSuccessMsg && <button type="button" disabled={isSaving || m.annotationPending} onClick={() => submitForm(true)}
                title="Save, then publish all pending changes to GitHub"
                className="px-4 sm:px-5 py-2 text-xs font-mono-quiet font-medium bg-black text-white hover:bg-black/85 disabled:opacity-50">
                Save & publish
              </button>}
            </div>
          </div>
          </div>
      </div>
      {previewEntry && <EntryPreview entry={previewEntry} allEntries={props.allEntries} tags={props.tags || []} glossary={props.glossary} onClose={() => setPreviewEntry(null)} />}
    </div>
  );
};

