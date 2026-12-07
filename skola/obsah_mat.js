/* Škola so Sofiou — obsah predmetu: Matematika (NAVRH_SKOLA §9.1, §10).
   Generátory úloh so stabilnými kľúčmi, látka (pravidlá, hračky) a zloženie
   cvičnej prijímačky. Prenesené z trenažéra Matika na prijímačky (dev/skola/zdroj/,
   dev/skola/prenos_s0.js); odteraz sa upravuje tu.

   Pravidlá (stráži dev/test/test_skola_obsah.js):
   - náhoda len cez rnd()/ri()/pick()/shuffle() z jadra, nikdy náhoda prehliadača —
     ten istý seed musí dať tú istú úlohu;
   - kľúč generátora sa nemení ani nemaže (história pokusov); vyradený kľúč
     ide do "vyradene" v dev/test/vzorky/skola_kluce.json;
   - pomôcky (fmt, esc, numOpts, sova …) a runner úlohy sú v obsah_spolocne.js. */
'use strict';
skolaPredmet('mat', function(J){
'use strict';
/* ================= obrázky (SVG) ================= */
const INK='#1b2140';
const svgOpen=(w,h,lab)=>`<svg viewBox="0 0 ${w} ${h}" width="${w}" role="img" aria-label="${esc(lab||'obrázok')}" font-family="Nunito, sans-serif">`;
/* číselná os: n dielikov, lab{i:text} pod osou, let{i:'A'} nad osou, dots[i], major každý k-ty */
function numLine(o){
  const n=o.n, W=o.w||540, pad=28, st=(W-2*pad-14)/n, y=36;
  let s=svgOpen(W,74,'číselná os')+`<line x1="${pad-14}" y1="${y}" x2="${W-8}" y2="${y}" stroke="${INK}" stroke-width="2"/><path d="M${W-6} ${y} l-10 -5 v10z" fill="${INK}"/>`;
  for(let i=0;i<=n;i++){ const x=pad+i*st, big=o.major&&i%o.major===0||(o.lab&&o.lab[i]!==undefined)||(o.let&&o.let[i]!==undefined);
    s+=`<line x1="${x}" y1="${y-(big?9:5)}" x2="${x}" y2="${y+(big?9:5)}" stroke="${INK}" stroke-width="${big?2:1.4}"/>`;
    if(o.lab&&o.lab[i]!==undefined) s+=`<text x="${x}" y="${y+27}" text-anchor="middle" font-size="15" font-weight="800" fill="${INK}">${o.lab[i]}</text>`;
    if(o.let&&o.let[i]!==undefined) s+=`<text x="${x}" y="${y-15}" text-anchor="middle" font-size="16" font-weight="800" font-style="italic" fill="${INK}">${o.let[i]}</text>`;
    if(o.dots&&o.dots.includes(i)) s+=`<circle cx="${x}" cy="${y}" r="6.5" fill="${INK}"/>`; }
  return s+'</svg>';
}
/* štvorčeková sieť s mnohouholníkmi: shapes [{pts:[[x,y],..], fill, lab:[x,y,text]}] */
function gridFig(o){
  const c=o.c||22, W=o.w*c+2, H=o.h*c+2; let s=svgOpen(W,H,o.lab||'štvorčeková sieť')+`<g transform="translate(1 1)">`;
  for(let x=0;x<=o.w;x++) s+=`<line x1="${x*c}" y1="0" x2="${x*c}" y2="${o.h*c}" stroke="#b9bdd2" stroke-width="1"/>`;
  for(let y=0;y<=o.h;y++) s+=`<line x1="0" y1="${y*c}" x2="${o.w*c}" y2="${y*c}" stroke="#b9bdd2" stroke-width="1"/>`;
  for(const sh of o.shapes||[]){ s+=`<polygon points="${sh.pts.map(p=>p[0]*c+','+p[1]*c).join(' ')}" fill="${sh.fill||'none'}" stroke="${sh.stroke||INK}" stroke-width="${sh.sw||2.6}" stroke-linejoin="round"/>`;
    if(sh.lab) s+=`<text x="${sh.lab[0]*c}" y="${sh.lab[1]*c+6}" text-anchor="middle" font-size="18" font-weight="800" fill="${INK}">${sh.lab[2]}</text>`; }
  return s+'</g></svg>';
}
/* stĺpcový graf: cats, series [{name,color,vals}], max, step */
function barChart(o){
  const W=o.w||520, H=230, L=40, B=40, T=14, R=10, cw=(W-L-R)/o.cats.length, ns=o.series.length, bw=Math.min(26,(cw-14)/ns);
  const yy=v=>H-B-(H-B-T)*v/o.max; let s=svgOpen(W,H+(ns>1?20:0),'stĺpcový graf');
  for(let v=0;v<=o.max;v+=o.step) s+=`<line x1="${L}" y1="${yy(v)}" x2="${W-R}" y2="${yy(v)}" stroke="#d5d8e6"/><text x="${L-6}" y="${yy(v)+5}" text-anchor="end" font-size="13" fill="${INK}" font-weight="700">${v}</text>`;
  o.cats.forEach((cat,i)=>{ const x0=L+i*cw+(cw-bw*ns)/2;
    o.series.forEach((se,j)=>{ const v=se.vals[i]; if(v>0) s+=`<rect x="${x0+j*bw}" y="${yy(v)}" width="${bw-2}" height="${yy(0)-yy(v)}" fill="${se.color}" stroke="${INK}" stroke-width=".8"/>`; });
    s+=`<text x="${L+i*cw+cw/2}" y="${H-B+20}" text-anchor="middle" font-size="13" font-weight="800" fill="${INK}">${o.cats[i]}</text>`; });
  s+=`<line x1="${L}" y1="${T}" x2="${L}" y2="${H-B}" stroke="${INK}" stroke-width="1.6"/><line x1="${L}" y1="${H-B}" x2="${W-R}" y2="${H-B}" stroke="${INK}" stroke-width="1.6"/>`;
  if(o.ylab) s+=`<text x="12" y="${(H-B)/2+10}" font-size="12" font-weight="700" fill="${INK}" transform="rotate(-90 12 ${(H-B)/2+10})" text-anchor="middle">${o.ylab}</text>`;
  if(ns>1){ let x=L; o.series.forEach(se=>{ s+=`<rect x="${x}" y="${H+3}" width="14" height="14" fill="${se.color}" stroke="${INK}" stroke-width=".8"/><text x="${x+19}" y="${H+15}" font-size="13" font-weight="700" fill="${INK}">${se.name}</text>`; x+=se.name.length*7.5+40; }); }
  return s+'</svg>';
}
const tableFig=(head,rows)=>`<table class="ftab"><thead><tr>${head.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
/* kocky v šikmom premietaní: H[r][c], r=0 zadný rad */
function cubes(H,o){
  o=o||{}; const s=o.s||30, R=H.length, Cn=H[0].length, cubesL=[];
  for(let r=0;r<R;r++){ const d=R-1-r; for(let c=0;c<Cn;c++) for(let z=0;z<H[r][c];z++) cubesL.push({c,d,z}); }
  cubesL.sort((a,b)=>b.d-a.d||a.z-b.z||a.c-b.c);
  const maxZ=Math.max(1,...H.flat()), W=Cn*s+R*s/2+4, Hh=maxZ*s+R*s/2+4, ox=2, oy=maxZ*s+R*s/2+2;
  let out=svgOpen(W,Hh,'stavba z kociek');
  for(const k of cubesL){ const X=ox+k.c*s+k.d*s/2, Y=oy-k.z*s-k.d*s/2, h=s/2;
    out+=`<g stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"><rect x="${X}" y="${Y-s}" width="${s}" height="${s}" fill="#ffd27a"/><polygon points="${X},${Y-s} ${X+s},${Y-s} ${X+s+h},${Y-s-h} ${X+h},${Y-s-h}" fill="#ffe9b3"/><polygon points="${X+s},${Y} ${X+s+h},${Y-h} ${X+s+h},${Y-s-h} ${X+s},${Y-s}" fill="#e9ac45"/></g>`; }
  return out+'</svg>';
}
/* pohľad: stĺpce výšok -> štvorčeky */
function viewFig(cols,s){
  s=s||18; const mh=Math.max(1,...cols), W=cols.length*s+2, H=mh*s+2; let o=svgOpen(W,H,'pohľad na stavbu');
  cols.forEach((h,i)=>{ for(let z=0;z<h;z++) o+=`<rect x="${1+i*s}" y="${1+(mh-1-z)*s}" width="${s}" height="${s}" fill="#ffd27a" stroke="${INK}" stroke-width="1.3"/>`; });
  return o+`<line x1="0" y1="${H-1}" x2="${W}" y2="${H-1}" stroke="${INK}" stroke-width="2"/></svg>`;
}
/* pohľad zhora so zakódovanými výškami */
function topCode(H,s){
  s=s||34; const R=H.length, C=H[0].length; let o=svgOpen(C*s+2,R*s+26,'pohľad zhora');
  for(let r=0;r<R;r++) for(let c=0;c<C;c++) if(H[r][c]) o+=`<rect x="${1+c*s}" y="${1+r*s}" width="${s}" height="${s}" fill="#fff3d6" stroke="${INK}" stroke-width="1.6"/><text x="${1+c*s+s/2}" y="${1+r*s+s/2+7}" text-anchor="middle" font-size="19" font-weight="800" fill="${INK}">${H[r][c]}</text>`;
  return o+`<text x="${(C*s)/2+1}" y="${R*s+21}" text-anchor="middle" font-size="12" font-weight="800" fill="#59627f">predná strana</text></svg>`;
}
/* analógové hodiny */
function clockFig(h,m,size){
  size=size||150; const r=size/2-6, c=size/2; let s=svgOpen(size,size,`hodiny ${h}.${String(m).padStart(2,'0')}`)+`<circle cx="${c}" cy="${c}" r="${r}" fill="#fff" stroke="${INK}" stroke-width="3"/>`;
  for(let i=0;i<60;i++){ const a=i*6*Math.PI/180, big=i%5===0, r1=r-(big?10:5); s+=`<line x1="${c+r1*Math.sin(a)}" y1="${c-r1*Math.cos(a)}" x2="${c+(r-2)*Math.sin(a)}" y2="${c-(r-2)*Math.cos(a)}" stroke="${INK}" stroke-width="${big?2.4:1}"/>`; if(big){ const n=i/5||12, r2=r-22; s+=`<text x="${c+r2*Math.sin(a)}" y="${c-r2*Math.cos(a)+5}" text-anchor="middle" font-size="${size/11}" font-weight="800" fill="${INK}">${n}</text>`; } }
  const ah=((h%12)+m/60)*30*Math.PI/180, am=m*6*Math.PI/180;
  s+=`<line class="hh" x1="${c}" y1="${c}" x2="${c+r*0.5*Math.sin(ah)}" y2="${c-r*0.5*Math.cos(ah)}" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><line class="mh" x1="${c}" y1="${c}" x2="${c+r*0.78*Math.sin(am)}" y2="${c-r*0.78*Math.cos(am)}" stroke="#d9650f" stroke-width="3.2" stroke-linecap="round"/><circle cx="${c}" cy="${c}" r="4.5" fill="${INK}"/>`;
  return s+'</svg>';
}
/* zápalky: trojuholníky alebo štvorce v rade, prvé k útvarov */
function matchFig(kind,k){
  const s=30, h=s*0.87; let out='', x0=6; const st=(x1,y1,x2,y2)=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#c98a3a" stroke-width="4" stroke-linecap="round"/><circle cx="${x2}" cy="${y2}" r="3.6" fill="#b3261e"/>`;
  for(let n=1;n<=k;n++){
    if(kind==='tri'){ const B=j=>[x0+j*s,62], T=j=>[x0+s/2+j*s,62-h]; const pts=[]; for(let j=0;pts.length<n+2;j++){ pts.push(B(j)); if(pts.length<n+2) pts.push(T(j)); }
      for(let i=0;i<pts.length-1;i++) out+=st(...pts[i],...pts[i+1]);
      for(let j=0;j<Math.ceil(n/2);j++) out+=st(...B(j),...B(j+1));
      for(let j=0;j<Math.floor(n/2);j++) out+=st(...T(j),...T(j+1));
      x0+=(Math.ceil(n/2)+(n%2?0:0.5))*s+28; }
    else { for(let i=0;i<n;i++){ const x=x0+i*s; out+=st(x,62,x+s,62)+st(x,32,x+s,32)+st(x+s,62,x+s,32); if(i===0) out+=st(x,62,x,32); } x0+=n*s+28; }
  }
  return svgOpen(x0,72,'útvary zo zápaliek')+out+'</svg>';
}
/* štvorec / trojuholník s kružnicou nad stranou */
function sqCircleFig(tri){
  if(!tri){ const ex=40-65*Math.cos(0.6), ey=105-65*Math.sin(0.6);
    return `<svg viewBox="-34 18 230 172" width="230" role="img" aria-label="štvorec ABCD a kružnica k" font-family="Nunito, sans-serif"><rect x="40" y="40" width="130" height="130" fill="none" stroke="${INK}" stroke-width="2.4"/><circle cx="40" cy="105" r="65" fill="none" stroke="#4a43c9" stroke-width="2.2"/><circle cx="40" cy="105" r="3.6" fill="${INK}"/><circle cx="${ex}" cy="${ey}" r="3.6" fill="${INK}"/><text x="${ex-15}" y="${ey-2}" font-size="15" font-weight="800" fill="${INK}">E</text>
    <text x="27" y="186" font-size="15" font-weight="800" fill="${INK}">A</text><text x="174" y="186" font-size="15" font-weight="800" fill="${INK}">B</text><text x="174" y="36" font-size="15" font-weight="800" fill="${INK}">C</text><text x="27" y="36" font-size="15" font-weight="800" fill="${INK}">D</text><text x="46" y="110" font-size="15" font-weight="800" fill="${INK}">S</text><text x="-28" y="160" font-size="16" font-weight="800" font-style="italic" fill="#4a43c9">k</text></svg>`; }
  const A=[40,170],B=[170,170],C=[105,170-130*0.866],S=[(B[0]+C[0])/2,(B[1]+C[1])/2];
  return svgOpen(260,200,'trojuholník ABC a kružnica k').replace('viewBox="0 0 260 200"','viewBox="0 -10 260 200"')+`<polygon points="${A} ${B} ${C}" fill="none" stroke="${INK}" stroke-width="2.4"/><circle cx="${S[0]}" cy="${S[1]}" r="65" fill="none" stroke="#4a43c9" stroke-width="2.2"/><circle cx="${S[0]}" cy="${S[1]}" r="3.6" fill="${INK}"/><circle cx="${S[0]+65*0.94}" cy="${S[1]-65*0.34}" r="3.6" fill="${INK}"/>
  <text x="${A[0]-14}" y="${A[1]+16}" font-size="15" font-weight="800" fill="${INK}">A</text><text x="${B[0]+4}" y="${B[1]+16}" font-size="15" font-weight="800" fill="${INK}">B</text><text x="${C[0]-6}" y="${C[1]-8}" font-size="15" font-weight="800" fill="${INK}">C</text><text x="${S[0]+8}" y="${S[1]+2}" font-size="15" font-weight="800" fill="${INK}">S</text><text x="${S[0]+65*0.94+6}" y="${S[1]-65*0.34-4}" font-size="15" font-weight="800" fill="${INK}">D</text></svg>`;
}
/* kružnice v obdĺžniku n×m */
function circlesFig(n,m,lab){
  const r=22, W=n*2*r, H=m*2*r; let s=svgOpen(W+40,H+40,'kružnice v obdĺžniku')+`<g transform="translate(20 20)"><rect x="0" y="0" width="${W}" height="${H}" fill="none" stroke="${INK}" stroke-width="2.4"/>`;
  for(let i=0;i<n;i++) for(let j=0;j<m;j++) s+=`<circle cx="${r+i*2*r}" cy="${r+j*2*r}" r="${r}" fill="none" stroke="#4a43c9" stroke-width="2"/><circle cx="${r+i*2*r}" cy="${r+j*2*r}" r="2.4" fill="${INK}"/>`;
  if(lab) s+=`<text x="-14" y="${H+14}" font-size="14" font-weight="800" fill="${INK}">${lab[0]}</text><text x="${W+4}" y="${H+14}" font-size="14" font-weight="800" fill="${INK}">${lab[1]}</text><text x="${W+4}" y="-4" font-size="14" font-weight="800" fill="${INK}">${lab[2]}</text><text x="-14" y="-4" font-size="14" font-weight="800" fill="${INK}">${lab[3]}</text>`;
  return s+'</g></svg>';
}
/* rovinné útvary pre súmernosť */
const SHAPES={
  stvorec:{n:'štvorec',p:[[0,0],[1,0],[1,1],[0,1]],ax:4,st:true},
  obdlznik:{n:'obdĺžnik',p:[[0,0],[1.6,0],[1.6,1],[0,1]],ax:2,st:true},
  kosostvorec:{n:'kosoštvorec',p:[[0.8,0],[1.6,0.6],[0.8,1.2],[0,0.6]],ax:2,st:true},
  rovnobeznik:{n:'rovnobežník',p:[[0.4,0],[1.7,0],[1.3,1],[0,1]],ax:0,st:true},
  lichobeznik:{n:'rovnoramenný lichobežník',p:[[0.35,0],[1.25,0],[1.6,1],[0,1]],ax:1,st:false},
  rovnostr:{n:'rovnostranný trojuholník',p:[[0.6,0],[1.2,1.04],[0,1.04]],ax:3,st:false},
  sestuh:{n:'pravidelný šesťuholník',p:[[0.35,0],[1.05,0],[1.4,0.6],[1.05,1.2],[0.35,1.2],[0,0.6]],ax:6,st:true},
  sipka:{n:'šípka',p:[[0,0.35],[0.9,0.35],[0.9,0],[1.5,0.6],[0.9,1.2],[0.9,0.85],[0,0.85]],ax:1,st:false},
  kriz:{n:'krížik',p:[[0.4,0],[0.8,0],[0.8,0.4],[1.2,0.4],[1.2,0.8],[0.8,0.8],[0.8,1.2],[0.4,1.2],[0.4,0.8],[0,0.8],[0,0.4],[0.4,0.4]],ax:4,st:true},
  vrtulka:{n:'vrtuľka',p:[[0,0],[0.7,0],[0.7,0.5],[1.2,0.5],[1.2,1.2],[0.5,1.2],[0.5,0.7],[0,0.7]],ax:0,st:true},
  pravouhly:{n:'pravouhlý trojuholník',p:[[0,0],[0,1.1],[1.4,1.1]],ax:0,st:false},
  sikmyL:{n:'útvar L',p:[[0,0],[0.5,0],[0.5,0.7],[1.2,0.7],[1.2,1.2],[0,1.2]],ax:0,st:false},
};
function shapeSvg(k,sz){ sz=sz||70; const P=SHAPES[k].p, mx=Math.max(...P.map(p=>p[0])), my=Math.max(...P.map(p=>p[1])), sc=sz/Math.max(mx,my);
  return `<svg viewBox="-4 -4 ${mx*sc+8} ${my*sc+8}" width="${mx*sc+8}" role="img" aria-label="${SHAPES[k].n}"><polygon points="${P.map(p=>p[0]*sc+','+p[1]*sc).join(' ')}" fill="#cfd3f5" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/></svg>`; }
function shapesRow(keys,labels){ let x=0, parts=[]; const sz=64;
  for(const [i,k] of keys.entries()){ const P=SHAPES[k].p, mx=Math.max(...P.map(p=>p[0])), my=Math.max(...P.map(p=>p[1])), sc=sz/Math.max(mx,my);
    parts.push(`<g transform="translate(${x+4} ${4+(sz-my*sc)/2})"><polygon points="${P.map(p=>p[0]*sc+','+p[1]*sc).join(' ')}" fill="#cfd3f5" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/></g>${labels?`<text x="${x+4+mx*sc/2}" y="${sz+26}" text-anchor="middle" font-size="16" font-weight="800" fill="${INK}">${labels[i]}</text>`:''}`); x+=mx*sc+26; }
  return svgOpen(x,sz+(labels?34:12),'geometrické útvary')+parts.join('')+'</svg>'; }
/* telesá v šikmom premietaní */
function solidSvg(k,w){
  w=w||130; const o=`<svg viewBox="0 0 130 120" width="${w}" role="img" aria-label="${k}">`, L=`stroke="${INK}" stroke-width="2" fill="none" stroke-linejoin="round"`, D=`stroke="${INK}" stroke-width="1.4" stroke-dasharray="5 4" fill="none"`;
  if(k==='kocka') return o+`<path d="M20 105 h60 v-60 h-60 z M20 45 l25 -25 h60 l-25 25 M80 105 l25 -25 v-60" ${L}/><path d="M20 105 l25 -25 h60 M45 80 v-60" ${D}/></svg>`;
  if(k==='kvader') return o+`<path d="M8 100 h80 v-45 h-80 z M8 55 l25 -22 h80 l-25 22 M88 100 l25 -22 v-45" ${L}/><path d="M8 100 l25 -22 h80 M33 78 v-45" ${D}/></svg>`;
  if(k==='ihlan4') return o+`<path d="M15 100 h70 l28 -22 M15 100 l50 -88 l20 88 M65 12 l48 66" ${L}/><path d="M15 100 l28 -22 h70 M43 78 l22 -66" ${D}/></svg>`;
  if(k==='ihlan3') return o+`<path d="M12 100 h85 l-44 -88 z M97 100 l15 -30 l-59 -58" ${L}/><path d="M12 100 l100 -30" ${D}/></svg>`;
  if(k==='valec') return o+`<ellipse cx="65" cy="22" rx="40" ry="12" ${L}/><path d="M25 22 v76 M105 22 v76 M25 98 a40 12 0 0 0 80 0" ${L}/><path d="M25 98 a40 12 0 0 1 80 0" ${D}/></svg>`;
  if(k==='kuzel') return o+`<path d="M25 98 l40 -86 l40 86 M25 98 a40 12 0 0 0 80 0" ${L}/><path d="M25 98 a40 12 0 0 1 80 0" ${D}/></svg>`;
  return o+'</svg>';
}
/* L-tvar / plánik z dvoch obdĺžnikov v štvorčekovej sieti */
function rectsFig(rects,w,h,c){ return gridFig({w,h,c:c||18,shapes:rects.map(r=>({pts:[[r[0],r[1]],[r[0]+r[2],r[1]],[r[0]+r[2],r[1]+r[3]],[r[0],r[1]+r[3]]],fill:r[4]||'rgba(74,67,201,.18)'}))}); }


/* ================= témy ================= */
const TOPICS=[
 {id:'cisla',ic:'🔢',n:'Čísla a číslice',d:'miesto číslic, kartičky, párne, kódy, ciferný súčet'},
 {id:'zaok',ic:'🎯',n:'Zaokrúhľovanie',d:'desiatky, stovky, tisícky; najmenšie a najväčšie'},
 {id:'os',ic:'📏',n:'Číselná os',d:'dieliky, vzdialenosť, rovnako ďaleko'},
 {id:'poradie',ic:'🧮',n:'Poradie operácií',d:'zátvorky, „ktorým výpočtom zistíme“'},
 {id:'zvysok',ic:'🍬',n:'Delenie so zvyškom',d:'zvyšok je vždy menší ako deliteľ'},
 {id:'zlomky',ic:'🍕',n:'Časť z celku',d:'tretina, štvrtina; z časti na celok'},
 {id:'pasiky',ic:'📊',n:'Slovné úlohy s pásikmi',d:'o viac, krát viac, myslím si číslo'},
 {id:'usudok',ic:'🔁',n:'Úsudok a pravidelnosti',d:'rovnaké ceny, výmena, zápalky, každý 3. deň'},
 {id:'jednotky',ic:'💶',n:'Peniaze a jednotky',d:'€ a centy, km–m–dm–cm–mm, kg a g'},
 {id:'cas',ic:'⏰',n:'Čas',d:'hodiny a minúty, trvanie, o koľkej'},
 {id:'kombi',ic:'🎲',n:'Koľko možností?',d:'páry, obedy, oblečenie, rozsadenie'},
 {id:'logika',ic:'🧩',n:'Logika a „určite pravdivé“',d:'kto má čo, poradie v rade, skupiny'},
 {id:'grafy',ic:'📈',n:'Grafy a tabuľky',d:'čítanie stĺpcových grafov'},
 {id:'obvod',ic:'⬛',n:'Obvod a štvorčeky',d:'obdĺžnik, štvorec, sieť, dlaždice'},
 {id:'kruh',ic:'⭕',n:'Kruh a kružnica',d:'polomer, priemer, kružnice v útvaroch'},
 {id:'sumer',ic:'🦋',n:'Súmernosť',d:'osová a stredová, písmená, útvary'},
 {id:'telesa',ic:'🧊',n:'Telesá a kocky',d:'steny, hrany, vrcholy, stavby, pohľady'},
];
const TI=Object.fromEntries(TOPICS.map((t,i)=>[t.id,i]));
/* ================= konštruktory úloh ================= */
const G=J.G, reg=J.reg; /* register so stabilnými kľúčmi (skola_jadro.js) */
const OPEN=(q,v,ex,o={})=>({kind:'open',q,ans:{v,type:o.type||'num',unit:o.unit||''},A:o.A||(o.type==='time'?tm(v)+' hod.':(Array.isArray(v)?v.map(fmt).join(' a '):fmt(v))+(o.unit?' '+unitPl(o.unit,v):'')),dist:o.dist||[],distStr:o.distStr,fig:o.fig,ex,hint:o.hint});
const MC=(q,opts,a,ex,o={})=>({kind:'mc',q,opts,a,ex,fig:o.fig,optFigs:o.optFigs});
const MULTI=(q,items,ex,o={})=>({kind:'multi',q,opts:items.map(x=>x[0]),ok:items.map(x=>!!x[1]),why:items.map(x=>x[2]||''),ex,fig:o.fig,optFigs:o.optFigs});
const mcNum=(q,a,dist,ex,o={})=>{ const r=numOpts(a,dist,o.f); return MC(q,r.opts,r.a,ex,o); };
const ok=b=>b?'✓ pravda':'✗ nepravda';
const unitPl=(u,v)=>u==='minút'?pl(v,'minúta','minúty','minút'):u==='centov'?pl(v,'cent','centy','centov'):u;
function toMC(Q){
  if(Q.kind!=='open') return Q;
  if(Q.distStr){ const all=shuffle([Q.A,...Q.distStr.slice(0,3)]); return {...Q,kind:'mc',opts:all,a:all.indexOf(Q.A)}; }
  const f=Q.ans.type==='time'?(v=>tm(v)+' hod.'):(v=>fmt(v)+(Q.ans.unit?' '+unitPl(Q.ans.unit,v):''));
  const r=numOpts(Q.ans.v,Q.dist,f); return {...Q,kind:'mc',opts:r.opts,a:r.a};
}
const PLACE=['jednotiek','desiatok','stoviek','tisícok','desaťtisícok','stotisícok','miliónov'];
const PLACE1=['jednotky','desiatky','stovky','tisícky','desaťtisícky','stotisícky'];
const numW=['','jedno','dvoj','troj','štvor','päť','šesť','sedem'];

/* ================= 1 ČÍSLA A ČÍSLICE ================= */
reg('cisla',1,'open','mat.cisla.cislica_na_mieste',()=>{ const n=ri(102345,987654), p=ri(1,5), d=digits(n).reverse()[p];
  return OPEN(`Ktorá číslica je v čísle <b>${fmt(n)}</b> na mieste <b>${PLACE[p]}</b>?`,d,[
    'Rády počítame <b>sprava</b>: jednotky, desiatky, stovky, tisícky, desaťtisícky, stotisícky.',
    `Čísla ${fmt(n)} rozpíšeme: ${digits(n).map((x,i,a)=>`<b>${x}</b>&nbsp;${PLACE1[a.length-1-i]}`).join(', ')}.`,
    `Na mieste ${PLACE[p]} je číslica <b>${d}</b>.`],{dist:digits(n).filter(x=>x!==d)}); });
reg('cisla',2,'open','mat.cisla.karticky',()=>{ let ds,task,res,cands;
  const TASKS=[['najmenšie','párne',x=>x%2===0,false],['najväčšie','nepárne',x=>x%2===1,true],['najmenšie','deliteľné piatimi',x=>x%5===0,false],['najväčšie','párne',x=>x%2===0,true],['najmenšie','nepárne',x=>x%2===1,false]];
  do{ ds=shuffle(range(0,9)).slice(0,4); if(rnd()<.7&&!ds.includes(0)) ds[ri(0,3)]=0; ds=[...new Set(ds)]; task=pick(TASKS);
    cands=perms(ds).filter(p=>p[0]!==0).map(p=>+p.join('')).filter(task[2]); }while(ds.length<4||cands.length<2);
  res=task[3]?Math.max(...cands):Math.min(...cands);
  const ends=[...new Set(cands.map(c=>c%10))].sort((a,b)=>a-b), best=ends.map(e=>{ const f=cands.filter(c=>c%10===e); return [e,task[3]?Math.max(...f):Math.min(...f)]; });
  const all=perms(ds).filter(p=>p[0]!==0).map(p=>+p.join(''));
  return OPEN(`Lucka má kartičky s číslicami <b>${ds.join(', ')}</b>. Kladie ich vedľa seba a tvorí štvorciferné čísla (každú kartičku použije raz). Aké je <b>${task[0]} ${task[1]}</b> štvorciferné číslo, ktoré môže vytvoriť?`,res,[
    `Štvorciferné číslo <b>nesmie začínať nulou</b>.`,
    task[1]==='párne'?'Párne číslo končí číslicou 0, 2, 4, 6 alebo 8.':task[1]==='nepárne'?'Nepárne číslo končí číslicou 1, 3, 5, 7 alebo 9.':'Číslo deliteľné piatimi končí číslicou 0 alebo 5.',
    `Vyskúšame každú vhodnú poslednú číslicu a zvyšok usporiadame ${task[3]?'od najväčšej':'od najmenšej'} (bez nuly na začiatku): ${best.map(b=>`končí ${b[0]} → ${fmt(b[1])}`).join('; ')}.`,
    `${cap(task[0])} z nich je <b>${fmt(res)}</b>.`],{dist:[task[3]?Math.min(...cands):Math.max(...cands),task[3]?Math.max(...all):Math.min(...all),...best.map(b=>b[1])]}); });
const cap=s=>s[0].toUpperCase()+s.slice(1);
reg('cisla',2,'mc','mat.cisla.sucet_krajnych_cisel',()=>{ const kinds=[['najväčšieho párneho',k=>10**k-2],['najväčšieho nepárneho',k=>10**k-1],['najmenšieho párneho',k=>10**(k-1)],['najmenšieho nepárneho',k=>10**(k-1)+1]];
  let k1,k2,a,b,op,r,pl;
  do{ k1=ri(2,4); k2=ri(3,5); if(k1===k2) continue; a=pick(kinds); b=pick(kinds); op=pick(['súčet','rozdiel']);
    const x=a[1](k1), y=b[1](k2); r=op==='súčet'?x+y:Math.abs(x-y); pl=ri(1,Math.min(4,String(r).length-1)); }while(!r||k1===k2||String(r).length<3);
  const x=a[1](k1), y=b[1](k2), d=digits(r).reverse()[pl];
  const big=Math.max(x,y), small=Math.min(x,y);
  return mcNum(`Ema správne vypočítala ${op} ${a[0]} ${numW[k1]}ciferného čísla a ${b[0]} ${numW[k2]}ciferného čísla. Ktorú číslicu mal výsledok na mieste <b>${PLACE[pl]}</b>?`,d,shuffle(range(0,9).filter(z=>z!==d)),[
    `${cap(a[0].replace(/ho(?= |$)/g,''))} ${numW[k1]}ciferné číslo je <b>${fmt(x)}</b>.`,
    `${cap(b[0].replace(/ho(?= |$)/g,''))} ${numW[k2]}ciferné číslo je <b>${fmt(y)}</b>.`,
    op==='súčet'?`Súčet: ${fmt(x)} + ${fmt(y)} = <b>${fmt(r)}</b>.`:`Rozdiel (väčšie mínus menšie): ${fmt(big)} − ${fmt(small)} = <b>${fmt(r)}</b>.`,
    `Na mieste ${PLACE[pl]} je číslica <b>${d}</b>.`]); });
reg('cisla',3,'open','mat.cisla.skrtanie_cislic',()=>{ let n,want,par,best,allv;
  const idx=[]; for(let a=0;a<9;a++)for(let b=a+1;b<9;b++)for(let c=b+1;c<9;c++)for(let d=c+1;d<9;d++)for(let e=d+1;e<9;e++) idx.push([a,b,c,d,e]);
  do{ n=shuffle(range(1,9)).join(''); want=pick(['najmenšie','najväčšie']); par=pick(['párne','nepárne']);
    allv=idx.map(ix=>+ix.map(i=>n[i]).join('')); const vals=allv.filter(v=>par==='párne'?v%2===0:v%2===1);
    best=vals.length?(want==='najmenšie'?Math.min(...vals):Math.max(...vals)):null; }while(best===null);
  const naive=want==='najmenšie'?Math.min(...allv):Math.max(...allv);
  return OPEN(`Erik škrtol z čísla <b>${fmt(+n)}</b> štyri číslice tak, že dostal <b>${want} možné päťciferné ${par}</b> číslo. Ktoré číslo dostal? (Poradie ostatných číslic sa nemení.)`,best,[
    'Z deviatich číslic ostane päť a <b>ich poradie sa nemení</b>.',
    `${want==='najmenšie'?'Najmenšie':'Najväčšie'} číslo: na prvé miesto vyberieme čo ${want==='najmenšie'?'najmenšiu':'najväčšiu'} číslicu, ale tak, aby za ňou ostalo ešte dosť číslic. Potom rovnako ďalšie miesta.`,
    `Posledná číslica musí byť ${par==='párne'?'párna':'nepárna'}.`,
    naive!==best?`Bez tejto podmienky by vyšlo ${fmt(naive)}, ale to nie je ${par} číslo.`:`Najlepšie číslo ${fmt(naive)} už podmienku spĺňa.`,
    `Výsledok: <b>${fmt(best)}</b>.`],{dist:[naive,best+2,best-2,best+10]}); });
function cifSet(S,rel){ const out=[]; for(let n=1000;n<=9999;n++){ const d=digits(n); if(sum(d)===S&&rel(d)) out.push(n);} return out; }
reg('cisla',3,'open','mat.cisla.ciferny_sucet_pocet',()=>{ let S,dd,list,typ;
  do{ S=ri(6,11); dd=ri(2,6); typ=pick(['tu','dj']); list=cifSet(S,typ==='tu'?d=>d[0]===d[3]+dd:d=>d[2]===d[0]-dd); }while(list.length<3||list.length>12);
  const cond=typ==='tu'?`číslicu na mieste tisícok o ${dd} väčšiu ako číslicu na mieste jednotiek`:`číslicu na mieste desiatok o ${dd} menšiu ako číslicu na mieste tisícok`;
  const grp={}; list.forEach(x=>{ const key=typ==='tu'?`jednotky ${x%10}, tisícky ${Math.floor(x/1000)}`:`tisícky ${Math.floor(x/1000)}, desiatky ${Math.floor(x/10)%10}`; (grp[key]=grp[key]||[]).push(x); });
  return OPEN(`Koľko je všetkých štvorciferných čísel, ktoré majú <b>súčet číslic ${S}</b> a ${cond}?`,list.length,[
    'Postupujeme <b>systematicky</b>: najprv zvolíme dvojicu viazaných číslic, potom rozdelíme zvyšok súčtu na zvyšné dve miesta.',
    ...Object.entries(grp).map(([k,v])=>`${k} → ${v.map(fmt).join(', ')}`),
    `Spolu <b>${list.length}</b> ${pl(list.length,'číslo','čísla','čísel')}.`],{dist:[list.length+1,list.length-1,list.length+2,list.length*2]}); });
reg('cisla',3,'multi','mat.cisla.ciferny_sucet_tvrdenia',()=>{ let S,dd,list;
  do{ S=ri(7,10); dd=ri(2,4); list=cifSet(S,d=>d[3]===d[2]-dd); }while(list.length<4||list.length>11);
  const ev=list.filter(x=>x%2===0).length, lt=list.filter(x=>x<2000).length, mn=Math.min(...list), mx=Math.max(...list);
  const P=[
    t=>{ const v=t?list.length:list.length+pick([1,-1]); return [`Napísal ${v} ${pl(v,'číslo','čísla','čísel')}.`,t,`napísal ${list.length} ${pl(list.length,'číslo','čísla','čísel')}`]; },
    t=>{ let v=mn; if(!t){ const o=list.filter(x=>x!==mn); v=o.length?pick(o):mn+1; } return [`Najmenšie z nich je ${fmt(v)}.`,t,`najmenšie je ${fmt(mn)}`]; },
    t=>{ let v=mx; if(!t){ const o=list.filter(x=>x!==mx); v=o.length?pick(o):mx-1; } return [`Najväčšie z nich je ${fmt(v)}.`,t,`najväčšie je ${fmt(mx)}`]; },
    t=>{ const v=t?ev:(ev?ev+pick([1,-1]):1); return [`Párne ${pl(v,'je','sú','je')} ${v} z nich.`,t,`párne sú ${ev}`]; },
    t=>{ const v=t?lt:(lt?lt+pick([1,-1]):1); return [`Menšie ako 2${NB}000 ${pl(v,'je','sú','je')} ${v} z nich.`,t,`menších ako 2${NB}000 je ${lt}`]; }];
  let truth; do{ truth=[0,0,0,0].map(()=>rnd()<.5); }while(!truth.includes(true));
  const items=shuffle(P).slice(0,4).map((f,i)=>f(truth[i]));
  return MULTI(`Noro napísal všetky štvorciferné čísla, ktoré majú <b>súčet číslic ${S}</b> a číslicu na mieste jednotiek o ${dd} menšiu ako číslicu na mieste desiatok. Ktoré tvrdenia sú pravdivé?`,items,[
    `Desiatky a jednotky sú viazané: desiatky = jednotky + ${dd}. Zvyšok súčtu rozdelíme medzi tisícky a stovky (tisícky nesmú byť 0).`,`Všetky čísla: ${list.map(fmt).join(', ')}.`]); });
reg('cisla',3,'mc','mat.cisla.kod_zamku',()=>{ const C=[
   ['súčet všetkých jeho číslic je násobkom čísla 5',d=>sum(d)%5===0,d=>`súčet číslic ${sum(d)}`],
   ['súčet všetkých jeho číslic je násobkom čísla 3',d=>sum(d)%3===0,d=>`súčet číslic ${sum(d)}`],
   ['je párne',d=>d[5]%2===0,d=>`končí ${d[5]}`],['je nepárne',d=>d[5]%2===1,d=>`končí ${d[5]}`],
   ['číslica na mieste desaťtisícok je väčšia ako číslica na mieste stoviek',d=>d[1]>d[3],d=>`desaťtisícky ${d[1]}, stovky ${d[3]}`],
   ['číslica na mieste desiatok je menšia ako číslica na mieste tisícok, ale väčšia ako číslica na mieste stoviek',d=>d[4]<d[2]&&d[4]>d[3],d=>`tisícky ${d[2]}, stovky ${d[3]}, desiatky ${d[4]}`],
   ['číslice na mieste stotisícok a jednotiek sú rovnaké',d=>d[0]===d[5],d=>`stotisícky ${d[0]}, jednotky ${d[5]}`]];
  let conds; do{ conds=shuffle(C).slice(0,3); }while(conds.filter(c=>/párne|nepárne/.test(c[0])).length>1||conds.filter(c=>/násobkom/.test(c[0])).length>1);
  const rnd6=()=>{ const n=ri(100000,999999); return [n,digits(n)]; };
  let good; do{ good=rnd6(); }while(!conds.every(c=>c[1](good[1])));
  const bad=[]; for(let ci=0;ci<3;ci++){ let b; let tries=0; do{ b=rnd6(); tries++; }while(!(conds.filter((c,j)=>j!==ci).every(c=>c[1](b[1]))&&!conds[ci][1](b[1]))&&tries<20000); while(conds.every(c=>c[1](b[1]))) b=rnd6(); bad.push(b); }
  const opts=shuffle([good,...bad]);
  return MC(`Kamila má na bicykli zámok so šesťciferným kódom. Pre kód platí:<span class="cond">• ${conds.map(c=>c[0]).join('<br>• ')}</span>Ktoré číslo môže byť kódom?`,opts.map(o=>fmt(o[0])),opts.indexOf(good),[
    'Každú možnosť over <b>všetkými</b> podmienkami. Stačí jedna nesplnená a číslo vypadáva.',
    ...opts.map(o=>{ const f=conds.find(c=>!c[1](o[1])); return `${fmt(o[0])}: ${f?`✗ neplatí „${f[0]}“ (${f[2](o[1])})`:'✓ spĺňa všetky podmienky'}`; })]); });
function algFig(top,bot){ const cell=(ch)=>/[A-Z]/.test(ch)?`<span style="display:inline-block;width:1.15em;border:2px solid #4a43c9;border-radius:6px;color:#4a43c9;text-align:center">${ch}</span>`:`<span style="display:inline-block;width:1.15em;text-align:center">${ch}</span>`;
  return `<div style="font:800 30px/1.5 'Baloo 2',sans-serif;color:#1b2140;line-height:1.5"><div>&nbsp;&nbsp;${[...top].map(cell).join('')}</div><div>−&nbsp;${[...bot].map(cell).join('')}</div><div style="border-top:3px solid #1b2140;width:6.2em"></div></div>`; }
reg('cisla',3,'open','mat.cisla.pismena_namiesto_cislic',()=>{ let top,bot,want,best,naive,ass,lets;
  do{ const L=['A','B','C'].slice(0,ri(2,3)); top=[...String(ri(1000,9999))]; bot=[...String(ri(1000,9999))];
    const pos=shuffle([0,1,2,3,4,5,6,7]).slice(0,L.length+ri(0,1)); pos.forEach((p,i)=>{ const ch=L[i%L.length]; if(p<4) top[p]=ch; else bot[p-4]=ch; });
    top=top.join(''); bot=bot.join(''); lets=[...new Set((top+bot).match(/[A-Z]/g)||[])]; want=pick(['najväčší','najmenší']);
    best=null; ass=null; const n=lets.length;
    for(let m=0;m<10**n;m++){ const v={}; lets.forEach((l,i)=>v[l]=Math.floor(m/10**i)%10); const T=top.replace(/[A-Z]/g,c=>v[c]), B=bot.replace(/[A-Z]/g,c=>v[c]); if(T[0]==='0'||B[0]==='0') continue; const d=+T-+B; if(d<=0) continue; if(best===null||(want==='najväčší'?d>best:d<best)){ best=d; ass={...v}; } }
  }while(lets.length<2||best===null||!(top.match(/[A-Z]/)&&bot.match(/[A-Z]/))||lets.every(l=>!(top.includes(l)&&bot.includes(l))));
  return OPEN(`V dvoch štvorciferných číslach sú niektoré číslice nahradené písmenami. Rovnaké písmeno znamená rovnakú číslicu, rôzne písmená môžu, ale nemusia byť rôzne. Katka nahradila písmená číslicami tak, aby horné číslo bolo väčšie ako spodné a ich rozdiel bol <b>${want} možný</b>. Aký rozdiel jej vyšiel?`,best,[
    want==='najväčší'?'Rozdiel je najväčší, keď je horné číslo čo najväčšie a spodné čo najmenšie.':'Rozdiel je najmenší, keď sú obe čísla čo najbližšie (horné tesne nad spodným).',
    'Pozor: to isté písmeno má <b>v oboch číslach rovnakú hodnotu</b>, preto hľadáme kompromis. Na začiatku čísla nesmie byť 0.',
    `Najlepšie vyjde ${lets.map(l=>`${l} = ${ass[l]}`).join(', ')}: ${fmt(+top.replace(/[A-Z]/g,c=>ass[c]))} − ${fmt(+bot.replace(/[A-Z]/g,c=>ass[c]))} = <b>${fmt(best)}</b>.`],{fig:algFig(top,bot),dist:[best+1,best-1,best+10,best-10]}); });


/* ================= 2 ZAOKRÚHĽOVANIE ================= */
const zaokr=(n,p)=>Math.round(n/p)*p; /* kladné čísla: polovica nahor */
const PN={10:'desiatky',100:'stovky',1000:'tisícky'};
reg('zaok',1,'mc','mat.zaok.zaokruhli',()=>{ const p=pick([10,100,1000]); let n; do{ n=ri(1000,99999); }while(n%p===0);
  const r=zaokr(n,p), down=Math.floor(n/p)*p, up=down+p, other=p===10?zaokr(n,100):zaokr(n,10);
  const k=Math.floor(n/(p/10))%10;
  return mcNum(`Zaokrúhli číslo <b>${fmt(n)}</b> na <b>${PN[p]}</b>.`,r,[r===down?up:down,other,Math.floor(n/p)*p+p*2,n-n%(p/10||1)],[
    `Pozrieme sa na číslicu <b>hneď za</b> miestom, na ktoré zaokrúhľujeme: je to <b>${k}</b>.`,
    k>=5?`${k} je 5 alebo viac → zaokrúhľujeme <b>nahor</b>.`:`${k} je menej ako 5 → zaokrúhľujeme <b>nadol</b>.`,
    `${fmt(n)} ≐ <b>${fmt(r)}</b>.`]); });
reg('zaok',2,'open','mat.zaok.od_do',()=>{ const v=pick([[4,100],[4,1000],[5,1000],[3,10],[3,100],[5,100]]); const [k,p]=v; let X;
  do{ X=ri(10**(k-1)/p+1,(10**k-1)/p-1)*p; }while(X<10**(k-1)+p);
  const lo=X-p/2, hi=X+p/2-1;
  return OPEN(`Zdenka zaokrúhlila ${numW[k]}ciferné číslo na <b>${PN[p]}</b> a dostala <b>${fmt(X)}</b>. Napíš <b>najmenšie a najväčšie</b> číslo, ktoré mohla zaokrúhliť (najprv najmenšie).`,[lo,hi],[
    `Nahor sa na ${fmt(X)} zaokrúhli najmenšie číslo ${fmt(X-p)} + ${fmt(p/2)} = <b>${fmt(lo)}</b> (končí polovicou ${p===10?'5':p===100?'50':'500'}).`,
    `Nadol sa na ${fmt(X)} zaokrúhli ešte <b>${fmt(hi)}</b>. Číslo ${fmt(hi+1)} by sa už zaokrúhlilo na ${fmt(X+p)}.`,
    `Odpoveď: <b>${fmt(lo)} a ${fmt(hi)}</b>.`],{type:'nums',distStr:[`${fmt(lo)} a ${fmt(hi+1)}`,`${fmt(lo-1)} a ${fmt(hi-1)}`,p>=100?`${fmt(X-p/20)} a ${fmt(X+p/20-1)}`:`${fmt(X-10)} a ${fmt(X+9)}`]}); });
reg('zaok',3,'open','mat.zaok.vlastnosti_cisel',()=>{ let H,dir,d,par,list;
  do{ H=ri(2,9)*100; dir=pick(['zmenšia','zväčšia']); d=dir==='zmenšia'?ri(1,4):ri(1,5); par=pick(['párnu','nepárnu']);
    list=range(H-50,H+49).filter(n=>{ const u=n%10, t=Math.floor(n/10)%10; const ch=zaokr(n,10)-n; return (dir==='zmenšia'?ch===-d:ch===d)&&(par==='párnu'?t%2===0:t%2===1); }); }while(list.length<3);
  const u=dir==='zmenšia'?d:10-d;
  return OPEN(`Majka našla všetky trojciferné čísla, ktoré majú tieto vlastnosti:<span class="cond">• po zaokrúhlení na stovky sa rovnajú ${fmt(H)},<br>• po zaokrúhlení na desiatky sa ${dir} o ${d},<br>• na mieste desiatok majú ${par} číslicu.</span>Koľko takých čísel našla?`,list.length,[
    `Na ${fmt(H)} sa na stovky zaokrúhlia čísla od <b>${H-50}</b> do <b>${H+49}</b>.`,
    `Ak sa číslo pri zaokrúhlení na desiatky ${dir.replace('ia','í')} o ${d}, musí končiť číslicou <b>${u}</b> (${dir==='zmenšia'?`…${u} → …0`:`…${u} → nasledujúca desiatka`}).`,
    `Desiatky musia byť ${par==='párnu'?'párne':'nepárne'}: ${list.join(', ')}.`,`Spolu <b>${list.length}</b> ${pl(list.length,'číslo','čísla','čísel')}.`],{dist:[list.length+1,list.length-1,list.length*2,10]}); });
reg('zaok',3,'multi','mat.zaok.tvrdenia',()=>{ const T=[
   t=>{ const Y=ri(12,98)*10, X=t?Y-5:pick([Y-4,Y-6]); return [`Číslo ${X} je najmenšie číslo, z ktorého po zaokrúhlení na desiatky vznikne ${Y}.`,t,`najmenšie je ${Y-5}`]; },
   t=>{ const Y=ri(11,95)*100, X=t?Y+49:pick([Y+45,Y+50]); return [`Číslo ${fmt(X)} je najväčšie číslo, z ktorého po zaokrúhlení na stovky vznikne ${fmt(Y)}.`,t,`najväčšie je ${fmt(Y+49)}`]; },
   t=>{ const Y=ri(12,98)*10, N=t?10:pick([9,11,5]); return [`Existuje ${N} trojciferných čísel, z ktorých po zaokrúhlení na desiatky vznikne ${Y}.`,t,`sú to čísla ${Y-5} až ${Y+4}, teda 10`]; },
   t=>t?[`Existujú trojciferné čísla, ktoré sa po zaokrúhlení na stovky nezmenia.`,true,'napríklad 300 ostane 300']:[`Po zaokrúhlení na stovky sa všetky trojciferné čísla zmenia.`,false,'napríklad 300 sa nezmení'],
   t=>{ const n=ri(1001,9998); const p=pick([10,100]); const r=zaokr(n,p), w=r+(rnd()<.5?p:-p); return [`Číslo ${fmt(n)} sa po zaokrúhlení na ${PN[p]} rovná ${fmt(t?r:w)}.`,t,`${fmt(n)} ≐ ${fmt(r)}`]; }];
  let tr; do{ tr=[0,0,0,0].map(()=>rnd()<.5); }while(!tr.includes(true));
  return MULTI('Ktoré tvrdenia o zaokrúhľovaní prirodzených čísel sú pravdivé?',shuffle(T).slice(0,4).map((f,i)=>f(tr[i])),[
    'Pravidlo: rozhoduje číslica hneď za miestom zaokrúhľovania. 0 – 4 nadol, 5 – 9 nahor.','Na desiatky sa na číslo Y zaokrúhli 10 čísel: od Y − 5 po Y + 4.','Na stovky sa na číslo Y zaokrúhli 100 čísel: od Y − 50 po Y + 49.']); });

/* ================= 3 ČÍSELNÁ OS ================= */
const STEPS=[1,2,4,5,10,20,25,50,100];
reg('os',1,'mc','mat.os.cislo_na_osi',()=>{ const n=ri(10,12), s=pick([2,5,10,20,25,50]); const a=ri(1,30)*s*pick([1,2]); let i1,i2,i3;
  do{ i1=ri(0,3); i2=ri(i1+3,n); i3=ri(0,n); }while(i3===i1||i3===i2);
  const v=a+i3*s, lab={}; lab[i1]=fmt(a+i1*s); lab[i2]=fmt(a+i2*s);
  return mcNum('Ktoré číslo je na číselnej osi vyznačené čiernym krúžkom?',v,[a+i3*s+s,v-s,a+i3*(s===5?10:5),v+2*s],[
    `Medzi ${lab[i1]} a ${lab[i2]} ${pl(i2-i1,'je','sú','je')} <b>${i2-i1} ${pl(i2-i1,'dielik','dieliky','dielikov')}</b> a rozdiel čísel je ${fmt((i2-i1)*s)}.`,
    `Jeden dielik: ${fmt((i2-i1)*s)} : ${i2-i1} = <b>${s}</b>.`,
    `Krúžok je o ${Math.abs(i3-i1)} ${pl(Math.abs(i3-i1),'dielik','dieliky','dielikov')} ${i3>i1?'vpravo':'vľavo'} od ${lab[i1]}: ${lab[i1]} ${i3>i1?'+':'−'} ${Math.abs(i3-i1)} · ${s} = <b>${fmt(v)}</b>.`],{fig:numLine({n,lab,dots:[i3]})}); });
reg('os',2,'open','mat.os.vzdialenost_bodov',()=>{ const names=pick([['P','R','S','T'],['K','L','M','N','O'],['L','O','P','T','A']]); const m=names.length, g=ri(3,12), st=ri(5,60)*pick([1,2]);
  const vals=names.map((_,i)=>st+i*g); let a,b,x,y; do{ a=ri(0,m-1); b=ri(0,m-1); x=ri(0,m-1); y=ri(0,m-1); }while(b<=a+1||y<=x||(x===a&&y===b)||(b-a<2));
  const k=1, sp=3, n=(m-1)*sp, let_={}, lab={}; names.forEach((nm,i)=>let_[i*sp]=nm); lab[a*sp]=vals[a]; lab[b*sp]=vals[b];
  return OPEN(`Na číselnej osi sú vyznačené body ${names.join(', ')}, pričom vzdialenosť každých dvoch susedných bodov je rovnaká. Aká je vzdialenosť bodov <b>${names[x]}</b> a <b>${names[y]}</b>?`,(y-x)*g,[
    `Od ${names[a]} (${vals[a]}) po ${names[b]} (${vals[b]}) sú <b>${b-a} rovnaké úseky</b>.`,
    `Jeden úsek: (${vals[b]} − ${vals[a]}) : ${b-a} = ${vals[b]-vals[a]} : ${b-a} = <b>${g}</b>.`,
    `Medzi ${names[x]} a ${names[y]} ${pl(y-x,'je','sú','je')} ${y-x} ${pl(y-x,'úsek','úseky','úsekov')}: ${y-x} · ${g} = <b>${(y-x)*g}</b>.`],{fig:numLine({n,lab,let:let_,w:520}),dist:[g,(y-x+1)*g,vals[b]-vals[a],(y-x)*g+1]}); });
reg('os',3,'multi','mat.os.rovnaka_vzdialenost_dvojice',()=>{ const n=ri(10,12), s=pick([3,5,7]); const base=ri(20,180); let i1,i2,iA,iB;
  do{ i1=ri(0,3); i2=ri(i1+4,n); iA=ri(1,n-1); iB=ri(iA+2,n); }while([i1,i2].includes(iA)||[i1,i2].includes(iB)||iB>n);
  const v=i=>base+i*s, D=(iB-iA)*s, lab={}; lab[i1]=v(i1); lab[i2]=v(i2); const let_={}; let_[iA]='A'; let_[iB]='B';
  let tr; do{ tr=[0,0,0,0].map(()=>rnd()<.5); }while(!tr.includes(true));
  const xs=shuffle(range(20,90)).slice(0,4).map(x=>x*10+ri(0,9)); const items=tr.map((t,i)=>{ const x=xs[i]; const d=t?D:D+pick([s,-s,1,-1,2*s]); return [`${x} a ${x+d}`,t,`vzdialenosť ${d}`]; });
  return MULTI(`Na číselnej osi sú vyznačené čísla ${v(i1)}, ${v(i2)} a body A, B. V ktorých možnostiach sú dve čísla, ktoré sú od seba vzdialené <b>rovnako ako čísla A a B</b>?`,items,[
    `Medzi ${v(i1)} a ${v(i2)} ${pl(i2-i1,'je','sú','je')} ${i2-i1} ${pl(i2-i1,'dielik','dieliky','dielikov')}, rozdiel ${v(i2)-v(i1)}. Jeden dielik = ${v(i2)-v(i1)} : ${i2-i1} = <b>${s}</b>.`,
    `A a B sú od seba ${iB-iA} ${pl(iB-iA,'dielik','dieliky','dielikov')}: ${iB-iA} · ${s} = <b>${D}</b>. (A = ${v(iA)}, B = ${v(iB)})`,'V každej možnosti odčítame čísla a porovnáme s '+D+'.'],{fig:numLine({n,lab,let:let_})}); });
reg('os',2,'mc','mat.os.rovnako_vzdialene_od_cisla',()=>{ const n=ri(10,12), s=pick([2,3,4,6]); const base=ri(10,60)*2; let i1,i2,iX,iY;
  do{ i1=ri(0,3); i2=ri(i1+3,n); iX=ri(0,n-2); iY=ri(iX+1,n); }while([i1,i2].includes(iX)||[i1,i2].includes(iY));
  const v=i=>base+i*s, D=(iY-iX)*s, C=ri(15,60)*10; const lab={}; lab[i1]=v(i1); lab[i2]=v(i2); const let_={}; let_[iX]='X'; let_[iY]='Y';
  const set=[D]; for(const x of [D/2,D*2,D+s,D-s,D+2*s,D+1]) if(Number.isInteger(x)&&x>0&&x<C&&!set.includes(x)&&set.length<4) set.push(x);
  const sh=shuffle(set); return MC(`Na číselnej osi sú vyznačené čísla ${v(i1)}, ${v(i2)} a body X, Y. Ktoré dve čísla sú od čísla <b>${C}</b> vzdialené rovnako ako číslo X od čísla Y?`,sh.map(d=>`${C-d} a ${C+d}`),sh.indexOf(D),[
    `Jeden dielik: (${v(i2)} − ${v(i1)}) : ${i2-i1} = <b>${s}</b>.`,`X a Y sú od seba ${iY-iX} ${pl(iY-iX,'dielik','dieliky','dielikov')}, teda ${iY-iX} · ${s} = <b>${D}</b>.`,
    `Čísla vzdialené ${D} od ${C}: ${C} − ${D} = <b>${C-D}</b> a ${C} + ${D} = <b>${C+D}</b>.`],{fig:numLine({n,lab,let:let_})}); });

/* ================= 4 PORADIE OPERÁCIÍ ================= */
const ev=e=>Function('return ('+e.replace(/·/g,'*').replace(/:/g,'/').replace(/−/g,'-')+')')();
const ltr=e=>{ const t=e.split(' '); let v=+t[0]; for(let i=1;i<t.length;i+=2){ const o=t[i], b=+t[i+1]; v=o==='+'?v+b:o==='−'?v-b:o==='·'?v*b:v/b; } return v; };
function exprGen(){ const f=pick([
   ()=>{ const b=ri(2,9),c=ri(2,9),a=ri(10,90); return `${a} + ${b} · ${c}`; },
   ()=>{ const b=ri(2,9),c=ri(2,9),a=ri(b*c+5,b*c+90); return `${a} − ${b} · ${c}`; },
   ()=>{ const c=ri(2,9),q=ri(2,15),b=c*q,a=ri(q+5,200); return `${a} − ${b} : ${c}`; },
   ()=>{ const b=ri(2,9),c=ri(3,10),a=ri(2,30),d=ri(1,20); return `${a} + ${b} · ${c} + ${d}`; },
   ()=>{ const c=ri(2,9),d=ri(2,5),q=ri(2,12),b=q*d; const a=ri(c*q+10,c*q+300); return `${a} − ${c} · ${b} : ${d}`; },
   ()=>{ const b=ri(2,9)*10,c=pick([2,5,10]),a=ri(2,9); return `${a} + ${b} : ${c}`; }]); return f(); }
reg('poradie',1,'mc','mat.poradie.vypocitaj',()=>{ let e; do{ e=exprGen(); }while(!Number.isInteger(ltr(e))||ltr(e)===ev(e)||ltr(e)<0);
  const v=ev(e); return mcNum(`Vypočítaj: <b>${e}</b>`,v,[ltr(e),v+10,v-1],[
    '<b>Násobenie a delenie má prednosť</b> pred sčítaním a odčítaním. (Na prijímačkách sa násobenie často píše bodkou: 6 . 3)',
    `Najprv: ${e.match(/\d+ [·:] \d+( [·:] \d+)?/)[0]} = ${fmt(ev(e.match(/\d+ [·:] \d+( [·:] \d+)?/)[0]))}.`,
    `Potom zľava doprava: <b>${fmt(v)}</b>.`,`Pozor na chybu: počítať všetko zľava doprava dá ${fmt(ltr(e))}, a to je zle.`]); });
reg('poradie',2,'multi','mat.poradie.spravne_vypocty',()=>{ let tr; do{ tr=[0,0,0,0].map(()=>rnd()<.5); }while(!tr.includes(true)||!tr.includes(false));
  const items=tr.map(t=>{ let e; do{ e=exprGen(); }while(!Number.isInteger(ltr(e))||ltr(e)===ev(e)||ltr(e)<0); return [`${e} = ${fmt(t?ev(e):ltr(e))}`,t,`správne je ${fmt(ev(e))}`]; });
  return MULTI('Ktoré výpočty sú správne?',items,['Najprv násobíme a delíme, až potom sčítavame a odčítavame.','Typická chyba: počítať všetko zľava doprava.']); });
const STORY=[
 ()=>{ let H,w,t,h; do{ H=ri(20,60); w=ri(3,8); t=ri(2,3); h=ri(1,2); }while(w*t*h>=H); return {q:`Saša mala od lekárky predpísaných ${H} hodín cvičenia. Chodila cvičiť ${w} týždňov, ${t}-krát do týždňa po ${h} ${pl(h,'hodinu','hodiny','hodín')}. Ktorým výpočtom zistíme, koľko predpísaných hodín nevyužila?`,
   ok:`${H} − ${w} · ${t} · ${h}`,bad:[`${w} · ${t} · ${h} − ${H}`,`${w} · (${H} − ${t} · ${h})`,`${H} − ${w} · (${t} + ${h})`],ex:[`Odcvičila ${w} · ${t} · ${h} = ${w*t*h} hodín.`,`Nevyužila ${H} − ${w*t*h} = <b>${H-w*t*h}</b> hodín, teda ${H} − ${w} · ${t} · ${h}.`]}; },
 ()=>{ const a=ri(3,5),b=ri(2,4),c=ri(2,3),d=ri(3,5),S=ri(a*b+c*d+5,a*b+c*d+40); return {q:`V sklade je ${S} lavíc. Do ${a} tried doplnia po ${b} lavice a do ďalších ${c} tried po ${d} lavice. Ktorým výpočtom zistíme, koľko lavíc zostane v sklade?`,
   ok:`${S} − (${a} · ${b} + ${c} · ${d})`,bad:[`${S} − ${a} · ${b} + ${c} · ${d}`,`${a} · ${b} + ${c} · ${d} − ${S}`,`${S} − ${a} · ${b} · ${c} · ${d}`],ex:[`Odvezú ${a} · ${b} + ${c} · ${d} = ${a*b+c*d} lavíc. Toto celé odčítame, preto <b>zátvorka</b>.`,`${S} − ${a*b+c*d} = <b>${S-a*b-c*d}</b>.`]}; },
 ()=>{ const x=ri(5,15),d=ri(3,12),T=3*x+d; return {q:`Dedko, Šimon a Matúš boli na hubách. Matúš a dedko nazbierali rovnako veľa húb, Šimon o ${d} húb viac. Spolu nazbierali ${T} húb. Ktorým výpočtom zistíme, koľko húb nazbieral Šimon?`,
   ok:`(${T} − ${d}) : 3 + ${d}`,bad:[`(${T} + ${d}) : 3 − ${d}`,`(${T} − ${d}) : 3`,`(${T} + ${d}) : 3`],ex:[`Keby Šimon nemal tých ${d} navyše, všetci by mali rovnako: ${T} − ${d} = ${T-d}.`,`Jeden diel: ${T-d} : 3 = ${x}. Šimon má o ${d} viac: ${x} + ${d} = <b>${x+d}</b>.`]}; },
 ()=>{ const r=ri(3,8)*4,e=ri(2,6),N=r+e; return {q:`Mama kúpila ${N} sliviek. Cestou domov ${e} zjedla. Polovicu zvyšku zjedla Vanda. Ostatné si rovnakým dielom rozdelili brat a otec. Ktorým výpočtom zistíme, koľko sliviek zjedol brat?`,
   ok:`(${N} − ${e}) : 2 : 2`,bad:[`(${N} : 2 − ${e}) : 2`,`${N} : 2 − ${e} : 2`,`(${N} − ${e} : 2) : 2`],ex:[`Zvyšok po ceste: ${N} − ${e} = ${N-e}.`,`Polovicu zjedla Vanda, ostane ${N-e} : 2 = ${(N-e)/2}.`,`To si delia dvaja: ${(N-e)/2} : 2 = <b>${(N-e)/4}</b>.`]}; },
 ()=>{ const x=ri(4,12),t=ri(5,15); const r=3*x-t; return {q:`Miro si pred guľovačkou prichystal niekoľko snehových gúľ. Počas guľovačky ich urobil dvakrát toľko ako pred ňou. Hodil ${t} ${pl(t,'guľu','gule','gúľ')} a ${pl(r,'zostala','zostali','zostalo')} mu ${r} ${pl(r,'guľa','gule','gúľ')}. Ktorým výpočtom zistíme, koľko gúľ si prichystal pred guľovačkou?`,
   ok:`(${r} + ${t}) : 3`,bad:[`${r} + ${t} : 3`,`(${r} − ${t}) : 3`,`${r} : 3 + ${t}`],ex:[`Spolu urobil ${r} + ${t} = ${r+t} gúľ (tie, čo hodil, aj tie, čo mu ostali).`,`Pred guľovačkou 1 diel, počas 2 diely, spolu <b>3 diely</b>: ${r+t} : 3 = <b>${x}</b>.`]}; },
 ()=>{ const a=ri(4,9),k=pick([2,3]),c=ri(3,9),T=a+a*k+c; return {q:`Peťo bol tri dni na bežkách a prešiel spolu ${T} km. Prvý deň prešiel ${a} km, druhý deň ${k===2?'dvakrát':'trikrát'} viac ako prvý deň. Ktorým výpočtom zistíme, koľko km prešiel tretí deň?`,
   ok:`${T} − (${a} + ${a} · ${k})`,bad:[`${T} − ${a} − (${a} − ${k})`,`${T} − ${a} − ${k}`,`${T} − ${a} · ${k}`],ex:[`Druhý deň: ${a} · ${k} = ${a*k} km.`,`Prvé dva dni spolu: ${a} + ${a*k} = ${a+a*k} km.`,`Tretí deň: ${T} − ${a+a*k} = <b>${c}</b> km.`]}; }];
reg('poradie',2,'mc','mat.poradie.ktorym_vypoctom',()=>{ const S=pick(STORY)(); const opts=shuffle([S.ok,...S.bad]);
  return MC(S.q,opts,opts.indexOf(S.ok),['Najprv si povieme, čo počítame, potom to zapíšeme. Zátvorka znamená: toto vypočítaj ako prvé.',...S.ex]); });
function boxEq(k,a,b,c){ return `<div style="font:800 28px 'Baloo 2',sans-serif;color:#1b2140;display:flex;align-items:center;gap:10px;line-height:1">${k} · <span style="display:inline-block;width:64px;height:40px;border:2.5px solid #1b2140;border-radius:6px;background:#e3e6ee"></span> − ${fmt(a)} = ${fmt(b)} − ${fmt(c)}</div>`; }
reg('poradie',1,'open','mat.poradie.ramik',()=>{ const k=ri(2,5), x=ri(50,400), a=ri(20,Math.min(400,k*x-20)); const R=k*x-a; let c=ri(50,300), b=R+c;
  return OPEN('Ktoré číslo treba vpísať do rámika, aby rovnosť platila?',x,[
    `Pravá strana: ${fmt(b)} − ${fmt(c)} = <b>${fmt(R)}</b>.`,`Teda ${k} · □ − ${fmt(a)} = ${fmt(R)}, takže ${k} · □ = ${fmt(R)} + ${fmt(a)} = ${fmt(k*x)}.`,`□ = ${fmt(k*x)} : ${k} = <b>${fmt(x)}</b>.`],
    {fig:boxEq(k,a,b,c),dist:[x+5,(R-a)/k|0,x-5,(R)/k|0]}); });

/* ================= 5 DELENIE SO ZVYŠKOM ================= */
reg('zvysok',1,'open','mat.zvysok.plne_krabicky',()=>{ const v=pick(['mince','vajcia','auta']);
  if(v==='mince'){ const k=ri(7,15), q=ri(4,9), r=ri(1,k-1), N=k*q+r; return OPEN(`Hrdina rozprávky mal ${N} medených mincí. V bazári mu za ${k} medených mincí dajú jednu zlatú. Najviac koľko zlatých mincí môže získať?`,q,[`${N} : ${k} = <b>${q}</b> zvyšok ${r}.`,`Za zvyšných ${r} mincí už zlatú nedostane, je to menej ako ${k}.`],{dist:[q+1,q-1,r]}); }
  if(v==='vajcia'){ const k=pick([6,10,12]), q=ri(5,15), r=ri(1,k-1), N=k*q+r; return OPEN(`Na farme pozbierali ${N} vajec a balia ich do krabičiek po ${k}. Koľko <b>plných</b> krabičiek naplnia?`,q,[`${N} : ${k} = <b>${q}</b> zvyšok ${r}.`,`Zvyšok ${r} ${pl(r,'vajce','vajcia','vajec')} plnú krabičku nevytvorí.`],{dist:[q+1,q-1,r]}); }
  const k=pick([4,5,6]), q=ri(4,12), r=ri(1,k-1), N=k*q+r; return OPEN(`Na výlet ide ${N} ľudí. Do jedného auta sa zmestia ${k} ľudia. Koľko áut najmenej potrebujú, aby sa odviezli všetci?`,q+1,[`${N} : ${k} = ${q} zvyšok ${r}.`,`${q} áut je plných, ale ${r} ${pl(r,'človek','ľudia','ľudí')} ešte potrebuje auto: ${q} + 1 = <b>${q+1}</b>.`,'Pozor: tu zaokrúhľujeme <b>nahor</b>!'],{dist:[q,q+2,r]}); });
reg('zvysok',2,'multi','mat.zvysok.mozne_zvysky',()=>{ const d=ri(6,48); const cand=shuffle([d-3,d-2,d-1,d,d+1,d+2]).slice(0,4).sort((a,b)=>a-b); if(!cand.some(x=>x<d)) cand[0]=d-1;
  return MULTI(`Tomáš správne vydelil niekoľko štvorciferných čísel číslom <b>${d}</b>. Ktoré z čísel mohli byť <b>zvyškami</b> pri týchto deleniach?`,cand.map(x=>[`${x}`,x<d,x<d?`${x} < ${d}`:`${x} nie je menšie ako ${d}`]),[`Zvyšok musí byť <b>vždy menší ako deliteľ</b>. Pri delení číslom ${d} môže byť zvyšok 0, 1, 2, …, ${d-1}.`]); });
reg('zvysok',3,'multi','mat.zvysok.rovnaky_zvysok',()=>{ const D=pick([[2,3,4,5],[3,4,5,6],[2,4,5,6]]); const r=ri(D[0],D[3]-1);
  return MULTI(`Laura delila niekoľko trojciferných čísel číslami ${D.join(', ')}. Pri kontrole zistila, že pri každom delení jej vyšiel zvyšok <b>${r}</b>. Pri delení ktorými číslami sa Laura <b>určite pomýlila</b>?`,D.map(x=>[`pri delení číslom ${x}`,r>=x,r>=x?`zvyšok ${r} nie je menší ako ${x}`:`zvyšok ${r} je možný (${r} < ${x})`]),[`Zvyšok musí byť menší ako deliteľ. Zvyšok ${r} je možný len pri delení číslom väčším ako ${r}.`]); });
reg('zvysok',2,'open','mat.zvysok.delenec',()=>{ const d=ri(4,9), q=ri(6,20), r=ri(1,d-1); return OPEN(`Ktoré číslo treba vydeliť číslom ${d}, aby vyšlo ${q} a zvyšok ${r}?`,d*q+r,[`Skúška delenia: <b>delenec = deliteľ · podiel + zvyšok</b>.`,`${d} · ${q} + ${r} = ${d*q} + ${r} = <b>${d*q+r}</b>.`],{dist:[d*q-r,d*q,d*(q+r)]}); });

/* ================= 6 ČASŤ Z CELKU ================= */
const FR={2:['polovica','polovicu','polovice'],7:['sedmina','sedminu','sedminy'],3:['tretina','tretinu','tretiny'],4:['štvrtina','štvrtinu','štvrtiny'],5:['pätina','pätinu','pätiny'],6:['šestina','šestinu','šestiny'],8:['osmina','osminu','osminy'],9:['devätina','devätinu','devätiny'],10:['desatina','desatinu','desatiny']};
const NUMW={1:'jedna',2:'dve',3:'tri',4:'štyri',5:'päť',6:'šesť',7:'sedem',8:'osem',9:'deväť'};
const frW=(k,m,c)=>k===1?FR[m][c||0]:`${NUMW[k]} ${k<5?FR[m][2]:{2:'polovíc',3:'tretín',4:'štvrtín',5:'pätín',6:'šestín',7:'sedmín',8:'osmín',9:'devätín',10:'desatín'}[m]}`;
reg('zlomky',1,'open','mat.zlomky.cast_z_cisla',()=>{ const m=pick([3,4,5,6,8,10]); const k=ri(1,m-1); if(gcd(k,m)>1) return G.filter(g=>g.t==='zlomky'&&g.lv===1)[0].f(); const N=m*ri(3,12);
  return OPEN(`Koľko je <b>${frW(k,m)}</b> z ${N}?`,N/m*k,[`Jedna ${FR[m][0]} z ${N}: ${N} : ${m} = <b>${N/m}</b>.`,k>1?`${cap(NUMW[k])} ${k<5?FR[m][2]:'dielov'}: ${N/m} · ${k} = <b>${N/m*k}</b>.`:`Výsledok <b>${N/m}</b>.`],{dist:[N/m,N/k|0,N-N/m*k,N/m*(k+1)]}); });
reg('zlomky',2,'open','mat.zlomky.zvysok_po_castiach',()=>{ const S=pick([[8,4,3,24,'žiakov','do školy','autom','na bicykli','na kolobežke','pešo'],[3,5,6,60,'minút','učenie','matematike','geografii','biológii','dejepisu'],[4,6,3,36,'detí','tábor','loďou','autobusom','vlakom','autom'],[5,10,2,40,'jabĺk','koláče','na štrúdľu','na kompót','na džem','na zjedenie']]);
  const [a,b,c,base,unit]=S; const N=base*pick([1,1,2]); const pa=N/a,pb=N/b,pc=N/c, rest=N-pa-pb-pc;
  let q; if(S[5]==='matematike') q=`Boris sa včera učil ${N} minút. ${cap(FR[a][1])} času venoval matematike, ${FR[b][1]} geografii a ${FR[c][1]} biológii. Zvyšný čas venoval dejepisu. Koľko minút venoval dejepisu?`;
  else if(unit==='žiakov') q=`V triede je ${N} žiakov. ${cap(FR[a][1])} doviezli rodičia autom, ${FR[b][0]} prišla na bicykli a ${FR[c][0]} na kolobežke. Ostatní prišli pešo. Koľko žiakov prišlo pešo?`;
  else if(unit==='detí') q=`Do tábora cestovalo ${N} detí. ${cap(FR[a][0])} išla loďou, ${FR[b][0]} autobusom a ${FR[c][0]} vlakom. Ostatných doviezli autom. Koľko detí doviezli autom?`;
  else q=`Babka mala ${N} jabĺk. ${cap(FR[a][1])} použila na štrúdľu, ${FR[b][1]} na kompót a ${FR[c][1]} na džem. Zvyšok zjedli deti. Koľko jabĺk zjedli deti?`;
  return OPEN(q,rest,[`${cap(FR[a][0])} z ${N}: ${N} : ${a} = ${pa}.`,`${cap(FR[b][0])} z ${N}: ${N} : ${b} = ${pb}.`,`${cap(FR[c][0])} z ${N}: ${N} : ${c} = ${pc}.`,`Spolu ${pa} + ${pb} + ${pc} = ${pa+pb+pc}. Zvyšok: ${N} − ${pa+pb+pc} = <b>${rest}</b>.`],{dist:[pa+pb+pc,rest+pa,N-pa-pb,rest-1]}); });
reg('zlomky',2,'open','mat.zlomky.z_casti_celok',()=>{ const m=pick([3,4,5]); let k; do{ k=ri(1,m-1); }while(gcd(k,m)>1||k===1&&rnd()<.5); const one=ri(4,15), P=one*k, W=one*m;
  const st=pick([[`Na čitateľský krúžok sa prihlásilo ${P} piatakov, čo ${k===1?'je':'sú'} ${frW(k,m,k===1?0:0)} všetkých piatakov na škole. Koľko piatakov chodí na túto školu?`],[`Na výlet sa prihlásilo ${P} členov oddielu, čo ${k===1?'je':'sú'} ${frW(k,m)} všetkých členov. Koľko členov má oddiel?`]])[0];
  return OPEN(st,W,[`${cap(frW(k,m))} = ${P}.`,k>1?`Jedna ${FR[m][0]}: ${P} : ${k} = <b>${one}</b>.`:`Jedna ${FR[m][0]} je ${P}.`,`Celok má ${m} ${m<5?FR[m][2]:'dielov'}: ${one} · ${m} = <b>${W}</b>.`],{dist:[P*m,P+one,W+one,P*k]}); });
reg('zlomky',3,'open','mat.zlomky.celok_z_doplnku',()=>{ const m=pick([5,8,9]); let k; do{ k=ri(2,m-2); }while(gcd(k,m)>1); const one=ri(2,6), boys=(m-k)*one;
  return OPEN(`Do 5.A chodí ${boys} chlapcov. Dievčatá tvoria <b>${frW(k,m)}</b> všetkých žiakov triedy. Koľko žiakov chodí do 5.A?`,m*one,[`Ak dievčatá sú ${k} z ${m} dielov, chlapci sú zvyšné <b>${m-k} ${pl(m-k,'diel','diely','dielov')}</b>.`,`Jeden diel: ${boys} : ${m-k} = <b>${one}</b>.`,`Všetkých ${m} dielov: ${one} · ${m} = <b>${m*one}</b>.`],{dist:[boys+k*one+one,boys*m/k|0,boys+k,m*one+one]}); });
reg('zlomky',3,'multi','mat.zlomky.cast_z_casti',()=>{ const N=pick([24,36,48]); const fb=pick([[3,4],[2,3],[5,6]]); const boys=N*fb[0]/fb[1], girls=N-boys; const fe=pick([[2,3],[1,2],[3,4],[1,3]]); const eye=boys*fe[0]/fe[1];
  if(!Number.isInteger(eye)) return G.find(g=>g.t==='zlomky'&&g.k==='multi').f();
  const P=[t=>[`Do krúžku chodí ${t?boys:boys+pick([2,-2,4])} chlapcov.`,t,`chlapcov je ${N} : ${fb[1]} · ${fb[0]} = ${boys}`],
    t=>[`Modré oči má ${t?eye:eye+pick([2,-2,3])} chlapcov.`,t,`${boys} : ${fe[1]} · ${fe[0]} = ${eye}`],
    t=>{ const gm=fb[1]; const wm=pick([2,3,4,5,6,8].filter(x=>x!==gm)); return [`${cap(FR[t?gm:wm][0])} detí sú dievčatá.`,t,`dievčatá sú ${girls} z ${N}, teda ${FR[gm][0]}`]; },
    t=>[`Modré oči má ${frW(1,3)} dievčat.`,false,'o očiach dievčat v zadaní nič nie je, nedá sa to určiť'],
    t=>[`Dievčat je ${t?girls:girls+2}.`,t,`${N} − ${boys} = ${girls}`]];
  let items; do{ items=shuffle(P).slice(0,4).map(f=>f(rnd()<.6)); }while(!items.some(x=>x[1]));
  return MULTI(`Do modelárskeho krúžku chodí ${N} detí. <b>${cap(frW(fb[0],fb[1]))}</b> z nich sú chlapci. <b>${cap(frW(fe[0],fe[1]))}</b> chlapcov má modré oči. Ktoré tvrdenia sú pravdivé?`,items,[`Chlapci: ${N} : ${fb[1]} · ${fb[0]} = ${boys}, dievčatá: ${N} − ${boys} = ${girls}.`,`Modrookí chlapci: ${boys} : ${fe[1]} · ${fe[0]} = ${eye}.`,'Čo zo zadania nevyplýva, nie je „pravdivé“.']); });
reg('zlomky',3,'multi','mat.zlomky.spolocna_trasa',()=>{ const S=pick([6,12]); const F=[[1,3],[1,2],[2,3],[3,5],[3,4],[2,5],[1,4]]; const fr=shuffle(F).slice(0,4); const names=['Veveričky','Medvede','Kamzíky','Svište'];
  const items=fr.map((f,i)=>{ const L=S/f[0]*f[1]; const t=rnd()<.55; const sh=t?L:pick([L+S,S*f[1],L-f[1]].filter(x=>x>0&&x!==L)); return [`${names[i]} si naplánovali trasu dlhú ${fmt(sh)} km.`,t,`${S} km je ${frW(f[0],f[1])} → trasa ${S} : ${f[0]} · ${f[1]} = ${fmt(L)} km`]; });
  if(!items.some(x=>x[1])){ const f=fr[0]; items[0]=[`${names[0]} si naplánovali trasu dlhú ${fmt(S/f[0]*f[1])} km.`,true,`${S} : ${f[0]} · ${f[1]} = ${fmt(S/f[0]*f[1])} km`]; }
  return MULTI(`Štyri turistické oddiely mali spoločnú trasu dlhú ${S} km. Pre ${names[0]} bola spoločná trasa ${frW(fr[0][0],fr[0][1],0)} ich celej trasy, pre ${names[1]} ${frW(fr[1][0],fr[1][1])}, pre ${names[2]} ${frW(fr[2][0],fr[2][1])} a pre ${names[3]} ${frW(fr[3][0],fr[3][1])}. Ktoré tvrdenia sú pravdivé?`,items,['Z časti na celok: časť vydelíme čitateľom (koľko dielov máme) a vynásobíme menovateľom (koľko dielov má celok).']); });

/* ================= 7 PÁSIKY ================= */
reg('pasiky',1,'open','mat.pasiky.krat_viac_spolu',()=>{ const k=ri(2,5), x=ri(4,15), N=x*(k+1); const s=pick([['sánkarov','lyžiarov','Na kopci bolo','detí. Niektoré sa sánkovali, ostatné lyžovali.'],['jabĺk','hrušiek','V košíku bolo','kusov ovocia, jablká a hrušky.'],['dievčat','chlapcov','V zbore spieva','detí.']]);
  const kw={2:'dvakrát',3:'trikrát',4:'štyrikrát',5:'päťkrát'}[k];
  return OPEN(`${s[2]} ${N} ${s[3]} ${cap(s[0])} bolo <b>${kw} viac</b> ako ${s[1]}. Koľko bolo ${s[0]}?`,k*x,[`Nakreslíme pásiky: ${s[1]} = 1 diel, ${s[0]} = ${k} ${pl(k,'diel','diely','dielov')}. Spolu <b>${k+1} ${pl(k+1,'diel','diely','dielov')}</b>.`,`Jeden diel: ${N} : ${k+1} = <b>${x}</b>.`,`${cap(s[0])}: ${k} · ${x} = <b>${k*x}</b>.`],{dist:[x,N/k|0,N-x-1,k*x+k]}); });
reg('pasiky',2,'open','mat.pasiky.rovnako_na_konci',()=>{ const v=pick([0,1]); if(v===0){ const xa=ri(3,12), ya=ri(xa+1,xa+8); const h=ri(12,30), j=h+(ya-xa); const T=j+h;
   return OPEN(`V sade bolo spolu ${T} jabloní a hrušiek. Dnes vysadili ďalších ${xa} jabloní a ${ya} hrušiek. Teraz je v sade rovnako veľa jabloní ako hrušiek. Koľko hrušiek bolo pôvodne?`,h,[`Teraz je ich rovnako, ale hrušiek pribudlo o ${ya-xa} viac. Teda pôvodne bolo <b>jabloní o ${ya-xa} viac</b> ako hrušiek.`,`Z ${T} odoberieme rozdiel: ${T} − ${ya-xa} = ${T-(ya-xa)}, čo sú dva rovnaké diely.`,`Hrušky: ${T-(ya-xa)} : 2 = <b>${h}</b>.`],{dist:[j,T/2|0,h+xa,h-1]}); }
  let xb,xg,c,g; do{ xb=ri(2,7); xg=ri(2,7); c=ri(8,20); g=c+xb-xg; }while(g<5||xb===xg); const T=c+g;
  return OPEN(`Na výlet sa najprv prihlásilo ${T} žiakov. Potom sa pridalo ešte ${xb} chlapcov a ${xg} ${pl(xg,'dievča','dievčatá','dievčat')}. Nakoniec bolo na výlete rovnako veľa chlapcov ako dievčat. Koľko chlapcov bolo prihlásených pôvodne?`,c,[`Nakoniec je ich rovnako, teda ${c} + ${xb} = ${g} + ${xg}. Rozdiel prídavkov: ${Math.abs(xb-xg)}.`,`${xb>xg?'Chlapcov pribudlo viac, takže pôvodne ich bolo o '+(xb-xg)+' menej':'Dievčat pribudlo viac, takže pôvodne bolo chlapcov o '+(xg-xb)+' viac'} ako dievčat.`,`${xb>xg?`(${T} − ${xb-xg}) : 2 = <b>${c}</b>`:`(${T} + ${xg-xb}) : 2 = <b>${c}</b>`}.`],{dist:[g,T/2|0,c+1,c-1]}); });
reg('pasiky',2,'open','mat.pasiky.o_menej_spolu',()=>{ const d=ri(2,6), l=ri(4,12), t=l+d, h=ri(2,4), P=(t+l)*h; const ask=pick(['t1','tk']); const kk=ri(2,4);
  return OPEN(`Laura zabalí za hodinu o ${d} balíky menej ako Tamara. Spolu zabalili za ${h} hodiny ${P} balíkov. Koľko balíkov zabalí Tamara za ${ask==='t1'?'hodinu':kk+' hodiny'}?`,ask==='t1'?t:t*kk,[`Za 1 hodinu spolu: ${P} : ${h} = <b>${t+l}</b>.`,`Tamara má o ${d} viac: (${t+l} + ${d}) : 2 = <b>${t}</b> za hodinu.`,...(ask==='tk'?[`Za ${kk} hodiny: ${t} · ${kk} = <b>${t*kk}</b>.`]:[])],{dist:[l,P/2|0,t+d,(t+l)/2|0]}); });
reg('pasiky',1,'open','mat.pasiky.myslim_si_cislo',()=>{ const v=pick([0,1,2]); const x=ri(20,300);
  if(v===0){ const a=pick([2,3,4]), b=ri(1,20)*10, R=a*x+b; return OPEN(`Tomáš si myslel číslo. Keď ho ${a===2?'dvakrát':a===3?'trikrát':'štyrikrát'} zväčšil a potom pripočítal ${b}, dostal ${R}. Ktoré číslo si myslel?`,x,['Ideme <b>odzadu</b> a robíme opačné operácie.',`Odčítame ${b}: ${R} − ${b} = ${R-b}.`,`Vydelíme ${a}: ${R-b} : ${a} = <b>${x}</b>.`],{dist:[(R+b)/a|0,R/a-b|0,R-b]}); }
  if(v===1){ const a=pick([2,3,5]), b=ri(1,9)*5; const y=x+b; const R=y*a; return OPEN(`Ema si myslela číslo. Pripočítala k nemu ${b} a výsledok vynásobila ${a}. Dostala ${R}. Ktoré číslo si myslela?`,x,['Odzadu, opačné operácie.',`${R} : ${a} = ${y}.`,`${y} − ${b} = <b>${x}</b>.`],{dist:[R/a+b,(R-b)/a|0,y]}); }
  const a=pick([2,4,5]), b=ri(2,9)*10; const R=x/1; const y=x*a; return OPEN(`Myslím si číslo. Keď ho vynásobím ${a} a odčítam ${b}, dostanem ${y-b}. Aké je to číslo?`,x,['Odzadu: najprv pripočítame, potom delíme.',`${y-b} + ${b} = ${y}.`,`${y} : ${a} = <b>${x}</b>.`],{dist:[(y-2*b)/a|0,y/a+b,y]}); });
reg('pasiky',2,'open','mat.pasiky.o_kolko_zvacsit',()=>{ if(rnd()<.5){ const k=pick([10,20,25,40]), y=ri(150,600), t=y*k, A=ri(50,y-20);
   return OPEN(`O koľko treba zväčšiť číslo ${A}, aby sme dostali číslo ${k}-krát menšie ako ${fmt(t)}?`,y-A,[`${k}-krát menšie ako ${fmt(t)}: ${fmt(t)} : ${k} = <b>${y}</b>.`,`Z ${A} na ${y}: ${y} − ${A} = <b>${y-A}</b>.`],{dist:[y,y+A,t-A]}); }
  const k=ri(5,20), C=ri(50,300), y=k*C, A=y+ri(100,1500); return OPEN(`O koľko treba zmenšiť číslo ${fmt(A)}, aby sme dostali ${k}-násobok čísla ${C}?`,A-y,[`${k}-násobok čísla ${C}: ${k} · ${C} = <b>${fmt(y)}</b>.`,`${fmt(A)} − ${fmt(y)} = <b>${fmt(A-y)}</b>.`],{dist:[y,A-C,A-k]}); });
reg('pasiky',3,'multi','mat.pasiky.tvrdenia',()=>{ const T=[
   t=>{ const a=ri(20,90),b=ri(20,90); return [`Keď sa číslo najskôr zväčší o ${a} a potom o ${b}, je to rovnaké, ako keby sa raz zväčšilo o ${t?a+b:a+b+10}.`,t,`${a} + ${b} = ${a+b}`]; },
   t=>{ const a=ri(100,400),b=ri(20,90); return [`Keď sa číslo najskôr zväčší o ${a} a potom zmenší o ${b}, je to rovnaké, ako keby sa raz zväčšilo o ${t?a-b:a+b}.`,t,`${a} − ${b} = ${a-b}`]; },
   t=>{ const b=ri(2,4), c=ri(2,4), a=b*c; return [`Keď sa číslo najskôr zväčší ${a}-násobne a potom zmenší ${b}-násobne, je to rovnaké, ako keby sa raz zväčšilo ${t?c:a-b}-násobne.`,t||c===a-b,`${a} : ${b} = ${c}, teda ${c}-násobne`]; },
   t=>{ const a=ri(2,4), b=ri(2,4); return [`Keď sa číslo najskôr zmenší ${a}-násobne a potom ${b}-násobne, je to rovnaké, ako keby sa raz zmenšilo ${t?a*b:a+b}-násobne.`,t||a*b===a+b,`${a} · ${b} = ${a*b}`]; },
   t=>{ const a=ri(2,3), b=ri(2,4); return [`Keď sa číslo najskôr zväčší ${a}-násobne a potom ${b}-násobne, je to rovnaké, ako keby sa raz zväčšilo ${t?a*b:a+b}-násobne.`,t||a*b===a+b,`${a} · ${b} = ${a*b}`]; }];
  let items; do{ items=shuffle(T).slice(0,4).map(f=>f(rnd()<.5)); }while(!items.some(x=>x[1]));
  return MULTI('Ktoré z nasledujúcich tvrdení sú pravdivé?',items,['Zväčšenie a zmenšenie „o“ sa sčítava a odčítava.','Zväčšenie a zmenšenie „-krát“ sa násobí: 2-krát a potom 3-krát je spolu 6-krát.']); });


/* ================= 8 ÚSUDOK A PRAVIDELNOSTI ================= */
reg('usudok',1,'mc','mat.usudok.rovnako_rychlo',()=>{ const v=ri(2,6), h=ri(2,5); let h2; do{ h2=ri(2,8); }while(h2===h); const x=v*h;
  return mcNum(`Turista prešiel za ${h} ${pl(h,'hodinu','hodiny','hodín')} ${x} km. Koľko km prejde za ${h2} ${pl(h2,'hodinu','hodiny','hodín')}, ak pôjde rovnako rýchlo?`,v*h2,[x+(h2-h),x*h2,v*h2+v],[`Za 1 hodinu prejde ${x} : ${h} = <b>${v} km</b>.`,`Za ${h2} ${pl(h2,'hodinu','hodiny','hodín')}: ${h2} · ${v} = <b>${v*h2} km</b>.`],{f:x=>fmt(x)+' km'}); });
reg('usudok',2,'open','mat.usudok.vymena',()=>{ const sets=[['lístok do ZOO','lístok do kina','vstupenka do aquaparku','lístok na koncert'],['strava pre opice na 1 deň','strava pre levy na 1 deň','strava pre hrochy na 1 deň','strava pre žirafy na 1 deň']];
  const S=pick(sets); let p,mult;
  for(let tries=0;tries<500;tries++){ p=[0,0,0,0].map(()=>ri(3,40)); mult=[]; let good=true; for(let i=0;i<3;i++){ const g=gcd(p[i],p[i+1]); const a=p[i+1]/g, b=p[i]/g; if(a>10||b>10||a===b) good=false; mult.push([a,b]); } if(good&&new Set(p).size===4) break; }
  const nm=(s,n)=>s.replace(/^(lístok|vstupenka|strava)/,m=>m==='lístok'?(n===1?'lístok':n<5?'lístky':'lístkov'):m==='vstupenka'?(n===1?'vstupenka':n<5?'vstupenky':'vstupeniek'):'strava');
  const ask=pick([3,0]); const known=ask===3?0:3;
  const sent=mult.map((m,i)=>S[0].startsWith('strava')?`Strava pre ${S[i].split(' pre ')[1].replace(' na 1 deň','')} na ${m[0]} ${pl(m[0],'deň','dni','dní')} stojí rovnako ako strava pre ${S[i+1].split(' pre ')[1].replace(' na 1 deň','')} na ${m[1]} ${pl(m[1],'deň','dni','dní')}.`:`${m[0]} ${nm(S[i],m[0])}${S[i].replace(/^\S+/,'')} ${m[0]===1||m[0]>=5?'stojí':'stoja'} rovnako ako ${m[1]} ${nm(S[i+1],m[1])}${S[i+1].replace(/^\S+/,'')}.`);
  const steps=[]; if(ask===3){ for(let i=0;i<3;i++) steps.push(`${cap(S[i+1])}: ${mult[i][0]} · ${p[i]} : ${mult[i][1]} = <b>${p[i+1]} €</b>.`); }
  else { for(let i=2;i>=0;i--) steps.push(`${cap(S[i])}: ${mult[i][1]} · ${p[i+1]} : ${mult[i][0]} = <b>${p[i]} €</b>.`); }
  return OPEN(`${sent.join(' ')} ${cap(S[known])} stojí ${p[known]} €. Koľko eur stojí ${S[ask]}?`,p[ask],['Ideme po reťazi krok za krokom. Ak <i>a</i> kusov stojí rovnako ako <i>b</i> kusov iného, cenu jedného zistíme: (a · cena) : b.',...steps],{unit:'€',dist:[p[1],p[2],p[ask]+3,p[ask]*2]}); });
reg('usudok',2,'open','mat.usudok.rovnake_ceny',()=>{ let t,a,b,r,n; do{ t=ri(6,30)*10; a=ri(2,5); b=ri(a+1,8); r=b*t/a; n=ri(5,9); }while(!Number.isInteger(r)||r%10);
  return OPEN(`Jana kúpila ${a} ${pl(a,'ružu','ruže','ruží')} a zaplatila rovnako ako Dana za ${b} ${pl(b,'tulipán','tulipány','tulipánov')}. Hana kúpila ${n} tulipánov a platila ${eur(n*t)}. Koľko centov stojí jedna ruža?`,r,[`Jeden tulipán: ${eur(n*t)} = ${n*t} centov, ${n*t} : ${n} = <b>${t} centov</b>.`,`${b} tulipánov stojí ${b} · ${t} = ${b*t} centov.`,`Toľko ${a<5?'stoja':'stojí'} ${a} ${pl(a,'ruža','ruže','ruží')}: ${b*t} : ${a} = <b>${r} centov</b>.`],{unit:'centov',dist:[t,b*t,r+10,r-10]}); });
reg('usudok',3,'open','mat.usudok.zapalky',()=>{ const kind=pick(['tri','sq']), k=ri(4,6); const per=n=>kind==='tri'?2*n+1:3*n+1; const tot=sum(range(1,k).map(per));
  return OPEN(`Mišo skladá zo zápaliek útvary podľa pravidla. Prvé tri útvary vidíš na obrázku. Rovnako pokračuje ďalej. Koľko zápaliek potrebuje na <b>prvých ${k}</b> útvarov spolu?`,tot,[`Spočítame zápalky: ${range(1,3).map(n=>per(n)).join(', ')}, … Každý ďalší útvar má o <b>${kind==='tri'?2:3}</b> viac.`,`Útvary 1 až ${k}: ${range(1,k).map(per).join(' + ')} = <b>${tot}</b>.`],{fig:matchFig(kind,3),dist:[per(k),tot-per(k),tot+per(k+1)]}); });
const DNI=['pondelok','utorok','streda','štvrtok','piatok','sobota','nedeľa'], DNIa=['v pondelok','v utorok','v stredu','vo štvrtok','v piatok','v sobotu','v nedeľu'];
const MES=['januára','februára','marca','apríla','mája','júna','júla','augusta','septembra','októbra','novembra','decembra'];
reg('usudok',3,'mc','mat.usudok.kalendar',()=>{ for(let tries=0;tries<400;tries++){ const a=ri(1,4), k=ri(2,3), b=ri(a*k+2,a*k+8), off=ri(1,3), diff=ri(2,6), d0=ri(1,12), mo=ri(2,10), wd=ri(0,6);
    let A=0,B=0,hit=-1; for(let d=0;d<40;d++){ A+=a; if(d>=off&&(d-off)%k===0) B+=b; if(B-A===diff){ hit=d; break; } }
    if(hit<4) continue; const day=d0+hit; if(day>28) continue;
    const opts=shuffle([day,day-1,day+1,day+2].map(x=>`${x}. ${MES[mo]}`)); const ans=`${day}. ${MES[mo]}`;
    const rows=[]; let A2=0,B2=0; for(let d=0;d<=hit;d++){ A2+=a; if(d>=off&&(d-off)%k===0) B2+=b; rows.push(`${d0+d}.: Maťo ${A2}, Kubo ${B2}`); }
    return MC(`Maťo a Kubo sa pripravujú na prijímačky. Maťo začal ${DNIa[wd]} ${d0}. ${MES[mo]} a každý deň vypočíta ${a} ${pl(a,'úlohu','úlohy','úloh')}. Kubo začal o ${off} ${pl(off,'deň','dni','dní')} neskôr a vypočíta ${b} úloh <b>každý ${k===2?'druhý':'tretí'} deň</b> (aj v prvý deň). Kedy mal Kubo na konci dňa prvýkrát presne o ${diff} ${pl(diff,'úlohu','úlohy','úloh')} viac ako Maťo?`.replace('o 1 deň neskôr','o deň neskôr'),opts,opts.indexOf(ans),['Najistejšie je urobiť si <b>tabuľku</b> po dňoch a sledovať súčty.',...rows.slice(-Math.min(rows.length,7)),`Prvýkrát o ${diff} viac: <b>${ans}</b>.`]); }
  return G.find(g=>g.t==='usudok'&&g.lv===1).f(); });

/* ================= 9 PENIAZE A JEDNOTKY ================= */
reg('jednotky',1,'mc','mat.jednotky.nakup_vydavok',()=>{ const it=[['zošity',ri(2,3),ri(9,25)*10],['gumu',1,ri(4,15)*10],['ceruzky',ri(2,4),ri(3,9)*10]].map(x=>x);
  const total=sum(it.map(x=>x[1]*x[2])); const coins=pick([[500,200,200],[500,500],[1000],[500,200],[200,200,200]]); const paid=sum(coins); const d=paid-total; if(d===0) return G.find(g=>g.t==='jednotky'&&g.lv===1).f();
  const cg={}; coins.forEach(c=>cg[c]=(cg[c]||0)+1); const cTxt=Object.entries(cg).sort((a,b)=>b[0]-a[0]).map(([c,n])=>{ c=+c; const bk=c>=500; return `${['','jednu','dve','tri'][n].replace('jednu',bk?'jednu':'jednu')} ${c/100}-${bk?(n===1?'eurovú bankovku':'eurové bankovky'):(n===1?'eurovú mincu':'eurové mince')}`; }).join(' a ');
  const txt=it.map(x=>x[1]===1?`${x[0]} za ${eur(x[2])}`:`${x[1]} ${x[0]} po ${eur(x[2])}`).join(', ');
  const ans=d>=0?`Predavačka vydala ${eur(d)}.`:`Musel doplatiť ${eur(-d)}.`;
  const alt=[d>=0?`Predavačka vydala ${eur(d+100)}.`:`Musel doplatiť ${eur(-d+100)}.`,d>=0?`Musel doplatiť ${eur(d||50)}.`:`Predavačka vydala ${eur(-d)}.`,d>=0?`Predavačka vydala ${eur(Math.abs(d-50)||30)}.`:`Musel doplatiť ${eur(Math.abs(-d-30)||20)}.`];
  const opts=shuffle([ans,...alt.filter((x,i,a)=>x!==ans&&a.indexOf(x)===i)]).slice(0,4);
  return MC(`Hugo si v papiernictve kúpil ${txt}. Pri platení dal ${cTxt}. Ktorá situácia nastala?`,opts,opts.indexOf(ans),[
    'Prepočítame všetko na <b>centy</b>, ľahšie sa počíta.',...it.map(x=>`${x[0]}: ${x[1]} · ${x[2]} = ${x[1]*x[2]} centov`),`Spolu ${total} centov = ${eur(total)}. Zaplatil ${eur(paid)}.`,d>=0?`${paid} − ${total} = ${d} centov → <b>vydala ${eur(d)}</b>.`:`Chýba ${total} − ${paid} = ${-d} centov → <b>doplatiť ${eur(-d)}</b>.`]); });
reg('jednotky',2,'open','mat.jednotky.balicek_alebo_kusy',()=>{ let s,P,n,k; do{ s=ri(30,60); n=pick([4,5,6]); P=Math.round(s*n*ri(70,90)/1000)*10; k=ri(2,3); }while(P>=s*n);
  const save=k*n*s-k*P;
  return OPEN(`Jedna horalka stojí ${s} centov. Balíček s ${n} horalkami stojí ${eur(P)}. Mirka si ${k*n} dní kupovala po jednej horalke, Iva si ${k===2?'dvakrát':'trikrát'} kúpila balíček. Koľko centov ušetrila Iva oproti Mirke?`,save,[`Mirka: ${k*n} · ${s} = ${k*n*s} centov.`,`Iva: ${k} · ${P} = ${k*P} centov.`,`Rozdiel: ${k*n*s} − ${k*P} = <b>${save} centov</b>.`],{unit:'centov',dist:[n*s-P,save+10,k*P,save-10]}); });
const LU={km:1000000,m:1000,dm:100,cm:10,mm:1};
const lenTxt=parts=>parts.map(([v,u])=>`${fmt(v)} ${u}`).join(' ');
reg('jednotky',2,'multi','mat.jednotky.porovnaj_dlzky',()=>{ const gens=[()=>[[ri(2,60),'dm'],[ri(1,9),'cm']],()=>[[ri(2,90),'m'],[ri(1,95),'cm']],()=>[[ri(2,40),'km'],[ri(10,990),'m']],()=>[[ri(2,99),'m'],[ri(1,99),'mm']],()=>[[ri(1,9),'m'],[ri(1,9),'dm']]];
  const items=[]; let tries=0;
  while(items.length<4&&tries++<100){ const L=pick(gens)(); const mm=sum(L.map(([v,u])=>v*LU[u])); const big=L[0][1];
    const tgtU=pick(Object.keys(LU).filter(u=>LU[u]<LU[big]&&LU[u]<=LU[L[1][1]])); let R=mm/LU[tgtU];
    const t=rnd()<.5; let delta=pick([1,-1])*pick([1,10,9]); let Rv=t?R:R+delta; if(!Number.isInteger(Rv)||Rv<=0) continue;
    const rel=pick(['<','>']); let truth; if(Rv===R){ /* pri rovnosti dáme nerovnosť nepravdivú */ truth=false; } else truth=rel==='<'?mm<Rv*LU[tgtU]:mm>Rv*LU[tgtU];
    items.push([`${lenTxt(L)} ${rel==='<'?'&lt;':'&gt;'} ${fmt(Rv)} ${tgtU}`,truth,`${lenTxt(L)} = ${fmt(R)} ${tgtU}`]); }
  if(!items.some(x=>x[1])){ const L=[[ri(3,9),'m'],[ri(10,90),'cm']]; const R=L[0][0]*100+L[1][0]; items[0]=[`${lenTxt(L)} &gt; ${fmt(R-pick([1,5]))} cm`,true,`${lenTxt(L)} = ${fmt(R)} cm`]; }
  return MULTI('V ktorých možnostiach sú dĺžky porovnané <b>správne</b>?',items,['Obe strany premeníme na <b>rovnakú jednotku</b> (tú menšiu).','1 km = 1 000 m, 1 m = 10 dm = 100 cm = 1 000 mm, 1 dm = 10 cm, 1 cm = 10 mm.','Pozor: keď sa čísla rovnajú, znak < ani > neplatí.']); });
reg('jednotky',2,'mc','mat.jednotky.preteky_kto_viac',()=>{ const D=ri(5,12); const halfs=[[500,'a pol'],[250,'a štvrť'],[750,'a tri štvrte']]; const h=pick(halfs); const A=(D-1)*1000+h[0];
  let miss; do{ miss=ri(30,95)*10; }while(Math.abs((D*1000-miss)-A)<10);
  const B=D*1000-miss/10*1; const Bm=D*1000-miss/10; const diff=Math.abs(A-Bm); const who=A>Bm?'Katka':'Zuzka';
  const opts=shuffle([`${who} o ${diff} m`,`${who==='Katka'?'Zuzka':'Katka'} o ${diff} m`,`${who} o ${Math.abs(A-(D*1000-miss))} m`,`${who==='Katka'?'Zuzka':'Katka'} o ${Math.abs(A-(D*1000-miss))} m`].filter((x,i,a)=>a.indexOf(x)===i));
  return MC(`Katka a Zuzka bežali preteky na ${D} km. Katka po ${D-1} ${h[1]} kilometri odstúpila. Ani Zuzka nedobehla, do cieľa jej chýbalo <b>${miss} dm</b>. Kto prebehol viac a o koľko metrov?`,opts,opts.indexOf(`${who} o ${diff} m`),[`Katka: ${D-1} ${h[1]} km = <b>${fmt(A)} m</b>.`,`Zuzke chýbalo ${miss} dm = <b>${miss/10} m</b> (10 dm = 1 m). Prebehla ${fmt(D*1000)} − ${miss/10} = <b>${fmt(Bm)} m</b>.`,`Rozdiel: <b>${who} o ${diff} m</b>.`]); });
reg('jednotky',3,'open','mat.jednotky.kroky_do_ciela',()=>{ if(rnd()<.5){ let L,c,N,rest; do{ L=ri(8,21); c=ri(80,130); N=pick([5000,8000,10000]); rest=L*1000-N*c/100; }while(rest<=200||!Number.isInteger(rest));
   return OPEN(`Vlado beží preteky na ${L} km. Jeden jeho krok meria ${c} cm. Koľko metrov od cieľa je vo chvíli, keď urobil ${fmt(N)}. krok?`,rest,[`${fmt(N)} krokov po ${c} cm: ${fmt(N)} · ${c} = ${fmt(N*c)} cm = <b>${fmt(N*c/100)} m</b> (100 cm = 1 m).`,`Trať: ${L} km = ${fmt(L*1000)} m.`,`Do cieľa: ${fmt(L*1000)} − ${fmt(N*c/100)} = <b>${fmt(rest)} m</b>.`],{unit:'m',dist:[N*c/100,rest*10,L*1000-N*c/10>0?L*1000-N*c/10:rest+100]}); }
  let D,k,R,jump; do{ D=ri(2,5); k=pick([100,200,250,400,500]); jump=ri(30,90)*10; R=D*1000-k*jump/100; }while(R<=100||!Number.isInteger(R));
  return OPEN(`Zajac chce doskákať k mrkvovému poľu vzdialenému ${D} km. Po prvých ${k} rovnako dlhých skokoch mu do cieľa chýbalo ${fmt(R)} m. Koľko <b>centimetrov</b> meria jeden skok?`,jump,[`Doskákal ${fmt(D*1000)} − ${fmt(R)} = <b>${fmt(D*1000-R)} m</b>.`,`To je ${fmt((D*1000-R)*100)} cm (1 m = 100 cm).`,`Jeden skok: ${fmt((D*1000-R)*100)} : ${k} = <b>${jump} cm</b>.`],{unit:'cm',dist:[jump/10,jump*2,jump/2]}); });
reg('jednotky',2,'multi','mat.jednotky.hmotnosti_tabulka',()=>{ const an=[['bobor',ri(15,30),'kg'],['ondatra',ri(10,20)*100,'g'],['vydra',ri(6,12)*1000,'g'],['tuleň',ri(80,150),'kg']]; const g=a=>a[2]==='kg'?a[1]*1000:a[1];
  const S=[
   t=>{ const a=an[2],b=an[0]; let x=10, y=x*g(a)/g(b); const ok_=Number.isInteger(y); const yy=t&&ok_?y:Math.round(y)+(t?0:1); return [`${x} vydier váži rovnako ako ${yy} ${pl(yy,'bobor','bobry','bobrov')}.`,ok_&&yy===y,`10 · ${fmt(g(a))} g = ${fmt(10*g(a))} g, ${yy} · ${fmt(g(b))} g = ${fmt(yy*g(b))} g`]; },
   t=>{ const n=10; const v=n*g(an[1]) < g(an[2]); return [`${n} ondatier váži menej ako 1 vydra.`,v,`${n} · ${fmt(g(an[1]))} g = ${fmt(n*g(an[1]))} g, vydra ${fmt(g(an[2]))} g`]; },
   t=>{ const n=pick([2,3]), m=pick([5,8,10]); const v=n*g(an[3])>m*g(an[0]); return [`${n} tulene vážia viac ako ${m} bobrov.`,v,`${n} · ${an[3][1]} kg = ${n*an[3][1]} kg, ${m} · ${an[0][1]} kg = ${m*an[0][1]} kg`]; },
   t=>{ const n=pick([10,20]); const v=n*g(an[1])>g(an[0]); return [`${n} ondatier váži viac ako 1 bobor.`,v,`${n} · ${fmt(g(an[1]))} g = ${fmt(n*g(an[1])/1000)} kg, bobor ${an[0][1]} kg`]; }];
  const items=S.map(f=>f(true)); if(!items.some(x=>x[1])) return G.find(x=>x.t==='jednotky'&&x.k==='mc').f();
  return MULTI('V tabuľke je priemerná hmotnosť niektorých vodných živočíchov. Ktoré tvrdenia sú pravdivé?',items,['Všetko premeníme na <b>gramy</b> (1 kg = 1 000 g) a porovnáme.'],{fig:tableFig(['Živočích','Priemerná hmotnosť'],an.map(a=>[a[0],`${fmt(a[1])} ${a[2]}`]))}); });

/* ================= 10 ČAS ================= */
reg('cas',1,'open','mat.cas.koniec_filmu',()=>{ const s=ri(8*12,20*12)*5, d=ri(40,130)/5*5|0; const dd=Math.round(d/5)*5; const e=s+dd;
  return OPEN(`Film sa začal o ${tm(s)} hod. a trval ${Math.floor(dd/60)?Math.floor(dd/60)+' h ':''}${dd%60?dd%60+' min':''}. O koľkej sa skončil?`,e,[`Pripočítame najprv celé hodiny, potom minúty.`,`${tm(s)} + ${Math.floor(dd/60)} h = ${tm(s+Math.floor(dd/60)*60)}, potom + ${dd%60} min = <b>${tm(e)} hod.</b>`,'Pozor pri prechode cez celú hodinu: 60 minút = 1 hodina.'],{type:'time',dist:[e+10,e-10,e+60,s+dd%60]}); });
reg('cas',2,'mc','mat.cas.spolu_na_klzisku',()=>{ for(let t=0;t<200;t++){ const a=ri(9*12,15*12)*5, da=ri(4,12)*5, k=pick([2,3]), b=a-ri(1,10)*5*2, db=k*da;
    const st=Math.max(a,b), en=Math.min(a+da,b+db), ov=en-st; if(ov<=0||ov===da||ov===db) continue;
    return mcNum(`Lea prišla na klzisko o ${tm(a)} hod. a bola tam ${da} minút. Sofia prišla o ${tm(b)} hod. a bola tam ${k===2?'dvakrát':'trikrát'} tak dlho ako Lea. Ako dlho boli obe na klzisku <b>súčasne</b>?`,ov,[da,db-da,ov+5,ov-5],[`Lea: od ${tm(a)} do ${tm(a+da)}.`,`Sofia: ${k} · ${da} = ${db} minút, od ${tm(b)} do ${tm(b+db)}.`,`Spolu tam boli od ${tm(st)} do ${tm(en)}, teda <b>${ov} minút</b>. Pomôže nakresliť si dve úsečky pod sebou.`],{f:x=>x+' minút'}); }
  return G.find(g=>g.t==='cas'&&g.lv===1).f(); });
reg('cas',2,'open','mat.cas.koniec_treningu',()=>{ const st=ri(13*12,16*12)*5, seg=[ri(1,3)*5,ri(2,6)*5,ri(2,8)*5,ri(1,4)*5], last=ri(3,9)*5; const end=st+sum(seg)+last;
  return OPEN(`Plavecký tréning sa začal o ${tm(st)} hod. Najprv bola ${seg[0]}-minútová rozcvička, potom ${seg[1]} minút kraul a ${seg[2]} minút znak. Nasledovala ${seg[3]}-minútová prestávka a potom až do konca tréningu motýlik. Tréning sa skončil o ${tm(end)} hod. Koľko minút trénovali motýlik?`,last,[`Celý tréning: od ${tm(st)} do ${tm(end)} = <b>${end-st} minút</b>.`,`Pred motýlikom: ${seg.join(' + ')} = ${sum(seg)} minút.`,`Motýlik: ${end-st} − ${sum(seg)} = <b>${last} minút</b>.`],{unit:'minút',dist:[last+5,last-5,last+10]}); });
reg('cas',2,'open','mat.cas.citanie_s_prestavkami',()=>{ const p=ri(5,10), m=ri(12,30), br=[ri(1,3)*5,ri(1,4)*5,ri(1,2)*5], st=ri(13*12,16*12)*5; const end=st+p*m+sum(br);
  return OPEN(`Hugo číta jednu stranu ${p} minút. O ${tm(st)} hod. začal čítať rozprávku, ktorá má ${m} strán. Kým ju dočítal, urobil si tri prestávky: ${br.map(x=>x+'-minútovú').join(', ').replace(/, ([^,]*)$/,' a $1')}. O koľkej rozprávku dočítal?`,end,[`Čítanie: ${m} · ${p} = <b>${m*p} minút</b>.`,`Prestávky: ${br.join(' + ')} = ${sum(br)} minút. Spolu ${m*p+sum(br)} minút = ${Math.floor((m*p+sum(br))/60)} h ${(m*p+sum(br))%60} min.`,`${tm(st)} + ${Math.floor((m*p+sum(br))/60)} h ${(m*p+sum(br))%60} min = <b>${tm(end)} hod.</b>`],{type:'time',dist:[end-sum(br),end+5,end-5,end+10]}); });
reg('cas',3,'open','mat.cas.trikrat_dlhsie',()=>{ const k=pick([2,3]); let a1,dur; do{ a1=ri(13*12,15*12)*5; dur=ri(6,24)*5*k; }while(dur%(k*5));
  const morn=dur/k, end1=ri(11*12,12*12+10)*5, st=end1-morn;
  return OPEN(`Nina prečítala knihu za jeden deň. Popoludní čítala ${k===2?'dvakrát':'trikrát'} dlhšie ako predpoludním. Popoludní čítala bez prestávky od ${tm(a1)} do ${tm(a1+dur)} hod. Predpoludním čítala tiež bez prestávky, kým ju o ${tm(end1)} hod. nezavolali na obed. O koľkej začala čítať predpoludním?`,st,[`Popoludní: od ${tm(a1)} do ${tm(a1+dur)} = <b>${dur} minút</b>.`,`Predpoludním ${k===2?'polovicu':'tretinu'}: ${dur} : ${k} = <b>${morn} minút</b>.`,`Začala o ${morn} minút skôr ako ${tm(end1)}: <b>${tm(st)} hod.</b>`],{type:'time',dist:[st-morn,st+10,end1-dur,st-10]}); });
reg('cas',3,'open','mat.cas.cesta_na_stretnutie',()=>{ for(let t=0;t<200;t++){ const meet=ri(14*4,17*4)*15, leave=meet-ri(3,6)*5+ri(0,4), walk=ri(4,10), late=ri(2,9), k=pick([2,3,4]); const R=meet+late-leave-walk; if(R%(k+1)) continue; const stall=R/(k+1), run=stall*k; if(stall<2) continue;
    const ask=pick(['stall','run']);
    return OPEN(`Majka mala o ${tm(meet)} hod. stretnutie pred plavárňou. Z domu odišla o ${tm(leave)} hod. Po ${walk} minútach chôdze sa zastavila v stánku a kúpila si džús. Od stánku až k plavárni bežala, no aj tak meškala ${late} ${pl(late,'minútu','minúty','minút')}. V stánku sa zdržala ${k===2?'dvakrát':k===3?'trikrát':'štyrikrát'} menej času ako pri behu. Ako dlho ${ask==='stall'?'sa zdržala v stánku':'bežala'}?`,ask==='stall'?stall:run,[`Celá cesta: od ${tm(leave)} do ${tm(meet+late)} (meškala ${late} min) = <b>${meet+late-leave} minút</b>.`,`Bez chôdze: ${meet+late-leave} − ${walk} = <b>${R} minút</b> na stánok aj beh.`,`Stánok = 1 diel, beh = ${k} ${pl(k,'diel','diely','dielov')}, spolu ${k+1} ${pl(k+1,'diel','diely','dielov')}: ${R} : ${k+1} = <b>${stall} min</b> v stánku, beh ${run} min.`],{unit:'minút',dist:[ask==='stall'?run:stall,R,ask==='stall'?stall+1:run+2]}); }
  return G.find(g=>g.t==='cas'&&g.lv===1).f(); });

/* ================= 11 KOMBINATORIKA ================= */
reg('kombi',1,'open','mat.kombi.obedy',()=>{ const v=pick([0,1]); const a=ri(2,5), b=ri(3,6);
  if(v===0) return OPEN(`V bufete majú na výber ${a} ${pl(a,'polievku','polievky','polievok')} a ${b} ${pl(b,'hlavné jedlo','hlavné jedlá','hlavných jedál')}. Roman si dá jednu polievku a jedno hlavné jedlo. Z koľkých rôznych obedov si môže vybrať?`,a*b,[`Ku <b>každej</b> polievke môže byť ktorékoľvek z ${b} jedál.`,`${a} · ${b} = <b>${a*b}</b>. (Nie ${a} + ${b}!)`],{dist:[a+b,a*b+1,a*b-1]});
  return OPEN(`Na tanečný krúžok chodí ${b+1} dievčat a ${a} chlapci. Trénerka vyberie na súťaž jeden pár: chlapca a dievča. Z koľkých rôznych párov si môže vybrať?`,a*(b+1),[`Každý z ${a} chlapcov môže tancovať s ktorýmkoľvek z ${b+1} dievčat.`,`${a} · ${b+1} = <b>${a*(b+1)}</b>.`],{dist:[a+b+1,a*(b+1)/2|0,a*(b+1)+a]}); });
reg('kombi',2,'open','mat.kombi.oblecenie',()=>{ const s=ri(2,3), n=ri(2,4), p=ri(3,5);
  return OPEN(`Terezka má v skrini ${s} sukne, ${n} nohavice a ${p} pulóvre. Každý deň si chce obliecť inú kombináciu: jeden spodný diel (sukňu alebo nohavice) a jeden pulóver. Najviac koľko dní sa jej to podarí?`,(s+n)*p,[`Spodných dielov má ${s} + ${n} = <b>${s+n}</b> (sukne aj nohavice sú spodné).`,`Ku každému spodnému dielu môže byť ľubovoľný z ${p} pulóvrov: ${s+n} · ${p} = <b>${(s+n)*p}</b>.`],{dist:[s*n*p,s+n+p,s*p+n]}); });
reg('kombi',2,'open','mat.kombi.sedenie',()=>{ const n=ri(3,6);
  return OPEN(`Súrodenci Hugo a Teo nastúpili do autobusu, v ktorom boli ${n} voľné miesta na sedenie. Koľkými spôsobmi sa mohli posadiť (každý na iné miesto)?`,n*(n-1),[`Hugo si vyberie z <b>${n}</b> miest.`,`Teo potom už len z <b>${n-1}</b> zvyšných.`,`${n} · ${n-1} = <b>${n*(n-1)}</b>. (Záleží na tom, kto kde sedí.)`],{dist:[n*(n-1)/2,n*2,n]}); });
reg('kombi',2,'open','mat.kombi.trojice',()=>{ const v=pick([0,1]); if(v===0){ const n=ri(4,8); return OPEN(`Na stretnutí sa ${n} kamarátov pozdravilo tak, že si každý podal ruku s každým práve raz. Koľko podaní rúk bolo?`,n*(n-1)/2,[`Každý podá ruku ${n-1} ostatným: ${n} · ${n-1} = ${n*(n-1)}.`,`Ale každé podanie sme tak počítali <b>dvakrát</b> (Ja–Ty aj Ty–Ja): ${n*(n-1)} : 2 = <b>${n*(n-1)/2}</b>.`],{dist:[n*(n-1),n*n,n*(n-1)/2+n]}); }
  const n=ri(5,6); const c3=n*(n-1)*(n-2)/6; return OPEN(`Na súťaž sa pripravovalo ${n} žiakov. Súťažiť môžu len trojčlenné družstvá. Koľkými spôsobmi môže učiteľka vybrať trojicu?`,c3,['Pri trojici <b>nezáleží na poradí</b>.',`Vypíšeme systematicky (A, B, C, D, E…): ABC, ABD, ABE, … Dá sa aj rátať: vyberáme, kto <b>nepôjde</b>${n===5?': z 5 žiakov ostanú doma 2, a dvojíc je 5 · 4 : 2 = 10':''}.`,`Výsledok: <b>${c3}</b>.`],{dist:[n*(n-1)*(n-2),c3+n,n*3]}); });
reg('kombi',3,'open','mat.kombi.balicky',()=>{ const f=ri(3,5), s=ri(2,4); const pairs=f*(f-1)/2;
  return OPEN(`Mama má ${f} ${pl(f,'druh','druhy','druhov')} ovocia a ${s} ${pl(s,'druh','druhy','druhov')} sladkostí. Do každého mikulášskeho balíčka dá <b>dva kusy ovocia rôzneho druhu</b> a jednu sladkosť. Najviac koľko rôznych balíčkov môže pripraviť?`,pairs*s,[`Dvojice rôznych druhov ovocia (nezáleží na poradí): ${f} · ${f-1} : 2 = <b>${pairs}</b>.`,`Ku každej dvojici ktorákoľvek z ${s} sladkostí: ${pairs} · ${s} = <b>${pairs*s}</b>.`],{dist:[f*(f-1)*s,f*s,pairs+s]}); });
const KIDS=['Edo','Anka','Samo','Tomi','Ivka'];
const KG={Edo:['Edo','Eda','Edom'],Anka:['Anka','Anky','Ankou'],Samo:['Samo','Sama','Samom'],Tomi:['Tomi','Tomiho','Tomim'],Ivka:['Ivka','Ivky','Ivkou']};
reg('kombi',3,'open','mat.kombi.fotka_v_rade',()=>{ const T=[
   (a,b)=>[`${a} a ${b} chcú stáť vedľa seba.`,p=>Math.abs(p.indexOf(a)-p.indexOf(b))===1],
   (a)=>[`${a} nechce byť na kraji.`,p=>p.indexOf(a)>0&&p.indexOf(a)<4],
   (a)=>[`${a} chce byť na kraji.`,p=>p.indexOf(a)===0||p.indexOf(a)===4],
   (a,b)=>[`${a} nechce stáť vedľa ${KG[b][1]}.`,p=>Math.abs(p.indexOf(a)-p.indexOf(b))!==1],
   (a)=>[`${a} chce stáť v strede.`,p=>p.indexOf(a)===2]];
  for(let t=0;t<300;t++){ const nC=ri(2,3); const C=[]; for(let i=0;i<nC;i++){ const [a,b]=shuffle(KIDS); C.push(pick(T)(a,b)); }
    const cnt=perms(KIDS).filter(p=>C.every(c=>c[1](p))).length; if(cnt<2||cnt>16) continue;
    return OPEN(`${KIDS.join(', ').replace(/, ([^,]*)$/,' a $1')} sa chcú odfotiť vedľa seba v rade. Majú tieto želania:<span class="cond">• ${C.map(c=>c[0]).join('<br>• ')}</span>Koľkými spôsobmi sa môžu postaviť, aby boli splnené všetky želania?`,cnt,['Najprv umiestnime deti s najprísnejšími podmienkami, potom ostatných.','Pomôže kresliť 5 miest: _ _ _ _ _ a dopĺňať. Dvojica „vedľa seba“ sa môže postaviť dvoma spôsobmi (AB alebo BA).',`Keď všetko systematicky spočítame, vyjde <b>${cnt}</b> ${pl(cnt,'spôsob','spôsoby','spôsobov')}.`],{dist:[cnt*2,cnt+2,cnt-1,cnt/2|0]}); }
  return G.find(g=>g.t==='kombi'&&g.lv===1).f(); });


/* ================= 12 LOGIKA ================= */
const truthMix=n=>{ let t; do{ t=Array.from({length:n},()=>rnd()<.5); }while(!t.includes(true)); return t; };
reg('logika',2,'multi','mat.logika.jazyky',()=>{ for(let tr=0;tr<300;tr++){ const N=pick([30,40,50,60]), both=ri(3,Math.floor(N/3)), oA=ri(4,N-both-3), oB=N-both-oA; if(oB<2) continue; const A=oA+both, B=oB+both;
    const kk=oA%oB===0?oA/oB:0;
    const S=[t=>{ const k=t&&kk>1?kk:(kk>1?kk+1:pick([2,3])); return [`Zamestnancov, ktorí ovládajú len angličtinu, je ${k}-krát viac ako tých, čo ovládajú len nemčinu.`,oA===k*oB,`len angličtinu ${oA}, len nemčinu ${oB}`]; },
      t=>[`Nemčinu, ale nie angličtinu ovláda ${t?oB:B} zamestnancov.`,t||oB===B,`len nemčinu: ${B} − ${both} = ${oB}`],
      t=>{ const y=t?both+ri(1,4):both-ri(0,2); return [`Angličtinu aj nemčinu ovláda menej ako ${y} zamestnancov.`,both<y,`oba jazyky ovláda ${both}`]; },
      t=>[`Každý, kto ovláda angličtinu, ovláda aj nemčinu.`,false,`len angličtinu ovláda ${oA} ľudí`],
      t=>[`Len angličtinu ovláda ${t?oA:A} zamestnancov.`,t||oA===A,`${A} − ${both} = ${oA}`]];
    const items=shuffle(S).slice(0,4).map(f=>f(rnd()<.55)); if(!items.some(x=>x[1])) continue;
    return MULTI(`Vo firme pracuje ${N} zamestnancov. ${A} z nich ovláda angličtinu a ${B} nemčinu. Každý ovláda aspoň jeden z týchto jazykov. Ktoré tvrdenia sú pravdivé?`,items,[`Spolu ${A} + ${B} = ${A+B}, ale ľudí je len ${N}. Tí, čo sme započítali dvakrát, ovládajú <b>oba jazyky</b>: ${A+B} − ${N} = <b>${both}</b>.`,`Len angličtinu: ${A} − ${both} = ${oA}. Len nemčinu: ${B} − ${both} = ${oB}.`,'Nakresli si dva kruhy, ktoré sa prekrývajú (Vennov diagram).']); } });
reg('logika',3,'multi','mat.logika.urcite_pravdive',()=>{ const v=pick([['futbalisti','hokejisti','futbalistov','hokejistov','športovcov','zranenie','zranených','už malo nejaké zranenie','ešte nebolo zranených'],['dievčatá','chlapci','dievčat','chlapcov','členov','okuliare','s okuliarmi','nosí okuliare','nenosí okuliare']]);
  for(let tr=0;tr<200;tr++){ const T=ri(10,30)*2, d=ri(1,6)*2, H=(T+d)/2, F=T-H, Z=ri(H+2,T-2); if(F<4) continue;
    const S=[t=>[`${cap(v[3].replace(/ov$/,'i').replace('chlapcov','chlapci'))}`.replace(/.*/,`Je tu ${t?H:H+d} ${v[3]}.`),t,`${v[3]}: (${T} + ${d}) : 2 = ${H}`],
      t=>{ const x=t?Z-H:Z-H+ri(1,3); return [`Najmenej ${x} ${v[2]} ${v[7]}.`,Z-H>=x,`ak by všetci ${v[1]} (${H}) boli medzi nimi, ostane ešte ${Z} − ${H} = ${Z-H} ${v[2]}`]; },
      t=>{ const x=t?Z-F:Z-F+ri(1,3); return [`Aspoň ${x} ${v[3]} ${v[7]}.`,Z-F>=x,`${Z} − ${F} = ${Z-F}`]; },
      t=>[`Presne ${T-Z} ${v[4]} ${v[8]}.`,false,`vieme len, že ich je najviac ${T-Z}, môže ich byť aj menej`],
      t=>[`Najviac ${T-Z} ${v[4]} ${v[8]}.`,true,`aspoň ${Z} áno, teda najviac ${T} − ${Z} = ${T-Z} nie`]];
    const items=shuffle(S).slice(0,4).map(f=>f(rnd()<.55)); if(!items.some(x=>x[1])||items.every(x=>x[1])) continue;
    return MULTI(`V skupine je ${T} ${v[4]}. Niektorí sú ${v[0]}, ostatní ${v[1]}. ${cap(v[2])} je o ${d} menej ako ${v[3]}. Najmenej ${Z} ${v[4]} ${v[7]}. Ktoré tvrdenia sú <b>určite</b> pravdivé?`,items,[`${cap(v[3])}: (${T} + ${d}) : 2 = <b>${H}</b>, ${v[2]}: ${T} − ${H} = <b>${F}</b>.`,`„Určite“ znamená, že to platí <b>vždy</b>, aj v najhoršom prípade. Ak ${Z} ${v[4]} ${v[7]} a ${v[3]} je len ${H}, aspoň ${Z} − ${H} = ${Z-H} musia byť ${v[0]}.`]); } });
/* zostavovač indícií: pridáva pravdivé indície, kým nie je riešenie jediné */
function uniqueClues(states,isSol,cands,maxC){ const sol=states.filter(isSol)[0]; let alive=states, used=[];
  for(const c of shuffle(cands)){ if(!c.f(sol)) continue; const next=alive.filter(c.f); if(next.length<alive.length){ alive=next; used.push(c); } if(alive.length===1) break; }
  return alive.length===1&&used.length<=(maxC||6)?used:null; }
const PPL=[['Radka','Radkino'],['Táňa','Tánino'],['Kaja','Kajino'],['Ema','Emino'],['Sofia','Sofiino']];
const ANI=[['mačka','mačku','f'],['pes','psa','m'],['škrečok','škrečka','m'],['papagáj','papagája','m'],['korytnačka','korytnačku','f']];
const COL=[['biel'],['čiern'],['siv'],['hned']];
const cAdj=(c,g)=>c[0]+(g==='f'?'a':g==='m'?(c[0]==='čiern'||c[0]==='hned'?'ý':'y'):'e').replace(/^y$/,'ý');
const colM=c=>({biel:'biely',čiern:'čierny',siv:'sivý',hned:'hnedý'})[c[0]], colF=c=>({biel:'biela',čiern:'čierna',siv:'sivá',hned:'hnedá'})[c[0]], colN=c=>({biel:'biele',čiern:'čierne',siv:'sivé',hned:'hnedé'})[c[0]];
const colG=(c,g)=>g==='f'?colF(c):colM(c);
reg('logika',3,'multi','mat.logika.kto_ma_co',()=>{ for(let tr=0;tr<200;tr++){ const P=shuffle(PPL).slice(0,3), A=shuffle(ANI).slice(0,3), C=shuffle(COL).slice(0,3);
    const states=[]; for(const pa of perms([0,1,2])) for(const ac of perms([0,1,2])) states.push({pa,ac}); const sol=pick(states); const isSol=s=>s===sol;
    const cands=[]; for(let i=0;i<3;i++) for(let j=0;j<3;j++){
      cands.push({t:`${P[i][0]} nemá ${A[j][1]}.`,f:s=>s.pa[i]!==j}); cands.push({t:`${P[i][1]} zviera je ${colN(C[j])}.`,f:s=>s.ac[s.pa[i]]===j}); cands.push({t:`${P[i][1]} zviera nie je ${colN(C[j])}.`,f:s=>s.ac[s.pa[i]]!==j});
      cands.push({t:`${cap(A[i][0])} je ${colG(C[j],A[i][2])}.`,f:s=>s.ac[i]===j}); cands.push({t:`${cap(A[i][0])} nie je ${colG(C[j],A[i][2])}.`,f:s=>s.ac[i]!==j}); }
    const used=uniqueClues(states,isSol,cands.filter(c=>/nemá|nie je/.test(c.t)||rnd()<.35),5); if(!used||used.length<3) continue;
    const st=[]; for(let i=0;i<3;i++) for(let j=0;j<3;j++){ st.push([`${P[i][0]} má ${A[j][1]}.`,sol.pa[i]===j]); st.push([`${cap(A[i][0])} je ${colG(C[j],A[i][2])}.`,sol.ac[i]===j]); st.push([`${P[i][1]} zviera je ${colN(C[j])}.`,sol.ac[sol.pa[i]]===j]); }
    const tr4=truthMix(4); const items=[]; const usedT=new Set(used.map(u=>u.t));
    for(const t of tr4){ const c=shuffle(st).find(x=>x[1]===t&&!usedT.has(x[0])&&!items.some(y=>y[0]===x[0])); if(c) items.push([c[0],c[1],'']); }
    if(items.length<4) continue;
    const solTxt=[0,1,2].map(i=>`${P[i][0]} – ${A[sol.pa[i]][0]} (${colG(C[sol.ac[sol.pa[i]]],A[sol.pa[i]][2])})`).join(', ');
    items.forEach(it=>it[2]=`riešenie: ${solTxt}`);
    return MULTI(`${P.map(p=>p[0]).join(', ').replace(/, ([^,]*)$/,' a $1')} majú každá jedno zviera: ${A.map(a=>a[0]).join(', ')}. Každé zviera má inú farbu: ${C.map(c=>colN(c)).join(', ')}. Vieme, že<span class="cond">• ${used.map(u=>u.t).join('<br>• ')}</span>Ktoré tvrdenia sú pravdivé?`,items,['Urob si <b>tabuľku</b>: riadky mená, stĺpce zvieratá a farby. Každú indíciu zapíš ako ✓ alebo ✗.','Keď je v riadku jediné voľné miesto, musí tam byť ✓.',`Riešenie: ${solTxt}.`]); }
  return G.find(g=>g.t==='logika'&&g.lv===2).f(); });
const TREES=[['jabloň','jablone','jabloňou',1],['buk','buka','bukom',0],['dub','duba','dubom',0],['višňa','višne','višňou',1],['topoľ','topoľa','topoľom',0]];
reg('logika',3,'multi','mat.logika.stromy_v_rade',()=>{ for(let tr=0;tr<300;tr++){ const states=perms([0,1,2,3,4]).filter(s=>s[0]<s[4]); const sol=pick(states); const pos=(s,x)=>s.indexOf(x);
    const cands=[]; const N=TREES;
    for(let x=0;x<5;x++){ cands.push({t:`${cap(N[x][0])} nie je na kraji.`,f:s=>pos(s,x)>0&&pos(s,x)<4}); cands.push({t:`${cap(N[x][0])} je na kraji.`,f:s=>pos(s,x)===0||pos(s,x)===4});
      for(let y=0;y<5;y++) if(x!==y){ cands.push({t:`${cap(N[x][0])} rastie vedľa ${N[y][1]}.`,f:s=>Math.abs(pos(s,x)-pos(s,y))===1}); cands.push({t:`${cap(N[x][0])} nerastie vedľa ${N[y][1]}.`,f:s=>Math.abs(pos(s,x)-pos(s,y))!==1});
        if(x<y){ cands.push({t:`Medzi ${N[x][2]} a ${N[y][2]} sú dva stromy.`,f:s=>Math.abs(pos(s,x)-pos(s,y))===3}); cands.push({t:`Medzi ${N[x][2]} a ${N[y][2]} je jeden strom.`,f:s=>Math.abs(pos(s,x)-pos(s,y))===2}); } } }
    cands.push({t:'Ovocné stromy (jabloň a višňa) rastú vedľa seba.',f:s=>Math.abs(pos(s,0)-pos(s,3))===1});
    const used=uniqueClues(states,s=>s===sol,cands,5); if(!used||used.length<3) continue;
    const st=[]; for(let x=0;x<5;x++){ st.push([`V strede je ${N[x][0]}.`,pos(sol,x)===2]); for(let y=x+1;y<5;y++){ st.push([`${cap(N[x][0])} rastie vedľa ${N[y][1]}.`,Math.abs(pos(sol,x)-pos(sol,y))===1]); st.push([`Na krajoch sú ${N[x][0]} a ${N[y][0]}.`,[pos(sol,x),pos(sol,y)].sort().join()==='0,4']); } }
    const tr4=truthMix(4); const items=[]; const usedT=new Set(used.map(u=>u.t));
    for(const t of tr4){ const c=shuffle(st).find(x=>x[1]===t&&!usedT.has(x[0])&&!items.some(y=>y[0]===x[0])); if(c) items.push([c[0],c[1],'poradie: '+sol.map(i=>N[i][0]).join(' – ')]); }
    if(items.length<4) continue;
    return MULTI(`Popri uličke rastie vedľa seba päť stromov: ${N.map(t=>t[0]).join(', ')}. Platí:<span class="cond">• ${used.map(u=>u.t).join('<br>• ')}</span>Ktoré tvrdenia sú pravdivé?`,items,['Nakresli si 5 miest: _ _ _ _ _ a začni najistejšou indíciou (napr. „je v strede“, „na kraji“, „dva stromy medzi“).','Skúšaj možnosti a vyškrtni tie, ktoré odporujú niektorej indícii.',`Poradie: <b>${sol.map(i=>N[i][0]).join(' – ')}</b> (alebo to isté odzadu, indície sa nezmenia).`]); }
  return G.find(g=>g.t==='logika'&&g.lv===2).f(); });

/* ================= 13 GRAFY ================= */
const DAYS5=['Po','Ut','St','Št','Pi'];
reg('grafy',1,'mc','mat.grafy.sucet_tyzdna',()=>{ const vals=DAYS5.map(()=>ri(4,20)*10); const mx=Math.ceil(Math.max(...vals)/50)*50; const fig=barChart({cats:DAYS5,series:[{name:'návštevníci',color:'#4a43c9',vals}],max:mx,step:mx>150?50:25,ylab:'počet návštevníkov'});
  const t=pick(['rozdiel','spolu','dvakrát']); const [i,j]=shuffle([0,1,2,3,4]);
  if(t==='rozdiel'){ const v=Math.abs(vals[i]-vals[j]); return mcNum(`Graf ukazuje počet návštevníkov hvezdárne v pracovných dňoch. O koľko ľudí viac prišlo v deň <b>${DAYS5[vals[i]>vals[j]?i:j]}</b> ako v deň <b>${DAYS5[vals[i]>vals[j]?j:i]}</b>?`,v,[v+10,v-10,vals[i]+vals[j]],[`Odčítame výšky stĺpcov: ${Math.max(vals[i],vals[j])} − ${Math.min(vals[i],vals[j])} = <b>${v}</b>.`,'Hodnotu stĺpca čítame tak, že od jeho vrchu ideme vodorovne k osi s číslami.'],{fig}); }
  if(t==='spolu'){ const v=sum(vals); return mcNum('Graf ukazuje počet návštevníkov hvezdárne v pracovných dňoch. Koľko ľudí navštívilo hvezdáreň za celý týždeň (Po – Pi)?',v,[v+10,v-20,v+50],[`Sčítame všetky stĺpce: ${vals.join(' + ')} = <b>${v}</b>.`],{fig}); }
  const v=ri(4,9)*10; vals[i]=v; vals[j]=2*v; for(let k=0;k<5;k++) if(k!==i&&k!==j) while(vals[k]===2*v) vals[k]=ri(4,18)*10;
  const f2=barChart({cats:DAYS5,series:[{name:'návštevníci',color:'#4a43c9',vals}],max:Math.ceil(Math.max(...vals)/50)*50,step:50,ylab:'počet návštevníkov'});
  const ansI=j; const o2=shuffle(DAYS5.map((d,k)=>k).filter(k=>k!==i));
  return MC(`V ktorý deň prišlo do hvezdárne <b>dvakrát viac</b> ľudí ako v deň ${DAYS5[i]}?`,o2.map(k=>DAYS5[k]),o2.indexOf(ansI),[`V deň ${DAYS5[i]} prišlo ${v} ľudí, dvakrát viac je ${2*v}.`,`Stĺpec s hodnotou ${2*v} je v deň <b>${DAYS5[ansI]}</b>.`],{fig:f2}); });
reg('grafy',2,'multi','mat.grafy.zaujemcovia',()=>{ const cats=pick([['BA','TT','NR','TN','ZA','BB'],['5.A','5.B','5.C','5.D','5.E','5.F']]).slice(0,ri(5,6)); const tot=cats.map(()=>ri(3,14)*5), suc=tot.map(t=>rnd()<.25?t:ri(1,t/5-1)*5);
  const mx=Math.ceil(Math.max(...tot)/20)*20; const fig=barChart({cats,series:[{name:'všetci záujemcovia',color:'#c9cdf5',vals:tot},{name:'úspešní',color:'#4a43c9',vals:suc}],max:mx,step:10,ylab:'počet'});
  const fail=tot.map((t,i)=>t-suc[i]); const mxF=Math.max(...fail);
  const S=[t=>{ const i=t&&fail.includes(0)?fail.indexOf(0):ri(0,cats.length-1); return [`V ${cats[i]} boli všetci záujemcovia úspešní.`,fail[i]===0,`${cats[i]}: ${tot[i]} záujemcov, úspešných ${suc[i]}`]; },
    t=>{ const [i,j]=shuffle(range(0,cats.length-1)); const s=tot[i]+tot[j]; const y=t?s-ri(1,3)*5:s+ri(0,2)*5; return [`V ${cats[i]} a ${cats[j]} bolo spolu viac ako ${y} záujemcov.`,s>y,`${tot[i]} + ${tot[j]} = ${s}`]; },
    t=>{ const low=range(0,cats.length-1).filter(k=>fail[k]<mxF); const i=t||!low.length?fail.indexOf(mxF):pick(low); return [`Najviac neúspešných bolo v ${cats[i]}.`,fail[i]===mxF&&fail.filter(f=>f===mxF).length===1,`neúspešní = všetci − úspešní; najviac ${mxF}`]; },
    t=>{ const i=ri(0,cats.length-1); const x=t?fail[i]:fail[i]+5; return [`V ${cats[i]} bolo neúspešných ${x} záujemcov.`,fail[i]===x,`${tot[i]} − ${suc[i]} = ${fail[i]}`]; }];
  const items=S.map(f=>f(rnd()<.55)); if(!items.some(x=>x[1])) items[3]=S[3](true);
  return MULTI('Graf znázorňuje počty záujemcov o štúdium v jednotlivých skupinách. Svetlé stĺpce sú všetci záujemcovia, tmavé tí, ktorí uspeli. Ktoré tvrdenia sú pravdivé?',items,['Svetlý stĺpec = všetci, tmavý = úspešní. Neúspešní = <b>svetlý − tmavý</b>.','Každé tvrdenie over v grafe zvlášť.'],{fig}); });
reg('grafy',3,'multi','mat.grafy.medaily',()=>{ const yrs=pick([['2004','2008','2012','2016','2020'],['1996','2000','2004','2008','2012','2016']]); const z=yrs.map(()=>ri(0,3)), s=yrs.map(()=>ri(0,3)), b=yrs.map(()=>ri(0,3));
  const fig=barChart({cats:yrs,series:[{name:'zlato',color:'#e8b400',vals:z},{name:'striebro',color:'#c9ccd6',vals:s},{name:'bronz',color:'#a0612b',vals:b}],max:4,step:1,ylab:'počet medailí'});
  const tot=yrs.map((_,i)=>z[i]+s[i]+b[i]), all=sum(tot), eqZS=yrs.filter((_,i)=>z[i]===s[i]).length, dzs=sum(s)-sum(z);
  const S=[t=>{ const x=t?all:all+pick([1,-1,2]); return [`Spolu získali ${x} medailí.`,x===all,`${tot.join(' + ')} = ${all}`]; },
    t=>{ const x=t?dzs:dzs+pick([1,2]); const w=`striebro ${sum(s)}, zlato ${sum(z)}`; return x>0?[`Strieborných medailí je o ${x} viac ako zlatých.`,x===dzs,w]:x<0?[`Zlatých medailí je o ${-x} viac ako strieborných.`,x===dzs,w]:[`Zlatých a strieborných medailí je rovnako veľa.`,dzs===0,w]; },
    t=>{ const lo=Math.min(...tot), hi=Math.max(...tot); const a=t?lo:lo+1; return [`Na každých hrách získali najmenej ${a} a najviac ${hi} medailí.`,a<=lo&&a===lo,`najmenej ${lo}, najviac ${hi}`]; },
    t=>{ const x=t?eqZS:eqZS+1; return [`Rovnaký počet zlatých a strieborných medailí získali na ${x} ${pl(x,'olympiáde','olympiádach','olympiádach')}.`,x===eqZS,`rovnako: ${yrs.filter((_,i)=>z[i]===s[i]).join(', ')||'nikdy'}`]; }];
  const items=S.map(f=>f(rnd()<.55)); if(!items.some(x=>x[1])) items[0]=S[0](true);
  return MULTI('Graf ukazuje medaily slovenských športovcov na letných olympijských hrách. Ktoré tvrdenia sú pravdivé?',items,['Pri každom roku sú tri stĺpce: zlato, striebro, bronz. Najprv si výšky zapíš do tabuľky.',`Spolu za roky: ${yrs.map((y,i)=>`${y}: ${tot[i]}`).join(', ')}.`],{fig}); });

/* ================= 14 OBVOD A ŠTVORČEKY ================= */
reg('obvod',1,'open','mat.obvod.stvorceky_obdlznika',()=>{ const a=ri(3,8); let b; do{ b=ri(2,6); }while(b===a); const w=pick(['obvod','obsah']); const fig=rectsFig([[1,1,a,b]],a+2,b+2,24);
  return w==='obvod'?OPEN('Každý štvorček siete má stranu 1 cm. Aký <b>obvod</b> má vyfarbený obdĺžnik?',2*(a+b),[`Strany: ${a} cm a ${b} cm.`,`Obvod = ${a} + ${b} + ${a} + ${b} = 2 · (${a} + ${b}) = <b>${2*(a+b)} cm</b>.`],{fig,unit:'cm',dist:[a*b,a+b,2*a+b]})
   :OPEN('Z koľkých štvorčekov siete sa skladá vyfarbený obdĺžnik?',a*b,[`V jednom rade je ${a} štvorčekov a radov je ${b}.`,`${a} · ${b} = <b>${a*b}</b> štvorčekov (to je obsah ${a*b} cm²).`],{fig,dist:[2*(a+b),a+b,a*b+a]}); });
reg('obvod',2,'multi','mat.obvod.mozne_strany',()=>{ const N=pick([12,16,18,20,24,30,36]); const P=[]; for(let a=1;a*a<=N;a++) if(N%a===0) P.push(2*(a+N/a)); const ps=[...new Set(P)];
  const imp=[]; for(let x=8;x<=2*N+2;x+=2) if(!ps.includes(x)) imp.push(x);
  const k=ri(1,Math.min(3,ps.length)); const opts=shuffle([...shuffle(ps).slice(0,k),...shuffle(imp).slice(0,4-k)]).sort((a,b)=>a-b);
  return MULTI(`Každý štvorček siete má stranu 1 cm. Eva narysovala obdĺžnik, ktorý obsahuje <b>${N} štvorčekov</b> a jeho strany ležia na čiarach siete. Ktoré čísla môžu byť jeho obvod?`,opts.map(o=>[`${o} cm`,ps.includes(o),ps.includes(o)?'áno':'nie']),[`Hľadáme dvojice strán, ktorých súčin je ${N}: ${range(1,N).filter(a=>N%a===0&&a<=N/a).map(a=>`${a} × ${N/a}`).join(', ')}.`,`Ich obvody: ${range(1,N).filter(a=>N%a===0&&a<=N/a).map(a=>`2 · (${a} + ${N/a}) = ${2*(a+N/a)}`).join('; ')} cm.`]); });
reg('obvod',2,'open','mat.obvod.stvorce_v_rade',()=>{ const n=ri(3,9); if(rnd()<.5){ const s=ri(2,9); const P=2*(n*s+s);
   return OPEN(`Peter vystrihol ${n} ${pl(n,'štvorec','rovnaké štvorce','rovnakých štvorcov')} a uložil ich vedľa seba do radu, takže vznikol obdĺžnik s obvodom <b>${P} cm</b>. Aký obvod má jeden štvorec?`,4*s,[`Obvod obdĺžnika tvorí ${n} strán štvorca hore, ${n} dole a po 1 na krajoch: <b>${2*n+2} strán</b>.`,`Jedna strana: ${P} : ${2*n+2} = <b>${s} cm</b>.`,`Obvod štvorca: 4 · ${s} = <b>${4*s} cm</b>.`],{unit:'cm',dist:[P/n|0,s,4*s+4,2*s]}); }
  const s=ri(2,9), p=4*s; return OPEN(`Matúš vystrihol ${n} ${pl(n,'štvorec','rovnaké štvorce','rovnakých štvorcov')} s obvodom ${p} cm a uložil ich vedľa seba do radu. Aký obvod má vzniknutý obdĺžnik?`,2*(n*s+s),[`Strana štvorca: ${p} : 4 = <b>${s} cm</b>.`,`Obdĺžnik má rozmery ${n} · ${s} = ${n*s} cm a ${s} cm.`,`Obvod: 2 · (${n*s} + ${s}) = <b>${2*(n*s+s)} cm</b>. (Nie ${n} · ${p}, vnútorné strany sa do obvodu nerátajú!)`],{unit:'cm',dist:[n*p,n*p-2*s,2*(n*s)]}); });
reg('obvod',2,'open','mat.obvod.dlazdice',()=>{ const W=ri(5,10), H=ri(3,6), S=ri(3,6); const side=pick(['r','t']);
  const rects=side==='r'?[[1,1,W,H],[1+W,1+H-S,S,S]]:[[1,1+S,W,H],[1,1,S,S]];
  const Wt=side==='r'?W+S+2:W+2, Ht=side==='r'?H+2:H+S+2;
  return OPEN(`Ihrisko sa skladá z obdĺžnika ${W} m × ${H} m a štvorca so stranou ${S} m (obrázok). Koľko štvorcových dlaždíc so stranou 1 m treba na vydláždenie celého ihriska?`,W*H+S*S,[`Dlaždice 1 m × 1 m: ich počet = <b>obsah</b> v m².`,`Obdĺžnik: ${W} · ${H} = ${W*H}. Štvorec: ${S} · ${S} = ${S*S}.`,`Spolu ${W*H} + ${S*S} = <b>${W*H+S*S}</b> dlaždíc.`],{fig:rectsFig(rects,Wt,Ht,20),dist:[2*(W+H)+4*S,W*H+S,(W+S)*H]}); });
reg('obvod',3,'multi','mat.obvod.planik_plot',()=>{ for(let tr=0;tr<100;tr++){ const w=ri(7,12), h=ri(5,9), cw=ri(2,w-3), ch=ri(2,h-2), m=ri(1,2);
    const walls=[w,h,w-cw,h-ch,cw,ch]; const L=Math.max(...walls), Sm=Math.min(...walls), P=2*(w+h), F=2*(w+2*m+h+2*m);
    const x0=m+1,y0=m+1; const pts=[[x0,y0],[x0+w-cw,y0],[x0+w-cw,y0+ch],[x0+w,y0+ch],[x0+w,y0+h],[x0,y0+h]];
    const fig=gridFig({w:w+2*m+2,h:h+2*m+2,c:18,shapes:[{pts:[[1,1],[w+2*m+1,1],[w+2*m+1,h+2*m+1],[1,h+2*m+1]],stroke:'#d9650f',sw:2.4},{pts,fill:'rgba(74,67,201,.2)'}]});
    const S=[t=>{ const x=t?L:L+1; return [`Najdlhšia stena domu meria ${x} m.`,x===L,`steny: ${walls.join(', ')} m`]; },
      t=>{ const x=t?P:P-2*Math.min(cw,ch); return [`Obvod domu je ${x} m.`,x===P,`${walls.join(' + ')} = ${P} m`]; },
      t=>{ const x=t?F-P:F-P+4; return [`Plot je o ${x} m dlhší ako obvod domu.`,x===F-P,`plot ${F} m, dom ${P} m`]; },
      t=>{ const x=t?L-Sm:L-Sm+1; return [`Rozdiel najdlhšej a najkratšej steny je ${x} m.`,x===L-Sm,`${L} − ${Sm} = ${L-Sm}`]; }];
    const items=S.map(f=>f(rnd()<.55)); if(!items.some(x=>x[1])) continue;
    return MULTI('Na plániku je dom (modrý) a plot okolo pozemku (oranžový). Strana jedného štvorčeka znamená v skutočnosti 1 m. Ktoré tvrdenia sú pravdivé?',items,['Dĺžky stien zistíme počítaním štvorčekov pozdĺž čiar.',`Steny domu: ${walls.join(', ')} m. Obvod = ${P} m. Všimni si: je rovnaký ako obvod obdĺžnika ${w} × ${h}, lebo „schod“ obvod nemení.`,`Plot: 2 · (${w+2*m} + ${h+2*m}) = ${F} m.`],{fig}); } });
reg('obvod',3,'open','mat.obvod.rozdeleny_stvorec',()=>{ const n=ri(2,5), u=ri(2,6), s=n*u; const P=4*s; const fig=`<svg viewBox="0 0 170 170" width="170" role="img" aria-label="štvorec z obdĺžnikov"><rect x="5" y="5" width="160" height="160" fill="rgba(74,67,201,.15)" stroke="${INK}" stroke-width="2.4"/>${range(1,n-1).map(i=>`<line x1="${5+160*i/n}" y1="5" x2="${5+160*i/n}" y2="165" stroke="${INK}" stroke-width="2.4"/>`).join('')}</svg>`;
  return OPEN(`Štvorec s obvodom <b>${P} cm</b> sme rozdelili na ${n} ${pl(n,'obdĺžnik','rovnaké obdĺžniky','rovnakých obdĺžnikov')} (obrázok). Aký obvod má jeden obdĺžnik?`,2*(s+u),[`Strana štvorca: ${P} : 4 = <b>${s} cm</b>.`,`Obdĺžnik je dlhý ${s} cm a široký ${s} : ${n} = <b>${u} cm</b>.`,`Obvod obdĺžnika: 2 · (${s} + ${u}) = <b>${2*(s+u)} cm</b>.`],{fig,unit:'cm',dist:[Math.round(P/n),2*s,4*u,s+u]}); });

/* ================= 15 KRUH A KRUŽNICA ================= */
reg('kruh',1,'mc','mat.kruh.polomer_priemer',()=>{ const v=pick(['r2d','d2r','conv']); if(v==='r2d'){ const r=ri(2,25); return mcNum(`Kružnica má polomer ${r} cm. Aký má priemer?`,2*r,[r/2|0||r+1,r+2,4*r],['Priemer je <b>dvakrát dlhší</b> ako polomer: d = 2 · r.',`2 · ${r} = <b>${2*r} cm</b>.`],{f:x=>x+' cm'}); }
  if(v==='d2r'){ const r=ri(2,25); return mcNum(`Kruh má priemer ${2*r} mm. Aký má polomer?`,r,[4*r,2*r,r+2],['Polomer je <b>polovica</b> priemeru: r = d : 2.',`${2*r} : 2 = <b>${r} mm</b>.`],{f:x=>x+' mm'}); }
  const r=ri(2,9); return mcNum(`Bazén má tvar kruhu s polomerom ${r} dm. Aký je jeho priemer v centimetroch?`,2*r*10,[r*10,2*r,2*r*100],[`Priemer: 2 · ${r} dm = ${2*r} dm.`,`1 dm = 10 cm, teda ${2*r} dm = <b>${20*r} cm</b>.`],{f:x=>fmt(x)+' cm'}); });
reg('kruh',2,'open','mat.kruh.trojuholnik_kruznica',()=>{ const tri=rnd()<.4, r=ri(2,9);
  return tri?OPEN(`Na obrázku je trojuholník ABC s rovnako dlhými stranami. Bod S je stred strany BC. Kružnica k má stred v bode S a prechádza bodmi B a C. Bod D na kružnici je od bodu S vzdialený ${r} cm. Aký obvod má trojuholník ABC?`,6*r,[`SD je polomer kružnice: r = ${r} cm.`,`Kružnica prechádza B aj C a S je v strede, teda BC je <b>priemer</b>: 2 · ${r} = ${2*r} cm.`,`Všetky tri strany sú rovnaké: 3 · ${2*r} = <b>${6*r} cm</b>.`],{fig:sqCircleFig(true),unit:'cm',dist:[3*r,4*r,8*r]})
   :OPEN(`Na obrázku je štvorec ABCD, bod S je stred jeho strany AD. Kružnica k má stred v bode S a prechádza bodmi A a D. Bod E na kružnici je od bodu S vzdialený ${r} cm. Aký obvod má štvorec ABCD?`,8*r,[`SE je polomer: r = ${r} cm.`,`Strana AD je <b>priemer</b> kružnice: 2 · ${r} = ${2*r} cm.`,`Štvorec má 4 rovnaké strany: 4 · ${2*r} = <b>${8*r} cm</b>.`],{fig:sqCircleFig(false),unit:'cm',dist:[4*r,6*r,16*r]}); });
reg('kruh',3,'open','mat.kruh.kruznice_v_obdlzniku',()=>{ const [n,m]=pick([[3,2],[4,2],[3,1],[5,1],[4,3]]); const r=ri(2,6);
  return OPEN(`Na obrázku je ${n*m} rovnakých kružníc s polomerom ${r} cm. Kružnice sa dotýkajú navzájom aj strán obdĺžnika PQRS. Aký obvod má obdĺžnik?`,4*r*(n+m),[`Priemer kružnice: 2 · ${r} = <b>${2*r} cm</b>.`,`Dlhšia strana: ${n} priemery = ${n} · ${2*r} = ${2*r*n} cm. Kratšia: ${m} · ${2*r} = ${2*r*m} cm.`,`Obvod: 2 · (${2*r*n} + ${2*r*m}) = <b>${4*r*(n+m)} cm</b>.`],{fig:circlesFig(n,m,['P','Q','R','S']),unit:'cm',dist:[2*r*(n+m),r*(n+m)*2+2*r,4*r*n*m]}); });
reg('kruh',3,'open','mat.kruh.kruznice_vo_stvorci',()=>{ const d=ri(2,9); const P=8*d; const back=rnd()<.5;
  return back?OPEN(`Vo štvorci KLMN sú štyri rovnaké kružnice. Dotýkajú sa navzájom aj strán štvorca. Štvorec má obvod <b>${P} dm</b>. Aký priemer majú kružnice?`,d,[`Strana štvorca: ${P} : 4 = <b>${2*d} dm</b>.`,`Na jednu stranu sa zmestia <b>2 priemery</b>: ${2*d} : 2 = <b>${d} dm</b>.`],{fig:circlesFig(2,2,['K','L','M','N']),unit:'dm',dist:[2*d,d/2|0||d+2,4*d]})
   :OPEN(`Vo štvorci KLMN sú štyri rovnaké kružnice s priemerom ${d} dm. Dotýkajú sa navzájom aj strán štvorca. Aký obvod má štvorec?`,P,[`Strana štvorca = 2 priemery = 2 · ${d} = <b>${2*d} dm</b>.`,`Obvod = 4 · ${2*d} = <b>${P} dm</b>.`],{fig:circlesFig(2,2,['K','L','M','N']),unit:'dm',dist:[4*d,16*d,6*d]}); });
reg('kruh',3,'multi','mat.kruh.bazen_hody',()=>{ const D=ri(18,30)*10, r=ri(5,9); const lo=D-r*10, hi=D+r*10; const kids=['Ivo','Lenka','Ria','Šimon'];
  const show=cm=>{ const f=pick(['cm','m','dm','mmix']); if(f==='cm'||cm%10) return fmt(cm)+' cm'; if(f==='dm') return fmt(cm/10)+' dm'; if(f==='m'&&cm%100===0) return fmt(cm/100)+' m'; return `${Math.floor(cm/100)} m ${cm%100} cm`; };
  const th=kids.map(()=>rnd()<.5?ri(lo/10,hi/10)*10:pick([ri(lo/10-8,lo/10-1),ri(hi/10+1,hi/10+8)])*10); if(!th.some(x=>x>=lo&&x<=hi)) th[ri(0,3)]=ri(lo/10,hi/10)*10;
  return MULTI(`Deti hádzali vajíčkom do detského bazéna. Stred bazéna je od čiary hodu vzdialený ${fmt(D)} cm. Bazén má tvar kruhu s polomerom ${r} dm. Dĺžky hodov sú v tabuľke. Ktoré deti mohli trafiť do bazéna?`,kids.map((k,i)=>[k,th[i]>=lo&&th[i]<=hi,`${k}: ${fmt(th[i])} cm`]),[`Polomer ${r} dm = ${r*10} cm.`,`Bazén začína ${fmt(D)} − ${r*10} = <b>${fmt(lo)} cm</b> a končí ${fmt(D)} + ${r*10} = <b>${fmt(hi)} cm</b> od čiary.`,'Hody premeníme na cm a pozrieme, či sú v tomto rozmedzí.'],{fig:tableFig(['Dieťa','Dĺžka hodu'],kids.map((k,i)=>[k,show(th[i])]))}); });

/* ================= 16 SÚMERNOSŤ ================= */
const LOS='ABCDEHIKMOTUVWXY', LST='HINOSXZ', LALL='ABCDEFGHIJKLMNOPRSTUVXYZ';
const lInfo=c=>`${c}: ${LOS.includes(c)?'osovo áno':'osovo nie'}, ${LST.includes(c)?'stredovo áno':'stredovo nie'}`;
reg('sumer',1,'multi','mat.sumer.osovo_pismena',()=>{ let L; do{ L=shuffle([...LALL]).slice(0,4); }while(!L.some(c=>LOS.includes(c))||L.every(c=>LOS.includes(c)));
  return MULTI('Ktoré z týchto písmen sú <b>osovo súmerné</b>?',L.map(c=>[`<span style="font:800 28px Nunito,sans-serif">${c}</span>`,LOS.includes(c),lInfo(c)]),['Osovo súmerný útvar sa dá preložiť <b>na polovicu</b> tak, že sa obe časti presne prekryjú. Os môže byť zvislá aj vodorovná.','Zvislú os majú napr. A, M, T, U, V, W, Y. Vodorovnú B, C, D, E, K. Obe majú H, I, O, X.']); });
reg('sumer',2,'multi','mat.sumer.pismena_bud_alebo',()=>{ const v=pick(['st','os']); const good=v==='st'?[...'NSZ']:[...'ACDEKMTUVWYB']; let L; do{ L=shuffle([...LALL]).slice(0,4); }while(!L.some(c=>good.includes(c))||L.every(c=>good.includes(c)));
  return MULTI(v==='st'?'Ktoré písmená sú <b>stredovo súmerné, ale nie sú osovo súmerné</b>?':'Ktoré písmená sú <b>osovo súmerné, ale nie sú stredovo súmerné</b>?',L.map(c=>[`<span style="font:800 28px Nunito,sans-serif">${c}</span>`,good.includes(c),lInfo(c)]),['<b>Stredová súmernosť</b>: keď písmeno otočíš o pol otáčky (hore nohami), vyzerá rovnako. Napr. N, S, Z, H, O, X, I.','<b>Osová</b>: dá sa preložiť na polovicu. Napr. A, T, M, B, C, E.','Pozor na H, I, O, X: sú súmerné oboma spôsobmi.']); });
reg('sumer',2,'mc','mat.sumer.pocet_osi',()=>{ const keys=shuffle(Object.keys(SHAPES)).slice(0,5); const q=pick(['má viac ako jednu os súmernosti','má práve jednu os súmernosti','nemá žiadnu os súmernosti']);
  const f=k=>q.startsWith('má viac')?SHAPES[k].ax>1:q.startsWith('má práve')?SHAPES[k].ax===1:SHAPES[k].ax===0; const n=keys.filter(f).length;
  return mcNum(`Na obrázku je päť útvarov. Koľko z nich má <b>${q}</b>?`,n,[n+1,n-1,n+2,0,5].filter(x=>x>=0&&x<=5),['Pri každom útvare skús nájsť čiaru, podľa ktorej sa dá preložiť na polovicu.',...keys.map(k=>`${SHAPES[k].n}: ${SHAPES[k].ax===0?'žiadna os':SHAPES[k].ax+' '+pl(SHAPES[k].ax,'os','osi','osí')}`),`Odpoveď: <b>${n}</b>.`],{fig:shapesRow(keys),f:x=>String(x)}); });
reg('sumer',3,'multi','mat.sumer.utvary_osovo_nie_stredovo',()=>{ const v=pick(['st','os']); const good=k=>v==='st'?SHAPES[k].st&&SHAPES[k].ax===0:SHAPES[k].ax>0&&!SHAPES[k].st; let keys;
  do{ keys=shuffle(Object.keys(SHAPES)).slice(0,4); }while(!keys.some(good)||keys.every(good)); const lab=['A','B','C','D'];
  return MULTI(v==='st'?'Ktoré útvary sú <b>stredovo súmerné, ale nie sú osovo súmerné</b>?':'Ktoré útvary sú <b>osovo súmerné, ale nie sú stredovo súmerné</b>?',keys.map((k,i)=>[`útvar ${lab[i]}`,good(k),`${SHAPES[k].n}: osí ${SHAPES[k].ax}, stredovo ${SHAPES[k].st?'áno':'nie'}`]),['Stredová súmernosť: otoč útvar o pol otáčky, vyzerá rovnako?','Osová: dá sa preložiť na polovicu?','Rovnobežník a „vrtuľka“ sú stredovo súmerné, ale osi nemajú. Rovnoramenný lichobežník a rovnostranný trojuholník majú os, ale stredovo súmerné nie sú.'],{fig:shapesRow(keys,lab)}); });

/* ================= 17 TELESÁ A KOCKY ================= */
const SOL={kocka:['kocka',8,12,6],kvader:['kváder',8,12,6],ihlan4:['ihlan so štvorcovou podstavou',5,8,5],ihlan3:['ihlan s trojuholníkovou podstavou',4,6,4],ihlan6:['ihlan so šesťuholníkovou podstavou',7,12,7]};
reg('telesa',1,'multi','mat.telesa.tvrdenia',()=>{ const items=[]; const keys=shuffle(Object.keys(SOL)); const what=[[v=>pl(v,'vrchol','vrcholy','vrcholov'),1],[v=>pl(v,'hranu','hrany','hrán'),2],[v=>pl(v,'stenu','steny','stien'),3]];
  for(let i=0;i<4;i++){ const k=keys[i%keys.length], w=pick(what), t=rnd()<.5, v=SOL[k][w[1]], sh=t?v:v+pick([-2,-1,1,2]);
    items.push([`${cap(SOL[k][0])} má ${sh} ${w[0](sh)}.`,sh===v,`${SOL[k][0]}: ${SOL[k][1]} vrcholov, ${SOL[k][2]} hrán, ${SOL[k][3]} stien`]); }
  if(!items.some(x=>x[1])){ const k=keys[0]; items[0]=[`${cap(SOL[k][0])} má ${SOL[k][2]} hrán.`,true,`${SOL[k][0]}: ${SOL[k][2]} hrán`]; }
  return MULTI('Ktoré tvrdenia o telesách sú pravdivé?',items,['<b>Vrchol</b> = roh, <b>hrana</b> = čiara, kde sa stretnú dve steny, <b>stena</b> = plocha.','Kocka aj kváder: 8 vrcholov, 12 hrán, 6 stien.','Ihlan s n-uholníkovou podstavou: n + 1 vrcholov, 2 · n hrán, n + 1 stien.']); });
const randH=(R,C,mx)=>{ let H; do{ H=Array.from({length:R},()=>Array.from({length:C},()=>rnd()<.18?0:ri(1,mx))); }while(H.flat().filter(x=>x).length<R*C-2||H.flat().every(x=>x<=1)); return H; };
const viewFront=H=>H[0].map((_,c)=>Math.max(...H.map(r=>r[c])));
const viewLeft=H=>H.map(r=>Math.max(...r));          /* zľava: vľavo je zadný rad, vpravo predný */
const viewRight=H=>[...H].reverse().map(r=>Math.max(...r)); /* sprava: vľavo predný rad */
reg('telesa',1,'open','mat.telesa.doplnit_na_kvader',()=>{ const H=randH(ri(2,3),3,3); const n=sum(H.flat()); const v=rnd()<.5;
  if(v) return OPEN('Na obrázku je <b>pohľad zhora</b> na stavbu z kociek. Číslo v štvorčeku hovorí, koľko kociek je na sebe. Z koľkých kociek je stavba?',n,['Sčítame všetky čísla v pohľade zhora.',`${H.flat().filter(x=>x).join(' + ')} = <b>${n}</b>.`],{fig:topCode(H),dist:[H.flat().filter(x=>x).length,n+2,n-1]});
  const R=H.length, mx=Math.max(...H.flat()); const need=R*3*mx-n;
  return OPEN(`Na obrázku je pohľad zhora na stavbu z kociek (čísla = počet kociek na sebe). Najmenej koľko kociek treba pridať, aby vznikol kváder ${R} × 3 × ${mx}?`,need,[`Kváder ${R} × 3 × ${mx} má ${R} · 3 · ${mx} = ${R*3*mx} kociek.`,`Stavba má ${n} kociek, chýba ${R*3*mx} − ${n} = <b>${need}</b>.`],{fig:topCode(H),dist:[need+R,n,need-1]}); });
reg('telesa',2,'mc','mat.telesa.pohlad_na_stavbu',()=>{ for(let t=0;t<100;t++){ const H=randH(3,3,3); const side=pick(['zľava','sprava','spredu']);
    const corr=side==='zľava'?viewLeft(H):side==='sprava'?viewRight(H):viewFront(H); if(new Set(corr).size<2) continue;
    const cands=[corr,[...corr].reverse(),side==='spredu'?viewLeft(H):viewFront(H),corr.map((x,i)=>i===1?Math.max(1,x===3?2:x+1):x),corr.map((x,i)=>i===0?(x===1?2:x-1):x)];
    const uniq=[]; for(const c of cands) if(!uniq.some(u=>u.join()===c.join())) uniq.push(c); if(uniq.length<4) continue;
    const opts=shuffle(uniq.slice(0,4)); const ai=opts.findIndex(o=>o.join()===corr.join());
    return MC(`Na obrázku je zakódovaný <b>pohľad zhora</b> na stavbu z kociek (čísla = počet kociek na sebe, dolu je predná strana). Na ktorom obrázku je pohľad na stavbu <b>${side}</b>?`,opts.map(o=>`<span class="ofig">${viewFig(o,22)}</span>`),ai,[
      side==='spredu'?'Spredu vidíme stĺpce zľava doprava. V každom stĺpci je vidieť <b>najvyššiu</b> vežu.':side==='zľava'?'Zľava: stojíme pri ľavej strane a pozeráme doprava. Naľavo vidíme <b>zadný</b> rad, napravo <b>predný</b>. Z každého radu vidíme najvyššiu vežu.':'Sprava: stojíme pri pravej strane a pozeráme doľava. Naľavo vidíme <b>predný</b> rad, napravo <b>zadný</b>. Z každého radu vidíme najvyššiu vežu.',
      `Najvyššie veže: ${corr.join(', ')}.`],{fig:topCode(H),optFigs:true}); }
  return G.find(g=>g.t==='telesa'&&g.lv===1&&g.k==='open').f(); });
reg('telesa',3,'open','mat.telesa.farba_na_steny',()=>{ for(let t=0;t<200;t++){ const R=2, C=ri(3,4); const H=Array.from({length:R},()=>Array.from({length:C},()=>rnd()<.65?1:0)); if(rnd()<.5){ const r=ri(0,R-1),c=ri(0,C-1); if(H[r][c]) H[r][c]=2; }
    const cells=[]; H.forEach((row,r)=>row.forEach((h,c)=>{ for(let z=0;z<h;z++) cells.push([r,c,z]); })); const n=cells.length; if(n<3||n>7) continue;
    const key=new Set(cells.map(x=>x.join())); /* súvislosť */ const seen=new Set([cells[0].join()]), st=[cells[0]]; while(st.length){ const [r,c,z]=st.pop(); for(const d of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]){ const k=[r+d[0],c+d[1],z+d[2]].join(); if(key.has(k)&&!seen.has(k)){ seen.add(k); st.push(k.split(',').map(Number)); } } } if(seen.size!==n) continue;
    let adj=0; for(const [r,c,z] of cells){ if(key.has([r,c+1,z].join())) adj++; if(key.has([r+1,c,z].join())) adj++; if(key.has([r,c,z+1].join())) adj++; }
    const faces=6*n-2*adj, ml=pick([2,3,5]);
    return OPEN(`Z ${n} rovnakých kociek sme zlepili teleso na obrázku. Na vyfarbenie jednej steny kocky treba ${ml} ml farby. Koľko ml farby treba na vyfarbenie <b>všetkých</b> stien telesa (aj tých zospodu)?`,faces*ml,[`${n} kociek má spolu ${n} · 6 = ${6*n} stien.`,`Kde sú dve kocky zlepené, zmiznú <b>2 steny</b>. Zlepených miest je ${adj}: ${6*n} − 2 · ${adj} = <b>${faces}</b> stien.`,`Farba: ${faces} · ${ml} = <b>${faces*ml} ml</b>.`],{fig:cubes(H,{s:34}),unit:'ml',dist:[6*n*ml,(6*n-adj)*ml,(faces+2)*ml]}); }
  return G.find(g=>g.t==='telesa'&&g.lv===1&&g.k==='open').f(); });
