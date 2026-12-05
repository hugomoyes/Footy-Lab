"""Builds the women's pages from the men's pages, so both sides look and work the same.

  vfl-war.html            -> women/aflw-war.html, women/vflw-war.html
  vfl-players.html        -> women/players.html (AFLW), women/vflw-players.html
  how-vfl-war-works.html  -> women/how-war-works.html (layout only; the text is women's)
  index.html              -> women/index.html

Data: provider season files and the women's WAR output (tools/womens_vflwar.py).
Usage (repo root): python3 tools/build_womens_pages.py SEASON_FILES WAR_OUT
Then run tools/womens_chrome.py for the shared women's header and footer.
"""
import sys, os, re, json, unicodedata
import numpy as np, pandas as pd
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import womens_common as WC

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SEAS, WAROUT = [a.rstrip('/') + '/' for a in sys.argv[1:3]]
YEARS = ['2025', '2026']
RENAME = {'Southern Saints': 'Sandringham', 'Multiple': 'Multiple clubs'}
C = {'aflw': 'AFLW', 'vflw': 'VFLW'}
OTHER = {'aflw': 'vflw', 'vflw': 'aflw'}
LINK = {'vfl-players.html': {'aflw': 'players.html', 'vflw': 'vflw-players.html'},
        'players.html': {'aflw': 'players.html', 'vflw': 'players.html'}}
PAGES = {'index.html', 'aflw-war.html', 'vflw-war.html', 'players.html', 'vflw-players.html', 'how-war-works.html'}
MAP = {'vfl-war.html': 'vflw-war.html', 'afl-war.html': 'aflw-war.html', 'how-vfl-war-works.html': 'how-war-works.html',
       'how-war-works.html': 'how-war-works.html', 'vfl-players.html': 'vflw-players.html', 'players.html': 'players.html',
       'index.html': 'index.html', 'vflw-players.html': 'vflw-players.html', 'aflw-war.html': 'aflw-war.html', 'vflw-war.html': 'vflw-war.html',
       'lab/index.html': 'lab/index.html', 'training-lab/index.html': 'training-lab/index.html',
       'vfl-recruitment-tool.html': 'vflw-recruitment-tool.html', 'vflw-recruitment-tool.html': 'vflw-recruitment-tool.html'}


def nk(s): return re.sub(r'[^a-z]', '', unicodedata.normalize('NFKD', str(s)).encode('ascii', 'ignore').decode().lower())


def rd(f): return open(os.path.join(ROOT, f), encoding='utf-8').read()


def wr(f, s):
    open(os.path.join(ROOT, 'women', f), 'w', encoding='utf-8').write(s); print('wrote women/' + f, f'{len(s) // 1024} KB')


def rep(s, a, b, n=1):
    assert a in s, 'missing: ' + a[:90]
    return s.replace(a, b) if n == 0 else s.replace(a, b, n)


def paths(s, extra=None):
    """Men's page links -> women's equivalents; everything else one folder up."""
    m = dict(MAP, **(extra or {}))
    def f(x):
        attr, url, frag = x.group(1), x.group(2), x.group(3) or ''
        if re.match(r'(https?:|mailto:|data:|#|\$|javascript:)', url) or url == '': return x.group(0)
        if url in m: return f'{attr}="{m[url]}{frag}'
        return f'{attr}="../{url}{frag}'
    return re.sub(r'(href|src)="([^"#]*)(#[^"]*)?', f, s)


def strip_dm_nav(s):   # some men's pages carry an old inline nav style; harmless, kept as is
    return s


# ---------------- data ----------------
def season_file(comp, y):
    d = WC.load_season(SEAS, comp, y, multiple='Multiple clubs')
    if 'ShotsAtGoal' not in d: d['ShotsAtGoal'] = d.Goals_Avg + d.Behinds
    if 'GoalAccuracy' not in d:
        sh = d.Goals_Avg + d.Behinds
        d['GoalAccuracy'] = np.where(sh > 0, d.Goals_Avg / sh.replace(0, np.nan) * 100, np.nan)
    d['Shots'] = d.ShotsAtGoal
    return d


def war_table(comp):
    w = pd.read_csv(f'{WAROUT}{comp}_war.csv')
    w['season'] = w.season.astype(str)
    return w


def r2(v, n=2):
    return None if v is None or (isinstance(v, float) and np.isnan(v)) else round(float(v), n)


def vd(comp):
    w = war_table(comp); out = {}
    for y in YEARS:
        g = w[w.season == y].sort_values('WAR', ascending=False)
        rows = []
        for r in g.itertuples():
            st = ('Played VFLW' if comp == 'aflw' else 'Played AFLW') if r.dual else ''
            rows.append({'n': r.name, 't': r.team, 'p': r.pos, 'g': int(r.games), 'a': r2(r.Age, 1) or 0, 'war': r2(r.WAR), 'wp': r2(r.WAR / r.games * 10),
                         'gl': r2(r.Goals_Avg), 'di': r2(r.Disposals, 1), 'ic': r2(r.Intercepts, 1), 'tk': r2(r.Tackles, 1),
                         'si': r2(r.ScoreInvolvementPercentage, 1) or 0, 'st': st})
        out[y] = rows
    return out


