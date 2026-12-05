"""women/vflw-recruitment-tool.html from the men's vfl-recruitment-tool.html: same page, women's data and wording.
Usage: build_womens_recruit_page.py RECRUIT_JSON   (then run womens_chrome.py and womens_recolour.py)
"""
import sys, os, re, json

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = json.load(open(sys.argv[1]))
S = D['meta']['stats']
s = open(os.path.join(ROOT, 'vfl-recruitment-tool.html'), encoding='utf-8').read()
i = s.index('window.FL_HUB=') + len('window.FL_HUB=')
_, end = json.JSONDecoder().raw_decode(s[i:])
s = s[:i] + json.dumps(D, separators=(',', ':')) + s[i + end:]


def resub(pat, fn, flags=0):
    global s
    s, n = re.subn(pat, fn, s, count=1, flags=flags)
    assert n == 1, 'no match: ' + pat[:80]


def rep(a, b, n=1):
    global s
    assert a in s, 'missing: ' + a[:100]
    s = s.replace(a, b) if n == 0 else s.replace(a, b, n)


# ---- head ----
rep('VFL Recruitment Tool · Footy Lab', 'VFLW Recruitment Tool · Footy Lab', 0)
rep('Every 2026 VFL player projected to AFL level: who is ready, who could be picked up, and where he would fit.',
    'Every 2026 VFLW player projected to AFLW level: who is ready, who could be picked up, and where she would fit.', 0)
rep('https://hugsmoyes.github.io/footy-lab/vfl-recruitment-tool.html', 'https://hugsmoyes.github.io/footy-lab/women/vflw-recruitment-tool.html', 0)
s = re.sub(r'<meta[^>]+(?:og:image|twitter:image)[^>]*>\n?', '', s)

# ---- hub ----
rep('<div class="badge">VFL 2026 · projected to AFL level</div>', '<div class="badge">VFLW 2026 · projected to AFLW level</div>')
rep("<p class=\"intro\">Every 2026 VFL player, projected to AFL level. Who is ready, who could be picked up, and where he'd fit. Built on Footy Lab WAR and five seasons of VFL and AFL data.</p>",
    "<p class=\"intro\">Every 2026 VFLW player, projected to AFLW level. Who is ready, who could be picked up, and where she'd fit. Built on Footy Lab WAR and four seasons of VFLW and AFLW data, 2023 to 2026. The women's game has less history to learn from than the men's, so every model here works off smaller samples: read it as a sorting tool.</p>")
rep('<small>by AFL output</small>', '<small>by AFLW output</small>')
rep('<small>not on an AFL list</small>', '<small>not on an AFLW list</small>')
rep('<div class="lbl">VFL club</div><select id="fclub"><option value="">All VFL clubs</option>', '<div class="lbl">VFLW club</div><select id="fclub"><option value="">All VFLW clubs</option>')
rep('type="button">2026 AFL games</button>', 'type="button">2026 AFLW games</button>')
resub(r'<div class="note key"><div><b>AFL level:</b>.*?</div></div>\n', lambda m: (
    '<div class="note key"><div><b>AFLW level:</b> where her projected output would rank among 2026 AFLW players at her position (5+ games). 50th means she\'d sit in the middle of them. Rounded down to the nearest 5.</div>\n'
    '    <div><b>VFLW level:</b> her 2026 VFLW WAR per game ranked against VFLW players at her position. 90th means she out-produced 90% of them.</div>\n'
    '    <div><b>Band:</b> Best 22 is the 40th AFLW percentile or better, AFL depth 25th to 40th, Fringe 10th to 25th, Not yet below the 10th.</div>\n'
    '    <div><b>Next step:</b> for players on an AFLW list after the 2026 season, her chance of playing AFLW games in 2027. For everyone else, her tier on the pick-up board (Shortlist, Watch, Long shot), or the club that\'s signed her.</div></div>\n'), flags=re.S)