reg('telesa',2,'multi','mat.telesa.stena_stvorec',()=>{ const v=pick([['môže mať stenu v tvare štvorca',{kužeľ:0,ihlan:1,kocka:1,kváder:1,valec:0}],['môže mať 6 stien',{kužeľ:0,ihlan:1,kocka:1,kváder:1,valec:0}],['má aspoň jeden vrchol',{kužeľ:1,ihlan:1,kocka:1,kváder:1,valec:0,guľa:0}],['nemá žiadnu hranu',{guľa:1,kocka:0,ihlan:0,kváder:0}]]);
  const why={'môže mať stenu v tvare štvorca':{kužeľ:'kužeľ má kruh a plášť',ihlan:'ihlan so štvorcovou podstavou',kocka:'všetky steny sú štvorce',kváder:'napr. kváder 2 × 2 × 5 má dve štvorcové steny',valec:'valec má kruhy a plášť'},
   'môže mať 6 stien':{kužeľ:'nemá steny ako mnohouholníky',ihlan:'ihlan s päťuholníkovou podstavou má 5 + 1 = 6 stien',kocka:'áno, 6 stien',kváder:'áno, 6 stien',valec:'nie'},
   'má aspoň jeden vrchol':{kužeľ:'áno, špička kužeľa',ihlan:'áno',kocka:'áno, 8',kváder:'áno, 8',valec:'nie, valec nemá vrchol',guľa:'nie'},'nemá žiadnu hranu':{guľa:'guľa nemá hranu',kocka:'má 12 hrán',ihlan:'má hrany',kváder:'má 12 hrán'}}[v[0]];
  const ks=shuffle(Object.keys(v[1])).slice(0,4);
  return MULTI(`Ktoré z uvedených telies ${v[0]}?`,ks.map(k=>[k,!!v[1][k],why[k]]),['Predstav si teleso v ruke a obzri si každú jeho stenu.'],{fig:`<div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center">${['kocka','kvader','ihlan4','valec','kuzel'].map(k=>solidSvg(k,90)).join('')}</div>`}); });