STATS_V = [["Disposals", "Disposals", "Possession", 1, 0], ["Kicks", "Kicks", "Possession", 1, 0], ["Handballs", "Handballs", "Possession", 1, 0],
           ["ContestedPossessions", "Contested possessions", "Possession", 1, 0], ["UncontestedPossessions", "Uncontested possessions", "Possession", 1, 0],
           ["ContestedPossessionRate", "Contested possession %", "Possession", 1, 0], ["Marks", "Marks", "Possession", 1, 0],
           ["ContestedMarks", "Contested marks", "Possession", 2, 0], ["DisposalEfficiency", "Disposal efficiency %", "Ball use", 1, 0],
           ["KickPercentage", "Kick %", "Ball use", 1, 0], ["Goals_Avg", "Goals", "Scoring", 2, 0], ["Behinds", "Behinds", "Scoring", 2, 0],
           ["Shots", "Shots at goal", "Scoring", 2, 0], ["GoalAccuracy", "Goal accuracy %", "Scoring", 1, 0],
           ["ScoreInvolvements", "Score involvements", "Scoring", 1, 0], ["ScoreInvolvementPercentage", "Score involvement %", "Scoring", 1, 0],
           ["Inside50s", "Inside 50s", "Scoring", 1, 0], ["TotalClearances", "Clearances", "Contest and defence", 1, 0],
           ["Tackles", "Tackles", "Contest and defence", 1, 0], ["TacklesInside50", "Tackles inside 50", "Contest and defence", 2, 0],
           ["Intercepts", "Intercepts", "Contest and defence", 1, 0], ["Rebound50s", "Rebound 50s", "Contest and defence", 1, 0],
           ["Hitouts", "Hitouts", "Ruck", 1, 0], ["FreesFor", "Frees for", "Other", 2, 0], ["FreesAgainst", "Frees against", "Other", 2, 1],
           ["DreamTeamPoints_Avg", "AFL Fantasy", "Other", 1, 0]]
AFLW_EXTRA = [["TimeOnGround", "Time on ground %", "Possession", 0, 0], ["MetresGained", "Metres gained", "Ball use", 0, 0],
              ["Clangers", "Clangers", "Ball use", 1, 1], ["Turnovers", "Turnovers", "Ball use", 1, 1],
              ["MarksInside50", "Marks inside 50", "Scoring", 2, 0], ["GoalAssists", "Goal assists", "Scoring", 2, 0],
              ["GroundBallGets", "Ground ball gets", "Contest and defence", 1, 0], ["CentreClearances", "Centre clearances", "Contest and defence", 2, 0],
              ["StoppageClearances", "Stoppage clearances", "Contest and defence", 2, 0], ["PressureActs", "Pressure acts", "Contest and defence", 1, 0],
              ["OnePercenters", "One percenters", "Contest and defence", 1, 0], ["Spoils", "Spoils", "Contest and defence", 1, 0],
              ["HitoutsToAdvantage", "Hitouts to advantage", "Ruck", 1, 0]]


def profiles(comp, posstats):
    stats = [s for s in STATS_V]
    if comp == 'aflw':
        order = {g: i for i, g in enumerate(['Possession', 'Ball use', 'Scoring', 'Contest and defence', 'Ruck', 'Other'])}
        stats = sorted(stats + AFLW_EXTRA, key=lambda s: order[s[2]])   # stable: keeps the VFL order inside groups
    rk = sorted({st['key'] for v in posstats.values() for g in v for st in g['stats']})
    inv = {s[0]: s[4] for s in stats}
    w = war_table(comp); seasons = {}
    for y in YEARS:
        d = season_file(comp, y)
        stats_y = [s for s in stats if s[0] in d]
        if len(stats_y) != len(stats): raise SystemExit(f'{comp} {y} missing stats: {[s[0] for s in stats if s[0] not in d]}')
        wy = w[w.season == y]
        wk = {(nk(n), t): r for n, t, r in zip(wy.name, wy.team, wy.itertuples())}
        base = d[d.Matches >= 5]
        rows, seen = [], {}
        for r in d.itertuples(index=False):
            rr = r._asdict()
            wr_ = wk.get((nk(r.Player), r.Team))
            name = r.Player
            seen[name] = seen.get(name, 0) + 1
            if seen[name] > 1: name = f'{name} ({seen[name]})'
            pos = (wr_.pos if wr_ is not None else None) or (rr.get('Position') if comp == 'aflw' else None) or 'Midfielder'
            vals = [r2(rr.get(s[0]), 2) for s in stats]
            pc = []
            for k in rk:
                x = rr.get(k)
                if x is None or (isinstance(x, float) and np.isnan(x)): pc.append(None); continue
                a = base[k].dropna().values
                p = int(round((a < x).sum() / len(a) * 100)) if len(a) else None
                pc.append(100 - p if (p is not None and inv.get(k)) else p)
            rows.append([name, r.Team, pos, int(r.Matches), r2(r.Age, 1), r2(wr_.WAR) if wr_ is not None else None,
                         int(bool(wr_.dual)) if wr_ is not None else 0, vals, pc])
        seasons[y] = rows
    return {'rk': rk, 'stats': stats, 'posStats': posstats, 'seasons': seasons}


