/* Training Lab: Review. Two parts.
   1. Session review: planned v delivered, attendance, the coach's takeaways, what we learned, a follow-up for next week.
   2. Match check: after the round, what the real match showed for the week's priorities. The coach judges it;
      the numbers are context, and a change in a number doesn't prove the training caused it. */
(function (TL) {
  'use strict';
  const U = TL.U, M = TL.M;
  const DECIDE = [['Keep', 'Keep working on it'], ['Progress', 'Progress it (harder, game speed)'], ['Close', 'Close it']];
  const LABEL = { Disposals: 'Disposals', Kicks: 'Kicks', Handballs: 'Handballs', ContestedPossessions: 'Contested possessions', GroundBallGets: 'Ground ball gets', TotalClearances: 'Clearances', FirstPossessions: 'First possessions', Inside50s: 'Inside 50s', MetresGained: 'Metres gained', Marks: 'Marks', ContestedMarks: 'Contested marks', InterceptMarks: 'Intercept marks', Intercepts: 'Intercepts', Tackles: 'Tackles', PressureActs: 'Pressure acts', Turnovers: 'Turnovers', KickIns: 'Kick-ins', Hitouts: 'Hit-outs', HitoutsToAdvantage: 'Hit-outs to advantage', ShotsAtGoal: 'Shots at goal', Goals: 'Goals', Behinds: 'Behinds', xScore: 'Expected score', ScoreLaunches: 'Score launches' };

  function head(w, cur) {
    const L = M.sessions(w.id).filter(x => x.run.started);
    return `<section class="card rv-head"><div class="card-h" style="margin:0;align-items:flex-end"><div><span class="k">Review · ${U.esc(w.label)}</span><h2 style="margin-top:6px">${cur === 'check' ? (w.match ? `Match check: ${w.kind === 'pre' ? 'practice' : M.rdLabel(w.match)} v ${U.esc(w.match.opp)}` : 'Match check') : cur ? U.esc(M.sessionLabel(M.session(cur))) : 'Nothing delivered yet'}</h2></div>
      <div class="rv-nav" style="box-shadow:none">${L.map(x => `<button class="${cur === x.id ? 'on' : ''}" data-a="revS" data-id="${x.id}"><span class="dot ${x.review.length ? 'dot-complete' : x.run.finished ? 'dot-progress' : 'dot-empty'}"></span>${U.DN[x.day]} ${x.slot} ${U.esc(x.title)}</button>`).join('')}<button class="${cur === 'check' ? 'on' : ''}" data-a="revS" data-id="check"><span class="dot ${M.check(w.id) ? 'dot-complete' : 'dot-empty'}"></span>Match check</button></div></div></section>`;
  }

  function sessionReview(x) {
    const dv = M.deliv(x), c = M.attCount(x), R = x.run, P = x.plan || x.blocks, prs = M.sessionPrios(x), mx = Math.max(dv.pT, dv.dT, 1);
    const names = v => M.squad().filter(p => R.att[p.key] === v).map(p => U.esc(p.n)).join(', ');
    const preD = x.pre.filter(p => (R.pre || {})[p.id]).length, postD = x.post.filter(p => (R.post || {})[p.id]).length;
    const asg = M.forSession(x.id);
    return `<section class="card sec"><div class="card-h"><div><h2>Planned v delivered</h2><p>${dv.dT} of ${dv.pT} on-field minutes · ${dv.n.done} as planned · ${dv.n.changed} changed · ${dv.n.skipped} skipped${dv.n.open ? ` · ${dv.n.open} not marked` : ''}${R.finished ? '' : ' · still in progress'}</p></div>${TL.stChip(x)}</div>
      <div class="tx-pvd"><div><div class="tx-lab"><b>Planned</b><span>${dv.pT} min</span></div><div class="tx-trk plan" style="width:${dv.pT / mx * 100}%">${P.map(b => `<span class="${b.lanes.some(l => M.lanePr(l)) ? 'pr' : ''}" style="flex:${M.blockMin(b) || 1}" data-tip="${U.esc(b.name)}">${M.blockMin(b)}</span>`).join('')}</div></div>
        <div><div class="tx-lab"><b>Delivered</b><span>${dv.dT} min</span></div><div class="tx-trk dl" style="width:${Math.max(dv.dT, 1) / mx * 100}%">${dv.rows.filter(r => r.dm).map(r => `<span class="${r.st === 'changed' ? 'ch' : ''}" style="flex:${r.dm}" data-tip="${U.esc(r.b.name)}">${r.dm}</span>`).join('') || '<span class="none" style="flex:1">Nothing yet</span>'}</div></div></div>
      <div class="tw"><table><thead><tr><th class="l">Block</th><th class="l">Groups and drills</th><th>Planned</th><th>Delivered</th><th class="l">Status</th><th class="l">Coach</th><th class="l">Change</th></tr></thead><tbody>
        ${dv.rows.map(r => `<tr><td class="l"><b>${U.esc(r.b.name)}</b></td><td class="l wrap">${r.b.lanes.map(l => `${r.b.lanes.length > 1 ? `<span class="muted">${U.esc(M.laneName(l.g))}:</span> ` : ''}${U.esc(M.drill(l.d).name)}${M.lanePr(l) ? ' <span class="badge2 new">Priority</span>' : ''}`).join('<br>')}</td><td>${r.bm} min</td><td>${r.dm == null ? '–' : r.dm + ' min'}</td>
          <td class="l">${r.st === 'done' ? U.st('st-complete', 'As planned') : r.st === 'changed' ? U.st('st-progress', 'Changed') : r.st === 'skipped' ? U.st('st-bad', 'Skipped') : U.st('st-empty', 'Not marked')}</td><td class="l">${r.take && r.take.feel ? U.esc(r.take.feel) : '<span class="muted">–</span>'}</td><td class="l wrap muted">${r.c ? U.esc(r.c.type + '. ' + r.c.why) : ''}</td></tr>`).join('')}</tbody></table></div>
      <p class="sub">Pre-session: ${preD} of ${x.pre.length} ticked off · Post-session: ${postD} of ${x.post.length} · Assigned work: ${asg.filter(a => a.status === 'Done').length} of ${asg.length} done</p></section>
      <div class="grid g2 sec"><section class="card"><div class="card-h"><div><h2>Attendance and notes</h2></div></div>
        <div class="kpis" style="grid-template-columns:repeat(4,minmax(0,1fr))">${[['p', 'Present'], ['l', 'Late'], ['m', 'Modified'], ['a', 'Absent']].map(([k, l]) => `<div class="kpi" style="padding:10px"><span class="k">${l}</span><div class="v" style="font-size:24px;margin-top:4px">${c[k]}</div></div>`).join('')}</div>
        ${['l', 'm', 'a'].map(k => names(k) ? `<p class="small"><b>${{ l: 'Late', m: 'Modified', a: 'Absent' }[k]}:</b> ${names(k)}</p>` : '').join('')}${c.u ? `<p class="small muted">${c.u} not marked.</p>` : ''}
        <h4>Delivery note${R.overall.feel ? ` · overall: ${U.esc(R.overall.feel)}` : ''}</h4><div class="note-box">${R.overall.note ? U.esc(R.overall.note) : '<span class="muted">No delivery note. Add one in run mode under Wrap-up.</span>'}</div>
        ${R.notes.length ? `<h4>Notes during the session</h4><ul class="notes-list">${R.notes.map(n => `<li><b>${U.esc(n.at)}</b>${U.esc(n.text)}</li>`).join('')}</ul>` : ''}</section>
      <section class="card"><div class="card-h"><div><h2>Priorities in this session</h2><p>The evidence behind them and what the coach saw on the track.</p></div></div>
        ${prs.length ? prs.map(pid => { const p = M.prio(pid), j = R.judge[pid]; return `<div class="shows" style="margin-bottom:8px"><b>${U.esc(p.title)}</b><div class="src">${U.esc(p.src ? (p.src.kind === 'club' ? 'Club Lab: ' : 'Evidence: ') + p.src.title : 'Set by the coach')}</div>${p.why ? `<p class="small" style="margin:6px 0 0"><span class="lbl-obs" style="margin:0 6px 0 0">Evidence</span>${U.esc(p.why)}</p>` : ''}<p class="small" style="margin:6px 0 0"><span class="lbl-act" style="margin:0 6px 0 0">On the track</span>${j ? U.esc(j.v) : '<span class="muted">Not judged in run mode</span>'}</p><div class="ctl" style="margin-top:6px"><button class="link" data-a="openPrio" data-id="${pid}">Open priority</button></div></div>`; }).join('') : '<p class="sub">No blocks in this session are tagged to a priority.</p>'}
        <div class="warnline">This review is about what happened at training. Whether it shows up in a game is for the match check, and even then a better number doesn't prove the training caused it.</div></section></div>
      <section class="card sec"><div class="card-h"><div><h2>What we learned</h2><p>Your takeaway, in your words. Set one follow-up for next week if there is one.</p></div></div>
        ${x.review.length ? `<div class="fgrid" style="margin-bottom:12px">${x.review.map(n => `<div class="fcard"><span class="lbl-q" style="align-self:flex-start;margin:0">Learning · ${U.esc(n.by || 'Coach')}</span><p>${U.esc(n.learned)}</p>${Object.entries(n.judge || {}).map(([pid, v]) => M.prio(pid) ? `<p class="small"><b>${U.esc(M.prio(pid).title)}:</b> ${U.esc(v.v)}${v.note ? '. ' + U.esc(v.note) : ''}</p>` : '').join('')}${n.fu ? `<p class="small"><span class="lbl-act" style="margin:0 6px 0 0">Follow-up</span>${U.esc(n.fu)}, ${U.esc(n.owner)}</p>` : ''}</div>`).join('')}</div>` : '<div class="empty" style="margin-bottom:12px"><h3>No review saved yet</h3><p>Record what you learned while it’s fresh.</p></div>'}
        <div class="form"><label class="full">What we learned<textarea id="rvL" placeholder="e.g. Smalls got to the front in most reps once the talls called the kick early. Lost intensity in the last 5 minutes."></textarea></label>
          ${prs.map(pid => `<label>${U.esc(M.prio(pid).title)}<select data-j="${pid}">${M.TAKE.map(t => `<option ${(R.judge[pid] || {}).v === t ? 'selected' : ''}>${t}</option>`).join('')}</select></label><label>Note<input data-jn="${pid}" placeholder="Optional"></label>`).join('')}
          <label>Reviewed by<select id="rvB">${TL.STAFF.map(s => `<option>${s}</option>`).join('')}</select></label>
          <label class="full">Follow-up action<input id="rvF" placeholder="e.g. Clip three good examples for the forwards meeting"></label>
          <label>Owner<select id="rvO">${TL.STAFF.map(s => `<option>${s}</option>`).join('')}</select></label>
          <label>Week<select id="rvW">${M.weeks().filter(m => M.weekIndex(m.id) >= M.weekIndex(x.week)).slice(0, 4).map((m, i) => `<option value="${m.id}" ${i === 1 ? 'selected' : ''}>${U.esc(m.label)}</option>`).join('')}</select></label></div>
        <div class="ctl sec"><button class="btn g" data-a="saveRev" data-id="${x.id}">Save review</button></div></section>`;
  }

  function matchCheck(w) {
    const m = w.match, s = M.season(), c = M.check(w.id) || { judge: {}, notes: {}, decided: {}, overall: '' };
    if (!m) return `<div class="empty sec"><h3>No match in ${U.esc(w.label)}</h3><p>Add a practice match in the season plan if there is one. Sessions this week can still be reviewed.</p><div class="ctl"><button class="btn" data-a="seasonPlan">Pre-season and rounds</button></div></div>`;
    if (m.us == null) return m.custom ? `<section class="card sec"><div class="card-h"><div><span class="k">${U.dayLong(m.date)}${m.venue ? ' · ' + U.esc(m.venue) : ''}</span><h2 style="margin-top:6px">Enter the result: ${U.esc(s.club)} v ${U.esc(m.opp)}</h2><p>Entered by hand, so there are no match stats. The match check is your judgement from the vision.</p></div></div><div class="form"><label>${U.esc(s.club)} points<input id="resU" type="number" inputmode="numeric" min="0"></label><label>${U.esc(m.opp)} points<input id="resT" type="number" inputmode="numeric" min="0"></label></div><div class="ctl sec"><button class="btn g" data-a="saveResult">Save result</button></div></section>`
      : `<div class="empty sec"><h3>${M.rdLabel(m)} v ${U.esc(m.opp)} has no result</h3><p>The match check opens once the game has a result in the season data.</p></div>`;
    const ctx = m.custom ? { game: null, pts: {}, n: 0 } : M.teamContext(m), cols = M.teamCols();
    const weekPr = [...new Set(M.sessions(w.id).flatMap(M.sessionPrios))], open = M.prios().filter(p => p.status !== 'Closed');
    const prs = weekPr.concat(open.filter(p => !weekPr.includes(p.id)).map(p => p.id));
    const cl = M.clubLab().findings.filter(f => f.matches.some(x => x.packId === m.id));
    const diff = (a, b) => a == null || b == null ? '' : `<span class="${a - b >= 0 ? 'pos' : 'neg'}" style="font-weight:500">${a - b >= 0 ? '+' : ''}${U.fmt(a - b, 1)}</span>`;
    const row = (lab, g, se, l3, o) => `<tr><td class="l">${lab}</td><td><b>${U.fmt(g)}</b></td><td>${U.fmt(se, 1)}</td><td>${diff(g, se)}</td><td>${U.fmt(l3, 1)}</td><td class="muted">${U.fmt(o)}</td></tr>`;
    return `<section class="card sec"><div class="card-h"><div><span class="k">${U.dayLong(m.date)} · ${U.esc(m.venue)}</span><h2 style="margin-top:6px">${U.esc(s.club)} ${m.us} v ${U.esc(m.opp)} ${m.them}</h2><p>${m.res === 'W' ? 'Won' : m.res === 'L' ? 'Lost' : 'Drew'} by ${Math.abs(m.us - m.them)} · ${m.isHome ? 'home' : 'away'}</p></div><span class="tx-res r${m.res}" style="font-size:14px">${m.res}</span></div>
      ${m.custom ? `<p class="sub">Entered by hand${w.kind === 'pre' ? ' (practice match)' : ''}, so there are no match stats. Judge it from the vision and any Club Lab coding. <button class="link" data-a="clearResult">Change result</button></p>` : `<div class="tw"><table><thead><tr><th class="l">Team stat</th><th>This game</th><th>Season avg before</th><th>v avg</th><th>Last 3 avg</th><th>${U.esc(m.opp)}</th></tr></thead><tbody>
        ${row('Points', m.us, ctx.pts.season, ctx.pts.last3, m.them)}${ctx.game ? cols.map(k => row(LABEL[k] || k, ctx.game[k], ctx.season[k], ctx.last3[k], ctx.opp ? ctx.opp[k] : null)).join('') : ''}</tbody></table></div>
      <p class="sub">From the ${s.comp} ${s.season} season data, ${ctx.n} games before this one. ${s.comp === 'VFLW' ? 'VFLW team match stats are limited to disposals, kicks, handballs, marks, hit-outs, tackles, goals and behinds, so most priorities won’t have a direct number. Use the vision and Club Lab coding.' : 'Team totals are summed from player match stats.'}</p>`}</section>
      ${cl.length ? `<section class="card sec"><div class="card-h"><div><h2>Club Lab findings from this match</h2><p>What the analysts recorded for ${M.rdLabel(m)}.</p></div></div>${cl.map(f => `<div class="tx-row" style="grid-template-columns:minmax(0,1fr) auto"><div><b>${U.esc(f.title)}</b><small>${U.esc(f.observation || f.stat)}</small></div><button class="btn sm" data-a="clFinding" data-id="${f.id}">Open</button></div>`).join('')}</section>` : `<div class="note-box sec">No Club Lab findings are linked to ${M.rdLabel(m)} v ${U.esc(m.opp)} yet. If the analysts code this match in Club Lab, their findings show here.</div>`}
      <section class="card sec"><div class="card-h"><div><h2>What did the match show?</h2><p>Your judgement for each priority, from the vision, the coding and the numbers. Then decide what happens next week.</p></div></div>
        ${prs.length ? `<div class="grid">${prs.map(pid => { const p = M.prio(pid), takes = M.mine('sessions').filter(x => x.week === w.id && x.run.judge[pid]).map(x => `${U.DN[x.day]}: ${x.run.judge[pid].v}`); return `<div class="fcard"><div class="fcard-h"><b>${U.esc(p.title)}</b>${weekPr.includes(pid) ? U.st('st-complete', 'Trained this week') : U.st('st-empty', 'Not trained this week')}</div>${takes.length ? `<p class="small muted">On the track: ${U.esc(takes.join(' · '))}</p>` : ''}
          <div class="form"><label>What the match showed<select data-mj="${pid}"><option value="">Not judged</option>${M.JUDGE.map(t => `<option ${c.judge[pid] === t ? 'selected' : ''}>${t}</option>`).join('')}</select></label><label>Next week<select data-md="${pid}">${DECIDE.map(([k, l]) => `<option value="${k}" ${(c.decided[pid] || 'Keep') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label><label class="full">What you saw<input data-mn="${pid}" value="${U.esc(c.notes[pid] || '')}" placeholder="e.g. Front spot filled more often in Q1 and Q2; dropped off late"></label></div></div>`; }).join('')}</div>` : '<p class="sub">No open priorities to check.</p>'}
        <div class="form" style="margin-top:12px"><label class="full">Overall<textarea id="mcO" placeholder="Anything else the match told you about the week's training.">${U.esc(c.overall || '')}</textarea></label></div>
        <div class="ctl sec"><button class="btn g" data-a="saveCheck">Save match check</button>${w.next ? `<span class="sub" style="margin:0">Priorities you keep or progress carry into ${M.weekLabel(w.next)}.</span>` : ''}</div>
        <div class="warnline">A number that moved after a week of training is an association, not proof. One match, one opponent and different conditions all play a part.</div></section>`;
  }

  TL.V.review = function () {
    const w = M.week(), L = M.sessions(w.id).filter(x => x.run.started);
    let cur = TL.ui.rsid; if (cur !== 'check') { const x = cur && M.session(cur); cur = x && x.week === w.id && x.run.started ? x.id : (L.find(y => y.run.finished && !y.review.length) || L[0] || {}).id || (w.match ? 'check' : null); }
    TL.ui.rsid = cur;
    const body = cur === 'check' ? matchCheck(w) : cur ? sessionReview(M.session(cur)) : `<div class="empty sec"><h3>Nothing delivered in ${U.esc(w.label)} yet</h3><p>Run a session to record what actually happened, then review it here.</p><div class="ctl"><button class="btn g" data-a="nextRun">Run the next session</button></div></div>`;
    return TL.nextBar() + head(w, cur) + body;
  };

  Object.assign(TL.A, {
    saveRev(id) {
      const x = M.session(id), l = U.val('rvL'); if (!l) return U.toast('Write what you learned first');
      const judge = {}; U.$$('[data-j]').forEach(sl => { judge[sl.dataset.j] = { v: sl.value, note: (U.$(`[data-jn="${sl.dataset.j}"]`) || {}).value || '' }; });
      const fu = U.val('rvF'), n = { learned: l, judge, by: U.$('#rvB').value, fu, owner: U.$('#rvO').value, week: U.$('#rvW').value, at: new Date().toISOString() };
      x.review.push(n); if (fu) M.addAction({ text: fu, owner: n.owner, week: n.week, src: 'Review: ' + M.sessionLabel(x) });
      M.save(); TL.render(); U.toast(fu ? 'Review saved. Follow-up added' : 'Review saved');
    },
    saveCheck() {
      const w = M.week(), judge = {}, notes = {}, decided = {};
      U.$$('[data-mj]').forEach(sl => { if (sl.value) judge[sl.dataset.mj] = sl.value; });
      U.$$('[data-mn]').forEach(i => { if (i.value.trim()) notes[i.dataset.mn] = i.value.trim(); });
      U.$$('[data-md]').forEach(sl => { decided[sl.dataset.md] = sl.value; });
      M.saveCheck(w.id, { judge, notes, decided, overall: U.val('mcO'), at: new Date().toISOString() });
      Object.entries(decided).forEach(([pid, v]) => { const p = M.prio(pid); if (!p || !judge[pid]) return; if (v === 'Close') M.updatePrio(pid, { status: 'Closed' }); else if (v === 'Progress') M.updatePrio(pid, { status: 'Progressing' }); });
      TL.render(); U.toast('Match check saved', w.next ? 'Next week' : '', () => TL.A.weekStep(null, '1'));
    }
  });
})(window.TL = window.TL || {});
