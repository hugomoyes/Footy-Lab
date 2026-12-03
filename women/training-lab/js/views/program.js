/* Training Lab: Program (session builder).
   A session runs like a real club session: pre-session (meetings, vision, prep), on-field blocks where lines
   can work side by side (forwards on one drill while backs do another), then post-session extras, recovery and debrief. */
(function (TL) {
  'use strict';
  const U = TL.U, M = TL.M;
  const cur = () => { const w = M.week(), L = M.sessions(w.id); let x = TL.ui.sel && M.session(TL.ui.sel); if (!x || x.week !== w.id) x = L.find(y => !y.run.finished) || L[0] || null; TL.ui.sel = x ? x.id : null; return x; };
  const avail = (g, x) => { if (g === 'O' || g === 'X') return '–'; const s = M.season(); return M.squad(s).filter(p => M.inLane(p, g, s) && !['Not training', 'With AFLW club'].includes(M.status(p.key, x.week))).length; };

  function laneChip(l, x, locked) {
    const d = M.drill(l.d), pr = M.lanePr(l);
    return `<button class="tx-lane ${pr ? 'pr' : ''} g-${U.esc(l.g)}" ${locked ? '' : `data-a="editLane" data-id="${l.id}"`} data-tip="${U.esc(`<b>${d.name}</b><br>${M.laneName(l.g)} · ${l.min} min${pr ? '<br>Priority: ' + M.prio(pr).title : ''}`)}">
      <span class="lg">${U.esc(M.laneName(l.g))} <i>${avail(l.g, x)}</i></span><b>${U.esc(d.name)}</b><span class="lm">${l.min} min${pr ? ' · priority' : ''}</span></button>`;
  }
  function prepList(x, k, locked) {
    const L = x[k], t0 = k === 'pre' ? 0 : M.preMin(x) + M.mainMin(x); let acc = t0;
    return `<div class="tx-prep">${L.map(p => { const st = acc; acc += +p.min || 0; return `<div class="tx-pi"><span class="tm">${U.clock(x.start, st)}</span><div><b>${U.esc(p.kind)}</b><small>${U.esc(M.laneName(p.who))} · ${p.min} min${p.note ? ' · ' + U.esc(p.note) : ''}</small></div>${locked ? '' : `<button class="tx-ib" data-a="editPrep" data-id="${p.id}" data-v="${k}" aria-label="Edit">✎</button>`}</div>`; }).join('') || `<p class="sub" style="margin:4px 0">Nothing ${k === 'pre' ? 'before' : 'after'} the on-field session.</p>`}
      ${locked ? '' : `<button class="btn sm ghost" data-a="addPrep" data-v="${k}">+ ${k === 'pre' ? 'Pre-session' : 'Post-session'} item</button>`}</div>`;
  }

  TL.V.program = function () {
    const w = M.week(), L = M.sessions(w.id), x = cur();
    const pick = `<div class="seg">${L.map(y => `<button class="${x && y.id === x.id ? 'on' : ''}" data-a="selS" data-id="${y.id}">${U.DN[y.day]} ${y.slot} ${U.esc(y.title)}${y.run.finished ? ' ✓' : ''}</button>`).join('')}<button data-a="addAt" data-id="${Math.min(w.matchDay - 1, 1)}" data-v="PM">+ Session</button></div>`;
    if (!x) return `${TL.nextBar()}<div class="empty"><h3>No sessions in ${U.esc(w.label)}</h3><p>Apply a week template on the Week tab or add a session.</p><div class="ctl">${pick}</div></div>`;
    const P = x.plan || x.blocks, locked = x.run.started, T = M.mainMin(x), pm = M.preMin(x), po = M.postMin(x);
    let acc = pm;
    const rows = P.map((b, i) => { const st = acc; acc += M.blockMin(b); return `<div class="tx-blk"><div class="tx-bt"><b>${U.clock(x.start, st)}</b><small>${M.blockMin(b)} min</small></div>
      <div class="tx-bb"><div class="tx-bn">${locked ? `<b>${U.esc(b.name)}</b>` : `<button class="link" data-a="renameBlock" data-id="${b.id}" style="text-decoration:none;color:var(--ink)"><b>${U.esc(b.name)}</b></button>`}${b.lanes.length > 1 ? ` <span class="badge2">${b.lanes.length} groups at once</span>` : ''}</div>
        <div class="tx-lanes">${b.lanes.map(l => laneChip(l, x, locked)).join('')}${locked ? '' : `<button class="tx-lane add" data-a="addLane" data-id="${b.id}" aria-label="Add a group to this block">+ group</button>`}</div></div>
      ${locked ? '' : `<div class="tx-bc2"><span class="tx-step"><button class="tx-ib" data-a="bMin" data-id="${b.id}" data-v="-2" aria-label="Shorter">−</button><button class="tx-ib" data-a="bMin" data-id="${b.id}" data-v="2" aria-label="Longer">+</button></span><span class="tx-step"><button class="tx-ib" data-a="bMove" data-id="${b.id}" data-v="-1" ${i ? '' : 'disabled'} aria-label="Move up">↑</button><button class="tx-ib" data-a="bMove" data-id="${b.id}" data-v="1" ${i < P.length - 1 ? '' : 'disabled'} aria-label="Move down">↓</button></span><span class="tx-step"><button class="tx-ib" data-a="bSplit" data-id="${b.id}" data-tip="${b.lanes.length > 1 ? 'Back to whole squad' : 'Split by line'}" aria-label="Split">${b.lanes.length > 1 ? '⇥' : '⇶'}</button><button class="tx-ib" data-a="bDel" data-id="${b.id}" aria-label="Remove block">✕</button></span></div>`}</div>`; }).join('');
    const prios = M.prios().filter(p => p.status !== 'Closed');
    return `${TL.nextBar()}<div class="tx-pg"><section class="card"><div class="card-h"><div><span class="k">Session builder · ${U.esc(w.label)}</span><h2 style="margin-top:6px">${U.esc(M.sessionLabel(x))}</h2><p>${U.esc(x.type)} · ${U.clock(x.start, 0)} to ${U.clock(x.start, pm + T + po)}${x.venue ? ' · ' + U.esc(x.venue) : ''}</p></div><div class="ctl">${TL.stChip(x)}${locked ? '' : `<button class="btn sm" data-a="editSession">Details</button>`}</div></div>
      <div style="margin-bottom:12px">${pick}</div>
      ${locked ? `<div class="note-box">${x.run.finished ? 'Delivered.' : 'In progress.'} The plan is locked so planned v delivered stays honest. Changes are logged in run mode. <button class="link" data-a="revS" data-id="${x.id}">Open review</button></div>` : ''}
      <div class="kpis"><div class="kpi"><span class="k">Pre-session</span><div class="v">${pm}<small class="of">min</small></div></div><div class="kpi"><span class="k">On field</span><div class="v">${T}<small class="of">min</small></div><div class="d">${M.sStart(x)} to ${U.clock(x.start, pm + T)}</div></div><div class="kpi"><span class="k">Post-session</span><div class="v">${po}<small class="of">min</small></div></div></div>
      <div class="tx-strip">${P.map(b => `<span class="${b.lanes.some(l => M.lanePr(l)) ? 'pr' : b.lanes.length > 1 ? 'split' : ''}" style="flex:${M.blockMin(b) || 1}" data-tip="${U.esc('<b>' + b.name + '</b><br>' + M.blockMin(b) + ' min · ' + b.lanes.map(l => M.laneName(l.g) + ': ' + M.drill(l.d).name).join('<br>'))}">${M.blockMin(b)}</span>`).join('') || '<span style="flex:1">No blocks</span>'}</div>
      <div class="tx-ends"><span>${M.sStart(x)}</span><span>Green: priority work · Lined: groups side by side</span><span>${U.clock(x.start, pm + T)}</span></div>
      <h3 class="tx-h">Pre-session</h3>${prepList(x, 'pre', locked)}
      <h3 class="tx-h">On field</h3>${P.length ? rows : '<div class="empty"><h3>No on-field blocks</h3><p>Add drills from the library.</p></div>'}
      <h3 class="tx-h">Post-session</h3>${prepList(x, 'post', locked)}
      <div class="form" style="margin-top:12px"><label class="full">Session focus (priority)<select data-c="sFocus" ${locked ? 'disabled' : ''}><option value="">None</option>${prios.map(p => `<option value="${p.id}" ${x.focus === p.id ? 'selected' : ''}>${U.esc(p.title)}</option>`).join('')}</select></label></div>
      ${locked ? '' : `<div class="ctl sec"><button class="btn g" data-a="runS" data-id="${x.id}">Run this session on your phone</button><button class="btn" data-a="nav" data-id="players">Assign work</button><button class="btn danger sm" data-a="delSession">Delete session</button></div>`}</section>
      <section class="grid" style="align-content:start"><div class="card"><div class="card-h"><div><h2>Drill library</h2><p>${TL.DRILLS.length} built-in drills${(M.S.drills || []).length ? ` and ${U.plural(M.S.drills.length, 'club drill')}` : ''}. Add one as a new block, or as a group inside a block.</p></div><button class="btn sm g" data-a="newDrill">+ New drill</button></div>
        <div class="f-row"><div class="f" style="flex:1"><label for="q">Search</label><input type="search" id="q" data-i="q" placeholder="Drill, cue or equipment" value="${U.esc(TL.ui.q)}" style="max-width:none;width:100%"></div><div class="f"><label for="int">Intensity</label><select id="int" data-c="int">${['All', 'Low', 'Medium', 'High'].map(v => `<option ${TL.ui.int === v ? 'selected' : ''} value="${v}">${v === 'All' ? 'Any' : v}</option>`).join('')}</select></div><div class="f"><label for="cat">Category</label><select id="cat" data-c="cat">${['All'].concat(TL.CATS).map(v => `<option ${TL.ui.cat === v ? 'selected' : ''}>${U.esc(v)}</option>`).join('')}</select></div></div>
        <div class="ctl" style="margin:10px 0;gap:16px"><label class="cb"><input type="checkbox" data-a="fit" ${TL.ui.fit ? 'checked' : ''}> Supports a current priority</label><label class="cb"><input type="checkbox" data-a="mineD" ${TL.ui.mine ? 'checked' : ''}> Club drills only</label></div>
        <div class="tx-lib" id="lib"></div></div><div id="dcard"></div></section></div>`;
  };
  TL.after.program = function () { libList(); };

  function libList() {
    const x = cur(), q = TL.ui.q.trim().toLowerCase(), lib = U.$('#lib'); if (!lib) return;
    const L = M.drills().filter(d => (TL.ui.cat === 'All' || d.cat === TL.ui.cat) && (TL.ui.int === 'All' || d.int === TL.ui.int) && (!TL.ui.fit || (d.pr && M.prio(d.pr)) || (TL.ui.prioTag && d.prTags && d.prTags.includes(TL.ui.prioTag))) && (!TL.ui.mine || d.custom) && (!q || [d.name, d.purpose, d.cat, d.cues.join(' '), d.equip.join(' '), d.setup].join(' ').toLowerCase().includes(q)));
    const locked = !x || x.run.started;
    lib.innerHTML = L.length ? L.map(d => `<div class="tx-di ${TL.ui.did === d.id ? 'on' : ''}"><button class="n" data-a="selD" data-id="${d.id}"><b>${U.esc(d.name)}${d.custom ? ' <span class="badge2 clip">Club drill</span>' : ''}${d.pr && M.prio(d.pr) ? ' <span class="badge2 new">Priority</span>' : ''}</b><small>${U.esc(d.cat)} · ${d.min} min · ${d.int} · ${U.esc(M.laneName(d.who))}</small></button>${locked ? '' : `<button class="btn sm" data-a="addD" data-id="${d.id}">+ Add</button>`}</div>`).join('')
      : `<div class="empty"><h3>No drills match</h3><p>${TL.ui.fit ? 'No drill is tagged to a current priority yet. Tag a drill when you add it to a block, or write a club drill for it.' : TL.ui.mine ? 'Your staff haven’t added club drills yet.' : 'Try another category or clear the search.'}</p><div class="ctl"><button class="btn sm g" data-a="newDrill">+ New drill</button></div></div>`;
    const d = TL.ui.did && M.drill(TL.ui.did), box = U.$('#dcard'); if (!box) return;
    box.innerHTML = d ? `<div class="card"><div class="card-h"><div><span class="k">${U.esc(d.cat)} · ${d.int} intensity · ${U.esc(M.laneName(d.who))}</span><h2 style="margin-top:6px">${U.esc(d.name)}</h2></div>${d.pr && M.prio(d.pr) ? `<span class="badge2 new">${U.esc(M.prio(d.pr).title)}</span>` : ''}</div>
      ${d.custom ? `<div class="note-box">Club drill added by ${U.esc(d.by || 'staff')}. <button class="link" data-a="editDrill" data-id="${d.id}">Edit</button> · <button class="link" data-a="delDrill" data-id="${d.id}">Delete</button></div>` : ''}
      <dl class="kv"><dt>Purpose</dt><dd>${U.esc(d.purpose)}</dd><dt>Duration</dt><dd>${d.min} min</dd><dt>Setup</dt><dd>${U.esc(d.setup)}</dd><dt>Equipment</dt><dd>${U.esc(d.equip.join(', ') || 'None')}</dd><dt>Coaching cues</dt><dd><ul class="tx-cues">${d.cues.map(c => `<li>${U.esc(c)}</li>`).join('')}</ul></dd><dt>What good looks like</dt><dd>${U.esc(d.good)}</dd></dl>
      ${locked ? '' : `<div class="ctl sec"><button class="btn g" data-a="addD" data-id="${d.id}">+ New block</button>${(x.plan || x.blocks).length ? `<select class="mini" id="toBlock" aria-label="Block">${(x.plan || x.blocks).map(b => `<option value="${b.id}">${U.esc(b.name)}</option>`).join('')}</select><select class="mini" id="toLane" aria-label="Group">${M.laneOptions().filter(([k]) => k !== 'A').map(([k, v]) => `<option value="${k}" ${k === d.who ? 'selected' : ''}>${U.esc(v)}</option>`).join('')}</select><button class="btn" data-a="addAsLane" data-id="${d.id}">Add as group</button>` : ''}<button class="btn ghost" data-a="asgD" data-id="${d.id}">Assign</button></div>`}</div>`
      : '<div class="empty"><h3>Pick a drill</h3><p>Its setup, cues and what good looks like show here.</p></div>';
  }
  TL.libList = libList;

  /* ---------- drill form (club drills) ---------- */
  TL.drillForm = function (d0) {
    const x = d0 || { name: '', cat: 'Forward craft', min: 10, int: 'Medium', who: 'A', pr: '', purpose: '', setup: '', equip: [], cues: [], good: '' };
    U.openDrawer(`<div class="drawer-h"><div><span class="k">${d0 ? 'Edit club drill' : 'New club drill'}</span><h2 id="drawerTitle">${d0 ? U.esc(d0.name) : 'Add to the library'}</h2></div><button class="btn sm" data-a="closeD">Cancel</button></div>
      <div class="drawer-b"><div class="form">
        <label class="full">Drill name *<input id="dn" value="${U.esc(x.name)}" placeholder="e.g. Pocket crumb and snap"></label>
        <label>Category<select id="dc">${TL.CATS.map(c => `<option ${c === x.cat ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
        <label>Duration (min) *<input id="dm" type="number" min="2" max="60" value="${x.min}" inputmode="numeric"></label>
        <label>Intensity<select id="di">${['Low', 'Medium', 'High'].map(c => `<option ${c === x.int ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
        <label>Usually for<select id="dw">${M.laneOptions().map(([k, v]) => `<option value="${k}" ${k === x.who ? 'selected' : ''}>${U.esc(v)}</option>`).join('')}</select></label>
        <label class="full">Supports a priority<select id="dp"><option value="">None</option>${M.prios().map(p => `<option value="${p.id}" ${p.id === x.pr ? 'selected' : ''}>${U.esc(p.title)}</option>`).join('')}</select></label>
        <label class="full">Purpose *<textarea id="dpu" placeholder="What players should get better at">${U.esc(x.purpose)}</textarea></label>
        <label class="full">Setup<textarea id="ds" placeholder="Area, starting positions, rotations">${U.esc(x.setup)}</textarea></label>
        <label class="full">Equipment<input id="de" value="${U.esc(x.equip.join(', '))}" placeholder="Comma separated, e.g. 8 balls, 10 cones"></label>
        <label class="full">Coaching cues<textarea id="dcu" placeholder="One cue per line">${U.esc(x.cues.join('\n'))}</textarea></label>
        <label class="full">What good looks like<textarea id="dg" placeholder="The picture you want to see. The coach judges it.">${U.esc(x.good)}</textarea></label>
        ${d0 ? '' : `<label class="full">Added by<select id="db">${TL.STAFF.map(s => `<option>${s}</option>`).join('')}</select></label>`}</div>
        <div id="dErr" class="warnline hidden"></div><div class="ctl" style="margin-top:12px"><button class="btn g" id="dGo">${d0 ? 'Save changes' : 'Add to library'}</button></div></div>`, dr => {
      U.$('#dGo', dr).onclick = () => {
        const name = U.val('dn'), purpose = U.val('dpu'), min = parseInt(U.$('#dm', dr).value, 10);
        const err = !name ? 'Give the drill a name' : !purpose ? 'Say what the drill is for' : !(min >= 2 && min <= 60) ? 'Duration must be 2 to 60 minutes' : '';
        if (err) { const e = U.$('#dErr', dr); e.textContent = err; e.classList.remove('hidden'); return; }
        const split = (t, re) => t.split(re).map(s => s.trim()).filter(Boolean);
        const v = Object.assign({}, d0 || { id: U.uid('cd'), custom: true, by: U.$('#db', dr).value }, { name, cat: U.$('#dc', dr).value, min, int: U.$('#di', dr).value, who: U.$('#dw', dr).value, pr: U.$('#dp', dr).value, purpose, setup: U.val('ds') || 'Not set', equip: split(U.val('de'), /,|\n/), cues: split(U.val('dcu'), /\n/), good: U.val('dg') || 'Not set' });
        M.saveDrill(v); TL.ui.did = v.id; TL.ui.cat = 'All'; TL.ui.q = ''; U.closeDrawer(); TL.render(); U.toast(d0 ? 'Drill updated' : 'Added to the drill library');
      };
    });
  };

  function laneForm(x, b, l) {
    const prios = M.prios().filter(p => p.status !== 'Closed'), cats = TL.CATS;
    U.openDrawer(`<div class="drawer-h"><div><span class="k">${U.esc(b.name)}</span><h2 id="drawerTitle">${l ? 'Edit group' : 'Add a group'}</h2></div><button class="btn sm" data-a="closeD">Cancel</button></div>
      <div class="drawer-b"><div class="form">
        <label>Group<select id="lG">${M.laneOptions().map(([k, v]) => `<option value="${k}" ${k === (l ? l.g : 'F') ? 'selected' : ''}>${U.esc(v)} (${avail(k, x)})</option>`).join('')}</select></label>
        <label>Minutes<input id="lM" type="number" min="1" max="60" value="${l ? l.min : M.blockMin(b) || 10}"></label>
        <label class="full">Drill<select id="lD">${cats.map(c => `<optgroup label="${c}">${M.drills().filter(d => d.cat === c).map(d => `<option value="${d.id}" ${l && d.id === l.d ? 'selected' : ''}>${U.esc(d.name)}${d.custom ? ' (club)' : ''}</option>`).join('')}</optgroup>`).join('')}</select></label>
        <label class="full">Priority this group is working on<select id="lP"><option value="">None</option>${prios.map(p => `<option value="${p.id}" ${l && M.lanePr(l) === p.id ? 'selected' : ''}>${U.esc(p.title)}</option>`).join('')}</select></label>
        <label class="full">Coach running it<select id="lC"><option value="">Not set</option>${TL.STAFF.map(s => `<option ${l && l.coach === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label></div>
        <p class="sub" style="margin-top:8px">Groups in the same block run at the same time. The block lasts as long as its longest group.</p>
        <div class="ctl" style="margin-top:12px"><button class="btn g" id="lGo">${l ? 'Save' : 'Add group'}</button>${l && b.lanes.length > 1 ? '<button class="btn danger sm" id="lDel">Remove group</button>' : ''}</div></div>`, d => {
      U.$('#lGo', d).onclick = () => { const v = { g: U.$('#lG', d).value, min: Math.max(1, parseInt(U.$('#lM', d).value, 10) || 10), d: U.$('#lD', d).value, pr: U.$('#lP', d).value, coach: U.$('#lC', d).value }; if (l) Object.assign(l, v); else { if (b.lanes.length === 1 && b.lanes[0].g === 'A') b.lanes[0].g = 'O'; b.lanes.push(Object.assign({ id: U.uid('l') }, v)); } M.save(); U.closeDrawer(); TL.render(); };
      const del = U.$('#lDel', d); if (del) del.onclick = () => { b.lanes = b.lanes.filter(y => y.id !== l.id); M.save(); U.closeDrawer(); TL.render(); };
    });
  }
  const findLane = (x, id) => { for (const b of x.blocks) { const l = b.lanes.find(y => y.id === id); if (l) return { b, l }; } return {}; };
  const block = (x, id) => x.blocks.find(b => b.id === id);
  /* Default drills when a block is split by line: one per line, from the same category if one exists. */
  const forLine = (cat, g) => M.drills().find(d => d.who === g && d.cat === cat) || M.drills().find(d => d.who === g) || TL.DRILLS[0];

  Object.assign(TL.A, {
    selS(id) { TL.ui.sel = id; TL.render(); },
    selD(id) { TL.ui.did = id; libList(); const c = U.$('#dcard'); if (c && innerWidth < 1080) c.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
    fit() { TL.ui.fit = !TL.ui.fit; libList(); },
    mineD() { TL.ui.mine = !TL.ui.mine; libList(); },
    newDrill() { TL.drillForm(null); },
    editDrill(id) { TL.drillForm(M.drill(id)); },
    delDrill(id) { if (M.drillUsed(id)) return U.toast('It’s in a session or assignment. Remove it there first'); if (!U.confirm2('d' + id, 'Click delete again to remove this drill')) return; M.removeDrill(id); TL.ui.did = null; TL.render(); U.toast('Drill deleted'); },
    addD(id) {
      const x = cur(); if (!x || x.run.started) return; const d = M.drill(id), last = x.blocks[x.blocks.length - 1];
      const nb = M.mkBlock(d.cat === 'Warm-up' ? 'Warm-up' : d.name, d.min, [[d.who === 'A' ? 'A' : d.who, id]]); nb.lanes[0].pr = TL.ui.prioTag || '';
      const at = last && last.lanes.every(l => M.drill(l.d).cat === 'Cool-down') ? x.blocks.length - 1 : x.blocks.length; x.blocks.splice(at, 0, nb);
      M.save(); TL.ui.did = id; TL.render(); U.toast(`${d.name} added, ${M.mainMin(x)} min on field`);
    },
    addAsLane(id) { const x = cur(), b = block(x, U.$('#toBlock').value), d = M.drill(id), g = U.$('#toLane').value; if (b.lanes.length === 1 && b.lanes[0].g === 'A') b.lanes[0].g = 'O'; b.lanes.push({ id: U.uid('l'), g, d: id, min: d.min, pr: TL.ui.prioTag || '' }); M.save(); TL.render(); U.toast(`${d.name} added to ${b.name} for ${M.laneName(g)}`); },
    editLane(id) { const x = cur(), { b, l } = findLane(x, id); if (l) laneForm(x, b, l); },
    addLane(id) { const x = cur(); laneForm(x, block(x, id), null); },
    renameBlock(id) { const x = cur(), b = block(x, id); U.openDrawer(`<div class="drawer-h"><div><span class="k">Block</span><h2 id="drawerTitle">${U.esc(b.name)}</h2></div><button class="btn sm" data-a="closeD">Cancel</button></div><div class="drawer-b"><div class="form"><label class="full">Block name<input id="bN" value="${U.esc(b.name)}"></label></div><div class="ctl" style="margin-top:12px"><button class="btn g" id="bGo">Save</button></div></div>`, d => { U.$('#bGo', d).onclick = () => { b.name = U.val('bN') || b.name; M.save(); U.closeDrawer(); TL.render(); }; }); },
    bMin(id, v) { const b = block(cur(), id); b.lanes.forEach(l => { l.min = Math.max(1, Math.min(90, (+l.min || 0) + +v)); }); M.save(); TL.render(); },
    bMove(id, v) { const x = cur(), i = x.blocks.findIndex(b => b.id === id), j = i + +v; if (j < 0 || j >= x.blocks.length) return; [x.blocks[i], x.blocks[j]] = [x.blocks[j], x.blocks[i]]; M.save(); TL.render(); },
    bDel(id) { const x = cur(), b = block(x, id); x.blocks = x.blocks.filter(y => y.id !== id); M.save(); TL.render(); U.toast(`${b.name} removed`); },
    bSplit(id) {
      const b = block(cur(), id);
      if (b.lanes.length > 1) { b.lanes = [Object.assign(b.lanes[0], { g: 'A' })]; U.toast('Back to one group: whole squad'); }
      else { const cat = M.drill(b.lanes[0].d).cat, m = M.blockMin(b); b.lanes = ['F', 'M', 'B', 'R'].map(g => ({ id: U.uid('l'), g, d: forLine(cat, g).id, min: m, pr: '' })); U.toast('Split by line. Click a group to change its drill'); }
      M.save(); TL.render();
    },
    addPrep(id, k) { prepForm(cur(), k, null); },
    editPrep(id, k) { const x = cur(); prepForm(x, k, x[k].find(p => p.id === id)); },
    editSession() {
      const x = cur();
      U.openDrawer(`<div class="drawer-h"><div><span class="k">Session details</span><h2 id="drawerTitle">${U.esc(x.title)}</h2></div><button class="btn sm" data-a="closeD">Cancel</button></div><div class="drawer-b"><div class="form">
        <label class="full">Title<input id="sT" value="${U.esc(x.title)}"></label><label>Type<select id="sY">${TL.SESSION_TYPES.map(t => `<option ${t === x.type ? 'selected' : ''}>${U.esc(t)}</option>`).join('')}</select></label><label>Start<input id="sS" type="time" value="${x.start}"></label>
        <label>Day<select id="sD">${U.DL.map((d, i) => `<option value="${i}" ${i === x.day ? 'selected' : ''}>${d}</option>`).join('')}</select></label><label>Slot<select id="sL">${['AM', 'PM'].map(t => `<option ${t === x.slot ? 'selected' : ''}>${t}</option>`).join('')}</select></label><label class="full">Venue<input id="sV" value="${U.esc(x.venue)}"></label></div>
        <div class="ctl" style="margin-top:12px"><button class="btn g" id="sGo">Save</button></div></div>`, d => { U.$('#sGo', d).onclick = () => { Object.assign(x, { title: U.val('sT') || x.title, type: U.$('#sY', d).value, start: U.$('#sS', d).value || x.start, day: +U.$('#sD', d).value, slot: U.$('#sL', d).value, venue: U.val('sV') }); M.save(); U.closeDrawer(); TL.render(); }; });
    },
    delSession() { const x = cur(); if (!U.confirm2('s' + x.id, 'Click delete again to remove this session')) return; M.removeSession(x.id); TL.ui.sel = null; TL.render(); U.toast('Session deleted'); },
    asgD(id) { const d = M.drill(id), x = cur(); TL.ui.af = { kind: 'drill', d: id, title: '', tgt: 'group', g: d.who === 'A' ? 'F' : d.who, pl: [], sid: x ? x.id : '', when: 'On-field block', purpose: d.purpose, pr: d.pr || TL.ui.prioTag || '' }; TL.go('players'); }
  });
  Object.assign(TL.C, {
    int(el) { TL.ui.int = el.value; libList(); },
    cat(el) { TL.ui.cat = el.value; libList(); },
    sFocus(el) { const x = cur(); x.focus = el.value; M.save(); TL.render(); }
  });
  TL.I.q = el => { TL.ui.q = el.value; libList(); };

  function prepForm(x, k, p) {
    const kinds = k === 'pre' ? TL.PRE_KINDS : TL.POST_KINDS;
    U.openDrawer(`<div class="drawer-h"><div><span class="k">${k === 'pre' ? 'Pre-session' : 'Post-session'}</span><h2 id="drawerTitle">${p ? U.esc(p.kind) : 'Add an item'}</h2></div><button class="btn sm" data-a="closeD">Cancel</button></div><div class="drawer-b"><div class="form">
      <label>What<select id="pK">${kinds.map(t => `<option ${p && t === p.kind ? 'selected' : ''}>${U.esc(t)}</option>`).join('')}</select></label><label>Minutes<input id="pM" type="number" min="1" max="120" value="${p ? p.min : 15}"></label>
      <label class="full">Who<select id="pW">${M.laneOptions().map(([kk, v]) => `<option value="${kk}" ${p && kk === p.who ? 'selected' : ''}>${U.esc(v)}</option>`).join('')}</select></label><label class="full">Note<input id="pN" value="${U.esc(p ? p.note : '')}" placeholder="e.g. Three clips per line from the last match"></label></div>
      <div class="ctl" style="margin-top:12px"><button class="btn g" id="pGo">${p ? 'Save' : 'Add'}</button>${p ? '<button class="btn danger sm" id="pDel">Remove</button>' : ''}</div></div>`, d => {
      U.$('#pGo', d).onclick = () => { const v = { kind: U.$('#pK', d).value, min: Math.max(1, parseInt(U.$('#pM', d).value, 10) || 15), who: U.$('#pW', d).value, note: U.val('pN') }; if (p) Object.assign(p, v); else x[k].push(Object.assign({ id: U.uid('p') }, v)); M.save(); U.closeDrawer(); TL.render(); };
      const del = U.$('#pDel', d); if (del) del.onclick = () => { x[k] = x[k].filter(y => y.id !== p.id); M.save(); U.closeDrawer(); TL.render(); };
    });
  }
})(window.TL = window.TL || {});
