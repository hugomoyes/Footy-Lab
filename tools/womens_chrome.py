"""Writes the shared header and footer into every women's page, so the nav stays the same everywhere.
Run from the repo root after adding or renaming a women's page:  python3 tools/womens_chrome.py
Each page gets the links relative to its own folder. The Men's/Women's switch is added by assets/dam.js.
"""
import os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# page (relative to women/) -> (nav key, footer word, footer tagline)
PAGES = {
    'index.html': 'home', 'aflw-war.html': 'tools', 'vflw-war.html': 'tools', 'players.html': 'players', 'vflw-players.html': 'players',
    'how-war-works.html': 'method', 'vflw-recruitment-tool.html': 'tools', 'lab/index.html': 'labs', 'training-lab/index.html': 'labs',
}
# same items and order as the men's nav, with Method in place of Deep Dives
NAV = [('tools', 'index.html#tools', 'Tools'), ('players', 'players.html', 'Players'), ('method', 'how-war-works.html', 'Method'),
       ('about', '@about.html', 'About'), ('labs', 'index.html#labs', 'Labs')]


def chrome(page):
    key = PAGES[page]
    up = '../' * page.count('/')          # to women/
    site = up + '../'                     # to the site root
    href = lambda h: site + h[1:] if h.startswith('@') else up + h
    nav = ''.join(f'<a href="{href(h)}"{" aria-current=\"page\"" if k == key else ""}>{label}</a>' for k, h, label in NAV)
    brand = (f'<a class="brand" href="{up}index.html" aria-label="Footy Lab, home"><img class="mark" src="{site}assets/brand/fl-mark.svg" '
             'width="30" height="30" alt=""><span class="brand-word" aria-hidden="true">Footy Lab</span></a>')
    header = ('<header class="site-header"><div class="sh-bar">' + brand +
              '<button class="nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav"><span class="bars" aria-hidden="true"></span>Menu</button>'
              f'<nav class="site-nav" id="site-nav" aria-label="Main">{nav}'
              '<a class="nav-x" href="https://x.com/HugoMoyesAFL" target="_blank" rel="noopener">@HugoMoyesAFL</a>'
              '<a class="nav-cta" href="mailto:footylabafl@gmail.com">Contact</a></nav></div></header>')
    footer = ('<footer class="site-footer"><div class="sf-sheet"><div class="sf-top"><div class="sf-brand">' + brand +
              '<p class="sf-tag">Free footy analytics. <span class="acc">Check the numbers.</span></p>'
              '<p class="sf-note">Independent analytics. Not affiliated with the AFL, AFLW or VFLW. Stats: Champion Data / AFL, and the AFL match centre via fitzRoy.</p></div>'
              f'<div class="sf-col"><h2>Explore</h2><a href="{up}index.html#tools">Tools</a><a href="{up}players.html">Player profiles</a>'
              f'<a href="{up}aflw-war.html">WAR rankings</a><a href="{up}lab/index.html">Club Lab</a><a href="{up}how-war-works.html">Method</a></div>'
              f'<div class="sf-col"><h2>Contact</h2><a href="{site}about.html">About</a><a href="mailto:footylabafl@gmail.com">footylabafl@gmail.com</a>'
              '<a href="https://x.com/HugoMoyesAFL" target="_blank" rel="noopener">X @HugoMoyesAFL</a>'
              '<a href="https://au.linkedin.com/in/hugo-moyes" target="_blank" rel="noopener">LinkedIn</a></div>'
              f'<img class="sf-badge" src="{site}assets/brand/fl-badge.svg" width="128" height="128" alt=""></div>'
              '<div class="sf-word" aria-hidden="true">Footy Lab</div><div class="sf-base"><span>&copy; 2026 Footy Lab</span><span>Free AFLW and VFLW analytics</span></div></div></footer>')
    return header, footer


for page in PAGES:
    f = os.path.join(ROOT, 'women', page)
    if not os.path.exists(f):
        print('skip (missing)', page); continue
    s = open(f, encoding='utf-8').read()
    h, ft = chrome(page)
    s, n1 = re.subn(r'<header class="site-header">.*?</header>', lambda m: h, s, count=1, flags=re.S)
    s, n2 = re.subn(r'<footer class="site-footer">.*?</footer>', lambda m: ft, s, count=1, flags=re.S)
    open(f, 'w', encoding='utf-8').write(s)
    print(page, 'header' if n1 else 'NO HEADER', 'footer' if n2 else 'NO FOOTER')
