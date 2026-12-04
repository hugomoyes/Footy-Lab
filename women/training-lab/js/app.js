/* Training Lab: shell. Hero, tabs, routing and the click/change dispatch every view registers into. */
(function (TL) {
  'use strict';
  const U = TL.U, M = TL.M;
  TL.V = {}; TL.A = {}; TL.C = {}; TL.I = {}; TL.after = {};
  TL.ui = { pf: 'all', pp: null, q: '', cat: 'All', int: 'All', fit: false, mine: false, sel: null, did: null, lane: 'A', rt: 'main', evf: 'inbox', rsid: null, tm: { key: '', on: false, acc: 0, t0: 0 }, auto: false };

  const TABS = [{ id: 'week', label: 'Week' }, { grp: 'Plan' }, { id: 'evidence', label: 'Evidence' }, { id: 'priorities', label: 'Priorities' }, { id: 'program', label: 'Program' }, { id: 'players', label: 'Players' },
    { grp: 'Deliver' }, { id: 'run', label: 'Run session' }, { id: 'review', label: 'Review' }, { id: 'data', label: 'Data', right: true }];
  TL.route = () => { const h = location.hash.slice(1) || 'week'; return TL.V[h] ? h : 'week'; };
  TL.go = h => { if (location.hash.slice(1) === h) TL.render(); else location.hash = h; };

  /* ---------- hero ---------- */
  function hero() {
    const s = M.season();
    if (!s) return `<div><span class="dam-pin">Training Lab · Beta</span><h1>Training <em>Lab</em></h1><div class="ws-meta">Plan the week · Run sessions on your phone · Review against the evidence</div></div>
      <div class="ws-pick"><label>Training season</label><button class="btn g" data-a="newSeason">+ Choose your club</button>${M.seasons().length ? `<select data-c="season">${M.seasons().map(x => `<option value="${x.id}">${U.esc(x.club)} ${x.comp} ${x.season}</option>`).join('')}</select>` : ''}</div>`;
    const w = M.week();
    if (!w) return `<div><span class="dam-pin">Training Lab · ${U.esc(s.comp)} · ${U.esc(s.season)}</span><h1>${U.esc(s.club)} <em>${U.esc(s.season)}</em></h1><div class="ws-meta">No weeks yet · add a pre-season block or enter rounds</div></div><div class="ws-pick"><button class="btn g" data-a="seasonPlan">Plan the season</button><div class="row"><select data-c="season" aria-label="Training season" style="flex:1">${M.seasons().map(x => `<option value="${x.id}" ${x.id === s.id ? 'selected' : ''}>${U.esc(x.club)} ${x.comp} ${x.season}</option>`).join('')}</select><button class="btn sm on-dark" data-a="newSeason">+ Club</button></div></div>`;
    const m = w.match, ses = M.sessions(w.id), del = ses.filter(x => x.run.finished).length, rev = ses.filter(x => x.review.length).length;
    const chk = M.check(w.id), asg = M.assignments().filter(a => ses.some(x => x.id === a.sessionId)).length;
    const pill = (lab, st, tip, h) => `<button class="wss wss-${st}" data-a="nav" data-id="${h}" data-tip="${U.esc('<b>' + lab + '</b><br>' + tip)}"><i></i>${lab}</button>`;
    const steps = [
      ['Plan', ses.length ? 'complete' : 'progress', ses.length ? U.plural(ses.length, 'session') + ' planned' : 'No sessions yet', 'program'],
      ['Assign', asg ? 'complete' : ses.length ? 'progress' : 'empty', asg ? U.plural(asg, 'assignment') : 'Nothing assigned', 'players'],
      ['Deliver', del && del === ses.length ? 'complete' : del || ses.some(x => x.run.started) ? 'progress' : 'empty', `${del} of ${ses.length} delivered`, 'run'],
      ['Review', rev && rev === del ? 'complete' : rev ? 'progress' : 'empty', `${rev} of ${del} reviewed`, 'review'],
      ['Match check', chk && Object.keys(chk.judge || {}).length ? 'complete' : 'empty', !m ? 'No match this week' : m.us != null ? `${M.rdLabel(m)} v ${m.opp}: ${m.res} ${m.us}-${m.them}` : 'No result yet', 'review']];
    const fx = M.weeks();
    return `<div><span class="dam-pin">Training Lab · ${U.esc(s.comp)} · ${U.esc(s.season)}</span><h1>${U.esc(s.club)} <em>${U.esc(w.label)}</em></h1>
      <div class="ws-meta">${U.dateNum(w.days[0])} to ${U.dateNum(w.days[6])} · ${m ? `${M.rdLabel(m)} v ${U.esc(m.opp)} ${m.isHome ? '(home)' : '(away)'}, ${U.dayShort(m.date)}${m.venue ? ' · ' + U.esc(m.venue) : ''}` : 'Pre-season · no match this week'}</div>
      <div class="ws-strip"><button class="wss wss-go" data-a="nav" data-id="week">This week</button><button class="wss wss-go" data-a="nextSession">Next session</button>${steps.map(x => pill(...x)).join('')}</div></div>
      <div class="ws-pick"><div class="mode-seg" role="group" aria-label="Week"><button data-a="weekStep" data-v="-1" ${w.prev ? '' : 'disabled'} aria-label="Previous week">‹ ${w.prev ? U.esc(w.prev.short) : ''}</button><button class="on" data-a="nav" data-id="week">${U.esc(w.short)}</button><button data-a="weekStep" data-v="1" ${w.next ? '' : 'disabled'} aria-label="Next week">${w.next ? U.esc(w.next.short) : ''} ›</button></div>
      <label for="wkSel">Training week</label><select id="wkSel" data-c="week">${fx.map(x => `<option value="${x.id}" ${x.id === w.id ? 'selected' : ''}>${U.esc(x.label)}${x.match ? `: ${x.kind === 'pre' ? 'practice ' : ''}v ${U.esc(x.match.opp)}${x.match.res ? ' (' + x.match.res + ')' : ''}` : ''}</option>`).join('')}</select>
      <div class="row"><select data-c="season" aria-label="Training season" style="flex:1">${M.seasons().map(x => `<option value="${x.id}" ${x.id === s.id ? 'selected' : ''}>${U.esc(x.club)} ${x.comp} ${x.season}</option>`).join('')}</select><button class="btn sm on-dark" data-a="newSeason" data-tip="New training season">+ Club</button></div><button class="btn sm on-dark" data-a="seasonPlan">Pre-season and rounds</button></div>`;
  }

  /* ---------- render ---------- */
  TL.render = function () {
    const r = TL.route(), s = M.season();
    document.body.classList.toggle('tl-run', r === 'run' && !!s);
    U.$('#ws').innerHTML = hero();
    const inbox = s ? M.inbox().length : 0;
    U.$('#tabs').innerHTML = TABS.map(t => t.grp ? `<span class="sep" aria-hidden="true"></span><span class="tgrp">${t.grp}</span>` :
      `<button role="tab" class="${t.right ? 'tright' : ''}" aria-selected="${t.id === r}" data-a="nav" data-id="${t.id}" ${!s && t.id !== 'week' && t.id !== 'data' ? 'disabled' : ''}>${t.label}${t.id === 'evidence' && inbox ? ` <span class="count">${inbox}</span>` : ''}</button>`).join('');
    const V = !s && r !== 'data' ? TL.V.setup : s && !M.week() && r !== 'data' ? TL.V.noWeeks : TL.V[r];
    try { U.$('#main').innerHTML = V(); } catch (e) { console.error(e); U.$('#main').innerHTML = `<div class="empty"><h3>Something went wrong drawing this page</h3><p>${U.esc(e.message)}</p></div>`; }
    (TL.after[s ? r : 'setup'] || (() => {}))();
  };
  let lastR = '';
  window.addEventListener('hashchange', () => { if (location.hash.indexOf('#in=') === 0) return TL.receive(location.hash.slice(4)); const r = TL.route(); TL.render(); if (r !== lastR) { try { window.scrollTo(0, 0); } catch (e) {} } lastR = r; });
  /* Another tab changed something: Training Lab (reload our records) or Club Lab (redraw the inbox). */
  window.addEventListener('storage', e => { if (!e.key || U.drawerOpen()) return; if (e.key === M.KEY) { M.load(); TL.render(); } else if (/teamLab|opponentLab/.test(e.key)) TL.render(); });

  /* ---------- shared actions ---------- */
  Object.assign(TL.A, {
    nav(id) { TL.go(id); },
    closeD() { U.closeDrawer(); },
    weekStep(id, v) { const w = M.week(), t = +v < 0 ? w.prev : w.next; if (t) { M.setWeek(t.id); TL.ui.sel = null; TL.render(); } },
    nextSession() { const x = M.sessions().find(y => !y.run.finished); if (x) { TL.ui.sel = x.id; TL.go('program'); } else TL.go('program'); },
    newSeason() { TL.seasonForm(); }
  });
  Object.assign(TL.C, {
    week(el) { M.setWeek(el.value); TL.ui.sel = null; TL.render(); },
    season(el) { M.selectSeason(el.value); TL.ui.sel = null; TL.render(); }
  });

  TL.seasonForm = function () {
    const comps = M.comps(), comp0 = comps.includes('VFLW') ? 'VFLW' : comps[0];
    const opts = c => M.clubs(c).map(x => `<option>${U.esc(x)}</option>`).join('');
    U.openDrawer(`<div class="drawer-h"><div><span class="k">New training season</span><h2 id="drawerTitle">Choose your club</h2></div><button class="btn sm" data-a="closeD">Cancel</button></div>
      <div class="drawer-b"><div class="form">
        <label>Competition<select id="nsComp">${comps.map(c => `<option ${c === comp0 ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
        <label>Season<select id="nsSeason"><option value="2026">2026 (fixture loaded)</option><option value="2027">2027 (no fixture yet)</option></select></label>
        <label class="full">Club<select id="nsClub">${opts(comp0)}</select></label>
        <label class="cb full"><input type="checkbox" id="nsPre"> Add a pre-season block</label>
        <label>Pre-season starts (Monday)<input type="date" id="nsPreStart"></label><label>Weeks<input type="number" id="nsPreWeeks" min="1" max="20" value="12"></label>
        <label class="full">Week template<select id="nsTpl"><option value="">None, I'll plan each week</option>${Object.keys(TL.WEEK_TEMPLATES).map(t => `<option>${U.esc(t)}</option>`).join('')}</select></label>
      </div>
      <p class="sub">Your club list loads with age, jumper number and position (heights aren't in the women's data yet; add them yourself). In 2026 every fixture round becomes a training week. For 2027 the club list is the 2026 list and there's no fixture yet: plan a pre-season block, and enter rounds by hand until the fixture is out. The template fills the first week; you can change or copy any week later.</p>
      <div id="nsInfo" class="note-box" style="margin-top:10px"></div>
      <div class="ctl" style="margin-top:12px"><button class="btn g" id="nsGo">Create training season</button></div></div>`, d => {
      const preDefaults = () => { const yr = U.$('#nsSeason', d).value, pre = U.$('#nsPre', d); if (!pre.dataset.touched) pre.checked = yr === '2027'; U.$('#nsPreStart', d).value = yr === '2027' ? '2026-11-30' : '2025-12-01'; U.$('#nsPreWeeks', d).value = yr === '2027' ? 16 : 14; };
      const info = () => { const c = U.$('#nsComp', d).value, club = U.$('#nsClub', d).value, sq = (window.TL_DATA[c].players || []).filter(p => p.t === club), pre = U.$('#nsPre', d).checked; const tpl = U.$('#nsTpl', d); if (!tpl.dataset.touched) tpl.value = pre ? (c === 'AFLW' ? 'AFLW pre-season (Mon to Fri, day)' : 'VFLW pre-season (Tue and Thu nights, Sat morning)') : c === 'AFLW' ? 'AFLW full-time' : sq.some(p => p.afl) ? 'AFLW-aligned VFLW (day sessions)' : 'VFLW standalone (Tue and Thu nights)'; U.$('#nsInfo', d).innerHTML = `<b>${U.esc(club)}</b>: ${sq.length} listed players${sq.some(p => p.afl) ? `, ${sq.filter(p => p.afl).length} on an AFLW list (${U.esc([...new Set(sq.filter(p => p.afl).map(p => p.afl))].join(', '))})` : ''}. ${M.clubLab({ comp: c, club, season: '2026' }).found ? 'A Club Lab season for this club was found: findings sent to training will show in your inbox.' : 'No Club Lab season for this club yet. Findings will appear once an analyst sets one up.'}`; };
      U.$('#nsComp', d).onchange = () => { U.$('#nsClub', d).innerHTML = opts(U.$('#nsComp', d).value); info(); };
      U.$('#nsClub', d).onchange = info; U.$('#nsTpl', d).onchange = e => { e.target.dataset.touched = 1; };
      U.$('#nsSeason', d).onchange = () => { preDefaults(); info(); }; U.$('#nsPre', d).onchange = e => { e.target.dataset.touched = 1; info(); };
      preDefaults(); info();
      U.$('#nsGo', d).onclick = () => {
        const s = M.addSeason({ comp: U.$('#nsComp', d).value, club: U.$('#nsClub', d).value, season: U.$('#nsSeason', d).value });
        if (U.$('#nsPre', d).checked && U.$('#nsPreStart', d).value) { M.setPreseason(U.$('#nsPreStart', d).value, +U.$('#nsPreWeeks', d).value || 12); s.weekId = 'ps1'; M.save(); }
        const tpl = U.$('#nsTpl', d).value; let n = 0; if (tpl && M.week()) n = M.applyWeekTemplate(tpl, s.weekId);
        U.closeDrawer(); TL.go('week'); TL.render(); U.toast(`${s.club} ${s.comp} ${s.season} ready${n ? `, ${U.plural(n, 'session')} planned for ${M.week().label}` : M.week() ? '' : '. Add a pre-season block or rounds'}`);
      };
    });
  };

  /* setup view when there's no training season */
  TL.V.setup = function () {
    return `<div class="steps3 sec">${[['Choose your club', 'AFLW or VFLW 2026. Your list loads with age, number and position. VFLW positions are inferred from stats.'], ['Plan the week', 'Monday to Friday, AM and PM. Each session has pre-session, on-field and post-session parts, with lines working side by side.'], ['Run it and review it', 'Run sessions from your phone on the track, then review against Club Lab evidence and the next match.']].map(([h, p], i) => `<div class="stepc"><span class="stepn">${i + 1}</span><div><h3>${h}</h3><p>${p}</p>${i ? '' : '<button class="btn g" data-a="newSeason">+ Choose your club</button>'}</div></div>`).join('')}</div>
      <div class="empty sec"><h3>How Training Lab links to Club Lab</h3><p>When an analyst writes a finding in Club Lab and ticks <b>Send to Training Lab</b>, it appears in this club's Evidence inbox. The coach turns it into a training priority, plans the work, runs it and reviews it. Club Lab's records are only read here, never changed.</p></div>`;
  };

  /* ---------- dispatch ---------- */
  TL.start = function () {
    M.load(); U.wireTips();
    document.addEventListener('click', e => {
      const t = e.target.closest('[data-a]'); if (!t || t.disabled) return; if (t.tagName === 'LABEL') return;
      const fn = TL.A[t.dataset.a]; if (!fn) return;
      if (t.tagName === 'BUTTON' || t.tagName === 'A' || t.tagName === 'TR') e.preventDefault();
      fn(t.dataset.id, t.dataset.v, t, e);
    });
    document.addEventListener('change', e => { const t = e.target, c = t.dataset && t.dataset.c; if (c && TL.C[c]) TL.C[c](t, e); });
    document.addEventListener('input', e => { const t = e.target, c = t.dataset && t.dataset.i; if (c && TL.I[c]) TL.I[c](t, e); });
    if (location.hash.indexOf('#in=') === 0) return TL.receive(location.hash.slice(4));
    lastR = TL.route(); TL.render();
  };
  /* A finding sent by link from Club Lab on another device. */
  TL.receive = async function (packed) {
    let pk, ss;
    try { pk = await FLPack.decode(packed); ss = M.importFinding(pk); }
    catch (e) { history.replaceState(null, '', location.pathname + '#week'); lastR = TL.route(); TL.render(); return U.toast(e.message || 'That link did not open'); }
    if (ss) M.selectSeason(ss.id);
    history.replaceState(null, '', location.pathname + (ss ? '#evidence' : '#week')); TL.ui.evf = 'inbox'; lastR = TL.route(); TL.render();
    U.toast(ss ? `Added to your inbox: ${pk.f.title}` : `Saved: ${pk.f.title}. It shows once you add ${pk.club} ${pk.comp} ${pk.season}.`);
  };
})(window.TL = window.TL || {});
