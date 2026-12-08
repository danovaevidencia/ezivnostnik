/* Škola so Sofiou — spoločné jadro obsahu (NAVRH_SKOLA §9.1, §10.2 b. 3).
   JEDNO pre matiku aj slovenčinu (zlúčené z dvoch f-engine.js trenažérov):
   pomôcky, Sova Sofia, domov, runner úlohy, kontrola odpovede (num, nums,
   time, letters, word; „Skoro!“ pri dĺžňoch, mäkčeňoch a veľkých písmenách),
   okno Látky, „Vyrieš so mnou“, výsledky, cvičná prijímačka, konfety.
   Predmet (obsah_mat.js, obsah_sjl.js) dodáva generátory, látku, toMC,
   zloženie prijímačky a niekoľko textov — runner nemá vetvu podľa predmetu.

   Pokus (odpoveď, správne, sekundy, kľúč, seed) ide v S0 len do pamäte
   (SKOLA.pokusy); zapisovať na server ho začne S1 (skola_pokusy). */
'use strict';

/* ================= pomocné ================= */
const $=s=>document.querySelector(s);
const app=$('#app'), ov=$('#ov');
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const NB='\u00a0';
const fmt=n=>{ const neg=n<0; n=Math.abs(n); let [i,d]=String(Math.round(n*100)/100).split('.'); if(i.length>4) i=i.replace(/\B(?=(\d{3})+(?!\d))/g,NB); return (neg?'−':'')+i+(d?','+d:''); };
const pl=(n,a,b,c)=>n===1?a:(n>=2&&n<=4?b:c);
const eur=c=>{ const e=Math.floor(c/100), ct=c%100; if(!e) return `${ct} ${pl(ct,'cent','centy','centov')}`; return ct?`${e} € ${ct} ${pl(ct,'cent','centy','centov')}`:`${e} €`; };
const eurD=c=>fmt(c/100).replace(/,(\d)$/,',$10')+' €';
const tm=min=>{ min=((min%1440)+1440)%1440; return Math.floor(min/60)+'.'+String(min%60).padStart(2,'0'); };
const RM=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const replay=(el,c)=>{ if(!el) return; el.classList.remove(c); void el.offsetWidth; el.classList.add(c); };
const PRAISE=['Výborne!','Super!','Presne tak!','Paráda!','Skvelé!','Si šikovná!'];
const TRY=['Nevadí!','Skoro!','Pozri sa, ako na to.'];
const gcd=(a,b)=>b?gcd(b,a%b):a;
const sum=a=>a.reduce((s,x)=>s+x,0);
const range=(a,b)=>{ const r=[]; for(let i=a;i<=b;i++) r.push(i); return r; };
const digits=n=>String(n).split('').map(Number);
const dsum=n=>sum(digits(n));
const perms=a=>a.length<=1?[a]:a.flatMap((x,i)=>perms([...a.slice(0,i),...a.slice(i+1)]).map(p=>[x,...p]));
const LET=['A','B','C','D'];
/* možnosti k číselnej odpovedi: správna + rušivé (bez duplicít, kladné) */
function numOpts(a,dist,fmtf){
  fmtf=fmtf||fmt; const set=[a]; for(const d of dist) if(d!==a&&d>0&&Number.isFinite(d)&&!set.includes(d)) set.push(d);
  let k=1; while(set.length<4){ for(const d of [a+k,a-k]) if(set.length<4&&d>0&&!set.includes(d)) set.push(d); k++; }
  const opts=shuffle(set.slice(0,4)); return {opts:opts.map(fmtf),a:opts.indexOf(a),vals:opts};
}
/* text */
const uniq=a=>[...new Set(a)];
const noDia=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const norm=s=>String(s).replace(/[„“”"‚‘’']/g,'').replace(/\s+/g,' ').trim().replace(/[.!?,;:]+$/,'').trim();
const bezHtml=s=>String(s??'').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim();

/* ================= Sova Sofia ================= */
function sova(mood,cls){
  const oops=mood==='oops';
  return `<svg class="${cls||'mascot'}" viewBox="0 0 120 124"><g class="bob">
   <path d="M30 40 L24 14 L44 30 Z M90 40 L96 14 L76 30 Z" fill="#6b4fb8"/>
   <ellipse cx="60" cy="70" rx="40" ry="46" fill="#7c5fd0"/>
   <ellipse cx="60" cy="84" rx="25" ry="28" fill="#efe7ff"/>
   <path d="M44 74 q4 4 8 0 M56 80 q4 4 8 0 M68 74 q4 4 8 0 M50 90 q4 4 8 0 M62 90 q4 4 8 0" stroke="#c9b8f5" stroke-width="2.2" fill="none" stroke-linecap="round"/>
   <circle cx="44" cy="52" r="15" fill="#fff"/><circle cx="76" cy="52" r="15" fill="#fff"/>
   <circle cx="${oops?44:46}" cy="${oops?54:53}" r="7" fill="#1b1b2e"/><circle cx="${oops?76:78}" cy="${oops?54:53}" r="7" fill="#1b1b2e"/>
   <circle cx="48" cy="50" r="2.2" fill="#fff"/><circle cx="80" cy="50" r="2.2" fill="#fff"/>
   <ellipse class="lid" cx="44" cy="52" rx="15.5" ry="15.5" fill="#7c5fd0"/><ellipse class="lid" cx="76" cy="52" rx="15.5" ry="15.5" fill="#7c5fd0"/>
   <path d="M55 62 L60 ${oops?72:70} L65 62 Z" fill="#f0a020"/>
   <path d="M29 52 h62" stroke="#2a2550" stroke-width="2.4"/><circle cx="44" cy="52" r="16" fill="none" stroke="#2a2550" stroke-width="2.6"/><circle cx="76" cy="52" r="16" fill="none" stroke="#2a2550" stroke-width="2.6"/>
   <path d="M38 22 L60 12 L82 22 L60 30 Z" fill="#1b2140"/><path d="M60 22 v10" stroke="#1b2140" stroke-width="3"/><path d="M80 22 v12" stroke="#f0a020" stroke-width="2.4"/><circle cx="80" cy="36" r="3" fill="#f0a020"/>
   <path d="M46 114 l-4 6 M52 115 v6 M68 115 v6 M74 114 l4 6" stroke="#f0a020" stroke-width="3" stroke-linecap="round"/>
  </g></svg>`;
}

/* ================= ŠTATISTIKY voľného tréningu (len v tomto prehliadači) ================= */
/* kľúč skola-stats-v1 (úložisko zariadenia cez skolaLsCitaj/skolaLsUloz v jadre); téma = "predmet.tema" */
const SKEY='skola-stats-v1';
let STATS={temy:{},prijimacky:{}};
{ const s=skolaLsCitaj(SKEY); if(s&&s.temy) STATS={temy:s.temy,prijimacky:s.prijimacky||{}}; }
const saveStats=()=>{ skolaLsUloz(SKEY,STATS); };
const stat=(tema,ok_)=>{ const s=STATS.temy[tema]||(STATS.temy[tema]={ok:0,n:0}); s.n++; if(ok_) s.ok++; saveStats(); };

/* ================= POKUS (do pamäte; prihlásené dieťa aj do offline fronty) ================= */
/* odpoveď tak, ako ju uvidí rodič v „Kde sa nedarí“ (S2): písmeno aj text možnosti */
function odpovedText(Q,a){
  let t='';
  if(KIND_PISANA.includes(Q.kind)) t=String(a??'').trim();
  else if(KIND_JEDNA.includes(Q.kind)) t=a===undefined||a===null?'':LET[a]+(Q.optFigs?'':') '+bezHtml(Q.opts[a]));
  else if(KIND_VIAC.includes(Q.kind)) t=(Array.isArray(a)?[...a].sort((x,y)=>x-y):[]).map(i=>LET[i]+(Q.optFigs?'':') '+bezHtml(Q.opts[i]))).join(' · ');
  else if(Q.kind==='fill') t=(Array.isArray(a)?a:[]).map(x=>String(x??'').trim()).join(', ');
  else if(Q.kind==='match') t=(Array.isArray(a)?a:[]).map((r,i)=>`${bezHtml(Q.lavy[i])}→${r==null?'–':bezHtml(Q.pravy[r])}`).join(' · ');
  else if(Q.kind==='sort') t=(Array.isArray(a)?a:[]).map((k,i)=>`${bezHtml(Q.polozky[i])}:${k==null?'–':bezHtml(Q.kat[k])}`).join(' · ');
  else if(Q.kind==='order') t=(Array.isArray(a)?a:[]).map(i=>i==null?'–':bezHtml(Q.polozky[i])).join(' → ');
  return t.slice(0,200);
}
function zapisPokus(Q,a,ok_,sekundy,zdroj){
  const p={kedy:new Date().toISOString(),zdroj,predmet:Q.predmet,tema:Q.topic,kluc:Q.kluc,uroven:Q.lv,druh:Q.kind,
    spravne:!!ok_,odpoved:odpovedText(Q,a),sekundy,seed:Q.seed??null};
  SKOLA.pokusy.push(p);
  /* S1: účet školy (skola_ucet.js) zapíše pokus prihláseného dieťaťa do fronty */
  if(SKOLA.poPokuse) try{ SKOLA.poPokuse(p,S); }catch(e){ console.error('škola: pokus do fronty',e); }
  return p;
}

/* ================= ZOSTAVENIE ÚLOH ================= */
let P=null;   /* otvorený predmet (obsah_*.js po načítaní) */
/* Druhy úloh (NAVRH §18.6). mc/multi/open sú prijímačkové; školské učivo pridáva
   pick (podmnožina), gap (medzera v texte), fill (viac políčok – i/y), match
   (párovanie), sort (triedenie do kategórií), order (poradie). Kategórie určujú,
   ako sa úloha zobrazí, kontroluje a serializuje — runner nemá vetvu na každý druh. */
const KIND_JEDNA=['mc'];                 /* jedna možnosť (index) */
const KIND_VIAC=['multi','pick'];        /* podmnožina možností (pole indexov) */
const KIND_PISANA=['open','gap'];        /* písaná odpoveď (Q.ans, reťazec) */
const KIND_POLIA=['fill'];               /* viac písaných políčok (Q.polia, pole reťazcov) */
const KIND_PRIRAD=['match','sort'];      /* priradenie (pole cieľov pre každú položku) */
const KIND_PORADIE=['order'];            /* poradie (pole pôvodných indexov v poradí dieťaťa) */
const PTS={mc:2,multi:3,open:2,pick:3,gap:2,fill:3,match:3,sort:3,order:3};
/* správny cieľ priradenia: match = spoj (pravý k ľavému), sort = kam (kategória položky) */
const priradCiel=Q=>Q.kind==='match'?Q.spoj:Q.kam;
/* kontrola jedného písaného políčka (fill) — rovnako ako open/word (dĺžne, mäkčene) */
function checkPole(p,val){ const v=norm(val??''); return (p.acc||[p.A]).some(a=>p.cs?norm(a)===v:norm(a).toLowerCase()===v.toLowerCase()); }
/* úloha z generátora: vlastný seed → tá istá úloha na každom zariadení */
function makeQ(g,force,seed){
  const pr=SKOLA.predmety[g.predmet], s=seed==null?skolaNovySeed():seed>>>0;
  const Q=skolaSoSeedom(s,()=>{ let Q=g.f(); if(force==='mc'&&Q.kind==='open') Q=pr.toMC(Q); return Q; });
  return {...Q,kluc:g.kluc,predmet:g.predmet,topic:g.t,lv:g.lv,pts:PTS[Q.kind],seed:s,...(force==='mc'?{mc:true}:{})};
}
/* úloha podľa kľúča a seedu (plán lekcie v S2) */
function skolaUloha(kluc,seed,force){ const g=skolaGen(kluc); if(!g) throw new Error('Neznámy kľúč '+kluc); return makeQ(g,force,seed); }
function pickGen(pool,lv,avoid){ for(const d of [0,1,-1,2,-2]){ const c=pool.filter(g=>g.lv===lv+d&&!avoid.includes(g.kluc)); if(c.length) return pick(c); } return pick(pool); }
function topicList(tid){
  const vlastny=P.zoznamTemy&&P.zoznamTemy(tid); if(vlastny) return vlastny;
  const pool=P.G.filter(g=>g.t===tid), out=[], used=[];
  for(const lv of [1,1,2,2,2,3,3,3]){ const g=pickGen(pool,lv,used.slice(-Math.min(used.length,pool.length-1))); used.push(g.kluc); out.push(makeQ(g)); }
  return out; }
function mixList(){ const tp=shuffle(P.TOPICS.map(t=>t.id)), out=[];
  [1,1,1,1,1,2,2,2,2,2,3,3,3,3,3].forEach((lv,i)=>{ const pool=P.G.filter(g=>g.t===tp[i%tp.length]); out.push(makeQ(pickGen(pool,lv,[]))); }); return out; }
function examList(){ return P.prijimacka.zoznam(); }
/* chyby s novými číslami; úloha ponúknutá v prijímačke ako možnosti ostane s možnosťami */
function retryList(res){ return res.filter(r=>!r.ok).map(r=>{ const g=skolaGen(r.q.kluc); return makeQ(g,r.q.kind==='mc'&&g.k==='open'?'mc':undefined); }); }

/* ================= KONTROLA ODPOVEDE ================= */
function parseNums(s){ s=String(s).replace(/(\d)[\s\u00a0](?=\d{3}\b)/g,'$1'); return (s.match(/\d+(?:[.,]\d+)?/g)||[]).map(x=>parseFloat(x.replace(',','.'))); }
function parseTime(s){ const m=String(s).match(/(\d{1,2})\s*[:.,h ]\s*(\d{2})/); if(m) return (+m[1])*60+(+m[2]); const n=String(s).match(/^\s*(\d{1,2})\s*(hod|h)?\.?\s*$/); return n?(+n[1])*60:null; }
const lettersOf=s=>String(s).toLowerCase().replace(/[^a-záäčďéíĺľňóôŕšťúýž]/g,'');
function checkOpen(Q,val){ const t=Q.ans.type;
  if(t==='time'){ const v=parseTime(val); return v!==null&&(v===Q.ans.v||(v+720)%1440===Q.ans.v%1440||(v%720)===(Q.ans.v%720)); }
  if(t==='nums'){ const n=parseNums(val); return n.length===Q.ans.v.length&&n.every((x,i)=>x===Q.ans.v[i]); }
  if(t==='num'){ const n=parseNums(val); return n.length===1&&n[0]===Q.ans.v; }
  if(t==='letters') return lettersOf(val)===Q.ans.v;
  const v=norm(val); return Q.ans.acc.some(a=>Q.ans.cs?norm(a)===v:norm(a).toLowerCase()===v.toLowerCase()); }
/* „Skoro!“ — len pri písaných odpovediach (písmená, slová); čísla a čas nič */
function nearMiss(Q,val){ if(Q.kind!=='open'||val===undefined||val===null||String(val).trim()==='') return '';
  const t=Q.ans.type;
  if(t==='letters') return noDia(lettersOf(val))===noDia(Q.ans.v)?'Skoro! Pozri sa na <b>dĺžne</b> (i – í, y – ý).':'';
  if(t!=='word') return '';
  const v=norm(val);
  if(Q.ans.acc.some(a=>noDia(norm(a)).toLowerCase()===noDia(v).toLowerCase()&&norm(a).toLowerCase()!==v.toLowerCase())) return 'Skoro! Slovo máš dobre, ale skontroluj <b>dĺžne a mäkčene</b>.';
  if(Q.ans.cs&&Q.ans.acc.some(a=>norm(a).toLowerCase()===v.toLowerCase())) return 'Skoro! Slová sú správne, ale pozri sa na <b>veľké a malé písmená</b>.';
  return ''; }
function grade(Q,a){
  if(KIND_JEDNA.includes(Q.kind)) return a===Q.a;
  if(KIND_VIAC.includes(Q.kind)) return Array.isArray(a)&&Q.ok.every((o,i)=>o===a.includes(i));
  if(KIND_PISANA.includes(Q.kind)) return a!==undefined&&a!==null&&String(a).trim()!==''&&checkOpen(Q,a);
  if(KIND_POLIA.includes(Q.kind)) return Array.isArray(a)&&a.length===Q.polia.length&&Q.polia.every((p,i)=>checkPole(p,a[i]));
  if(KIND_PRIRAD.includes(Q.kind)){ const c=priradCiel(Q); return Array.isArray(a)&&a.length===c.length&&c.every((x,i)=>a[i]===x); }
  if(KIND_PORADIE.includes(Q.kind)){ const c=Q.poradie||Q.polozky.map((_,i)=>i); return Array.isArray(a)&&a.length===c.length&&c.every((x,i)=>a[i]===x); }
  return false;
}
const answered=(Q,a)=>
   KIND_JEDNA.includes(Q.kind)?a!==undefined&&a!==null
  :KIND_VIAC.includes(Q.kind)?Array.isArray(a)&&a.length>0
  :KIND_PISANA.includes(Q.kind)?a!==undefined&&a!==null&&String(a).trim()!==''
  :KIND_POLIA.includes(Q.kind)?Array.isArray(a)&&a.length===Q.polia.length&&a.every(x=>String(x??'').trim()!=='')
  :KIND_PRIRAD.includes(Q.kind)?Array.isArray(a)&&a.length===priradCiel(Q).length&&a.every(x=>x!==null&&x!==undefined)
  :KIND_PORADIE.includes(Q.kind)?Array.isArray(a)&&a.length===Q.polozky.length&&a.every(x=>x!==null&&x!==undefined)
  :false;
function ansShow(Q){
  if(KIND_JEDNA.includes(Q.kind)) return Q.optFigs?`možnosť ${LET[Q.a]}`:`${LET[Q.a]}) ${Q.opts[Q.a]}`;
  if(KIND_VIAC.includes(Q.kind)) return Q.opts.map((o,i)=>Q.ok[i]?LET[i]:null).filter(Boolean).join(', ');
  if(KIND_PISANA.includes(Q.kind)) return Q.A;
  if(Q.kind==='fill') return Q.polia.map(p=>p.A).join(', ');
  if(Q.kind==='match') return Q.lavy.map((l,i)=>`${bezHtml(l)} → ${bezHtml(Q.pravy[Q.spoj[i]])}`).join(' · ');
  if(Q.kind==='sort') return Q.kat.map((k,ki)=>`${bezHtml(k)}: ${Q.polozky.filter((_,i)=>Q.kam[i]===ki).map(bezHtml).join(', ')}`).join(' · ');
  if(Q.kind==='order'){ const c=Q.poradie||Q.polozky.map((_,i)=>i); return c.map(i=>bezHtml(Q.polozky[i])).join(' → '); }
  return '';
}
function kindHint(Q){
  if(Q.kind==='mc') return 'Jedna správna odpoveď · 2 body';
  if(Q.kind==='multi') return 'Označ <b>všetky</b> správne možnosti (môže ich byť 1 až 4) · 3 body len za úplne správnu odpoveď';
  if(Q.kind==='pick') return 'Vyber <b>všetky</b>, ktoré sem patria · 3 body len za úplne správne';
  if(Q.kind==='gap') return 'Doplň do medzery · 2 body';
  if(Q.kind==='fill') return 'Doplň všetky políčka · 3 body len za úplne správne';
  if(Q.kind==='match') return 'Ťukni vľavo a potom vpravo — priraď dvojice · 3 body';
  if(Q.kind==='sort') return 'Zaraď každú položku do skupiny · 3 body';
  if(Q.kind==='order') return 'Ťukaj v správnom poradí · 3 body';
  return P.texty.otvorena;
}
const passHTML=(Q,open)=>Q.passage?`<details class="ukazka"${open?' open':''}><summary>📄 Ukážka – ${Q.passage.typ}: ${esc(Q.passage.title)}</summary><div class="utext">${Q.passage.html}</div></details>`:'';

/* ================= DOMOV A HLAVIČKA ================= */
let S=null, TIMER=null;
const topicTag=tid=>{ const T=P.TOPICS[P.TI[tid]]; return `${T.ic} ${T.n}`; };
const HLAVICKA_DOMOV={eyebrow:'Prijímačky na 8-ročné gymnázium',nadpis:'<span>e</span>Škola',
  popis:'Matematika a slovenčina: tréning podľa tém, látka s hračkami a cvičné prijímačky. Pri každej úlohe je tlačidlo <b>Látka</b> s vysvetlením od Sovy Sofie.'};
function nastavHlavicku(){
  const h=P?P.hlavicka:HLAVICKA_DOMOV;
  $('#hEyebrow').innerHTML=h.eyebrow; $('#hNadpis').innerHTML=h.nadpis; $('#hPopis').innerHTML=h.popis;
  document.documentElement.dataset.predmet=P?P.id:'';
  document.title=P?P.nazov+' · eŠkola':'eŠkola';
}
/* úspešnosť predmetu v tomto prehliadači (bez načítania obsahu) */
function predmetPokrok(id){ let ok=0,n=0; for(const [k,s] of Object.entries(STATS.temy)) if(k.startsWith(id+'.')){ ok+=s.ok; n+=s.n; } return n?Math.round(ok/n*100):null; }
let INSTAL=null;
function renderDomov(){
  S=null; clearInterval(TIMER); closeLesson(); P=null; nastavHlavicku();
  /* prihlásený účet školy má vlastný domov (skola_ucet.js); bez účtu domov S0 */
  if(typeof skolaDomovUctu==='function'&&skolaDomovUctu()){ window.scrollTo(0,0); return; }
  app.innerHTML=`<section class="card pop">
    <div class="ctitle"><span class="badge">▶</span><h2>Vyber si predmet</h2></div>
    <div class="predmety">${SKOLA_PREDMETY.map(p=>{ const pk=predmetPokrok(p.id); return `<a class="predmet" href="#${p.id}" data-p="${p.id}"><span class="ic">${p.ikona}</span><b>${p.nazov}</b><small>${p.popis}</small>${pk===null?'':`<span class="pg" title="správne ${pk} %"><i style="width:${pk}%"></i></span>`}</a>`; }).join('')}</div>
  </section>${typeof skolaKartaPrihlasenia==='function'?skolaKartaPrihlasenia():''}${INSTAL?`<section class="card"><div class="row"><button class="btn ghost" type="button" id="instal">📲 Nainštalovať do telefónu</button><span class="muted small">Potom sa otvorí ako appka a funguje aj bez internetu.</span></div></section>`:''}`;
  const ib=$('#instal'); if(ib) ib.onclick=async()=>{ const e=INSTAL; INSTAL=null; if(!e) return; e.prompt(); try{ await e.userChoice; }catch(_){} renderDomov(); };
  if(typeof skolaKartaPrihlaseniaZapoj==='function') skolaKartaPrihlaseniaZapoj();
  window.scrollTo(0,0);
}
function renderHome(scrollTo){
  S=null; clearInterval(TIMER); closeLesson(); nastavHlavicku();
  const prog=tid=>{ const s=STATS.temy[P.id+'.'+tid]; return s&&s.n?Math.round(s.ok/s.n*100):null; };
  app.innerHTML=`<div class="navtop"><a class="btn ghost sm" href="#" id="naDomov">← Predmety</a></div>
  ${P.uvod}
  <section class="card" id="trening">
    <div class="ctitle"><span class="badge">▶</span><h2>Trénuj</h2></div>
    <div class="modes">
      <button class="mode" type="button" data-mode="topic"><span class="e">🎯</span><b>Podľa témy</b><span>8 úloh od ľahkých po skúškové, s vysvetlením po každej.</span></button>
      <button class="mode" type="button" data-mode="mix"><span class="e">🔀</span><b>Zmiešaný tréning</b><span>15 úloh zo všetkých tém, od ľahších k ťažším.</span></button>
      <button class="mode" type="button" data-mode="exam"><span class="e">⏱️</span><b>Cvičná prijímačka</b><span>${P.texty.prijimacka}</span></button>
    </div>
    <div id="pickT" hidden><p class="muted small">Vyber tému:</p><div class="chips">${P.TOPICS.map(t=>`<button class="chip" type="button" data-t="${t.id}">${t.ic} ${t.n}</button>`).join('')}</div></div>
  </section>
  <section class="card" id="latka">
    <div class="ctitle"><span class="badge">📖</span><h2>Látka</h2></div>
    <p class="muted small">${P.texty.latka}</p>
    <div class="tiles">${P.TOPICS.map(t=>{ const p=prog(t.id); return `<button class="tile" type="button" data-l="${t.id}"><span class="ic">${t.ic}</span><b>${t.n}</b><small>${t.d}</small><span class="pg"><i style="width:${p||0}%"></i></span></button>`; }).join('')}</div>
  </section>`;
  app.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{ const m=b.dataset.mode; if(m==='topic'){ const p=$('#pickT'); p.hidden=!p.hidden; return; } if(m==='mix') startQuiz('mix',mixList()); else startExam(); });
  app.querySelectorAll('#pickT [data-t]').forEach(b=>b.onclick=()=>startQuiz('topic',topicList(b.dataset.t),b.dataset.t));
  app.querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>renderLessonPage(b.dataset.l));
  if(scrollTo){ const el=$('#'+scrollTo); if(el) try{ el.scrollIntoView({block:'start'}); }catch(e){} } else window.scrollTo(0,0);
}

