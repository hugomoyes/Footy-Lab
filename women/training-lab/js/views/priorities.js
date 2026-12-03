/* Training Lab: Priorities. What the coaches are working on, each traced from evidence to the match check. */
(function (TL) {
  'use strict';
  const U = TL.U, M = TL.M;

  function srcLine(p) {
    if (!p.src) return 'Set by the coach (no linked evidence)';
    if (p.src.kind === 'club') return `Club Lab: ${p.src.title}${p.src.ws ? ' (' + p.src.ws + ')' : ''}`;
    return `Training Lab evidence: ${p.src.title}`;
  }
  /* Everything that happened for a priority, in order. */
  function history(pid) {
    const out = [];
    M.mine('sessions').forEach(x => {
      const lanes = (x.plan || x.blocks).flatMap(b => b.lanes.filter(l => M.lanePr(l) === pid).map(l => ({ b, l })));
      if (!lanes.length && x.focus !== pid) return;
      const w = M.week(x.week), st = M.sessionState(x);
      const del = lanes.filter(({ b }) => ['done', 'changed'].includes(x.run.done[b.id]));
      const j = (x.run.judge || {})[pid], rj = x.review.map(r => (r.judge || {})[pid]).filter(Boolean).pop();
      out.push({ w, x, kind: 'session', text: `${M.sessionLabel(x)}: ${lanes.map(({ b, l }) => `${M.drill(l.d).name} (${M.laneName(l.g)}, ${l.min} min)`).join(', ') || 'session focus'}`, state: st, del: del.length, j: rj || j });
    });
    M.mine('checks').forEach(c => { if ((c.judge || {})[pid]) out.push({ w: M.week(c.week), kind: 'check', text: `Match check: ${M.rdLabel(M.week(c.week).match)} v ${M.week(c.week).match.opp}`, j: { v: c.judge[pid], note: (c.notes || {})[pid] } }); });
    return out.sort((a, b) => M.weekIndex(a.w.id) - M.weekIndex(b.w.id));
  }

  TL.V.priorities = function () {
    const ps = M.prios(), sf = TL.ui.pst || 'open';
    const list = ps.filter(p => sf === 'all' || (sf === 'open' ? p.status !== 'Closed' : p.status === 'Closed'));
    return `${TL.nextBar()}<section class="card"><div class="card-h"><div><h2>Coaching priorities</h2><p>Each priority keeps its evidence, the session work, who it's assigned to, what was delivered, the coach's takeaway and what the next match showed.</p></div>
      <div class="ctl"><div class="seg">${[['open', 'Open'], ['closed', 'Closed'], ['all', 'All']].map(([k, l]) => `<button class="${sf === k ? 'on' : ''}" data-a="pst" data-v="${k}">${l} <i>${k === 'open' ? ps.filter(p => p.status !== 'Closed').length : k === 'closed' ? ps.filter(p => p.status === 'Closed').length : ps.length}</i></button>`).join('')}</div><button class="btn sm g" data-a="newPrio">+ Priority</button></div></div>
      ${list.length ? `<div class="tw"><table><thead><tr><th class="l">Priority</th><th class="l">For</th><th class="l">Source</th>${M.STEPS.map(s => `<th data-tip="${U.esc(s)}">${U.esc(s.split(' ')[0])}</th>`).join('')}<th class="l">Status</th></tr></thead><tbody>
        ${list.map(p => { const t = M.trace(p.id); return `<tr class="click" data-a="openPrio" data-id="${p.id}"><td class="l wrap"><b>${U.esc(p.title)}</b><div class="sub" style="margin:0">Since ${U.esc(M.wkLabel(p.week))}</div></td><td class="l">${U.esc(M.laneName(p.group))}${p.players.length ? ` +${p.players.length}` : ''}</td><td class="l wrap muted" style="max-width:240px">${U.esc(srcLine(p))}</td>${t.map(x => `<td>${x ? '<span class="dot dot-complete" style="margin:0"></span>' : '<span class="dot" style="margin:0"></span>'}</td>`).join('')}<td class="l">${U.st(p.status === 'Closed' ? 'st-empty' : p.status === 'Progressing' ? 'st-complete' : 'st-progress', p.status)}</td></tr>`; }).join('')}</tbody></table></div>`
        : `<div class="empty"><h3>No ${sf === 'closed' ? 'closed ' : ''}priorities</h3><p>Priorities usually start from evidence: a Club Lab finding sent to training, or evidence written here. You can also set one directly.</p><div class="ctl"><button class="btn" data-a="nav" data-id="evidence">Evidence</button><button class="btn g" data-a="newPrio">+ Priority</button></div></div>`}</section>
      <div class="warnline sec">A priority being worked on at training and a better match number can happen together without one causing the other. The coach's judgement and the vision decide; the numbers are context.</div>`;
  };

  TL.prioForm = function (pre, id) {
    const p = id ? M.prio(id) : Object.assign({ title: '', group: 'A', players: [], why: '', status: 'Active', src: null }, pre);
    const sq = M.squad();
    U.openDrawer(`<div class="drawer-h"><div><span class="k">${id ? 'Edit priority' : 'New coaching priority'}</span><h2 id="drawerTitle">${U.esc(p.title || 'Priority')}</h2></div><button class="btn sm" data-a="closeD">Cancel</button></div>
      <div class="drawer-b">${p.src ? `<div class="note-box"><span class="lbl-obs" style="margin:0 6px 0 0">Evidence</span>${U.esc(srcLine(p))}</div>` : ''}
      <div class="form"><label class="full">Priority<input id="pT" value="${U.esc(p.title)}" placeholder="e.g. Improve front-and-square support at forward contests"></label>
        <label>Main group<select id="pG">${M.laneOptions().map(([k, v]) => `<option value="${k}" ${k === p.group ? 'selected' : ''}>${U.esc(v)}</option>`).join('')}</select></label>
        <label>Status<select id="pS">${M.PSTATUS.map(x => `<option ${x === p.status ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
        <label class="full">Why (what the evidence shows)<textarea id="pW">${U.esc(p.why)}</textarea></label>
        <div class="full"><span class="k">Players with a specific role in it (optional)</span><div class="tx-ck" style="margin-top:6px">${sq.map(x => `<label><input type="checkbox" value="${U.esc(x.key)}" ${p.players.includes(x.key) ? 'checked' : ''}>${U.esc(x.n)} <span class="muted">${U.esc(x.lineNow || '')}</span></label>`).join('')}</div></div></div>
      <div class="ctl" style="margin-top:12px"><button class="btn g" id="pGo">${id ? 'Save' : 'Set priority'}</button>${id ? '<button class="btn danger sm" id="pDel">Delete priority</button>' : ''}</div></div>`, d => {
      U.$('#pGo', d).onclick = () => {
        const v = { title: U.val('pT'), group: U.$('#pG', d).value, status: U.$('#pS', d).value, why: U.val('pW'), players: U.$$('.tx-ck input', d).filter(c => c.checked).map(c => c.value) };
        if (!v.title) return U.toast('Name the priority');
        if (id) M.updatePrio(id, v); else M.addPrio(Object.assign({ src: p.src }, v));
        U.closeDrawer(); TL.render(); U.toast(id ? 'Priority saved' : 'Priority set. Next: give it session work', id ? '' : 'Plan it', () => { TL.ui.fit = true; TL.go('program'); });
      };
      const del = U.$('#pDel', d); if (del) del.onclick = () => { if (!U.confirm2('p' + id, 'Click delete again. Session blocks keep their drills; the priority tag is removed')) return; M.removePrio(id); U.closeDrawer(); TL.render(); };
    });
  };

  Object.assign(TL.A, {
    pst(id, v) { TL.ui.pst = v; TL.render(); },
    newPrio() { TL.prioForm({}); },
    editPrio(id) { TL.prioForm(null, id); },
    openPrio(id) {
      const p = M.prio(id); if (!p) return; const t = M.trace(id), h = history(id), asg = M.assignments().filter(a => a.pr === id);
      let srcHtml = '';
      if (p.src && p.src.kind === 'club') { const f = M.clubLab().findings.find(x => x.id === p.src.findingId); srcHtml = f ? `${f.observation ? `<p><span class="lbl-obs">Observation</span> ${U.esc(f.observation)}</p>` : ''}${f.stat ? `<p class="small">${U.esc(f.stat)}</p>` : ''}${f.interpretation ? `<p class="small"><span class="lbl-int">Analyst view</span> ${U.esc(f.interpretation)}</p>` : ''}<p class="small"><button class="link" data-a="clFinding" data-id="${f.id}">Open the Club Lab finding</button></p>` : '<p class="muted">The Club Lab finding is no longer there (deleted or another browser).</p>'; }
      else if (p.src && p.src.kind === 'tl') { const e = M.ev(p.src.evidenceId); srcHtml = e ? `${e.observed ? `<p><span class="lbl-obs">Observed</span> ${U.esc(e.observed)}</p>` : ''}${e.interpretation ? `<p class="small"><span class="lbl-int">Interpretation</span> ${U.esc(e.interpretation)}</p>` : ''}<p class="small"><button class="link" data-a="editEv" data-id="${e.id}">Open the evidence</button></p>` : '<p class="muted">The evidence was deleted.</p>'; }
      U.openDrawer(`<div class="drawer-h"><div><span class="k">Priority · ${U.esc(M.laneName(p.group))} · ${U.esc(p.status)}</span><h2 id="drawerTitle">${U.esc(p.title)}</h2></div><button class="btn sm" data-a="closeD">Close</button></div>
        <div class="drawer-b"><div class="mini-status" style="margin-bottom:6px">${t.map((x, i) => `<span class="ms ${x ? 'ms-complete' : ''}" style="flex:1;width:auto" data-tip="${M.STEPS[i]}"></span>`).join('')}</div>
        <p class="sub" style="margin:0 0 12px">${M.STEPS.map((s, i) => `${t[i] ? '✓' : '○'} ${s}`).join(' · ')}</p>
        <fieldset class="fband fb-obs"><legend><span class="lbl-obs">Evidence</span></legend><p class="small muted">${U.esc(srcLine(p))}</p>${srcHtml}${p.why ? `<p class="small"><b>Why:</b> ${U.esc(p.why)}</p>` : ''}</fieldset>
        ${p.players.length ? `<p class="small" style="margin-top:10px"><b>Players:</b> ${p.players.map(k => U.esc(M.pname(k))).join(', ')}</p>` : ''}
        <h3 style="margin-top:12px">Training and match history</h3>${h.length ? `<ul class="notes-list">${h.map(e => `<li class="${e.kind === 'check' ? 'fix' : ''}"><b>${U.esc(e.w.label)}</b>${U.esc(e.text)}${e.kind === 'session' ? ` · ${U.esc(e.state)}${e.del ? `, ${e.del} block${e.del > 1 ? 's' : ''} delivered` : ''}` : ''}${e.j ? `<br><span class="lbl-act" style="margin:4px 6px 0 0">${e.kind === 'check' ? 'Match showed' : 'Coach takeaway'}</span>${U.esc(e.j.v || e.j)}${e.j.note ? ': ' + U.esc(e.j.note) : ''}` : ''}</li>`).join('')}</ul>` : '<p class="muted">Not in any session yet. Add a drill for it in Program, or tag a block with this priority.</p>'}
        <h3 style="margin-top:12px">Assignments (${asg.length})</h3>${asg.length ? `<ul class="notes-list">${asg.map(a => `<li><b>${U.esc(a.status)}</b>${U.esc(a.title)} · ${M.assignees(a).length === 1 ? U.esc(M.assignees(a)[0].n) : U.esc(a.group ? M.laneName(a.group) : U.plural(a.players.length, 'player'))}</li>`).join('')}</ul>` : '<p class="muted">None yet.</p>'}
        <div class="ctl" style="margin-top:14px"><button class="btn g" data-a="editPrio" data-id="${id}">Edit</button><button class="btn" data-a="planPrio" data-id="${id}">Plan session work</button><button class="btn" data-a="assignPrio" data-id="${id}">Assign</button></div></div>`);
    },
    planPrio(id) { U.closeDrawer(); TL.ui.fit = true; TL.ui.prioTag = id; TL.go('program'); },
    assignPrio(id) { const p = M.prio(id); U.closeDrawer(); TL.ui.af = { kind: 'drill', d: '', title: '', tgt: p.players.length ? 'pl' : 'group', g: p.group || 'A', pl: p.players.slice(), sid: (M.sessions(M.week().id).find(x => !x.run.started) || {}).id || '', when: 'On-field block', purpose: p.title, pr: id }; TL.go('players'); }
  });
})(window.TL = window.TL || {});
