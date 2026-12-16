import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_ABOUT, DEFAULT_FOOTER } from '../src/data/siteContent';
import { ArchiveBundle, CONTENT_PATH, connectGitHub, disconnectGitHub, isGitHubConnected, prepareArchiveMedia, publishArchive, readRepositoryArchive } from '../src/services/githubPublishing';
import { PUBLISHED_ARCHIVE, beginGitHubEditorSession, fetchEntries, fetchSiteSettings, getDraftArchive, replaceGitHubDraft, saveDraftArchive, saveEntry, saveTag, deleteEntryById } from '../src/services/storage';

const bundle = (): ArchiveBundle => ({
  version: 3,
  entries: [0,1].map(index => ({ id: `entry-${index}`, slug: `entry-${index}`, title: `Entry ${index}`, type: 'work', status: 'published', shortDescription: '', fullText: '', tagIds: [], subjects: [], relatedEntryIds: [], createdAt: '2026-10-05', updatedAt: '2026-10-05' })),
  tags: [{ id: 'tag-copying', label: 'copying' }],
  settings: { showWander: true, typography: 'a', updatedAt: '2026-10-05', about: structuredClone(DEFAULT_ABOUT), footer: structuredClone(DEFAULT_FOOTER) },
});
let calls: { path: string; method: string; body: any }[] = [];
let contentSha = 'content-old';
let rejectRef = false;
let unauthorized = false;
let remote = bundle();
let baseline = bundle();
function setup() {
  disconnectGitHub(); calls = []; contentSha = 'content-old'; rejectRef = false; unauthorized = false; remote = bundle(); baseline = bundle();
  const memory = new Map<string,string>();
  Object.defineProperty(globalThis, 'localStorage', {configurable:true,value:{getItem:(k:string)=>memory.get(k) ?? null,setItem:(k:string,v:string)=>memory.set(k,v),removeItem:(k:string)=>memory.delete(k)}});
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input));
    assert.equal(url.origin, 'https://api.github.com');
    const path = url.pathname.replace('/repos/shuart-shuart/shuART', '');
    const method = init?.method || 'GET';
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({path,method,body});
    if (unauthorized) return Response.json({}, {status:401});
    if (!path) return Response.json({permissions:{push:true}});
    if (path === `/contents/${CONTENT_PATH}`) return Response.json({sha:contentSha,encoding:'base64',content:Buffer.from(JSON.stringify(remote)).toString('base64')});
    if (path === '/git/ref/heads/main') return Response.json({object:{sha:'head-latest'}});
    if (path === '/git/commits/head-latest') return Response.json({tree:{sha:'tree-original'}});
    if (path.startsWith('/git/blobs/')) return Response.json({encoding:'base64',content:Buffer.from(JSON.stringify(baseline)).toString('base64')});
    if (path === '/git/blobs') return Response.json({sha:body.encoding === 'utf-8' ? 'archive-new' : 'media-new'});
    if (path === '/git/trees') return Response.json({sha:'tree-new'});
    if (path === '/git/commits') return Response.json({sha:'commit-new'});
    if (path === '/git/refs/heads/main') return Response.json({}, {status:rejectRef ? 422 : 200});
    throw new Error(`Unexpected mock API path: ${path}`);
  }) as typeof fetch;
  return memory;
}
const connect = () => connectGitHub('github_pat_test_not_a_real_credential');

test('connection validates repository; token is never persisted; disconnect revokes session', async () => {
  const memory = setup();
  assert.equal(isGitHubConnected(),false);
  await assert.rejects(connectGitHub('classic-token'), /fine-grained/);
  const snapshot = await connect();
  assert.equal(snapshot.sha,'content-old');
  assert.equal(isGitHubConnected(),true);
  assert.equal(memory.size,0);
  disconnectGitHub();
  await assert.rejects(readRepositoryArchive(), /Connect GitHub/);
});

