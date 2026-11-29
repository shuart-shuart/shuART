import React from 'react';
import type { Tag } from '../types';
interface Props { subjects:Tag[]; entryTitle:string; entrySlug:string; onSubjectClick:(event:React.MouseEvent<HTMLAnchorElement>,tag:Tag)=>void; onEntryClick:(event:React.MouseEvent<HTMLAnchorElement>)=>void; }
export function IndexCardSubjects({subjects,entryTitle,entrySlug,onSubjectClick,onEntryClick}:Props){
 return <div className="index-card-subjects flex flex-wrap items-baseline gap-x-3 gap-y-1 min-w-0 text-[13px] leading-5">
  {subjects.slice(0,2).map(tag=><a key={tag.id} href={`#tag/${tag.id}`} onClick={event=>onSubjectClick(event,tag)} className="max-w-full text-black/75 underline decoration-dotted underline-offset-4 hover:text-black">{tag.label}</a>)}
  {subjects.length>2&&<a href={`#entry/${entrySlug}`} onClick={onEntryClick} aria-label={`View all ${subjects.length} subjects for ${entryTitle}`} className="shrink-0 underline underline-offset-4">+{subjects.length-2}</a>}
 </div>;
}
