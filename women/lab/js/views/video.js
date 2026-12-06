/* Video parts of the Video & code tab: event timestamps, clips, playlists and the reel player.
   A clip is an in and out point on the match video. Reels play clips back to back full screen,
   and can be saved as a video file (recorded in the browser from the club's own footage). */
(function (Lab) {
  'use strict';
  const U = Lab.U, M = Lab.Model, A = Lab.Analysis, C = Lab.Charts, P = () => Lab.Player;
  const vs = Lab.vs;
  const LEAD = 4;

  function target(e) {
    if (e.video && e.video.time != null) return { t: e.video.time, kind: 'confirmed' };
    const v = M.state.videos[e.matchId], off = v && v.offsets ? v.offsets[e.period] : null, el = A.derive(e).el;
    return off == null || el == null ? null : { t: off + el, kind: 'estimated' };
  }
  Lab.eventTarget = target;

  /* Jump the main player (Video & code tab) to a time in a match. */
  function seekMatch(matchId, t, end) {
    const s = P().source(matchId);
    if (!s) { U.toast('No video for this match. Play a local file or save a link first.', 'warn'); return false; }
    if (s.kind === 'yt') { vs.ytStart = { id: matchId, t, end }; Lab.render(); return true; }
    if (s.kind === 'link') { window.open(s.src, '_blank', 'noopener'); U.toast('Opened the link. Go to ' + U.fmtVideoTime(t) + ' there.'); return true; }
    P().load(matchId); return P().seek(t, end);
  }
  Lab.seekMatch = seekMatch;
  /* Open the Video & code tab on a match, optionally at an event. */
  Lab.openVideo = function (matchId, eventId) {
    const w = M.ws(); if (w) Lab.setCurMatch(w, matchId);
    Lab.go('code');
    if (eventId) { const e = M.event(eventId), t = e && target(e); vs.videoEvent = eventId; if (t) seekMatch(matchId, Math.max(0, t.t - LEAD)); }
  };

  Lab.openClip = function (clip) {
    const isNew = !clip.id, m = M.match(clip.matchId);
    const ros = m ? Lab.matchSquad(m, m.home).concat(Lab.matchSquad(m, m.away)) : [];
    const tags = [...new Set(M.state.clips.flatMap(c => c.tags || []).concat(M.state.events.flatMap(e => e.tags || [])))].sort();
    const evs = M.state.events.filter(e => e.matchId === clip.matchId).sort((a, b) => a.period - b.period || (A.derive(a).el ?? 0) - (A.derive(b).el ?? 0));
    Lab.openDrawer(`<div class="drawer-h"><div><span class="k">${U.esc(M.matchLabel(m))}</span><h2 id="drawerTitle">${isNew ? 'New clip' : 'Edit clip'}</h2></div><button class="btn sm" data-close>Cancel</button></div>
      <div class="drawer-b"><div class="form">
        <label class="full">Title<input id="kT" value="${U.esc(clip.title || '')}" placeholder="e.g. Spear runs through off a targeted tap"></label>
        <label>In (h:mm:ss)<input id="kIn" value="${U.fmtVideoTime(clip.start)}"></label><label>Out (h:mm:ss)<input id="kOut" value="${U.fmtVideoTime(clip.end)}"></label>
        <label class="full">Tags (comma separated)<input id="kTags" list="kTL" value="${U.esc((clip.tags || []).join(', '))}" placeholder="e.g. centre bounce, clearance won, press"></label><datalist id="kTL">${tags.map(t => `<option value="${U.esc(t)}">`).join('')}</datalist>
        <label class="full">Linked coded event<select id="kEv"><option value="">None</option>${evs.map(e => `<option value="${e.id}" ${e.id === clip.eventId ? 'selected' : ''}>Q${e.period} ${U.esc(e.clock)} · ${U.esc((M.template(e.templateId) || {}).name || '')} · ${U.esc(e.team)}</option>`).join('')}</select></label>
        <label class="full">Note<textarea id="kNote">${U.esc(clip.note || '')}</textarea></label>
      </div>
      <details style="margin-top:10px"><summary>Players in the clip (${(clip.playerIds || []).length})</summary>${ros.length ? `<div class="chk-grid">${ros.map(p => `<label><input type="checkbox" data-kp value="${p.id}" ${(clip.playerIds || []).includes(p.id) ? 'checked' : ''}> ${U.esc(p.name)} <span class="muted">${U.esc(p.team)}</span></label>`).join('')}</div>` : '<p class="muted">No players listed for these teams.</p>'}</details>
      <div class="ctl" style="margin-top:12px"><button class="btn g" id="kSave">Save clip</button>${isNew ? '' : '<button class="btn danger sm" id="kDel">Delete clip</button>'}</div><div id="kErr" class="warnline hidden"></div></div>`, d => {
      U.$('#kSave', d).onclick = () => {
        const s = U.parseVideoTime(U.$('#kIn', d).value), e = U.parseVideoTime(U.$('#kOut', d).value), err = U.$('#kErr', d);
        if (s == null || e == null || e <= s) { err.textContent = 'In and out must be h:mm:ss with out after in.'; err.classList.remove('hidden'); return; }
        const p = { title: U.$('#kT', d).value.trim() || 'Untitled clip', start: s, end: e, tags: U.$('#kTags', d).value.split(',').map(x => x.trim()).filter(Boolean), eventId: U.$('#kEv', d).value, note: U.$('#kNote', d).value.trim(), playerIds: U.$$('[data-kp]', d).filter(c => c.checked).map(c => c.value) };
        if (isNew) M.addClip(Object.assign({ matchId: clip.matchId }, p)); else M.updateClip(clip.id, p);
        Lab.closeDrawer(); U.toast('Clip saved');
      };
      const del = U.$('#kDel', d); if (del) del.onclick = () => { if (confirm('Delete this clip?')) { M.removeClip(clip.id); Lab.closeDrawer(); } };
    });
  };
  Lab.clipFromEvent = function (e) {
    const t = target(e), tp = M.template(e.templateId), m = M.match(e.matchId); if (!t) return;
    Lab.openClip({ matchId: e.matchId, start: Math.max(0, t.t - LEAD), end: t.t + 12, eventId: e.id, tags: (e.tags || []).concat(tp ? [tp.name] : []), playerIds: tp ? tp.fields.filter(f => f.type === 'player' && M.player(e.v[f.key])).map(f => e.v[f.key]) : [], title: `${m.round} Q${e.period} ${e.clock} · ${tp ? tp.name : ''}` });
  };

  /* ---------- reel player: clips back to back, full screen ---------- */
  Lab.playReel = function (clipIds, title) {
    const all = (clipIds || []).map(id => M.state.clips.find(c => c.id === id)).filter(Boolean);
    const clips = all.filter(c => (P().source(c.matchId) || {}).kind === 'file');
    if (!clips.length) { U.toast(all.length ? 'These clips need their match video. Play the match file on the Video & code tab first (local files last for this session).' : 'No clips to play', 'warn'); return; }
    const skipped = all.length - clips.length;
    let i = 0, rec = null, done = false;
    const ov = document.createElement('div'); ov.className = 'reel'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Clip reel');
    ov.innerHTML = `<div class="reel-h"><div><span class="k">Reel · ${clips.length} clip${clips.length === 1 ? '' : 's'}${skipped ? ` · ${skipped} skipped (no video loaded)` : ''}</span><h2>${U.esc(title || 'Clips')}</h2></div>
        <div class="ctl"><button class="btn sm" data-r="prev">← Prev</button><button class="btn sm" data-r="pause">Pause</button><button class="btn sm" data-r="next">Next →</button><button class="btn sm g" data-r="save">Save reel as video</button><button class="btn sm" data-r="x">Close</button></div></div>
      <div class="reel-b"><div class="reel-v"></div><ol class="reel-l">${clips.map((c, j) => `<li data-j="${j}"><b>${U.esc(c.title)}</b><span>${U.esc(M.matchLabel(M.match(c.matchId)))} · ${U.fmtVideoTime(c.start)}–${U.fmtVideoTime(c.end)}</span></li>`).join('')}</ol></div>
      <div class="reel-now" aria-live="polite"></div>`;
    (document.fullscreenElement || document.body).appendChild(ov);
    P().hold(U.$('.reel-v', ov));
    const now = U.$('.reel-now', ov);
    const paint = () => { U.$$('.reel-l li', ov).forEach(li => li.classList.toggle('on', +li.dataset.j === i)); now.textContent = done ? 'End of reel.' : `Clip ${i + 1} of ${clips.length}: ${clips[i].title}${clips[i].note ? ' · ' + clips[i].note : ''}`; U.$('[data-r="pause"]', ov).textContent = P().paused ? 'Play' : 'Pause'; };
    function play(j) {
      i = Math.max(0, Math.min(clips.length - 1, j)); done = false;
      const c = clips[i]; P().load(c.matchId);
      if (rec) rec.pauseRec();
      P().seek(c.start, c.end, () => { if (i < clips.length - 1) play(i + 1); else { done = true; P().el.pause(); paint(); if (rec) rec.finish(); } });
      paint();
    }
    const key = e => { if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight') play(i + 1); else if (e.key === 'ArrowLeft') play(i - 1); else if (e.key === ' ') { e.preventDefault(); P().toggle(); paint(); } };
    function close() { if (rec) rec.abort(); document.removeEventListener('keydown', key); ov.remove(); P().release(); }
    document.addEventListener('keydown', key);
    U.$('[data-r="prev"]', ov).onclick = () => play(i - 1);
    U.$('[data-r="next"]', ov).onclick = () => play(i + 1);
    U.$('[data-r="pause"]', ov).onclick = () => { if (done) play(0); else P().toggle(); paint(); };
    U.$('[data-r="x"]', ov).onclick = close;
    U.$$('.reel-l li', ov).forEach(li => li.onclick = () => play(+li.dataset.j));
    U.$('[data-r="save"]', ov).onclick = () => {
      if (rec) return;
      try { rec = recorder(clips, title, msg => { now.textContent = msg; }, () => { rec = null; U.$('[data-r="save"]', ov).disabled = false; U.$('[data-r="save"]', ov).textContent = 'Save reel as video'; }); }
      catch (err) { U.toast(err.message, 'warn'); rec = null; return; }
      U.$('[data-r="save"]', ov).disabled = true; U.$('[data-r="save"]', ov).textContent = 'Recording…';
      play(0);
    };
    P().on(() => { if (document.body.contains(ov)) { if (rec && !P().paused) rec.resumeRec(); U.$('[data-r="pause"]', ov).textContent = P().paused ? 'Play' : 'Pause'; } });
    play(0);
  };

  /* Records the reel as it plays: each frame is drawn to a canvas with the clip title, and the sound comes
     through Web Audio, so changing between match files doesn't break the recording. Real time, in the browser. */
  let audio = null;
  function recorder(clips, title, say, onEnd) {
    if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) throw new Error('This browser can\'t record video. Use Chrome or Edge.');
    const v = P().el, cv = document.createElement('canvas'), g = cv.getContext('2d');
    cv.width = v.videoWidth || 1280; cv.height = v.videoHeight || 720;
    const stream = cv.captureStream(30);
    try {
      if (!audio) { const ctx = new (window.AudioContext || window.webkitAudioContext)(), src = ctx.createMediaElementSource(v), dest = ctx.createMediaStreamDestination(); src.connect(ctx.destination); src.connect(dest); audio = { ctx, dest }; }
      if (audio.ctx.state === 'suspended') audio.ctx.resume();
      audio.dest.stream.getAudioTracks().forEach(t => stream.addTrack(t));
    } catch (e) { /* no sound: still record the picture */ }
    const type = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)) || '';
    const mr = new MediaRecorder(stream, type ? { mimeType: type, videoBitsPerSecond: 5e6 } : {}), chunks = [];
    mr.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    let live = true, aborted = false, t0 = Date.now();
    const draw = () => {
      if (!live) return;
      try { g.drawImage(v, 0, 0, cv.width, cv.height); } catch (e) { live = false; mr.stop(); U.toast('This video can\'t be recorded (it comes from another website). Use a local file.', 'warn'); return; }
      const c = clips.find(x => x.matchId === P().matchId && v.currentTime >= x.start - 0.5 && v.currentTime <= x.end + 0.5);
      if (c) { const h = Math.round(cv.height * 0.07), pad = Math.round(h * 0.35); g.font = `600 ${Math.round(h * 0.5)}px system-ui, sans-serif`; const w = g.measureText(c.title).width + pad * 2; g.fillStyle = 'rgba(10,40,25,.82)'; g.fillRect(pad, cv.height - h - pad, w, h); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(c.title, pad * 2, cv.height - pad - h / 2); }
      requestAnimationFrame(draw);
    };
    mr.onstop = () => {
      live = false;
      if (!aborted && chunks.length) { const b = new Blob(chunks, { type: 'video/webm' }), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `${String(title || 'reel').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'reel'}-${U.today()}.webm`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); say('Saved. The reel is in your downloads as a .webm file (plays in Chrome, VLC, and uploads to most platforms).'); U.toast('Reel saved as a video'); }
      onEnd();
    };
    mr.start(1000); requestAnimationFrame(draw);
    const tick = setInterval(() => { if (!live) { clearInterval(tick); return; } say(`Recording ${U.fmtClock((Date.now() - t0) / 1000)} · it plays in real time, so leave this open until the last clip finishes.`); }, 1000);
    return {
      pauseRec() { if (mr.state === 'recording') mr.pause(); },
      resumeRec() { if (mr.state === 'paused') mr.resume(); },
      finish() { if (mr.state !== 'inactive') mr.stop(); },
      abort() { aborted = true; if (mr.state !== 'inactive') mr.stop(); }
    };
  }

  /* ---------- clip library and playlists (sections of the Video & code tab) ---------- */
  Lab.clipSections = function (ws) {
    const ms = M.wsAllMatches(ws), ids = new Set(ms.map(x => x.id)), mo = new Map(ms.map((x, i) => [x.id, i]));
    const q = (vs.clipQ || '').toLowerCase();
    const allClips = M.state.clips.filter(c => ids.has(c.matchId));
    const clips = allClips
      .filter(c => !vs.clipMatch || c.matchId === vs.clipMatch)
      .filter(c => !vs.clipTag || (c.tags || []).includes(vs.clipTag))
      .filter(c => !vs.clipPlayer || (c.playerIds || []).includes(vs.clipPlayer))
      .filter(c => !q || [c.title, c.note, (c.tags || []).join(' '), (c.playerIds || []).map(M.playerName).join(' ')].join(' ').toLowerCase().includes(q))
      .sort((a, b) => (mo.get(a.matchId) - mo.get(b.matchId)) || a.start - b.start);
    const tagsAll = [...new Set(allClips.flatMap(c => c.tags || []))].sort(), playersAll = [...new Set(allClips.flatMap(c => c.playerIds || []))];
    const pls = M.playlists(ws.id);
    const ok = c => !!P().source(c.matchId);
    return `<section class="sec card" id="clipLib"><div class="card-h"><div><h2>Clips (${allClips.length})</h2><p>Every clip from ${U.esc(ws.focus)}'s games. <b>Play reel</b> runs the clips shown back to back, full screen, and can save them as one video file.</p></div><div class="ctl"><button class="btn sm g" id="kReel" ${clips.length ? '' : 'disabled'}>▶ Play reel (${clips.length})</button><button class="btn sm" id="kExp" ${clips.length ? '' : 'disabled'}>Clip list (CSV)</button></div></div>
      ${allClips.length ? `<div class="f-row" style="margin-bottom:8px">
        <div class="f"><label>Match</label><select data-cf="clipMatch"><option value="">All</option>${ms.map(x => `<option value="${x.id}" ${vs.clipMatch === x.id ? 'selected' : ''}>${U.esc(M.matchLabel(x, ws.focus))}</option>`).join('')}</select></div>
        <div class="f"><label>Tag</label><select data-cf="clipTag"><option value="">All</option>${tagsAll.map(t => `<option ${vs.clipTag === t ? 'selected' : ''}>${U.esc(t)}</option>`).join('')}</select></div>
        <div class="f"><label>Player</label><select data-cf="clipPlayer"><option value="">All</option>${playersAll.map(p => `<option value="${p}" ${vs.clipPlayer === p ? 'selected' : ''}>${U.esc(M.playerName(p))}</option>`).join('')}</select></div>
        <div class="f"><label>Search</label><input type="search" id="kQ" value="${U.esc(vs.clipQ || '')}"></div></div>` : ''}
      ${clips.length ? `<div class="tw" style="max-height:420px;overflow:auto"><table class="compact"><thead><tr><th class="l">Clip</th><th class="l">Match</th><th>In–out</th><th class="l">Tags &amp; players</th><th class="l"></th></tr></thead><tbody>
        ${clips.map(c => `<tr><td class="l" style="white-space:normal"><b>${U.esc(c.title)}</b>${c.note ? `<br><span class="sub">${U.esc(c.note)}</span>` : ''}</td><td class="l">${U.esc(M.matchLabel(M.match(c.matchId), ws.focus))}</td><td>${U.fmtVideoTime(c.start)}–${U.fmtVideoTime(c.end)}</td>
          <td class="l" style="white-space:normal">${(c.tags || []).map(t => `<span class="tag">${U.esc(t)}</span>`).join('')}${(c.playerIds || []).map(p => `<span class="tag ptag">${U.esc(M.playerName(p))}</span>`).join('')}</td>
          <td class="l"><button class="btn sm" data-play="${c.id}" ${ok(c) ? '' : 'disabled title="No video for this match"'}>Play</button> <button class="btn sm" data-kedit="${c.id}">Edit</button> <button class="btn sm" data-kfd="${c.id}" title="Add this clip to a finding">+ Finding</button> <select data-addpl="${c.id}" class="mini" aria-label="Add to a playlist"><option value="">+ Playlist</option>${pls.map(p => `<option value="${p.id}">${U.esc(p.name)}</option>`).join('')}<option value="__new">New playlist…</option></select></td></tr>`).join('')}
      </tbody></table></div>` : C.empty(allClips.length ? 'No clips match' : 'No clips yet', allClips.length ? 'Loosen the filters.' : 'Press Clip on a coded event, or use Set in and Set out under the video.')}
    </section>
    <section class="sec card"><div class="card-h"><div><h2>Playlists</h2><p>Clips in order for a meeting. Play one as a reel, or save it as a video to send to players.</p></div><div class="ctl"><button class="btn" id="plNew">+ New playlist</button></div></div>
      ${pls.length ? pls.map(p => `<div class="pl"><div class="card-h"><div><h3>${U.esc(p.name)}</h3><p>${p.clipIds.length} clips</p></div><div class="ctl"><button class="btn sm g" data-plplay="${p.id}" ${p.clipIds.length ? '' : 'disabled'}>▶ Play reel</button><button class="btn sm" data-plren="${p.id}">Rename</button><button class="btn sm" data-plfd="${p.id}">+ Finding</button><button class="btn sm danger" data-pldel="${p.id}">Delete</button></div></div>
        ${p.clipIds.length ? `<ol class="plist">${p.clipIds.map((cid, i) => { const c = M.state.clips.find(x => x.id === cid); return c ? `<li>${U.esc(c.title)} <span class="muted mono">${U.esc(M.matchLabel(M.match(c.matchId)))} ${U.fmtVideoTime(c.start)}–${U.fmtVideoTime(c.end)}${P().source(c.matchId) ? '' : ' · no video'}</span> <button class="btn sm" data-plmv="${p.id}:${i}:-1" ${i ? '' : 'disabled'} aria-label="Move up">↑</button><button class="btn sm" data-plmv="${p.id}:${i}:1" ${i < p.clipIds.length - 1 ? '' : 'disabled'} aria-label="Move down">↓</button><button class="btn sm" data-plrm="${p.id}:${i}">Remove</button></li>` : ''; }).join('')}</ol>` : '<p class="muted">Add clips with the + Playlist menu in Clips.</p>'}</div>`).join('') : '<p class="muted">No playlists yet.</p>'}
    </section>`;
  };
  Lab.wireClipSections = function (el, ws) {
    const ms = M.wsAllMatches(ws), ids = new Set(ms.map(x => x.id)), pls = M.playlists(ws.id);
    const shown = () => U.$$('[data-play]', el).map(b => b.dataset.play);
    const kr = U.$('#kReel', el); if (kr) kr.onclick = () => Lab.playReel(shown(), `${ws.focus} clips`);
    const kx = U.$('#kExp', el); if (kx) kx.onclick = () => { const cs = shown().map(id => M.state.clips.find(c => c.id === id)); U.download(`clips-${U.today()}.csv`, U.toCSV(['Match', 'Clip', 'In', 'Out', 'Tags', 'Players', 'Coded event', 'Video source', 'Note'], cs.map(c => { const e = c.eventId && M.event(c.eventId); return [M.matchLabel(M.match(c.matchId)), c.title, U.fmtVideoTime(c.start), U.fmtVideoTime(c.end), (c.tags || []).join('; '), (c.playerIds || []).map(M.playerName).join('; '), e ? `Q${e.period} ${e.clock}` : '', (M.state.videos[c.matchId] || {}).url || (M.state.videos[c.matchId] || {}).fileName || '', c.note]; })), 'text/csv;charset=utf-8'); };
    U.$$('[data-cf]', el).forEach(s => s.onchange = () => { vs[s.dataset.cf] = s.value; Lab.render(); });
    const kq = U.$('#kQ', el); if (kq) { let qt; kq.oninput = () => { clearTimeout(qt); qt = setTimeout(() => { vs.clipQ = kq.value; Lab.render(); const n = U.$('#kQ'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 250); }; }
    U.$$('[data-play]', el).forEach(b => b.onclick = () => { const c = M.state.clips.find(x => x.id === b.dataset.play); if (c.matchId !== (Lab.curMatch(ws) || {}).id) Lab.setCurMatch(ws, c.matchId); seekMatch(c.matchId, c.start, c.end); Lab.render(); const v = document.querySelector('[data-vslot]'); if (v) v.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
    U.$$('[data-kfd]', el).forEach(b => b.onclick = () => Lab.clipToFinding(b.dataset.kfd));
    U.$$('[data-kedit]', el).forEach(b => b.onclick = () => Lab.openClip(M.state.clips.find(c => c.id === b.dataset.kedit)));
    U.$$('[data-addpl]', el).forEach(s => s.onchange = () => { let p = pls.find(x => x.id === s.value); if (s.value === '__new') { const n = prompt('Playlist name', 'Team review'); if (!n) { s.value = ''; return; } p = M.addPlaylist({ name: n }); } if (p && !p.clipIds.includes(s.dataset.addpl)) M.updatePlaylist(p.id, { clipIds: p.clipIds.concat([s.dataset.addpl]) }); U.toast('Added to ' + p.name); });
    U.$('#plNew', el).onclick = () => { const n = prompt('Playlist name', 'Team review'); if (n) M.addPlaylist({ name: n }); };
    U.$$('[data-plplay]', el).forEach(b => b.onclick = () => { const p = M.playlist(b.dataset.plplay); Lab.playReel(p.clipIds, p.name); });
    U.$$('[data-plren]', el).forEach(b => b.onclick = () => { const p = M.playlist(b.dataset.plren), n = prompt('Playlist name', p.name); if (n) M.updatePlaylist(p.id, { name: n }); });
    U.$$('[data-pldel]', el).forEach(b => b.onclick = () => { if (confirm('Delete this playlist? Clips are kept.')) M.removePlaylist(b.dataset.pldel); });
    U.$$('[data-plmv]', el).forEach(b => b.onclick = () => { const [pid, i, d] = b.dataset.plmv.split(':'), p = M.playlist(pid), a = p.clipIds.slice(), j = +i + +d; [a[+i], a[j]] = [a[j], a[+i]]; M.updatePlaylist(pid, { clipIds: a }); });
    U.$$('[data-plrm]', el).forEach(b => b.onclick = () => { const [pid, i] = b.dataset.plrm.split(':'), p = M.playlist(pid); M.updatePlaylist(pid, { clipIds: p.clipIds.filter((_, j) => j !== +i) }); });
    U.$$('[data-plfd]', el).forEach(b => b.onclick = () => { const p = M.playlist(b.dataset.plfd); const cs = p.clipIds.map(x => M.state.clips.find(c => c.id === x)).filter(Boolean); Lab.newFinding({ title: 'Video: ' + p.name, stat: `Playlist of ${cs.length} clips from ${new Set(cs.map(c => c.matchId)).size} match(es).`, n: cs.length, matchIds: [...new Set(cs.map(c => c.matchId))], clipIds: p.clipIds.slice(), eventIds: cs.map(c => c.eventId).filter(Boolean), source: 'Clips in the Lab' }); });
    return ids;
  };
})(window.Lab);
