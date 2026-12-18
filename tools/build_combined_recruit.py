"""Merge the WAFL players (build_wafl_recruit.py) into the VFL Recruitment Tool, making the combined Recruitment Tool.
Usage: build_combined_recruit.py WAFL_JSON   (rewrites vfl-recruitment-tool.html in place; safe to re-run)
The VFL players and every VFL number stay exactly as published; WAFL players are appended with lg='WAFL'."""
import sys, os, json
HERE = os.path.dirname(os.path.abspath(__file__)); PAGE = os.path.join(os.path.dirname(HERE), 'vfl-recruitment-tool.html')
W = json.load(open(sys.argv[1]))
s = open(PAGE).read(); a = s.index('window.FL_HUB=') + len('window.FL_HUB=')
hub, end = json.JSONDecoder().raw_decode(s[a:])
VP = [p for p in hub['players'] if p.get('lg', 'VFL') == 'VFL']; OFF = len(VP)
hub['players'] = VP + W['players']
# who made it and track record: WAFL rows join the VFL ones (lookalike indices shifted past the VFL players)
hub['meta']['made'] = [x for x in hub['meta']['made'] if x.get('lg', 'VFL') == 'VFL'] + \
    [dict(x, lg='WAFL', lk=[dict(k, i=k['i'] + OFF) for k in x['lk']]) for x in W['meta'].get('made', [])]
hub['meta']['made'].sort(key=lambda x: (-x['y'], -x['ag']))
hub['meta']['track'] = [x for x in hub['meta']['track'] if x.get('lg', 'VFL') == 'VFL'] + [dict(x, lg='WAFL') for x in W['meta'].get('track', [])]
m = W['meta']; t4 = m['test4']
hub['meta']['name'] = 'Recruitment Tool'
hub['meta']['wafl'] = {k: m[k] for k in ('rates', 'cuts', 'test4', 'auc_afl', 'n', 'pickups', 'ppw')}
MARK = '<p><b>WAFL players.</b>'
meth = hub['meta']['method'].split(MARK)[0]
meth += (MARK + f" Every player with 5+ WAFL games in 2026 ({m['n']}) goes through the VFL translation above unchanged (the WAFL backtest found the VFL factor "
         "predicted WAFL players' AFL output as well as a WAFL-specific one). 2026 WAFL numbers are season totals (finals included): eight basic stats from FootyFacts, plus clearances, contested and "
         "uncontested possessions, contested marks and frees from footyinfo. Intercepts, rebound 50s, tackles inside 50, score involvements and disposal efficiency "
         "come from his 2025 WAFL season at a fifth of the weight, or the WAFL position average, so WAFL projections are rougher than VFL ones. Earlier seasons (2022 to 2025) come from the AFL's "
         "WAFL match files via fitzRoy.</p>"
         f"<p><b>WAFL WAR and level.</b> The WAFL has no Footy Lab WAR, so it is rebuilt with the VFL WAR method: equity estimated from box-score stats (r {m['equity']['basic']} with real "
         f"equity on the eight 2026 stats, {m['equity']['full']} on the full set), club adjustment from the ladder, replacement level from players outside a club's top 20 and off AFL "
         f"lists, and {m['ppw']} points per win. Club WAR tracks win rate (r 0.92). WAFL level ranks WAR per game against WAFL players at his position. Positions are read from his "
         "stats and height by a model trained on the VFL tool's positions (about 4 in 5 right), so check the position on any card you rely on.</p>"
         f"<p><b>WAFL pick-up board and AFL games chance.</b> Same model form as the VFL board, trained on WAFL 2022 to 2025 with a hand-checked list of {m['pickups']} pick-ups "
         "(mid-season draftees counted for the season they were picked from). Walk-forward test, each of 2024 and 2025 predicted from earlier seasons only: AUC "
         f"{t4['auc_model']} against {t4['auc_base']} for WAFL WAR and age alone, on {t4['events']} pick-ups with 5+ games. Most WAFL draftees play few senior games first, so the "
         f"board misses most draft-age picks. Tier cut-offs are scaled to the WAFL pool. The AFL games chance for listed WAFL players is weaker (AUC {m['auc_afl']}, 138 player-seasons). "
         "Who made it and the track record include WAFL pick-ups from 2022 to 2025 (those with 5+ games that season) and the WAFL board's top 12 for 2023 (trained on the other seasons, as the VFL boards are) and for 2024 and 2025 (walk-forward). Club fits use the same AFL 2027 club needs sheet as the VFL cards. Its positional needs are analyst inferences from list changes, and four clubs are rated low confidence, so read each fit with its confidence.</p>")
hub['meta']['method'] = meth
out = s[:a] + json.dumps(hub, separators=(',', ':'), ensure_ascii=False) + s[a + end:]
open(PAGE, 'w').write(out)
print('players', len(hub['players']), 'WAFL', len(W['players']))
