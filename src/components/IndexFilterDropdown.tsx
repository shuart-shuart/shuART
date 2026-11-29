import React,{useEffect,useId,useRef,useState} from 'react';
import {ChevronDown} from 'lucide-react';
import {SubjectLabel} from './SubjectTag';
interface Option {value:string;label:string;count?:number;}
interface Props {
 label:'Type'|'Subjects';
 options:readonly Option[];
 selected:string[];
 onToggle:(value:string)=>void;
 onClear:()=>void;
 align?:'start'|'end';
 sortAction?:{label:string;onClick:()=>void};
}
/** Native checkbox controls share the same filter state in the table and Tiles. */
export function IndexFilterDropdown({label,options,selected,onToggle,onClear,align='start',sortAction}:Props){
 const [open,setOpen]=useState(false);const root=useRef<HTMLDivElement>(null);const trigger=useRef<HTMLButtonElement>(null);const panel=useRef<HTMLDivElement>(null);const id=useId();
 const close=()=>{setOpen(false);trigger.current?.focus();};
 useEffect(()=>{
  if(!open)return;
  panel.current?.querySelector<HTMLInputElement>('input')?.focus();
  const outside=(event:PointerEvent)=>{if(!root.current?.contains(event.target as Node))setOpen(false);};
  document.addEventListener('pointerdown',outside);return ()=>document.removeEventListener('pointerdown',outside);
 },[open]);
 return <div ref={root} className={`index-filter-dropdown align-${align}`} onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget as Node|null))setOpen(false);}} onKeyDown={event=>{if(event.key==='Escape'&&open){event.preventDefault();event.stopPropagation();close();}}}>
  <button ref={trigger} type="button" className="index-column-filter" aria-label={`Filter by ${label.toLowerCase()}${selected.length?`, ${selected.length} selected`:''}`} aria-expanded={open} aria-controls={id} onClick={()=>setOpen(value=>!value)} onKeyDown={event=>{if(event.key==='ArrowDown'){event.preventDefault();setOpen(true);}}}>
   {label}{selected.length?` (${selected.length})`:''}<ChevronDown size={14} strokeWidth={1.5} aria-hidden="true"/>
  </button>
  {open&&<div id={id} ref={panel} className={`index-filter-panel ${label==='Subjects'?'is-subjects':''}`} role="group" aria-label={`Filter by ${label.toLowerCase()}`}>
   <div className="index-filter-panel-heading"><span>{label==='Type'?'Types':'Subjects'}</span><button type="button" onClick={onClear} aria-label={`Clear ${label.toLowerCase()} filter`}>Clear</button></div>
   {label==='Type'&&<p className="index-filter-hint">No selection shows all types.</p>}
   <div className="index-filter-options">{options.map(option=><label key={option.value} className={`index-filter-option ${label==='Subjects'?'subject-tag':''} ${selected.includes(option.value)?'is-selected':''}`}>
    <input type="checkbox" checked={selected.includes(option.value)} onChange={()=>onToggle(option.value)}/>
    <span className="index-filter-option-copy">{label==='Subjects'?<SubjectLabel label={option.label} count={option.count}/>:option.label}</span>
   </label>)}</div>
   {sortAction&&<div className="index-filter-sort-action"><button type="button" onClick={()=>{sortAction.onClick();close();}}>{sortAction.label}</button></div>}
  </div>}
 </div>;
}
