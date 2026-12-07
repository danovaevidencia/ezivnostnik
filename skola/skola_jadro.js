/* Škola so Sofiou — jadro (NAVRH_SKOLA §3.4, §9.1, §10.2).
   Seedovaný generátor náhody, register generátorov so stabilnými kľúčmi,
   lenivé načítanie obsahu predmetu a service worker.

   Pravidlá, ktoré stráži dev/test/test_skola_obsah.js:
   - Obsah (obsah_*.js) nevolá náhodu prehliadača — všetko ide cez rnd() odtiaľto.
     Ten istý seed = tá istá úloha (text, možnosti, odpoveď). Plán lekcie (S2)
     si pamätá kľúč a seed každej úlohy a druhé zariadenie z nich zloží tú istú.
   - mulberry32 a skolaSeed sú ZMRAZENÉ: zmena by zmenila úlohy pod uloženými
     seedmi. Test drží ich prvé hodnoty.
   - Kľúč generátora je identita zručnosti (história pokusov, Leitner v S2):
     predmet.tema.nazov, jedinečný, zamrazený vo vzorke skola_kluce.json. */
'use strict';

/* ================= predmety (pre domov, bez načítania obsahu) ================= */
const SKOLA_PREDMETY=[
  {id:'mat',nazov:'Matematika',ikona:'🔢',popis:'Čísla, slovné úlohy, čas, logika a geometria'},
  {id:'sjl',nazov:'Slovenčina',ikona:'📖',popis:'Pravopis, gramatika, sloh, literatúra a čítanie'},
];

/* ================= náhoda so seedom ================= */
/* mulberry32 — 32-bitový generátor, ten istý seed dá tú istú postupnosť. */
function mulberry32(a){
  return function(){
    a|=0; a=a+0x6D2B79F5|0;
    let t=Math.imul(a^a>>>15,1|a);
    t=t+Math.imul(t^t>>>7,61|t)^t;
    return ((t^t>>>14)>>>0)/4294967296;
  };
}
/* seed z textu (FNV-1a nad UTF-16 jednotkami), napr. skolaSeed(profil+datum) */
function skolaSeed(text){
  const s=String(text); let h=0x811c9dc5;
  for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,0x01000193); }
  return h>>>0;
}
function pociatocnySeed(){
  try{ const q=new URLSearchParams(location.search).get('seed'); if(q!==null&&/^\d+$/.test(q)) return (+q)>>>0; }catch(e){}
  try{ return crypto.getRandomValues(new Uint32Array(1))[0]; }catch(e){}
  return (Date.now()^0x5bd1e995)>>>0;
}
/* prúd relácie: zostavy úloh, hračky v látke, pochvaly; každá úloha má vlastný seed */
let _nahoda=mulberry32(pociatocnySeed());
const rnd=()=>_nahoda();
function skolaRelacia(seed){ _nahoda=mulberry32(seed>>>0); }
function skolaNovySeed(){ return Math.floor(rnd()*4294967296)>>>0; }
/* fn() beží nad vlastným prúdom zo seedu; prúd relácie ostane nedotknutý */
function skolaSoSeedom(seed,fn){
  const pred=_nahoda; _nahoda=mulberry32(seed>>>0);
  try{ return fn(); } finally { _nahoda=pred; }
}
const ri=(a,b)=>a+Math.floor(rnd()*(b-a+1));
const pick=a=>a[Math.floor(rnd()*a.length)];
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
const pickN=(a,n)=>shuffle(a).slice(0,n);

/* ================= register generátorov ================= */
const SKOLA={predmety:{},gen:new Map(),pokusy:[],cakam:{}};
const SKOLA_KLUC=/^(mat|sjl)\.[a-z0-9]+\.[a-z0-9_]+$/;
/* Obsah predmetu sa registruje jedným volaním:
     skolaPredmet('mat', function(J){ const G=J.G, reg=J.reg; …; return {TOPICS, L, W, toMC, …}; });
   reg(tema, uroven, druh, kluc, f) — kľúč je povinný a jedinečný naprieč predmetmi. */
function skolaPredmet(id,def){
  if(SKOLA.predmety[id]) throw new Error('Predmet '+id+' je už zaregistrovaný');
  const G=[];
  const reg=(t,lv,k,kluc,f)=>{
    if(typeof kluc!=='string'||!SKOLA_KLUC.test(kluc)) throw new Error('Neplatný kľúč generátora: '+kluc);
    if(kluc.split('.')[0]!==id) throw new Error('Kľúč '+kluc+' nepatrí predmetu '+id);
    if(SKOLA.gen.has(kluc)) throw new Error('Kľúč '+kluc+' je dvakrát');
    if(typeof f!=='function') throw new Error('Generátor '+kluc+' nemá funkciu');
    const g={t,lv,k,kluc,f,predmet:id,id:G.length}; G.push(g); SKOLA.gen.set(kluc,g); return g;
  };
  const P=def({G,reg})||{};
  P.id=id; P.G=G;
  P.TI=Object.fromEntries((P.TOPICS||[]).map((t,i)=>[t.id,i]));
  for(const g of G) if(!(g.t in P.TI)) throw new Error('Generátor '+g.kluc+' má neznámu tému '+g.t);
  SKOLA.predmety[id]=P;
  const c=SKOLA.cakam[id]; if(c){ delete SKOLA.cakam[id]; c.ok(P); }
  return P;
}
const skolaGen=kluc=>SKOLA.gen.get(kluc)||null;

/* ================= lenivé načítanie obsahu ================= */
function skolaNacitajSkript(subor){
  return new Promise((ok,chyba)=>{
    const e=document.createElement('script');
    e.src=subor+'?v='+encodeURIComponent(SKOLA_VERZIA);
    e.onload=()=>ok(); e.onerror=()=>chyba(new Error('Nepodarilo sa načítať '+subor));
    document.body.appendChild(e);
  });
}
function skolaNacitajPredmet(id){
  if(SKOLA.predmety[id]) return Promise.resolve(SKOLA.predmety[id]);
  if(!SKOLA_PREDMETY.some(p=>p.id===id)) return Promise.reject(new Error('Neznámy predmet '+id));
  if(!SKOLA.cakam[id]){
    let ok,chyba; const pr=new Promise((a,b)=>{ ok=a; chyba=b; });
    SKOLA.cakam[id]={ok,chyba,pr};
    skolaNacitajSkript('obsah_'+id+'.js').catch(e=>{ const c=SKOLA.cakam[id]; delete SKOLA.cakam[id]; if(c) c.chyba(e); });
  }
  return SKOLA.cakam[id].pr;
}

/* ================= service worker (offline po prvom načítaní) ================= */
function skolaSW(){
  if(!('serviceWorker' in navigator)||!/^https?:/.test(location.protocol)) return;
  const malSW=!!navigator.serviceWorker.controller; let obnovene=false;
  navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>r.update()).catch(e=>console.error('skola sw',e));
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
    /* nová verzia sa prevezme až mimo rozpracovanej úlohy alebo prijímačky */
    if(!malSW||obnovene||(typeof S!=='undefined'&&S)) return;
    obnovene=true; location.reload();
  });
}
