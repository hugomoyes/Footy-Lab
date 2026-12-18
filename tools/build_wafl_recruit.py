"""WAFL players for the combined VFL + WAFL Recruitment Tool (Hugo, 17 Dec 2026: 'lets join the wafl and the vfl together to make one
recruitment tool'; 'use the vfl war model for any calculations of war for wafl players').

Usage: build_wafl_recruit.py ROOT OUT_JSON
  ROOT: the project files folder (state-leagues/, raw/, knowledge/ as in the WAFL backtest)

What is the same as the VFL tool: the projection (the live tool's VFL-to-AFL translation, recovered exactly, see wafl_common),
the AFL percentile and bands, the AFL comparisons, club fits, the card layout and the pick-up board's model form (logistic on
projection, league level, age, games, previous listing and club type, split at 20).
What differs, all forced by the WAFL data:
- 2026 WAFL numbers are FootyFacts season totals (finals included), basic stats only: goals, behinds, kicks, handballs, marks,
  hitouts, tackles, inside 50s. A stat missing in 2026 uses the player's 2025 WAFL figure at a fifth of the weight; with no 2025
  figure, the WAFL position average. Cards show only the 2026 stats.
- WAFL WAR is rebuilt with the VFL WAR method (equity estimated from box-score stats) because the WAFL has no Footy Lab WAR.
- The pick-up board and AFL games chance are trained on WAFL 2022 to 2025 (fitzRoy), not VFL; pick-ups are Hugo's checked list.
- 'Comparable players' are WAFL seasons 2022 to 2025."""
import sys, os, json, math, warnings
import numpy as np, pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
from sklearn.metrics import roc_auc_score
warnings.filterwarnings('ignore')
HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.dirname(HERE)
sys.path.insert(0, HERE)
import wafl_common as C, wafl_lines as L, wafl_war as WW
from wafl_common import r2, ordn, pct_of, nk, ALL, POS

ROOT, OUTJ = sys.argv[1].rstrip('/') + '/', sys.argv[2]
SL = ROOT + 'state-leagues/'
NOW = 2026; YRS = [2022, 2023, 2024, 2025, 2026]; ASAT = pd.Timestamp('2026-12-09')
INV = {'FreesAgainst', 'Behinds'}
LOG = []
def log(*a):
    s = ' '.join(str(x) for x in a); print(s); LOG.append(s)

# ---------------- the live VFL tool ----------------
HUB = C.read_hub(os.path.join(REPO, 'vfl-recruitment-tool.html'))
# the page may already hold WAFL players from an earlier combined build: everything below must be fitted on VFL players only
HUB['players'] = [P for P in HUB['players'] if P.get('lg') != 'WAFL']
RAD = C.read_radar(os.path.join(REPO, 'vfl-radar.html'))
D26 = C.read_afl_war26(os.path.join(REPO, 'afl-war.html'))
TR, BMAP, fit, nfit = C.recover(HUB, RAD)
log(f'translation recovered from the live tool: r {fit:.4f} on {nfit} VFL players')
M = HUB['meta']
GROUPS = RAD['groups']
def gkeys(pos, have=ALL): return [(g['group'], s['key'], s['label']) for g in GROUPS[pos] for s in g['stats'] if s['key'] in have]

# ---------------- WAFL season lines ----------------
def tm_name(t): return {'West Coast Eagles': 'West Coast'}.get(t, t)
LN, WM = {}, {}
for y in YRS[:-1]:
    f = SL + f'wafl-data/wafl_player_stats_{y}.csv'
    s = L.season_lines(L.per_match(f)); s['ScoreInvolvementPercentage'] *= C.SI_SCALE; s['team'] = s.team.map(tm_name); s['Season'] = y
    LN[y] = s; WM[y] = WW.matches(f)
    WM[y]['team'] = WM[y].team.map(tm_name)
# 2026: FootyFacts season totals, linked to Champion Data ids through Hugo's 2027 list status sheet
FF = pd.read_csv(SL + 'wafl_2026_footyfacts_totals.csv')
FF['name'] = [f"{p.split(',')[1].strip()} {p.split(',')[0].strip().title()}" if ',' in p else p for p in FF.Player]
ST27 = pd.read_csv(SL + 'wafl_2027_list_status_filled.csv', encoding='utf-8-sig'); ST27['k'] = ST27.name.map(nk)
ST27['team'] = ST27.wafl_club_2026.map(tm_name)
# two different Bailey Banfields (Hugo, 17 Dec): Peel's is Fremantle-listed (CD_I998180, born 1998); Claremont's is the 2005-born non-listed one
# (CD_I1028225). The list sheet gave both rows the Fremantle/Essendon status, so the Claremont row is cleared.
_bp = (ST27.k == 'baileybanfield') & (ST27.team == 'Peel Thunder'); _bc = (ST27.k == 'baileybanfield') & (ST27.team == 'Claremont')
ST27.loc[_bp, 'player_id'] = 'CD_I998180'
ST27.loc[_bc, ['afl_list_2026', 'afl_club_2027']] = np.nan; ST27.loc[_bc, 'status_2027'] = 'Not on an AFL list'
FF['team'] = FF.Team.map(tm_name)
FF = FF.merge(ST27[['k', 'team', 'name', 'player_id']].rename(columns={'name': 'disp'}), on=['k', 'team'], how='left')
log('2026 FootyFacts rows', len(FF), 'linked to the list sheet', int(FF.disp.notna().sum()))
FF['pid'] = FF.player_id.where(FF.player_id.notna(), 'FF_' + FF.k)
g = FF.Games.astype(float)
L26 = pd.DataFrame({'pid': FF.pid, 'name': FF.disp.fillna(FF.name), 'team': FF.team, 'g': g, 'Goals_Avg': FF.G / g, 'Behinds': FF.B / g,
                    'Kicks': FF.K / g, 'Handballs': FF.HB / g, 'Disposals': FF.D / g, 'Marks': FF.M / g, 'Hitouts': FF.HO / g,
                    'Tackles': FF['T'] / g, 'Inside50s': FF.I50 / g, 'KickPercentage': 100 * FF.K / FF.D.replace(0, np.nan), 'Season': NOW})
for s in ALL:
    if s not in L26: L26[s] = np.nan
# clearances from footyinfo's 2026 totals (Hugo, 17 Dec), matched by name and club
FI = pd.read_csv(SL + 'footyinfo_wafl_player_stats_2026_totals.csv'); FI['k'] = FI.Player.map(nk)
FI['team'] = FI.Team.map(lambda t: {'Peel': 'Peel Thunder'}.get(t, tm_name(t)))
_cl = {(k, t): c for k, t, c in zip(FI.k, FI.team, FI.Clearances)}
L26['TotalClearances'] = [(_cl.get((k, t), np.nan)) / gg for k, t, gg in zip(FF.k, FF.team, g)]
log('2026 clearances matched from footyinfo:', int(L26.TotalClearances.notna().sum()), 'of', len(L26))
# contested and uncontested possessions, contested marks and frees from footyinfo's 2026 totals (Hugo, 18 Dec; state-leagues/
# footyinfo_wafl_2026_extra_stats_filled.csv), per game on that file's own games. Intercepts, rebound 50s, tackles inside 50, score
# involvements and effective disposals stay blank there, so those still come from 2025 or the position average.
_xf = SL + 'footyinfo_wafl_2026_extra_stats_filled.csv'
if os.path.exists(_xf):
    XS = pd.read_csv(_xf, encoding='utf-8-sig'); XS['k'] = XS.Player.map(nk)
    XS['team'] = XS.Team.map(lambda t: {'Peel': 'Peel Thunder'}.get(t, tm_name(t)))
    XS = XS.drop_duplicates(['k', 'team']).set_index(['k', 'team'])
    for col, key in (('contested_possessions', 'ContestedPossessions'), ('uncontested_possessions', 'UncontestedPossessions'),
                     ('contested_marks', 'ContestedMarks'), ('frees_for', 'FreesFor'), ('frees_against', 'FreesAgainst')):
        L26[key] = [XS.at[(k, t), col] / XS.at[(k, t), 'Games'] if (k, t) in XS.index and pd.notna(XS.at[(k, t), col]) and XS.at[(k, t), 'Games'] > 0 else np.nan
                    for k, t in zip(FF.k, FF.team)]
    L26['ContestedPossessionRate'] = 100 * L26.ContestedPossessions / (L26.ContestedPossessions + L26.UncontestedPossessions).replace(0, np.nan)
    log('2026 extra stats matched from footyinfo:', int(L26.ContestedPossessions.notna().sum()), 'of', len(L26))
