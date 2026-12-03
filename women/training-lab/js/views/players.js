/* Training Lab: Players. The full club list (age, height, number, listed position), lines the coach can set,
   training status for the week, groups, and the work assigned to groups and individuals. */
(function (TL) {
  'use strict';
  const U = TL.U, M = TL.M;
  const SRC = { list: 'Club list', filled: 'Filled in', suggested: 'Suggested from 2026 stats', coach: 'Set by coach', none: 'Not set' };
  const scope = a => a.group ? 'group' : a.players.length > 1 ? 'sel' : 'ind';
  const sorters = { no: (a, b) => (+a.no || 999) - (+b.no || 999), name: (a, b) => a.n.localeCompare(b.n), age: (a, b) => (a.age || 0) - (b.age || 0), ht: (a, b) => (b.ht || 0) - (a.ht || 0), gp: (a, b) => (b.gp || 0) - (a.gp || 0) };

  function squadTab() {
    const s = M.season(), sq = M.squad(s), lf = TL.ui.lf || 'all', q = (TL.ui.pq || '').toLowerCase(), so = TL.ui.so || 'no';
    const L = sq.filter(p => (lf === 'all' || (lf === 'none' ? !p.lineNow : p.lineNow === lf)) && (!q || p.n.toLowerCase().includes(q))).sort(sorters[so]);
    const by = k => sq.filter(p => p.lineNow === k).length, ages = sq.map(p => p.age).filter(Boolean), hts = sq.map(p => p.ht).filter(Boolean);
    const sug = sq.filter(p => p.lineSrc === 'suggested').length, cnt = p => { const A = M.assignments().filter(a => M.assignees(a).some(x => x.key === p.key)); return [A.filter(a => scope(a) !== 'ind').length, A.filter(a => scope(a) === 'ind').length]; };
    return `<div class="kpis"><div class="kpi"><span class="k">Listed players</span><div class="v">${sq.length}</div><div class="d">${s.comp === 'VFLW' && sq.some(p => p.afl) ? `${sq.filter(p => p.afl).length} on an AFLW list` : `${s.club} ${s.season}`}</div></div>
      <div class="kpi"><span class="k">Average age</span><div class="v">${U.fmt(U.avg(ages), 1)}</div><div class="d">${Math.min(...ages)} to ${Math.max(...ages)}</div></div>
      <div class="kpi"><span class="k">Average height</span><div class="v">${U.fmt(U.avg(hts), 0)}<small class="of">cm</small></div><div class="d">${hts.filter(h => h >= 192).length} players 192 cm or taller</div></div>
      <div class="kpi"><span class="k">By line</span><div class="v" style="font-size:22px">${['F', 'M', 'B', 'R'].map(k => `${k} ${by(k)}`).join(' · ')}</div><div class="d">${sq.filter(p => !p.lineNow).length} not set</div></div></div>
      ${sug ? `<div class="warnline sec">${sug} players have no listed position, so their line is <b>suggested from their 2026 stats</b> (hit-outs, goals, clearances, rebounds, intercepts). Check them and set the right line: it decides who appears in each group.</div>` : ''}
      <section class="card sec"><div class="card-h"><div><h2>Squad</h2><p>Click a player for their profile. Set lines and this week's training status here.</p></div>
        <div class="ctl"><div class="seg">${[['all', 'All'], ['F', 'Forwards'], ['M', 'Midfield'], ['B', 'Backs'], ['R', 'Rucks'], ['none', 'Not set']].map(([k, l]) => `<button class="${lf === k ? 'on' : ''}" data-a="lf" data-v="${k}">${l}</button>`).join('')}</div><div class="f"><input type="search" data-i="pq" placeholder="Find a player" value="${U.esc(TL.ui.pq || '')}" aria-label="Find a player"></div></div></div>
        <div class="tw"><table><thead><tr>${[['no', '#'], ['name', 'Player'], ['age', 'Age'], ['ht', 'Height']].map(([k, l]) => `<th class="${k === 'name' ? 'l' : ''}"><button class="sortb ${so === k ? 'on' : ''}" data-a="so" data-v="${k}">${l}</button></th>`).join('')}<th class="l">Listed position</th><th class="l">Line</th>${s.comp === 'VFLW' ? '<th class="l">AFLW list</th>' : '<th>Career games</th>'}<th><button class="sortb ${so === 'gp' ? 'on' : ''}" data-a="so" data-v="gp">2026 games</button></th><th class="l">This week</th><th>Work</th></tr></thead><tbody>
          ${L.map(p => { const [g, i] = cnt(p), st = M.status(p.key); return `<tr class="${TL.ui.pp === p.key ? 'sel' : ''}"><td class="mono">${U.esc(p.no)}</td><td class="l"><button class="link" style="text-decoration:none;color:var(--ink)" data-a="profile" data-id="${U.esc(p.key)}"><b>${U.esc(p.n)}</b></button></td><td>${p.age ?? '–'}</td><td>${p.ht ? p.ht + ' cm' : '–'}</td><td class="l muted">${U.esc(p.pos || '–')}</td>
            <td class="l"><select class="mini" data-c="line" data-id="${U.esc(p.key)}" aria-label="Line for ${U.esc(p.n)}">${[['', 'Not set'], ['F', 'Forward'], ['M', 'Midfield'], ['B', 'Back'], ['R', 'Ruck']].map(([k, l]) => `<option value="${k}" ${p.lineNow === k ? 'selected' : ''}>${l}</option>`).join('')}</select>${p.lineSrc === 'suggested' ? ' <sup class="flag" data-tip="Suggested from 2026 stats. Set it to confirm.">sug</sup>' : ''}</td>
            ${s.comp === 'VFLW' ? `<td class="l muted">${U.esc(p.afl || '')}</td>` : `<td>${p.car ?? '–'}</td>`}<td>${p.gp || 0}</td>
            <td class="l"><select class="mini" data-c="pstat" data-id="${U.esc(p.key)}" aria-label="Training status">${M.STATUS.filter(x => x !== 'With AFLW club' || p.afl).map(x => `<option ${st === x ? 'selected' : ''}>${x}</option>`).join('')}</select></td><td>${g || i ? `${g ? `<span class="badge2 new">${g}</span>` : ''}${i ? `<span class="badge2">${i} ind</span>` : ''}` : '<span class="muted">0</span>'}</td></tr>`; }).join('')}</tbody></table></div>
        <p class="sub">From the ${s.comp} ${s.season} club list${s.comp === 'VFLW' ? ' and season averages' : ''}. No GPS, medical or wellness data.</p></section>`;
  }

  function asgCard(a) {
    const sc = scope(a), W = M.assignees(a), od = M.isOverdue(a), x = a.sessionId && M.session(a.sessionId);
    return `<div class="fcard ${sc === 'ind' ? 'ind' : ''} ${od ? 'od' : ''}"><div class="fcard-h"><span class="tx-who"><span class="tx-av ${sc === 'ind' ? 'one' : ''}">${W.slice(0, 4).map(p => `<span title="${U.esc(p.n)}">${U.initials(p.n)}</span>`).join('')}</span><span class="badge2 ${sc === 'ind' ? '' : 'new'}" style="margin:0">${sc === 'ind' ? 'Individual' : 'Shared'}</span></span>${od ? U.st('st-bad', 'Overdue') : a.status === 'Done' ? U.st('st-complete', 'Done') : a.status === 'In progress' ? U.st('st-progress', 'In progress') : U.st('st-empty', 'Not started')}</div>
      <h3>${U.esc(a.title)}</h3><p class="sub" style="margin:0"><b style="color:var(--ink)">${sc === 'ind' ? U.esc((W[0] || {}).n || '') : sc === 'group' ? U.esc(M.laneName(a.group)) + ', ' + W.length + ' players' : W.map(p => U.esc(p.n)).join(', ')}</b></p>
      ${a.purpose ? `<p style="font-size:13px">${U.esc(a.purpose)}</p>` : ''}${a.pr && M.prio(a.pr) ? `<span class="tag ptag" style="align-self:flex-start">${U.esc(M.prio(a.pr).title)}</span>` : ''}
      <div class="secbox-h" style="margin-top:auto"><span class="k">${x ? U.esc(M.sessionLabel(x)) + ' · ' + U.esc(a.when) : 'No session set'}</span><span class="ctl"><select class="mini" data-c="ast" data-id="${a.id}" aria-label="Status">${M.ASTATUS.map(v => `<option ${a.status === v ? 'selected' : ''}>${v}</option>`).join('')}</select><button class="tx-ib" data-a="delAsg" data-id="${a.id}" aria-label="Remove">✕</button></span></div></div>`;
  }
  function assignTab() {
    const f = TL.ui.af || (TL.ui.af = { kind: 'drill', d: '', title: '', tgt: 'group', g: 'F', pl: [], sid: '', when: 'Post-session extras', purpose: '', pr: '' });
    if (!f.sid) { const nx = M.sessions(M.week().id).find(x => !x.run.finished); f.sid = nx ? nx.id : ''; }
    let L = M.assignments(); const pf = TL.ui.pf;
    if (pf === 'group') L = L.filter(a => scope(a) !== 'ind'); if (pf === 'ind') L = L.filter(a => scope(a) === 'ind'); if (pf === 'od') L = L.filter(M.isOverdue); if (pf === 'week') L = L.filter(a => { const x = M.session(a.sessionId); return x && x.week === M.season().weekId; });
    if (TL.ui.pp) L = L.filter(a => M.assignees(a).some(p => p.key === TL.ui.pp));
    const sq = M.squad(), ses = M.mine('sessions').filter(x => !x.run.finished).sort((a, b) => M.weekIndex(a.week) - M.weekIndex(b.week) || a.day - b.day);
    const all = M.assignments();
    return `<div class="grid g-side"><section class="card"><div class="card-h"><div><h2>Assignments</h2><p>Shared work goes to a group. Individual work belongs to one player and shows in his session in run mode.</p></div>
      <div class="seg">${[['all', 'All', all.length], ['week', 'This week', all.filter(a => { const x = M.session(a.sessionId); return x && x.week === M.season().weekId; }).length], ['group', 'Shared', all.filter(a => scope(a) !== 'ind').length], ['ind', 'Individual', all.filter(a => scope(a) === 'ind').length], ['od', 'Overdue', all.filter(M.isOverdue).length]].map(([k, l, n]) => `<button class="${pf === k ? 'on' : ''}" data-a="pf" data-v="${k}">${l} <i>${n}</i></button>`).join('')}</div></div>
      ${TL.ui.pp ? `<div class="chips" style="margin-bottom:10px"><span class="fchip">${U.esc(M.pname(TL.ui.pp))}<button data-a="pp" aria-label="Clear">×</button></span></div>` : ''}
      ${L.length ? `<div class="fgrid">${L.map(asgCard).join('')}</div>` : '<div class="empty"><h3>No assignments here</h3><p>Use the panel to assign a drill or an individual program.</p></div>'}</section>
      <section class="card" style="align-self:start"><div class="card-h"><div><h2>Assign work</h2><p>A drill from the library or an individual program.</p></div></div>
      <div class="seg" style="margin-bottom:12px"><button class="${f.kind === 'drill' ? 'on' : ''}" data-a="afK" data-v="drill">Drill</button><button class="${f.kind === 'ind' ? 'on' : ''}" data-a="afK" data-v="ind">Individual program</button></div>
      <div class="form">${f.kind === 'drill' ? `<label class="full">Drill<select id="afd">${TL.CATS.map(c => `<optgroup label="${c}">${M.drills().filter(d => d.cat === c).map(d => `<option value="${d.id}" ${f.d === d.id ? 'selected' : ''}>${U.esc(d.name)} (${d.min} min)</option>`).join('')}</optgroup>`).join('')}</select></label>` : `<label class="full">Program<input id="aft" value="${U.esc(f.title)}" placeholder="e.g. Lead and return to the front spot, 15 reps"></label>`}
        <div class="full"><span class="k">Assign to</span><div class="seg" style="margin-top:6px"><button class="${f.tgt === 'group' ? 'on' : ''}" data-a="afT" data-v="group">Group</button><button class="${f.tgt === 'pl' ? 'on' : ''}" data-a="afT" data-v="pl">Selected players</button></div></div>
        ${f.tgt === 'group' ? `<div class="full chips">${M.laneOptions().filter(([k]) => !['O', 'X'].includes(k)).map(([k, v]) => `<button class="tplchip ${f.g === k ? 'on' : ''}" data-a="afG" data-v="${k}">${U.esc(v)} <b>${sq.filter(p => M.inLane(p, k)).length}</b></button>`).join('')}</div>`
          : `<div class="full"><div class="tx-ck">${sq.map(p => `<label><input type="checkbox" data-a="afP" data-id="${U.esc(p.key)}" ${f.pl.includes(p.key) ? 'checked' : ''}>${U.esc(p.n)} <span class="muted">${U.esc(p.lineNow || '')}</span></label>`).join('')}</div><p class="sub">${f.pl.length === 1 ? 'One player: individual work.' : f.pl.length ? f.pl.length + ' players will share this.' : 'Pick one player for individual work, or several to share it.'}</p></div>`}
        <label>Session<select id="afs"><option value="">No session</option>${ses.map(x => `<option value="${x.id}" ${f.sid === x.id ? 'selected' : ''}>${U.esc(M.wkShort(x.week))}: ${U.esc(M.sessionLabel(x))}</option>`).join('')}</select></label>
        <label>When<select id="afw">${['Pre-session', 'On-field block', 'Post-session extras', 'Own time'].map(v => `<option ${f.when === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        <label class="full">Priority<select id="afp"><option value="">None</option>${M.prios().filter(p => p.status !== 'Closed').map(p => `<option value="${p.id}" ${f.pr === p.id ? 'selected' : ''}>${U.esc(p.title)}</option>`).join('')}</select></label>
        <label class="full">Purpose<textarea id="afu" placeholder="Why this player or group, in one line">${U.esc(f.purpose)}</textarea></label></div>
      <div class="ctl sec"><button class="btn g" data-a="assign">Assign</button></div></section></div>`;
  }
  function groupsTab() {
    const s = M.season(), sq = M.squad(s), G = s.groups || [];
    const sugg = [];
    const afl = [...new Set(sq.filter(p => p.afl).map(p => p.afl))]; afl.forEach(c => sugg.push([`AFLW-listed (${c})`, sq.filter(p => p.afl === c).map(p => p.key)]));
    if (afl.length) sugg.push(['VFLW-listed only', sq.filter(p => !p.afl).map(p => p.key)]);
    sugg.push(['Age 20 and under', sq.filter(p => p.age && p.age <= 20).map(p => p.key)], ['Talls (192 cm and over)', sq.filter(p => p.ht >= 192).map(p => p.key)]);
    return `<div class="grid g2"><section class="card"><div class="card-h"><div><h2>Your groups</h2><p>Groups show up as options wherever you choose who a block, item or assignment is for.</p></div><button class="btn sm g" data-a="editGroup">+ Group</button></div>
      ${G.length ? G.map(g => `<div class="tx-pri"><div class="secbox-h"><b>${U.esc(g.name)}</b><span class="ctl"><span class="badge2 new">${g.players.length}</span><button class="btn sm" data-a="editGroup" data-id="${g.id}">Edit</button></span></div><span class="sub" style="margin:0">${g.players.slice(0, 10).map(k => U.esc(M.pname(k))).join(', ')}${g.players.length > 10 ? '…' : ''}</span></div>`).join('') : '<p class="sub">No groups yet. Lines (forwards, midfield, backs, rucks), talls and smalls are built in.</p>'}</section>
      <section class="card"><div class="card-h"><div><h2>Suggested groups</h2><p>Built from the club list. Add one, then edit who's in it.</p></div></div>
      ${sugg.filter(([, k]) => k.length).map(([n, k]) => `<div class="tx-row" style="grid-template-columns:minmax(0,1fr) auto"><div><b>${U.esc(n)}</b><small>${k.length} players</small></div><button class="btn sm" data-a="addSugg" data-id="${U.esc(n)}" ${G.some(g => g.name === n) ? 'disabled' : ''}>${G.some(g => g.name === n) ? 'Added' : '+ Add'}</button></div>`).join('')}</section></div>`;
  }
  TL.V.players = function () {
    const t = TL.ui.ptab || 'squad';
    return `${TL.nextBar()}<div class="seg" style="margin-bottom:12px">${[['squad', 'Squad'], ['assign', 'Assignments'], ['groups', 'Groups']].map(([k, l]) => `<button class="${t === k ? 'on' : ''}" data-a="ptab" data-v="${k}">${l}</button>`).join('')}</div>${t === 'assign' ? assignTab() : t === 'groups' ? groupsTab() : squadTab()}`;
  };

  function grab() { const f = TL.ui.af; if (U.$('#afd')) f.d = U.$('#afd').value; if (U.$('#aft')) f.title = U.$('#aft').value; if (U.$('#afs')) f.sid = U.$('#afs').value; if (U.$('#afw')) f.when = U.$('#afw').value; if (U.$('#afp')) f.pr = U.$('#afp').value; if (U.$('#afu')) f.purpose = U.$('#afu').value; }
  Object.assign(TL.A, {
    ptab(id, v) { TL.ui.ptab = v; TL.render(); },
    lf(id, v) { TL.ui.lf = v; TL.render(); },
    so(id, v) { TL.ui.so = v; TL.render(); },
    pf(id, v) { TL.ui.pf = v; TL.render(); },
    pp(id) { TL.ui.pp = id && TL.ui.pp !== id ? id : null; TL.ui.ptab = 'assign'; TL.render(); },
    afK(id, v) { grab(); TL.ui.af.kind = v; if (v === 'ind') TL.ui.af.tgt = 'pl'; TL.render(); },
    afT(id, v) { grab(); TL.ui.af.tgt = v; TL.render(); },
    afG(id, v) { grab(); TL.ui.af.g = v; TL.render(); },
    afP(id) { grab(); const L = TL.ui.af.pl; TL.ui.af.pl = L.includes(id) ? L.filter(x => x !== id) : L.concat(id); TL.render(); },
    assign() {
      grab(); const f = TL.ui.af;
      if (f.kind === 'ind' && !f.title.trim()) return U.toast('Name the individual program');
      if (f.kind === 'drill' && !f.d) f.d = (U.$('#afd') || {}).value;
      if (f.tgt === 'pl' && !f.pl.length) return U.toast('Pick at least one player');
      const d = f.kind === 'drill' ? M.drill(f.d) : null;
      M.addAssignment({ kind: f.kind, d: d ? d.id : '', title: d ? d.name : f.title.trim(), group: f.tgt === 'group' ? f.g : '', players: f.tgt === 'pl' ? f.pl.slice() : [], sessionId: f.sid, when: f.when, purpose: f.purpose.trim() || (d ? d.purpose : ''), pr: f.pr });
      TL.ui.af = Object.assign({}, f, { title: '', pl: [], purpose: '' }); TL.ui.pf = 'all'; TL.render(); U.toast('Assigned');
    },
    delAsg(id) { if (!U.confirm2('a' + id, 'Click again to remove this assignment')) return; M.removeAssignment(id); TL.render(); },
    editGroup(id) {
      const s = M.season(), g = id ? s.groups.find(x => x.id === id) : { name: '', players: [] }, sq = M.squad(s);
      U.openDrawer(`<div class="drawer-h"><div><span class="k">${id ? 'Edit group' : 'New group'}</span><h2 id="drawerTitle">${U.esc(g.name || 'Group')}</h2></div><button class="btn sm" data-a="closeD">Cancel</button></div><div class="drawer-b"><div class="form"><label class="full">Name<input id="gN" value="${U.esc(g.name)}" placeholder="e.g. Leadership group, Extras: kicking"></label></div>
        <div class="tx-ck" style="margin-top:10px;max-height:420px">${sq.map(p => `<label><input type="checkbox" value="${U.esc(p.key)}" ${g.players.includes(p.key) ? 'checked' : ''}>${U.esc(p.n)} <span class="muted">${U.esc(p.lineNow || '')}</span></label>`).join('')}</div>
        <div class="ctl" style="margin-top:12px"><button class="btn g" id="gGo">Save group</button>${id ? '<button class="btn danger sm" id="gDel">Delete group</button>' : ''}</div></div>`, d => {
        U.$('#gGo', d).onclick = () => { const n = U.val('gN'); if (!n) return U.toast('Name the group'); const pl = U.$$('.tx-ck input', d).filter(c => c.checked).map(c => c.value); if (id) Object.assign(g, { name: n, players: pl }); else { s.groups = s.groups || []; s.groups.push({ id: U.uid('g'), name: n, players: pl }); } M.save(); U.closeDrawer(); TL.render(); };
        const del = U.$('#gDel', d); if (del) del.onclick = () => { if (!U.confirm2('g' + id, 'Click again to delete this group')) return; s.groups = s.groups.filter(x => x.id !== id); M.save(); U.closeDrawer(); TL.render(); };
      });
    },
    addSugg(name) {
      const s = M.season(), sq = M.squad(s); let keys = [];
      const m = name.match(/^AFLW-listed \((.+)\)$/); if (m) keys = sq.filter(p => p.afl === m[1]).map(p => p.key); else if (name === 'VFLW-listed only') keys = sq.filter(p => !p.afl).map(p => p.key); else if (/^Age 20/.test(name)) keys = sq.filter(p => p.age && p.age <= 20).map(p => p.key); else keys = sq.filter(p => p.ht >= 192).map(p => p.key);
      s.groups = s.groups || []; s.groups.push({ id: U.uid('g'), name, players: keys }); M.save(); TL.render(); U.toast(`${name} added`);
    },
    profile(key) {
      const p = M.player(key), s = M.season(); if (!p) return;
      const A = M.assignments().filter(a => M.assignees(a).some(x => x.key === key)), ses = M.mine('sessions').filter(x => x.run.started);
      const att = ses.map(x => x.run.att[key]).filter(Boolean), pres = att.filter(v => v === 'p' || v === 'l').length;
      const pr = M.prios().filter(x => x.players.includes(key) || x.group === p.lineNow);
      const stat = Object.entries(p.s || {}).map(([k, v]) => `<div><span class="k">${U.esc(k.replace(/_Avg$/, '').replace(/([a-z])([A-Z0-9])/g, '$1 $2'))}</span><b>${v}</b></div>`).join('');
      U.openDrawer(`<div class="drawer-h"><div><span class="k">#${U.esc(p.no)} · ${U.esc(s.club)} · line: ${U.esc(p.lineSrc === 'filled' ? p.psrc : SRC[p.lineSrc])}</span><h2 id="drawerTitle">${U.esc(p.n)}</h2></div><div class="ctl"><button class="btn sm g" data-a="shareWeek" data-id="${U.esc(p.key)}">Share week</button><button class="btn sm" data-a="closeD">Close</button></div></div>
        <div class="drawer-b"><div class="pkv"><div><span class="k">Age</span><b>${p.age ?? '–'}</b></div><div><span class="k">Height</span><b>${p.ht ? p.ht + ' cm' : '–'}</b></div><div><span class="k">Line</span><b>${U.esc(TL.LINES[p.lineNow] || 'Not set')}</b></div><div><span class="k">Listed position</span><b>${U.esc(p.pos || '–')}</b></div>
          ${s.comp === 'AFLW' ? `<div><span class="k">Debut</span><b>${p.deb ?? '–'}</b></div><div><span class="k">Career games</span><b>${p.car ?? '–'}</b></div>` : `<div class="w2"><span class="k">AFLW list</span><b>${U.esc(p.afl || 'VFL-listed')}</b></div>`}<div><span class="k">2026 games</span><b>${p.gp || 0}</b></div><div><span class="k">Attendance</span><b>${att.length ? `${pres}/${att.length}` : '–'}</b></div></div>
        ${stat ? `<h3>2026 season averages</h3><div class="pkv">${stat}</div>` : ''}
        <h3>Priorities he's part of</h3>${pr.length ? `<ul class="notes-list">${pr.map(x => `<li>${U.esc(x.title)}${x.players.includes(key) ? ' <b>named</b>' : ''}</li>`).join('')}</ul>` : '<p class="muted">None.</p>'}
        <h3>Assigned work (${A.length})</h3>${A.length ? `<ul class="notes-list">${A.map(a => `<li><b>${U.esc(a.status)}</b>${U.esc(a.title)} · ${scope(a) === 'ind' ? 'individual' : 'shared'}</li>`).join('')}</ul>` : '<p class="muted">None.</p>'}
        <div class="form" style="margin-top:12px"><label class="full">Coach notes (development, not medical)<textarea id="pnote" placeholder="e.g. Working on his left-foot kicking and leading patterns.">${U.esc((s.notes || {})[key] || '')}</textarea></label></div>
        <div class="ctl" style="margin-top:10px"><button class="btn g" id="pnSave">Save notes</button><button class="btn" data-a="assignTo" data-id="${U.esc(key)}">Assign individual work</button></div></div>`, d => {
        U.$('#pnSave', d).onclick = () => { s.notes = s.notes || {}; s.notes[key] = U.val('pnote'); M.save(); U.toast('Notes saved'); };
      });
    },
    assignTo(key) { U.closeDrawer(); TL.ui.af = { kind: 'ind', d: '', title: '', tgt: 'pl', g: 'F', pl: [key], sid: (M.sessions(M.week().id).find(x => !x.run.finished) || {}).id || '', when: 'Post-session extras', purpose: '', pr: '' }; TL.ui.ptab = 'assign'; TL.render(); }
  });
  Object.assign(TL.C, {
    line(el) { const s = M.season(); s.lines = s.lines || {}; s.lines[el.dataset.id] = el.value; M.save(); U.toast(`${M.pname(el.dataset.id)}: ${TL.LINES[el.value] || 'line cleared'}`); TL.render(); },
    pstat(el) { M.setStatus(el.dataset.id, el.value); U.toast(`${M.pname(el.dataset.id)}: ${el.value.toLowerCase()} this week`); },
    ast(el) { M.updateAssignment(el.dataset.id, { status: el.value }); TL.render(); U.toast('Status updated'); }
  });
  TL.I.pq = el => { TL.ui.pq = el.value; const pos = el.selectionStart; TL.render(); const n = U.$('[data-i="pq"]'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } };
})(window.TL = window.TL || {});