# ---------------- pages ----------------
def war_page(comp):
    s = rd('vfl-war.html')
    s = re.sub(r'const VD=\{.*?\};', lambda m: 'const VD=' + json.dumps(vd(comp), separators=(',', ':')) + ';', s, count=1, flags=re.S)
    s = rep(s, 'let YR="2026";', 'let YR=(new URLSearchParams(location.hash.slice(1)).get("y"))==="2025"?"2025":"2026";')
    X, O = C[comp], C[OTHER[comp]]
    s = s.replace('<title>VFL WAR', f'<title>{X} WAR')
    s = re.sub(r'(<meta[^>]+(?:name="description"|property="og:description"|name="twitter:description")[^>]+content=")[^"]*', lambda m: m.group(1) + f'Footy Lab {X} WAR: every {X} player ranked by wins above replacement, 2025 and 2026, using the Footy Lab VFL WAR formula.', s)
    s = re.sub(r'(<meta[^>]+(?:property="og:title"|name="twitter:title")[^>]+content=")[^"]*', lambda m: m.group(1) + f'{X} WAR · Footy Lab', s)
    s = re.sub(r'<meta[^>]+(?:og:image|twitter:image)[^>]*>\n?', '', s)
    s = s.replace('https://hugsmoyes.github.io/footy-lab/vfl-war.html', f'https://hugsmoyes.github.io/footy-lab/women/{comp}-war.html')
    s = rep(s, '<div class="badge">Footy Lab VFL WAR · 2026</div>', f'<div class="badge">Footy Lab {X} WAR · 2025 and 2026</div>')
    s = rep(s, '<h1>VFL <span>WAR</span><br>Dashboard</h1>', f'<h1>{X} <span>WAR</span><br>Dashboard</h1>')
    s = rep(s, '<div class="meta">Wins Above VFL Replacement · Same formula as AFL WAR · Equity estimated from VFL stats · Minimum 5 games</div>',
            f'<div class="meta">Wins Above {X} Replacement · Same formula as VFL WAR · Equity estimated from {X} stats · Home and away</div>')
    note = (f'{X} WAR is how many extra wins a player adds compared with a fringe {X} player in her position. It uses the Footy Lab VFL WAR formula '
            f'unchanged; the league average, replacement levels and points per win are worked out from the {X} itself. ')
    note += (f'Players marked <span class="aflt" style="margin:0">Played {O}</span> also played {O} that season; their {X} WAR only counts their {X} games. ')
    if comp == 'vflw': note += 'VFLW positions aren\'t published, so they\'re estimated from stats. '
    s = re.sub(r'<p class="vnote">.*?<a href="how-vfl-war-works.html"', lambda m: f'<p class="vnote">{note}<a href="how-war-works.html"', s, count=1, flags=re.S)
    s = rep(s, '<div id="s2026" class="panel on">', '<div class="tabs" role="group" aria-label="Season">' + ''.join(
        f'<button type="button" class="tab" data-y="{y}" onclick="setYr(\'{y}\',this);history.replaceState(null,\'\',\'#y={y}\')">{y}</button>' for y in ['2026', '2025']) +
        '</div>\n<div id="s2026" class="panel on">')
    s = rep(s, 'rnd26();\n</script>', 'document.querySelectorAll(\'.tab\').forEach(t=>t.classList.toggle(\'on\',t.dataset.y===YR));D26=VD[YR];rnd26();\n</script>')
    s = rep(s, '<a href="vfl-players.html#p=${encodeURIComponent(p.n)}">', f'<a href="{LINK["vfl-players.html"][comp]}#p=${{encodeURIComponent(p.n)}}&y=${{YR}}">')
    s = rep(s, "'VFL WAR '+YR", f"'{X} WAR '+YR")
    s = rep(s, '<div class="cl">Per 18g</div>', '<div class="cl">Per 10g</div>')
    s = rep(s, '${p.t} · ${p.p} · Age ${p.a.toFixed(0)}', "${p.t} · ${p.p}${p.a?' · Age '+p.a.toFixed(0):''}")
    if comp == 'vflw':
        s = rep(s, '<button class="fbt" onclick="sp26(\'Mid-Forward\',this)">Mid-Fwds</button>\n', '')
    s = paths(s)
    wr(f'{comp}-war.html', s)


