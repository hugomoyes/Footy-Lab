/* Footy Lab homepage drawing helpers: an AFL oval and the WAR rows. */
(function(){
var NS='http://www.w3.org/2000/svg';
function el(t,a,txt){var e=document.createElementNS(NS,t);for(var k in a)if(a[k]!=null)e.setAttribute(k,a[k]);if(txt!=null)e.textContent=txt;return e;}
/* An AFL oval drawn to scale: 165 m x 135 m, 50 m arcs, centre square and circles, goal squares and posts. */
function oval(o){
  o=o||{};var id=o.id||'ov',W=1650,H=1350,cx=W/2,cy=H/2,rx=800,ry=650,m=rx/82.5,st=o.stroke||'#fff',sw=o.sw||3;
  var s=el('svg',{viewBox:'0 0 '+W+' '+H,preserveAspectRatio:o.par||'xMidYMid meet','aria-hidden':'true',focusable:'false'});
  var defs=el('defs'),cp=el('clipPath',{id:id+'c'});cp.appendChild(el('ellipse',{cx:cx,cy:cy,rx:rx,ry:ry}));defs.appendChild(cp);s.appendChild(defs);
  if(o.fill)s.appendChild(el('ellipse',{cx:cx,cy:cy,rx:rx,ry:ry,fill:o.fill}));
  if(o.stripes){var g=el('g',{'clip-path':'url(#'+id+'c)'});for(var i=0;i<14;i++)g.appendChild(el('rect',{x:cx-rx+i*rx*2/14,y:0,width:rx*2/14,height:H,fill:o.stripes[i%2]}));s.appendChild(g);}
  var L=el('g',{fill:'none',stroke:st,'stroke-width':sw});
  L.appendChild(el('ellipse',{cx:cx,cy:cy,rx:rx,ry:ry}));
  var q=25*m;L.appendChild(el('rect',{x:cx-q,y:cy-q,width:2*q,height:2*q}));
  L.appendChild(el('circle',{cx:cx,cy:cy,r:5*m}));L.appendChild(el('circle',{cx:cx,cy:cy,r:1.5*m}));
  L.appendChild(el('line',{x1:cx-5*m,x2:cx+5*m,y1:cy,y2:cy}));
  var arcs=el('g',{'clip-path':'url(#'+id+'c)'});arcs.appendChild(el('circle',{cx:cx-rx,cy:cy,r:50*m}));arcs.appendChild(el('circle',{cx:cx+rx,cy:cy,r:50*m}));L.appendChild(arcs);
  var gw=6.4*m,gd=9*m;L.appendChild(el('rect',{x:cx-rx,y:cy-gw/2,width:gd,height:gw}));L.appendChild(el('rect',{x:cx+rx-gd,y:cy-gw/2,width:gd,height:gw}));
  s.appendChild(L);
  var P=el('g',{fill:st});[-1,1].forEach(function(sd){var x=cx+sd*rx;[[-gw/2,1.6],[gw/2,1.6],[-gw/2-6.4*m,1],[gw/2+6.4*m,1]].forEach(function(p){P.appendChild(el('circle',{cx:x,cy:cy+p[0],r:sw*2.2*p[1]}));});});
  s.appendChild(P);return s;
}
function warRows(){var W=window.LAB_WAR&&window.LAB_WAR.AFL;if(!W)return[];return Object.keys(W.p).map(function(k){var v=W.p[k],s=k.split('|');return{n:s[0],c:s[1],w:v[0],g:v[1],r:v[2]};}).sort(function(a,b){return a.r-b.r});}
function f2(x){return (x>0?'+':'')+x.toFixed(2);}
window.FL={el:el,oval:oval,warRows:warRows,f2:f2};
})();
