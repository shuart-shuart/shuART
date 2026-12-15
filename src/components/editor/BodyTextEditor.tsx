import React,{useId,useRef} from 'react';
import type {Entry,TextBlock,HtmlBlock} from '../../types';
import {FormattedField} from './FormattedField';
import {HtmlContent} from '../HtmlContent';
import {formattedBodyToHtml} from '../../services/bodyHtml';
import {TEXT_TREATMENTS,toggleTextTreatment,type TextTreatment} from '../../services/textTreatments';
interface Props {block:TextBlock|HtmlBlock;entries:Entry[];onChange:(block:TextBlock|HtmlBlock)=>void;/** Extra toolbar controls (the entry editor's Insert here). */toolbarExtra?:React.ReactNode;}
export function BodyTextEditor({block,entries,onChange,toolbarExtra}:Props){
 const lines=(text:string)=>text.split('\n').reduce((n,line)=>n+Math.max(1,Math.ceil(line.length/95)),0);
 const id=useId();const source=useRef<HTMLTextAreaElement>(null);
 const apply=(style:TextTreatment)=>{
  const field=source.current;if(!field)return;
  const result=toggleTextTreatment(block.content,field.selectionStart,field.selectionEnd,style,true);
  onChange({...block,content:result.newText});
  requestAnimationFrame(()=>{source.current?.focus();source.current?.setSelectionRange(result.newStart,result.newEnd);});
 };
 if(block.type==='text')return <FormattedField label="Body text" attachedToolbar
  toolbarEnd={<span className="flex items-center gap-3">{toolbarExtra}<button type="button" className="body-editor-mode text-[11px] underline decoration-dotted underline-offset-4 text-black/70 hover:text-black" onClick={()=>onChange({id:block.id,type:'html',content:formattedBodyToHtml(block.content,entries)})}>Edit as HTML</button></span>}
  helperText="Select text to format it (Ctrl/Cmd+B, I, U). Blank line = new paragraph; start a line with - for a bullet."
  value={block.content} onChange={content=>onChange({...block,content})} placeholder="Write entry text here…" multiline basicFormatting rows={Math.min(24,Math.max(4,lines(block.content)+1))} allEntries={entries}/>;
 return <div className="space-y-3">
  <label htmlFor={id} className="block text-xs font-mono-quiet text-black/70">HTML editor</label>
  <div role="group" aria-label="HTML formatting" className="formatted-body-toolbar flex flex-wrap items-center gap-1 border border-black/10 bg-black/[0.03] p-0.5 text-xs">
   {TEXT_TREATMENTS.map(item=><button key={item.id} type="button" aria-label={`${item.label} HTML`} title={item.label} onMouseDown={event=>event.preventDefault()} onClick={()=>apply(item.id)} className="px-2 hover:bg-black/10"><span className={item.id==='bold'?'font-bold':item.id==='italic'?'italic':item.id==='underline'?'underline':item.id==='strike'?'line-through':''}>{item.symbol}</span></button>)}
  </div>
  <textarea id={id} ref={source} value={block.content} onChange={event=>onChange({...block,content:event.target.value})} onKeyDown={event=>{if((event.ctrlKey||event.metaKey)&&!event.altKey){const treatment=TEXT_TREATMENTS.find(item=>item.shortcut&&item.shortcut===event.key.toLowerCase());if(treatment){event.preventDefault();apply(treatment.id);}}}} rows={Math.min(24,Math.max(6,lines(block.content)+1))} spellCheck={false} className="body-html-source w-full border border-black/25 p-3 text-sm" placeholder="<p>Your content <strong>here</strong>.</p>"/>
  <p className="text-xs text-black/60">Use paragraphs, headings, lists, links, images or tables. Website and Video blocks handle embeds.</p>
  <details open={!!block.content.trim()} className="text-sm"><summary className="cursor-pointer min-h-11 py-2">HTML preview</summary><div className="border border-black/10 p-3"><HtmlContent content={block.content}/></div></details>
 </div>;
}
