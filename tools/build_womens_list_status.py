"""AFLW list status for every VFLW player-season, 2023 to 2026, from public signing records (tools/data/womens_aflw_signings.csv)
and AFLW appearances. Usage: build_womens_list_status.py SEAS WARHIST OUT

Calendar: VFLW season Y runs about March to August; AFLW season Y runs about August to November of the same year.
  listed at the start of VFLW Y  = signed for AFLW Y before April Y (draft, trade, rookie, priority, DFA, pre-season, SSP),
                                   or played AFLW Y-1 and was still in the AFLW system afterwards (played Y, or signed again),
                                   or signed for an earlier season and played AFLW Y (on the list, just hadn't played).
  picked up from VFLW Y         = not listed at the start of VFLW Y, and signed as a replacement during AFLW Y, or signed
                                   for AFLW Y+1, or played AFLW Y or Y+1.
"""
import sys, os, re, unicodedata
import pandas as pd
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import womens_common as C

SEAS, WARH, OUT = sys.argv[1:4]
HERE = os.path.dirname(os.path.abspath(__file__))
def nk(s): return re.sub(r'[^a-z]', '', unicodedata.normalize('NFKD', str(s)).encode('ascii', 'ignore').decode().lower())
ALIAS = {'ellaksmith': 'ellasmith', 'tegangermech': 'teagangermech', 'ashcentra': 'ashleycentra', 'ashleighvanloon': 'ashvanloon', 'bethanypinchin': 'bethpinchin',
         'cassidymailer': 'cassmailer', 'domcarbone': 'dominiquecarbone', 'emmabrady': 'elliebrady', 'gabbybiedenwegwebster': 'gabriellebiedenwegwebster',
         'gabbynewton': 'gabriellenewton', 'genlawsontavan': 'genevievelawsontavan', 'georgiefowler': 'georginafowler', 'jacquidupuy': 'jacquelinedupuy',
         'jasminegrierson': 'jasgrierson', 'jesshosking': 'jessicahosking', 'jessrentsch': 'jessicarentsch', 'jessverbrugge': 'jessicaverbrugge',
         'jessicaallan': 'jessallan', 'jessicajones': 'jessjones', 'lexigregor': 'alexisgregor', 'lucycronin': 'lucillecronin', 'maddigay': 'maddisongay',
         'maddieboyd': 'madeleineboyd', 'maddykeryk': 'madelinekeryk', 'neasedooley': 'neasadooley', 'sammiejohnson': 'samjohnson',
         'stephchiocci': 'stephaniechiocci'}   # the same player spelt differently by the signing sources and the stats provider
ENTRY = ('draft', 'rookie', 'replacement', 'supplementary', 'priority', 'top-up')   # joins from outside the AFLW; trades and DFAs don't
def key(s): k = nk(s); return ALIAS.get(k, k)

S = pd.read_csv(os.path.join(HERE, 'data', 'womens_aflw_signings.csv'))
S['k'] = S.player.map(key); S['date'] = pd.to_datetime(S.date); S['aflw_season'] = S.aflw_season.astype(int)
S['pre'] = ~S.method.str.contains('replacement') & (S.date < pd.to_datetime(S.aflw_season.astype(str) + '-04-01'))
played = {}
for y in range(2023, 2027):
    a = C.load_season(SEAS, 'aflw', y)
    for n, t in zip(a.Player, a.Team): played.setdefault(key(n), {})[y] = t

V = pd.read_csv(WARH)
V = V.groupby(['season', 'name'], as_index=False).agg(team=('team', lambda t: ' / '.join(sorted(set(t)))), games=('games', 'sum'),
                                                      WAR=('WAR', 'sum'), Age=('Age', 'first'), pos=('pos', 'first'))
rows = []
for r in V.itertuples():
    k, Y = key(r.name), int(r.season); p = played.get(k, {}); s = S[S.k == k]
    t0 = pd.Timestamp(f'{Y}-04-01')
    entry = s[s.method.str.contains('|'.join(ENTRY))]
    ev = [pd.Timestamp(f'{y}-09-01') for y in p] + list(s[~s.method.str.contains('|'.join(ENTRY))].date)   # time on an AFLW list
    anchor = (entry.date < t0).any() or any(e < t0 for e in ev)
    nxt_entry = entry[entry.date >= t0].date.min()
    later = [e for e in ev if e >= t0 and (pd.isna(nxt_entry) or e < nxt_entry)]
    listed = (not s[(s.aflw_season == Y) & s.pre].empty) or (anchor and bool(later))
    if Y == 2023 and Y in p and entry[entry.aflw_season == 2023].empty and pd.isna(nxt_entry) or (Y == 2023 and Y in p and not (entry.date < t0).any() and entry[(entry.date >= t0) & (entry.aflw_season == 2023)].empty):
        listed = True   # played AFLW 2023 with no new signing on record: on a list from before (2022 appearances not loaded)
    win = s[s.aflw_season.isin([Y, Y + 1]) & (s.date >= t0)].sort_values('date')
    pick = (not listed) and (not win.empty or Y in p or (Y + 1) in p)
    how, club, when = '', '', ''
    if pick and not win.empty:
        x = win.iloc[0]; how, club, when = x.method, x.aflw_club, x.date.date().isoformat()
    elif pick:
        how = 'played AFLW (signing not on record)'; club = p.get(Y) or p.get(Y + 1, '')
    rows.append(dict(vflw_season=Y, player=r.name, vflw_club=r.team, games=r.games, age=r.Age, pos=r.pos, war=round(r.WAR, 3),
                     listed_at_start=listed, picked_up=pick, outcome_complete=Y + 1 <= 2026, aflw_club=club, how=how, signed=when,
                     played_aflw_same_year=Y in p, played_aflw_next_year=(Y + 1) in p))
O = pd.DataFrame(rows)
O.to_csv(OUT, index=False)
print(O.groupby('vflw_season').agg(players=('player', 'size'), listed=('listed_at_start', 'sum'), off=('listed_at_start', lambda x: (~x).sum()),
                                   picked=('picked_up', 'sum')))
print(O[O.picked_up].how.value_counts())
# signings that never matched a VFLW player-season (fine for most: many come from state leagues or other pathways)