/* ================= LÁTKA ================= */
function lessonHTML(tid){ const T=P.TOPICS[P.TI[tid]], l=P.L[tid];
  return `<div class="ctitle"><span class="badge" style="font-size:20px">${T.ic}</span><h2>${T.n}</h2></div>${l.rules}${P.W[l.w].html()}
   <div class="walk" id="walk"></div>
   <div class="lnav"><button class="btn hot" type="button" data-train="${tid}">Trénuj túto tému ▶</button></div>`; }
function wireLesson(root,tid){ P.W[P.L[tid].w].wire(root); walkthrough(root.querySelector('#walk'),tid); }
/* „Vyrieš so mnou“: úloha z témy (úroveň 2+) krok za krokom */
function walkthrough(box,tid){ let Q,k;
  const gens=P.G.filter(g=>g.t===tid);
  const fresh=()=>{ const g=pick(gens.filter(x=>x.lv>=2).length?gens.filter(x=>x.lv>=2):gens); Q=makeQ(g); k=0; draw(); };
  const ansTxt=()=>Q.kind==='open'?esc(Q.A):Q.kind==='mc'?Q.opts[Q.a]:Q.opts.filter((o,i)=>Q.ok[i]).join(' · ');
  const draw=()=>{ box.innerHTML=`<div class="wt" style="font:800 15px var(--body);color:var(--hot);text-transform:uppercase;letter-spacing:.06em">🦉 Vyrieš so mnou</div>${passHTML(Q,false)}<div class="wq">${Q.q}</div>${Q.fig?`<div class="fig">${Q.fig}</div>`:''}
    ${Q.kind!=='open'?`<div class="small muted">Možnosti: ${Q.opts.map((o,i)=>`<b>${LET[i]}</b> ${Q.optFigs?'(obrázok)':o}`).join(' · ')}</div>`:''}
    <ol>${Q.ex.slice(0,k).map(s=>`<li>${s}</li>`).join('')}</ol>${k>Q.ex.length?`<div class="out">Odpoveď: <span class="em">${ansTxt()}</span></div>`:''}
    <div class="wctrl">${k<=Q.ex.length?`<button class="btn sm" type="button" data-w="n">${k===0?'Ukáž prvý krok':k===Q.ex.length?'Ukáž odpoveď':'Ďalší krok ▶'}</button>`:''}<button class="btn sm ghost" type="button" data-w="f">Iný príklad</button></div>`;
    box.querySelectorAll('[data-w]').forEach(b=>b.onclick=()=>{ if(b.dataset.w==='n'){ k++; draw(); } else fresh(); }); };
  fresh(); }
