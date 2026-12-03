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

  TL.V.week = function () {
    const s = M.season(), w = M.week(), m = w.match, ses = M.sessions(w.id), pre = w.kind === 'pre';
    const inbox = M.inbox(), prios = M.prios().filter(p => p.status !== 'Closed');
    const items = [];
    inbox.slice(0, 4).forEach(f => items.push(['st-progress', 'Club Lab', f.title, `${f.ws} · for ${f.trainGroup.toLowerCase()}, ${f.trainWhen.toLowerCase()}${f.trainNote ? ': ' + f.trainNote : ''}`, 'openInbox', f.id, 'Review']));
    if (inbox.length > 4) items.push(['st-progress', 'Club Lab', `${inbox.length - 4} more findings sent to training`, 'In the Evidence inbox', 'nav', 'evidence', 'Open']);
    if (!ses.length) items.push(['st-progress', 'Plan', 'Nothing planned this week', 'Apply a week template or add sessions on the board.', 'weekTpl', '', 'Use template']);
    prios.filter(p => !M.trace(p.id)[2]).forEach(p => items.push(['st-progress', 'Priority', `${p.title}: no session work yet`, 'Add a drill or tag a block for it in Program.', 'nav', 'program', 'Plan it']));
    ses.filter(x => x.run.finished && !x.review.length).forEach(x => items.push(['st-progress', 'Review', `${M.sessionLabel(x)} needs a review`, 'Planned v delivered and the coach takeaway.', 'revS', x.id, 'Review']));
    M.assignments().filter(M.isOverdue).forEach(a => items.push(['st-bad', 'Overdue', a.title, `${M.assignees(a).map(p => p.n).slice(0, 3).join(', ')}${M.assignees(a).length > 3 ? '…' : ''} · was due ${M.session(a.sessionId) ? M.sessionLabel(M.session(a.sessionId)) : ''}`, 'nav', 'players', 'View']));
    M.actions().filter(M.actionOverdue).forEach(x => items.push(['st-bad', 'Overdue', x.text, `${x.owner} · from ${x.src || 'earlier week'}`, 'tAct', x.id, 'Done']));
    if (m && m.us != null && !M.check(w.id)) items.push(['st-info', 'After the match', `Match check: ${pre ? 'practice' : M.rdLabel(m)} v ${m.opp}`, `${m.res} ${m.us}-${m.them}. Judge what the match showed for this week's priorities.`, 'matchCheck', '', 'Check']);
    if (m && m.custom && m.us == null) items.push(['st-info', 'Result', `Enter the result: ${pre ? 'practice' : M.rdLabel(m)} v ${m.opp}`, 'Then do the match check.', 'matchCheck', '', 'Enter']);
    const nx = ses.find(x => !x.run.finished);
    const sq = M.squad(), stc = M.STATUS.map(k => [k, sq.filter(p => M.status(p.key) === k).length]);
    const lad = m && !m.custom ? M.ladderPos(m.opp) : null, form = m && !m.custom ? M.form(m.opp, m.date) : [], ourForm = m && !m.custom ? M.form(s.club, m.date) : [];
    const formHtml = f => f.length ? `<div class="form5">${f.map(g => `<span class="wl ${g.res}" data-tip="${U.esc(`${g.rd} v ${g.opp}: ${g.us}-${g.them}`)}">${g.res}</span>`).join('')}</div>` : '<span class="muted">No games before this round</span>';
    const acts = M.actions().filter(x => x.week === w.id || (!x.done && M.weekIndex(x.week) < M.weekIndex(w.id)));
    return `${TL.nextBar ? TL.nextBar() : ''}
      <div class="kpis"><div class="kpi"><span class="k">${pre ? 'Pre-season' : 'This week\u2019s match'}</span><div class="v" style="font-size:22px">${m ? `${pre ? 'Practice' : M.rdLabel(m)} v ${U.esc(m.opp)}` : `Week ${w.n} of ${s.preseason.weeks}`}</div><div class="d">${m ? `${U.dayShort(m.date)} · ${m.isHome ? 'Home' : 'Away'}${lad ? ` · they're ${lad.pos}${['st', 'nd', 'rd'][lad.pos - 1] || 'th'} on the final ladder` : ''}` : 'No match this week'}</div></div>
        <div class="kpi"><span class="k">Sessions</span><div class="v">${ses.length}<small class="of">${ses.filter(x => x.run.finished).length} delivered</small></div><div class="d">${U.sum(ses.map(M.mainMin))} min on field planned</div></div>
        <div class="kpi"><span class="k">Club Lab inbox</span><div class="v">${inbox.length}</div><div class="d">${inbox.length ? 'Findings waiting for a coach' : 'Nothing waiting'}</div></div>
        <div class="kpi"><span class="k">Active priorities</span><div class="v">${prios.length}</div><div class="d">${M.prios().filter(p => p.status === 'Closed').length} closed this season</div></div></div>
      <section class="card sec"><div class="card-h"><div><h2>${U.esc(w.label)}</h2><p>Monday to Sunday, AM and PM. Dashed is planned, green is delivered. Click a session to plan it, or + to add one.</p></div>
        <div class="ctl"><select class="mini" id="wkTpl" aria-label="Week template"><option value="">Week template…</option>${Object.keys(TL.WEEK_TEMPLATES).filter(t => pre === /pre-season/i.test(t)).map(t => `<option ${t === s.template ? 'selected' : ''}>${U.esc(t)}</option>`).join('')}</select><button class="btn sm" data-a="applyTpl">Apply</button>${w.prev && M.sessions(w.prev.id).length ? `<button class="btn sm" data-a="copyPrev">Copy ${U.esc(w.prev.short)} week</button>` : ''}<button class="btn sm ghost" data-a="seasonPlan">Pre-season and rounds</button></div></div>
        ${board(w)}</section>
      <div class="grid g-side sec" style="align-items:start"><div class="grid">
        <section class="card"><div class="card-h"><div><h2>Needs your attention</h2><p>Club Lab findings, planning gaps, reviews and anything overdue.</p></div><span class="k">${items.length} items</span></div>
          <div class="tx-list">${items.length ? items.map(([c, l, t, sub, a, id, b]) => `<div class="tx-row">${U.st(c, l)}<div><b>${U.esc(t)}</b><small>${U.esc(sub)}</small></div><button class="btn sm" data-a="${a}" data-id="${id}">${b}</button></div>`).join('') : '<div class="empty"><h3>Nothing needs you</h3><p>New Club Lab findings and anything overdue show here.</p></div>'}</div></section>
        <section class="card"><div class="card-h"><div><h2>Actions</h2><p>Follow-ups for this week, and anything carried over.</p></div><button class="btn sm" data-a="newAction">+ Action</button></div>
          <div class="tx-acts">${acts.length ? acts.sort((a, b) => a.done - b.done).map(x => `<label class="${x.done ? 'done' : ''}"><input type="checkbox" data-a="tAct" data-id="${x.id}" ${x.done ? 'checked' : ''}><span>${U.esc(x.text)}<small>${U.esc(x.owner)}${x.src ? ' · from ' + U.esc(x.src) : ''} ${M.actionOverdue(x) ? U.st('st-bad', 'Carried over') : ''}</small></span></label>`).join('') : '<p class="sub">No actions this week.</p>'}</div></section></div>
        <div class="grid">
          ${nx ? `<section class="card"><div class="card-h"><div><span class="k">Next session</span><h2 style="margin-top:6px">${U.esc(M.sessionLabel(nx))}</h2><p>${U.clock(nx.start, 0)} start, on field ${M.sStart(nx)} for ${M.mainMin(nx)} min${nx.venue ? ' · ' + U.esc(nx.venue) : ''}</p></div>${stChip(nx)}</div>
            <div class="tx-plan">${(nx.plan || nx.blocks).map((b, i, A) => `<div><span class="tm">${U.clock(nx.start, M.preMin(nx) + U.sum(A.slice(0, i).map(M.blockMin)))}</span><span>${b.lanes.length > 1 ? `<b>${U.esc(b.name)}</b>: ${b.lanes.map(l => U.esc(M.laneName(l.g)) + ' ' + U.esc(M.drill(l.d).name)).join(' · ')}` : U.esc(M.drill((b.lanes[0] || {}).d).name)}${b.lanes.some(l => M.lanePr(l)) ? ' <span class="badge2 new">Priority</span>' : ''}</span><span class="muted">${M.blockMin(b)}m</span></div>`).join('') || '<p class="sub">No on-field blocks.</p>'}</div>
            <div class="ctl"><button class="btn sm" data-a="openSession" data-id="${nx.id}">Edit plan</button><button class="btn sm g" data-a="runS" data-id="${nx.id}">Run on phone</button></div></section>` : ''}
          ${!m ? `<section class="card"><div class="card-h"><div><h2>Pre-season week ${w.n}</h2><p>No match this week. Add a practice match in the season plan if there is one.</p></div><button class="btn sm" data-a="seasonPlan">Season plan</button></div></section>` : m.custom ? `<section class="card"><div class="card-h"><div><h2>${pre ? 'Practice match' : M.rdLabel(m)}: v ${U.esc(m.opp)}</h2><p>${U.dayShort(m.date)}${m.venue ? ' · ' + U.esc(m.venue) : ''} · entered by hand${m.us != null ? ` · ${m.res} ${m.us}-${m.them}` : ''}</p></div><button class="btn sm" data-a="matchCheck">${m.us != null ? 'Match check' : 'Enter result'}</button></div></section>` : `<section class="card"><div class="card-h"><div><h2>Opponent: ${U.esc(m.opp)}</h2><p>Form going into ${M.rdLabel(m)} (from the season data).</p></div></div>
            <div class="secbox-h"><span class="k">${U.esc(m.opp)} last 5</span>${formHtml(form)}</div><div class="secbox-h" style="margin-top:8px"><span class="k">${U.esc(s.club)} last 5</span>${formHtml(ourForm)}</div>
            ${M.clubLab().oppWs.some(o => o.opponent === m.opp) ? `<p class="sub">Club Lab has an opponent file on ${U.esc(m.opp)}. <a class="link" href="../lab/index.html">Open Club Lab</a></p>` : `<p class="sub">No Club Lab opponent file on ${U.esc(m.opp)} yet.</p>`}</section>`}
          <section class="card"><div class="card-h"><div><h2>Squad this week</h2><p>Training status only. Medical detail stays in the medical system.</p></div><button class="btn sm" data-a="nav" data-id="players">Players</button></div>
            <div class="kpis" style="grid-template-columns:repeat(2,minmax(0,1fr))">${stc.map(([k, n]) => `<div class="kpi" style="padding:10px 12px"><span class="k">${U.esc(k)}</span><div class="v" style="font-size:24px;margin-top:4px">${n}</div></div>`).join('')}</div></section>
          <section class="card"><div class="card-h"><div><h2>Priorities</h2></div><button class="btn sm" data-a="nav" data-id="priorities">All</button></div>
            ${prios.length ? prios.map(p => { const t = M.trace(p.id); return `<div class="tx-pri"><div class="secbox-h"><b>${U.esc(p.title)}</b><span class="badge2 new">${U.esc(M.laneName(p.group))}</span></div><div class="mini-status" data-tip="${U.esc(M.STEPS.join(', '))}">${t.map(x => `<span class="ms ${x ? 'ms-complete' : ''}"></span>`).join('')}</div><span class="sub" style="margin:0">${t.filter(Boolean).length} of 7 steps · ${U.esc(p.status)}</span></div>`; }).join('') : '<p class="sub">No priorities yet. Turn a Club Lab finding or your own evidence into one.</p>'}</section>
        </div></div>`;
  };

  Object.assign(TL.A, {
    openSession(id) { TL.ui.sel = id; TL.go('program'); },
    runS(id) { TL.ui.runS = id; TL.ui.rt = 'check'; TL.go('run'); },
    revS(id) { TL.ui.rsid = id; TL.go('review'); },
    openInbox(id) { TL.ui.evf = 'inbox'; TL.go('evidence'); setTimeout(() => TL.A.clFinding && TL.A.clFinding(id), 50); },
    matchCheck() { TL.ui.rsid = 'check'; TL.go('review'); },
    weekTpl() { const e = U.$('#wkTpl'); if (e) e.focus(); },
    applyTpl() { const v = U.$('#wkTpl').value; if (!v) return U.toast('Pick a week template first'); const n = M.applyWeekTemplate(v, M.season().weekId); TL.render(); U.toast(n ? `${U.plural(n, 'session')} added` : 'Those slots already have sessions'); },
    copyPrev() { const w = M.week(); const n = M.copyWeek(w.prev.id, w.id); TL.render(); U.toast(n ? `Copied ${U.plural(n, 'session')} from ${w.prev.label}` : 'Nothing to copy into empty slots'); },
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
      [!ses.length, 'Plan the week', 'Apply a week template or add sessions on the board.', 'week'],
      [prios.some(p => !M.trace(p.id)[2]), 'Give every priority some session work', 'Add a drill for it, or tag a block with the priority.', 'program'],
      [ses.some(x => !x.run.finished), 'Run the next session', 'Open it on your phone on the track.', 'run'],
      [ses.some(x => x.run.finished && !x.review.length), 'Review what was delivered', 'Planned v delivered and the coach takeaway.', 'review'],
      [!!(w.match && w.match.us != null) && !M.check(w.id), 'Check the match', 'What did the match show for this week’s priorities?', 'check']];
    const i = steps.findIndex(x => x[0]);
    if (i < 0) return `<div class="next done tx-next"><span class="k">${U.esc(w.label)}</span><b>Week complete.</b><span>Planned, delivered, reviewed and checked against the match.</span>${w.next ? `<button class="btn sm" data-a="weekStep" data-v="1">Next week →</button>` : ''}</div>`;
    const [, b, p, h] = steps[i];
    return `<div class="next tx-next"><span class="k">Next step</span><b>${U.esc(b)}</b><span>${U.esc(p)}</span><button class="btn sm g" data-a="${h === 'check' ? 'matchCheck' : h === 'run' ? 'nextRun' : 'nav'}" data-id="${h}">Go →</button></div>`;
  };
  TL.A.nextRun = () => { const x = M.sessions(M.week().id).find(y => !y.run.finished); if (x) TL.A.runS(x.id); else TL.go('run'); };
})(window.TL = window.TL || {});
