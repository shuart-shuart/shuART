import { documentDownloadUrl } from './DocumentDownload';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Entry,
  EntryType,
  EntryStatus,
  ContentBlock,
  Tag,
  EntryCredit,
  PresentationRecord,
  CreditRole,
  NoteAnnotation,
} from '../types';
import { findBacklinks, slugify } from '../services/wiki';
import { getEntryBlocks, withoutLegacyBodyFields } from '../services/blockUtils';
import { isScheduled, toDateTimeLocal, fromDateTimeLocal, localTimeZoneName } from '../services/visibility';
import { getLocalTags, saveTag, exportArchiveAsJSON } from '../services/storage';
import { BlockEditorItem } from './editor/BlockEditorItem';
import { ConnectionThumbnailEditor } from './editor/ConnectionThumbnailEditor';
import { resolveConnectionThumbnail } from '../services/connectionThumbnail';
import { FormattedField } from './editor/FormattedField';
import { NoteAnnotationsEditor } from './editor/NoteAnnotationsEditor';
import { annotationValidationError } from '../services/annotations';

interface EntryEditorModalProps {
  isOpen: boolean;
  entryToEdit: Entry | null;
  allEntries: Entry[];
  tags?: Tag[];
  onClose: () => void;
  onOpenEntry: (entry: Entry) => void;
  onSave: (entry: Entry) => Promise<void> | void;
  onDelete?: (id: string) => Promise<void> | void;
}

