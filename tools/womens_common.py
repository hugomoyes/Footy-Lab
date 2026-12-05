"""Shared loading for the women's builders: one place for club renames and season-file fixes."""
import os
import numpy as np, pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
RENAME = {'Southern Saints': 'Sandringham'}   # rebranded 2024, first played as the Sandringham Zebras in 2025
RENAME_FROM = 2025


def load_season(seas_dir, comp, year, multiple='Multiple'):
    """Provider season file with club names fixed and known split players merged back into one row
    (games-weighted averages; totals added; age taken from the row that has one). See data/womens_merges.csv."""
    d = pd.read_csv(os.path.join(seas_dir, f'{comp}-player-stats-{year}.csv'))
    if int(year) >= RENAME_FROM: d['Team'] = d.Team.replace(RENAME)
    else: d['Team'] = d.Team.replace({v: k for k, v in RENAME.items()})
    if multiple != 'Multiple': d['Team'] = d.Team.replace({'Multiple': multiple})
    mf = os.path.join(HERE, 'data', 'womens_merges.csv')
    if os.path.exists(mf):
        for m in pd.read_csv(mf, dtype=str).itertuples():
            if m.comp != comp or m.season != str(year): continue
            rows = d[(d.Player == m.player) & (d.Team == m.team)]
            if len(rows) < 2: continue
            w = rows.Matches.astype(float); out = rows.iloc[0].copy()
            for c in d.columns:
                if c in ('Player', 'Team', 'Position'): continue
                v = rows[c]
                if c == 'Matches' or c.endswith('_Total'): out[c] = v.sum()
                elif c.startswith('Age'): out[c] = v.dropna().iloc[0] if v.notna().any() else np.nan
                elif pd.api.types.is_numeric_dtype(v): out[c] = np.average(v.fillna(0), weights=w) if v.notna().any() else np.nan
            d = pd.concat([d.drop(index=rows.index), out.to_frame().T], ignore_index=True)
            for c in d.columns:
                if c not in ('Player', 'Team', 'Position'): d[c] = pd.to_numeric(d[c], errors='coerce')
            d['Matches'] = d.Matches.astype(int)
    return d
