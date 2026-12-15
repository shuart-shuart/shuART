import React from 'react';
import { Entry, Tag } from '../../types';
import { TagCreateForm } from './tags/TagCreateForm';
import { TagMergeDialog } from './tags/TagMergeDialog';
import { TagList } from './tags/TagList';
import { TagDetails } from './tags/TagDetails';
import { useTagsSection } from './tags/useTagsSection';

export interface EditorTagsSectionProps {
  entries: Entry[];
  tags: Tag[];
  onSaveTag: (tag: Tag) => Promise<Tag[]> | void;
  onDeleteTag: (tagId: string) => Promise<void> | void;
  onMergeTags: (sourceTagId: string, targetTagId: string) => Promise<void> | void;
  onBatchSaveEntries: (updatedEntries: Entry[]) => Promise<void> | void;
  onSelectEntry: (slugOrId: string) => void;
  onEditEntry: (entry: Entry) => void;
}

export const EditorTagsSection: React.FC<EditorTagsSectionProps> = (props) => {
  const m = useTagsSection(props);
  const { statusMessage, setStatusMessage, handleStartCreate, tags } = m;

  return (
    <div className="space-y-8 animate-fadeIn font-sans">
      {/* Status banner */}
      {statusMessage && (
        <div className="p-3 bg-black text-white text-xs font-mono-quiet flex justify-between items-center">
          <span>{statusMessage}</span>
          <button
            onClick={() => setStatusMessage(null)}
            className="text-white/60 hover:text-white ml-4 text-[11px]"
          >
            [Close ×]
          </button>
        </div>
      )}

      {/* Header controls bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-black/10">
        <div>
          <h2 className="font-editorial text-2xl text-black">
            Subjects ({tags.length})
          </h2>
          <p className="text-xs text-black/60 font-mono-quiet">
            Subjects group entries on the public site. Entries store each subject’s stable ID, so renaming a subject keeps its entries. A subject can link to a note that introduces it.
          </p>
        </div>

        <button
          onClick={handleStartCreate}
          className="px-4 py-2 bg-black text-white text-xs font-mono-quiet hover:bg-black/85 transition-colors shrink-0"
        >
          + Create New Subject
        </button>
      </div>

      <TagCreateForm m={m} />
      <TagMergeDialog m={m} />
      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <TagList m={m} />
        <TagDetails m={m} />
      </div>
    </div>
  );
};
