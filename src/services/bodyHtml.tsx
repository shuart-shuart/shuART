import React from 'react';
import type {Entry} from '../types';
import {renderFormattedText} from './formatting';
import {sanitizeContentHtml} from './htmlContent';
const escape=(value:string)=>value.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
/** Serialize the safe formatting renderer, keeping links and title typography. */
function inlineHtml(node:React.ReactNode):string {
 if(node==null||typeof node==='boolean')return '';
 if(typeof node==='string'||typeof node==='number')return escape(String(node)).replace(/\n/g,'<br>');
 if(Array.isArray(node))return node.map(inlineHtml).join('');
 if(!React.isValidElement(node))return '';
 const props=node.props as {children?:React.ReactNode;className?:string;href?:string;target?:string;rel?:string;title?:string};
 if(node.type===React.Fragment)return inlineHtml(props.children);
 if(typeof node.type!=='string')return '';
 const tag=node.type==='button'?'span':node.type;
 let attributes='';
 for(const name of ['href','target','rel','title'] as const){const value=props[name];if(value&&tag==='a')attributes+=` ${name}="${escape(value)}"`;}
 if(tag==='span'&&props.className?.includes('font-editorial'))attributes+=' class="title-style"';
 if(tag==='span'&&props.className?.includes('on-paper-mark'))attributes+=' class="on-paper-mark" aria-hidden="true"';
 return `<${tag}${attributes}>${inlineHtml(props.children)}</${tag}>`;
}
export function formattedBodyToHtml(text:string,entries:Entry[]=[]):string {
 const render=(value:string)=>inlineHtml(renderFormattedText(value,{allEntries:entries}));
 const html=text.split(/\n\s*\n/).filter(part=>part.trim()).map(part=>{
  const lines=part.split('\n');
  if(lines.every(line=>/^\s*- /.test(line)))return `<ul>${lines.map(line=>`<li>${render(line.replace(/^\s*- /,''))}</li>`).join('')}</ul>`;
  return `<p>${render(part)}</p>`;
 }).join('\n');
 return sanitizeContentHtml(html);
}
