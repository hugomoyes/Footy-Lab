"""Footy Lab women's WAR (AFLW and VFLW), built the same way as VFL WAR.

VFL WAR:  WAR = (V + T - Rpos) x games / K
  V     player value per game above the league average, from an estimate of what the stats are worth
  T     team adjustment, so a club's players add up to its actual margin
  Rpos  replacement level for the player's position
  K     points of margin per win

What changes for the women's game (nothing is borrowed from the men's models):
  - No equity exists for AFLW or VFLW, so the stat weights are fitted to each competition's own
    match margins: every match, home minus away team stat totals, regressed on the margin from
    scoring shots (ridge, cross-validated). Kicking accuracy is credited separately: each goal earns
    6 minus the league's points per scoring shot, each behind 1 minus it.
  - Tackles are in the fitted weights, so there is no extra 0.25 x tackles term.
  - Positions: AFLW from the provider files; VFLW inferred from stats (model trained on AFLW
    positions) and kept on the line the player was named in the line-ups.
  - Rpos is the 25th percentile of per-game value (V + T) by position, pooled 2025 and 2026.
  - K comes from each competition's results: wins above .500 regressed on season margin.
  - Per game, like VFL WAR. Fitted on 2025 and 2026 together, scored per season. Finals included.

Usage: python3 womenwar.py RAW_FITZROY_FOLDER SEASON_FILE_FOLDER OUT_FOLDER
"""
import sys, json, re, unicodedata
import numpy as np, pandas as pd
from sklearn.linear_model import RidgeCV
from scipy.optimize import lsq_linear
from sklearn.model_selection import KFold, cross_val_predict
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline

RAW, SEAS, OUT = ([a.rstrip('/') + '/' for a in sys.argv[1:4]] + ['', '', ''])[:3]
YEARS = (2025, 2026)
MAP = {'kicks': 'Kicks', 'handballs': 'Handballs', 'disposals': 'Disposals', 'marks': 'Marks', 'tackles': 'Tackles',
       'contestedPossessions': 'ContestedPossessions', 'uncontestedPossessions': 'UncontestedPossessions',
       'inside50s': 'Inside50s', 'rebound50s': 'Rebound50s', 'contestedMarks': 'ContestedMarks', 'hitouts': 'Hitouts',
       'freesFor': 'FreesFor', 'freesAgainst': 'FreesAgainst', 'intercepts': 'Intercepts', 'tacklesInside50': 'TacklesInside50',
       'scoreInvolvements': 'ScoreInvolvements', 'disposalEfficiency': 'DisposalEfficiency', 'goals': 'Goals', 'behinds': 'Behinds',
       'clearances.totalClearances': 'Clearances', 'clearances.centreClearances': 'CentreClearances',
       'clearances.stoppageClearances': 'StoppageClearances', 'metresGained': 'MetresGained', 'turnovers': 'Turnovers',
       'clangers': 'Clangers', 'onePercenters': 'OnePercenters', 'marksInside50': 'MarksInside50', 'goalAssists': 'GoalAssists',
       'bounces': 'Bounces', 'timeOnGroundPercentage': 'TOG', 'dreamTeamPoints': 'Fantasy'}
# Stats used to value play. VFLW is limited to what its feed records (zero-filled fields are left out).
FEAT = {
    'vflw': ['ContestedPossessions', 'UncontestedPossessions', 'EffDisposals', 'Marks', 'ContestedMarks', 'Inside50s', 'Rebound50s',
             'Intercepts', 'Clearances', 'Tackles', 'TacklesInside50', 'Hitouts', 'ScoreInvolvements', 'FreesDiff'],
}
FEAT['aflw'] = FEAT['vflw'] + ['MetresGained', 'Turnovers', 'OnePercenters', 'MarksInside50', 'GoalAssists']
LINE = {'FB': 'B', 'BPL': 'B', 'BPR': 'B', 'CHB': 'B', 'HBFL': 'B', 'HBFR': 'B', 'C': 'M', 'WL': 'M', 'WR': 'M', 'R': 'M', 'RR': 'M',
        'RK': 'R', 'CHF': 'F', 'HFFL': 'F', 'HFFR': 'F', 'FF': 'F', 'FPL': 'F', 'FPR': 'F'}
POSLINE = {'Key Forward': 'F', 'Gen. Forward': 'F', 'Mid-Forward': 'F', 'Midfielder': 'M', 'Key Defender': 'B', 'Gen. Defender': 'B', 'Ruck': 'R'}


