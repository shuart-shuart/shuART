import React from 'react';
import type {GlossaryRecord,Entry,Tag} from '../../types';
import {canonicalDestination,validateGlossary} from '../../services/glossary';
export function EditorGlossarySection({records,entries,tags,onChange}:{records:GlossaryRecord[];entries:Entry[];tags:Tag[];onChange:(records:GlossaryRecord[])=>void}){
 const published=entries.filter(e=>e.status==='published');
 const warnings=validateGlossary(records,published,tags).warnings;
 const update=(index:number,patch:Partial<GlossaryRecord>)=>onChange(records.map((r,i)=>i===index?{...r,...patch}:r));
 const pages=[{value:'about',label:'About'},...published.map(e=>({value:'entry/'+e.slug,label:e.title}))];
 return <section className="p-6 border border-black/15 space-y-5">
  <h3 className="font-editorial text-xl">Inline-link glossary</h3>
  <p className="text-sm">Links the first eligible mention of each destination in biography, statement and entry prose. Existing links take priority. Edit aliases one per line. Save All Settings, then Publish to GitHub.</p>
  <p className="text-sm"><a href="/glossary-report.html" target="_blank" rel="noopener noreferrer" className="underline decoration-dotted underline-offset-4">Review the published page-by-page link report ↗</a> (updates after publishing). Emptying the glossary disables automatic links.</p>
  {!!warnings.length&&<div role="status" className="text-sm space-y-2">{warnings.map((w,i)=><p key={i}>{w}</p>)}</div>}
  {records.map((record,index)=><fieldset key={record.id} className="border border-black/15 p-4 space-y-3">
   <legend className="px-1 text-sm">Glossary record {index+1}</legend>
   <label className="block text-sm">Destination
    <select className="block w-full border border-black/25 p-2" value={canonicalDestination(record.destination,published,tags)||record.destination} onChange={event=>update(index,{destination:event.target.value})}>
     {!canonicalDestination(record.destination,published,tags)&&<option value={record.destination}>Missing destination: {record.destination||'Choose a destination'}</option>}
     <optgroup label="Subjects">{tags.map(tag=><option key={tag.id} value={'tag/'+tag.id}>{tag.label}</option>)}</optgroup>
     <optgroup label="Published works and projects">{published.map(entry=><option key={entry.slug} value={'entry/'+entry.slug}>{entry.title}</option>)}</optgroup>
    </select>
   </label>
   <label className="block text-sm">Exact phrases and bilingual aliases (one per line)
    <textarea className="block w-full border border-black/25 p-2" rows={4} value={record.aliases.join('\n')} onChange={event=>update(index,{aliases:event.target.value.split('\n')})}/>
   </label>
   <details><summary className="text-sm cursor-pointer underline decoration-dotted">Suppress on selected pages ({record.suppressedPages?.length||0})</summary>
    <div className="max-h-56 overflow-y-auto space-y-2 py-3">{pages.map(page=><label key={page.value} className="flex gap-2 text-sm"><input type="checkbox" checked={record.suppressedPages?.includes(page.value)||false} onChange={event=>update(index,{suppressedPages:event.target.checked?[...(record.suppressedPages||[]),page.value]:(record.suppressedPages||[]).filter(p=>p!==page.value)})}/>{page.label}</label>)}</div>
   </details>
   <button type="button" className="text-sm underline" onClick={()=>onChange(records.filter((_,i)=>i!==index))}>Remove record</button>
  </fieldset>)}
  <button type="button" className="text-sm underline" onClick={()=>onChange([...records,{id:crypto.randomUUID(),destination:tags[0]?'tag/'+tags[0].id:'',aliases:[]}])}>Add glossary record</button>
 </section>;
}
