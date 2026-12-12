"""Check shared navigation, homepage preservation and generated real-data integrity."""
import argparse
import json
import urllib.request
from html.parser import HTMLParser
from pathlib import Path
from sync_layout import FAVICON, PAGES, asset_version

ROOT = Path(__file__).resolve().parents[1]


class Page(HTMLParser):
    def __init__(self, source):
        super().__init__()
        self.links, self.days, self.headers = [], [], 0
        self.panels = []
        self.feed(source)

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'section' and 'plaza-panel' in attrs.get('class', '').split():
            self.panels.append(attrs['id'])
        if tag == 'a':
            self.links.append(attrs.get('href'))
        if tag == 'header' and attrs.get('class') == 'site-header':
            self.headers += 1
        if tag == 'button' and attrs.get('class') == 'gh-day':
            self.days.append(attrs)
        for attribute in ('src', 'href'):
            value = attrs.get(attribute, '')
            if value.startswith('/assets/'):
                assert (ROOT/value.split('?')[0].lstrip('/')).is_file(), value


def check(base_url=None):
    def read(name):
        if not base_url:
            return (ROOT/name).read_text(encoding='utf-8')
        route = '/' if name == 'index.html' else '/research/' if name == 'research/index.html' else '/'+name.removesuffix('.html') if name.endswith('.html') else '/'+name
        with urllib.request.urlopen(base_url.rstrip('/')+route, timeout=30) as response:
            assert response.status == 200, route
            return response.read().decode('utf-8')

    social = ['https://github.com/valleysonata',
              'https://www.linkedin.com/in/adyaraka/',
              'https://www.researchgate.net/profile/Adyaraka-Banyu-Langit',
              'mailto:adyaraka.cs15@nycu.edu.tw']
    for name in PAGES:
        source = read(name)
        page = Page(source)
        assert page.headers == 0, name
        if name.startswith("research/"):
            assert "/assets/site." not in source and "plaza-mark" not in source
            for asset in ("research.css", FAVICON):
                assert f"/assets/{asset}?v={asset_version(asset)}" in source
            continue
        required = social
        assert all(link in page.links for link in required), name
        assert source.count('/assets/site.css') == 1
        assert source.count('/assets/site.js') == 1
        for asset in ('site.css', 'site.js', FAVICON):
            assert f'/assets/{asset}?v={asset_version(asset)}' in source, f'{name}: unversioned or mismatched {asset}'
        assert '<nav class="mac-nav' not in source
    home = read('index.html')
    assert 'Classic portfolio view' not in home
    assert 'class="plaza-calendar"' in home
    assert home.index('id="open-source"') < home.index('id="github-title"') < home.index('id="contact"')
    assert f'href="/assets/{FAVICON}?v={asset_version(FAVICON)}"' in home
    for asset in ('mii/plaza.css', 'mii/plaza.js'):
        assert f'/assets/{asset}?v={asset_version(asset)}' in home
    assert (ROOT/'assets/BH_Accretion_Disk_Sim_360_1080.webm').is_file()
    snapshot = json.loads(read('assets/github-contributions.json'))
    days = [day for week in snapshot['weeks'] for day in week['contributionDays']]
    homepage = Page(home)
    assert homepage.panels == ['home', 'about', 'projects', 'open-source', 'experience',
                               'education', 'contact', 'resume']
    experience = home.split('id="experience"', 1)[1].split('</section>', 1)[0]
    assert Page(experience).links == ['/research/coffee-shop-operational-waste']
    resume_path = '/assets/Adyaraka_Banyu_Langit_Resume.pdf.gz'
    before, resume = home.split('id="resume"', 1)
    assert resume_path not in before and resume_path in resume and 'target="_blank"' in resume
    assert '/resume-preview' in Page(resume).links
    preview = read('resume-preview.html')
    assert '<meta name="robots" content="noindex">' in preview
    assert resume_path in Page(preview).links
    assert not (ROOT/'assets/Adyaraka_Banyu_Langit_Resume.pdf').exists()
    assert 'github-meta' not in home and 'github-count' not in home
    rendered = homepage.days
    assert len(rendered) == len(days)
    assert sum(int(cell['data-count']) for cell in rendered) == snapshot['totalContributions']
    assert [cell['data-date'] for cell in rendered] == [day['date'] for day in days]
    assert sum(cell['tabindex'] == '0' for cell in rendered) == 1
    assert snapshot['source'] == 'https://api.github.com/graphql'
    assert '.site-header' in read('assets/site.css')
    assert 'github-calendar' in read('assets/site.js')
    print('PASS: Plaza and research layouts; existing links and assets; contribution calendar matches the GitHub snapshot.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--base-url')
    check(parser.parse_args().base_url)
