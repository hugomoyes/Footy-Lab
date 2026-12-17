"""Per-game season lines in the VFL tool's stat names, from fitzRoy per-match files (VFL, AFLM, WAFL)."""
import re, unicodedata, numpy as np, pandas as pd
MAP = {'goals': 'Goals_Avg', 'behinds': 'Behinds', 'kicks': 'Kicks', 'handballs': 'Handballs', 'disposals': 'Disposals', 'marks': 'Marks',
       'tackles': 'Tackles', 'contestedPossessions': 'ContestedPossessions', 'uncontestedPossessions': 'UncontestedPossessions',
       'inside50s': 'Inside50s', 'contestedMarks': 'ContestedMarks', 'hitouts': 'Hitouts', 'freesFor': 'FreesFor', 'freesAgainst': 'FreesAgainst',
       'rebound50s': 'Rebound50s', 'intercepts': 'Intercepts', 'scoreInvolvements': 'SI', 'tacklesInside50': 'TacklesInside50',
       'clearances.totalClearances': 'TotalClearances', 'totalPossessions': 'TP', 'disposalEfficiency': 'DE'}
FULLONLY = ['ContestedPossessions', 'UncontestedPossessions', 'ContestedMarks', 'Intercepts', 'TacklesInside50', 'TotalClearances', 'SI', 'TP', 'DE']
def nk(s): return re.sub(r'[^a-z]', '', unicodedata.normalize('NFKD', str(s)).encode('ascii', 'ignore').decode().lower())

def per_match(path, finals=True):
    d = pd.read_csv(path, low_memory=False)
    if not finals: d = d[~d['round.name'].astype(str).str.contains('Final', case=False)]
    o = pd.DataFrame({'mid': d.providerId, 'pid': d['player.player.player.playerId'], 'team': d['team.name'],
                      'name': d['player.player.player.givenName'].astype(str).str.strip() + ' ' + d['player.player.player.surname'].astype(str).str.strip()})
    for c, s in MAP.items(): o[s] = pd.to_numeric(d[c], errors='coerce') if c in d else np.nan
    full = o.groupby('mid').ContestedPossessions.transform(lambda x: x.fillna(0).sum() > 0)
    for s in FULLONLY: o.loc[~full, s] = np.nan
    o['full'] = full
    ts = o.groupby(['mid', 'team']).apply(lambda g: g.Goals_Avg.fillna(0).sum() + g.Behinds.fillna(0).sum(), include_groups=False).rename('tsc')
    o = o.merge(ts.reset_index(), on=['mid', 'team'])
    return o

def season_lines(o):
    """one row per player (all clubs combined), team = club with most games"""
    g = o.groupby('pid')
    S = g[['Goals_Avg', 'Behinds', 'Kicks', 'Handballs', 'Disposals', 'Marks', 'Tackles', 'Inside50s', 'Hitouts', 'FreesFor', 'FreesAgainst', 'Rebound50s']].mean()
    f = o[o.full].groupby('pid')
    for s in ['ContestedPossessions', 'UncontestedPossessions', 'ContestedMarks', 'Intercepts', 'TacklesInside50', 'TotalClearances']: S[s] = f[s].mean()
    S['ScoreInvolvementPercentage'] = 100 * f.SI.sum() / f.tsc.sum()
    S['DisposalEfficiency'] = (o[o.full].assign(e=lambda x: x.DE * x.Disposals).groupby('pid').e.sum() / f.Disposals.sum())
    S['ContestedPossessionRate'] = 100 * f.ContestedPossessions.sum() / (f.ContestedPossessions.sum() + f.UncontestedPossessions.sum())
    S['KickPercentage'] = 100 * g.Kicks.sum() / g.Disposals.sum()
    S['g'] = g.mid.nunique(); S['full_g'] = f.mid.nunique()
    S['name'] = g.name.last()
    S['team'] = o.groupby(['pid', 'team']).mid.nunique().reset_index().sort_values('mid').groupby('pid').team.last()
    S.loc[S.full_g == 0, ['ScoreInvolvementPercentage', 'DisposalEfficiency', 'ContestedPossessionRate']] = np.nan
    return S.reset_index()
