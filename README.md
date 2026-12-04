# Footy Lab

Free AFL and VFL analytics: WAR rankings, player profiles, the Stat Explorer and the AFL Readiness Score.

Live site: https://hugsmoyes.github.io/footy-lab/

## Women's side (AFLW + VFLW)

Separate from the men's pages and data. Pages live in `women/`, data in `data/aflw/` and `data/vflw/`
(one JSON file per season, fetched only when that season is opened), shared code in
`assets/fl-womens.js` and `assets/fl-womens.css`. Men's pages only get the Men's / Women's switch
(injected by `assets/dam.js`, links only, no women's data).

Rebuild the data from the provider season files (kept outside the repo):

    python3 tools/build_womens_data.py ~/Desktop/Footy\ Lab/womens-data

Blank provider cells stay blank (null), never zero.

Pages: `women/index.html` (home and sources), `women/war.html`, `women/players.html` (profiles, with WAR),
`women/lab/` (Club Lab) and `women/training-lab/` (Training Lab). The two Labs are copies of the men's Labs
with their own browser storage keys (`footylab.w.*`), so saved work never mixes with the men's.

Match-level data comes from fitzRoy (`~/Desktop/Footy Lab/womens-data/pull_womens.R`, run in R). Then:

    python3 tools/womens_war.py RAW_FITZROY SEASON_FILES WAR_OUT      # fit WAR (AFLW and VFLW separately)
    python3 tools/build_womens_packs.py RAW_FITZROY SEASON_FILES WAR_OUT .   # Lab packs, Lab WAR, data/*/war.json
    python3 tools/build_womens_tl_data.py                              # Training Lab data from the packs
    python3 tools/womens_chrome.py                                     # shared women's header and footer

Source credit (on every women's page): Champion Data / AFL via supplied provider season files, and the
AFL match centre feed via the fitzRoy R package.
