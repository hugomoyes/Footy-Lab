"""Women's VFLW Recruitment Tool data, mirroring the men's VFL Recruitment Tool (methods PDF, Dec 2026).
Usage: build_womens_recruit.py RAW SEAS WARHIST_DIR LIST_STATUS UPLOADS OUT_JSON

Differences from the men's build, all forced by the women's calendar or data:
- VFLW season Y is played before AFLW season Y, so translation pairs are same-year (VFLW Y, AFLW Y), a pick-up is
  'on an AFLW list for Y or Y+1', and the pick-up models use the projection without any AFLW blend (else it leaks).
- Projections are per 10 games (AFLW seasons are about 10 rounds), not per 20.
- Four seasons (2023 to 2026), so one pick-up model for all ages instead of the men's split at 20.
- VFLW 2023 has core stats only: projections for 2023 use the core-stat translation, as the men's 2021 to 2023 do.
"""
import sys, os, re, json, math, unicodedata, warnings
import numpy as np, pandas as pd
from sklearn.linear_model import LogisticRegression, Ridge
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
from sklearn.metrics import roc_auc_score
warnings.filterwarnings('ignore')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import womens_common as C
import womens_war as WW

RAW, SEAS, WARD, LSTAT, UP, OUTJ = sys.argv[1:7]
WW.RAW = RAW.rstrip('/') + '/'
HERE = os.path.dirname(os.path.abspath(__file__))
YRS = [2023, 2024, 2025, 2026]; NOW = 2026; PER = 10
CORE = ['Disposals', 'Kicks', 'Handballs', 'Marks', 'Inside50s', 'Rebound50s', 'TotalClearances', 'Tackles', 'Goals_Avg', 'Behinds',
        'Hitouts', 'FreesFor', 'FreesAgainst', 'KickPercentage']
EXTRA = ['ContestedPossessions', 'UncontestedPossessions', 'ContestedMarks', 'Intercepts', 'TacklesInside50', 'ScoreInvolvementPercentage',
         'DisposalEfficiency', 'ContestedPossessionRate']
ALL = CORE + EXTRA
POS = ['Key Forward', 'Gen. Forward', 'Mid-Forward', 'Midfielder', 'Key Defender', 'Gen. Defender', 'Ruck']
INV = {'FreesAgainst', 'Behinds'}
K = {'Disposals': .7, 'Kicks': 1.0, 'Handballs': .9, 'Marks': 2.2, 'Inside50s': 2.2, 'Rebound50s': 2.2, 'TotalClearances': 2.3, 'Tackles': 2.3,
     'Goals_Avg': 2.2, 'Behinds': 3.0, 'Hitouts': 1.8, 'FreesFor': 3.4, 'FreesAgainst': 3.4, 'KickPercentage': 1.0,
     'ContestedPossessions': 1.0, 'UncontestedPossessions': .9, 'ContestedMarks': 2.2, 'Intercepts': 2.2, 'TacklesInside50': 2.3,
     'ScoreInvolvementPercentage': 2.2, 'DisposalEfficiency': 1.0, 'ContestedPossessionRate': 1.0}
PRIOR = 0.2
LABEL = {'Intercepts': 'Intercepts', 'Rebound50s': 'Rebound 50s', 'Marks': 'Marks', 'ContestedMarks': 'Cont Marks', 'Disposals': 'Disposals',
         'Kicks': 'Kicks', 'UncontestedPossessions': 'Uncont Poss', 'KickPercentage': 'Kick %', 'DisposalEfficiency': 'Disposal Eff.',
         'Inside50s': 'Inside 50s', 'ScoreInvolvementPercentage': 'Score Inv%', 'ContestedPossessions': 'Cont Poss', 'FreesAgainst': 'Frees Against',
         'Tackles': 'Tackles', 'FreesFor': 'Frees For', 'Goals_Avg': 'Goals', 'TacklesInside50': 'Tackles I50', 'Hitouts': 'Hitouts',
         'TotalClearances': 'Clearances', 'ContestedPossessionRate': 'Cont Poss Rate'}
# stat groups by position: the men's tool's radar layout
GROUPS = {
    'Gen. Defender': [('Defence', ['Intercepts', 'Rebound50s', 'Marks', 'ContestedMarks']), ('Ball Use', ['Disposals', 'Kicks', 'UncontestedPossessions', 'KickPercentage', 'DisposalEfficiency']), ('Attack', ['Inside50s', 'ScoreInvolvementPercentage', 'ContestedPossessions'])],
    'Key Defender': [('Defence', ['Intercepts', 'ContestedMarks', 'Marks', 'FreesAgainst']), ('Contest', ['ContestedPossessions', 'Tackles', 'FreesFor']), ('Ball Use', ['Rebound50s', 'Kicks', 'KickPercentage', 'DisposalEfficiency', 'Disposals'])],
    'Key Forward': [('Scoring', ['Goals_Avg', 'ScoreInvolvementPercentage']), ('Aerial', ['Marks', 'ContestedMarks', 'FreesFor']), ('Pressure', ['ContestedPossessions', 'TacklesInside50', 'Tackles']), ('Ball Use', ['Inside50s', 'DisposalEfficiency'])],
    'Ruck': [('Ruck', ['Hitouts', 'TotalClearances']), ('Contest', ['ContestedPossessions', 'ContestedPossessionRate', 'Tackles', 'FreesFor']), ('Around the ground', ['Marks', 'ContestedMarks', 'Disposals']), ('Attack', ['Goals_Avg', 'ScoreInvolvementPercentage', 'Inside50s'])],
    'Midfielder': [('Contest', ['TotalClearances', 'ContestedPossessions', 'ContestedPossessionRate', 'Tackles']), ('Ball Use', ['Disposals', 'UncontestedPossessions', 'DisposalEfficiency', 'KickPercentage']), ('Attack', ['Inside50s', 'ScoreInvolvementPercentage', 'Goals_Avg']), ('Defence', ['Intercepts'])],
    'Gen. Forward': [('Scoring', ['Goals_Avg', 'ScoreInvolvementPercentage']), ('Pressure', ['TacklesInside50', 'Tackles', 'ContestedPossessions']), ('Ball Use', ['Inside50s', 'Marks', 'UncontestedPossessions', 'KickPercentage', 'DisposalEfficiency'])],
    'Mid-Forward': [('Scoring', ['Goals_Avg', 'ScoreInvolvementPercentage']), ('Pressure', ['TacklesInside50', 'TotalClearances', 'ContestedPossessions']), ('Ball Use', ['Disposals', 'Tackles', 'Inside50s', 'KickPercentage', 'DisposalEfficiency'])]}
DNA = {'Ball Winning': ['ContestedPossessions', 'TotalClearances'], 'Ball Progression': ['Inside50s', 'Rebound50s', 'Kicks'],
       'Link-up Play': ['UncontestedPossessions', 'Handballs', 'Marks'], 'Defensive Impact': ['Intercepts', 'Tackles', 'TacklesInside50'],
       'Aerial Impact': ['ContestedMarks', 'Marks'], 'Scoring Threat': ['Goals_Avg', 'Behinds', 'ScoreInvolvementPercentage'], 'Ruck Work': ['Hitouts']}
PL = {'Gen. Forward': 'general forwards', 'Key Forward': 'key forwards', 'Mid-Forward': 'mid-forwards', 'Midfielder': 'midfielders',
      'Gen. Defender': 'general defenders', 'Key Defender': 'key defenders', 'Ruck': 'rucks'}
SL = {'TacklesInside50': 'tackles inside 50', 'ScoreInvolvementPercentage': 'score involvements', 'Inside50s': 'inside 50s', 'Goals_Avg': 'goals',
      'ContestedPossessions': 'contested possessions', 'UncontestedPossessions': 'uncontested possessions', 'TotalClearances': 'clearances',
      'Rebound50s': 'rebound 50s', 'ContestedMarks': 'contested marks', 'DisposalEfficiency': 'disposal efficiency', 'KickPercentage': 'kick share',
      'ContestedPossessionRate': 'contested possession rate', 'FreesFor': 'free kicks won', 'FreesAgainst': 'free kicks given away', 'Hitouts': 'hitouts',
      'Intercepts': 'intercepts', 'Marks': 'marks', 'Tackles': 'tackles', 'Kicks': 'kicks', 'Disposals': 'disposals', 'Handballs': 'handballs', 'Behinds': 'behinds'}
