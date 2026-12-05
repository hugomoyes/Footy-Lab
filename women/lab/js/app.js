/* Club Lab: shell with three jobs (review our games, scout the opponent, findings and report), workspace header,
   section status, routing, drawer, tooltip, backup reminder and the match being worked on. */
(function (Lab) {
  'use strict';
  const U = Lab.U, M = Lab.Model;
  Lab.Views = Lab.Views || {};
  Lab.vs = Lab.vs || {};          // view state (not persisted)
  Lab.localVideos = {};           // matchId -> {url, name}; this session only

  /* Three jobs: review our games, scout the opponent, and findings and report (which covers both). */
  const JOBS = [{ id: 'team', label: 'Review our games' }, { id: 'opp', label: 'Scout the opponent' }, { id: 'rep', label: 'Findings & report' }];
  const SUB = {
    team: [['team', 'Season'], ['dna', 'Team DNA'], ['players', 'Players'], ['matches', 'Matches'], ['review', 'Match review'], ['code', 'Video & code'], ['explore', 'Explore']],
    opp: [['team', 'Their season'], ['dna', 'Team DNA'], ['players', 'Players'], ['matches', 'Their games'], ['review', 'Game analysis'], ['code', 'Video & code'], ['explore', 'Explore']],
    rep: [['findings', 'Findings'], ['report', 'Report']]
  };
  const jobOf = id => ['findings', 'report'].includes(id) ? 'rep' : M.mode();
  const TABS = () => SUB[jobOf(current)].map(([id, label]) => ({ id, label })).concat([{ id: 'home' }, { id: 'data' }]);
  const ALL_TABS = ['home', 'team', 'dna', 'players', 'matches', 'review', 'code', 'explore', 'findings', 'report', 'data'];
  const NEEDS_WS = ['team', 'players', 'matches', 'review', 'code', 'explore', 'findings', 'report'];
  const lastTab = { team: 'team', opp: 'team', rep: 'report' };
  Lab.isOpp = () => M.mode() === 'opp';
  let current = (location.hash || '').slice(1);
  if (current === 'video') { current = 'code'; history.replaceState(null, '', '#code'); }

  /* ---------- section status: empty / in progress / complete ---------- */
  const SECTIONS_TEAM = [
    { id: 'matches', label: 'Matches', tab: 'matches' },
    { id: 'reviews', label: 'Match reviews', tab: 'review' },
    { id: 'coding', label: 'Coded events', tab: 'code', optional: true },
    { id: 'video', label: 'Video & clips', tab: 'code', optional: true },
    { id: 'findings', label: 'Findings', tab: 'findings' },
    { id: 'report', label: 'Report', tab: 'report' }
  ];
  const SECTIONS_OPP = [
    { id: 'matches', label: 'Matches', tab: 'matches' },
    { id: 'reviews', label: 'Match analysis', tab: 'review', optional: true },
    { id: 'coding', label: 'Coded events', tab: 'code' },
    { id: 'video', label: 'Video & clips', tab: 'code' },
    { id: 'findings', label: 'Findings', tab: 'findings' },
    { id: 'report', label: 'Report', tab: 'report' }
  ];
  const sectionsFor = w => (w && w.kind === 'opp') ? SECTIONS_OPP : SECTIONS_TEAM;
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : /(ch|sh)$/.test(w) ? 'es' : 's'}`;
  function sectionStatus(w) {
    w = w || M.ws();
    if (!w) return {};
    const opp = w.kind === 'opp';
    const ms = M.wsMatches(w), ids = new Set(ms.map(m => m.id));
    const tl = M.tl;
    const fl = opp ? M.state.findings.filter(x => x.workspaceId === w.id) : tl.findings.filter(x => x.workspaceId === w.id);
    const facts = {
      matches: { n: ms.length, text: ms.length ? plural(ms.length, 'match') : 'No matches added' },
      reviews: (() => { const r = tl.reviews.filter(x => x.workspaceId === w.id); return { n: r.length, text: w.kind === 'opp' ? (r.length ? `${plural(r.length, 'game')} analysed` : 'No games analysed yet') : r.length ? `${plural(r.length, 'match review')}` : 'No match reviews yet' }; })(),
      coding: (() => { const ev = M.state.events.filter(e => ids.has(e.matchId)); const t = new Set(ev.map(e => e.templateId)).size; return { n: ev.length, text: ev.length ? `${ev.length} events, ${plural(t, 'template')}` : opp ? 'Nothing coded' : 'Nothing coded (optional)' }; })(),
      video: (() => { const v = ms.filter(m => (M.state.videos[m.id] || {}).url || (M.state.videos[m.id] || {}).fileName).length; const c = M.state.clips.filter(x => ids.has(x.matchId)).length; return { n: v + c, text: v || c ? `${plural(v, 'match video')}, ${plural(c, 'clip')}` : opp ? 'No video linked' : 'No video linked (optional)' }; })(),
      findings: { n: fl.length, text: fl.length ? `${plural(fl.length, 'finding')}${opp ? '' : `, ${fl.filter(x => x.followUp && x.followStatus !== 'Done').length} open follow-ups`}` : 'No findings yet' },
      report: (() => { const n = fl.filter(x => x.inReport && (opp ? true : x.status === 'Ready for report')).length; return { n, text: n ? `${plural(n, 'finding')} ${opp ? 'in the report' : 'ready for a report'}` : opp ? 'Nothing in the report yet' : 'Nothing marked ready yet' }; })()
    };
    const out = {};
    sectionsFor(w).forEach(s => { const f = facts[s.id]; out[s.id] = Object.assign({}, s, f, { state: (w.done || {})[s.id] ? 'complete' : f.n ? 'progress' : 'empty' }); });
    return out;
  }
  Object.defineProperty(Lab, 'SECTIONS', { get: () => sectionsFor(M.ws()) });
  Lab.sectionsFor = sectionsFor;
  Lab.sectionStatus = sectionStatus;
  Lab.statusPill = st => `<span class="st st-${st.state}">${st.state === 'complete' ? 'Complete' : st.state === 'progress' ? 'In progress' : st.optional ? 'Optional' : 'Empty'}</span>`;
  Lab.markDone = (secId, val) => { const w = M.ws(); if (!w) return; const d = Object.assign({}, w.done || {}); d[secId] = val; M.updateWorkspace(w.id, { done: d }); };
  Lab.doneToggle = secId => { const w = M.ws(); if (!w) return ''; const on = (w.done || {})[secId]; return `<label class="done-t"><input type="checkbox" data-done="${secId}" ${on ? 'checked' : ''}> Mark ${U.esc((sectionsFor(w).find(s => s.id === secId) || {}).label || '').toLowerCase()} complete</label>`; };

  /* ---------- workspace header ---------- */
  Lab.wsLabel = w => w.kind === 'opp' ? `${w.ourTeam ? w.ourTeam + ' v ' : ''}${w.opponent}${w.round ? ', ' + w.round : ''}${w.season ? ' ' + w.season : ''}` : `${w.team || 'Our team'}, ${[w.competition, w.season].filter(Boolean).join(' ')}`;
  function renderHead() {
    const w = M.ws(), el = U.$('#ws'), opp = Lab.isOpp(), rep = jobOf(current) === 'rep';
    const list = M.workspaces(opp ? 'opp' : 'team');
    const pick = `<div class="ws-pick"><label for="wsSel">${opp ? 'Opponent' : 'Team season'}</label><select id="wsSel"><option value="">${list.length ? (opp ? 'Choose an opponent…' : 'Choose a team season…') : (opp ? 'No opponents yet' : 'No team seasons yet')}</option>${list.map(x => `<option value="${x.id}" ${w && x.id === w.id ? 'selected' : ''}>${U.esc(Lab.wsLabel(x))}</option>`).join('')}<option value="__new">${opp ? '+ New opponent…' : '+ New team season…'}</option></select>${w ? `<button class="btn sm on-dark" id="wsEdit">Edit</button>` : ''}<button class="btn sm on-dark" id="wsAll">All seasons &amp; opponents</button></div>`;
    if (!w) {
      el.innerHTML = `<div><span class="dam-pin">Club Lab · Beta</span><h1>Club <em>Lab</em></h1><div class="ws-meta">${opp ? 'Scout the next opponent' : 'Review your own games'}</div>
        <div class="ws-cov">${opp ? 'Pick the club you\'re playing: their results, team and player numbers and games load straight in. Code and clip their games, and add what you find to the report.' : 'Pick your club and season: results, team stats and players load straight in. Review each game, code and clip your vision, and build the report for coaches.'} Matches, coding and clips are shared between the two.</div></div>${pick}`;
    } else {
      const meta = opp ? [w.competition, w.season, w.round ? 'Round ' + String(w.round).replace(/^r(ound)?\s*/i, '') : '', w.date, w.venue].filter(Boolean).map(U.esc).join(' · ') : [w.competition, w.season, w.note].filter(Boolean).map(U.esc).join(' · ');
      const title = opp ? (w.ourTeam ? `${U.esc(w.ourTeam)} v <em>${U.esc(w.opponent)}</em>` : `<em>${U.esc(w.opponent)}</em>`) : `${U.esc(w.team || 'Our team')} <em>${U.esc(w.season || '')}</em>`;
      el.innerHTML = `<div><span class="dam-pin">Club Lab · Beta · ${rep ? 'Findings & report' : opp ? 'Opponent' : 'Our team'}</span><h1>${title}</h1><div class="ws-meta">${meta || 'Details not entered'}</div></div>${pick}`;
    }
    U.$('#wsSel').onchange = e => { const v = e.target.value; if (v === '__new') { e.target.value = w ? w.id : ''; Lab.openFixtureForm(null, opp ? 'opp' : 'team'); return; } M.selectWorkspace(v); go(v ? (current === 'home' ? 'team' : current) : 'home'); };
    const we = U.$('#wsEdit'); if (we) we.onclick = () => Lab.openFixtureForm(w.id);
    U.$('#wsAll').onclick = () => go('home');
  }
  Lab.fixtureLabel = Lab.wsLabel;

  function renderTabs() {
    const hasWs = !!M.ws(), job = jobOf(current);
    const jobs = `<div class="jobs" role="tablist" aria-label="Club Lab">${JOBS.map(j => `<button role="tab" aria-selected="${j.id === job && current !== 'home' && current !== 'data'}" data-job="${j.id}">${j.label}</button>`).join('')}<a class="jobs-data${current === 'data' ? ' on' : ''}" href="#data" data-tabgo="data">Backup &amp; data</a></div>`;
    const subs = `<div class="subtabs" role="tablist" aria-label="${U.esc((JOBS.find(j => j.id === job) || {}).label || '')}">${SUB[job].map(([id, label]) => `<button role="tab" aria-selected="${id === current}" data-tab="${id}" ${NEEDS_WS.includes(id) && !hasWs ? `disabled data-tip="Choose ${Lab.isOpp() ? 'an opponent' : 'a team season'} first"` : ''}>${label}</button>`).join('')}</div>`;
    U.$('#tabs').innerHTML = jobs + backupNag() + subs;
    U.$$('#tabs [data-tab]').forEach(b => b.onclick = () => go(b.dataset.tab));
    U.$$('#tabs [data-tabgo]').forEach(a => a.onclick = e => { e.preventDefault(); go(a.dataset.tabgo); });
    U.$$('#tabs [data-job]').forEach(b => b.onclick = () => {
      const j = b.dataset.job;
      if (j === 'rep') { go(lastTab.rep); return; }
      if (M.mode() !== j) M.setMode(j);
      go(M.ws() ? lastTab[j] : 'home');
    });
    const bn = U.$('#bkNow'), bl = U.$('#bkLater');
    if (bn) bn.onclick = () => Lab.backupNow();
    if (bl) bl.onclick = () => { BK.snooze = BK.changes + 40; saveBK(); renderTabs(); };
  }

  /* ---------- backup reminder ----------
     Everything lives in this browser, so after a session's worth of changes (or a few days) the Lab asks for a backup. */
  const BKEY = 'footylab.w.backup.v1';
  let BK = { at: '', changes: 0, snooze: 0 };
  try { BK = Object.assign(BK, JSON.parse(localStorage.getItem(BKEY) || '{}')); } catch (e) { /* ignore */ }
  const saveBK = () => { try { localStorage.setItem(BKEY, JSON.stringify(BK)); } catch (e) { /* ignore */ } };
  function backupNag() {
    if (!M.ws() && !M.workspaces('team').length && !M.workspaces('opp').length) return '';
    const days = BK.at ? (Date.now() - Date.parse(BK.at)) / 864e5 : Infinity;
    const due = BK.changes >= 30 && BK.changes >= BK.snooze && (days > 2 || BK.changes >= 150);
    if (!due) return '';
    return `<div class="bk-nag" role="status"><span><b>Back up your work.</b> ${BK.changes} changes since ${BK.at ? `your last backup (${U.esc(BK.at.slice(0, 10))})` : 'you started'}. Everything is saved in this browser only, so clearing it or changing computers loses it.</span><span class="ctl"><button class="btn sm g" id="bkNow">Download backup</button><button class="btn sm" id="bkLater">Later</button></span></div>`;
  }
  Lab.backupNow = function () {
    U.download(`club-lab-backup-${U.today()}.json`, M.exportAll(true), 'application/json');
    BK = { at: new Date().toISOString(), changes: 0, snooze: 0 }; saveBK(); renderTabs();
    U.toast('Backup downloaded. Keep it somewhere safe (a club drive or email).');
  };
  Lab.backupInfo = () => Object.assign({}, BK);
  M.on(reason => { if (reason === 'ws' && !M.ws()) return; BK.changes++; saveBK(); });

  /* ---------- the match you're working on, per team season or opponent (kept between visits) ---------- */
  const CKEY = 'footylab.w.current.v1';
  let CUR = {};
  try { CUR = JSON.parse(localStorage.getItem(CKEY) || '{}') || {}; } catch (e) { CUR = {}; }
  Lab.curMatch = function (w) {
    w = w || M.ws(); if (!w) return null;
    const ms = M.wsAllMatches(w); if (!ms.length) return null;
    const m = ms.find(x => x.id === CUR[w.id]); if (m) return m;
    const inc = M.wsMatches(w), played = inc.filter(x => M.result(x, w.focus));
    return played[played.length - 1] || inc[inc.length - 1] || ms[ms.length - 1];
  };
  Lab.setCurMatch = function (w, id) { if (!w) return; CUR[w.id] = id; try { localStorage.setItem(CKEY, JSON.stringify(CUR)); } catch (e) { /* ignore */ } };

  /* ---------- a new team season or opponent loads its games from the built-in results ---------- */
  Lab.loadSeasonGames = function (w) {
    const X = w && Lab.packFor && Lab.packFor(w); if (!X || !X.ok || X.raw.season !== String(w.season)) return 0;
    const team = X.resolve(w.focus); if (!team) return 0;
    const have = new Set(M.state.matches.map(m => m.packId).filter(Boolean));
    const keyOf = (season, rd, h, a) => [season, String(rd).toUpperCase(), h, a].join('|');
    const haveKey = new Set(M.state.matches.map(m => keyOf(m.season, m.round, X.resolve(m.home) || m.home, X.resolve(m.away) || m.away)));
    const score = q => { const [gl, b] = q[3].split('.').map(Number); return `${gl}.${b} (${6 * gl + b})`; };
    let n = 0;
    X.teamGames(team).forEach(g => {
      if (have.has(g.m.id) || haveKey.has(keyOf(X.raw.season, g.rd, g.m.home, g.m.away))) return;
      M.addMatch({ season: X.raw.season, round: g.rd, competition: X.raw.competition, date: g.date, venue: g.venue, home: g.m.home, away: g.m.away, homeScore: score(g.m.hq), awayScore: score(g.m.aq), packId: g.m.id }, true); n++;
    });
    return n;
  };
  /* ---------- tooltip ---------- */
  const tip = U.$('#tip');
  document.addEventListener('mouseover', e => { const t = e.target.closest && e.target.closest('[data-tip]'); if (!t) { tip.classList.remove('on'); return; } tip.innerHTML = t.getAttribute('data-tip'); tip.classList.add('on'); });
  document.addEventListener('mousemove', e => {
    if (!tip.classList.contains('on')) return;
    const w = tip.offsetWidth, h = tip.offsetHeight; let x = e.clientX + 14, y = e.clientY + 14;
    if (x + w > innerWidth - 8) x = e.clientX - w - 14; if (y + h > innerHeight - 8) y = e.clientY - h - 14;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  });

  /* ---------- drawer ---------- */
  let lastFocus = null;
  Lab.openDrawer = function (html, onMount) {
    const d = U.$('#drawer');
    if (Lab.onDrawerClose) { const f = Lab.onDrawerClose; Lab.onDrawerClose = null; f(); }
    if (!Lab.drawerOpen()) lastFocus = document.activeElement;
    d.innerHTML = html; d.classList.add('on'); d.setAttribute('aria-hidden', 'false'); U.$('#scrim').classList.add('on');
    const c = d.querySelector('[data-close]'); if (c) c.onclick = Lab.closeDrawer;
    if (onMount) onMount(d);
    const f = d.querySelector('input:not([type=checkbox]):not([type=radio]),select,textarea,button:not([data-close])'); if (f) f.focus();
  };
  Lab.closeDrawer = function () { const d = U.$('#drawer'); if (Lab.onDrawerClose) { const f = Lab.onDrawerClose; Lab.onDrawerClose = null; f(); } d.classList.remove('on'); d.setAttribute('aria-hidden', 'true'); U.$('#scrim').classList.remove('on'); if (lastFocus && document.contains(lastFocus)) lastFocus.focus(); };
  Lab.drawerOpen = () => U.$('#drawer').classList.contains('on');
  U.$('#scrim').onclick = () => Lab.closeDrawer();
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && Lab.drawerOpen()) Lab.closeDrawer(); });

  /* ---------- team season form ---------- */
  Lab.openFixtureForm = function (id, kind) {
    const w0 = id ? M.findWs(id) : null;
    if ((w0 ? w0.kind : kind || M.mode()) === 'opp') return oppForm(w0);
    const w = w0;
    const teamsFor = comp => [...new Set(Object.values(Lab.Packs || {}).filter(p => p.raw.competition === comp).flatMap(p => p.teams))].sort();
    const comp0 = w ? w.competition : 'VFLW';
    Lab.openDrawer(`<div class="drawer-h"><div><span class="k">${w ? 'Edit team season' : 'New team season'}</span><h2 id="drawerTitle">${w ? U.esc(Lab.wsLabel(w)) : 'Your club'}</h2></div><button class="btn sm" data-close>Cancel</button></div>
      <div class="drawer-b"><div class="form">
        <label>Competition<select id="fComp">${Lab.Library.COMPETITIONS.map(c => `<option ${c === comp0 ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
        <label>Season<input id="fSeason" value="${U.esc(w ? w.season : String(new Date().getFullYear()))}" inputmode="numeric"></label>
        <label class="full">Our club *<input id="fTeam" list="fTeams" value="${U.esc(w ? w.team : '')}" placeholder="The club you work for"></label>
        <datalist id="fTeams"></datalist>
        <label class="full">Note for staff<input id="fNote" value="${U.esc(w ? w.note : '')}" placeholder="optional"></label>
      </div>
      <p class="sub" id="fHint" style="margin-top:8px"></p>
      <div class="ctl" style="margin-top:12px"><button class="btn g" id="fSave">${w ? 'Save' : 'Create team season'}</button></div><div id="fErr" class="warnline hidden"></div></div>`, d => {
      const hint = () => {
        const comp = U.$('#fComp', d).value, season = U.$('#fSeason', d).value.trim();
        U.$('#fTeams', d).innerHTML = teamsFor(comp).map(t => `<option value="${U.esc(t)}">`).join('');
        const X = Lab.packFor({ competition: comp, season });
        U.$('#fHint', d).textContent = X && X.raw.season === season
          ? `${comp} ${season} season data is built in: pick the club from the list so its results, games, team stats and players load.`
          : `No built-in ${comp} ${season} season data. You can still add matches, import stats and code.`;
      };
      U.$('#fComp', d).onchange = hint; U.$('#fSeason', d).oninput = hint; hint();
      U.$('#fSave', d).onclick = () => {
        const v = { team: U.$('#fTeam', d).value.trim(), competition: U.$('#fComp', d).value, season: U.$('#fSeason', d).value.trim(), note: U.$('#fNote', d).value.trim() };
        const X = Lab.packFor(v);
        if (X && X.raw.season === v.season && X.resolve(v.team)) v.team = X.resolve(v.team);
        if (!v.team) { const e = U.$('#fErr', d); e.textContent = 'Choose your club.'; e.classList.remove('hidden'); return; }
        if (w) { M.updateWorkspace(w.id, v); synced.clear(); } else { const nw = M.addWorkspace(v, 'team'); const n = Lab.loadSeasonGames(nw); if (n) { M.emit('matches'); U.toast(`${n} ${nw.team} games loaded from the ${v.competition} ${v.season} results`); } go('team'); }
        Lab.closeDrawer();
      };
    });
  };

  /* Opponent form: pick the competition, season and opponent, the same way as our team season.
     Next-game details are optional (they show on the report). */
  function oppForm(w) {
    const tw = M.workspaces('team').find(x => x.id === M.tl.workspaceId);
    const teamsFor = comp => [...new Set(Object.values(Lab.Packs || {}).filter(p => p.raw.competition === comp).flatMap(p => p.teams).concat(M.teams()))].sort();
    const comp0 = w ? w.competition : (tw ? tw.competition : 'VFLW');
    Lab.openDrawer(`<div class="drawer-h"><div><span class="k">${w ? 'Edit opponent' : 'New opponent'}</span><h2 id="drawerTitle">${w ? U.esc(Lab.wsLabel(w)) : 'Who are you playing?'}</h2></div><button class="btn sm" data-close>Cancel</button></div>
      <div class="drawer-b"><div class="form">
        <label>Competition<select id="fComp">${Lab.Library.COMPETITIONS.map(c => `<option ${c === comp0 ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
        <label>Season<input id="fSeason" value="${U.esc(w ? w.season : (tw ? tw.season : String(new Date().getFullYear())))}" inputmode="numeric"></label>
        <label class="full">Opponent *<input id="fOpp" list="fTeams" value="${U.esc(w ? w.opponent : '')}" placeholder="The club you are playing"></label>
        <label class="full">Our club<input id="fOur" list="fTeams" value="${U.esc(w ? w.ourTeam : (tw ? tw.team : ''))}" placeholder="Your club (optional)"></label>
        <datalist id="fTeams"></datalist>
      </div>
      <p class="sub" id="fHint" style="margin-top:8px"></p>
      <details style="margin-top:10px" ${w && (w.round || w.date || w.venue) ? 'open' : ''}><summary>Next game against them (optional)</summary>
        <div class="form" style="margin-top:8px">
          <label>Round<input id="fRound" value="${U.esc(w ? w.round : '')}" placeholder="e.g. R1, QF"></label>
          <label>Match date<input id="fDate" type="date" value="${U.esc(w ? w.date : '')}"></label>
          <label class="full">Venue<input id="fVenue" value="${U.esc(w ? w.venue : '')}"></label>
        </div></details>
      <div class="form" style="margin-top:10px"><label class="full">Note for staff<input id="fNote" value="${U.esc(w ? w.note : '')}" placeholder="optional"></label></div>
      <div class="ctl" style="margin-top:12px"><button class="btn g" id="fSave">${w ? 'Save' : 'Create opponent'}</button></div><div id="fErr" class="warnline hidden"></div></div>`, d => {
      const hint = () => {
        const comp = U.$('#fComp', d).value, season = U.$('#fSeason', d).value.trim();
        U.$('#fTeams', d).innerHTML = teamsFor(comp).map(t => `<option value="${U.esc(t)}">`).join('');
        const X = Lab.packFor({ competition: comp, season });
        U.$('#fHint', d).textContent = X && X.raw.season === season
          ? `${comp} ${season} season data is built in: pick the opponent from the list so their results, team stats, players and games load. Their games load straight into the Lab.`
          : `No built-in ${comp} ${season} season data. You can still add their matches, import stats and code.`;
      };
      U.$('#fComp', d).onchange = hint; U.$('#fSeason', d).oninput = hint; hint();
      U.$('#fSave', d).onclick = () => {
        const v = { ourTeam: U.$('#fOur', d).value.trim(), opponent: U.$('#fOpp', d).value.trim(), competition: U.$('#fComp', d).value, season: U.$('#fSeason', d).value.trim(), round: U.$('#fRound', d).value.trim(), date: U.$('#fDate', d).value, venue: U.$('#fVenue', d).value.trim(), note: U.$('#fNote', d).value.trim() };
        if (!v.opponent) { const e = U.$('#fErr', d); e.textContent = 'Choose the opponent.'; e.classList.remove('hidden'); return; }
        const X = Lab.packFor(v); if (X) { if (X.resolve(v.opponent)) v.opponent = X.resolve(v.opponent); if (v.ourTeam && X.resolve(v.ourTeam)) v.ourTeam = X.resolve(v.ourTeam); }
        if (w) { M.updateWorkspace(w.id, v); synced.clear(); } else { const nw = M.addWorkspace(v, 'opp'); const n = Lab.loadSeasonGames(nw); if (n) { M.emit('matches'); U.toast(`${n} ${nw.opponent} games loaded from the ${v.competition} ${v.season} results`); } go('team'); }
        Lab.closeDrawer();
      };
    });
  }

  /* ---------- routing and render ---------- */
  function go(id) { if (id === 'video') id = 'code'; current = id; if (lastTab[jobOf(id)] && SUB[jobOf(id)].some(x => x[0] === id)) lastTab[jobOf(id)] = id; history.replaceState(null, '', '#' + id); render(); window.scrollTo({ top: 0 }); }
  Lab.go = go;
  Lab.tab = () => current;
  let rendering = false, again = false;
  /* Our club's playing list, and each opponent's, come into the coding rosters. Adds missing names only. */
  const synced = new Set();
  Lab.syncTeams = function (teams) {
    if (!Lab.Pack || !Lab.Pack.ok) return 0;
    let n = 0;
    teams.filter(Boolean).forEach(t => { const k = Lab.Pack.season.key + '|' + t; if (synced.has(k)) return; synced.add(k); n += Lab.Pack.syncRoster(t); });
    return n;
  };
  function syncRosters() {
    const w = M.ws(); if (!w) return;
    const opps = M.wsMatches(w).map(m => M.opponentIn(m, w.focus));
    if (Lab.syncTeams([w.focus, w.kind === 'opp' ? w.ourTeam : ''].concat(opps))) M.save();
  }
  function render() {
    if (rendering) { again = true; return; }
    rendering = true;
    try {
      const main = U.$('#main');
      if (main.contains(document.activeElement) && document.activeElement !== main) document.activeElement.blur();
      if (!ALL_TABS.includes(current)) current = 'home';
      const w = M.ws();
      const P = w && Lab.packFor && Lab.packFor(w);
      Lab.Pack = P && (w.kind === 'opp' || P.raw.season === String(w.season)) ? P : { ok: false };
      syncRosters();
      if (NEEDS_WS.includes(current) && !w) current = 'home';
      renderHead(); renderTabs();
      if (Lab.Player) Lab.Player.park();
      main.innerHTML = `<div class="view" id="view-${current}"></div>`;
      const el = U.$('#view-' + current);
      Lab.Views[current].render(el, { ws: w });
      if (Lab.Player) Lab.Player.mount(el);
      U.$$('[data-done]', el).forEach(cb => cb.onchange = () => Lab.markDone(cb.dataset.done, cb.checked));
    } catch (err) { console.error(err); U.$('#main').innerHTML = `<div class="empty"><h3>Something went wrong</h3><p>${U.esc(err.message)}</p></div>`; }
    finally { rendering = false; if (again) { again = false; render(); } }
  }
  Lab.render = render;
  M.on(() => { render(); if (!M.persistOk) U.toast('This browser blocked local storage: changes will be lost on reload. Download a backup.', 'warn'); });
  window.addEventListener('hashchange', () => { let id = location.hash.slice(1); if (id === 'video') id = 'code'; if (id !== current && ALL_TABS.includes(id)) { current = id; render(); } });
  /* Another tab (Club Lab, or the old Team Lab or Opponent Lab pages) changed storage: reload so this tab doesn't save over it. */
  window.addEventListener('storage', e => { if (e.key === M.KEY || e.key === M.TKEY) { M.load(); render(); U.toast('Updated with changes made in another tab'); } });

  M.load();
  /* Games coded before each match had its own clock setting keep the clock they were coded with. */
  (() => { const coded = new Set(M.state.events.map(e => e.matchId)); let n = 0; M.state.matches.forEach(m => { if (!m.clockMode && coded.has(m.id)) { m.clockMode = M.state.settings.clockMode === 'countdown' ? 'countdown' : 'elapsed'; n++; } }); if (n) M.save(); })();
  /* A finding left unsaved when the page closed is thrown away. */
  (() => { const n0 = M.tl.findings.length + M.state.findings.length; M.tl.findings = M.tl.findings.filter(f => !f.draftNew); M.state.findings = M.state.findings.filter(f => !f.draftNew); if (M.tl.findings.length + M.state.findings.length !== n0) M.save(); })();
  if (Lab.MD && Lab.MD.syncSavedMatches) Lab.MD.syncSavedMatches();
  /* ?mode=opp or ?mode=team (used by the old Opponent Lab and Team Lab links) opens that mode. */
  (() => { const q = new URLSearchParams(location.search).get('mode'); if (q === 'opp' || q === 'team') { M.setMode(q); history.replaceState(null, '', location.pathname + location.hash); } })();
  render();
})(window.Lab);
