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

Blank provider cells stay blank (null), never zero. Source credit: Champion Data / AFL via supplied
provider files, shown on every women's page.