/* ================= LÁTKA ================= */
const W={}; /* widgety: W[id]={html:()=>..., wire:(root)=>...} */
const L={}; /* obsah lekcií */
const wbox=(t,inner)=>`<div class="wid"><div class="wt">🎮 ${t}</div>${inner}</div>`;
const pmBox=(id,lab,v)=>`<span class="pm">${lab?`<span>${lab}</span>`:''}<button type="button" data-pm="${id}" data-d="-1" aria-label="menej">−</button><output id="${id}">${v}</output><button type="button" data-pm="${id}" data-d="1" aria-label="viac">+</button></span>`;
function wirePM(root,lims,cb){ root.querySelectorAll('[data-pm]').forEach(b=>b.onclick=()=>{ const id=b.dataset.pm, o=root.querySelector('#'+id), [mn,mx,st]=lims[id]; let v=+o.value||+o.textContent; v=Math.min(mx,Math.max(mn,v+(+b.dataset.d)*(st||1))); o.textContent=v; o.value=v; cb(); }); }
const gv=(root,id)=>+root.querySelector('#'+id).textContent;

/* 1 čísla */
L.cisla={rules:`
 <div class="rule"><b>Rády</b> čítame sprava: jednotky (J), desiatky (D), stovky (S), tisícky (T), desaťtisícky (DT), stotisícky (ST).</div>
 <div class="tbx"><table class="pv"><tr><th>ST</th><th>DT</th><th>T</th><th>S</th><th>D</th><th>J</th></tr><tr><td>2</td><td>6</td><td class="hl">3</td><td>7</td><td>0</td><td>8</td></tr></table></div>
 <p class="small muted">V čísle 263 708 je na mieste tisícok číslica 3.</p>
 <div class="rule g"><b>Párne</b> číslo končí 0, 2, 4, 6, 8. <b>Deliteľné 5</b> končí 0 alebo 5. <b>Deliteľné 10</b> končí 0. <b>Deliteľné 3</b> má ciferný súčet deliteľný 3.</div>
 <div class="rule hot"><b>Najmenšie číslo z kartičiek:</b> číslice od najmenšej, ale <b>nula nesmie byť na začiatku</b>. Ak má byť párne, najprv vyber vhodnú poslednú číslicu.</div>
 <div class="note">Najväčšie párne trojciferné: 998. Najmenšie nepárne päťciferné: 10 001. Ciferný súčet 2 307 je 2 + 3 + 0 + 7 = 12.</div>`,
 w:'karty'};