CLUB = {'kangaroos': 'North Melbourne', 'goldcoastsuns': 'Gold Coast Suns', 'gwsgiants': 'GWS Giants', 'adelaidecrows': 'Adelaide Crows',
        'geelongcats': 'Geelong Cats', 'brisbanelions': 'Brisbane Lions', 'sydneyswans': 'Sydney Swans', 'westcoasteagles': 'West Coast Eagles'}


def club(s):
    return CLUB.get(norm(s), s)


def norm(s):
    s = unicodedata.normalize('NFKD', str(s)).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z]', '', s)


def load_matches(comp, yr):
    p = pd.read_csv(f'{RAW}{comp}_{yr}_player_stats.csv', low_memory=False)
    d = pd.DataFrame({'match': p.providerId, 'round': p['round.name'], 'rnum': p['round.roundNumber'], 'date': p.utcStartTime.str[:10],
                      'team': p['team.name'], 'pid': p['player.player.player.playerId'],
                      'name': (p['player.player.player.givenName'].str.strip() + ' ' + p['player.player.player.surname'].str.strip()),
                      'slot': p['player.player.position']})
    for k, v in MAP.items():
        if k in p:
            d[v] = pd.to_numeric(p[k], errors='coerce')
    if comp == 'vflw':  # the VFLW feed zero-fills these; they were never recorded
        for c in ['TOG', 'MetresGained', 'Turnovers', 'Clangers', 'OnePercenters', 'MarksInside50', 'GoalAssists', 'Bounces',
                  'CentreClearances', 'StoppageClearances']:
            d[c] = np.nan
    d['EffDisposals'] = d.Disposals * d.DisposalEfficiency / 100
    d['FreesDiff'] = d.FreesFor - d.FreesAgainst
    d['season'] = yr
    r = pd.read_csv(f'{RAW}{comp}_{yr}_results.csv')
    tid = dict(zip(r['match.homeTeamId'], r['match.homeTeam.name'])); tid.update(zip(r['match.awayTeamId'], r['match.awayTeam.name']))
    d['team'] = p.teamId.map(tid).fillna(d.team).map(club)
    res = pd.DataFrame({'match': r['match.matchId'], 'home': r['match.homeTeam.name'].map(club), 'away': r['match.awayTeam.name'].map(club),
                        'hs': r['homeTeamScore.matchScore.totalScore'], 'as': r['awayTeamScore.matchScore.totalScore'],
                        'hg': r['homeTeamScore.matchScore.goals'], 'hb': r['homeTeamScore.matchScore.behinds'],
                        'ag': r['awayTeamScore.matchScore.goals'], 'ab': r['awayTeamScore.matchScore.behinds'],
                        'round': r['round.name'], 'date': r['match.date'].str[:10], 'venue': r['venue.name'], 'season': yr})
    return d, res


def fit_weights(comp, P, R):
    feats = FEAT[comp]
    T = P.groupby(['season', 'match', 'team'])[feats].sum().reset_index()
    pps = (R.hg * 6 + R.hb + R.ag * 6 + R.ab).sum() / (R.hg + R.hb + R.ag + R.ab).sum()   # points per scoring shot (incl. rushed)
    rows = []
    for _, m in R.iterrows():
        h = T[(T.match == m.match) & (T.team == m.home)]; a = T[(T.match == m.match) & (T.team == m.away)]
        if h.empty or a.empty:
            continue
        x = h[feats].values[0] - a[feats].values[0]
        y = pps * ((m.hg + m.hb) - (m.ag + m.ab))          # margin from scoring shots, kicking luck removed
        rows.append(np.r_[x, y, m['hs'] - m['as']])
    A = np.array(rows); X, y, marg = A[:, :-2], A[:, -2], A[:, -1]
    NEG = {'Turnovers', 'Clangers'}
    lo = np.array([-np.inf if f in NEG else 0 for f in feats]); hi = np.array([0 if f in NEG else np.inf for f in feats])
    def fit(Xs, ys, lam):
        n, k = Xs.shape
        Xa = np.vstack([np.c_[Xs, np.ones(n)], np.c_[np.sqrt(lam) * np.eye(k), np.zeros(k)]]); ya = np.r_[ys, np.zeros(k)]
        return lsq_linear(Xa, ya, bounds=(np.r_[lo, -np.inf], np.r_[hi, np.inf])).x
    sc = StandardScaler().fit(X); Xs = sc.transform(X)
    kf = KFold(10, shuffle=True, random_state=1); best = None
    for lam in np.logspace(-1, 3, 17):
        pr = np.zeros(len(y))
        for a, b in kf.split(Xs):
            c = fit(Xs[a], y[a], lam); pr[b] = Xs[b] @ c[:-1] + c[-1]
        sse = ((y - pr) ** 2).sum()
        if best is None or sse < best[0]: best = (sse, lam, pr)
    _, lam, cvp = best
    coef = fit(Xs, y, lam); w = coef[:-1] / sc.scale_
    pin = Xs @ coef[:-1] + coef[-1]
    diag = {'matches': len(A), 'points_per_shot': round(pps, 3), 'lambda': round(float(lam), 3), 'home_adv_pts': round(float(coef[-1]), 2),
            'r2_in': round(float(1 - ((y - pin) ** 2).sum() / ((y - y.mean()) ** 2).sum()), 3),
            'r2_cv': round(float(1 - ((y - cvp) ** 2).sum() / ((y - y.mean()) ** 2).sum()), 3),
            'r2_cv_actual_margin': round(float(1 - ((marg - cvp) ** 2).sum() / ((marg - marg.mean()) ** 2).sum()), 3)}
    return dict(zip(feats, w)), pps, diag


