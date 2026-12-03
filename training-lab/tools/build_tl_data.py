"""Builds training-lab/data/tl-2026.js from Club Lab's built-in season packs (lab/data/*.js).
Only what Training Lab needs: clubs, club lists (age, height, number, position), fixtures with results,
per-game team stats, ladder. Run from the repo root:  python3 training-lab/tools/build_tl_data.py
"""
import json, csv, io, os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
def load(name):
    t = open(os.path.join(ROOT, 'lab', 'data', name)).read()
    return json.loads(t[t.index('{'):t.rindex('}') + 1])

LINE = {'Key Forward': 'F', 'Gen. Forward': 'F', 'Mid-Forward': 'F', 'Midfielder': 'M', 'Key Defender': 'B', 'Gen. Defender': 'B', 'Ruck': 'R'}
COUNT_COLS = ['Disposals', 'Kicks', 'Handballs', 'ContestedPossessions', 'GroundBallGets', 'TotalClearances', 'FirstPossessions', 'Inside50s',
              'MetresGained', 'Marks', 'ContestedMarks', 'InterceptMarks', 'Intercepts', 'Tackles', 'PressureActs', 'Turnovers', 'KickIns',
              'Hitouts', 'HitoutsToAdvantage', 'ShotsAtGoal', 'Goals', 'Behinds', 'xScore', 'ScoreLaunches']

def suggest(s, cols, ht):
    """Line suggested from 2026 season averages when the club list has no position. A hint, not a fact."""
    if not s: return ''
    v = dict(zip(cols, s))
    g = v.get('Matches') or 0
    if g < 1: return ''
    if (v.get('Hitouts') or 0) >= 8: return 'R'
    fwd = (v.get('Goals_Avg') or 0) * 2.5 + (v.get('ScoreInvolvements') or 0) * 0.35
    mid = (v.get('TotalClearances') or 0) * 1.3 + (v.get('ContestedPossessions') or 0) * 0.18 + (v.get('Inside50s') or 0) * 0.3
    back = (v.get('Rebound50s') or 0) * 0.9 + (v.get('Intercepts') or 0) * 0.35
    return max((fwd, 'F'), (mid, 'M'), (back, 'B'))[1]

# Positions filled in by hand (the missing-positions CSV, returned with the Position column completed).
# Put it at training-lab/data-src/<comp>-positions-2026.csv. Only Player, Team and Position are read.
def filled(comp):
    """Positions filled in by hand: the missing-positions CSV returned with Position (and optionally Position_Source).
    Lives at training-lab/data-src/<comp>-positions-2026.csv. Line-level answers (Forward, Back, Midfield, Ruck) are kept as written."""
    f = os.path.join(ROOT, 'training-lab', 'data-src', f'{comp.lower()}-positions-2026.csv')
    if not os.path.exists(f): return {}
    code = {'forward': 'F', 'back': 'B', 'defender': 'B', 'midfield': 'M', 'midfielder': 'M', 'mid': 'M', 'wing': 'M', 'ruck': 'R'}
    for k, v in LINE.items(): code[k.lower()] = v
    out, bad = {}, 0
    for r in csv.DictReader(open(f, newline='', encoding='utf-8-sig')):
        pos = (r.get('Position') or '').strip(); c = code.get(pos.lower())
        if c: out[(r['Player'].strip(), r['Team'].strip())] = (pos, c, (r.get('Position_Source') or '').strip())
        elif pos: bad += 1; print(f'  skipped unknown position "{pos}" for {r["Player"]}')
    print(f'  {comp}: {len(out)} hand-filled positions from {os.path.basename(f)}' + (f', {bad} skipped' if bad else ''))
    return out

