"""Self-host the site's Chinese fonts, trimmed to the characters the site uses.

Google splits Chinese fonts into ~100 slices, so a page with a few hundred
characters pulls dozens of files (about 1.8 MB per weight for this archive).
This script instead builds one small file per weight containing only the
characters in the archive and the site's own interface text, and writes
public/fonts/cjk.css for index.html to load. It runs on every build, so new
characters are picked up when content is published.

It never fails the build: if a source font can't be fetched, cjk.css falls back
to Google Fonts for that family and a warning is shown in the Actions run.
The editor still loads the full fonts from Google, so new text previews fully.
"""
import json
import re
import urllib.request
from pathlib import Path
from urllib.parse import quote_plus

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public/fonts/cjk'
CSS = ROOT / 'public/fonts/cjk.css'
CACHE = ROOT / '.cache/fonts'
GOOGLE = 'https://raw.githubusercontent.com/google/fonts/main/ofl/'
# Family -> (source, weights). Variable sources are instanced at each weight.
SOURCES = {
    'Noto Sans SC': (GOOGLE + 'notosanssc/NotoSansSC%5Bwght%5D.ttf', [400, 500]),
    'Noto Serif SC': (GOOGLE + 'notoserifsc/NotoSerifSC%5Bwght%5D.ttf', [400, 500]),
    'Smiley Sans': (ROOT / 'node_modules/@fontsource/smiley-sans/files/smiley-sans-chinese-simplified-400-italic.woff2', [400]),
}
DEFAULTS = {'chinese': 'Noto Sans SC', 'chineseTitle': 'Smiley Sans'}
# The OFL bars trimmed copies from using a Reserved Font Name, so these are served under
# another name (kept in step with SELF_HOSTED_ALIAS in src/services/siteFonts.ts).
ALIAS = {'Smiley Sans': 'HSY Display CJK'}
LICENSES = {
    'Noto Sans SC': GOOGLE + 'notosanssc/OFL.txt',
    'Noto Serif SC': GOOGLE + 'notoserifsc/OFL.txt',
    'Smiley Sans': ROOT / 'node_modules/@fontsource/smiley-sans/LICENSE',
}
# Punctuation that Chinese runs carry with them (see src/services/chineseText.tsx).
PUNCTUATION = '“”‘’—…·'
SKIP = re.compile(r'[\ufe0e\ufe0f\u200b-\u200d\ufeff]')


def wanted_characters():
    text = (ROOT / 'src/data/archive.json').read_text(encoding='utf8')
    for path in (ROOT / 'src').rglob('*'):
        if path.suffix in ('.ts', '.tsx') and path.is_file():
            text += path.read_text(encoding='utf8')
    chars = {c for c in text if ord(c) >= 0x2E80 and not SKIP.match(c)}
    # Common CJK punctuation, so newly published text never mixes in fallback glyphs.
    chars |= set(PUNCTUATION) | set('，。、；：？！（）《》〈〉「」『』【】～　')
    return chars


def source_font(family):
    source, weights = SOURCES[family]
    if isinstance(source, Path):
        return source, weights
    CACHE.mkdir(parents=True, exist_ok=True)
    path = CACHE / re.sub(r'%5B|%5D', '', source.rsplit('/', 1)[1])
    if not path.exists():
        request = urllib.request.Request(source, headers={'User-Agent': 'hongshuying.art build'})
        with urllib.request.urlopen(request, timeout=120) as response:
            data = response.read()
        if not data[:4] in (b'\x00\x01\x00\x00', b'OTTO', b'wOF2', b'true'):
            raise ValueError('download was not a font')
        path.write_bytes(data)
    return path, weights


def ranges(codepoints):
    out, run = [], []
    for cp in sorted(codepoints):
        if run and cp == run[-1] + 1:
            run.append(cp)
            continue
        if run:
            out.append(run)
        run = [cp]
    if run:
        out.append(run)
    return ','.join(f'U+{r[0]:X}' if len(r) == 1 else f'U+{r[0]:X}-{r[-1]:X}' for r in out)


def build(family, chars):
    path, weights = source_font(family)
    faces = []
    slug = re.sub(r'[^a-z0-9]+', '-', family.lower()).strip('-')
    for weight in weights:
        font = TTFont(path)
        have = font.getBestCmap()
        keep = sorted(ord(c) for c in chars if ord(c) in have)
        options = subset.Options()
        options.flavor = 'woff2'
        options.layout_features = ['*']
        options.hinting = False
        options.name_IDs = ['*']
        options.notdef_outline = True
        subsetter = subset.Subsetter(options)
        subsetter.populate(unicodes=keep)
        subsetter.subset(font)
        if 'fvar' in font:
            font = instancer.instantiateVariableFont(font, {'wght': weight})
        served = ALIAS.get(family, family)
        if served != family:
            for record in font['name'].names:
                if record.nameID in (1, 3, 4, 6, 16, 21):
                    record.string = served.replace(' ', '') if record.nameID == 6 else served
        name = f'{slug}-{weight}.woff2'
        font.flavor = 'woff2'
        font.save(OUT / name)
        faces.append(
            f'@font-face{{font-family:"{served}";font-style:normal;font-weight:{weight};font-display:swap;'
            f'src:url(/fonts/cjk/{name}) format("woff2");unicode-range:{ranges(keep)}}}'
        )
        print(f'{served} {weight}: {len(keep)} characters, {(OUT / name).stat().st_size // 1024} KB')
    write_license(family, slug)
    return faces


def write_license(family, slug):
    source = LICENSES[family]
    if isinstance(source, Path):
        text = source.read_text(encoding='utf8')
    else:
        cached = CACHE / f'{slug}-OFL.txt'
        if not cached.exists():
            with urllib.request.urlopen(source, timeout=60) as response:
                cached.write_bytes(response.read())
        text = cached.read_text(encoding='utf8')
    note = f'Subset of {family} containing only the characters used on hongshuying.art'
    if family in ALIAS:
        note += f', renamed "{ALIAS[family]}" as the licence requires for modified versions'
    (OUT / f'{slug}-OFL.txt').write_text(note + '.\n\n' + text, encoding='utf8')


def google_import(family):
    return f'@import url("https://fonts.googleapis.com/css2?family={quote_plus(family)}&display=swap");'


def main():
    archive = json.loads((ROOT / 'src/data/archive.json').read_text(encoding='utf8'))
    fonts = {**DEFAULTS, **{k: v for k, v in (archive.get('settings', {}).get('fonts') or {}).items() if k in DEFAULTS and v}}
    # The body Chinese font is also the fallback for titles, so both are always present.
    families = list(dict.fromkeys([fonts['chineseTitle'], fonts['chinese'], DEFAULTS['chinese']]))
    OUT.mkdir(parents=True, exist_ok=True)
    for old in [*OUT.glob('*.woff2'), *OUT.glob('*.txt')]:
        old.unlink()
    chars = wanted_characters()
    imports, faces = [], []
    for family in families:
        if family not in SOURCES:
            imports.append(google_import(family))
            print(f'{family}: not self-hosted; loaded from Google Fonts.')
            continue
        try:
            faces += build(family, chars)
        except Exception as error:
            imports.append(google_import(family))
            print(f'::warning title=Chinese font not self-hosted::{family} could not be built ({error}); using Google Fonts for it instead.')
    CSS.write_text('\n'.join(imports + faces) + '\n', encoding='utf8')


if __name__ == '__main__':
    main()
