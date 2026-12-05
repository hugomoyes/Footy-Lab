/* Team DNA: how each team played, from its per-game team season stats.
   Style axes are choices (kick or handball, contest or control) and are not called good or bad.
   Edges are where a team won or lost the game (clearances, territory, conversion) and are ranked.
   Every axis is a ratio or rate worked out from the built-in season file, then compared with the
   rest of that competition as a z-score (how many standard deviations from the league). */
(function (Lab) {
  'use strict';
  const U = Lab.U, vs = Lab.vs;

  /* poles: [low end, high end]. flip: a lower raw value is the better one (shown the other way). */
  const DIMS = [
    { id: 'volume', kind: 'style', name: 'Ball volume', poles: ['Direct, fewer touches', 'Lots of the ball'], unit: 'disposals a game', need: ['Disposals'], f: g => g('Disposals'), how: 'Disposals a game' },
    { id: 'kick', kind: 'style', name: 'Kick or handball', poles: ['Handball game', 'Kicking game'], unit: '% kicks', need: ['Kicks', 'Disposals'], f: g => 100 * g('Kicks') / g('Disposals'), how: 'Kicks as a share of disposals' },
    { id: 'mark', kind: 'style', name: 'Marking game', poles: ['Kicks to the ground', 'Kicks to a marking target'], unit: 'marks per 100 kicks', need: ['Marks', 'Kicks'], f: g => 100 * g('Marks') / g('Kicks'), how: 'Marks per 100 kicks' },
    { id: 'contest', kind: 'style', name: 'Contest or control', poles: ['Uncontested, control', 'Contested, inside'], unit: '% contested', need: ['ContestedPossessions', 'UncontestedPossessions'], f: g => 100 * g('ContestedPossessions') / (g('ContestedPossessions') + g('UncontestedPossessions')), how: 'Contested possessions as a share of all possessions' },
    { id: 'pressure', kind: 'style', name: 'Tackle pressure', poles: ['Lets them play', 'Tackles hard'], unit: 'tackles per 100 opp. disposals', need: ['Tackles', 'Disposals_Opposition'], f: g => 100 * g('Tackles') / g('Disposals_Opposition'), how: 'Tackles per 100 opposition disposals' },
    { id: 'fwdpress', kind: 'style', name: 'Forward pressure', poles: ['Light inside 50', 'Locks it in'], unit: 'tackles inside 50 per 100 entries', need: ['TacklesInside50', 'Inside50s'], f: g => 100 * g('TacklesInside50') / g('Inside50s'), how: 'Tackles inside 50 per 100 of our inside 50s' },
    { id: 'intercept', kind: 'style', name: 'Intercept game', poles: ['Few intercepts', 'Lives off intercepts'], unit: 'intercepts per 100 opp. disposals', need: ['Intercepts', 'Disposals_Opposition'], f: g => 100 * g('Intercepts') / g('Disposals_Opposition'), how: 'Intercepts per 100 opposition disposals' },
    { id: 'rebound', kind: 'style', name: 'Rebound', poles: ['Holds it in defence', 'Gets it out fast'], unit: 'rebound 50s per 100 opp. entries', need: ['Rebound50s', 'Inside50s_Opposition'], f: g => 100 * g('Rebound50s') / g('Inside50s_Opposition'), how: 'Rebound 50s per 100 opposition inside 50s' },
    { id: 'use', kind: 'edge', name: 'Ball use', unit: '% disposal efficiency', need: ['DisposalEfficiency'], f: g => g('DisposalEfficiency'), how: 'Disposal efficiency', good: 'Clean with the ball', bad: 'Loose with the ball' },
    { id: 'clear', kind: 'edge', name: 'Clearances', unit: '% of clearances won', need: ['TotalClearances', 'TotalClearances_Opposition'], f: g => 100 * g('TotalClearances') / (g('TotalClearances') + g('TotalClearances_Opposition')), how: 'Share of all clearances in their games', good: 'Wins the clearances', bad: 'Loses the clearances' },
    { id: 'ruck', kind: 'edge', name: 'Ruck', unit: '% of hitouts won', need: ['Hitouts', 'Hitouts_Opposition'], f: g => 100 * g('Hitouts') / (g('Hitouts') + g('Hitouts_Opposition')), how: 'Share of all hitouts in their games', good: 'Rules the ruck', bad: 'Beaten in the ruck' },
    { id: 'territory', kind: 'edge', name: 'Territory', unit: '% of inside 50s', need: ['Inside50s', 'Inside50s_Opposition'], f: g => 100 * g('Inside50s') / (g('Inside50s') + g('Inside50s_Opposition')), how: 'Share of all inside 50s in their games', good: 'Owns the territory', bad: 'Pinned back' },
    { id: 'convert', kind: 'edge', name: 'Conversion', unit: 'scores per 100 entries', need: ['Goals', 'Behinds', 'Inside50s'], f: g => 100 * (g('Goals') + g('Behinds')) / g('Inside50s'), how: 'Scoring shots that registered (goals + behinds) per 100 inside 50s', good: 'Turns entries into scores', bad: 'Wastes entries' },
    { id: 'hold', kind: 'edge', name: 'Defensive hold', flip: true, unit: 'opp. scores per 100 opp. entries', need: ['Goals_Opposition', 'Behinds_Opposition', 'Inside50s_Opposition'], f: g => 100 * (g('Goals_Opposition') + g('Behinds_Opposition')) / g('Inside50s_Opposition'), how: 'Opposition scores per 100 opposition inside 50s (lower is better)', good: 'Hard to score against', bad: 'Leaks scores' }
  ];
  const STYLE = DIMS.filter(d => d.kind === 'style'), EDGE = DIMS.filter(d => d.kind === 'edge');

  function parseCSV(text) {
    const rows = [], lines = String(text || '').split(/\r?\n/).filter(l => l.trim());
    const split = l => { const out = []; let cur = '', q = false; for (let i = 0; i < l.length; i++) { const ch = l[i]; if (q) { if (ch === '"' && l[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; } else if (ch === '"') q = true; else if (ch === ',') { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out; };
    const head = split(lines[0] || '');
    lines.slice(1).forEach(l => { const v = split(l), o = {}; head.forEach((h, i) => { o[h] = v[i]; }); rows.push(o); });
    return rows;
  }

  /* One competition's DNA: every team's raw value, z-score and rank on each axis. Cached per pack. */
  const cache = {};
  function build(key) {
    if (cache[key]) return cache[key];
    const X = (Lab.Packs || {})[key]; if (!X) return null;
    const rows = parseCSV(X.raw.teamStatsCsv).filter(r => r.Team && r.Team !== 'Average');
    const teams = rows.map(r => {
      const num = c => { const v = parseFloat(r[c]); return isNaN(v) ? null : v; };
      const raw = {};
      DIMS.forEach(d => { raw[d.id] = d.need.every(c => num(c) != null) ? d.f(num) : null; if (raw[d.id] != null && !isFinite(raw[d.id])) raw[d.id] = null; });
      return { team: r.Team, abbr: r.Abbreviation || r.Team.slice(0, 3).toUpperCase(), games: num('Matches'), raw, z: {}, rank: {} };
    });
    const dims = DIMS.filter(d => teams.filter(t => t.raw[d.id] != null).length >= 6);
    const league = {};
    dims.forEach(d => {
      const vals = teams.map(t => t.raw[d.id]).filter(v => v != null);
      const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
      const sd = Math.sqrt(vals.reduce((a, b) => a + (b - mean) * (b - mean), 0) / (vals.length - 1)) || 1;
      league[d.id] = { mean, sd, n: vals.length };
      teams.forEach(t => {
        if (t.raw[d.id] == null) return;
        const z = (t.raw[d.id] - mean) / sd; t.z[d.id] = d.flip ? -z : z;
        /* rank 1 = the high end (style) or the best (edge) */
        t.rank[d.id] = 1 + teams.filter(o => o.raw[d.id] != null && (d.flip ? o.raw[d.id] < t.raw[d.id] : o.raw[d.id] > t.raw[d.id])).length;
      });
    });
    const out = { key, comp: X.raw.competition, season: X.raw.season, teams, dims, league, by: new Map(teams.map(t => [t.team, t])) };
    cache[key] = out; return out;
  }

  /* Style words: the axes where the team sits furthest from the league. */
  function identity(t, D) {
    const tags = STYLE.filter(d => D.dims.includes(d) && Math.abs(t.z[d.id] || 0) >= 0.75).sort((a, b) => Math.abs(t.z[b.id]) - Math.abs(t.z[a.id])).slice(0, 4)
      .map(d => ({ d, text: t.z[d.id] > 0 ? d.poles[1] : d.poles[0], z: t.z[d.id] }));
    const e = EDGE.filter(d => D.dims.includes(d) && t.z[d.id] != null);
    const strong = e.filter(d => t.z[d.id] >= 0.6).sort((a, b) => t.z[b.id] - t.z[a.id]).slice(0, 2);
    const weak = e.filter(d => t.z[d.id] <= -0.6).sort((a, b) => t.z[a.id] - t.z[b.id]).slice(0, 2);
    return { tags, strong, weak };
  }
  /* Teams that play most like this one: closest on the style axes. */
  function similar(t, D, n) {
    const ids = STYLE.filter(d => D.dims.includes(d)).map(d => d.id);
    return D.teams.filter(o => o !== t).map(o => ({ o, d: Math.sqrt(ids.reduce((s, id) => s + Math.pow((t.z[id] || 0) - (o.z[id] || 0), 2), 0)) })).sort((a, b) => a.d - b.d).slice(0, n || 3);
  }
  const ord = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : (n % 10 < 4 ? n % 10 : 0)] || 'th');
  const fmtRaw = v => v == null ? '–' : Math.abs(v) >= 100 ? v.toFixed(0) : v.toFixed(1);
  Lab.TeamDNA = { DIMS, build, identity, similar };

  /* ---------- drawing ---------- */
  const ZMAX = 2.5;
  const xz = z => 50 + 50 * Math.max(-ZMAX, Math.min(ZMAX, z)) / ZMAX;
  function bar(d, t, c, D) {
    const z = t.z[d.id];
    if (z == null) return '';
    const L = D.league[d.id], x = xz(z), left = Math.min(50, x), w = Math.abs(x - 50);
    const cz = c && c.z[d.id] != null ? xz(c.z[d.id]) : null;
    const poles = d.kind === 'style' ? d.poles : [d.bad, d.good];
    const tone = d.kind === 'edge' ? (z >= 0.6 ? 'good' : z <= -0.6 ? 'bad' : '') : '';
    return `<div class="dna-row">
      <div class="dna-name"><b>${U.esc(d.name)}</b><span>${fmtRaw(t.raw[d.id])} ${U.esc(d.unit)} · league ${fmtRaw(L.mean)}</span></div>
      <div class="dna-pole l">${U.esc(poles[0])}</div>
      <div class="dna-track" role="img" aria-label="${U.esc(`${d.name}: ${t.team} ${z >= 0 ? poles[1] : poles[0]}, ${Math.abs(z).toFixed(1)} standard deviations from the league average${c && c.z[d.id] != null ? `; ${c.team} ${c.z[d.id] >= 0 ? poles[1] : poles[0]}, ${Math.abs(c.z[d.id]).toFixed(1)}` : ''}`)}">
        <i class="dna-mid"></i><i class="dna-fill ${tone}" style="left:${left}%;width:${w}%"></i>${cz != null ? `<i class="dna-cmp" style="left:${cz}%"></i>` : ''}<i class="dna-dot ${tone}" style="left:${x}%"></i>
      </div>
      <div class="dna-pole r">${U.esc(poles[1])}</div>
      <div class="dna-rank">${d.kind === 'edge' ? ord(t.rank[d.id]) : `${ord(t.rank[d.id])} <small>for ${U.esc(d.poles[1].toLowerCase())}</small>`}</div>
    </div>`;
  }

  function scatter(D, xd, yd, focus, cmp) {
    const W = 640, H = 460, P = 46;
    const pts = D.teams.filter(t => t.z[xd.id] != null && t.z[yd.id] != null);
    const lim = Math.max(2, ...pts.map(t => Math.max(Math.abs(t.z[xd.id]), Math.abs(t.z[yd.id])))) * 1.12;
    const sx = z => P + (W - 2 * P) * (z + lim) / (2 * lim), sy = z => H - P - (H - 2 * P) * (z + lim) / (2 * lim);
    const pole = (d, hi) => d.kind === 'style' ? d.poles[hi ? 1 : 0] : (hi ? d.good : d.bad);
    const dots = pts.map(t => { const on = t.team === focus, c = t.team === cmp; return `<g class="dna-pt${on ? ' on' : ''}${c ? ' cmp' : ''}" data-dnateam="${U.esc(t.team)}" tabindex="0" role="button" aria-label="${U.esc(t.team)}"><circle cx="${sx(t.z[xd.id]).toFixed(1)}" cy="${sy(t.z[yd.id]).toFixed(1)}" r="${on || c ? 9 : 6}"></circle><text x="${sx(t.z[xd.id]).toFixed(1)}" y="${(sy(t.z[yd.id]) - 12).toFixed(1)}">${U.esc(t.abbr)}</text></g>`; }).join('');
    return `<svg class="dna-map" viewBox="0 0 ${W} ${H}" role="img" aria-label="${U.esc(`${D.comp} ${D.season} teams by ${xd.name} and ${yd.name}`)}">
      <line x1="${P}" y1="${sy(0)}" x2="${W - P}" y2="${sy(0)}" class="ax"></line><line x1="${sx(0)}" y1="${P}" x2="${sx(0)}" y2="${H - P}" class="ax"></line>
      <text class="lab" x="${W - 6}" y="${H - 8}" text-anchor="end">${U.esc(pole(xd, true))} →</text><text class="lab" x="6" y="${H - 8}">← ${U.esc(pole(xd, false))}</text>
      <text class="lab" x="${sx(0) + 8}" y="${P - 14}">↑ ${U.esc(pole(yd, true))}</text><text class="lab" x="${sx(0) + 8}" y="${H - P + 22}">↓ ${U.esc(pole(yd, false))}</text>
      ${dots}</svg>`;
  }

  function heat(z) { if (z == null) return ''; const a = Math.min(1, Math.abs(z) / 2); return z >= 0 ? `background:rgba(15,154,79,${(0.08 + 0.55 * a).toFixed(2)})` : `background:rgba(194,94,20,${(0.08 + 0.55 * a).toFixed(2)})`; }

  Lab.Views.dna = {
    render(el, { ws }) {
      const keys = Object.keys(Lab.Packs || {}).filter(k => build(k)).sort();
      if (!keys.length) { el.innerHTML = '<div class="empty"><h3>No team season data loaded</h3></div>'; return; }
      const st = vs.dna = vs.dna || {};
      const wsPack = ws && Lab.packFor && Lab.packFor(ws);
      if (!st.key || !keys.includes(st.key) || (ws && st.ws !== ws.id)) {
        st.ws = ws ? ws.id : '';
        st.key = wsPack && keys.includes(wsPack.raw.competition + '|' + wsPack.raw.season) ? wsPack.raw.competition + '|' + wsPack.raw.season : keys[0];
        st.team = st.cmp = '';
      }
      const D = build(st.key), X = Lab.Packs[st.key];
      const res = n => { const r = X.resolve ? X.resolve(n || '') : n; return D.by.has(r) ? r : ''; };
      if (!D.by.has(st.team)) {
        st.team = (ws && res(ws.focus)) || D.teams[0].team;
        if (!st.cmp && ws) {
          if (ws.kind === 'opp') st.cmp = res(ws.ourTeam);
          else { const m = Lab.curMatch && Lab.curMatch(ws); st.cmp = m ? res(m.home === ws.focus ? m.away : m.home) : ''; }
        }
      }
      if (st.cmp === st.team || (st.cmp && !D.by.has(st.cmp))) st.cmp = '';
      const t = D.by.get(st.team), c = st.cmp ? D.by.get(st.cmp) : null;
      const avail = DIMS.filter(d => D.dims.includes(d));
      if (!avail.some(d => d.id === st.x)) st.x = avail.some(d => d.id === 'contest') ? 'contest' : avail[0].id;
      if (!avail.some(d => d.id === st.y)) st.y = avail.some(d => d.id === 'pressure') ? 'pressure' : avail[1].id;
      const xd = DIMS.find(d => d.id === st.x), yd = DIMS.find(d => d.id === st.y);
      const id = identity(t, D), sim = similar(t, D, 3), cid = c ? identity(c, D) : null;
      const opts = sel => D.teams.slice().sort((a, b) => a.team.localeCompare(b.team)).map(o => `<option ${o.team === sel ? 'selected' : ''}>${U.esc(o.team)}</option>`).join('');
      const said = (x, who) => `${x.tags.length ? x.tags.map(g => `<span class="dna-tag">${U.esc(g.text)}</span>`).join('') : '<span class="muted">Close to the league average on every style axis.</span>'}`;
      const edgesLine = x => [x.strong.length ? `<b class="pos">Strong:</b> ${x.strong.map(d => `${U.esc(d.good.toLowerCase())} (${ord(t.rank[d.id])})`).join(', ')}` : '', x.weak.length ? `<b class="neg">Weak:</b> ${x.weak.map(d => `${U.esc(d.bad.toLowerCase())} (${ord(t.rank[d.id])})`).join(', ')}` : ''].filter(Boolean).join(' · ') || 'No edge far from the league average.';
      el.innerHTML = `
      <section class="card"><div class="card-h"><div><h2>Team DNA</h2><p>How every ${U.esc(D.comp)} team played in ${U.esc(D.season)}, from per-game team season stats. Style axes are choices, so they aren’t called good or bad. Edges are where games are won and lost, so they’re ranked.</p></div>
        <div class="ctl">${keys.length > 1 ? `<span class="seg" role="group" aria-label="Competition">${keys.map(k => `<button data-dnakey="${U.esc(k)}" class="${k === st.key ? 'on' : ''}">${U.esc(k.replace('|', ' '))}</button>`).join('')}</span>` : ''}</div></div>
        <div class="f-row"><div class="f"><label for="dnaT">Team</label><select id="dnaT">${opts(st.team)}</select></div><div class="f"><label for="dnaC">Compare with</label><select id="dnaC"><option value="">Nobody</option>${opts(st.cmp)}</select></div></div>
      </section>
      <section class="card dna-id"><div class="dna-id-grid">
        <div><span class="k">${U.esc(D.comp + ' ' + D.season)} · ${t.games || '?'} games</span><h2 class="dna-team">${U.esc(t.team)}</h2><div class="dna-tags">${said(id)}</div><p class="small" style="margin-top:8px">${edgesLine(id)}</p></div>
        <div class="dna-sim"><span class="k">Plays most like</span>${sim.map(s => `<button class="dna-simb" data-dnateam="${U.esc(s.o.team)}">${U.esc(s.o.team)}</button>`).join('')}<p class="small muted">Closest on the eight style axes.</p></div>
        ${c ? `<div class="dna-sim"><span class="k">Compared with</span><b class="dna-cmpname">${U.esc(c.team)}</b><div class="dna-tags">${said(cid)}</div></div>` : ''}
      </div>
      ${ws && Lab.newFinding ? `<div class="ctl" style="margin-top:10px"><button class="btn sm" id="dnaFd">+ Finding from this DNA</button></div>` : ''}</section>
      <div class="dna-cols">
        <section class="card"><div class="card-h"><div><h3>Style</h3><p>Where ${U.esc(t.team)} sits between two ways of playing.${c ? ` <span class="dna-key"><i class="dna-cmp-k"></i> ${U.esc(c.team)}</span>` : ''}</p></div></div>${STYLE.filter(d => D.dims.includes(d)).map(d => bar(d, t, c, D)).join('')}</section>
        <section class="card"><div class="card-h"><div><h3>Edges</h3><p>Where they won or lost the game. Rank 1 is the best in the league.${c ? ` <span class="dna-key"><i class="dna-cmp-k"></i> ${U.esc(c.team)}</span>` : ''}</p></div></div>${EDGE.filter(d => D.dims.includes(d)).map(d => bar(d, t, c, D)).join('')}</section>
      </div>
      <section class="card"><div class="card-h"><div><h3>League map</h3><p>Every team on two axes. The middle lines are the league average. Click a team to open its DNA.</p></div>
        <div class="ctl"><label class="small">Across <select id="dnaX" class="mini">${avail.map(d => `<option value="${d.id}" ${d.id === st.x ? 'selected' : ''}>${U.esc(d.name)}</option>`).join('')}</select></label><label class="small">Up <select id="dnaY" class="mini">${avail.map(d => `<option value="${d.id}" ${d.id === st.y ? 'selected' : ''}>${U.esc(d.name)}</option>`).join('')}</select></label></div></div>
        ${scatter(D, xd, yd, st.team, st.cmp)}</section>
      <section class="card"><div class="card-h"><div><h3>Every team</h3><p>Green is the high end of a style axis or a strength; orange is the low end or a weakness. Darker is further from the league average. Click a row to open that team.</p></div></div>
        <div class="tw"><table class="compact dna-heat"><thead><tr><th class="l">Team</th>${avail.map(d => `<th title="${U.esc(d.how)}">${U.esc(d.name)}</th>`).join('')}</tr></thead><tbody>
        ${D.teams.slice().sort((a, b) => a.team.localeCompare(b.team)).map(o => `<tr class="click${o.team === st.team ? ' sel' : ''}" data-dnateam="${U.esc(o.team)}"><td class="l"><b>${U.esc(o.team)}</b></td>${avail.map(d => `<td style="${heat(o.z[d.id])}" title="${U.esc(`${o.team}: ${fmtRaw(o.raw[d.id])} ${d.unit}, ${ord(o.rank[d.id])}`)}">${o.z[d.id] == null ? '–' : (o.z[d.id] > 0 ? '+' : '') + o.z[d.id].toFixed(1)}</td>`).join('')}</tr>`).join('')}
        </tbody></table></div></section>
      <details class="sec card"><summary><b>How Team DNA is worked out</b></summary>
        <p class="small" style="margin-top:10px">Each axis is a rate from the ${U.esc(D.comp + ' ' + D.season)} team season file (per-game averages, which include any finals the team played). Each team is compared with the other ${D.teams.length - 1} as a z-score: the number of standard deviations from the league average, shown from −2.5 to +2.5. Rates like “per 100 opposition disposals” stop a side that sees more of the ball from looking busier than it is. Style axes overlap (sides with lots of the ball tend to be less contested), so read them together.</p>
        <table class="compact"><thead><tr><th class="l">Axis</th><th class="l">Worked out as</th><th class="l">League average</th></tr></thead><tbody>${avail.map(d => `<tr><td class="l"><b>${U.esc(d.name)}</b></td><td class="l">${U.esc(d.how)}</td><td class="l">${fmtRaw(D.league[d.id].mean)} ${U.esc(d.unit)}</td></tr>`).join('')}</tbody></table>
        ${DIMS.length > avail.length ? `<p class="small muted">Not in the ${U.esc(D.comp)} file, so left out: ${DIMS.filter(d => !avail.includes(d)).map(d => U.esc(d.name)).join(', ')}.</p>` : ''}
      </details>`;

      U.$$('[data-dnakey]', el).forEach(b => b.onclick = () => { st.key = b.dataset.dnakey; st.team = st.cmp = ''; st.x = st.y = ''; if (ws) st.ws = ws.id; Lab.render(); });
      U.$('#dnaT', el).onchange = e => { st.team = e.target.value; Lab.render(); };
      U.$('#dnaC', el).onchange = e => { st.cmp = e.target.value; Lab.render(); };
      U.$('#dnaX', el).onchange = e => { st.x = e.target.value; Lab.render(); };
      U.$('#dnaY', el).onchange = e => { st.y = e.target.value; Lab.render(); };
      U.$$('[data-dnateam]', el).forEach(n => { const go = () => { if (n.dataset.dnateam === st.team) return; st.team = n.dataset.dnateam; Lab.render(); window.scrollTo({ top: 0, behavior: 'smooth' }); }; n.onclick = go; n.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }; });
      const fd = U.$('#dnaFd', el);
      if (fd) fd.onclick = () => {
        const words = id.tags.map(g => g.text.toLowerCase());
        const stat = DIMS.filter(d => D.dims.includes(d) && t.z[d.id] != null && Math.abs(t.z[d.id]) >= 0.75).map(d => `${d.name}: ${fmtRaw(t.raw[d.id])} ${d.unit} (${ord(t.rank[d.id])}, league ${fmtRaw(D.league[d.id].mean)})`).join('; ');
        Lab.newFinding({ title: `How ${t.team} play: ${words.slice(0, 2).join(', ') || 'close to the league average'}`, observation: `${t.team} ${words.length ? 'stand out for: ' + words.join(', ') : 'sit near the league average on every style axis'}.`, stat, n: t.games, source: `Team DNA, ${D.comp} ${D.season} team season stats (per-game averages)` });
      };
    }
  };
})(window.Lab);