function renderLessonPage(tid){
  S=null; clearInterval(TIMER); const i=P.TI[tid], T=P.TOPICS;
  app.innerHTML=`<section class="card pop"><div class="qtop"><span class="tag">Látka ${i+1} / ${T.length}</span><span class="sp"></span><button class="x" type="button" id="home" aria-label="Späť na úvod">✕</button></div>${lessonHTML(tid)}
   <div class="navrow"><button class="btn ghost" type="button" id="lp" ${i?'':'hidden'}>← ${T[i-1]?T[i-1].n:''}</button><span class="sp"></span><button class="btn ghost" type="button" id="ln" ${i<T.length-1?'':'hidden'}>${T[i+1]?T[i+1].n:''} →</button></div></section>`;
  wireLesson(app,tid);
  $('#home').onclick=()=>renderHome('latka');
  const lp=$('#lp'), ln=$('#ln'); if(lp) lp.onclick=()=>renderLessonPage(T[i-1].id); if(ln) ln.onclick=()=>renderLessonPage(T[i+1].id);
  app.querySelector('[data-train]').onclick=()=>startQuiz('topic',topicList(tid),tid);
  window.scrollTo(0,0);
}

/* ================= LÁTKA V OKNE NAD ÚLOHOU ================= */
let ovReturn=null;
function openLesson(tid){
  ovReturn=document.activeElement; ov.hidden=false; document.body.style.overflow='hidden';
  ov.innerHTML=`<div class="wrap"><div class="sheethead"><button class="btn" type="button" id="ovBack">← Späť k úlohe</button></div><section class="card pop">${lessonHTML(tid)}</section><div class="row" style="margin-top:12px"><button class="btn" type="button" id="ovBack2">← Späť k úlohe</button></div></div>`;
  wireLesson(ov,tid);
  const tb=ov.querySelector('[data-train]'); if(tb) tb.remove();
  ov.querySelectorAll('#ovBack,#ovBack2').forEach(b=>b.onclick=closeLesson);
  ov.scrollTop=0; $('#ovBack').focus();
}
function closeLesson(){ if(ov.hidden) return; ov.hidden=true; ov.innerHTML=''; document.body.style.overflow=''; if(ovReturn&&ovReturn.focus) try{ ovReturn.focus(); }catch(e){} }
document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&!ov.hidden) closeLesson(); });

