import {chineseText} from '../services/chineseText';
import {IndexMasonryItem} from './IndexMasonryItem';
import {IndexSortMenu} from './IndexSortMenu';
import {useReducedMotion} from '../services/useReducedMotion';
import React,{useState,useMemo,useEffect,useCallback,useRef} from 'react';
import {AnimatePresence,motion} from 'motion/react';
import {List,LayoutGrid,ChevronDown,Search} from 'lucide-react';
import {ArtworkImage} from './ArtworkImage';
import {EntryTitle} from './EntryTitle';
import {SubjectTag} from './SubjectTag';
import {IconButton} from './IconButton';
import {IndexCardSubjects} from './IndexCardSubjects';
import {IndexFilterSheet} from './IndexFilterSheet';
import {IndexFilterDropdown} from './IndexFilterDropdown';
import {routePath} from '../services/routes';
import {getEntryBlocks} from '../services/blockUtils';
import {entryTags,tagCounts} from '../services/canonicalTags';
import {formattedTextToSpokenText,renderFormattedText} from '../services/formatting';
import {sortIndexEntries,indexGroup,DEFAULT_INDEX_SORT,type IndexSort,type IndexSortKey} from '../services/indexSorting';
import {filterIndexEntries,readIndexFilters,indexFilterQuery,INDEX_TYPES,normaliseIndexTypes,subjectKey,type IndexFilters} from '../services/indexFilters';
import {useStickyHeight} from '../services/useStickyHeight';
import {DEFAULT_INDEX} from '../data/siteContent';
import type {Entry,EntryType,Tag,IndexContent} from '../types';
export interface IndexViewState {searchQuery:string;selectedType?:'all'|EntryType;selectedTypes?:EntryType[];displayMode:'directory'|'cards';sort:IndexSort|null;subjectIds?:string[];}
interface Props {state?:IndexViewState;onStateChange?:(state:IndexViewState)=>void;entries:Entry[];indexContent?:IndexContent;tags?:Tag[];onSelectEntry:(slug:string)=>void;selectedSubject?:string|null;onClearSubjectFilter?:()=>void;onFilterBySubject?:(subject:string)=>void;onSelectTag?:(id:string)=>void;initialType?:'all'|EntryType;}
const TYPE_COLOUR:Record<EntryType,string>={project:'#e9edf0',work:'#ededed',publication:'#efede7',note:'#eee9ed'};
export const IndexView:React.FC<Props>=({entries,tags=[],indexContent=DEFAULT_INDEX,onSelectEntry,state,onStateChange,selectedSubject,initialType='all'})=>{
 const reduced=useReducedMotion();
 const controlsRef=useStickyHeight<HTMLDivElement>('--index-controls-height');
 const [filters,setFilters]=useState<IndexFilters>(()=>typeof window!=='undefined'?readIndexFilters(window.location.search,tags):{searchQuery:state?.searchQuery||'',selectedTypes:normaliseIndexTypes(state?.selectedTypes||[state?.selectedType||initialType]),subjectIds:state?.subjectIds||[],sort:state?.sort||DEFAULT_INDEX_SORT});
 const [displayMode,setDisplayMode]=useState<'directory'|'cards'>(state?.displayMode||'directory');
 const [sheetOpen,setSheetOpen]=useState(false);
 const indexRef=useRef<HTMLDivElement>(null);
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
 const selectedSubjectKeys=new Set(tags.filter(tag=>filters.subjectIds.includes(tag.id)).map(subjectKey));
 const selectedRowSubjectIds=tags.filter(tag=>selectedSubjectKeys.has(subjectKey(tag))).map(tag=>tag.id);
 const toggleSubject=(tag:Tag)=>update({subjectIds:selectedSubjectKeys.has(subjectKey(tag))?filters.subjectIds.filter(id=>{const assigned=tags.find(item=>item.id===id);return assigned&&subjectKey(assigned)!==subjectKey(tag);}):[...filters.subjectIds,tag.id]});
 const toggleSubjectId=(id:string)=>{const tag=tags.find(item=>item.id===id);if(tag)toggleSubject(tag);};
 const toggleType=(type:EntryType)=>update({selectedTypes:normaliseIndexTypes(filters.selectedTypes.includes(type)?filters.selectedTypes.filter(value=>value!==type):[...filters.selectedTypes,type])});
 const subjectClick=(event:React.MouseEvent<HTMLAnchorElement|HTMLButtonElement>,tag:Tag)=>{if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;event.preventDefault();event.stopPropagation();toggleSubject(tag);};
 const changeSort=(key:IndexSortKey,toggle=false)=>update({sort:{key,direction:toggle&&filters.sort.key===key?(filters.sort.direction==='ascending'?'descending':'ascending'):key==='year'?'descending':'ascending'}});
 const followEntry=(event:React.MouseEvent<HTMLAnchorElement>,slug:string)=>{if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;event.preventDefault();onSelectEntry(slug);};
 const availableTags=useMemo(()=>tagCounts(entries,tags).sort((a,b)=>Array.from(b.label).length-Array.from(a.label).length||a.label.localeCompare(b.label)),[entries,tags]);
 const filtered=useMemo(()=>filterIndexEntries(entries,tags,filters),[entries,tags,filters]);
 const sorted=useMemo(()=>sortIndexEntries(filtered,filters.sort),[filtered,filters.sort]);
 const sortKey=`${filters.sort.key}-${filters.sort.direction}`;
 const clearSubjects=()=>update({subjectIds:[]});
 const clearTypes=()=>update({selectedTypes:[]});
 const clearAll=()=>update({selectedTypes:[],subjectIds:[]});
 const focusFilter=(kind:'type'|'subjects')=>{
  const prefix=window.matchMedia('(min-width:860px)').matches?(displayMode==='directory'?'.index-directory':'.index-compact-desktop'):null;
  indexRef.current?.querySelector<HTMLButtonElement>(prefix?`${prefix} [aria-label^="Filter by ${kind}"]`:'.index-phone-filter')?.focus();
 };
 const intro=indexContent.description.replace(/^An evolving index\s*:?\s*/i,'');
 const subjectOptions=availableTags.map(tag=>({value:tag.id,label:tag.label,count:tag.count}));
 const subjectValues=availableTags.filter(tag=>selectedSubjectKeys.has(subjectKey(tag))).map(tag=>tag.id);
 const activeCount=filters.selectedTypes.length+selectedSubjectKeys.size;
 const visualCount=<AnimatePresence initial={false} mode="wait"><motion.span key={filtered.length} initial={reduced?false:{opacity:0}} animate={{opacity:1}} exit={{opacity:reduced?1:0}} transition={{duration:reduced?0:.06}}>{filtered.length}</motion.span></AnimatePresence>;
 const count=<span className="sr-only" role="status" aria-live="polite" aria-atomic="true">{filtered.length} matching {filtered.length===1?'entry':'entries'}</span>;
 const typeFilter=(header=false)=><IndexFilterDropdown label="Type" options={INDEX_TYPES} selected={filters.selectedTypes} onToggle={value=>toggleType(value as EntryType)} onClear={clearTypes} sortAction={header?{label:`Sort by type${filters.sort.key==='type'?(filters.sort.direction==='ascending'?' ↑':' ↓'):''}`,onClick:()=>changeSort('type',true)}:undefined}/>;
 const subjectFilter=(header=false)=><IndexFilterDropdown label="Subjects" options={subjectOptions} selected={subjectValues} onToggle={toggleSubjectId} onClear={clearSubjects} align={header?'end':'start'}/>;
 const viewToggle=<div role="group" aria-label="Index view" className="index-view-toggle"><IconButton tooltip={false} label="Directory view" aria-pressed={displayMode==='directory'} onClick={()=>setDisplayMode('directory')}><List size={18} strokeWidth={1.5} aria-hidden="true"/></IconButton><IconButton tooltip={false} label="Tiles view" aria-pressed={displayMode==='cards'} onClick={()=>setDisplayMode('cards')}><LayoutGrid size={18} strokeWidth={1.5} aria-hidden="true"/></IconButton></div>;
 const title=(entry:Entry)=><><EntryTitle inline entry={entry} primaryClassName="font-editorial" chineseClassName="font-editorial"/>{entry.isDevelopingWork&&<small className="index-study-label"> [study / fragment]</small>}{entry.unlisted&&<small className="index-study-label"> [unlisted]</small>}</>;
 const subjects=(entry:Entry,maxVisible=Infinity)=><IndexCardSubjects subjects={entryTags(entry,tags)} selectedIds={selectedRowSubjectIds} maxVisible={maxVisible} entryTitle={formattedTextToSpokenText(entry.title)} entrySlug={entry.slug} onEntryClick={event=>followEntry(event,entry.slug)} onSubjectClick={subjectClick}/>;
 const header=(key:IndexSortKey,label:string)=><button type="button" onClick={()=>changeSort(key,true)} aria-label={`Sort by ${label.toLowerCase()}${key==='title'?`, ${filtered.length} matching entries`:''}${filters.sort.key===key?`, currently ${filters.sort.direction}`:''}`}>{label}{key==='title'&&<> ({visualCount})</>}<span aria-hidden="true"> {filters.sort.key===key?(filters.sort.direction==='ascending'?'↑':'↓'):'↕'}</span></button>;
 const directoryRows=sorted.map((entry,index)=><motion.tr key={entry.id} className="index-directory-row" initial={false} animate={{opacity:1}} exit={{opacity:reduced?1:0}} transition={{duration:reduced?0:.12}}>
  <td className="index-row-title">{(index===0||indexGroup(sorted[index-1],filters.sort.key)!==indexGroup(entry,filters.sort.key))&&<span className="index-group-label">{indexGroup(entry,filters.sort.key)}</span>}<a href={routePath('entry/'+entry.slug)} onClick={event=>followEntry(event,entry.slug)} className="index-entry-link">{title(entry)}</a></td>
  <td className="index-year">{entry.date||''}</td>
  <td className="index-type">{entry.type}</td><td className="index-medium">{chineseText(entry.medium||'')}</td><td className="index-row-subjects">{subjects(entry,2)}</td>
 </motion.tr>);
 return <div ref={indexRef} className="index-refinement site-container py-8 sm:py-12">
  <div ref={controlsRef} className="index-controls index-header-controls" data-display={displayMode}>
   <h1 className="sr-only">Index</h1><div className="index-intro"><p>{renderFormattedText(indexContent.title.replace(/:$/,'')||'An evolving index',{allEntries:entries,onSelectEntry})}<span aria-hidden="true"> · </span><span className="index-intro-copy">{renderFormattedText(intro,{allEntries:entries,onSelectEntry})}</span></p></div>
   <label className="index-search-field"><input className="index-visible-search" type="search" aria-label="Search the index" placeholder="search the index" value={filters.searchQuery} onChange={event=>update({searchQuery:event.target.value},true)}/><Search className="index-search-icon" size={18} strokeWidth={1.5} aria-hidden="true"/></label>
   <div className="index-header-view">{viewToggle}</div>
   <div className="index-compact-controls">
    <div className="index-compact-desktop">{typeFilter()}{subjectFilter()}</div>
    <button type="button" className="index-phone-filter" aria-haspopup="dialog" aria-expanded={sheetOpen} onClick={()=>setSheetOpen(true)}>Filters{activeCount?` (${activeCount})`:''}<ChevronDown size={14} strokeWidth={1.5} aria-hidden="true"/></button>
    <span className="index-compact-count">{visualCount} {filtered.length===1?'entry':'entries'}</span>
    {displayMode==='cards'&&<IndexSortMenu value={filters.sort.key} onChange={changeSort}/>}
   </div>{count}
   {!!activeCount&&<div className="index-active-subjects index-active-filters" aria-label="Active filters">
    {INDEX_TYPES.filter(type=>filters.selectedTypes.includes(type.value)).map(type=><button key={type.value} type="button" className="index-type-chip" aria-label={`Remove type filter: ${type.label}`} onClick={()=>{toggleType(type.value);focusFilter('type');}}>{type.label}<span aria-hidden="true"> ×</span></button>)}
    {tags.filter(tag=>filters.subjectIds.includes(tag.id)).map(tag=><SubjectTag key={tag.id} tag={tag} selected removable onClick={()=>{toggleSubject(tag);focusFilter('subjects');}}/>)}
    <button type="button" className="index-clear-subjects" onClick={()=>{clearAll();focusFilter('type');}}>Clear filters</button>
   </div>}
  </div>
  {displayMode==='directory'?<>
   <div className="index-desktop-directory" data-sort={filters.sort.key}><table className="index-directory"><colgroup><col/><col className="col-year"/><col className="col-type"/><col className="col-medium"/><col className="col-subjects"/></colgroup><thead><tr><th aria-sort={filters.sort.key==='title'?filters.sort.direction:'none'}>{header('title','Title')}</th><th aria-sort={filters.sort.key==='year'?filters.sort.direction:'none'}>{header('year','Year')}</th><th aria-sort={filters.sort.key==='type'?filters.sort.direction:'none'}>{typeFilter(true)}</th><th>Medium</th><th>{subjectFilter(true)}</th></tr></thead>
    <AnimatePresence initial={false} mode="wait"><motion.tbody key={sortKey} initial={reduced?false:{opacity:0}} animate={{opacity:1}} exit={{opacity:reduced?1:0}} transition={{duration:reduced?0:.09}}><AnimatePresence initial={false}>{directoryRows}</AnimatePresence></motion.tbody></AnimatePresence>
   </table></div>
   <AnimatePresence initial={false} mode="wait"><motion.ul className="index-mobile-directory" key={sortKey} initial={reduced?false:{opacity:0}} animate={{opacity:1}} exit={{opacity:reduced?1:0}} transition={{duration:reduced?0:.09}}><AnimatePresence initial={false}>{sorted.map(entry=><motion.li key={entry.id} initial={false} animate={{opacity:1}} exit={{opacity:reduced?1:0}} transition={{duration:reduced?0:.12}}><div className="index-mobile-title-row"><a className="index-entry-link" href={routePath('entry/'+entry.slug)} onClick={event=>followEntry(event,entry.slug)}>{title(entry)}</a><span className="index-year">{entry.date||''}</span></div><p className="index-mobile-meta"><span className="index-type">{entry.type}</span>{entry.medium?<> · {chineseText(entry.medium)}</>:''}</p></motion.li>)}</AnimatePresence></motion.ul></AnimatePresence>
  </>:<AnimatePresence initial={false} mode="wait"><motion.div key={sortKey} className="index-card-grid index-natural-grid index-masonry" initial={reduced?false:{opacity:0}} animate={{opacity:1}} exit={{opacity:reduced?1:0}} transition={{duration:reduced?0:.09}}><AnimatePresence initial={false}>{sorted.map((entry,index)=>{
   const image=getEntryBlocks(entry).flatMap(block=>block.type==='image_gallery'?block.images:[]).find(image=>image.url);
   return <IndexMasonryItem key={entry.id}><motion.article data-entry-type={entry.type} style={{'--entry-hover':TYPE_COLOUR[entry.type]} as React.CSSProperties} initial={false} animate={{opacity:1}} exit={{opacity:reduced?1:0}} transition={{duration:reduced?0:.12}}>
    <div className={`index-tile-image ${image?'':'index-type-card'}`}>{image?<ArtworkImage thumbnail src={image.url} alt={formattedTextToSpokenText(image.alt||image.caption||entry.title)} loading={index<3?'eager':'lazy'} sizes="(min-width: 1280px) 390px, (min-width: 860px) 30vw, calc(100vw - 40px)" className="block w-full h-auto"/>:<h3 className="index-type-title"><a className="index-entry-link" href={routePath('entry/'+entry.slug)} onClick={event=>followEntry(event,entry.slug)}>{title(entry)}</a></h3>}</div>
    <div className="index-tile-copy">{image&&<h3 className="index-tile-title"><a className="index-entry-link" href={routePath('entry/'+entry.slug)} onClick={event=>followEntry(event,entry.slug)}>{title(entry)}</a></h3>}<p className="index-tile-meta"><span className="index-type">{entry.type}</span>{entry.date?` · ${entry.date}`:''}</p><div className="index-tile-subjects">{subjects(entry)}</div></div>
   </motion.article></IndexMasonryItem>;
  })}</AnimatePresence></motion.div></AnimatePresence>}
  {!filtered.length&&<p className="index-no-results" role="status">No entries found matching the current filters.</p>}
  <IndexFilterSheet open={sheetOpen} onClose={closeSheet} onClear={clearAll} tags={availableTags} selected={subjectValues} selectedTypes={filters.selectedTypes} onToggleType={toggleType} onToggle={toggleSubject} sort={filters.sort.key} onSort={changeSort} count={filtered.length}/>
 </div>;
};
