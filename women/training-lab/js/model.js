/* Training Lab: data model and local storage. Nothing is uploaded.
   - Training Lab's own records: footylab.w.trainingLab.v1 (training seasons, sessions, priorities, evidence,
     assignments, club drills, actions, reviews and match checks).
   - Club Lab's records are read, never written: footylab.w.teamLab.v1 (our-team findings) and
     footylab.w.opponentLab.v1 (opponent findings, the match library, clips and video links).
     A finding an analyst sends to training (toTraining) lands in the Training Lab inbox for that club.
   - Built-in data: data/tl-2026.js (club lists with age and height, fixtures, per-game team stats). */
(function (TL) {
  'use strict';
  const U = TL.U;
  const KEY = 'footylab.w.trainingLab.v1', CL_TEAM = 'footylab.w.teamLab.v1', CL_LIB = 'footylab.w.opponentLab.v1';
  const blank = () => ({ version: 1, app: 'Footy Lab Training Lab', seasons: [], seasonId: '', sessions: [], priorities: [], evidence: [], assignments: [], drills: [], actions: [], checks: [], imported: [] });
  let S = blank(), persistOk = true;
  const M = TL.M = {};
  M.KEY = KEY;
  M.load = function () { try { const raw = localStorage.getItem(KEY); const o = raw ? JSON.parse(raw) : null; S = o && o.version === 1 ? Object.assign(blank(), o) : blank(); } catch (e) { persistOk = false; S = blank(); } };
  M.save = function () { try { localStorage.setItem(KEY, JSON.stringify(S)); persistOk = true; } catch (e) { persistOk = false; } };
  M.ok = () => persistOk;
  M.bytes = () => { try { return (localStorage.getItem(KEY) || '').length; } catch (e) { return 0; } };
  Object.defineProperty(M, 'S', { get: () => S });
  M.replace = o => { S = Object.assign(blank(), o); M.save(); };
  M.reset = () => { S = blank(); M.save(); };

  /* ---------- built-in data ---------- */
  const DATA = c => (window.TL_DATA || {})[c] || null;
  M.comps = () => Object.keys(window.TL_DATA || {});
  M.clubs = c => (DATA(c) || {}).clubs || [];
  M.dataInfo = c => { const d = DATA(c); return d ? { built: d.built, source: d.source, season: d.season, players: d.players.length, matches: d.matches.length, cols: d.teamCols } : null; };

  /* ---------- training seasons (one club, one competition, one season) ---------- */
  M.season = () => S.seasons.find(x => x.id === S.seasonId) || null;
  M.seasons = () => S.seasons;
  M.addSeason = function (f) {
    const x = Object.assign({ id: U.uid('ts'), created: new Date().toISOString(), comp: 'VFLW', club: '', season: '2026', weekId: '', lines: {}, groups: [], status: {}, notes: {}, template: '' }, f);
    S.seasons.push(x); const W = M.weeks(x); if (W.length && !x.weekId) x.weekId = W[0].id; S.seasonId = x.id; M.save(); return x;
  };
  M.selectSeason = id => { S.seasonId = id; M.save(); };
  M.updateSeason = (patch) => { const s = M.season(); if (s) { Object.assign(s, patch); M.save(); } };
  M.removeSeason = function (id) {
    S.seasons = S.seasons.filter(x => x.id !== id);
    ['sessions', 'priorities', 'evidence', 'assignments', 'actions', 'checks'].forEach(k => { S[k] = S[k].filter(x => x.seasonId !== id); });
    if (S.seasonId === id) S.seasonId = (S.seasons[0] || {}).id || ''; M.save();
  };
  const mine = k => { const s = M.season(); return s ? S[k].filter(x => x.seasonId === s.id) : []; };
  M.mine = mine;

  /* ---------- players ---------- */
  M.pkey = p => p.n + '|' + p.t;
  M.squad = function (s) {
    s = s || M.season(); if (!s) return [];
    const d = DATA(s.comp); if (!d) return [];
    return d.players.filter(p => p.t === s.club).map(p => {
      const k = M.pkey(p), has = Object.prototype.hasOwnProperty.call(s.lines || {}, k), ov = has ? s.lines[k] : '';
      const line = has ? ov : (p.line || p.sug || '');
      return Object.assign({}, p, { key: k, lineNow: line, lineSrc: has ? (ov ? 'coach' : 'none') : p.psrc ? 'filled' : p.line ? 'list' : p.sug ? 'suggested' : 'none' });
    }).sort((a, b) => (+a.no || 999) - (+b.no || 999) || a.n.localeCompare(b.n));
  };
  M.player = key => { const s = M.season(); return M.squad(s).find(p => p.key === key) || null; };
  M.pname = key => String(key || '').split('|')[0];
  M.inLane = function (p, lane, s) {
    s = s || M.season();
    if (!lane || lane === 'A') return true;
    if (TL.LINES[lane]) return p.lineNow === lane;
    if (lane === 'T') return (p.ht || 0) >= 192;
    if (lane === 'S') return (p.ht || 0) > 0 && (p.ht || 0) < 186;
    if (lane === 'X') return false;
    const g = (s.groups || []).find(x => x.id === lane); return g ? g.players.includes(p.key) : false;
  };
  M.laneName = function (lane, s) { s = s || M.season(); if (TL.LANES[lane]) return TL.LANES[lane]; const g = s && (s.groups || []).find(x => x.id === lane); return g ? g.name : 'Group'; };
  M.laneOptions = function (s) { s = s || M.season(); return Object.entries(TL.LANES).concat((s && s.groups || []).map(g => [g.id, g.name])); };
  /* Weekly training status: Full, Modified, Not training, With AFLW club. No reasons are kept here: medical detail belongs in the medical system. */
  M.STATUS = ['Full', 'Modified', 'Not training', 'With AFLW club'];
  M.status = (key, week) => { const s = M.season(); return ((s && s.status && s.status[week || s.weekId]) || {})[key] || 'Full'; };
  M.setStatus = (key, v, week) => { const s = M.season(); if (!s) return; s.status = s.status || {}; const w = week || s.weekId; s.status[w] = s.status[w] || {}; s.status[w][key] = v; M.save(); };

  /* ---------- fixture and weeks ---------- */
  M.fixture = function (s) {
    s = s || M.season(); if (!s) return []; const d = DATA(s.comp); if (!d || String(d.season) !== String(s.season)) return [];
    return d.matches.map((m, i) => ({ i, id: m[0], rd: m[1], final: m[2], date: m[3], venue: m[4], home: m[5], away: m[6], hs: m[7], as: m[8] }))
      .filter(m => m.home === s.club || m.away === s.club)
      .map(m => { const h = m.home === s.club, us = h ? m.hs : m.as, them = h ? m.as : m.hs; return Object.assign(m, { isHome: h, opp: h ? m.away : m.home, us, them, res: us == null ? '' : us > them ? 'W' : us < them ? 'L' : 'D' }); })
      .sort((a, b) => a.date.localeCompare(b.date));
  };
  /* ---------- weeks ----------
     A training season is an ordered list of weeks: a pre-season block (optional practice match each week),
     the fixture's rounds from the season data, and rounds a coach enters by hand (for a season whose fixture isn't out).
     Week ids: fixture match id, 'ps<n>' for pre-season weeks, the custom round's id. */
  const custom = (m, s, rdLabel) => { const us = m.us === '' || m.us == null ? null : +m.us, them = m.them === '' || m.them == null ? null : +m.them;
    return Object.assign({}, m, { rd: rdLabel || m.rd, home: m.isHome ? s.club : m.opp, away: m.isHome ? m.opp : s.club, us, them, res: us == null || them == null ? '' : us > them ? 'W' : us < them ? 'L' : 'D', custom: true }); };
  M.weeks = function (s) {
    s = s || M.season(); if (!s) return [];
    const out = [], ps = s.preseason, fx = M.fixture(s), rds = s.rounds || [];
    const firstRd = fx.map(m => U.monday(m.date)).concat(rds.filter(r => r.date).map(r => U.monday(r.date))).sort()[0];
    if (ps && ps.start && ps.weeks > 0) for (let i = 0; i < ps.weeks; i++) {
      const id = 'ps' + (i + 1), g = (ps.games || {})[id];
      if (firstRd && U.addDays(ps.start, 7 * i) >= firstRd) break; /* pre-season ends when round 1 week starts */
      out.push({ id, kind: 'pre', n: i + 1, monday: U.addDays(ps.start, 7 * i), label: `Pre-season week ${i + 1}`, short: `PS${i + 1}`, match: g && g.opp && g.date ? custom(Object.assign({ id: id + 'g' }, g), s, 'Practice match') : null });
    }
    fx.forEach(m => out.push({ id: m.id, kind: 'round', monday: U.monday(m.date), label: weekLabel(m), short: M.rdLabel(m), match: m }));
    rds.forEach(r => { const m = custom(r, s); out.push({ id: r.id, kind: 'round', monday: U.monday(r.date), label: weekLabel(m), short: M.rdLabel(m), match: m }); });
    return out.sort((a, b) => a.monday.localeCompare(b.monday) || (a.kind === 'pre' ? -1 : 1));
  };
  M.match = id => { for (const w of M.weeks()) if (w.match && (w.match.id === id || w.id === id)) return w.match; return null; };
  M.week = function (id) {
    const s = M.season(); if (!s) return null; const W = M.weeks(s); if (!W.length) return null;
    const w = W.find(x => x.id === (id || s.weekId)) || W[0], i = W.indexOf(w), m = w.match;
    return Object.assign({}, w, { prev: W[i - 1] || null, next: W[i + 1] || null, days: [0, 1, 2, 3, 4, 5, 6].map(k => U.addDays(w.monday, k)), matchDay: m ? U.weekday(m.date) : 7 });
  };
  const weekLabel = m => (/^R\d+/i.test(m.rd) ? 'Round ' + m.rd.slice(1) : m.rd) + ' week';
  M.weekLabel = weekLabel;
  M.rdLabel = m => !m ? '' : /^R\d+/i.test(m.rd) ? 'R' + m.rd.slice(1) : m.rd;
  M.wkLabel = id => { const w = M.weeks().find(x => x.id === id); return w ? w.label : ''; };
  M.wkShort = id => { const w = M.weeks().find(x => x.id === id); return w ? w.short : ''; };
  M.weekIndex = id => M.weeks().findIndex(w => w.id === id);
  M.played = () => M.weeks().map(w => w.match).filter(m => m && m.us != null);
  M.setPreseason = function (start, weeks) { const s = M.season(); s.preseason = Object.assign(s.preseason || { games: {} }, { start: U.monday(start), weeks: Math.max(0, Math.min(20, weeks | 0)) }); if (!M.weeks(s).some(w => w.id === s.weekId)) s.weekId = (M.weeks(s)[0] || {}).id || ''; M.save(); };
  M.setPractice = function (weekId, g) { const s = M.season(); s.preseason.games = s.preseason.games || {}; if (g) s.preseason.games[weekId] = Object.assign(s.preseason.games[weekId] || {}, g); else delete s.preseason.games[weekId]; M.save(); };
  M.addRound = function (r) { const s = M.season(); s.rounds = s.rounds || []; const x = Object.assign({ id: U.uid('rd'), rd: 'R' + ((s.rounds.length + M.fixture(s).length) + 1), opp: '', date: '', venue: '', isHome: true, us: null, them: null }, r); s.rounds.push(x); M.save(); return x; };
  M.updateRound = (id, p) => { const s = M.season(), r = (s.rounds || []).find(x => x.id === id); if (r) { Object.assign(r, p); M.save(); } };
  M.removeRound = id => { const s = M.season(); s.rounds = (s.rounds || []).filter(x => x.id !== id); M.save(); };
  M.setResult = function (weekId, us, them) { const s = M.season(), w = M.weeks().find(x => x.id === weekId); if (!w || !w.match || !w.match.custom) return; const v = { us: us === '' ? null : +us, them: them === '' ? null : +them }; if (w.kind === 'pre') M.setPractice(weekId, v); else M.updateRound(weekId, v); };
  M.setWeek = id => M.updateSeason({ weekId: id });

  /* Per-game team stats from the data pack: this game, the season so far, and the previous three games. */
  M.teamGame = function (m, team) { if (!m || m.custom || m.i == null) return null; const s = M.season(), d = DATA(s.comp), row = d.teamGames[m.i + '|' + team]; if (!row) return null; const o = {}; d.teamCols.forEach((c, j) => { o[c] = row[j]; }); return o; };
  M.teamCols = () => { const s = M.season(); return s ? DATA(s.comp).teamCols : []; };
  M.teamContext = function (m) {
    const fx = M.fixture(), before = fx.filter(x => x.date < m.date && x.us != null), last3 = before.slice(-3), s = M.season();
    const cols = M.teamCols(), mean = (games, team) => { const o = {}; cols.forEach(c => { o[c] = U.avg(games.map(g => (M.teamGame(g, team || s.club) || {})[c])); }); return o; };
    return { game: M.teamGame(m, s.club), opp: M.teamGame(m, m.opp), season: mean(before), last3: mean(last3), n: before.length, n3: last3.length,
      pts: { game: m.us, season: U.avg(before.map(g => g.us)), last3: U.avg(last3.map(g => g.us)) }, ptsA: { game: m.them, season: U.avg(before.map(g => g.them)), last3: U.avg(last3.map(g => g.them)) } };
  };
  M.form = function (team, beforeDate) {
    const s = M.season(), d = DATA(s.comp);
    return d.matches.map((m, i) => ({ i, id: m[0], rd: m[1], date: m[3], home: m[5], away: m[6], hs: m[7], as: m[8] }))
      .filter(m => (m.home === team || m.away === team) && m.date < beforeDate && m.hs != null).sort((a, b) => a.date.localeCompare(b.date)).slice(-5)
      .map(m => { const h = m.home === team, us = h ? m.hs : m.as, them = h ? m.as : m.hs; return { rd: m.rd, opp: h ? m.away : m.home, us, them, res: us > them ? 'W' : us < them ? 'L' : 'D' }; });
  };
  M.ladderPos = function (team) { const s = M.season(), L = (DATA(s.comp) || {}).ladder; if (!L) return null; const i = L.findIndex(r => r[0] === team); return i < 0 ? null : { pos: i + 1, row: L[i] }; };

  /* ---------- drills (built-in plus club drills) ---------- */
  M.drills = () => (S.drills || []).concat(TL.DRILLS);
  M.drill = id => M.drills().find(x => x.id === id) || { id, name: 'Removed drill', cat: '', min: 0, int: '', who: 'A', purpose: '', setup: '', equip: [], cues: [], good: '' };
  M.saveDrill = function (d) { const i = S.drills.findIndex(x => x.id === d.id); if (i >= 0) S.drills[i] = d; else S.drills.unshift(d); M.save(); };
  M.removeDrill = id => { S.drills = S.drills.filter(x => x.id !== id); M.save(); };
  M.drillUsed = id => S.sessions.some(s => s.blocks.concat(s.plan || []).some(b => b.lanes.some(l => l.d === id))) || S.assignments.some(a => a.d === id);

  /* ---------- sessions ----------
     A session sits in one week (match id), on one day (0 = Monday) and in an AM or PM slot.
     pre and post: items like meetings, vision, extras and recovery. blocks: on-field time slots,
     each with lanes that run at the same time (whole squad, or lines and groups side by side). */
  M.sessions = week => mine('sessions').filter(x => !week || x.week === week).sort((a, b) => a.day - b.day || (a.slot === b.slot ? 0 : a.slot === 'AM' ? -1 : 1) || a.start.localeCompare(b.start));
  M.session = id => S.sessions.find(x => x.id === id) || null;
  const run0 = () => ({ started: false, finished: false, startedAt: '', idx: 0, done: {}, changes: {}, att: {}, pre: {}, post: {}, notes: [], take: {}, overall: { feel: '', note: '' }, judge: {} });
  M.newRun = run0;
  const mkBlock = (name, min, lanes) => ({ id: U.uid('b'), name, min, lanes: lanes.map(([g, d, m]) => ({ id: U.uid('l'), g, d, min: m || min, pr: '' })) });
  M.mkBlock = mkBlock;
  M.addSession = function (f, tplName) {
    const s = M.season(); if (!s) return null;
    const t = TL.SESSION_TEMPLATES[tplName] || null;
    const x = Object.assign({ id: U.uid('se'), seasonId: s.id, week: s.weekId, day: 1, slot: 'PM', type: t ? t.type : 'Main session', title: 'Session', start: t ? t.start : '18:00', venue: s.venue || '',
      pre: t ? t.pre.map(p => Object.assign({ id: U.uid('p') }, p)) : [], blocks: t ? t.blocks.map(([n, m, l]) => mkBlock(n, m, l)) : [], post: t ? t.post.map(p => Object.assign({ id: U.uid('p') }, p)) : [],
      focus: '', plan: null, run: run0(), review: [] }, f);
    S.sessions.push(x); M.save(); return x;
  };
  M.removeSession = id => { S.sessions = S.sessions.filter(x => x.id !== id); S.assignments.forEach(a => { if (a.sessionId === id) a.sessionId = ''; }); M.save(); };
  M.applyWeekTemplate = function (name, week) {
    const s = M.season(), w = M.week(week); if (!s || !w) return 0; const T = TL.WEEK_TEMPLATES[name] || []; let n = 0;
    /* Main sessions and the captain's run are placed first; anything that lands on a taken slot moves to the other slot that day. */
    const rank = e => /^Main|Match-week/.test(e.tpl) ? 0 : /Captain/.test(e.tpl) ? 1 : 2;
    T.slice().sort((a, b) => rank(a) - rank(b)).forEach(e => {
      const day = e.day != null ? e.day : w.matchDay - e.before;
      if (day < 0 || day >= w.matchDay) return;
      const taken = sl => M.sessions(w.id).some(x => x.day === day && x.slot === sl);
      const slot = !taken(e.slot) ? e.slot : !taken(e.slot === 'AM' ? 'PM' : 'AM') ? (e.slot === 'AM' ? 'PM' : 'AM') : '';
      if (!slot) return;
      const st = e.start || (TL.SESSION_TEMPLATES[e.tpl] || {}).start || '09:00', start = slot === e.slot ? st : slot === 'PM' ? (st < '12:00' ? '14:00' : st) : (st >= '12:00' ? '09:30' : st);
      M.addSession({ week: w.id, day, slot, title: e.title, start }, e.tpl); n++;
    });
    s.template = name; M.save(); return n;
  };
  M.copyWeek = function (fromWeek, toWeek) {
    let n = 0; M.sessions(fromWeek).forEach(x => {
      if (M.sessions(toWeek).some(y => y.day === x.day && y.slot === x.slot)) return;
      const c = JSON.parse(JSON.stringify(x)); c.id = U.uid('se'); c.week = toWeek; c.plan = null; c.run = run0(); c.review = [];
      c.pre.forEach(p => p.id = U.uid('p')); c.post.forEach(p => p.id = U.uid('p')); c.blocks.forEach(b => { b.id = U.uid('b'); b.lanes.forEach(l => l.id = U.uid('l')); });
      S.sessions.push(c); n++;
    }); M.save(); return n;
  };
  M.blockMin = b => Math.max(0, ...b.lanes.map(l => +l.min || 0));
  M.mainMin = x => U.sum((x.plan || x.blocks).map(M.blockMin));
  M.preMin = x => U.sum(x.pre.map(p => +p.min || 0));
  M.postMin = x => U.sum(x.post.map(p => +p.min || 0));
  M.sStart = x => U.clock(x.start, M.preMin(x)); /* on-field start */
  M.startRun = function (x) { if (!x.run.started) { x.run.started = true; x.run.startedAt = new Date().toISOString(); x.plan = JSON.parse(JSON.stringify(x.blocks)); } M.save(); };
  M.lanePr = l => l.pr || (function () { const d = M.drill(l.d); return d.pr && M.prio(d.pr) ? d.pr : ''; })();
  M.sessionPrios = x => [...new Set((x.plan || x.blocks).flatMap(b => b.lanes.map(M.lanePr)).filter(Boolean).concat(x.focus ? [x.focus] : []))].filter(p => M.prio(p));
  M.deliv = function (x) {
    const P = x.plan || x.blocks, R = x.run; let pT = 0, dT = 0; const n = { done: 0, changed: 0, skipped: 0, open: 0 };
    const rows = P.map(b => { const st = R.done[b.id] || '', c = R.changes[b.id], bm = M.blockMin(b); const dm = st === 'done' ? bm : st === 'changed' ? (c ? c.min : bm) : st === 'skipped' ? 0 : null; pT += bm; dT += dm || 0; n[st || 'open']++; return { b, st, c, bm, dm, take: R.take[b.id] }; });
    return { rows, pT, dT, n };
  };
  M.attCount = function (x) { const c = { p: 0, l: 0, a: 0, m: 0, u: 0 }; M.squad().forEach(p => { if (M.status(p.key, x.week) === 'With AFLW club') return; c[x.run.att[p.key] || 'u']++; }); return c; };
  M.sessionLabel = x => { const w = M.week(x.week); return `${w ? U.DN[x.day] + ' ' + U.dateNum(w.days[x.day]) : U.DN[x.day]} ${x.slot} · ${x.title}`; };
  M.sessionState = x => x.run.finished ? (x.review.length ? 'reviewed' : 'delivered') : x.run.started ? 'live' : 'planned';

  /* ---------- priorities ---------- */
  M.prios = () => mine('priorities');
  M.prio = id => S.priorities.find(x => x.id === id) || null;
  M.PSTATUS = ['Active', 'Progressing', 'Closed'];
  M.addPrio = function (f) { const s = M.season(); const x = Object.assign({ id: U.uid('pr'), seasonId: s.id, created: new Date().toISOString(), week: s.weekId, title: '', group: 'A', players: [], why: '', status: 'Active', src: null }, f); S.priorities.push(x); M.save(); return x; };
  M.updatePrio = (id, p) => { const x = M.prio(id); if (x) { Object.assign(x, p); M.save(); } };
  M.removePrio = id => { S.priorities = S.priorities.filter(x => x.id !== id); S.sessions.forEach(x => { x.blocks.concat(x.plan || []).forEach(b => b.lanes.forEach(l => { if (l.pr === id) l.pr = ''; })); if (x.focus === id) x.focus = ''; }); S.assignments.forEach(a => { if (a.pr === id) a.pr = ''; }); M.save(); };
  /* The loop for one priority: evidence, priority, session work, assigned, delivered, coach takeaway, match check. */
  M.STEPS = ['Evidence', 'Priority', 'Session work', 'Assigned', 'Delivered', 'Coach takeaway', 'Match check'];
  M.trace = function (pid) {
    const p = M.prio(pid); if (!p) return [false, false, false, false, false, false, false];
    const ses = mine('sessions').filter(x => M.sessionPrios(x).includes(pid));
    const del = ses.filter(x => x.run.started && (x.plan || x.blocks).some(b => b.lanes.some(l => M.lanePr(l) === pid) && ['done', 'changed'].includes(x.run.done[b.id])));
    const take = del.some(x => (x.run.judge || {})[pid] || x.review.some(r => (r.judge || {})[pid]));
    const chk = mine('checks').some(c => (c.judge || {})[pid]);
    return [!!(p.src), true, ses.length > 0, mine('assignments').some(a => a.pr === pid), del.length > 0, take, chk];
  };

  /* ---------- evidence written in Training Lab (analysts or coaches) ---------- */
  M.evidence = () => mine('evidence').sort((a, b) => b.created.localeCompare(a.created));
  M.ev = id => S.evidence.find(x => x.id === id) || null;
  M.saveEv = function (f) { const s = M.season(); let x = f.id && M.ev(f.id); if (x) Object.assign(x, f); else { x = Object.assign({ id: U.uid('ev'), seasonId: s.id, created: new Date().toISOString(), kind: 'Match', matchId: '', title: '', observed: '', stat: '', n: null, interpretation: '', confidence: '', limitations: '', clips: [], by: 'Analyst', status: 'Draft', toTraining: true, group: 'A' }, f, { id: f.id || U.uid('ev') }); S.evidence.push(x); } M.save(); return x; };
  M.removeEv = id => { S.evidence = S.evidence.filter(x => x.id !== id); M.save(); };
  M.CONF = ['', 'Low', 'Medium', 'High'];
  M.EV_KINDS = ['Match', 'Opposition', 'Training', 'Other'];

  /* ---------- Club Lab bridge (read only) ---------- */
  function readCL() {
    try { return { tl: JSON.parse(localStorage.getItem(CL_TEAM) || 'null') || {}, lib: JSON.parse(localStorage.getItem(CL_LIB) || 'null') || {} }; } catch (e) { return { tl: {}, lib: {} }; }
  }
  const n = x => String(x || '').trim().toLowerCase();
  M.clubLab = function (s) {
    s = s || M.season(); const { tl, lib } = readCL(); if (!s) return { found: false, findings: [], teamWs: [], oppWs: [] };
    const teamWs = (tl.workspaces || []).filter(w => n(w.team) === n(s.club) && n(w.competition) === n(s.comp) && String(w.season) === String(s.season));
    const oppWs = (lib.workspaces || []).filter(w => n(w.ourTeam) === n(s.club) && n(w.competition) === n(s.comp) && String(w.season) === String(s.season));
    const tIds = new Set(teamWs.map(w => w.id)), oIds = new Set(oppWs.map(w => w.id));
    const matches = lib.matches || [], clips = lib.clips || [], videos = lib.videos || {}, reviews = tl.reviews || [];
    const mlab = id => { const m = matches.find(x => x.id === id); return m ? { label: `${m.round} ${m.home} v ${m.away}`, packId: m.packId || '' } : null; };
    const map = (f, kind, ws) => {
      const rv = f.reviewId ? reviews.find(r => r.id === f.reviewId) : null;
      const mids = (f.matchIds || []).concat(rv ? [rv.matchId] : []).concat(f.week ? [f.week] : []).filter((x, i, a) => x && a.indexOf(x) === i);
      return { id: f.id, kind, ws: ws ? (kind === 'opp' ? 'Opponent: ' + ws.opponent : 'Our team') : '', title: f.title || 'Untitled', observation: f.observation || '', stat: f.stat || '', n: f.n,
        interpretation: f.interpretation || '', question: f.question || f.coaching || '', followUp: f.followUp || '', limitations: f.limitations || '', confidence: f.confidence || '',
        evidenceStatus: f.evidenceStatus || '', status: f.status || '', toTraining: !!f.toTraining, trainGroup: f.trainGroup || 'Whole squad', trainWhen: f.trainWhen || 'This week', trainNote: f.trainNote || '', trainPlayers: f.trainPlayers || '', trainAt: f.trainAt || f.createdAt || '',
        matches: mids.map(mlab).filter(Boolean), clips: (f.clipIds || []).map(id => clips.find(c => c.id === id)).filter(Boolean).map(c => ({ title: c.title, start: c.start, end: c.end, url: (videos[c.matchId] || {}).url || '' })),
        events: (f.eventIds || []).length, created: f.createdAt || '' };
    };
    const findings = (tl.findings || []).filter(f => tIds.has(f.workspaceId)).map(f => map(f, 'team', teamWs.find(w => w.id === f.workspaceId)))
      .concat((lib.findings || []).filter(f => oIds.has(f.workspaceId)).map(f => map(f, 'opp', oppWs.find(w => w.id === f.workspaceId))));
    /* Findings that came by link from an analyst on another device. A finding on this device wins. */
    const here = new Set(findings.map(f => f.id));
    (S.imported || []).filter(x => n(x.club) === n(s.club) && n(x.comp) === n(s.comp) && String(x.season) === String(s.season) && !here.has(x.f.id))
      .forEach(x => findings.push(Object.assign({}, x.f, { viaLink: x.got })));
    return { found: teamWs.length + oppWs.length > 0 || findings.length > 0, findings, teamWs, oppWs, any: !!((tl.workspaces || []).length || (lib.workspaces || []).length) };
  };
  /* A finding packet from Club Lab on another device. Returns the matching season, or null. */
  M.importFinding = function (pk) {
    if (!pk || pk.k !== 'f' || !pk.f || !pk.f.id) throw new Error('That link is not a Club Lab finding.');
    S.imported = (S.imported || []).filter(x => x.f.id !== pk.f.id);
    S.imported.push({ club: pk.club, comp: pk.comp, season: String(pk.season), sent: pk.sent || '', got: new Date().toISOString(), f: pk.f }); M.save();
    return S.seasons.find(x => n(x.club) === n(pk.club) && n(x.comp) === n(pk.comp) && String(x.season) === String(pk.season)) || null;
  };
  M.inbox = function () { const taken = new Set(M.prios().map(p => p.src && p.src.findingId).filter(Boolean)), dis = new Set((M.season() || {}).dismissed || []); return M.clubLab().findings.filter(f => f.toTraining && !taken.has(f.id) && !dis.has(f.id)); };
  M.groupFromText = t => ({ 'Forwards': 'F', 'Midfield': 'M', 'Backs': 'B', 'Rucks': 'R' }[t] || 'A');

  /* ---------- assignments ---------- */
  M.assignments = () => mine('assignments');
  M.addAssignment = function (f) { const s = M.season(); const x = Object.assign({ id: U.uid('as'), seasonId: s.id, created: new Date().toISOString(), kind: 'drill', d: '', title: '', group: '', players: [], sessionId: '', when: 'Post-session extras', purpose: '', pr: '', status: 'Not started' }, f); S.assignments.unshift(x); M.save(); return x; };
  M.updateAssignment = (id, p) => { const x = S.assignments.find(a => a.id === id); if (x) { Object.assign(x, p); M.save(); } };
  M.removeAssignment = id => { S.assignments = S.assignments.filter(a => a.id !== id); M.save(); };
  M.ASTATUS = ['Not started', 'In progress', 'Done'];
  M.assignees = a => { const s = M.season(); if (a.group) return M.squad(s).filter(p => M.inLane(p, a.group, s)); return a.players.map(k => M.player(k)).filter(Boolean); };
  M.isOverdue = a => { if (a.status === 'Done' || !a.sessionId) return false; const x = M.session(a.sessionId); return !!(x && x.run.finished); };
  M.forSession = id => M.assignments().filter(a => a.sessionId === id);

  /* ---------- actions (follow-ups) ---------- */
  M.actions = () => mine('actions');
  M.addAction = function (f) { const s = M.season(); const x = Object.assign({ id: U.uid('ac'), seasonId: s.id, created: new Date().toISOString(), text: '', owner: 'Head coach', week: s.weekId, done: false, src: '' }, f); S.actions.push(x); M.save(); return x; };
  M.toggleAction = id => { const x = S.actions.find(a => a.id === id); if (x) { x.done = !x.done; M.save(); } return x; };
    M.actionOverdue = x => !x.done && M.weekIndex(x.week) >= 0 && M.weekIndex(x.week) < M.weekIndex((M.season() || {}).weekId);

  /* ---------- match checks: what the next match showed, judged by the coach ---------- */
  M.check = week => mine('checks').find(c => c.week === week) || null;
  M.saveCheck = function (week, patch) { const s = M.season(); let c = M.check(week); if (!c) { c = { id: U.uid('mc'), seasonId: s.id, week, judge: {}, notes: {}, stats: [], overall: '', decided: {} }; S.checks.push(c); } Object.assign(c, patch); M.save(); return c; };
  M.JUDGE = ['Clear signs it’s working', 'Some signs', 'No change', 'Went backwards', 'Too early to tell'];
  M.FEEL = ['Went well', 'Mixed', 'Needs work'];
  M.TAKE = ['Clear progress', 'Some progress', 'No change', 'Went backwards', 'Too early to tell'];
})(window.TL = window.TL || {});