test('publishes unicode text and deduplicated media atomically on latest code tree', async () => {
  setup(); await connect(); calls = [];
  const draft = bundle();
  draft.entries[0].title = '测试 🎵';
  const embedded = 'data:image/png;base64,' + Buffer.from('sample-media').toString('base64');
  draft.entries[0].images = [{id:'a',url:embedded}];
  draft.entries[1].images = [{id:'b',url:embedded}];
  const result = await publishArchive(draft,'content-old');
  assert.equal(result.commitSha,'commit-new');
  assert.equal(result.contentSha,'archive-new');
  assert.equal(result.changed,true);
  assert.equal(draft.entries[0].images![0].url,embedded, 'input draft remains intact');
  assert.match(result.bundle.entries[0].images![0].url, /^https:\/\/raw.githubusercontent.com\/shuart-shuart\/shuART\/main\/public\/media\/[a-f0-9]{64}\.png$/);
  assert.equal(result.bundle.entries[0].images![0].url,result.bundle.entries[1].images![0].url);
  const blobs = calls.filter(c=>c.path==='/git/blobs');
  assert.equal(blobs.length,2);
  assert.match(blobs.find(c=>c.body.encoding==='utf-8')!.body.content,/测试 🎵/);
  assert.doesNotMatch(blobs.find(c=>c.body.encoding==='utf-8')!.body.content,/data:image/);
  const tree = calls.find(c=>c.path==='/git/trees')!;
  assert.equal(tree.body.base_tree,'tree-original');
  assert.equal(tree.body.tree.length,2);
  const commit = calls.find(c=>c.path==='/git/commits')!;
  assert.deepEqual(commit.body.parents,['head-latest']);
  assert.equal(calls.at(-1)!.path,'/git/refs/heads/main');
  assert.equal(calls.at(-1)!.body.force,false);
});

test('changed content stops before any writes; unchanged content creates no commit', async () => {
  setup(); await connect(); contentSha='someone-else-updated'; calls=[];
  remote.entries[0].title='GitHub edit';
  const conflict=bundle(); conflict.entries[0].title='Browser edit';
  await assert.rejects(publishArchive(conflict,'content-old'),/both your draft and GitHub changed.*title/);
  assert.equal(calls.some(c=>c.method!=='GET'),false);
  contentSha='content-old'; remote=bundle(); calls=[];
  const result=await publishArchive(bundle(),'content-old');
  assert.equal(result.changed,false);
  assert.equal(calls.some(c=>c.method!=='GET'),false);
});

test('a clash lists both versions; publishing again with choices applies them', async () => {
  setup(); await connect(); contentSha='someone-else-updated';
  remote.entries[0].title='GitHub edit'; remote.entries[1].shortDescription='GitHub description';
  const draft=bundle(); draft.entries[0].title='Browser edit'; draft.entries[1].shortDescription='Browser description';
  const error=await publishArchive(draft,'content-old').then(()=>null,e=>e);
  assert.equal(error?.name,'MergeConflictError');
  assert.deepEqual(error.conflicts.map((c:any)=>[c.key,c.mine,c.github]),[
    ['entries[entry-0].title','Browser edit','GitHub edit'],
    ['entries[entry-1].shortDescription','Browser description','GitHub description'],
  ]);
  calls=[];
  const result=await publishArchive(draft,'content-old',()=>{},()=>true,{'entries[entry-0].title':'github','entries[entry-1].shortDescription':'mine'});
  assert.equal(result.changed,true);
  const committed=JSON.parse(calls.find(c=>c.path==='/git/blobs'&&c.body.encoding==='utf-8')!.body.content);
  assert.equal(committed.entries[0].title,'GitHub edit');
  assert.equal(committed.entries[1].shortDescription,'Browser description');
  assert.equal(result.bundle.entries[0].title,'GitHub edit','the browser draft takes the chosen versions too');
});

test('reviews the merged public changes before any writes and leaves a cancelled draft intact', async () => {
  setup(); await connect(); calls = [];
  contentSha = 'someone-else-updated';
  remote.entries[1].title = 'Remote title';
  const draft = bundle();
  draft.entries[0].title = 'Edited title';
  draft.entries[0].notesForArtist = 'Private note';
  draft.entries.push({ ...draft.entries[0], id: 'private', slug: 'private', title: 'Private draft', status: 'draft' });
  draft.tags[0].label = 'Copies';
  draft.settings.about!.title = 'Updated About';
  await assert.rejects(publishArchive(draft, 'content-old', undefined, changes => {
    assert.deepEqual(changes, ['1 entry updated · Edited title', '1 subject updated · Copies', 'About updated']);
    assert.equal(calls.some(call => call.method !== 'GET'), false);
    return false;
  }), /Publishing cancelled/);
  assert.equal(calls.some(call => call.method !== 'GET'), false);
  assert.equal(draft.entries[0].notesForArtist, 'Private note');
  await publishArchive(draft, 'content-old');
  assert.equal(calls.at(-1)?.method, 'PATCH');
});

test('ref rejection never forces an update and does not modify caller draft', async () => {
  setup(); await connect(); rejectRef=true;
  const draft=bundle(); draft.entries[0].title='new';
  await assert.rejects(publishArchive(draft,'content-old'),/changed during publishing|branch rules/);
  assert.equal(draft.entries[0].title,'new');
  assert.equal(calls.at(-1)!.body.force,false);
});

