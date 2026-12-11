# Makes play/NewHack.html: the whole game in ONE file that works offline.
# Double-click it in Windows (Chrome, Edge or Firefox) to play. No internet needed
# (except the fancy fonts, which fall back to normal ones when offline).
import re, pathlib, subprocess
root = pathlib.Path(__file__).parent
subprocess.run(['python3', str(root / 'build.py')], check=True)
body = (root / 'dist/index.html').read_text()
def inline(m):
    url = m.group(1)
    local = root / 'node_modules/three' / url.split('three@0.128.0/')[1]
    return '<script>\n' + local.read_text() + '\n</script>'
body = re.sub(r'<script src="(https://cdn\.jsdelivr\.net/npm/three@0\.128\.0/[^"]+)"></script>', inline, body)
html = '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n</head>\n<body>\n' + body + '\n</body>\n</html>\n'
out = root / 'play' / 'NewHack.html'
out.parent.mkdir(exist_ok=True)
out.write_text(html)
# the same file as docs/index.html, so GitHub Pages can host it
(root / 'docs').mkdir(exist_ok=True)
(root / 'docs' / 'index.html').write_text(html)
print('built', out, f'({len(html) // 1024} KB)')
# the Fun File Editor goes next to the game in both places
editor = re.sub(r'<script src="(https://cdn\.jsdelivr\.net/npm/three@0\.128\.0/[^"]+)"></script>', inline, (root / 'dist' / 'editor.html').read_text())   # works offline too
(root / 'play' / 'editor.html').write_text(editor)
(root / 'docs' / 'editor.html').write_text(editor)
print('built play/editor.html and docs/editor.html')
# the fun file itself, for the website. The game and editor load this one when
# they can, and the editor's Publish button updates it (and src/fun.json).
(root / 'docs' / 'fun.json').write_text((root / 'src' / 'fun.json').read_text())
print('built docs/fun.json')
