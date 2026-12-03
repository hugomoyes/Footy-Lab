/* Training Lab: Data. Where everything comes from, what's missing, backup and restore. */
(function (TL) {
  'use strict';
  const U = TL.U, M = TL.M;
  TL.V.data = function () {
    const s = M.season(), cl = s ? M.clubLab() : null, kb = Math.round(M.bytes() / 1024);
    const src = M.comps().map(c => { const d = M.dataInfo(c); return `<tr><td class="l"><b>${c} ${d.season}</b></td><td>${M.clubs(c).length}</td><td>${d.players}</td><td>${d.matches}</td><td class="l wrap">${U.esc(d.cols.length)} team match stats</td><td class="l wrap muted">${U.esc(d.source)}</td></tr>`; }).join('');
    return `<div class="grid g2"><section class="card"><div class="card-h"><div><h2>Your records</h2><p>Kept in this browser (${kb} KB). Nothing is uploaded.</p></div>${M.ok() ? U.st('st-complete', 'Saving') : U.st('st-bad', 'Storage blocked')}</div>
        <p class="small">${M.seasons().length} training season${M.seasons().length === 1 ? '' : 's'} · ${M.S.sessions.length} sessions · ${M.S.priorities.length} priorities · ${M.S.evidence.length} evidence notes · ${M.S.assignments.length} assignments · ${M.S.drills.length} club drills</p>
        <div class="ctl" style="margin-top:10px"><button class="btn g" data-a="backup">Download backup</button><label class="btn" style="cursor:pointer">Restore backup<input type="file" accept=".json,application/json" data-c="restore" hidden></label></div>
        <div class="ctl" style="margin-top:10px">${s ? `<button class="btn danger sm" data-a="delSeason">Delete ${U.esc(s.club)} ${s.comp} ${s.season}</button>` : ''}<button class="btn danger sm" data-a="wipe">Clear all Training Lab records</button></div>
        <p class="sub">Club Lab records are never changed or deleted from here.</p></section>
      <section class="card"><div class="card-h"><div><h2>Club Lab link</h2><p>Club Lab on this browser is read automatically. An analyst on another device uses <b>Send link to coach</b> on a finding, and the link adds it to this inbox.</p></div>${cl && cl.found ? U.st('st-complete', 'Linked') : U.st('st-empty', 'Not linked')}</div>
        ${s ? (cl.found ? `<p class="small">${U.plural(cl.teamWs.length, 'our-team season')} and ${U.plural(cl.oppWs.length, 'opponent file')} for ${U.esc(s.club)} ${s.comp} ${s.season}. ${U.plural(cl.findings.length, 'finding')}, ${cl.findings.filter(f => f.toTraining).length} sent to training.</p>` : `<p class="small">${cl.any ? 'Club Lab has records in this browser, but none for' : 'No Club Lab records in this browser for'} ${U.esc(s.club)} ${s.comp} ${s.season}. In Club Lab, set this club up under Our team (same competition and season) and its findings will flow here.</p>`) : '<p class="small">Choose your club first.</p>'}
        <div class="ctl"><a class="btn" href="../lab/index.html">Open Club Lab</a></div></section></div>
      <section class="card sec"><div class="card-h"><div><h2>Built-in data</h2><p>Built from Club Lab's season packs by tools/build_tl_data.py.</p></div></div>
        <div class="tw"><table><thead><tr><th class="l">Season</th><th>Clubs</th><th>Listed players</th><th>Matches</th><th class="l">Match stats</th><th class="l">Source</th></tr></thead><tbody>${src}</tbody></table></div></section>
      <section class="card sec"><div class="card-h"><div><h2>What isn't in the data</h2><p>Gaps that limit what Training Lab can show. Each could be added if the data is supplied.</p></div></div>
        <ul class="defs">
          <li><b>VFL positions.</b> 797 of 1,155 VFL-listed players had no listed position. Lines were filled in by hand (data-src/vfl-positions-2026.csv) as forward, back, midfield or ruck, so those players show a line rather than a specific position such as key forward.</li>
          <li><b>VFLW team match stats.</b> Only disposals, kicks, handballs, marks, hit-outs, tackles, goals and behinds per game. No contested possessions, clearances, inside 50s or pressure, so the match check leans on vision and Club Lab coding.</li>
          <li><b>Session times and venues.</b> Fixtures have dates and grounds but no bounce times, and no club has its training venue built in.</li>
          <li><b>2027 fixtures and lists.</b> Not out yet. A 2027 season uses the 2026 club list; plan a pre-season block and enter rounds by hand until the fixture and lists are supplied.</li>
          <li><b>Player photos.</b> Not included.</li>
          <li><b>Out of scope by design.</b> GPS, load, medical, injury and wellness data are not kept. Training status (full, modified, not training) has no reason field.</li></ul></section>`;
  };
  Object.assign(TL.A, {
    backup() { const s = M.season(); if (U.download(`training-lab-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(M.S, null, 1))) U.toast('Backup downloaded'); else U.toast('Downloads are blocked here'); },
    wipe() { if (!U.confirm2('wipe', 'Click again to clear every Training Lab record in this browser')) return; M.reset(); TL.go('week'); TL.render(); U.toast('Training Lab cleared'); },
    delSeason() { const s = M.season(); if (!U.confirm2('ds' + s.id, `Click again to delete ${s.club} ${s.comp} ${s.season} and everything in it`)) return; M.removeSeason(s.id); TL.render(); U.toast('Training season deleted'); }
  });
  TL.C.restore = function (el) {
    const f = el.files && el.files[0]; if (!f) return; const r = new FileReader();
    r.onload = () => { try { const o = JSON.parse(r.result); if (o.version !== 1 || !Array.isArray(o.seasons)) throw new Error('Not a Training Lab backup'); M.replace(o); TL.render(); U.toast('Backup restored'); } catch (e) { U.toast(e.message || 'That file could not be read'); } };
    r.readAsText(f);
  };
})(window.TL = window.TL || {});