s = re.sub(r'<th>AFL level</th>', '<th>AFLW level</th>', s)
resub(r'\s*<div><div class="lbl">Age group</div><div class="seg" id="ageseg">.*?</div></div>', '', flags=re.S)
rep('VFL players picked up from off an AFL list, 2021 to 2025, and the non-listed 2026 players most like them. Click a 2026 name to open his card.',
    'VFLW players picked up from off an AFLW list, 2023 to 2025, and the non-listed 2026 players most like them. Click a 2026 name to open her card.')
rep('<option>2025</option><option>2024</option><option>2023</option><option>2022</option><option>2021</option>', '<option>2025</option><option>2024</option><option>2023</option>')
rep("Each pick-up's VFL season is matched to 2026 players at the same position on stat shape, VFL level, age, games, trend and projection. Matching is a scouting aid: tested as a predictor, it didn't improve the pick-up board.",
    "Each pick-up's VFLW season is matched to 2026 players at the same position on stat shape, VFLW level, age, games, trend and projection. Matching is a scouting aid only: it hasn't been tested as a predictor on the women's side, where there are too few pick-ups to test it properly.")
rep('For each season, the pick-up model was trained without that season, then ranked every non-listed VFL player aged 20 and over. These are its top 12, and what happened after.',
    'For each season, the pick-up model was trained without that season, then ranked every VFLW player who started it off an AFLW list. These are its top 12, and what happened after (a list spot that year or the next).')
rep('<h2>Live test: 2027 signings</h2>', '<h2>Live test: 2026</h2>')
rep("<p class=\"cs\">2026 VFL players who weren't on an AFL list in 2026 and are on a 2027 list so far, with where the board had them. The supplemental period is still to come.</p>",
    "<p class=\"cs\" id=\"livecs\"></p>")
rep('.trk{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}', '.trk{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}')
rep('<th>Board rank</th><th class="l">Tier</th><th class="l">Signed by</th>', '<th>Board rank</th><th class="l">Tier</th><th class="l">Picked up by</th>')
rep("$('live').innerHTML=", "var L6=M.live26,f6=function(t){var r=L6.rates[t];return r?r[1]+' of '+r[0]:'0'};$('livecs').innerHTML='The board was trained on 2023 to 2025 only, then ranked all '+L6.n+' VFLW players who started 2026 off an AFLW list. '+L6.picks+' of them have been picked up so far (a replacement or top-up signing, AFLW games in 2026, or a 2027 signing). By tier: Shortlist '+f6('Shortlist')+', Watch '+f6('Watch')+', Long shot '+f6('Long shot')+'.'+(L6.auc?' AUC so far '+L6.auc.toFixed(2)+'.':'')+' The 2027 draft and pre-season signings are still to come, so this will move.';$('live').innerHTML=")
rep('Non-listed VFL players, 2021 to 2025, each season ranked by a model that hadn\'t seen it.', 'VFLW players off an AFLW list, 2023 to 2025, each season ranked by a model that hadn\'t seen it.')

# ---- card ----
rep('<small>who he is</small>', '<small>who she is</small>')
rep('data-t="p3">Where he fits<', 'data-t="p3">Where she fits<')
rep("<small>what he'd be at AFL level</small>", "<small>what she'd be at AFLW level</small>")
rep('What kind of player he is, from 2026 VFL numbers. Each dimension is his percentile; the tick marks the middle. VFL data is thinner than AFL, so this is a lighter version of the AFL Player DNA.',
    'What kind of player she is, from 2026 VFLW numbers. Each dimension is her percentile; the tick marks the middle. VFLW data is thinner than AFLW, so this is a light version of a player DNA.')
rep('data-m="all">vs all VFL players</button>', 'data-m="all">vs all VFLW players</button>')
rep('VFL level is VFL WAR per game against players in the same position that year.', 'VFLW level is VFLW WAR per game against players in the same position that year. AFLW rows are her AFLW seasons.')
rep('<h2>Projected AFL output</h2>', '<h2>Projected AFLW output</h2>')
rep('aria-label="Projected AFL WAR against AFL players at his position"', 'aria-label="Projected AFLW WAR against AFLW players at her position"')
rep('<h2>AFL-equivalent stat line</h2>', '<h2>AFLW-equivalent stat line</h2>')
rep('Where he stands and how a club could get him.', 'Where she stands and how a club could get her.')
resub(r'<h2>Best club fits, 2027</h2><p class="cs">.*?</p>', lambda m: (
    '<h2>Best club fits, 2027</h2><p class="cs">Clubs whose 2027 list needs match her position, ranked by how high the need sits and how clear it is, then adjusted for her: age against '
    'succession needs, readiness against depth needs, and inside work where the need names it. The needs (three per club) were read off the 2027 list changes reported on '
    'AFL.com.au in December 2026 and most are low or medium confidence, so treat this as a starting point.</p>'), flags=re.S)