# VFLW club -> aligned AFLW club, by season (Hugo's alignment sheet, Dec 2026). GWS and Sydney played five VFLW games in 2024
# but were never aligned (Hugo, 6 Dec), so they count as standalone
def aligned_to(team, y):
    a = {'Box Hill': 'Hawthorn', 'Casey': 'Melbourne', 'Carlton': 'Carlton', 'Collingwood': 'Collingwood', 'Essendon': 'Essendon',
         'Geelong': 'Geelong', 'North Melbourne': 'North Melbourne', 'Western Bulldogs': 'Western Bulldogs', 'Southern Saints': 'St Kilda',
         'Sandringham': 'St Kilda'}
    if team == 'Port Melbourne': return 'Richmond' if y <= 2024 else None
    return a.get(team)


def nk(s): return re.sub(r'[^a-z]', '', unicodedata.normalize('NFKD', str(s)).encode('ascii', 'ignore').decode().lower())
def r2(x, d=2): return None if x is None or (isinstance(x, float) and math.isnan(x)) else round(float(x), d)
def ordn(n):
    n = int(round(n)); return f"{n}{'th' if 10 <= n % 100 <= 20 else {1: 'st', 2: 'nd', 3: 'rd'}.get(n % 10, 'th')}"
def clean(s): return None if not isinstance(s, str) or not s.strip() else s.strip()


# ---------------- data ----------------
def season_rows(comp):
    H = pd.read_csv(os.path.join(WARD, f'{comp}_war_hist.csv'))
    out = []
    for y in YRS:
        d = C.load_season(SEAS, comp, y)
        if 'Age_Decimal' in d: d['Age'] = d.Age_Decimal.fillna(d.Age)
        h = H[H.season == y]
        hw = h.groupby('name').agg(WAR=('WAR', 'sum'), games=('games', 'sum'))
        hp = h.sort_values('games', ascending=False).drop_duplicates('name').set_index('name')
        d['WAR'] = d.Player.map(hw.WAR); d['wg'] = d.Player.map(hw.games)
        d['pos'] = d.Player.map(hp.pos) if comp == 'vflw' else d.Position
        d['Season'] = y
        for s in ALL:
            if s not in d: d[s] = np.nan
        out.append(d[['Player', 'Team', 'Season', 'Age', 'Matches', 'pos', 'WAR', 'wg'] + ALL + (['Handballs'] if 'Handballs' not in ALL else [])])
    D = pd.concat(out, ignore_index=True).rename(columns={'Matches': 'g'})
    D = D[D.g > 0].reset_index(drop=True)
    return D

V = season_rows('vflw'); A = season_rows('aflw')
V['wpg'] = V.WAR / V.wg
A['games'] = A.wg
# VFLW 'Multiple' rows: shown under her most recent club (as the men's tool does)
REC = {}
for y in YRS:
    g, r = WW.load_matches('vflw', y)
    g = g.sort_values('date'); g['team'] = g.team.map(lambda t: {'Box Hill Hawks': 'Box Hill', 'Casey Demons': 'Casey', 'Geelong Cats': 'Geelong',
                                                                  'North Melbourne Werribee': 'North Melbourne', 'GWS Giants': 'Greater Western Sydney',
                                                                  'Sydney Swans': 'Sydney'}.get(t, t))
    for n, t in g.groupby(g.name.map(nk)).team.last().items(): REC[(n, y)] = ('Southern Saints' if t == 'Sandringham' and y < 2025 else t)
V['tf'] = [REC.get((nk(n), y), t) if t == 'Multiple' else t for n, t, y in zip(V.Player, V.Team, V.Season)]
V['aligned'] = [float(aligned_to(t, y) is not None) for t, y in zip(V.tf, V.Season)]
vkey = {(r.Player, r.Season): i for i, r in V.iterrows()}
aw = A.groupby(['Player', 'Season']).agg(games=('games', 'sum'), WAR=('WAR', 'sum'), Team=('Team', 'first')).reset_index()
AW = {(r.Player, r.Season): (r.games, r.WAR, r.Team) for r in aw.itertuples()}
mu = {k: {s: np.average(g[s].dropna(), weights=g.loc[g[s].notna(), 'g']) if g[s].notna().any() else np.nan for s in ALL}
      for k, g in V[V.g >= 3].groupby(['Season', 'pos'])}

# list status (build_womens_list_status.py) and the 2027 list changes (Hugo's sheet, Dec 2026)
LS = pd.read_csv(LSTAT)
LSK = {(r.player, r.vflw_season): r for r in LS.itertuples()}
SIG = pd.read_csv(os.path.join(HERE, 'data', 'womens_aflw_signings.csv')); SIG['k'] = SIG.player.map(nk).replace({'ellaksmith': 'ellasmith'})
CH = pd.read_csv(os.path.join(UP, '63d0e361-2_aflw_2027_list_changes_filled.csv'))
CH.columns = ['player', 'vflw_club', 'aflw_club', 'change', 'list_type', 'date', 'source']
CH['k'] = CH.player.map(nk)
DELIST = {r.k: r for r in CH[CH.change == 'delisted'].itertuples()}
RETIRE = {r.k: r for r in CH[CH.change == 'retired'].itertuples()}
SIGN27 = {r.k: r for r in CH[CH.change == 'signed'].itertuples()}
HEIGHT = {}
hf = os.path.join(HERE, 'data', 'womens_heights.csv')
if os.path.exists(hf):
    for r in pd.read_csv(hf).itertuples(): HEIGHT[nk(r.player)] = str(int(r.height_cm)) if pd.notna(r.height_cm) else None


# ---------------- projection (methods PDF sections 1 to 3) ----------------
class Hub:
    def combined(self, i):
        r = V.loc[i]; j = vkey.get((r.Player, r.Season - 1))
        line = {s: r[s] for s in ALL}; g = r.g
        if j is not None:
            p = V.loc[j]; g1 = PRIOR * p.g
            for s in ALL:
                a, b = r[s], p[s]
                if pd.notna(a) and pd.notna(b): line[s] = (r.g * a + g1 * b) / (r.g + g1)
            g = r.g + g1
        return line, g

    def pulled(self, line, g, season, pos):
        m = mu.get((season, pos), {})
        return {s: (np.nan if pd.isna(x) else (g * x + K[s] * m[s]) / (g + K[s]) if pd.notna(m.get(s, np.nan)) else x) for s, x in line.items()}

    def fit(self, seasons, stats):
        P = A.merge(V, on=['Player', 'Season'], suffixes=('_a', '_v'))
        P = P[P.Season.isin(seasons) & (P.g_a >= 3) & (P.g_v >= 3)]
        T = {}; self.npairs = len(P)
        for s in stats:
            X, Y, Wt = [], [], []
            for r in P.itertuples():
                i = vkey[(r.Player, r.Season)]; v = V.loc[i]
                if pd.isna(v[s]) or pd.isna(getattr(r, s + '_a')): continue
                if s == 'Hitouts' and v[s] < 5: continue
                pv = self.pulled({s: v[s]}, v.g, v.Season, v.pos)[s]
                X.append(pv); Y.append(getattr(r, s + '_a')); Wt.append(2 / (1 / r.g_v + 1 / r.g_a))
            if len(X) >= 25:
                b1, b0 = np.polyfit(X, Y, 1, w=np.sqrt(Wt)); T[s] = (b0, b1)
            elif X: T[s] = (0.0, np.average(Y, weights=Wt) / np.average(X, weights=Wt))
            else: T[s] = (0.0, 1.0)
        Af = A[A.Season.isin(seasons) & (A.g >= 3) & A.WAR.notna() & A.pos.isin(POS)].dropna(subset=stats)
        Xa = np.column_stack([Af[s].values for s in stats] + [(Af.pos == p).astype(float).values for p in POS])
        y = (Af.WAR / Af.games).values; w = Af.games.values.astype(float)
        m = np.average(Xa, axis=0, weights=w); sd = Xa.std(axis=0) + 1e-9; Z = (Xa - m) / sd; ym = np.average(y, weights=w)
        b = np.linalg.solve(Z.T @ (Z * w[:, None]) + 5 * np.eye(Z.shape[1]), Z.T @ (w * (y - ym)))
        self.T, self.M, self.stats = T, dict(m=m, sd=sd, b=b, c=ym), stats
        return self

    def war10(self, line, pos):
        x = np.array([line[s] for s in self.stats] + [1.0 if pos == p else 0.0 for p in POS])
        return PER * float(((x - self.M['m']) / self.M['sd']) @ self.M['b'] + self.M['c'])

    def project(self, i):
        r = V.loc[i]; line, g = self.combined(i)
        pl = self.pulled(line, g, r.Season, r.pos)
        eq = {}
        for s in self.stats:
            x = pl[s]
            if pd.isna(x):
                x = mu.get((r.Season, r.pos), {}).get(s, np.nan)
                if pd.isna(x): x = np.nanmean([m.get(s, np.nan) for (yy, pp), m in mu.items() if pp == r.pos])
            b0, b1 = self.T[s]; eq[s] = max(0.0, b0 + b1 * x)
        pjv = self.war10(eq, r.pos); pj = pjv
        ag = AW.get((r.Player, r.Season)); wa = 0.0
        if ag and ag[0] >= 1 and pd.notna(ag[1]):
            wa = ag[0] / (ag[0] + g); pj = wa * PER * ag[1] / ag[0] + (1 - wa) * pjv
        return dict(pj=pj, pjv=pjv, eq=eq, afl_w=wa)