test('rejects unsupported or oversized media and invalid duplicate entries', async () => {
  setup();
  const draft=bundle(); draft.entries[0].images=[{id:'a',url:'data:image/svg+xml;base64,PHN2Zz4='}];
  await assert.rejects(prepareArchiveMedia(draft),/Unsupported/);
  draft.entries[0].images![0].url='data:application/pdf;base64,'+Buffer.alloc(2*1024*1024+1).toString('base64');
  await assert.rejects(prepareArchiveMedia(draft),/2 MB/);
  draft.entries[0].images=[]; draft.entries.push(draft.entries[0]);
  await assert.rejects(prepareArchiveMedia(draft),/duplicate/);
});

test('public readers ignore local drafts; reconnect retains drafts and their baseline', async () => {
  const memory=setup();
  const draft=bundle(); draft.entries[0].title='LOCAL ONLY'; draft.settings.about!.biography='LOCAL BIO';
  await saveDraftArchive(draft);
  assert.deepEqual(await fetchEntries(),PUBLISHED_ARCHIVE.entries);
  assert.deepEqual(await fetchSiteSettings(),PUBLISHED_ARCHIVE.settings);
  await connect(); await beginGitHubEditorSession(remote,'content-old');
  const editing=getDraftArchive(); editing.entries[0].title='KEPT DRAFT'; await saveDraftArchive(editing);
  disconnectGitHub(); await connect();
  const restored=await beginGitHubEditorSession(remote,'new-remote-sha');
  assert.equal(restored.entries[0].title,'KEPT DRAFT');
  assert.equal(memory.get('shuart_github_draft_base_v3'),'new-remote-sha','draft is synced to the latest GitHub content');
  assert.equal([...memory.values()].some(value=>value.includes('github_pat_')),false);
});

test('connecting brings independent GitHub changes into the draft; clashing changes leave the draft untouched', async () => {
  const memory=setup();
  await connect(); await beginGitHubEditorSession(remote,'content-old');
  const editing=getDraftArchive(); editing.entries[0].title='MY EDIT'; await saveDraftArchive(editing);
  const changed=bundle(); changed.entries[1].title='EDITED ON GITHUB';
  disconnectGitHub(); await connect();
  const synced=await beginGitHubEditorSession(changed,'sha-2');
  assert.equal(synced.entries[0].title,'MY EDIT');
  assert.equal(synced.entries[1].title,'EDITED ON GITHUB');
  assert.equal(memory.get('shuart_github_draft_base_v3'),'sha-2');
  baseline=changed; // the blob for sha-2
  const clash=structuredClone(changed); clash.entries[0].title='CLASH ON GITHUB';
  disconnectGitHub(); await connect();
  const kept=await beginGitHubEditorSession(clash,'content-old'); // base differs -> reads baseline blob
  assert.equal(kept.entries[0].title,'MY EDIT');
});

test('empty entries and tags stay empty; saving after deletion does not resurrect examples', async () => {
  setup(); await connect(); await beginGitHubEditorSession(remote,'content-old');
  const empty={...bundle(),entries:[],tags:[]}; await replaceGitHubDraft(empty,'content-old');
  assert.equal(getDraftArchive().entries.length,0);
  const entry=bundle().entries[0];
  const updated=await saveEntry(entry,[]);
  assert.deepEqual(updated.map(e=>e.id),[entry.id]);
  await deleteEntryById(entry.id,updated);
  assert.equal(getDraftArchive().entries.length,0);
  const tag=bundle().tags[0];
  const tags=await saveTag(tag,[]);
  assert.deepEqual(tags.map(t=>t.id),[tag.id]);
});

test('expired token clears session without leaking API error details', async () => {
  setup(); await connect(); unauthorized=true;
  await assert.rejects(readRepositoryArchive(),/expired or was rejected/);
  assert.equal(isGitHubConnected(),false);
});

test('legacy browser edits can migrate without changing the published archive', async () => {
  const memory=setup();
  const legacy=bundle(); legacy.settings.about!.title='My edited About';
  memory.set('hongshuying_archive_entries_v2', JSON.stringify(legacy.entries));
  memory.set('hongshuying_archive_settings_v2', JSON.stringify(legacy.settings));
  const { getLegacyBrowserArchive } = await import('../src/services/storage');
  const imported=getLegacyBrowserArchive()!;
  assert.equal(imported.settings.about!.title,'My edited About');
  assert.deepEqual(await fetchSiteSettings(),PUBLISHED_ARCHIVE.settings);
  assert.ok(memory.get('hongshuying_archive_settings_v2'));
});

