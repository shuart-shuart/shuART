import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {TEXT_TREATMENTS,toggleTextTreatment} from '../src/services/textTreatments';
import {renderFormattedText,formattedTextToPlainText,applyHyperlink} from '../src/services/formatting';
import {formattedBodyToHtml} from '../src/services/bodyHtml';
import {sanitizeContentHtml,htmlContentToText} from '../src/services/htmlContent';
import {BodyTextEditor} from '../src/components/editor/BodyTextEditor';
import {entryBodyText, withoutLegacyBodyFields} from '../src/services/blockUtils';
import type {Entry} from '../src/types';
const render=(text:string)=>renderToStaticMarkup(React.createElement(React.Fragment,null,renderFormattedText(text)));
test('all body text treatments toggle selected Chinese text and keep the editable selection',()=>{
 for(const treatment of TEXT_TREATMENTS){
  const text='学习笔迹 notes';const applied=toggleTextTreatment(text,0,4,treatment.id);
  assert.equal(applied.newText.slice(applied.newStart,applied.newEnd),'学习笔迹');
  assert.equal(toggleTextTreatment(applied.newText,applied.newStart,applied.newEnd,treatment.id).newText,text);
 }
 const partial=toggleTextTreatment('[bold]Paper[/bold]',7,10,'bold');assert.equal(partial.newText,'[bold]P[/bold]ape[bold]r[/bold]');
 const inserted=toggleTextTreatment('',0,0,'bold');assert.equal(inserted.newText,'[bold][/bold]');assert.equal(inserted.newStart,6);assert.equal(inserted.newEnd,6);
});
test('multiline selections retain paragraph boundaries and bullet prefixes on apply and remove',()=>{
 const text='First\n\n- Second\n- Third';const applied=toggleTextTreatment(text,0,text.length,'bold');
 assert.equal(applied.newText,'[bold]First[/bold]\n\n- [bold]Second[/bold]\n- [bold]Third[/bold]');
 assert.equal(toggleTextTreatment(applied.newText,applied.newStart,applied.newEnd,'bold').newText,text);
 assert.equal(formattedTextToPlainText(applied.newText),text);
});
test('treatments render semantically, combine with links/title styling, and keep code literal',()=>{
 const output=render('[bold][italic]bold italic[/italic][/bold] [underline]under[/underline] [strike]old[/strike]');
 assert.match(output,/<strong[^>]*><em>bold italic<\/em><\/strong>/);assert.match(output,/<u[^>]*>under<\/u>/);assert.match(output,/<s[^>]*>old<\/s>/);
 const linked=render('[[bold][title]Book[/title][/bold]](https://example.org/book)');
 assert.equal((linked.match(/<a /g)||[]).length,1);assert.ok(linked.includes('<strong'));assert.ok(linked.includes('font-editorial'));assert.ok(!linked.includes('[bold]'));
 const outside=render('[bold][Book](https://example.org/book)[/bold]');assert.ok(outside.includes('<strong'));assert.ok(outside.includes('href="https://example.org/book"'));
 assert.ok(render('[code][bold]<script>literal</script>[/bold][/code]').includes('[bold]&lt;script&gt;literal&lt;/script&gt;[/bold]'));
 assert.ok(!render('[bold]<script>bad</script>[/bold]').includes('<script>'));
 assert.ok(applyHyperlink('[bold]Book[/bold]',0,17,'https://example.org').newText.includes('[bold]Book[/bold]'));
});
test('HTML conversion preserves formatted prose, titles, working links, lists and a stable block ID',()=>{
 const entries=[{id:'score',slug:'sight-reading',title:'Sight reading'}] as unknown as Entry[];
 const text='学习 [bold]copies[/bold] & [strike]old[/strike] [underline]marks[/underline].\nA [title]Book[/title] and [[score]].\n\n- [italic]One[/italic]\n- [Source](https://example.org)';
 const html=formattedBodyToHtml(text,entries);
 for(const part of ['<strong>copies</strong>','<s>old</s>','<u>marks</u>','class="title-style"','href="/entry/sight-reading/"','<ul><li><em>One</em></li>','href="https://example.org"'])assert.ok(html.includes(part),part);
 assert.ok(htmlContentToText(html).includes('学习 copies & old marks.'));
 assert.ok(!html.includes('[bold]'));assert.ok(!html.includes('[[score]]'));
 const block={id:'same-block',type:'html',content:html} as const;
 const entry=withoutLegacyBodyFields({id:'entry',slug:'entry',title:'Entry',fullText:'stale copy',images:[],blocks:[block]} as unknown as Entry);
 assert.equal(entry.blocks?.[0].id,'same-block');assert.ok(entryBodyText(entry).includes('学习 copies'));
 assert.equal('fullText' in entry,false,'duplicate body copy is not stored');assert.equal('images' in entry,false);
 assert.equal(sanitizeContentHtml('<p><del>old</del><span class="title-style unwanted" onclick="bad()">Book</span><script>bad()</script></p>'),'<p><del>old</del><span class="title-style">Book</span></p>');
});
test('body editor exposes basic text tools (no HTML conversion) while HTML blocks keep a labelled HTML source editor without nested forms',()=>{
 const text=renderToStaticMarkup(React.createElement('form',null,React.createElement(BodyTextEditor,{block:{id:'a',type:'text',content:'Text'},entries:[],onChange(){}})));
 for(const treatment of TEXT_TREATMENTS)assert.ok(text.includes(`aria-label="${treatment.label}"`));
 assert.ok(!text.includes('Edit as HTML'),'text blocks no longer convert to HTML (Plain text is the source view)');assert.equal((text.match(/<form/g)||[]).length,1);
 const html=renderToStaticMarkup(React.createElement(BodyTextEditor,{block:{id:'a',type:'html',content:'<p><strong>Text</strong></p>'},entries:[],onChange(){}}));
 assert.ok(html.includes('HTML editor'));assert.ok(html.includes('HTML preview'));assert.ok(html.includes('<strong>Text</strong>'));
});
