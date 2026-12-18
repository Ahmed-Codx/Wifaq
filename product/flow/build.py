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
    css = '\n'.join(read(file) for file in (WEB / 'base.css', HERE / 'flow.css', HERE / 'priority.css', HERE / 'home.css', HERE / 'feedback.css', HERE / 'access.css', HERE / 'themes.css', HERE / 'engagement.css'))
    for font in ['dm-sans-latin-wght-normal.woff2', 'readex-pro-arabic-wght-normal.woff2',
                 'amiri-arabic-400-normal.woff2', 'cormorant-garamond-latin-wght-normal.woff2',
                 'noto-naskh-arabic-arabic-wght-normal.woff2']:
        css = css.replace('/fonts/' + font, data(ROOT / 'fonts' / font, 'font/woff2'))
    common = read(WEB / 'ui.js').split('export const demoLabel')[0]
    common = common[common.index('export const ui'):].replace('export ', '')
    common = common.replace("localStorage.getItem('wifaqLanguage') === 'en'", "location.hash === '#en'")
    common = common.replace("sessionStorage.getItem('wifaqSession')", 'null')
    artwork = {name: data(ROOT / 'assets' / (name+'.webp'), 'image/webp')
               for name in ['majlis','contemporary','premium','support','heritage','threshold']}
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
                     read(HERE / 'gender.js'), read(HERE / 'flow.js'), read(HERE / 'access.js'), read(HERE / 'home.js'), read(HERE / 'survey.js'), read(HERE / 'cases.js'), read(HERE / 'engagement.js'), read(HERE / 'process-map.js'), read(HERE / 'shortcuts.js'), read(HERE / 'events.js'),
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
    pilot = read(HERE / 'pilot.html')
    # Reuse bundled fonts without pulling private profile data into the demo.
    import re
    fonts = '\n'.join(re.findall(r'@font-face\s*\{[^}]+\}', css))
    modules = ['guide','chemistry','analysis','desk','speech','audio','inbox']
    private_js = read(HERE / 'pilot.js').replace('__QUESTIONS__', read(HERE / 'questions.json'))
    private_js = private_js.replace('/* PILOT_MODULES */', read(HERE / 'gender.js') + '\n;\n' + '\n;\n'.join(read(HERE / f'pilot-{name}.js') for name in modules))
    assert '</script' not in private_js.lower()
    pilot = pilot.replace('__FONTS__', fonts).replace('__PILOT_JS__', private_js)
    pilot = pilot.replace('__PILOT_CSS__',read(HERE / 'pilot.css') + '\n' + read(HERE / 'pilot-inbox.css')).replace('__PILOT_MARK__', artwork['premiumLogo'])
    (OUT.parent / 'Wifaq-Private-Pilot.html').write_text(pilot, encoding='utf8')
    map_js = read(HERE / 'process-map.js')
    map_page = '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Wifaq process map</title><style>'+css+'body{padding:28px 0 50px}main{max-width:960px!important}header{display:flex;justify-content:space-between;align-items:center;margin-bottom:24px}.processMap{margin-top:24px}</style><main class="wrap"><header><h1>Wifaq · Process map</h1><button class="btn secondary" id="lang">العربية</button></header><div id="map"></div></main><script>'
    map_page += "const ui={lang:location.hash==='#ar'?'ar':'en'};const t=(ar,en)=>ui.lang==='ar'?ar:en;"+map_js+";function render(){document.documentElement.lang=ui.lang;document.documentElement.dir=t('rtl','ltr');document.getElementById('map').innerHTML=processMap();document.getElementById('lang').textContent=t('English','العربية')}document.getElementById('lang').onclick=()=>{ui.lang=t('en','ar');render()};render();</script>"
    (OUT.parent / 'Wifaq-Process-Map.html').write_text(map_page, encoding='utf8')

if __name__ == '__main__':
    bundle()