test('only known legacy SVG previews are mapped to existing repository assets', async () => {
  setup();
  const { default: urls }=await import('../src/data/legacyMediaUrls.json');
  const [embedded,url]=Object.entries(urls)[0];
  const draft=bundle(); draft.entries[0].images=[{id:'legacy',url:embedded}];
  const prepared=await prepareArchiveMedia(draft);
  assert.equal(prepared.bundle.entries[0].images![0].url,url);
  assert.equal(prepared.media.length,0);
});

test('publication excludes drafts, review notes and media that belongs only to drafts', async () => {
  setup(); await connect();
  const draft=bundle();
  draft.entries[0].notesForArtist='CONFIDENTIAL REVIEW';
  draft.entries[1].status='draft'; draft.entries[1].fullText='PRIVATE DRAFT';
  draft.entries[1].images=[{id:'private-image',url:'data:image/png;base64,cHJpdmF0ZQ=='}];
  const prepared=await prepareArchiveMedia(draft);
  assert.equal(prepared.bundle.entries.length,1);
  assert.equal(prepared.bundle.entries[0].notesForArtist,undefined);
  assert.equal(prepared.media.length,0);
  assert.doesNotMatch(JSON.stringify(prepared.bundle),/CONFIDENTIAL REVIEW|PRIVATE DRAFT/);
  const result=await publishArchive(draft,'content-old');
  assert.equal(result.bundle.entries.length,2,'local drafts are retained after publish');
  assert.equal(result.bundle.entries[0].notesForArtist,'CONFIDENTIAL REVIEW');
  assert.equal(result.bundle.entries[1].fullText,'PRIVATE DRAFT');
  const archiveBlob=calls.find(c=>c.path==='/git/blobs'&&c.body.encoding==='utf-8')!;
  assert.doesNotMatch(archiveBlob.body.content,/CONFIDENTIAL REVIEW|PRIVATE DRAFT/);
});


test('stale drafts merge independent GitHub settings and retain local entry edits and private drafts', async () => {
  setup(); await connect(); contentSha='new-content'; calls=[];
  remote.settings.index={title:'Index',description:'New published introduction'};
  remote.entries[1].shortDescription='Remote edit';
  const draft=bundle(); draft.entries[0].title='Browser edit'; draft.entries[0].notesForArtist='Private note';
  draft.entries.push({...draft.entries[0],id:'private',slug:'private',status:'draft'});
  const result=await publishArchive(draft,'content-old');
  assert.equal(result.bundle.entries[0].title,'Browser edit');
  assert.equal(result.bundle.entries[1].shortDescription,'Remote edit');
  assert.equal(result.bundle.settings.index!.title,'Index');
  assert.equal(result.bundle.entries.find(entry=>entry.id==='private')!.status,'draft');
  const content=JSON.parse(calls.find(call=>call.path==='/git/blobs' && call.body.encoding==='utf-8')!.body.content);
  assert.equal(content.entries.length,2);
  assert.equal(content.entries[0].notesForArtist,undefined);
  assert.equal(content.settings.index.title,'Index');
  assert.equal(draft.settings.index,undefined,'caller draft stays intact');
});

test('publishes more than 20 MB of new media with progress and one final archive commit', async () => {
  setup(); await connect(); calls=[];
  const draft=bundle();
  draft.entries[0].images=Array.from({length:11},(_,index)=>{
    const bytes=Buffer.alloc(2*1024*1024,index);
    return {id:`large-${index}`,url:'data:image/jpeg;base64,'+bytes.toString('base64')};
  });
  const progress:string[]=[];
  const result=await publishArchive(draft,'content-old',message=>progress.push(message));
  const blobs=calls.filter(call=>call.path==='/git/blobs');
  assert.equal(blobs.filter(call=>call.body.encoding==='base64').length,11);
  assert.equal(blobs.filter(call=>call.body.encoding==='utf-8').length,1);
  assert.equal(calls.filter(call=>call.path==='/git/commits' && call.method==='POST').length,1);
  assert.ok(progress.some(message=>message.includes('Uploading media 11 of 11')));
  assert.equal(calls.at(-1)!.path,'/git/refs/heads/main');
  assert.equal(calls.at(-1)!.body.force,false);
  assert.equal(result.bundle.entries[0].images!.length,11);
  assert.ok(result.bundle.entries[0].images!.every(image=>!image.url.startsWith('data:')));
});

