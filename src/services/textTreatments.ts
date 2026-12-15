export const TEXT_TREATMENTS=[
 {id:'bold',label:'Bold',symbol:'B',htmlTag:'strong',shortcut:'b'},
 {id:'italic',label:'Italic',symbol:'I',htmlTag:'em',shortcut:'i'},
 {id:'underline',label:'Underline',symbol:'U',htmlTag:'u',shortcut:'u'},
 {id:'strike',label:'Strikethrough',symbol:'S',htmlTag:'s',shortcut:''},
 {id:'code',label:'Inline code',symbol:'<>',htmlTag:'code',shortcut:''},
] as const;
export type TextTreatment=typeof TEXT_TREATMENTS[number]['id'];
export function treatmentMarkup(style:TextTreatment,html=false){
 const treatment=TEXT_TREATMENTS.find(item=>item.id===style)!;
 return html?{open:`<${treatment.htmlTag}>`,close:`</${treatment.htmlTag}>`}:{open:`[${style}]`,close:`[/${style}]`};
}
export function selectionHasTreatment(text:string,start:number,end:number,style:TextTreatment,html=false){
 const {open,close}=treatmentMarkup(style,html),selected=text.slice(start,end),before=text.slice(0,start),after=text.slice(end);
 if(selected.startsWith(open)&&selected.endsWith(close))return true;
 const last=before.lastIndexOf(open);
 return last>=0&&!before.slice(last+open.length).includes(close)&&after.includes(close)&&!after.slice(0,after.indexOf(close)).includes(open);
}
export interface TreatmentEdit {newText:string;newStart:number;newEnd:number}
export function toggleTextTreatment(text:string,start:number,end:number,style:TextTreatment,html=false):TreatmentEdit{
 const {open,close}=treatmentMarkup(style,html);const selected=text.slice(start,end),before=text.slice(0,start),after=text.slice(end);
 if(!html&&selected.includes('\n')){
  const lines=selected.split('\n');
  const parts=lines.map(line=>{const prefix=line.match(/^\s*- /)?.[0]||'';return {prefix,body:line.slice(prefix.length)};});
  const remove=parts.filter(part=>part.body.trim()).every(part=>selectionHasTreatment(part.body,0,part.body.length,style));
  const replacement:string=parts.map(({prefix,body})=>!body.trim()?prefix+body:prefix+(remove?toggleTextTreatment(body,0,body.length,style).newText:selectionHasTreatment(body,0,body.length,style)?body:open+body+close)).join('\n');
  return {newText:before+replacement+after,newStart:start,newEnd:start+replacement.length};
 }

 if(selected.startsWith(open)&&selected.endsWith(close)){
  const inner=selected.slice(open.length,-close.length);
  return {newText:before+inner+after,newStart:start,newEnd:start+inner.length};
 }
 if(before.endsWith(open)&&after.startsWith(close))return {newText:before.slice(0,-open.length)+selected+after.slice(close.length),newStart:start-open.length,newEnd:end-open.length};
 if(start!==end&&selectionHasTreatment(text,start,end,style,html)){
  const beginning=before.lastIndexOf(open),ending=end+after.indexOf(close);
  const left=text.slice(beginning+open.length,start),right=text.slice(end,ending);
  if(!/[<\[]/.test(left+right+selected)){
   const leftStyled=left?open+left+close:'';const rightStyled=right?open+right+close:'';
   return {newText:text.slice(0,beginning)+leftStyled+selected+rightStyled+text.slice(ending+close.length),newStart:beginning+leftStyled.length,newEnd:beginning+leftStyled.length+selected.length};
  }
  return {newText:text.slice(0,beginning)+text.slice(beginning+open.length,ending)+text.slice(ending+close.length),newStart:start-open.length,newEnd:end-open.length};
 }
 if(start===end&&selectionHasTreatment(text,start,end,style,html)){
  const beginning=before.lastIndexOf(open),ending=end+after.indexOf(close);
  return {newText:text.slice(0,beginning)+text.slice(beginning+open.length,ending)+text.slice(ending+close.length),newStart:start-open.length,newEnd:end-open.length};
 }
 return {newText:before+open+selected+close+after,newStart:start+open.length,newEnd:end+open.length};
}