resub(r'<h2>AFL comparisons</h2><p class="cs">.*?</p>', lambda m: (
    '<h2>AFLW comparisons</h2><p class="cs"><b>Output match</b> compares her translated line with what 2026 AFLW players at her position produce: the level comparison. '
    '<b>Style match</b> compares the shape of her VFLW game with AFLW players\' games, each ranked within her own league: it says nothing about level. WAR is per 10 games in 2026.</p>'), flags=re.S)
resub(r'<h2>Comparable VFL players, 2021 to 2025</h2><p class="cs">.*?</p>', lambda m: (
    '<h2>Comparable VFLW players, 2023 to 2025</h2><p class="cs">The eight VFLW seasons most like her 2026: same position, not on an AFLW list at the start of that season, '
    'matched on translated output, VFLW level, age, games and trend. Each shows what happened next.</p>'), flags=re.S)

# ---- script ----
rep("$('counts').textContent=P.length+' VFL players with 5+ games · '+unl+' not on an AFL list · '+signed+' signed for 2027 · Data as at 5 December 2026';",
    "$('counts').textContent=P.length+' VFLW players with 5+ games · '+unl+' not on an AFLW list · '+signed+' signed for 2027 · Data as at 6 December 2026';")
rep("var TIP={ap:'Where his projected output would rank among 2026 AFL players at his position',lvl:'His 2026 VFL WAR per game ranked against VFL players at his position',band:'Best 22: 40th AFL percentile or better. AFL depth: 25th to 40th. Fringe: 10th to 25th. Not yet: below 10th',nx:'Listed: chance of AFL games in 2027. Others: pick-up tier'};",
    "var TIP={ap:'Where her projected output would rank among 2026 AFLW players at her position',lvl:'Her 2026 VFLW WAR per game ranked against VFLW players at her position',band:'Best 22: 40th AFLW percentile or better. AFL depth: 25th to 40th. Fringe: 10th to 25th. Not yet: below 10th',nx:'Listed: chance of AFLW games in 2027. Others: pick-up tier'};")
rep("['ap','AFL level'],['lvl','VFL level']", "['ap','AFLW level'],['lvl','VFLW level']")
rep("'% chance of AFL games'", "'% chance of AFLW games'")
rep("var grp='20 and over';", "var grp='all';")
resub(r"function agetxt\(\)\{.*?\}\n", lambda m: (
    "function agetxt(){var A=M.agerates,L=M.alrates,f=function(r){return r?(100*r[1]/r[0]).toFixed(1)+'%':'–'};return 'From 2023 to 2025, '+f(L.aligned)+' of off-list players at AFLW clubs\\' VFLW sides were picked up, against '+f(L.standalone)+' at standalone clubs. By age: '+f(A['under 20'])+' under 20, '+f(A['20 to 21'])+' at 20 to 21, '+f(A['22 to 23'])+' at 22 to 23, '+f(A['24 to 25'])+' at 24 to 25, '+f(A['26 to 27'])+' at 26 to 27, '+f(A['28 and over'])+' at 28 and over'}\n"), flags=re.S)
rep("var R=M.rates[grp==='under 20'?'u20':'o20'];", 'var R=M.rates.all;')
resub(r"\$\('pnote'\)\.innerHTML=\(grp==='under 20'.*?\+'Historic pick-up rates:",
           lambda m: "$('pnote').innerHTML=agetxt()+'. One model covers every age: there are only '+M.stats.picks+' past pick-ups to learn from, so it isn\\'t split at 20 like the men\\'s board. Treat it as a rough guide. Historic pick-up rates:", flags=re.S)
