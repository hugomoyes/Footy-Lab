"""Build the women's data files for Footy Lab (AFLW and VFLW season stats).

Usage:  python3 tools/build_womens_data.py PATH/TO/CSV_FOLDER

The folder holds the provider season files, named like
  aflw-player-stats-2026.csv   vflw-player-stats-2026.csv
They are never copied into the repo. The script writes compact JSON to
  data/aflw/<season>.json, data/vflw/<season>.json and data/womens-index.json

Rules
- Blank cells stay null. A blank is "not recorded" or "not applicable", never zero.
- A stat is kept for a season only if at least one player has a value.
- Coverage (% of players with a value) is stored per stat and season, so pages can
  flag partial seasons such as VFLW 2024.
- Nothing here reads or writes any men's data.
"""
import csv, glob, hashlib, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'data')

# key, label, group, decimals, lower_is_better
STATS = [
    ('Disposals', 'Disposals', 'Possession', 1, 0), ('Kicks', 'Kicks', 'Possession', 1, 0),
    ('Handballs', 'Handballs', 'Possession', 1, 0), ('Marks', 'Marks', 'Possession', 1, 0),
    ('UncontestedPossessions', 'Uncontested possessions', 'Possession', 1, 0),
    ('TotalPossessions', 'Total possessions', 'Possession', 1, 0),
    ('KickPercentage', 'Kick %', 'Possession', 1, 0),
    ('DisposalEfficiency', 'Disposal efficiency %', 'Ball use', 1, 0),
    ('KickingEfficiency', 'Kicking efficiency %', 'Ball use', 1, 0),
    ('HandballEfficiency', 'Handball efficiency %', 'Ball use', 1, 0),
    ('Clangers', 'Clangers', 'Ball use', 1, 1), ('Turnovers', 'Turnovers', 'Ball use', 1, 1),
    ('DisposalsPerTurnover', 'Disposals per turnover', 'Ball use', 1, 0),
    ('MetresGained', 'Metres gained', 'Ball movement', 0, 0),
    ('MetresGainedPerDisposal', 'Metres gained per disposal', 'Ball movement', 1, 0),
    ('Inside50s', 'Inside 50s', 'Ball movement', 1, 0), ('Rebound50s', 'Rebound 50s', 'Ball movement', 1, 0),
    ('Bounces', 'Bounces', 'Ball movement', 2, 0),
    ('Goals_Avg', 'Goals', 'Scoring', 2, 0), ('Behinds', 'Behinds', 'Scoring', 2, 0),
    ('ShotsAtGoal', 'Shots at goal', 'Scoring', 2, 0), ('GoalAccuracy', 'Goal accuracy %', 'Scoring', 1, 0),
    ('GoalAssists', 'Goal assists', 'Scoring', 2, 0), ('MarksInside50', 'Marks inside 50', 'Scoring', 2, 0),
    ('MarksOnLead', 'Marks on lead', 'Scoring', 2, 0),
    ('ScoreInvolvements', 'Score involvements', 'Scoring', 1, 0),
    ('ScoreInvolvementPercentage', 'Score involvement %', 'Scoring', 1, 0),
    ('ContestedPossessions', 'Contested possessions', 'Contest', 1, 0),
    ('ContestedPossessionRate', 'Contested possession %', 'Contest', 1, 0),
    ('ContestedMarks', 'Contested marks', 'Contest', 2, 0),
    ('GroundBallGets', 'Ground ball gets', 'Contest', 1, 0),
    ('GroundBallGetsForward50', 'Forward 50 ground ball gets', 'Contest', 2, 0),
    ('TotalClearances', 'Clearances', 'Contest', 1, 0), ('CentreClearances', 'Centre clearances', 'Contest', 2, 0),
    ('StoppageClearances', 'Stoppage clearances', 'Contest', 2, 0),
    ('CentreBounceAttendances', 'Centre bounce attendances', 'Contest', 1, 0),
    ('FirstPossessions', 'First possessions', 'Contest', 2, 0),
    ('ContestOffensiveOneOnOnes', 'Offensive one-on-ones', 'Contest', 2, 0),
    ('ContestOffensiveWinPercentage', 'Offensive one-on-one win %', 'Contest', 1, 0),
    ('Tackles', 'Tackles', 'Defence', 1, 0), ('TacklesInside50', 'Tackles inside 50', 'Defence', 2, 0),
    ('PressureActs', 'Pressure acts', 'Defence', 1, 0),
    ('PressureActsDefensiveHalf', 'Defensive half pressure acts', 'Defence', 1, 0),
    ('Intercepts', 'Intercepts', 'Defence', 1, 0), ('OnePercenters', 'One percenters', 'Defence', 1, 0),
    ('Spoils', 'Spoils', 'Defence', 1, 0),
    ('ContestDefensiveOneOnOnes', 'Defensive one-on-ones', 'Defence', 2, 0),
    ('ContestDefensiveLossPercentage', 'Def. one-on-one loss %', 'Defence', 1, 1),
    ('Hitouts', 'Hitouts', 'Ruck', 1, 0), ('RuckContests', 'Ruck contests', 'Ruck', 1, 0),
    ('HitoutsToAdvantage', 'Hitouts to advantage', 'Ruck', 1, 0),
    ('HitoutsWinPercentage', 'Hitout win %', 'Ruck', 1, 0),
    ('FreesFor', 'Frees for', 'Other', 2, 0), ('FreesAgainst', 'Frees against', 'Other', 2, 1),
    ('KickIns', 'Kick-ins', 'Other', 2, 0),
    ('DreamTeamPoints_Avg', 'AFL Fantasy', 'Other', 1, 0),
    ('CoachesVotes_Avg', 'Coaches votes per game', 'Other', 2, 0),
]
POSITIONS = ['Key Forward', 'Gen. Forward', 'Mid-Forward', 'Midfielder', 'Key Defender', 'Gen. Defender', 'Ruck']
SOURCE = {
    'aflw': 'AFLW season player statistics, supplied data provider files. Underlying statistics: Champion Data / AFL.',
    'vflw': 'VFLW season player statistics, supplied data provider files. Underlying statistics: Champion Data / AFL.',
}