W.karty={html:()=>wbox('Kartičky s číslicami',`<p class="small">Ťukaj na kartičky v poradí a postav číslo. Splníš úlohu?</p><div class="out" id="kGoal"></div><div class="cards" id="kCards"></div><div class="slotrow" id="kSlots"></div><div class="out" id="kInfo">Číslo zatiaľ nie je hotové.</div><div class="wctrl"><button class="btn sm ghost" type="button" id="kClr">Znova</button><button class="btn sm ghost" type="button" id="kNew">Nové kartičky</button></div>`),
 wire:root=>{ let ds,goal,cur=[];
  const G2=[['najmenšie párne',x=>x%2===0,0],['najväčšie nepárne',x=>x%2===1,1],['najmenšie deliteľné 5',x=>x%5===0,0],['najväčšie párne',x=>x%2===0,1]];
  const sol=()=>{ const c=perms(ds).filter(p=>p[0]!==0).map(p=>+p.join('')).filter(goal[1]); return c.length?(goal[2]?Math.max(...c):Math.min(...c)):null; };
  const fresh=()=>{ do{ ds=shuffle(range(0,9)).slice(0,4); if(!ds.includes(0)&&rnd()<.6) ds[ri(0,3)]=0; ds=[...new Set(ds)]; goal=pick(G2); }while(ds.length<4||sol()===null); cur=[]; draw(); };
  const draw=()=>{ root.querySelector('#kGoal').innerHTML=`Úloha: postav <b>${goal[0]}</b> štvorciferné číslo.`;
    root.querySelector('#kCards').innerHTML=ds.map((d,i)=>`<button type="button" class="dcard${cur.includes(i)?' used':''}" data-i="${i}">${d}</button>`).join('');
    root.querySelector('#kSlots').innerHTML=[0,1,2,3].map(k=>`<span class="${cur[k]!==undefined?'f':''}">${cur[k]!==undefined?ds[cur[k]]:''}</span>`).join('');
    root.querySelectorAll('.dcard').forEach(b=>b.onclick=()=>{ const i=+b.dataset.i; if(cur.includes(i)||cur.length>=4) return; cur.push(i); draw(); });
    const info=root.querySelector('#kInfo');
    if(cur.length===4){ const n=+cur.map(i=>ds[i]).join(''), s=sol();
      if(ds[cur[0]]===0) info.innerHTML='❌ Číslo nesmie začínať nulou, inak by nebolo štvorciferné!';
      else info.innerHTML=`${fmt(n)}: ${n%2?'nepárne':'párne'}, ${n%5?'nedeliteľné':'deliteľné'} piatimi, ciferný súčet ${dsum(n)}. ${n===s?'<span class="em">✅ Presne tak, to je správne číslo!</span>':`Hľadané číslo je <span class="em">${fmt(s)}</span>. Skús to znova.`}`; replay(info,'pop'); }
    else info.textContent='Číslo zatiaľ nie je hotové.'; };
  root.querySelector('#kClr').onclick=()=>{ cur=[]; draw(); }; root.querySelector('#kNew').onclick=fresh; fresh(); }};

