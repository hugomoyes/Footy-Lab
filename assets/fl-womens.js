/* Footy Lab, women's side: data loader and shared helpers.
   Loaded only by pages in /women/. Men's pages never load this file or any women's data. */
(function () {
  var BASE = '../';
  var index = null, cache = {}, live = {};
  var COMP = { aflw: 'AFLW', vflw: 'VFLW' };

  function getIndex() {
    if (!index) index = fetch(BASE + 'data/womens-index.json', { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('index ' + r.status); return r.json();
    });
    return index;
  }

  /* One season of one competition. Cached by version, so a rebuilt file is never served stale.
     A newer request for the same slot cancels the older one. */
  function season(comp, yr, slot) {
    return getIndex().then(function (ix) {
      var meta = ix.comps[comp] && ix.comps[comp][yr];
      if (!meta) throw new Error('No ' + COMP[comp] + ' ' + yr + ' data');
      var key = comp + yr + meta.v;
      if (cache[key]) return cache[key];
      if (slot && live[slot]) live[slot].abort();
      var ctl = window.AbortController ? new AbortController() : null;
      if (slot) live[slot] = ctl;
      var p = fetch(BASE + meta.file + '?v=' + meta.v, ctl ? { signal: ctl.signal } : {}).then(function (r) {
        if (!r.ok) throw new Error(meta.file + ' ' + r.status); return r.json();
      }).then(function (d) { d.meta = meta; return d; });
      cache[key] = p;
      p.catch(function () { delete cache[key]; });
      return p;
    });
  }

  /* WAR for one competition, both seasons (data/<comp>/war.json). */
  var warCache = {};
  function war(comp) {
    if (warCache[comp]) return warCache[comp];
    var p = getIndex().then(function (ix) {
      var meta = ix.war && ix.war[comp];
      if (!meta) throw new Error('No ' + COMP[comp] + ' WAR');
      return fetch(BASE + meta.file + '?v=' + meta.v).then(function (r) { if (!r.ok) throw new Error(meta.file + ' ' + r.status); return r.json(); });
    });
    warCache[comp] = p; p.catch(function () { delete warCache[comp]; });
    return p;
  }
  /* Loose name key for joining sources: accents, case and punctuation ignored. */
  function nkey(s) { return String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, ''); }

  function seasons(comp) { return getIndex().then(function (ix) { return Object.keys(ix.comps[comp] || {}).sort().reverse(); }); }

  /* Percentile (0-100) of x within arr, ignoring nulls. Ties share the midpoint rank. */
  function pct(arr, x) {
    if (x == null) return null;
    var lo = 0, eq = 0, n = 0;
    for (var i = 0; i < arr.length; i++) { var a = arr[i]; if (a == null) continue; n++; if (a < x) lo++; else if (a === x) eq++; }
    return n ? Math.round(100 * (lo + eq / 2) / n) : null;
  }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function hashState() { var o = {}; new URLSearchParams(location.hash.slice(1)).forEach(function (v, k) { o[k] = v; }); return o; }
  function setHash(o) {
    var p = new URLSearchParams(); Object.keys(o).forEach(function (k) { if (o[k] !== '' && o[k] != null) p.set(k, o[k]); });
    history.replaceState(null, '', '#' + p.toString());
  }

  function csv(rows) {
    return rows.map(function (r) { return r.map(function (c) { c = c == null ? '' : String(c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(','); }).join('\n');
  }
  function download(name, text) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  /* Green above the middle, blue below; flips for stats where lower is better. */
  function shade(p, low) {
    if (p == null) return '';
    if (low) p = 100 - p;
    var t = Math.abs(p - 50) / 50;
    if (t < 0.12) return '';
    return p > 50 ? 'rgba(15,154,79,' + (0.08 + 0.42 * t).toFixed(2) + ')' : 'rgba(47,99,184,' + (0.05 + 0.22 * t).toFixed(2) + ')';
  }

  window.FLW = { season: season, war: war, nkey: nkey, seasons: seasons, index: getIndex, pct: pct, esc: esc, hashState: hashState, setHash: setHash, csv: csv, download: download, shade: shade, COMP: COMP };
})();
