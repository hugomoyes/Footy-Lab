"""Women's WAR, using Footy Lab's VFL WAR formula unchanged (see how-vfl-war-works.html).

  Value per game = estimated equity + 0.25 x tackles
  Estimated equity = 2.12 goals + 0.97 intercepts + 0.70 x disposals x (DE - 72%) + 0.68 contested marks
                     + 0.61 inside 50s + 0.59 clearances + 0.54 score involvements + 0.44 tackles inside 50
                     + 0.31 contested possessions - 0.67 frees against - 1.13 behinds
  WAR = (V + T - Rpos) x games / K

The stat weights are the men's, untouched. The parts the men's method defines from the league itself are worked
out the same way from each women's competition, as the VFL model does from the VFL:
  V     value minus the competition's average for that season (weighted by games)
  T     team adjustment so each club's players add up to its actual season margin
  Rpos  replacement level: average V + T of players outside their club's top 20 for games played, pooled over
        2025-26, by position (VFLW: players who also played AFLW that season are left out, as AFL-listed players
        are for the VFL)
  K     points of season margin per win, fitted on club margins against wins, 2025-26

Home and away only, like the men's models: finals games (from the fitzRoy match feed) are taken back out of the
season-file averages, and club margins use home and away results.
Inputs: provider season files and fitzRoy match data.
VFLW positions aren't published: they come from the women's position model (inferred) via POSFILE.
Usage: python3 tools/womens_vflwar.py RAW_FITZROY SEASON_FILES POSFILE_FOLDER OUT
  POSFILE_FOLDER holds vflw_positions.csv (name, team, season, pos)
"""
import sys, os, json, re, unicodedata
import numpy as np, pandas as pd

RAW, SEAS, POSD, OUT = [a.rstrip('/') + '/' for a in sys.argv[1:5]]
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import womens_war as W
import womens_common as C
W.RAW = RAW
YEARS = [2025, 2026]          # seasons the replacement levels and K are fitted on (the published model)
HIST = [2023, 2024]           # earlier seasons scored with those same constants, for the recruitment tool
CORE = ['Goals_Avg', 'Behinds', 'Kicks', 'Handballs', 'Marks', 'Inside50s', 'Rebound50s', 'TotalClearances', 'FreesFor', 'FreesAgainst', 'Hitouts', 'Tackles']
RENAME = {'Southern Saints': 'Sandringham'}
DISPLAY = {'Adelaide Crows': 'Adelaide', 'Brisbane Lions': 'Brisbane', 'Geelong Cats': 'Geelong', 'Gold Coast Suns': 'Gold Coast',
           'GWS Giants': 'Greater Western Sydney', 'Sydney Swans': 'Sydney', 'West Coast Eagles': 'West Coast', 'Box Hill Hawks': 'Box Hill',
           'Casey Demons': 'Casey', 'North Melbourne Werribee': 'North Melbourne', 'Southern Saints': 'Sandringham'}
MEN = {'K': 100.5, 'RPOS': {'Ruck': -.47, 'Midfielder': -1.15, 'Key Defender': -1.39, 'Mid-Forward': -1.72, 'Gen. Defender': -1.84,
                            'Key Forward': -2.13, 'Gen. Forward': -2.72}}


def disp(t, y):
    t = DISPLAY.get(t, t)
    return 'Southern Saints' if t == 'Sandringham' and int(y) < C.RENAME_FROM else t


def nk(s): return re.sub(r'[^a-z]', '', unicodedata.normalize('NFKD', str(s)).encode('ascii', 'ignore').decode().lower())


def equity(d):
    return (2.12 * d.Goals_Avg + 0.97 * d.Intercepts + 0.70 * d.Disposals * (d.DisposalEfficiency / 100 - 0.72) + 0.68 * d.ContestedMarks
            + 0.61 * d.Inside50s + 0.59 * d.TotalClearances + 0.54 * d.ScoreInvolvements + 0.44 * d.TacklesInside50
            + 0.31 * d.ContestedPossessions - 0.67 * d.FreesAgainst - 1.13 * d.Behinds)


def results(comp, y):
    _, r = W.load_matches(comp, y)
    r = r[~r['round'].str.contains('Final')]   # home and away only, like the men's models
    rows = []
    for m in r.itertuples(index=False):
        h, a, hs, as_ = disp(m.home, y), disp(m.away, y), m.hs, m[4]
        rows += [(h, hs - as_, int(hs > as_) + .5 * (hs == as_)), (a, as_ - hs, int(as_ > hs) + .5 * (hs == as_))]
    g = pd.DataFrame(rows, columns=['team', 'margin', 'win']).groupby('team').agg(margin=('margin', 'sum'), wins=('win', 'sum'), games=('win', 'size'))
    return g


