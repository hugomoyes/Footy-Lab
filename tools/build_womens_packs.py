"""Build the women's Club Lab packs, the women's Lab WAR file and the women's site WAR data.

Reads:
  RAW    fitzRoy pulls (aflw_2026_player_stats.csv, aflw_2026_results.csv, same for vflw)
  SEAS   provider season files (aflw-player-stats-2026.csv, vflw-player-stats-2026.csv)
  WAR    womens_war.py output folder (aflw_war.csv, vflw_war.csv, war_diagnostics.json)
Writes into REPO:
  women/lab/data/aflw-2026-pack.js, vflw-2026-pack.js   same schema as lab/data/vfl-2026-pack.js
  women/lab/data/war-2026.js                            window.LAB_WAR for the women's Lab
  data/aflw/war.json, data/vflw/war.json                WAR by season (used by the Training Lab builder)

Usage: python3 tools/build_womens_packs.py RAW SEAS WAR REPO
Notes:
  - fitzRoy results carry final scores only, so quarter scores are left empty (the Lab handles that).
  - The VFLW feed zero-fills time on ground, metres gained, turnovers, clangers, 1%s, marks inside 50,
    goal assists and shots; those columns are left out of the VFLW pack rather than shown as zeros.
  - Team names follow the provider season files, so packs, WAR and profiles all join.
"""
import sys, os, json, re, unicodedata, datetime, hashlib
import numpy as np, pandas as pd

RAW, SEAS, WAROUT, REPO = [a.rstrip('/') + '/' for a in sys.argv[1:5]]
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import womens_war as W
W.RAW = RAW
YEAR = 2026
TODAY = datetime.date.today().isoformat()

DISPLAY = {
    'aflw': {'Adelaide Crows': 'Adelaide', 'Brisbane Lions': 'Brisbane', 'Geelong Cats': 'Geelong', 'Gold Coast Suns': 'Gold Coast',
             'GWS Giants': 'Greater Western Sydney', 'Sydney Swans': 'Sydney', 'West Coast Eagles': 'West Coast'},
    'vflw': {'Box Hill Hawks': 'Box Hill', 'Casey Demons': 'Casey', 'Geelong Cats': 'Geelong', 'North Melbourne Werribee': 'North Melbourne',
},
}
ABBR = {'Adelaide': 'Adel', 'Brisbane': 'Bris', 'Carlton': 'Carl', 'Collingwood': 'Coll', 'Essendon': 'Ess', 'Fremantle': 'Frem',
        'Geelong': 'Geel', 'Gold Coast': 'GC', 'Greater Western Sydney': 'GWS', 'Hawthorn': 'Haw', 'Melbourne': 'Melb',
        'North Melbourne': 'NM', 'Port Adelaide': 'PA', 'Richmond': 'Rich', 'St Kilda': 'StK', 'Sydney': 'Syd', 'West Coast': 'WCE',
        'Western Bulldogs': 'WB', 'Box Hill': 'BH', 'Casey': 'Cas', 'Darebin': 'Dar', 'Port Melbourne': 'PM', 'Sandringham': 'Sand',
        'Tasmania': 'Tas', 'Williamstown': 'Will'}
# game column -> source column in the WAR loader frame (or raw fitzRoy column, prefixed raw:)
GAME = [('TimeOnGround', 'TOG'), ('Disposals', 'Disposals'), ('Kicks', 'Kicks'), ('Handballs', 'Handballs'),
        ('DisposalEfficiency', 'DisposalEfficiency'), ('ContestedPossessions', 'ContestedPossessions'),
        ('UncontestedPossessions', 'UncontestedPossessions'), ('TotalClearances', 'Clearances'), ('Inside50s', 'Inside50s'),
        ('Rebound50s', 'Rebound50s'), ('MetresGained', 'MetresGained'), ('Marks', 'Marks'), ('ContestedMarks', 'ContestedMarks'),
        ('MarksInside50', 'MarksInside50'), ('Intercepts', 'Intercepts'), ('Tackles', 'Tackles'), ('TacklesInside50', 'TacklesInside50'),
        ('Turnovers', 'Turnovers'), ('Clangers', 'Clangers'), ('OnePercenters', 'OnePercenters'), ('FreesFor', 'FreesFor'),
        ('FreesAgainst', 'FreesAgainst'), ('Hitouts', 'Hitouts'), ('ShotsAtGoal', 'raw:shotsAtGoal'), ('Goals', 'Goals'),
        ('Behinds', 'Behinds'), ('GoalAssists', 'GoalAssists'), ('ScoreInvolvements', 'ScoreInvolvements'), ('DreamTeamPoints', 'Fantasy')]