H = Hub(); EQ, PJ, PJV = {}, {}, {}
for y in YRS[:-1]:   # out of sample: each season fitted without itself or the next
    H.fit([s for s in YRS if s not in (y, y + 1)], ALL if y >= 2024 else CORE)
    for i in V.index[V.Season == y]:
        p = H.project(i); EQ[i], PJ[i], PJV[i] = p['eq'], p['pj'], p['pjv']
H.fit(YRS, ALL); NPAIRS = H.npairs
for i in V.index[V.Season == NOW]:
    p = H.project(i); EQ[i], PJ[i], PJV[i] = p['eq'], p['pj'], p['pjv']
V['pj'] = pd.Series(PJ); V['pjv'] = pd.Series(PJV)
V['aflnow'] = [AW.get((r.Player, r.Season), (0, 0))[0] for r in V.itertuples()]
V['nx'] = [AW.get((r.Player, r.Season + 1), (0, 0))[0] if r.Season < NOW else np.nan for r in V.itertuples()]
V['nx_war'] = [AW.get((r.Player, r.Season + 1), (0, np.nan))[1] if r.Season < NOW else np.nan for r in V.itertuples()]
lv = []
for r in V.itertuples():
    pool = V[(V.Season == r.Season) & (V.pos == r.pos) & (V.g >= 5)].wpg.dropna().sort_values().values
    lv.append(100 * np.searchsorted(pool, r.wpg) / len(pool) if len(pool) and pd.notna(r.wpg) else np.nan)
V['lvl'] = lv
key = {(r.Player, r.Season): r for r in V.itertuples()}
w2, nv, ng = [], [], []
for r in V.itertuples():
    p = key.get((r.Player, r.Season - 1)); n = key.get((r.Player, r.Season + 1))
    w2.append(r.wpg if p is None or pd.isna(p.wpg) else (r.g * r.wpg + 0.2 * p.g * p.wpg) / (r.g + 0.2 * p.g))
    nv.append(np.nan if n is None else n.wpg); ng.append(np.nan if n is None else n.g)
V['wpg2'] = w2; V['nxt_wpg'] = nv; V['nxt_g'] = ng
def ls_of(n, y): return LSK.get((n, y))
V['listed'] = [bool(ls_of(r.Player, r.Season).listed_at_start) if ls_of(r.Player, r.Season) is not None else False for r in V.itertuples()]
V['picked'] = [bool(ls_of(r.Player, r.Season).picked_up) if ls_of(r.Player, r.Season) is not None else False for r in V.itertuples()]
def prev_listed(n, y):
    k = nk(n)
    return any(bool(ls_of(n, yy).listed_at_start) or bool(ls_of(n, yy).picked_up) for yy in range(2023, y) if ls_of(n, yy) is not None) or \
        any(AW.get((n, yy), (0,))[0] > 0 for yy in range(2023, y)) or bool((SIG[(SIG.k == k)].aflw_season < y).any())
V['prev_listed_f'] = [float(prev_listed(r.Player, r.Season)) for r in V.itertuples()]
V['prev_afl'] = [float(any(AW.get((r.Player, yy), (0,))[0] > 0 for yy in range(2023, r.Season))) for r in V.itertuples()]
# position calibration: out-of-sample miss on next-season AFLW WAR per 10 (5+ AFLW games), shrunk by n/(n+30)
Hc = V[(V.Season < NOW) & (V.g >= 5) & (V.nx >= 5)]
res = PER * Hc.nx_war / Hc.nx - Hc.pj; allr = res.mean()
OFF = {p: float(len(r) / (len(r) + 30) * (r.mean() - allr)) for p, r in res.groupby(Hc.pos)}
V['pj_raw'] = V.pj; V['pj'] = V.pj + V.pos.map(OFF).fillna(0); V['pjv'] = V.pjv + V.pos.map(OFF).fillna(0)
ACC = dict(all=r2(np.corrcoef(Hc.pj, PER * Hc.nx_war / Hc.nx)[0, 1]), all_n=int(len(Hc)))
Hv = Hc[Hc.aflnow == 0]
ACC.update(vo=r2(np.corrcoef(Hv.pj, PER * Hv.nx_war / Hv.nx)[0, 1]) if len(Hv) > 5 else None, vo_n=int(len(Hv)))
print('accuracy', ACC, 'pairs', NPAIRS, 'calibration', {k: round(v, 3) for k, v in OFF.items()})

T = V
T['age2'] = (T.Age - 23) ** 2; T['lg'] = np.log(T.g); T['playedafl'] = (T.aflnow > 0).astype(float)


# ---------------- AFLW pools and bands ----------------
W26 = A[(A.Season == NOW) & (A.games >= 5) & A.WAR.notna()].copy(); W26['w10'] = PER * W26.WAR / W26.games
MED = W26.groupby('pos').w10.median().to_dict()
AW26 = {p: np.sort(W26[W26.pos == p].w10.values) for p in POS}
W10 = {r.Player: (r.w10, int(r.games), r.Team) for r in W26.itertuples()}
def aflpct(pj, pos):
    a = AW26.get(pos); return 100 * np.searchsorted(a, pj) / len(a) if a is not None and len(a) else 0
BANDCUT = (40, 25, 10)
def band(pj, pos):
    v = aflpct(pj, pos)
    return 'Best 22' if v >= BANDCUT[0] else 'AFL depth' if v >= BANDCUT[1] else 'Fringe' if v >= BANDCUT[2] else 'Not yet'


# ---------------- chances (methods PDF sections 5 and 6) ----------------
FA = ['pj', 'lvl', 'Age', 'age2', 'lg', 'playedafl', 'prev_afl']
FP = ['pjv', 'lvl', 'Age', 'age2', 'lg', 'prev_listed_f', 'aligned']
FV = ['w10', 'Age', 'age2', 'lg']
def lr(): return make_pipeline(StandardScaler(), LogisticRegression(C=0.5, max_iter=2000))
def cv(df, feats, target, seasons, mk):
    out = []
    for y in seasons:
        tr, te = df[df.Season != y], df[df.Season == y]
        m = mk().fit(tr[feats], tr[target]); out.append(te.assign(p=m.predict_proba(te[feats])[:, 1]))
    return pd.concat(out)
