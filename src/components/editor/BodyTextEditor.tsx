import React,{useId,useRef} from 'react';
import type {Entry,TextBlock,HtmlBlock} from '../../types';
import {FormattedField} from './FormattedField';
import {HtmlContent} from '../HtmlContent';
import {formattedBodyToHtml} from '../../services/bodyHtml';
import {TEXT_TREATMENTS,toggleTextTreatment,type TextTreatment} from '../../services/textTreatments';
interface Props {block:TextBlock|HtmlBlock;entries:Entry[];onChange:(block:TextBlock|HtmlBlock)=>void;}
export function BodyTextEditor({block,entries,onChange}:Props){
 const id=useId();const source=useRef<HTMLTextAreaElement>(null);
 const apply=(style:TextTreatment)=>{
  const field=source.current;if(!field)return;
  const result=toggleTextTreatment(block.content,field.selectionStart,field.selectionEnd,style,true);
  onChange({...block,content:result.newText});
  requestAnimationFrame(()=>{source.current?.focus();source.current?.setSelectionRange(result.newStart,result.newEnd);});
 };
 if(block.type==='text')return <div className="space-y-2">
  <div className="flex justify-end"><button type="button" className="body-editor-mode text-xs underline decoration-dotted underline-offset-4" onClick={()=>onChange({id:block.id,type:'html',content:formattedBodyToHtml(block.content,entries)})}>Edit as HTML</button></div>
  <FormattedField label="Body text" helperText="Select text to format it. Use Ctrl/Cmd+B, I or U. Paragraphs, - bullet points, Title Style and archive links are supported." value={block.content} onChange={content=>onChange({...block,content})} placeholder="Write entry text here…" multiline basicFormatting rows={8} allEntries={entries}/>
 </div>;
 return <div className="space-y-3">
  <label htmlFor={id} className="block text-xs font-mono-quiet text-black/70">HTML editor</label>
  <div role="group" aria-label="HTML formatting" className="formatted-body-toolbar flex flex-wrap items-center gap-1 border border-black/10 bg-black/[0.03] p-0.5 text-xs">
   {TEXT_TREATMENTS.map(item=><button key={item.id} type="button" aria-label={`${item.label} HTML`} title={item.label} onMouseDown={event=>event.preventDefault()} onClick={()=>apply(item.id)} className="px-2 hover:bg-black/10"><span className={item.id==='bold'?'font-bold':item.id==='italic'?'italic':item.id==='underline'?'underline':item.id==='strike'?'line-through':''}>{item.symbol}</span></button>)}
  </div>
  <textarea id={id} ref={source} value={block.content} onChange={event=>onChange({...block,content:event.target.value})} onKeyDown={event=>{if((event.ctrlKey||event.metaKey)&&!event.altKey){const treatment=TEXT_TREATMENTS.find(item=>item.shortcut&&item.shortcut===event.key.toLowerCase());if(treatment){event.preventDefault();apply(treatment.id);}}}} rows={12} spellCheck={false} className="body-html-source w-full border border-black/25 p-3 text-sm" placeholder="<p>Your content <strong>here</strong>.</p>"/>
  <p className="text-xs text-black/60">Use paragraphs, headings, lists, links, images or tables. Website and Video blocks handle embeds.</p>
  <details open className="text-sm"><summary className="cursor-pointer min-h-11 py-2">HTML preview</summary><div className="border border-black/10 p-3"><HtmlContent content={block.content}/></div></details>
 </div>;
}
