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

/* ================= úložisko zariadenia (localStorage) ================= */
/* Jediné dve miesta, kde škola siaha na localStorage (stráži test_skola_pwa).
   Kľúče podľa predpony (NAVRH §7.2): štatistika voľného tréningu, offline fronta
   pokusov, „toto zariadenie patrí“, overený PIN (len soľ + SHA-256), posledná
   kópia stavu na offline, komu idú push pripomienky z tohto zariadenia (len
   endpoint a profil — kľúče odberu drží prehliadač). Reláciu 'skola-auth' zapisuje supabase-js sám
   (škola z nej len zisťuje, či je v zariadení prihlásenie).
   Súkromný režim alebo plné úložisko appku nezhodí — vráti null / false. */
const SKOLA_LS=['skola-stats-v1','skola_fronta','skola_zariadenie','skola_pin_','skola_kopia_','skola_push','skola-auth'];
function skolaLsCitaj(k){
  try{ const s=localStorage.getItem(k); return s===null?null:JSON.parse(s); }catch(e){ return null; }
}
function skolaLsUloz(k,v){
  try{ if(v===null||v===undefined) localStorage.removeItem(k); else localStorage.setItem(k,JSON.stringify(v)); return true; }
  catch(e){ console.error('škola: úložisko zariadenia '+k,e); return false; }
}

/* ================= dátumy (deň = Europe/Bratislava, ako skola_den v SQL) ================= */
function skolaDen(d){
  return new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Bratislava',year:'numeric',month:'2-digit',day:'2-digit'}).format(d||new Date());
}
const _skolaD=s=>new Date(s+'T12:00:00Z');
function skolaDatumPosun(s,n){ const x=_skolaD(s); x.setUTCDate(x.getUTCDate()+n); return x.toISOString().slice(0,10); }
function skolaDniMedzi(a,b){ return Math.round((_skolaD(b)-_skolaD(a))/86400000); }
function skolaDenTyzdna(s){ return (_skolaD(s).getUTCDay()+6)%7+1; }            /* 1 = pondelok … 7 = nedeľa */
function skolaPondelok(s){ return skolaDatumPosun(s,1-skolaDenTyzdna(s)); }
function skolaDatumText(s){ const [r,m,d]=String(s).split('-'); return (+d)+'. '+(+m)+'. '+r; }

/* ================= celky (NAVRH §3.1–3.2) ================= */
/* JEDNO pole: poradie celkov oboch predmetov, ich témy (= témy trenažéra) a počet
   lekcií (3–5: Objav, Precvič…, Previerka). Roman ho môže zmeniť tu a nikde inde.
   Id celku = skola_lekcie.celok a skola_celky_stav.celok; nemení sa, keď sa
   celok premenuje (história lekcií ho nesie). Počet celkov predmetu ide do plánu
   (plan.celkov) — server podľa neho dá odznak vsetky-mat / vsetky-sjl. */
