import React, { useMemo, useState } from 'react';
import { PUBLISHED_ARCHIVE } from '../../services/storage';
import { isPubliclyVisible } from '../../services/visibility';
import type { Entry, EntryImage } from '../../types';

const CLIENT = '347360406155-jutojjv0nqhrgdghppuc9goc8a0q517c.apps.googleusercontent.com';
type TokenResponse = { access_token?: string; error?: string };
type GoogleOAuth = { initTokenClient: (options: {client_id: string; scope: string; callback: (r: TokenResponse) => void; error_callback: () => void}) => {requestAccessToken: (options: {prompt: string}) => void} };
function oauth(): GoogleOAuth | undefined {
  return (window as unknown as {google?: {accounts?: {oauth2?: GoogleOAuth}}}).google?.accounts?.oauth2;
}
let googleLoad: Promise<void> | undefined;
function loadGoogle() {
  if (oauth()) return Promise.resolve();
  if (!googleLoad) googleLoad = new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.onload = () => resolve();
    s.onerror = () => { s.remove(); googleLoad = undefined; reject(new Error('Google sign-in could not load.')); };
    document.head.append(s);
  });
  return googleLoad;
}
function authorize(): Promise<string> {
  return new Promise((resolve, reject) => {
    const g = oauth();
    if (!g) return reject(new Error('Google sign-in is still loading. Try again.'));
    g.initTokenClient({client_id: CLIENT, scope: 'https://www.googleapis.com/auth/drive.file',
      callback: r => r.access_token ? resolve(r.access_token) : reject(new Error(r.error || 'Google sign-in failed.')),
      error_callback: () => reject(new Error('Google sign-in was cancelled or blocked.'))
    }).requestAccessToken({prompt: ''});
  });
}
async function api<T>(url: string, token: string, body?: unknown): Promise<T> {
  const r = await fetch(url, {method: body === undefined ? 'GET' : 'POST',
    headers: {Authorization: 'Bearer '+token, ...(body === undefined ? {} : {'Content-Type': 'application/json'})},
    ...(body === undefined ? {} : {body: JSON.stringify(body)})});
  if (!r.ok) throw new Error('Google API returned HTTP '+r.status+'. '+(await r.text()).slice(0,240));
  return r.json() as Promise<T>;
}
function images(e: Entry): EntryImage[] {
  const gallery = (e.blocks || []).flatMap(b => b.type === 'image_gallery' ? b.images : []);
  return (gallery.length ? gallery : e.images || []).filter(i => /^https:\/\//.test(i.url));
}
function localDate() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
}
const PRESETS = [
  {name:'Residency', limit:15, images:3}, {name:'Exhibition', limit:20, images:4},
  {name:'Publishing', limit:15, images:4}, {name:'Moving image', limit:10, images:3},
];
const CONTENT_FIELDS = [
  ['year','Year'], ['medium','Medium'], ['dimensions','Dimensions'],
  ['history','Presentation history'], ['credits','Production credits'],
  ['captions','Image captions'], ['photoCredits','Photography credits'], ['links','Artwork URL']
] as const;
type Field = typeof CONTENT_FIELDS[number][0];
type ContentOptions = Record<Field, boolean>;
const DEFAULT_CONTENT: ContentOptions = {year:true,medium:true,dimensions:true,history:false,credits:false,captions:true,photoCredits:true,links:false};
type DescriptionMode = 'none'|'short'|'full'|'custom';
type Override = {description?: DescriptionMode; text?: string; fields?: Partial<ContentOptions>; imageIds?: string[]};
type Config = {version:1; sequence:string[]; preset:number; limit:number; maxImages:number; recipient:string; title:string; date:string; descriptionMode:DescriptionMode; content:ContentOptions; overrides:Record<string,Override>; extras:{bio:boolean;statement:boolean;highlights:boolean}};
type HistoryItem={id:string;title:string;created:string;pages:number;config:Config};
const HISTORY_KEY='studio.portfolio.history.v1';
function readHistory():HistoryItem[]{try{const a=JSON.parse(localStorage.getItem(HISTORY_KEY)||'[]');return Array.isArray(a)?a.filter(x=>x&&typeof x.id==='string'&&/^[\w-]+$/.test(x.id)&&typeof x.title==='string'&&typeof x.created==='string'&&x.config?.version===1).slice(0,30):[];}catch{return [];}}
function fileName(title:string,date:string){return (('Hong Shu-ying — '+title+' — '+date).replace(/[\\/:*?"<>|\u0000-\u001f]/g,'_').trim().slice(0,160)||'portfolio');}
function record(v:unknown):Record<string,unknown>{return v!==null&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:{};}
function mode(v:unknown):v is DescriptionMode{return v==='none'||v==='short'||v==='full'||v==='custom';}
function bounded(v:unknown,min:number,max:number,fallback:number){return typeof v==='number'&&Number.isFinite(v)?Math.max(min,Math.min(max,Math.floor(v))):fallback;}
function validateConfig(raw:unknown,archive:Entry[]):Config{
  const x=record(raw);if(x.version!==1||!Array.isArray(x.sequence))throw Error('Not a supported portfolio configuration.');
  const str=(v:unknown,fallback='',max=20000)=>typeof v==='string'?v.slice(0,max):fallback;
  const sequence=Array.from(new Set(x.sequence.filter((id):id is string=>typeof id==='string'&&archive.some(e=>e.id===id))));
  const content={...DEFAULT_CONTENT};const input=record(x.content);for(const [k] of CONTENT_FIELDS)if(typeof input[k]==='boolean')content[k]=input[k] as boolean;
  const overrides:Record<string,Override>={};const src=record(x.overrides);
  for(const e of archive){const o=record(src[e.id]);if(!Object.keys(o).length)continue;const f=record(o.fields);const fields:Partial<ContentOptions>={};for(const [k] of CONTENT_FIELDS)if(typeof f[k]==='boolean')fields[k]=f[k] as boolean;
    overrides[e.id]={fields,description:mode(o.description)?o.description:undefined,text:str(o.text),imageIds:Array.isArray(o.imageIds)?Array.from(new Set(o.imageIds.filter((id):id is string=>typeof id==='string'&&images(e).some(im=>im.id===id)))):undefined};}
  const extra=record(x.extras);return {version:1,sequence,preset:bounded(x.preset,0,PRESETS.length-1,0),limit:bounded(x.limit,2,100,15),maxImages:bounded(x.maxImages,1,8,3),recipient:str(x.recipient,'',500),title:str(x.title,'Selected works',500),date:/^\d{4}-\d{2}-\d{2}$/.test(str(x.date))?str(x.date):localDate(),descriptionMode:mode(x.descriptionMode)?x.descriptionMode:'short',content,overrides,extras:{bio:extra.bio===true,statement:extra.statement===true,highlights:extra.highlights===true}};
}
function download(blob:Blob,name:string){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
type SaleObject={id:string;parentId:string;title:string;size:string;edition:string;price:string;availability:'unconfirmed'|'available'|'reserved'|'sold'|'nfs';confirmed:boolean};
type SaleFields={size:boolean;edition:boolean;price:boolean;availability:boolean};
const SALE_FIELDS=[['size','Size'],['edition','Edition'],['price','Retail price'],['availability','Availability']] as const;
function saleText(o:SaleObject,f:SaleFields){return [f.size&&o.size?'Size: '+o.size:'',f.edition&&o.edition?'Edition: '+o.edition:'',f.price&&o.confirmed&&o.availability!=='nfs'&&o.price?'Retail price: '+o.price:'',f.availability&&o.confirmed?'Availability: '+({available:'Available',reserved:'Reserved',sold:'Sold',nfs:'Not for sale',unconfirmed:'To be confirmed'}[o.availability]):''].filter(Boolean).join('\n');}
function parseSaleCSV(t:string,archive:Entry[]):SaleObject[]{
  const rows:string[][]=[];let row:string[]=[],cell='',quoted=false;
  for(let i=0;i<t.length;i++){const c=t[i];if(c==='"'){if(quoted&&t[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;}else if(c===','&&!quoted){row.push(cell);cell='';}else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&t[i+1]==='\n')i++;row.push(cell);if(row.some(v=>v.trim()))rows.push(row);row=[];cell='';}else cell+=c;}
  if(quoted)throw Error('Unclosed quotation in CSV.');row.push(cell);if(row.some(v=>v.trim()))rows.push(row);
  const header=(rows.shift()||[]).map(v=>v.replace(/^\uFEFF/,'').trim().toLowerCase());const required=['parentid','title'];if(required.some(k=>!header.includes(k)))throw Error('CSV requires parentId and title columns. Use the supplied template.');
  if(rows.length>500)throw Error('Import is limited to 500 objects.');
  return rows.map((r,i)=>{const get=(k:string)=>(r[header.indexOf(k)]||'').trim().slice(0,500);const parentId=get('parentid'),title=get('title');if(!archive.some(e=>e.id===parentId)||!title)throw Error('Row '+(i+2)+': unknown parentId or missing title.');return {id:crypto.randomUUID(),parentId,title,size:get('size'),edition:get('edition'),price:get('price'),availability:'unconfirmed',confirmed:false};});
}
type Page = {kind:'cover'} | {kind:'sale'; entry:Entry; object:SaleObject; images:EntryImage[]}  | {kind:'text'; title:string; text:string} | {kind:'intro'|'full'|'pair'; entry:Entry; images:EntryImage[]};
function chosenImages(entry:Entry,maxImages:number,overrides:Record<string,Override>){const all=images(entry);const ids=overrides[entry.id]?.imageIds;return (ids===undefined?all:ids.map(id=>all.find(im=>im.id===id)).filter((im):im is EntryImage=>!!im)).slice(0,maxImages);}
function compose(entries: Entry[], maxImages: number, overrides:Record<string,Override>, extras: {bio:boolean;statement:boolean;highlights:boolean}): Page[] {
  const pages: Page[] = [{kind:'cover'}];
  for (const entry of entries) {
    const im = chosenImages(entry,maxImages,overrides);
    pages.push({kind:'intro',entry,images:im.slice(0,1)});
    for(let i=1;i<im.length;i+=2) pages.push({kind:im.length-i===1?'full':'pair',entry,images:im.slice(i,i+2)});
  }
  const about=PUBLISHED_ARCHIVE.settings.about;
  if(extras.bio&&about?.shortBiography)pages.push({kind:'text',title:'Artist biography',text:plain(about.shortBiography)});
  if(extras.statement)for(const sec of about?.sections||[])if(sec.role==='statement')for(const item of sec.items)pages.push({kind:'text',title:'Artist statement',text:plain([item.title,item.text].join('\n\n'))});
  if(extras.highlights)for(const h of about?.highlights||[])pages.push({kind:'text',title:h.title,text:plain(h.text)+(about?.cvUrl?'\n\nFull CV: '+about.cvUrl:'')});
  return pages;
}
function plain(t:string){return t.replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/\[\/?title\]/g,'').replace(/<[^>]*>/g,'');}
function description(e:Entry,mode:DescriptionMode,o?:Override){return mode==='custom'?o?.text||'':mode==='short'?e.shortDescription:mode==='full'?plain((e.blocks||[]).filter(b=>b.type==='text').map(b=>b.content).join('\n\n')||e.fullText||e.shortDescription):'';}
function info(e:Entry,mode:DescriptionMode,content:ContentOptions,o?:Override){const f={...content,...o?.fields};const meta=[f.year?e.date:'',f.medium?e.medium:'',f.dimensions?e.dimensions:''].filter(Boolean).join('\n');const h=f.history?(e.presentationHistory||[]).map(h=>[h.title,h.venue,h.location,h.date].filter(Boolean).join(' · ')).join('\n'):'';const c=f.credits?(e.credits||[]).map(c=>[c.customRole||c.role,c.name].filter(Boolean).join(': ')).join('\n'):'';return [meta,description(e,o?.description||mode,o),h?'Presentation history\n'+h:'',c,f.links?'https://hongshuying.art/entry/'+encodeURIComponent(e.slug):''].filter(Boolean).join('\n\n');}
type Presentation = {presentationId:string; pageSize:{width:{magnitude:number;unit:string};height:{magnitude:number;unit:string}}; slides?:{objectId:string}[]};
function makeRequests(pages: Page[], deck: Presentation, title: string, recipient: string, date: string, descriptionMode: DescriptionMode, content: ContentOptions, overrides: Record<string, Override>, salesMode=false, saleFields:SaleFields={size:true,edition:true,price:true,availability:true}): Record<string, unknown>[] {
  const pt = (d:{magnitude:number;unit:string}) => d.unit==='EMU'?d.magnitude/12700:d.magnitude;
  const scale = Math.min(pt(deck.pageSize.width)/960,pt(deck.pageSize.height)/540);
  const q: Record<string,unknown>[] = [];
  const rect = (p:string,x:number,y:number,w:number,h:number) => ({pageObjectId:p,size:{width:{magnitude:w*scale,unit:'PT'},height:{magnitude:h*scale,unit:'PT'}},transform:{scaleX:1,scaleY:1,translateX:x*scale,translateY:y*scale,unit:'PT'}});
  const txt = (p:string,k:string,t:string,x:number,y:number,w:number,h:number,n:number,italic=false,end=false,serif=false) => {
    if(!t.trim())return;
    const objectId=p+'_'+k;
    q.push({createShape:{objectId,shapeType:'TEXT_BOX',elementProperties:rect(p,x,y,w,h)}},{insertText:{objectId,text:t}},{updateTextStyle:{objectId,textRange:{type:'ALL'},style:{fontFamily:serif?'Georgia':'Arial',fontSize:{magnitude:n*scale,unit:'PT'},italic},fields:'fontFamily,fontSize,italic'}});
    if(italic) for(const m of t.matchAll(/[\u3400-\u9fff\u3000-\u303f\uff00-\uffef]+/g)) q.push({updateTextStyle:{objectId,textRange:{type:'FIXED_RANGE',startIndex:m.index!,endIndex:m.index!+m[0].length},style:{italic:false},fields:'italic'}});
    if(end)q.push({updateParagraphStyle:{objectId,textRange:{type:'ALL'},style:{alignment:'END'},fields:'alignment'}});
  };
  const photo = (p:string,k:string,im:EntryImage,x:number,y:number,w:number,h:number) => q.push({createImage:{objectId:p+'_'+k,url:im.url,elementProperties:rect(p,x,y,w,h)}});
  pages.forEach((a,i)=>{
    const p='studio_page_'+String(i).padStart(3,'0');
    q.push({createSlide:{objectId:p,slideLayoutReference:{predefinedLayout:'BLANK'}}},{updatePageProperties:{objectId:p,pageProperties:{pageBackgroundFill:{solidFill:{color:{rgbColor:{red:1,green:1,blue:1}},alpha:1}}},fields:'pageBackgroundFill'}});
    txt(p,'number',String(i+1).padStart(2,'0'),882,510,52,20,10,false,true);
    if(a.kind==='cover'){
      txt(p,'name','Hong Shu-ying 方舒颖',46,120,850,58,29.5,false,false,true);
      txt(p,'title',title,46,190,850,50,22,false,false,true);
      txt(p,'purpose',[recipient?'Prepared for: '+recipient:'',date,salesMode?'Sales portfolio':'Application portfolio'].filter(Boolean).join('\n'),46,250,850,90,15.6);
      txt(p,'contact','hongshuying.art · shuart.shuart@gmail.com',46,450,850,35,13);
      return;
    }
    if(a.kind==='text'){txt(p,'header','Hong Shu-ying 方舒颖',26,13,350,24,10);txt(p,'title',a.title,46,65,850,50,20.2,false,false,true);txt(p,'body',a.text,46,130,850,365,15.6);return;}
    if(a.kind==='sale'){
      txt(p,'header','Hong Shu-ying 方舒颖',26,13,350,24,10);
      txt(p,'title',a.object.title,26,54,220,105,20.2,true,false,true);
      txt(p,'information',[a.entry.title,a.entry.date,a.entry.medium,saleText(a.object,saleFields)].filter(Boolean).join('\n\n'),26,170,220,325,12.9);
      if(a.images[0])photo(p,'photo',a.images[0],270,38,664,462);
      if(a.images[0])txt(p,'caption',[a.images[0].caption,a.images[0].credit?'Photo: '+a.images[0].credit:'','Series reference image — confirm individual object'].filter(Boolean).join(' · '),270,510,600,22,10);
      return;
    }
    const e=a.entry;const fields={...content,...overrides[e.id]?.fields};const mode=overrides[e.id]?.description||descriptionMode;const heading=[e.titleZh&&!e.title.startsWith(e.titleZh)?e.titleZh:'',e.title].filter(Boolean).join('\n');
    txt(p,'header','Hong Shu-ying 方舒颖',26,13,350,24,10);
    if(a.kind==='intro'){
      txt(p,'title',heading,26,54,220,105,20.2,true,false,true);
      const body=info(e,mode,content,overrides[e.id]);
      txt(p,'information',body,26,170,220,325,12.9);

      if(a.images[0])photo(p,'photo',a.images[0],270,38,664,462);
    }else{
      txt(p,'running',e.title,450,13,484,24,10,true,true);
      if(a.kind==='full')photo(p,'photo',a.images[0],26,38,908,462);
      else {photo(p,'left',a.images[0],26,38,442,462);photo(p,'right',a.images[1],492,38,442,462);}
    }
    const caption=a.images.map(im=>[fields.captions?im.caption:'',fields.photoCredits&&im.credit?'Photo: '+im.credit:''].filter(Boolean).join(' · ')).filter(Boolean).join(' / ');
    txt(p,'caption',caption,a.kind==='intro'?270:26,510,a.kind==='intro'?600:850,22,10);
  });
  for(const old of deck.slides||[])q.push({deleteObject:{objectId:old.objectId}});
  return q;
}

export function PortfolioBuilderPilot(){
  const archive = useMemo(()=>PUBLISHED_ARCHIVE.entries.filter(e=>isPubliclyVisible(e)&&e.type!=='note'),[]);
  const [sequence,setSequence]=useState<string[]>([]);
  const [preset,setPreset]=useState(0);
  const [limit,setLimit]=useState(15);
  const [maxImages,setMaxImages]=useState(3);
  const [salesMode,setSalesMode]=useState(false);
  const appRecipient=useState('');
  const saleRecipient=useState('');
  const [recipient,setRecipient]=salesMode?saleRecipient:appRecipient;
  const appTitle=useState('Selected works');
  const saleTitle=useState('Sales portfolio');
  const [title,setTitle]=salesMode?saleTitle:appTitle;
  const [date,setDate]=useState(localDate);
  const [descriptionMode,setDescriptionMode]=useState<DescriptionMode>('short');
  const [content,setContent]=useState<ContentOptions>(DEFAULT_CONTENT);
  const [overrides,setOverrides]=useState<Record<string,Override>>({});
  function override(id:string, change:Partial<Override>){setOverrides(old=>({...old,[id]:{...old[id],...change}}));}
  const [extras,setExtras]=useState({bio:false,statement:false,highlights:false});
  const [preview,setPreview]=useState(false);
  const [query,setQuery]=useState('');
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState('');
  const [ready,setReady]=useState(false);
  const [deckId,setDeckId]=useState('');
  const [complete,setComplete]=useState(false);

  const [saleObjects,setSaleObjects]=useState<SaleObject[]>([]);
  const [saleSelection,setSaleSelection]=useState<string[]>([]);
  const [saleFields,setSaleFields]=useState<SaleFields>({size:true,edition:true,price:true,availability:true});
  const [parentId,setParentId]=useState('');
  const [objectTitle,setObjectTitle]=useState('');
  function changeSale(id:string,patch:Partial<SaleObject>){setSaleObjects(old=>old.map(o=>o.id===id?{...o,...patch}:o));}
  function addSale(){if(!archive.some(e=>e.id===parentId)||!objectTitle.trim())return;const id=crypto.randomUUID();setSaleObjects(old=>[...old,{id,parentId,title:objectTitle.trim(),size:'',edition:'',price:'',availability:'unconfirmed',confirmed:false}]);setSaleSelection(old=>[...old,id]);setObjectTitle('');}
  async function importSales(file:File){try{if(file.size>2_000_000)throw Error('CSV exceeds 2 MB.');const objects=parseSaleCSV(await file.text(),archive);setSaleObjects(old=>[...old,...objects]);setStatus('Imported '+objects.length+' objects. Confirm prices and availability individually before export.');}catch(e){setStatus(e instanceof Error?e.message:'Invalid CSV.');}}

  const [history,setHistory]=useState<HistoryItem[]>(readHistory);
  const [remember,setRemember]=useState(false);
  const [generatedName,setGeneratedName]=useState('portfolio');
  const config=():Config=>({version:1,sequence,preset,limit,maxImages,recipient:appRecipient[0],title:appTitle[0],date,descriptionMode,content,overrides,extras});
  function restore(raw:unknown){const c=validateConfig(raw,archive);setSalesMode(false);setSequence(c.sequence);setPreset(c.preset);setLimit(c.limit);setMaxImages(c.maxImages);appRecipient[1](c.recipient);appTitle[1](c.title);setDate(c.date);setDescriptionMode(c.descriptionMode);setContent(c.content);setOverrides(c.overrides);setExtras(c.extras);setComplete(false);setDeckId('');setStatus('Configuration restored. Missing archive entries or images are omitted.');}
  function saveHistory(next:HistoryItem[]){try{localStorage.setItem(HISTORY_KEY,JSON.stringify(next));setHistory(next);return true;}catch{setStatus('Browser storage unavailable. Download a configuration backup instead.');return false;}}
  async function importConfig(file:File){try{if(file.size>2_000_000)throw Error('Configuration exceeds 2 MB.');restore(JSON.parse(await file.text()));}catch(e){setStatus(e instanceof Error?e.message:'Invalid configuration.');}}

  const selected=sequence.map(id=>archive.find(e=>e.id===id)).filter((e): e is Entry=>!!e);
  const selectedObjects=saleSelection.map(id=>saleObjects.find(o=>o.id===id)).filter((o):o is SaleObject=>!!o);
  const pages:Page[]=salesMode?[{kind:'cover'},...selectedObjects.flatMap(o=>{const e=archive.find(e=>e.id===o.parentId);return e?[{kind:'sale' as const,entry:e,object:o,images:chosenImages(e,1,{})}]:[]})]:compose(selected,maxImages,overrides,extras);
  const hasSelection=salesMode?selectedObjects.length>0:selected.length>0;
  const salesReady=!salesMode||selectedObjects.every(o=>o.confirmed&&o.title.trim()&&o.availability!=='unconfirmed'&&(!saleFields.price||o.availability==='nfs'||o.price.trim()));
  // Associate exports with the inputs used when generation started, including edits during OAuth.
  const revision=useMemo(()=>Symbol(),[salesMode,sequence,limit,maxImages,recipient,title,date,descriptionMode,content,overrides,extras,saleObjects,saleSelection,saleFields]);
  const [generatedRevision,setGeneratedRevision]=useState<symbol>();
  const currentDeck=complete && revision===generatedRevision && salesReady && hasSelection && pages.length<=limit;
  React.useEffect(()=>{let live=true;loadGoogle().then(()=>{if(live)setReady(true)}).catch(e=>{if(live)setStatus(e.message)});return()=>{live=false}},[]);
  function move(i:number,delta:number){setSequence(old=>{const next=[...old];[next[i],next[i+delta]]=[next[i+delta],next[i]];return next;});}
  async function generate(){
    if(busy||!hasSelection||!salesReady||pages.length>limit)return;
    const snapshot=config();const name=fileName(title,date);setBusy(true);setDeckId('');setComplete(false);setStatus('Connecting to Google…');
    try{
      const token=await authorize();
      setStatus('Creating editable Slides…');
      const deck=await api<Presentation>('https://slides.googleapis.com/v1/presentations',token,{title:[title,recipient,date].filter(Boolean).join(' — ')});
      setDeckId(deck.presentationId);
      await api('https://slides.googleapis.com/v1/presentations/'+deck.presentationId+':batchUpdate',token,{requests:makeRequests(pages,deck,title,recipient,date,descriptionMode,content,overrides,salesMode,saleFields)});
      setGeneratedName(name);setGeneratedRevision(revision);setComplete(true);setStatus('Presentation generated. Review before submitting.');
      if(remember&&!salesMode)saveHistory([{id:deck.presentationId,title:name,created:new Date().toISOString(),pages:pages.length,config:snapshot},...readHistory().filter(h=>h.id!==deck.presentationId)].slice(0,30));
    }catch(e){setStatus(e instanceof Error?e.message:'Generation failed.');}finally{setBusy(false);}
  }
  async function pdf(){
    if(!deckId||!currentDeck||busy)return;
    setBusy(true);
    try{
      const token=await authorize();
      const r=await fetch('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(deckId)+'/export?mimeType=application%2Fpdf',{headers:{Authorization:'Bearer '+token}});
      if(!r.ok)throw new Error('PDF export failed: '+r.status);
      const blob=await r.blob();if(await blob.slice(0,5).text()!=='%PDF-')throw new Error('Invalid PDF response.');
      download(blob,generatedName+'.pdf');
      setStatus('PDF downloaded.');
    }catch(e){setStatus(e instanceof Error?e.message:'PDF failed.');}finally{setBusy(false);}
  }
  const inputClass='border border-black/20 bg-white p-2 w-full text-sm';
  const btn='border border-black/20 px-3 py-2 text-xs disabled:opacity-40 hover:border-black';
  return <section className="space-y-5">
    <div><h2 className="font-editorial text-2xl">Portfolio builder</h2><p className="text-sm text-black/60">Public archive images; optional session-only commercial data. Google account access governs the generated files. This editor tab is not server-side access control.</p></div>
    <fieldset className="border border-black/15 p-3"><legend>Portfolio mode</legend><div className="flex gap-3"><button className={btn} disabled={busy} aria-pressed={!salesMode} onClick={()=>{setSalesMode(false);setComplete(false);setDeckId('');setLimit(PRESETS[preset].limit)}}>Application</button><button className={btn} disabled={busy} aria-pressed={salesMode} onClick={()=>{setSalesMode(true);setComplete(false);setDeckId('');setLimit(30)}}>Sales</button></div></fieldset>
    {salesMode&&<fieldset className="border border-black/15 p-3 space-y-3"><legend>Saleable objects — session only</legend>
      <p className="text-xs">Use only collector-facing data. No buyer names, base prices or internal notes. Imported prices are unconfirmed until reviewed. Images are series references, not verified object photographs. Sales records are not saved in configuration or browser history; switching tabs or refreshing may discard them.</p>
      <div className="flex flex-wrap gap-2"><button className={btn} onClick={()=>download(new Blob(['parentId,title,size,edition,price\n'],{type:'text/csv'}),'sales-import-template.csv')}>CSV template</button><label className="text-xs">Import CSV <input type="file" accept=".csv,text/csv" disabled={busy} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void importSales(f)}}/></label><button className={btn} onClick={()=>download(new Blob(['parentId,title\n'+archive.map(e=>[e.id,e.title].map(v=>'"'+v.replace(/"/g,'""')+'"').join(',')).join('\n')],{type:'text/csv'}),'archive-object-mapping.csv')}>Download archive IDs</button></div>
      <div className="grid gap-2 sm:grid-cols-2"><label>Parent artwork<select className={inputClass} value={parentId} onChange={e=>setParentId(e.target.value)}><option value="">Choose work or series</option>{archive.map(e=><option value={e.id} key={e.id}>{e.title}</option>)}</select></label><label>Individual object title<input className={inputClass} value={objectTitle} onChange={e=>setObjectTitle(e.target.value)}/></label></div><button className={btn} disabled={!parentId||!objectTitle.trim()||busy} onClick={addSale}>Add object</button>
      <div className="grid gap-2 sm:grid-cols-2">{SALE_FIELDS.map(([k,l])=><label key={k}><input type="checkbox" checked={saleFields[k]} onChange={e=>setSaleFields(old=>({...old,[k]:e.target.checked}))}/> {l}</label>)}</div>
      {saleObjects.map(o=><div key={o.id} className="border border-black/15 p-3 space-y-2"><label><input type="checkbox" checked={saleSelection.includes(o.id)} onChange={e=>setSaleSelection(old=>e.target.checked?[...old,o.id]:old.filter(id=>id!==o.id))}/> Include {o.title}</label><div className="grid gap-2 sm:grid-cols-2">{(['title','size','edition','price'] as const).map(k=><label key={k}>{k==='price'?'Retail price (include currency)':k}<input className={inputClass} value={o[k]} onChange={e=>changeSale(o.id,{[k]:e.target.value,confirmed:false})}/></label>)}<label>Availability<select className={inputClass} value={o.availability} onChange={e=>changeSale(o.id,{availability:e.target.value as SaleObject['availability'],confirmed:false})}>{(['unconfirmed','available','reserved','sold','nfs'] as const).map(v=><option key={v}>{v}</option>)}</select></label></div><label className="block"><input type="checkbox" checked={o.confirmed} disabled={o.availability==='unconfirmed'||!o.title.trim()} onChange={e=>changeSale(o.id,{confirmed:e.target.checked})}/> I confirm this object's current retail price and availability</label><button className={btn} onClick={()=>{setSaleObjects(old=>old.filter(x=>x.id!==o.id));setSaleSelection(old=>old.filter(id=>id!==o.id))}}>Remove object</button></div>)}
      <button className={btn} disabled={busy||!saleObjects.length} onClick={()=>{if(window.confirm('Discard all session sales records?')){setSaleObjects([]);setSaleSelection([]);saleRecipient[1]('');saleTitle[1]('Sales portfolio');setObjectTitle('');setDeckId('');setComplete(false)}}}>Clear sales session</button>
      {!salesReady&&<p role="alert">Confirm each selected object before generating a sales portfolio.</p>}
    </fieldset>}
    <fieldset className="border border-black/15 p-3 space-y-2"><legend>Reuse a portfolio</legend>
      <div className="flex flex-wrap gap-2 items-center"><button disabled={busy||salesMode} className={btn} onClick={()=>download(new Blob([JSON.stringify(config(),null,2)],{type:'application/json'}),fileName(title,date)+'.json')}>Save configuration</button><label className="text-xs">Restore configuration <input disabled={busy} type="file" accept=".json,application/json" onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void importConfig(f)}}/></label></div>
      <p className="text-xs text-black/60">Configuration files contain selection IDs, recipient, custom text and settings. Keep them private. No photographs or access tokens are saved.</p>
      <label className="block text-sm"><input type="checkbox" checked={remember&&!salesMode} disabled={salesMode} onChange={e=>setRemember(e.target.checked)}/> Save successful generation history on this browser</label>
      <details><summary className="text-sm cursor-pointer">Generation history ({history.length})</summary><p className="text-xs">Stored on this device, not synced or protected by Google login. Clear on shared devices.</p>{history.map(h=><div key={h.id} className="flex gap-2 flex-wrap items-center border-b py-2 text-xs"><span className="flex-1">{h.title} · {h.pages} pages · {h.created.slice(0,10)}</span><a className={btn} href={'https://docs.google.com/presentation/d/'+encodeURIComponent(h.id)+'/edit'} target="_blank" rel="noopener noreferrer">Open Slides</a><button disabled={busy} className={btn} onClick={()=>{try{restore(h.config)}catch(e){setStatus(String(e))}}}>Reuse</button><button disabled={busy} className={btn} onClick={()=>saveHistory(history.filter(x=>x.id!==h.id))}>Forget</button></div>)}{history.length>0&&<button className={btn} disabled={busy} onClick={()=>{if(window.confirm('Clear local portfolio history? Google Slides files are not deleted.'))saveHistory([])}}>Clear local history</button>}</details>
    </fieldset>
    <div className="grid gap-3 sm:grid-cols-2">
    {!salesMode && <><label>Preset<select className={inputClass} value={preset} onChange={e=>{const i=Number(e.target.value);setPreset(i);setLimit(PRESETS[i].limit);setMaxImages(PRESETS[i].images)}}>{PRESETS.map((p,i)=><option key={p.name} value={i}>{p.name}</option>)}</select></label></>}
      <label>Prepared for<input className={inputClass} value={recipient} onChange={e=>setRecipient(e.target.value)}/></label>
      <label>Cover title<input className={inputClass} value={title} onChange={e=>setTitle(e.target.value)}/></label>
      <label>Date<input className={inputClass} type="date" value={date} onChange={e=>setDate(e.target.value)}/></label>
      <label>Maximum pages<input className={inputClass} type="number" min={2} max={100} value={limit} onChange={e=>setLimit(Math.max(2,Math.min(100,Number(e.target.value)||2)))}/></label>
    {!salesMode && <><label>Images per work<input className={inputClass} type="number" min={1} max={8} value={maxImages} onChange={e=>setMaxImages(Math.max(1,Math.min(8,Number(e.target.value)||1)))}/></label></>}
    {!salesMode && <><label>Default description<select className={inputClass} value={descriptionMode} onChange={e=>setDescriptionMode(e.target.value as DescriptionMode)}><option value="none">None</option><option value="short">Archive short description</option><option value="full">Archive full text</option><option value="custom">Custom (enter per artwork)</option></select></label></>}
    </div>
    {!salesMode && <><fieldset className="border border-black/15 p-3"><legend>Artwork information</legend><div className="grid gap-2 sm:grid-cols-2">{CONTENT_FIELDS.map(([key,label])=><label key={key} className="text-sm"><input type="checkbox" checked={content[key]} onChange={e=>setContent(old=>({...old,[key]:e.target.checked}))}/> {label}</label>)}</div><p className="text-xs text-black/60 mt-2">Empty fields are omitted. Long text may need adjustment in Slides.</p></fieldset></>}
    {!salesMode && <><fieldset className="border border-black/15 p-3"><legend>Additional pages</legend>{([["bio","Short biography"],["statement","Artist statement (one page per section)"],["highlights","Career highlights and CV link"]] as const).map(([k,l])=><label className="block text-sm" key={k}><input type="checkbox" checked={extras[k]} onChange={e=>setExtras(old=>({...old,[k]:e.target.checked}))}/> {l}</label>)}</fieldset></>}
    <div className={salesMode?"":"grid gap-4 md:grid-cols-2"}>
      {!salesMode && <div><label>Search published works<input className={inputClass} value={query} onChange={e=>setQuery(e.target.value)}/></label>
      <div className="max-h-96 overflow-auto border border-black/10 p-3">{archive.filter(e=>(e.title+' '+(e.titleZh||'')).toLowerCase().includes(query.toLowerCase())).map(e=><label className="block py-2 text-sm" key={e.id}><input type="checkbox" checked={sequence.includes(e.id)} onChange={v=>setSequence(old=>v.target.checked?[...old,e.id]:old.filter(id=>id!==e.id))}/> {e.title} ({images(e).length} images)</label>)}</div></div>}
      <div><h3 className="font-editorial text-lg">Selection and page plan</h3>{!salesMode && selected.map((e,i)=><div key={e.id} className="flex items-center gap-2 border-b py-2 text-sm"><span className="flex-1 italic">{e.title}</span><button className={btn} disabled={i===0} onClick={()=>move(i,-1)}>↑</button><button className={btn} disabled={i===selected.length-1} onClick={()=>move(i,1)}>↓</button></div>)}
      {!salesMode && selected.map(e=><details key={'images-'+e.id} className="border-b py-2 text-sm"><summary>Choose images — {e.title}</summary><p className="text-xs">First selected image is the introduction; the maximum images setting still applies.</p><button className={btn} onClick={()=>override(e.id,{imageIds:undefined})}>Reset image selection</button><div className="grid grid-cols-2 gap-2">{images(e).map(im=>{const ids=overrides[e.id]?.imageIds??images(e).slice(0,maxImages).map(x=>x.id);const i=ids.indexOf(im.id);return <div key={im.id} className="border p-1"><img src={im.url} alt={im.alt||im.caption||e.title} loading="lazy" className="w-full h-24 object-contain"/><label><input type="checkbox" checked={i>=0} onChange={v=>override(e.id,{imageIds:v.target.checked?[...ids,im.id]:ids.filter(x=>x!==im.id)})}/> {i>=0?'Image '+(i+1):'Include'}</label>{i>=0&&<span><button className={btn} disabled={i===0} onClick={()=>{const next=[...ids];[next[i-1],next[i]]=[next[i],next[i-1]];override(e.id,{imageIds:next})}}>↑</button><button className={btn} disabled={i===ids.length-1} onClick={()=>{const next=[...ids];[next[i+1],next[i]]=[next[i],next[i+1]];override(e.id,{imageIds:next})}}>↓</button></span>}</div>})}</div></details>)}
      {!salesMode && selected.map(e=><details key={'options-'+e.id} className="border-b py-2 text-sm"><summary className="cursor-pointer">Content overrides — {e.title}</summary><label>Description<select className={inputClass} value={overrides[e.id]?.description||''} onChange={v=>override(e.id,{description:(v.target.value||undefined) as DescriptionMode|undefined})}><option value="">Use portfolio default</option><option value="none">None</option><option value="short">Archive short description</option><option value="full">Archive full text</option><option value="custom">Custom</option></select></label>{(overrides[e.id]?.description||descriptionMode)==='custom'&&<textarea className={inputClass} rows={4} value={overrides[e.id]?.text||''} onChange={v=>override(e.id,{text:v.target.value})} placeholder="Portfolio-only description"/>}<div className="grid gap-2 mt-2">{CONTENT_FIELDS.map(([key,label])=><label key={key} className="flex justify-between gap-2">{label}<select value={overrides[e.id]?.fields?.[key]===undefined?'inherit':String(overrides[e.id]?.fields?.[key])} onChange={v=>{const f={...overrides[e.id]?.fields};if(v.target.value==='inherit')delete f[key];else f[key]=v.target.value==='true';override(e.id,{fields:f})}}><option value="inherit">Default</option><option value="true">Include</option><option value="false">Omit</option></select></label>)}</div></details>)}
      <p className="py-2 text-sm">{pages.length} / {limit} pages</p><ol className="text-xs space-y-1">{pages.map((p,i)=><li key={i}>{i+1}. {p.kind==='cover'?'Cover':p.kind==='text'?p.title:p.kind==='sale'?'Object — '+p.object.title:p.kind+' — '+p.entry.title}</li>)}</ol></div>
    </div>
    <button className={btn} onClick={()=>setPreview(v=>!v)}>{preview?"Hide":"Show"} visual preview</button>
    {preview&&<div className="grid gap-3 sm:grid-cols-2">{pages.map((p,i)=><div key={i} className="border border-black/20 bg-white aspect-video relative overflow-hidden p-3 text-[10px]"><span className="absolute bottom-1 right-2">{String(i+1).padStart(2,"0")}</span>{p.kind==="cover"?<div className="pt-8"><h3 className="font-editorial text-lg">Hong Shu-ying 方舒颖</h3><p>{title}</p><p>{recipient} · {date}</p></div>:p.kind==="text"?<><h3>{p.title}</h3><p className="whitespace-pre-wrap">{p.text}</p></>:p.kind==="sale"?<div className="flex h-full gap-2"><div className="w-1/4"><em>{p.object.title}</em><p className="whitespace-pre-wrap">{saleText(p.object,saleFields)}</p></div>{p.images.map(im=><img key={im.id} className="min-w-0 flex-1 object-contain" src={im.url} alt="Series reference image"/>)}</div>:<div className="flex h-[95%] gap-2">{p.kind==="intro"&&<div className="w-[25%] shrink-0 overflow-hidden"><em>{p.entry.title}</em><p className="whitespace-pre-wrap mt-2">{info(p.entry,descriptionMode,content,overrides[p.entry.id])}</p></div>}{p.images.map(im=><img key={im.id} className="min-w-0 flex-1 object-contain" src={im.url} alt={im.alt||p.entry.title} loading="lazy"/>)}</div>}</div>)}</div>}
    {!salesMode && <>{selected.filter(e=>info(e,descriptionMode,content,overrides[e.id]).length>850).map(e=><p key={e.id} role="status" className="text-xs text-amber-800">Text may overflow: {e.title}. Shorten or edit in Slides.</p>)}</>}
    {pages.length>limit&&<p role="alert">Page limit exceeded. Reduce the image count or selection.</p>}
    <div className="flex gap-2 flex-wrap"><button className={btn} disabled={!ready||busy||!hasSelection||!salesReady||pages.length>limit} onClick={generate}>Generate Google Slides</button>{deckId&&<a className={btn} href={'https://docs.google.com/presentation/d/'+encodeURIComponent(deckId)+'/edit'} target="_blank" rel="noopener noreferrer">{currentDeck?'Edit in Google Slides':complete?'Open previous version':'Inspect incomplete draft'}</a>}<button className={btn} disabled={!currentDeck||busy} onClick={pdf}>Download PDF</button></div>
    {complete&&!currentDeck&&<p role="status">Settings changed. Generate again to download an updated PDF.</p>}
    <p role="status" className="text-sm">{status}</p>
  </section>;
}