rep("<th>VFL level</th><th class=\"l\">History</th>", "<th>VFLW level</th><th class=\"l\">History</th>")
resub(r"\$\('ageseg'\)\.querySelectorAll\('button'\)\.forEach\(.*?\}\}\);\n", '', flags=re.S)
rep("(o.kind==='afl'?'AFL games '+o.y", "(o.kind==='afl'?'AFLW games '+o.y")
rep("' of the top 12 went on to an AFL list ('", "' of the top 12 '+(t.partial?'have been picked up so far':'went on to an AFLW list')+' ('")
rep("'<div><h3 style=\"font:800 18px var(--f-disp);margin:0 0 4px\">'+t.y+' season</h3>", "'<div><h3 style=\"font:800 18px var(--f-disp);margin:0 0 4px\">'+t.y+' season'+(t.partial?' (live)':'')+'</h3>")
rep('<th class="l">VFL club</th><th>Age</th><th class="l">Group</th>', '<th class="l">VFLW club</th><th>Age</th>')
rep("'</td><td>'+Math.floor(r.a)+'</td><td class=\"l\">'+esc(r.grp)+'</td>", "'</td><td>'+Math.floor(r.a)+'</td>")
rep("[['o20','20 and over'],['u20','Under 20']]", "[['all','All ages']]")
rep("sub.push('<span>'+C.g+' VFL games in 2026</span>');", "sub.push('<span>'+C.g+' VFLW games in 2026</span>');")
resub(r"var BN=\{.*?\};", lambda m: m.group(0).replace('AFL players at his position', 'AFLW players at her position'), flags=re.S)
rep("'Small sample: '+C.g+' VFL games in 2026.", "'Small sample: '+C.g+' VFLW games in 2026.")
rep("$('dnapos').textContent='vs VFL '+pl;", "$('dnapos').textContent='vs VFLW '+pl;")
rep("'2026 VFL percentiles against '", "'2026 VFLW percentiles against '")
rep("<th>WAR</th><th>VFL level</th></tr>'+C.car.map(function(h){return '<tr class=\"'+(h.lv==='AFL'?", "<th>WAR</th><th>VFLW level</th></tr>'+C.car.map(function(h){return '<tr class=\"'+(h.lv==='AFLW'?")
rep("ph.push(['On an AFL list',C.ly[0]", "ph.push(['On an AFLW list',C.ly[0]")
rep("else if(C.signed)ph.push(['On an AFL list',", "else if(C.signed)ph.push(['On an AFLW list',")
rep("'<div class=\"pc-t\"><div class=\"k\">AFL games chance, 2027</div>", "'<div class=\"pc-t\"><div class=\"k\">AFLW games chance, 2027</div>")
rep("'Delisted at the end of 2026, so this assumes a club picks him up.':'On an AFL list in 2026. Chance of AFL games next season.'",
    "'Delisted at the end of 2026, so this assumes a club picks her up.':'On an AFLW list after the 2026 season. Chance of AFLW games in 2027.'")
rep("<div class=\"k\">Pick-up outlook, '+esc(ch.grp)+'</div>", "<div class=\"k\">Pick-up outlook</div>")
rep("(ch.delisted?'Delisted. His chance would sit '", "(ch.delisted?'Delisted. Her chance would sit '")
rep("+' non-listed players '+(ch.grp==='20 and over'?'aged ':'')+esc(ch.grp)+'.'+(C.signed?", "+' non-listed players.'+(C.signed?")
rep("' <b>Holding him back:</b> '", "' <b>Holding her back:</b> '")
rep("<div class=\"k\">Projected AFL output</div>", "<div class=\"k\">Projected AFLW output</div>")
rep("percentile</b> of AFL '+pl+'", "percentile</b> of AFLW '+pl+'")
rep("' WAR per 20 games)</span>", "' WAR per 10 games)</span>")
rep("<div class=\"k\">VFL level</div>", "<div class=\"k\">VFLW level</div>")
rep("VFL WAR per game against VFL '+pl+'. '+sg(C.war)+' VFL WAR in 2026.", "VFLW WAR per game against VFLW '+pl+'. '+sg(C.war)+' VFLW WAR in 2026.")
rep("lo=-0.8,hi=1.6,med=M.med[C.p];", "lo=-0.6,hi=2.1,med=M.med[C.p];")
rep("for(var t=-0.5;t<=1.5+1e-9;t+=0.5)", "for(var t=-0.5;t<=2.0+1e-9;t+=0.5)")
rep("'0 · AFL replacement'", "'0 · AFLW replacement'")
rep('Condensed">AFL median', 'Condensed">AFLW median')
rep("'Footy Lab WAR per 20 AFL games, against every 2026 AFL '", "'Footy Lab WAR per 10 AFLW games, against every 2026 AFLW '")
rep("(C.team?' His side finished '", "(C.team?' Her side finished '")
rep("'What his VFL output is worth at AFL level: 2026, with 2025 at a fifth of the weight, adjusted for sample size, then translated. Bars rank each number against 2026 AFL '+pl+'; the tick marks the AFL middle.'",
    "'What her VFLW output is worth at AFLW level: 2026, with 2025 at a fifth of the weight, adjusted for sample size, then translated. Bars rank each number against 2026 AFLW '+pl+'; the tick marks the AFLW middle.'")
