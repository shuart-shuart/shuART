import {routePath} from '../services/routes';
import React, { useLayoutEffect, useRef, useState } from 'react';
import type { Tag } from '../types';
interface Props { subjects:Tag[]; entryTitle:string; entrySlug:string; onSubjectClick:(event:React.MouseEvent<HTMLAnchorElement>,tag:Tag)=>void; onEntryClick:(event:React.MouseEvent<HTMLAnchorElement>)=>void; }
/** Fit whole labels and the overflow link, without clipping text or focus targets. */
export function IndexCardSubjects({subjects,entryTitle,entrySlug,onSubjectClick,onEntryClick}:Props){
 const container=useRef<HTMLDivElement>(null);
 const [visible,setVisible]=useState(subjects.length);
 const [revision,setRevision]=useState(0);
 const subjectKey=subjects.map(tag=>`${tag.id}:${tag.label}`).join('|');
 useLayoutEffect(()=>{
  const element=container.current;
  if(!element)return;
  let width=element.clientWidth;
  setVisible(subjects.length);
  const observer=new ResizeObserver(()=>{
   if(element.clientWidth!==width){width=element.clientWidth;setVisible(subjects.length);setRevision(value=>value+1);}
  });
  observer.observe(element);
  let active=true;
  document.fonts?.ready.then(()=>{if(active){setVisible(subjects.length);setRevision(value=>value+1);}});
  return ()=>{active=false;observer.disconnect();};
 },[subjectKey]);
 useLayoutEffect(()=>{
  if(container.current&&container.current.scrollHeight>40&&visible>0)setVisible(visible-1);
 },[visible,subjectKey,revision]);
 return <div ref={container} className="index-card-subjects min-w-0 text-[13px] leading-5">
  {subjects.slice(0,visible).map((tag,index)=><React.Fragment key={tag.id}><a href={routePath(`#tag/${tag.id}`)} onClick={event=>onSubjectClick(event,tag)} className="text-black/75 underline decoration-dotted underline-offset-4 hover:text-black">{tag.label}</a>{index<visible-1||subjects.length>visible?' · ':''}</React.Fragment>)}
  {subjects.length>visible&&<a href={routePath(`#entry/${entrySlug}`)} onClick={onEntryClick} aria-label={`View all ${subjects.length} subjects for ${entryTitle}`} className="whitespace-nowrap underline underline-offset-4">+{subjects.length-visible}</a>}
 </div>;
}