const CELKY=[
  {id:'mat.cisla',predmet:'mat',nazov:'Čísla a zaokrúhľovanie',temy:['cisla','zaok'],lekcii:5},
  {id:'mat.os',predmet:'mat',nazov:'Číselná os',temy:['os'],lekcii:3},
  {id:'mat.poradie',predmet:'mat',nazov:'Poradie operácií',temy:['poradie'],lekcii:4},
  {id:'mat.zvysok',predmet:'mat',nazov:'Delenie so zvyškom',temy:['zvysok'],lekcii:3},
  {id:'mat.zlomky',predmet:'mat',nazov:'Časť z celku',temy:['zlomky'],lekcii:4},
  {id:'mat.pasiky',predmet:'mat',nazov:'Slovné úlohy s pásikmi',temy:['pasiky'],lekcii:4},
  {id:'mat.jednotky',predmet:'mat',nazov:'Peniaze a jednotky',temy:['jednotky'],lekcii:4},
  {id:'mat.cas',predmet:'mat',nazov:'Čas',temy:['cas'],lekcii:4},
  {id:'mat.usudok',predmet:'mat',nazov:'Úsudok a pravidelnosti',temy:['usudok'],lekcii:4},
  {id:'mat.kombi',predmet:'mat',nazov:'Koľko možností?',temy:['kombi'],lekcii:5},
  {id:'mat.logika',predmet:'mat',nazov:'Logika a „určite pravdivé“',temy:['logika'],lekcii:5},
  {id:'mat.grafy',predmet:'mat',nazov:'Grafy a tabuľky',temy:['grafy'],lekcii:3},
  {id:'mat.obvod',predmet:'mat',nazov:'Obvod a štvorčeky',temy:['obvod'],lekcii:4},
  {id:'mat.kruh',predmet:'mat',nazov:'Kruh a kružnica',temy:['kruh'],lekcii:3},
  {id:'mat.sumer',predmet:'mat',nazov:'Súmernosť',temy:['sumer'],lekcii:3},
  {id:'mat.telesa',predmet:'mat',nazov:'Telesá a kocky',temy:['telesa'],lekcii:4},
  {id:'sjl.hlasky',predmet:'sjl',nazov:'Hlásky, slabiky, abeceda',temy:['hlasky'],lekcii:3},
  {id:'sjl.vybrane',predmet:'sjl',nazov:'Vybrané slová',temy:['vybrane'],lekcii:5},
  {id:'sjl.koncovky',predmet:'sjl',nazov:'I / Y v koncovkách',temy:['koncovky'],lekcii:4},
  {id:'sjl.spodob',predmet:'sjl',nazov:'Píšeme inak, ako počujeme',temy:['spodob'],lekcii:3},
  {id:'sjl.velke',predmet:'sjl',nazov:'Veľké písmená',temy:['velke'],lekcii:3},
  {id:'sjl.druhy',predmet:'sjl',nazov:'Slovné druhy',temy:['druhy'],lekcii:4},
  {id:'sjl.podst',predmet:'sjl',nazov:'Podstatné mená',temy:['podst'],lekcii:4},
  {id:'sjl.prid',predmet:'sjl',nazov:'Prídavné mená',temy:['prid'],lekcii:3},
  {id:'sjl.zamcis',predmet:'sjl',nazov:'Zámená a číslovky',temy:['zamcis'],lekcii:3},
  {id:'sjl.slovesa',predmet:'sjl',nazov:'Slovesá',temy:['slovesa'],lekcii:3},
  {id:'sjl.zasoba',predmet:'sjl',nazov:'Slovná zásoba',temy:['zasoba'],lekcii:3},
  {id:'sjl.fraz',predmet:'sjl',nazov:'Frazeologizmy a príslovia',temy:['fraz'],lekcii:3},
  {id:'sjl.vety',predmet:'sjl',nazov:'Vety a priama reč',temy:['vety'],lekcii:3},
  {id:'sjl.sloh',predmet:'sjl',nazov:'Sloh',temy:['sloh'],lekcii:3},
  {id:'sjl.lit',predmet:'sjl',nazov:'Literatúra',temy:['lit'],lekcii:3},
  {id:'sjl.citanie',predmet:'sjl',nazov:'Čítanie s porozumením',temy:['citanie'],lekcii:4},
];
/* Záverečné opakovanie (§3.6) nie je celok — jeho lekcie nesú tento celok. */
const SKOLA_OPAKOVANIE={mat:'mat.opakovanie',sjl:'sjl.opakovanie'};
const SKOLA_DRUH_NAZOV={objav:'Objav',precvic:'Precvič',doplnok:'Doplnková lekcia',previerka:'Previerka celku',opakovanie:'Záverečné opakovanie'};
const skolaCelok=id=>CELKY.find(c=>c.id===id)||null;
const skolaCelkyPredmetu=p=>CELKY.filter(c=>c.predmet===p);
function skolaCelokTemy(c){ return c?c.temy.map(t=>c.predmet+'.'+t):[]; }

/* ================= dni lekcií: dnes, dorobiť späť, dopredu (admin_112) ================= */
/* Lekcia sa počíta jednému dňu (skola_lekcie.datum, jedna na deň). Cieľ je aspoň
   jedna denne; navyše sa dá dorobiť zmeškaný deň (najviac okno.spat dní späť, nie
   pred založením profilu) alebo urobiť lekciu na ďalší deň dopredu (najviac
   okno.dopredu dní). Okno posiela server (skola_prehlad.okno) a ten ho aj stráži.
   Obsah lekcie od dňa nezávisí — vždy je to ďalšia lekcia v celku; deň určuje len,
   kam sa lekcia v kalendári a v týždennom cieli započíta.
   Rozrobená = naposledy začatá lekcia, ak nie je hotová; kým je, nová sa nezačína
   (inak by dve lekcie dostali ten istý obsah). Staršia začatá je prekonaná — jej
   deň je voľný a server ho pri dorábaní naplánuje nanovo. */
