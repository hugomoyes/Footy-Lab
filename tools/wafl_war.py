"""WAFL WAR on the VFL WAR method (Hugo, 17 Dec), as in the WAFL backtest (state-leagues/backtest):
WAR = (V + T - R) x games / points per win, where V is estimated equity (+0.25 x tackles) against the league average,
T the club adjustment from season margin, R the replacement level at his position (players outside a club's top 20 for games
and off AFL lists, pooled 2022 to 2025). Equity comes from ridge maps of box-score stats onto real AFL equity
(pre + post clearance, AFL 2024 to 2025): the full stat set, the core set, and for 2026 the nine basic stats FootyFacts has."""
import glob, numpy as np, pandas as pd
from sklearn.linear_model import RidgeCV
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.model_selection import cross_val_predict
import wafl_common as C

STAT = {'goals': 'G', 'behinds': 'B', 'kicks': 'K', 'handballs': 'HB', 'marks': 'M', 'tackles': 'T', 'contestedPossessions': 'CP',
        'uncontestedPossessions': 'UP', 'inside50s': 'I50', 'contestedMarks': 'CM', 'hitouts': 'HO', 'disposalEfficiency': 'DE',
        'freesFor': 'FF', 'freesAgainst': 'FA', 'rebound50s': 'R50', 'intercepts': 'INT', 'scoreInvolvements': 'SI',
        'tacklesInside50': 'TI50', 'clearances.totalClearances': 'CL'}
CORE = ['G', 'B', 'K', 'HB', 'M', 'T', 'I50', 'R50', 'HO', 'FF', 'FA']
FULL = CORE + ['CP', 'UP', 'CM', 'DE', 'INT', 'SI', 'TI50', 'CL']
BASIC = ['G', 'B', 'K', 'HB', 'M', 'T', 'I50', 'HO']   # what the 2026 FootyFacts season table carries

def matches(path, finals=False):
    d = pd.read_csv(path, low_memory=False)
    if not finals: d = d[~d['round.name'].astype(str).str.contains('Final', case=False)]
    o = pd.DataFrame({'mid': d.providerId, 'pid': d['player.player.player.playerId'], 'team': d['team.name'],
                      'name': d['player.player.player.givenName'].astype(str) + ' ' + d['player.player.player.surname'].astype(str)})
    for c, s in STAT.items(): o[s] = pd.to_numeric(d[c], errors='coerce') if c in d else np.nan
    o['full'] = o.groupby('mid').CP.transform(lambda x: x.fillna(0).sum() > 0)
    for s in FULL:
        if s not in CORE: o.loc[~o.full, s] = np.nan
    return o

def seasons(M):
    g = M.groupby(['pid', 'team']); S = g[FULL].mean()
    S['games'] = g.mid.nunique(); S['full_games'] = g.full.sum(); S['name'] = g.name.last()
    return S.reset_index()

def margins(M):
    sc = M.groupby(['mid', 'team']).apply(lambda g: 6 * g.G.fillna(0).sum() + g.B.fillna(0).sum(), include_groups=False).rename('pts').reset_index()
    o = sc.merge(sc, on='mid', suffixes=('', '_o')); o = o[o.team != o.team_o]
    o['marg'] = o.pts - o.pts_o; o['win'] = (o.marg > 0) + 0.5 * (o.marg == 0)
    return o.groupby('team').agg(marg=('marg', 'sum'), wins=('win', 'sum'), played=('mid', 'nunique'))

def equity_models(ROOT):
    rows = []
    for y in (2024, 2025):
        for f in glob.glob(ROOT + f'knowledge/Footy Lab Final/{y} Match Player Stats HA/afl-match-stats*.csv'):
            d = pd.read_csv(f, encoding='utf-8-sig', usecols=lambda c: c in ('MatchId', 'Player', 'Equity_PreClearance', 'Equity_PostClearance'))
            d['season'] = y; rows.append(d)
    E = pd.concat(rows).drop_duplicates(['MatchId', 'Player'])
    E['eq'] = E.Equity_PreClearance.fillna(0) + E.Equity_PostClearance.fillna(0)
    E = E.groupby(['season', 'Player']).eq.mean().reset_index(); E['k'] = E.Player.map(C.nk)
    A = []
    for y in (2024, 2025):
        s = seasons(matches(ROOT + f'raw/aflm_{y}_player_stats.csv', finals=True)); s['season'] = y; A.append(s)
    A = pd.concat(A); A['k'] = A.name.map(C.nk)
    A = A.merge(E, on=['season', 'k']); A = A[(A.games >= 3) & (A.full_games >= 0.8 * A.games)].dropna(subset=FULL)
    out = {}
    for nm, cols in (('full', FULL), ('core', CORE), ('basic', BASIC)):
        m = make_pipeline(StandardScaler(), RidgeCV(alphas=np.logspace(-3, 3, 13)))
        p = cross_val_predict(m, A[cols], A['eq'], cv=5, params={'ridgecv__sample_weight': A.games.values})
        out[nm] = (m.fit(A[cols], A['eq'], ridgecv__sample_weight=A.games.values), round(float(np.corrcoef(p, A['eq'])[0, 1]), 3), cols)
    return out, len(A)

def value(S, eqm, model=None):
    S = S.copy()
    if model:
        S['eqhat'] = eqm[model][0].predict(S[eqm[model][2]].fillna(0))
    else:
        ok = S[FULL].notna().all(axis=1) & (S.full_games >= 0.8 * S.games)
        S['eqhat'] = eqm['core'][0].predict(S[CORE].fillna(0))
        if ok.any(): S.loc[ok, 'eqhat'] = eqm['full'][0].predict(S.loc[ok, FULL])
    S['val'] = S.eqhat + 0.25 * S['T'].fillna(0)
    return S

def adjust(S, tm):
    """league average and club adjustment for one season; tm: club -> season margin"""
    S = S.copy(); avg = np.average(S.val, weights=S.games); S['V'] = S.val - avg
    tot = S.assign(vg=S.V * S.games).groupby('team').agg(vg=('vg', 'sum'), gg=('games', 'sum'))
    tadj = (pd.Series(tm).reindex(tot.index).fillna(0) - tot.vg) / tot.gg
    S['Tadj'] = S.team.map(tadj).fillna(0); return S
