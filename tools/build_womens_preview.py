"""Bundles each women's page into one self-contained HTML file (CSS, JS, fonts, images and data inlined),
so the pages can be opened straight from a folder or an email with no server.
Usage (repo root):  python3 tools/build_womens_preview.py OUT_FOLDER
Links between the women's pages point at the other bundled files; links to the men's site point at the live site.
"""
import os, re, sys, json, base64, posixpath

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[1]
LIVE = 'https://hugsmoyes.github.io/footy-lab/'
PAGES = {'women/index.html': 'index.html', 'women/war.html': 'war.html', 'women/players.html': 'players.html',
         'women/lab/index.html': 'club-lab.html', 'women/training-lab/index.html': 'training-lab.html'}
MIME = {'.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.jpg': 'image/jpeg', '.webp': 'image/webp'}


def text(rel): return open(os.path.join(ROOT, rel), encoding='utf-8').read()


def datauri(rel):
    ext = os.path.splitext(rel)[1]
    return f'data:{MIME[ext]};base64,' + base64.b64encode(open(os.path.join(ROOT, rel), 'rb').read()).decode()


def resolve(base_dir, href):
    return posixpath.normpath(posixpath.join(base_dir, href))


def css_inline(rel):
    d = posixpath.dirname(rel)
    def u(m):
        p = m.group(2)
        if p.startswith(('data:', 'http', '#')): return m.group(0)
        r = resolve(d, p)
        return f'url("{datauri(r)}")' if os.path.exists(os.path.join(ROOT, r)) else m.group(0)
    return re.sub(r'url\((["\']?)([^)"\']+)\1\)', u, text(rel))


def data_bundle():
    files = {'data/womens-index.json': text('data/womens-index.json')}
    ix = json.loads(files['data/womens-index.json'])
    for c in ix['comps'].values():
        for m in c.values(): files[m['file']] = text(m['file'])
    for m in ix.get('war', {}).values(): files[m['file']] = text(m['file'])
    return ('<script>/* Preview copy: data inlined, fetch served from memory */(function(){var D=' + json.dumps({k: json.loads(v) for k, v in files.items()}, separators=(',', ':')).replace('</', '<\\/') +
            ';var f=window.fetch;window.fetch=function(u,o){var k=String(u).replace(/^(\\.\\.\\/)+/,"").split("?")[0];'
            'if(D[k])return Promise.resolve(new Response(JSON.stringify(D[k]),{status:200,headers:{"Content-Type":"application/json"}}));return f.apply(this,arguments);};})();</script>')


DATA = None
for src, dst in PAGES.items():
    d = posixpath.dirname(src)
    s = text(src)
    s = re.sub(r'<link rel="(?:preload|icon|apple-touch-icon|manifest|canonical)"[^>]*>\n?', '', s)
    def href(m):
        h = m.group(2)
        if h.startswith(('http', 'mailto:', '#', 'data:', 'javascript:')) or re.search(r"['+$`{]", h): return m.group(0)
        path, _, frag = h.partition('#')
        r = resolve(d, path or posixpath.basename(src))
        if r.endswith('/'): r += 'index.html'
        if r in PAGES: new = PAGES[r]
        elif r.startswith('women/'): new = LIVE + r
        else: new = LIVE + (r if r != 'index.html' else '')
        return f'{m.group(1)}href="{new}{"#" + frag if frag else ""}"'
    s = re.sub(r'(<a\b[^>]*?)href="([^"]*)"', lambda m: href(type('M', (), {'group': lambda self, i: (m.group(0), m.group(1), m.group(2))[i]})()), s)
    s = re.sub(r'<link rel="stylesheet" href="([^"]+)">', lambda m: '<style>' + css_inline(resolve(d, m.group(1))) + '</style>', s)

    def scr(m):
        r = resolve(d, m.group(1))
        body = text(r).replace('</script', '<\\/script')
        if r.startswith('women/'):   # cross-Lab links inside the Lab code
            body = body.replace("'../training-lab/index.html'", "'training-lab.html'").replace('href="../lab/index.html"', 'href="club-lab.html"').replace("'../lab/index.html'", "'club-lab.html'")
        pre = ''
        if r == 'assets/fl-womens.js':
            global DATA
            DATA = DATA or data_bundle(); pre = DATA
        return pre + '<script>' + body + '</script>'
    s = re.sub(r'<script src="([^"]+)"></script>', scr, s)

    def img(m):
        r = resolve(d, m.group(2))
        return m.group(1) + datauri(r) + '"' if os.path.exists(os.path.join(ROOT, r)) and r.endswith(tuple(MIME)) else m.group(0)
    s = re.sub(r'(<img[^>]*?src=")([^"#:]+)"', img, s)

    # the Men's/Women's switch works out links from the page address, which a loose file doesn't have
    s = s.replace('</head>', '<style>.comp-switch{display:none!important}</style>\n</head>', 1)
    os.makedirs(OUT, exist_ok=True)
    open(os.path.join(OUT, dst), 'w', encoding='utf-8').write(s)
    print(dst, f'{len(s) / 1024:.0f} KB')