const SKOLA_OKNO={spat:14,dopredu:7};
function skolaOkno(prehlad){ return (prehlad&&prehlad.okno)||SKOLA_OKNO; }
/* indexy úloh plánu bez odpovede: odpovede (kľúče) sa párujú s úlohami v poradí plánu */
function skolaChybajuceUlohy(ulohy,kluce){
  const ost=new Map(); for(const k of kluce||[]) ost.set(k,(ost.get(k)||0)+1);
  const out=[]; (ulohy||[]).forEach((u,i)=>{ const n=ost.get(u.kluc)||0; if(n>0) ost.set(u.kluc,n-1); else out.push(i); });
  return out;
}
function skolaRozrobena(prehlad){ const r=prehlad&&prehlad.rozrobena; return r&&r.stav==='zacata'?r:null; }
/* najstarší deň, ktorý sa ešte dá dorobiť */
function skolaOknoOd(prehlad,dnes){
  const od=skolaDatumPosun(dnes,-skolaOkno(prehlad).spat), z=prehlad&&prehlad.profil&&prehlad.profil.zalozene;
  const zd=z?skolaDen(new Date(z)):null;
  return zd&&zd>od?zd:od;
}
/* dni obsadené lekciou: hotové a rozrobená (+ dokončené v zariadení, ešte neodoslané) */
function skolaObsadeneDni(prehlad,navyse){
  const s=new Set(navyse||[]), r=skolaRozrobena(prehlad);
  for(const l of (prehlad&&prehlad.lekcie)||[]) if(l.stav==='hotova') s.add(l.datum);
  if(r) s.add(r.datum);
  return s;
}
/* voľné dni späť (zmeškané), od najnovšieho */
function skolaZmeskaneDni(prehlad,dnes,navyse){
  const obs=skolaObsadeneDni(prehlad,navyse), od=skolaOknoOd(prehlad,dnes), out=[];
  for(let d=skolaDatumPosun(dnes,-1);d>=od;d=skolaDatumPosun(d,-1)) if(!obs.has(d)) out.push(d);
  return out;
}
/* deň pre ďalšiu lekciu: smer 'dnes' | 'spat' (najnovší zmeškaný) | 'dopredu' (najbližší voľný) */
function skolaVolnyDen(prehlad,dnes,smer,navyse){
  const obs=skolaObsadeneDni(prehlad,navyse);
  if(smer==='dnes') return obs.has(dnes)?null:dnes;
  if(smer==='spat') return skolaZmeskaneDni(prehlad,dnes,navyse)[0]||null;
  for(let i=1;i<=skolaOkno(prehlad).dopredu;i++){ const d=skolaDatumPosun(dnes,i); if(!obs.has(d)) return d; }
  return null;
}
/* ako bola lekcia urobená voči svojmu dňu: 'vcas' | 'dorobena' | 'vopred' */
function skolaLekciaKedy(l){
  if(!l||!l.koniec) return 'vcas';
  const d=skolaDen(new Date(l.koniec));
  return d>l.datum?'dorobena':d<l.datum?'vopred':'vcas';
}
const SKOLA_DNI_KRATKO=['po','ut','st','št','pi','so','ne'];
function skolaDenKratko(s){ return SKOLA_DNI_KRATKO[skolaDenTyzdna(s)-1]+' '+(+s.slice(8))+'. '+(+s.slice(5,7))+'.'; }

/* ================= plánovač dňa (NAVRH §3.3–3.6, §4.2) ================= */
/* Čistá funkcia: ten istý vstup = ten istý plán (seed profil|deň lekcie, vstupy sa
   triedia). Stav celkov, zručnosti a body počíta SERVER (admin_110) — plánovač
   ich len číta zo skola_prehlad. Výstup je argument skola_lekcia_zacni.

   v = {profil, dnes:'RRRR-MM-DD', datum (deň, ktorému sa lekcia počíta; predvolene dnes),
        prehlad (skola_prehlad), casy:{mat:[s…],sjl:[s…]}
        (sekundy posledných pokusov, najnovšie prvé), gen:[{kluc,predmet,t,lv,k}]} */
const SKOLA_N_PREDVOLENE={mat:7,sjl:9};
function skolaPocetUloh(predmet,casy){
  const s=((casy&&casy[predmet])||[]).filter(x=>Number.isFinite(x)&&x>0).slice(0,30).map(x=>Math.min(x,300));
  if(s.length<10) return SKOLA_N_PREDVOLENE[predmet];
  const priemer=s.reduce((a,b)=>a+b,0)/s.length;
  return Math.max(6,Math.min(10,Math.round(540/priemer)));
}
/* 2. májový týždeň (R10): druhý pondelok mája; po ňom už ten budúci rok */
function skolaPredvolenyDatumSkusky(dnes){
  const rok=+dnes.slice(0,4);
  const dpm=r=>{ const d=r+'-05-01'; return skolaDatumPosun(d,(8-skolaDenTyzdna(d))%7+7); };
  const x=dpm(rok); return x>=dnes?x:dpm(rok+1);
}
/* Stopa predmetu: aktuálny celok a ďalšia lekcia v ňom (§3.1). prah = % v L1,
   pri ktorom sa Precvič L2 preskočí (90, pri skracovaní 80). */