LN[NOW] = L26
LN = {y: d.drop_duplicates('pid').set_index('pid', drop=False) for y, d in LN.items()}

# ---------------- people: birth dates, heights, AFL lists ----------------
WD = pd.read_csv(SL + 'backtest-pulls/wafl_player_details_2012_2025.csv')
AD = pd.read_csv(SL + 'backtest-pulls/afl_player_details_2012_2026.csv')
FOUND = pd.read_csv(SL + 'wafl_players_dob_found.csv')
DOB, HT = {}, {}
for d in (WD.sort_values('season'), AD.sort_values('season')):
    for r in d.itertuples():
        if isinstance(r.dateOfBirth, str) and r.dateOfBirth[:4].isdigit(): DOB[r.providerId] = r.dateOfBirth[:10]
        if pd.notna(r.heightInCm) and r.heightInCm > 150: HT[r.providerId] = int(r.heightInCm)
NDOB, NHT = {}, {}
for r in FOUND.itertuples():
    k = (nk(r.name), r.player_id if isinstance(r.player_id, str) else None)
    if isinstance(r.dob, str): NDOB[k] = r.dob[:10]
    if pd.notna(r.h): NHT[k] = int(r.h)
def dob_of(pid, name):
    if pid in DOB: return DOB[pid]
    return NDOB.get((nk(name), pid if str(pid).startswith('CD_') else None)) or NDOB.get((nk(name), None))
def ht_of(pid, name):
    if pid in HT: return HT[pid]
    return NHT.get((nk(name), pid if str(pid).startswith('CD_') else None)) or NHT.get((nk(name), None))
LISTED = set(zip(AD.providerId, AD.season))
AFLCLUB = {(r.providerId, r.season): r.team for r in AD.itertuples()}
DTYPE = {'nationalDraft': 'National Draft', 'rookieElevation': 'Rookie Elevation', 'fatherSon': 'Father/Son', 'preseason': 'Pre-Season Draft',
         'Pre-Season': 'Pre-Season Draft', 'zone': 'Zone selection', 'Zone': 'Zone selection', 'other': None, 'Other': None}
def drafted(pid):
    d = AD[(AD.providerId == pid) & AD.draftYear.notna()].sort_values('season')
    if not len(d): return None
    r = d.iloc[-1]; ty = DTYPE.get(r.draftType, r.draftType)
    if not ty: return None
    pk = f', pick {int(r.draftPosition)}' if pd.notna(r.draftPosition) and str(r.draftPosition).replace('.', '').isdigit() else ''
    return f'{int(float(r.draftYear))} {ty}{pk}'

# AFL games and WAR by season (fitzRoy ids; Footy Lab WAR v37 for 2025 and 2026 where published)
AG = {}
for y in range(2021, NOW + 1):
    a = pd.read_csv(ROOT + f'raw/aflm_{y}_player_stats.csv', low_memory=False, usecols=['providerId', 'player.player.player.playerId', 'team.name'])
    for (pid, t), n in a.groupby(['player.player.player.playerId', 'team.name']).providerId.nunique().items():
        g0 = AG.get((pid, y), (0, None)); AG[(pid, y)] = (g0[0] + int(n), t)
AWAR = {}
for y in (2025, 2026):
    f = ROOT + f'knowledge/Footy Lab/vfl-projections/work/afl_war_{y}.csv'
    if os.path.exists(f):
        w = pd.read_csv(f); nc = 'Player' if 'Player' in w else w.columns[0]
        wc = 'WAR' if 'WAR' in w else [c for c in w.columns if 'war' in c.lower()][0]
        for r in w.itertuples(): AWAR[(nk(getattr(r, nc)), y)] = float(getattr(r, wc))
for d in D26: AWAR[(nk(d['n']), NOW)] = float(d['war'])
NAME_OF = {}
for y, d in LN.items():
    for pid, n in zip(d.pid, d.name): NAME_OF[pid] = n
def afl_games(pid, y): return AG.get((pid, y), (0, None))[0]
def afl_war(pid, y): return AWAR.get((nk(NAME_OF.get(pid, '')), y))

# ---------------- positions (trained on the live tool's VFL 2026 positions) ----------------
BASIC = ['Goals_Avg', 'Behinds', 'Kicks', 'Handballs', 'Marks', 'Hitouts', 'Tackles', 'Inside50s']
FULLP = BASIC + ['Rebound50s', 'FreesFor', 'FreesAgainst', 'ContestedPossessions', 'UncontestedPossessions', 'ContestedMarks', 'Intercepts',
                 'TacklesInside50', 'TotalClearances', 'ScoreInvolvementPercentage']
hubk = {nk(p['n']): p for p in HUB['players']}
V26 = L.season_lines(L.per_match(ROOT + 'raw/vfl_2026_player_stats.csv')); V26['ScoreInvolvementPercentage'] *= C.SI_SCALE
V26['k'] = V26.name.map(nk); V26['pos'] = V26.k.map(lambda k: hubk[k]['p'] if k in hubk else None)
V26['h'] = V26.k.map(lambda k: float(hubk[k]['prof']['h']) if k in hubk and hubk[k]['prof'].get('h') else np.nan)
V26 = V26.dropna(subset=['pos'])
def clf(cols):
    d = V26.dropna(subset=['h']) if 'h' in cols else V26
    return make_pipeline(StandardScaler(), LogisticRegression(max_iter=3000)).fit(d[cols].fillna(0), d.pos)
PM = {'basic': clf(BASIC), 'basic_h': clf(BASIC + ['h']), 'full': clf(FULLP), 'full_h': clf(FULLP + ['h'])}
def pos_probs(row, h):
    full = pd.notna(row.get('ContestedPossessions', np.nan)) and row.get('full_g', 0) >= 0.6 * row['g']
    cols = FULLP if full else BASIC; key = ('full' if full else 'basic') + ('_h' if h else '')
    x = pd.DataFrame([[row.get(c, np.nan) for c in cols] + ([h] if h else [])], columns=cols + (['h'] if h else [])).fillna(0)
    m = PM[key]; return dict(zip(m.classes_, m.predict_proba(x)[0]))
POSD = {}; POSP = {}
for y in YRS:
    for pid, r in LN[y].iterrows():
        h = ht_of(pid, r['name']); pr = pos_probs(r.to_dict(), h)
        # positions come from each season's own stats (Hugo, 17 Dec: 2026 positions from 2026); no blend with 2025
        POSD[(pid, y)] = max(pr, key=pr.get)
        if y == NOW: POSP[pid] = pr
# Hugo's 2026 position checks win over the stats read (state-leagues/wafl_positions_to_check_2026.csv, column position_2026_hugo)
_pc = SL + 'wafl_positions_to_check_2026.csv'
if os.path.exists(_pc):
    for r_ in pd.read_csv(_pc, encoding='utf-8-sig').itertuples():
        v = getattr(r_, 'position_2026_hugo', None)
        if isinstance(v, str) and v.strip():
            hit = [pid for pid, nm in zip(LN[NOW].index, LN[NOW]['name']) if nk(nm) == nk(r_.name)]
            for pid in hit:
                vv = v.strip()
                if vv == 'Gen. Forward/Midfielder': vv = 'Mid-Forward'                      # the tool's own mid-forward class
                elif vv == 'Utility': continue                                              # no single role: keep the 2026 stats read
                elif '/' in vv:                                                             # two roles: the one his 2026 stats favour
                    a_, b_ = vv.split('/'); b_ = b_ if b_ in POSP[pid] else a_.split()[0] + ' ' + b_
                    vv = max([a_, b_], key=lambda q: POSP[pid].get(q, 0))
                POSD[(pid, NOW)] = vv
                log(f'2026 position (Hugo): {r_.name} -> {v.strip()} = {vv}')
            if not hit: log(f'2026 position (Hugo): {r_.name} NOT FOUND')