TIERS = [(20, 'Shortlist'), (60, 'Watch'), (10 ** 9, 'Long shot')]
def tier_of(rank): return next(t for c, t in TIERS if rank <= c)

Aa = T[(T.Season < NOW) & (T.g >= 5)].dropna(subset=FA).copy(); Aa['y'] = (Aa.nx > 0).astype(int)
ca = cv(Aa, FA, 'y', YRS[:-1], lr); AUC_A = roc_auc_score(ca.y, ca.p); mA = lr().fit(Aa[FA], Aa.y)
Pk = T[(T.Season < NOW) & (T.listed == False) & (T.g >= 5)].dropna(subset=FP).copy(); Pk['y'] = Pk.picked.astype(int)
BT = cv(Pk, FP, 'y', YRS[:-1], lr); AUC_P = roc_auc_score(BT.y, BT.p)
BT['rk'] = BT.groupby('Season').p.rank(ascending=False); BT['tier'] = [tier_of(r) for r in BT.rk]
RATES = BT.groupby('tier').y.agg(['size', 'sum'])
mP = lr().fit(Pk[FP], Pk.y)
print('AFL games chance AUC', round(AUC_A, 3), len(Aa), '| pick-up AUC', round(AUC_P, 3), len(Pk), 'pick-ups', int(Pk.y.sum()))
print(RATES)
Vn = T[(T.Season < NOW) & (T.g >= 5) & (T.nxt_g >= 5)].copy(); Vn['w10'] = PER * Vn.wpg2; Vn['t'] = PER * Vn.nxt_wpg
Vn = Vn.dropna(subset=FV + ['t']); mV = make_pipeline(StandardScaler(), Ridge(1.0)).fit(Vn[FV], Vn.t)
N = T[T.Season == NOW].copy(); N['w10'] = PER * N.wpg2
N['p_afl'] = mA.predict_proba(N[FA].fillna(0))[:, 1]; N['vfl27'] = mV.predict(N[FV].fillna(0))

# status as at December 2026
def status(i):
    r = T.loc[i]; k = nk(r.Player); s = ls_of(r.Player, NOW)
    on = bool(s is not None and (s.listed_at_start or s.picked_up)) or r.aflnow > 0
    if on: return ('Delisted' if k in DELIST else 'Retired' if k in RETIRE else 'Listed'), True
    if k in SIGN27: return 'Signed 2027', False
    return ('Previously listed' if r.prev_listed_f else 'Never listed'), False
ST = {i: status(i) for i in N.index}
WORDS = {'pjv': 'projected AFLW output', 'lvl': 'VFLW level', 'age': 'age', 'lg': 'games played', 'prev_listed_f': 'been on a list before', 'aligned': 'club type'}
def why(x):
    z = (x.astype(float).values[0] - mP[0].mean_) / mP[0].scale_ * mP[1].coef_[0]
    c = dict(zip(FP, z)); c['age'] = c.pop('Age', 0) + c.pop('age2', 0)
    return {WORDS[k]: round(float(v), 2) for k, v in c.items()}
cand = [i for i in N.index if not ST[i][1] and ST[i][0] != 'Retired' and T.loc[i, 'g'] >= 5]
N.loc[cand, 'p_pick'] = mP.predict_proba(N.loc[cand, FP].fillna(0))[:, 1]
N.loc[cand, 'rk'] = N.loc[cand, 'p_pick'].rank(ascending=False)
REF = N.loc[cand, 'p_pick']
def score_delisted(i):
    x = N.loc[[i], FP].fillna(0).copy(); x['prev_listed_f'] = 1.0
    p = float(mP.predict_proba(x)[:, 1][0]); rk = int((REF > p).sum()) + 1
    return dict(p=p, rk=rk, of=int(len(REF)), tier=tier_of(rk), why=why(x))


# ---------------- outcomes for comparables ----------------
def later_outcome(n, y):
    """first sign she made it after VFLW season y: AFLW games (same year counts: AFLW y is played after VFLW y), or a list spot"""
    for yy in range(y, NOW + 1):
        a = AW.get((n, yy))
        if a and a[0] > 0: return dict(kind='afl', y=yy, club=a[2])
    s = SIG[(SIG.k == nk(n)) & (SIG.aflw_season >= y) & (pd.to_datetime(SIG.date) >= pd.Timestamp(f'{y}-04-01'))].sort_values('date')
    if len(s): return dict(kind='list', y=int(s.iloc[0].aflw_season), club=s.iloc[0].aflw_club)
    if nk(n) in SIGN27: return dict(kind='list', y=2027, club=SIGN27[nk(n)].aflw_club)
    return None
LC = {}
def later_cached(n, y):
    if (n, y) not in LC: LC[(n, y)] = later_outcome(n, y)
    return LC[(n, y)]
def aflg_since(n, y): return int(sum(AW.get((n, yy), (0,))[0] for yy in range(y, NOW + 1)))


# ---------------- percentiles, comps ----------------
def sorted_cols(df, keys): return {k: np.sort(df[k].dropna().values.astype(float)) for k in keys}
def pct_of(arr, x, inv=False):
    if x is None or (isinstance(x, float) and math.isnan(x)) or len(arr) == 0: return np.nan
    p = 100 * (np.searchsorted(arr, x, 'left') + np.searchsorted(arr, x, 'right')) / 2 / len(arr)
    return 100 - p if inv else p
def pct_matrix(df, keys, ref):
    Mx = np.full((len(df), len(keys)), np.nan)
    for j, k in enumerate(keys):
        arr = ref[k]; v = df[k].values.astype(float)
        p = 100 * (np.searchsorted(arr, v, 'left') + np.searchsorted(arr, v, 'right')) / 2 / max(len(arr), 1)
        Mx[:, j] = 100 - p if k in INV else p; Mx[np.isnan(v), j] = np.nan
    return Mx
def gkeys(pos): return [(g, k, LABEL[k]) for g, ks in GROUPS[pos] for k in ks]
def rms_sim(vec, Mx):
    d = (Mx - vec) ** 2; n = np.sum(~np.isnan(d), axis=1)
    return 100 - np.sqrt(np.nansum(d, axis=1) / np.maximum(n, 1))
A26 = A[(A.Season == NOW) & (A.g >= 5)]; APOOL = A[A.g >= 5]
AP = {}
for p in POS:
    pool = A26[A26.pos == p].reset_index(drop=True); keys = [k for _, k, _ in gkeys(p)]
    ref = sorted_cols(pool, keys); AP[p] = dict(pool=pool, keys=keys, ref=ref, M=pct_matrix(pool, keys, ref))
CK = {p: [k for k in CORE if k != 'Hitouts' or p == 'Ruck'] for p in POS}
APC = {p: sorted_cols(APOOL[APOOL.pos == p], CK[p]) for p in POS}
def trend(n, y):
    a = key.get((n, y)); b = key.get((n, y - 1))
    return np.nan if a is None or b is None or pd.isna(a.lvl) or pd.isna(b.lvl) else a.lvl - b.lvl
T['tr'] = [trend(r.Player, r.Season) for r in T.itertuples()]
Cn = T[(T.Season < NOW) & (T.g >= 5) & (T.listed != True)].copy()   # off an AFLW list at the start of that VFLW season
CV = {}
for p in POS:
    c = Cn[Cn.pos == p]
    if c.empty: continue
    CV[p] = (c, pct_matrix(pd.DataFrame([EQ[i] for i in c.index], index=c.index), CK[p], APC[p]))
V26 = T[(T.Season == NOW) & (T.g >= 5)]
VA_ref = sorted_cols(V26, ALL)
IMP = {}
_b = dict(zip(H.stats, H.M['b'][:len(H.stats)])); _sd = dict(zip(H.stats, H.M['sd'][:len(H.stats)]))
for p in POS:
    ap_ = A[(A.pos == p) & (A.g >= 5)]
    sc = {k: _b[k] * ap_[k].std() / _sd[k] for k in H.stats if ap_[k].notna().sum() > 10}
    good = {k: abs(v) for k, v in sc.items() if (v < 0) == (k in INV)}
    thr = np.percentile(list(good.values()), 40) if good else 0
    IMP[p] = {k for k, v in good.items() if v >= thr} - {'FreesFor', 'FreesAgainst', 'Behinds'}