function skolaStopa(predmet,prehlad,prah){
  const celky=skolaCelkyPredmetu(predmet);
  const stav={}; for(const c of (prehlad&&prehlad.celky)||[]) stav[c.celok]=c;
  const hot=((prehlad&&prehlad.lekcie)||[]).filter(l=>l.stav==='hotova'&&l.predmet===predmet);
  let zostava=0, vysledok=null;
  celky.forEach((c,i)=>{
    const cs=stav[c.id];
    if(cs&&(cs.stav==='zvladnuty'||cs.stav==='odlozeny')) return;
    if(vysledok){ zostava+=c.lekcii; return; }
    let druh, poradie;
    if(cs&&cs.previerok>0){ druh=cs.doplnok?'previerka':'doplnok'; poradie=c.lekcii; }
    else{
      const L=hot.filter(l=>l.celok===c.id&&(l.druh==='objav'||l.druh==='precvic'));
      let dalsia=L.length?Math.max(...L.map(l=>l.poradie))+1:1;
      if(dalsia===2&&c.lekcii>=4){
        const l1=L.find(l=>l.poradie===1);
        if(l1&&l1.spolu>0&&l1.spravne*100>=prah*l1.spolu) dalsia=3;
      }
      if(dalsia>=c.lekcii){ druh='previerka'; poradie=c.lekcii; } else { druh=dalsia===1?'objav':'precvic'; poradie=dalsia; }
    }
    zostava+=(druh==='doplnok'?2:c.lekcii-poradie+1);
    vysledok={predmet,celok:c,index:i,druh,poradie};
  });
  return vysledok?{...vysledok,zostava,hotova:false}:{predmet,hotova:true,zostava:0,celok:null};
}
/* Plán do skúšky (§3.5): dostupné = 6 × týždne do (dátum − 14 dní), potrebné = zvyšné lekcie. */
function skolaPlanSkusky(prehlad,dnes,stopy){
  const prof=(prehlad&&prehlad.profil)||{};
  const datum=prof.datum_skusky||skolaPredvolenyDatumSkusky(dnes);
  const tyzdne=Math.max(0,Math.floor(skolaDniMedzi(dnes,skolaDatumPosun(datum,-14))/7));
  const dostupne=6*tyzdne, potrebne=stopy.mat.zostava+stopy.sjl.zostava;
  const stav={}; for(const c of (prehlad&&prehlad.celky)||[]) stav[c.celok]=c;
  const hotovych=CELKY.filter(c=>stav[c.id]&&(stav[c.id].stav==='zvladnuty'||stav[c.id].stav==='odlozeny')).length;
  return {datum,predbezne:!prof.datum_skusky,tyzdne,dostupne,potrebne,rozdiel:dostupne-potrebne,
    skracovanie:dostupne-potrebne<-6,zaverecne:dnes>=skolaDatumPosun(datum,-14)||(stopy.mat.hotova&&stopy.sjl.hotova),
    celokCislo:Math.min(CELKY.length,hotovych+1),celkov:CELKY.length};
}
function _skolaVyber(kand,lv,pouzite,r){
  for(const d of [0,1,-1,2,-2]){ const c=kand.filter(g=>g.lv===lv+d&&!pouzite.has(g.kluc)); if(c.length) return c[Math.floor(r()*c.length)]; }
  const c=kand.filter(g=>!pouzite.has(g.kluc)); if(c.length) return c[Math.floor(r()*c.length)];
  return kand.length?kand[Math.floor(r()*kand.length)]:null;
}
/* Opakovanie slabých miest (§4.2): termín ≤ dnes, mimo aktuálneho celku, box↑ termín↑,
   z rôznych tém. LEN z predmetu lekcie — lekcia slovenčiny nemá úlohy z matematiky
   a naopak (slabé miesta druhého predmetu prídu v jeho lekcii, predmety sa striedajú). */
