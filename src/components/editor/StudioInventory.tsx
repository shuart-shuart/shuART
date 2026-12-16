import React,{useState,useMemo} from 'react';
import { PUBLISHED_ARCHIVE } from '../../services/storage';
import { isPubliclyVisible } from '../../services/visibility';
import { images, download } from './portfolio/model';
import { parseRegisterCSV, type RegisterCandidate } from './portfolio/register';
import { newObject, eligible, consignmentCSV, objectPatchCSV, imagePatchCSV, type InventoryObject, type ObjectStatus } from './portfolio/inventory';
const input='border border-black/20 bg-white p-2 text-sm w-full';
const button='border border-black/20 px-3 py-2 text-xs hover:border-black disabled:opacity-40';
const statuses: ObjectStatus[]=['unverified','available','reserved','consigned','sold','nfs'];
export function StudioInventory(){
 const archive=useMemo(()=>PUBLISHED_ARCHIVE.entries.filter(e=>isPubliclyVisible(e)&&e.type!=='note'),[]);
 const [catalogue,setCatalogue]=useState<RegisterCandidate[]>([]);
 const [objects,setObjects]=useState<InventoryObject[]>([]);
 const [query,setQuery]=useState(''),[filter,setFilter]=useState('all'),[grid,setGrid]=useState(true),[recipient,setRecipient]=useState(''),[status,setStatus]=useState(''),[busy,setBusy]=useState(false);
 const [selected,setSelected]=useState<string[]>([]);
 const imageFor=(c:RegisterCandidate)=>{const e=archive.find(x=>x.id===c.parentId);return e?images(e).find(im=>im.id===c.imageId):undefined;};
 const change=(id:string,p:Partial<InventoryObject>)=>setObjects(old=>old.map(o=>o.id===id?{...o,...p,verified:false}:o));
 const updateCatalogue=(id:string,p:Partial<RegisterCandidate>)=>setCatalogue(old=>old.map(c=>c.catalogueId===id?{...c,...p}:c));
 async function load(f:File){
  setBusy(true);
  try{if(f.size>2_000_000)throw Error('CSV exceeds 2 MB.');
   const next=parseRegisterCSV(await f.text(),archive);
   if(!next.length)throw Error('No artwork records found.');
   if(objects.length&&!window.confirm('Replace catalogue and clear temporary object records? Export your changes first.'))return;
   setCatalogue(next);setObjects([]);setSelected([]);setStatus(next.length+' artwork records loaded.');
  }catch(e){setStatus(e instanceof Error?e.message:'Import failed.');}finally{setBusy(false);}
 }
 const visible=catalogue.filter(c=>(c.title+' '+c.catalogueId).toLowerCase().includes(query.toLowerCase())&&(filter==='all'||(filter==='unmatched'?!imageFor(c):objects.some(o=>o.catalogueId===c.catalogueId&&o.status===filter))));
 const exportCSV=(s:string,name:string)=>download(new Blob(['\uFEFF'+s],{type:'text/csv;charset=utf-8'}),name);
 return <section className="space-y-4">
  <h2 className="font-editorial text-2xl">Inventory &amp; Sales</h2>
  <p className="text-sm text-black/60">Session only. Import the Catalogue worksheet as UTF-8 CSV. No automatic creation of physical stock, no Drive write-back, no GitHub publishing. Export changes before leaving this tab.</p>
  <label>Catalogue CSV <input type="file" accept=".csv,text/csv" disabled={busy} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void load(f);}}/></label>
  <p role="status">{status}</p>
  <p className="text-sm">{catalogue.length} catalogue records · {catalogue.filter(c=>imageFor(c)).length} image references · {objects.length} session objects · {objects.filter(eligible).length} eligible for consignment</p>
  <div className="flex flex-wrap gap-2"><input className={input} aria-label="Search inventory" placeholder="Search title or HSY ID" value={query} onChange={e=>setQuery(e.target.value)}/><select className={input} aria-label="Filter inventory" value={filter} onChange={e=>setFilter(e.target.value)}>{['all','unmatched',...statuses].map(s=><option key={s}>{s}</option>)}</select><button className={button} onClick={()=>setGrid(!grid)}>{grid?'List view':'Grid view'}</button></div>
  <div className={grid?'grid gap-3 sm:grid-cols-2 lg:grid-cols-3':'space-y-3'}>{visible.map(c=>{
   const parent=archive.find(e=>e.id===c.parentId),im=imageFor(c);
   return <article key={c.catalogueId} className="border border-black/15 p-3 space-y-2">
    {im?<img src={im.url} alt={im.alt||c.title} loading="lazy" className="w-full h-40 object-contain"/>:<div className="h-24 bg-black/5 flex items-center justify-center text-xs">Image unassigned</div>}
    <p className="text-xs">{c.catalogueId} · {c.year}</p><h3 className="font-medium">{c.title}</h3><p className="text-xs">{c.medium} · {c.size} · {c.edition}</p>
    <label className="text-xs">Archive entry<select className={input} value={c.parentId} onChange={e=>updateCatalogue(c.catalogueId,{parentId:e.target.value,imageId:undefined})}><option value="">Unassigned</option>{archive.map(e=><option key={e.id} value={e.id}>{e.title}</option>)}</select></label>
    <label className="text-xs">Image reference (verify visually)<select className={input} value={c.imageId||''} onChange={e=>updateCatalogue(c.catalogueId,{imageId:e.target.value||undefined})}><option value="">Unassigned</option>{parent&&images(parent).map((i,n)=><option key={i.id} value={i.id}>{i.caption||i.alt||'Image '+(n+1)}</option>)}</select></label>
    <button className={button} onClick={()=>setObjects(old=>[...old,newObject(c)])}>Add physical object</button>
    {objects.filter(o=>o.catalogueId===c.catalogueId).map(o=><div key={o.id} className="border-t border-black/10 pt-2 space-y-1">
      <label className="text-xs">Actual edition / unique designation<input className={input} value={o.edition} onChange={e=>change(o.id,{edition:e.target.value})}/></label>
      <label className="text-xs">Availability<select className={input} value={o.status} onChange={e=>change(o.id,{status:e.target.value as ObjectStatus})}>{statuses.map(s=><option key={s}>{s}</option>)}</select></label>
      {(['location','condition','retail'] as const).map(k=><label key={k} className="text-xs">{k}<input className={input} value={o[k]} onChange={e=>change(o.id,{[k]:e.target.value})}/></label>)}
      <label className="block text-xs"><input type="checkbox" disabled={!o.edition.trim()||o.status==='unverified'} checked={o.verified} onChange={e=>setObjects(old=>old.map(x=>x.id===o.id?{...x,verified:e.target.checked}:x))}/> I have verified this object's identity and details</label>
      <label className="block text-xs"><input type="checkbox" disabled={!eligible(o)} checked={selected.includes(o.id)&&eligible(o)} onChange={e=>setSelected(old=>e.target.checked?[...old,o.id]:old.filter(i=>i!==o.id))}/> Include in consignment list</label>
      <button className={button} onClick={()=>{setObjects(old=>old.filter(x=>x.id!==o.id));setSelected(old=>old.filter(x=>x!==o.id));}}>Remove session object</button>
    </div>)}
   </article>;
  })}</div>
  <div className="space-y-2 border border-black/15 p-3"><h3>Exports</h3><input className={input} aria-label="Consignee" placeholder="Consignee" value={recipient} onChange={e=>setRecipient(e.target.value)}/>
   <button className={button} disabled={!recipient.trim()||!objects.some(o=>selected.includes(o.id)&&eligible(o))} onClick={()=>exportCSV(consignmentCSV(objects.filter(o=>selected.includes(o.id)),catalogue,recipient),'consignment-list.csv')}>Export selected consignment list</button>
   <button className={button} disabled={!objects.length} onClick={()=>exportCSV(objectPatchCSV(objects),'private-object-amendments.csv')}>Export private object amendments</button>
   <button className={button} disabled={!catalogue.some(c=>imageFor(c))} onClick={()=>exportCSV(imagePatchCSV(catalogue,Object.fromEntries(catalogue.map(c=>[c.catalogueId,imageFor(c)?.url||'']))),'image-link-amendments.csv')}>Export image mapping</button>
   <p className="text-xs">Amendment files are for review against the master, not replacement registers.</p>
  </div>
 </section>;
}