def positions(comp, P, seasons):
    """Position per (season, player id). AFLW: provider file by name+club. VFLW: model, kept to named line."""
    afl = pd.concat([pd.read_csv(f'{SEAS}aflw-player-stats-{y}.csv').assign(season=y) for y in YEARS])
    afl['k'] = afl.Player.map(norm)
    if comp == 'aflw':
        look = {(r.season, r.k, norm(r.Team)): r.Position for r in afl.itertuples()}
        look2 = {(r.season, r.k): r.Position for r in afl.itertuples()}
        out = {}
        for (s, pid), g in P.groupby(['season', 'pid']):
            n, t = norm(g.name.iloc[0]), norm(g.team.iloc[-1])
            out[(s, pid)] = look.get((s, n, t)) or look2.get((s, n)) or None
        return out, 'provider'
    # VFLW: train on AFLW season positions with stats both comps record
    feats = ['Kicks', 'Handballs', 'Marks', 'Tackles', 'ContestedPossessions', 'UncontestedPossessions', 'Inside50s', 'Rebound50s',
             'ContestedMarks', 'Hitouts', 'FreesFor', 'FreesAgainst', 'Intercepts', 'TacklesInside50', 'ScoreInvolvements',
             'TotalClearances', 'Goals_Avg', 'Behinds', 'DisposalEfficiency']
    tr = afl[(afl.Matches >= 3) & afl.Position.notna()]
    m = make_pipeline(StandardScaler(), LogisticRegression(max_iter=4000)).fit(tr[feats].fillna(0), tr.Position)
    agg = P.groupby(['season', 'pid']).agg(**{f: (f if f in P else 'Kicks', 'mean') for f in []}) if False else None
    G = P.rename(columns={'Clearances': 'TotalClearances', 'Goals': 'Goals_Avg'}).groupby(['season', 'pid'])
    X = G[feats].mean().fillna(0)
    prob = pd.DataFrame(m.predict_proba(X), index=X.index, columns=m.classes_)
    line = P[P.slot.isin(LINE)].assign(L=lambda d: d.slot.map(LINE)).groupby(['season', 'pid']).L.agg(lambda s: s.value_counts().index[0])
    out = {}
    for idx, pr in prob.iterrows():
        L = line.get(idx)
        if L is not None:
            pr = pr[[c for c in pr.index if POSLINE[c] == L]]
        out[idx] = pr.idxmax()
    return out, 'inferred'