function skolaSlabeMiesta(prehlad,dnes,mimoTem,predmet,gen,pocet,ajNeskor){
  const zname=new Set(gen.filter(g=>g.predmet===predmet).map(g=>g.kluc));
  const z=((prehlad&&prehlad.zrucnosti)||[]).filter(x=>zname.has(x.kluc)&&!mimoTem.has(x.kluc.split('.').slice(0,2).join('.'))&&(ajNeskor||x.termin<=dnes))
    .slice().sort((a,b)=>(a.box-b.box)||(a.termin<b.termin?-1:a.termin>b.termin?1:0)||(a.kluc<b.kluc?-1:1));
  const out=[], temy=new Set();
  for(const x of z){ const t=x.kluc.split('.').slice(0,2).join('.'); if(temy.has(t)) continue; temy.add(t); out.push(x.kluc); if(out.length>=pocet) break; }
  return out;
}
function skolaPlanDna(v){
  const dnes=v.dnes, datum=v.datum||dnes, prehlad=v.prehlad||{}, gen=(v.gen||[]).slice().sort((a,b)=>a.kluc<b.kluc?-1:1);
  /* seed podľa dňa lekcie: dve lekcie v jeden deň (dnešná a dorobená/dopredu) majú iné úlohy */
  const seed=skolaSeed(v.profil+'|'+datum), r=mulberry32(seed);
  const novySeed=()=>Math.floor(r()*4294967296)>>>0;
  let stopy={mat:skolaStopa('mat',prehlad,90),sjl:skolaStopa('sjl',prehlad,90)};
  const skuska=skolaPlanSkusky(prehlad,dnes,stopy);
  if(skuska.skracovanie) stopy={mat:skolaStopa('mat',prehlad,80),sjl:skolaStopa('sjl',prehlad,80)};
  /* R9: iný predmet než posledná DOKONČENÁ lekcia (podľa času dokončenia, nie dňa
     lekcie ani dňa v týždni) — striedanie platí aj pri dorábaní a lekciách dopredu */
  const kedy=l=>l.koniec||l.datum;
  const hot=(prehlad.lekcie||[]).filter(l=>l.stav==='hotova').slice().sort((a,b)=>kedy(a)<kedy(b)?-1:kedy(a)>kedy(b)?1:0);
  const posl=hot.length?hot[hot.length-1].predmet:null;
  let predmet=posl==='mat'?'sjl':'mat';
  const druhy=predmet==='mat'?'sjl':'mat';
  if(!skuska.zaverecne&&stopy[predmet].hotova&&!stopy[druhy].hotova) predmet=druhy;
  /* voľba dieťaťa (v.predmet): ďalšia lekcia zvoleného predmetu namiesto tej „na rade“;
     striedanie sa potom riadi touto lekciou (R9 pozerá na poslednú dokončenú) */
  const naRade=predmet;
  if((v.predmet==='mat'||v.predmet==='sjl')&&(skuska.zaverecne||!stopy[v.predmet].hotova)) predmet=v.predmet;
  const n=skolaPocetUloh(predmet,v.casy);
  const pouzite=new Set(), ulohy=[];
  const uloha=(g,opak)=>{ pouzite.add(g.kluc); return {kluc:g.kluc,uroven:g.lv,opakovanie:!!opak,seed:novySeed()}; };
  const genPredmetu=gen.filter(g=>g.predmet===predmet);
  let celok, poradie, druh, latka=null;

  if(skuska.zaverecne){
    /* §3.6: 60 % slabé miesta predmetu, 40 % skúškové úlohy úrovne 3 (predmety sa nemiešajú) */
    druh='opakovanie'; celok=SKOLA_OPAKOVANIE[predmet]; poradie=1;
    const nSlabe=Math.ceil(n*0.6);
    let sl=skolaSlabeMiesta(prehlad,dnes,new Set(),predmet,gen,nSlabe,false);
    if(sl.length<nSlabe) sl=sl.concat(skolaSlabeMiesta(prehlad,dnes,new Set(),predmet,gen,nSlabe,true).filter(k=>!sl.includes(k))).slice(0,nSlabe);
    for(const k of sl) ulohy.push(uloha(gen.find(g=>g.kluc===k),true));
    /* skúškové úlohy: úroveň 3 predmetu, každá z inej témy, kým sa dá */
    for(let i=0;ulohy.length<n&&i<40;i++){
      const temyUz=new Set(ulohy.map(u=>u.kluc.split('.')[1]));
      const tri=genPredmetu.filter(x=>x.lv===3&&!pouzite.has(x.kluc));
      const kand=tri.filter(x=>!temyUz.has(x.t)).length?tri.filter(x=>!temyUz.has(x.t)):tri.length?tri:genPredmetu;
      const g=_skolaVyber(kand,3,pouzite,r); if(g) ulohy.push(uloha(g,false)); else break;
    }
  } else {
    const st=stopy[predmet], c=st.celok;
    celok=c.id; poradie=st.poradie; druh=st.druh;
    const temy=new Set(skolaCelokTemy(c)), genCelku=genPredmetu.filter(g=>temy.has(g.predmet+'.'+g.t));
    const nOpak=druh==='previerka'?1:2, nCelok=n-nOpak;
    /* úrovne úloh z celku podľa druhu lekcie */
    const posledPrecvic=druh==='precvic'&&poradie===c.lekcii-1;
    const urovne=Array.from({length:nCelok},(_,i)=>
      druh==='objav'?(i===nCelok-1?2:1):druh==='precvic'?(posledPrecvic&&i>=nCelok/2?3:2):druh==='previerka'?(i%2?3:2):2);
    const temyPole=c.temy;
    /* doplnková lekcia: najprv zručnosti celku, ktoré zlyhali */
    const zlyhane=druh==='doplnok'?((prehlad.zrucnosti||[]).filter(z=>temy.has(z.kluc.split('.').slice(0,2).join('.'))&&(z.nedari||z.box===0))
      .slice().sort((a,b)=>(a.box-b.box)||(a.kluc<b.kluc?-1:1)).map(z=>z.kluc)):[];
    const celkove=[];
    for(let i=0;i<nCelok;i++){
      let g=null;
      const zl=zlyhane.find(k=>!pouzite.has(k)&&genCelku.some(x=>x.kluc===k));
      if(zl) g=genCelku.find(x=>x.kluc===zl);
      else g=_skolaVyber(genCelku.filter(x=>x.t===temyPole[i%temyPole.length]),urovne[i],pouzite,r)||_skolaVyber(genCelku,urovne[i],pouzite,r);
      if(g) celkove.push(uloha(g,false));
    }
    /* ukážka na čítanie v každej 4. lekcii slovenčiny od 6. celku (§3.2) */
    const sjlHotovych=hot.filter(l=>l.predmet==='sjl').length;
    if(predmet==='sjl'&&st.index>=5&&c.id!=='sjl.citanie'&&(sjlHotovych+1)%4===0&&celkove.length){
      const g=_skolaVyber(genPredmetu.filter(x=>x.t==='citanie'),2,pouzite,r);
      if(g){ const u=uloha(g,false); u.ukazka=true; celkove[celkove.length-1]=u; }
    }
    /* návrat k slabým miestam mimo celku; inak udržiavacia úloha zo zvládnutého celku */
    const opak=[];
    for(const k of skolaSlabeMiesta(prehlad,dnes,temy,predmet,gen,nOpak,false)) opak.push(uloha(gen.find(g=>g.kluc===k),true));
    if(opak.length<nOpak){
      const stav={}; for(const x of prehlad.celky||[]) stav[x.celok]=x;
      const zvl=new Set(CELKY.filter(x=>stav[x.id]&&stav[x.id].stav==='zvladnuty').flatMap(skolaCelokTemy));
      const kand=genPredmetu.filter(g=>zvl.has(g.predmet+'.'+g.t)&&!temy.has(g.predmet+'.'+g.t));
      while(opak.length<nOpak&&kand.length){ const g=_skolaVyber(kand,2,pouzite,r); if(!g||pouzite.has(g.kluc)&&opak.some(u=>u.kluc===g.kluc)) break; opak.push(uloha(g,true)); }
      while(opak.length<nOpak){ const g=_skolaVyber(genCelku,urovne[urovne.length-1]||2,pouzite,r); if(!g) break; opak.push(uloha(g,false)); }
    }
    /* poradie: z celku od ľahších, návraty na ~1/3 a ~2/3 (v previerke na koniec) */
    ulohy.push(...celkove);
    if(druh==='previerka') ulohy.push(...opak);
    else opak.forEach((u,i)=>ulohy.splice(Math.min(ulohy.length,Math.round(ulohy.length*(i+1)/(opak.length+1))+i),0,u));
    if(druh==='objav') latka=c.predmet+'.'+c.temy[0];
  }
  const sobota=skolaDenTyzdna(dnes)===6;
  const prij=(prehlad.prijimacky||[]).slice().sort((a,b)=>a.kedy<b.kedy?-1:1);
  const prijimacka=sobota?(prij.length&&prij[prij.length-1].predmet==='mat'?'sjl':'mat'):null;
  return {predmet,naRade,celok,poradie,druh,datum,
    plan:{ulohy,celkov:skolaCelkyPredmetu(predmet).length,seed,n:ulohy.length,latka,verzia:1},
    stopy,skuska,prijimacka};
}
/* Generátory pre plánovač (meta bez funkcií) — oba predmety musia byť načítané. */
function skolaGeneratory(){ return [...SKOLA.gen.values()].map(g=>({kluc:g.kluc,predmet:g.predmet,t:g.t,lv:g.lv,k:g.k})); }

