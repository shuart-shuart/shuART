import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inlineFonts } from '../scripts/inlineFonts';

const page = '<head><link rel="stylesheet" href="/fonts/fonts.css" />\n    <!-- Chinese fonts trimmed to the site\'s characters at build time (scripts/cjk_fonts.py). -->\n    <link rel="stylesheet" href="/fonts/cjk.css" />\n  </head>';
function site(cjk: string) {
  const root = mkdtempSync(join(tmpdir(), 'fonts-'));
  mkdirSync(join(root, 'fonts'));
  writeFileSync(join(root, 'fonts/fonts.css'), "@font-face {\n  font-family: 'Chakra Petch';\n  src: url('/fonts/a.woff2') format('woff2');\n}\n");
  writeFileSync(join(root, 'fonts/cjk.css'), cjk);
  return root;
}

test('built pages carry the font rules inline and preload the Chinese title font', () => {
  const out = inlineFonts(page, site('@font-face{font-family:"HSY Display CJK";font-style:normal;src:url(/fonts/cjk/smiley-sans-400.woff2) format("woff2")}\n'));
  assert.doesNotMatch(out, /fonts\.css|cjk\.css|<!--/);
  assert.match(out, /<style id="site-fonts">@font-face\{font-family:'Chakra Petch';src:url\('\/fonts\/a\.woff2'\) format\('woff2'\);\}@font-face\{font-family:"HSY Display CJK"/);
  assert.match(out, /<link rel="preload" href="\/fonts\/cjk\/smiley-sans-400\.woff2" as="font" type="font\/woff2" crossorigin \/>/);
});
test('a Google fallback keeps the stylesheet links', () => {
  assert.equal(inlineFonts(page, site('@import url("https://fonts.googleapis.com/css2?family=Smiley+Sans");\n')), page);
});
