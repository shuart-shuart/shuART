import type {Entry,EntryType,Tag} from '../types';
import {entryBodyText} from './blockUtils';
import {entryTags} from './canonicalTags';
import {formattedTextToPlainText} from './formatting';
import {DEFAULT_INDEX_SORT,type IndexSort} from './indexSorting';
export const INDEX_TYPES=[{value:'work',label:'work'},{value:'project',label:'project'},{value:'publication',label:'publication'},{value:'note',label:'note'}] as const;
export interface IndexFilters {searchQuery:string;selectedTypes:EntryType[];subjectIds:string[];sort:IndexSort;}
export const subjectSlug=(tag:Pick<Tag,'label'|'id'>)=>tag.label.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'')||tag.id;
export const subjectKey=(tag:Pick<Tag,'label'>)=>tag.label.trim().toLocaleLowerCase();
export function normaliseIndexTypes(values:readonly string[]):EntryType[]{return INDEX_TYPES.filter(type=>values.includes(type.value)).map(type=>type.value);}
export function readIndexFilters(search:string,tags:Tag[]):IndexFilters {
 const params=new URLSearchParams(search);const sort=params.get('sort');
 const subjectIds=[...new Set(params.getAll('subject').flatMap(value=>{const tag=tags.find(t=>subjectSlug(t)===value||t.id===value||t.label===value);return tag?[tag.id]:[];}))];
 const key=sort==='title'||sort==='type'?sort:'year';
 return {searchQuery:params.get('q')||'',selectedTypes:normaliseIndexTypes(params.getAll('type').flatMap(value=>value.split(','))),subjectIds,sort:{key,direction:params.get('direction')==='descending'?'descending':params.get('direction')==='ascending'?'ascending':key==='year'?'descending':'ascending'}};
}
export function indexFilterQuery(search:string,filters:IndexFilters,tags:Tag[]):string {
 const params=new URLSearchParams(search);for(const name of ['q','type','subject','sort','direction'])params.delete(name);
 if(filters.searchQuery)params.set('q',filters.searchQuery);
 for(const type of normaliseIndexTypes(filters.selectedTypes))params.append('type',type);
 for(const id of filters.subjectIds){const tag=tags.find(t=>t.id===id);if(tag)params.append('subject',subjectSlug(tag));}
 if(filters.sort.key!==DEFAULT_INDEX_SORT.key)params.set('sort',filters.sort.key);
 if(filters.sort.direction!==(filters.sort.key==='year'?'descending':'ascending'))params.set('direction',filters.sort.direction);
 return params.size?'?'+params.toString():'';
}
export function filterIndexEntries(entries:Entry[],tags:Tag[],filters:IndexFilters):Entry[]{
 const normalise=(value:string)=>value.replace(/[\u200B-\u200D\uFEFF]/g,'').replace(/\s+/gu,' ').trim().toLocaleLowerCase();
 const query=normalise(filters.searchQuery);
 const subjects=new Set(tags.filter(tag=>filters.subjectIds.includes(tag.id)).map(subjectKey));
 return entries.filter(entry=>{
  if(filters.selectedTypes.length&&!filters.selectedTypes.includes(entry.type))return false;
  const assigned=entryTags(entry,tags);
  if(subjects.size&&!assigned.some(t=>subjects.has(subjectKey(t))))return false;
  return !query||[entry.title,entry.titleZh,entry.shortDescription,entryBodyText(entry),entry.medium,...assigned.map(t=>t.label),...(entry.subjects||[])].some(value=>normalise(value||'').includes(query)||normalise(formattedTextToPlainText(value)).includes(query));
 });
}