/* ================= server: RPC a offline fronta (NAVRH §7, §8) ================= */
/* SKOLA.sb = klient supabase-js (skola_ucet.js, storageKey 'skola-auth'). Odpoveď
   {data, chyba, siet}: siet = požiadavka neodišla (offline) — fronta ostáva. */
/* Bez siete sa nečaká: supabase-js pred každou požiadavkou obnovuje prepadnutý
   token a bez siete to opakuje desiatky sekúnd. Strop 25 s = výpadok (všetky
   zápisy školy sú idempotentné okrem prijímačky — návrh admin_111). */
const skolaBezSiete=()=>typeof navigator!=='undefined'&&navigator.onLine===false;
async function skolaRpc(nazov,args){
  if(!SKOLA.sb) return {data:null,chyba:'Účet školy nie je načítaný.',siet:true};
  if(skolaBezSiete()) return {data:null,chyba:'Bez internetu.',siet:true};
  let r;
  let strop=null;
  try{ r=await Promise.race([SKOLA.sb.rpc(nazov,args||{}),new Promise(ok=>{ strop=setTimeout(()=>ok({error:{message:'Server neodpovedal do 25 s.'},status:0}),25000); })]); }
  catch(e){ return {data:null,chyba:String(e&&e.message||e),siet:true}; }
  finally{ clearTimeout(strop); }
  if(r.error){ const siet=!r.status||r.status===0; if(!siet) console.error('škola rpc '+nazov,r.error); return {data:null,chyba:r.error.message||'chyba servera',kod:r.error.code||'',siet}; }
  return {data:r.data,chyba:null,siet:false};
}
function skolaUid(){
  try{ if(crypto.randomUUID) return crypto.randomUUID(); }catch(e){}
  const b=crypto.getRandomValues(new Uint8Array(16)); b[6]=b[6]&15|64; b[8]=b[8]&63|128;
  const h=[...b].map(x=>x.toString(16).padStart(2,'0')).join('');
  return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20);
}
/* Fronta (kľúč skola_fronta): pokusy čakajúce na skola_pokusy_zapis, lekcie
   začaté bez siete (klient) alebo čakajúce na dokončenie, cvičné prijímačky,
   odmietnuté pokusy (nezmiznú potichu — ukážu sa) a hlásenia. ucet = komu patrí. */
