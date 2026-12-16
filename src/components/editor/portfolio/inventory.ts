import type { RegisterCandidate } from './register';
export type ObjectStatus = 'unverified' | 'available' | 'reserved' | 'consigned' | 'sold' | 'nfs';
export type InventoryObject = { id:string; catalogueId:string; edition:string; status:ObjectStatus; location:string; condition:string; retail:string; verified:boolean };
export function newObject(c: RegisterCandidate): InventoryObject {
 return {id:crypto.randomUUID(), catalogueId:c.catalogueId, edition:'', status:'unverified', location:'', condition:'',retail:c.price,verified:false};
}
export function eligible(o: InventoryObject) { return o.verified && !!o.edition.trim() && !!o.retail.trim() && (o.status==='available'||o.status==='consigned'); }
export function csvCell(s:string) {
 const safe = /^[\s\u0000-\u001f]*[=+\-@]/.test(s)||/^[\t\r\n]/.test(s) ? "'"+s : s;
 return '"'+safe.replace(/"/g,'""')+'"';
}
export function csvTable(rows:string[][]) { return rows.map(r=>r.map(csvCell).join(',')).join('\r\n'); }
export function consignmentCSV(objects:InventoryObject[], catalogue:RegisterCandidate[], recipient:string) {
 return csvTable([['Consignee','Catalogue ID','Artwork','Year','Medium','Dimensions','Edition','Retail price'], ...objects.filter(eligible).flatMap(o=>{
 const c=catalogue.find(x=>x.catalogueId===o.catalogueId);
 return c?[[recipient,c.catalogueId,c.title,c.year||'',c.medium||'',c.size,o.edition,o.retail]]:[];
 })]);
}
export function objectPatchCSV(objects:InventoryObject[]) {
 return csvTable([['Session object ID','Catalogue ID','Edition','Status','Location','Condition','Retail price','Verified'],...objects.map(o=>[o.id,o.catalogueId,o.edition,o.status,o.location,o.condition,o.retail,o.verified?'yes':'no'])]);
}
export function imagePatchCSV(catalogue:RegisterCandidate[], urls:Record<string,string>) {
 return csvTable([['Catalogue ID','Website parent ID','Image ID','Image link','Evidence'],...catalogue.filter(c=>c.imageId && urls[c.catalogueId]).map(c=>[c.catalogueId,c.parentId,c.imageId!,urls[c.catalogueId],'Matched or manually selected; review before master update'])]);
}
