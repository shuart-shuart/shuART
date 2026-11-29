import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import archive from '../src/data/archive.json';
import {ScoreImage} from '../src/components/ScoreImage';
import {prepareArchiveMedia,validateArchive} from '../src/services/githubPublishing';

test('score framing preserves the source, applies matching position and zoom, and defaults to a 3:2 landscape crop',()=>{
  const image={id:'score',url:'https://example.com/score.png',crop:{ratio:4/3,zoom:1.5,x:25,y:75}};
  const html=renderToStaticMarkup(React.createElement(ScoreImage,{image}));
  assert.match(html,/object-position:25% 75%/);assert.match(html,/scale\(1.5\)/);assert.match(html,/object-cover/);
  assert.match(html,/aspect-ratio:1.5/);
  const natural=renderToStaticMarkup(React.createElement(ScoreImage,{image:{...image,crop:undefined}}));
  assert.match(natural,/aspect-ratio:1.5/);
  assert.match(natural,/scale\(1\)/);
});
test('uploaded score and crop survive public media preparation, with invalid framing rejected',async()=>{
  const bundle=structuredClone(archive) as any;
  bundle.settings.about.introImage={id:'score',url:'data:image/png;base64,aGVsbG8=',crop:{ratio:1,zoom:2,x:40,y:60}};
  const prepared=await prepareArchiveMedia(bundle);
  assert.equal(prepared.media.length,1);
  assert.ok(prepared.bundle.settings.about!.introImage!.url.includes('/public/media/'));
  assert.deepEqual(prepared.bundle.settings.about!.introImage!.crop,bundle.settings.about.introImage.crop);
  bundle.settings.about.introImage.crop.zoom=0;
  assert.throws(()=>validateArchive(bundle),/Invalid About image crop/);
});