for y in YRS: LN[y]['pos'] = [POSD[(p, y)] for p in LN[y].pid]
pd.DataFrame([dict(pid=k, name=LN[NOW].loc[k, 'name'], **v) for k, v in POSP.items()]).to_csv(os.path.join(os.path.dirname(OUTJ) or '.', 'wafl_pos_probs_2026.csv'), index=False)

# ---------------- WAFL WAR (VFL WAR method) ----------------
EQM, neq = WW.equity_models(ROOT)
log('equity maps (AFL 2024-25, n=%d): ' % neq + ', '.join(f'{k} r {v[1]}' for k, v in EQM.items()))
WR = []
for y in YRS[:-1]:
    S = WW.seasons(WM[y]); S = WW.value(S, EQM); mg = WW.margins(WM[y])
    S = WW.adjust(S, mg.marg.to_dict()); S['Season'] = y; WR.append(S)
    if y == YRS[0]: MG = [mg.assign(Season=y)]
    else: MG.append(mg.assign(Season=y))
MG = pd.concat(MG)
PPW = float((MG.marg ** 2).sum() / (MG.marg * (MG.wins - MG.played / 2)).sum())
LAD = pd.read_csv(SL + 'wafl_2026_ladder_filled.csv'); LAD['team'] = LAD.club.map(tm_name)
F26 = pd.DataFrame({'pid': L26.pid, 'team': L26.team, 'games': L26.g, 'name': L26.name, 'full_games': 0,
                    'G': FF.G / g, 'B': FF.B / g, 'K': FF.K / g, 'HB': FF.HB / g, 'M': FF.M / g, 'T': FF['T'] / g, 'I50': FF.I50 / g, 'HO': FF.HO / g})
F26 = WW.value(F26, EQM, 'basic'); F26 = WW.adjust(F26, dict(zip(LAD.team, LAD.points_for - LAD.points_against))); F26['Season'] = NOW
WR.append(F26)
WR = pd.concat(WR, ignore_index=True)
WR['pos'] = [POSD.get((p, y), 'Midfielder') for p, y in zip(WR.pid, WR.Season)]
WR['listed'] = [(p, y) in LISTED for p, y in zip(WR.pid, WR.Season)]
WR['rk'] = WR.groupby(['Season', 'team']).games.rank(ascending=False, method='first')
pool = WR[(WR.Season < NOW) & (WR.rk > 20) & ~WR.listed]
RPL = {p: float(np.average(x.V + x.Tadj, weights=x.games)) for p, x in pool.groupby('pos')}
# no Mid-Forward reaches the replacement pool (few WAFL players are read or set as one), so the role sits halfway
# between the two it combines; without this their WAR came out blank, summed to 0 and tied at the 50th percentile
if 'Mid-Forward' not in RPL: RPL['Mid-Forward'] = (RPL['Gen. Forward'] + RPL['Midfielder']) / 2
missing = sorted(set(WR.pos) - set(RPL))
if missing: raise SystemExit(f'no WAFL replacement level for {missing}')
WR['WAR'] = (WR.V + WR.Tadj - WR.pos.map(RPL)) * WR.games / PPW
if WR.WAR.isna().any(): raise SystemExit(f'blank WAFL WAR for {int(WR.WAR.isna().sum())} player-seasons')
log('WAFL points per win', round(PPW, 1), '| replacement', {k: round(v, 2) for k, v in RPL.items()})
cw = WR[WR.Season < NOW].groupby(['Season', 'team']).WAR.sum().reset_index().merge(MG, on=['Season', 'team'])
log('club WAR v win rate 2022-25: r', round(float(np.corrcoef(cw.WAR, cw.wins / cw.played)[0, 1]), 3))
c26 = WR[WR.Season == NOW].groupby('team').WAR.sum().reindex(LAD.team)
log('club WAR v win rate 2026 (FootyFacts basic stats): r', round(float(np.corrcoef(c26.values, (LAD.wins / LAD.played).values)[0, 1]), 3))
WA = WR.groupby(['pid', 'Season']).agg(WAR=('WAR', 'sum'), wg=('games', 'sum')).reset_index()
WARK = {(r.pid, r.Season): (r.WAR, r.wg) for r in WA.itertuples()}
for y in YRS:
    d = LN[y]; d['WAR'] = [WARK.get((p, y), (np.nan, 0))[0] for p in d.pid]
    d['wpg'] = d.WAR / d.pid.map(lambda p: WARK.get((p, y), (np.nan, 0))[1] or np.nan)
    d['lvl'] = np.nan
    for p, gg in d[d.g >= 5].groupby('pos'):
        arr = np.sort(gg.wpg.dropna().values); d.loc[gg.index, 'lvl'] = [pct_of(arr, x) for x in gg.wpg]
# year-to-year stability of WAR per game (8+ games both years), the backtest's test 2
st = []
for y in YRS[:-1]:
    a = LN[y][LN[y].g >= 8]; b = LN[y + 1][LN[y + 1].g >= 8]; j = a[['wpg']].join(b[['wpg']], rsuffix='_n', how='inner'); st.append(j)
st = pd.concat(st); log('WAR per game, year to year (8+ games both): r', round(float(np.corrcoef(st.wpg, st.wpg_n)[0, 1]), 3), 'n', len(st))

# ---------------- projections (the live tool's VFL translation) ----------------
MU = {y: C.pos_means(LN[y]) for y in YRS}
def mu_fill(y, p):
    """position averages with stats a season lacks taken from the nearest WAFL season that has them"""
    out = dict(MU[y].get(p, {}))
    for yy in sorted(YRS, key=lambda z: (abs(z - y), -z)):
        for s in ALL:
            if pd.isna(out.get(s, np.nan)) and pd.notna(MU[yy].get(p, {}).get(s, np.nan)): out[s] = MU[yy][p][s]
    return out
PJ, EQ, GEFF, AFLW = {}, {}, {}, {}
for y in YRS:
    for pid, r in LN[y].iterrows():
        prev = LN[y - 1].loc[pid].to_dict() if (y - 1) in LN and pid in LN[y - 1].index else None
        line, gs = C.combined(r.to_dict(), prev, fill_prev=True)
        mu = mu_fill(y, r.pos); pl = C.pulled(line, gs, mu); pl = {s: (mu[s] if pd.isna(x) else x) for s, x in pl.items()}
        pj = C.pj_of(pl, r.pos, BMAP); geff = r.g + (C.PRIOR * prev['g'] if prev is not None else 0)
        ag = afl_games(pid, y); aw = afl_war(pid, y); wa = 0.0
        PJ[(pid, y)] = pj          # WAFL-only projection (the pick-up model uses this, as the VFL tool's does)
        if y == NOW and ag >= 1 and aw is not None:
            wa = ag / (ag + geff); pj = wa * 20 * aw / ag + (1 - wa) * pj
        AFLW[(pid, y)] = pj; EQ[(pid, y)] = C.eq_of(pl, TR); GEFF[(pid, y)] = geff
for y in YRS:
    LN[y]['pjv'] = [PJ[(p, y)] for p in LN[y].pid]; LN[y]['pj'] = [AFLW[(p, y)] for p in LN[y].pid]

# ---------------- table of WAFL seasons ----------------
rows = []
for y in YRS:
    for pid, r in LN[y].iterrows():
        dob = dob_of(pid, r['name'])
        age = (pd.Timestamp(f'{y}-10-01') - pd.Timestamp(dob)).days / 365.25 if dob else np.nan
        rows.append(dict(pid=pid, Player=r['name'], Season=y, Team=r.team, g=int(r.g), pos=r.pos, WAR=r.WAR, wpg=r.wpg, lvl=r.lvl, pj=r.pj, pjv=r.pjv,
                         Age=age, listed=(pid, y) in LISTED, prev_listed=any((pid, yy) in LISTED for yy in range(2012, y)),
                         aflnow=afl_games(pid, y), nx=afl_games(pid, y + 1), prev_afl=sum(afl_games(pid, yy) for yy in range(2021, y)) > 0))
