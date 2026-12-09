# Footy Lab

Free AFL and VFL analytics: WAR rankings, player profiles, the Stat Explorer and the VFL Recruitment Tool.

Live site: https://hugomoyes.github.io/Footy-Lab/

## Women's side (AFLW + VFLW)

Separate from the men's pages and data. Pages live in `women/`, data in `data/aflw/` and `data/vflw/`
(one JSON file per season, fetched only when that season is opened), shared code in
`assets/fl-womens.js` and `assets/fl-womens.css`. Men's pages only get the Men's / Women's switch
(injected by `assets/dam.js`, links only, no women's data).

Pages are built from the men's pages so both sides look the same: `women/index.html`, `aflw-war.html`,
`vflw-war.html`, `players.html` (AFLW profiles), `vflw-players.html`, `how-war-works.html`, plus the two Labs
(`women/lab/`, `women/training-lab/`, copies of the men's Labs with their own storage keys `footylab.w.*`).

WAR uses the Footy Lab VFL WAR formula unchanged; league average, replacement levels and points per win are
worked out from each women's competition. Match data comes from fitzRoy
(`~/Desktop/Footy Lab/womens-data/pull_womens.R`, run in R). Rebuild order:

    python3 tools/womens_vflwar.py RAW_FITZROY SEASON_FILES POS_FOLDER WAR_OUT
    python3 tools/build_womens_packs.py RAW_FITZROY SEASON_FILES WAR_OUT .
    python3 tools/build_womens_tl_data.py
    python3 tools/build_womens_pages.py SEASON_FILES WAR_OUT
    python3 tools/build_womens_list_status.py SEASON_FILES WAR_OUT/vflw_war_hist.csv LIST_STATUS.csv
    python3 tools/build_womens_recruit.py RAW_FITZROY SEASON_FILES WAR_OUT LIST_STATUS.csv UPLOADS recruit.json
    python3 tools/build_womens_recruit_page.py recruit.json
    python3 tools/womens_chrome.py
    python3 tools/womens_recolour.py

The VFLW Recruitment Tool (women/vflw-recruitment-tool.html) mirrors the men's tool. WAR for 2023 and 2024 is
scored with the 2025 to 2026 constants (womens_vflwar.py writes *_war_hist.csv). AFLW list history comes from
tools/data/womens_aflw_signings.csv, compiled from Wikipedia's AFLW draft and player movement pages and AFL.com.au.

Source credit (on every women's page): Champion Data / AFL via supplied provider season files, and the
AFL match centre feed via the fitzRoy R package.