function skolaFrontaPrazdna(ucet){ return {verzia:1,ucet:ucet||null,pokusy:[],lekcie:[],prijimacky:[],odmietnute:[],hlasenia:[]}; }
function skolaFronta(){
  if(!SKOLA.fronta){ const f=skolaLsCitaj('skola_fronta'); SKOLA.fronta=f&&f.verzia===1&&Array.isArray(f.pokusy)?f:skolaFrontaPrazdna();
    /* nedokončenú lekciu ukáže domov (Dokončiť ▶) — staré hlásenia o nej len mätú */
    if(Array.isArray(SKOLA.fronta.hlasenia)) SKOLA.fronta.hlasenia=SKOLA.fronta.hlasenia.filter(h=>!/nie je dokončená/.test(h.text||'')); }
  return SKOLA.fronta;
}
function skolaFrontaUloz(){ skolaLsUloz('skola_fronta',skolaFronta()); }
function skolaFrontaCaka(profil){ const f=skolaFronta(); return f.pokusy.filter(p=>!profil||p.profil===profil).length; }
/* lekcia = {id} (server) alebo {klient} (bez siete); id dostane klientska po synchronizácii */
function skolaLekciaId(lekcia){
  if(!lekcia) return null; if(lekcia.id) return lekcia.id;
  const L=skolaFronta().lekcie.find(x=>x.klient&&x.klient===lekcia.klient); return L&&L.id||null;
}
function skolaPokusDoFronty(profil,p,lekcia){
  const f=skolaFronta(), id=skolaLekciaId(lekcia);
  const z={profil,uid:skolaUid(),kedy:p.kedy||new Date().toISOString(),lekcia_id:id,zdroj:p.zdroj,kluc:p.kluc,
    uroven:p.uroven??null,druh:p.druh??null,spravne:!!p.spravne,odpoved:String(p.odpoved??'').slice(0,200),sekundy:Math.max(0,Math.min(3600,Math.round(p.sekundy||0))),
    seed:Number.isInteger(p.seed)&&p.seed>=0?p.seed:null};   /* seed + kľúč = presné zadanie (rodič: postup pri chybe) */
  if(p.zdroj==='lekcia'&&!id) z.lekcia_klient=lekcia.klient;
  f.pokusy.push(z); skolaFrontaUloz(); return z;
}
function skolaLekciaDoFronty(L){ const f=skolaFronta(); const i=f.lekcie.findIndex(x=>(L.id&&x.id===L.id)||(L.klient&&x.klient===L.klient));
  if(i>=0) f.lekcie[i]={...f.lekcie[i],...L}; else f.lekcie.push(L); skolaFrontaUloz(); }
function skolaPrijimackaDoFronty(profil,p){ skolaFronta().prijimacky.push({klient:skolaUid(),profil,p}); skolaFrontaUloz(); }
const _skolaPokusServer=z=>({uid:z.uid,kedy:z.kedy,lekcia_id:z.lekcia_id||null,zdroj:z.zdroj,kluc:z.kluc,uroven:z.uroven,druh:z.druh,spravne:z.spravne,odpoved:z.odpoved,sekundy:z.sekundy,seed:z.seed??null});
/* Jedna synchronizácia naraz. Pri výpadku siete skončí a nič nezahodí;
   pri odmietnutí servera presunie pokus do odmietnutých s dôvodom. */
