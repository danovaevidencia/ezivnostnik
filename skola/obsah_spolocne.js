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

/* ================= SEZÓNA: v decembri vianočný motív ================= */
/* Deň podľa Bratislavy (jadro). data-sezona na <html> zapína štýly v index.html:
   girlanda nad hlavičkou a sneh za kartami (pri zníženom pohybe nepadá). Sova má
   vianočnú čiapku, konfety vianočné farby, domov dieťaťa odpočítava do Štedrého dňa.
   Sneh berie Math.random — prúd relácie (rnd, ?seed=) ostane nedotknutý. */
function skolaSezona(den){ return String(den||skolaDen()).slice(5,7)==='12'?'vianoce':''; }
const jeVianoce=()=>document.documentElement.dataset.sezona==='vianoce';
function skolaSezonaZapni(){
  const s=skolaSezona();
  document.documentElement.dataset.sezona=s;
  if(s!=='vianoce'||RM()||document.querySelector('.sneh')) return;
  const r=(a,b)=>(a+Math.random()*(b-a)).toFixed(1);
  let h=''; for(let i=0;i<26;i++){ const v=r(3,7.5); h+=`<i style="left:${r(0,100)}%;width:${v}px;height:${v}px;opacity:${r(.45,1)};animation-duration:${r(11,22)}s;animation-delay:-${r(0,22)}s"></i>`; }
  document.body.insertAdjacentHTML('afterbegin',`<div class="sneh" aria-hidden="true">${h}</div>`);
}
/* riadok na domove dieťaťa v decembri */
function skolaSviatok(dnes){
  if(skolaSezona(dnes)!=='vianoce') return '';
  const d=+String(dnes).slice(8,10);
  if(d<23){ const n=24-d; return `🎄 Do Štedrého dňa ${pl(n,'zostáva','zostávajú','zostáva')} ${n} ${pl(n,'deň','dni','dní')}.`; }
  if(d===23) return '🎄 Zajtra je Štedrý deň!';
  if(d===24) return '🎄 Veselé Vianoce!';
  if(d<=26) return '🎄 Krásne sviatky!';
  if(d<=30) return '⛄ Pekné vianočné prázdniny!';
  return '🎆 Šťastný nový rok!';
}