VFLW_MISSING = {'TimeOnGround', 'MetresGained', 'MarksInside50', 'Turnovers', 'Clangers', 'OnePercenters', 'ShotsAtGoal', 'GoalAssists'}
FINAL_RD = {'Qualifying & Elimination Finals': 'QF/EF', 'Elimination Finals': 'EF', 'Qualifying Finals': 'QF', 'Semi Finals': 'SF',
            'Preliminary Finals': 'PF', 'Grand Final': 'GF'}
SOURCE = {
    'aflw': 'AFLW 2026 season. Match results and per-game player stats: AFL match centre feed via the fitzRoy R package. '
            'Player season averages, ages and positions: Champion Data / AFL season files. Heights and some quarter scores: footyinfo.com. WAR: Footy Lab women\'s WAR.',
    'vflw': 'VFLW 2026 season. Match results and per-game player stats: AFL match centre feed via the fitzRoy R package. '
            'Player season averages and ages: Champion Data / AFL season files. Heights: footyinfo.com. WAR: Footy Lab women\'s WAR.',
}


def norm(s):
    s = unicodedata.normalize('NFKD', str(s)).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z]', '', s)


def r3(v):
    if v is None or (isinstance(v, float) and np.isnan(v)):
        return None
    v = float(v)
    return int(v) if v == int(v) else round(v, 3)


def csv_text(rows):
    def cell(v):
        if v is None or (isinstance(v, float) and np.isnan(v)):
            return ''
        s = str(r3(v)) if isinstance(v, (int, float, np.integer, np.floating)) else str(v)
        return '"' + s.replace('"', '""') + '"' if (',' in s or '"' in s) else s
    return '\r\n'.join(','.join(cell(v) for v in r) for r in rows)