def run(comp):
    P, R = [], []
    for y in YEARS:
        p, r = load_matches(comp, y); P.append(p); R.append(r)
    P, R = pd.concat(P, ignore_index=True), pd.concat(R, ignore_index=True)
    w, pps, diag = fit_weights(comp, P, R)
    feats = list(w)
    # player value per game: fitted weights + kicking for goal over the league rate
    P['val'] = sum(P[f].fillna(0) * w[f] for f in feats) + P.Goals * (6 - pps) + P.Behinds * (1 - pps)
    # margins per team-season
    M = {}
    for _, m in R.iterrows():
        M[(m.season, m.home)] = M.get((m.season, m.home), 0) + m.hs - m['as']
        M[(m.season, m.away)] = M.get((m.season, m.away), 0) + m['as'] - m.hs
    # points per win
    W = {}
    for _, m in R.iterrows():
        for t, f, a in ((m.home, m.hs, m['as']), (m.away, m['as'], m.hs)):
            o = W.setdefault((m.season, t), [0, 0, 0]); o[0] += 1 if f > a else 0.5 if f == a else 0; o[1] += 1; o[2] += f - a
    tw = pd.DataFrame([[k[0], k[1], v[0] - v[1] / 2, v[2]] for k, v in W.items()], columns=['season', 'team', 'wa', 'marg'])
    K = float(1 / np.polyfit(tw.marg, tw.wa, 1)[0])
    pos, pos_src = positions(comp, P, YEARS)
    out = []
    for y in YEARS:
        d = P[P.season == y]
        g = d.groupby('pid').agg(name=('name', 'first'), team=('team', lambda s: s.iloc[-1]), teams=('team', lambda s: '/'.join(dict.fromkeys(s))),
                                 games=('match', 'nunique'), val=('val', 'mean'), tog=('TOG', 'mean')).reset_index()
        avg = np.average(g.val, weights=g.games)
        g['V'] = g.val - avg
        # team adjustment, spread over every player-game for the club (players who moved clubs get each club's share)
        tg = d.assign(V=d.val - avg).groupby('team').agg(vsum=('V', 'sum'), n=('V', 'size'))
        tadj = {t: (M[(y, t)] - r.vsum) / r.n for t, r in tg.iterrows()}
        per = d.assign(T=d.team.map(tadj)).groupby('pid').T.mean()
        g['Tadj'] = g.pid.map(per)
        g['pos'] = [pos.get((y, p)) for p in g.pid]
        g['season'] = y
        out.append(g)
    G = pd.concat(out, ignore_index=True)
    G['pos'] = G.pos.fillna('Midfielder')
    if comp == 'vflw':
        G.loc[G.pos == 'Mid-Forward', 'pos'] = 'Gen. Forward'   # too few inferred to set a replacement level
    base = G[G.games >= 3].assign(vt=lambda d: d.V + d.Tadj)
    Rpos = base.groupby('pos').vt.quantile(0.25).to_dict()
    G['Rpos'] = G.pos.map(Rpos)
    G['WAR'] = (G.V + G.Tadj - G.Rpos) * G.games / K
    G['WARpg'] = G.WAR / G.games
    diag.update({'points_per_win': round(K, 1), 'replacement': {k: round(v, 2) for k, v in Rpos.items()}, 'positions': pos_src,
                 'weights': {k: round(v, 3) for k, v in w.items()}, 'goal_credit': round(6 - pps, 2), 'behind_credit': round(1 - pps, 2)})
    # checks: team WAR vs wins
    chk = []
    for y in YEARS:
        tt = G[G.season == y].groupby('team').WAR.sum()
        ww = tw[tw.season == y].set_index('team').wa
        chk.append(round(float(np.corrcoef(tt.reindex(ww.index).fillna(0), ww)[0, 1]), 3))
    diag['team_war_vs_wins_r'] = dict(zip(map(str, YEARS), chk))
    # year-to-year stability of WAR per game (players with 5+ games both years)
    a = G[(G.season == 2025) & (G.games >= 5)].set_index('pid').WARpg; b = G[(G.season == 2026) & (G.games >= 5)].set_index('pid').WARpg
    j = a.index.intersection(b.index)
    diag['war_pg_year_to_year_r'] = round(float(np.corrcoef(a[j], b[j])[0, 1]), 3); diag['war_pg_year_to_year_n'] = int(len(j))
    return G, P, R, diag


if __name__ == '__main__':
    import os
    os.makedirs(OUT, exist_ok=True)
    allD = {}
    for comp in ('aflw', 'vflw'):
        G, P, R, diag = run(comp)
        G.to_csv(f'{OUT}{comp}_war.csv', index=False)
        P.to_pickle(f'{OUT}{comp}_player_games.pkl'); R.to_pickle(f'{OUT}{comp}_results.pkl')
        allD[comp] = diag
        print(comp.upper(), json.dumps(diag, indent=1))
        for y in YEARS:
            t = G[G.season == y].sort_values('WAR', ascending=False).head(8)
            print(y, ' | '.join(f'{r.name} ({r.team}, {r.pos}) {r.WAR:.2f}' for r in t.itertuples()))
    json.dump(allD, open(f'{OUT}war_diagnostics.json', 'w'), indent=1)
