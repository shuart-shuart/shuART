import {isPubliclyVisible} from './visibility';
import {entryMatches} from './entryIdentity';
import React from 'react';
import {parseDocument} from 'htmlparser2';
import {sanitizeContentHtml} from './htmlContent';
import {renderFormattedText} from './formatting';
import {routePath,navigateRoute} from './routes';
import type {Entry,Tag,GlossaryRecord,AboutContent} from '../types';
export const INLINE_LINK_CLASS='text-black font-medium underline decoration-dotted underline-offset-4 decoration-black/60 hover:decoration-black focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2';
const blocks=new Set(['div','section','p','blockquote','ul','ol','li','dl','dt','dd','table','thead','tbody','tfoot','tr','td','th','figure','details']);
const skip=new Set(['a','button','h1','h2','h3','h4','h5','h6','figcaption','caption','nav','code','pre','script','style','summary']);
const word=/[\p{L}\p{N}\p{M}_]/u;
export interface GlossaryMatch {phrase:string;destination:string;recordId:string;}
export function canonicalDestination(value:string,entries:Entry[],tags:Tag[]):string|undefined {
 let path=value.trim();
 try{if(/^https?:/.test(path)){const u=new URL(path);if(!['hongshuying.art','www.hongshuying.art'].includes(u.hostname))return;path=u.hash||u.pathname;}path=decodeURIComponent(path);}catch{return;}
 path=path.replace(/^#?\/?/,'').replace(/\/$/,'');
 if(path.startsWith('entry/')){const entry=entries.find(e=>isPubliclyVisible(e)&&entryMatches(e,path.slice(6)));return entry?'entry/'+entry.slug:undefined;}
 if(path.startsWith('tag/'))return tags.some(t=>t.id===path.slice(4))?path:undefined;
}
export function validateGlossary(records:GlossaryRecord[],entries:Entry[],tags:Tag[]){
 const warnings:string[]=[];const owners=new Map<string,Set<string>>();
 for(const record of records){const destination=canonicalDestination(record.destination,entries,tags);
  if(!destination)warnings.push(`Missing or unpublished destination: ${record.destination||'(empty)'} (${record.id}).`);
  for(const alias of record.aliases.filter(a=>a.trim())){const key=alias.toLocaleLowerCase();const set=owners.get(key)||new Set();set.add(destination||record.destination);owners.set(key,set);}
 }
 const ambiguous=new Set([...owners].filter(([,v])=>v.size>1).map(([k])=>k));
 for(const alias of ambiguous)warnings.push(`Ambiguous alias “${alias}”: assigned to different destinations; automatic linking disabled for this alias.`);
 return {warnings,ambiguous};
}
/** Sanitized HTML becomes a React tree, so existing anchors and headings are structural boundaries. */
export function parsedHtml(content:string):React.ReactNode {
 const convert=(node:any,key:number):React.ReactNode=>{
  if(node.type==='text')return node.data;
  if(!node.name)return node.children?.map(convert);
  const props:any={key};
  for(const [name,value] of Object.entries(node.attribs||{})){
   if(name==='style'){const style:Record<string,string>={};for(const rule of String(value).split(';')){const at=rule.indexOf(':');if(at>0)style[rule.slice(0,at).trim().replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=rule.slice(at+1).trim();}props.style=style;}
   else props[({class:'className',colspan:'colSpan',rowspan:'rowSpan'} as Record<string,string>)[name]||name]=name==='open'?true:value;
  }
  return React.createElement(node.name,props,...(node.children||[]).map(convert));
 };
 return parseDocument(sanitizeContentHtml(content)).children.map(convert);
}
function textFlow(nodes:React.ReactNode):string {
 if(typeof nodes==='string'||typeof nodes==='number')return String(nodes);
 if(Array.isArray(nodes))return nodes.map(textFlow).join('');
 if(React.isValidElement<{children?:React.ReactNode}>(nodes))return typeof nodes.type==='string'&&(skip.has(nodes.type)||!nodes.props.children)?'\0':textFlow(nodes.props.children);
 return '';
}
/** Slice a structured inline tree by text offsets, retaining emphasis and punctuation. */
function sliceTree(nodes:React.ReactNode,start:number,end:number):React.ReactNode {
 if(typeof nodes==='string'||typeof nodes==='number')return String(nodes).slice(Math.max(0,start),Math.max(0,end));
 if(Array.isArray(nodes)){let offset=0;return nodes.map((node,index)=>{const size=textFlow(node).length;const result=end>offset&&start<offset+size?<React.Fragment key={index}>{sliceTree(node,start-offset,end-offset)}</React.Fragment>:null;offset+=size;return result;});}
 if(React.isValidElement<{children?:React.ReactNode}>(nodes)){
  if(typeof nodes.type==='string'&&skip.has(nodes.type))return start<=0&&end>0?nodes:null;
  if(!textFlow(nodes).length)return start<=0&&end>=0?nodes:null;
  return React.cloneElement(nodes,{},sliceTree(nodes.props.children,start,end));
 }
 return nodes;
}
export function authoredDestinations(nodes:React.ReactNode,entries:Entry[],tags:Tag[],result=new Set<string>()):Set<string>{
 if(Array.isArray(nodes))for(const n of nodes)authoredDestinations(n,entries,tags,result);
 else if(React.isValidElement<{href?:string;children?:React.ReactNode}>(nodes)){
  if(nodes.type==='a'&&nodes.props.href){const destination=canonicalDestination(nodes.props.href,entries,tags);if(destination)result.add(destination);}
  authoredDestinations(nodes.props.children,entries,tags,result);
 }
 return result;
}
export function createGlossaryLinker({records,entries,tags,page,authored=new Set<string>(),onMatch}:{records:GlossaryRecord[];entries:Entry[];tags:Tag[];page:string;authored?:Set<string>;onMatch?:(match:GlossaryMatch)=>void}){
 const {ambiguous}=validateGlossary(records,entries,tags);
 const used=new Set(authored);
 const aliases=records.flatMap(record=>{
  const destination=canonicalDestination(record.destination,entries,tags);
  if(!destination||destination===page||record.suppressedPages?.includes(page))return [];
  return record.aliases.filter(alias=>alias.trim()&&!ambiguous.has(alias.toLocaleLowerCase())).map(alias=>({alias,destination,recordId:record.id}));
 }).sort((a,b)=>b.alias.length-a.alias.length||a.destination.localeCompare(b.destination));
 const linkInline=(nodes:React.ReactNode):React.ReactNode=>{
  const text=textFlow(nodes);const matches:({start:number;end:number}&GlossaryMatch)[]=[];
  const candidates:({start:number;end:number}&GlossaryMatch)[]=[];
  for(let at=0;at<text.length;at++)for(const item of aliases){
   const {alias,destination}=item;
   if(used.has(destination)||text.slice(at,at+alias.length).toLocaleLowerCase()!==alias.toLocaleLowerCase())continue;
   const latinEdge=(c:string)=>/[\p{Script=Latin}\p{N}_]/u.test(c);
   const before=Array.from(text.slice(0,at)).at(-1)||'';const after=Array.from(text.slice(at+alias.length))[0]||'';
   if(latinEdge(Array.from(alias)[0])&&word.test(before)||latinEdge(Array.from(alias).at(-1)!)&&word.test(after))continue;
   candidates.push({start:at,end:at+alias.length,phrase:text.slice(at,at+alias.length),destination,recordId:item.recordId});
  }
  let cursor=0;
  while(true){
   const eligible=candidates.filter(m=>m.start>=cursor&&!used.has(m.destination)).sort((a,b)=>(b.end-b.start)-(a.end-a.start)||a.start-b.start||a.destination.localeCompare(b.destination));
   const selected:typeof eligible=[];
   for(const candidate of eligible)if(!selected.some(m=>candidate.start<m.end&&candidate.end>m.start))selected.push(candidate);
   const match=selected.sort((a,b)=>a.start-b.start)[0];if(!match)break;
   matches.push(match);used.add(match.destination);cursor=match.end;
   onMatch?.({phrase:match.phrase,destination:match.destination,recordId:match.recordId});
  }
  if(!matches.length)return nodes;
  let at=0;const result:React.ReactNode[]=[];
  for(const [index,match] of matches.entries()){
   result.push(<React.Fragment key={`before-${index}`}>{sliceTree(nodes,at,match.start)}</React.Fragment>);
   result.push(<a key={`link-${index}`} data-glossary-link={match.recordId} href={routePath(match.destination)} className={INLINE_LINK_CLASS} onClick={event=>{if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;event.preventDefault();navigateRoute(match.destination);}}>{sliceTree(nodes,match.start,match.end)}</a>);at=match.end;
  }
  result.push(<React.Fragment key="after">{sliceTree(nodes,at,text.length)}</React.Fragment>);return result;
 };
 const hasBlock=(node:React.ReactNode):boolean=>{
  if(Array.isArray(node))return node.some(hasBlock);
  if(!React.isValidElement<{children?:React.ReactNode}>(node)||typeof node.type==='string'&&skip.has(node.type))return false;
  return typeof node.type==='string'&&blocks.has(node.type)||hasBlock(node.props.children);
 };
 const link=(nodes:React.ReactNode):React.ReactNode=>{
  if(!hasBlock(nodes))return linkInline(nodes);
  if(Array.isArray(nodes)){
   const result:React.ReactNode[]=[];let inline:React.ReactNode[]=[];
   const flush=()=>{if(inline.length){result.push(<React.Fragment key={result.length}>{linkInline(inline)}</React.Fragment>);inline=[];}};
   for(const node of nodes){if(hasBlock(node)){flush();result.push(<React.Fragment key={result.length}>{link(node)}</React.Fragment>);}else inline.push(node);}flush();return result;
  }
  if(React.isValidElement<{children?:React.ReactNode}>(nodes))return React.cloneElement(nodes,{},link(nodes.props.children));
  return nodes;
 };
 return {link};
}
export function pageAuthoredLinks(texts:string[],htmls:string[],entries:Entry[],tags:Tag[]){
 const set=new Set<string>();for(const text of texts)authoredDestinations(renderFormattedText(text,{allEntries:entries}),entries,tags,set);for(const html of htmls)authoredDestinations(parsedHtml(html),entries,tags,set);return set;
}
export function aboutTextFields(about:AboutContent):string[]{return [about.title||'',about.artistName||'',about.name||'',about.nameZh||'',about.tagline||'',about.biography,about.shortBiography||'',...(about.highlights||[]).flatMap(h=>[h.title,h.text]),...about.sections.flatMap(s=>[s.title,s.text,...s.items.flatMap(i=>[i.title,i.text])]),about.contactText||'',about.introImage?.caption||'',about.introImage?.credit||''];}
export function entryAuthoredLinks(entry:Entry,entries:Entry[],tags:Tag[]){
 const blocks=entry.blocks||[];
 const texts=[entry.title,entry.titleZh||'',entry.shortDescription||'',blocks.length?'':entry.fullText||'',entry.medium||'',entry.dimensions||'',...(entry.credits||[]).flatMap(c=>[c.name,c.customRole||'']),...(entry.presentationHistory||[]).flatMap(r=>[r.title,r.venue,r.location,r.curator||'',r.note||'']),...(blocks.length?[]:entry.images||[]).flatMap(i=>[i.caption||'',i.credit||'']),...blocks.flatMap(b=>b.type==='text'?[b.content]:b.type==='image_gallery'?[b.title||'',...b.images.flatMap(i=>[i.caption||'',i.credit||''])]:[])];
 const set=pageAuthoredLinks(texts,blocks.flatMap(b=>b.type==='html'?[b.content]:[]),entries,tags);
 for(const url of [...(entry.credits||[]).map(c=>c.link),...(entry.presentationHistory||[]).map(r=>r.link)]){if(url){const dest=canonicalDestination(url,entries,tags);if(dest)set.add(dest);}}
 for(const id of [...(entry.relatedEntryIds||[]),...(entry.associatedProjectIds||[])]){const linked=entries.find(e=>e.id===id||e.slug===id);if(linked)set.add('entry/'+linked.slug);}
 return set;
}