function skolaSynchronizuj(o){
  if(SKOLA.sync) return SKOLA.sync;
  SKOLA.sync=_skolaSynchronizuj(o||{}).finally(()=>{ SKOLA.sync=null; });
  return SKOLA.sync;
}
async function _skolaSynchronizuj(o){
  const f=skolaFronta(), dnes=o.dnes||skolaDen(), vys={zapisane:0,uz_boli:0,odmietnute:0,dokoncene:[],nedokoncene:[],prijimacky:[],siet:false};
  /* fronta patrí účtu, ktorý ju naplnil — po prihlásení iného účtu sa neodošle */
  if(o.ucet){ if(!f.ucet){ f.ucet=o.ucet; skolaFrontaUloz(); } else if(f.ucet!==o.ucet) return {...vys,inyUcet:true}; }
  const stop=()=>{ vys.siet=true; skolaFrontaUloz(); return vys; };
  /* 1. lekcie začaté bez siete: server ich založí na ich deň (aj po polnoci — ako
     dorobenú, kým je deň v okne). Deň mimo okna alebo už hotový na inom zariadení
     = odpovede prídu ako voľný tréning a rodič dostane hlásenie. */
  const doTreningu=(L,preco)=>{
    for(const z of f.pokusy) if(z.lekcia_klient===L.klient){ z.zdroj='trening'; z.lekcia_id=null; delete z.lekcia_klient; }
    f.hlasenia.push({kedy:new Date().toISOString(),profil:L.profil,text:'Lekcia za '+skolaDatumText(L.datum)+' urobená bez internetu sa nezapísala ('+preco+'), preto jej odpovede prišli ako voľný tréning (zručnosti sa započítali, body za lekciu nie).'});
    f.lekcie.splice(f.lekcie.indexOf(L),1);
  };
  for(const L of f.lekcie.filter(x=>!x.id&&x.klient)){
    const r=await skolaRpc('skola_lekcia_zacni',{p_profil:L.profil,p:{...L.zacni,datum:L.datum}});
    if(r.siet) return stop();
    if(r.chyba){
      /* dnešná ostane vo fronte a skúsi sa znova (napr. pri ďalšej synchronizácii) */
      if(L.datum===dnes){ L.chyba=r.chyba; continue; }
      doTreningu(L,r.chyba);
    } else if(r.data.existujuca&&r.data.stav==='hotova') doTreningu(L,'ten deň už má hotovú lekciu z iného zariadenia');
    else {
      L.id=r.data.id;
      for(const z of f.pokusy) if(z.lekcia_klient===L.klient){ z.lekcia_id=L.id; delete z.lekcia_klient; }
    }
    skolaFrontaUloz();
  }
  /* 2. pokusy po profiloch, dávky po 200 */
  for(const profil of [...new Set(f.pokusy.map(z=>z.profil))]){
    for(let kolo=0;kolo<50;kolo++){
      const davka=f.pokusy.filter(z=>z.profil===profil&&!z.lekcia_klient).slice(0,200);
      if(!davka.length) break;
      const r=await skolaRpc('skola_pokusy_zapis',{p_profil:profil,p_pokusy:davka.map(_skolaPokusServer)});
      if(r.siet) return stop();
      const uidy=new Set(davka.map(z=>z.uid));
      if(r.chyba){
        /* celá dávka odmietnutá (napr. zmazaný profil) — nezahodiť, ukázať */
        for(const z of davka) f.odmietnute.push({...z,dovod:r.chyba});
        f.pokusy=f.pokusy.filter(z=>!uidy.has(z.uid)); vys.odmietnute+=davka.length; skolaFrontaUloz(); break;
      }
      const odm=new Map((r.data.odmietnute||[]).map(x=>[x.uid,x.dovod]));
      for(const z of davka) if(odm.has(z.uid)) f.odmietnute.push({...z,dovod:odm.get(z.uid)});
      f.pokusy=f.pokusy.filter(z=>!uidy.has(z.uid));
      vys.zapisane+=r.data.zapisane||0; vys.uz_boli+=r.data.uz_boli||0; vys.odmietnute+=odm.size;
      skolaFrontaUloz();
    }
  }
  /* 3. dokončenie lekcií (body, celok, týždeň počíta server) */
  for(const L of f.lekcie.filter(x=>x.id&&x.dokoncit)){
    if(f.pokusy.some(z=>z.lekcia_id===L.id||(L.klient&&z.lekcia_klient===L.klient))) continue;
    const r=await skolaRpc('skola_lekcia_dokonci',{p_lekcia:L.id});
    if(r.siet) return stop();
    if(r.chyba){
      /* chýbajú úlohy: lekcia ostane rozrobená a domov ponúkne Dokončiť (len chýbajúce úlohy) */
      if(/nie je dokončená/.test(r.chyba)) vys.nedokoncene.push({id:L.id,klient:L.klient||null,profil:L.profil,chyba:r.chyba});
      else f.hlasenia.push({kedy:new Date().toISOString(),profil:L.profil,text:'Lekciu sa nepodarilo dokončiť: '+r.chyba});
    }
    else vys.dokoncene.push({id:L.id,klient:L.klient||null,profil:L.profil,rozpis:r.data});
    f.lekcie.splice(f.lekcie.indexOf(L),1); skolaFrontaUloz();
  }
  /* 4. cvičné prijímačky */
  for(const P_ of f.prijimacky.slice()){
    const r=await skolaRpc('skola_prijimacka_zapis',{p_profil:P_.profil,p:P_.p});
    if(r.siet) return stop();
    if(r.chyba) f.hlasenia.push({kedy:new Date().toISOString(),profil:P_.profil,text:'Cvičná prijímačka sa nezapísala: '+r.chyba});
    else vys.prijimacky.push({profil:P_.profil,klient:P_.klient,vysledok:r.data});
    f.prijimacky.splice(f.prijimacky.indexOf(P_),1); skolaFrontaUloz();
  }
  skolaFrontaUloz();
  return vys;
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
