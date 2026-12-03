/* Training Lab: small helpers shared by every view. */
(function (TL) {
  'use strict';
  const U = TL.U = {};
  U.$ = (s, el) => (el || document).querySelector(s);
  U.$$ = (s, el) => [...(el || document).querySelectorAll(s)];
  U.esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  U.uid = p => p + Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 7);
  U.plural = (n, w, pl) => `${n} ${n === 1 ? w : (pl || w + 's')}`;
  U.sum = a => a.reduce((x, y) => x + (+y || 0), 0);
  U.avg = a => { const v = a.filter(x => x != null && !isNaN(x)); return v.length ? U.sum(v) / v.length : null; };
  U.fmt = (v, d) => v == null || isNaN(v) ? '–' : (+v).toFixed(d == null ? (Math.abs(v) >= 100 || Number.isInteger(+v) ? 0 : 1) : d);
  U.initials = n => String(n || '').split(/\s+/).filter(Boolean).map(x => x[0]).slice(0, 2).join('').toUpperCase();
  U.val = id => { const e = document.getElementById(id); return e ? String(e.value).trim() : ''; };

  /* ---------- dates: the season is real, so weeks come from real fixture dates ---------- */
  const D = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  const iso = d => d.toISOString().slice(0, 10);
  U.addDays = (s, n) => { const d = D(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
  U.weekday = s => (D(s).getUTCDay() + 6) % 7; /* Mon 0 .. Sun 6 */
  U.monday = s => U.addDays(s, -U.weekday(s));
  const DN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], DL = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  U.DN = DN; U.DL = DL;
  U.dayShort = s => `${DN[U.weekday(s)]} ${D(s).getUTCDate()} ${MN[D(s).getUTCMonth()]}`;
  U.dayLong = s => `${DL[U.weekday(s)]} ${D(s).getUTCDate()} ${MN[D(s).getUTCMonth()]}`;
  U.dateNum = s => `${D(s).getUTCDate()} ${MN[D(s).getUTCMonth()]}`;
  U.clock = (start, add) => { let [h, m] = String(start || '18:00').split(':').map(Number); m += (add || 0); h += Math.floor(m / 60); m = ((m % 60) + 60) % 60; h = ((h % 24) + 24) % 24; const ap = h >= 12 ? 'pm' : 'am'; return (((h + 11) % 12) + 1) + ':' + String(m).padStart(2, '0') + ap; };
  U.mmss = s => { const a = Math.abs(Math.round(s)); return (s < 0 ? '+' : '') + Math.floor(a / 60) + ':' + String(a % 60).padStart(2, '0'); };

  /* ---------- toast, drawer, tooltip ---------- */
  U.toast = function (msg, label, fn) {
    const box = U.$('#toasts'); if (!box) return; box.innerHTML = '';
    const t = document.createElement('div'); t.className = 'toast'; t.innerHTML = `<span>${U.esc(msg)}</span>`;
    if (label) { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { t.remove(); fn && fn(); }; t.appendChild(b); }
    box.appendChild(t); setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 400); }, label ? 6000 : 2600);
  };
  let lastFocus = null;
  U.openDrawer = function (html, wire) {
    lastFocus = document.activeElement;
    const d = U.$('#drawer'); d.innerHTML = html; d.classList.add('on'); d.setAttribute('aria-hidden', 'false'); U.$('#scrim').classList.add('on');
    if (wire) wire(d);
    setTimeout(() => { const f = d.querySelector('input:not([type=checkbox]):not([type=radio]),select,textarea'); if (f) f.focus(); }, 60);
  };
  U.closeDrawer = function () {
    const d = U.$('#drawer'); d.classList.remove('on'); d.setAttribute('aria-hidden', 'true'); U.$('#scrim').classList.remove('on');
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
  };
  U.drawerOpen = () => U.$('#drawer').classList.contains('on');
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && U.drawerOpen()) U.closeDrawer(); });

  U.wireTips = function () {
    const tip = U.$('#tip'); if (!tip) return;
    document.addEventListener('mouseover', e => { const t = e.target.closest && e.target.closest('[data-tip]'); if (!t) { tip.classList.remove('on'); return; } tip.innerHTML = t.getAttribute('data-tip'); tip.classList.add('on'); });
    document.addEventListener('mousemove', e => { if (!tip.classList.contains('on')) return; const w = tip.offsetWidth, h = tip.offsetHeight; let x = e.clientX + 14, y = e.clientY + 14; if (x + w > innerWidth - 8) x = e.clientX - w - 14; if (y + h > innerHeight - 8) y = e.clientY - h - 14; tip.style.left = x + 'px'; tip.style.top = y + 'px'; });
  };

  /* Two-click confirm for destructive buttons (confirm() is blocked in some embeds). */
  const armed = {};
  U.confirm2 = function (key, msg) { if (armed[key]) { delete armed[key]; return true; } armed[key] = 1; U.toast(msg || 'Click again to confirm'); setTimeout(() => delete armed[key], 4000); return false; };

  U.download = function (name, text, type) {
    try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type || 'application/json' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); return true; } catch (e) { return false; }
  };
  U.st = (cls, txt) => `<span class="tx-st ${cls}">${U.esc(txt)}</span>`;
})(window.TL = window.TL || {});
