"""Assemble a single, offline Wifaq journey. No accounts or deployment data are read."""
import base64
import json
from pathlib import Path
from after_build import build as continuation

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
WEB = HERE.parent / 'web'
OUT = ROOT / 'output' / 'Wifaq-Journey.html'

def read(path):
    return path.read_text(encoding='utf8')

def data(path, mime):
    return 'data:' + mime + ';base64,' + base64.b64encode(path.read_bytes()).decode()

def bundle():
    css = '\n'.join(read(file) for file in (WEB / 'base.css', HERE / 'flow.css', HERE / 'priority.css', HERE / 'home.css', HERE / 'feedback.css', HERE / 'access.css', HERE / 'themes.css'))
    for font in ['dm-sans-latin-wght-normal.woff2', 'readex-pro-arabic-wght-normal.woff2',
                 'amiri-arabic-400-normal.woff2', 'cormorant-garamond-latin-wght-normal.woff2',
                 'noto-naskh-arabic-arabic-wght-normal.woff2']:
        css = css.replace('/fonts/' + font, data(ROOT / 'fonts' / font, 'font/woff2'))
    common = read(WEB / 'ui.js').split('export const demoLabel')[0]
    common = common[common.index('export const ui'):].replace('export ', '')
    common = common.replace("localStorage.getItem('wifaqLanguage') === 'en'", "location.hash === '#en'")
    common = common.replace("sessionStorage.getItem('wifaqSession')", 'null')
    artwork = {name: data(ROOT / 'assets' / (name+'.webp'), 'image/webp')
               for name in ['majlis','contemporary','premium','support','heritage']}
    artwork['logo'] = data(WEB / 'mark.svg', 'image/svg+xml')
    for style, shades in [('heritage', ('#b28747', '#104d3e', '#12382f')),
                          ('premium', ('#a37b54', '#262420', '#151410'))]:
        mark = read(WEB / 'mark.svg')
        for old, new in zip(('#da8c70', '#774b76', '#432740'), shades):
            mark = mark.replace(old, new)
        artwork[style + 'Logo'] = 'data:image/svg+xml;base64,' + base64.b64encode(mark.encode()).decode()
    js = ';\n'.join(["'use strict'", read(WEB / 'glyphs.js').replace('export ', ''), common,
                     'const art=' + json.dumps(artwork),
                     'const questions=' + read(HERE / 'questions.json'),
                     read(HERE / 'engine.js'), read(HERE / 'advisor.js'), continuation(),
                     read(HERE / 'flow.js'), read(HERE / 'access.js'), read(HERE / 'home.js'), read(HERE / 'survey.js'), read(HERE / 'cases.js'), read(HERE / 'shortcuts.js'), read(HERE / 'events.js'),
                     read(HERE / 'feedback.js'), 'show()'])
    notices = '\n'.join(read(ROOT / 'licenses' / name) for name in ['dm-sans.txt','readex-pro.txt','lucide.txt','amiri.txt',
                   'cormorant-garamond.txt','noto-naskh-arabic.txt'])
    assert '</script' not in js.lower()
    html = f"""<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; font-src data:; connect-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<meta name="theme-color" content="#fffbf9">
<title>وِفاق · Wifaq</title><link rel="icon" href="{artwork['logo']}">
<style>{css}</style></head><body>
<a href="#main" class="skip"></a><header id="top"></header>
<main id="main" tabindex="-1"></main>
<dialog aria-labelledby="dialogTitle" id="sheet"></dialog>
<div role="status" aria-live="polite" id="status"></div>
<noscript>الرجاء تشغيل جافاسكربت · Please enable JavaScript.</noscript>
<script>(() => {{
{js}
}})()</script>
<!-- {notices.replace('--','—')} -->
</body></html>"""
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(html, encoding='utf8')
    print(OUT.name, OUT.stat().st_size, 'bytes')

if __name__ == '__main__':
    bundle()