/* 2 zaokrúhľovanie */
L.zaok={rules:`
 <div class="rule">Pozri sa na číslicu <b>hneď za</b> miestom, na ktoré zaokrúhľuješ. <b>0, 1, 2, 3, 4</b> → nadol. <b>5, 6, 7, 8, 9</b> → nahor.</div>
 <div class="note">3 847 na desiatky: za desiatkami je 7 → nahor → <b>3 850</b>. Na stovky: za stovkami je 4 → nadol → <b>3 800</b>.</div>
 <div class="rule hot"><b>Od – do:</b> na desiatky sa na číslo 680 zaokrúhli 10 čísel: od <b>675</b> po <b>684</b>. Na stovky sa na 3 000 zaokrúhli od <b>2 950</b> po <b>3 049</b>. Pravidlo: od Y − polovica po Y + polovica − 1.</div>`,w:'zaokW'};
W.zaokW={html:()=>wbox('Kam sa skotúľa číslo?',`<div class="wctrl"><label>Číslo <input type="range" id="zN" min="100" max="999" value="${ri(100,999)}"></label><output id="zNo" class="out"></output></div><div class="wctrl"><button class="chip" type="button" data-p="10" aria-pressed="true">na desiatky</button><button class="chip" type="button" data-p="100" aria-pressed="false">na stovky</button></div><div id="zFig"></div><div class="out" id="zOut"></div>`),
 wire:root=>{ let p=10; const n=root.querySelector('#zN');
  const draw=()=>{ const v=+n.value, lo=Math.floor(v/p)*p, hi=lo+p, r=zaokr(v,p); root.querySelector('#zNo').textContent=v;
    const W=520, x=t=>30+(t-lo)/p*(W-60); let s=svgOpen(W,96,'zaokrúhľovanie')+`<line x1="20" y1="60" x2="${W-20}" y2="60" stroke="${INK}" stroke-width="2"/>`;
    for(let t=lo;t<=hi;t+=p/10) s+=`<line x1="${x(t)}" y1="${t%p===0?48:54}" x2="${x(t)}" y2="${t%p===0?72:66}" stroke="${INK}" stroke-width="${t%p===0?2.4:1.2}"/>`;
    s+=`<rect x="${x(lo+p/2)-1}" y="40" width="2" height="40" fill="#d9650f"/><text x="${x(lo+p/2)}" y="92" text-anchor="middle" font-size="12" font-weight="800" fill="#d9650f">polovica ${lo+p/2}</text>`;
    s+=`<text x="${x(lo)}" y="40" text-anchor="middle" font-size="15" font-weight="800" fill="${INK}">${lo}</text><text x="${x(hi)}" y="40" text-anchor="middle" font-size="15" font-weight="800" fill="${INK}">${hi}</text>`;
    s+=`<path d="M${x(v)} 60 Q ${(x(v)+x(r))/2} 18 ${x(r)} 56" fill="none" stroke="#4a43c9" stroke-width="2.4" stroke-dasharray="5 4"/><circle cx="${x(v)}" cy="60" r="8" fill="#4a43c9"/><text x="${x(v)}" y="86" text-anchor="middle" font-size="14" font-weight="800" fill="#4a43c9">${v}</text></svg>`;
    root.querySelector('#zFig').innerHTML=`<div class="fig">${s}</div>`;
    const k=Math.floor(v/(p/10))%10; root.querySelector('#zOut').innerHTML=`Za miestom ${p===10?'desiatok':'stoviek'} je <b>${k}</b> → ${k>=5?'nahor':'nadol'}: ${v} ≐ <span class="em">${r}</span>`; };
  n.oninput=draw; root.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{ p=+b.dataset.p; root.querySelectorAll('[data-p]').forEach(x=>x.setAttribute('aria-pressed',x===b)); draw(); }); draw(); }};