def build(comp):
    C = comp.upper()
    disp = lambda t: DISPLAY[comp].get(t, t)
    d, res = W.load_matches(comp, YEAR)
    raw = pd.read_csv(f'{RAW}{comp}_{YEAR}_player_stats.csv', low_memory=False)
    d['raw:shotsAtGoal'] = pd.to_numeric(raw['shotsAtGoal'], errors='coerce').values
    d['jumper'] = pd.to_numeric(raw['player.jumperNumber'], errors='coerce').values
    if comp == 'vflw':
        d['raw:shotsAtGoal'] = np.nan
    d['team'] = d.team.map(disp)
    res['home'] = res.home.map(disp); res['away'] = res.away.map(disp)
    cols = [(k, s) for k, s in GAME if not (comp == 'vflw' and k in VFLW_MISSING)]
    GC = [k for k, _ in cols]

    # ---- matches, in date order ----
    res = res.rename(columns={'as': 'aw'}).assign(dt=pd.to_datetime(res.date)).sort_values(['dt', 'match']).reset_index(drop=True)
    res['final'] = res['round'].isin(FINAL_RD)
    res['rd'] = [FINAL_RD.get(r, re.sub(r'^Round\s+', 'R', r)) for r in res['round']]
    # ladder, home and away only
    L = {}
    for m in res[~res.final].itertuples():
        for t, f, a in ((m.home, m.hs, m.aw), (m.away, m.aw, m.hs)):
            o = L.setdefault(t, [t, 0, 0, 0, 0, 0, 0, 0]); o[1] += 1; o[5] += f; o[6] += a
            if f > a: o[2] += 1; o[7] += 4
            elif f < a: o[3] += 1
            else: o[4] += 1; o[7] += 2
    ladder = sorted(L.values(), key=lambda o: (-o[7], -(o[5] / o[6] if o[6] else 0)))
    pos = {o[0]: i + 1 for i, o in enumerate(ladder)}
    # AFLW week one of the finals mixes qualifying and elimination finals: top four = QF
    res['rd'] = [('QF' if max(pos[h], pos[a]) <= 4 else 'EF') if rd == 'QF/EF' else rd for rd, h, a in zip(res.rd, res.home, res.away)]
    mi = {m: i for i, m in enumerate(res.match)}
    # quarter scores typed in from match reports (tools/data/womens_quarters.csv); the feed only has final scores
    QF = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data', 'womens_quarters.csv')
    qs = {}
    if os.path.exists(QF):
        for q in pd.read_csv(QF, dtype=str).itertuples():
            if q.comp == comp and q.season == str(YEAR): qs[(q.date, q.home, q.away)] = (q.home_q.split(), q.away_q.split())
    def quarters(m):
        h, a = [None, None, None, f'{m.hg}.{m.hb}'], [None, None, None, f'{m.ag}.{m.ab}']
        x = qs.get((str(m.date)[:10], m.home, m.away))
        if not x: return h, a
        pts = lambda s: 6 * int(s.split('.')[0]) + int(s.split('.')[1])
        hq, aq = x[0] + [h[3]], x[1] + [a[3]]
        if all(pts(v[i]) <= pts(v[i + 1]) for v in (hq, aq) for i in range(3)): return hq, aq
        print('  quarter scores ignored (not cumulative):', m.home, m.away); return h, a
    matches = []
    for m in res.itertuples():
        hq, aq = quarters(m)
        matches.append([m.match, m.rd, bool(m.final), m.date, m.venue, m.home, m.away, hq, aq, int(m.hs), int(m.aw)])
    print(f'  {C}: quarter scores for {sum(1 for x in matches if x[7][0])} matches')
    d = d[d.match.isin(mi)].copy()
    d['mi'] = d.match.map(mi)

    # ---- player keys: name|team, a second player with the same name at a club gets " (2)" ----
    keys = {}
    for (team, name), grp in d.groupby(['team', 'name']):
        for j, pid in enumerate(sorted(grp.pid.unique())):
            keys[(pid, team)] = f'{name}{" (" + str(j + 1) + ")" if j else ""}|{team}'
    d['key'] = [keys[(p, t)] for p, t in zip(d.pid, d.team)]

    # ---- provider season file: averages, age, position ----
    pv = pd.read_csv(f'{SEAS}{comp}-player-stats-{YEAR}.csv')
    pv['Team'] = pv.Team.replace({'Southern Saints': 'Sandringham'})   # rebranded as the Sandringham Zebras in 2025
    SC = [c for c in pv.columns if c not in ('Player', 'Team', 'Age', 'Age_Decimal', 'Position')]
    pv['nk'] = pv.Player.map(norm)
    by_team = {}
    for r in pv.itertuples(index=False):
        by_team.setdefault((r.nk, r.Team), []).append(r._asdict())
    multi = {}
    for r in pv[pv.Team == 'Multiple'].itertuples(index=False):
        multi.setdefault(r.nk, []).append(r._asdict())

    def provider(name, team, games):
        nk = norm(re.sub(r' \(\d\)$', '', name))
        cands = by_team.get((nk, team)) or multi.get(nk) or []
        if len(cands) > 1:   # same name twice at one club: pick by games played
            cands = sorted(cands, key=lambda c: abs((c.get('Matches') or 0) - games))[:1]
        return cands[0] if cands else None

    # ---- WAR (2026) ----
    war = pd.read_csv(f'{WAROUT}{comp}_war.csv'); war = war[war.season == YEAR].copy()
    war['rank'] = war.WAR.rank(ascending=False, method='first').astype(int)

    HF = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data', 'womens_heights.csv')
    HT = {(r.comp, r.team, norm(r.player)): int(r.height_cm) for r in pd.read_csv(HF).itertuples()} if os.path.exists(HF) else {}
    players, lists, unmatched = {}, [], []
    for key, g in d.sort_values('mi').groupby('key', sort=True):
        name, team = key.split('|')
        rows = []
        for _, r in g.iterrows():
            rows.append([int(r.mi)] + [r3(r[s]) for _, s in cols] + [0])
        pr = provider(name, team, g.match.nunique())
        if pr is None:
            unmatched.append(key)
        s = [r3(pr[c]) for c in SC] if pr else None
        pos_ = (pr.get('Position') if pr and comp == 'aflw' else '') or ''
        players[key] = {'g': rows, 's': s, 'pos': pos_ if isinstance(pos_, str) else '', 'role': None}
        jum = g.jumper.dropna()
        age = pr.get('Age') if pr else None
        lists.append([name, team, int(jum.iloc[-1]) if len(jum) else None, players[key]['pos'], r3(age), HT.get((comp, team, norm(name)))])

    # ---- team totals per game (from player lines) and the season CSV ----
    sumc = [k for k in GC if k not in ('TimeOnGround', 'DisposalEfficiency')]
    src = dict(cols)
    tg = d.groupby(['mi', 'team']).agg(**{k: (src[k], 'sum') for k in sumc}, eff=('EffDisposals', 'sum')).reset_index()
    tg['DisposalEfficiency'] = tg.eff / tg.Disposals * 100
    # scores come from the results (they include rushed behinds)
    sc = {}
    for i, m in enumerate(matches):
        hg, hb = map(int, m[7][3].split('.')); ag, ab = map(int, m[8][3].split('.'))
        sc[(i, m[5])] = (hg, hb, m[9]); sc[(i, m[6])] = (ag, ab, m[10])
    tg['Goals'] = [sc[(i, t)][0] for i, t in zip(tg.mi, tg.team)]
    tg['Behinds'] = [sc[(i, t)][1] for i, t in zip(tg.mi, tg.team)]
    tg['TotalPoints'] = [sc[(i, t)][2] for i, t in zip(tg.mi, tg.team)]
    opp = {(i, m[5]): m[6] for i, m in enumerate(matches)}; opp.update({(i, m[6]): m[5] for i, m in enumerate(matches)})
    tg['opp'] = [opp[(i, t)] for i, t in zip(tg.mi, tg.team)]
    stat = [k for k in ['Disposals', 'Kicks', 'Handballs', 'DisposalEfficiency', 'ContestedPossessions', 'UncontestedPossessions',
                        'TotalClearances', 'Inside50s', 'Rebound50s', 'MetresGained', 'Marks', 'ContestedMarks', 'MarksInside50',
                        'Intercepts', 'Tackles', 'TacklesInside50', 'Turnovers', 'Clangers', 'OnePercenters', 'FreesFor', 'FreesAgainst',
                        'Hitouts', 'ShotsAtGoal', 'GoalAssists', 'ScoreInvolvements', 'Goals', 'Behinds', 'TotalPoints'] if k in tg]
    oppv = tg.set_index(['mi', 'team'])[stat]
    O = oppv.loc[list(zip(tg.mi, tg.opp))].reset_index(drop=True).add_suffix('_Opposition')
    T = pd.concat([tg.reset_index(drop=True), O], axis=1)
    agev = {(r[1]): [] for r in lists}
    for r in lists:
        if r[4] is not None:
            agev[r[1]].append(r[4])
    header = ['Team', 'Abbreviation', 'Matches', 'Players', 'Age'] + stat + [k + '_Opposition' for k in stat] + [k + '_Diff' for k in stat if k not in ('DisposalEfficiency',)]
    def row(team, frame, n_players, age, abbr):
        out = [team, abbr, int(frame.mi.nunique()), n_players, age]
        f = {k: frame[k].mean() for k in stat}; a = {k: frame[k + '_Opposition'].mean() for k in stat}
        return out + [f[k] for k in stat] + [a[k] for k in stat] + [f[k] - a[k] for k in stat if k != 'DisposalEfficiency']
    rows = []
    for team, fr in T.groupby('team'):
        rows.append(row(team, fr, int(d[d.team == team].pid.nunique()), float(np.mean(agev[team])) if agev.get(team) else None, ABBR.get(team, team[:4])))
    lg = row('Average', T, round(d.groupby('team').pid.nunique().mean(), 3), float(np.mean([a for v in agev.values() for a in v])), C)
    lg[2] = len(matches)
    team_csv = csv_text([header, lg] + rows)

    pack = {
        'competition': C, 'season': str(YEAR), 'built': TODAY, 'source': SOURCE[comp],
        'teamStatsCsv': team_csv, 'ratingsCsv': None,
        'listsCsv': csv_text([['Player', 'Team', 'JumperNumber', 'Position', 'Age', 'Height']] + sorted(lists)),
        'matches': matches, 'gameCols': GC, 'seasonCols': SC, 'players': players,
        'seasonRoles': [], 'matchRoles': [], 'matchRolesOmitted': [], 'minTog': 50, 'minGames': 5, 'poolGames': 0,
        'ladder': [[o[0], o[1], o[2], o[3], o[4], int(o[5]), int(o[6]), o[7]] for o in ladder], 'ladderNotes': [],
        'checks': {'matches': len(matches), 'playerGames': int(len(d)), 'players': len(players)},
        'matchRolesNote': ('Per-game roles are not built for the women\'s competitions yet: the role rules were tuned on AFL data.'),
    }
    js = (f'/* Club Lab: {C} {YEAR} data pack. Built by tools/build_womens_packs.py. */\n'
          f'(window.LAB_PACKS = window.LAB_PACKS || []).push(\n{json.dumps(pack, separators=(",", ":"))}\n);\n')
    os.makedirs(f'{REPO}women/lab/data', exist_ok=True)
    open(f'{REPO}women/lab/data/{comp}-{YEAR}-pack.js', 'w').write(js)

    # WAR for the Lab, keyed like the pack (WAR comes from the season files, so join on name and club)
    by = {}
    for k in players:
        n, t = k.split('|'); by.setdefault((norm(re.sub(r' \(\d\)$', '', n)), t), []).append(k)
    lab_war = {}
    for r in war.itertuples():
        ks = by.get((norm(r.name), r.team), [])
        if len(ks) == 1:
            lab_war[ks[0]] = [round(r.WAR, 2), int(r.games), int(r.rank)]
    print(f'{C}: {len(matches)} matches, {len(d)} player games, {len(players)} players; '
          f'season file unmatched {len(unmatched)}: {unmatched[:8]}; WAR joined {len(lab_war)}/{len(war)}; pack {len(js) // 1024} KB')
    return {'of': int(len(war)), 'p': lab_war}