rep("<th>VFL 2026</th><th>AFL equiv.</th><th>AFL avg</th><th class=\"pb\">Rank vs AFL</th>", "<th>VFLW 2026</th><th>AFLW equiv.</th><th>AFLW avg</th><th class=\"pb\">Rank vs AFLW</th>")
resub(r"var stx=\{.*?\}\[C\.st\];", lambda m: (
    "var stx={'Listed':'On an AFLW list after the 2026 season'+(C.club_latest?' ('+esc(C.club_latest)+')':'')+'.','Delisted':'Delisted at the end of 2026'+(C.club_latest?' by '+esc(C.club_latest):'')+'. Available in the drafts, as a delisted free agent or as a replacement signing.',"
    "'Signed 2027':'Signed by '+esc(C.signed)+' for 2027.','Previously listed':'Not on an AFLW list now. Previously listed'+(C.ly.length?' ('+C.ly[0]+(C.ly.length>1?' to '+C.ly[C.ly.length-1]:'')+')':'')+(C.ret?'; retired from the AFLW at the end of 2026':'')+'.','Never listed':'Never on an AFLW list.'}[C.st];"), flags=re.S)
resub(r"var route=.*?;\n", lambda m: (
    "var route=C.listed&&C.st!=='Delisted'?'Already on a list: the question is AFLW games, not a pick-up.':C.a<19?'Draft-age: the AFLW draft.':'Mature-age: the AFLW draft or pre-season draft, or a replacement or supplementary signing during the season.';\n"), flags=re.S)
resub(r"var mdl=.*?;\n", lambda m: (
    "var mdl=C.listed?(C.st==='Delisted'?(ch.tier?ch.tier+' on the pick-up board: her chance would sit '+ord(ch.rank)+' among '+ch.of+' non-listed players. The model learned from players off a list during the VFLW season, so treat a delisted player\\'s read as rougher.':'Delisted.'):Math.round(ch.afl||0)+'% chance of AFLW games in 2027.'):(ch.tier?ch.tier+' on the pick-up board: '+ord(ch.rank)+' of '+ch.of+' non-listed players.':'Not on the pick-up board.');\n"), flags=re.S)
rep("'<br><span style=\"color:var(--ink-2);font-size:12.5px\">For him: '", "'<br><span style=\"color:var(--ink-2);font-size:12.5px\">For her: '")
rep("' (signed him)</b>'", "' (signed her)</b>'")
rep("<span>Match</span><span>WAR/20</span>", "<span>Match</span><span>WAR/10</span>")
rep("'</b><span>of his closest matches made an AFL list.'+(C.base.n?' For VFL '+pl+' at his age and level, the usual rate is '",
    "'</b><span>of her closest matches made an AFLW list.'+(C.base.n?' For VFLW '+pl+' at her age and level, the usual rate is '")