/* ================= TRÉNING (okamžitá spätná väzba) ================= */
function startQuiz(mode,list,tid){ S={mode,list,tid,i:0,pts:0,max:list.reduce((n,q)=>n+q.pts,0),res:[],done:false}; renderQ(); window.scrollTo(0,0); }
/* počiatočná odpoveď podľa druhu (pole pre viacpoložkové druhy, inak undefined) */
function initA(Q){
  if(KIND_VIAC.includes(Q.kind)) return [];
  if(KIND_POLIA.includes(Q.kind)) return Q.polia.map(()=>'');
  if(Q.kind==='match') return Q.lavy.map(()=>null);
  if(Q.kind==='sort') return Q.polozky.map(()=>null);
  if(Q.kind==='order') return [];
  return undefined;
}
/* stabilné poradie zobrazenia pre „order“ (zamiešané, ale deterministické zo seedu) */
function orderDisp(Q){ const n=Q.polozky.length; return Q.seed==null?Q.polozky.map((_,i)=>i):skolaSoSeedom((Q.seed>>>0)^0x9e3779b9,()=>shuffle(Q.polozky.map((_,i)=>i))); }
let _aktivny=null; /* aktívna ľavá položka pri párovaní (match) */
function answerArea(Q,cur,locked){
  if(KIND_PISANA.includes(Q.kind)){ const t=Q.ans.type, ph=Q.ph||(t==='time'?'napr. 16.50':t==='nums'?'napr. 2950 a 3049':t==='num'?'číslo':'tvoja odpoveď');
    return `<div class="open"><input id="inp" type="text" inputmode="${t==='num'||t==='time'?'decimal':'text'}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="${esc(ph)}" value="${esc(cur??'')}" ${locked?'disabled':''}>${Q.ans.unit?`<span class="unit">${Q.ans.unit}</span>`:''}</div>`; }
  if(Q.kind==='fill'){ const a=Array.isArray(cur)?cur:[];
    return `<div class="fill">${Q.polia.map((p,i)=>`${p.pred?`<span class="ft">${p.pred}</span>`:''}<input data-f="${i}" type="text" inputmode="${p.inputmode||'text'}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" value="${esc(a[i]??'')}" aria-label="políčko ${i+1}" ${locked?'disabled':''}>${p.po?`<span class="ft">${p.po}</span>`:''}`).join('')}</div>`; }
  if(Q.kind==='match'){ const a=Array.isArray(cur)?cur:Q.lavy.map(()=>null);
    return `<div class="match"><div class="mcol"><div class="mcap">Zadanie</div>${Q.lavy.map((l,i)=>`<button class="opt mL${_aktivny===i&&!locked?' sel':''}" type="button" data-l="${i}" ${locked?'disabled':''}><span>${l}</span>${a[i]!=null?`<span class="pair">→ ${bezHtml(Q.pravy[a[i]])}</span>`:''}</button>`).join('')}</div><div class="mcol"><div class="mcap">Odpoveď</div>${Q.pravy.map((r,i)=>`<button class="opt mR" type="button" data-r="${i}" ${locked?'disabled':''}><span>${r}</span></button>`).join('')}</div></div>`; }
  if(Q.kind==='sort'){ const a=Array.isArray(cur)?cur:Q.polozky.map(()=>null);
    return `<div class="sortw"><div class="legend">${Q.kat.map((k,ki)=>`<span class="kat k${ki}">${k}</span>`).join('')}</div><div class="opts">${Q.polozky.map((it,i)=>`<button class="opt sItem${a[i]!=null?' k'+a[i]:''}" type="button" data-s="${i}" ${locked?'disabled':''}><span>${it}</span><span class="pair">${a[i]!=null?bezHtml(Q.kat[a[i]]):'ťukni →'}</span></button>`).join('')}</div></div>`; }
  if(Q.kind==='order'){ const a=Array.isArray(cur)?cur:[], disp=orderDisp(Q);
    return `<div class="orderw"><div class="chosen">${a.length?a.map((idx,pos)=>`<span class="oi">${pos+1}. ${bezHtml(Q.polozky[idx])}</span>`).join(''):'<span class="muted">Ťukaj položky v správnom poradí…</span>'}</div><div class="opts">${disp.map(i=>`<button class="opt oItem${a.includes(i)?' used':''}" type="button" data-o="${i}" ${locked||a.includes(i)?'disabled':''}><span>${Q.polozky[i]}</span></button>`).join('')}${a.length&&!locked?`<button class="btn sm ghost" type="button" data-oclear>↶ Vymazať poradie</button>`:''}</div></div>`; }
  const viac=KIND_VIAC.includes(Q.kind);
  return `<div class="opts${Q.optFigs?' figs':''}">${Q.opts.map((o,i)=>{ const sel=viac?(cur||[]).includes(i):cur===i; return `<button class="opt${viac?' multi':''}${sel?' sel':''}" type="button" data-i="${i}" ${locked?'disabled':''}><span class="L">${LET[i]}</span>${Q.optFigs?o:`<span>${o}</span>`}</button>`; }).join('')}</div>`;
}
/* interakcia odpovede pre všetky druhy; getA/setA čítajú a ukladajú odpoveď,
   hotovo() spustí kontrolu (len mc hneď po ťuknutí), priraďovacie druhy prekreslia #ans */