/* ================= Sova Sofia ================= */
function sova(mood,cls){
  const oops=mood==='oops';
  /* v decembri vianočná čiapka namiesto promočnej */
  const ciapka=jeVianoce()?'<path d="M37 27 C37 11 50 2 65 3 C80 4 93 13 99 28 L92 31 C88 22 83 17 78 16 C81 20 83 24 83 27 Z" fill="#d62f3a"/><path d="M65 3 C80 4 93 13 99 28 L95 29.5 C90 18 80 9 66 7 Z" fill="#b3202b" opacity=".55"/><rect x="32" y="23" width="56" height="12" rx="6" fill="#fff" stroke="#d9d4ea" stroke-width="1.2"/><path d="M36 31 h48" stroke="#e6e3f2" stroke-width="2.4" stroke-linecap="round"/><circle cx="98" cy="31" r="6.5" fill="#fff" stroke="#d9d4ea" stroke-width="1.2"/><circle cx="96" cy="29" r="2.2" fill="#f1eff8"/><path d="M40 27 q-7 -6 -12 -1 q5 .5 4.5 5 q4 -3.5 7.5 -4z M42 27 q2 -8 9 -8 q-2 4 1 7 q-5 -1 -10 1z" fill="#1d8f53"/><circle cx="41" cy="25.5" r="2.3" fill="#d62f3a"/><circle cx="44.5" cy="27.5" r="2.3" fill="#e8434e"/><circle cx="40.5" cy="29.5" r="2.1" fill="#c22631"/>'
    :'<path d="M38 22 L60 12 L82 22 L60 30 Z" fill="#1b2140"/><path d="M60 22 v10" stroke="#1b2140" stroke-width="3"/><path d="M80 22 v12" stroke="#f0a020" stroke-width="2.4"/><circle cx="80" cy="36" r="3" fill="#f0a020"/>';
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
   ${ciapka}
   <path d="M46 114 l-4 6 M52 115 v6 M68 115 v6 M74 114 l4 6" stroke="#f0a020" stroke-width="3" stroke-linecap="round"/>
  </g></svg>`;
}

/* ================= ŠTATISTIKY voľného tréningu (len v tomto prehliadači) ================= */
/* kľúč skola-stats-v1 (úložisko zariadenia cez skolaLsCitaj/skolaLsUloz v jadre); téma = "predmet.tema" */
const SKEY='skola-stats-v1';
let STATS={temy:{},prijimacky:{}};
{ const s=skolaLsCitaj(SKEY); if(s&&s.temy) STATS={temy:s.temy,prijimacky:s.prijimacky||{}}; }
const saveStats=()=>{ skolaLsUloz(SKEY,STATS); };
const stat=(tema,ok_)=>{ if(SKOLA.nahlad) return;   /* náhľad rodiča nič nezapisuje */
  const s=STATS.temy[tema]||(STATS.temy[tema]={ok:0,n:0}); s.n++; if(ok_) s.ok++; saveStats(); };

/* ================= POKUS (do pamäte; prihlásené dieťa aj do offline fronty) ================= */
/* odpoveď tak, ako ju uvidí rodič v „Kde sa nedarí“ (S2): písmeno aj text možnosti */
function odpovedText(Q,a){
  let t='';
  if(Q.kind==='open') t=String(a??'').trim();
  else if(Q.kind==='mc') t=a===undefined||a===null?'':LET[a]+(Q.optFigs?'':') '+bezHtml(Q.opts[a]));
  else t=(Array.isArray(a)?[...a].sort((x,y)=>x-y):[]).map(i=>LET[i]+(Q.optFigs?'':') '+bezHtml(Q.opts[i]))).join(' · ');
  return t.slice(0,200);
}
/* pomoc = dieťa si pred odpoveďou otvorilo postup na tomto príklade: pokus ide ako nesprávny
   (zručnosť sa vráti medzi slabé miesta a príde znova), v odpovedi je to vidno rodičovi */
function zapisPokus(Q,a,ok_,sekundy,zdroj,pomoc){
  const p={kedy:new Date().toISOString(),zdroj,predmet:Q.predmet,tema:Q.topic,kluc:Q.kluc,uroven:Q.lv,druh:Q.kind,
    spravne:!!ok_&&!pomoc,odpoved:((pomoc?'s postupom: ':'')+odpovedText(Q,a)).slice(0,200),sekundy,seed:Q.seed??null,pomoc:!!pomoc};
  SKOLA.pokusy.push(p);
  /* S1: účet školy (skola_ucet.js) zapíše pokus prihláseného dieťaťa do fronty */
  if(SKOLA.poPokuse) try{ SKOLA.poPokuse(p,S); }catch(e){ console.error('škola: pokus do fronty',e); }
  return p;
}

/* ================= ZOSTAVENIE ÚLOH ================= */
let P=null;   /* otvorený predmet (obsah_*.js po načítaní) */
const PTS={mc:2,multi:3,open:2};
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
  if(t==='nums'){ const n=parseNums(val); if(n.length===Q.ans.v.length&&n.every((x,i)=>x===Q.ans.v[i])) return true;
    /* celé čísla oddelené čiarkou bez medzery („1500,2499“) nie sú jedno desatinné číslo */
    if(!Q.ans.v.every(Number.isInteger)) return false;
    const c=(String(val).replace(/(\d)[\s\u00a0](?=\d{3}\b)/g,'$1').match(/\d+/g)||[]).map(Number);
    return c.length===Q.ans.v.length&&c.every((x,i)=>x===Q.ans.v[i]); }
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
function grade(Q,a){ if(Q.kind==='mc') return a===Q.a; if(Q.kind==='multi') return Array.isArray(a)&&Q.ok.every((o,i)=>o===a.includes(i)); return a!==undefined&&a!==null&&String(a).trim()!==''&&checkOpen(Q,a); }
const answered=(Q,a)=>Q.kind==='mc'?a!==undefined&&a!==null:Q.kind==='multi'?Array.isArray(a)&&a.length>0:a!==undefined&&String(a).trim()!=='';
const ansShow=Q=>Q.kind==='open'?Q.A:Q.kind==='mc'?(Q.optFigs?`možnosť ${LET[Q.a]}`:`${LET[Q.a]}) ${Q.opts[Q.a]}`):Q.opts.map((o,i)=>Q.ok[i]?`${LET[i]}`:null).filter(Boolean).join(', ');
const kindHint=Q=>Q.kind==='mc'?'Jedna správna odpoveď · 2 body':Q.kind==='multi'?'Označ <b>všetky</b> správne možnosti (môže ich byť 1 až 4) · 3 body len za úplne správnu odpoveď':P.texty.otvorena;
const passHTML=(Q,open)=>Q.passage?`<details class="ukazka"${open?' open':''}><summary>📄 Ukážka – ${Q.passage.typ}: ${esc(Q.passage.title)}</summary><div class="utext">${Q.passage.html}</div></details>`:'';

/* ================= NÁZOV TÉMY / TYPU ÚLOHY (z registra predmetu) ================= */
/* jeden zdroj názvu — volá ho náhľad rodiča (Chyby, Kde sa nedarí, body) aj pracovný list */
function skolaTemaNazov(predmet,tema){ const P_=SKOLA.predmety[predmet]; const T=P_&&P_.TOPICS[P_.TI[tema]]; return T?T.ic+' '+T.n:tema; }
function skolaTypUlohy(kluc){ const s=String(kluc).split('.')[2]||''; return s.charAt(0).toUpperCase()+s.slice(1).replace(/_/g,' '); }

/* ================= PRACOVNÝ LIST Z CHÝB (model → zapisovač) =================
   Univerzálna tlačová funkcia appky. Z nesprávnych úloh dieťaťa (výstup
   skolaChybyNacitaj: {kluc, druh, u:{Q}}) poskladá tlačový hárok: zoskupí chyby
   podľa typu (kľúča) a ku každému dá VZOR = tá istá úloha vyriešená s postupom
   (Q.ex) + CVIČNÚ úlohu rovnakého typu s novými číslami (makeQ, nový seed).
   Model je čistý (len skolaGen/makeQ), zapisovač spraví farebný A4 dokument;
   samotnú tlač robí skolaTlacDokument (skola_ucet.js). */
function skolaPracovnyListModel(chyby,o){
  o=o||{}; const max=o.max||12;
  const videne=new Set(), polozky=[]; let bezZadania=0, nadlimit=0;
  for(const x of (chyby||[])){
    if(videne.has(x.kluc)) continue;
    const g=skolaGen(x.kluc); if(!g) continue;
    videne.add(x.kluc);
    if(!(x.u&&x.u.Q)){ bezZadania++; continue; }        /* staršie bez seedu: zadanie sa nedá obnoviť */
    if(polozky.length>=max){ nadlimit++; continue; }
    let cvic=null;
    try{ cvic=makeQ(g,x.druh==='mc'&&g.k==='open'?'mc':undefined); }
    catch(e){ console.error('škola: cvičná úloha '+x.kluc,e); continue; }
    const pr=String(x.kluc).split('.')[0], tm=String(x.kluc).split('.')[1];
    polozky.push({kluc:x.kluc,tema:skolaTemaNazov(pr,tm),typ:skolaTypUlohy(x.kluc),vzor:x.u.Q,cvic});
  }
  return {polozky,bezZadania,nadlimit};
}
/* jedna úloha do hárku: riesene=true → vzor s postupom; false → prázdne na vypracovanie */
function skolaPlUloha(Q,riesene){
  const zad=passHTML(Q,true)+`<div class="pl-q">${Q.q}</div>`+(Q.fig?`<div class="pl-fig">${Q.fig}</div>`:'');
  let telo='';
  if(Q.kind==='open'){
    telo=riesene?'':`<div class="pl-odp"><span>Odpoveď:</span><span class="pl-line"></span></div>`;
  }else{
    telo=`<ol class="pl-moz${Q.optFigs?' figs':''}">`+Q.opts.map((op,i)=>{
      const spr=Q.kind==='mc'?i===Q.a:Q.ok[i];
      const zn=riesene&&spr?'<span class="pl-ok">✓</span>':'<span class="pl-dot"></span>';
      const why=riesene&&Q.kind==='multi'&&Q.why&&Q.why[i]?` <span class="pl-why">(${Q.why[i]})</span>`:'';
      return `<li class="${riesene&&spr?'pl-spr':''}">${zn}<b>${LET[i]}</b>${Q.optFigs?op:`<span>${op}</span>`}${why}</li>`;
    }).join('')+`</ol>`;
    if(!riesene&&Q.kind==='multi') telo+=`<div class="pl-hint">Označ všetky správne možnosti.</div>`;
  }
  let ries='';
  if(riesene) ries=`<div class="pl-vysl">Správne: <b>${ansShow(Q)}</b></div>`
    +(Q.ex&&Q.ex.length?`<div class="pl-postup"><div class="pl-ph">🪜 Postup</div><ol>`+Q.ex.map(s=>`<li>${s}</li>`).join('')+`</ol></div>`:'');
  return zad+telo+ries;
}
/* zapisovač: {titul, telo, styl} pre skolaTlacDokument */
function skolaPracovnyListHtml(model,meta){
  meta=meta||{};
  const hlava=`<header class="pl-head"><div class="pl-brand">🦉 <b>e<span>Škola</span></b></div>`
    +`<div class="pl-meta">Pracovný list z chýb${meta.meno?' · '+esc(meta.meno):''}${meta.datum?' · '+esc(meta.datum):''}</div></header>`;
  const uvod=`<p class="pl-uvod">Pri každom type úlohy je najprv <b>① vzor s postupom</b> (ako sa to rieši) a potom <b>② cvičná úloha</b> s inými číslami. Správne výsledky cvičných úloh sú v <b>kľúči na konci</b> — zakry si ho, kým úlohy nevyriešiš.</p>`;
  const sekcie=model.polozky.map((p,i)=>`<section class="pl-sek">`
    +`<div class="pl-tit"><span class="pl-tema">${esc(p.tema)}</span><span class="pl-typ">${esc(p.typ)}</span></div>`
    +`<div class="pl-vzor"><div class="pl-lbl">① Vzor — ako na to</div>${skolaPlUloha(p.vzor,true)}</div>`
    +`<div class="pl-cvic"><div class="pl-lbl">② Úloha ${i+1} — vyrieš sám/sama</div>${skolaPlUloha(p.cvic,false)}</div>`
    +`</section>`).join('');
  const kluc=`<section class="pl-kluc"><div class="pl-strih">✂ — — — — —  zakry, kým nevyriešiš  — — — — —</div>`
    +`<div class="pl-kh">🔑 Kľúč — riešenia cvičných úloh</div><ol class="pl-kl">`
    +model.polozky.map((p,i)=>`<li><b>Úloha ${i+1}</b> <span class="pl-kt">(${esc(p.typ)})</span>: ${ansShow(p.cvic)}</li>`).join('')
    +`</ol></section>`;
  return {titul:'Pracovný list z chýb'+(meta.meno?' — '+meta.meno:''),telo:hlava+uvod+sekcie+kluc,styl:SKOLA_PL_CSS};
}
const SKOLA_PL_CSS=`
.pl-head{display:flex;align-items:baseline;gap:12px;flex-wrap:wrap;border-bottom:3px solid #5b4bd6;padding-bottom:8px;margin-bottom:10px}
.pl-brand{font-size:22px;font-weight:800;color:#5b4bd6}.pl-brand span{color:#e0484d}
.pl-meta{font-size:14px;color:#6b6480;font-weight:600}
.pl-uvod{font-size:13px;color:#403a57;background:#f3f1fe;border-radius:10px;padding:8px 12px;margin:0 0 14px}
.pl-sek{break-inside:avoid;margin:0 0 15px;border:1.5px solid #e6e2f5;border-radius:14px;overflow:hidden}
.pl-tit{display:flex;align-items:center;gap:10px;flex-wrap:wrap;background:#efeafe;padding:7px 12px;border-bottom:1px solid #e6e2f5}
.pl-tema{background:#5b4bd6;color:#fff;border-radius:999px;padding:2px 10px;font-size:12px;font-weight:700}
.pl-typ{font-weight:800;color:#2b2550;font-size:14px}
.pl-vzor,.pl-cvic{padding:10px 14px;break-inside:avoid}
.pl-vzor{background:#f6f4ff;border-left:5px solid #7c6cf0}
.pl-cvic{background:#eef5ff;border-left:5px solid #3a86e0}
.pl-lbl{font-weight:800;font-size:13px;color:#4a3fb0;margin-bottom:6px}.pl-cvic .pl-lbl{color:#1d5fb0}
.pl-q{font-size:15px;margin-bottom:6px}
.pl-fig{background:#fff;border:1.5px solid #e3e0d6;border-radius:12px;padding:8px;margin:6px 0;display:flex;justify-content:center;overflow:hidden}
.pl-fig svg{max-width:100%;height:auto}.pl-fig table{border-collapse:collapse}.pl-fig td,.pl-fig th{border:1px solid #cfc9e6;padding:3px 8px}
.pl-moz{list-style:none;margin:6px 0 0;padding:0;display:grid;gap:5px}
.pl-moz li{display:flex;align-items:center;gap:7px;border:1.5px solid #d9d4ee;border-radius:10px;padding:5px 9px;background:#fff}
.pl-moz.figs li{flex-wrap:wrap}.pl-moz svg{max-width:130px;height:auto}
.pl-spr{border-color:#1f9d55 !important;background:#eafaf0 !important}
.pl-ok{color:#1f9d55;font-weight:800}
.pl-dot{display:inline-block;width:14px;height:14px;border:2px solid #b9b2d8;border-radius:50%;flex:0 0 auto}
.pl-why{color:#6b6480;font-size:12px}.pl-hint{font-size:12px;color:#6b6480;margin-top:5px}
.pl-odp{display:flex;align-items:flex-end;gap:8px;margin-top:10px}.pl-odp span:first-child{font-weight:700;color:#4a3fb0}
.pl-line{flex:1;border-bottom:2px dotted #8a83a8;height:20px}
.pl-vysl{margin-top:8px;color:#1f7a44;font-size:14px}
.pl-postup{margin-top:8px;background:#fff;border:1.5px dashed #c9c2ea;border-radius:10px;padding:8px 12px}
.pl-ph{font-weight:800;color:#5b4bd6;font-size:13px;margin-bottom:4px}
.pl-postup ol{margin:0;padding-left:20px}.pl-postup li{margin:3px 0;font-size:13px}
.pl-kluc{margin-top:18px}
.pl-strih{text-align:center;color:#9a93b4;font-size:12px;letter-spacing:1px;margin-bottom:8px}
.pl-kh{font-weight:800;color:#b26a00;font-size:15px;margin-bottom:6px}
.pl-kl{margin:0;padding:10px 12px 10px 30px;background:#fff7e6;border:1.5px solid #f0c674;border-radius:12px}
.pl-kl li{margin:4px 0;font-size:13px}.pl-kt{color:#8a7a50;font-size:12px}
.em{color:#e0484d;font-weight:600}.small{font-size:12.5px}
.rule{border-left:5px solid #7c6cf0;background:#f3f1fe;border-radius:10px;padding:8px 12px;margin:6px 0}
.rule.hot{border-color:#e0484d;background:#fdeceb}.rule.g{border-color:#1f9d55;background:#eafaf0}
.note{background:#f4f2fb;border-radius:10px;padding:8px 12px;margin:6px 0}
.ukazka{border:2px solid #d9d4ee;border-radius:12px;margin:6px 0}.ukazka>summary{padding:8px 12px;font-weight:800;color:#5b4bd6}
.utext{padding:0 14px 12px;display:flex;flex-direction:column;gap:6px}.utext .verse{white-space:pre-line}
.utext table{border-collapse:collapse}.utext td,.utext th{border:1.5px solid #d9d4ee;padding:4px 8px}
`;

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
function answerArea(Q,cur,locked){
  if(Q.kind==='open'){ const t=Q.ans.type, ph=Q.ph||(t==='time'?'napr. 16.50':t==='nums'?'napr. 2950 a 3049':'tvoja odpoveď');
    return `<div class="open"><input id="inp" type="text" inputmode="${t==='num'||t==='time'?'decimal':'text'}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="${esc(ph)}" value="${esc(cur??'')}" ${locked?'disabled':''}>${Q.ans.unit?`<span class="unit">${Q.ans.unit}</span>`:''}</div>`; }
  const multi=Q.kind==='multi';
  return `<div class="opts${Q.optFigs?' figs':''}">${Q.opts.map((o,i)=>{ const sel=multi?(cur||[]).includes(i):cur===i; return `<button class="opt${multi?' multi':''}${sel?' sel':''}" type="button" data-i="${i}" ${locked?'disabled':''}><span class="L">${LET[i]}</span>${Q.optFigs?o:`<span>${o}</span>`}</button>`; }).join('')}</div>`;
}
function feedbackHTML(Q,a,ok_,pomoc){
  let h=`<div class="fb ${ok_?'ok':'no'} pop"><div class="v">${ok_&&pomoc?'✓ Správne — s postupom 👍':ok_?`✓ ${pick(PRAISE)} +${Q.pts} b`:(a===undefined||a===''||(Array.isArray(a)&&!a.length))?'○ Bez odpovede – tu je postup:':`✗ ${pick(TRY)}`}</div>`;
  if(ok_&&pomoc) h+=`<div class="small">S postupom sa body za úlohu nerátajú. Podobnú úlohu ti čoskoro dám znova — skús ju potom bez postupu.</div>`;
  if(!ok_){ const nm=nearMiss(Q,a); if(nm) h+=`<div>${nm}</div>`; h+=`<div>Správna odpoveď: <b>${ansShow(Q)}</b></div>`; }
  if(Q.kind==='multi') h+=`<ul class="steps" style="list-style:none;padding-left:0">${Q.opts.map((o,i)=>`<li>${Q.ok[i]?'✅':'❌'} <b>${LET[i]}</b> ${Q.optFigs?'':o}${Q.why[i]?` <span class="muted small">(${Q.why[i]})</span>`:''}</li>`).join('')}</ul>`;
  h+=`<div><b>${P.texty.postup}</b></div><ol class="steps">${Q.ex.map(s=>`<li>${s}</li>`).join('')}</ol></div>`;
  return h;
}
function renderQ(){
  const Q=S.list[S.i], st={a:Q.kind==='multi'?[]:undefined,locked:false,t0:Date.now()};
  /* denná lekcia mieša predmety (návrat k slabým miestam) — predmet podľa úlohy */
  if(S.zmiesane&&(!P||P.id!==Q.predmet)){ P=SKOLA.predmety[Q.predmet]; nastavHlavicku(); }
  const lekcia=S.mode==='lekcia', uz=S.uz||0;   /* uz = úlohy lekcie hotové skôr (pokračovanie) */
  app.innerHTML=`<section class="card q pop">
    <div class="qtop"><span class="tag">${topicTag(Q.topic)}</span>${lekcia?'':`<span class="tag hot">${Q.pts} b</span>`}${Q.opakovanie?'<span class="tag g">↺ Návrat k slabému miestu</span>':''}<span class="sp"></span><span class="count">${lekcia?'úloha ':''}${uz+S.i+1} / ${uz+S.list.length}${lekcia?'':` · ★ ${S.pts}`}</span><button class="x" type="button" id="quit" aria-label="${lekcia?'Prerušiť lekciu':'Ukončiť'}">✕</button></div>
    <div class="bar"><i style="width:${(uz+S.i)/(uz+S.list.length)*100}%"></i></div>
    ${passHTML(Q,true)}<div class="qtext">${Q.q}</div>${Q.fig?`<div class="fig">${Q.fig}</div>`:''}
    <div class="kind">${kindHint(Q)}</div>
    <div id="ans">${answerArea(Q,st.a,false)}</div>
    <div class="kroky" id="kroky" hidden></div>
    <div id="fb"></div>
    <div class="navrow"><button class="btn lat" type="button" id="lat">📖 Látka</button>${(Q.ex||[]).length>=2?`<button class="btn ghost" type="button" id="postup">🪜 Postup</button>`:''}<span class="sp"></span><button class="btn" type="button" id="chk" ${Q.kind==='mc'?'hidden':''}>Skontrolovať</button><button class="btn hot" type="button" id="next" hidden>${S.i<S.list.length-1?'Ďalej →':lekcia?'Dokončiť lekciu ✓':'Výsledky'}</button></div>
  </section>`;
  $('#quit').onclick=()=>S.spat?S.spat():renderHome(); $('#lat').onclick=()=>openLesson(Q.topic);
  /* 🪜 postup na tomto príklade: kroky po jednom, posledný (výsledok) až po odpovedi */
  st.pomoc=0;
  const kroky=()=>{ const kr=$('#kroky'), n=Q.ex.length, k=st.pomoc;
    kr.hidden=false;
    kr.innerHTML=`<div class="kroky-h">🪜 Postup na tomto príklade</div><ol class="steps">${Q.ex.slice(0,k).map(x=>`<li>${x}</li>`).join('')}</ol>
      ${k<n-1?`<button class="btn sm" type="button" id="krok">Ďalší krok ▶</button>`:`<p class="small muted">Posledný krok je výsledok — ${Q.kind==='open'?'dopočítaj ho a napíš':'vyber odpoveď'} už ty ✍️</p>`}`;
    const kb=$('#krok'); if(kb) kb.onclick=()=>{ st.pomoc++; kroky(); };
  };
  const pb=$('#postup'); if(pb) pb.onclick=()=>{ if(st.locked) return; st.pomoc=1; pb.hidden=true; kroky(); try{ $('#kroky').scrollIntoView({block:'nearest',behavior:RM()?'auto':'smooth'}); }catch(e){} };
  const finish=()=>{ if(st.locked) return; const a=Q.kind==='open'?$('#inp').value:st.a; if(!answered(Q,a)){ const z=$('#ans'); replay(z,'shake'); return; }
    st.locked=true; const ok_=grade(Q,a), sekundy=Math.max(0,Math.round((Date.now()-st.t0)/1000)), pomoc=st.pomoc>0, uznane=ok_&&!pomoc;
    if(uznane) S.pts+=Q.pts; const p=zapisPokus(Q,a,ok_,sekundy,S.zdroj||'trening',pomoc); S.res.push({q:Q,a,ok:uznane,pomoc,sekundy,odpoved:p.odpoved}); stat(Q.predmet+'.'+Q.topic,uznane);
    { const kr=$('#kroky'); kr.hidden=true; kr.innerHTML=''; const pb=$('#postup'); if(pb) pb.hidden=true; }
    if(Q.kind==='open'){ const inp=$('#inp'); inp.disabled=true; inp.classList.add(ok_?'right':'wrong'); }
    else app.querySelectorAll('.opt').forEach(b=>{ const i=+b.dataset.i; b.disabled=true; const correct=Q.kind==='mc'?i===Q.a:Q.ok[i]; const chosen=Q.kind==='mc'?a===i:a.includes(i);
      b.classList.remove('sel'); if(correct&&chosen) b.classList.add('right'); else if(chosen) b.classList.add('wrong'); else if(correct) b.classList.add(Q.kind==='multi'?'miss':'right'); else b.classList.add('dim'); });
    $('#fb').innerHTML=feedbackHTML(Q,a,ok_,pomoc); $('#chk').hidden=true; const nx=$('#next'); nx.hidden=false; nx.focus({preventScroll:true});
    $('#lat').textContent='📖 Pozri si látku'; try{ $('#fb').scrollIntoView({block:'nearest',behavior:RM()?'auto':'smooth'}); }catch(e){} };
  app.querySelectorAll('.opt').forEach(b=>b.onclick=()=>{ if(st.locked) return; const i=+b.dataset.i;
    if(Q.kind==='mc'){ st.a=i; finish(); return; }
    const k=st.a.indexOf(i); k<0?st.a.push(i):st.a.splice(k,1); b.classList.toggle('sel'); });
  $('#chk').onclick=finish; $('#next').onclick=()=>{ if(!st.locked) return; /* ďalej až po odpovedi */ if(S.i<S.list.length-1){ S.i++; renderQ(); window.scrollTo(0,0); } else if(S.naKonci) S.naKonci(); else renderResults(); };
  const inp=$('#inp'); if(inp){ inp.addEventListener('keydown',e=>{ if(e.key==='Enter'){ e.preventDefault(); if(!st.locked) finish(); else $('#next').click(); } }); if(matchMedia('(hover:hover)').matches) inp.focus({preventScroll:true}); }
}
document.addEventListener('keydown',e=>{ if(e.key!=='Enter'||!ov.hidden||!S||S.mode==='exam') return; const nx=$('#next'); if(nx&&!nx.hidden&&document.activeElement!==nx&&document.activeElement?.id!=='inp'){ e.preventDefault(); nx.click(); } });

/* ================= VÝSLEDKY ================= */
function topicBars(res){ const by={}; res.forEach(r=>{ const b=by[r.q.topic]||(by[r.q.topic]={ok:0,n:0,p:0,m:0}); b.n++; b.m+=r.q.pts; if(r.ok){ b.ok++; b.p+=r.q.pts; } });
  return `<div class="tbars">${Object.entries(by).sort((a,b)=>P.TI[a[0]]-P.TI[b[0]]).map(([t,b])=>`<div class="tbar"><span>${topicTag(t)}</span><span class="bar"><i style="width:${b.p/b.m*100}%"></i></span><span>${b.p}/${b.m} b</span><button class="btn sm lat" type="button" data-lat="${t}">📖</button></div>`).join('')}</div>`; }
function confetti(){ if(RM()) return; const cols=jeVianoce()?['#d62f3a','#1d8f53','#f0b429','#e8434e','#2fae63','#ffffff']:(P&&P.konfety)||['#4a43c9','#d9650f','#f0b429','#1d8f53','#a29cff']; for(let i=0;i<60;i++){ const c=document.createElement('i'); c.className='confetti'; c.style.left=rnd()*100+'vw'; c.style.background=pick(cols); c.style.animationDelay=rnd()*.8+'s'; c.style.animationDuration=1.8+rnd()*1.4+'s'; document.body.appendChild(c); setTimeout(()=>c.remove(),3600); } }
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
  S.res.forEach(r=>stat(r.q.predmet+'.'+r.q.topic,r.ok)); if(!SKOLA.nahlad){ STATS.prijimacky[P.id]={pts:S.pts,max:S.max,d:Date.now()}; saveStats(); }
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
  skolaSezonaZapni();
  $('#mascot').innerHTML=sova('happy');
  if(typeof skolaUcetStart==='function') skolaUcetStart();
  addEventListener('hashchange',smeruj);
  addEventListener('beforeinstallprompt',e=>{ e.preventDefault(); INSTAL=e; if(!P&&!S) renderDomov(); });
  addEventListener('appinstalled',()=>{ INSTAL=null; });
  smeruj(); skolaSW();
}
