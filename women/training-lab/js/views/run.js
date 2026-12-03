/* Training Lab: Run session. Built for a phone on the track: one thumb, big targets, the screen stays awake.
   Check-in -> pre-session -> on field (block by block, for the group you're coaching) -> post-session -> wrap-up.
   The plan locks when the session starts, so the review can compare planned with delivered. */
(function (TL) {
  'use strict';
  const U = TL.U, M = TL.M;
  const STEPS = [['check', 'Check-in'], ['pre', 'Pre'], ['main', 'On field'], ['post', 'Post'], ['wrap', 'Wrap-up']];
  const ATT = { p: 'Present', l: 'Late', m: 'Modified', a: 'Absent' };
  const x0 = () => { const id = TL.ui.runS; let x = id && M.session(id); if (!x || x.seasonId !== M.season().id) x = null; return x; };
  let wake = null;
  async function keepAwake() { try { if ('wakeLock' in navigator && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch (e) { wake = null; } }
  function letSleep() { try { if (wake) wake.release(); } catch (e) {} wake = null; }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && TL.route() === 'run' && x0() && x0().run.started && !x0().run.finished) keepAwake(); });
  const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
  const tSec = () => TL.ui.tm.acc + (TL.ui.tm.on ? (Date.now() - TL.ui.tm.t0) / 1000 : 0);

  function picker() {
    const w = M.week(), L = M.sessions(w.id);
    return `<div class="tx-runbar"><a class="tx-back" href="#week">‹ Week</a><b>Run a session</b><span></span></div>
      <div class="tx-runbody"><h2 class="tx-rh">${U.esc(w.label)}</h2>${L.length ? L.map(x => `<button class="tx-pickses" data-a="pickRun" data-id="${x.id}"><span class="tm">${U.DN[x.day]} ${U.dateNum(w.days[x.day])} · ${x.slot} · ${U.clock(x.start, 0)}</span><b>${U.esc(x.title)}</b><span>${U.esc(x.type)} · ${M.mainMin(x)} min on field · ${(x.plan || x.blocks).length} blocks</span>${TL.stChip(x)}</button>`).join('') : '<div class="empty"><h3>No sessions this week</h3><p>Plan one on the Week or Program tab first.</p></div>'}</div>`;
  }
  const lanesFor = (b, lens) => lens === 'A' ? b.lanes : b.lanes.filter(l => l.g === lens || l.g === 'A' || l.g === 'O');

  function checkIn(x) {
    const sq = M.squad(), c = M.attCount(x), lf = TL.ui.attf || 'all';
    const L = sq.filter(p => lf === 'all' || p.lineNow === lf);
    return `<div class="tx-runbody"><div class="tx-attsum"><span><b>${c.p}</b> present</span><span><b>${c.l}</b> late</span><span><b>${c.m}</b> modified</span><span><b>${c.a}</b> absent</span><span class="muted">${c.u} to mark</span></div>
      <div class="seg tx-seg-wide">${[['all', 'All'], ['F', 'F'], ['M', 'M'], ['B', 'B'], ['R', 'R']].map(([k, l]) => `<button class="${lf === k ? 'on' : ''}" data-a="attf" data-v="${k}">${l}</button>`).join('')}</div>
      <p class="sub">Tap to cycle: present, late, modified, absent.</p>
      <div class="tx-attg">${L.map(p => { const st = M.status(p.key, x.week), v = x.run.att[p.key] || ''; return st === 'With AFLW club' ? `<div class="tx-ap afl"><span>${U.esc(p.n)}</span><em>With AFLW club</em></div>` : `<button class="tx-ap ${v}" data-a="att" data-id="${U.esc(p.key)}"><span><b>${U.esc(p.no)}</b> ${U.esc(p.n)}${st !== 'Full' ? ` <small>${U.esc(st)}</small>` : ''}</span><em>${ATT[v] || 'Tap'}</em></button>`; }).join('')}</div></div>
      <div class="tx-dock"><button class="btn" data-a="attAll">All present</button><button class="btn g" data-a="rstep" data-v="${x.pre.length ? 'pre' : 'main'}">${x.run.started ? 'Continue' : 'Start session'} ›</button></div>`;
  }
  function prep(x, k) {
    const L = x[k], R = x.run[k] = x.run[k] || {}, asg = k === 'post' ? M.forSession(x.id).filter(a => a.when === 'Post-session extras') : M.forSession(x.id).filter(a => a.when === 'Pre-session');
    return `<div class="tx-runbody"><h2 class="tx-rh">${k === 'pre' ? 'Pre-session' : 'Post-session'}</h2>
      ${L.map(p => `<button class="tx-chk ${R[p.id] ? 'on' : ''}" data-a="tick" data-id="${p.id}" data-v="${k}"><i>${R[p.id] ? '✓' : ''}</i><span><b>${U.esc(p.kind)}</b><small>${U.esc(M.laneName(p.who))} · ${p.min} min${p.note ? ' · ' + U.esc(p.note) : ''}</small></span></button>`).join('') || '<p class="sub">Nothing planned here.</p>'}
      ${asg.length ? `<h3 class="tx-h">Assigned work</h3>${asg.map(a => `<button class="tx-chk ${a.status === 'Done' ? 'on' : ''}" data-a="asgDone" data-id="${a.id}"><i>${a.status === 'Done' ? '✓' : ''}</i><span><b>${U.esc(a.title)}</b><small>${M.assignees(a).map(p => U.esc(p.n)).slice(0, 4).join(', ')}${M.assignees(a).length > 4 ? '…' : ''}</small></span></button>`).join('')}` : ''}</div>
      <div class="tx-dock"><button class="btn" data-a="rstep" data-v="${k === 'pre' ? 'check' : 'main'}">‹ Back</button><button class="btn g" data-a="rstep" data-v="${k === 'pre' ? 'main' : 'wrap'}">${k === 'pre' ? 'On field' : 'Wrap-up'} ›</button></div>`;
  }
  function onField(x) {
    const P = x.plan || x.blocks, R = x.run; if (!P.length) return `<div class="tx-runbody"><div class="empty"><h3>No on-field blocks</h3><p>This session has no on-field work planned.</p></div></div><div class="tx-dock"><button class="btn g" data-a="rstep" data-v="post">Post-session ›</button></div>`;
    const i = Math.min(R.idx, P.length - 1), b = P[i], lens = TL.ui.lens || 'A', all = P.every(y => R.done[y.id]);
    if (TL.ui.tm.key !== b.id) TL.ui.tm = { key: b.id, on: false, acc: 0, t0: 0, buzzed: false };
    const lanes = lanesFor(b, lens), main = lanes[0] || b.lanes[0], d = M.drill(main.d), done = R.done[b.id], lensOpts = [...new Set(P.flatMap(y => y.lanes.map(l => l.g)).filter(g => !['A', 'O'].includes(g)))];
    const off = M.preMin(x) + U.sum(P.slice(0, i).map(M.blockMin)), ind = M.forSession(x.id).filter(a => a.when === 'On-field block' && (!lanes.length || a.d === main.d || M.assignees(a).some(p => M.inLane(p, main.g))));
    const tk = R.take[b.id];
    return `<div class="tx-runbody" id="swipe">
      <div class="tx-segs">${P.map((y, j) => `<button class="tx-seg ${R.done[y.id] || ''} ${j === i ? 'cur' : ''}" style="flex:${M.blockMin(y) || 1}" data-a="goB" data-v="${j}" aria-label="Block ${j + 1}">${j + 1}</button>`).join('')}</div>
      ${lensOpts.length ? `<div class="seg tx-seg-wide" style="margin-top:8px"><button class="${lens === 'A' ? 'on' : ''}" data-a="lens" data-v="A">All groups</button>${lensOpts.map(g => `<button class="${lens === g ? 'on' : ''}" data-a="lens" data-v="${g}">${U.esc(M.laneName(g))}</button>`).join('')}</div>` : ''}
      <div class="tx-blockhead"><span class="k">Block ${i + 1} of ${P.length} · ${U.esc(b.name)} · from ${U.clock(x.start, off)}</span>${M.lanePr(main) ? `<span class="badge2 new">${U.esc(M.prio(M.lanePr(main)).title)}</span>` : ''}</div>
      <h2 class="tx-bigname">${U.esc(d.name)}</h2>
      ${b.lanes.length > 1 ? `<div class="tx-lanelist">${(lens === 'A' ? b.lanes : lanes).map(l => `<span class="${l === main ? 'on' : ''}"><b>${U.esc(M.laneName(l.g))}</b> ${U.esc(M.drill(l.d).name)} · ${l.min}m${l.coach ? ' · ' + U.esc(l.coach) : ''}</span>`).join('')}</div>` : ''}
      ${done ? `<div class="note-box">Marked <b>${done === 'done' ? 'done' : done === 'changed' ? 'changed from plan' : 'skipped'}</b>${R.changes[b.id] ? `: ${U.esc(R.changes[b.id].type)}, ${R.changes[b.id].min} min. ${U.esc(R.changes[b.id].why)}` : ''}. <button class="link" data-a="undo">Undo</button></div>` : ''}
      <div class="tx-clockbox ${TL.ui.tm.on ? 'run' : ''}"><div><span id="tmv" class="tx-timer">${U.mmss(M.blockMin(b) * 60 - tSec())}</span><small>${M.blockMin(b)} min planned</small></div><div class="tx-clockbtns"><button class="btn ${TL.ui.tm.on ? '' : 'g'}" data-a="tm">${TL.ui.tm.on ? 'Pause' : 'Start'}</button><button class="btn ghost" data-a="tmR">Reset</button></div></div>
      <label class="cb tx-auto"><input type="checkbox" data-a="auto" ${TL.ui.auto ? 'checked' : ''}> When time's up, mark done and move on</label>
      <h4>Coaching cues</h4><ul class="tx-bigcues">${d.cues.map(c => `<li>${U.esc(c)}</li>`).join('')}</ul>
      <details class="tx-det"><summary>Setup, equipment and what good looks like</summary><p><b>Setup.</b> ${U.esc(d.setup)}</p><p><b>Equipment.</b> ${U.esc(d.equip.join(', ') || 'None')}</p><p><b>What good looks like.</b> ${U.esc(d.good)}</p></details>
      ${ind.length ? `<h4>Also in this block</h4>${ind.map(a => `<p class="small">${U.esc(a.title)}: ${M.assignees(a).map(p => U.esc(p.n)).slice(0, 4).join(', ')}</p>`).join('')}` : ''}
      ${done && done !== 'skipped' ? `<h4>How did it go? (your call)</h4><div class="tx-feel">${M.FEEL.map(f => `<button class="${tk && tk.feel === f ? 'on' : ''}" data-a="feel" data-v="${f}">${f}</button>`).join('')}</div>` : ''}
      ${all ? `<div class="note-box" style="margin-top:12px"><b>All blocks handled.</b> ${x.post.length ? 'On to post-session.' : 'On to the wrap-up.'}</div>` : ''}</div>
      <div class="tx-dock tx-dock3"><button class="btn" data-a="goB" data-v="${i - 1}" ${i ? '' : 'disabled'} aria-label="Previous block">‹</button>${all ? `<button class="btn g" data-a="rstep" data-v="${x.post.length ? 'post' : 'wrap'}">${x.post.length ? 'Post-session' : 'Wrap-up'} ›</button>` : done ? `<button class="btn g" data-a="goB" data-v="${i + 1}">Next block ›</button>` : `<button class="btn g tx-big" data-a="done">✓ Done</button>`}<button class="btn" data-a="goB" data-v="${i + 1}" ${i < P.length - 1 ? '' : 'disabled'} aria-label="Next block">›</button>
        <div class="tx-dock-sub"><button data-a="chg">Changed</button><button data-a="skip">Skip</button><button data-a="note">+ Note</button></div></div>`;
  }
  function wrap(x) {
    const dv = M.deliv(x), c = M.attCount(x), R = x.run, prs = M.sessionPrios(x);
    return `<div class="tx-runbody"><h2 class="tx-rh">Wrap-up</h2>
      <div class="kpis" style="grid-template-columns:repeat(2,minmax(0,1fr))"><div class="kpi"><span class="k">On field</span><div class="v">${dv.dT}<small class="of">/ ${dv.pT} min</small></div></div><div class="kpi"><span class="k">At training</span><div class="v">${c.p + c.l + c.m}</div><div class="d">${c.a} absent${c.u ? `, ${c.u} not marked` : ''}</div></div></div>
      <p class="sub">${dv.n.done} as planned · ${dv.n.changed} changed · ${dv.n.skipped} skipped${dv.n.open ? ` · <b>${dv.n.open} not marked</b>` : ''}</p>
      <h4>Overall, how did the session go?</h4><div class="tx-feel">${M.FEEL.map(f => `<button class="${R.overall.feel === f ? 'on' : ''}" data-a="ofeel" data-v="${f}">${f}</button>`).join('')}</div>
      ${prs.map(pid => `<h4>${U.esc(M.prio(pid).title)}: what did you see?</h4><div class="tx-feel tx-feel5">${M.TAKE.map(t => `<button class="${(R.judge[pid] || {}).v === t ? 'on' : ''}" data-a="judge" data-id="${pid}" data-v="${t}">${t}</button>`).join('')}</div>`).join('')}
      <div class="form" style="margin-top:12px"><label class="full">Delivery note<textarea id="rnote" placeholder="What happened, what you'd change, anything for the review.">${U.esc(R.overall.note || '')}</textarea></label></div>
      ${R.notes.length ? `<h4>Notes during the session</h4><ul class="notes-list">${R.notes.map(n => `<li><b>${U.esc(n.at)}</b>${U.esc(n.text)}</li>`).join('')}</ul>` : ''}
      <p class="sub">This is your judgement of the session. The review and the next match check sit beside it; nothing here is scored.</p></div>
      <div class="tx-dock"><button class="btn" data-a="rstep" data-v="${x.post.length ? 'post' : 'main'}">‹ Back</button><button class="btn g" data-a="finishRun">${R.finished ? 'Save and open review' : 'Finish session'} ›</button></div>`;
  }

  TL.V.run = function () {
    const x = x0(); if (!x) return picker();
    const st = TL.ui.rt || 'check', s = M.season();
    const el = x.run.startedAt ? Math.max(0, Math.round((Date.now() - Date.parse(x.run.startedAt)) / 60000)) : 0;
    const body = st === 'pre' ? prep(x, 'pre') : st === 'post' ? prep(x, 'post') : st === 'main' ? onField(x) : st === 'wrap' ? wrap(x) : checkIn(x);
    return `<div class="tx-runbar"><button class="tx-back" data-a="exitRun">‹ Exit</button><span><b>${U.esc(x.title)}</b><small>${U.DN[x.day]} ${x.slot} · ${U.esc(s.club)}${x.run.started && !x.run.finished ? ` · ${el} min in` : x.run.finished ? ' · delivered' : ''}</small></span><button class="tx-back" data-a="note" aria-label="Add a note">+ Note</button></div>
      <nav class="tx-runsteps">${STEPS.map(([k, l]) => `<button class="${st === k ? 'on' : ''}" data-a="rstep" data-v="${k}">${l}</button>`).join('')}</nav>${body}`;
  };
  TL.after.run = function () {
    const x = x0(); if (x && x.run.started && !x.run.finished) keepAwake();
    const el = U.$('#swipe'); if (!el) return; let sx = null, sy = null;
    el.addEventListener('touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    el.addEventListener('touchend', e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null; if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) { const y = x0(); TL.A.goB(null, String(y.run.idx + (dx < 0 ? 1 : -1))); } }, { passive: true });
  };

  function mark(st) {
    const x = x0(), P = x.plan || x.blocks; M.startRun(x); const b = P[x.run.idx]; x.run.done[b.id] = st;
    TL.ui.tm = { key: '', on: false, acc: 0, t0: 0 }; M.save(); TL.render(); buzz(40);
    U.toast(st === 'done' ? 'Block done. Tap how it went, or move on' : st === 'skipped' ? 'Block skipped' : 'Change logged');
  }
  Object.assign(TL.A, {
    pickRun(id) { TL.ui.runS = id; TL.ui.rt = M.session(id).run.started ? 'main' : 'check'; TL.render(); },
    exitRun() { letSleep(); TL.go('week'); },
    rstep(id, v) { const x = x0(); if (v !== 'check' && !x.run.started) M.startRun(x); if (v === 'main' || v === 'pre') keepAwake(); TL.ui.rt = v; TL.render(); try { window.scrollTo(0, 0); } catch (e) {} },
    attf(id, v) { TL.ui.attf = v; TL.render(); },
    att(key) { const x = x0(), o = ['p', 'l', 'm', 'a', '']; const v = x.run.att[key] || ''; x.run.att[key] = o[(o.indexOf(v) + 1) % o.length]; M.save(); TL.render(); },
    attAll() { const x = x0(); M.squad().forEach(p => { if (!x.run.att[p.key] && M.status(p.key, x.week) !== 'With AFLW club') x.run.att[p.key] = M.status(p.key, x.week) === 'Not training' ? 'a' : M.status(p.key, x.week) === 'Modified' ? 'm' : 'p'; }); M.save(); TL.render(); U.toast('Unmarked players set from this week’s status'); },
    tick(id, k) { const x = x0(); M.startRun(x); x.run[k] = x.run[k] || {}; x.run[k][id] = !x.run[k][id]; M.save(); TL.render(); },
    asgDone(id) { const a = M.assignments().find(y => y.id === id); M.updateAssignment(id, { status: a.status === 'Done' ? 'In progress' : 'Done' }); TL.render(); },
    lens(id, v) { TL.ui.lens = v; TL.render(); },
    goB(id, v) { const x = x0(), P = x.plan || x.blocks, j = +v; if (j < 0 || j >= P.length) return; M.startRun(x); x.run.idx = j; M.save(); TL.render(); },
    tm() { const t = TL.ui.tm; if (t.on) { t.acc = tSec(); t.on = false; } else { t.t0 = Date.now(); t.on = true; M.startRun(x0()); keepAwake(); } TL.render(); },
    tmR() { Object.assign(TL.ui.tm, { on: false, acc: 0, t0: 0, buzzed: false }); TL.render(); },
    auto() { TL.ui.auto = !TL.ui.auto; },
    done() { mark('done'); },
    skip() { mark('skipped'); },
    undo() { const x = x0(), b = (x.plan || x.blocks)[x.run.idx]; delete x.run.done[b.id]; delete x.run.changes[b.id]; delete x.run.take[b.id]; M.save(); TL.render(); },
    feel(id, v) { const x = x0(), b = (x.plan || x.blocks)[x.run.idx]; x.run.take[b.id] = Object.assign(x.run.take[b.id] || {}, { feel: v }); M.save(); TL.render(); },
    ofeel(id, v) { const x = x0(); x.run.overall.note = U.val('rnote') || x.run.overall.note; x.run.overall.feel = v; M.save(); TL.render(); },
    judge(pid, v) { const x = x0(); x.run.overall.note = U.val('rnote') || x.run.overall.note; x.run.judge[pid] = { v }; M.save(); TL.render(); },
    chg() {
      const x = x0(), b = (x.plan || x.blocks)[x.run.idx];
      U.openDrawer(`<div class="drawer-h"><div><span class="k">Changed from plan</span><h2 id="drawerTitle">${U.esc(b.name)}</h2></div><button class="btn sm" data-a="closeD">Cancel</button></div>
        <div class="drawer-b"><p class="sub" style="margin:0 0 12px">Planned ${M.blockMin(b)} min. Logging it keeps the review honest about what players actually did.</p><div class="opts" style="margin-bottom:12px">${['Shortened', 'Extended', 'Changed setup', 'Swapped drill', 'Fewer players'].map((t, j) => `<button class="opt ${j ? '' : 'on'}" data-v="${t}">${t}</button>`).join('')}</div>
        <div class="form"><label>Minutes delivered<input id="cMin" type="number" inputmode="numeric" min="0" max="90" value="${M.blockMin(b)}"></label><label class="full">Why<input id="cWhy" placeholder="e.g. Rain, numbers short, ran 3v2 as 2v2"></label></div>
        <div class="ctl" style="margin-top:12px"><button class="btn g" id="cGo">Log change and complete</button></div></div>`, d => {
        U.$$('.opt', d).forEach(o => o.onclick = () => U.$$('.opt', d).forEach(y => y.classList.toggle('on', y === o)));
        U.$('#cGo', d).onclick = () => { M.startRun(x); x.run.changes[b.id] = { type: (U.$('.opt.on', d) || {}).dataset.v || 'Changed setup', min: Math.max(0, parseInt(U.$('#cMin', d).value, 10) || 0), why: U.val('cWhy') || 'No reason given' }; U.closeDrawer(); mark('changed'); };
      });
    },
    note() {
      const x = x0(); if (!x) return;
      U.openDrawer(`<div class="drawer-h"><div><span class="k">Quick note</span><h2 id="drawerTitle">${U.esc(x.title)}</h2></div><button class="btn sm" data-a="closeD">Cancel</button></div><div class="drawer-b"><div class="form"><label class="full">Note<textarea id="qn" placeholder="e.g. Jordan Lee setting front well; talls not calling early"></textarea></label></div><div class="ctl" style="margin-top:12px"><button class="btn g" id="qnGo">Save note</button></div></div>`, d => {
        U.$('#qnGo', d).onclick = () => { const t = U.val('qn'); if (!t) return U.closeDrawer(); M.startRun(x); const b = (x.plan || x.blocks)[x.run.idx], el = Math.round((Date.now() - Date.parse(x.run.startedAt)) / 60000); x.run.notes.push({ at: `${el} min${b && TL.ui.rt === 'main' ? ', ' + b.name : ''}`, text: t, blockId: b ? b.id : '' }); M.save(); U.closeDrawer(); U.toast('Note saved'); };
      });
    },
    finishRun() {
      const x = x0(); x.run.overall.note = U.val('rnote'); M.startRun(x); x.run.finished = true;
      M.forSession(x.id).filter(a => a.status === 'Not started').forEach(a => { a.status = 'In progress'; });
      M.save(); letSleep(); TL.ui.rsid = x.id; TL.go('review'); U.toast('Session delivered. Review it while it’s fresh');
    }
  });

  /* timer tick */
  setInterval(() => {
    if (TL.route() !== 'run' || !TL.ui.tm.on) return; const el = document.getElementById('tmv'); if (!el) return;
    const x = x0(); if (!x) return; const b = (x.plan || x.blocks)[x.run.idx]; if (!b) return;
    const rem = M.blockMin(b) * 60 - tSec(); el.textContent = U.mmss(rem); el.classList.toggle('over', rem < 0);
    if (rem <= 0 && !TL.ui.tm.buzzed) { TL.ui.tm.buzzed = true; buzz([300, 120, 300]); if (TL.ui.auto) { mark('done'); const P = x.plan || x.blocks, nx = P.findIndex((y, j) => j > x.run.idx && !x.run.done[y.id]); if (nx >= 0) { x.run.idx = nx; M.save(); TL.render(); setTimeout(() => TL.A.tm(), 50); } } else U.toast('Time. Mark it done or keep going'); }
  }, 500);
})(window.TL = window.TL || {});
