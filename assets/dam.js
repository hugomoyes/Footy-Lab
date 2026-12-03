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
  var womens = /\/women\/[^/]*$/.test(location.pathname);
  var page = decodeURIComponent(location.pathname.split('/').pop() || 'index.html');
  var bar = d.querySelector('.site-header .sh-bar');
  if (bar && !d.querySelector('.comp-switch')) {
    var toW = { 'index.html': 'index.html', 'stat-explorer.html': 'stat-explorer.html', 'players.html': 'players.html',
      'vfl-players.html': 'players.html#c=vflw', 'afl-radar.html': 'players.html', 'vfl-radar.html': 'players.html#c=vflw' };
    var toM = { 'index.html': 'index.html', 'stat-explorer.html': 'stat-explorer.html', 'players.html': 'players.html' };
    var men = womens ? '../' + (toM[page] || 'index.html') : null;
    var wom = womens ? null : 'women/' + (toW[page] || 'index.html');
    if (womens && /c=vflw/.test(location.hash)) men = '../' + (page === 'stat-explorer.html' ? 'stat-explorer.html#lg=vfl' : page === 'players.html' ? 'vfl-players.html' : 'index.html');
    var sw = d.createElement('div');
    sw.className = 'comp-switch'; sw.setAttribute('role', 'group'); sw.setAttribute('aria-label', 'Competition');
    sw.innerHTML = (womens ? '<a href="' + men + '">Men’s</a><a aria-current="true">Women’s</a>'
      : '<a aria-current="true">Men’s</a><a href="' + wom + '">Women’s</a>');
    var brand = bar.querySelector('.brand');
    brand ? brand.insertAdjacentElement('afterend', sw) : bar.insertBefore(sw, bar.firstChild);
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
