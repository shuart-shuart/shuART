import { documentDownloadUrl } from '../../DocumentDownload';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Entry, EntryType, EntryStatus, ContentBlock, EntryImage, ImageGalleryBlock, DocumentReaderBlock, Tag, EntryCredit, PresentationRecord, NoteAnnotation } from '../../../types';
import { findBacklinks, slugify } from '../../../services/wiki';
import { blocksToSource, sourceToBlocks, blockMarkerLabel } from '../../../services/blockSource';
import { getEntryBlocks, withoutLegacyBodyFields, createBlock, insertBlockAtCursor, mergeAdjacentTextBlocks } from '../../../services/blockUtils';
import { uploadEntryImageToStorage, uploadEntryFileToStorage } from '../../../services/mediaUploads';
import { heldForRelease } from '../../../services/publicationSelection';
import { toDateTimeLocal, fromDateTimeLocal } from '../../../services/visibility';
import { getLocalTags, saveTag, exportArchiveAsJSON } from '../../../services/storage';
import { resolveConnectionThumbnail } from '../../../services/connectionThumbnail';
import { annotationValidationError } from '../../../services/annotations';

import { useUnsavedChangesGuard, useDialogKeyboard } from '../useEditorDialog';
import type { EntryEditorModalProps } from '../../EntryEditorModal';