T = pd.DataFrame(rows)
T['age2'] = (T.Age - 23) ** 2; T['lg'] = np.log(T.g); T['playedafl'] = (T.aflnow > 0).astype(float); T['prev_afl'] = T.prev_afl.astype(float)
T['aligned'] = T.Team.isin(['West Coast', 'Peel Thunder']).astype(float)   # West Coast's own side; Peel Thunder is Fremantle's partner club
T['prev_listed_f'] = T.prev_listed.astype(float); T['w20'] = 20 * T.wpg
T[T.Age.isna()][['pid','Player','Season','Team','g']].to_csv('/tmp/out/noage.csv',index=False)
log('WAFL seasons:', T.groupby('Season').size().to_dict(), '| missing ages', int(T.Age.isna().sum()))

# pick-ups: Hugo's checked list (16-17 Dec). A row counts for the WAFL season the move followed; a rookie draft years later
# (Steely Green 2026 off his 2022 row, Jaren Carr 2026 off 2024) doesn't count for the old season; Kentfield is 2024 mid-season.
PK = pd.read_csv(SL + '74825686-wafl_pickups_checked_filled.csv', encoding='utf-8-sig')
PK = PK[(PK.draft_year - PK.season) <= 1]
succ = {}
for pid, gg in PK.groupby('player_id'):
    y = int(gg.season.max()); dy = int(gg.draft_year.max())
    if 'Mid-Season' in str(gg.draft_type.iloc[-1]) and dy > y and ((T.pid == pid) & (T.Season == dy)).any(): y = dy
    succ[pid] = (y, 'mid' in str(gg[gg.season == gg.season.max()].kind.iloc[0]))
T['y'] = [1 if succ.get(p, (None,))[0] == s else 0 for p, s in zip(T.pid, T.Season)]
T['mid'] = [bool(succ.get(p, (None, False))[1]) and succ[p][0] == s for p, s in zip(T.pid, T.Season)]
T.loc[T.mid, 'listed'] = False   # picked up during that season: off a list when it began
log('pick-ups placed on WAFL seasons:', int(T.y.sum()), 'of', len(succ), T[T.y == 1].groupby('Season').size().to_dict())
missing_pk = [p for p in succ if not ((T.pid == p) & (T.Season == succ[p][0])).any()]
if missing_pk: log('pick-ups with no WAFL row that season:', missing_pk)

# ---------------- models ----------------
def lr(): return make_pipeline(StandardScaler(), LogisticRegression(C=0.5, max_iter=2000))
FO = ['pjv', 'lvl', 'Age', 'age2', 'lg', 'prev_listed_f', 'aligned']
FU = ['pjv', 'lvl', 'Age', 'lg', 'aligned']
FB = ['w20', 'Age', 'age2']
Pk = T[(T.Season < NOW) & ~T.listed & (T.g >= 5)].dropna(subset=['Age', 'lvl']).copy()
log('pick-up pool 2022-25 (5+ games, off a list):', len(Pk), 'pick-ups', int(Pk.y.sum()), '| under 20', int(Pk[Pk.Age < 20].y.sum()), 'of', int((Pk.Age < 20).sum()))
# test 4 (spec, 16 Dec): walk forward, predict 2024 from 2022-23 and 2025 from 2022-24; model v WAFL WAR + age alone
def walk(df, feats):
    out = []
    for y in (2024, 2025):
        tr, te = df[df.Season < y], df[df.Season == y]
        if tr.y.sum() < 3: continue
        out.append(te.assign(p=lr().fit(tr[feats], tr.y).predict_proba(te[feats])[:, 1]))
    return pd.concat(out)
def split_walk(df, base=False):
    parts = []
    for lab, f, m in (('u20', FU, df.Age < 20), ('o20', FO, df.Age >= 20)):
        parts.append(walk(df[m], FB if base else f).assign(grp=lab))
    return pd.concat(parts)
WF = split_walk(Pk); WB = split_walk(Pk, base=True)
auc_m, auc_b = roc_auc_score(WF.y, WF.p), roc_auc_score(WB.y, WB.p)
TEST4 = dict(auc_model=round(auc_m, 3), auc_base=round(auc_b, 3), n=int(len(WF)), events=int(WF.y.sum()),
             by_grp={g: dict(model=round(roc_auc_score(a.y, a.p), 3), base=round(roc_auc_score(b.y, b.p), 3), n=int(len(a)), events=int(a.y.sum()))
                     for (g, a), (_, b) in zip(WF.groupby('grp'), WB.groupby('grp')) if a.y.nunique() > 1})
TEST4['pass'] = bool(auc_m > auc_b)
log('TEST 4 pick-up AUC, walk-forward 2024-25: model', TEST4['auc_model'], 'v WAR + age', TEST4['auc_base'], TEST4)

# AFL games chance for players on a list (WAFL 2022-25 rows)
FA = ['pj', 'lvl', 'Age', 'age2', 'lg', 'playedafl', 'prev_afl']
Aa = T[(T.Season < NOW) & T.listed & (T.g >= 5)].dropna(subset=['Age', 'lvl']).copy(); Aa['ya'] = (Aa.nx > 0).astype(int)
cvA = pd.concat([Aa[Aa.Season == y].assign(p=lr().fit(Aa[Aa.Season != y][FA], Aa[Aa.Season != y].ya).predict_proba(Aa[Aa.Season == y][FA])[:, 1])
                 for y in sorted(Aa.Season.unique())])
AUC_A = round(roc_auc_score(cvA.ya, cvA.p), 3); mA = lr().fit(Aa[FA], Aa.ya)
log('AFL games chance (listed WAFL players, leave-one-season-out): AUC', AUC_A, 'n', len(Aa), 'with AFL games next season', int(Aa.ya.sum()))

# pick-up board for 2026
VFLPOOL = {'u20': sum(1 for p in HUB['players'] if p['ch'].get('grp') == 'under 20' and not p['ch'].get('delisted')),
           'o20': sum(1 for p in HUB['players'] if p['ch'].get('grp') == '20 and over' and not p['ch'].get('delisted'))}
N = T[T.Season == NOW].copy()
MODELS = {}
for lab, f, m in (('u20', FU, Pk.Age < 20), ('o20', FO, Pk.Age >= 20)): MODELS[lab] = (lr().fit(Pk[m][f], Pk[m].y), f)
RETIRED27 = {(k, tm) for k, tm, t in zip(ST27.k, ST27.team, ST27.status_2027.astype(str)) if t.strip().lower() == 'retired'}
cand = N[~N.listed & (N.g >= 5) & ~pd.Series([(nk(a), b) in RETIRED27 for a, b in zip(N.Player, N.Team)], index=N.index)].copy();   # retired players come off the board, as on the VFL board
cand['grp'] = np.where(cand.Age < 20, 'u20', 'o20')
for lab, (m, f) in MODELS.items():
    k = cand.grp == lab
    if k.any(): cand.loc[k, 'pp'] = m.predict_proba(cand.loc[k, f].fillna(cand[f].median()))[:, 1]
cand['rk'] = cand.groupby('grp').pp.rank(ascending=False, method='first').astype(int)
CUTS = {}
for lab, vc in (('o20', (25, 75)), ('u20', (8, 20))):
    n = int((cand.grp == lab).sum()); CUTS[lab] = (max(1, round(vc[0] * n / VFLPOOL[lab])), max(2, round(vc[1] * n / VFLPOOL[lab])))
def tier_of(rk, lab):
    a, b = CUTS[lab]; return 'Shortlist' if rk <= a else 'Watch' if rk <= b else 'Long shot'
