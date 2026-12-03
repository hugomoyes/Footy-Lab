/* Training Lab: Evidence. Club Lab findings sent to training (read only), and evidence written here by analysts or coaches.
   Observation and evidence stay apart from interpretation, as in Club Lab. */
(function (TL) {
  'use strict';
  const U = TL.U, M = TL.M;
  const evBadge = s => ({ data: U.st('st-empty', 'Data only'), video: U.st('st-complete', 'Checked on video'), more: U.st('st-progress', 'Needs more evidence') }[s] || '');
  const dismissed = () => (M.season().dismissed || []);
  const priFor = fid => M.prios().find(p => p.src && (p.src.findingId === fid || p.src.evidenceId === fid));

  function clCard(f) {
    const p = priFor(f.id), dis = dismissed().includes(f.id);
    return `<div class="fcard ${dis ? 'out' : ''}"><div class="fcard-h"><span class="k">${U.esc(f.ws)}</span>${p ? U.st('st-complete', 'Priority set') : f.toTraining ? U.st('st-progress', dis ? 'Set aside' : 'Sent to training') : U.st('st-empty', 'Not sent')}</div>
      <h3>${U.esc(f.title)} ${evBadge(f.evidenceStatus)}</h3>
      ${f.observation ? `<p><span class="lbl-obs">Observation</span> ${U.esc(f.observation)}</p>` : ''}
      ${f.toTraining ? `<p class="small"><span class="lbl-act">For training</span> ${U.esc(f.trainGroup)}, ${U.esc(f.trainWhen.toLowerCase())}${f.trainNote ? ': ' + U.esc(f.trainNote) : ''}</p>` : ''}
      <p class="small muted">${f.matches.map(m => U.esc(m.label)).join(', ') || 'No match linked'} · ${U.plural(f.clips.length, 'clip')} · ${U.plural(f.events, 'event')}</p>
      <div class="ctl" style="margin-top:auto"><button class="btn sm" data-a="clFinding" data-id="${f.id}">Open</button>${p ? `<button class="btn sm ghost" data-a="openPrio" data-id="${p.id}">See priority</button>` : `<button class="btn sm g" data-a="clToPrio" data-id="${f.id}">Make training priority</button>`}</div></div>`;
  }
  function evCard(e) {
    const p = priFor(e.id), m = e.matchId && M.match(e.matchId);
    return `<div class="fcard"><div class="fcard-h"><span class="k">${U.esc(e.kind)}${m ? ' · ' + M.rdLabel(m) + ' v ' + U.esc(m.opp) : ''} · ${U.esc(e.by)}</span>${p ? U.st('st-complete', 'Priority set') : U.st(e.status === 'Ready' ? 'st-progress' : 'st-empty', e.status)}</div>
      <h3>${U.esc(e.title || 'Untitled')}${e.confidence ? ` <span class="conf conf-${e.confidence}">${e.confidence}</span>` : ''}</h3>
      ${e.observed ? `<p><span class="lbl-obs">Observed</span> ${U.esc(e.observed)}</p>` : '<p class="uncoded">No observation written yet</p>'}
      ${e.interpretation ? `<p class="small"><span class="lbl-int">Interpretation</span> ${U.esc(e.interpretation)}</p>` : ''}
      <p class="small muted">${U.plural((e.clips || []).length, 'clip')} · for ${U.esc(M.laneName(e.group))}</p>
      <div class="ctl" style="margin-top:auto"><button class="btn sm" data-a="editEv" data-id="${e.id}">Open</button>${p ? `<button class="btn sm ghost" data-a="openPrio" data-id="${p.id}">See priority</button>` : `<button class="btn sm g" data-a="evToPrio" data-id="${e.id}">Make training priority</button>`}</div></div>`;
  }

  TL.V.evidence = function () {
    const cl = M.clubLab(), inbox = M.inbox(), own = M.evidence(), f = TL.ui.evf;
    const segs = [['inbox', 'Inbox', inbox.length], ['club', 'All Club Lab', cl.findings.length], ['own', 'Training Lab notes', own.length]];
    let body;
    if (f === 'inbox') body = inbox.length ? `<div class="fgrid">${inbox.map(clCard).join('')}</div>` : `<div class="empty"><h3>Inbox empty</h3><p>${cl.found ? 'No Club Lab findings are waiting. When an analyst ticks <b>Send to Training Lab</b> on a finding, it lands here.' : `No Club Lab season for ${U.esc(M.season().club)} ${M.season().comp} ${M.season().season} yet. In Club Lab, set up this club under Our team (or an opponent file with this club as Our team). Findings sent to training will show here.`}</p><div class="ctl"><a class="btn" href="../lab/index.html">Open Club Lab</a><button class="btn g" data-a="newEv">+ Write evidence here</button></div></div>`;
    else if (f === 'club') body = cl.findings.length ? `<p class="sub" style="margin:0 0 10px">Every Club Lab finding for this club and season. Only findings sent to training show in the inbox, but you can turn any of them into a priority.</p><div class="fgrid">${cl.findings.map(clCard).join('')}</div>` : `<div class="empty"><h3>No Club Lab findings for this club</h3><p>Findings written in Club Lab for ${U.esc(M.season().club)} show here.</p></div>`;
    else body = own.length ? `<div class="fgrid">${own.map(evCard).join('')}</div>` : `<div class="empty"><h3>No evidence written here yet</h3><p>Analysts and coaches can write evidence straight into Training Lab: from a match, the opposition, or something seen at training. Keep what you saw apart from what you think it means.</p><div class="ctl"><button class="btn g" data-a="newEv">+ Write evidence</button></div></div>`;
    return `${TL.nextBar()}<section class="card"><div class="card-h"><div><h2>Evidence</h2><p>Where training priorities come from: Club Lab findings sent to training, and evidence written here.</p></div>
      <div class="ctl"><div class="seg">${segs.map(([k, l, n]) => `<button class="${f === k ? 'on' : ''}" data-a="evf" data-v="${k}">${l} <i>${n}</i></button>`).join('')}</div><button class="btn sm g" data-a="newEv">+ Write evidence</button></div></div>
      ${body}</section>
      <section class="card sec"><div class="card-h"><div><h2>How the link works</h2></div><span class="badge2 ${cl.found ? 'new' : ''}">${cl.found ? 'Club Lab linked' : 'No Club Lab season'}</span></div>
      <ul class="defs"><li><span class="lbl-obs">1</span> In Club Lab an analyst writes a finding and ticks <b>Send to Training Lab</b>, with who it's for and what training could work on.</li><li><span class="lbl-obs">2</span> It lands in this inbox for the matching club, competition and season. Club Lab's records are only read here.</li><li><span class="lbl-obs">3</span> The coach makes it a priority (or sets it aside). Club Lab shows the priority's status on the finding.</li></ul></section>`;
  };

  Object.assign(TL.A, {
    evf(id, v) { TL.ui.evf = v; TL.render(); },
    clFinding(id) {
      const f = M.clubLab().findings.find(x => x.id === id); if (!f) return U.toast('That finding is no longer in Club Lab');
      const p = priFor(id), dis = dismissed().includes(id);
      U.openDrawer(`<div class="drawer-h"><div><span class="k">Club Lab · ${U.esc(f.ws)}</span><h2 id="drawerTitle">${U.esc(f.title)}</h2></div><button class="btn sm" data-a="closeD">Close</button></div>
        <div class="drawer-b">
          <fieldset class="fband fb-obs"><legend><span class="lbl-obs">What the data shows</span></legend>${f.observation ? `<p>${U.esc(f.observation)}</p>` : '<p class="muted">No observation written.</p>'}${f.stat ? `<p class="small">${U.esc(f.stat)}${f.n != null ? ` (n=${f.n})` : ''}</p>` : ''}<p class="small muted">${evBadge(f.evidenceStatus) || 'Evidence status not set'} · ${f.matches.map(m => U.esc(m.label)).join(', ') || 'no match linked'}</p></fieldset>
          <fieldset class="fband fb-int"><legend><span class="lbl-int">Analyst view (opinion)</span></legend>${f.interpretation ? `<p>${U.esc(f.interpretation)}</p>` : '<p class="muted">No interpretation written.</p>'}${f.question ? `<p class="small"><span class="lbl-q">Question</span> ${U.esc(f.question)}</p>` : ''}${f.confidence ? `<p class="small">${U.esc(f.confidence)} confidence</p>` : ''}</fieldset>
          <fieldset class="fband fb-train"><legend><span class="lbl-act">For training</span></legend>${f.toTraining ? `<p><b>${U.esc(f.trainGroup)}</b>, ${U.esc(f.trainWhen.toLowerCase())}</p>${f.trainNote ? `<p>${U.esc(f.trainNote)}</p>` : ''}${f.trainPlayers ? `<p class="small">Players: ${U.esc(f.trainPlayers)}</p>` : ''}` : '<p class="muted">The analyst hasn’t sent this one to training.</p>'}${f.followUp ? `<p class="small"><span class="lbl-act">Follow-up</span> ${U.esc(f.followUp)}</p>` : ''}</fieldset>
          ${f.limitations ? `<div class="warnline"><b>Limitations.</b> ${U.esc(f.limitations)}</div>` : ''}
          <h3 style="margin-top:12px">Clips (${f.clips.length})</h3>${f.clips.length ? `<ul class="notes-list">${f.clips.map(c => `<li><b>${U.mmss(c.start || 0)}</b>${U.esc(c.title)}${c.url ? ` · <a class="link" href="${U.esc(c.url)}" target="_blank" rel="noopener">match video</a>` : ''}</li>`).join('')}</ul>` : '<p class="muted">No clips linked.</p>'}
          <div class="ctl" style="margin-top:14px">${p ? `<button class="btn g" data-a="openPrio" data-id="${p.id}">See priority</button>` : `<button class="btn g" data-a="clToPrio" data-id="${id}">Make training priority</button>${f.toTraining ? `<button class="btn" data-a="dismiss" data-id="${id}">${dis ? 'Back to inbox' : 'Set aside'}</button>` : ''}`}<a class="btn ghost" href="../lab/index.html">Open in Club Lab</a></div>
          <p class="sub" style="margin-top:10px">Read from Club Lab. Edit the finding there; changes show here straight away.</p></div>`);
    },
    dismiss(id) { const s = M.season(); s.dismissed = s.dismissed || []; s.dismissed = s.dismissed.includes(id) ? s.dismissed.filter(x => x !== id) : s.dismissed.concat(id); M.save(); U.closeDrawer(); TL.render(); U.toast(s.dismissed.includes(id) ? 'Set aside. It stays under All Club Lab' : 'Back in the inbox'); },
    clToPrio(id) {
      const f = M.clubLab().findings.find(x => x.id === id); if (!f) return;
      const names = String(f.trainPlayers || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean), sq = M.squad();
      TL.prioForm({ title: f.trainNote || f.title, group: M.groupFromText(f.trainGroup), players: sq.filter(p => names.includes(p.n.toLowerCase())).map(p => p.key), why: [f.observation, f.stat].filter(Boolean).join(' '), src: { kind: 'club', findingId: f.id, title: f.title, ws: f.ws } });
    },
    evToPrio(id) { const e = M.ev(id); TL.prioForm({ title: e.title, group: e.group || 'A', why: [e.observed, e.stat].filter(Boolean).join(' '), src: { kind: 'tl', evidenceId: e.id, title: e.title } }); },
    newEv() { evForm({}); },
    editEv(id) { evForm(M.ev(id)); }
  });

  function evForm(e) {
    const fx = M.played(), w = M.week();
    const clipTxt = (e.clips || []).map(c => [c.label, c.url, c.time].filter(x => x != null && x !== '').join(' | ')).join('\n');
    U.openDrawer(`<div class="drawer-h"><div><span class="k">${e.id ? 'Training Lab evidence' : 'New evidence'}</span><h2 id="drawerTitle">${U.esc(e.title || 'Write evidence')}</h2></div><button class="btn sm" data-a="closeD">Cancel</button></div>
      <div class="drawer-b"><div class="form">
        <label class="full">Title<input id="evT" value="${U.esc(e.title || '')}" placeholder="e.g. Forward 50 contests: crumbers arriving late"></label>
        <label>Where it's from<select id="evK">${M.EV_KINDS.map(k => `<option ${k === (e.kind || 'Match') ? 'selected' : ''}>${k}</option>`).join('')}</select></label>
        <label>Match<select id="evM"><option value="">None</option>${fx.map(m => `<option value="${m.id}" ${m.id === (e.matchId || (w.prev && w.prev.match && !e.id ? w.prev.match.id : '')) ? 'selected' : ''}>${U.esc(M.rdLabel(m))} v ${U.esc(m.opp)} (${m.res})</option>`).join('')}</select></label>
        <label>Written by<select id="evB">${TL.STAFF.map(x => `<option ${x === (e.by || 'Analyst') ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
        <label>Who it's for<select id="evG">${M.laneOptions().map(([k, v]) => `<option value="${k}" ${k === (e.group || 'A') ? 'selected' : ''}>${U.esc(v)}</option>`).join('')}</select></label></div>
        <fieldset class="fband fb-obs"><legend><span class="lbl-obs">What you saw</span></legend><div class="form">
          <label class="full">Observation<textarea id="evO" placeholder="One plain sentence of what happened.">${U.esc(e.observed || '')}</textarea></label>
          <label class="full">Statistic or count<textarea id="evS" placeholder="e.g. Front position filled at 15 of 42 forward 50 contests (hand-coded).">${U.esc(e.stat || '')}</textarea></label>
          <label>Sample (n)<input id="evN" inputmode="numeric" value="${e.n == null ? '' : e.n}"></label></div></fieldset>
        <fieldset class="fband fb-int"><legend><span class="lbl-int">What you think it means (opinion)</span></legend><div class="form">
          <label class="full">Interpretation<textarea id="evI">${U.esc(e.interpretation || '')}</textarea></label>
          <label>Confidence<select id="evC">${M.CONF.map(c => `<option value="${c}" ${c === (e.confidence || '') ? 'selected' : ''}>${c || 'Not set'}</option>`).join('')}</select></label>
          <label>Status<select id="evSt">${['Draft', 'Ready'].map(c => `<option ${c === (e.status || 'Draft') ? 'selected' : ''}>${c}</option>`).join('')}</select></label></div></fieldset>
        <div class="form" style="margin-top:10px"><label class="full">Limitations<textarea id="evL" placeholder="e.g. One match, hand-coded, contest quality varied.">${U.esc(e.limitations || '')}</textarea></label>
          <label class="full">Clips (one per line: label | video link | time)<textarea id="evClips" placeholder="Q3 03:55 Lee sets front | https://… | 1h02m">${U.esc(clipTxt)}</textarea></label></div>
        <div class="ctl" style="margin-top:12px"><button class="btn g" id="evGo">${e.id ? 'Save' : 'Add evidence'}</button>${e.id ? '<button class="btn danger sm" id="evDel">Delete</button>' : ''}</div></div>`, d => {
      U.$('#evGo', d).onclick = () => {
        const t = U.val('evT'); if (!t) return U.toast('Give it a title');
        const clips = U.val('evClips').split('\n').map(l => l.split('|').map(x => x.trim())).filter(a => a[0]).map(([label, url, time]) => ({ label, url: url || '', time: time || '' }));
        const nn = parseInt(U.val('evN'), 10);
        const x = M.saveEv({ id: e.id, title: t, kind: U.$('#evK', d).value, matchId: U.$('#evM', d).value, by: U.$('#evB', d).value, group: U.$('#evG', d).value, observed: U.val('evO'), stat: U.val('evS'), n: isNaN(nn) ? null : nn, interpretation: U.val('evI'), confidence: U.$('#evC', d).value, status: U.$('#evSt', d).value, limitations: U.val('evL'), clips });
        U.closeDrawer(); TL.ui.evf = 'own'; TL.render(); U.toast(e.id ? 'Saved' : 'Evidence added', e.id || priFor(x.id) ? '' : 'Make priority', () => TL.A.evToPrio(x.id));
      };
      const del = U.$('#evDel', d); if (del) del.onclick = () => { if (!U.confirm2('ev' + e.id, 'Click delete again to remove this evidence')) return; M.removeEv(e.id); U.closeDrawer(); TL.render(); };
    });
  }
})(window.TL = window.TL || {});
