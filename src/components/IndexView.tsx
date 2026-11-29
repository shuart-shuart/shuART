import {useReducedMotion} from '../services/useReducedMotion';
import React,{useState,useMemo,useEffect,useCallback} from 'react';
import {AnimatePresence,motion} from 'motion/react';
import {List,LayoutGrid,ChevronDown} from 'lucide-react';
import {ArtworkImage} from './ArtworkImage';
import {EntryTitle} from './EntryTitle';
import {SubjectTag} from './SubjectTag';
import {IconButton} from './IconButton';
import {IndexCardSubjects} from './IndexCardSubjects';
import {IndexFilterSheet} from './IndexFilterSheet';
import {routePath} from '../services/routes';
import {getEntryBlocks} from '../services/blockUtils';
import {entryTags,tagCounts} from '../services/canonicalTags';
import {formattedTextToPlainText,renderFormattedText} from '../services/formatting';
import {sortIndexEntries,indexGroup,DEFAULT_INDEX_SORT,type IndexSort,type IndexSortKey} from '../services/indexSorting';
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
 const [displayMode,setDisplayMode]=useState<'directory'|'cards'>(state?.displayMode||'cards');
 const [subjectsOpen,setSubjectsOpen]=useState(true);
 const [sheetOpen,setSheetOpen]=useState(false);
 const closeSheet=useCallback(()=>setSheetOpen(false),[]);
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
 const clearAll=()=>update({searchQuery:'',selectedType:'all',subjectIds:[],sort:DEFAULT_INDEX_SORT});
 const intro=/^An evolving index:/i.test(indexContent.description)?indexContent.description:`An evolving index: ${indexContent.description}`;
 const count=<span className="index-entry-count" role="status" aria-live="polite" aria-atomic="true"><span className="sr-only">{filtered.length} {filtered.length===1?'entry':'entries'}</span><span className="index-count-visual" aria-hidden="true"><AnimatePresence initial={false} mode="popLayout"><motion.span key={filtered.length} initial={reduced?false:{opacity:0}} animate={{opacity:1}} exit={{opacity:reduced?1:0}} transition={{duration:reduced?0:.08}}>{filtered.length} {filtered.length===1?'entry':'entries'}</motion.span></AnimatePresence></span></span>;
 const viewToggle=<div role="group" aria-label="Index view" className="index-view-toggle"><IconButton label="Directory view" aria-pressed={displayMode==='directory'} onClick={()=>setDisplayMode('directory')}><List size={18} strokeWidth={1.5} aria-hidden="true"/></IconButton><IconButton label="Tiles view" aria-pressed={displayMode==='cards'} onClick={()=>setDisplayMode('cards')}><LayoutGrid size={18} strokeWidth={1.5} aria-hidden="true"/></IconButton></div>;
 const title=(entry:Entry)=><><EntryTitle inline entry={entry} primaryClassName="font-editorial" chineseClassName="font-editorial"/>{entry.isDevelopingWork&&<small className="index-study-label"> [study / fragment]</small>}</>;
 const subjects=(entry:Entry,maxVisible=Infinity)=><IndexCardSubjects subjects={entryTags(entry,tags)} maxVisible={maxVisible} entryTitle={formattedTextToPlainText(entry.title)} entrySlug={entry.slug} onEntryClick={event=>followEntry(event,entry.slug)} onSubjectClick={subjectClick}/>;
 const header=(key:IndexSortKey,label:string)=><button type="button" onClick={()=>changeSort(key,true)} aria-label={`Sort by ${label.toLowerCase()}${filters.sort.key===key?`, currently ${filters.sort.direction}`:''}`}>{label}<span aria-hidden="true"> {filters.sort.key===key?(filters.sort.direction==='ascending'?'↑':'↓'):'↕'}</span></button>;
 let previousGroup='';
 const directoryRows=sorted.flatMap(entry=>{
  const group=indexGroup(entry,filters.sort.key);const first=group!==previousGroup;previousGroup=group;
  return [first?<motion.tr key={'group-'+group} className="index-group-row" aria-hidden="true" initial={false} exit={{opacity:reduced?1:0}} transition={{duration:reduced?0:.12}}><td colSpan={5}><span>{group}</span></td></motion.tr>:null,
   <motion.tr key={entry.id} className="index-directory-row" initial={false} animate={{opacity:1}} exit={{opacity:reduced?1:0}} transition={{duration:reduced?0:.12}}>
    <td className="index-year">{entry.date||'—'}</td>
    <td className="index-row-title"><a href={routePath('entry/'+entry.slug)} onClick={event=>followEntry(event,entry.slug)} className="index-entry-link">{title(entry)}</a></td>
    <td className="index-type">{entry.type}</td><td className="index-medium">{entry.medium||entry.shortDescription||'—'}</td><td className="index-row-subjects">{subjects(entry)}</td>
   </motion.tr>];
 }).filter(Boolean);
 return <div className="index-refinement max-w-7xl mx-auto px-5 sm:px-8 py-8 sm:py-12">
  <div className="index-intro"><h1 className="font-editorial">{indexContent.title==='An evolving index:'?'Index':renderFormattedText(indexContent.title||'Index',{allEntries:entries,onSelectEntry})}</h1><p className="index-intro-copy">{renderFormattedText(intro,{allEntries:entries,onSelectEntry})}</p></div>
  <div ref={controlsRef} className="index-controls">
   <div className="index-control-bar">
    <input className="index-visible-search" type="search" aria-label="Search entries" placeholder="Search title, term, medium or concept…" value={filters.searchQuery} onChange={event=>update({searchQuery:event.target.value},true)}/>
    <div className="index-type-tabs" role="group" aria-label="Filter by type">{TYPES.map(type=><button key={type.value} type="button" aria-pressed={filters.selectedType===type.value} onClick={()=>update({selectedType:type.value})}>{type.label}</button>)}</div>
    <div className="index-control-actions"><button type="button" className="index-filters-trigger" aria-haspopup="dialog" aria-expanded={sheetOpen} onClick={()=>setSheetOpen(true)}>Filters{filters.subjectIds.length?` · ${filters.subjectIds.length}`:''}</button>{count}
     <label className="index-sort-menu"><span>Sort</span><select aria-label="Sort entries" value={filters.sort.key} onChange={event=>changeSort(event.target.value as IndexSortKey)}><option value="year">Year</option><option value="title">Title</option><option value="type">Type</option></select></label>{viewToggle}
    </div>
   </div>
   <section className="index-subjects-desktop" aria-label="Browse by subject"><div className="index-subjects-heading"><span className="index-control-label">Subjects</span><button type="button" aria-label={subjectsOpen?'Collapse subjects':'Expand subjects'} aria-expanded={subjectsOpen} aria-controls="index-subjects" onClick={()=>setSubjectsOpen(value=>!value)}><ChevronDown size={14} strokeWidth={1.5} aria-hidden="true" className={subjectsOpen?'rotate-180':''}/></button></div>
    <div id="index-subjects" className="index-subject-list" hidden={!subjectsOpen}>{availableTags.map(tag=><SubjectTag key={tag.id} tag={tag} count={tag.count} selected={filters.subjectIds.includes(tag.id)} onClick={event=>subjectClick(event,tag)}/>)}</div>
   </section>
   {!!filters.subjectIds.length&&<div className="index-active-subjects" aria-label="Active subject filters">{filters.subjectIds.map(id=>tags.find(tag=>tag.id===id)).filter((tag):tag is Tag=>!!tag).map(tag=><SubjectTag key={tag.id} tag={tag} selected removable onClick={()=>toggleSubject(tag)}/>)}</div>}
  </div>
  {displayMode==='directory'?<>
   <div className="index-desktop-directory" data-sort={filters.sort.key}><table className="index-directory"><colgroup><col className="col-year"/><col/><col className="col-type"/><col className="col-medium"/><col className="col-subjects"/></colgroup><thead><tr><th aria-sort={filters.sort.key==='year'?filters.sort.direction:'none'}>{header('year','Year')}</th><th aria-sort={filters.sort.key==='title'?filters.sort.direction:'none'}>{header('title','Title')}</th><th aria-sort={filters.sort.key==='type'?filters.sort.direction:'none'}>{header('type','Type')}</th><th>Medium</th><th>Subjects</th></tr></thead>
    <AnimatePresence initial={false} mode="wait"><motion.tbody key={sortKey} initial={reduced?false:{opacity:0}} animate={{opacity:1}} exit={{opacity:reduced?1:0}} transition={{duration:reduced?0:.09}}><AnimatePresence initial={false}>{directoryRows}</AnimatePresence></motion.tbody></AnimatePresence>
   </table></div>
   <AnimatePresence initial={false} mode="wait"><motion.ul className="index-mobile-directory" key={sortKey} initial={reduced?false:{opacity:0}} animate={{opacity:1}} exit={{opacity:reduced?1:0}} transition={{duration:reduced?0:.09}}><AnimatePresence initial={false}>{sorted.map(entry=><motion.li key={entry.id} initial={false} animate={{opacity:1}} exit={{opacity:reduced?1:0}} transition={{duration:reduced?0:.12}}><div className="index-mobile-title-row"><a className="index-entry-link" href={routePath('entry/'+entry.slug)} onClick={event=>followEntry(event,entry.slug)}>{title(entry)}</a><span className="index-year">{entry.date||'—'}</span></div><p className="index-mobile-meta"><span className="index-type">{entry.type}</span>{' · '}{entry.medium||'—'}</p></motion.li>)}</AnimatePresence></motion.ul></AnimatePresence>
  </>:<AnimatePresence initial={false} mode="wait"><motion.div key={sortKey} className="index-card-grid index-aligned-grid" initial={reduced?false:{opacity:0}} animate={{opacity:1}} exit={{opacity:reduced?1:0}} transition={{duration:reduced?0:.09}}><AnimatePresence initial={false}>{sorted.map((entry,index)=>{
   const image=getEntryBlocks(entry).flatMap(block=>block.type==='image_gallery'?block.images:[]).find(image=>image.url);
   return <motion.article key={entry.id} data-entry-type={entry.type} style={{'--entry-hover':TYPE_COLOUR[entry.type]} as React.CSSProperties} initial={false} animate={{opacity:1}} exit={{opacity:reduced?1:0}} transition={{duration:reduced?0:.12}}>
    <div className={`index-tile-image ${image?'':'index-type-card'}`}>{image?<ArtworkImage thumbnail src={image.url} alt={formattedTextToPlainText(image.alt||image.caption||entry.title)} loading={index<3?'eager':'lazy'} sizes="(min-width: 1280px) 390px, (min-width: 860px) 30vw, 45vw" className="block w-full h-full object-contain"/>:<h3 className="index-type-title"><a className="index-entry-link" href={routePath('entry/'+entry.slug)} onClick={event=>followEntry(event,entry.slug)}>{title(entry)}</a></h3>}</div>
    <div className="index-tile-copy">{image&&<h3 className="index-tile-title"><a className="index-entry-link" href={routePath('entry/'+entry.slug)} onClick={event=>followEntry(event,entry.slug)}>{title(entry)}</a></h3>}<p className="index-tile-meta"><span className="index-type">{entry.type}</span>{entry.date?` · ${entry.date}`:''}</p><div className="index-tile-subjects">{subjects(entry,2)}</div></div>
   </motion.article>;
  })}</AnimatePresence></motion.div></AnimatePresence>}
  {!filtered.length&&<p className="index-no-results" role="status">No entries found matching the current filters.</p>}
  <IndexFilterSheet open={sheetOpen} onClose={closeSheet} onClear={clearAll} tags={availableTags} selected={filters.subjectIds} onToggle={toggleSubject} sort={filters.sort.key} onSort={changeSort} count={filtered.length}/>
 </div>;
};
