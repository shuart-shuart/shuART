import { useState, useMemo } from 'react';
import { Entry, Tag } from '../../../types';
import { slugify } from '../../../services/wiki';

import type { EditorTagsSectionProps } from '../EditorTagsSection';

/** State and handlers for EditorTagsSection; its sections read what they need from the returned model. */
export function useTagsSection(props: EditorTagsSectionProps) {
  const { entries, tags, onSaveTag, onDeleteTag, onMergeTags, onBatchSaveEntries, onSelectEntry, onEditEntry } = props;
  const [searchTag, setSearchTag] = useState('');
  const [selectedTagId, setSelectedTagId] = useState<string | null>(null);

  // New Tag State
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [newTagLabel, setNewTagLabel] = useState('');
  const [newTagId, setNewTagId] = useState('');
  const [newTagDescription, setNewTagDescription] = useState('');
  const [newTagLinkedNoteId, setNewTagLinkedNoteId] = useState('');

  // Edit / Rename State
  const [editingTagId, setEditingTagId] = useState<string | null>(null);
  const [editTagLabel, setEditTagLabel] = useState('');
  const [editTagDescription, setEditTagDescription] = useState('');
  const [editTagLinkedNoteId, setEditTagLinkedNoteId] = useState('');

  // Merge State
  const [isMerging, setIsMerging] = useState(false);
  const [mergeSourceId, setMergeSourceId] = useState('');
  const [mergeTargetId, setMergeTargetId] = useState('');
  const [showMergeConfirmation, setShowMergeConfirmation] = useState(false);

  // Quick associate state
  const [entryToAssociateId, setEntryToAssociateId] = useState('');

  // Status message & loading
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  // Note entries available for linking
  const noteEntries = useMemo(() => {
    return entries.filter((e) => e.type === 'note');
  }, [entries]);

  // Tag stats: compute entries count (total, published, draft) for each tag
  const tagStats = useMemo(() => {
    const map = new Map<string, { total: number; published: number; draft: number }>();

    entries.forEach((entry) => {
      (entry.tagIds || []).forEach((tId) => {
        const current = map.get(tId) || { total: 0, published: 0, draft: 0 };
        current.total += 1;
        if (entry.status === 'published') current.published += 1;
        else current.draft += 1;
        map.set(tId, current);
      });
    });

    return map;
  }, [entries]);

  // Filtered tags based on search
  const filteredTags = useMemo(() => {
    if (!searchTag.trim()) return tags;
    const q = searchTag.toLowerCase();
    return tags.filter(
      (t) =>
        t.label.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q) ||
        (t.description && t.description.toLowerCase().includes(q))
    );
  }, [tags, searchTag]);

  // Active tag object
  const activeTag = useMemo(() => {
    if (selectedTagId) {
      return tags.find((t) => t.id === selectedTagId) || null;
    }
    return filteredTags.length > 0 ? filteredTags[0] : null;
  }, [tags, selectedTagId, filteredTags]);

  // Entries associated with active tag
  const activeTagEntries = useMemo(() => {
    if (!activeTag) return [];
    return entries.filter((e) => (e.tagIds || []).includes(activeTag.id));
  }, [entries, activeTag]);

  // Entries NOT associated with active tag
  const unassociatedEntries = useMemo(() => {
    if (!activeTag) return [];
    return entries.filter((e) => !(e.tagIds || []).includes(activeTag.id));
  }, [entries, activeTag]);

  // Entries affected by pending merge
  const mergeAffectedEntries = useMemo(() => {
    if (!mergeSourceId) return [];
    return entries.filter((e) => (e.tagIds || []).includes(mergeSourceId));
  }, [entries, mergeSourceId]);

  // Start creating new tag
  const handleStartCreate = () => {
    setIsCreatingNew(true);
    setNewTagLabel('');
    setNewTagId('');
    setNewTagDescription('');
    setNewTagLinkedNoteId('');
  };

  const handleNewTagLabelChange = (val: string) => {
    setNewTagLabel(val);
    setNewTagId('tag-' + slugify(val));
  };

  const handleSaveNewTag = async () => {
    const trimmedLabel = newTagLabel.trim().toLowerCase();
    if (!trimmedLabel) return;
    const trimmedId = newTagId.trim() || ('tag-' + slugify(trimmedLabel));

    if (tags.some((t) => t.id === trimmedId)) {
      setStatusMessage(`A subject with ID "${trimmedId}" already exists.`);
      return;
    }

    setIsProcessing(true);
    const newTag: Tag = {
      id: trimmedId,
      label: trimmedLabel,
      description: newTagDescription.trim() || undefined,
      linkedNoteId: newTagLinkedNoteId || undefined,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    try {
      await onSaveTag(newTag);
      setSelectedTagId(newTag.id);
      setIsCreatingNew(false);
      setStatusMessage(`Created subject "${newTag.label}".`);
      setTimeout(() => setStatusMessage(null), 4000);
    } catch (err: any) {
      setStatusMessage(`Error creating subject: ${err.message || String(err)}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // Start editing active tag
  const handleStartEdit = (tag: Tag) => {
    setEditingTagId(tag.id);
    setEditTagLabel(tag.label);
    setEditTagDescription(tag.description || '');
    setEditTagLinkedNoteId(tag.linkedNoteId || '');
  };

  const handleSaveEditTag = async () => {
    if (!editingTagId) return;
    const trimmedLabel = editTagLabel.trim().toLowerCase();
    if (!trimmedLabel) return;

    const existing = tags.find((t) => t.id === editingTagId);
    if (!existing) return;

    setIsProcessing(true);
    const updatedTag: Tag = {
      ...existing,
      label: trimmedLabel,
      description: editTagDescription.trim() || undefined,
      linkedNoteId: editTagLinkedNoteId || undefined,
      updatedAt: new Date().toISOString(),
    };

    try {
      await onSaveTag(updatedTag);
      setEditingTagId(null);
      setStatusMessage(`Renamed subject to "${updatedTag.label}". Associations preserved with ID "${updatedTag.id}".`);
      setTimeout(() => setStatusMessage(null), 4000);
    } catch (err: any) {
      setStatusMessage(`Error saving subject: ${err.message || String(err)}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // Start merge dialog
  const handleStartMerge = (sourceTag: Tag) => {
    setMergeSourceId(sourceTag.id);
    setMergeTargetId('');
    setShowMergeConfirmation(false);
    setIsMerging(true);
  };

  // Confirm and execute merge
  const handleExecuteMerge = async () => {
    if (!mergeSourceId || !mergeTargetId || mergeSourceId === mergeTargetId) return;

    setIsProcessing(true);
    try {
      await onMergeTags(mergeSourceId, mergeTargetId);
      setStatusMessage(`Successfully merged "${mergeSourceId}" into "${mergeTargetId}".`);
      setIsMerging(false);
      setShowMergeConfirmation(false);
      setSelectedTagId(mergeTargetId);
      setTimeout(() => setStatusMessage(null), 5000);
    } catch (err: any) {
      setStatusMessage(`Error merging tags: ${err.message || String(err)}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // Remove tag association from entry
  const handleRemoveTagFromEntry = async (entry: Entry) => {
    if (!activeTag) return;
    setIsProcessing(true);

    const updatedTagIds = (entry.tagIds || []).filter((id) => id !== activeTag.id);
    const updatedSubjects = (entry.subjects || []).filter(
      (s) => s.toLowerCase() !== activeTag.label.toLowerCase()
    );

    const updatedEntry: Entry = {
      ...entry,
      tagIds: updatedTagIds,
      subjects: updatedSubjects,
      updatedAt: new Date().toISOString(),
    };

    try {
      await onBatchSaveEntries([updatedEntry]);
      setStatusMessage(`Removed subject "${activeTag.label}" from "${entry.title}".`);
      setTimeout(() => setStatusMessage(null), 4000);
    } catch (err: any) {
      setStatusMessage(`Error removing subject: ${err.message || String(err)}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // Add tag association to entry
  const handleAddTagToEntry = async () => {
    if (!activeTag || !entryToAssociateId) return;
    const entry = entries.find((e) => e.id === entryToAssociateId);
    if (!entry) return;

    setIsProcessing(true);
    const currentTagIds = entry.tagIds || [];
    const currentSubjects = entry.subjects || [];

    const updatedTagIds = currentTagIds.includes(activeTag.id)
      ? currentTagIds
      : [...currentTagIds, activeTag.id];
    const updatedSubjects = currentSubjects.some(
      (s) => s.toLowerCase() === activeTag.label.toLowerCase()
    )
      ? currentSubjects
      : [...currentSubjects, activeTag.label];

    const updatedEntry: Entry = {
      ...entry,
      tagIds: updatedTagIds,
      subjects: updatedSubjects,
      updatedAt: new Date().toISOString(),
    };

    try {
      await onBatchSaveEntries([updatedEntry]);
      setStatusMessage(`Added subject "${activeTag.label}" to "${entry.title}".`);
      setEntryToAssociateId('');
      setTimeout(() => setStatusMessage(null), 4000);
    } catch (err: any) {
      setStatusMessage(`Error adding subject: ${err.message || String(err)}`);
    } finally {
      setIsProcessing(false);
    }
  };

  return { searchTag, setSearchTag, selectedTagId, setSelectedTagId, isCreatingNew, setIsCreatingNew, newTagLabel, setNewTagLabel, newTagId, setNewTagId, newTagDescription, setNewTagDescription, newTagLinkedNoteId, setNewTagLinkedNoteId, editingTagId, setEditingTagId, editTagLabel, setEditTagLabel, editTagDescription, setEditTagDescription, editTagLinkedNoteId, setEditTagLinkedNoteId, isMerging, setIsMerging, mergeSourceId, setMergeSourceId, mergeTargetId, setMergeTargetId, showMergeConfirmation, setShowMergeConfirmation, entryToAssociateId, setEntryToAssociateId, statusMessage, setStatusMessage, isProcessing, setIsProcessing, noteEntries, tagStats, filteredTags, activeTag, activeTagEntries, unassociatedEntries, mergeAffectedEntries, handleStartCreate, handleNewTagLabelChange, handleSaveNewTag, handleStartEdit, handleSaveEditTag, handleStartMerge, handleExecuteMerge, handleRemoveTagFromEntry, handleAddTagToEntry, entries, tags, onSaveTag, onDeleteTag, onMergeTags, onBatchSaveEntries, onSelectEntry, onEditEntry };
}
export type TagsSectionModel = ReturnType<typeof useTagsSection>;