test('scheduled work, embedded media and private subjects stay local while unrelated edits publish', async () => {
  setup(); await connect();
  const draft = bundle();
  const reminder = '2999-01-01T12:00:00Z';
  draft.entries.push({...draft.entries[0], id:'pending',slug:'pending',title:'HELD WORK',
    publishAt:reminder,tagIds:['held-tag'],images:[{id:'test',url:'data:image/png;base64,cHJpdmF0ZQ=='}]});
  draft.tags.push({id:'held-tag',label:'HELD SUBJECT'});
  draft.entries[1].title='Public change';
  draft.settings.showWander=false;
  const result=await publishArchive(draft,'content-old',undefined,summary=>{
    assert.doesNotMatch(summary.join(' '),/HELD/);
    return true;
  });
  assert.equal(result.publicBundle.entries[1].title,'Public change');
  assert.equal(result.publicBundle.settings.showWander,false);
  assert.equal(result.bundle.entries[2].publishAt,reminder);
  assert.equal(result.bundle.tags.length,2);
  assert.equal(result.publicBundle.tags.length,1);
  assert.doesNotMatch(JSON.stringify(calls),/pending|HELD|held-tag|2999-|cHJpdmF0ZQ/);
  assert.equal(calls.filter(c=>c.path==='/git/blobs').length,1);
});

test('a scheduled revision preserves its public version, including across a slug change',async()=>{
  for(const rename of [true,false]){
    setup(); await connect();
    const draft=bundle();
    const edit=draft.entries[0];
    if(rename){edit.aliases=[edit.id]; edit.id=edit.slug='new-secret-slug';}
    edit.title='HELD VERSION';
    edit.publishAt='2999-01-01T00:00:00Z';
    draft.entries[1].title='Other update';
    const result=await publishArchive(draft,'content-old');
    assert.equal(result.publicBundle.entries[0].title,'Entry 0');
    assert.equal(result.publicBundle.entries[0].slug,'entry-0');
    assert.equal(result.bundle.entries[0].title,'HELD VERSION');
    assert.doesNotMatch(JSON.stringify(calls),/HELD VERSION|new-secret-slug/);
    delete edit.publishAt;
    assert.equal((await prepareArchiveMedia(draft)).bundle.entries[0].title,'HELD VERSION');
  }
});

test('a passed, empty or malformed reminder never grants publication permission',async()=>{
  for(const publishAt of ['2000-01-01T10:00:00Z','bad date','']){
    const draft=bundle();
    draft.entries[0].publishAt=publishAt;
    const result=await prepareArchiveMedia(draft);
    assert.deepEqual(result.bundle.entries.map(e=>e.id),['entry-1']);
  }
});

test('private links and shared pending media stop publication before writes',async()=>{
  for(const kind of ['subject','related','inline','media']){
    setup(); await connect();
    const draft=bundle();
    const image={id:'new-image',url:'data:image/png;base64,cHJpdmF0ZQ=='};
    draft.entries.push({...draft.entries[1],id:'secret',slug:'secret',status:'draft',images:[image]});
    if(kind==='related') draft.entries[0].relatedEntryIds=['secret'];
    if(kind==='subject') draft.tags[0].linkedNoteId='secret';
    if(kind==='inline') draft.entries[0].shortDescription='Read [[secret|a note]]';
    if(kind==='media') draft.entries[0].images=[image];
    await assert.rejects(publishArchive(draft,'content-old'),/Nothing was uploaded/);
    assert.ok(calls.every(c=>c.method==='GET'));
  }
});

test('scheduled work cannot overwrite independent remote changes during refresh',async()=>{
  setup(); await connect();
  contentSha='content-new';
  remote.entries[0].shortDescription='New remote description';
  const draft=bundle();
  draft.entries[0].publishAt='2999-12-31T00:00:00Z';
  draft.entries[0].title='HELD EDIT';
  draft.entries[1].title='Second work';
  const result=await publishArchive(draft,'content-old');
  assert.equal(result.publicBundle.entries[0].shortDescription,'New remote description');
  assert.equal(result.publicBundle.entries[0].title,'Entry 0');
  assert.equal(result.bundle.entries[0].title,'HELD EDIT');
  assert.equal(result.publicBundle.entries[1].title,'Second work');
  assert.doesNotMatch(JSON.stringify(calls),/HELD EDIT/);
});

test('an unsafe repository baseline requires review before any writes', async()=>{
  setup(); await connect();
  remote.entries[0].publishAt='2999-01-01T00:00:00Z';
  await assert.rejects(publishArchive(bundle(),'content-old'),/unreleased entry/);
  assert.ok(calls.every(c=>c.method==='GET'));
});