# ---------------- club fits (methods PDF section 7, women's needs sheet) ----------------
NEEDS = pd.read_csv(os.path.join(UP, 'fb4b814b-3_aflw_club_needs_2027_filled.csv'))
NEEDS.columns = ['club', 'rank', 'need', 'conf', 'source']; NEEDS['conf'] = NEEDS.conf.str.strip().str.capitalize()
MAP = [('tall/ruck', ['Ruck', 'Key Forward', 'Key Defender']), ('ruck', ['Ruck']), ('key-forward', ['Key Forward']), ('key forward', ['Key Forward']),
       ('tall defender', ['Key Defender']), ('key-position', ['Key Forward', 'Key Defender']), ('small defender', ['Gen. Defender']),
       ('defensive depth', ['Gen. Defender', 'Key Defender']), ('small forward', ['Gen. Forward', 'Mid-Forward']),
       ('forward depth', ['Gen. Forward', 'Key Forward', 'Mid-Forward']), ('wing', ['Midfielder', 'Mid-Forward', 'Gen. Defender']),
       ('outside speed', ['Midfielder', 'Mid-Forward', 'Gen. Defender']), ('midfield', ['Midfielder', 'Mid-Forward'])]
MAIN2 = {'key-position': {'Key Forward', 'Key Defender'}}
RANKW = {1: 3.0, 2: 2.0, 3: 1.0}; CONF = {'High': 1.0, 'Medium': 0.75, 'Low': 0.5}
def positions_for(need):
    n = need.lower()
    for k, ps in MAP:
        if k in n: return k, ps
    return None, []
def fits(pos, age, k=3, bnd=None, sty=None):
    sty = sty or {}
    def sp(*ks):
        v = [sty[x] for x in ks if sty.get(x) is not None]; return sum(v) / len(v) if v else None
    out = []
    for club, g in NEEDS.groupby('club'):
        best = None; needs = g.sort_values('rank')
        for r in needs.itertuples():
            i = int(r.rank); nl = r.need.lower(); kk, ps = positions_for(r.need); s = 0; wy = []
            main = MAIN2.get(kk, {ps[0]} if ps else set())
            if pos in ps: s = RANKW[i] * (1.0 if pos in main else 0.6)
            young = ('young' in nl) and not ps
            if young and age < 23: s = RANKW[i] * 0.5; wy.append(f'at {int(age)} she suits a younger list')
            if s and pos in ps:
                if 'succession' in nl or 'young' in nl:
                    if age < 24: s *= 1.2; wy.append(f'at {int(age)} she fits a succession need')
                    elif age >= 27: s *= 0.6; wy.append(f'at {int(age)} she is older than a succession need suggests')
                if 'depth' in nl and 'young' not in nl:
                    if bnd in ('Best 22', 'AFL depth'): s *= 1.15; wy.append('projects at AFLW level now')
                    elif bnd == 'Not yet': s *= 0.7; wy.append('projection is short of AFLW level')
                if 'inside' in nl:
                    v = sp('ContestedPossessions', 'TotalClearances')
                    if v is not None and v >= 60: s *= 1.25; wy.append('she wins it on the inside')
                    elif v is not None and v < 35: s *= 0.7; wy.append('not an inside ball-winner')
            s *= CONF.get(r.conf, 0.5)
            if s and (best is None or s > best[0]): best = (s, i, r.need, wy, r.conf)
        if best:
            ahead = ', '.join(needs[needs['rank'] < best[1]].need.str.lower())
            out.append(dict(club=club, score=round(best[0], 2), rank=best[1], need=best[2], conf=best[4], ahead=ahead, fitwhy='; '.join(best[3])))
    return sorted(out, key=lambda x: -x['score'])[:k]
def dem(pos):
    top2 = sum(1 for r in NEEDS.itertuples() if r.rank in (1, 2) and positions_for(r.need)[1][:1] == [pos])
    anyn = NEEDS[[pos in positions_for(n)[1] for n in NEEDS.need]].club.nunique()
    return dict(top2=int(top2), any=int(anyn))


