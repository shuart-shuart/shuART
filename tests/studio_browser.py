"""Synthetic integration tests against the local Vite fixture. No real accounts."""
import os,re,json
from playwright.sync_api import sync_playwright,expect
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/chromium'))
 ctx=b.new_context()
 ctx.add_init_script('const openWindow=window.open.bind(window);window.open=(...args)=>{const w=openWindow(...args);w.print=()=>{w.printReady=true};return w}')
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
 label=p.get_by_label
 csv='Catalogue ID,Record type,Artwork / title,Year (source),Medium,Dimensions / duration,Edition (source),Confirmed retail,Currency,Website reference\nHSY-001,Artwork,Print,2024,Ink,20 cm,3 AP,9876,SGD,https://hongshuying.art/entry/sample/'
 label('Catalogue Excel').set_input_files({'name':'catalogue.csv','mimeType':'text/csv','buffer':csv.encode()})
 expect(p.get_by_text('1 catalogue records ·',exact=False)).to_contain_text('0 session objects')
 click('List view');label('Search inventory').fill('001');click('Add physical object')
 label('Actual edition').fill('1/3');label('Availability').select_option('available')
 label('I have verified').check();label('Include in consignment').check();label('Consignee').fill('Example')
 with p.expect_download() as d:click('Export selected consignment list')
 assert 'SGD 9876' in open(d.value.path()).read()
 print('Consignment passed')
 click('certificates');label('Verified object').select_option(index=1);label('Optional reverse').check();label('Installation / care').fill('Keep dry')
 label('I have verified').check()
 with ctx.expect_page() as popup:click('Print / Save as PDF (unsigned)')
 q=popup.value
 q.wait_for_function('window.printReady===true',polling=100,timeout=6000)
 assert q.evaluate('document.images[0].naturalWidth>0')
 pdf=q.pdf(prefer_css_page_size=True)
 assert pdf.startswith(b'%PDF-')
 if os.getenv('QA_PDF'):open(os.environ['QA_PDF'],'wb').write(pdf)
 q.close();print('Certificate passed')
 click('portfolio');click('Sales');click('Add verified object · HSY-001 · 1/3')
 expect(label('Retail price (include currency)')).to_have_value('SGD 9876')
 expect(p.get_by_text('Generate Google Slides')).to_be_disabled()
 label('I confirm').check();click('Generate Google Slides');expect(p.get_by_text('Edit in Google Slides')).to_be_visible()
 assert '9876' in payload[-1]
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
 click('applications')
 click('Choose tracker from Drive');label('Open call',exact=True).select_option(index=1)
 expect(label('Proposal')).to_have_value('Original notes')
 label('Done 1').check();label('HSY-001 · Print').check();click('Open shortlist in Portfolio Maker')
 click('Use application shortlist');click('Generate Google Slides')
 expect(p.get_by_text('Edit in Google Slides')).to_be_visible()
 assert 'Print' in payload[-1] and '9876' not in payload[-1]
 click('applications');click('Attach latest generated Slides')
 p.on('dialog',lambda d:d.accept());click('Save version to tracker')
 expect(p.get_by_text('Saved a version',exact=False)).to_be_visible()
 assert 'testdeck' in json.dumps(writes) and '9876' not in json.dumps(writes)
 assert tracker_rows[1][3:8]==['Sample call','Tomorrow','Considering','Statement','HSY-001']
 click('Connect tracker');label('Open call',exact=True).select_option(index=1)
 expect(label('Supporting materials')).to_have_value('https://docs.google.com/presentation/d/testdeck/edit')
 tracker_rows[-1][1]='external-revision'
 click('Save version to tracker')
 expect(p.get_by_text('Save not confirmed',exact=False)).to_be_visible()
 assert len(writes)==1
 assert not errors,errors
 print('Application and shared data passed')
 b.close()
