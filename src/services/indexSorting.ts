import type { Entry } from '../types';
import { splitEntryTitle } from '../components/EntryTitle';
import {formattedTextToPlainText} from './formatting';
export type IndexSortKey = 'title' | 'year' | 'type';
export type IndexSort = { key: IndexSortKey; direction: 'ascending' | 'descending' };
const titles = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
export const DEFAULT_INDEX_SORT:IndexSort={key:'year',direction:'descending'};
export function indexSortTitle(entry:Entry):string {
 const explicit='sortTitle' in entry&&typeof entry.sortTitle==='string'?entry.sortTitle.trim():'';
 const raw=formattedTextToPlainText(explicit||splitEntryTitle(entry).english||entry.title);
 let value=raw;
 if(!explicit&&/\p{Script=Latin}/u.test(raw)){
  const first=raw.search(/\p{Script=Latin}/u);
  const prefix=raw.slice(0,first);const han=[...prefix.matchAll(/\p{Script=Han}/gu)].at(-1);
  if(han)value=raw.slice(han.index!+han[0].length);
  value=value.replace(/\p{Script=Han}+/gu,' ');
 }
 return value.replace(/^[^\p{L}\p{N}]+/u,'').replace(/\s+/g,' ').trim()||raw;
}
export function indexYear(entry:Entry):number|undefined {const match=entry.date?.match(/(?:1|2)\d{3}/);return match?Number(match[0]):undefined;}
export function indexGroup(entry:Entry,key:IndexSortKey):string {
 if(key==='year')return String(indexYear(entry)??'Undated');
 if(key==='type')return {work:'Works',project:'Projects',publication:'Publications',note:'Notes'}[entry.type];
 const first=Array.from(indexSortTitle(entry))[0]||'#';
 if(/\p{Script=Latin}/u.test(first))return [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].reverse().find(letter=>titles.compare(first,letter)>=0)||'A';
 return /\d/.test(first)?'0–9':'#';
}
export function sortIndexEntries(entries: Entry[], sort: IndexSort | null): Entry[] {
 if(!sort)return entries;
 const direction=sort.direction==='ascending'?1:-1;
 return [...entries].sort((a,b)=>{
  if(sort.key==='year'){
   const first=indexYear(a),second=indexYear(b);
   if(first===undefined||second===undefined){if(first!==second)return first===undefined?1:-1;}
   else if(first!==second)return (first-second)*direction;
  }else if(sort.key==='type'){const comparison=titles.compare(a.type,b.type);if(comparison)return comparison*direction;}
  return titles.compare(indexSortTitle(a),indexSortTitle(b))*(sort.key==='title'?direction:1);
 });
}
