/* Training Lab: Week. Monday to Sunday, AM and PM, built around the real fixture. "What needs me this week?" */
(function (TL) {
  'use strict';
  const U = TL.U, M = TL.M;
  const stChip = x => { const s = M.sessionState(x); return s === 'reviewed' ? U.st('st-complete', 'Reviewed') : s === 'delivered' ? U.st('st-complete', 'Delivered') : s === 'live' ? U.st('st-progress', 'In progress') : U.st('st-empty', 'Planned'); };
  TL.stChip = stChip;

  function tile(x) {
    const pr = M.sessionPrios(x), main = M.mainMin(x);
    return `<button class="tx-ses ${x.run.started ? 'del' : ''}" data-a="openSession" data-id="${x.id}"><span class="tm">${U.clock(x.start, 0)}${main ? ' · on field ' + M.sStart(x) : ''}</span><b>${U.esc(x.title)}</b>
      <span class="m">${U.esc(x.type)}${main ? `, ${main} min on field` : ''}${M.preMin(x) + M.postMin(x) ? `, ${M.preMin(x) + M.postMin(x)} min pre/post` : ''}</span>
      <span class="row" style="gap:4px">${stChip(x)}${pr.length ? `<span class="badge2 new" style="margin:0">${U.plural(pr.length, 'priority', 'priorities')}</span>` : ''}</span></button>`;
  }
  function board(w) {
    const ses = M.sessions(w.id), m = w.match;
    const cell = (day, slot) => {
      if (m && day === w.matchDay) return slot === 'AM' ? `<div class="tx-cell tx-mcell" style="grid-row:span 2"><div class="tx-match"><span class="tm">${w.kind === 'pre' ? 'Practice match' : 'Match day'} · ${U.esc(m.isHome ? 'Home' : 'Away')}</span><b>${M.rdLabel(m)} v ${U.esc(m.opp)}</b><span>${U.esc(m.venue)}</span>${m.us != null ? `<span class="tx-res r${m.res}">${m.res} ${m.us}-${m.them}</span>` : ''}</div></div>` : '';
      const here = ses.filter(x => x.day === day && x.slot === slot);
      const after = day > w.matchDay;
      return `<div class="tx-cell ${after ? 'after' : ''}">${here.map(tile).join('')}${after ? '' : `<button class="tx-add" data-a="addAt" data-id="${day}" data-v="${slot}" aria-label="Add a ${slot} session on ${U.DL[day]}">+ ${slot}</button>`}</div>`;
    };
    return `<div class="tx-wk"><div></div>${w.days.map((d, i) => `<div class="tx-dh ${i === w.matchDay ? 'md' : ''}"><b>${U.DN[i]}</b><span>${U.dateNum(d)}</span></div>`).join('')}
      <div class="tx-slot">AM</div>${[0, 1, 2, 3, 4, 5, 6].map(i => cell(i, 'AM')).join('')}
      <div class="tx-slot">PM</div>${[0, 1, 2, 3, 4, 5, 6].map(i => cell(i, 'PM')).join('')}</div>`;
  }

  /* Phone and narrow screens: the same week as a list by day. */
  function agenda(w) {
    const ses = M.sessions(w.id), m = w.match;
    return `<div class="tx-agenda">${w.days.map((d, i) => {
      const here = ses.filter(x => x.day === i).sort((a, b) => a.slot.localeCompare(b.slot) || a.start.localeCompare(b.start)), md = m && i === w.matchDay;
      if (!here.length && !md && i > 4) return '';
      return `<div class="tx-ag ${md ? 'md' : ''}"><div class="tx-agd"><b>${U.DN[i]}</b><span>${U.dateNum(d)}</span></div><div class="tx-agl">
        ${md ? `<div class="tx-match"><span class="tm">${w.kind === 'pre' ? 'Practice match' : 'Match day'} · ${m.isHome ? 'Home' : 'Away'}</span><b>v ${U.esc(m.opp)}</b>${m.us != null ? `<span class="tx-res r${m.res}">${m.res} ${m.us}-${m.them}</span>` : ''}</div>` : ''}
        ${here.map(tile).join('')}${i > w.matchDay ? '' : `<button class="tx-add" data-a="addAt" data-id="${i}" data-v="${i < 5 && !here.some(x => x.slot === 'PM') ? 'PM' : 'AM'}">+ Session</button>`}</div></div>`;
    }).join('')}</div>`;
  }

  /* Everything that needs a coach this week, in one list. Actions sit in it as ticks. */
  function todo(w) {
    const m = w.match, ses = M.sessions(w.id), pre = w.kind === 'pre', inbox = M.inbox(), prios = M.prios().filter(p => p.status !== 'Closed'), items = [];
    inbox.slice(0, 4).forEach(f => items.push(['st-progress', 'Club Lab', f.title, `${f.ws} · for ${f.trainGroup.toLowerCase()}, ${f.trainWhen.toLowerCase()}${f.trainNote ? ': ' + f.trainNote : ''}`, 'openInbox', f.id, 'Review']));
    if (inbox.length > 4) items.push(['st-progress', 'Club Lab', `${inbox.length - 4} more findings sent to training`, 'In the Evidence inbox', 'nav', 'evidence', 'Open']);
    if (!ses.length) items.push(['st-progress', 'Plan', 'Nothing planned this week', 'Set up the week from a template, or copy last week.', 'setupWeek', '', 'Set up']);
    prios.filter(p => !M.trace(p.id)[2]).forEach(p => items.push(['st-progress', 'Priority', `${p.title}: no session work yet`, 'Add a drill or tag a block for it in Program.', 'nav', 'program', 'Plan it']));
    ses.filter(x => x.run.finished && !x.review.length).forEach(x => items.push(['st-progress', 'Review', `${M.sessionLabel(x)} needs a review`, 'Planned v delivered and the coach takeaway.', 'revS', x.id, 'Review']));
    M.assignments().filter(M.isOverdue).forEach(a => items.push(['st-bad', 'Overdue', a.title, `${M.assignees(a).map(p => p.n).slice(0, 3).join(', ')}${M.assignees(a).length > 3 ? '…' : ''} · was due ${M.session(a.sessionId) ? M.sessionLabel(M.session(a.sessionId)) : ''}`, 'nav', 'players', 'View']));
    if (m && m.us != null && !M.check(w.id)) items.push(['st-info', 'Match check', `${pre ? 'Practice' : M.rdLabel(m)} v ${m.opp}`, `${m.res} ${m.us}-${m.them}. Judge what the match showed for this week's priorities.`, 'matchCheck', '', 'Check']);
    if (m && m.custom && m.us == null && m.date <= new Date().toISOString().slice(0, 10)) items.push(['st-info', 'Result', `Enter the result: ${pre ? 'practice' : M.rdLabel(m)} v ${m.opp}`, 'Then do the match check.', 'matchCheck', '', 'Enter']);
    const acts = M.actions().filter(x => x.week === w.id || (!x.done && M.weekIndex(x.week) < M.weekIndex(w.id))).sort((a, b) => a.done - b.done);
    const open = items.length + acts.filter(x => !x.done).length;
    return `<section class="card"><div class="card-h"><div><h2>To do</h2><p>Findings, gaps, reviews and your actions for ${U.esc(w.short)}.</p></div><div class="ctl"><span class="k">${open} open</span><button class="btn sm" data-a="newAction">+ Action</button></div></div>
      ${items.length || acts.length ? `<div class="tx-list">${items.map(([c, l, t, sub, a, id, bt]) => `<div class="tx-row">${U.st(c, l)}<div><b>${U.esc(t)}</b><small>${U.esc(sub)}</small></div><button class="btn sm" data-a="${a}" data-id="${id}">${bt}</button></div>`).join('')}</div>
      ${acts.length ? `<div class="tx-acts" style="margin-top:${items.length ? 8 : 0}px">${acts.map(x => `<label class="${x.done ? 'done' : ''}"><input type="checkbox" data-a="tAct" data-id="${x.id}" ${x.done ? 'checked' : ''}><span>${U.esc(x.text)}<small>${U.esc(x.owner)}${x.src ? ' · from ' + U.esc(x.src) : ''} ${M.actionOverdue(x) ? U.st('st-bad', 'Carried over') : ''}</small></span></label>`).join('')}</div>` : ''}`
      : '<div class="empty"><h3>All clear</h3><p>New Club Lab findings, reviews due and anything overdue will show here.</p></div>'}</section>`;
  }

  function matchCard(w) {
    const s = M.season(), m = w.match, pre = w.kind === 'pre';
    if (!m) return `<section class="card"><div class="card-h"><div><span class="k">Pre-season</span><h2 style="margin-top:6px">Week ${w.n}: no match</h2><p>Got a practice match? Add it to the season plan.</p></div><button class="btn sm" data-a="seasonPlan">Add</button></div></section>`;
    if (m.custom) return `<section class="card"><div class="card-h"><div><span class="k">${pre ? 'Practice match' : 'This week’s match'}</span><h2 style="margin-top:6px">v ${U.esc(m.opp)}</h2><p>${U.dayShort(m.date)} · ${m.isHome ? 'Home' : 'Away'}${m.venue ? ' · ' + U.esc(m.venue) : ''}${m.us != null ? ` · ${m.res} ${m.us}-${m.them}` : ''}</p></div><button class="btn sm" data-a="matchCheck">${m.us != null ? 'Match check' : 'Enter result'}</button></div></section>`;
    const lad = M.ladderPos(m.opp), form = M.form(m.opp, m.date), ourForm = M.form(s.club, m.date);
    const f5 = f => f.length ? `<div class="form5">${f.map(g => `<span class="wl ${g.res}" data-tip="${U.esc(`${g.rd} v ${g.opp}: ${g.us}-${g.them}`)}">${g.res}</span>`).join('')}</div>` : '<span class="muted">No games yet</span>';
    const file = M.clubLab().oppWs.some(o => o.opponent === m.opp);
    return `<section class="card"><div class="card-h"><div><span class="k">${M.rdLabel(m)} · ${U.dayShort(m.date)} · ${m.isHome ? 'Home' : 'Away'}</span><h2 style="margin-top:6px">v ${U.esc(m.opp)}</h2><p>${lad ? `${lad.pos}${['st', 'nd', 'rd'][lad.pos - 1] || 'th'} on the final ladder. ` : ''}${file ? `<a class="link" href="../lab/index.html">Club Lab opponent file</a>` : 'No Club Lab opponent file yet.'}</p></div>${m.us != null ? `<button class="btn sm" data-a="matchCheck">Match check</button>` : ''}</div>
      <div class="secbox-h"><span class="k">${U.esc(m.opp)}</span>${f5(form)}</div><div class="secbox-h" style="margin-top:6px"><span class="k">${U.esc(s.club)}</span>${f5(ourForm)}</div></section>`;
  }

  TL.V.week = function () {
    const w = M.week(), ses = M.sessions(w.id), prios = M.prios().filter(p => p.status !== 'Closed');
    const nx = ses.find(x => !x.run.finished), sq = M.squad(), cnt = k => sq.filter(p => M.status(p.key) === k).length;
    const chips = [
      `<b>${ses.length}</b> ${ses.length === 1 ? 'session' : 'sessions'}, ${ses.filter(x => x.run.finished).length} delivered`,
      `<b>${U.sum(ses.map(M.mainMin))}</b> min on field`,
      `<b>${prios.length}</b> active ${prios.length === 1 ? 'priority' : 'priorities'}`,
      `<b>${cnt('Full')}</b> full${cnt('Modified') ? `, <b>${cnt('Modified')}</b> modified` : ''}${cnt('Not training') ? `, <b>${cnt('Not training')}</b> not training` : ''}${cnt('With AFLW club') ? `, <b>${cnt('With AFLW club')}</b> with AFL club` : ''}`];
    return `<div class="tx-today">${TL.nextBar()}
        ${nx ? `<div class="tx-nxs"><span class="k">Next session</span><b>${U.esc(M.sessionLabel(nx))}</b><span>${U.clock(nx.start, 0)} start${M.mainMin(nx) ? `, ${M.mainMin(nx)} min on field` : ''}${nx.venue ? ' · ' + U.esc(nx.venue) : ''}</span>
          <div class="ctl"><button class="btn sm g" data-a="runS" data-id="${nx.id}">Run on phone</button><button class="btn sm" data-a="openSession" data-id="${nx.id}">Edit plan</button></div></div>` : ''}</div>
      <div class="tx-sum">${chips.map(c => `<span>${c}</span>`).join('')}<button class="link" data-a="nav" data-id="players">Squad</button></div>
      <section class="card sec"><div class="card-h"><div><h2>${U.esc(w.label)}</h2><p>Tap a session to plan it, or + to add one.</p></div>
        <div class="ctl"><button class="btn sm" data-a="setupWeek">Set up week</button><button class="btn sm g" data-a="shareWeek">Share with players</button></div></div>
        <div class="tx-board">${board(w)}</div>${agenda(w)}</section>
      <div class="grid g-side sec" style="align-items:start">${todo(w)}
        <div class="grid">${matchCard(w)}
          <section class="card"><div class="card-h"><div><h2>Priorities</h2><p>Dots are the seven steps from evidence to match check.</p></div><button class="btn sm" data-a="nav" data-id="priorities">All</button></div>
            ${prios.length ? prios.map(p => { const t = M.trace(p.id); return `<button class="tx-pri" data-a="nav" data-id="priorities"><div class="secbox-h"><b>${U.esc(p.title)}</b><span class="badge2 new">${U.esc(M.laneName(p.group))}</span></div><div class="mini-status" data-tip="${U.esc(M.STEPS.map((x, i) => (t[i] ? 'Done: ' : 'To do: ') + x).join(', '))}">${t.map(x => `<span class="ms ${x ? 'ms-complete' : ''}"></span>`).join('')}</div><span class="sub" style="margin:0">${t.filter(Boolean).length} of 7 steps · ${U.esc(p.status)}</span></button>`; }).join('') : '<p class="sub">No priorities yet. Turn a Club Lab finding or your own evidence into one.</p>'}</section>
        </div></div>`;
  };

  Object.assign(TL.A, {
    openSession(id) { TL.ui.sel = id; TL.go('program'); },
    runS(id) { TL.ui.runS = id; TL.ui.rt = 'check'; TL.go('run'); },
    revS(id) { TL.ui.rsid = id; TL.go('review'); },
    openInbox(id) { TL.ui.evf = 'inbox'; TL.go('evidence'); setTimeout(() => TL.A.clFinding && TL.A.clFinding(id), 50); },
    matchCheck() { TL.ui.rsid = 'check'; TL.go('review'); },
    weekTpl() { TL.A.setupWeek(); },
    setupWeek() {
      const s = M.season(), w = M.week(), pre = w.kind === 'pre', tpls = Object.keys(TL.WEEK_TEMPLATES).filter(t => pre === /pre-season/i.test(t));
      const desc = t => TL.WEEK_TEMPLATES[t].map(e => e.day != null ? `${U.DN[e.day]} ${e.slot}` : `${e.before} day${e.before > 1 ? 's' : ''} out`).join(', ');
      const prevN = w.prev ? M.sessions(w.prev.id).length : 0;
      U.openDrawer(`<div class="drawer-h"><div><span class="k">${U.esc(w.label)}</span><h2 id="drawerTitle">Set up the week</h2></div><button class="btn sm" data-a="closeD">Close</button></div><div class="drawer-b">
        <p class="sub">Pick a starting point. It only fills empty slots, so nothing you've planned is overwritten.</p>
        <div class="tx-opts">${tpls.map(t => `<button class="tx-opt ${t === s.template ? 'on' : ''}" data-a="applyTpl" data-v="${U.esc(t)}"><b>${U.esc(t)}</b><span>${U.esc(desc(t))}</span></button>`).join('')}
        ${w.prev ? `<button class="tx-opt" data-a="copyPrev" ${prevN ? '' : 'disabled'}><b>Copy ${U.esc(w.prev.label)}</b><span>${prevN ? U.plural(prevN, 'session') + ', with their blocks and drills' : 'Nothing planned that week'}</span></button>` : ''}</div>
        <h3 class="tx-h3">Season</h3><p class="sub">Pre-season length, practice matches, and rounds added by hand.</p><button class="btn sm" data-a="seasonPlan">Pre-season and rounds</button></div>`);
    },
    applyTpl(_, v) { v = v || (U.$('#wkTpl') || {}).value; if (!v) return U.toast('Pick a week template first'); const n = M.applyWeekTemplate(v, M.season().weekId); U.closeDrawer(); TL.render(); U.toast(n ? `${U.plural(n, 'session')} added` : 'Those slots already have sessions'); },
    copyPrev() { const w = M.week(); const n = M.copyWeek(w.prev.id, w.id); U.closeDrawer(); TL.render(); U.toast(n ? `Copied ${U.plural(n, 'session')} from ${w.prev.label}` : 'Nothing to copy into empty slots'); },
    tAct(id) { const x = M.toggleAction(id); TL.render(); if (x && x.done) U.toast('Action done'); },
    newAction() {
      U.openDrawer(`<div class="drawer-h"><div><span class="k">${U.esc(M.week().label)}</span><h2 id="drawerTitle">New action</h2></div><button class="btn sm" data-a="closeD">Cancel</button></div><div class="drawer-b"><div class="form"><label class="full">Action<input id="naT" placeholder="e.g. Cut forward-contest clips for Tuesday"></label><label>Owner<select id="naO">${TL.STAFF.map(x => `<option>${x}</option>`).join('')}</select></label><label>Week<select id="naW">${M.weeks().filter(x => M.weekIndex(x.id) >= M.weekIndex(M.season().weekId)).map(x => `<option value="${x.id}">${U.esc(x.label)}</option>`).join('')}</select></label></div><div class="ctl" style="margin-top:12px"><button class="btn g" id="naGo">Add action</button></div></div>`, d => {
        U.$('#naGo', d).onclick = () => { const t = U.val('naT'); if (!t) return U.toast('Describe the action'); M.addAction({ text: t, owner: U.$('#naO', d).value, week: U.$('#naW', d).value, src: 'Weekly plan' }); U.closeDrawer(); TL.render(); U.toast('Action added'); };
      });
    },
    addAt(day, slot) {
      const w = M.week();
      U.openDrawer(`<div class="drawer-h"><div><span class="k">${U.DL[+day]} ${U.dateNum(w.days[+day])} · ${slot}</span><h2 id="drawerTitle">New session</h2></div><button class="btn sm" data-a="closeD">Cancel</button></div>
        <div class="drawer-b"><div class="form"><label class="full">Start from<select id="nsT">${Object.keys(TL.SESSION_TEMPLATES).map(t => `<option>${U.esc(t)}</option>`).join('')}<option value="">Blank session</option></select></label>
        <label>Title<input id="nsN" value="Main session"></label><label>Start time<input id="nsS" type="time" value="${slot === 'AM' ? '09:30' : '18:00'}"></label><label class="full">Venue<input id="nsV" value="${U.esc(M.season().venue || '')}" placeholder="e.g. Home ground, oval 2"></label></div>
        <p class="sub" style="margin-top:10px">Templates follow a real club session: pre-session meetings and prep, on-field blocks with lines working side by side, then extras, recovery and the coaches' debrief.</p>
        <div class="ctl" style="margin-top:12px"><button class="btn g" id="nsGo">Add session</button></div></div>`, d => {
        U.$('#nsT', d).onchange = e => { const t = TL.SESSION_TEMPLATES[e.target.value]; if (t) { U.$('#nsN', d).value = t.type; if (slot === 'PM' && t.start < '12:00') return; U.$('#nsS', d).value = t.start; } };
        U.$('#nsGo', d).onclick = () => { const tp = U.$('#nsT', d).value, x = M.addSession({ day: +day, slot, title: U.val('nsN') || 'Session', start: U.$('#nsS', d).value || '18:00', venue: U.val('nsV') }, tp); if (!tp) x.type = 'Main session'; M.save(); U.closeDrawer(); TL.ui.sel = x.id; TL.go('program'); U.toast('Session added'); };
      });
    }
  });
  TL.STAFF = ['Head coach', 'Forwards coach', 'Midfield coach', 'Backs coach', 'Ruck coach', 'Development coach', 'Analyst', 'S&C'];

  /* The next step banner: the earliest gap in this week's loop. */
  TL.nextBar = function () {
    const w = M.week(), ses = M.sessions(w.id), inbox = M.inbox(), prios = M.prios().filter(p => p.status !== 'Closed');
    const steps = [
      [inbox.length > 0, `Review ${U.plural(inbox.length, 'finding')} from Club Lab`, 'Analysts flagged these for training. Turn the right ones into priorities.', 'evidence'],
      [!ses.length, 'Plan the week', 'Start from a template or copy last week.', 'week'],
      [prios.some(p => !M.trace(p.id)[2]), 'Give every priority some session work', 'Add a drill for it, or tag a block with the priority.', 'program'],
      [ses.some(x => !x.run.finished), 'Run the next session', 'Open it on your phone on the track.', 'run'],
      [ses.some(x => x.run.finished && !x.review.length), 'Review what was delivered', 'Planned v delivered and the coach takeaway.', 'review'],
      [!!(w.match && w.match.us != null) && !M.check(w.id), 'Check the match', 'What did the match show for this week’s priorities?', 'check']];
    const i = steps.findIndex(x => x[0]);
    if (i < 0) return `<div class="next done tx-next"><span class="k">${U.esc(w.label)}</span><b>Week complete.</b><span>Planned, delivered, reviewed and checked against the match.</span>${w.next ? `<button class="btn sm" data-a="weekStep" data-v="1">Next week →</button>` : ''}</div>`;
    const [, b, p, h] = steps[i];
    return `<div class="next tx-next"><span class="k">Next step</span><b>${U.esc(b)}</b><span>${U.esc(p)}</span><button class="btn sm g" data-a="${h === 'check' ? 'matchCheck' : h === 'run' ? 'nextRun' : h === 'week' ? 'setupWeek' : 'nav'}" data-id="${h}">Go →</button></div>`;
  };
  TL.A.nextRun = () => { const x = M.sessions(M.week().id).find(y => !y.run.finished); if (x) TL.A.runS(x.id); else TL.go('run'); };
})(window.TL = window.TL || {});