def site_war(comp):
    """data/{comp}/war.json: both seasons for the WAR page and player profiles."""
    disp = lambda t: '/'.join(DISPLAY[comp].get(x, x) for x in str(t).split('/'))
    war = pd.read_csv(f'{WAROUT}{comp}_war.csv')
    diag = json.load(open(f'{WAROUT}war_diagnostics.json'))[comp]
    out = {'competition': comp.upper(), 'built': TODAY, 'diagnostics': diag, 'cols': ['pid', 'name', 'team', 'teams', 'pos', 'games', 'tog', 'V', 'T', 'Rpos', 'WAR', 'WARpg'], 'seasons': {}}
    for y, g in war.groupby('season'):
        g = g.sort_values('WAR', ascending=False)
        out['seasons'][str(y)] = [[r.pid if isinstance(r.pid, str) else '', r.name, disp(r.team), disp(r.teams), r.pos, int(r.games), None if pd.isna(r.tog) else round(r.tog, 1),
                                  round(r.V, 3), round(r.Tadj, 3), round(r.Rpos, 3), round(r.WAR, 3), round(r.WARpg, 4)] for r in g.itertuples()]
    out['records'] = {}
    for y in sorted(out['seasons']):
        _, res = W.load_matches(comp, int(y))
        rec = {}
        for m in res.itertuples(index=False):
            hs, aw = m.hs, getattr(m, 'as') if hasattr(m, 'as') else m[4]
            for t, f, a in ((m.home, hs, aw), (m.away, aw, hs)):
                o = rec.setdefault(DISPLAY[comp].get(t, t), [0, 0, 0, 0])
                o[0 if f > a else 1 if f < a else 2] += 1; o[3] += int(f - a)
        out['records'][y] = rec
    os.makedirs(f'{REPO}data/{comp}', exist_ok=True)
    body = json.dumps(out, separators=(',', ':'))
    open(f'{REPO}data/{comp}/war.json', 'w').write(body)


if __name__ == '__main__':
    LW = {}
    for comp in ('aflw', 'vflw'):
        LW[comp.upper()] = build(comp)
        site_war(comp)
    open(f'{REPO}women/lab/data/war-{YEAR}.js', 'w').write(
        f'/* Footy Lab women\'s WAR, {YEAR} (AFLW and VFLW, finals included). Built by tools/build_womens_packs.py. */\n'
        f'window.LAB_WAR={json.dumps(LW, separators=(",", ":"))};\n')