cand['tier'] = [tier_of(r, g) for r, g in zip(cand.rk, cand.grp)]
log('WAFL tier cut-offs, scaled to pool size against the VFL board:', CUTS, {g: int((cand.grp == g).sum()) for g in CUTS})
# historical tier rates on the walk-forward board, same cut-offs scaled to each season's pool
WF['rk'] = WF.groupby(['grp', 'Season']).p.rank(ascending=False, method='first')
WF['n'] = WF.groupby(['grp', 'Season']).p.transform('size')
def tier_hist(r):
    vc = (25, 75) if r.grp == 'o20' else (8, 20); a = max(1, round(vc[0] * r.n / VFLPOOL[r.grp])); b = max(2, round(vc[1] * r.n / VFLPOOL[r.grp]))
    return 'Shortlist' if r.rk <= a else 'Watch' if r.rk <= b else 'Long shot'
WF['tier'] = [tier_hist(r) for r in WF.itertuples()]
RATES = {g: {t: [int(len(x)), int(x.y.sum())] for t, x in a.groupby('tier')} for g, a in WF.groupby('grp')}
log('walk-forward tier rates (2024-25):', RATES)
WORDS = {'pjv': 'projected AFL output', 'lvl': 'WAFL level', 'age': 'age', 'lg': 'games played', 'prev_listed_f': 'been on a list before', 'aligned': 'club type'}
def why(i, lab, x=None):
    m, f = MODELS[lab]; x = cand.loc[[i], f] if x is None else x
    z = (x.astype(float).values[0] - m[0].mean_) / m[0].scale_ * m[1].coef_[0]
    c = dict(zip(f, z)); c['age'] = c.pop('Age', 0) + c.pop('age2', 0)
    return {WORDS[k]: round(float(v), 2) for k, v in c.items()}
N['p_afl'] = mA.predict_proba(N[FA].fillna(N[FA].median()))[:, 1]

# ---------------- 2027 list status (Hugo's sheet, 17 Dec) ----------------
ST27['team'] = ST27.wafl_club_2026.map(tm_name)
STK = {(r.k, r.team): r for r in ST27.itertuples()}
CLUBSHORT = {'West Coast Eagles': 'West Coast', 'Brisbane Lions': 'Brisbane', 'Gold Coast SUNS': 'Gold Coast', 'GWS GIANTS': 'Greater Western Sydney',
             'Geelong Cats': 'Geelong', 'Sydney Swans': 'Sydney', 'Adelaide Crows': 'Adelaide'}
def short(c): return None if not isinstance(c, str) else CLUBSHORT.get(c.strip(), c.strip())
def status(r):
    s = STK.get((nk(r.Player), r.Team)); listed = bool(r.listed) or (s is not None and isinstance(s.afl_list_2026, str))
    club26 = short(s.afl_list_2026) if s is not None and isinstance(s.afl_list_2026, str) else short(AFLCLUB.get((r.pid, NOW)))
    txt = str(s.status_2027) if s is not None else ''; c27 = short(s.afl_club_2027) if s is not None and isinstance(s.afl_club_2027, str) else None
    retired = txt.strip().lower() == 'retired'
    if listed:
        if retired: return 'Retired', True, None, club26
        if txt.startswith('No longer on'): return 'Delisted', True, None, club26
        if c27 and club26 and c27 != club26: return 'Re-signed 2027', True, c27, club26
        return 'Listed', True, None, club26
    if retired: return 'Retired', False, None, None
    if c27: return 'Signed 2027', False, c27, None
    return ('Previously listed' if r.prev_listed else 'Never listed'), False, None, None

# ---------------- AFL pools, comps, needs ----------------
A26 = C.radar_lines(RAD, 'afl'); A26 = A26[(A26.y == NOW) & (A26.g >= 5)]
APOOL = C.radar_lines(RAD, 'afl'); APOOL = APOOL[APOOL.g >= 5]
W20 = {d['n']: (20 * d['war'] / d['g'], d['g'], d['t']) for d in D26 if d['g'] >= 5}
W26T = pd.DataFrame([dict(n=d['n'], t=d['t'], p=d['p'], w20=20 * d['war'] / d['g']) for d in D26 if d['g'] >= 5])
def sorted_cols(df, keys): return {k: np.sort(df[k].dropna().values.astype(float)) for k in keys if k in df}
def pct_matrix(df, keys, ref):
    Mx = np.full((len(df), len(keys)), np.nan)
    for j, k in enumerate(keys):
        arr = ref[k]; v = df[k].values.astype(float)
        p = 100 * (np.searchsorted(arr, v, 'left') + np.searchsorted(arr, v, 'right')) / 2 / max(len(arr), 1)
        Mx[:, j] = 100 - p if k in INV else p; Mx[np.isnan(v), j] = np.nan
    return Mx
def rms_sim(vec, Mx):
    d = (Mx - vec) ** 2; n = np.sum(~np.isnan(d), axis=1); return 100 - np.sqrt(np.nansum(d, axis=1) / np.maximum(n, 1))
HAVE26 = [s for s in ALL if L26[s].notna().any()]
AP = {}
for p in POS:
    pl_ = A26[A26.pos == p].reset_index(drop=True); keys = [k for _, k, _ in gkeys(p, HAVE26)]
    ref = sorted_cols(pl_, keys); AP[p] = dict(pool=pl_, keys=keys, ref=ref, M=pct_matrix(pl_, keys, ref))
CORE = ['Disposals', 'Kicks', 'Handballs', 'Marks', 'Inside50s', 'Rebound50s', 'TotalClearances', 'Tackles', 'Goals_Avg', 'Behinds', 'Hitouts', 'FreesFor', 'FreesAgainst', 'KickPercentage']
CK = {p: [k for k in CORE if (k != 'Hitouts' or p == 'Ruck') and k in APOOL and k in TR] for p in POS}
APC = {p: sorted_cols(APOOL[APOOL.pos == p], CK[p]) for p in POS}
key = {(r.pid, r.Season): r for r in T.itertuples()}
def trend(pid, y):
    a = key.get((pid, y)); b = key.get((pid, y - 1))
    return np.nan if a is None or b is None or pd.isna(a.lvl) or pd.isna(b.lvl) else a.lvl - b.lvl
T['tr'] = [trend(p, y) for p, y in zip(T.pid, T.Season)]
def later_outcome(pid, y):
    for yy in range(y + 1, NOW + 1):
        g0, t0 = AG.get((pid, yy), (0, None))
        if g0 > 0: return dict(kind='afl', y=yy, club=short(t0))
    for yy in range(y + 1, NOW + 1):
        if (pid, yy) in LISTED: return dict(kind='list', y=yy, club=short(AFLCLUB.get((pid, yy))))
    if pid in succ and succ[pid][0] == y: return dict(kind='list', y=y if succ[pid][1] else y + 1, club=None)
    return None
LC = {}
def later_cached(pid, y):
    if (pid, y) not in LC: LC[(pid, y)] = later_outcome(pid, y)
    return LC[(pid, y)]
def aflg_since(pid, y): return int(sum(afl_games(pid, yy) for yy in range(y + 1, NOW + 1)))
Cn = T[(T.Season < NOW) & (T.aflnow == 0) & (T.g >= 5) & ~T.listed].dropna(subset=['Age']).copy()
CV = {}
for p in POS:
    c = Cn[Cn.pos == p]
    if len(c): CV[p] = (c, pct_matrix(pd.DataFrame([EQ[(a, b)] for a, b in zip(c.pid, c.Season)], index=c.index), CK[p], APC[p]))
# club needs: Hugo's AFL 2027 club list needs sheet (the same needs the VFL cards use; positional needs are analyst inferences)
NEEDS = {}
for _, r_ in pd.read_csv(SL + 'afl_club_list_needs_2027.csv', encoding='utf-8-sig').iterrows():
    NEEDS[r_.club] = {k: (r_[f'priority_need_{k}'], r_.priority_confidence) for k in (1, 2, 3) if pd.notna(r_[f'priority_need_{k}'])}
