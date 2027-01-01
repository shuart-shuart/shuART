import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { BandcampPlayer } from '../src/components/BandcampPlayer';
import { bandcampEmbedUrl } from '../src/services/bandcampEmbed';

const art = (id: string) => `https://bandcamp.com/EmbeddedPlayer/${id}/size=large/bgcol=ffffff/linkcol=396f9d/minimal=true/transparent=true/`;

test('Bandcamp embed code becomes the art player, preferring the track over its album', () => {
  assert.equal(bandcampEmbedUrl('<iframe style="border: 0; width: 350px; height: 470px;" src="https://bandcamp.com/EmbeddedPlayer/album=40/size=large/bgcol=ffffff/linkcol=0687f5/tracklist=false/track=207/transparent=true/" seamless><a href="https://a.bandcamp.com/track/x">x</a></iframe>'), art('track=207'));
  assert.equal(bandcampEmbedUrl('https://bandcamp.com/EmbeddedPlayer/v=2/track=207/size=large/'), art('track=207'));
  assert.equal(bandcampEmbedUrl('https://bandcamp.com/EmbeddedPlayer/album=40/'), art('album=40'));
});

test('addresses without a Bandcamp player are refused', () => {
  for (const value of ['', 'https://a.bandcamp.com/track/x', 'https://bandcamp.com/EmbeddedPlayer/track=abc/', 'https://evil.example/https:/bandcamp.com/EmbeddedPlayer/track=1/', 'javascript:alert(1)'])
    assert.equal(bandcampEmbedUrl(value), null, value);
});

test('the player shows its label and names the track for screen readers', () => {
  const block = { id: 'b', type: 'bandcamp' as const, embed: 'https://bandcamp.com/EmbeddedPlayer/track=207/', label: 'Improvisation fragment 1', title: 'sprouting' };
  const html = renderToStaticMarkup(React.createElement(BandcampPlayer, { block }));
  assert.match(html, /<figcaption[^>]*>Improvisation fragment 1<\/figcaption>/);
  assert.match(html, /title="Improvisation fragment 1: sprouting"/);
  assert.match(html, /width:96px;height:96px/);
  assert.equal(renderToStaticMarkup(React.createElement(BandcampPlayer, { block: { ...block, embed: 'nope' } })), '');
});

test('the editor previews a valid player and explains a page address', async () => {
  const { BlockEditorItem } = await import('../src/components/editor/BlockEditorItem');
  const render = (embed: string) => renderToStaticMarkup(React.createElement(BlockEditorItem, { block: { id: 'b', type: 'bandcamp', embed }, index: 0, totalBlocks: 1, entryId: 'e', onUpdateBlock() {}, onMoveBlock() {}, onRemoveBlock() {} }));
  assert.match(render('https://bandcamp.com/EmbeddedPlayer/track=207/'), /<iframe/);
  assert.match(render('https://a.bandcamp.com/track/x'), /role="alert"/);
});