def profile_page(comp, data):
    s = rd('vfl-players.html')
    s = re.sub(r'const DATA=\{.*?\};', lambda m: 'const DATA=' + json.dumps(data, separators=(',', ':')).replace('</', '<\\/') + ';', s, count=1, flags=re.S)
    X, O = C[comp], C[OTHER[comp]]
    fname = LINK['vfl-players.html'][comp]
    s = s.replace('<title>VFL Player Profiles', f'<title>{X} Player Profiles')
    desc = f'Every {X} player in one place: radar, {X} WAR and every stat from 2025 and 2026, measured against her position.'
    s = re.sub(r'(<meta[^>]+(?:name="description"|property="og:description"|name="twitter:description")[^>]+content=")[^"]*', lambda m: m.group(1) + desc, s)
    s = re.sub(r'(<meta[^>]+(?:property="og:title"|name="twitter:title")[^>]+content=")[^"]*', lambda m: m.group(1) + f'{X} Player Profiles · Footy Lab', s)
    s = re.sub(r'<meta[^>]+(?:og:image|twitter:image)[^>]*>\n?', '', s)
    s = s.replace('https://hugsmoyes.github.io/footy-lab/vfl-players.html', f'https://hugsmoyes.github.io/footy-lab/women/{fname}')
    s = rep(s, '<span class="dam-pin">Players · VFL</span>', f'<span class="dam-pin">Players · {X}</span>')
    s = rep(s, '<div class="badge">Footy Lab Players · VFL · 2024 to 2026</div>', f'<div class="badge">Footy Lab Players · {X} · 2025 and 2026</div>')
    s = rep(s, '<h1>VFL Player <span>Profiles</span></h1>', f'<h1>{X} Player <span>Profiles</span></h1>')
    s = re.sub(r'<p class="sub">Every VFL player.*?</p>', f'<p class="sub">Every {X} player · Radar, {X} WAR and every stat · Compared against {X} players in the same position</p>', s, count=1)
    s = re.sub(r'<nav class="lg-tabs".*?</nav>', '<nav class="lg-tabs" aria-label="League">' +
               f'<a href="players.html"{" aria-current=\"page\"" if comp == "aflw" else ""}>AFLW players</a>'
               f'<a href="vflw-players.html"{" aria-current=\"page\"" if comp == "vflw" else ""}>VFLW players</a></nav>', s, count=1, flags=re.S)
    s = re.sub(r'<div class="view-tabs".*?</div>\n', '', s, count=1, flags=re.S)
    s = re.sub(r'<div id="toolPane".*?</div>\n', '', s, count=1, flags=re.S)
    s = re.sub(r'<script>/\* views: the radar tools.*?</script>', '', s, count=1, flags=re.S)
    s = rep(s, "YRS=['2024','2025','2026']", "YRS=['2025','2026']")
    s = rep(s, "'VFL WAR (season)'", f"'{X} WAR (season)'")
    s = rep(s, "'VFL WAR per game'", f"'{X} WAR per game'")
    s = rep(s, "${r[3]} VFL games", f"${{r[3]}} {X} games")
    s = rep(s, ">Played AFL in ${yr}</span>", f">Played {O} in ${{yr}}</span>")
    s = rep(s, 'vs VFL ${esc(r[2].toLowerCase())}s · pct.', f'vs {X} ${{esc(r[2].toLowerCase())}}s · pct.')
    s = rep(s, "' · VFL Player Profile · Footy Lab'", f"' · {X} Player Profile · Footy Lab'")
    pos_note = 'Positions are estimated from stats (VFLW doesn\\\'t publish them). ' if comp == 'vflw' else 'Positions are as listed by Champion Data. '
    note = (f"<div class=\"note\">{X} WAR counts {X} home and away games only${{r[6]?', so her {O} games aren\\'t included':''}}. "
            f"Stats are per {X} game across the whole season, finals included. Bars are percentiles against {X} ${{esc(r[2].toLowerCase())}}s that season. {pos_note}"
            f"The radar compares her with all {X} players with 5+ games that season. ↓ lower is better. <a href=\"how-war-works.html\">How women's WAR works</a></div>")
    s = re.sub(r'<div class="note">VFL WAR counts.*?</div>', lambda m: note, s, count=1, flags=re.S)
    s = s.replace("${r[3]<6?'<span class=\"ss\">Small sample</span>':''}", "${r[3]<5?'<span class=\"ss\">Small sample</span>':''}")
    s = paths(s)
    wr(fname, s)


if __name__ == '__main__':
    men = rd('vfl-players.html')
    PS = json.loads(re.search(r'const DATA=(\{.*?\});', men, re.S).group(1))['posStats']
    for comp in ('aflw', 'vflw'):
        war_page(comp)
        profile_page(comp, profiles(comp, PS))


# ---------------- method page ----------------
PCOL = {'Key Forward': '#f2542d', 'Gen. Forward': '#ca8a04', 'Mid-Forward': '#0891b2', 'Midfielder': '#0f9a4f', 'Key Defender': '#2f63b8',
        'Gen. Defender': '#7c3aed', 'Ruck': '#6f6e69'}


def sg(v, n=2): return ('+' if v >= 0 else '&minus;') + f'{abs(v):.{n}f}'