/* 3 číselná os */
L.os={rules:`
 <div class="rule"><b>Hodnota jedného dielika</b> = rozdiel dvoch známych čísel : počet dielikov medzi nimi.</div>
 <div class="note">Medzi 138 a 173 je 7 dielikov: (173 − 138) : 7 = 35 : 7 = <b>5</b>. Každý dielik je 5.</div>
 <div class="rule g"><b>Vzdialenosť</b> dvoch čísel = väčšie − menšie. Čísla rovnako vzdialené od 200 o 12: <b>188</b> a <b>212</b>.</div>
 <div class="rule hot">Ak sú body od seba rovnako ďaleko, najprv zisti jeden úsek a potom ho vynásob počtom úsekov.</div>`,w:'osW'};
W.osW={html:()=>wbox('Ťukni na dielik',`<p class="small">Ťukni na ľubovoľný dielik a ukáže sa jeho hodnota.</p><div class="fig" id="oFig"></div><div class="out" id="oOut"></div><div class="wctrl"><button class="btn sm ghost" type="button" id="oNew">Nová os</button></div>`),
 wire:root=>{ let s,a,i1,i2,n; const fresh=()=>{ n=12; s=pick([2,5,10,20,25,50]); a=ri(1,20)*s; i1=ri(0,3); i2=ri(i1+3,n); draw(); root.querySelector('#oOut').innerHTML=`Medzi ${a+i1*s} a ${a+i2*s} je ${i2-i1} dielikov. Jeden dielik: (${a+i2*s} − ${a+i1*s}) : ${i2-i1} = <span class="em">${s}</span>`; };
  const draw=(hit)=>{ const lab={}; lab[i1]=a+i1*s; lab[i2]=a+i2*s; if(hit!==undefined) lab[hit]=`<tspan fill="#d9650f">${a+hit*s}</tspan>`;
    let svg=numLine({n,lab,dots:hit!==undefined?[hit]:[]}); const W=540, pad=28, st=(W-2*pad-14)/n; svg=svg.replace('</svg>',range(0,n).map(i=>`<rect data-t="${i}" x="${pad+i*st-st/2}" y="10" width="${st}" height="56" fill="transparent" style="cursor:pointer"/>`).join('')+'</svg>');
    const f=root.querySelector('#oFig'); f.innerHTML=svg; f.querySelectorAll('[data-t]').forEach(r=>r.onclick=()=>{ const t=+r.dataset.t; draw(t); root.querySelector('#oOut').innerHTML=`${a+i1*s} ${t>=i1?'+':'−'} ${Math.abs(t-i1)} · ${s} = <span class="em">${a+t*s}</span>`; }); };
  root.querySelector('#oNew').onclick=fresh; fresh(); }};

