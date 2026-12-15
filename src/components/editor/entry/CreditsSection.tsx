import React from 'react';
import { CreditRole } from '../../../types';
import { FormattedField } from '../FormattedField';

import type { EntryEditorModel } from './useEntryEditor';

/** Repeatable credits (role, name, link). */
export function CreditsSection({ m }: { m: EntryEditorModel }) {
  const { type, credits, handleAddCredit, handleUpdateCredit, handleRemoveCredit, handleMoveCredit, allEntries } = m;
  return (
    <>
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

    </>
  );
}