function wireAnswer(Q,getA,setA,hotovo,locked){
  const ans=$('#ans'); if(!ans||locked) return;
  const rew=()=>{ ans.innerHTML=answerArea(Q,getA(),false); wireAnswer(Q,getA,setA,hotovo,false); };
  if(KIND_JEDNA.includes(Q.kind)||KIND_VIAC.includes(Q.kind)){
    ans.querySelectorAll('.opt').forEach(b=>b.onclick=()=>{ const i=+b.dataset.i;
      if(KIND_JEDNA.includes(Q.kind)){ setA(i); if(hotovo) hotovo(); else ans.querySelectorAll('.opt').forEach(x=>x.classList.toggle('sel',x===b)); return; }
      const a=(Array.isArray(getA())?getA():[]).slice(); const k=a.indexOf(i); k<0?a.push(i):a.splice(k,1); setA(a); b.classList.toggle('sel'); });
    return; }
  if(KIND_POLIA.includes(Q.kind)){
    ans.querySelectorAll('input[data-f]').forEach(inp=>inp.oninput=()=>{ const a=(Array.isArray(getA())?getA():Q.polia.map(()=>'')).slice(); a[+inp.dataset.f]=inp.value; setA(a); });
    return; }
  if(Q.kind==='match'){
    ans.querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>{ _aktivny=_aktivny===+b.dataset.l?null:+b.dataset.l; rew(); });
    ans.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{ if(_aktivny==null) return; const a=(Array.isArray(getA())?getA():Q.lavy.map(()=>null)).slice(); a[_aktivny]=+b.dataset.r; _aktivny=null; setA(a); rew(); });
    return; }
  if(Q.kind==='sort'){
    ans.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>{ const i=+b.dataset.s; const a=(Array.isArray(getA())?getA():Q.polozky.map(()=>null)).slice(); a[i]=a[i]==null?0:(a[i]+1>=Q.kat.length?null:a[i]+1); setA(a); rew(); });
    return; }
  if(Q.kind==='order'){
    ans.querySelectorAll('[data-o]').forEach(b=>b.onclick=()=>{ const i=+b.dataset.o; const a=(Array.isArray(getA())?getA():[]).slice(); if(a.includes(i)) return; a.push(i); setA(a); rew(); });
    const cl=ans.querySelector('[data-oclear]'); if(cl) cl.onclick=()=>{ setA([]); rew(); };
    return; }
}
function feedbackHTML(Q,a,ok_){
  let h=`<div class="fb ${ok_?'ok':'no'} pop"><div class="v">${ok_?`✓ ${pick(PRAISE)} +${Q.pts} b`:(a===undefined||a===''||(Array.isArray(a)&&!a.length))?'○ Bez odpovede – tu je postup:':`✗ ${pick(TRY)}`}</div>`;
  if(!ok_){ const nm=nearMiss(Q,a); if(nm) h+=`<div>${nm}</div>`; h+=`<div>Správna odpoveď: <b>${ansShow(Q)}</b></div>`; }
  if(Q.kind==='multi') h+=`<ul class="steps" style="list-style:none;padding-left:0">${Q.opts.map((o,i)=>`<li>${Q.ok[i]?'✅':'❌'} <b>${LET[i]}</b> ${Q.optFigs?'':o}${Q.why[i]?` <span class="muted small">(${Q.why[i]})</span>`:''}</li>`).join('')}</ul>`;
  h+=`<div><b>${P.texty.postup}</b></div><ol class="steps">${Q.ex.map(s=>`<li>${s}</li>`).join('')}</ol></div>`;
  return h;
}
function renderQ(){
  const Q=S.list[S.i], st={a:initA(Q),locked:false,t0:Date.now()}; _aktivny=null;
  /* denná lekcia mieša predmety (návrat k slabým miestam) — predmet podľa úlohy */
  if(S.zmiesane&&(!P||P.id!==Q.predmet)){ P=SKOLA.predmety[Q.predmet]; nastavHlavicku(); }
  const lekcia=S.mode==='lekcia';
  app.innerHTML=`<section class="card q pop">
    <div class="qtop"><span class="tag">${topicTag(Q.topic)}</span>${lekcia?'':`<span class="tag hot">${Q.pts} b</span>`}${Q.opakovanie?'<span class="tag g">↺ Návrat k slabému miestu</span>':''}<span class="sp"></span><span class="count">${lekcia?'úloha ':''}${S.i+1} / ${S.list.length}${lekcia?'':` · ★ ${S.pts}`}</span><button class="x" type="button" id="quit" aria-label="${lekcia?'Prerušiť lekciu':'Ukončiť'}">✕</button></div>
    <div class="bar"><i style="width:${S.i/S.list.length*100}%"></i></div>
    ${passHTML(Q,true)}<div class="qtext">${Q.q}</div>${Q.fig?`<div class="fig">${Q.fig}</div>`:''}
    <div class="kind">${kindHint(Q)}</div>
    <div id="ans">${answerArea(Q,st.a,false)}</div>
    <div id="fb"></div>
    <div class="navrow"><button class="btn lat" type="button" id="lat">📖 Látka</button><span class="sp"></span><button class="btn" type="button" id="chk" ${Q.kind==='mc'?'hidden':''}>Skontrolovať</button><button class="btn hot" type="button" id="next" hidden>${S.i<S.list.length-1?'Ďalej →':lekcia?'Dokončiť lekciu ✓':'Výsledky'}</button></div>
  </section>`;
  $('#quit').onclick=()=>S.spat?S.spat():renderHome(); $('#lat').onclick=()=>openLesson(Q.topic);
  const citajA=()=>KIND_PISANA.includes(Q.kind)?$('#inp').value:KIND_POLIA.includes(Q.kind)?[...$('#ans').querySelectorAll('input[data-f]')].map(x=>x.value):st.a;
  const finish=()=>{ if(st.locked) return; const a=citajA(); if(!answered(Q,a)){ const z=$('#ans'); replay(z,'shake'); return; }
    st.locked=true; const ok_=grade(Q,a), sekundy=Math.max(0,Math.round((Date.now()-st.t0)/1000));
    if(ok_) S.pts+=Q.pts; const p=zapisPokus(Q,a,ok_,sekundy,S.zdroj||'trening'); S.res.push({q:Q,a,ok:ok_,sekundy,odpoved:p.odpoved}); stat(Q.predmet+'.'+Q.topic,ok_);
    if(KIND_PISANA.includes(Q.kind)){ const inp=$('#inp'); inp.disabled=true; inp.classList.add(ok_?'right':'wrong'); }
    else if(KIND_JEDNA.includes(Q.kind)||KIND_VIAC.includes(Q.kind)) app.querySelectorAll('.opt').forEach(b=>{ const i=+b.dataset.i; b.disabled=true; const correct=KIND_JEDNA.includes(Q.kind)?i===Q.a:Q.ok[i]; const chosen=KIND_JEDNA.includes(Q.kind)?a===i:a.includes(i);
      b.classList.remove('sel'); if(correct&&chosen) b.classList.add('right'); else if(chosen) b.classList.add('wrong'); else if(correct) b.classList.add(KIND_VIAC.includes(Q.kind)?'miss':'right'); else b.classList.add('dim'); });
    else { $('#ans').innerHTML=answerArea(Q,a,true); $('#ans').classList.add(ok_?'right':'wrong'); }
    $('#fb').innerHTML=feedbackHTML(Q,a,ok_); $('#chk').hidden=true; const nx=$('#next'); nx.hidden=false; nx.focus({preventScroll:true});
    $('#lat').textContent='📖 Pozri si látku'; try{ $('#fb').scrollIntoView({block:'nearest',behavior:RM()?'auto':'smooth'}); }catch(e){} };
  wireAnswer(Q,()=>st.a,v=>{ st.a=v; },finish,false);
  $('#chk').onclick=finish; $('#next').onclick=()=>{ if(S.i<S.list.length-1){ S.i++; renderQ(); window.scrollTo(0,0); } else if(S.naKonci) S.naKonci(); else renderResults(); };
  const inp=$('#inp'); if(inp){ inp.addEventListener('keydown',e=>{ if(e.key==='Enter'){ e.preventDefault(); if(!st.locked) finish(); else $('#next').click(); } }); if(matchMedia('(hover:hover)').matches) inp.focus({preventScroll:true}); }
}
document.addEventListener('keydown',e=>{ if(e.key!=='Enter'||!ov.hidden||!S||S.mode==='exam') return; const nx=$('#next'); if(nx&&!nx.hidden&&document.activeElement!==nx&&document.activeElement?.id!=='inp'){ e.preventDefault(); nx.click(); } });

