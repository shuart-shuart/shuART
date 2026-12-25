"""Refresh the public CV PDF from its Google Doc when deploying the site.

Never fails the deploy: if the Google Doc can't be exported (Google is down, or the
Doc's sharing changed), the CV that is live now is kept and a warning is shown in
the GitHub Actions run instead.
"""
import json
from io import BytesIO
from pathlib import Path
import re
import time
import urllib.request
from pypdf import PdfWriter


def export_cv():
    root = Path(__file__).resolve().parents[1]
    archive = json.loads((root / 'src/data/archive.json').read_text())
    about = archive.get('settings', {}).get('about', {})
    cv_url = about.get('cvUrl')
    if isinstance(cv_url, str):
        source = ('CV', cv_url.strip()) if cv_url.strip() else None
    else:
        # Older saves kept the links as text in a 'cv-links' section.
        section = next((item for item in about.get('sections', []) if item.get('id') == 'cv-links'), {})
        links = re.findall(r'\[([^\]]+)\]\((https://[^\s)]+)\)', section.get('text', ''))
        download = next((link for link in links if re.search('download', link[0], re.I) or re.search(r'[?&]format=pdf', link[1])), None)
        source = download or next(iter(links), None)
    doc = re.match(r'https://docs\.google\.com/document/d/([^/?#]+)(?:[/?#]|$)', source[1]) if source else None
    if not doc:
        print('CV uses a direct external file; no Google Doc export needed.')
        return
    destination = root / 'dist/cv/HONG Shu-ying_CV.pdf'
    try:
        data = fetch_pdf(f'https://docs.google.com/document/d/{doc[1]}/export?format=pdf')
        destination.parent.mkdir(parents=True, exist_ok=True)
        writer = PdfWriter(clone_from=BytesIO(data))
        writer.add_metadata({'/Title': 'HONG Shu-ying_CV'})
        with destination.open('wb') as output:
            writer.write(output)
        print(f'Exported {destination.name} ({len(data)} bytes)')
        return
    except Exception as error:
        problem = f'Could not export the CV from its Google Doc ({error}).'
    try:
        data = fetch_pdf(LIVE_CV)
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_bytes(data)
        print(f'::warning title=CV not refreshed::{problem} Kept the CV that is live now. Check the Doc is shared as "Anyone with the link".')
    except Exception as error:
        print(f'::warning title=CV missing::{problem} The live CV could not be kept either ({error}), so the CV download link will not work until the next successful deploy.')


LIVE_CV = 'https://hongshuying.art/cv/HONG%20Shu-ying_CV.pdf'
MAX = 10 * 1024 * 1024


def fetch_pdf(url):
    for attempt in range(3):
        try:
            with urllib.request.urlopen(url, timeout=40) as response:
                data = response.read(MAX + 1)
            if not data.startswith(b'%PDF-') or len(data) > MAX:
                raise ValueError('not a valid PDF under 10 MB')
            return data
        except Exception:
            if attempt == 2:
                raise
            time.sleep(2)


if __name__ == '__main__':
    export_cv()