log(f'club needs: {len(NEEDS)} clubs from afl_club_list_needs_2027.csv')
MAPN = [('ruck', ['Ruck']), ('key defen', ['Key Defender']), ('key forward', ['Key Forward']), ('small forward', ['Gen. Forward', 'Mid-Forward']),
        ('wing/forward', ['Gen. Forward', 'Mid-Forward']), ('forward-line', ['Gen. Forward', 'Key Forward', 'Mid-Forward']), ('forward depth', ['Gen. Forward', 'Key Forward', 'Mid-Forward']),
        ('midfield', ['Midfielder', 'Mid-Forward']), ('defensive depth', ['Gen. Defender', 'Key Defender'])]
SPECIAL = {'young list succession': 'young', 'experienced leadership': 'experienced'}
RANKW = {1: 3.0, 2: 2.0, 3: 1.0}; CONF = {'High': 1.0, 'Medium': 0.75, 'Low': 0.5}
def positions_for(need):
    n = need.lower()
    for k, ps in MAPN:
        if k in n: return ps
    return []
def fits(pos, age, band, sty):
    def sp(*ks):
        v = [sty[x] for x in ks if sty.get(x) is not None]; return sum(v) / len(v) if v else None
    out = []
    for club, nd in NEEDS.items():
        best = None
        for i, (need, conf) in sorted(nd.items()):
            nl = need.lower(); ps = positions_for(need); s = 0; wy = []
            if pos in ps: s = RANKW[i] * (1.0 if ps[0] == pos else 0.6)
            spc = SPECIAL.get(nl)
            if spc == 'young' and age < 23: s = RANKW[i] * 0.5; wy.append(f'at {int(age)} he suits a younger list')
            if spc == 'experienced' and age >= 25: s = RANKW[i] * 0.5; wy.append(f'at {int(age)} he adds experience')
            if s and pos in ps:
                if 'succession' in nl:
                    if age < 24: s *= 1.2; wy.append(f'at {int(age)} he fits a succession need')
                    elif age >= 27: s *= 0.6; wy.append(f'at {int(age)} he is older than a succession need suggests')
                if 'experienced' in nl or 'replacement' in nl:
                    if age >= 24 and band in ('AFL ready', 'Depth'): s *= 1.2; wy.append('ready-made output suits it')
                    elif age < 23: s *= 0.6; wy.append(f'at {int(age)} he is young for it')
                if 'depth' in nl and spc is None:
                    if band in ('AFL ready', 'Depth'): s *= 1.15; wy.append('projects at AFL level now')
                    elif band == 'Not yet': s *= 0.7; wy.append('projection is short of AFL level')
                if 'inside' in nl:
                    v = sp('ContestedPossessions', 'TotalClearances')
                    if v is not None and v >= 60: s *= 1.25; wy.append('he wins it on the inside')
                    elif v is not None and v < 35: s *= 0.7; wy.append('not an inside ball-winner')
            s *= CONF.get(conf, 0.5)
            if s and (best is None or s > best[0]): best = (s, i, need, wy, conf)
        if best:
            known = all(j in nd for j in range(1, best[1]))
            out.append(dict(club=club, score=best[0], rank=best[1], need=best[2], conf=best[4],
                            ahead=', '.join(nd[j][0].lower() for j in range(1, best[1])) if known else '', fitwhy='; '.join(best[3])))
    out = sorted(out, key=lambda x: -x['score'])[:3]
    for f in out: f.pop('score')
    return out
DEM = {}
for P in HUB['players']: DEM.setdefault(P['p'], P['dem'])
CN = {}
for P in HUB['players']: CN.setdefault(P['p'], []).append(P['cn'])
CN = {p: int(pd.Series(v).mode()[0]) for p, v in CN.items()}
AFLW = {p: np.sort(np.array(M['aflw'][p])) for p in POS}
def aflpct(pj, pos): a = AFLW[pos]; return 100 * np.searchsorted(a, pj) / len(a)
def band(pj, pos):
    v = aflpct(pj, pos); return 'AFL ready' if v >= 40 else 'Depth' if v >= 25 else 'Fringe' if v >= 10 else 'Not yet'
SLW = {'TacklesInside50': 'tackles inside 50', 'Inside50s': 'inside 50s', 'Goals_Avg': 'goals', 'Marks': 'marks', 'Tackles': 'tackles', 'Kicks': 'kicks',
       'Disposals': 'disposals', 'Handballs': 'handballs', 'Hitouts': 'hitouts', 'KickPercentage': 'kick share', 'Behinds': 'behinds'}
PLW = {'Gen. Forward': 'general forwards', 'Key Forward': 'key forwards', 'Mid-Forward': 'mid-forwards', 'Midfielder': 'midfielders',
       'Gen. Defender': 'general defenders', 'Key Defender': 'key defenders', 'Ruck': 'rucks'}
DNA = {'Ball Winning': ['ContestedPossessions', 'TotalClearances'], 'Ball Progression': ['Inside50s', 'Rebound50s', 'Kicks'],
       'Link-up Play': ['UncontestedPossessions', 'Handballs', 'Marks'], 'Defensive Impact': ['Intercepts', 'Tackles', 'TacklesInside50'],
       'Aerial Impact': ['ContestedMarks', 'Marks'], 'Scoring Threat': ['Goals_Avg', 'Behinds', 'ScoreInvolvementPercentage'], 'Ruck Work': ['Hitouts']}
N26 = N[N.g >= 5]; VREF_ALL = sorted_cols(LN[NOW][LN[NOW].g >= 5], HAVE26)
SMALLLAD = LAD.assign(pct=100 * LAD.points_for / LAD.points_against).sort_values(['wins', 'pct'], ascending=False).reset_index(drop=True)
LADR = {r.team: dict(rank=i + 1, pct=round(float(r.pct), 1), of=len(SMALLLAD)) for i, r in SMALLLAD.iterrows()}
IMP = {p: {'Goals_Avg', 'Marks', 'Tackles', 'Inside50s', 'Kicks', 'Disposals', 'Hitouts'} if p == 'Ruck' else {'Goals_Avg', 'Marks', 'Tackles', 'Inside50s', 'Kicks', 'Disposals'} for p in POS}

