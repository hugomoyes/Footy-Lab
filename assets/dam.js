/* Footy Lab — shared interface behaviour: mobile menu and current-page marker. */
(function () {
  var d = document;
  d.documentElement.classList.add('js');
  var btn = d.querySelector('.nav-toggle'), nav = d.getElementById('site-nav');
  if (btn && nav) {
    btn.addEventListener('click', function () {
      var open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(open));
      nav.classList.toggle('open', open);
    });
    d.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('open')) {
        nav.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); btn.focus();
      }
    });
    nav.addEventListener('click', function (e) {
      if (e.target.closest('a')) { nav.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); }
    });
  }
  /* Men's / Women's switch. Pure links, no data: men's pages load nothing from the women's side. */
  var path = location.pathname, wi = path.indexOf('/women/');
  var womens = wi >= 0;
  var page = decodeURIComponent(path.split('/').pop() || 'index.html');
  var sub = womens ? decodeURIComponent(path.slice(wi + 7)) || 'index.html' : page;
  if (/\/$/.test(sub) || sub === '') sub += 'index.html';
  var bar = d.querySelector('.site-header .sh-bar');
  if (bar && !d.querySelector('.comp-switch')) {
    var vflw = /c=vflw/.test(location.hash);
    var toW = { 'index.html': 'index.html', 'players.html': 'players.html', 'vfl-players.html': 'players.html#c=vflw',
      'afl-radar.html': 'players.html', 'vfl-radar.html': 'players.html#c=vflw', 'afl-war.html': 'war.html', 'vfl-war.html': 'war.html#c=vflw',
      'club-lab.html': 'lab/index.html' };
    var toM = { 'index.html': 'index.html', 'players.html': vflw ? 'vfl-players.html' : 'players.html', 'war.html': vflw ? 'vfl-war.html' : 'afl-war.html',
      'lab/index.html': 'lab/index.html', 'training-lab/index.html': 'training-lab/index.html' };
    var up = womens ? new Array(sub.split('/').length + 1).join('../') : '';
    var men = womens ? up + (toM[sub] || 'index.html') : null;
    var wom = womens ? null : 'women/' + (toW[page] || 'index.html');
    var sw = d.createElement('div');
    sw.className = 'comp-switch'; sw.setAttribute('role', 'group'); sw.setAttribute('aria-label', 'Competition');
    sw.innerHTML = (womens ? '<a href="' + men + '">Men’s</a><a aria-current="true">Women’s</a>'
      : '<a aria-current="true">Men’s</a><a href="' + wom + '">Women’s</a>');
    var brand = bar.querySelector('.brand');
    brand ? brand.insertAdjacentElement('afterend', sw) : bar.insertBefore(sw, bar.firstChild);
    if (womens) window.addEventListener('hashchange', function () {
      var v = /c=vflw/.test(location.hash), m = { 'players.html': v ? 'vfl-players.html' : 'players.html', 'war.html': v ? 'vfl-war.html' : 'afl-war.html' }[sub];
      if (m) sw.querySelector('a[href]').setAttribute('href', up + m);
    });
  }
  var file = page;
  var key = /players/.test(file) ? 'players'
    : /^about/.test(file) ? 'about'
    : /^club-lab/.test(file) ? 'lab'
    : /^404/.test(file) ? 'none'
    : /^(article-|centre-ball-ups)/.test(file) ? 'deep-dives'
    : /^index|^$/.test(file) ? null : 'tools';
  if (key) {
    var a = d.querySelector('.site-nav a[data-nav="' + key + '"]');
    if (a) a.setAttribute('aria-current', 'page');
  }
})();
