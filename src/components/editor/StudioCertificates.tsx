import React,{useMemo,useState} from 'react';
import { PUBLISHED_ARCHIVE } from '../../services/storage';
import { isPubliclyVisible } from '../../services/visibility';
import { images, localDate } from './portfolio/model';
import { parseRegisterCSV, type RegisterCandidate } from './portfolio/register';
const input='border border-black/20 p-2 text-sm w-full';
const button='border border-black/20 px-3 py-2 text-xs disabled:opacity-40';
export function StudioCertificates(){
 const archive=useMemo(()=>PUBLISHED_ARCHIVE.entries.filter(e=>isPubliclyVisible(e)&&e.type!=='note'),[]);
 const [catalogue,setCatalogue]=useState<RegisterCandidate[]>([]);
 const [id,setId]=useState(''),[title,setTitle]=useState(''),[year,setYear]=useState(''),[medium,setMedium]=useState(''),[size,setSize]=useState(''),[edition,setEdition]=useState(''),[objectId,setObjectId]=useState(''),[parent,setParent]=useState(''),[image,setImage]=useState(''),[date,setDate]=useState(localDate),[reverse,setReverse]=useState(false),[description,setDescription]=useState(''),[care,setCare]=useState(''),[status,setStatus]=useState(''),[verified,setVerified]=useState(false);
 const entry=archive.find(e=>e.id===parent),im=entry?images(entry).find(x=>x.id===image):undefined;
 const ready=verified&&!!(title.trim()&&year.trim()&&medium.trim()&&size.trim()&&edition.trim()&&objectId.trim()&&date.trim());
 function select(c:RegisterCandidate){setId(c.catalogueId);setTitle(c.title);setYear(c.year||'');setMedium(c.medium||'');setSize(c.size);setEdition('');setObjectId('');setParent(c.parentId);setImage(c.imageId||'');setDescription('');setCare('');setVerified(false);}
 function change(set:(s:string)=>void,v:string){set(v);setVerified(false);}
 async function load(f:File){try{if(f.size>2_000_000)throw Error('CSV exceeds 2 MB.');const next=parseRegisterCSV(await f.text(),archive);setCatalogue(next);setVerified(false);setStatus(next.length+' records loaded.');}catch(e){setStatus(e instanceof Error?e.message:'Import failed.');}}
 function print(){
  if(!ready)return;
  const node=document.getElementById('studio-certificate-preview');
  if(!node)return;
  const w=window.open('','_blank');
  if(!w){setStatus('Allow popups to print.');return;}
  w.opener=null;
  const d=w.document;
  d.title='Unsigned certificate draft';
  const style=d.createElement('style');
  style.textContent='@page{size:A5 portrait;margin:0}*{box-sizing:border-box}body{margin:0;font-family:Arial,sans-serif;color:#222}article{width:148mm;height:210mm;padding:12mm;display:flex;flex-direction:column;gap:3mm;break-after:page;overflow:hidden}article:last-child{break-after:auto}h1{font-size:17pt;font-weight:normal;margin:0}h2{font-size:13pt;margin:0}p{font-size:10pt;line-height:1.4;margin:0;white-space:pre-wrap;overflow-wrap:anywhere}img{width:100%;height:65mm;object-fit:contain}footer{margin-top:auto}hr{border:0;border-top:0.4pt solid #333}';
  d.head.append(style);d.body.append(...Array.from(node.children).map(x=>d.importNode(x,true)));
  const start=async()=>{await Promise.all(Array.from(d.images).map(i=>i.decode().catch(()=>undefined)));if(Array.from(d.images).some(i=>!i.naturalWidth)||Array.from(d.querySelectorAll('article')).some(a=>a.scrollHeight>a.clientHeight+1)){setStatus('Print blocked: image failed to load or text exceeds A5 page.');w.close();return;}w.focus();w.print();};void start();
 }
 return <section className="space-y-4">
 <h2 className="font-editorial text-2xl">Certificates — A5</h2><p className="text-sm">Unsigned draft only. Print at actual size (A5, 148 × 210 mm). Verify individual object and image before printing. No issuance record is created.</p>
 <label>Catalogue CSV <input type="file" accept=".csv,text/csv" onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void load(f);}}/></label><p role="status">{status}</p>
 <select className={input} aria-label="Choose catalogue artwork" value={id} onChange={e=>{const c=catalogue.find(x=>x.catalogueId===e.target.value);if(c)select(c);}}><option value="">Select artwork from register</option>{catalogue.map(c=><option key={c.catalogueId} value={c.catalogueId}>{c.catalogueId} · {c.title}</option>)}</select>
 <div className="grid sm:grid-cols-2 gap-2">{([['Catalogue ID',id,setId],['Artwork title',title,setTitle],['Year',year,setYear],['Medium',medium,setMedium],['Dimensions / duration',size,setSize],['Actual edition / unique',edition,setEdition],['Object ID',objectId,setObjectId],['Date',date,setDate]] as const).map(([label,value,set])=><label key={label}>{label}<input maxLength={label==='Artwork title'?160:200} className={input} value={value} onChange={e=>change(set,e.target.value)}/></label>)}</div>
 <label>Image source<select className={input} value={parent} onChange={e=>{change(setParent,e.target.value);setImage('');}}><option value="">No archive entry</option>{archive.map(e=><option key={e.id} value={e.id}>{e.title}</option>)}</select></label>
 <label>Artwork image<select className={input} value={image} onChange={e=>change(setImage,e.target.value)}><option value="">No image</option>{entry&&images(entry).map((i,n)=><option key={i.id} value={i.id}>{i.caption||i.alt||'Image '+(n+1)}</option>)}</select></label>
 <label><input type="checkbox" checked={reverse} onChange={e=>{setReverse(e.target.checked);setVerified(false);}}/> Optional reverse page</label>
 {reverse&&<div className="space-y-2"><label>About the artwork<textarea className={input} rows={5} maxLength={1200} value={description} onChange={e=>change(setDescription,e.target.value)}/></label><label>Installation / care<textarea className={input} rows={3} maxLength={500} value={care} onChange={e=>change(setCare,e.target.value)}/></label></div>}
 <div id="studio-certificate-preview" className="flex flex-wrap gap-3 bg-black/5 p-3">
 <article className="bg-white p-6 w-full max-w-[420px] min-h-[560px] flex flex-col gap-3 border"><p className="text-xs">HONG SHU-YING</p><hr/><h1 className="text-xl">Certificate of Authenticity</h1>{im&&<img src={im.url} alt="Selected artwork reference" className="h-44 object-contain"/>}<h2 className="text-lg">{title||'Artwork title'}</h2><p>{year}</p><p>{medium}</p><p>{size}</p><p>{edition}</p><p>{[id,objectId].filter(Boolean).join(' / ')}</p><p>I certify that this is an original and authentic artwork by the artist.</p><footer className="mt-auto pt-8 space-y-2"><hr/><p>Artist’s signature / {date}</p><p>hongshuying.art</p><p>All copyright and reproduction rights are reserved by the artist.</p></footer></article>
 {reverse&&<article className="bg-white p-6 w-full max-w-[420px] min-h-[560px] flex flex-col gap-3 border"><h2>{title}</h2><hr/><p>About the artwork</p><p>{description}</p><p>Installation / Care</p><p>{care}</p><footer className="mt-auto"><hr/><p>{[id,objectId].filter(Boolean).join(' / ')}</p><p>All copyright and reproduction rights are reserved by the artist.</p></footer></article>}
 </div>
 <label className="block"><input type="checkbox" checked={verified} onChange={e=>setVerified(e.target.checked)}/> I have verified these specifications and selected image for this physical object.</label>
 <button className={button} disabled={!ready} onClick={print}>Print / Save as PDF (unsigned)</button>
 </section>;
}