def method_page():
    s = rd('how-vfl-war-works.html')
    D = json.load(open(f'{WAROUT}war_diagnostics.json'))
    A, V = D['aflw'], D['vflw']
    w = war_table('aflw'); ex = w[(w.season == '2026')].sort_values('WAR', ascending=False).iloc[0]
    wv = war_table('vflw'); lv = wv[wv.season == '2026'].sort_values('WAR', ascending=False)
    la = w[w.season == '2026'].sort_values('WAR', ascending=False)
    men_r = D['aflw']['men']['RPOS']
    def rgrid(d, men=True):
        items = sorted(d['replacement'].items(), key=lambda kv: -kv[1])
        return '<div class="stat-grid">' + ''.join(
            f'<div class="sr"><div class="sn"><i class="pdot" style="background:{PCOL.get(k, "#6f6e69")}"></i>{k}<small>VFL: {men_r[k]:+.2f} · fringe pool {d["pool_n"].get(k, 0)}</small></div>'
            f'<div class="sw-val" style="color:#141414">{v:+.2f}</div></div>' for k, v in items) + '</div>'
    W = [('Goals', 2.12), ('Intercepts', .97), ('Disposal efficiency (per disposal above 72%)', .70), ('Contested marks', .68), ('Inside 50s', .61),
         ('Clearances', .59), ('Score involvements', .54), ('Tackles inside 50', .44), ('Contested possessions', .31), ('Frees against', -.67), ('Behinds', -1.13)]
    wgrid = '<div class="stat-grid">' + ''.join(f'<div class="sr"><div class="sn">{n}</div><div class="sw-val" style="color:{"#0f9a4f" if v > 0 else "#2f63b8"}">{sg(v)}</div></div>' for n, v in W) + '</div>'
    t = ex
    body = f'''<div id="pstats" class="panel on">
  <div class="intro"><strong>AFLW WAR</strong> and <strong>VFLW WAR</strong> are how many extra wins a player adds compared with a fringe player in her position. <strong>1.0 WAR is about one extra win.</strong> They use the <a href="../how-vfl-war-works.html" style="color:var(--accent);font-weight:600">Footy Lab VFL WAR</a> formula as it is: the same stat weights, the same steps. The parts that describe a league (its average, its replacement level, how many points a win is worth) are worked out from the AFLW and the VFLW themselves, the same way the VFL model works them out from the VFL. Each competition is rated on its own, so an AFLW number and a VFLW number aren't on the same scale.</div>

  <div class="pipeline">
    <div class="pipe-ttl">The six steps</div>
    <div class="steps">
      <div class="step"><span>1</span>Estimated value per game</div><div class="arr">→</div>
      <div class="step"><span>2</span>Minus the league average</div><div class="arr">→</div>
      <div class="step"><span>3</span>Plus team adjustment</div><div class="arr">→</div>
      <div class="step"><span>4</span>Minus replacement level</div><div class="arr">→</div>
      <div class="step"><span>5</span>× games played</div><div class="arr">→</div>
      <div class="step"><span>6</span>÷ points per win</div>
    </div>
  </div>

  <div class="formula">WAR = (V + T &minus; R<sub>pos</sub>) &times; Games &divide; K &nbsp;·&nbsp; AFLW K = {A["K"]} &nbsp;·&nbsp; VFLW K = {V["K"]}</div>

  <div class="hw">
    <h3><span>1</span>Estimated value per game</h3>
    <p>Champion Data's equity numbers aren't published for the AFLW or the VFLW, so each player's equity is estimated from her stats with the same weights as VFL WAR. Those weights were learned on AFL players, so they say what a stat is worth in the men's game. The women's competitions sit at their own level on this scale (their averages are a little higher than the VFL's), and that's taken out by the league average in step 2, so it doesn't change anyone's WAR.</p>
    <p>What each stat is worth, in points of equity per game:</p>
    {wgrid}
    <p>Tackles are added on top at a quarter of a point each.</p>
    <p class="fm">Value per game = estimated equity + 0.25 &times; tackles</p>
    <p class="sm">The season files have per-game averages for every stat above in both competitions. A blank disposal efficiency counts as neither good nor bad.</p>
  </div>

  <div class="hw">
    <h3><span>2</span>Minus the league average</h3>
    <p>Take away the competition's average for that season, weighted by games. In 2026 that was <strong>{A["avg"]["2026"]:.2f} points per game in the AFLW</strong> and <strong>{V["avg"]["2026"]:.2f} in the VFLW</strong> (the VFL's is 6.22). What's left is <strong>V</strong>: points above an average player in that competition.</p>
  </div>

  <div class="hw">
    <h3><span>3</span>Team adjustment</h3>
    <p>Each club gets an adjustment so its players add up to its actual points margin for the season, shared out by games played. That's <strong>T</strong>. Margins come from every 2025 and 2026 home and away result in the AFL match centre feed. Finals are left out, as in the men's models: the season files count finals games, so each player's finals (from the match feed) are taken back out of her season averages before step 1.</p>
  </div>

  <div class="hw">
    <h3><span>4</span>Minus replacement level</h3>
    <p>Replacement level is the player any club can call on: players outside their club's top 20 for games played, pooled across 2025 and 2026, the same cut-off as VFL WAR. In the VFLW, players who also played AFLW that season are left out of this group, as AFL-listed players are in the VFL. Where a position has only a few fringe players, its level is pulled towards the overall fringe level ({A["pool_overall"]:+.2f} AFLW, {V["pool_overall"]:+.2f} VFLW) so one or two players can't set it.</p>
    <p style="margin-top:12px"><strong>AFLW</strong></p>{rgrid(A)}
    <p style="margin-top:12px"><strong>VFLW</strong></p>{rgrid(V)}
    <p class="sm">Points per game compared with an average player in that competition. AFLW positions are listed by Champion Data. VFLW positions aren't published, so each player's position is estimated from her stats and her line-up spot, using a model trained on AFLW players' listed positions. The VFLW has no mid-forward group as a result.</p>
  </div>

  <div class="hw">
    <h3><span>5 + 6</span>Accumulate, then convert to wins</h3>
    <p>Multiply points above replacement per game by games played, then divide by the points of margin it takes to add one win across a season: <strong>{A["K"]}</strong> in the AFLW and <strong>{V["K"]}</strong> in the VFLW, from fitting every club's season margin against its wins in the 2025 and 2026 home and away seasons. The VFL figure is 100.5. Lower scoring means fewer points buy a win.</p>
  </div>

  <div class="hw ex">
    <h3>Worked example: {t["name"]}, AFLW 2026</h3>
    <table class="wx">
      <tr><td>AFLW games ({t["team"]})</td><td>{int(t["games"])}</td></tr>
      <tr><td>Estimated equity per game ({t["Disposals"]:.1f} disposals, {t["TotalClearances"]:.1f} clearances, {t["Inside50s"]:.1f} inside 50s, {t["Intercepts"]:.1f} intercepts)</td><td>{t["eqest"]:.2f}</td></tr>
      <tr><td>Tackles per game ({t["Tackles"]:.1f} &times; 0.25)</td><td>+{0.25 * t["Tackles"]:.2f}</td></tr>
      <tr><td>Value per game</td><td>{t["val"]:.2f}</td></tr>
      <tr><td>Minus AFLW average ({A["avg"]["2026"]:.2f}) = V</td><td>{t["V"]:.2f}</td></tr>
      <tr><td>Plus team adjustment T ({t["team"]})</td><td>{sg(t["Tadj"])}</td></tr>
      <tr><td>Minus replacement level for a {t["pos"].lower()} ({sg(t["Rpos"])})</td><td>{t["V"] + t["Tadj"] - t["Rpos"]:.2f}</td></tr>
      <tr><td>&times; {int(t["games"])} games = points above replacement</td><td>{(t["V"] + t["Tadj"] - t["Rpos"]) * t["games"]:.1f}</td></tr>
      <tr class="tot"><td>&divide; {A["K"]} = AFLW WAR</td><td>{sg(t["WAR"])}</td></tr>
    </table>
  </div>

  <div class="hw">
    <h3>What the numbers mean</h3>
    <p>The AFLW adds up to about {A["total"]["2025"]:.0f} to {A["total"]["2026"]:.0f} WAR a season and the VFLW about {V["total"]["2025"]:.0f} to {V["total"]["2026"]:.0f}. In 2026 the AFLW leader was {la.iloc[0]["name"]} on {la.iloc[0]["WAR"]:.2f}, with {int((la.WAR >= 1).sum())} players on 1.0 or more. The VFLW leader was {lv.iloc[0]["name"]} on {lv.iloc[0]["WAR"]:.2f}, with {int((lv.WAR >= 1).sum())} on 1.0 or more.</p>
  </div>

  <div class="hw">
    <h3>Does it work?</h3>
    <div class="stat-grid">
      <div class="sr"><div class="sn">AFLW club WAR vs wins<small>Correlation between a club's total WAR and its actual wins, 2025 / 2026. VFL WAR: 0.93.</small></div><div class="sw-val" style="color:#0f9a4f">{A["team_war_vs_wins_r"]["2025"]:.2f} / {A["team_war_vs_wins_r"]["2026"]:.2f}</div></div>
      <div class="sr"><div class="sn">VFLW club WAR vs wins<small>2025 / 2026</small></div><div class="sw-val" style="color:#0f9a4f">{V["team_war_vs_wins_r"]["2025"]:.2f} / {V["team_war_vs_wins_r"]["2026"]:.2f}</div></div>
      <div class="sr"><div class="sn">AFLW year-to-year<small>WAR per game, 2025 to 2026, 5+ games both years ({A["war_pg_year_to_year_n"]} players). VFL WAR: 0.62.</small></div><div class="sw-val" style="color:#0f9a4f">{A["war_pg_year_to_year_r"]:.2f}</div></div>
      <div class="sr"><div class="sn">VFLW year-to-year<small>{V["war_pg_year_to_year_n"]} players</small></div><div class="sw-val" style="color:#0f9a4f">{V["war_pg_year_to_year_r"]:.2f}</div></div>
    </div>
    <p class="sm">Club WAR against wins mostly shows the sums add up (the team adjustment makes sure of that). Year-to-year is the better test: it's how much of a player's number carries from one season to the next.</p>
  </div>

  <div class="hw">
    <h3>Limits</h3>
    <p><strong>Men's weights.</strong> The stat weights were learned from AFL equity. If a stat is worth more or less in the women's game, WAR can't see it. The checks above suggest the ranking holds up, but it's the biggest assumption here.</p>
    <p><strong>Two seasons.</strong> Replacement levels and points per win come from 2025 and 2026 only, so they'll move as seasons are added.</p>
    <p><strong>VFLW positions are estimated</strong>, and the VFLW has no time on ground. A player the model labels wrongly is measured against the wrong replacement level.</p>
    <p>The same blind spots as the men's WAR apply too: key defenders compress at the top end, and taggers grade badly because their job is to shrink an opponent's numbers.</p>
  </div>

  <div class="hw" id="sources">
    <h3>Data and sources</h3>
    <p><strong>Season stats</strong> (per-game averages, ages, AFLW positions): supplied data-provider season files. The underlying statistics are recorded by Champion Data for the AFL.</p>
    <p><strong>Results and match-by-match stats</strong> (club margins for WAR, and everything in the Club Lab and Training Lab): the AFL match centre feed, pulled with the fitzRoy R package (James Day and contributors, MIT licence).</p>
    <p><strong>Heights and some quarter-by-quarter scores</strong> (Club Lab and Training Lab): footyinfo.com.</p>
    <p class="sm">Footy Lab is independent and isn't affiliated with or endorsed by the AFL, AFLW, VFL, VFLW or Champion Data. Only derived numbers are published. A blank stat is shown as a dash, never a zero. The VFLW match feed leaves several stats blank (time on ground, metres gained, turnovers, clangers, one percenters, marks inside 50, goal assists), so the Club Lab leaves them out for VFLW rather than showing zeros. Women's data is kept separate from the men's and never scaled from it.</p>
  </div>
</div>
'''
    s = re.sub(r'<div id="pstats" class="panel on">.*?\n</div>\n</div>', lambda m: body + '</div>', s, count=1, flags=re.S)
    s = rep(s, '<div class="badge">2026 VFL · WAR v37 · Home &amp; Away</div>', '<div class="badge">AFLW and VFLW · 2025 and 2026 · Home &amp; Away</div>')
    s = rep(s, '<h1>How VFL <span>WAR</span> works</h1>', '<h1>How women\'s <span>WAR</span> works</h1>')
    s = re.sub(r'<div class="meta">The formula step by step.*?</div>', '<div class="meta">The VFL WAR formula, applied to the AFLW and VFLW · Step by step · Data and sources</div>', s, count=1)
    s = re.sub(r'<title>[^<]*</title>', "<title>How women's WAR works · Footy Lab</title>", s, count=1)
    desc = 'How Footy Lab rates every AFLW and VFLW player: the VFL WAR formula step by step, with a worked example, the checks and the data sources.'
    s = re.sub(r'(<meta[^>]+(?:name="description"|property="og:description"|name="twitter:description")[^>]+content=")[^"]*', lambda m: m.group(1) + desc, s)
    s = re.sub(r'(<meta[^>]+(?:property="og:title"|name="twitter:title")[^>]+content=")[^"]*', lambda m: m.group(1) + "How women's WAR works · Footy Lab", s)
    s = re.sub(r'<meta[^>]+(?:og:image|twitter:image)[^>]*>\n?', '', s)
    s = s.replace('https://hugsmoyes.github.io/footy-lab/how-vfl-war-works.html', 'https://hugsmoyes.github.io/footy-lab/women/how-war-works.html')
    s = s.replace('href="../how-vfl-war-works.html"', 'href="@@MENVFL@@"')
    s = paths(s).replace('../@@MENVFL@@', '../how-vfl-war-works.html')
    wr('how-war-works.html', s)