/** State and handlers for EntryEditorModal; its sections read what they need from the returned model. */
export function useEntryEditor(props: EntryEditorModalProps) {
  const { isOpen, entryToEdit, allEntries, tags: propTags, onClose, onOpenEntry, onSave, onDelete, onPublishRequest } = props;
  const publishAfterSave = useRef(false);
  const isNew = !entryToEdit;

  // Stable ID: strictly uses entryToEdit.id for existing entries, or generated ID for new entries
  const [newEntryId] = useState(
    () => 'entry-' + Date.now().toString(36) + '-' + Math.random().toString(36).substring(2, 6)
  );
  const targetId = entryToEdit ? entryToEdit.id : newEntryId;

  const [title, setTitle] = useState(entryToEdit?.title || '');
  const [titleZh, setTitleZh] = useState(entryToEdit?.titleZh || '');
  const [titleZhLang,setTitleZhLang]=useState<Entry['titleZhLang']>(entryToEdit?.titleZhLang);
  // Slug is stable; editing title does NOT change slug for existing entries
  const [slug, setSlug] = useState(entryToEdit?.slug || '');
  const [hasManuallyEditedSlug, setHasManuallyEditedSlug] = useState(Boolean(entryToEdit?.slug));

  const [type, setType] = useState<EntryType>(() => {
    if (!entryToEdit) return 'work';
    const t = entryToEdit.type as any;
    if (t === 'term' || t === 'subject') return 'note';
    if (['work', 'project', 'publication', 'note'].includes(t)) return t;
    return 'note';
  });
  // New entries start as drafts so nothing goes public until it is deliberately published.
  const [status, setStatus] = useState<EntryStatus>(entryToEdit?.status || 'draft');
  const [scheduleEnabled, setScheduleEnabled] = useState(Boolean(entryToEdit && heldForRelease(entryToEdit)));
  const [publishAtInput, setPublishAtInput] = useState(() => toDateTimeLocal(entryToEdit?.publishAt));
  const [date, setDate] = useState(entryToEdit?.date || '');
  const [datePlaceholder, setDatePlaceholder] = useState(entryToEdit?.datePlaceholder || false);
  const [medium, setMedium] = useState(entryToEdit?.medium || '');
  const [dimensions, setDimensions] = useState(entryToEdit?.dimensions || '');
  const [shortDescription, setShortDescription] = useState(entryToEdit?.shortDescription || '');

  // Repeatable credits: role, name, optional link
  const [credits, setCredits] = useState<EntryCredit[]>(() =>
    entryToEdit?.credits ? [...entryToEdit.credits] : []
  );

  // Provenance / Presentation history records
  const [presentationHistory, setPresentationHistory] = useState<PresentationRecord[]>(() =>
    entryToEdit?.presentationHistory ? [...entryToEdit.presentationHistory] : []
  );

  // Modal deletion confirmation state
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [isDeletingModal, setIsDeletingModal] = useState(false);
  const [modalDeleteError, setModalDeleteError] = useState<string | null>(null);

  // Ordered content blocks sequence
  const [blocks, setBlocks] = useState<ContentBlock[]>(() => {
    if (entryToEdit) {
      return getEntryBlocks(entryToEdit);
    }
    return [
      {
        id: `text-${Date.now()}-1`,
        type: 'text',
        content: '',
      },
    ];
  });

  const [connectionThumbnail, setConnectionThumbnail] = useState(entryToEdit?.connectionThumbnail);

  const [annotations, setAnnotations] = useState<NoteAnnotation[]>(entryToEdit?.annotations || []);
  const [editorTab, setEditorTab] = useState<'content' | 'annotations'>('content');
  const [annotationPending, setAnnotationPending] = useState(false);

  // Canonical tags
  const [canonicalTags, setCanonicalTags] = useState<Tag[]>(() => propTags && propTags.length > 0 ? propTags : getLocalTags());
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>(() => {
    if (entryToEdit?.tagIds && entryToEdit.tagIds.length > 0) {
      return entryToEdit.tagIds;
    }
    if (entryToEdit?.subjects) {
      return entryToEdit.subjects.map((s) => 'tag-' + s.toLowerCase().trim().replace(/[^\w\s-]/g, '').replace(/[\s_-]+/g, '-'));
    }
    return [];
  });
  const [tagSearchQuery, setTagSearchQuery] = useState('');
  const [newTagInput, setNewTagInput] = useState('');

  // Associated Projects
  const [associatedProjectIds, setAssociatedProjectIds] = useState<string[]>(() => {
    const list = entryToEdit?.associatedProjectIds ? [...entryToEdit.associatedProjectIds] : [];
    if (entryToEdit?.collections?.includes('ss') && !list.includes('ss-between-books-and-libraries') && entryToEdit.id !== 'ss-between-books-and-libraries') {
      list.push('ss-between-books-and-libraries');
    }
    return list;
  });

  // Explicit relationships pointing to entry IDs
  const [relatedEntryIds, setRelatedEntryIds] = useState<string[]>(entryToEdit?.relatedEntryIds || []);
  const [isDevelopingWork, setIsDevelopingWork] = useState(entryToEdit?.isDevelopingWork || false);
  const [unlisted, setUnlisted] = useState(entryToEdit?.unlisted || false);
  const [notesForArtist, setNotesForArtist] = useState(entryToEdit?.notesForArtist || '');

  // UI state
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const [validationError, setValidationError] = useState('');
  const [filterPickerQuery, setFilterPickerQuery] = useState('');

  // Refresh canonical tags on open
  useEffect(() => {
    if (isOpen) {
      setCanonicalTags(propTags && propTags.length > 0 ? propTags : getLocalTags());
    }
  }, [isOpen, propTags]);

  // Keep all form state synchronized when entryToEdit or isOpen changes
  useEffect(() => {
    if (entryToEdit) {
      setTitle(entryToEdit.title || '');
      setTitleZh(entryToEdit.titleZh || '');
      setTitleZhLang(entryToEdit.titleZhLang);
      setSlug(entryToEdit.slug || '');
      setHasManuallyEditedSlug(Boolean(entryToEdit.slug));

      const rawType = entryToEdit.type as any;
      if (rawType === 'term' || rawType === 'subject') {
        setType('note');
      } else if (['work', 'project', 'publication', 'note'].includes(rawType)) {
        setType(rawType);
      } else {
        setType('note');
      }

      setStatus(entryToEdit.status || 'draft');
      setScheduleEnabled(heldForRelease(entryToEdit));
      setPublishAtInput(toDateTimeLocal(entryToEdit.publishAt));
      setDate(entryToEdit.date || '');
      setDatePlaceholder(entryToEdit.datePlaceholder || false);
      setMedium(entryToEdit.medium || '');
      setDimensions(entryToEdit.dimensions || '');
      setShortDescription(entryToEdit.shortDescription || '');
      setCredits(entryToEdit.credits ? [...entryToEdit.credits] : []);
      setPresentationHistory(entryToEdit.presentationHistory ? [...entryToEdit.presentationHistory] : []);
      setIsConfirmingDelete(false);
      setModalDeleteError(null);
      setBlocks(getEntryBlocks(entryToEdit));
      setConnectionThumbnail(entryToEdit.connectionThumbnail);
      setAnnotations(entryToEdit.annotations || []);
      setEditorTab('content');
      setAnnotationPending(false);

      // Resolve tagIds
      if (entryToEdit.tagIds && entryToEdit.tagIds.length > 0) {
        setSelectedTagIds(entryToEdit.tagIds);
      } else if (entryToEdit.subjects && entryToEdit.subjects.length > 0) {
        setSelectedTagIds(entryToEdit.subjects.map((s) => 'tag-' + s.toLowerCase().trim().replace(/[^\w\s-]/g, '').replace(/[\s_-]+/g, '-')));
      } else {
        setSelectedTagIds([]);
      }

      // Resolve associatedProjectIds
      const projIds = entryToEdit.associatedProjectIds ? [...entryToEdit.associatedProjectIds] : [];
      if (entryToEdit.collections?.includes('ss') && !projIds.includes('ss-between-books-and-libraries') && entryToEdit.id !== 'ss-between-books-and-libraries') {
        projIds.push('ss-between-books-and-libraries');
      }
      setAssociatedProjectIds(projIds);

      setRelatedEntryIds(entryToEdit.relatedEntryIds || []);
      setIsDevelopingWork(entryToEdit.isDevelopingWork || false);
      setUnlisted(entryToEdit.unlisted || false);
      setNotesForArtist(entryToEdit.notesForArtist || '');
      setValidationError('');
      setSaveSuccessMsg(null);
    } else {
      setAnnotations([]);
      setEditorTab('content');
      setAnnotationPending(false);
      setTitle('');
      setTitleZh('');
      setTitleZhLang(undefined);
      setSlug('');
      setHasManuallyEditedSlug(false);
      setType('work');
      setStatus('draft');
      setScheduleEnabled(false);
      setPublishAtInput('');
      setDate('');
      setDatePlaceholder(false);
      setMedium('');
      setDimensions('');
      setShortDescription('');
      setCredits([]);
      setPresentationHistory([]);
      setIsConfirmingDelete(false);
      setModalDeleteError(null);
      setBlocks([
        {
          id: `text-${Date.now()}-1`,
          type: 'text',
          content: '',
        },
      ]);
      setSelectedTagIds([]);
      setAssociatedProjectIds([]);
      setRelatedEntryIds([]);
      setIsDevelopingWork(false);
      setNotesForArtist('');
      setValidationError('');
      setSaveSuccessMsg(null);
    }
  }, [entryToEdit, isOpen]);

  // Additional Credits handlers
  const handleAddCredit = () => {
    const newCredit: EntryCredit = {
      id: `credit-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      role: 'custom',
      customRole: '',
      name: '',
      link: '',
    };
    setCredits((prev) => [...prev, newCredit]);
  };

  const handleUpdateCredit = (index: number, updated: Partial<EntryCredit>) => {
    setCredits((prev) => prev.map((c, i) => (i === index ? { ...c, ...updated } : c)));
  };

  const handleRemoveCredit = (index: number) => {
    setCredits((prev) => prev.filter((_, i) => i !== index));
  };

  const handleMoveCredit = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= credits.length) return;
    const copy = [...credits];
    const temp = copy[index];
    copy[index] = copy[targetIndex];
    copy[targetIndex] = temp;
    setCredits(copy);
  };

  // Presentation History handlers
  const handleAddPresentation = () => {
    const newRecord: PresentationRecord = {
      id: `pres-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      action: 'shown',
      attribution: 'curated',
      title: '',
      venue: '',
      location: '',
      date: '',
      curator: '',
      link: '',
      note: '',
    };
    setPresentationHistory((prev) => [...prev, newRecord]);
  };

  const handleUpdatePresentation = (index: number, updated: Partial<PresentationRecord>) => {
    setPresentationHistory((prev) => prev.map((p, i) => (i === index ? { ...p, ...updated } : p)));
  };

  const handleRemovePresentation = (index: number) => {
    setPresentationHistory((prev) => prev.filter((_, i) => i !== index));
  };

  const handleMovePresentation = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= presentationHistory.length) return;
    const copy = [...presentationHistory];
    const temp = copy[index];
    copy[index] = copy[targetIndex];
    copy[targetIndex] = temp;
    setPresentationHistory(copy);
  };

  const handleModalDelete = async () => {
    if (!entryToEdit || !onDelete) return;
    setIsDeletingModal(true);
    setModalDeleteError(null);
    try {
      await onDelete(entryToEdit.id);
      setIsConfirmingDelete(false);
      onClose();
    } catch (err: any) {
      console.error('Delete in modal failed:', err);
      setModalDeleteError(err?.message || 'Failed to delete entry from storage.');
    } finally {
      setIsDeletingModal(false);
    }
  };

  const incomingLinks = useMemo(() => {
    if (!entryToEdit) return [];
    const sourceIds = new Set(findBacklinks(entryToEdit, allEntries).map(link => link.id));
    return allEntries.filter(entry => sourceIds.has(entry.id));
  }, [entryToEdit, allEntries]);

  // Title change: only update slug automatically if this is a brand new entry and user hasn't typed a custom slug
  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (isNew && !hasManuallyEditedSlug) {
      setSlug(slugify(val));
    }
  };

  // Block management handlers
  // ---- Plain-text view of the content (media as marker lines) ----
  const [contentView, setContentView] = useState<'visual' | 'plain'>('visual');
  const [sourceBase, setSourceBase] = useState<ContentBlock[]>([]);
  const [sourceText, setSourceText] = useState('');
  const [sourceProblem, setSourceProblem] = useState<string | null>(null);
  const [sourceMissing, setSourceMissing] = useState<ContentBlock[]>([]);
  const openPlainText = () => { setSourceBase(blocks); setSourceText(blocksToSource(blocks)); setSourceProblem(null); setSourceMissing([]); setContentView('plain'); };
  const changeSource = (text: string) => {
    setSourceText(text);
    const parsed = sourceToBlocks(text, sourceBase);
    if (parsed.invalid.length) { setSourceProblem(`${parsed.invalid.length === 1 ? 'This marker line does' : 'These marker lines do'} not match any media: ${parsed.invalid.join(', ')}. Paste the original marker back, or delete the line.`); return; }
    setSourceProblem(null);
    setSourceMissing(parsed.missing);
    setBlocks(parsed.blocks); // edits apply live, so Save and the unsaved-changes check see them
  };
  /** Before leaving the plain-text view or saving from it: block on bad markers, confirm removed media. */
  const confirmPlainText = (): boolean => {
    if (contentView !== 'plain') return true;
    if (sourceProblem) { setValidationError(sourceProblem); return false; }
    if (!sourceMissing.length) return true;
    return window.confirm(`Remove ${sourceMissing.length === 1 ? 'this item' : `these ${sourceMissing.length} items`} from the entry?\n\n${sourceMissing.map(blockMarkerLabel).join('\n')}\n\nChoose Cancel to keep editing and paste ${sourceMissing.length === 1 ? 'its marker' : 'their markers'} back.`);
  };
  const backToVisual = () => { if (confirmPlainText()) setContentView('visual'); };

  // ---- Insert menu: new media goes where the cursor was in the body text ----
  const textCursor = useRef<{ blockId: string; caret: number } | null>(null);
  const [insertStatus, setInsertStatus] = useState<string | null>(null);
  /** Remember the caret of the last body-text field used; other fields clear it. */
  const rememberCursor = (event: React.SyntheticEvent) => {
    const field = event.target as HTMLElement;
    const blockId = field.closest('[data-block-id]')?.getAttribute('data-block-id');
    const block = blocks.find(item => item.id === blockId);
    textCursor.current = field instanceof HTMLTextAreaElement && block?.type === 'text' ? { blockId: block.id, caret: field.selectionEnd } : null;
  };
  const cursorDescription = () => {
    const cursor = textCursor.current;
    const index = cursor ? blocks.findIndex(block => block.id === cursor.blockId) : -1;
    return index >= 0 ? `at your cursor in block ${index + 1}` : 'at the end (click in the text first to choose a place)';
  };
  type Cursor = { blockId: string; caret: number } | null;
  /** Cursor for inserting from a particular text block: its remembered caret, else its end. */
  const cursorForBlock = (blockId: string): Cursor => {
    if (textCursor.current?.blockId === blockId) return textCursor.current;
    const block = blocks.find(item => item.id === blockId);
    return block?.type === 'text' ? { blockId, caret: block.content.length } : null;
  };
  const insertBlock = (block: ContentBlock, at?: Cursor) => {
    const cursor = at !== undefined ? at : textCursor.current; // read now: React may apply the update later
    textCursor.current = null;
    setBlocks(prev => insertBlockAtCursor(prev, block, cursor));
    setTimeout(() => {
      const element = document.querySelector<HTMLElement>(`[data-block-id="${block.id}"]`);
      element?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      element?.querySelector<HTMLElement>('input:not([type=file]), textarea')?.focus({ preventScroll: true });
    }, 60);
  };
  const handleAddBlock = (blockType: ContentBlock['type'], at?: Cursor) => insertBlock(createBlock(blockType), at);
  const insertImages = async (files: FileList | File[], at?: Cursor) => {
    const list = Array.from(files); if (!list.length) return;
    const cursor = at !== undefined ? at : textCursor.current;
    try {
      const images: EntryImage[] = [];
      for (const [index, file] of list.entries()) {
        setInsertStatus(`Adding image ${index + 1} of ${list.length} (${file.name})…`);
        images.push(await uploadEntryImageToStorage(file, targetId));
      }
      insertBlock({ ...(createBlock('image_gallery') as ImageGalleryBlock), images }, cursor);
      setInsertStatus(null);
    } catch (error: any) { setInsertStatus(`Could not add images: ${error?.message || String(error)}`); }
  };
  const insertPdf = async (file: File | undefined, at?: Cursor) => {
    if (!file) return;
    const cursor = at !== undefined ? at : textCursor.current;
    try {
      setInsertStatus(`Adding PDF “${file.name}”…`);
      const uploaded = await uploadEntryFileToStorage(file, targetId, 'documents');
      insertBlock({ ...(createBlock('document_reader') as DocumentReaderBlock), pdfUrl: uploaded.url, pdfStoragePath: uploaded.storagePath, pdfFileName: file.name, pdfFileSize: uploaded.fileSize,
        originalFileUrl: uploaded.url, originalFileName: file.name, allowDownload: true, title: file.name.replace(/\.[^/.]+$/, '') }, cursor);
      setInsertStatus(null);
    } catch (error: any) { setInsertStatus(`Could not add the PDF: ${error?.message || String(error)}`); }
  };

  const handleUpdateBlock = (updatedBlock: ContentBlock) => {
    setBlocks((prev) => prev.map((b) => (b.id === updatedBlock.id ? updatedBlock : b)));
  };

  const handleMoveBlock = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= blocks.length) return;
    const newBlocks = [...blocks];
    const temp = newBlocks[index];
    newBlocks[index] = newBlocks[targetIndex];
    newBlocks[targetIndex] = temp;
    setBlocks(newBlocks);
  };

  const handleRemoveBlock = (index: number) => {
    // Text on either side of removed media joins back into one text block.
    setBlocks((prev) => mergeAdjacentTextBlocks(prev.filter((_, i) => i !== index)));
  };

  // SS Collection toggle
  const toggleSSCollection = (checked: boolean) => {
    const ssId = 'ss-between-books-and-libraries';
    if (checked) {
      if (!associatedProjectIds.includes(ssId)) {
        setAssociatedProjectIds([...associatedProjectIds, ssId]);
      }
    } else {
      setAssociatedProjectIds(associatedProjectIds.filter((pid) => pid !== ssId));
    }
  };

  // Toggle canonical tag ID
  const toggleTagId = (tagId: string) => {
    setSelectedTagIds((prev) =>
      prev.includes(tagId) ? prev.filter((id) => id !== tagId) : [...prev, tagId]
    );
  };

  // Quick add new canonical tag
  const handleAddNewTag = async () => {
    const trimmed = newTagInput.trim();
    if (!trimmed) return;
    const cleanId = 'tag-' + slugify(trimmed);
    const existing = canonicalTags.find((t) => t.id === cleanId || t.label.toLowerCase() === trimmed.toLowerCase());
    if (existing) {
      if (!selectedTagIds.includes(existing.id)) {
        setSelectedTagIds((prev) => [...prev, existing.id]);
      }
      setNewTagInput('');
      return;
    }

    const newTagObj: Tag = {
      id: cleanId,
      label: trimmed.toLowerCase(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const updatedTags = await saveTag(newTagObj, canonicalTags);
    setCanonicalTags(updatedTags);
    setSelectedTagIds((prev) => [...prev, cleanId]);
    setNewTagInput('');
  };

  // Toggle associated project ID
  const toggleAssociatedProjectId = (projId: string) => {
    setAssociatedProjectIds((prev) =>
      prev.includes(projId) ? prev.filter((id) => id !== projId) : [...prev, projId]
    );
  };

  // Available project entries for association
  const availableProjects = useMemo(() => {
    return allEntries.filter((e) => e.type === 'project' && e.id !== targetId);
  }, [allEntries, targetId]);

  // Toggle related entry ID
  const toggleRelatedEntry = (relId: string) => {
    if (relatedEntryIds.includes(relId)) {
      setRelatedEntryIds(relatedEntryIds.filter((rid) => rid !== relId));
    } else {
      setRelatedEntryIds([...relatedEntryIds, relId]);
    }
  };

  // Filter available entries for related picker
  const availableEntriesForPicker = allEntries
    .filter((e) => e.id !== targetId)
    .filter((e) => {
      if (!filterPickerQuery.trim()) return true;
      const q = filterPickerQuery.toLowerCase();
      return e.title.toLowerCase().includes(q) || (e.titleZh && e.titleZh.toLowerCase().includes(q));
    });

  // Filter canonical tags for tag picker
  const filteredCanonicalTags = useMemo(() => {
    if (!tagSearchQuery.trim()) return canonicalTags;
    const q = tagSearchQuery.toLowerCase();
    return canonicalTags.filter((t) => t.label.toLowerCase().includes(q) || t.id.toLowerCase().includes(q));
  }, [canonicalTags, tagSearchQuery]);

  const buildCurrentEntry = (finalSlug = slug.trim() || slugify(title)): Entry => {
    // Derive readable subjects from selectedTagIds
    const tagLookup = new Map<string, string>();
    canonicalTags.forEach((t) => tagLookup.set(t.id, t.label));
    const subjects = selectedTagIds.map((tId) => tagLookup.get(tId) || tId.replace(/^tag-/, '').replace(/-/g, ' '));

    const baseEntry: Entry = {
      id: finalSlug,
      aliases: entryToEdit?.aliases,
      slug: finalSlug,
      title: title.trim(),
      titleZh: titleZh.trim() || undefined,
      titleZhLang,
      type,
      date: date.trim() || undefined,
      datePlaceholder,
      medium: medium.trim() || undefined,
      dimensions: dimensions.trim() || undefined,
      shortDescription: shortDescription.trim(),
      credits: credits.filter((c) => c.name.trim() || c.link?.trim()),
      presentationHistory: presentationHistory.filter(
        (p) => [p.title, p.venue, p.location, p.date, p.curator, p.link, p.note].some(value => value?.trim())
      ),
      blocks,
      ...(annotations.length || entryToEdit?.annotations ? { annotations } : {}),
      tagIds: selectedTagIds,
      subjects,
      associatedProjectIds,
      relatedEntryIds,
      ...(resolveConnectionThumbnail(blocks, connectionThumbnail).crop ? { connectionThumbnail } : {}),
      status,
      ...(status === 'published' && scheduleEnabled && fromDateTimeLocal(publishAtInput) ? { publishAt: fromDateTimeLocal(publishAtInput) } : {}),
      isDevelopingWork,
      ...(unlisted ? { unlisted: true } : {}),
      notesForArtist: notesForArtist.trim() || undefined,
      createdAt: entryToEdit?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // Text for search and backlinks is derived from blocks; no duplicate copies are stored.
    return withoutLegacyBodyFields(baseEntry);

  };

  const exportUnsavedEntry = () => {
    const current = buildCurrentEntry();
    const entries = allEntries.some(entry => entry.id === current.id)
      ? allEntries.map(entry => entry.id === current.id ? current : entry)
      : [current, ...allEntries];
    exportArchiveAsJSON(entries);
  };

  // Submit Handler
  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // A failed Save & publish must not carry over to a later Save.
    const shouldPublish = publishAfterSave.current && !(status === 'published' && scheduleEnabled);
    publishAfterSave.current = false;
    if (!confirmPlainText()) return;
    setValidationError('');
    setSaveSuccessMsg(null);

    if (status === 'published' && scheduleEnabled && !fromDateTimeLocal(publishAtInput)) {
      setValidationError('Choose a valid local reminder time or select Draft.');
      publishAfterSave.current = false;
      return;
    }
    // Validate here so a blocked submit always produces an editor error.
    // Native validation alone can silently prevent onSubmit from running.
    // form.elements also includes controls linked with form="…" (the schedule time in the footer).
    const invalidField = (Array.from((e.currentTarget as HTMLFormElement).elements) as (HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement)[])
      .find(field => 'validity' in field && ['INPUT', 'TEXTAREA', 'SELECT'].includes(field.tagName) && !field.validity.valid);
    if (invalidField) {
      const label = invalidField.closest('div')?.querySelector('label')?.textContent?.replace(/\s*\*\s*$/, '').trim()
        || invalidField.getAttribute('placeholder') || 'Required field';
      setValidationError(`${label}: ${invalidField.validationMessage}`);
      invalidField.closest('details')?.setAttribute('open', ''); // unfold a collapsed section first
      invalidField.focus();
      return;
    }

    if (annotationPending) {
      setValidationError('Add or cancel the open annotation before saving the entry.');
      setEditorTab('annotations');
      return;
    }
    const annotationError = annotationValidationError(annotations);
    if (annotationError) { setValidationError(annotationError); return; }

    if (!title.trim()) {
      setValidationError('Title is required.');
      return;
    }

    const missingDownload = blocks.find(block => block.type === 'document_reader'
      && block.displayMode === 'download_only' && !documentDownloadUrl(block));
    if (missingDownload && missingDownload.type === 'document_reader') {
      setValidationError(`Add a PDF or a download URL for “${missingDownload.title}”.`);
      return;
    }

    const finalSlug = slug.trim() || slugify(title);
    if (!finalSlug) {
      setValidationError('URL slug is required.');
      return;
    }

    // Check slug uniqueness strictly against OTHER entries
    const slugCollision = allEntries.find(
      (e) => e.slug.toLowerCase() === finalSlug.toLowerCase() && e.id !== targetId
    );
    if (slugCollision) {
      setValidationError(
        `The URL slug "${finalSlug}" is already taken by entry "${slugCollision.title}". Slugs must be unique.`
      );
      return;
    }

    setIsSaving(true);

    try {
      const synced = buildCurrentEntry(finalSlug);

      // Perform write to storage
      await onSave(synced);
      if (shouldPublish) onPublishRequest?.();

      // Show "Saved" confirmation only after a successful write
      setSaveSuccessMsg('Saved');
      setIsSaving(false);

      // Gracefully close after confirmation
      setTimeout(() => {
        onClose();
      }, 750);
    } catch (err: any) {
      // Retain unsaved edits and display clear errors when saving fails
      publishAfterSave.current = false;
      setIsSaving(false);
      setSaveSuccessMsg(null);
      setValidationError('Failed to save entry: ' + (err?.message || 'Storage error'));
    }
  };

  // ---- Unsaved-changes safety catch and modal keyboard behaviour ----
  const { confirmDiscard } = useUnsavedChangesGuard({
    snapshot: () => { const { updatedAt, createdAt, ...rest } = buildCurrentEntry(); return JSON.stringify(rest); },
    extraDirty: annotationPending, saved: !!saveSuccessMsg, name: title.trim() || 'this entry',
  });
  const requestClose = () => { if (isSaving) return; if (confirmDiscard()) onClose(); };
  const dialogRef = useDialogKeyboard(requestClose);
  const submitForm = (publish: boolean) => {
    publishAfterSave.current = publish && !!onPublishRequest;
    const form = document.getElementById('entry-editor-form') as HTMLFormElement | null;
    form?.requestSubmit();
  };
  useEffect(() => {
    // Ctrl/Cmd+S saves the entry (instead of the browser's "Save page").
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === 's') { event.preventDefault(); if (!isSaving && !saveSuccessMsg) submitForm(false); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  return { contentView, openPlainText, backToVisual, sourceText, changeSource, sourceProblem, sourceMissing, cursorForBlock, rememberCursor, cursorDescription, insertStatus, insertImages, insertPdf, submitForm, onPublishRequest, isNew, newEntryId, targetId, title, setTitle, titleZh, setTitleZh, titleZhLang, setTitleZhLang, slug, setSlug, hasManuallyEditedSlug, setHasManuallyEditedSlug, type, setType, status, setStatus, scheduleEnabled, setScheduleEnabled, publishAtInput, setPublishAtInput, date, setDate, datePlaceholder, setDatePlaceholder, medium, setMedium, dimensions, setDimensions, shortDescription, setShortDescription, credits, setCredits, presentationHistory, setPresentationHistory, isConfirmingDelete, setIsConfirmingDelete, isDeletingModal, setIsDeletingModal, modalDeleteError, setModalDeleteError, blocks, setBlocks, connectionThumbnail, setConnectionThumbnail, annotations, setAnnotations, editorTab, setEditorTab, annotationPending, setAnnotationPending, canonicalTags, setCanonicalTags, selectedTagIds, setSelectedTagIds, tagSearchQuery, setTagSearchQuery, newTagInput, setNewTagInput, associatedProjectIds, setAssociatedProjectIds, relatedEntryIds, setRelatedEntryIds, isDevelopingWork, setIsDevelopingWork, unlisted, setUnlisted, notesForArtist, setNotesForArtist, isSaving, setIsSaving, saveSuccessMsg, setSaveSuccessMsg, validationError, setValidationError, filterPickerQuery, setFilterPickerQuery, handleAddCredit, handleUpdateCredit, handleRemoveCredit, handleMoveCredit, handleAddPresentation, handleUpdatePresentation, handleRemovePresentation, handleMovePresentation, handleModalDelete, incomingLinks, handleTitleChange, handleAddBlock, handleUpdateBlock, handleMoveBlock, handleRemoveBlock, toggleSSCollection, toggleTagId, handleAddNewTag, toggleAssociatedProjectId, availableProjects, toggleRelatedEntry, availableEntriesForPicker, filteredCanonicalTags, buildCurrentEntry, exportUnsavedEntry, handleFormSubmit, confirmDiscard, requestClose, dialogRef, isOpen, entryToEdit, allEntries, propTags, onClose, onOpenEntry, onSave, onDelete };
}
export type EntryEditorModel = ReturnType<typeof useEntryEditor>;
