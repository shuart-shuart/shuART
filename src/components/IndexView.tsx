import {IndexMasonryItem} from './IndexMasonryItem';
import {IndexSortMenu} from './IndexSortMenu';
import {useReducedMotion} from '../services/useReducedMotion';
import React,{useState,useMemo,useEffect,useCallback,useId,useRef} from 'react';
import {AnimatePresence,motion} from 'motion/react';
import {List,LayoutGrid,ChevronDown,Search} from 'lucide-react';
import {ArtworkImage} from './ArtworkImage';
import {EntryTitle} from './EntryTitle';
import {SubjectTag} from './SubjectTag';
import {IconButton} from './IconButton';
import {IndexCardSubjects} from './IndexCardSubjects';
import {IndexFilterSheet} from './IndexFilterSheet';
import {IndexSubjectDisclosure} from './IndexSubjectDisclosure';
import {routePath} from '../services/routes';
import {getEntryBlocks} from '../services/blockUtils';
import {entryTags,tagCounts} from '../services/canonicalTags';
import {formattedTextToPlainText,renderFormattedText} from '../services/formatting';
import {sortIndexEntries,DEFAULT_INDEX_SORT,type IndexSort,type IndexSortKey} from '../services/indexSorting';
import {filterIndexEntries,readIndexFilters,indexFilterQuery,type IndexFilters} from '../services/indexFilters';
import {useStickyHeight} from '../services/useStickyHeight';
import {DEFAULT_INDEX} from '../data/siteContent';
import type {Entry,EntryType,Tag,IndexContent} from '../types';
export interface IndexViewState {searchQuery:string;selectedType:'all'|EntryType;displayMode:'directory'|'cards';sort:IndexSort|null;subjectIds?:string[];}
interface Props {state?:IndexViewState;onStateChange?:(state:IndexViewState)=>void;entries:Entry[];indexContent?:IndexContent;tags?:Tag[];onSelectEntry:(slug:string)=>void;selectedSubject?:string|null;onClearSubjectFilter?:()=>void;onFilterBySubject?:(subject:string)=>void;onSelectTag?:(id:string)=>void;initialType?:'all'|EntryType;}
const TYPES=[{value:'all',label:'All'},{value:'work',label:'Works'},{value:'project',label:'Projects'},{value:'publication',label:'Publications'},{value:'note',label:'Notes'}] as const;
const TYPE_COLOUR:Record<EntryType,string>={project:'#e9edf0',work:'#ededed',publication:'#efede7',note:'#eee9ed'};
export const IndexView:React.FC<Props>=({entries,tags=[],indexContent=DEFAULT_INDEX,onSelectEntry,state,onStateChange,selectedSubject,initialType='all'})=>{
 const reduced=useReducedMotion();
 const controlsRef=useStickyHeight<HTMLDivElement>('--index-controls-height');
 const [filters,setFilters]=useState<IndexFilters>(()=>typeof window!=='undefined'?readIndexFilters(window.location.search,tags):{searchQuery:state?.searchQuery||'',selectedType:state?.selectedType||initialType,subjectIds:state?.subjectIds||[],sort:state?.sort||DEFAULT_INDEX_SORT});
 const [displayMode,setDisplayMode]=useState<'directory'|'cards'>(state?.displayMode||'directory');
 const [sheetOpen,setSheetOpen]=useState(false);
 const [subjectsOpen,setSubjectsOpen]=useState(false);
 const subjectPanelId=useId();
 const subjectTriggerRef=useRef<HTMLButtonElement>(null);
 const mobileSubjectTriggerRef=useRef<HTMLButtonElement>(null);
 const closeSheet=useCallback(()=>setSheetOpen(false),[]);
 useEffect(()=>{
  const media=window.matchMedia('(min-width:860px)');
  const closeOnDesktop=()=>{if(media.matches)setSheetOpen(false);};
  media.addEventListener('change',closeOnDesktop);
  return ()=>media.removeEventListener('change',closeOnDesktop);
 },[]);
 useEffect(()=>{
  const restore=()=>setFilters(readIndexFilters(window.location.search,tags));
  window.addEventListener('popstate',restore);return ()=>window.removeEventListener('popstate',restore);
 },[tags]);
 useEffect(()=>{if(selectedSubject){const tag=tags.find(t=>t.id===selectedSubject||t.label===selectedSubject);if(tag)setFilters(current=>({...current,subjectIds:[tag.id]}));}},[selectedSubject,tags]);
 useEffect(()=>{onStateChange?.({...filters,displayMode});},[filters,displayMode,onStateChange]);
 const update=(patch:Partial<IndexFilters>,replace=false)=>{
  const next={...filters,...patch};setFilters(next);
  const url=window.location.pathname+indexFilterQuery(window.location.search,next,tags)+window.location.hash;
  if(url!==window.location.pathname+window.location.search+window.location.hash){
   window.history.replaceState({...window.history.state,archiveScroll:[window.scrollX,window.scrollY]},'',window.location.href);
   window.history[replace?'replaceState':'pushState']({...window.history.state},'',url);
  }
 };
 const toggleSubject=(tag:Tag)=>update({subjectIds:filters.subjectIds.includes(tag.id)?filters.subjectIds.filter(id=>id!==tag.id):[...filters.subjectIds,tag.id]});
 const subjectClick=(event:React.MouseEvent<HTMLAnchorElement|HTMLButtonElement>,tag:Tag)=>{if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;event.preventDefault();event.stopPropagation();toggleSubject(tag);};
 const changeSort=(key:IndexSortKey,toggle=false)=>update({sort:{key,direction:toggle&&filters.sort.key===key?(filters.sort.direction==='ascending'?'descending':'ascending'):key==='year'?'descending':'ascending'}});
 const followEntry=(event:React.MouseEvent<HTMLAnchorElement>,slug:string)=>{if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;event.preventDefault();onSelectEntry(slug);};
 const availableTags=useMemo(()=>tagCounts(entries,tags).sort((a,b)=>Array.from(b.label).length-Array.from(a.label).length||a.label.localeCompare(b.label)),[entries,tags]);
 const filtered=useMemo(()=>filterIndexEntries(entries,tags,filters),[entries,tags,filters]);
 const sorted=useMemo(()=>sortIndexEntries(filtered,filters.sort),[filtered,filters.sort]);
 const sortKey=`${filters.sort.key}-${filters.sort.direction}`;
 const clearAll=()=>update({subjectIds:[]});
 const focusSubjectTrigger=()=>{(window.matchMedia('(min-width:860px)').matches?subjectTriggerRef:mobileSubjectTriggerRef).current?.focus();};
 const intro=indexContent.description.replace(/^An evolving index\s*:?\s*/i,'');
 const subjectLabel=`Subjects${filters.subjectIds.length?` (${filters.subjectIds.length})`:''}`;
 const subjectTrigger=<>
  <button ref={subjectTriggerRef} type="button" className="index-subjects-trigger index-subjects-desktop-trigger" aria-expanded={subjectsOpen} aria-controls={subjectPanelId} onClick={()=>setSubjectsOpen(open=>!open)}><span>{subjectLabel}</span><ChevronDown size={14} strokeWidth={1.5} aria-hidden="true"/></button>
  <button ref={mobileSubjectTriggerRef} type="button" className="index-subjects-trigger index-subjects-mobile-trigger" aria-haspopup="dialog" aria-expanded={sheetOpen} onClick={()=>setSheetOpen(true)}><span>{subjectLabel}</span><ChevronDown size={14} strokeWidth={1.5} aria-hidden="true"/></button>
 </>;
 const count=<span className="sr-only" role="status" aria-live="polite" aria-atomic="true">{filtered.length} {filtered.length===1?'entry':'entries'}</span>;
 const viewToggle=<div role="group" aria-label="Index view" className="index-view-toggle"><IconButton label="Directory view" aria-pressed={displayMode==='directory'} onClick={()=>setDisplayMode('directory')}><List size={18} strokeWidth={1.5} aria-hidden="true"/></IconButton><IconButton label="Tiles view" aria-pressed={displayMode==='cards'} onClick={()=>setDisplayMode('cards')}><LayoutGrid size={18} strokeWidth={1.5} aria-hidden="true"/></IconButton></div>;
 const title=(entry:Entry)=><><EntryTitle inline entry={entry} primaryClassName="font-editorial" chineseClassName="font-editorial"/>{entry.isDevelopingWork&&<small className="index-study-label"> [study / fragment]</small>}</>;
 const subjects=(entry:Entry,maxVisible=Infinity)=><IndexCardSubjects subjects={entryTags(entry,tags)} maxVisible={maxVisible} entryTitle={formattedTextToPlainText(entry.title)} entrySlug={entry.slug} onEntryClick={event=>followEntry(event,entry.slug)} onSubjectClick={subjectClick}/>;
 const header=(key:IndexSortKey,label:string)=><button type="button" onClick={()=>changeSort(key,true)} aria-label={`Sort by ${label.toLowerCase()}${filters.sort.key===key?`, currently ${filters.sort.direction}`:''}`}>{label}<span aria-hidden="true"> {filters.sort.key===key?(filters.sort.direction==='ascending'?'↑':'↓'):'↕'}</span></button>;
 const directoryRows=sorted.map(entry=><motion.tr key={entry.id} className="index-directory-row" initial={false} animate={{opacity:1}} exit={{opacity:reduced?1:0}} transition={{duration:reduced?0:.12}}>
  <td className="index-row-title"><a href={routePath('entry/'+entry.slug)} onClick={event=>followEntry(event,entry.slug)} className="index-entry-link"><span className="index-title-upright">{title(entry)}</span><span className="index-title-italic" aria-hidden="true">{title(entry)}</span></a></td>
  <td className="index-year">{entry.date||'—'}</td>
  <td className="index-type">{entry.type}</td><td className="index-medium">{entry.medium||entry.shortDescription||'—'}</td><td className="index-row-subjects">{subjects(entry)}</td>
 </motion.tr>);
 return <div className="index-refinement max-w-7xl mx-auto px-5 sm:px-8 py-8 sm:py-12">
  <div className="index-intro"><h1>{renderFormattedText(indexContent.title.replace(/:$/,'')||'An evolving index',{allEntries:entries,onSelectEntry})}<span aria-hidden="true"> · </span><span className="index-intro-copy">{renderFormattedText(intro,{allEntries:entries,onSelectEntry})}</span></h1></div>
  <div ref={controlsRef} className="index-controls">
   <div className="index-control-bar">
    <label className="index-search-field"><input className="index-visible-search" type="search" aria-label="Search entries" placeholder="Search the archive" value={filters.searchQuery} onChange={event=>update({searchQuery:event.target.value},true)}/><Search className="index-search-icon" size={18} strokeWidth={1.5} aria-hidden="true"/></label>
    <div className="index-filter-group"><div className="index-type-tabs" role="group" aria-label="Filter by type">{TYPES.map(type=>{const active=filters.selectedType===type.value;return <button key={type.value} type="button" aria-label={`${type.label}${active?` (${filtered.length})`:''}`} aria-pressed={active} onClick={()=>update({selectedType:type.value})}>{type.label}{active&&<span className="index-type-count" aria-hidden="true"> ({filtered.length})</span>}</button>;})}</div><div className="index-subject-control">{subjectTrigger}</div></div>{count}
    <div className="index-control-actions"><div className="index-sort-and-view">{displayMode==='cards'&&<IndexSortMenu value={filters.sort.key} onChange={changeSort}/>}{viewToggle}</div></div>
   </div>
   {!!filters.subjectIds.length&&<div className="index-active-subjects" aria-label="Active subject filters">{filters.subjectIds.map(id=>tags.find(tag=>tag.id===id)).filter((tag):tag is Tag=>!!tag).map(tag=><SubjectTag key={tag.id} tag={tag} selected removable onClick={()=>{toggleSubject(tag);focusSubjectTrigger();}}/>)}<button type="button" className="index-clear-subjects" onClick={()=>{clearAll();focusSubjectTrigger();}}>Clear subjects</button></div>}
  </div>
  <IndexSubjectDisclosure id={subjectPanelId} open={subjectsOpen} tags={availableTags} selected={filters.subjectIds} onToggle={toggleSubject}/>
  {displayMode==='directory'?<>
   <div className="index-desktop-directory" data-sort={filters.sort.key}><table className="index-directory"><colgroup><col/><col className="col-year"/><col className="col-type"/><col className="col-medium"/><col className="col-subjects"/></colgroup><thead><tr><th aria-sort={filters.sort.key==='title'?filters.sort.direction:'none'}>{header('title','Title')}</th><th aria-sort={filters.sort.key==='year'?filters.sort.direction:'none'}>{header('year','Year')}</th><th aria-sort={filters.sort.key==='type'?filters.sort.direction:'none'}>{header('type','Type')}</th><th>Medium</th><th>Subjects</th></tr></thead>
    <AnimatePresence initial={false} mode="wait"><motion.tbody key={sortKey} initial={reduced?false:{opacity:0}} animate={{opacity:1}} exit={{opacity:reduced?1:0}} transition={{duration:reduced?0:.09}}><AnimatePresence initial={false}>{directoryRows}</AnimatePresence></motion.tbody></AnimatePresence>
   </table></div>
   <AnimatePresence initial={false} mode="wait"><motion.ul className="index-mobile-directory" key={sortKey} initial={reduced?false:{opacity:0}} animate={{opacity:1}} exit={{opacity:reduced?1:0}} transition={{duration:reduced?0:.09}}><AnimatePresence initial={false}>{sorted.map(entry=><motion.li key={entry.id} initial={false} animate={{opacity:1}} exit={{opacity:reduced?1:0}} transition={{duration:reduced?0:.12}}><div className="index-mobile-title-row"><a className="index-entry-link" href={routePath('entry/'+entry.slug)} onClick={event=>followEntry(event,entry.slug)}>{title(entry)}</a><span className="index-year">{entry.date||'—'}</span></div><p className="index-mobile-meta"><span className="index-type">{entry.type}</span>{' · '}{entry.medium||'—'}</p></motion.li>)}</AnimatePresence></motion.ul></AnimatePresence>
  </>:<AnimatePresence initial={false} mode="wait"><motion.div key={sortKey} className="index-card-grid index-natural-grid index-masonry" initial={reduced?false:{opacity:0}} animate={{opacity:1}} exit={{opacity:reduced?1:0}} transition={{duration:reduced?0:.09}}><AnimatePresence initial={false}>{sorted.map((entry,index)=>{
   const image=getEntryBlocks(entry).flatMap(block=>block.type==='image_gallery'?block.images:[]).find(image=>image.url);
   return <IndexMasonryItem key={entry.id}><motion.article data-entry-type={entry.type} style={{'--entry-hover':TYPE_COLOUR[entry.type]} as React.CSSProperties} initial={false} animate={{opacity:1}} exit={{opacity:reduced?1:0}} transition={{duration:reduced?0:.12}}>
    <div className={`index-tile-image ${image?'':'index-type-card'}`}>{image?<ArtworkImage thumbnail src={image.url} alt={formattedTextToPlainText(image.alt||image.caption||entry.title)} loading={index<3?'eager':'lazy'} sizes="(min-width: 1280px) 390px, (min-width: 860px) 30vw, 45vw" className="block w-full h-auto"/>:<h3 className="index-type-title"><a className="index-entry-link" href={routePath('entry/'+entry.slug)} onClick={event=>followEntry(event,entry.slug)}>{title(entry)}</a></h3>}</div>
    <div className="index-tile-copy">{image&&<h3 className="index-tile-title"><a className="index-entry-link" href={routePath('entry/'+entry.slug)} onClick={event=>followEntry(event,entry.slug)}>{title(entry)}</a></h3>}<p className="index-tile-meta"><span className="index-type">{entry.type}</span>{entry.date?` · ${entry.date}`:''}</p><div className="index-tile-subjects">{subjects(entry)}</div></div>
   </motion.article></IndexMasonryItem>;
  })}</AnimatePresence></motion.div></AnimatePresence>}
  {!filtered.length&&<p className="index-no-results" role="status">No entries found matching the current filters.</p>}
  <IndexFilterSheet open={sheetOpen} onClose={closeSheet} onClear={clearAll} tags={availableTags} selected={filters.subjectIds} onToggle={toggleSubject} sort={filters.sort.key} onSort={changeSort} count={filtered.length}/>
 </div>;
};