/* 4 poradie operácií */
L.poradie={rules:`
 <div class="rule"><b>Poradie:</b> 1. zátvorky → 2. násobenie a delenie (zľava) → 3. sčítanie a odčítanie (zľava).</div>
 <div class="note">Na prijímačkách sa násobenie často píše bodkou <b>6 . 3</b> a delenie dvojbodkou <b>12 : 4</b>.</div>
 <div class="rule hot"><b>„Ktorým výpočtom zistíme…“</b> Najprv si slovami povedz, čo počítaš („od všetkých hodín odčítam odcvičené“), potom to zapíš. Ak odčítavaš <b>súčet</b> viacerých vecí, potrebuješ <b>zátvorku</b>: 50 − (4 · 3 + 2 · 4).</div>
 <div class="rule g"><b>Rámik:</b> 2 · □ − 280 = 338 → 2 · □ = 338 + 280 = 618 → □ = 618 : 2 = 309. Ideme odzadu, opačnými operáciami.</div>`,w:'porW'};
W.porW={html:()=>wbox('Počítaj krok za krokom',`<div class="out" id="pExpr" style="font:800 24px var(--display)"></div><div class="small muted" id="pWhy">Ťukni na „Ďalší krok“.</div><div class="wctrl"><button class="btn sm" type="button" id="pStep">Ďalší krok ▶</button><button class="btn sm ghost" type="button" id="pNew">Iný príklad</button></div>`),
 wire:root=>{ let T,phase=0,idx=-1;
  const EX=[()=>`${ri(20,60)} + ${ri(2,9)} · ${ri(2,9)} − ${ri(2,9)}`,()=>`${ri(50,120)} − ( ${ri(2,9)} · ${ri(2,6)} + ${ri(2,9)} )`,()=>`( ${ri(10,40)} + ${ri(2,9)} ) · ${ri(2,5)} − ${ri(1,9)}`,()=>`${ri(2,9)*12} : ${pick([2,3,4,6])} + ${ri(2,9)} · ${ri(2,9)}`];
  const fresh=()=>{ let e; do{ e=pick(EX)(); T=e.split(' '); }while(!Number.isInteger(ev(e.replace(/\( /g,'(').replace(/ \)/g,')')))||ev(e.replace(/\( /g,'(').replace(/ \)/g,')'))<0); phase=0; show(); root.querySelector('#pWhy').textContent='Ťukni na „Ďalší krok“.'; };
  const find=()=>{ let a=0,b=T.length; const o=T.lastIndexOf('('); if(o>=0){ a=o+1; b=T.indexOf(')',o); } let k=-1; for(let i=a;i<b;i++) if(T[i]==='·'||T[i]===':'){ k=i; break; } if(k<0) for(let i=a;i<b;i++) if(T[i]==='+'||T[i]==='−'){ k=i; break; } return [k,o>=0]; };
  const show=(hl)=>{ root.querySelector('#pExpr').innerHTML=T.map((t,i)=>hl!==undefined&&i>=hl-1&&i<=hl+1?`<span style="background:var(--hot-soft);color:var(--hot);border-radius:6px;padding:0 3px">${t}</span>`:t).join(' '); };
  root.querySelector('#pStep').onclick=()=>{ if(T.length===1){ fresh(); return; } const [k,par]=find(); const why=root.querySelector('#pWhy');
    if(k<0){ /* zátvorka s jedným číslom */ const o=T.lastIndexOf('('); T.splice(o,3,T[o+1]); show(); why.textContent='Zátvorka je hotová, odstránime ju.'; return; }
    if(phase===0){ show(k); why.textContent=(par?'V zátvorke: ':'')+(T[k]==='·'||T[k]===':'?'najprv násobenie a delenie.':'sčítanie a odčítanie zľava.'); phase=1; return; }
    const a=+T[k-1], b=+T[k+1], o=T[k], r=o==='+'?a+b:o==='−'?a-b:o==='·'?a*b:a/b; T.splice(k-1,3,String(r)); const o2=T.lastIndexOf('('); if(o2>=0&&T[o2+2]===')') T.splice(o2,3,T[o2+1]); show(); phase=0;
    why.innerHTML=T.length===1?`<b>Výsledok: ${T[0]}</b> 🎉 (ťukni znova pre nový príklad)`:`${a} ${o} ${b} = ${r}`; };
  root.querySelector('#pNew').onclick=fresh; fresh(); }};

/* 5 delenie so zvyškom */
L.zvysok={rules:`
 <div class="rule"><b>Zvyšok je vždy menší ako deliteľ.</b> Pri delení 4 môže byť zvyšok len 0, 1, 2 alebo 3.</div>
 <div class="rule g"><b>Skúška:</b> deliteľ · podiel + zvyšok = delenec. 23 : 4 = 5 zv. 3, lebo 4 · 5 + 3 = 23.</div>
 <div class="rule hot"><b>Pozor na otázku:</b> „Koľko <i>plných</i> krabičiek?“ → zvyšok zahodíme. „Koľko áut <i>treba</i>?“ → pre zvyšok pridáme ešte jedno.</div>`,w:'zvW'};
W.zvW={html:()=>wbox('Rozdeľ cukríky do vrecúšok',`<div class="wctrl"><label>Cukríkov <input type="range" id="cN" min="5" max="40" value="23"></label><label>Do vrecúška po <input type="range" id="cD" min="2" max="9" value="4"></label></div><div id="cFig" class="fig" style="flex-wrap:wrap;gap:8px;line-height:1.2"></div><div class="out" id="cOut"></div>`),
 wire:root=>{ const N=root.querySelector('#cN'), D=root.querySelector('#cD');
  const draw=()=>{ const n=+N.value, d=+D.value, q=Math.floor(n/d), r=n%d; let h='';
    for(let i=0;i<q;i++) h+=`<span style="display:inline-flex;flex-wrap:wrap;gap:2px;border:2px solid #4a43c9;border-radius:10px;padding:4px;max-width:${Math.min(d,5)*22+12}px;background:#eceafd">${'🍬'.repeat(d)}</span>`;
    if(r) h+=`<span style="display:inline-flex;gap:2px;border:2px dashed #d9650f;border-radius:10px;padding:4px;background:#fde8d6">${'🍬'.repeat(r)}</span>`;
    root.querySelector('#cFig').innerHTML=h; root.querySelector('#cOut').innerHTML=`${n} : ${d} = <span class="em">${q}</span> zvyšok <span class="em">${r}</span> · skúška: ${d} · ${q} + ${r} = ${n}`; };
  N.oninput=D.oninput=draw; draw(); }};

/* 6 zlomky */
L.zlomky={rules:`
 <div class="rule"><b>Časť z celku:</b> tretina z 24 = 24 : 3 = 8. Dve tretiny z 24 = 8 · 2 = 16. Najprv <b>vydeľ</b> menovateľom, potom <b>vynásob</b> čitateľom.</div>
 <div class="rule g"><b>Z časti na celok:</b> 24 je dve tretiny celku → jedna tretina = 24 : 2 = 12 → celok (3 tretiny) = 12 · 3 = <b>36</b>.</div>
 <div class="rule hot"><b>Zvyšok:</b> ak tretina prišla pešo a štvrtina autom, zvyšok dopočítame: celok − tretina − štvrtina. Pri „chlapci sú 5 z 9 dielov“ sú dievčatá zvyšné 4 diely.</div>`,w:'zlW'};
W.zlW={html:()=>wbox('Čokoláda na diely',`<div class="wctrl">${pmBox('fM','dielov:',3)}${pmBox('fN','celok:',24)}</div><p class="small">Ťukaj na kúsky a vyfarbi časť.</p><div id="fBar" style="display:flex;gap:4px;flex-wrap:wrap"></div><div class="out" id="fOut"></div>`),
 wire:root=>{ let on=new Set(); const draw=()=>{ const m=gv(root,'fM'); let N=gv(root,'fN'); if(N%m){ N=Math.ceil(N/m)*m; root.querySelector('#fN').textContent=N; } [...on].forEach(i=>{ if(i>=m) on.delete(i); });
    root.querySelector('#fBar').innerHTML=range(0,m-1).map(i=>`<button type="button" data-i="${i}" style="flex:1 1 40px;min-width:40px;height:64px;border-radius:8px;border:2px solid #5b3a1e;background:${on.has(i)?'#8b5a2b':'#d9a066'};color:#fff;font:800 15px var(--body);cursor:pointer">${N/m}</button>`).join('');
    root.querySelectorAll('#fBar button').forEach(b=>b.onclick=()=>{ const i=+b.dataset.i; on.has(i)?on.delete(i):on.add(i); draw(); });
    const k=on.size; root.querySelector('#fOut').innerHTML=`Jeden diel = ${N} : ${m} = <b>${N/m}</b>. Vyfarbené ${k} z ${m}: ${k} · ${N/m} = <span class="em">${k*N/m}</span>${k?` (to je ${frW(k,m)||k+'/'+m} z ${N})`:''}.`; };
  wirePM(root,{fM:[2,10,1],fN:[6,60,6]},draw); draw(); }};

/* 7 pásiky */
L.pasiky={rules:`
 <div class="rule"><b>Pásikový model:</b> nakresli veličiny ako pásiky. „Trikrát viac“ = 3 rovnaké pásiky. „O 9 viac“ = rovnaký pásik + kúsok 9.</div>
 <div class="rule g"><b>Krát viac:</b> 28 detí, sánkarov 3× viac ako lyžiarov → 1 + 3 = 4 diely → 28 : 4 = 7 lyžiarov, 21 sánkarov.</div>
 <div class="rule g"><b>O viac:</b> 36 húb, Šimon o 9 viac ako ostatní dvaja (tí majú rovnako) → (36 − 9) : 3 = 9 → Šimon 9 + 9 = 18.</div>
 <div class="rule hot"><b>Myslím si číslo:</b> ideme odzadu a robíme opačné operácie. „Dvakrát zväčšil a pripočítal 100, vyšlo 400“ → 400 − 100 = 300 → 300 : 2 = 150.</div>
 <div class="note">„Zväčšiť <b>o</b> 5“ = + 5. „Zväčšiť <b>5-krát</b>“ = · 5. „Dvakrát menej“ = : 2.</div>`,w:'pasW'};
W.pasW={html:()=>wbox('Postav pásiky',`<div class="wctrl"><button class="chip" type="button" data-m="k" aria-pressed="true">krát viac</button><button class="chip" type="button" data-m="o" aria-pressed="false">o viac</button></div><div class="wctrl">${pmBox('bT','spolu:',28)}${pmBox('bK','koľko:',3)}</div><div id="bFig"></div><div class="out" id="bOut"></div>`),
 wire:root=>{ let m='k';
  const draw=()=>{ const T=gv(root,'bT'), K=gv(root,'bK'); const W=520; let s=svgOpen(W,120,'pásiky'), out='';
    if(m==='k'){ const one=T/(K+1), u=(W-120)/(K+1); s+=`<text x="4" y="34" font-size="14" font-weight="800" fill="${INK}">menej</text><text x="4" y="84" font-size="14" font-weight="800" fill="${INK}">viac</text>`;
      s+=`<rect x="70" y="16" width="${u}" height="28" fill="#cfd3f5" stroke="${INK}" stroke-width="1.6"/>`; for(let i=0;i<K;i++) s+=`<rect x="${70+i*u}" y="66" width="${u}" height="28" fill="#ffd27a" stroke="${INK}" stroke-width="1.6"/>`;
      if(Number.isInteger(one)) for(let i=0;i<K;i++) s+=`<text x="${70+i*u+u/2}" y="86" text-anchor="middle" font-size="14" font-weight="800" fill="${INK}">${one}</text>`;
      if(Number.isInteger(one)) s+=`<text x="${70+u/2}" y="36" text-anchor="middle" font-size="14" font-weight="800" fill="${INK}">${one}</text>`;
      out=Number.isInteger(one)?`Spolu ${K+1} ${pl(K+1,'diel','diely','dielov')}: ${T} : ${K+1} = <b>${one}</b>. Menšia skupina ${one}, väčšia ${K} · ${one} = <span class="em">${K*one}</span>.`:`${T} sa nedá rozdeliť na ${K+1} rovnaké diely bez zvyšku. Zmeň čísla.`; }
    else { const d=K*2, x=(T-d)/2, u=(W-160)*0.8/Math.max(1,T)*1; const lx=Math.max(40,x*u), ld=Math.max(20,d*u);
      s+=`<text x="4" y="34" font-size="14" font-weight="800" fill="${INK}">menej</text><text x="4" y="84" font-size="14" font-weight="800" fill="${INK}">viac</text><rect x="70" y="16" width="${lx}" height="28" fill="#cfd3f5" stroke="${INK}" stroke-width="1.6"/><rect x="70" y="66" width="${lx}" height="28" fill="#cfd3f5" stroke="${INK}" stroke-width="1.6"/><rect x="${70+lx}" y="66" width="${ld}" height="28" fill="#ffb27a" stroke="${INK}" stroke-width="1.6"/><text x="${70+lx+ld/2}" y="86" text-anchor="middle" font-size="13" font-weight="800" fill="${INK}">+${d}</text>`;
      out=Number.isInteger(x)&&x>0?`Rozdiel je ${d}. Bez neho by boli rovnaké: (${T} − ${d}) : 2 = <b>${x}</b>. Menšia skupina ${x}, väčšia ${x} + ${d} = <span class="em">${x+d}</span>.`:'Zmeň čísla, nevychádza to celé.'; }
    root.querySelector('#bFig').innerHTML=`<div class="fig">${s}</svg></div>`; root.querySelector('#bOut').innerHTML=out; };
  root.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{ m=b.dataset.m; root.querySelectorAll('[data-m]').forEach(x=>x.setAttribute('aria-pressed',x===b)); draw(); });
  wirePM(root,{bT:[4,60,2],bK:[1,6,1]},draw); draw(); }};

/* 8 úsudok */
L.usudok={rules:`
 <div class="rule"><b>Rovnaká rýchlosť:</b> 12 km za 4 hodiny → za 1 hodinu 3 km → za 5 hodín 15 km. Vždy najprv zisti, koľko je <b>na 1</b>.</div>
 <div class="rule g"><b>Reťaz cien:</b> 2 lístky do ZOO = 3 lístky do kina, ZOO stojí 9 € → 2 · 9 = 18 € → kino = 18 : 3 = 6 €. Postupuj článok po článku.</div>
 <div class="rule hot"><b>Pravidelnosť:</b> nájdi, o koľko pribudne v každom kroku. Pri „každý tretí deň“ si urob tabuľku dní a súčtov.</div>`,w:'zapW'};
W.zapW={html:()=>wbox('Zápalkové útvary',`<div class="wctrl"><button class="chip" type="button" data-k="tri" aria-pressed="true">trojuholníky</button><button class="chip" type="button" data-k="sq" aria-pressed="false">štvorce</button>${pmBox('zn','útvar č.',3)}</div><div class="fig" id="zFig2"></div><div class="out" id="zOut2"></div>`),
 wire:root=>{ let k='tri'; const draw=()=>{ const n=gv(root,'zn'); const per=x=>k==='tri'?2*x+1:3*x+1;
    root.querySelector('#zFig2').innerHTML=matchFig(k,n).replace(/<svg viewBox="0 0 (\d+(\.\d+)?) 72"[^>]*>/,(m0,w)=>{ return m0; });
    root.querySelector('#zOut2').innerHTML=`Útvary 1 až ${n}: ${range(1,n).map(per).join(' + ')} = <span class="em">${sum(range(1,n).map(per))}</span> zápaliek. Každý ďalší má o <b>${k==='tri'?2:3}</b> viac.`; };
  root.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{ k=b.dataset.k; root.querySelectorAll('[data-k]').forEach(x=>x.setAttribute('aria-pressed',x===b)); draw(); });
  wirePM(root,{zn:[1,5,1]},draw); draw(); }};

/* 9 jednotky */
L.jednotky={rules:`
 <div class="rule"><b>Dĺžka:</b> 1 km = 1 000 m · 1 m = 10 dm · 1 dm = 10 cm · 1 cm = 10 mm. Teda 1 m = 100 cm = 1 000 mm.</div>
 <div class="rule g"><b>Hmotnosť:</b> 1 kg = 1 000 g. <b>Peniaze:</b> 1 € = 100 centov. Počítaj radšej v centoch.</div>
 <div class="rule hot"><b>Porovnávanie:</b> obe strany preveď na <b>rovnakú (menšiu) jednotku</b>. 42 dm 8 cm = 428 cm = 4 280 mm.</div>
 <div class="note">Na väčšiu jednotku delíš, na menšiu násobíš. Schody: km ×1000 m ×10 dm ×10 cm ×10 mm.</div>`,w:'jedW'};