FEED = {'Goals_Avg': 'Goals', 'Behinds': 'Behinds', 'Disposals': 'Disposals', 'Intercepts': 'Intercepts', 'ContestedMarks': 'ContestedMarks',
        'Inside50s': 'Inside50s', 'TotalClearances': 'Clearances', 'ScoreInvolvements': 'ScoreInvolvements', 'TacklesInside50': 'TacklesInside50',
        'ContestedPossessions': 'ContestedPossessions', 'FreesAgainst': 'FreesAgainst', 'Tackles': 'Tackles'}


EXTRA = {'Kicks': 'Kicks', 'Handballs': 'Handballs', 'Marks': 'Marks', 'Hitouts': 'Hitouts', 'Rebound50s': 'Rebound50s', 'FreesFor': 'FreesFor'}


def feed_cols(y): return {**FEED, **EXTRA} if y in HIST else FEED


def home_and_away(d, comp, y):
    """The season files include finals. Take each player's finals games (from the AFL match feed) back out of her
    season averages, so WAR counts home and away games only, as the men's models do."""
    g, r = W.load_matches(comp, y)
    fin = g[g.match.isin(set(r[r['round'].str.contains('Final')].match))].copy()
    fin['team'] = fin.team.map(lambda t: disp(t, y))
    f = fin.groupby([fin.name.map(nk), 'team']).agg(n=('match', 'nunique'), eff=('EffDisposals', 'sum'),
                                                   **{k: (v, 'sum') for k, v in feed_cols(y).items()}).reset_index()
    fk = {(a, t): row for a, t, row in zip(f.name, f.team, f.itertuples())}
    fn = {}
    for row in f.itertuples(): fn.setdefault(row.name, []).append(row)
    d = d.copy(); d['finals'] = 0
    for i, p in d.iterrows():
        k = nk(p.Player)
        x = fk.get((k, p.Team)) or (fn[k][0] if p.Team == 'Multiple clubs' and len(fn.get(k, [])) == 1 else None)
        if x is None: continue
        if (d.Player.map(nk) == k).sum() > 1 and (d[(d.Player.map(nk) == k)].Team == p.Team).sum() > 1:
            continue   # two players with one name at one club (the feed merges them): can't split their finals, leave as supplied
        n0 = p.Matches; n1 = n0 - x.n
        if n1 <= 0: d.loc[i, 'Matches'] = 0; continue
        disp_all = p.Disposals * n0; disp_f = x.Disposals
        eff_all = (p.DisposalEfficiency / 100 * disp_all) if pd.notna(p.DisposalEfficiency) else np.nan
        for col in feed_cols(y):
            if col in d and pd.notna(p[col]): d.loc[i, col] = (p[col] * n0 - getattr(x, col)) / n1
        if pd.notna(eff_all) and disp_all - disp_f > 0:
            d.loc[i, 'DisposalEfficiency'] = (eff_all - x.eff) / (disp_all - disp_f) * 100
        d.loc[i, 'Matches'] = n1; d.loc[i, 'finals'] = x.n
    print(f'  {comp} {y}: finals removed for {int((d.finals > 0).sum())} players ({int(d.finals.sum())} games), '
          f'{int((d.Matches == 0).sum())} players had only finals')
    return d[d.Matches > 0]


def split_clubs(d, comp, y):
    """A player who played for two clubs comes as one 'Multiple' row in the season files. Split her into one row per
    club from her home and away games in the match feed, so each club's adjustment and team WAR get her games there."""
    multi = d[d.Team == 'Multiple clubs']
    if multi.empty: return d
    g, r = W.load_matches(comp, y)
    g = g[g.match.isin(set(r[~r['round'].str.contains('Final')].match))].copy()
    g['team'] = g.team.map(lambda t: disp(t, y))
    add = []
    for i, p in multi.iterrows():
        mine = g[g.name.map(nk) == nk(p.Player)]
        if mine.team.nunique() < 2: continue
        for t, x in mine.groupby('team'):
            row = p.copy(); n = x.match.nunique()
            row['Team'] = t; row['Matches'] = n
            for col, src in feed_cols(y).items():
                if col in d: row[col] = x[src].sum() / n
            row['DisposalEfficiency'] = x.EffDisposals.sum() / x.Disposals.sum() * 100 if x.Disposals.sum() else np.nan
            add.append(row)
        d = d.drop(index=i)
        print(f'  {comp} {y}: {p.Player} split across ' + ', '.join(f'{t} ({x.match.nunique()})' for t, x in mine.groupby('team')))
    return pd.concat([d, pd.DataFrame(add)], ignore_index=True) if add else d