# ---------------- cards ----------------
def build(i):
    r = N.loc[i]; pid = r.pid; n = r.Player; pos = r.pos; ln = LN[NOW].loc[pid]; eq = EQ[(pid, NOW)]; pj = float(r.pj)
    st_, listed, signed, club26 = status(r)
    car = []
    for y in YRS:
        if (pid, y) in key:
            t = key[(pid, y)]; car.append(dict(y=y, lv='WAFL', t=t.Team, p=t.pos, g=int(t.g), war=r2(t.WAR), lvl=r2(t.lvl, 0)))
        ag = afl_games(pid, y)
        if ag: car.append(dict(y=y, lv='AFL', t=short(AG[(pid, y)][1]), p='', g=int(ag), war=r2(afl_war(pid, y)), lvl=None))
    ap = AP[pos]; keys = ap['keys']
    stats = []
    for grp, kk, lab in gkeys(pos, HAVE26):
        if kk not in eq or pd.isna(ln[kk]): continue
        pool = ap['pool'][kk].dropna()
        stats.append(dict(k=kk, grp=grp, l=lab, vfl=r2(ln[kk]), eq=r2(eq[kk]), avg=r2(np.average(pool, weights=ap['pool'].loc[pool.index, 'g'])) if len(pool) else None,
                          pct=r2(pct_of(ap['ref'][kk], eq[kk], kk in INV), 0)))
    vp = LN[NOW][(LN[NOW].g >= 5) & (LN[NOW].pos == pos)]; vref = sorted_cols(vp, HAVE26)
    radar = [dict(grp=grp, l=lab, p=r2(pct_of(vref[kk], ln[kk], kk in INV), 0)) for grp, kk, lab in gkeys(pos, HAVE26) if pd.notna(ln[kk])]
    dna = []
    for d, ks in DNA.items():
        if d == 'Ruck Work' and not (pos == 'Ruck' or (pd.notna(ln.Hitouts) and ln.Hitouts >= 3)): continue
        a1 = [pct_of(vref[x], ln[x]) for x in ks if x in vref and pd.notna(ln[x])]; a2 = [pct_of(VREF_ALL[x], ln[x]) for x in ks if x in VREF_ALL and pd.notna(ln[x])]
        if a1: dna.append(dict(d=d, pos=round(float(np.mean(a1))), all=round(float(np.mean(a2)))))
    eqv = np.array([pct_of(ap['ref'][x], eq[x], x in INV) for x in keys])
    myv = np.array([pct_of(vref[x], ln[x], x in INV) if pd.notna(ln[x]) else np.nan for x in keys])
    def top(vec):
        s = rms_sim(vec, ap['M']); out = []
        for j in np.argsort(-s):
            a = ap['pool'].iloc[j]
            if a.n in W20 and a.n != n:
                w = W20[a.n]; out.append(dict(n=a.n, t=w[2], g=int(w[1]), s=int(round(s[j])), w=r2(w[0])))
            if len(out) == 5: break
        return out
    outc, styc = top(eqv), top(myv)
    comps, far, base = [], None, dict(n=0, rate=None)
    if pos in CV and pd.notna(r.Age):
        cdf, cM = CV[pos]
        mv = np.array([pct_of(APC[pos][x], eq[x], x in INV) for x in CK[pos]])
        prof = (100 - rms_sim(mv, cM)) / 18; mtr = trend(pid, NOW)
        dage = (cdf.Age.values - r.Age) / 1.5; dl = (cdf.lvl.values - r.lvl) / 12
        dtr = np.where(np.isnan(cdf.tr.values.astype(float)) | (mtr != mtr), 0, (cdf.tr.values.astype(float) - (0 if mtr != mtr else mtr)) / 25)
        dg = (cdf.g.values - r.g) / 8
        Dd = np.sqrt(prof ** 2 + dage ** 2 + np.nan_to_num(dl.astype(float)) ** 2 + 0.5 * dtr ** 2 + 0.3 * dg ** 2)
        Dd[np.abs(cdf.Age.values - r.Age) > 2.5] = np.inf; Dd[cdf.pid.values == pid] = np.inf
        seen = set(); order = np.argsort(Dd)
        for j in order:
            if not np.isfinite(Dd[j]) or len(comps) == 8: break
            c = cdf.iloc[j]
            if c.pid in seen: continue
            seen.add(c.pid); nxt = key.get((c.pid, c.Season + 1))
            comps.append(dict(n=c.Player, t=c.Team, y=int(c.Season), a=r2(c.Age, 1), g=int(c.g), lvl=r2(c.lvl, 0), s=int(round(100 * math.exp(-Dd[j] / 2))),
                              later=later_cached(c.pid, int(c.Season)), ag=aflg_since(c.pid, int(c.Season)),
                              nv=None if nxt is None or nxt.g < 3 or pd.isna(nxt.wpg) else r2(20 * nxt.wpg), nt=None if nxt is None else nxt.Team))
        if not any(c['later'] for c in comps):
            seen2 = set()
            for j in order:
                if not np.isfinite(Dd[j]): break
                c = cdf.iloc[j]
                if c.pid in seen2: continue
                seen2.add(c.pid); lo = later_cached(c.pid, int(c.Season))
                if lo:
                    far = dict(n=c.Player, t=c.Team, y=int(c.Season), a=r2(c.Age, 1), g=int(c.g), lvl=r2(c.lvl, 0), s=int(round(100 * math.exp(-Dd[j] / 2))),
                               later=lo, ag=aflg_since(c.pid, int(c.Season)), rk=len(seen2)); break
        bp = cdf[(np.abs(cdf.Age - r.Age) <= 2.5) & (cdf.lvl >= r.lvl - 15)] if pd.notna(r.lvl) else cdf.iloc[:0]
        base = dict(n=int(len(bp)), rate=r2(100 * np.mean([later_cached(a, int(b)) is not None for a, b in zip(bp.pid, bp.Season)]), 1) if len(bp) else None)
    ch = dict(afl=r2(100 * r.p_afl, 1), v27=None)
    delisted = st_ in ('Delisted', 'Re-signed 2027')
    if i in cand.index and not listed:
        c = cand.loc[i]; lab = c.grp
        ch.update(grp='under 20' if lab == 'u20' else '20 and over', tier=c.tier, rank=int(c.rk), of=int((cand.grp == lab).sum()), pp=r2(100 * c.pp, 1)); w = why(i, lab)
    elif delisted and pd.notna(r.Age) and pd.notna(r.lvl):
        lab = 'u20' if r.Age < 20 else 'o20'; m, f = MODELS[lab]; x = N.loc[[i], f].copy(); x['prev_listed_f'] = 1.0 if 'prev_listed_f' in f else None
        x = x[f]; p = float(m.predict_proba(x)[:, 1][0]); ref = cand[cand.grp == lab].pp; rk = int((ref > p).sum()) + 1
        ch.update(grp='under 20' if lab == 'u20' else '20 and over', tier=tier_of(rk, lab), rank=rk, of=int(len(ref)), pp=r2(100 * p, 1), delisted=True); w = why(i, lab, x)
    else: w = None
    if w is not None:
        def say(kv, up):
            kk, v = kv
            if kk == 'club type': return "playing in an AFL club's WAFL side" if up else 'playing for a standalone WAFL club'
            if kk == 'been on a list before': return 'never having been on a list' if up else ('just being delisted' if delisted else 'having been on a list before')
            if kk == 'age': return 'his age' if up else f'his age ({int(r.Age)})'
            return f'his {kk}'
        ch['up'] = [say(x, True) for x in sorted(w.items(), key=lambda x: -x[1]) if x[1] >= 0.2][:2]
        ch['dn'] = [say(x, False) for x in sorted(w.items(), key=lambda x: x[1]) if x[1] <= -0.2][:2]
    bnd = band(pj, pos)
    fl = fits(pos, r.Age if pd.notna(r.Age) else 23, bnd, {x['k']: x['pct'] for x in stats})
    sfit = None
    if signed:
        nd = next((v for c_, v in NEEDS.items() if c_.startswith(signed)), None)
        if nd:
            for k_, (need, conf) in sorted(nd.items()):
                if pos in positions_for(need): sfit = f"{need} was their {['top', 'second', 'third'][k_ - 1]} need ({conf.lower()} confidence)."; break
    clubs_ = W26T[W26T.p == pos].groupby('t').w20.apply(list)
    crank = float(np.mean([1 + sum(x > pj for x in v) for v in clubs_]))
    ly = sorted(y for y in range(2021, NOW + 1) if (pid, y) in LISTED or afl_games(pid, y) > 0)
    latest = club26 or next((short(AFLCLUB.get((pid, y))) for y in range(NOW, 2011, -1) if (pid, y) in LISTED), None)
    dob = dob_of(pid, n); h = ht_of(pid, n)
    a_now = (ASAT - pd.Timestamp(dob)).days / 365.25 if dob else None
    P = dict(n=n, lg='WAFL', t=r.Team, tf=r.Team, far=far, aflg=int(r.aflnow), p=pos, a=r2(a_now, 1), g=int(r.g), pj=r2(pj), ap=int(round(aflpct(pj, pos))), band=bnd,
             crank=round(crank), cn=CN[pos], lvl=r2(r.lvl, 0), war=r2(r.WAR), team=LADR.get(r.Team), st=st_, listed=listed, signed=signed, sfit=sfit,
             delisted=delisted, drafted=drafted(pid) if str(pid).startswith('CD_') else None, ly=ly, club_latest=latest, lt=None,
             prof=dict(dob=dob, h=str(h) if h else None, jr=None, toy=False, bf=None), car=car, stats=stats, radar=radar, dna=dna, outc=outc, styc=styc,
             comps=comps, base=base, ch=ch, fits=fl, dem=DEM[pos], small=bool(r.g < 8))
    P['sum'] = summary(P)
    return P

