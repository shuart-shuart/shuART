import {useReducedMotion} from '../services/useReducedMotion';
import React,{useEffect,useRef} from 'react';
import {createPortal} from 'react-dom';
import {AnimatePresence,motion} from 'motion/react';
import {SubjectTag} from './SubjectTag';
import {X} from 'lucide-react';
import type {Tag,EntryType} from '../types';
import {INDEX_TYPES} from '../services/indexFilters';
import type {IndexSortKey} from '../services/indexSorting';
interface Props {open:boolean;onClose:()=>void;onClear:()=>void;tags:(Tag&{count:number})[];selected:string[];selectedTypes:EntryType[];onToggleType:(type:EntryType)=>void;onToggle:(tag:Tag)=>void;sort:IndexSortKey;onSort:(key:IndexSortKey)=>void;count:number;}
export function IndexFilterSheet({open,onClose,onClear,tags,selected,selectedTypes,onToggleType,onToggle,sort,onSort,count}:Props){
 const dialog=useRef<HTMLDivElement>(null);const reduced=useReducedMotion();
 useEffect(()=>{
  if(!open)return;
  const previous=document.activeElement as HTMLElement|null;const bodyOverflow=document.body.style.overflow;
  const content=document.querySelector('.index-refinement')?.closest('main');const header=document.querySelector('header');const footer=document.querySelector('footer');
  const backgrounds=[content,header,footer].filter(Boolean) as HTMLElement[];const states=backgrounds.map(el=>el.inert);
  backgrounds.forEach(el=>{el.inert=true;});document.body.style.overflow='hidden';
  const frame=requestAnimationFrame(()=>dialog.current?.querySelector<HTMLElement>('button:not([hidden])')?.focus());
  const keydown=(event:KeyboardEvent)=>{
   if(event.key==='Escape'){event.preventDefault();onClose();return;}
   if(event.key!=='Tab')return;
   const items=[...dialog.current?.querySelectorAll<HTMLElement>('button,a[href],input,select,[tabindex="0"]')||[]].filter(el=>!el.hasAttribute('disabled')&&!el.hidden&&!el.matches('input[type="radio"]:not(:checked)'));
   const first=items[0],last=items.at(-1);if(!first){event.preventDefault();return;}
   if(event.shiftKey&&(document.activeElement===first||!dialog.current?.contains(document.activeElement))){event.preventDefault();last?.focus();}
   else if(!event.shiftKey&&(document.activeElement===last||!dialog.current?.contains(document.activeElement))){event.preventDefault();first.focus();}
  };
  document.addEventListener('keydown',keydown);
  return ()=>{cancelAnimationFrame(frame);document.removeEventListener('keydown',keydown);backgrounds.forEach((el,i)=>{el.inert=states[i];});document.body.style.overflow=bodyOverflow;previous?.focus();};
 },[open,onClose]);
 if(typeof document==='undefined')return null;
 return createPortal(<AnimatePresence>{open&&<motion.div className="index-sheet-backdrop" initial={reduced?false:{opacity:0}} animate={{opacity:1}} exit={{opacity:reduced?1:0}} transition={{duration:reduced?0:.2}} onClick={event=>{if(event.target===event.currentTarget)onClose();}}>
  <motion.div ref={dialog} role="dialog" aria-modal="true" aria-labelledby="index-sheet-title" className="index-filter-sheet" initial={{y:reduced?0:'100%'}} animate={{y:0}} exit={{y:reduced?0:'100%'}} transition={{duration:reduced?0:.2}}>
   <div className="index-sheet-grabber" aria-hidden="true"/>
   <div className="index-sheet-heading"><h2 id="index-sheet-title">Filters</h2><button type="button" onClick={()=>{onClear();dialog.current?.querySelector<HTMLButtonElement>('[aria-label="Close filters"]')?.focus();}} aria-label="Clear all filters" className="index-sheet-clear">Clear all</button><button type="button" className="index-sheet-close" onClick={onClose} aria-label="Close filters"><X size={18} strokeWidth={1.5} aria-hidden="true"/></button></div>
   <div className="index-sheet-scroll"><fieldset className="index-sheet-types"><legend className="index-control-label">Type</legend><p className="index-filter-hint">No selection shows all types.</p><div>{INDEX_TYPES.map(type=><label key={type.value}><input type="checkbox" checked={selectedTypes.includes(type.value)} onChange={()=>onToggleType(type.value)}/>{type.label}</label>)}</div></fieldset><h3 className="index-control-label">Subjects</h3><ul className="index-sheet-subjects" aria-label="Subjects">{tags.map(tag=><li key={tag.id}><SubjectTag tag={tag} count={tag.count} toggle selected={selected.includes(tag.id)} onClick={()=>onToggle(tag)}/></li>)}</ul>
    <div className="index-sheet-sort-section"><fieldset className="index-sheet-sort"><legend className="index-control-label">Sort by</legend>{(['year','title','type'] as const).map(key=><label key={key}><input type="radio" name="index-sheet-sort" checked={sort===key} onChange={()=>onSort(key)}/>{key==='year'?'Year · newest first':key==='title'?'Title · A–Z':'Type'}</label>)}</fieldset></div>
   </div><div className="index-sheet-footer"><button type="button" className="index-sheet-apply" onClick={onClose}>Show {count} {count===1?'entry':'entries'}</button><p className="sr-only" role="status" aria-live="polite">{count} {count===1?'entry matches':'entries match'}</p></div>
  </motion.div>
 </motion.div>}</AnimatePresence>,document.querySelector('[data-public-site="true"]')||document.body);
}