def run(comp):
    seasons, recs = [], {}
    other = 'aflw' if comp == 'vflw' else 'vflw'
    vpos = pd.read_csv(f'{POSD}vflw_positions.csv') if comp == 'vflw' else None
    for y in HIST + YEARS:
        d = C.load_season(SEAS, comp, y, multiple='Multiple clubs')
        core_only = 'Intercepts' not in d
        for c in FEED:
            if c not in d: d[c] = np.nan
        if 'DisposalEfficiency' not in d: d['DisposalEfficiency'] = np.nan
        d = home_and_away(d, comp, y)
        d = split_clubs(d, comp, y)
        num = ['Goals_Avg', 'Intercepts', 'Disposals', 'DisposalEfficiency', 'ContestedMarks', 'Inside50s', 'TotalClearances',
               'ScoreInvolvements', 'TacklesInside50', 'ContestedPossessions', 'FreesAgainst', 'Behinds', 'Tackles']
        x = d[num].copy(); x['DisposalEfficiency'] = x.DisposalEfficiency.fillna(72); x = x.fillna(0)   # blank DE: no credit either way
        d['eqest'] = equity(x)
        d['eq_src'] = 'full'
        if core_only:
            d['eq_src'] = 'core'   # 2023 VFLW: core stats only, equity estimated from them (fitted below)
        d['val'] = d['eqest'] + 0.25 * x.Tackles
        d['avg'] = np.average(d.val, weights=d.Matches)
        d['V'] = d.val - d.avg
        if comp == 'aflw':
            d['pos'] = d.Position
        else:
            v = vpos[vpos.season == y]
            byt = {(nk(n), t): p for n, t, p in zip(v.name, v.team, v.pos)}
            byn = {}
            for n, p in zip(v.name, v.pos): byn.setdefault(nk(n), set()).add(p)
            d['pos'] = [byt.get((nk(n), t)) or (next(iter(byn[nk(n)])) if len(byn.get(nk(n), ())) == 1 else None) for n, t in zip(d.Player, d.Team)]
        o = C.load_season(SEAS, other, y)
        d['dual'] = d.Player.map(nk).isin(set(o.Player.map(nk)))
        R = results(comp, y); recs[y] = R
        d['Tadj'] = 0.0
        for t, g in d.groupby('Team'):
            if t in R.index: d.loc[g.index, 'Tadj'] = (R.margin[t] - (g.V * g.Matches).sum()) / g.Matches.sum()
        # replacement pool: outside the club's top 20 for games played (club-level rows only)
        d['clubrank'] = d.groupby('Team').Matches.rank(ascending=False, method='first')
        d['season'] = y
        seasons.append(d)
    D = pd.concat(seasons, ignore_index=True)
    core = D.eq_src == 'core'
    if core.any():   # equity from core stats, fitted on the full-stat seasons of the same competition
        from sklearn.linear_model import LinearRegression
        tr = D[~core & (D.Matches >= 3)]
        lm = LinearRegression().fit(tr[CORE].fillna(0), tr.eqest, sample_weight=tr.Matches)
        r2 = lm.score(tr[CORE].fillna(0), tr.eqest, sample_weight=tr.Matches)
        D.loc[core, 'eqest'] = lm.predict(D.loc[core, CORE].fillna(0))
        D.loc[core, 'val'] = D.loc[core, 'eqest'] + 0.25 * D.loc[core, 'Tackles'].fillna(0)
        for y in D[core].season.unique():
            m = D.season == y
            D.loc[m, 'avg'] = np.average(D.loc[m, 'val'], weights=D.loc[m, 'Matches'])
            D.loc[m, 'V'] = D.loc[m, 'val'] - D.loc[m, 'avg']
            for t, g in D[m].groupby('Team'):
                if t in recs[y].index: D.loc[g.index, 'Tadj'] = (recs[y].margin[t] - (g.V * g.Matches).sum()) / g.Matches.sum()
        print(f'  {comp}: core-stat equity fit R2 {r2:.3f} on {len(tr)} player-seasons, used for {int(core.sum())} rows')
    miss = D.pos.isna()
    if miss.any():   # no position from the position model (usually a name spelt differently): nearest fit on season stats
        from sklearn.linear_model import LogisticRegression
        from sklearn.pipeline import make_pipeline
        from sklearn.preprocessing import StandardScaler
        f = ['Disposals', 'Inside50s', 'Rebound50s', 'TotalClearances', 'Marks', 'ContestedMarks', 'Hitouts', 'Tackles', 'Goals_Avg',
             'Intercepts', 'ContestedPossessions', 'ScoreInvolvements']
        for y in D[miss].season.unique():
            mm = miss & (D.season == y)
            fy = [c for c in f if c in D and D.loc[D.season == y, c].notna().any()]
            m = make_pipeline(StandardScaler(), LogisticRegression(max_iter=3000)).fit(D.loc[~miss, fy].fillna(0), D.loc[~miss, 'pos'])
            D.loc[mm, 'pos'] = m.predict(D.loc[mm, fy].fillna(0))
    D['pos_src'] = np.where(miss, 'stats', 'listed' if comp == 'aflw' else 'model')
    pool = D[D.season.isin(YEARS) & (D.clubrank > 20) & (D.Team != 'Multiple clubs') & ~(D.dual & (comp == 'vflw')) & D.pos.notna()]
    pv = pool.assign(vt=pool.V + pool.Tadj)
    overall = np.average(pv.vt, weights=pv.Matches)
    # a position with few fringe players gets pulled toward the overall fringe level (20 player-seasons' worth)
    rpos = pv.groupby('pos').apply(lambda g: (np.average(g.vt, weights=g.Matches) * len(g) + overall * 20) / (len(g) + 20))
    pool_n = pv.groupby('pos').size()
    T = pd.concat([recs[y].assign(season=y) for y in YEARS])
    TA = pd.concat([recs[y].assign(season=y) for y in HIST + YEARS])
    slope = np.polyfit(T.margin, T.wins - T.games / 2, 1)[0]; K = 1 / slope
    D['Rpos'] = D.pos.map(rpos)
    D['WAR'] = (D.V + D.Tadj - D.Rpos) * D.Matches / K
    D['WARpg'] = D.WAR / D.Matches
    # checks
    tw = D[D.Team != 'Multiple clubs'].groupby(['season', 'Team']).WAR.sum().reset_index().merge(TA.reset_index().rename(columns={'team': 'Team'}), on=['season', 'Team'])
    team_r = {str(y): round(float(np.corrcoef(g.WAR, g.wins)[0, 1]), 3) for y, g in tw.groupby('season')}
    a = D[(D.season == 2025) & (D.Matches >= 5)][['Player', 'WARpg']]; b = D[(D.season == 2026) & (D.Matches >= 5)][['Player', 'WARpg']]
    ab = a.assign(k=a.Player.map(nk)).merge(b.assign(k=b.Player.map(nk)), on='k')
    diag = {'formula': 'Footy Lab VFL WAR', 'K': round(float(K), 1), 'avg': {str(y): round(float(D[D.season == y].avg.iloc[0]), 2) for y in YEARS},
            'replacement': {k: round(float(v), 2) for k, v in rpos.items()}, 'pool_n': {k: int(v) for k, v in pool_n.items()}, 'pool_overall': round(float(overall), 2),
            'team_war_vs_wins_r': team_r, 'war_pg_year_to_year_r': round(float(np.corrcoef(ab.WARpg_x, ab.WARpg_y)[0, 1]), 3),
            'war_pg_year_to_year_n': int(len(ab)), 'positions': 'inferred' if comp == 'vflw' else 'listed',
            'men': MEN, 'total': {str(y): round(float(D[D.season == y].WAR.sum()), 1) for y in HIST + YEARS},
            'missing_pos': int(D.pos.isna().sum())}
    out = D.rename(columns={'Player': 'name', 'Team': 'team', 'Matches': 'games'})
    out['teams'] = out.team; out['pid'] = ''; out['tog'] = out.get('TimeOnGround', np.nan)
    keep = ['pid', 'name', 'team', 'teams', 'games', 'val', 'tog', 'V', 'Tadj', 'pos', 'season', 'Rpos', 'WAR', 'WARpg', 'Age', 'dual',
            'Goals_Avg', 'Disposals', 'Intercepts', 'Tackles', 'ScoreInvolvements', 'ScoreInvolvementPercentage', 'TotalClearances', 'Inside50s', 'eqest', 'pos_src', 'eq_src']
    out = out[[c for c in keep if c in out]]
    out[out.season.isin(YEARS)].drop(columns='eq_src').to_csv(f'{OUT}{comp}_war.csv', index=False)
    out.to_csv(f'{OUT}{comp}_war_hist.csv', index=False)
    print(comp, json.dumps(diag))
    return diag


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    json.dump({c: run(c) for c in ('aflw', 'vflw')}, open(f'{OUT}war_diagnostics.json', 'w'), indent=1)
