/* Video & code: one player, the coder beside it, then the events, clips and playlists for the match.
   The quarter and clock come from the video once each quarter's first bounce is marked, so every saved
   event gets the video time and the broadcast clock. Number keys pick the highlighted field's option;
   Enter saves; / tags now with details later; Space plays and pauses; T switches team; M marks the moment. */
(function (Lab) {
  'use strict';
  const U = Lab.U, M = Lab.Model, Z = Lab.Library;
  const vs = Lab.vs;
  const KEYS = '1234567890qwertyuiop'.split('');
  let ticker = null;

  /* ---------- state ---------- */
  function st() {
    vs.code = vs.code || {};
    const c = vs.code;
    if (!c.templateId || !M.template(c.templateId)) c.templateId = (M.state.templates[0] || {}).id;
    if (!c.period) c.period = 1;
    if (c.clockSec == null) c.clockSec = elapsedMode() ? 0 : qsecs();
    c.draft = c.draft || {}; c.sticky = c.sticky || {}; c.recent = c.recent || [];
    if (c.active == null) c.active = 0;
    return c;
  }
  const clockMode = () => M.clockMode(match());
  const elapsedMode = () => clockMode() !== 'countdown';
  const tpl = () => M.template(st().templateId);
  const match = () => { const w = M.ws(); return w ? Lab.curMatch(w) : null; };
  const qsecs = () => M.quarterSecs(match());
  const seq = () => tpl().fields.filter(f => !f.sticky);
  const sticky = () => tpl().fields.filter(f => f.sticky);
  const opts = f => f.type === 'zone' ? Z.ZONES : (f.options || []);
  const P = () => Lab.Player;

  /* ---------- clock: from the video when quarter starts are set, otherwise the manual clock ---------- */
  const offsets = m => ((m && M.state.videos[m.id]) || {}).offsets || {};
  /* The quarter and clock at a video time: the latest quarter that started before it. */
  function fromVideo(t) {
    const m = match(); if (!m || t == null) return null;
    const off = offsets(m), qs = Object.keys(off).map(Number).filter(q => off[q] != null && off[q] <= t + 0.05);
    if (!qs.length) return null;
    const q = qs.reduce((a, b) => off[b] > off[a] ? b : a), el = t - off[q];
    return { period: q, el, clockSec: elapsedMode() ? el : Math.max(0, qsecs() - el) };
  }
  const synced = () => fromVideo(P().time());
  function manualNow() { const c = st(); if (!c.runningSince) return c.clockSec; const d = (Date.now() - c.runningSince) / 1000; return elapsedMode() ? c.clockSec + d : Math.max(0, c.clockSec - d); }
  /* What a saved event gets: quarter, clock and video time, all from the same moment. */
  function moment() {
    const t = P().time(), s = fromVideo(t);
    return s ? { period: s.period, clock: U.fmtClock(s.clockSec), video: t, fromVideo: true } : { period: st().period, clock: U.fmtClock(manualNow()), video: t, fromVideo: false };
  }
  function toggleClock() { const c = st(); if (c.runningSince) { c.clockSec = manualNow(); c.runningSince = null; } else c.runningSince = Date.now(); paint(); }
  function quarterStarts(q) {
    const m = match(), t = P().time(); if (!m || t == null) { U.toast('Load the match video first', 'warn'); return; }
    M.setVideo(m.id, { offsets: Object.assign({}, offsets(m), { [q]: t }) });
    U.toast(`Q${q} starts at ${U.fmtVideoTime(t)} in the video. The clock now follows the video.`);
  }
  /* Type the clock shown on the broadcast: the quarter start moves so our clock matches it from here. */
  function setClockTo(str) {
    const m = match(), t = P().time(), sec = U.parseClock(str), s = fromVideo(t);
    if (sec == null) { U.toast('Clock must be mm:ss', 'warn'); return; }
    if (!s) { U.toast('Set the quarter start first', 'warn'); return; }
    const el = elapsedMode() ? sec : qsecs() - sec;
    M.setVideo(m.id, { offsets: Object.assign({}, offsets(m), { [s.period]: Math.max(0, t - el) }) });
    U.toast(`Clock set to ${U.fmtClock(sec)} in Q${s.period}`);
  }
  function paint() {
    const s = synced(), ce = document.getElementById('vcClock');
    if (ce) ce.textContent = s ? `Q${s.period} ${U.fmtClock(s.clockSec)}` : '';
    const el = document.getElementById('clockIn');
    if (el) { if (document.activeElement !== el) el.value = U.fmtClock(manualNow()); el.classList.toggle('run', !!st().runningSince); }
    const b = document.getElementById('clockBtn'); if (b) b.textContent = st().runningSince ? 'Stop clock' : 'Start clock';
    const t = document.getElementById('vidNow'); if (t) t.textContent = U.fmtVideoTime(P().time() || 0);
    const pb = document.getElementById('vPlay'); if (pb) pb.textContent = P().paused ? '▶ Play' : '❚❚ Pause';
  }
  P().on(paint);

  /* ---------- draft ---------- */
  function set(key, val) { const c = st(); const f = tpl().fields.find(x => x.key === key); if (f && f.sticky) c.sticky[key] = val; else c.draft[key] = val; }
  function get(key) { const c = st(); return c.draft[key] != null ? c.draft[key] : c.sticky[key]; }
  function advance() { const fs = seq(), c = st(); for (let i = c.active + 1; i < fs.length; i++) { const v = get(fs[i].key); if (v == null || v === '') { c.active = i; return; } } c.active = Math.min(c.active + 1, fs.length - 1); }
  function clear() { const c = st(); c.draft = {}; c.mark = null; c.active = 0; c.editId = null; }
  function teamFor(f) { const m = match(), c = st(); if (!m) return ''; const t = c.team || m.home; return f.side === 'against' ? M.opponentIn(m, t) : f.side === 'any' ? '' : t; }

  /* quick: save now with whatever is filled in (details later). */
  function save(quick) {
    const c = st(), t = tpl(), m = match();
    if (!m) { U.toast('Choose or add a match first', 'warn'); return; }
    document.querySelectorAll('[data-fk]').forEach(inp => set(inp.dataset.fk, inp.value));
    const miss = t.fields.filter(f => f.required && (get(f.key) == null || get(f.key) === ''));
    if (miss.length && !quick) { U.toast(miss[0].label + ' is required. Press / to tag it now and fill it in later.', 'warn'); return; }
    const team = c.team || m.home, v = {}; let added = 0;
    t.fields.forEach(f => {
      let x = get(f.key);
      if (x == null || x === '') return;
      if (f.type === 'player') {
        const tm = f.side === 'against' ? M.opponentIn(m, team) : f.side === 'any' ? '' : team;
        const within = tm ? Lab.matchSquad(m, tm) : Lab.matchSquad(m, m.home).concat(Lab.matchSquad(m, m.away));
        let id = M.player(x) ? x : M.findPlayer(tm, x, within);
        if (!id && tm) { id = M.addPlayer({ team: tm, name: String(x).replace(/^#?\d+\s+/, '') || String(x), number: (String(x).match(/^#?(\d+)/) || [])[1] || '' }, true).id; added++; }
        x = id || x;
      }
      if (['number', 'margin', 'chain'].includes(f.type)) x = isNaN(parseFloat(x)) ? x : parseFloat(x);
      v[f.key] = x;
    });
    const notes = v.notes || ''; delete v.notes;
    if (c.editId && M.event(c.editId)) {
      const id = c.editId;
      M.updateEvent(id, { team, v, notes, quick: !!(quick && miss.length) });
      clear(); U.toast('Event updated'); return;
    }
    const mo = c.mark || moment();
    const e = M.addEvent({ matchId: m.id, templateId: t.id, team, period: mo.period, clock: mo.clock, v, notes, quick: !!(quick && miss.length), video: mo.video != null ? { time: mo.video, status: 'confirmed' } : null }, true);
    c.recent.unshift(e.id);
    clear();
    M.emit('events');
    U.toast(`Saved Q${e.period} ${e.clock}${e.video ? ' · video ' + U.fmtVideoTime(e.video.time) : ' · no video time'}${quick && miss.length ? ' · details to fill in' : ''}${added ? ` · ${added} new name${added > 1 ? 's' : ''} added to the player lists` : ''}`);
  }
  function edit(id) {
    const e = M.event(id), c = st(); if (!e) return;
    if (e.templateId !== c.templateId) { c.templateId = e.templateId; c.sticky = {}; }
    c.editId = id; c.team = e.team; c.draft = Object.assign({}, e.v, e.notes ? { notes: e.notes } : {}); c.active = 0;
    const tp = M.template(e.templateId); (tp ? tp.fields : []).filter(f => f.sticky).forEach(f => { if (e.v[f.key] != null) c.sticky[f.key] = e.v[f.key]; });
    const t = Lab.eventTarget(e); if (t) Lab.seekMatch(e.matchId, Math.max(0, t.t - 3));
    Lab.render(); const p = document.getElementById('vcCode'); if (p) p.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function undo() { const c = st(); const id = c.recent[0]; const e = id && M.event(id); if (!e) return; if (confirm(`Remove the last event (Q${e.period} ${e.clock})?`)) { c.recent.shift(); M.removeEvent(id); } }
  function mark() { const c = st(); c.mark = moment(); U.toast(`Marked Q${c.mark.period} ${c.mark.clock}${c.mark.video != null ? ' · video ' + U.fmtVideoTime(c.mark.video) : ''}`); Lab.render(); }
  /* Next chain number: one more than the highest used in this match and template, or the current value. */
  function nextChain() {
    const f = tpl().fields.find(x => x.type === 'chain'), m = match(); if (!f || !m) return;
    const used = M.state.events.filter(e => e.matchId === m.id && e.templateId === tpl().id).map(e => parseFloat(e.v[f.key])).filter(n => !isNaN(n));
    const cur = parseFloat(get(f.key)), top = Math.max(0, ...used, isNaN(cur) ? 0 : cur);
    set(f.key, String(top + 1)); U.toast(`Chain ${top + 1}`); Lab.render();
  }
  function switchTeam() { const m = match(); if (!m) return; const c = st(); c.team = (c.team || m.home) === m.home ? m.away : m.home; Lab.render(); }

  document.addEventListener('keydown', ev => {
    if (Lab.tab() !== 'code' || Lab.drawerOpen() || document.querySelector('.reel,.present') || !tpl()) return;
    const t = ev.target, inText = t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName), c = st();
    if ((ev.ctrlKey || ev.metaKey) && ev.key === 'Enter') { ev.preventDefault(); save(); return; }
    if (inText) {
      if (ev.key === 'Enter' && t.tagName === 'INPUT' && t.dataset.fk) { ev.preventDefault(); set(t.dataset.fk, t.value); const i = seq().findIndex(f => f.key === t.dataset.fk); if (i >= 0) { c.active = i; advance(); } t.blur(); Lab.render(); }
      else if (ev.key === 'Escape') t.blur();
      return;
    }
    if (ev.altKey || ev.ctrlKey || ev.metaKey) { if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z') { ev.preventDefault(); undo(); } return; }
    const fs = seq(), f = fs[c.active];
    const k = ev.key.toLowerCase();
    if (ev.key === 'Enter') { ev.preventDefault(); save(); return; }
    if (ev.key === '/') { ev.preventDefault(); save(true); return; }
    if (ev.key === 'Escape') { clear(); Lab.render(); return; }
    if (ev.key === ' ') { ev.preventDefault(); if (!P().toggle()) toggleClock(); return; }
    if (ev.key === ',' || ev.key === '<') { ev.preventDefault(); P().nudge(ev.shiftKey ? -1 : -5); return; }
    if (ev.key === '.' || ev.key === '>') { ev.preventDefault(); P().nudge(ev.shiftKey ? 1 : 5); return; }
    if (ev.key === 'ArrowDown') { ev.preventDefault(); c.active = Math.min(fs.length - 1, c.active + 1); Lab.render(); return; }
    if (ev.key === 'ArrowUp') { ev.preventDefault(); c.active = Math.max(0, c.active - 1); Lab.render(); return; }
    if (ev.key === 'Backspace' && f) { ev.preventDefault(); delete c.draft[f.key]; Lab.render(); return; }
    const choiceLike = f && (f.type === 'choice' || f.type === 'zone');
    const usesLetters = choiceLike && opts(f).length > 10;
    if (k === 't' && !usesLetters) { switchTeam(); return; }
    if (k === 'm' && !usesLetters) { mark(); return; }
    if (k === 'n' && tpl().fields.some(x => x.type === 'chain')) { ev.preventDefault(); nextChain(); return; }
    if (choiceLike) { const i = KEYS.indexOf(k); if (i >= 0 && i < opts(f).length) { ev.preventDefault(); set(f.key, opts(f)[i]); advance(); Lab.render(); return; } }
    if (f && !choiceLike && /^[\w\-.#]$/.test(ev.key)) { const inp = document.querySelector(`[data-fk="${f.key}"]`); if (inp) inp.focus(); }
  });

  function newMatch() { const w = M.ws(); Lab.openMatchForm(null, w ? { home: w.focus, competition: w.competition, season: w.season } : {}); }

  function row(f, i, isSeq) {
    const c = st(), v = get(f.key), active = isSeq && i === c.active, filled = v != null && v !== '';
    let ctl;
    if (f.type === 'choice' || f.type === 'zone') {
      const m = match(), team = c.team || (m && m.home);
      const lab = o => o === 'Team' ? team || o : o === 'Opposition' && m ? M.opponentIn(m, team) || o : o;
      ctl = f.type === 'zone'
        ? `<div class="zgrid">${Z.ZONES.map((o, j) => `<button type="button" class="opt z${v === o ? ' on' : ''}" data-set="${U.esc(f.key)}" data-val="${U.esc(o)}" title="${U.esc(o)}">${active ? `<kbd>${KEYS[j]}</kbd>` : ''}${U.esc(o.replace(' · ', ' '))}</button>`).join('')}</div>`
        : `<div class="opts">${opts(f).map((o, j) => `<button type="button" class="opt${v === o ? ' on' : ''}" data-set="${U.esc(f.key)}" data-val="${U.esc(o)}">${active && KEYS[j] ? `<kbd>${KEYS[j]}</kbd>` : ''}${U.esc(lab(o))}</button>`).join('')}</div>`;
    } else if (f.long) {
      ctl = `<textarea data-fk="${f.key}" rows="2">${U.esc(v || '')}</textarea>`;
    } else if (f.type === 'player') {
      const m0 = match(), tm = teamFor(f), ros = tm ? Lab.matchSquad(m0, tm) : m0 ? Lab.matchSquad(m0, m0.home).concat(Lab.matchSquad(m0, m0.away)) : [];
      const shown = v && M.player(v) ? (M.player(v).number ? M.player(v).number + ' ' : '') + M.player(v).name : (v || '');
      ctl = `<input data-fk="${f.key}" list="pl_${f.key}" value="${U.esc(shown)}" placeholder="${U.esc(tm ? tm + ': number or name' : 'number or name')}"><datalist id="pl_${f.key}">${ros.map(p => `<option value="${U.esc((p.number ? p.number + ' ' : '') + p.name)}">`).join('')}</datalist>`;
    } else {
      ctl = `<input data-fk="${f.key}" value="${U.esc(v == null ? '' : v)}" ${['number', 'margin', 'chain'].includes(f.type) ? 'inputmode="numeric"' : ''} placeholder="${f.type === 'margin' ? 'e.g. -12' : f.type === 'chain' ? 'chain no.' : ''}">${f.type === 'chain' ? `<button type="button" class="btn sm" data-nextchain title="Start the next chain (N)">Next chain <kbd>N</kbd></button>` : ''}`;
    }
    if (f.type === 'chain') ctl = `<div class="chain-in">${ctl}</div>`;
    return `<div class="cf${active ? ' active' : ''}${filled ? ' filled' : ''}" data-row="${isSeq ? i : ''}"><span class="cf-l">${U.esc(f.label)}${f.required ? ' *' : ''}${f.type === 'player' && f.side ? `<em>${f.side === 'against' ? 'opposition' : f.side === 'any' ? 'either team' : 'coded team'}</em>` : ''}</span>${ctl}</div>`;
  }

  /* ---------- the video panel ---------- */
  function videoPanel(m) {
    const src = P().source(m.id), v = M.state.videos[m.id] || { url: '', offsets: {} }, off = v.offsets || {};
    const file = src && src.kind === 'file';
    const s = file ? synced() : null, nextQ = [1, 2, 3, 4].find(q => off[q] == null) || 0;
    let player;
    if (file) player = `<div class="vid-wrap vslot" data-vslot></div>`;
    else if (src && src.kind === 'yt') { const ys = vs.ytStart && vs.ytStart.id === m.id ? vs.ytStart : null; player = `<div class="vid-wrap" style="padding:0"><iframe id="yt" src="https://www.youtube-nocookie.com/embed/${src.id}?rel=0${ys ? `&autoplay=1&start=${Math.floor(ys.t)}${ys.end ? '&end=' + Math.ceil(ys.end) : ''}` : ''}" title="Match video" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe></div><p class="sub">YouTube can play and jump, but the Lab can't read its time, so coded events won't get a video time. For coding, play the match file from this computer.</p>`; }
    else if (src) player = `<div class="vid-wrap"><div>Linked: <a style="color:#fff" href="${U.esc(src.src)}" target="_blank" rel="noopener">${U.esc(src.src)}</a><br>This link can't play here. For coding, play the match file from this computer.</div></div>`;
    else player = `<div class="vid-wrap vid-empty"><div><b>No video for this match yet</b><p>Play the match file from this computer. It's never uploaded and stays linked for this session.</p><label class="btn g" for="vFile2" style="cursor:pointer">Play a local file…</label>${v.fileName ? `<p class="small">Last file: ${U.esc(v.fileName)}</p>` : ''}</div></div>`;
    return `<section class="card vc-video">
      ${player}
      ${file ? `<div class="vc-trans">
          <button class="btn sm" data-nudge="-5" title="Back 5 seconds (,)">« 5s</button><button class="btn sm g" id="vPlay">${P().paused ? '▶ Play' : '❚❚ Pause'}</button><button class="btn sm" data-nudge="5" title="Forward 5 seconds (.)">5s »</button>
          <select id="vRate" class="mini" aria-label="Speed">${[0.25, 0.5, 1, 1.5, 2].map(r => `<option value="${r}" ${P().rate === r ? 'selected' : ''}>${r}×</option>`).join('')}</select>
          <span class="vc-sep"></span><button class="btn sm" id="kIn">Set in</button><button class="btn sm" id="kOut">Set out &amp; clip</button><span class="muted small" id="kPend">${vs.clipIn != null && vs.clipInMatch === m.id ? 'In ' + U.fmtVideoTime(vs.clipIn) : ''}</span>
          <span class="vc-sep"></span><span class="mono small">Video <span id="vidNow">0:00</span></span></div>
        <div class="vc-clock-row ${s ? 'on' : ''}">
          ${s ? `<div><span class="k">Match clock (from video${clockMode() === 'elapsed' ? ', drifts at stoppages' : ''})</span><b class="vc-clock" id="vcClock">Q${s.period} ${U.fmtClock(s.clockSec)}</b></div>
            <label class="vc-set">Broadcast shows<input id="vcSet" placeholder="${U.fmtClock(s.clockSec)}" aria-label="Type the clock shown on the broadcast"></label>`
          : `<div><span class="k">Match clock</span><p class="small" style="margin:0">Press <b>Q1 starts here</b> at the first bounce. The quarter and clock then come from the video.</p></div>`}
          <div class="ctl">${[1, 2, 3, 4].map(q => `<button class="btn sm${q === nextQ ? ' g' : ''}" data-qstart="${q}" title="${off[q] != null ? `Q${q} starts at ${U.fmtVideoTime(off[q])}. Press to move it to now.` : `Mark the Q${q} first bounce here`}">Q${q} ${off[q] != null ? '✓' : 'starts here'}</button>`).join('')}</div>
        </div>` : ''}
      <details class="vc-more"><summary>${src ? U.esc(src.label) : 'Video link'} · quarter start times</summary>
        <div class="ctl" style="margin:8px 0"><label class="btn sm" for="vFile" style="cursor:pointer">Play a local file…</label></div>
        <div class="form"><label class="full">Video link (direct .mp4/.webm, YouTube, or where the file is kept)<input id="vUrl" value="${U.esc(v.url || '')}"></label></div><div class="ctl" style="margin-top:6px"><button class="btn sm" id="vSave">Save link</button></div>
        <p class="sub" style="margin-top:8px">Video time of each quarter's first bounce (h:mm:ss).</p>
        <div class="offs">${[1, 2, 3, 4].map(q => `<label>Q${q}<input data-off="${q}" value="${off[q] != null ? U.fmtVideoTime(off[q]) : ''}" placeholder="h:mm:ss"></label>`).join('')}</div>
        <div class="ctl" style="margin-top:8px"><button class="btn sm" id="offSave">Save quarter times</button><label class="small">This match’s clock<select id="clkMode2" class="mini">${Object.entries(M.CLOCKS).map(([k, l]) => `<option value="${k}" ${clockMode() === k ? 'selected' : ''}>${U.esc(l)}</option>`).join('')}</select></label></div>
      </details>
      <input type="file" id="vFile" accept="video/*" class="hidden"><input type="file" id="vFile2" accept="video/*" class="hidden">
    </section>`;
  }

  /* ---------- events in this match ---------- */
  const EVCOL = 'Q,Clock,Video,Event,Team,Details'.split(',');
  function eventsSection(m, w) {
    const c = st(), order = vs.evOrder === 'match' ? 'match' : 'new';
    const key = e => { const t = Lab.eventTarget(e); return t ? t.t : e.period * 1e5 + (Lab.Analysis.derive(e).el ?? 0); };
    const evs = M.state.events.filter(e => e.matchId === m.id).sort((a, b) => order === 'new' ? key(b) - key(a) || (b.createdAt > a.createdAt ? 1 : -1) : key(a) - key(b));
    const file = (P().source(m.id) || {}).kind === 'file';
    const sum = e => { const tp = M.template(e.templateId); return tp ? tp.fields.filter(f => f.type !== 'text' && e.v[f.key] != null && e.v[f.key] !== '').slice(0, 4).map(f => f.type === 'player' ? M.playerName(e.v[f.key]) : e.v[f.key]).join(' · ') : ''; };
    return `<section class="sec card" id="evSec"><div class="card-h"><div><h2>Coded in this match (${evs.length})</h2><p>${evs.filter(e => e.video && e.video.time != null).length} with a video time. Click a row to edit it in the coder.</p></div>
      <div class="ctl"><span class="seg" role="group" aria-label="Order">${[['new', 'Newest first'], ['match', 'Match order']].map(([k, l]) => `<button class="${order === k ? 'on' : ''}" data-evord="${k}">${l}</button>`).join('')}</span></div></div>
      ${evs.length ? `<div class="tw" style="max-height:460px;overflow:auto"><table class="compact"><thead><tr>${EVCOL.map((h, i) => `<th class="${i > 2 ? 'l' : ''}">${h}</th>`).join('')}<th class="l"></th></tr></thead><tbody>
      ${evs.map(e => { const t = Lab.eventTarget(e), tp = M.template(e.templateId); return `<tr class="click${c.editId === e.id || vs.videoEvent === e.id ? ' sel' : ''}" data-edit="${e.id}"><td>${e.period}</td><td>${U.esc(e.clock)}</td><td>${t ? `${U.fmtVideoTime(t.t)}${t.kind === 'estimated' ? ' <span class="badge2" data-tip="Estimated from the quarter start">est</span>' : ''}` : '<span class="muted">–</span>'}</td><td class="l">${U.esc(tp ? tp.name : 'Event')}</td><td class="l">${U.esc(e.team)}</td><td class="l" style="white-space:normal;font-size:12.5px">${e.quick ? '<span class="st st-progress">Details to fill in</span> ' : ''}${U.esc(sum(e))}</td>
        <td class="l nowrap"><button class="btn sm" data-jump="${e.id}" ${t ? '' : 'disabled'}>Watch</button> <button class="btn sm" data-mk="${e.id}" ${t ? '' : 'disabled'}>Clip</button>${t && t.kind === 'estimated' && file ? ` <button class="btn sm" data-conf="${e.id}" title="Use the current video time">Set time to now</button>` : ''} <button class="btn sm" data-efd="${e.id}" title="Add to a finding">+ Finding</button></td></tr>`; }).join('')}
      </tbody></table></div>` : '<p class="muted">Nothing coded in this match yet.</p>'}
    </section>`;
  }

  /* ---------- template editor ---------- */
  const TYPES = [['choice', 'Choice (buttons)'], ['player', 'Player'], ['zone', 'Ground zone'], ['number', 'Number'], ['margin', 'Margin (score state)'], ['chain', 'Chain number (for sequences)'], ['text', 'Text']];
  function editTemplate(t) {
    const draft = JSON.parse(JSON.stringify(t));
    const draw = d => {
      U.$('#tfRows', d).innerHTML = draft.fields.map((f, i) => `<div class="tf"><div class="form">
          <label>Field<input data-fi="${i}" data-p="label" value="${U.esc(f.label)}"></label>
          <label>Type<select data-fi="${i}" data-p="type">${TYPES.map(([v, l]) => `<option value="${v}" ${f.type === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
          ${f.type === 'choice' ? `<label class="full">Options, comma separated (keys 1–9, 0, then q–p)<input data-fi="${i}" data-p="options" value="${U.esc((f.options || []).join(', '))}"></label>` : ''}
          ${f.type === 'player' ? `<label>Which team<select data-fi="${i}" data-p="side">${[['for', 'Team being coded'], ['against', 'Their opposition'], ['any', 'Either']].map(([v, l]) => `<option value="${v}" ${(f.side || 'for') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>` : ''}
        </div><div class="ctl" style="margin-top:6px"><label class="cb"><input type="checkbox" data-fi="${i}" data-p="sticky" ${f.sticky ? 'checked' : ''}> Carries over</label><label class="cb"><input type="checkbox" data-fi="${i}" data-p="required" ${f.required ? 'checked' : ''}> Required</label>${f.type === 'text' ? `<label class="cb"><input type="checkbox" data-fi="${i}" data-p="long" ${f.long ? 'checked' : ''}> Long text</label>` : ''}
          <span style="margin-left:auto"></span><button class="btn sm" data-mv="${i}:-1" ${i ? '' : 'disabled'}>↑</button><button class="btn sm" data-mv="${i}:1" ${i < draft.fields.length - 1 ? '' : 'disabled'}>↓</button><button class="btn sm danger" data-rm="${i}">Remove</button></div></div>`).join('');
      U.$$('[data-fi]', d).forEach(inp => inp.onchange = () => {
        const f = draft.fields[+inp.dataset.fi], p = inp.dataset.p;
        if (inp.type === 'checkbox') f[p] = inp.checked;
        else if (p === 'options') f.options = inp.value.split(',').map(x => x.trim()).filter(Boolean);
        else { f[p] = inp.value; if (p === 'type') { if (inp.value === 'choice' && !f.options) f.options = ['Yes', 'No']; if (inp.value === 'player' && !f.side) f.side = 'for'; draw(d); } }
      });
      U.$$('[data-mv]', d).forEach(b => b.onclick = () => { const [i, dir] = b.dataset.mv.split(':').map(Number); [draft.fields[i], draft.fields[i + dir]] = [draft.fields[i + dir], draft.fields[i]]; draw(d); });
      U.$$('[data-rm]', d).forEach(b => b.onclick = () => { draft.fields.splice(+b.dataset.rm, 1); draw(d); });
    };
    const used = M.state.events.filter(e => e.templateId === draft.id).length;
    Lab.openDrawer(`<div class="drawer-h"><div><span class="k">Coding template</span><h2 id="drawerTitle">${U.esc(draft.name)}</h2></div><button class="btn sm" data-close>Cancel</button></div>
      <div class="drawer-b"><div class="form"><label>Name<input id="tName" value="${U.esc(draft.name)}"></label><label>Phase of play<input id="tPhase" value="${U.esc(draft.phase || '')}" placeholder="e.g. Stoppages"></label>
        <label>One event is a…<input id="tUnit" value="${U.esc(draft.unit || 'event')}"></label><label class="full">Definitions for coders<textarea id="tDesc">${U.esc(draft.description || '')}</textarea></label></div>
        <p class="sub" style="margin:10px 0">Every event also records match, team, quarter, clock, tags, notes and video time.</p>
        <div id="tfRows"></div>
        <div class="ctl" style="margin-top:8px"><button class="btn" id="tfAdd">+ Add field</button><span style="margin-left:auto"></span><button class="btn g" id="tSave">Save template</button></div>
        ${used ? `<p class="warnline">${used} events use this template. Renaming an option does not change values already coded.</p>` : ''}</div>`, d => {
      draw(d);
      U.$('#tfAdd', d).onclick = () => { draft.fields.push({ key: '', label: 'New field', type: 'choice', options: ['Yes', 'No'] }); draw(d); };
      U.$('#tSave', d).onclick = () => {
        draft.name = U.$('#tName', d).value.trim() || 'Untitled template'; draft.phase = U.$('#tPhase', d).value.trim(); draft.unit = U.$('#tUnit', d).value.trim() || 'event'; draft.description = U.$('#tDesc', d).value.trim();
        const keys = new Set();
        draft.fields.forEach(f => { if (!f.key) { let k = U.norm(f.label) || 'field'; if (/^\d/.test(k)) k = 'f' + k; while (keys.has(k) || draft.fields.some(o => o !== f && o.key === k)) k += 'x'; f.key = k; } keys.add(f.key); });
        M.saveTemplate(draft); Lab.closeDrawer(); U.toast('Template saved');
      };
    });
  }
  Lab.editTemplate = editTemplate;

  Lab.Views.code = {
    render(el, { ws }) {
      const c = st(), t = tpl(), w = ws;
      if (!t) { el.innerHTML = `<div class="empty"><h3>No coding templates</h3><p>Restore the starter templates or create your own.</p><button class="btn g" id="restore">Restore starter templates</button></div>`; U.$('#restore', el).onclick = () => M.restoreStarters(); return; }
      const all = M.wsAllMatches(w), m = match();
      if (m && c.matchId !== m.id) { c.matchId = m.id; c.team = M.involves(m, w.focus) ? w.focus : m.home; c.recent = []; c.mark = null; c.editId = null; }
      if (m && c.team !== m.home && c.team !== m.away) c.team = w.focus;
      if (m) P().load(m.id);
      const fs = seq(); if (c.active >= fs.length) c.active = 0;
      const phases = U.groupBy(M.state.templates, x => x.phase || 'Custom');
      const s = m ? synced() : null, editing = c.editId && M.event(c.editId);
      if (!m) {
        el.innerHTML = `<div class="empty"><h3>Add ${U.esc(w.focus)}'s games first</h3><p>${all.length ? '' : 'No games in this season yet. '}Load them from the season results, or add one by hand.</p><div class="ctl" style="justify-content:center"><button class="btn g" id="cPack">+ Add from season results</button><button class="btn" id="cNewM2">+ Add match</button></div></div>`;
        U.$('#cPack', el).onclick = () => Lab.openPackPicker(); U.$('#cNewM2', el).onclick = newMatch; return;
      }
      el.innerHTML = `
      <section class="card vc-top"><div class="cbar">
        <div class="f"><label class="k" for="cMatch">Match</label><div class="ctl"><select id="cMatch">${all.slice().reverse().map(x => `<option value="${x.id}" ${x.id === m.id ? 'selected' : ''}>${U.esc(M.matchLabel(x, w.focus))}${Lab.localVideos[x.id] || (M.state.videos[x.id] || {}).url ? ' ▶' : ''}</option>`).join('')}</select><button class="btn sm" id="cNewM">+ Match</button></div></div>
        <div class="f"><label class="k">Coding for <kbd>T</kbd></label><div class="qbtns team">${[m.home, m.away].map(x => `<button type="button" data-team="${U.esc(x)}" class="${c.team === x ? 'on' : ''}">${U.esc(x)}</button>`).join('')}</div></div>
        <div class="f"><label class="k" for="cTpl">Template</label><div class="ctl"><select id="cTpl">${[...phases.entries()].map(([p, list]) => `<optgroup label="${U.esc(p)}">${list.map(x => `<option value="${x.id}" ${x.id === t.id ? 'selected' : ''}>${U.esc(x.name)}</option>`).join('')}</optgroup>`).join('')}</select><button class="btn sm" id="cEditT">Edit template</button></div></div>
      </div></section>
      <div class="vc-grid">
        ${videoPanel(m)}
        <section class="card vc-code" id="vcCode">
          <div class="card-h"><div><h2>${editing ? 'Edit event' : `Code ${U.esc(t.unit || 'event')}s`}</h2><p>${U.esc(t.description || '')}</p></div></div>
          ${editing ? `<p class="warnline okline">Editing Q${editing.period} ${U.esc(editing.clock)}${editing.video ? ' · video ' + U.fmtVideoTime(editing.video.time) : ''}. Save keeps its time. <button class="link" id="cEditX">Stop editing</button></p>` : ''}
          ${s || editing ? '' : `<div class="cbar cbar-tight"><div class="f"><label class="k">Quarter</label><div class="qbtns">${[1, 2, 3, 4, 5].map(q => `<button type="button" data-q="${q}" class="${c.period === q ? 'on' : ''}" ${q === 5 ? 'title="Extra time"' : ''}>${q === 5 ? 'ET' : 'Q' + q}</button>`).join('')}</div></div>
            <div class="f"><label class="k" for="clockIn">Clock (${clockMode() === 'running' ? 'running, never stops' : clockMode() === 'elapsed' ? 'counts up' : 'time left'}) <button class="link" id="clkWhich" type="button">change</button></label><div class="ctl"><input id="clockIn" class="clock" value="${U.fmtClock(manualNow())}"><button class="btn sm" id="clockBtn">${c.runningSince ? 'Stop clock' : 'Start clock'}</button></div></div></div>`}
          ${c.mark && !editing ? `<p class="warnline okline">Marked Q${c.mark.period} ${U.esc(c.mark.clock)}${c.mark.video != null ? ' · video ' + U.fmtVideoTime(c.mark.video) : ''}. <button class="link" id="unmark">Clear</button></p>` : ''}
          <div style="margin-top:10px">${fs.map((f, i) => row(f, i, true)).join('')}</div>
          ${sticky().length ? `<details class="sticky-grp" ${(vs.stickyOpen != null ? vs.stickyOpen : sticky().some(f => !get(f.key))) ? 'open' : ''} id="stickyD"><summary>Carries over between events (${sticky().filter(f => get(f.key)).length}/${sticky().length} set)${sticky().some(f => get(f.key)) ? ': ' + U.esc(sticky().map(f => get(f.key)).filter(Boolean).map(x => M.playerName(x)).join(', ')) : ''}</summary>${sticky().map(f => row(f, -1, false)).join('')}</details>` : ''}
          <div class="ctl" style="margin-top:12px"><button class="btn g" id="cSave">${editing ? 'Save changes' : 'Save event'} <kbd class="inv">Enter</kbd></button>${editing ? '' : '<button class="btn" id="cQuick" title="Save now with what you have, fill in the rest later">Tag now <kbd>/</kbd></button>'}<button class="btn" id="cClear">Clear <kbd>Esc</kbd></button>${editing ? '' : '<button class="btn" id="cMark">Mark <kbd>M</kbd></button>'}<button class="btn" id="cUndo" ${c.recent.length ? '' : 'disabled'}>Undo last</button></div>
          <details class="keys-d"><summary>Keyboard shortcuts</summary><div class="keys"><span><kbd>1</kbd>–<kbd>9</kbd> pick and move on</span><span><kbd>↑</kbd><kbd>↓</kbd> fields</span><span><kbd>Enter</kbd> save</span><span><kbd>/</kbd> tag now, details later</span><span><kbd>Space</kbd> play / pause</span><span><kbd>,</kbd> <kbd>.</kbd> back / forward 5s (Shift: 1s)</span><span><kbd>T</kbd> switch team</span><span><kbd>M</kbd> mark the moment</span><span><kbd>Backspace</kbd> clear field</span>${t.fields.some(x => x.type === 'chain') ? '<span><kbd>N</kbd> next chain</span>' : ''}<span><kbd>Ctrl</kbd>+<kbd>Z</kbd> undo</span></div></details>
        </section>
      </div>
      ${eventsSection(m, w)}
      ${Lab.clipSections(w)}
      <details class="sec card"><summary><b>Manage templates</b> <span class="muted">(${M.state.templates.length})</span></summary><div class="card-h" style="margin-top:10px"><div><p>One template per thing you code. Edit, duplicate or build your own.</p></div><div class="ctl"><button class="btn" id="tNew">+ New template</button><button class="btn sm" id="tRestore">Restore starters</button></div></div>
        <div class="tw"><table class="compact"><thead><tr><th class="l">Phase</th><th class="l">Template</th><th class="l">Fields</th><th>Events</th><th></th></tr></thead><tbody>
        ${M.state.templates.map(x => `<tr><td class="l">${U.esc(x.phase || 'Custom')}</td><td class="l"><b>${U.esc(x.name)}</b></td><td class="l wrap" style="font-size:12px;max-width:520px">${x.fields.map(f => U.esc(f.label)).join(' · ')}</td><td>${M.state.events.filter(e => e.templateId === x.id).length}</td>
          <td class="l"><button class="btn sm" data-tuse="${x.id}">Code</button> <button class="btn sm" data-tedit="${x.id}">Edit</button> <button class="btn sm" data-tdup="${x.id}">Duplicate</button> <button class="btn sm danger" data-tdel="${x.id}">Delete</button></td></tr>`).join('')}
        </tbody></table></div></details>`;

      /* match, team, template */
      U.$('#cMatch', el).onchange = e => { Lab.setCurMatch(w, e.target.value); vs.clipIn = null; Lab.render(); };
      U.$('#cNewM', el).onclick = newMatch;
      U.$$('[data-team]', el).forEach(b => b.onclick = () => { c.team = b.dataset.team; Lab.render(); });
      U.$('#cTpl', el).onchange = e => { c.templateId = e.target.value; c.draft = {}; c.sticky = {}; c.active = 0; c.editId = null; Lab.render(); };
      U.$('#cEditT', el).onclick = () => editTemplate(t);
      /* video */
      const vfile = e => { const f = e.target.files[0]; if (!f) return; P().attach(m.id, f); };
      U.$('#vFile', el).onchange = vfile; U.$('#vFile2', el).onchange = vfile;
      const vp = U.$('#vPlay', el); if (vp) vp.onclick = () => { P().toggle(); };
      U.$$('[data-nudge]', el).forEach(b => b.onclick = () => P().nudge(+b.dataset.nudge));
      const vr = U.$('#vRate', el); if (vr) vr.onchange = () => P().rate(+vr.value);
      U.$$('[data-qstart]', el).forEach(b => b.onclick = () => quarterStarts(+b.dataset.qstart));
      const vset = U.$('#vcSet', el); if (vset) vset.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); setClockTo(vset.value); } };
      if (vset) vset.onchange = () => { if (vset.value.trim()) setClockTo(vset.value); };
      U.$('#vSave', el).onclick = () => { M.setVideo(m.id, { url: U.$('#vUrl', el).value.trim() }); U.toast('Link saved'); };
      U.$('#offSave', el).onclick = () => { const o = {}; let bad = false; U.$$('[data-off]', el).forEach(i => { const x = U.parseVideoTime(i.value); if (i.value.trim() && x == null) bad = true; if (x != null) o[i.dataset.off] = x; }); if (bad) { U.toast('Use h:mm:ss', 'warn'); return; } M.setVideo(m.id, { offsets: o }); U.toast('Quarter times saved'); };
      const cw = U.$('#clkWhich', el); if (cw) cw.onclick = () => { const d = U.$('.vc-more', el); if (d) { d.open = true; const sel = U.$('#clkMode2', el); sel.scrollIntoView({ block: 'center', behavior: 'smooth' }); sel.focus(); } };
      U.$('#clkMode2', el).onchange = e => { M.updateMatch(m.id, { clockMode: e.target.value }); U.toast('Clock set for this match: ' + M.CLOCKS[e.target.value]); };
      const ki = U.$('#kIn', el), ko = U.$('#kOut', el);
      if (ki) ki.onclick = () => { vs.clipIn = P().time(); vs.clipInMatch = m.id; U.$('#kPend', el).textContent = 'In ' + U.fmtVideoTime(vs.clipIn); };
      if (ko) ko.onclick = () => { const e = P().time(), s0 = vs.clipIn != null && vs.clipInMatch === m.id ? vs.clipIn : Math.max(0, e - 10); if (e <= s0) { U.toast('Out must be after in', 'warn'); return; } vs.clipIn = null; const near = M.state.events.filter(x => x.matchId === m.id && Lab.eventTarget(x)).sort((a, b) => Math.abs(Lab.eventTarget(a).t - s0) - Math.abs(Lab.eventTarget(b).t - s0))[0]; Lab.openClip({ matchId: m.id, start: s0, end: e, eventId: near && Math.abs(Lab.eventTarget(near).t - s0) < 30 ? near.id : '' }); };
      /* coder */
      U.$$('[data-q]', el).forEach(b => b.onclick = () => { c.period = +b.dataset.q; c.clockSec = elapsedMode() ? 0 : qsecs(); c.runningSince = null; c.mark = null; Lab.render(); });
      const ci = U.$('#clockIn', el);
      if (ci) { ci.onchange = () => { const x = U.parseClock(ci.value); if (x == null) { U.toast('Clock must be mm:ss', 'warn'); paint(); return; } c.clockSec = x; if (c.runningSince) c.runningSince = Date.now(); }; ci.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); ci.blur(); } }; U.$('#clockBtn', el).onclick = toggleClock; }
      const um = U.$('#unmark', el); if (um) um.onclick = () => { c.mark = null; Lab.render(); };
      const ex = U.$('#cEditX', el); if (ex) ex.onclick = () => { clear(); Lab.render(); };
      U.$$('[data-set]', el).forEach(b => b.onclick = () => { const k = b.dataset.set, v = b.dataset.val; set(k, get(k) === v ? '' : v); const i = fs.findIndex(f => f.key === k); if (i >= 0) { c.active = i; if (get(k)) advance(); } Lab.render(); });
      U.$$('[data-fk]', el).forEach(inp => { inp.onchange = () => set(inp.dataset.fk, inp.value); inp.onfocus = () => { const i = fs.findIndex(f => f.key === inp.dataset.fk); if (i >= 0) c.active = i; }; });
      U.$('#cSave', el).onclick = () => save(); const cq = U.$('#cQuick', el); if (cq) cq.onclick = () => save(true);
      U.$('#cClear', el).onclick = () => { clear(); Lab.render(); };
      U.$$('[data-nextchain]', el).forEach(b => b.onclick = nextChain);
      const cm = U.$('#cMark', el); if (cm) cm.onclick = mark; U.$('#cUndo', el).onclick = undo;
      const sd = U.$('#stickyD', el); if (sd) sd.ontoggle = () => { vs.stickyOpen = sd.open; };
      /* events */
      U.$$('[data-evord]', el).forEach(b => b.onclick = () => { vs.evOrder = b.dataset.evord; Lab.render(); });
      U.$$('#evSec [data-edit]', el).forEach(r => r.onclick = ev => { if (ev.target.closest('button')) return; edit(r.dataset.edit); });
      U.$$('[data-jump]', el).forEach(b => b.onclick = () => { const e = M.event(b.dataset.jump), x = Lab.eventTarget(e); vs.videoEvent = e.id; Lab.seekMatch(m.id, Math.max(0, x.t - 4)); Lab.render(); });
      U.$$('[data-mk]', el).forEach(b => b.onclick = () => Lab.clipFromEvent(M.event(b.dataset.mk)));
      U.$$('[data-conf]', el).forEach(b => b.onclick = () => { const x = P().time(); if (x == null) return; M.updateEvent(b.dataset.conf, { video: { time: x, status: 'confirmed' } }); U.toast('Video time set: ' + U.fmtVideoTime(x)); });
      U.$$('[data-efd]', el).forEach(b => b.onclick = () => Lab.eventToFinding(b.dataset.efd));
      Lab.wireClipSections(el, w);
      /* templates */
      U.$('#tNew', el).onclick = () => editTemplate({ id: U.uid('tpl'), name: 'New template', phase: 'Custom', unit: 'event', fields: [{ key: 'outcome', label: 'Outcome', type: 'choice', options: ['Won', 'Lost'] }, { key: 'notes', label: 'Notes', type: 'text', long: true }] });
      U.$('#tRestore', el).onclick = () => { M.restoreStarters(); U.toast('Starter templates restored'); };
      U.$$('[data-tuse]', el).forEach(b => b.onclick = () => { c.templateId = b.dataset.tuse; c.draft = {}; c.sticky = {}; c.active = 0; c.editId = null; Lab.render(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
      U.$$('[data-tedit]', el).forEach(b => b.onclick = () => editTemplate(M.template(b.dataset.tedit)));
      U.$$('[data-tdup]', el).forEach(b => b.onclick = () => { const x = JSON.parse(JSON.stringify(M.template(b.dataset.tdup))); x.id = U.uid('tpl'); x.name += ' (copy)'; editTemplate(x); });
      U.$$('[data-tdel]', el).forEach(b => b.onclick = () => { if (!confirm('Delete this template?')) return; if (!M.removeTemplate(b.dataset.tdel)) U.toast('It has coded events. Remove those first (Explore → events).', 'warn'); });
      if (!ticker) ticker = setInterval(paint, 250);
    }
  };
})(window.Lab);
