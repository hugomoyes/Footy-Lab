/* Training Lab: season plan. A pre-season block (weeks before round 1, each with an optional practice match),
   and rounds entered by hand for a season whose fixture isn't out yet. Results for those games are entered here too. */
(function (TL) {
  'use strict';
  const U = TL.U, M = TL.M;
  const sat = monday => U.addDays(monday, 5);

  TL.V.noWeeks = function () {
    const s = M.season();
    return `<div class="steps3 sec">${[['Add a pre-season block', 'Weeks before round 1. Plan Monday to Friday, AM and PM, with an optional practice match each week.', 'seasonPlan', 'Plan pre-season'], ['Enter rounds by hand', `The ${s.comp} ${s.season} fixture isn't in the data yet. Add each round's opponent and date; swap to the real fixture when it's out.`, 'seasonPlan', 'Add rounds'], ['Your list is loaded', `${M.squad().length} players from the ${s.club} ${s.comp} club list, with age, height and position.`, 'nav', 'Players']].map(([h, p, a, b], i) => `<div class="stepc"><span class="stepn">${i + 1}</span><div><h3>${h}</h3><p>${p}</p><button class="btn ${i ? '' : 'g'}" data-a="${a}" data-id="players">${b}</button></div></div>`).join('')}</div>`;
  };

  TL.A.seasonPlan = function () {
    const s = M.season(), ps = s.preseason || { start: '', weeks: 0, games: {} }, W = M.weeks().filter(w => w.kind === 'pre'), fx = M.fixture(), R = s.rounds || [];
    const clubs = M.clubs(s.comp);
    const firstRound = fx[0] || R.slice().sort((a, b) => (a.date || '').localeCompare(b.date || ''))[0];
    const defStart = ps.start || (firstRound && firstRound.date ? U.addDays(U.monday(firstRound.date), -7 * 14) : (String(s.season) === '2027' ? '2026-11-30' : ''));
    U.openDrawer(`<div class="drawer-h"><div><span class="k">${U.esc(s.club)} ${U.esc(s.comp)} ${U.esc(s.season)}</span><h2 id="drawerTitle">Pre-season and rounds</h2></div><button class="btn sm" data-a="closeD">Close</button></div>
      <div class="drawer-b">
        <fieldset class="fband fb-train"><legend><span class="lbl-act">Pre-season block</span></legend>
          <div class="form tx-psf"><label>Starts (Monday)<input type="date" id="psStart" value="${U.esc(defStart)}"></label><label>Weeks<input type="number" id="psWeeks" min="0" max="20" value="${ps.weeks || 14}"></label></div>
          <p class="sub" style="margin:6px 0 0">${firstRound ? `Round 1 is ${U.dayShort(firstRound.date)}. ` : ''}Set weeks to 0 to remove the block. Sessions in weeks you remove are kept but hidden.</p>
          <div class="ctl" style="margin-top:8px"><button class="btn g" id="psSave">${ps.weeks ? 'Update block' : 'Add pre-season block'}</button></div>
          ${W.length ? `<h3 style="margin-top:14px">Practice matches</h3><p class="sub" style="margin:0 0 6px">Leave the opponent blank for weeks without one.</p>
          <div class="tw"><table class="tx-pgt"><colgroup><col style="width:56px"><col style="width:32%"><col style="width:136px"><col><col style="width:46px"></colgroup><thead><tr><th class="l">Week</th><th class="l">Opponent</th><th class="l">Date</th><th class="l">Venue</th><th class="l">Home</th></tr></thead><tbody>
            ${W.map(w => { const g = (ps.games || {})[w.id] || {}; return `<tr data-pw="${w.id}"><td class="l">${U.esc(w.short)}<div class="sub" style="margin:0;font-size:11px">${U.dateNum(w.monday)}</div></td><td class="l"><input class="mini" list="tlClubs" data-f="opp" value="${U.esc(g.opp || '')}" placeholder="None"></td><td class="l"><input class="mini" type="date" data-f="date" value="${U.esc(g.date || sat(w.monday))}"></td><td class="l"><input class="mini" data-f="venue" value="${U.esc(g.venue || '')}"></td><td class="l"><input type="checkbox" data-f="isHome" ${g.isHome === false ? '' : 'checked'}></td></tr>`; }).join('')}</tbody></table></div>
          <div class="ctl" style="margin-top:8px"><button class="btn" id="pgSave">Save practice matches</button></div>` : ''}
        </fieldset>
        <fieldset class="fband fb-act" style="margin-top:12px"><legend><span class="lbl-act">Rounds</span></legend>
          ${fx.length ? `<p class="small">${fx.length} rounds come from the ${U.esc(s.comp)} ${U.esc(s.season)} fixture (${U.dayShort(fx[0].date)} to ${U.dayShort(fx[fx.length - 1].date)}).</p>` : `<p class="small">No ${U.esc(s.comp)} ${U.esc(s.season)} fixture in the data yet. Enter rounds by hand; each becomes a training week.</p>`}
          ${R.length ? `<ul class="notes-list">${R.slice().sort((a, b) => (a.date || '').localeCompare(b.date || '')).map(r => `<li><b>${U.esc(r.rd)}</b>${r.isHome ? '' : '@ '}${U.esc(r.opp)} · ${r.date ? U.dayShort(r.date) : 'no date'}${r.venue ? ' · ' + U.esc(r.venue) : ''}${r.us != null && r.us !== '' ? ` · ${r.us}-${r.them}` : ''} <button class="link" data-a="delRound" data-id="${r.id}">Remove</button></li>`).join('')}</ul>` : ''}
          <div class="form" style="margin-top:8px"><label>Round<input id="rdN" value="R${fx.length + R.length + 1}"></label><label>Date<input type="date" id="rdD"></label><label class="full">Opponent<input id="rdO" list="tlClubs" placeholder="Club"></label><label>Venue<input id="rdV"></label><label class="cb"><input type="checkbox" id="rdH" checked> Home game</label></div>
          <div class="ctl" style="margin-top:8px"><button class="btn" id="rdAdd">+ Add round</button></div></fieldset>
        <datalist id="tlClubs">${clubs.filter(c => c !== s.club).map(c => `<option value="${U.esc(c)}">`).join('')}</datalist>
      </div>`, d => {
      U.$('#psSave', d).onclick = () => { const st = U.$('#psStart', d).value, n = +U.$('#psWeeks', d).value; if (n > 0 && !st) return U.toast('Pick a start date'); M.setPreseason(st || ps.start || '2026-11-30', n); if (n > 0 && !M.weeks().some(w => w.id === s.weekId)) s.weekId = 'ps1'; if (n > 0 && !fx.length && !(s.rounds || []).length) s.weekId = 'ps1'; M.save(); TL.render(); TL.A.seasonPlan(); U.toast(n ? `Pre-season block: ${n} weeks from ${U.dayShort(U.monday(st || ps.start))}` : 'Pre-season block removed'); };
      const pg = U.$('#pgSave', d); if (pg) pg.onclick = () => { U.$$('[data-pw]', d).forEach(tr => { const g = { opp: U.$('[data-f=opp]', tr).value.trim(), date: U.$('[data-f=date]', tr).value, venue: U.$('[data-f=venue]', tr).value.trim(), isHome: U.$('[data-f=isHome]', tr).checked }; if (g.opp) M.setPractice(tr.dataset.pw, g); else M.setPractice(tr.dataset.pw, null); }); TL.render(); U.closeDrawer(); U.toast('Practice matches saved'); };
      U.$('#rdAdd', d).onclick = () => { const opp = U.val('rdO'), date = U.$('#rdD', d).value; if (!opp || !date) return U.toast('Add the opponent and date'); const r = M.addRound({ rd: U.val('rdN') || undefined, opp, date, venue: U.val('rdV'), isHome: U.$('#rdH', d).checked }); if (!M.weeks().some(w => w.id === s.weekId)) s.weekId = r.id; M.save(); TL.render(); TL.A.seasonPlan(); U.toast(`${r.rd} v ${opp} added`); };
    });
  };
  TL.A.delRound = function (id) { if (!U.confirm2('rd' + id, 'Click again to remove this round. Its sessions are kept but hidden')) return; M.removeRound(id); const s = M.season(); if (!M.weeks().some(w => w.id === s.weekId)) { s.weekId = (M.weeks()[0] || {}).id || ''; M.save(); } TL.render(); TL.A.seasonPlan(); };
  TL.A.saveResult = function () { const w = M.week(), u = U.val('resU'), t = U.val('resT'); if (u === '' || t === '') return U.toast('Enter both scores'); M.setResult(w.id, u, t); TL.render(); U.toast('Result saved. Now judge what the match showed'); };
  TL.A.clearResult = function () { const w = M.week(); M.setResult(w.id, '', ''); TL.render(); };
})(window.TL = window.TL || {});