# ---------------- player cards ----------------
def build_player(i):
    r = T.loc[i]; n = r.Player; pos = r.pos; eq = EQ[i]; pj = float(r.pj); st, listed = ST[i]; k = nk(n)
    car = []
    for y in YRS:
        j = vkey.get((n, y))
        if j is not None:
            t = T.loc[j]; car.append(dict(y=y, lv='VFLW', t=t.tf, p=t.pos, g=int(t.g), war=r2(t.WAR), lvl=r2(t.lvl, 0)))
        for a in A[(A.Player == n) & (A.Season == y)].itertuples():
            car.append(dict(y=y, lv='AFLW', t=a.Team, p=a.pos, g=int(a.g), war=r2(a.WAR), lvl=None))
    ap = AP[pos]; keys = ap['keys']
    stats = []
    for grp, kk, lab in gkeys(pos):
        if kk not in eq or pd.isna(r[kk]): continue
        pool = ap['pool'][kk].dropna()
        stats.append(dict(k=kk, grp=grp, l=lab, vfl=r2(r[kk]), eq=r2(eq[kk]), avg=r2(np.average(pool, weights=ap['pool'].loc[pool.index, 'g'])) if len(pool) else None,
                          pct=r2(pct_of(ap['ref'][kk], eq[kk], kk in INV), 0)))
    vp = V26[V26.pos == pos]; vref = sorted_cols(vp, ALL + ['Handballs'])
    radar = [dict(grp=grp, l=lab, p=r2(pct_of(vref[kk], r[kk], kk in INV), 0)) for grp, kk, lab in gkeys(pos) if pd.notna(r[kk])]
    dna = []
    for d, ks in DNA.items():
        if d == 'Ruck Work' and not (pos == 'Ruck' or (pd.notna(r.Hitouts) and r.Hitouts >= 3)): continue
        a1 = [pct_of(vref[x], r[x]) for x in ks if pd.notna(r[x]) and x in vref]; a2 = [pct_of(VA_ref[x], r[x]) for x in ks if pd.notna(r[x]) and x in VA_ref]
        if a1: dna.append(dict(d=d, pos=round(float(np.mean(a1))), all=round(float(np.mean(a2))) if a2 else None))
    eqv = np.array([pct_of(ap['ref'][x], eq[x], x in INV) for x in keys])
    myv = np.array([pct_of(vref[x], r[x], x in INV) if pd.notna(r[x]) else np.nan for x in keys])
    def top(vec):
        s = rms_sim(vec, ap['M']); idx = np.argsort(-s); out = []
        for j in idx:
            a = ap['pool'].iloc[j]
            if a.Player in W10 and a.Player != n:
                w = W10[a.Player]; out.append(dict(n=a.Player, t=w[2], g=w[1], s=int(round(s[j])), w=r2(w[0])))
            if len(out) == 5: break
        return out
    outc, styc = top(eqv), top(myv)
    comps, far, base = [], None, dict(n=0, rate=None)
    if pos in CV:
        cdf, cM = CV[pos]
        mv = np.array([pct_of(APC[pos][x], eq[x], x in INV) for x in CK[pos]])
        prof = (100 - rms_sim(mv, cM)) / 18
        mtr = r.tr
        dage = (cdf.Age.values - r.Age) / 1.5; dl = (cdf.lvl.values - r.lvl) / 12
        dtr = np.where(np.isnan(cdf.tr.values) | (mtr != mtr), 0, (cdf.tr.values - (0 if mtr != mtr else mtr)) / 25)
        dg = (cdf.g.values - r.g) / 8
        D = np.sqrt(prof ** 2 + dage ** 2 + np.nan_to_num(dl) ** 2 + 0.5 * dtr ** 2 + 0.3 * dg ** 2)
        D[np.abs(cdf.Age.values - r.Age) > 2.5] = np.inf; D[cdf.Player.values == n] = np.inf
        seen = set(); order = np.argsort(D)
        for j in order:
            if not np.isfinite(D[j]) or len(comps) == 8: break
            c = cdf.iloc[j]
            if c.Player in seen: continue
            seen.add(c.Player); nxt = key.get((c.Player, c.Season + 1))
            comps.append(dict(n=c.Player, t=c.tf, y=int(c.Season), a=r2(c.Age, 1), g=int(c.g), lvl=r2(c.lvl, 0), s=int(round(100 * math.exp(-D[j] / 2))),
                              later=later_cached(c.Player, int(c.Season)), ag=aflg_since(c.Player, int(c.Season)),
                              nv=None if nxt is None or nxt.g < 3 or pd.isna(nxt.wpg) else r2(PER * nxt.wpg), nt=None if nxt is None else nxt.tf))
        if not any(c['later'] for c in comps):
            seen2 = set()
            for j in order:
                if not np.isfinite(D[j]): break
                c = cdf.iloc[j]
                if c.Player in seen2: continue
                seen2.add(c.Player); lo = later_cached(c.Player, int(c.Season))
                if lo:
                    far = dict(n=c.Player, t=c.tf, y=int(c.Season), a=r2(c.Age, 1), g=int(c.g), lvl=r2(c.lvl, 0), s=int(round(100 * math.exp(-D[j] / 2))),
                               later=lo, ag=aflg_since(c.Player, int(c.Season)), rk=len(seen2)); break
        bp = cdf[(np.abs(cdf.Age - r.Age) <= 2.5) & (cdf.lvl >= r.lvl - 15)] if pd.notna(r.lvl) else cdf.iloc[:0]
        base = dict(n=int(len(bp)), rate=r2(100 * np.mean([later_cached(a, int(b)) is not None for a, b in zip(bp.Player, bp.Season)]), 1) if len(bp) else None)
    ch = {}
    ch['afl'] = r2(100 * N.loc[i].p_afl, 1); ch['v27'] = r2(N.loc[i].vfl27)
    dq = score_delisted(i) if st == 'Delisted' else None
    if (i in cand) or dq:
        if dq:
            ch.update(grp='all', tier=dq['tier'], rank=dq['rk'], of=dq['of'], pp=r2(100 * dq['p'], 1), delisted=True); w = dq['why']
        else:
            rk = int(N.loc[i, 'rk']); x = N.loc[[i], FP].fillna(0)
            ch.update(grp='all', tier=tier_of(rk), rank=rk, of=int(len(cand)), pp=r2(100 * N.loc[i, 'p_pick'], 1)); w = why(x)
        def say(kv, up):
            kk, v = kv
            if kk == 'club type': return "playing in an AFLW club's VFLW side" if r.aligned else 'playing for a standalone VFLW club'
            if kk == 'been on a list before': return ('just being delisted' if dq else 'having been on a list before') if (dq or r.prev_listed_f) else 'never having been on a list'
            if kk == 'age': return 'her age' if up else f'her age ({int(r.Age)})'
            return f'her {kk}'
        ch['up'] = [say(x, True) for x in sorted(w.items(), key=lambda x: -x[1]) if x[1] >= 0.2][:2]
        ch['dn'] = [say(x, False) for x in sorted(w.items(), key=lambda x: x[1]) if x[1] <= -0.2][:2]
    bnd = band(pj, pos)
    fl = fits(pos, r.Age, 3, bnd, {x['k']: x['pct'] for x in stats})
    for f in fl: f.pop('score', None)
    signed = SIGN27[k].aflw_club if st == 'Signed 2027' else None
    clubs_ = W26[W26.pos == pos].groupby('Team').w10.apply(list)
    crank = float(np.mean([1 + sum(x > pj for x in v) for v in clubs_])) if len(clubs_) else 0; cn = float(np.mean([len(v) for v in clubs_])) if len(clubs_) else 0
    ly = sorted(y for y in YRS if (ls_of(n, y) is not None and (ls_of(n, y).listed_at_start or ls_of(n, y).picked_up)) or AW.get((n, y), (0,))[0] > 0)
    latest = None
    for y in sorted(YRS, reverse=True):
        if AW.get((n, y), (0,))[0] > 0: latest = AW[(n, y)][2]; break
        s_ = ls_of(n, y)
        if s_ is not None and s_.picked_up and isinstance(s_.aflw_club, str): latest = s_.aflw_club; break
    if latest is None:
        s_ = SIG[SIG.k == k].sort_values('date')
        if len(s_): latest = s_.iloc[-1].aflw_club
    if k in DELIST: latest = DELIST[k].aflw_club
    jn = SIG[SIG.k == k].sort_values('date')
    drafted = None
    dj = jn[jn.method.str.contains('draft')]
    if len(dj): drafted = f"{int(dj.iloc[0].aflw_season) - 1 if 'pre-season' not in dj.iloc[0].method else int(dj.iloc[0].aflw_season)} {dj.iloc[0].method} ({dj.iloc[0].aflw_club})"
    P = dict(n=n, t=r.tf, tf=r.tf, far=far, aflg=int(r.aflnow), p=pos, a=r2(r.Age, 1), g=int(r.g), pj=r2(pj), ap=int(round(aflpct(pj, pos))), band=bnd,
             crank=round(crank), cn=round(cn), lvl=r2(r.lvl, 0), war=r2(r.WAR), team=LAD.get(r.tf), st=st if st != 'Retired' else 'Previously listed',
             listed=listed and st != 'Retired', signed=signed, sfit=None, delisted=st == 'Delisted', drafted=drafted, ly=ly, club_latest=latest,
             lt=None, prof=dict(dob=None, h=HEIGHT.get(k), jr=None, toy=False, bf=None), car=car, stats=stats, radar=radar, dna=dna,
             outc=outc, styc=styc, comps=comps, base=base, ch=ch, fits=fl, dem=dem(pos), small=bool(r.g < 8), ret=st == 'Retired')
    if signed:
        for f in NEEDS[NEEDS.club == signed].sort_values('rank').itertuples():
            if pos in positions_for(f.need)[1]:
                P['sfit'] = f"{f.need[0].upper() + f.need[1:]} was their {['top', 'second', 'third'][int(f.rank) - 1]} need ({f.conf.lower()} confidence)."; break
    P['sum'] = summary(P)
    return P


def summary(P):
    last = P['n'].split(' ')[-1]; pl = PL[P['p']]; s = []
    s.append(f"{last} projects as <b>{P['band']}</b>: {'around the ' + ordn(int(P['ap'] // 5) * 5) + ' percentile' if P['ap'] >= 5 else 'in the bottom 5%'} of AFLW {pl}, about {ordn(max(P['crank'], 1))} of {P['cn']} at an average club.")
    st = [x for x in P['stats'] if x['pct'] is not None and x['k'] in IMP.get(P['p'], set())]
    if st:
        hi = max(st, key=lambda x: x['pct']); lo = min(st, key=lambda x: x['pct'])
        if hi['pct'] >= 70 and (hi['pct'] - 50) >= (50 - lo['pct']):
            s.append(f"Standout: her {SL.get(hi['k'], hi['l'].lower())} already rate in the {ordn(hi['pct'])} percentile at AFLW level.")
        elif lo['pct'] <= 20:
            s.append(f"Biggest gap: {SL.get(lo['k'], lo['l'].lower())}, {ordn(max(lo['pct'], 1))} percentile at AFLW level.")
        elif hi['pct'] >= 60:
            s.append(f"Best translating stat: {SL.get(hi['k'], hi['l'].lower())} ({ordn(hi['pct'])} percentile at AFLW level).")
    ch = P['ch']; club = P.get('club_latest')
    if P.get('ret'): s.append(f"Retired from the AFLW{' (' + club + ')' if club else ''} at the end of 2026.")
    elif P['st'] == 'Listed': s.append(f"On {club + chr(39) + 's' if club else 'an AFLW'} list, with a {ch.get('afl', 0):.0f}% chance of AFLW games in 2027.")
    elif P['st'] == 'Delisted':
        held = f", held back by {' and '.join(ch['dn'])}" if ch.get('dn') and ch.get('tier') != 'Shortlist' else ''
        s.append(f"Delisted{' by ' + club if club else ''} at the end of 2026: <b>{ch.get('tier')}</b> on the pick-up board, where her chance would sit {ordn(ch.get('rank', 0))} among {ch.get('of', 0)} non-listed players{held}.")
    elif P['st'] == 'Signed 2027': s.append(f"Signed by {P['signed']} for 2027; the pick-up board had her {ch.get('tier', '')}, {ordn(ch.get('rank', 0))} of {ch.get('of', 0)}.")
    elif ch.get('tier'):
        held = f", held back by {' and '.join(ch['dn'])}" if ch.get('dn') and ch['tier'] != 'Shortlist' else ''
        s.append(f"<b>{ch['tier']}</b> on the pick-up board, {ordn(ch['rank'])} of {ch['of']} non-listed players{held}.")
    return ' '.join(s)


