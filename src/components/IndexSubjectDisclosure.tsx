import React from 'react';
import {SubjectTag} from './SubjectTag';
import type {Tag} from '../types';

interface Props {
 id:string;
 open:boolean;
 tags:(Tag&{count:number})[];
 selected:string[];
 onToggle:(tag:Tag)=>void;
}

/** Stable keyed buttons keep focus while the results and selected chips update. */
export function IndexSubjectDisclosure({id,open,tags,selected,onToggle}:Props){
 return <section id={id} hidden={!open} className="index-subject-disclosure" aria-label="Filter by subject">
  <ul className="index-subject-options">
   {tags.map(tag=><li key={tag.id}><SubjectTag tag={tag} count={tag.count} toggle selected={selected.includes(tag.id)} onClick={()=>onToggle(tag)}/></li>)}
  </ul>
 </section>;
}
