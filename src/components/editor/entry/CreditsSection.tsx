import React, { useId, useMemo } from 'react';
import type { EntryCredit } from '../../../types';
import { RowActions, tableHead, tableInput } from './RowActions';
import type { EntryEditorModel } from './useEntryEditor';

const PRESET_ROLES = ['publisher', 'collaborator', 'editor', 'designer', 'translator', 'printer', 'commissioner'];
/** Mobile: fields stacked beside the row buttons. Wider: one line per credit. */
const ROW = 'grid-cols-[minmax(0,1fr)_auto] gap-x-2 gap-y-1.5 sm:grid-cols-[minmax(0,11rem)_minmax(0,1.4fr)_minmax(0,1fr)_auto]';
const capitalise = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

/** The role as shown on the site. Older credits used a fixed list plus "custom". */
export const creditRoleText = (credit: EntryCredit) => credit.role === 'custom' ? credit.customRole || '' : capitalise(credit.role);

/** Credits as a table: role, name, link. */
export function CreditsSection({ m }: { m: EntryEditorModel }) {
  const { credits, handleAddCredit, handleUpdateCredit, handleRemoveCredit, handleMoveCredit, allEntries } = m;
  const listId = useId();
  // Suggest the roles already used across the archive, most used first.
  const suggestions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const role of [...allEntries.flatMap(entry => entry.credits || []).map(creditRoleText), ...PRESET_ROLES.map(capitalise)]) {
      const text = role.trim(); if (text) counts.set(text, (counts.get(text) || 0) + 1);
    }
    return [...counts].sort((a, b) => b[1] - a[1]).map(([role]) => role);
  }, [allEntries]);
  return (
    <section className="space-y-3" aria-label="Credits">
      <div>
        <h3 className="font-mono-quiet text-xs uppercase tracking-wider">Credits</h3>
        <p className="mt-1 text-xs text-black/60">Publishers, collaborators, thanks, support… Type any role; earlier roles are suggested.</p>
      </div>
      <datalist id={listId}>{suggestions.map(role => <option key={role} value={role} />)}</datalist>
      {credits.length > 0 && <div>
        <div className={`${ROW} hidden sm:grid`} aria-hidden="true">
          <span className={tableHead}>Role</span><span className={tableHead}>Name</span><span className={tableHead}>Link (optional)</span><span className="w-[5.25rem]" />
        </div>
        {credits.map((credit, index) => (
          <div key={credit.id} role="group" aria-label={`Credit ${index + 1}`} className={`${ROW} grid items-start border-b border-black/10 py-2`}>
            <label className="block min-w-0"><span className="block pb-0.5 text-[10px] font-mono-quiet text-black/50 sm:hidden">Role</span><input aria-label={`Credit ${index + 1} role`} list={listId} className={tableInput} value={creditRoleText(credit)} placeholder="Role" onChange={event => handleUpdateCredit(index, { role: 'custom', customRole: event.target.value })} /></label>
            <label className="block min-w-0"><span className="block pb-0.5 text-[10px] font-mono-quiet text-black/50 sm:hidden">Name</span><input aria-label={`Credit ${index + 1} name`} className={tableInput} value={credit.name} placeholder="Name or organisation" onChange={event => handleUpdateCredit(index, { name: event.target.value })} /></label>
            <label className="block min-w-0"><span className="block pb-0.5 text-[10px] font-mono-quiet text-black/50 sm:hidden">Link</span><input aria-label={`Credit ${index + 1} link`} className={tableInput} value={credit.link || ''} placeholder="https://…" inputMode="url" onChange={event => handleUpdateCredit(index, { link: event.target.value })} /></label>
            <div className="col-start-2 row-span-3 row-start-1 sm:col-start-4 sm:row-span-1"><RowActions index={index} count={credits.length} name="credit" onMove={handleMoveCredit} onRemove={handleRemoveCredit} /></div>
          </div>
        ))}
      </div>}
      {credits.length === 0 && <p className="text-xs text-black/45">No credits yet.</p>}
      <button type="button" onClick={handleAddCredit} className="text-xs underline decoration-dotted underline-offset-4">Add credit</button>
    </section>
  );
}