export const EntryEditorModal: React.FC<EntryEditorModalProps> = ({
  isOpen,
  entryToEdit,
  allEntries,
  tags: propTags,
  onClose,
  onOpenEntry,
  onSave,
  onDelete,
}) => {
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
  const [scheduleEnabled, setScheduleEnabled] = useState(Boolean(entryToEdit?.publishAt && isScheduled(entryToEdit)));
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
      setScheduleEnabled(Boolean(entryToEdit.publishAt && isScheduled(entryToEdit)));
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
      role: 'publisher',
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
  const handleAddBlock = (blockType: ContentBlock['type']) => {
    const newId = `block-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`;
    let newBlock: ContentBlock;

    switch (blockType) {
      case 'text':
        newBlock = {
          id: newId,
          type: 'text',
          content: '',
        };
        break;
      case 'html':
        newBlock = { id: newId, type: 'html', content: '' };
        break;
      case 'website':
        newBlock = { id: newId, type: 'website', url: '', title: '', caption: '', height: 640, clickToLoad: true };
        break;
      case 'image_gallery':
        newBlock = {
          id: newId,
          type: 'image_gallery',
          title: '',
          images: [],
          layout: 'stacked',
        };
        break;
      case 'document_reader':
        newBlock = {
          id: newId,
          type: 'document_reader',
          title: 'New Document Reader',
          sourceType: 'pdf',
          pageType: 'individual_pages',
          pages: [],
        };
        break;
      case 'video':
        newBlock = {
          id: newId,
          type: 'video',
          provider: 'youtube',
          originalUrl: '',
          embedUrl: '',
          title: '',
        };
        break;
    }

    setBlocks((prev) => [...prev, newBlock]);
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
    setBlocks((prev) => prev.filter((_, i) => i !== index));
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
    setValidationError('');
    setSaveSuccessMsg(null);

    // Validate here so a blocked submit always produces an editor error.
    // Native validation alone can silently prevent onSubmit from running.
    const invalidField = Array.from(e.currentTarget.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('input, textarea, select'))
      .find(field => !field.validity.valid);
    if (invalidField) {
      const label = invalidField.closest('div')?.querySelector('label')?.textContent?.replace(/\s*\*\s*$/, '').trim()
        || invalidField.getAttribute('placeholder') || 'Required field';
      setValidationError(`${label}: ${invalidField.validationMessage}`);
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

      // Show "Saved" confirmation only after a successful write
      setSaveSuccessMsg('Saved');
      setIsSaving(false);

      // Gracefully close after confirmation
      setTimeout(() => {
        onClose();
      }, 750);
    } catch (err: any) {
      // Retain unsaved edits and display clear errors when saving fails
      setIsSaving(false);
      setSaveSuccessMsg(null);
      setValidationError('Failed to save entry: ' + (err?.message || 'Storage error'));
    }
  };

  // ---- Unsaved-changes safety catch ----
  // Snapshot the form once its initial state has settled, then compare on close.
  const comparable = () => { const { updatedAt, createdAt, ...rest } = buildCurrentEntry(); return JSON.stringify(rest); };
  const initialSnapshot = useRef<string | undefined>(undefined);
  const [snapshotArmed, setSnapshotArmed] = useState(false);
  useEffect(() => { const timer = setTimeout(() => setSnapshotArmed(true), 0); return () => clearTimeout(timer); }, []);
  useEffect(() => { if (snapshotArmed && initialSnapshot.current === undefined) initialSnapshot.current = comparable(); });
  const isDirtyRef = useRef<() => boolean>(() => false);
  isDirtyRef.current = () => !saveSuccessMsg && initialSnapshot.current !== undefined && (initialSnapshot.current !== comparable() || annotationPending);
  const confirmDiscard = () => !isDirtyRef.current() || window.confirm(`Discard your unsaved changes to “${title.trim() || 'this entry'}”?\n\nChoose Cancel to keep editing, then save.`);
  const requestClose = () => { if (isSaving) return; if (confirmDiscard()) onClose(); };
  useEffect(() => {
    // Closing or reloading the tab also asks while there are unsaved changes.
    const beforeUnload = (event: BeforeUnloadEvent) => { if (isDirtyRef.current()) { event.preventDefault(); event.returnValue = ''; } };
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, []);

  // ---- Keyboard: Esc closes (with the safety catch); Tab stays inside the editor ----
  const dialogRef = useRef<HTMLDivElement>(null);
  const requestCloseRef = useRef(requestClose);
  requestCloseRef.current = requestClose;
  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    dialogRef.current?.querySelector<HTMLElement>('input, textarea, select, button')?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (event.key === 'Escape') { event.preventDefault(); requestCloseRef.current(); return; }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusable = [...dialogRef.current.querySelectorAll<HTMLElement>('a[href], button, input, textarea, select, [tabindex]:not([tabindex="-1"])')]
        .filter(el => !el.hasAttribute('disabled') && el.offsetParent !== null);
      if (!focusable.length) return;
      const first = focusable[0], last = focusable[focusable.length - 1];
      if (!dialogRef.current.contains(document.activeElement)) { event.preventDefault(); first.focus(); }
      else if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); previousFocus?.focus?.(); };
  }, []);

  if (!isOpen) return null;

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
              {title || 'Untitled Entry'}
            </h2>
          </div>
          <button
            onClick={requestClose}
            disabled={isSaving}
            className="text-sm font-mono-quiet text-black/50 hover:text-black hover:underline disabled:opacity-50"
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
                <span className="text-emerald-800">Saved to your browser draft. Publish to GitHub to update the live site.</span>
              </div>
            </div>
          )}

          {type === 'note' && <div role="tablist" aria-label="Note editor tabs" className="note-editor-tabs">
            <button type="button" id="note-content-tab" role="tab" aria-selected={editorTab === 'content'} aria-controls="note-content-panel" onClick={() => setEditorTab('content')}>Content</button>
            <button type="button" id="note-annotations-tab" role="tab" aria-selected={editorTab === 'annotations'} aria-controls="note-annotations-panel" onClick={() => setEditorTab('annotations')}>Annotations ({annotations.length})</button>
          </div>}
          <div id="note-content-panel" role={type === 'note' ? 'tabpanel' : undefined} aria-labelledby={type === 'note' ? 'note-content-tab' : undefined} hidden={type === 'note' && editorTab !== 'content'} className="space-y-8">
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

          <section className="space-y-4 pt-4 border-t border-black/10" aria-label="Additional Credits">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-mono-quiet text-xs uppercase tracking-wider">Additional Credits</h3>
              <button type="button" onClick={handleAddCredit} className="border border-black/30 px-3 py-1 text-xs">+ Add Credit</button>
            </div>
            <p className="text-xs text-black/60">Publishers, collaborators, editors, designers, translators, printers, commissioners, and other contributors.</p>
            {credits.length === 0 && <p className="text-xs text-black/40">No credits added yet.</p>}
            {credits.map((credit, index) => (
              <fieldset key={credit.id} className="border border-black/15 p-4 space-y-3">
                <legend className="text-xs font-mono-quiet">Credit {index + 1}</legend>
                <label className="block text-xs">Role
                  <select aria-label={`Credit ${index + 1} role`} value={credit.role} onChange={e => handleUpdateCredit(index, { role: e.target.value as CreditRole })} className="block w-full border border-black/20 p-2 mt-1 bg-white">
                    {Array.from(new Set(['publisher', 'collaborator', 'editor', 'designer', 'translator', 'printer', 'commissioner', 'custom', credit.role])).map(role => <option key={role} value={role}>{role === 'custom' ? 'Other / Custom' : role.charAt(0).toUpperCase() + role.slice(1)}</option>)}
                  </select>
                </label>
                {credit.role === 'custom' && <FormattedField label="Custom Role" value={credit.customRole || ''} onChange={value => handleUpdateCredit(index, { customRole: value })} allEntries={allEntries} />}
                <FormattedField label="Name / Organisation" value={credit.name} onChange={value => handleUpdateCredit(index, { name: value })} allEntries={allEntries} />
                <label className="block text-xs">Link (optional)
                  <input aria-label={`Credit ${index + 1} link`} value={credit.link || ''} onChange={e => handleUpdateCredit(index, { link: e.target.value })} placeholder="https://…" className="block w-full border border-black/20 p-2 mt-1" />
                </label>
                <div className="flex gap-4 text-xs">
                  <button type="button" aria-label={`Move credit ${index + 1} up`} disabled={index === 0} onClick={() => handleMoveCredit(index, 'up')} className="disabled:opacity-30">↑ Up</button>
                  <button type="button" aria-label={`Move credit ${index + 1} down`} disabled={index === credits.length - 1} onClick={() => handleMoveCredit(index, 'down')} className="disabled:opacity-30">↓ Down</button>
                  <button type="button" onClick={() => handleRemoveCredit(index)} className="text-red-700">Remove Credit {index + 1}</button>
                </div>
              </fieldset>
            ))}
          </section>

          <section className="space-y-4 pt-4 border-t border-black/10" aria-label="Provenance / Presentation History">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-mono-quiet text-xs uppercase tracking-wider">Provenance / Presentation History</h3>
              <button type="button" onClick={handleAddPresentation} className="border border-black/30 px-3 py-1 text-xs">+ Add Record</button>
            </div>
            <p className="text-xs text-black/60">Records become sentences using the work title, action, event, venue, year, and attribution. Link the event using the URL below; names can also contain inline hyperlinks.</p>
            {presentationHistory.length === 0 && <p className="text-xs text-black/40">No history records added yet.</p>}
            {presentationHistory.map((record, index) => (
              <fieldset key={record.id} className="border border-black/15 p-4 space-y-3">
                <legend className="text-xs font-mono-quiet">History Record {index + 1}</legend>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block text-xs">The work was
                    <select aria-label={`History record ${index + 1} action`} value={record.action || 'presented'} onChange={e => handleUpdatePresentation(index, { action: e.target.value as PresentationRecord['action'] })} className="block w-full border border-black/20 p-2 mt-1 bg-white">
                      {['launched', 'commissioned', 'shown', 'screened', 'developed', 'presented'].map(action => <option key={action} value={action}>{action}</option>)}
                    </select>
                  </label>
                  <label className="block text-xs">Attribution
                    <select aria-label={`History record ${index + 1} attribution`} value={record.attribution || 'curated'} onChange={e => handleUpdatePresentation(index, { attribution: e.target.value as PresentationRecord['attribution'] })} className="block w-full border border-black/20 p-2 mt-1 bg-white">
                      {['curated', 'programmed', 'organised'].map(role => <option key={role} value={role}>{role} by</option>)}
                    </select>
                  </label>
                  {([['title', 'Exhibition / Programme / Event'], ['venue', 'Venue / Institution'], ['location', 'Location'], ['date', 'Date / Year'], ['curator', 'Curator / Programmer / Organiser']] as const).map(([key, label]) => (
                    <FormattedField key={key} label={label} value={record[key] || ''} onChange={value => handleUpdatePresentation(index, { [key]: value })} allEntries={allEntries} />
                  ))}
                  <label className="block text-xs">Link (optional)
                    <input aria-label={`History record ${index + 1} link`} value={record.link || ''} onChange={e => handleUpdatePresentation(index, { link: e.target.value })} placeholder="https://…" className="block w-full border border-black/20 p-2 mt-1" />
                  </label>
                </div>
                <FormattedField label="Note (public)" value={record.note || ''} onChange={value => handleUpdatePresentation(index, { note: value })} multiline allEntries={allEntries} />
                <div className="flex gap-4 text-xs">
                  <button type="button" aria-label={`Move history record ${index + 1} up`} disabled={index === 0} onClick={() => handleMovePresentation(index, 'up')} className="disabled:opacity-30">↑ Up</button>
                  <button type="button" aria-label={`Move history record ${index + 1} down`} disabled={index === presentationHistory.length - 1} onClick={() => handleMovePresentation(index, 'down')} className="disabled:opacity-30">↓ Down</button>
                  <button type="button" onClick={() => handleRemovePresentation(index)} className="text-red-700">Remove Record {index + 1}</button>
                </div>
              </fieldset>
            ))}
          </section>

          {/* Section 2: Ordered Content Blocks (Text, Galleries, Document Readers, Videos) */}
          <div className="space-y-5 pt-4 border-t border-black/10">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-black/10 pb-2">
              <div>
                <h3 className="font-mono-quiet text-xs uppercase tracking-wider text-black">
                  2. Ordered Content Blocks ({blocks.length})
                </h3>
                <p className="text-[11px] text-black/60 font-sans">
                  Each entry is composed of an ordered sequence of blocks: prose text, documentation galleries, interactive document readers (PDF & page spreads), and video embeds.
                </p>
              </div>

              {/* Add block toolbar */}
              <div className="flex flex-wrap items-center gap-1.5 font-mono-quiet text-xs shrink-0">
                <button type="button" onClick={() => handleAddBlock('html')} className="px-2.5 py-1 border border-black/30 text-[11px]">+ HTML</button>
                <button type="button" onClick={() => handleAddBlock('website')} className="px-2.5 py-1 border border-black/30 text-[11px]">+ Website</button>
                <button
                  type="button"
                  onClick={() => handleAddBlock('text')}
                  className="px-2.5 py-1 bg-black text-white hover:bg-black/85 text-[11px] transition-colors"
                >
                  + Text
                </button>
                <button
                  type="button"
                  onClick={() => handleAddBlock('image_gallery')}
                  className="px-2.5 py-1 border border-black/30 hover:border-black text-[11px] transition-colors"
                >
                  + Gallery
                </button>
                <button
                  type="button"
                  onClick={() => handleAddBlock('document_reader')}
                  className="px-2.5 py-1 border border-black/30 hover:border-black text-[11px] transition-colors"
                >
                  + Document Reader
                </button>
                <button
                  type="button"
                  onClick={() => handleAddBlock('video')}
                  className="px-2.5 py-1 border border-black/30 hover:border-black text-[11px] transition-colors"
                >
                  + Video
                </button>
              </div>
            </div>

            {/* List of Ordered Block Editors */}
            <div className="space-y-6">
              {blocks.map((block, index) => (
                <BlockEditorItem
                  key={block.id}
                  block={block}
                  index={index}
                  totalBlocks={blocks.length}
                  entryId={targetId}
                  onUpdateBlock={handleUpdateBlock}
                  onMoveBlock={handleMoveBlock}
                  onRemoveBlock={handleRemoveBlock}
                />
              ))}

              {blocks.length === 0 && (
                <div className="p-8 text-center border border-dashed border-black/20 text-xs font-editorial italic text-black/40">
                  No content blocks yet. Use the buttons above to add text, an image gallery, a document reader, or a video embed.
                </div>
              )}
            </div>
          </div>

          {/* Section 3: Connections & Taxonomy */}
          <div className="space-y-5 pt-4 border-t border-black/10">
            <h3 className="font-mono-quiet text-xs uppercase tracking-wider text-black border-b border-black/10 pb-1">
              3. Canonical Tags & Connections
            </h3>

            {/* Canonical Tags Picker */}
            <div className="space-y-3">
              <div className="flex justify-between items-baseline">
                <label className="block text-xs font-mono-quiet text-black/70 font-medium">
                  Canonical Tags ({selectedTagIds.length} assigned)
                </label>
                <span className="text-[10px] font-mono-quiet text-black/40">
                  Stable ID system with optional linked concept notes
                </span>
              </div>

              {/* Selected Tag Chips */}
              {selectedTagIds.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 p-2.5 bg-black/[0.02] border border-black/10">
                  {selectedTagIds.map((tId) => {
                    const tagObj = canonicalTags.find((t) => t.id === tId);
                    const label = tagObj ? tagObj.label : tId.replace(/^tag-/, '');
                    return (
                      <span
                        key={tId}
                        className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-white border border-black/20 text-xs font-sans text-black"
                      >
                        <span className="font-medium italic">{label}</span>
                        <span className="text-[10px] font-mono-quiet text-black/40">({tId})</span>
                        <button
                          type="button"
                          onClick={() => toggleTagId(tId)}
                          className="text-black/40 hover:text-black font-bold ml-1 text-xs"
                          title="Remove tag"
                        >
                          ×
                        </button>
                      </span>
                    );
                  })}
                </div>
              )}

              {/* Tag search & list */}
              <div className="space-y-2">
                <input
                  type="text"
                  value={tagSearchQuery}
                  onChange={(e) => setTagSearchQuery(e.target.value)}
                  placeholder="Search existing canonical tags…"
                  className="w-full border border-black/20 focus:border-black px-3 py-1.5 text-xs text-black focus:outline-none font-sans"
                />

                <div className="border border-black/15 p-3 max-h-40 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 gap-2 bg-white">
                  {filteredCanonicalTags.map((tag) => {
                    const isChecked = selectedTagIds.includes(tag.id);
                    return (
                      <label
                        key={tag.id}
                        className="flex items-start gap-2 text-xs text-black/85 hover:bg-black/[0.02] p-1 cursor-pointer font-sans"
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleTagId(tag.id)}
                          className="rounded-none border-black/30 mt-0.5"
                        />
                        <div className="truncate">
                          <span className="font-medium italic">{tag.label}</span>
                          {tag.linkedNoteId && (
                            <span className="text-[10px] font-mono-quiet text-black/40 block truncate">
                              note: {tag.linkedNoteId}
                            </span>
                          )}
                        </div>
                      </label>
                    );
                  })}
                </div>

                {/* Inline Quick Add New Tag */}
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={newTagInput}
                    onChange={(e) => setNewTagInput(e.target.value)}
                    placeholder="Create new canonical tag label…"
                    className="flex-1 border border-black/20 focus:border-black px-2.5 py-1 text-xs text-black focus:outline-none font-sans"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddNewTag();
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleAddNewTag}
                    className="px-3 py-1 bg-black text-white hover:bg-black/80 text-xs font-mono-quiet shrink-0 transition-colors"
                  >
                    + Add Tag
                  </button>
                </div>
              </div>
            </div>

            {entryToEdit && (
              <section aria-label="Linked from" className="space-y-2 border-t border-black/10 pt-4">
                <h3 className="text-sm font-medium">Linked from ({incomingLinks.length})</h3>
                {incomingLinks.length ? (
                  <ul className="max-h-44 space-y-2 overflow-y-auto text-xs">
                    {incomingLinks.map(source => (
                      <li key={source.id} className="flex flex-wrap items-baseline gap-2">
                        <button
                          type="button"
                          disabled={isSaving || !!saveSuccessMsg}
                          className="text-left underline decoration-dotted underline-offset-4"
                          onClick={() => {
                            if (confirmDiscard()) {
                              onOpenEntry(source);
                            }
                          }}
                        >
                          {source.titleZh && <span lang="zh">{source.titleZh} </span>}{source.title}
                        </button>
                        {source.status !== 'published' && <span className="text-black/60">Draft</span>}
                      </li>
                    ))}
                  </ul>
                ) : <p className="text-xs text-black/60">No incoming links from other entries.</p>}
              </section>
            )}

            <ConnectionThumbnailEditor blocks={blocks} selection={connectionThumbnail} onChange={setConnectionThumbnail} />

            {/* Explicit Relationships Picker */}
            <div className="space-y-2 pt-2">
              <div className="flex justify-between items-baseline">
                <label className="block text-xs font-mono-quiet text-black/70 font-medium">
                  Related Entries Picker ({relatedEntryIds.length} selected)
                </label>
                <span className="text-[10px] font-mono-quiet text-black/40">
                  Points explicitly to Entry IDs for automatic backlinks
                </span>
              </div>

              <input
                type="text"
                value={filterPickerQuery}
                onChange={(e) => setFilterPickerQuery(e.target.value)}
                placeholder="Filter entries in picker…"
                className="w-full border border-black/15 px-2.5 py-1 text-xs text-black focus:border-black focus:outline-none font-mono-quiet"
              />

              <div className="border border-black/15 p-3 max-h-44 overflow-y-auto space-y-1 bg-white">
                {availableEntriesForPicker.map((e) => {
                  const isChecked = relatedEntryIds.includes(e.id);
                  return (
                    <label
                      key={e.id}
                      className="flex items-center gap-2.5 text-xs text-black/80 hover:bg-black/[0.02] p-1 cursor-pointer font-sans"
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleRelatedEntry(e.id)}
                        className="rounded-none border-black/30"
                      />
                      <span className="font-editorial text-sm text-black">{e.title}</span>
                      <span className="text-[10px] font-mono-quiet text-black/40 capitalize">
                        ({e.type} · ID: {e.id})
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Section 4: Publishing & Private Notes */}
          <div className="space-y-4 pt-4 border-t border-black/10">
            <h3 className="font-mono-quiet text-xs uppercase tracking-wider text-black border-b border-black/10 pb-1">
              4. Publication & Review
            </h3>

            <fieldset className="space-y-3">
              <legend className="text-xs font-mono-quiet text-black/60 mb-2">Publication status</legend>
              <div className="flex flex-wrap items-center border border-black/20 text-xs font-mono-quiet w-fit" role="radiogroup" aria-label="Publication status">
                {([
                  ['draft', 'Draft (only in this browser)'],
                  ['now', 'Published'],
                  ['schedule', 'Scheduled'],
                ] as const).map(([mode, label], i) => {
                  const active = mode === 'draft' ? status === 'draft' : status === 'published' && (mode === 'schedule') === scheduleEnabled;
                  return <button key={mode} type="button" role="radio" aria-checked={active}
                    onClick={() => {
                      if (mode === 'draft') { setStatus('draft'); return; }
                      setStatus('published'); setScheduleEnabled(mode === 'schedule');
                      if (mode === 'schedule' && !publishAtInput) {
                        const next = new Date(Date.now() + 24 * 60 * 60 * 1000); next.setMinutes(0, 0, 0);
                        setPublishAtInput(toDateTimeLocal(next.toISOString()));
                      }
                    }}
                    className={`px-3 py-1 transition-colors ${i ? 'border-l border-black/20' : ''} ${active ? 'bg-black text-white' : 'text-black/60 hover:text-black'}`}>
                    {label}
                  </button>;
                })}
              </div>
              {status === 'published' && scheduleEnabled && <div className="space-y-1">
                <label className="block text-xs font-mono-quiet text-black/60">
                  Goes live on ({localTimeZoneName()})
                  <input type="datetime-local" required value={publishAtInput} onChange={event => setPublishAtInput(event.target.value)}
                    className="block mt-1 border border-black/20 focus:border-black px-3 py-2 text-sm text-black focus:outline-none" />
                </label>
                <p className="text-xs text-black/60 max-w-prose">
                  {publishAtInput && fromDateTimeLocal(publishAtInput) && Date.parse(fromDateTimeLocal(publishAtInput)!) <= Date.now()
                    ? 'This time has passed, so the entry goes live as soon as you publish.'
                    : 'Publish to GitHub as usual. The entry stays hidden on the website until this time; the site rebuilds automatically within about 30 minutes after it. It is visible in the public GitHub repository from the moment you publish.'}
                </p>
              </div>}
              {status === 'published' && !scheduleEnabled && <p className="text-xs text-black/60">Goes live when you next press Publish to GitHub.</p>}
            </fieldset>

            <div className="space-y-1">
              <label className="block text-xs font-mono-quiet text-black/60">
                Review notes (browser draft and export backup only)
              </label>
              <input
                type="text"
                value={notesForArtist}
                onChange={(e) => setNotesForArtist(e.target.value)}
                placeholder="e.g. Check page dimension against original archive, verify translation"
                className="w-full border border-black/20 focus:border-black px-3 py-1.5 text-xs text-black focus:outline-none font-mono-quiet"
              />
            </div>
          </div>

          </div>
          {type === 'note' && <div id="note-annotations-panel" role="tabpanel" aria-labelledby="note-annotations-tab" hidden={editorTab !== 'annotations'}>
            <NoteAnnotationsEditor key={targetId} title={title} entryId={targetId} blocks={shortDescription.trim() ? [{ id: 'entry-short-description', type: 'text', content: shortDescription }, ...blocks] : blocks} entries={allEntries} annotations={annotations} onChange={setAnnotations} onPendingChange={setAnnotationPending} />
          </div>}
        </form>
          {/* Keep save feedback visible while editing a long post. */}
          <div className="shrink-0 p-5 sm:p-6 border-t border-black/10 space-y-3">
            {validationError && <div className="space-y-2">
              <p role="alert" className="text-xs text-red-700">{validationError}</p>
              <button type="button" onClick={exportUnsavedEntry} className="text-xs underline decoration-dotted">Export backup including unsaved entry</button>
            </div>}
            {saveSuccessMsg && <p role="status" className="text-xs text-emerald-700">Saved to your browser draft. Publish to GitHub to update the live site.</p>}
          <div className="flex justify-between items-center">
            <button
              type="button"
              onClick={requestClose}
              disabled={isSaving}
              className="text-xs font-mono-quiet text-black/50 hover:text-black hover:underline disabled:opacity-50"
            >
              Cancel
            </button>

            <div className="flex items-center gap-3">
              {saveSuccessMsg && (
                <span className="text-xs font-mono-quiet text-emerald-700 font-medium">
                  ✓ Saved
                </span>
              )}
              <button
                type="submit"
                form="entry-editor-form"
                disabled={isSaving || !!saveSuccessMsg}
                className={`px-6 py-2 text-xs font-mono-quiet font-medium transition-colors ${
                  saveSuccessMsg
                    ? 'bg-emerald-700 text-white cursor-default'
                    : isSaving
                    ? 'bg-black/60 text-white cursor-wait'
                    : 'bg-black text-white hover:bg-black/85'
                }`}
              >
                {isSaving ? 'Saving…' : saveSuccessMsg ? 'Saved ✓' : isNew ? 'Create & Save Entry' : 'Save Changes'}
              </button>
            </div>
          </div>
          </div>
      </div>
    </div>
  );
};

