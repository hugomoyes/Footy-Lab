/* Training Lab: share the week with players. Each player gets a link to their own week (sessions, their
   blocks, their tasks), or the squad gets one shared program. No accounts, no server: the week is packed into the link. */
(function (TL) {
  'use strict';
  const U = TL.U, M = TL.M;
  const PAGE = 'player.html';

  /* One session, cut down to what a player needs. If a player is given, only the lanes they are in. */
  function sessionFor(x, w, p) {
    const blocks = (x.plan || x.blocks).map(b => {
      const lanes = b.lanes.filter(l => !p || M.inLane(p, l.g));
      return lanes.length ? { n: b.name, m: M.blockMin(b), l: lanes.map(l => { const d = M.drill(l.d); return { g: b.lanes.length > 1 ? M.laneName(l.g) : '', d: d.name, m: l.min || M.blockMin(b), c: (d.cues || []).slice(0, 3) }; }) } : null;
    }).filter(Boolean);
    const prios = M.sessionPrios(x).map(id => (M.prio(id) || {}).title).filter(Boolean);
    return { day: x.day, date: w.days[x.day], slot: x.slot, t: x.title, type: x.type, st: x.start, on: M.sStart(x), min: M.mainMin(x), v: x.venue || '',
      pre: (x.pre || []).filter(i => !p || M.inLane(p, i.who || 'A')).map(i => [i.kind, i.min, i.note || '']),
      post: (x.post || []).filter(i => !p || M.inLane(p, i.who || 'A')).map(i => [i.kind, i.min, i.note || '']), b: blocks, f: prios };
  }
  function weekBase(w) {
    const s = M.season(), m = w.match;
    return { v: 1, club: s.club, comp: s.comp, season: s.season, wk: w.label, short: w.short, made: new Date().toISOString().slice(0, 10),
      match: m ? { opp: m.opp, date: m.date, home: !!m.isHome, venue: m.venue || '', label: w.kind === 'pre' ? 'Practice match' : M.rdLabel(m) } : null };
  }
  TL.playerPacket = function (p, msg, w) {
    w = w || M.week(); const ses = M.sessions(w.id).slice().sort((a, b) => a.day - b.day || a.slot.localeCompare(b.slot));
    const st = M.status(p.key, w.id), weekSes = new Set(ses.map(x => x.id));
    const tasks = M.assignments().filter(a => a.status !== 'Done' && M.assignees(a).some(q => q.key === p.key) && (!a.sessionId || weekSes.has(a.sessionId)))
      .map(a => { const x = a.sessionId && M.session(a.sessionId), d = a.d ? M.drill(a.d) : null; return { t: a.title || (d && d.name) || 'Task', why: a.purpose || '', when: a.when || '', ses: x ? `${U.DN[x.day]} ${x.slot} ${x.title}` : '', d: d ? d.name : '', c: d ? (d.cues || []).slice(0, 3) : [] }; });
    return Object.assign(weekBase(w), { k: 'p', name: p.n, no: p.no || '', line: p.lineNow ? (TL.LINES[p.lineNow] || '') : '', status: st, msg: msg || '', ses: st === 'With AFLW club' ? [] : ses.map(x => sessionFor(x, w, p)), tasks });
  };
  TL.squadPacket = function (msg, w) {
    w = w || M.week(); const ses = M.sessions(w.id).slice().sort((a, b) => a.day - b.day || a.slot.localeCompare(b.slot));
    return Object.assign(weekBase(w), { k: 's', msg: msg || '', ses: ses.map(x => sessionFor(x, w, null)) });
  };
  async function linkFor(pkt) { return FLPack.link(PAGE, 'w', await FLPack.encode(pkt)); }
  const msgText = (who, w) => `${who ? who.split(' ')[0] + ', here' : 'Here'}'s the ${w.label} program${who ? ' and your tasks' : ''}.`;

  TL.A.shareWeek = function (key) {
    const s = M.season(), w = M.week(), ses = M.sessions(w.id);
    if (!ses.length) return U.toast('Plan some sessions first, then share the week');
    const sq = M.squad(), lineOpt = Object.entries(TL.LINES).map(([k, v]) => `<option value="${k}">${U.esc(v)}</option>`).join('');
    const one = key ? M.player(key) : null;
    U.openDrawer(`<div class="drawer-h"><div><span class="k">${U.esc(w.label)}</span><h2 id="drawerTitle">Share with players</h2></div><button class="btn sm" data-a="closeD">Close</button></div><div class="drawer-b">
      <p class="sub">Each link opens a page with the week on the player's phone: when and where, the blocks they're in, and their tasks. It's a snapshot, so share again if the plan changes. Nothing is stored on a server.</p>
      <div class="form"><label class="full">Message on the page (optional)<input id="shMsg" maxlength="240" placeholder="e.g. Bring runners Thursday, we're on the back oval"></label></div>
      <h3 class="tx-h3" style="margin-top:16px">Whole squad</h3>
      <div class="tx-shr"><div><b>Squad program</b><small>Every session and block. Good for the group chat or the change-room wall.</small></div><div class="ctl"><button class="btn sm g" data-a="shSend" data-id="">Share</button><button class="btn sm" data-a="shOpen" data-id="">Open</button></div></div>
      <h3 class="tx-h3" style="margin-top:16px">Each player</h3>
      <div class="ctl" style="margin:6px 0 4px"><select class="mini" id="shLine" aria-label="Filter by line"><option value="">All lines</option>${lineOpt}</select><input class="mini" id="shQ" placeholder="Find a player" aria-label="Find a player" value="${one ? U.esc(one.n) : ''}"></div>
      <div id="shList" class="tx-list"></div></div>`, d => {
      const draw = () => {
        const ln = U.$('#shLine', d).value, q = U.$('#shQ', d).value.trim().toLowerCase();
        const rows = sq.filter(p => (!ln || p.lineNow === ln) && (!q || p.n.toLowerCase().includes(q)));
        U.$('#shList', d).innerHTML = rows.map(p => { const st = M.status(p.key, w.id), n = M.assignments().filter(a => a.status !== 'Done' && M.assignees(a).some(x => x.key === p.key)).length;
          return `<div class="tx-shr"><div><b>${p.no ? '#' + U.esc(p.no) + ' ' : ''}${U.esc(p.n)}</b><small>${U.esc(TL.LINES[p.lineNow] || 'No line')}${st !== 'Full' ? ' · ' + U.esc(st) : ''}${n ? ' · ' + U.plural(n, 'task') : ''}</small></div><div class="ctl"><button class="btn sm g" data-a="shSend" data-id="${U.esc(p.key)}">Share</button><button class="btn sm" data-a="shOpen" data-id="${U.esc(p.key)}">Open</button></div></div>`; }).join('') || '<p class="sub">No players match.</p>';
      };
      U.$('#shLine', d).onchange = draw; U.$('#shQ', d).oninput = draw; draw();
    });
  };
  const pkt = key => { const msg = (U.$('#shMsg') || {}).value || ''; return key ? TL.playerPacket(M.player(key), msg) : TL.squadPacket(msg); };
  TL.A.shSend = async function (key) {
    const p = key ? M.player(key) : null, w = M.week(), url = await linkFor(pkt(key));
    const r = await FLPack.share(`${M.season().club}: ${w.label}`, msgText(p && p.n, w), url);
    U.toast(r === 'shared' ? 'Shared' : r === 'copied' ? `Link copied${p ? ' for ' + p.n : ''}. Paste it into a message.` : r === 'cancelled' ? 'Not shared' : 'Could not copy. Use Open and share from there.');
  };
  TL.A.shOpen = async function (key) { window.open(await linkFor(pkt(key)), '_blank', 'noopener'); };
})(window.TL = window.TL || {});
