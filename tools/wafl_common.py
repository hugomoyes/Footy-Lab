"""WAFL rows for the combined VFL + WAFL Recruitment Tool: shared pieces.

The live VFL tool's VFL-to-AFL projection is recovered from its own published numbers (vfl-recruitment-tool.html and the
radar payload in vfl-radar.html): each player's 2026 line, with 2025 at a fifth of the weight, is pulled towards his
position average by how few games sit behind it, then a linear map turns the pulled line into projected AFL WAR per 20
games. Rebuilt from Hugo's fitzRoy VFL files, this reproduces the live tool's projections at r 0.9998 (mean miss 0.003
WAR per 20), so WAFL players go through exactly the VFL translation (Hugo, 17 Dec: 'use the vfl war model')."""
import json, re, math, unicodedata, numpy as np, pandas as pd

K = {'Disposals': .7, 'Kicks': 1.0, 'Handballs': .9, 'Marks': 2.2, 'Inside50s': 2.2, 'Rebound50s': 2.2, 'TotalClearances': 2.3, 'Tackles': 2.3,
     'Goals_Avg': 2.2, 'Behinds': 3.0, 'Hitouts': 1.8, 'FreesFor': 3.4, 'FreesAgainst': 3.4, 'KickPercentage': 1.0,
     'ContestedPossessions': 1.0, 'UncontestedPossessions': .9, 'ContestedMarks': 2.2, 'Intercepts': 2.2, 'TacklesInside50': 2.3,
     'ScoreInvolvementPercentage': 2.2, 'DisposalEfficiency': 1.0, 'ContestedPossessionRate': 1.0}
ALL = list(K); PRIOR = 0.2
POS = ['Key Forward', 'Gen. Forward', 'Mid-Forward', 'Midfielder', 'Key Defender', 'Gen. Defender', 'Ruck']
SI_SCALE = 0.908   # fitzRoy team scores leave out rushed behinds; this puts score involvement % on the Footy Lab files' scale (VFL 2026 check)

def nk(s): return re.sub(r'[^a-z]', '', unicodedata.normalize('NFKD', str(s)).encode('ascii', 'ignore').decode().lower())

def read_hub(path):
    s = open(path).read(); i = s.find('window.FL_HUB=') + len('window.FL_HUB=')
    obj, _ = json.JSONDecoder().raw_decode(s[i:]); return obj
def read_radar(path):
    s = open(path).read(); m = re.search(r'<script[^>]*id="m-payload"[^>]*>', s); j = s.find('</script>', m.end())
    return json.loads(s[m.end():j])
def read_afl_war26(path):
    s = open(path).read(); i = s.find('const D26=') + len('const D26=')
    obj, _ = json.JSONDecoder().raw_decode(s[i:]); return obj

def radar_lines(D, comp):
    rows = []
    for v in D[comp]:
        d = dict(zip(D['stats'], v['raw']))
        d['Behinds'] = None if d.get('Shots') is None or d.get('Goals_Avg') is None else max(0.0, d['Shots'] - d['Goals_Avg'])
        d.update(n=v['n'], t=v['t'], y=v['y'], g=v.get('g', v.get('m')), pos=v['p']); rows.append(d)
    return pd.DataFrame(rows)

def pos_means(S):
    """position averages of a league season, players with 5+ games, weighted by games"""
    out = {}
    for p, g in S[S.g >= 5].groupby('pos'):
        out[p] = {s: float(np.average(g[s].dropna(), weights=g.loc[g[s].notna(), 'g'])) if s in g and g[s].notna().any() else np.nan for s in ALL}
    return out

def combined(cur, prev, fill_prev=False):
    line = {s: cur.get(s, np.nan) for s in ALL}; gs = {s: float(cur['g']) for s in ALL}
    if prev is not None:
        g1 = PRIOR * prev['g']
        for s in ALL:
            a, b = line[s], prev.get(s, np.nan)
            if pd.notna(a) and pd.notna(b): line[s] = (cur['g'] * a + g1 * b) / (cur['g'] + g1); gs[s] = cur['g'] + g1
            elif fill_prev and pd.isna(a) and pd.notna(b): line[s] = b; gs[s] = g1
    return line, gs

def pulled(line, gs, mu):
    return {s: (np.nan if pd.isna(x) else (gs[s] * x + K[s] * mu[s]) / (gs[s] + K[s]) if pd.notna(mu.get(s, np.nan)) else x) for s, x in line.items()}

def recover(H, D):
    """the live tool's per-stat translation (pulled VFL -> AFL equivalent) and its pulled-line -> WAR per 20 map"""
    V = radar_lines(D, 'vfl')
    mu = {(y, p): m for y in (2025, 2026) for p, m in pos_means(V[V.y == y]).items()}
    V25 = V[V.y == 2025].drop_duplicates('n').set_index('n'); V26 = V[V.y == 2026].drop_duplicates('n').set_index('n')
    PL = {}
    for n, r in V26.iterrows():
        prev = V25.loc[n].to_dict() if n in V25.index else None
        line, gs = combined(r.to_dict(), prev); PL[n] = pulled(line, gs, mu[(2026, r.pos)])
    pairs = {s: [] for s in ALL}; X, y = [], []
    for P in H['players']:
        if P['n'] not in PL: continue
        pl = PL[P['n']]
        for s in P['stats']:
            if pd.notna(pl.get(s['k'], np.nan)): pairs[s['k']].append((pl[s['k']], s['eq']))
        if not P['aflg'] and not any(pd.isna(pl[s]) for s in ALL):
            X.append([pl[s] for s in ALL] + [1.0 * (P['p'] == p) for p in POS]); y.append(P['pj'])
    T = {}
    for s, L in pairs.items():
        if len(L) >= 10:
            a = np.array(L); b1, b0 = np.polyfit(a[:, 0], a[:, 1], 1); T[s] = (float(b0), float(b1))
    X, y = np.array(X), np.array(y); b = np.linalg.lstsq(X, y, rcond=None)[0]
    fit = float(np.corrcoef(X @ b, y)[0, 1])
    return T, b, fit, len(y)

def pj_of(pl, pos, b):
    x = np.array([pl[s] for s in ALL] + [1.0 if pos == p else 0.0 for p in POS]); return float(x @ b)
def eq_of(pl, T):
    return {s: max(0.0, T[s][0] + T[s][1] * pl[s]) for s in T if pd.notna(pl.get(s, np.nan))}

def r2(x, d=2): return None if x is None or (isinstance(x, float) and math.isnan(x)) else round(float(x), d)
def ordn(n):
    n = int(round(n)); return f"{n}{'th' if 10 <= n % 100 <= 20 else {1: 'st', 2: 'nd', 3: 'rd'}.get(n % 10, 'th')}"
def pct_of(arr, x, inv=False):
    if x is None or (isinstance(x, float) and math.isnan(x)) or len(arr) == 0: return np.nan
    p = 100 * (np.searchsorted(arr, x, 'left') + np.searchsorted(arr, x, 'right')) / 2 / len(arr)
    return 100 - p if inv else p
