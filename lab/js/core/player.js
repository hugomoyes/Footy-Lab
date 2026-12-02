/* One video player for the whole Lab. The page redraws on every change, so the <video> element is never
   part of a view: views leave a slot (<div data-vslot>) and the player is parked before each redraw and put
   back straight after. It stays in the document the whole time, so it keeps playing and keeps its time. */
(function (Lab) {
  'use strict';
  const M = Lab.Model;
  const ytId = u => { const m = String(u || '').match(/(?:youtube\.com\/(?:watch\?v=|embed\/|live\/)|youtu\.be\/)([\w-]{6,})/); return m ? m[1] : null; };
  const direct = u => /\.(mp4|m4v|webm|mov|ogg)(\?|#|$)/i.test(u || '');
  let vid = null, park = null, srcUrl = '', matchId = '', stopAt = null, onStop = null, held = null;
  const resume = {}, subs = [];

  function source(id) {
    const v = M.state.videos[id] || {}, l = Lab.localVideos[id];
    if (l) return { kind: 'file', src: l.url, label: l.name + ' (local file, this session only)', local: true };
    if (direct(v.url)) return { kind: 'file', src: v.url, label: v.url };
    if (ytId(v.url)) return { kind: 'yt', id: ytId(v.url), label: 'YouTube link' };
    if (v.url) return { kind: 'link', src: v.url, label: v.url };
    return null;
  }
  function el() {
    if (vid) return vid;
    vid = document.createElement('video');
    vid.id = 'labVid'; vid.controls = true; vid.preload = 'metadata'; vid.playsInline = true;
    vid.addEventListener('timeupdate', () => {
      if (matchId) resume[matchId] = vid.currentTime;
      if (stopAt != null && vid.currentTime >= stopAt) { stopAt = null; const f = onStop; onStop = null; if (f) f(); else vid.pause(); }
      subs.forEach(fn => fn());
    });
    ['play', 'pause', 'seeked', 'loadedmetadata', 'ratechange'].forEach(t => vid.addEventListener(t, () => subs.forEach(fn => fn())));
    return vid;
  }
  function parkEl() { if (!park) { park = document.createElement('div'); park.id = 'vidPark'; park.hidden = true; document.body.appendChild(park); } return park; }

  /* Point the player at a match's video. Same file: nothing changes. New file: start where it was left. */
  function load(id) {
    const s = source(id), v = el();
    if (matchId && matchId !== id && srcUrl) resume[matchId] = v.currentTime;
    matchId = id;
    if (!s || s.kind !== 'file') { if (srcUrl) { v.pause(); v.removeAttribute('src'); v.load(); srcUrl = ''; } return s; }
    if (s.src !== srcUrl) {
      srcUrl = s.src; v.src = s.src;
      const t = resume[id];
      if (t) v.addEventListener('loadedmetadata', () => { v.currentTime = t; }, { once: true });
    }
    return s;
  }
  /* Before a redraw: keep the element in the document. After: put it in the new slot, or pause it if the
     page has no slot (playing on its own out of sight would be confusing). */
  function parkIt() { if (vid && vid.parentNode && vid.parentNode !== parkEl()) parkEl().appendChild(vid); }
  function mount(root) {
    if (held) return;
    const slot = root && root.querySelector('[data-vslot]');
    if (!slot) { if (vid && !vid.paused) vid.pause(); parkIt(); return; }
    slot.appendChild(el());
  }
  /* A full-screen reel borrows the element and gives it back. */
  function hold(container) { held = container; container.appendChild(el()); }
  function release() { held = null; stopAt = null; onStop = null; if (vid) vid.pause(); parkIt(); Lab.render(); }

  const ready = () => !!(vid && srcUrl && vid.readyState > 0);
  const time = () => ready() ? vid.currentTime : null;
  function whenReady(fn) { const v = el(); if (v.readyState > 0) fn(); else v.addEventListener('loadedmetadata', fn, { once: true }); }
  function seek(t, end, after) {
    if (!srcUrl) return false;
    whenReady(() => { vid.currentTime = Math.max(0, t); stopAt = end != null ? end : null; onStop = after || null; vid.play().catch(() => {}); });
    return true;
  }
  function nudge(s) { if (ready()) vid.currentTime = Math.max(0, Math.min(vid.duration || 1e9, vid.currentTime + s)); }
  function toggle() { if (!ready()) return false; if (vid.paused) vid.play().catch(() => {}); else vid.pause(); return true; }
  function rate(r) { if (vid) vid.playbackRate = r; }
  function attach(id, file) {
    if (Lab.localVideos[id]) URL.revokeObjectURL(Lab.localVideos[id].url);
    Lab.localVideos[id] = { url: URL.createObjectURL(file), name: file.name };
    delete resume[id];
    if (matchId === id) srcUrl = '';
    M.setVideo(id, { fileName: file.name });
  }

  Lab.Player = {
    source, load, park: parkIt, mount, hold, release, ready, time, seek, nudge, toggle, rate, attach,
    get el() { return el(); }, get matchId() { return matchId; }, get paused() { return !vid || vid.paused; }, get rate() { return vid ? vid.playbackRate : 1; },
    on: fn => subs.push(fn), ytId
  };
  Lab.videoSource = source;
})(window.Lab);
