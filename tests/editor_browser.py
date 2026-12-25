"""Run against local Vite with Python Playwright and Chromium. All HTTPS is intercepted."""
import base64
import os
import json
import re
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright

archive = Path('src/data/archive.json').read_bytes()
writes = []


def mock(route):
    req = route.request
    url = urlparse(req.url)
    if url.hostname != 'api.github.com':
        return route.abort()
    path = url.path.removeprefix('/repos/shuart-shuart/shuART')
    headers = {'access-control-allow-origin': '*'}
    if req.method == 'OPTIONS':
        return route.fulfill(headers={
            **headers,
            'access-control-allow-headers': 'authorization,content-type,x-github-api-version',
            'access-control-allow-methods': 'GET, POST, PATCH',
        })
    if req.method != 'GET':
        writes.append(req.post_data or '')
    item = {
        '': {'permissions': {'push': True}},
        '/contents/src/data/archive.json': {
            'encoding': 'base64', 'content': base64.b64encode(archive).decode(), 'sha': 'mock',
        },
        '/git/ref/heads/main': {'object': {'sha': 'latest'}},
        '/git/commits/latest': {'tree': {'sha': 'tree'}},
    }.get(path, {'sha': 'mock'})
    route.fulfill(json=item, headers=headers)


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get('CHROME') or None)
    page = browser.new_page(viewport={'width': 1400, 'height': 1050})
    page.set_default_timeout(20000)
    page.route(re.compile('^https:'), mock)
    page.on('dialog', lambda dialog: dialog.accept())
    page.goto('http://127.0.0.1:3000/#editor', wait_until='domcontentloaded', timeout=60000)

    def click(name):
        page.get_by_role('button', name=name, exact=True).click()

    def publish():
        with page.expect_request(lambda req: req.method == 'PATCH'):
            click('Publish to GitHub')
        page.get_by_text('Committed to GitHub. The public site').wait_for()

    expect(page.get_by_role('button', name='Inventory',exact=True)).to_have_count(0)
    page.locator('input[type=password]').fill('github_pat_synthetic_local_test')
    click('Connect GitHub')
    expect(page.get_by_role('button', name='Applications', exact=True)).to_have_count(0)
    page.get_by_role('button', name=re.compile('^inventory$',re.I)).click()
    page.get_by_label('Consignee').fill('STUDIO-ONLY-TEST')
    page.get_by_role('button', name=re.compile('^certificates$',re.I)).click()
    expect(page.get_by_text('Certificates — A5')).to_be_visible()
    page.get_by_role('button', name=re.compile('^inventory$',re.I)).click()
    expect(page.get_by_label('Consignee')).to_have_value('STUDIO-ONLY-TEST')
    page.get_by_role('button',name=re.compile('^Entries ')).click()
    warning = page.get_by_text('Scheduled changes stay in this browser')
    for name, mode in [('Hidden sample', 'Scheduled'), ('Public sample', 'Published')]:
        click('+ New Entry')
        page.get_by_placeholder('e.g. thank you for your time').fill(name)
        page.get_by_role('radio', name=mode, exact=True).click()
        if mode == 'Scheduled':
            expect(page.get_by_text('No automatic release')).to_be_visible()
            expect(page.get_by_role('button', name='Save & publish')).to_have_count(0)
        click('Create & Save')
        page.get_by_role('dialog').wait_for(state='hidden')
        expect(warning).to_be_visible()

    publish()
    payload = json.loads(next(json.loads(x)['content'] for x in writes if json.loads(x).get('encoding') == 'utf-8'))
    assert 'Hidden sample' not in str(writes) and 'hidden-sample' not in str(writes)
    assert 'Public sample' in str(payload)
    assert len(payload['entries']) == len(json.loads(archive)['entries']) + 1
    expect(warning).to_be_visible()

    row = page.get_by_role('row').filter(has_text='Hidden sample')
    row.get_by_role('button', name='Edit', exact=True).click()
    expect(page.get_by_role('radio', name='Scheduled')).to_have_attribute('aria-checked', 'true')
    page.get_by_role('radio', name='Published', exact=True).click()
    click('Save')
    page.get_by_role('dialog').wait_for(state='hidden')
    expect(warning).to_have_count(0)
    publish()
    assert 'Hidden sample' in str(writes)
    assert 'STUDIO-ONLY-TEST' not in str(writes)+str(page.context.storage_state())
    print('Local editor, scheduled hold and explicit manual release passed')