# Provider files still use old club names: the Southern Saints became the Sandringham Zebras in 2025.
RENAME = {'Southern Saints': 'Sandringham'}


def num(x):
    x = (x or '').strip()
    if x == '':
        return None
    try:
        f = float(x)
    except ValueError:
        return None
    return f


def load(folder):
    files = {}
    for f in glob.glob(os.path.join(folder, '*.csv')):
        m = re.search(r'(aflw|vflw)-player-stats-(\d{4})', os.path.basename(f).lower())
        if m:
            files[(m.group(1), int(m.group(2)))] = f
    if not files:
        sys.exit('No aflw/vflw season files found in ' + folder)
    return files


def build(folder):
    files = load(folder)
    names = {}  # (comp, season) -> set of names, for cross-competition flags
    raw = {}
    for (comp, season), f in sorted(files.items()):
        with open(f, encoding='utf-8-sig', newline='') as fh:
            raw[(comp, season)] = list(csv.DictReader(fh))
        names[(comp, season)] = {r['Player'].strip() for r in raw[(comp, season)]}

    index = {'built_from': 'provider season files', 'comps': {}}
    for (comp, season), rows in sorted(raw.items()):
        cols = rows[0].keys()
        keep = [s for s in STATS if s[0] in cols and any(num(r.get(s[0])) is not None for r in rows)]
        other = 'vflw' if comp == 'aflw' else 'aflw'
        other_names = names.get((other, season), set())
        seen = {}
        players = []
        for r in rows:
            name = r['Player'].strip()
            team = r['Team'].strip()
            team = RENAME.get(team, team)
            if team == 'Multiple':
                team = 'Multiple clubs'
            key = (name, team)
            seen[key] = seen.get(key, 0) + 1
            if seen[key] > 1:          # two different people with the same name at one club
                name = f'{name} ({seen[key]})'
            age = num(r.get('Age_Decimal')) or num(r.get('Age'))
            pos = (r.get('Position') or '').strip() or None
            vals = []
            for k, _, _, dp, _ in keep:
                x = num(r.get(k))
                vals.append(None if x is None else round(x, dp + 1))
            players.append([name, team, pos, None if age is None else round(age, 1), int(num(r['Matches']) or 0),
                            None if num(r.get('TimeOnGround')) is None else round(num(r['TimeOnGround']), 1),
                            1 if r['Player'].strip() in other_names else 0, vals])
        cov = {k: round(100 * sum(1 for r in rows if num(r.get(k)) is not None) / len(rows), 1) for k, *_ in keep}
        doc = {
            'comp': comp, 'season': season, 'source': SOURCE[comp],
            'fields': ['name', 'team', 'position', 'age', 'games', 'tog', 'also_other_comp', 'values'],
            'stats': [list(s) for s in keep], 'coverage': cov,
            'teams': sorted({p[1] for p in players}), 'positions': POSITIONS if any(p[2] for p in players) else [],
            'players': players,
        }
        os.makedirs(os.path.join(OUT, comp), exist_ok=True)
        body = json.dumps(doc, separators=(',', ':'), ensure_ascii=False)
        path = os.path.join(OUT, comp, f'{season}.json')
        open(path, 'w', encoding='utf-8').write(body)
        ver = hashlib.sha1(body.encode()).hexdigest()[:8]
        partial = sorted(k for k, c in cov.items() if c < 90)
        index['comps'].setdefault(comp, {})[str(season)] = {
            'file': f'data/{comp}/{season}.json', 'v': ver, 'players': len(players), 'stats': len(keep),
            'partial_stats': partial}
        print(f'{comp} {season}: {len(players)} players, {len(keep)} stats, {len(body)/1024:.0f} KB, partial={partial}')
    ix = os.path.join(OUT, 'womens-index.json')
    if os.path.exists(ix):   # keep the WAR entries written by build_womens_packs.py
        old = json.load(open(ix, encoding='utf-8'))
        if 'war' in old: index['war'] = old['war']
    open(ix, 'w', encoding='utf-8').write(json.dumps(index, separators=(',', ':')))


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    build(sys.argv[1])