def build(p, comp):
    rows = list(csv.DictReader(io.StringIO(p['listsCsv'])))
    hand = filled(comp)
    stats = p['players']; scols = p['seasonCols']
    players = []
    for r in rows:
        key = r['Player'] + '|' + r['Team']; st = stats.get(key) or {}
        s = st.get('s'); sv = dict(zip(scols, s)) if s else {}
        pos = r.get('Position') or st.get('pos') or ''
        line = LINE.get(pos, '')
        hf = None if line else hand.get((r['Player'], r['Team']))
        if hf: pos, line = hf[0], hf[1]
        sug = '' if line else suggest(s, scols, r.get('Height'))
        num = lambda x: (float(x) if '.' in x else int(x)) if x not in (None, '') else None
        rec = {'n': r['Player'], 't': r['Team'], 'no': r.get('JumperNumber') or '', 'pos': pos, 'line': line, 'sug': sug,
               'age': num(r.get('Age')), 'ht': num(r.get('Height')), 'gp': int(sv.get('Matches') or 0)}
        if hf: rec['psrc'] = 'Filled in' + (': ' + hf[2] if hf[2] else '')
        if comp == 'AFL':
            rec.update({'agd': num(r.get('Age_Decimal')), 'deb': num(r.get('DebutYear')), 'car': num(r.get('Matches_Career'))})
        else:
            if st.get('afl'): rec['afl'] = st['afl']
        # a few season averages for the profile (what the pack has; names kept as in the pack)
        keep = ['Disposals', 'ContestedPossessions', 'Marks', 'Tackles', 'TotalClearances', 'Inside50s', 'Rebound50s', 'Intercepts', 'Hitouts', 'Goals_Avg', 'PressureActs', 'GroundBallGets', 'TimeOnGround']
        rec['s'] = {k: round(sv[k], 1) for k in keep if sv.get(k) is not None}
        players.append(rec)
    matches = [[m[0], m[1], m[2], m[3], m[4], m[5], m[6], m[9], m[10]] for m in p['matches']]
    # per-game team stats keyed by match index|team
    if p.get('teamGames'):
        tcols = p['teamGameCols']; tg = {k: v for k, v in p['teamGames'].items()}
    else:
        gc = p['gameCols']; idx = {c: i for i, c in enumerate(gc)}; tcols = [c for c in COUNT_COLS if c in idx]; tg = {}
        for key, st in stats.items():
            t = key.split('|')[1]
            for g in st.get('g') or []:
                k = f"{g[0]}|{t}"; o = tg.setdefault(k, [0] * len(tcols))
                for j, c in enumerate(tcols):
                    v = g[1 + idx[c]]
                    if v is not None: o[j] += v
        tg = {k: [round(x, 1) for x in v] for k, v in tg.items()}
    clubs = sorted(set(r['Team'] for r in rows) | {m[5] for m in matches} | {m[6] for m in matches})
    return {'competition': comp, 'season': p['season'], 'built': p['built'], 'source': p['source'],
            'clubs': clubs, 'players': players, 'matches': matches, 'teamCols': tcols, 'teamGames': tg,
            'ladder': p.get('ladder') or None}

out = {'AFL': build(load('afl-2026-pack.js'), 'AFL'), 'VFL': build(load('vfl-2026-pack.js'), 'VFL')}
js = '/* Training Lab: AFL and VFL 2026 club lists, fixtures and per-game team stats. Built by tools/build_tl_data.py from Club Lab\'s season packs. */\nwindow.TL_DATA=' + json.dumps(out, separators=(',', ':')) + ';\n'
open(os.path.join(ROOT, 'training-lab', 'data', 'tl-2026.js'), 'w').write(js)
for c, d in out.items():
    P = d['players']
    print(c, len(d['clubs']), 'clubs', len(P), 'players', len(d['matches']), 'matches', 'cols', d['teamCols'])
    print('  no listed position:', sum(1 for x in P if not x['line']), 'of which suggested:', sum(1 for x in P if not x['line'] and x['sug']), 'no age', sum(1 for x in P if x['age'] is None), 'no height', sum(1 for x in P if x['ht'] is None))
print(round(len(js) / 1024), 'KB')
