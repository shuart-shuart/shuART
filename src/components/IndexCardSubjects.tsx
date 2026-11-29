import {SubjectTag} from './SubjectTag';
import {routePath} from '../services/routes';
import React, { useLayoutEffect, useRef, useState } from 'react';
import type { Tag } from '../types';
interface Props { subjects:Tag[]; maxVisible?:number; selectedIds?:string[]; entryTitle:string; entrySlug:string; onSubjectClick:(event:React.MouseEvent<HTMLAnchorElement>,tag:Tag)=>void; onEntryClick:(event:React.MouseEvent<HTMLAnchorElement>)=>void; }
/** Fit whole labels and the overflow link, without clipping text or focus targets. */
export function IndexCardSubjects({subjects,entryTitle,entrySlug,onSubjectClick,onEntryClick,maxVisible=Infinity,selectedIds=[]}:Props){
 const container=useRef<HTMLDivElement>(null);
 const [visible,setVisible]=useState(Math.min(subjects.length,maxVisible,2));
 const [revision,setRevision]=useState(0);
 const subjectKey=subjects.map(tag=>`${tag.id}:${tag.label}`).join('|');
 useLayoutEffect(()=>{
  const element=container.current;
  if(!element)return;
  let width=element.clientWidth;
  setVisible(Math.min(subjects.length,maxVisible));
  const observer=new ResizeObserver(()=>{
   if(element.clientWidth!==width){width=element.clientWidth;setVisible(Math.min(subjects.length,maxVisible));setRevision(value=>value+1);}
  });
  observer.observe(element);
  let active=true;
  document.fonts?.ready.then(()=>{if(active){setVisible(Math.min(subjects.length,maxVisible));setRevision(value=>value+1);}});
  return ()=>{active=false;observer.disconnect();};
 },[subjectKey,maxVisible]);
 useLayoutEffect(()=>{
  if(container.current&&container.current.scrollHeight>40&&visible>0)setVisible(visible-1);
 },[visible,subjectKey,revision,maxVisible]);
 return <div ref={container} className="index-card-subjects min-w-0 text-[13px] leading-5">
  {subjects.slice(0,visible).map((tag,index)=><React.Fragment key={tag.id}><SubjectTag tag={tag} selected={selectedIds.includes(tag.id)} onClick={event=>onSubjectClick(event as React.MouseEvent<HTMLAnchorElement>,tag)}/>{index<visible-1||subjects.length>visible?' · ':''}</React.Fragment>)}
  {subjects.length>visible&&<a href={routePath(`#entry/${entrySlug}`)} onClick={onEntryClick} aria-label={`View all ${subjects.length} subjects for ${entryTitle}`} className="subject-tag index-subject-overflow whitespace-nowrap"><span className="subject-label">+{subjects.length-visible}</span></a>}
 </div>;
}