/* ================= VÝSLEDKY ================= */
function topicBars(res){ const by={}; res.forEach(r=>{ const b=by[r.q.topic]||(by[r.q.topic]={ok:0,n:0,p:0,m:0}); b.n++; b.m+=r.q.pts; if(r.ok){ b.ok++; b.p+=r.q.pts; } });
  return `<div class="tbars">${Object.entries(by).sort((a,b)=>P.TI[a[0]]-P.TI[b[0]]).map(([t,b])=>`<div class="tbar"><span>${topicTag(t)}</span><span class="bar"><i style="width:${b.p/b.m*100}%"></i></span><span>${b.p}/${b.m} b</span><button class="btn sm lat" type="button" data-lat="${t}">📖</button></div>`).join('')}</div>`; }
function confetti(){ if(RM()) return; const cols=(P&&P.konfety)||['#4a43c9','#d9650f','#f0b429','#1d8f53','#a29cff']; for(let i=0;i<60;i++){ const c=document.createElement('i'); c.className='confetti'; c.style.left=rnd()*100+'vw'; c.style.background=pick(cols); c.style.animationDelay=rnd()*.8+'s'; c.style.animationDuration=1.8+rnd()*1.4+'s'; document.body.appendChild(c); setTimeout(()=>c.remove(),3600); } }
function renderResults(){
  const p=Math.round(S.pts/S.max*100), wrong=S.res.filter(r=>!r.ok);
  app.innerHTML=`<section class="card pop"><div class="res-top">${sova(p>=60?'happy':'oops','mascot')}<div><div class="big">${S.pts} / ${S.max}</div><div class="muted">bodov · ${p} %</div><p style="margin-top:6px">${p>=90?'Výborne, toto ovládaš! 🎉':p>=70?'Veľmi dobre! Pár vecí ešte doladiť.':p>=50?'Dobrý základ. Pozri si látku pri chybách a skús to znova.':'Nevadí, na to je tréning. Prejdi si látku a vyskúšaj znova.'}</p></div></div>
    <h3>Body podľa tém</h3>${topicBars(S.res)}
    ${wrong.length?`<h3>Chyby (${wrong.length})</h3>${wrong.map(r=>`<div class="mist"><div class="h"><span class="tag">${topicTag(r.q.topic)}</span><button class="btn sm lat" type="button" data-lat="${r.q.topic}">📖 Látka</button></div>${r.q.passage?`<div class="small muted">📄 ${esc(r.q.passage.title)}</div>`:''}<div>${r.q.q}</div><div class="small">Tvoja odpoveď: <b>${r.q.kind==='open'?esc(r.a||'–'):r.q.kind==='mc'?LET[r.a]:(r.a||[]).map(i=>LET[i]).join(', ')||'–'}</b> · Správne: <b>${ansShow(r.q)}</b></div></div>`).join('')}`:''}
    <div class="row">${wrong.length?`<button class="btn hot" type="button" id="retry">${P.texty.opakuj}</button>`:''}${S.mode==='topic'?`<button class="btn" type="button" id="again">Ešte raz túto tému</button>`:''}<button class="btn ghost" type="button" id="home2">Domov</button></div></section>`;
  if(p>=80) confetti();
  app.querySelectorAll('[data-lat]').forEach(b=>b.onclick=()=>openLesson(b.dataset.lat));
  const rt=$('#retry'); if(rt) rt.onclick=()=>startQuiz('retry',retryList(S.res));
  const ag=$('#again'); if(ag) ag.onclick=()=>startQuiz('topic',topicList(S.tid),S.tid);
  $('#home2').onclick=()=>renderHome(); window.scrollTo(0,0);
}