def summary(P):
    last = P['n'].split(' ')[-1]; pl = PLW[P['p']]; s = []
    s.append(f"{last} sits in the <b>{P['band']}</b> band: {'around the ' + ordn(int(P['ap'] // 5) * 5) + ' percentile' if P['ap'] >= 5 else 'in the bottom 5%'} of AFL {pl}, about {ordn(P['crank'])} of {P['cn']} at an average club.")
    st = [x for x in P['stats'] if x['pct'] is not None and x['k'] in IMP[P['p']]]
    if st:
        hi = max(st, key=lambda x: x['pct']); lo = min(st, key=lambda x: x['pct'])
        if hi['pct'] >= 70 and (hi['pct'] - 50) >= (50 - lo['pct']): s.append(f"Standout: his {SLW.get(hi['k'], hi['l'].lower())} already rate in the {ordn(hi['pct'])} percentile at AFL level.")
        elif lo['pct'] <= 20: s.append(f"Biggest gap: {SLW.get(lo['k'], lo['l'].lower())}, {ordn(max(lo['pct'], 1))} percentile at AFL level.")
        elif hi['pct'] >= 60: s.append(f"Best translating stat: {SLW.get(hi['k'], hi['l'].lower())} ({ordn(hi['pct'])} percentile at AFL level).")
    ch = P['ch']; club = P.get('club_latest')
    if P['st'] == 'Listed': s.append(f"On {club + chr(39) + 's' if club else 'an AFL'} list, with a {ch.get('afl') or 0:.0f}% chance of AFL games next season.")
    elif P['st'] == 'Delisted':
        held = f", held back by {' and '.join(ch['dn'])}" if ch.get('dn') and ch.get('tier') != 'Shortlist' else ''
        s.append(f"Delisted{' by ' + club if club else ''} at the end of 2026" + (f": <b>{ch.get('tier')}</b> on the WAFL pick-up board, where his chance would sit {ordn(ch.get('rank', 0))} among {ch.get('of', 0)} non-listed players {'aged ' if ch.get('grp') == '20 and over' else ''}{ch.get('grp', '')}{held}." if ch.get('tier') else '.'))
    elif P['st'] == 'Re-signed 2027': s.append(f"Delisted{' by ' + club if club else ''} at the end of 2026, then signed by {P['signed']} for 2027.")
    elif P['st'] == 'Retired': s.append('Retired at the end of 2026.')
    elif P['st'] == 'Signed 2027': s.append(f"Signed by {P['signed']} for 2027" + (f"; the WAFL pick-up board had him {ch.get('tier', '')}, {ordn(ch.get('rank', 0))} of {ch.get('of', 0)}." if ch.get('tier') else '.'))
    elif ch.get('tier'):
        held = f", held back by {' and '.join(ch['dn'])}" if ch.get('dn') and ch['tier'] != 'Shortlist' else ''
        s.append(f"<b>{ch['tier']}</b> on the WAFL pick-up board, {ordn(ch['rank'])} of {ch['of']} non-listed players {'aged ' if ch['grp'] == '20 and over' else ''}{ch['grp']}{held}.")
    return ' '.join(s)

players = []
for i in N.index[(N.g >= 5)]:
    players.append(build(i))
noage = [p['n'] for p in players if p['a'] is None]
log('WAFL cards', len(players), '| no birth date', len(noage), noage)
log('bands', pd.Series([p['band'] for p in players]).value_counts().to_dict())
log('status', pd.Series([p['st'] for p in players]).value_counts().to_dict())
log('tiers', pd.Series([p['ch'].get('tier') for p in players if p['ch'].get('tier')]).value_counts().to_dict())
# who made it: every non-listed WAFL player picked up 2022-25 (5+ games that season), with the closest non-listed 2026 WAFL players
PIDX = {pid: k for k, pid in enumerate(N.loc[N.index[(N.g >= 5)], 'pid'])}
LOOK = {}
for k, i in enumerate(N.index[(N.g >= 5)]):
    r = N.loc[i]
    if r.listed or pd.isna(r.Age) or r.pos not in CV or players[k]['st'] == 'Retired': continue
    eq = EQ[(r.pid, NOW)]
    LOOK.setdefault(r.pos, []).append((k, np.array([pct_of(APC[r.pos][x], eq[x], x in INV) for x in CK[r.pos]]), r.Age, r.lvl, trend(r.pid, NOW), r.g))
def afl_after(pid, y):
    gg = ww = wg = 0
    for yy in range(y + 1, NOW + 1):
        g0 = afl_games(pid, yy); gg += g0; w0 = afl_war(pid, yy)
        if g0 and w0 is not None: ww += w0; wg += g0
    return int(gg), (r2(20 * ww / wg) if wg else None)
MADEW = []
for p_ in POS:
    if p_ not in CV: continue
    cdf, cM = CV[p_]
    for j in np.where(cdf.y.values == 1)[0]:
        c = cdf.iloc[j]; L_ = LOOK.get(p_, [])
        if not L_: continue
        D = []
        for k, v, ag_, lv_, tr_, g_ in L_:
            prof = (100 - rms_sim(v, cM[j:j + 1])[0]) / 18
            dtr = 0 if (pd.isna(tr_) or pd.isna(c.tr)) else (tr_ - c.tr) / 25
            D.append((np.sqrt(prof ** 2 + ((ag_ - c.Age) / 1.5) ** 2 + (np.nan_to_num(lv_ - c.lvl) / 12) ** 2 + 0.5 * dtr ** 2 + 0.3 * ((g_ - c.g) / 8) ** 2), k))
        D.sort(key=lambda x: x[0])
        lo = later_cached(c.pid, int(c.Season)); ag_, aw_ = afl_after(c.pid, int(c.Season))
        MADEW.append(dict(n=c.Player, t=c.Team, y=int(c.Season), a=r2(c.Age, 1), p=p_, g=int(c.g), lvl=r2(c.lvl, 0), pj=r2(c.pj),
                          club=(lo or {}).get('club') or short(AFLCLUB.get((c.pid, int(c.Season) + 1))) or short(AFLCLUB.get((c.pid, int(c.Season)))), ag=ag_, aw=aw_,
                          lk=[dict(i=k, s=int(round(100 * math.exp(-d / 3)))) for d, k in D[:3]]))
MADEW = sorted(MADEW, key=lambda x: (-x['y'], -x['ag']))
log('who made it (WAFL):', len(MADEW), pd.Series([m['y'] for m in MADEW]).value_counts().to_dict())
# track record: walk-forward pick-up board (each season predicted from earlier seasons only), top 12 aged 20 and over
TRW = []
# 2023: too few earlier pick-ups to train walk-forward (2022 alone), so it's leave-one-season-out like the VFL boards (trained on 2022, 2024 and 2025)
o20 = Pk[Pk.Age >= 20]; tr23, te23 = o20[o20.Season != 2023], o20[o20.Season == 2023].copy()
te23['p'] = lr().fit(tr23[FO], tr23.y).predict_proba(te23[FO])[:, 1]; te23['rk'] = te23.p.rank(ascending=False, method='first'); te23['grp'] = 'o20'
for y_, b in pd.concat([te23, WF[WF.grp == 'o20']]).groupby('Season'):
    top = b.nsmallest(12, 'rk')
    TRW.append(dict(y=int(y_), n=int(len(b)), hits=int(top.y.sum()), m='loso' if y_ == 2023 else 'wf', rows=[dict(n=x.Player, t=x.Team, a=r2(x.Age, 1), rk=int(x.rk), pj=r2(x.pj), y=int(x.y),
                    nx=later_cached(x.pid, int(y_))) for x in top.itertuples()]))
log('track (WAFL):', [(t['y'], t['n'], sum(1 for r in t['rows'] if r['nx'])) for t in TRW])
meta = dict(made=MADEW, track=TRW, rates=RATES, cuts=CUTS, test4=TEST4, auc_afl=AUC_A, ppw=round(PPW, 1), repl={k: round(v, 3) for k, v in RPL.items()},
            n=len(players), pickups=int(T.y.sum()), translation_fit=round(fit, 4), equity={k: v[1] for k, v in EQM.items()}, log=LOG)
json.dump(dict(meta=meta, players=players), open(OUTJ, 'w'), separators=(',', ':'), default=float)
print('wrote', OUTJ)