W.jedW={html:()=>wbox('Prevodník po schodoch',`<div class="wctrl"><input type="number" id="jV" value="3" min="0" style="width:110px;font:800 18px var(--body);padding:6px 10px;border-radius:10px;border:2px solid var(--line);background:var(--paper);color:var(--ink)"><select id="jF" style="font:800 16px var(--body);padding:6px;border-radius:10px">${Object.keys(LU).map(u=>`<option${u==='m'?' selected':''}>${u}</option>`).join('')}</select><span>→</span><select id="jT" style="font:800 16px var(--body);padding:6px;border-radius:10px">${Object.keys(LU).map(u=>`<option${u==='cm'?' selected':''}>${u}</option>`).join('')}</select></div><div class="fig" id="jFig"></div><div class="out" id="jOut"></div>`),
 wire:root=>{ const U=['km','m','dm','cm','mm']; const draw=()=>{ const v=+root.querySelector('#jV').value||0, f=root.querySelector('#jF').value, t=root.querySelector('#jT').value; const r=v*LU[f]/LU[t];
    let s=svgOpen(520,120,'schody jednotiek'); U.forEach((u,i)=>{ const x=10+i*100, y=10+i*20; const act=(U.indexOf(f)<=i&&i<=U.indexOf(t))||(U.indexOf(t)<=i&&i<=U.indexOf(f)); s+=`<rect x="${x}" y="${y}" width="96" height="${100-i*20}" rx="6" fill="${act?'#ffd27a':'#eceef6'}" stroke="${INK}"/><text x="${x+48}" y="${y+24}" text-anchor="middle" font-size="18" font-weight="800" fill="${INK}">${u}</text>`; if(i<4) s+=`<text x="${x+100}" y="${y+50}" text-anchor="middle" font-size="12" font-weight="800" fill="#d9650f">${i===0?'×1000':'×10'}</text>`; });
    root.querySelector('#jFig').innerHTML=s+'</svg>'; root.querySelector('#jOut').innerHTML=`${fmt(v)} ${f} = <span class="em">${fmt(r)} ${t}</span>${LU[f]>LU[t]?` (na menšiu jednotku násobíme ${fmt(LU[f]/LU[t])})`:LU[f]<LU[t]?` (na väčšiu delíme ${fmt(LU[t]/LU[f])})`:''}`; };
  root.querySelectorAll('#jV,#jF,#jT').forEach(e=>e.oninput=draw); draw(); }};

/* 10 čas */
L.cas={rules:`
 <div class="rule">1 hodina = 60 minút. Pri počítaní času je dobré ísť <b>po celé hodiny</b>: od 9.35 do 11.10 je 25 min (do 10.00) + 1 h (do 11.00) + 10 min = 1 h 35 min = 95 min.</div>
 <div class="rule g"><b>Trvanie</b> = koniec − začiatok. <b>Začiatok</b> = koniec − trvanie. <b>Koniec</b> = začiatok + trvanie.</div>
 <div class="rule hot"><b>Kto bol kedy súčasne:</b> nakresli dve časové úsečky pod sebou a hľadaj, kde sa prekrývajú.</div>`,w:'casW'};
W.casW={html:()=>wbox('Hodiny a časová os',`<div class="wctrl"><span>Začiatok:</span>${pmBox('tH','',14)}<b>:</b>${pmBox('tM','',35)}<span>Trvá:</span>${pmBox('tD','',50)}<span>min</span></div><div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><div class="fig" id="tClk" style="flex:none"></div><div class="fig" id="tLine" style="flex:1;min-width:0"></div></div><div class="out" id="tOut"></div>`),
 wire:root=>{ const draw=()=>{ const s=gv(root,'tH')*60+gv(root,'tM'), d=gv(root,'tD'), e=s+d; root.querySelector('#tM').textContent=String(gv(root,'tM')).padStart(2,'0');
    root.querySelector('#tClk').innerHTML=clockFig(Math.floor(e/60),e%60,140);
    const toH=60-s%60; let svg=svgOpen(360,70,'časová os')+`<line x1="10" y1="34" x2="350" y2="34" stroke="${INK}" stroke-width="2"/>`; const x=m=>10+(m-s)/Math.max(d,1)*340;
    svg+=`<rect x="10" y="22" width="340" height="24" fill="#cfd3f5" stroke="${INK}"/>`; if(toH<d) svg+=`<line x1="${x(s+toH)}" y1="16" x2="${x(s+toH)}" y2="52" stroke="#d9650f" stroke-width="2.4"/><text x="${x(s+toH)}" y="66" text-anchor="middle" font-size="12" font-weight="800" fill="#d9650f">${tm(s+toH)}</text>`;
    svg+=`<text x="10" y="14" font-size="12" font-weight="800" fill="${INK}">${tm(s)}</text><text x="350" y="14" text-anchor="end" font-size="12" font-weight="800" fill="${INK}">${tm(e)}</text></svg>`; root.querySelector('#tLine').innerHTML=svg;
    root.querySelector('#tOut').innerHTML=toH<d?`${tm(s)} + ${toH} min = ${tm(s+toH)} (celá hodina), + ${d-toH} min = <span class="em">${tm(e)}</span>`:`${tm(s)} + ${d} min = <span class="em">${tm(e)}</span>`; };
  wirePM(root,{tH:[6,20,1],tM:[0,55,5],tD:[5,180,5]},draw); draw(); }};

/* 11 kombinatorika */
L.kombi={rules:`
 <div class="rule"><b>Pravidlo súčinu:</b> 3 polievky a 4 jedlá → ku každej polievke 4 jedlá → 3 · 4 = <b>12</b> obedov (nie 3 + 4!).</div>
 <div class="rule g"><b>Záleží na poradí?</b> Hugo a Teo na 4 miesta: 4 · 3 = 12 (Hugo vľavo ≠ Teo vľavo). Výber dvojice z 4 ľudí na súťaž: 4 · 3 : 2 = 6 (je jedno, kto je prvý).</div>
 <div class="rule hot"><b>Spoj, čo k sebe patrí:</b> sukne aj nohavice sú „spodné“: 2 + 3 = 5 spodných, k nim 4 pulóvre → 5 · 4 = 20.</div>
 <div class="note">Pri ťažkých úlohách (kto kde stojí) si nakresli miesta _ _ _ _ _ a postupuj <b>systematicky</b>, aby si nič nevynechala.</div>`,w:'kombW'};
W.kombW={html:()=>wbox('Obedy a podania rúk',`<div class="wctrl">${pmBox('kA','polievky:',3)}${pmBox('kB','jedlá:',4)}</div><div id="kGrid" class="fig" style="line-height:1.2"></div><div class="out" id="kOut"></div><div class="wctrl">${pmBox('kN','ľudí:',5)}</div><div class="fig" id="kHs"></div><div class="out" id="kOut2"></div>`),
 wire:root=>{ const SO=['🍲','🥣','🍜','🥘','🫕'], JE=['🍗','🍝','🍕','🥗','🍔','🌯'];
  const draw=()=>{ const a=gv(root,'kA'), b=gv(root,'kB'); let h='<table style="border-collapse:collapse;font-size:22px">'; h+='<tr><td></td>'+JE.slice(0,b).map(j=>`<td style="padding:3px 6px">${j}</td>`).join('')+'</tr>';
    for(let i=0;i<a;i++) h+=`<tr><td style="padding:3px 6px">${SO[i]}</td>`+JE.slice(0,b).map(j=>`<td style="padding:3px 6px;border:1.5px solid #c9cde0;border-radius:6px;font-size:15px">${SO[i]}${j}</td>`).join('')+'</tr>';
    root.querySelector('#kGrid').innerHTML=h+'</table>'; root.querySelector('#kOut').innerHTML=`${a} · ${b} = <span class="em">${a*b}</span> rôznych obedov`;
    const n=gv(root,'kN'), R=70, c=90; let s=svgOpen(180,180,'podania rúk'); const P=range(0,n-1).map(i=>[c+R*Math.sin(i*2*Math.PI/n),c-R*Math.cos(i*2*Math.PI/n)]);
    for(let i=0;i<n;i++) for(let j=i+1;j<n;j++) s+=`<line x1="${P[i][0]}" y1="${P[i][1]}" x2="${P[j][0]}" y2="${P[j][1]}" stroke="#4a43c9" stroke-width="1.6" opacity=".7"/>`;
    P.forEach(p=>s+=`<circle cx="${p[0]}" cy="${p[1]}" r="9" fill="#ffd27a" stroke="${INK}" stroke-width="1.6"/>`); root.querySelector('#kHs').innerHTML=s+'</svg>';
    root.querySelector('#kOut2').innerHTML=`Každý z ${n} podá ruku ${n-1} ostatným: ${n} · ${n-1} = ${n*(n-1)}, ale každé podanie je zarátané dvakrát → <span class="em">${n*(n-1)/2}</span> čiar.`; };
  wirePM(root,{kA:[1,5,1],kB:[1,6,1],kN:[2,8,1]},draw); draw(); }};

/* 12 logika */
L.logika={rules:`
 <div class="rule"><b>Tabuľka vylučovania:</b> mená do riadkov, možnosti do stĺpcov. Každú indíciu zapíš ako ✗ (nie) alebo ✓ (áno). Kde ostane jediné voľné miesto, je ✓.</div>
 <div class="rule g"><b>Dve skupiny sa prekrývajú:</b> 40 vie po anglicky, 20 po nemecky, ľudí je 50 → 40 + 20 − 50 = <b>10</b> vie oboje.</div>
 <div class="rule hot"><b>„Určite pravdivé“</b> = platí <b>vždy</b>, aj v najhoršom prípade. Ak je zranených aspoň 40 z 60 a hokejistov je 35, tak aspoň 40 − 35 = <b>5</b> futbalistov je určite zranených.</div>`,w:'vennW'};
W.vennW={html:()=>wbox('Dva kruhy, ktoré sa prekrývajú',`<div class="wctrl">${pmBox('vN','všetci:',50)}${pmBox('vA','angličtina:',40)}${pmBox('vB','nemčina:',20)}</div><div class="fig" id="vFig"></div><div class="out" id="vOut"></div>`),
 wire:root=>{ const draw=()=>{ const N=gv(root,'vN'), A=gv(root,'vA'), B=gv(root,'vB'), both=A+B-N; const ok_=both>=0&&both<=Math.min(A,B);
    let s=svgOpen(420,200,'Vennov diagram')+`<rect x="4" y="4" width="412" height="192" rx="14" fill="#fff" stroke="${INK}"/><circle cx="160" cy="100" r="80" fill="rgba(74,67,201,.25)" stroke="#4a43c9" stroke-width="2.4"/><circle cx="260" cy="100" r="80" fill="rgba(217,101,15,.22)" stroke="#d9650f" stroke-width="2.4"/>
     <text x="110" y="30" font-size="14" font-weight="800" fill="#4a43c9">angličtina ${A}</text><text x="250" y="30" font-size="14" font-weight="800" fill="#d9650f">nemčina ${B}</text>`;
    if(ok_) s+=`<text x="125" y="108" text-anchor="middle" font-size="24" font-weight="800" fill="${INK}">${A-both}</text><text x="210" y="108" text-anchor="middle" font-size="24" font-weight="800" fill="${INK}">${both}</text><text x="295" y="108" text-anchor="middle" font-size="24" font-weight="800" fill="${INK}">${B-both}</text>`;
    root.querySelector('#vFig').innerHTML=s+'</svg>'; root.querySelector('#vOut').innerHTML=ok_?`Oboje: ${A} + ${B} − ${N} = <span class="em">${both}</span>. Len angličtinu ${A} − ${both} = ${A-both}, len nemčinu ${B} − ${both} = ${B-both}.`:'S takými číslami to nejde (niekto by musel byť mimo oboch kruhov alebo by ich bolo príliš veľa). Zmeň čísla.'; };
  wirePM(root,{vN:[10,60,5],vA:[5,60,5],vB:[5,60,5]},draw); draw(); }};

/* 13 grafy */
L.grafy={rules:`
 <div class="rule"><b>Hodnota stĺpca:</b> z vrchu stĺpca choď vodorovne k osi s číslami. Pozri sa, po koľkých ide stupnica (po 1, 5, 10, 50…).</div>
 <div class="rule g"><b>Dva stĺpce vedľa seba</b> (všetci / úspešní): rozdiel = tí druhí (neúspešní). Čítaj aj legendu pod grafom.</div>
 <div class="rule hot">Každé tvrdenie over zvlášť. Slová „dvakrát viac“, „o 3 viac“, „spolu“ si prepíš na výpočet.</div>`,w:'grW'};
W.grW={html:()=>wbox('Ťukni na stĺpec',`<div class="fig" id="gFig"></div><div class="out" id="gOut">Ťukni na stĺpec v grafe.</div><div class="wctrl"><button class="btn sm ghost" type="button" id="gNew">Nový graf</button></div>`),
 wire:root=>{ let vals; const cats=['Po','Ut','St','Št','Pi']; const fresh=()=>{ vals=cats.map(()=>ri(2,18)*10); draw(); root.querySelector('#gOut').textContent='Ťukni na stĺpec v grafe.'; };
  const draw=(hi)=>{ const mx=Math.ceil(Math.max(...vals)/50)*50; let s=barChart({cats,series:[{name:'',color:'#4a43c9',vals}],max:mx,step:mx>150?50:25,ylab:'návštevníci'});
    const W=520,H=230,Lf=40,B=40,T=14,R=10, cw=(W-Lf-R)/5, yy=v=>H-B-(H-B-T)*v/mx;
    if(hi!==undefined) s=s.replace('</svg>',`<line x1="${Lf}" y1="${yy(vals[hi])}" x2="${Lf+hi*cw+cw/2}" y2="${yy(vals[hi])}" stroke="#d9650f" stroke-width="2.4" stroke-dasharray="6 4"/><circle cx="${Lf}" cy="${yy(vals[hi])}" r="5" fill="#d9650f"/></svg>`);
    s=s.replace('</svg>',cats.map((c,i)=>`<rect data-i="${i}" x="${Lf+i*cw}" y="${T}" width="${cw}" height="${H-B-T}" fill="transparent" style="cursor:pointer"/>`).join('')+'</svg>');
    const f=root.querySelector('#gFig'); f.innerHTML=s; f.querySelectorAll('[data-i]').forEach(r=>r.onclick=()=>{ const i=+r.dataset.i; draw(i); root.querySelector('#gOut').innerHTML=`${cats[i]}: <span class="em">${vals[i]}</span> návštevníkov.${i?` Oproti ${cats[i-1]}: ${vals[i]>=vals[i-1]?'o '+(vals[i]-vals[i-1])+' viac':'o '+(vals[i-1]-vals[i])+' menej'}.`:''}`; }); };
  root.querySelector('#gNew').onclick=fresh; fresh(); }};

/* 14 obvod */
L.obvod={rules:`
 <div class="rule"><b>Obvod</b> = dĺžka čiary okolo útvaru. Obdĺžnik: 2 · (a + b). Štvorec: 4 · a.</div>
 <div class="rule g"><b>Obsah</b> = počet štvorčekov vnútri. Obdĺžnik: a · b. Dlaždíc 1 m × 1 m treba toľko, koľko je m².</div>
 <div class="rule hot"><b>Pasca:</b> keď 7 štvorcov priložíš vedľa seba, vnútorné strany sa do obvodu <b>nepočítajú</b>. Obvod tvorí 7 + 7 + 1 + 1 = 16 strán.</div>
 <div class="note">„Schod“ v rohu obvod nezmení: ak z obdĺžnika odstrihneš roh, obvod ostane rovnaký (čiary sa len posunú dnu).</div>`,w:'obW'};
W.obW={html:()=>wbox('Obdĺžnik v štvorčekovej sieti',`<div class="wctrl">${pmBox('oA','dĺžka:',5)}${pmBox('oB','šírka:',3)}<button class="btn sm ghost" type="button" id="oAll">Všetky obdĺžniky s rovnakým obsahom</button></div><div class="fig" id="oFig"></div><div class="out" id="oOut2"></div>`),
 wire:root=>{ let all=false; const draw=()=>{ const a=gv(root,'oA'), b=gv(root,'oB'); root.querySelector('#oFig').innerHTML=rectsFig([[1,1,a,b]],Math.max(a+2,8),Math.max(b+2,5),22);
    let t=`Obvod: 2 · (${a} + ${b}) = <span class="em">${2*(a+b)} cm</span>. Obsah: ${a} · ${b} = <span class="em">${a*b} štvorčekov</span>.`;
    if(all){ const N=a*b; t+=`<br>Obdĺžniky s ${N} štvorčekmi: ${range(1,N).filter(x=>N%x===0&&x<=N/x).map(x=>`${x} × ${N/x} (obvod ${2*(x+N/x)})`).join(', ')}.`; }
    root.querySelector('#oOut2').innerHTML=t; };
  root.querySelector('#oAll').onclick=()=>{ all=!all; draw(); }; wirePM(root,{oA:[1,12,1],oB:[1,8,1]},draw); draw(); }};

/* 15 kruh */
L.kruh={rules:`
 <div class="rule"><b>Polomer</b> (r) = vzdialenosť od stredu ku kružnici. <b>Priemer</b> (d) = cez stred od kraja na kraj. <b>d = 2 · r</b>, r = d : 2.</div>
 <div class="rule g">Kružnice, ktoré sa dotýkajú v rade: dĺžka radu = počet kružníc · priemer. Do štvorca sa zmestia 2 × 2 kružnice, ak strana = 2 priemery.</div>
 <div class="rule hot">Ak kružnica so stredom v strede strany prechádza oboma koncami strany, <b>strana je priemer</b>.</div>
 <div class="note">Kružnica = len čiara. Kruh = čiara aj plocha vnútri.</div>`,w:'kruW'};
W.kruW={html:()=>wbox('Kružidlo',`<div class="wctrl"><label>polomer <input type="range" id="rR" min="1" max="6" value="3"></label>${pmBox('rN','kružníc v rade:',3)}</div><div class="fig" id="rFig"></div><div class="out" id="rOut"></div>`),
 wire:root=>{ const draw=()=>{ const r=+root.querySelector('#rR').value, n=gv(root,'rN'), u=14; let s=svgOpen(Math.max(200,2*r*u*n+40),2*r*u+90,'kružnice');
    const cx=20+r*u, cy=20+r*u; s+=`<rect x="20" y="20" width="${2*r*u*n}" height="${2*r*u}" fill="none" stroke="${INK}" stroke-width="2"/>`;
    for(let i=0;i<n;i++) s+=`<circle cx="${cx+i*2*r*u}" cy="${cy}" r="${r*u}" fill="rgba(74,67,201,.12)" stroke="#4a43c9" stroke-width="2.2"/><circle cx="${cx+i*2*r*u}" cy="${cy}" r="3" fill="${INK}"/>`;
    s+=`<line x1="${cx}" y1="${cy}" x2="${cx+r*u}" y2="${cy}" stroke="#d9650f" stroke-width="3"/><text x="${cx+r*u/2}" y="${cy-6}" text-anchor="middle" font-size="13" font-weight="800" fill="#d9650f">r = ${r}</text>`;
    s+=`<line x1="20" y1="${2*r*u+40}" x2="${20+2*r*u*n}" y2="${2*r*u+40}" stroke="${INK}" stroke-width="2"/><text x="${20+r*u*n}" y="${2*r*u+60}" text-anchor="middle" font-size="14" font-weight="800" fill="${INK}">${n} · ${2*r} = ${2*r*n} cm</text></svg>`;
    root.querySelector('#rFig').innerHTML=s; root.querySelector('#rOut').innerHTML=`Polomer ${r} cm → priemer <span class="em">${2*r} cm</span>. Obdĺžnik okolo: ${2*r*n} cm × ${2*r} cm, obvod 2 · (${2*r*n} + ${2*r}) = <span class="em">${2*(2*r*n+2*r)} cm</span>.`; };
  root.querySelector('#rR').oninput=draw; wirePM(root,{rN:[1,5,1]},draw); draw(); }};

/* 16 súmernosť */
L.sumer={rules:`
 <div class="rule"><b>Osová súmernosť:</b> útvar sa dá preložiť na polovicu tak, že sa časti presne prekryjú (ako motýlie krídla).</div>
 <div class="rule g"><b>Stredová súmernosť:</b> keď útvar otočíš o pol otáčky (o 180°), vyzerá rovnako. Napr. písmená N, S, Z.</div>
 <div class="rule hot">Pozor: H, I, O, X sú súmerné oboma spôsobmi. Rovnobežník je stredovo súmerný, ale nemá os. Štvorec má 4 osi, obdĺžnik 2, rovnostranný trojuholník 3, kruh nekonečne veľa.</div>`,w:'symW'};
W.symW={html:()=>wbox('Skúšobňa súmernosti',`<p class="small">Vyber písmeno a vyskúšaj ho preložiť alebo otočiť. Ak sa sivý tieň prekryje s písmenom, je súmerné.</p><div class="ltrs" id="sL"></div><div class="fig" style="line-height:1"><div id="sBox" style="position:relative;width:150px;height:150px;font:900 120px/150px Nunito,sans-serif;text-align:center;color:#1b2140"><span id="sA"></span><span id="sB" style="position:absolute;inset:0;color:rgba(217,101,15,.55);transition:transform .9s"></span></div></div><div class="wctrl"><button class="btn sm" type="button" data-t="scaleX(-1)">Preklop ↔</button><button class="btn sm" type="button" data-t="scaleY(-1)">Preklop ↕</button><button class="btn sm" type="button" data-t="rotate(180deg)">Otoč o 180°</button></div><div class="out" id="sOut"></div>`),
 wire:root=>{ let c='N'; const L2=[...'AHMNOSTZBEKLPR'];
  const draw=()=>{ root.querySelector('#sL').innerHTML=L2.map(x=>`<button type="button" aria-pressed="${x===c}" data-c="${x}">${x}</button>`).join(''); root.querySelector('#sA').textContent=c; const b=root.querySelector('#sB'); b.textContent=c; b.style.transform='none';
    root.querySelectorAll('#sL button').forEach(x=>x.onclick=()=>{ c=x.dataset.c; draw(); root.querySelector('#sOut').textContent=''; }); };
  root.querySelectorAll('[data-t]').forEach(btn=>btn.onclick=()=>{ const b=root.querySelector('#sB'); b.style.transform='none'; void b.offsetWidth; b.style.transform=btn.dataset.t; const t=btn.dataset.t;
    const vert=['A','H','M','O','T'].includes(c), hor=['H','O','B','E','K'].includes(c), st=LST.includes(c);
    const ok=t==='scaleX(-1)'?vert:t==='scaleY(-1)'?hor:st;
    root.querySelector('#sOut').innerHTML=ok?`✅ ${c} ${t==='rotate(180deg)'?'je stredovo súmerné':'má '+(t==='scaleX(-1)'?'zvislú':'vodorovnú')+' os'}.`:`❌ ${c} sa ${t==='rotate(180deg)'?'po otočení zmení':'po preložení neprekryje'}.`; });
  draw(); }};

/* 17 telesá */
L.telesa={rules:`
 <div class="rule"><b>Vrchol</b> = roh, <b>hrana</b> = čiara medzi dvoma stenami, <b>stena</b> = plocha.</div>
 <div class="tbx"><table class="pv" style="font-size:14px"><tr><th>teleso</th><th>vrcholy</th><th>hrany</th><th>steny</th></tr><tr><td style="font-size:15px">kocka, kváder</td><td>8</td><td>12</td><td>6</td></tr><tr><td style="font-size:15px">ihlan so štvorcovou podstavou</td><td>5</td><td>8</td><td>5</td></tr><tr><td style="font-size:15px">ihlan s trojuholníkovou podstavou</td><td>4</td><td>6</td><td>4</td></tr></table></div>
 <div class="rule g"><b>Pohľady na stavbu:</b> z každého stĺpca (spredu) alebo radu (zboku) vidíš <b>najvyššiu</b> vežu. Zľava: vľavo je zadný rad. Sprava: vľavo je predný rad.</div>
 <div class="rule hot"><b>Farbenie stien:</b> každá kocka má 6 stien. Kde sú dve kocky zlepené, zmiznú 2 steny.</div>`,w:'stavW'};
W.stavW={html:()=>wbox('Postav si stavbu',`<p class="small">Ťukaj na políčka pohľadu zhora (dolu je predná strana): výška rastie 0 → 3.</p><div style="display:flex;gap:12px;flex-wrap:wrap;align-items:flex-start"><div id="tGrid" style="display:grid;grid-template-columns:repeat(3,46px);gap:4px"></div><div class="fig" id="tIso" style="flex:1;min-width:0"></div></div><div style="display:flex;gap:10px;flex-wrap:wrap" id="tViews"></div><div class="out" id="tOut"></div>`),
 wire:root=>{ const H=[[1,2,0],[2,3,1],[1,1,2]];
  const draw=()=>{ root.querySelector('#tGrid').innerHTML=H.flatMap((r,ri_)=>r.map((h,ci)=>`<button type="button" data-r="${ri_}" data-c="${ci}" style="width:46px;height:46px;border-radius:9px;border:2px solid var(--line);background:${h?'#fff3d6':'var(--tile)'};font:800 20px var(--display);color:#1b2140;cursor:pointer">${h||''}</button>`)).join('');
    root.querySelectorAll('#tGrid button').forEach(b=>b.onclick=()=>{ const r=+b.dataset.r,c=+b.dataset.c; H[r][c]=(H[r][c]+1)%4; draw(); });
    root.querySelector('#tIso').innerHTML=H.flat().some(x=>x)?cubes(H,{s:28}):'<span class="small">Prázdne</span>';
    root.querySelector('#tViews').innerHTML=[['spredu',viewFront(H)],['zľava',viewLeft(H)],['sprava',viewRight(H)]].map(([n,v])=>`<div style="display:flex;flex-direction:column;align-items:center;gap:4px"><div class="fig">${viewFig(v,18)}</div><b class="small">${n}</b></div>`).join('');
    root.querySelector('#tOut').innerHTML=`Kociek spolu: <span class="em">${sum(H.flat())}</span>.`; };
  draw(); }};


/* ================= predmet: texty a cvičná prijímačka ================= */
/* 20 úloh / 47 b: 8 × jedna správna (aj otvorené ponúknuté ako možnosti),
   7 × viac správnych, 5 × otvorená odpoveď (prevzaté z f-engine.js) */
function examList(){ const out=[], usedT=[];
  const take=(filter,n,force)=>{ for(let i=0;i<n;i++){ let c=G.filter(g=>filter(g)&&!usedT.includes(g.t)); if(!c.length) c=G.filter(filter); const g=pick(c); usedT.push(g.t); if(usedT.length>12) usedT.shift(); out.push(makeQ(g,force)); } };
  take(g=>(g.k==='mc'||g.k==='open')&&g.lv<=2,8,'mc'); take(g=>g.k==='multi',7); take(g=>g.k==='open'&&g.lv>=2,5);
  return out; }

return {
  nazov:'Matematika',
  hlavicka:{
    eyebrow:'Prijímačky na 8-ročné gymnázium · Matematika',
    nadpis:'Matika na <span>prijímačky</span>',
    popis:'Všetky typy úloh z testov z minulých rokov. Pri každej úlohe je tlačidlo <b>Látka</b>, ktoré ťa prenesie k vysvetleniu so Sovou Sofiou. Potom sa vrátiš späť k úlohe.'},
  uvod:`<section class="card pop">
    <div class="ctitle"><span class="badge">!</span><h2>Ako vyzerá prijímačka z matematiky</h2></div>
    <div class="facts"><div><b>60 min</b><span>bez kalkulačky</span></div><div><b>20 úloh</b><span>8 + 7 + 5</span></div><div><b>47 bodov</b><span>za chybu 0, mínusy nie sú</span></div></div>
    <ul class="tips">
      <li><b>Úlohy 1 – 8</b> (2 b): jedna správna odpoveď z ponúknutých.</li>
      <li><b>Úlohy 9 – 15</b> (3 b): správnych môže byť 1 až 4. Body sú len za <b>úplne</b> správne označenie.</li>
      <li><b>Úlohy 16 – 20</b> (2 b): na skutočnej skúške <b>bez možností</b>, výsledok píšeš sama. Tu ich preto trénuješ s políčkom na odpoveď.</li>
      <li>Najčastejšie témy: kombinatorika, čas, číselná os, časť z celku, „ktorým výpočtom“, grafy, obvod, kruhy, súmernosť a kocky.</li>
    </ul>
  </section>`,
  texty:{
    otvorena:'Napíš odpoveď sama · 2 body',
    postup:'Ako sa to počíta:',
    opakuj:'Precvičiť chyby s novými číslami',
    prijimacka:'20 úloh, 47 bodov, 60 minút. Výsledky a vysvetlenia na konci.',
    latka:'Ku každej téme: pravidlá, hračka na vyskúšanie a príklad, ktorý so Sofiou vyriešiš krok za krokom. Zelený pásik ukazuje, koľko úloh z témy už máš správne.'},
  konfety:['#4a43c9','#d9650f','#f0b429','#1d8f53','#a29cff'],
  TOPICS, L, W, toMC,
  prijimacka:{minut:60, zoznam:examList},
};

});