rep("<span style=\"text-align:right\">VFL lvl</span>", "<span style=\"text-align:right\">VFLW lvl</span>")
rep("(x.ag?', '+x.ag+' AFL games':'')", "(x.ag?', '+x.ag+' AFLW games':'')")
rep("'<span class=\"o no\">VFL '+sg(x.nv)+' WAR/20'", "'<span class=\"o no\">VFLW '+sg(x.nv)+' WAR/10'")
rep("'<span class=\"o no\">No VFL or AFL data next year</span>'", "'<span class=\"o no\">No VFLW or AFLW data next year</span>'")
rep("None of his eight made a list.", "None of her eight made a list.")
rep("+'), his '+ord(C.far.rk)", "+'), her '+ord(C.far.rk)")
rep("(C.far.ag?' ('+C.far.ag+' AFL games)':''):'an AFL list')", "(C.far.ag?' ('+C.far.ag+' AFLW games)':''):'an AFLW list')")
rep("<th>VFL level</th><th class=\"l\">Picked up by</th><th class=\"l\">AFL since</th>", "<th>VFLW level</th><th class=\"l\">Picked up by</th><th class=\"l\">AFLW since</th>")
rep("m.ag+' games, '+sg(m.aw)+' WAR/20'", "m.ag+' games, '+sg(m.aw)+' WAR/10'")
rep("$('htitle').innerHTML='VFL <span>Recruitment</span> Tool';", "$('htitle').innerHTML='VFLW <span>Recruitment</span> Tool';")
resub(r"var BR=M\.bandrates,R0=M\.rates\.o20.*?\ndrawReady\(\);", lambda m: (
    "var BR=M.bandrates,R0=M.rates.all,br=function(b){return (100*BR[b][1]/BR[b][0]).toFixed(0)};\n"
    "$('trust').innerHTML='<h3>How much to trust it</h3><div><b>'+M.acc.all.toFixed(2)+' correlation</b>between projected and next-season AFLW output, but on only '+M.acc.all_n+' players with 5+ AFLW games ('+M.acc.vo_n+' of them VFLW-only). Too few to lean on: right on average at best, rough for any one player.</div>'+\n"
    " '<div><b>'+br('Not yet')+'% to '+br('Best 22')+'%</b>were picked up that season or the next, from the lowest band to the highest, among VFLW players who started the season off a list. The bands sort players; they don\\'t guarantee anything.</div>'+\n"
    " '<div><b>1 in '+Math.round(R0.Shortlist[0]/R0.Shortlist[1])+'</b>Shortlist players landed on a list that season or the next, against 1 in '+Math.round(R0['Long shot'][0]/R0['Long shot'][1])+' Long shots, from '+M.stats.picks+' past pick-ups. Use it to build a shortlist, not to predict careers.</div>';\n"
    "drawReady();"), flags=re.S)

# links: men's pages -> women's equivalents, everything else one folder up
MAP = {'index.html': 'index.html', 'players.html': 'players.html', 'afl-war.html': 'aflw-war.html', 'lab/index.html': 'lab/index.html'}
def f(x):
    attr, url, frag = x.group(1), x.group(2), x.group(3) or ''
    if re.match(r'(https?:|mailto:|data:|#|\$|javascript:)', url) or url == '': return x.group(0)
    if url in MAP: return f'{attr}="{MAP[url]}{frag}'
    return f'{attr}="../{url}{frag}'
s = re.sub(r'(href|src)="([^"#]*)(#[^"]*)?', f, s)
s = s.replace('<script src="../assets/dam.js"></script>', '<script src="../assets/dam.js"></script>')
# leftovers check: men's words that should not survive outside the data
body = s[:s.index('window.FL_HUB=')] + s[s.index('window.FL_HUB=') + len(json.dumps(D, separators=(',', ':'))):]
for w in [' his ', ' him ', ' he ', "he'd", 'His ', ' VFL ', "'VFL ", ' AFL list', ' AFL games', 'per 20', 'WAR/20', '2021']:
    for m in re.finditer(re.escape(w), body):
        print('check:', w, '|', body[max(0, m.start() - 60):m.end() + 40].replace('\n', ' '))
open(os.path.join(ROOT, 'women', 'vflw-recruitment-tool.html'), 'w', encoding='utf-8').write(s)
print('wrote women/vflw-recruitment-tool.html', len(s) // 1024, 'KB')