/* ================= CVIČNÁ PRIJÍMAČKA NA ČAS ================= */
function startExam(){ const list=examList(), min=P.prijimacka.minut;
  S={mode:'exam',list,i:0,ans:list.map(q=>q.kind==='multi'?[]:undefined),cas:list.map(()=>0),t0:Date.now(),min,end:Date.now()+min*60*1000,done:false,pts:0,max:list.reduce((n,q)=>n+q.pts,0)};
  clearInterval(TIMER); TIMER=setInterval(tick,1000); renderExamQ(); window.scrollTo(0,0); }
function tick(){ if(!S||S.mode!=='exam'||S.done){ clearInterval(TIMER); return; } const left=Math.max(0,S.end-Date.now()); const el=$('#timer');
  if(el){ const m=Math.floor(left/60000), s=Math.floor(left/1000)%60; el.textContent=`${m}:${String(s).padStart(2,'0')}`; el.classList.toggle('low',left<5*60000); }
  if(left<=0){ clearInterval(TIMER); finishExam(true); } }
/* čas na úlohu = súčet chvíľ, keď bola na obrazovke */
function examCas(){ const t=Date.now(); S.cas[S.i]+=t-S.t0; S.t0=t; }
function saveExamAns(){ const Q=S.list[S.i]; if(Q.kind==='open'){ const inp=$('#inp'); if(inp) S.ans[S.i]=inp.value; } }
function renderExamQ(){
  const Q=S.list[S.i], cur=S.ans[S.i];
  app.innerHTML=`<section class="card q">
    <div class="qtop"><span class="tag hot">Úloha ${S.i+1} · ${Q.pts} b</span><span class="sp"></span><span class="timer" id="timer">${S.min}:00</span><button class="x" type="button" id="quit" aria-label="Ukončiť">✕</button></div>
    <div class="qgrid">${S.list.map((q,i)=>`<button type="button" data-g="${i}" class="${answered(q,S.ans[i])?'done':''}${i===S.i?' cur':''}" aria-label="Úloha ${i+1}">${i+1}</button>`).join('')}</div>
    ${passHTML(Q,true)}<div class="qtext">${Q.q}</div>${Q.fig?`<div class="fig">${Q.fig}</div>`:''}
    <div class="kind">${kindHint(Q)}</div>
    <div id="ans">${answerArea(Q,cur,false)}</div>
    <div class="navrow"><button class="btn ghost" type="button" id="prev" ${S.i?'':'disabled'}>← Späť</button><span class="sp"></span>${S.i<S.list.length-1?`<button class="btn" type="button" id="nxt">Ďalej →</button>`:''}<button class="btn hot" type="button" id="sub">Odovzdať test</button></div>
    <div id="conf"></div>
  </section>`;
  tick();
  $('#quit').onclick=()=>{ $('#conf').innerHTML=`<div class="confirm">Naozaj chceš skončiť bez vyhodnotenia? <button class="btn sm" type="button" id="qy">Áno, domov</button><button class="btn sm ghost" type="button" id="qn">Nie</button></div>`; $('#qy').onclick=()=>{ S.done=true; renderHome(); }; $('#qn').onclick=()=>$('#conf').innerHTML=''; };
  app.querySelectorAll('.opt').forEach(b=>b.onclick=()=>{ const i=+b.dataset.i; if(Q.kind==='mc'){ S.ans[S.i]=i; app.querySelectorAll('.opt').forEach(x=>x.classList.toggle('sel',x===b)); } else { const a=S.ans[S.i]; const k=a.indexOf(i); k<0?a.push(i):a.splice(k,1); b.classList.toggle('sel'); }
    const g=app.querySelector(`[data-g="${S.i}"]`); g.classList.toggle('done',answered(Q,S.ans[S.i])); });
  const inp=$('#inp'); if(inp){ inp.oninput=()=>{ S.ans[S.i]=inp.value; app.querySelector(`[data-g="${S.i}"]`).classList.toggle('done',answered(Q,inp.value)); }; inp.addEventListener('keydown',e=>{ if(e.key==='Enter'){ e.preventDefault(); const n=$('#nxt'); if(n) n.click(); } }); }
  const go=i=>{ saveExamAns(); examCas(); S.i=i; renderExamQ(); window.scrollTo(0,0); };
  app.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>go(+b.dataset.g));
  $('#prev').onclick=()=>go(S.i-1); const nx=$('#nxt'); if(nx) nx.onclick=()=>go(S.i+1);
  $('#sub').onclick=()=>{ saveExamAns(); const miss=S.list.filter((q,i)=>!answered(q,S.ans[i])).length;
    $('#conf').innerHTML=`<div class="confirm">${miss?`Nezodpovedala si ${miss} ${pl(miss,'úlohu','úlohy','úloh')}. `:''}Odovzdať test? <button class="btn sm hot" type="button" id="sy">Áno, vyhodnotiť</button><button class="btn sm ghost" type="button" id="sn">Ešte nie</button></div>`;
    $('#sy').onclick=()=>finishExam(false); $('#sn').onclick=()=>$('#conf').innerHTML=''; };
}
function finishExam(timeout){
  if(S.done) return; saveExamAns(); examCas(); S.done=true; clearInterval(TIMER); const used=Math.round((S.min*60*1000-(S.end-Date.now()))/60000);
  S.res=S.list.map((q,i)=>{ const a=S.ans[i], ok_=answered(q,a)&&grade(q,a), sekundy=Math.round(S.cas[i]/1000);
    /* nezodpovedaná úloha nie je pokus — nevie sa, či by ju nevedela */
    const p=answered(q,a)?zapisPokus(q,a,ok_,sekundy,'prijimacka'):null;
    return {q,a,ok:ok_,sekundy,odpoved:p?p.odpoved:''}; });
  S.pts=S.res.reduce((n,r)=>n+(r.ok?r.q.pts:0),0);
  S.res.forEach(r=>stat(r.q.predmet+'.'+r.q.topic,r.ok)); STATS.prijimacky[P.id]={pts:S.pts,max:S.max,d:Date.now()}; saveStats();
  /* S1: prihlásené dieťa — skola_prijimacka_zapis (body raz za týždeň počíta server) */
  if(SKOLA.poPrijimacke) try{ SKOLA.poPrijimacke({predmet:P.id,body:S.pts,max:S.max,trvanie_min:Math.min(300,Math.max(0,used)),
    vysledky:{spravne:S.res.filter(r=>r.ok).length,uloh:S.res.length,cas_vyprsal:!!timeout}}); }catch(e){ console.error('škola: prijímačka do fronty',e); }
  const p=Math.round(S.pts/S.max*100);
  app.innerHTML=`<section class="card pop"><div class="res-top">${sova(p>=60?'happy':'oops','mascot')}<div><div class="big">${S.pts} / ${S.max}</div><div class="muted">bodov · ${p} % · ${timeout?'čas vypršal':`čas ${Math.min(S.min,Math.max(1,used))} min`}</div></div></div>
    <h3>Body podľa tém</h3>${topicBars(S.res)}
    <h3>Všetky úlohy</h3><div class="qgrid">${S.res.map((r,i)=>`<button type="button" class="${r.ok?'ok':'no'}" data-r="${i}">${i+1}</button>`).join('')}</div>
    <div id="rev"></div>
    <div class="row">${S.res.some(r=>!r.ok)?`<button class="btn hot" type="button" id="retry">${P.texty.opakuj}</button>`:''}<button class="btn" type="button" id="newE">Nová cvičná prijímačka</button><button class="btn ghost" type="button" id="home2">Domov</button></div></section>`;
  if(p>=80) confetti();
  const show=i=>{ const r=S.res[i], Q=r.q; app.querySelectorAll('[data-r]').forEach(b=>b.classList.toggle('cur',+b.dataset.r===i));
    $('#rev').innerHTML=`<div class="mist pop"><div class="h"><span class="tag hot">Úloha ${i+1} · ${Q.pts} b</span><span class="tag">${topicTag(Q.topic)}</span><button class="btn sm lat" type="button" data-lat="${Q.topic}">📖 Látka</button></div>${passHTML(Q,false)}<div class="qtext">${Q.q}</div>${Q.fig?`<div class="fig">${Q.fig}</div>`:''}
      ${Q.kind!=='open'?answerArea(Q,r.a,true):''}<div class="small">Tvoja odpoveď: <b>${Q.kind==='open'?esc(r.a||'–'):Q.kind==='mc'?(r.a!==undefined?LET[r.a]:'–'):(r.a||[]).map(k=>LET[k]).join(', ')||'–'}</b></div>${feedbackHTML(Q,r.a,r.ok)}</div>`;
    $('#rev').querySelectorAll('.opt').forEach(b=>{ const k=+b.dataset.i, correct=Q.kind==='mc'?k===Q.a:Q.ok[k], chosen=Q.kind==='mc'?r.a===k:(r.a||[]).includes(k); b.classList.remove('sel'); if(correct&&chosen) b.classList.add('right'); else if(chosen) b.classList.add('wrong'); else if(correct) b.classList.add(Q.kind==='multi'?'miss':'right'); else b.classList.add('dim'); });
    $('#rev').querySelector('[data-lat]').onclick=()=>openLesson(Q.topic); };
  app.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>show(+b.dataset.r));
  app.querySelectorAll('.tbars [data-lat]').forEach(b=>b.onclick=()=>openLesson(b.dataset.lat));
  const first=S.res.findIndex(r=>!r.ok); show(first>=0?first:0);
  const rt=$('#retry'); if(rt) rt.onclick=()=>startQuiz('retry',retryList(S.res));
  $('#newE').onclick=startExam; $('#home2').onclick=()=>renderHome(); window.scrollTo(0,0);
}

