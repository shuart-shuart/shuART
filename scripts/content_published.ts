import "./checkPortfolioPublication";
import {execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import archive from '../src/data/archive.json';
let publishedAt='';
try { publishedAt=execFileSync('git',['log','-1','--format=%cI','--','src/data/archive.json'],{encoding:'utf8'}).trim(); } catch {}
if(!publishedAt) {
 const dates=[archive.settings.updatedAt,...archive.entries.map(entry=>entry.updatedAt)].filter((date):date is string=>typeof date==='string'&&Number.isFinite(Date.parse(date)));
 publishedAt=dates.sort((a,b)=>Date.parse(b)-Date.parse(a))[0]||'';
 console.warn('Content publish history unavailable; using the most recent saved content timestamp.');
}
writeFileSync('src/data/contentPublished.json',JSON.stringify({publishedAt},null,2)+'\n');
console.log(`Archive last published: ${publishedAt||'unavailable'}`);