# VFLW 2026 ladder, home and away
g, rr = WW.load_matches('vflw', NOW); rr = rr[~rr['round'].str.contains('Final')]
DISP = {'Box Hill Hawks': 'Box Hill', 'Casey Demons': 'Casey', 'Geelong Cats': 'Geelong', 'North Melbourne Werribee': 'North Melbourne'}
rows = []
for m in rr.itertuples(index=False):
    h, a = DISP.get(m.home, m.home), DISP.get(m.away, m.away)
    rows += [(h, m.hs, m[4], int(m.hs > m[4]) + .5 * (m.hs == m[4])), (a, m[4], m.hs, int(m[4] > m.hs) + .5 * (m.hs == m[4]))]
lad = pd.DataFrame(rows, columns=['t', 'F', 'A', 'W']).groupby('t').sum(); lad['pct'] = 100 * lad.F / lad.A
lad = lad.sort_values(['W', 'pct'], ascending=False); lad['rank'] = range(1, len(lad) + 1)
LAD = {t: dict(rank=int(x['rank']), pct=round(float(x.pct), 1), of=len(lad)) for t, x in lad.iterrows()}

if __name__ == '__main__':
    idx = [i for i in T.index[(T.Season == NOW) & (T.g >= 5)] if T.loc[i, 'pos'] in POS]
    players = [build_player(i) for i in idx]
    meta = dict(med={p: round(MED.get(p, 0), 2) for p in POS}, aflw={p: [round(x, 3) for x in AW26.get(p, [])] for p in POS},
                rates={'all': {t: [int(x['size']), int(x['sum'])] for t, x in RATES.iterrows()}})
    tr = []
    for y, b in BT.groupby('Season'):
        top = b.nsmallest(12, 'rk')
        tr.append(dict(y=int(y), n=int(len(b)), hits=int(top.y.sum()), rows=[dict(n=x.Player, t=x.tf, a=r2(x.Age, 1), rk=int(x.rk), pj=r2(x.pjv), y=int(x.y),
                       nx=later_outcome(x.Player, int(y))) for x in top.itertuples()]))
    # live test: the board trained on 2023-25 ranks every 2026 VFLW player who started 2026 off a list; who has been picked up so far
    L26 = T[(T.Season == NOW) & (T.listed == False) & (T.g >= 5)].dropna(subset=FP).copy()
    L26['p'] = mP.predict_proba(L26[FP])[:, 1]; L26['rk'] = L26.p.rank(ascending=False, method='first').astype(int)
    L26['tier'] = [tier_of(r) for r in L26.rk]
    L26['y'] = [int(bool(r.picked) or nk(r.Player) in SIGN27) for r in L26.itertuples()]
    def how26(r):
        s_ = ls_of(r.Player, NOW)
        if s_ is not None and s_.picked_up:
            m_ = str(s_.how) if isinstance(s_.how, str) and s_.how else 'AFLW games'
            return f"{s_.aflw_club} ({m_.replace('replacement or top-up signing', 'replacement or top-up').replace(' signing', '')})" if isinstance(s_.aflw_club, str) else m_
        if nk(r.Player) in SIGN27: return f"{SIGN27[nk(r.Player)].aflw_club} (2027)"
        return ''
    live = [dict(n=r.Player, t=r.tf, a=r2(r.Age, 1), tier=r.tier, rk=int(r.rk), grp='all', club=how26(r)) for r in L26[L26.y == 1].sort_values('rk').itertuples()]
    lrt = L26.groupby('tier').y.agg(['size', 'sum'])
    meta['live26'] = dict(n=int(len(L26)), picks=int(L26.y.sum()), auc=r2(roc_auc_score(L26.y, L26.p)) if 0 < L26.y.sum() < len(L26) else None,
                          rates={t: [int(x['size']), int(x['sum'])] for t, x in lrt.iterrows()})
    print('live 2026', meta['live26'])
    top = L26.nsmallest(12, 'rk')
    tr.append(dict(y=NOW, n=int(len(L26)), hits=int(top.y.sum()), partial=True, rows=[dict(n=x.Player, t=x.tf, a=r2(x.Age, 1), rk=int(x.rk), pj=r2(x.pjv), y=int(x.y),
                   nx=later_outcome(x.Player, NOW)) for x in top.itertuples()]))
    hb = T[(T.Season < NOW) & (T.g >= 5) & (T.listed != True)].copy(); hb['band'] = [band(x, p) for x, p in zip(hb.pjv, hb.pos)]
    meta['bandrates'] = {b: [int(len(g_)), int(g_.picked.sum())] for b, g_ in hb.groupby('band')}
    def age_band(a): return 'under 20' if a < 20 else '20 to 21' if a < 22 else '22 to 23' if a < 24 else '24 to 25' if a < 26 else '26 to 27' if a < 28 else '28 and over'
    meta['agerates'] = {b: [int(len(g_)), int(g_.picked.sum())] for b, g_ in Pk.groupby(Pk.Age.map(age_band))}
    meta['alrates'] = {('aligned' if k_ else 'standalone'): [int(len(g_)), int(g_.picked.sum())] for k_, g_ in Pk.groupby(Pk.aligned > 0)}
    # who made it: off-list VFLW players 2023 to 2025 who were picked up, matched to 2026 off-list players
    STATS = CORE
    def _pct(df):
        out = pd.DataFrame(index=df.index)
        for (y, p), g_ in df.groupby(['Season', 'pos']):
            ref = g_[g_.g >= 5]
            for s in STATS:
                arr = np.sort(ref[s].dropna().values); v = g_[s].values.astype(float)
                pc = 100 * (np.searchsorted(arr, v, 'left') + np.searchsorted(arr, v, 'right')) / 2 / max(len(arr), 1)
                if s in INV: pc = 100 - pc
                pc[np.isnan(v)] = np.nan; out.loc[g_.index, s] = pc
        return out
    PC = _pct(T)
    def feats(ix):
        d = T.loc[ix]; st_ = PC.loc[ix, STATS].values / 100.0
        return st_, np.column_stack([np.nan_to_num(d.lvl.values, nan=50) / 12, d.Age.values / 1.5, d.g.values / 8, np.nan_to_num(d.tr.values) / 25, d.pjv.values / 0.05])
    def dist(i, J):
        si, oi = feats([i]); sj, oj = feats(J)
        d = (sj - si) ** 2; n_ = np.sum(~np.isnan(d), axis=1)
        style = np.sqrt(np.nansum(d, axis=1) / np.maximum(n_, 1)) / 0.18
        return np.sqrt(style ** 2 + np.sum(np.array([1.0, 1.0, 0.3, 0.5, 1.0]) * (oj - oi) ** 2, axis=1))
    MADE = Pk[Pk.y == 1]
    pos_of = {int(i): k for k, i in enumerate(idx)}
    offl = [int(i) for i in idx if not ST[i][1]]
    made = []
    for j in MADE.index:
        m_ = T.loc[j]; y0 = int(m_.Season)
        same = np.array([i for i in offl if T.loc[i, 'pos'] == m_.pos])
        D = np.nan_to_num(dist(j, same), nan=99) if len(same) else np.array([])
        o = np.argsort(D)[:3]
        gg = aflg_since(m_.Player, y0); ww = sum(AW.get((m_.Player, yy), (0, 0))[1] or 0 for yy in range(y0, NOW + 1))
        lo = later_outcome(m_.Player, y0)
        made.append(dict(n=m_.Player, t=m_.tf, y=y0, a=r2(m_.Age, 1), p=m_.pos, g=int(m_.g), lvl=r2(m_.lvl, 0), pj=r2(m_.pjv),
                         club=(lo or {}).get('club'), ag=int(gg), aw=r2(PER * ww / gg) if gg else None,
                         lk=[dict(i=pos_of[int(same[k_])], s=int(round(100 * np.exp(-D[k_] / 3)))) for k_ in o]))
    meta['made'] = sorted(made, key=lambda x: (-x['y'], -x['ag']))
    meta['track'] = tr; meta['live'] = sorted(live, key=lambda x: x['rk'] or 999)
    meta['name'] = 'VFLW Recruitment Tool'
    meta['acc'] = ACC
    meta['stats'] = dict(pairs=int(NPAIRS), auc_afl=r2(AUC_A), n_afl=int(len(Aa)), auc_pick=r2(AUC_P), n_pick=int(len(Pk)), picks=int(Pk.y.sum()),
                         cand=len(cand), made=len(MADE), calib={k_: r2(v, 3) for k_, v in OFF.items()}, players=len(players),
                         small=sum(p['small'] for p in players))
    st_ = meta['stats']; rt = meta['rates']['all']; pc = lambda r: f"{100 * r[1] / r[0]:.0f}%"
    br = meta['bandrates']; bp = lambda b: f"{100 * br[b][1] / br[b][0]:.0f}%"
    meta['method'] = (
        f"<p><b>Who's in it.</b> Every player with 5+ VFLW games in 2026 ({st_['players']}). Four seasons of VFLW and AFLW data (2023 to 2026) train and test the models. "
        f"Players with under 8 games are flagged as a small sample ({st_['small']} of them). The women's game has fewer seasons and fewer pick-ups than the men's, so every number here comes off a smaller sample than the men's tool.</p>"
        "<p><b>AFLW-equivalent line.</b> Her 2026 numbers, with 2025 at a fifth of the weight, are pulled towards the VFLW average for her position by how few games sit behind them, "
        f"then converted to AFLW level stat by stat. The VFLW season is played before the AFLW season each year, so the conversion is fitted on {st_['pairs']} same-year seasons "
        "where a player had 3+ games at both levels. VFLW 2023 has core stats only, so 2023 projections use the core-stat conversion.</p>"
        "<p><b>Projected AFLW output.</b> The AFLW-equivalent line runs through a stat-to-WAR map fitted on AFLW players 2023 to 2026, on Footy Lab AFLW WAR, and is shown per 10 games "
        "(an AFLW season is about 10 rounds). Players who also played AFLW that year get their real AFLW WAR blended in. Each position gets a small correction from testing. "
        f"Tested on 2023 to 2025, each season projected without seeing it or the next: correlation {ACC['all']:.2f} with next season's AFLW WAR, but across only {ACC['all_n']} players "
        f"with 5+ AFLW games the next year ({ACC['vo_n']} of them VFLW-only). That's too few to say much: use it to sort and shortlist.</p>"
        "<p><b>Output bands.</b> Where her projection would rank among 2026 AFLW players at her position with 5+ games. Best 22: 40th percentile or better. AFL depth: 25th to 40th. "
        f"Fringe: 10th to 25th. Not yet: below the 10th. For VFLW players who started a season off a list, the share picked up that season or the next was {bp('Not yet')}, {bp('Fringe')}, "
        f"{bp('AFL depth')} and {bp('Best 22')} from the lowest band to the highest. AFLW output is bunched close to replacement level, so more VFLW players reach Best 22 than on the men's tool.</p>"
        "<p><b>Pick-up board.</b> For players not on an AFLW list: how likely she is to land on one. A pick-up means an AFLW list spot in the same year (a replacement or mid-season signing, "
        f"since the AFLW season follows the VFLW one) or the next (the draft and off-season signings). Trained on 2023 to 2025 with {st_['picks']} pick-ups among {st_['n_pick']} player-seasons, "
        f"so it's one model for every age rather than the men's split at 20. Out-of-sample AUC {st_['auc_pick']:.2f}. Tiers are by rank: Shortlist (top 20) {pc(rt['Shortlist'])} picked up, "
        f"Watch (21 to 60) {pc(rt['Watch'])}, Long shot {pc(rt['Long shot'])}. The projection used here leaves out any AFLW games that year, which would give the answer away. "
        "Players delisted at the end of 2026 get a read from the same model, placed where their chance would sit among the non-listed players without moving anyone else.</p>"
        f"<p><b>AFLW games chance.</b> For players on a list after the 2026 season: chance of AFLW games in 2027, from projection, VFLW level, age, games and AFLW history. Trained on 2023 to 2025 "
        f"({st_['n_afl']} seasons), out-of-sample AUC {st_['auc_afl']:.2f}.</p>"
        "<p><b>Best club fits.</b> From 2027 list needs read off the AFLW list changes on AFL.com.au (4 and 5 December 2026). Most are low or medium confidence. Each club's top three needs "
        "are matched to positions and weighted by priority and confidence, then adjusted for the player: age against succession needs, readiness against depth needs, inside work where the need names it.</p>"
        f"<p><b>Who made it.</b> The {st_['made']} VFLW players with 5+ games who went from off an AFLW list to on one between 2023 and 2025, each matched to the 2026 players at her position "
        "with the closest VFLW profile: stat shape, VFLW level, age, games, trend and projection. A scouting aid only.</p>"
        "<p><b>List status.</b> Built from public records: AFLW draft pages, supplementary and pre-season drafts, rookie, replacement and top-up signings, trades and delisted free agents "
        "(Wikipedia season pages and AFL.com.au), plus AFLW appearances. A player is on a list at the start of a VFLW season if she was signed for that AFLW season before April, or "
        "was still in the AFLW system from the year before. Signings that never made the public lists can be missed, so a handful of statuses may be wrong. VFLW positions aren't published, so they're estimated from stats.</p>"
        "<p><b>Comparable VFLW players.</b> The eight 2023 to 2025 VFLW seasons most like her 2026, from players at the same position who weren't on an AFLW list at the start of that season, "
        "matched on translated output, VFLW level, age, games and trend. The headline compares how many went on to an AFLW list with the usual rate for players at her position, age and level.</p>"
        "<p><b>WAR.</b> Footy Lab AFLW and VFLW WAR, home and away only, using the VFL WAR formula. 2023 and 2024 are scored with the 2025 to 2026 replacement levels and points per win. "
        "VFLW 2023 lacks some stats, so equity there is estimated from core stats (0.62 R-squared against the full method).</p>"
        "<p><b>Sources.</b> Player stats from Champion Data season files and the AFL match centre via fitzRoy; list history from Wikipedia's AFLW draft and player movement pages and AFL.com.au; "
        "heights from footyinfo; 2027 list changes and club needs from AFL.com.au.</p>")
    json.dump(dict(meta=meta, players=players), open(OUTJ, 'w'), separators=(',', ':'), default=float)
    print(len(players), 'players |', json.dumps(meta['stats']))
    print('bandrates', meta['bandrates'], 'alrates', meta['alrates'])
    print('status', pd.Series([p['st'] for p in players]).value_counts().to_dict())
    for p in sorted([p for p in players if p['ch'].get('tier') == 'Shortlist'], key=lambda p: p['ch']['rank'])[:8]: print(p['ch']['rank'], p['n'], p['t'], p['a'], p['band'], p['pj'])
