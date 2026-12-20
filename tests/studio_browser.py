from pathlib import Path
"""Synthetic integration tests against the local Vite fixture. No real accounts."""
import os,re,json,fitz,io,zipfile
from playwright.sync_api import sync_playwright,expect
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/chromium'))
 ctx=b.new_context()
 p=ctx.new_page()
 p.set_default_timeout(7000)
 errors=[];payload=[];writes=[]
 tracker_rows=[['Call key','Revision','Application JSON','Call','Deadline','Status','Outstanding tasks','Selected artwork IDs','Document links','Application ID','Saved (UTC)']]
 p.on('pageerror',lambda e:errors.append(str(e)))
 def handle(route):
  req=route.request
  def reply(**kw):route.fulfill(headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'GET,POST,OPTIONS'},**kw)
  if req.method=='OPTIONS':return reply(body='')
  if 'example.org' in req.url:return reply(content_type='image/svg+xml',body='<svg xmlns="http://www.w3.org/2000/svg" width="210" height="120"><circle fill="teal" cx="100" cy="60" r="55"/></svg>')
  if '/drive/v3/files/mock?' in req.url:
   assert req.method=='GET'
   return reply(body=book.getvalue(),content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
  if 'sheets.googleapis.com' in req.url:
   if req.method=='POST':
    writes.append(req.post_data_json)
    values=writes[-1]['requests'][-1]['appendCells']['rows'][-1]['values']
    tracker_rows.append([v['userEnteredValue']['stringValue'] for v in values])
    return reply(json={})
   if 'Studio%20Applications' in req.url:return reply(json={'values':tracker_rows})
   if '/values/' in req.url:return reply(json={'values':[['Call','Application info needed','Show when/how','HOW','Idea','Cost','Deadline'],['Sample call','CV\nStatement','Summer','Online','Original notes','Free','Tomorrow']]})
   return reply(json={'sheets':[{'properties':{'sheetId':77,'title':'Studio Applications'}}]})
  if 'slides.googleapis.com' in req.url:
   if req.url.endswith('batchUpdate'):
    payload.append(req.post_data)
    return reply(json={'replies':[{} for _ in req.post_data_json['requests']]})
   return reply(json={'presentationId':'testdeck','pageSize':{'width':{'magnitude':720,'unit':'PT'},'height':{'magnitude':405,'unit':'PT'}},'slides':[]})
  return route.abort()
 ctx.route(re.compile('^https:'),handle)
 p.goto('http://127.0.0.1:3000/tests/studio.html',timeout=60000)
 def click(s):p.get_by_role('button',name=s,exact=True).click()
 def label(name,**kw):return p.get_by_label(name,**kw).filter(visible=True)
 csv='Catalogue ID,Record type,Artwork / title,Year (source),Medium,Dimensions / duration,Edition (source),Confirmed retail,Currency,Website reference\nHSY-001,Artwork,Print,2024,Ink,20 cm,3 AP,9876,SGD,https://hongshuying.art/entry/sample/'
 label('Catalogue Excel').set_input_files({'name':'catalogue.csv','mimeType':'text/csv','buffer':csv.encode()})
 expect(p.get_by_text('1 catalogue records ·',exact=False)).to_contain_text('0 session objects')
 click('List view');label('Search inventory').fill('001');click('Add physical object')
 label('Actual edition').fill('1/3');label('Availability').select_option('available')
 label('I have verified').check();label('Include in consignment').check();label('Consignee').fill('Example')
 with p.expect_download() as d:click('Export selected consignment list')
 assert 'SGD 9876' in open(d.value.path()).read()
 print('Consignment passed')
 p.get_by_text('Private reference for certificate',exact=True).click()
 synthetic=p.evaluate('''()=>{const c=document.createElement('canvas');const g=c.getContext('2d');g.fillStyle='teal';g.fillRect(25,25,250,100);return c.toDataURL().split(',')[1]}''')
 import base64
 label('Private image HSY-001').set_input_files({'name':'synthetic.png','mimeType':'image/png','buffer':base64.b64decode(synthetic)})
 expect(p.get_by_alt_text('Private reference')).to_be_visible()
 click('certificates');label('Verified object').select_option(index=1);label('Optional reverse').check();label('Installation / care').fill('Keep dry')
 expect(label('Artwork image')).to_have_value('local')
 label('Artwork title').fill('Print 印刷作品')
 label('Artwork image').select_option('public')
 click('inventory');expect(label('Consignee')).to_have_value('Example')
 click('certificates');expect(label('Installation / care')).to_have_value('Keep dry')
 pdf_button=p.get_by_role('button',name='Download A5 PDF (unsigned)')
 label('About the artwork').fill('短句text\n'*60)
 expect(p.get_by_text('Export blocked.',exact=False)).to_be_visible()
 expect(pdf_button).to_be_disabled()
 label('About the artwork').fill('Synthetic example 範例')
 label('I have verified').check()
 with p.expect_download() as result:pdf_button.click()
 assert result.value.suggested_filename=='HONG Shu-ying_Artist Certificate_Print 印刷作品.pdf'
 pdf=Path(result.value.path()).read_bytes()
 with fitz.open(stream=pdf,filetype='pdf') as doc:
  assert len(doc)==2 and 'Unsigned' in doc.metadata['title']
  for page in doc:
   assert abs(page.rect.width*25.4/72-148)<0.001 and abs(page.rect.height*25.4/72-210)<0.001
   assert page.get_images()
 if os.getenv('QA_PDF'):open(os.environ['QA_PDF'],'wb').write(pdf)
 label('Optional reverse').uncheck()
 expect(pdf_button).to_be_disabled()
 label('I have verified').check()
 with p.expect_download() as result:pdf_button.click()
 with fitz.open(result.value.path(),filetype='pdf') as doc:assert len(doc)==1
 print('Certificate passed')
 click('portfolio');click('Sales');click('Add verified object · HSY-001 · 1/3')
 expect(label('Retail price (include currency)')).to_have_value('SGD 9876')
 expect(p.get_by_text('Generate Google Slides')).to_be_disabled()
 label('I confirm').check();click('Generate Google Slides');expect(p.get_by_text('Edit in Google Slides')).to_be_visible()
 assert '9876' in payload[-1] and 'blob:' not in payload[-1] and 'https://example.org/test.png' in payload[-1]
 click('inventory');label('retail',exact=True).fill('SGD 123')
 click('certificates');expect(pdf_button).to_be_disabled()
 click('portfolio')
 expect(label('Retail price (include currency)')).to_have_value('SGD 123')
 expect(p.get_by_text('Generate Google Slides')).to_be_disabled()
 expect(p.get_by_role('button',name='Download PDF')).to_be_disabled()
 assert '9876' not in str(ctx.storage_state()) and '123' not in p.url
 click('Application')
 print('Sales passed')
 click('inventory')
 p.get_by_text('Read master from Google Drive').click()
 label('Optional Google Picker').fill('mock-browser-key')
 p.evaluate('''() => {
 window.google.picker={
 DocsView:class{setMimeTypes(mime){this.mime=mime}},
 PickerBuilder:class{
 setAppId(){return this} setDeveloperKey(){return this} setOAuthToken(){return this}
 addView(view){this.view=view;return this} setCallback(cb){this.cb=cb;return this}
 build(){return this} dispose(){} setVisible(){this.cb({action:'picked',docs:[{id:'mock',mimeType:this.view.mime}]})}
 }};
 }''')
 # Minimal synthetic OOXML with inline strings read through the mocked Drive picker.
 book=io.BytesIO()
 with zipfile.ZipFile(book,'w') as z:
  z.writestr('xl/workbook.xml','<workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheet name="Catalogue" r:id="rId1"/></workbook>')
  z.writestr('xl/_rels/workbook.xml.rels','<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>')
  rows=''.join('<row>'+''.join(f'<c r="{chr(65+i)}{n}" t="inlineStr"><is><t>{v}</t></is></c>' for i,v in enumerate(row.split(',')))+'</row>' for n,row in enumerate(csv.splitlines(),1))
  z.writestr('xl/worksheets/sheet1.xml','<worksheet>'+rows+'</worksheet>')
 p.on('dialog',lambda d:d.accept())
 click('Choose Excel from Drive')
 expect(p.get_by_text('1 catalogue records ·',exact=False)).to_contain_text('0 session objects')
 expect(label('Consignee')).to_have_value('')
 click('applications')
 click('Choose tracker from Drive');label('Open call',exact=True).select_option(index=1)
 expect(label('Proposal')).to_have_value('Original notes')
 label('Done 1').check();label('HSY-001 · Print').check();click('Open shortlist in Portfolio Maker')
 click('Use application shortlist');click('Generate Google Slides')
 expect(p.get_by_text('Edit in Google Slides')).to_be_visible()
 assert 'Print' in payload[-1] and '9876' not in payload[-1]
 click('applications');click('Attach latest generated Slides')
 click('Save version to tracker')
 expect(p.get_by_text('Saved a version',exact=False)).to_be_visible()
 assert 'testdeck' in json.dumps(writes) and '9876' not in json.dumps(writes)
 assert tracker_rows[1][3:8]==['Sample call','Tomorrow','Considering','Statement','HSY-001']
 click('Connect tracker');label('Open call',exact=True).select_option(index=1)
 expect(label('Supporting materials')).to_have_value('https://docs.google.com/presentation/d/testdeck/edit')
 tracker_rows[-1][1]='external-revision'
 click('Save version to tracker')
 expect(p.get_by_text('Save not confirmed',exact=False)).to_be_visible()
 assert len(writes)==1
 click('inventory');click('Clear studio session')
 expect(p.get_by_text('1 catalogue records ·',exact=False)).to_have_count(0)
 assert 'mock-browser-key' not in str(ctx.storage_state())
 assert not errors,errors
 print('Application and shared data passed')
 b.close()