/* ================= SMEROVANIE (#mat, #sjl; prázdne = domov) ================= */
async function otvorPredmet(id){
  if(!SKOLA.predmety[id]){ S=null; clearInterval(TIMER); closeLesson(); app.innerHTML=`<section class="card"><p class="muted">Načítavam…</p></section>`; }
  try{ P=await skolaNacitajPredmet(id); renderHome(); }
  catch(e){ console.error(e); P=null; nastavHlavicku();
    app.innerHTML=`<section class="card"><h2>Predmet sa nenačítal</h2><p class="muted">Skontroluj pripojenie na internet a skús to znova.</p><div class="row"><button class="btn" type="button" id="znova">Skúsiť znova</button><a class="btn ghost" href="#">← Predmety</a></div></section>`;
    $('#znova').onclick=()=>otvorPredmet(id); }
}
function smeruj(){
  const id=location.hash.replace(/^#/,'').split('/')[0];
  if(SKOLA_PREDMETY.some(p=>p.id===id)) otvorPredmet(id); else renderDomov();
}
function skolaStart(){
  $('#mascot').innerHTML=sova('happy');
  if(typeof skolaUcetStart==='function') skolaUcetStart();
  addEventListener('hashchange',smeruj);
  addEventListener('beforeinstallprompt',e=>{ e.preventDefault(); INSTAL=e; if(!P&&!S) renderDomov(); });
  addEventListener('appinstalled',()=>{ INSTAL=null; });
  smeruj(); skolaSW();
}
