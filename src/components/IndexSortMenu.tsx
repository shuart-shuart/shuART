import React,{useEffect,useId,useRef,useState} from 'react';
import {Check,ChevronDown} from 'lucide-react';
import type {IndexSortKey} from '../services/indexSorting';
const options=[{key:'year',label:'Year'},{key:'title',label:'Title'},{key:'type',label:'Type'}] as const;
export function IndexSortMenu({value,onChange}:{value:IndexSortKey;onChange:(key:IndexSortKey)=>void}){
 const [open,setOpen]=useState(false);const [active,setActive]=useState(0);const root=useRef<HTMLDivElement>(null);const trigger=useRef<HTMLButtonElement>(null);const items=useRef<(HTMLButtonElement|null)[]>([]);const id=useId();
 const close=(restore=false)=>{setOpen(false);if(restore)trigger.current?.focus();};
 useEffect(()=>{if(!open)return;const outside=(event:PointerEvent)=>{if(!root.current?.contains(event.target as Node))setOpen(false);};document.addEventListener('pointerdown',outside);return ()=>document.removeEventListener('pointerdown',outside);},[open]);
 useEffect(()=>{if(open)items.current[active]?.focus();},[open,active]);
 const show=(last=false)=>{setActive(last?options.length-1:options.findIndex(option=>option.key===value));setOpen(true);};
 return <div ref={root} className="index-sort-menu">
  <button ref={trigger} type="button" className="index-sort-trigger" aria-label={`Sort: ${options.find(option=>option.key===value)?.label}`} aria-haspopup="menu" aria-expanded={open} aria-controls={id} onClick={()=>open?close():show()} onKeyDown={event=>{if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();show(event.key==='ArrowUp');}}}>Sort: {options.find(option=>option.key===value)?.label}<ChevronDown size={14} strokeWidth={1.5} aria-hidden="true"/></button>
  {open&&<div id={id} role="menu" aria-label="Sort entries" className="index-sort-options" onKeyDown={event=>{
   if(event.key==='Escape'){event.preventDefault();close(true);}
   else if(event.key==='Tab')close(true);
   else if(['ArrowDown','ArrowUp','Home','End'].includes(event.key)){event.preventDefault();setActive(current=>event.key==='Home'?0:event.key==='End'?options.length-1:(current+(event.key==='ArrowDown'?1:-1)+options.length)%options.length);}
  }}>{options.map((option,index)=><button key={option.key} ref={element=>{items.current[index]=element;}} type="button" role="menuitemradio" aria-checked={value===option.key} tabIndex={active===index?0:-1} onClick={()=>{onChange(option.key);close(true);}}>{option.label}{value===option.key&&<Check size={16} strokeWidth={1.5} aria-hidden="true"/>}</button>)}</div>}
 </div>;
}
