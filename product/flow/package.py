"""Package the released HTML with D1 feedback and counters for the hosted demo."""
import base64
import json
import shutil
import sys
from pathlib import Path
from build import OUT, HERE

def package(destination):
    manifest = destination / '.openai/hosting.json'
    cfg = json.loads(manifest.read_text())
    assert cfg.get('project_id') and cfg.get('d1', 'DB') == 'DB'
    cfg.pop('static', None)
    cfg['d1'] = 'DB'
    manifest.write_text(json.dumps(cfg, indent=2)+'\n')
    dist = destination / 'dist'
    for directory in [dist / 'server', dist / '.openai', destination / 'drizzle']:
        directory.mkdir(exist_ok=True, parents=True)
    # Retain the original HTML as a source asset outside the server output.
    if (dist / 'index.html').is_file():
        (dist / 'index.html').rename(destination / 'index.html')
    shutil.copyfile(OUT, destination / 'index.html')
    shutil.copyfile(manifest, dist / '.openai/hosting.json')
    for migration in (HERE / 'drizzle').glob('*.sql'):
        shutil.copyfile(migration, destination / 'drizzle' / migration.name)
    worker=(HERE / 'worker.mjs').read_text()
    (destination / 'worker.mjs').write_text(worker)
    for name, token in [('pilot-speech-worker.js', '__PILOT_SPEECH__'), ('pilot-capture.js', '__PILOT_CAPTURE__')]:
        shutil.copyfile(HERE / name, destination / name)
        worker = worker.replace(token, base64.b64encode((HERE / name).read_bytes()).decode())
    shutil.copyfile(HERE / 'pilot-worker.mjs', destination / 'pilot-worker.mjs')
    shutil.copyfile(HERE / 'questions.json', destination / 'questions.json')
    shutil.copyfile(HERE / 'pilot-worker.mjs', dist / 'server/pilot-worker.mjs')
    shutil.copyfile(HERE / 'questions.json', dist / 'server/questions.json')
    for directory in [destination, dist / 'server']:
        shutil.copyfile(HERE / 'pilot-guide.js', directory / 'pilot-guide.js')
    compiled = (HERE / 'pilot-worker.mjs').read_text().replace("import catalog from './questions.json' with {type:'json'}", 'const catalog='+ (HERE / 'questions.json').read_text()).replace("import guideTools from './pilot-guide.js'", (HERE / 'pilot-guide.js').read_text()).replace('const {chemistrySummary}=guideTools', '').replace('export async function pilot(', 'async function pilot(') + '\n' + worker.replace("import {pilot} from './pilot-worker.mjs'", '')
    (dist / 'server/index.js').write_text(compiled.replace('__WIFAQ_PREVIEW__', base64.b64encode(OUT.read_bytes()).decode()).replace('__WIFAQ_PROCESS_MAP__', base64.b64encode((OUT.parent/'Wifaq-Process-Map.html').read_bytes()).decode()).replace('__WIFAQ_PILOT__', base64.b64encode((OUT.parent/'Wifaq-Private-Pilot.html').read_bytes()).decode()))
    print('Bundled', OUT.name, 'and feedback and count endpoints.')

if __name__ == '__main__':
    package(Path(sys.argv[1]).resolve())