# ---------------- home ----------------
def home_page():
    s = rd('index.html')
    wa, wv = war_table('aflw'), war_table('vflw')
    na, nv = int((wa.season == '2026').sum()), int((wv.season == '2026').sum())
    la = wa[wa.season == '2026'].sort_values('WAR', ascending=False)
    above = int((la.WAR > 0).sum())
    D = json.load(open(f'{WAROUT}war_diagnostics.json'))
    main = f'''<main id="main">
<section class="hero" aria-labelledby="h1">
  <div class="hero-ground" id="ground"></div>
  <div class="wrap">
    <div class="dateline k"><span>Free AFLW + VFLW analytics</span><span>2025 and 2026 seasons &middot; Footy Lab WAR</span></div>
    <div class="hero-in">
      <h1 id="h1">Footy Lab.</h1>
      <p class="tag acc">Check the numbers.</p>
      <p class="lede">Free AFLW and VFLW analytics. One number for what a player is worth, and the tools to back it up.</p>
      <div class="acts"><a class="btn go" href="#labs">Open the labs &rarr;</a><a class="btn" href="aflw-war.html">WAR rankings</a><a class="btn" href="players.html">Player profiles</a></div>
    </div>
  </div>
</section>
<div class="hero-pad"><div class="wrap"><ul class="figs"><li><b class="num">{na}</b><span class="k">AFLW players rated</span></li><li><b class="num">{nv}</b><span class="k">VFLW players rated</span></li><li><b class="num">{D['aflw'].get('matches_2026', 117)}</b><span class="k">AFLW matches</span></li><li><b class="num">2026</b><span class="k">Season</span></li></ul></div></div>

<section class="sec" id="war-ladder" aria-labelledby="g-t"><div class="wrap">
  <div class="sh"><span class="sn">01</span><div><span class="kg">Footy Lab WAR</span><h2 id="g-t">Every AFLW player in 2026, <span class="acc">ranked</span></h2></div><p>Wins above replacement: how many extra wins a player added compared with a fringe player in her position. Zero is replacement level.</p></div>
  <figure class="box ladder-c">
    <div class="lc-key k" aria-hidden="true"><span><i style="background:#0f9a4f"></i>Above replacement</span><span><i style="background:#7fa9e8"></i>Below</span></div>
    <div id="ladder" role="img" aria-label="Bar chart of all {na} AFLW players ranked by 2026 WAR, from {la.iloc[0]['name']} at plus {la.iloc[0]['WAR']:.2f} down to {la.iloc[-1]['WAR']:.2f}. {above} players are above replacement."></div>
    <figcaption class="lc-foot k"><span>Source: Footy Lab WAR (VFL WAR formula), 2026 AFLW season</span><a href="aflw-war.html">Full rankings &rarr;</a></figcaption>
  </figure>
</div></section>

<section class="sec" id="labs" aria-labelledby="l-h"><div class="wrap">
  <div class="sh"><span class="sn">02</span><div><span class="kg">The labs &middot; Beta</span><h2 id="l-h">Work like a <span class="acc">club.</span></h2></div><p>Free workspaces for AFLW and VFLW staff, with 2026 data built in. Pick the one for your job. They share findings with each other.</p></div>
  <ol class="ix lx">
    <li><a href="lab/index.html"><span class="ix-n">01</span><span class="ix-t">Club Lab</span><span class="ix-lg">Analysts</span><span class="ix-d">Review your games and scout the next opponent. Code vision, write findings, build the weekly report.</span><span class="lx-steps" aria-hidden="true"><i>Review</i><i>Scout</i><i>Report</i></span><span class="ix-go" aria-hidden="true">&rarr;</span></a></li>
    <li><a href="training-lab/index.html"><span class="ix-n">02</span><span class="ix-t">Training Lab</span><span class="ix-lg">Coaches</span><span class="ix-d">Plan the training week from pre-season to finals, run sessions from your phone on the track, then check it against the next match.</span><span class="lx-steps" aria-hidden="true"><i>Plan</i><i>Run</i><i>Review</i></span><span class="ix-go" aria-hidden="true">&rarr;</span></a></li>
  </ol>
  <p class="lx-note">Findings an analyst sends from Club Lab land in the Training Lab inbox. Saved work stays separate from the men's Labs.</p>
</div></section>

<section class="sec" id="tools" aria-labelledby="t-h"><div class="wrap">
  <div class="sh"><span class="sn">03</span><div><span class="kg">The tools</span><h2 id="t-h">Dig into the <span class="acc">data</span></h2></div><p>Interactive tools for the 2025 and 2026 seasons. WAR covers home and away games.</p></div>
  <ol class="ix">
    <li><a href="aflw-war.html"><span class="ix-n">01</span><span class="ix-t">AFLW WAR</span><span class="ix-lg">AFLW</span><span class="ix-d">Every player ranked, searchable by club and position.</span><span class="viz" aria-hidden="true"></span><span class="ix-go" aria-hidden="true">&rarr;</span></a></li>
    <li><a href="vflw-war.html"><span class="ix-n">02</span><span class="ix-t">VFLW WAR</span><span class="ix-lg">VFLW</span><span class="ix-d">Footy Lab WAR for the VFLW. Every player rated for 2025 and 2026.</span><span class="viz" aria-hidden="true"></span><span class="ix-go" aria-hidden="true">&rarr;</span></a></li>
    <li><a href="players.html"><span class="ix-n">03</span><span class="ix-t">Player profiles</span><span class="ix-lg">AFLW + VFLW</span><span class="ix-d">Radar, WAR and every stat for every player, against her position.</span><span class="viz" aria-hidden="true"></span><span class="ix-go" aria-hidden="true">&rarr;</span></a></li>
    <li><a href="vflw-recruitment-tool.html"><span class="ix-n">04</span><span class="ix-t">VFLW Recruitment Tool</span><span class="ix-lg">VFLW</span><span class="ix-d">Every 2026 VFLW player projected to AFLW level: who is ready, who could be picked up, and where she would fit.</span><span class="viz" aria-hidden="true"></span><span class="ix-go" aria-hidden="true">&rarr;</span></a></li>
    <li><a aria-disabled="true" style="cursor:default"><span class="ix-n">05</span><span class="ix-t">VFLW to AFLW</span><span class="ix-lg">Coming</span><span class="ix-d">How a VFLW season translates to the AFLW, from players who played both.</span><span aria-hidden="true"></span><span class="ix-go" aria-hidden="true"></span></a></li>
  </ol>
</div></section>

<section class="sec" id="deep-dives" aria-labelledby="d-h"><div class="wrap">
  <div class="sh"><span class="sn">04</span><div><span class="kg">Method</span><h2 id="d-h">How the numbers <span class="acc">are made.</span></h2></div><p>The model, the checks and where the data comes from.</p></div>
  <div class="dd"><a class="box feat" href="how-war-works.html"><span class="new">Method</span><span class="k">AFLW and VFLW</span><h3>Same formula. <span class="acc">Their own league.</span></h3><p>How the VFL WAR formula rates every AFLW and VFLW player, step by step, with a worked example.</p></a>
  <ul class="box dvs"><li><a class="dv" href="how-war-works.html#sources"><span class="k">Sources</span><h3>Data and sources</h3><p>Champion Data / AFL season files and the AFL match centre feed via fitzRoy.</p></a></li><li><a class="dv" href="../how-vfl-war-works.html"><span class="k">Men's method</span><h3>How VFL WAR works</h3><p>The original formula the women's WAR uses.</p></a></li></ul></div>
</div></section>
</main>'''
    s = re.sub(r'<main id="main">.*?</main>', lambda m: '@@MAIN@@', s, count=1, flags=re.S)
    s = rep(s, '<script src="lab/data/war-2026.js"', '<script src="lab/data/war-2026.js"></script>\n<script>window.LAB_WAR.AFL=window.LAB_WAR.AFLW;window.LAB_WAR.VFL=window.LAB_WAR.VFLW;</script>\n<script data-x="1"')
    s = re.sub(r'<title>[^<]*</title>', "<title>Footy Lab · Free AFLW and VFLW analytics</title>", s, count=1)
    desc = 'Free AFLW and VFLW analytics. WAR rankings, player profiles and the Club Lab and Training Lab, 2025 and 2026.'
    s = re.sub(r'(<meta[^>]+(?:name="description"|property="og:description"|name="twitter:description")[^>]+content=")[^"]*', lambda m: m.group(1) + desc, s)
    s = re.sub(r'(<meta[^>]+(?:property="og:title"|name="twitter:title")[^>]+content=")[^"]*', lambda m: m.group(1) + "Footy Lab · Free AFLW and VFLW analytics", s)
    s = re.sub(r'<meta[^>]+(?:og:image|twitter:image)[^>]*>\n?', '', s)
    s = s.replace('content="https://hugsmoyes.github.io/footy-lab/"', 'content="https://hugsmoyes.github.io/footy-lab/women/"').replace('href="https://hugsmoyes.github.io/footy-lab/"', 'href="https://hugsmoyes.github.io/footy-lab/women/"')
    s = paths(s, {'lab/data/war-2026.js': 'lab/data/war-2026.js'})
    s = s.replace('@@MAIN@@', paths(main, {'../how-vfl-war-works.html': '../how-vfl-war-works.html'}))
    wr('index.html', s)


if __name__ == '__main__':
    method_page()
    home_page()
