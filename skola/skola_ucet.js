/* eŠkola (Škola so Sofiou) — účet, profily, denná lekcia a prehľad rodiča (fázy S1 a S2,
   NAVRH_SKOLA §2, §3, §5, §7). Klasický skript, načítava ho index.html po jadre
   a spoločnom jadre obsahu.

   Pravidlá, ktoré tu platia:
   - Bez prihlásenia sa supabase-js nenačíta vôbec (S0 = voľný tréning a látka).
     Načíta sa až pri prihlásení, pri návrate z odkazu v e-maile alebo keď je
     v zariadení uložená relácia školy ('skola-auth', oddelená od eŽivnostníka).
   - Body, úrovne, celky, odznaky a slabé miesta počíta SERVER (admin_110);
     appka ich len zobrazí. Plán dňa skladá skolaPlanDna (jadro) a ukladá
     skola_lekcia_zacni — druhé zariadenie dostane ten istý.
   - Každá odpoveď prihláseného dieťaťa ide cez offline frontu (skola_fronta);
     odmietnuté sa ukážu, nezmiznú potichu.
   - PIN chráni rozhranie na zdieľanom zariadení, NIE dáta: zariadenie drží
     reláciu rodičovského účtu školy. Žiadny text appky nesmie tvrdiť opak. */
'use strict';

const SKOLA_SB_URL='https://jriuljhmacgvxyrptbme.supabase.co';
const SKOLA_SB_KEY='sb_publishable_dalCd7TaW7PJ40UD8KN86A_cKiIGRdc';
/* presná verzia: service worker ju drží v cache (offline štart prihláseného dieťaťa) */
const SKOLA_SB_LIB='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/dist/umd/supabase.js';
const SKOLA_ADRESA='https://ezivnostnik.eu/skola/';
/* registráciu a nové heslo posiela vlastná edge funkcia (e-maily v dizajne eŠkoly,
   šablóny prihlasovania eŽivnostníka sa nemenia); odkaz z e-mailu = #overenie=…&typ=… */
const SKOLA_UCET_FN=SKOLA_SB_URL+'/functions/v1/skola-ucet';
/* push pripomienky (S3, admin_113): dieťaťu v jeho čase, ak dnešná lekcia nie je hotová;
   rodičovi večer. Posiela edge funkcia skola-push (pg_cron); SKOLA_VAPID je verejný
   kľúč VAPID (súkromný je len vo vault) — musí sa zhodovať, inak push služba odmietne. */
const SKOLA_PUSH_FN=SKOLA_SB_URL+'/functions/v1/skola-push';
const SKOLA_VAPID='BP5oAil8YDd0Aw35P9OMKIN4l-s8FC-MDgvxvox10SHYJxUWP8Tfpq68ai1Vi-X1SolFMlzdZY2Qlw9dna4IWSw';
const SKOLA_AVATARY={sova:'🦉',liska:'🦊',macka:'🐱',pes:'🐶',zajac:'🐰',panda:'🐼',jednorozec:'🦄',lev:'🦁',tucniak:'🐧',zaba:'🐸'};
const SKOLA_BODY_DOVOD={lekcia:'Dokončená lekcia',spravne:'Správne odpovede',vyborne:'Lekcia nad 90 %',zlepsene:'Zlepšené slabé miesto',
  celok:'Zvládnutý celok',tyzden:'Týždenný cieľ 6 lekcií',prijimacka:'Cvičná prijímačka'};
const SKOLA_DNI=['Po','Ut','St','Št','Pi','So','Ne'];

/* stav účtu v pamäti stránky (dáta sú na serveri; kópia na offline v skola_kopia_*) */
const U={nacitava:false,sesia:null,email:'',uid:null,stav:null,offline:false,zar:null,profil:null,rodic:false,
  data:{},obr:null,obrData:null,obnovaHesla:false,hlaska:'',rodicTab:'prehlad',rodicProfil:null,pin:null,pinChyby:{},pinPauza:{}};

const avatar=a=>SKOLA_AVATARY[a]||'🦉';
const skolaDnes=()=>skolaDen();
const skolaProfily=()=>((U.stav&&U.stav.profily)||[]).filter(p=>!p.archiv);
/* skolaTemaNazov / skolaTypUlohy: jediný zdroj je obsah_spolocne.js (volá ich aj pracovný list) */
function skolaOdznakNazov(k){
  if(k.startsWith('celok:')){ const c=skolaCelok(k.slice(6)); return '🏅 '+(c?c.nazov:k.slice(6)); }
  return ({'tyzden-2':'🔥 Séria 2 týždne','tyzden-4':'🔥 Séria 4 týždne','tyzden-8':'🔥 Séria 8 týždňov','bez-chyby':'⭐ Lekcia bez chyby',
    'opravar-10':'🛠️ Opravár (10 zlepšení)','prijimacky-70':'🎓 Prijímačka nad 70 %','vsetky-mat':'🏆 Celá matematika','vsetky-sjl':'🏆 Celá slovenčina'})[k]||k;
}

/* ================= supabase-js až pri potrebe ================= */
let _skolaSbSlub=null;
function skolaSbNacitaj(){
  if(SKOLA.sb) return Promise.resolve(SKOLA.sb);
  if(_skolaSbSlub) return _skolaSbSlub;
  _skolaSbSlub=new Promise((ok,chyba)=>{
    const vytvor=()=>{
      try{
        SKOLA.sb=window.supabase.createClient(SKOLA_SB_URL,SKOLA_SB_KEY,{auth:{storageKey:'skola-auth',persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
        SKOLA.sb.auth.onAuthStateChange((ev,ses)=>setTimeout(()=>skolaPoZmeneRelacie(ev,ses),0));
        ok(SKOLA.sb);
      }catch(e){ chyba(e); }
    };
    if(window.supabase&&window.supabase.createClient) return vytvor();
    const e=document.createElement('script'); e.src=SKOLA_SB_LIB;
    e.onload=vytvor; e.onerror=()=>chyba(new Error('Knižnica účtu sa nenačítala — skontroluj pripojenie na internet.'));
    document.head.appendChild(e);
  });
  _skolaSbSlub.catch(()=>{ _skolaSbSlub=null; });
  return _skolaSbSlub;
}
function skolaPoZmeneRelacie(ev,ses){
  if(ev==='PASSWORD_RECOVERY'){ U.obnovaHesla=U.obnovaHesla||'recovery'; U.obr=null; renderDomov(); return; }
  if(ev==='SIGNED_OUT'){ U.sesia=null; return; }
  if(ses){ U.sesia=ses; U.email=ses.user&&ses.user.email||U.email; U.uid=ses.user&&ses.user.id||U.uid; }
}

/* ================= štart ================= */
function skolaUcetMaRelaciu(){
  const h=location.hash+location.search;
  if(/access_token=|error_description=|type=recovery|[?&]code=/.test(h)) return true;
  return skolaLsCitaj('skola-auth')!==null;
}
/* odkaz z e-mailu eŠkoly: #overenie=<token_hash>&typ=signup|recovery (edge skola-ucet) */
function skolaOdkazZEmailu(){
  const h=new URLSearchParams(location.hash.replace(/^#/,''));
  const token=h.get('overenie')||'', typ=h.get('typ')||'';
  if(!/^[A-Za-z0-9_-]{16,200}$/.test(token)||!/^(signup|recovery)$/.test(typ)) return null;
  return {token,typ};
}
/* Overenie odkazu: token sa z adresy hneď odstráni (nezostane v histórii ani pri
   zdieľaní), po úspechu sa človek ocitne vo formulári hesla — pri registrácii si ho
   nastavuje prvýkrát, pri obnove mení. Neplatný odkaz má vlastnú obrazovku. */
async function skolaOverOdkaz(o){
  try{ history.replaceState(null,'',location.pathname+location.search); }catch(e){}
  U.nacitava=true; U.obr=null; U.odkaz=o;
  if(document.getElementById('app')&&!S) renderDomov();
  try{
    const sb=await skolaSbNacitaj();
    const {data,error}=await sb.auth.verifyOtp({token_hash:o.token,type:o.typ});
    if(error) throw error;
    const ses=data&&data.session;
    if(!ses) throw new Error('Email link is invalid or has expired');
    U.sesia=ses; U.email=ses.user&&ses.user.email||''; U.uid=ses.user&&ses.user.id||null;
    U.obnovaHesla=o.typ; U.odkaz=null; U.hlaska='';
  }catch(e){
    const m=String(e&&e.message||e||'');
    U.obr='odkaz'; U.hlaska=/fetch|network|časový/i.test(m)?'siet':'neplatny';
    if(U.hlaska==='siet') console.error('škola: overenie odkazu',e);
  }
  U.nacitava=false;
  if(!S) renderDomov();
}
function skolaOdkazNeplatny(){
  const siet=U.hlaska==='siet';
  app.innerHTML=`<section class="card pop" id="odkazNeplatny"><div class="ctitle"><span class="badge">${siet?'📶':'⌛'}</span><h2>${siet?'Bez internetu':'Odkaz už neplatí'}</h2></div>
    <p>${siet?'Odkaz z e-mailu sa nedá overiť bez pripojenia. Skús to znova, keď bude internet.'
      :'Odkaz z e-mailu sa dá použiť raz a platí obmedzený čas. Pošli si nový.'}</p>
    <div class="row">${siet&&U.odkaz?`<button class="btn" type="button" id="odkazZnova">Skúsiť znova</button>`
      :`<button class="btn" type="button" data-ucet="registracia">Nový odkaz na potvrdenie</button><button class="btn ghost" type="button" data-ucet="zabudnute">Zabudnuté heslo</button>`}
      <button class="btn ghost" type="button" id="odkazDomov">Domov</button></div></section>`;
  skolaKartaPrihlaseniaZapoj();
  const z=$('#odkazZnova'); if(z) z.onclick=()=>skolaOverOdkaz(U.odkaz);
  $('#odkazDomov').onclick=()=>{ U.obr=null; U.hlaska=''; U.odkaz=null; renderDomov(); };
}
function skolaUcetStart(){
  U.zar=skolaLsCitaj('skola_zariadenie');
  SKOLA.poPokuse=(p,stav)=>{ if(!U.profil||U.rodic||U.nahlad||U.bezUctu||(!U.sesia&&!U.offline)) return; skolaPokusDoFronty(U.profil.id,p,p.zdroj==='lekcia'&&stav?stav.lekcia:null); skolaSyncNaPozadi(1500); };
  SKOLA.poPrijimacke=x=>{ if(!U.profil||U.rodic||U.nahlad||U.bezUctu||(!U.sesia&&!U.offline)) return; skolaPrijimackaDoFronty(U.profil.id,x); skolaSyncNaPozadi(300); };
  addEventListener('online',skolaPoNavrateSiete);
  setInterval(()=>{ if(skolaFronta().pokusy.length||skolaFronta().lekcie.some(l=>l.dokoncit)) skolaSyncNaPozadi(0); },60000);
  /* odkaz z e-mailu môže prísť aj do už otvorenej appky (zmena # bez načítania);
     tento poslucháč beží pred smerovaním jadra, ktoré tak uvidí už čistú adresu */
  addEventListener('hashchange',()=>{ const o=skolaOdkazZEmailu(); if(o) skolaOverOdkaz(o); });
  const odkaz=skolaOdkazZEmailu();
  if(odkaz) skolaOverOdkaz(odkaz);
  else if(skolaUcetMaRelaciu()) skolaUcetNacitaj();
}
/* Bez siete: posledná kópia stavu, ak patrí účtu, ktorého relácia je v zariadení.
   Ráno býva prístupový token po exspirácii a obnoviť sa nedá — dieťa aj tak
   urobí lekciu do fronty; po návrate siete sa relácia obnoví a fronta odíde. */
function skolaOfflineZKopie(){
  const k=skolaLsCitaj('skola_kopia_stav'), rel=skolaLsCitaj('skola-auth');
  const uid=rel&&(rel.user&&rel.user.id||rel.currentSession&&rel.currentSession.user&&rel.currentSession.user.id);
  if(!k||!k.stav||!uid||uid!==k.uid) return false;
  U.stav=k.stav; U.email=k.email; U.uid=k.uid; U.offline=true; U.sesia=null; return true;
}
async function skolaUcetNacitaj(){
  U.nacitava=true; U.hlaska='';
  try{
    const sb=await skolaSbNacitaj();
    /* supabase-js obnovu prepadnutého tokenu bez siete opakuje desiatky sekúnd —
       dieťa bez internetu nečaká: rovno kópia, reláciu obnoví návrat siete */
    if(navigator.onLine===false&&skolaOfflineZKopie()){ U.nacitava=false; if(!S&&!U.obr) renderDomov(); return; }
    const cas=new Promise(ok=>setTimeout(()=>ok({cas:true}),6000));
    let x=await Promise.race([sb.auth.getSession(),cas]);
    if(x.cas){ if(skolaOfflineZKopie()){ U.nacitava=false; if(!S&&!U.obr) renderDomov(); return; } x=await sb.auth.getSession(); }
    const {data,error}=x;
    U.sesia=data&&data.session||null;
    if(U.sesia){ U.email=U.sesia.user.email||''; U.uid=U.sesia.user.id; await skolaStavNacitaj(); }
    else if(navigator.onLine===false||(error&&/fetch|network|retryable/i.test(String(error.name)+' '+String(error.message)))) skolaOfflineZKopie();
  }catch(e){
    /* knižnica sa nenačítala (bez siete a ešte nie v cache) */
    if(!skolaOfflineZKopie()){ console.error('škola: účet',e); U.hlaska=e.message||String(e); }
  }
  U.nacitava=false;
  if(!S&&!U.obr) renderDomov();   /* rozrobenú úlohu ani formulár neprekresľovať */
  skolaSyncNaPozadi(0);
}
/* návrat siete: offline režim z kópie → obnoviť reláciu a stav, potom fronta */
function skolaPoNavrateSiete(){ if(U.offline&&!U.nacitava&&skolaLsCitaj('skola-auth')) skolaUcetNacitaj(); else skolaSyncNaPozadi(0); }
async function skolaStavNacitaj(){
  const r=await skolaRpc('skola_stav');
  if(r.siet){
    const k=skolaLsCitaj('skola_kopia_stav');
    if(k&&k.uid===U.uid){ U.stav=k.stav; U.offline=true; } else { U.stav=null; U.offline=true; }
    return;
  }
  U.offline=false;
  if(r.chyba){ U.stav=null; U.hlaska='Stav účtu sa nenačítal: '+r.chyba; return; }
  U.stav=r.data;
  if(U.stav.schvaleny) skolaLsUloz('skola_kopia_stav',{uid:U.uid,email:U.email,stav:U.stav,kedy:new Date().toISOString()});
  const f=skolaFronta(); if(!f.ucet&&U.uid){ f.ucet=U.uid; skolaFrontaUloz(); }
  skolaPushSkontroluj();
}

/* ================= synchronizácia na pozadí ================= */
let _skolaSyncCas=null;
function skolaSyncNaPozadi(ms){
  clearTimeout(_skolaSyncCas);
  _skolaSyncCas=setTimeout(async()=>{
    if(!SKOLA.sb||!U.sesia||navigator.onLine===false) return;
    const pred=skolaFronta().odmietnute.length+skolaFronta().hlasenia.length;
    const v=await skolaSynchronizuj({ucet:U.uid});
    if(v.dokoncene.length||v.nedokoncene.length||v.prijimacky.length) for(const x of [...v.dokoncene,...v.nedokoncene,...v.prijimacky]) delete U.data[x.profil];
    const po=skolaFronta().odmietnute.length+skolaFronta().hlasenia.length;
    if((po!==pred||v.dokoncene.length||v.nedokoncene.length)&&!S&&ov.hidden&&!U.obr) renderDomov();
    else skolaStavFrontyObnov();
  },ms||0);
}
/* riadok o čakajúcich odpovediach — kreslí sa len, keď niečo čaká alebo bolo odmietnuté */
function skolaStavFrontyHtml(){
  const f=skolaFronta(), n=f.pokusy.length, o=f.odmietnute.length, h=f.hlasenia.length;
  if(!n&&!o&&!h) return '';
  return `<div class="sync small" id="syncStav">${n?`☁ ${n} ${pl(n,'odpoveď čaká','odpovede čakajú','odpovedí čaká')} na odoslanie${navigator.onLine===false?' (bez internetu)':''}`:''}
    ${o?`<div class="bad">⚠ ${o} ${pl(o,'odpoveď server odmietol','odpovede server odmietol','odpovedí server odmietol')} — pozri Nastavenia rodiča.</div>`:''}
    ${h?f.hlasenia.map(x=>`<div class="note">${esc(x.text)}</div>`).join(''):''}</div>`;
}
function skolaStavFrontyObnov(){ const el=$('#syncStav'); const h=skolaStavFrontyHtml(); if(el) el.outerHTML=h||'<div id="syncStav" hidden></div>'; }

/* ================= domov: rozhodnutie podľa stavu účtu ================= */
/* Volá ho renderDomov (spoločné jadro). false = bez účtu → domov S0 s kartou prihlásenia. */
function skolaDomovUctu(){
  document.documentElement.dataset.predmet='';
  /* náhľad rodiča platí len v schválenom účte, mimo rodičovského režimu a pre existujúci profil */
  if(U.nahlad&&(U.rodic||!U.stav||!U.stav.schvaleny||!skolaProfily().some(p=>p.id===U.nahlad.pid))) skolaNahladZrus();
  if(U.nahlad) U.profil=skolaProfily().find(p=>p.id===U.nahlad.pid);
  skolaNahladPas();
  if(U.sesia||U.offline||U.nacitava) $('#hPopis').innerHTML='Každý deň aspoň jedna lekcia, asi 10 minút. Zmeškanú si dorobíš a môžeš ísť aj dopredu.';
  if(U.obr==='odkaz'){ skolaOdkazNeplatny(); return true; }
  if(U.obr==='prihlasenie'||U.obr==='registracia'||U.obr==='zabudnute'){ skolaFormularUctu(U.obr); return true; }
  if(U.obnovaHesla){ skolaFormularUctu('noveHeslo'); return true; }
  if(U.nacitava){ app.innerHTML=`<section class="card"><p class="muted">Načítavam účet školy…</p></section>`; return true; }
  if(U.bezUctu||(!U.sesia&&!U.offline)) return false;
  if(!U.stav){ skolaBezStavu(); return true; }
  if(!U.stav.schvaleny){ skolaCakaNaSchvalenie(); return true; }
  if(U.obr==='pin'&&U.pin){ skolaPinObrazovka(); return true; }
  const prof=skolaProfily();
  if(!prof.length){ U.rodic=true; }
  if(U.rodic){ skolaRodic(); return true; }
  if(!U.zar&&!U.nahlad){ skolaZariadenieVolba(); return true; }
  if(!U.profil&&U.zar&&U.zar.profil){ U.profil=prof.find(p=>p.id===U.zar.profil)||null; }
  if(U.profil&&!prof.some(p=>p.id===U.profil.id)) U.profil=null;
  if(U.profil){ U.profil=prof.find(p=>p.id===U.profil.id); skolaDomovDietata(); return true; }
  if(U.zar&&U.zar.rezim==='rodic'){ U.rodic=true; skolaRodic(); return true; }
  skolaVyberProfilu(); return true;
}
function skolaKartaPrihlasenia(){
  if(U.bezUctu) return `<section class="card" id="kartaUctu"><div class="row"><span class="muted small">Prihlásený: ${esc(U.email)}</span><span class="sp"></span><button class="btn sm" type="button" data-ucet="spat">← Späť na účet školy</button></div></section>`;
  return `<section class="card" id="kartaUctu"><div class="ctitle"><span class="badge">👪</span><h2>Denné lekcie s účtom</h2></div>
    <p class="muted small">Po prihlásení rodiča: každý deň jedna 10-minútová lekcia, body a odznaky, návrat k chybám a prehľad pre rodiča. Voľný tréning a Látka fungujú aj bez účtu.</p>
    <div class="row"><button class="btn" type="button" data-ucet="prihlasenie">Prihlásiť sa</button><button class="btn ghost" type="button" data-ucet="registracia">Vytvoriť účet rodiča</button></div></section>`;
}
function skolaKartaPrihlaseniaZapoj(){ app.querySelectorAll('[data-ucet]').forEach(b=>b.onclick=()=>{
  if(b.dataset.ucet==='spat'){ U.bezUctu=false; renderDomov(); return; }
  U.obr=b.dataset.ucet; U.hlaska=''; renderDomov(); }); }

/* ================= prihlásenie, registrácia, obnova hesla ================= */
const SKOLA_AUTH_CHYBY=[[/invalid login credentials|invalid_credentials/i,'Nesprávny e-mail alebo heslo.'],
  [/email not confirmed/i,'E-mail ešte nie je potvrdený — klikni na odkaz v e-maile od eŠkoly.'],
  [/already registered|already been registered/i,'Tento e-mail už má účet — prihlás sa.'],
  [/password.*(characters|short|weak)/i,'Heslo je prislabé — aspoň 8 znakov.'],
  [/rate limit|too many/i,'Priveľa pokusov za sebou — skús to o chvíľu.'],
  [/fetch|network/i,'Bez internetu — skús to znova, keď bude pripojenie.']];
/* chyby z edge funkcie (kod) sú už po slovensky a pre človeka */
const skolaAuthChyba=e=>{ if(e&&e.kod) return e.message; const m=String(e&&e.message||e||''); const x=SKOLA_AUTH_CHYBY.find(([r])=>r.test(m)); return x?x[1]:'Nepodarilo sa: '+m; };
/* registrácia a nové heslo: e-mail pošle edge funkcia skola-ucet (bez prihlásenia) */
async function skolaUcetPoziadaj(akcia,email){
  const ac=new AbortController(), cas=setTimeout(()=>ac.abort(),20000);
  try{
    const r=await fetch(SKOLA_UCET_FN,{method:'POST',headers:{'Content-Type':'application/json',apikey:SKOLA_SB_KEY},body:JSON.stringify({akcia,email}),signal:ac.signal});
    const j=await r.json().catch(()=>({}));
    if(!r.ok) throw Object.assign(new Error(j.error||('Server odpovedal '+r.status)),{kod:j.kod||'http'});
    return j;
  }catch(e){ if(e&&e.name==='AbortError') throw new Error('network: server neodpovedal včas'); throw e; }
  finally{ clearTimeout(cas); }
}
function skolaFormularUctu(mod){
  const prveHeslo=mod==='noveHeslo'&&U.obnovaHesla==='signup';
  const nadpis={prihlasenie:'Prihlásenie rodiča',registracia:'Nový účet rodiča',zabudnute:'Zabudnuté heslo',noveHeslo:prveHeslo?'Nastav si heslo':'Nové heslo'}[mod];
  const heslo=mod==='prihlasenie'||mod==='noveHeslo';
  app.innerHTML=`<section class="card pop" id="formUctu"><div class="ctitle"><span class="badge">👪</span><h2>${nadpis}</h2></div>
    ${mod==='registracia'?`<p class="muted small">Pošleme ti e-mail s odkazom. Po kliknutí si nastavíš heslo. Účet potom ešte schváli správca eŠkoly; dovtedy fungujú Voľný tréning a Látka bez účtu.</p>`:''}
    ${mod==='zabudnute'?`<p class="muted small">Pošleme ti e-mail s odkazom na nastavenie nového hesla.</p>`:''}
    ${prveHeslo?`<p class="muted small">E-mail${U.email?' <b>'+esc(U.email)+'</b>':''} je potvrdený. Nastav si heslo, ktorým sa budeš prihlasovať (aspoň 8 znakov).</p>`:''}
    <form id="fUcet" class="formular" novalidate>
      ${mod==='noveHeslo'&&U.email?`<input id="fUser" type="email" autocomplete="username" value="${esc(U.email)}" hidden readonly>`:''}
      ${mod!=='noveHeslo'?`<label>E-mail<input id="fEmail" type="email" autocomplete="email" required value="${esc(U.obrData&&U.obrData.email||'')}"></label>`:''}
      ${heslo?`<label>${mod==='noveHeslo'?'Nové heslo':'Heslo'}<input id="fHeslo" type="password" autocomplete="${mod==='prihlasenie'?'current-password':'new-password'}" minlength="8" required></label>`:''}
      <div class="row"><button class="btn" type="submit" id="fOdoslat">${{prihlasenie:'Prihlásiť sa',registracia:'Poslať odkaz',zabudnute:'Poslať odkaz',noveHeslo:'Uložiť heslo'}[mod]}</button>
        ${mod!=='noveHeslo'?`<button class="btn ghost" type="button" id="fSpat">← Späť</button>`:''}</div>
      <p class="hlaska" id="fHlaska" role="status">${esc(U.hlaska||'')}</p>
    </form>
    ${mod==='prihlasenie'?`<div class="row small"><button class="link" type="button" data-ucet="registracia">Nemám účet</button><button class="link" type="button" data-ucet="zabudnute">Zabudnuté heslo</button></div>`:''}
    ${mod==='registracia'||mod==='zabudnute'?`<div class="row small"><button class="link" type="button" data-ucet="prihlasenie">Už mám účet — prihlásiť sa</button></div>`:''}
  </section>`;
  skolaKartaPrihlaseniaZapoj();
  const sp=$('#fSpat'); if(sp) sp.onclick=()=>{ U.obr=null; U.hlaska=''; renderDomov(); };
  $('#fUcet').onsubmit=async e=>{
    e.preventDefault();
    const em=$('#fEmail')?$('#fEmail').value.trim():'', he=$('#fHeslo')?$('#fHeslo').value:'';
    const hl=$('#fHlaska'), btn=$('#fOdoslat');
    if(mod!=='noveHeslo'&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)){ hl.textContent='Zadaj platný e-mail.'; return; }
    if(heslo&&he.length<8){ hl.textContent='Heslo musí mať aspoň 8 znakov.'; return; }
    btn.disabled=true; hl.textContent='Chvíľu…';
    try{
      if(mod==='registracia'){
        await skolaUcetPoziadaj('registracia',em);
        U.obr=null; U.hlaska='';
        app.innerHTML=`<section class="card pop" id="skontrolujEmail"><div class="ctitle"><span class="badge">✉️</span><h2>Skontroluj e-mail</h2></div>
          <p>Na <b>${esc(em)}</b> sme poslali e-mail od eŠkoly. Klikni v ňom na odkaz a nastav si heslo.</p>
          <p class="muted small">Ak už na tento e-mail účet máš, v e-maile nájdeš, ako sa prihlásiť. Potom účet ešte schváli správca eŠkoly. Ak e-mail nepríde do pár minút, pozri priečinok Spam.</p>
          <div class="row"><button class="btn ghost" type="button" id="okDomov">Domov</button></div></section>`;
        $('#okDomov').onclick=()=>renderDomov(); return;
      }
      if(mod==='zabudnute'){
        await skolaUcetPoziadaj('obnova',em);
        hl.textContent='Ak je e-mail registrovaný v eŠkole, odkaz na nové heslo je na ceste.'; btn.disabled=false; return;
      }
      const sb=await skolaSbNacitaj(); let r;
      if(mod==='prihlasenie') r=await sb.auth.signInWithPassword({email:em,password:he});
      else r=await sb.auth.updateUser({password:he});
      if(r.error) throw r.error;
      if(mod==='noveHeslo') U.obnovaHesla=false;
      U.obr=null; U.hlaska='';
      await skolaUcetNacitaj();
    }catch(err){
      /* známe chyby (zlé heslo, nepotvrdený e-mail…) appka povie človeku; neznáme aj do konzoly */
      if(!(err&&err.kod)&&!SKOLA_AUTH_CHYBY.some(([r])=>r.test(String(err&&err.message||err)))) console.error('škola: účet',err);
      hl.textContent=skolaAuthChyba(err); btn.disabled=false;
    }
  };
}
async function skolaOdhlasit(){
  const f=skolaFronta(), n=f.pokusy.length+f.lekcie.length+f.prijimacky.length;
  if(n&&!confirm(`V tomto zariadení ešte čaká ${n} ${pl(n,'záznam','záznamy','záznamov')} na odoslanie. Odhlásením sa stratia. Odhlásiť aj tak?`)) return;
  try{ await skolaPushVypni(); }catch(e){ console.error('škola: pripomienky pri odhlásení',e); }
  try{ if(SKOLA.sb) await SKOLA.sb.auth.signOut(); }catch(e){ console.error('škola: odhlásenie',e); }
  SKOLA.fronta=skolaFrontaPrazdna(); skolaFrontaUloz();
  for(const id of [...((U.stav&&U.stav.profily)||[]).map(p=>p.id),'rodic']){ skolaLsUloz('skola_kopia_'+id,null); skolaLsUloz('skola_pin_'+id,null); }
  skolaLsUloz('skola_kopia_stav',null); skolaLsUloz('skola_zariadenie',null);
  Object.assign(U,{sesia:null,email:'',uid:null,stav:null,offline:false,zar:null,profil:null,rodic:false,data:{},obr:null,pin:null,bezUctu:false});
  skolaNahladZrus();
  renderDomov();
}
function skolaBezStavu(){
  app.innerHTML=`<section class="card"><h2>${U.offline?'Bez internetu':'Účet sa nenačítal'}</h2>
    <p class="muted">${U.offline?'Prvé prihlásenie potrebuje internet. Voľný tréning a Látka fungujú aj bez neho.':esc(U.hlaska||'Skús to znova.')}</p>
    <div class="row"><button class="btn" type="button" id="znovaUcet">Skúsiť znova</button><button class="btn ghost" type="button" id="bezUctu">Pokračovať bez účtu</button><button class="btn ghost" type="button" id="odhl">Odhlásiť sa</button></div></section>`;
  $('#znovaUcet').onclick=()=>skolaUcetNacitaj(); $('#odhl').onclick=skolaOdhlasit;
  $('#bezUctu').onclick=()=>{ U.bezUctu=true; renderDomov(); };
}
function skolaCakaNaSchvalenie(){
  app.innerHTML=`<section class="card pop"><div class="ctitle"><span class="badge">⏳</span><h2>Čaká na schválenie</h2></div>
    <p>Účet <b>${esc(U.email)}</b> je potvrdený. Škola je zatiaľ len pre pozvaných — správca školy ho musí schváliť.</p>
    <p class="muted small">Dovtedy fungujú Voľný tréning a Látka bez účtu.</p>
    <div class="row"><button class="btn" type="button" id="znovaUcet">Skontrolovať znova</button><button class="btn ghost" type="button" id="bezUctu">Trénovať bez účtu</button><button class="btn ghost" type="button" id="odhl">Odhlásiť sa</button></div></section>`;
  $('#znovaUcet').onclick=()=>skolaUcetNacitaj(); $('#odhl').onclick=skolaOdhlasit;
  $('#bezUctu').onclick=()=>{ U.bezUctu=true; renderDomov(); };
}

/* ================= zariadenie a výber profilu ================= */
function skolaZariadenieUloz(z){ U.zar=z; skolaLsUloz('skola_zariadenie',z); }
function skolaZariadenieVolba(){
  const prof=skolaProfily();
  app.innerHTML=`<section class="card pop"><div class="ctitle"><span class="badge">📱</span><h2>Kto používa toto zariadenie?</h2></div>
    <div class="volby">${prof.map(p=>`<button class="mode" type="button" data-zar="${p.id}"><span class="e">${avatar(p.avatar)}</span><b>Toto zariadenie patrí: ${esc(p.meno)}</b><span>Otvorí sa rovno profil dieťaťa.</span></button>`).join('')}
      <button class="mode" type="button" data-zar="zdielane"><span class="e">👪</span><b>Zdieľané zariadenie</b><span>Pri otvorení výber profilu${prof.some(p=>p.pin)?' (s PIN-om)':''}.</span></button>
      <button class="mode" type="button" data-zar="rodic"><span class="e">🔑</span><b>Môj telefón — rodič</b><span>Otvorí sa prehľad rodiča.</span></button></div>
    <p class="muted small">Dá sa zmeniť v Nastaveniach rodiča. PIN len oddeľuje profily na spoločnom zariadení, nie je to heslo k údajom.</p></section>`;
  app.querySelectorAll('[data-zar]').forEach(b=>b.onclick=()=>{
    const v=b.dataset.zar;
    skolaZariadenieUloz(v==='zdielane'||v==='rodic'?{rezim:v}:{profil:v});
    U.profil=null; U.rodic=v==='rodic'; renderDomov();
  });
}
function skolaVyberProfilu(){
  const prof=skolaProfily();
  app.innerHTML=`<section class="card pop"><div class="ctitle"><span class="badge">👋</span><h2>Kto sa ide učiť?</h2></div>
    <div class="profily">${prof.map(p=>`<button class="profil" type="button" data-prof="${p.id}"><span class="av">${avatar(p.avatar)}</span><b>${esc(p.meno)}</b>${p.pin?'<small>🔒 PIN</small>':''}</button>`).join('')}</div>
    <div class="row"><button class="btn ghost sm" type="button" id="naRodic">🔑 Rodič</button></div></section>`;
  app.querySelectorAll('[data-prof]').forEach(b=>b.onclick=()=>{
    const p=prof.find(x=>x.id===b.dataset.prof);
    if(p.pin) skolaPinPytaj(p.id,()=>{ U.profil=p; renderDomov(); });
    else { U.profil=p; renderDomov(); }
  });
  $('#naRodic').onclick=()=>skolaNaRodica();
}
function skolaNaRodica(){
  if(U.nahlad){ skolaNahladSkonci(); return; }
  if(U.stav&&U.stav.rodic_pin) skolaPinPytaj(null,()=>{ U.rodic=true; U.rodicTab='prehlad'; renderDomov(); });
  else { U.rodic=true; U.rodicTab='prehlad'; renderDomov(); }
}

/* ================= PIN (rozhranie, nie dáta — §7.2) ================= */
async function skolaPinHash(sol,pin){
  const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(sol+':'+pin));
  return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
}
function skolaPinPytaj(profil,potom){ U.pin={profil,potom}; U.obr='pin'; renderDomov(); }
function skolaPinObrazovka(){
  const p=U.pin.profil?skolaProfily().find(x=>x.id===U.pin.profil):null, kluc=U.pin.profil||'rodic';
  app.innerHTML=`<section class="card pop pinbox"><div class="av">${p?avatar(p.avatar):'🔑'}</div><h2>${p?esc(p.meno):'Rodič'}</h2>
    <p class="muted small">Zadaj 4-miestny PIN.</p>
    <form id="fPin" class="row" novalidate><input id="pinVstup" class="pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" aria-label="PIN">
      <button class="btn" type="submit" id="pinOk">OK</button><button class="btn ghost" type="button" id="pinSpat">Späť</button></form>
    <p class="hlaska" id="pinHlaska" role="status"></p></section>`;
  const vstup=$('#pinVstup'), hl=$('#pinHlaska');
  try{ vstup.focus(); }catch(e){}
  $('#pinSpat').onclick=()=>{ U.obr=null; U.pin=null; renderDomov(); };
  $('#fPin').onsubmit=async e=>{
    e.preventDefault();
    const pz=U.pinPauza[kluc]||0;
    if(pz>Date.now()){ hl.textContent=`Priveľa zlých pokusov — počkaj ${Math.ceil((pz-Date.now())/1000)} s.`; return; }
    const pin=vstup.value.trim();
    if(!/^[0-9]{4}$/.test(pin)){ hl.textContent='PIN má 4 číslice.'; return; }
    $('#pinOk').disabled=true;
    const ok=await skolaPinOver(U.pin.profil,pin,hl);
    $('#pinOk').disabled=false;
    if(ok){ U.pinChyby[kluc]=0; const potom=U.pin.potom; U.obr=null; U.pin=null; potom(); return; }
    if(ok===null) return;
    U.pinChyby[kluc]=(U.pinChyby[kluc]||0)+1; vstup.value=''; replay($('.pinbox'),'shake');
    if(U.pinChyby[kluc]>=5){ U.pinChyby[kluc]=0; U.pinPauza[kluc]=Date.now()+30000; hl.textContent='Priveľa zlých pokusov — počkaj 30 s.'; }
    else if(!hl.textContent) hl.textContent='Nesprávny PIN.';
  };
}
/* true = správny, false = nesprávny, null = nedá sa overiť (hláška je v hl) */
async function skolaPinOver(profil,pin,hl){
  const kluc='skola_pin_'+(profil||'rodic');
  if(navigator.onLine!==false&&SKOLA.sb){
    const r=await skolaRpc('skola_pin_over',{p_profil:profil,p_pin:pin});
    if(!r.siet){
      if(r.chyba){ hl.textContent='PIN sa nepodarilo overiť: '+r.chyba; return null; }
      if(r.data.ok){
        if(r.data.bez_pinu) skolaLsUloz(kluc,null);
        else { const sol=skolaUid(); skolaLsUloz(kluc,{sol,hash:await skolaPinHash(sol,pin)}); }
        return true;
      }
      if(r.data.zamknute_do){ hl.textContent='Priveľa zlých pokusov — počkaj 30 s.'; U.pinPauza[profil||'rodic']=new Date(r.data.zamknute_do).getTime(); }
      return false;
    }
  }
  /* bez siete: PIN naposledy overený na tomto zariadení */
  const lok=skolaLsCitaj(kluc);
  if(!lok||!lok.sol){ hl.textContent='Bez internetu sa PIN dá overiť len na zariadení, kde už raz prešiel.'; return null; }
  return (await skolaPinHash(lok.sol,pin))===lok.hash;
}

/* ================= dáta profilu (skola_prehlad + časy pokusov) ================= */
async function skolaProfilNacitaj(pid){
  const r=await skolaRpc('skola_prehlad',{p_profil:pid});
  if(r.siet||r.chyba){
    const k=skolaLsCitaj('skola_kopia_'+pid);
    U.data[pid]=k&&k.prehlad?{...k,offline:r.siet,chyba:r.siet?'':r.chyba}:{chyba:r.siet?'Bez internetu a v zariadení ešte nie je uložený stav profilu.':r.chyba,offline:r.siet};
    return U.data[pid];
  }
  const casy={mat:[],sjl:[],pokusy:[]};
  if(SKOLA.sb&&!skolaBezSiete()){
    const q=await SKOLA.sb.from('skola_pokusy').select('predmet,sekundy,kedy,lekcia_id,kluc').eq('profil_id',pid).order('kedy',{ascending:false}).limit(300);
    if(q.error) console.error('škola: časy pokusov',q.error);
    else {
      casy.pokusy=q.data.map(x=>({p:x.predmet,s:x.sekundy,k:x.kedy})); for(const x of q.data) if(casy[x.predmet]) casy[x.predmet].push(x.sekundy);
      const roz=skolaRozrobena(r.data); if(roz) casy.roz={id:roz.id,kluce:q.data.filter(x=>x.lekcia_id===roz.id).map(x=>x.kluc)};
    }
  }
  U.data[pid]={prehlad:r.data,casy,kedy:new Date().toISOString()};
  skolaLsUloz('skola_kopia_'+pid,U.data[pid]);
  return U.data[pid];
}
/* lekcie profilu vo fronte zariadenia: hotove = dni lekcií dokončených a ešte
   nezapísaných na serveri; otvorena = začatá bez siete a ešte nedokončená */
function skolaLokalne(pid){
  const L=skolaFronta().lekcie.filter(l=>l.profil===pid);
  return {hotove:L.filter(l=>l.dokoncit).map(l=>l.datum),otvorena:L.find(l=>l.klient&&!l.dokoncit&&l.zacni)||null};
}

/* ================= domov dieťaťa (§2.2) ================= */
async function skolaDomovDietata(){
  const p=U.profil, pid=p.id;
  let d=U.data[pid];
  if(!d){
    app.innerHTML=`<section class="card"><p class="muted">Načítavam ${esc(p.meno)}…</p></section>`;
    d=await skolaProfilNacitaj(pid);
    if(U.profil!==p||S||U.rodic||U.obr) return;   /* medzitým iná obrazovka */
  }
  if(!d.prehlad){ app.innerHTML=`<section class="card"><h2>${esc(p.meno)}</h2><p class="muted">${esc(d.chyba||'Stav profilu sa nenačítal.')}</p><div class="row"><button class="btn" type="button" id="znova">Skúsiť znova</button></div></section>${skolaDomovPata()}`;
    $('#znova').onclick=()=>{ delete U.data[pid]; renderDomov(); }; skolaDomovPataZapoj(); return; }
  const ph=d.prehlad, dnes=d.offline?skolaDnes():ph.dnes;
  /* deň lekcie: dnešná prvá; navyše dorobiť zmeškaný deň alebo ísť dopredu (jadro, admin_112) */
  const lok=skolaLokalne(pid);
  const roz=lok.otvorena?{...lok.otvorena.zacni,datum:lok.otvorena.datum,klient:lok.otvorena.klient}:skolaRozrobena(ph);
  const hotDnes=(ph.lekcie||[]).find(l=>l.datum===dnes&&l.stav==='hotova')||(lok.hotove.includes(dnes)?{datum:dnes}:null);
  const zmeskane=skolaZmeskaneDni(ph,dnes,lok.hotove);
  const volba=U.volba&&U.volba.pid===pid?U.volba.predmet:null;
  const infoHtml=(info,nadpis,tlacidlo,pozn)=>{
    const c=skolaCelok(info.celok), predm=SKOLA_PREDMETY.find(x=>x.id===info.predmet);
    const odhad=Math.max(5,Math.round(info.n*(info.predmet==='mat'?75:60)/60));
    return `<div class="dnes"><div><div class="eyebrow">${nadpis}</div><h2>${predm?predm.ikona+' '+predm.nazov:''}</h2>
      <p><b>${c?esc(c.nazov):SKOLA_DRUH_NAZOV[info.druh]||''}</b>${c?` · lekcia ${info.poradie} z ${c.lekcii}`:''}</p>
      <p class="muted small">${SKOLA_DRUH_NAZOV[info.druh]||''} · ${info.n} úloh · ~${odhad} min</p>${pozn||''}
      <button class="btn hot" type="button" id="zacni">${tlacidlo}</button></div><div class="sovicka">${sova('happy','mascot')}</div></div>`;
  };
  let tile, navyse='';
  if(roz){
    /* rozrobená lekcia ide prvá, nech je za ktorýkoľvek deň — inak by ďalšia dostala ten istý obsah */
    const kam=roz.datum===dnes?'Dnešná lekcia':roz.datum<dnes?'Dorobiť za '+skolaDenKratko(roz.datum):'Dopredu na '+skolaDenKratko(roz.datum);
    const rs=skolaRozStav(roz,d);
    tile=infoHtml({predmet:roz.predmet,celok:roz.celok,poradie:roz.poradie,druh:roz.druh,n:rs.n},kam+' · nedokončená','Dokončiť ▶',
      `<p class="small nedokoncena">Hotové ${rs.hot} z ${rs.n} úloh — započíta sa, keď dokončíš všetky.</p>`);
  } else if(!hotDnes){
    const nah=skolaNahladDna(pid,dnes,d,dnes,volba);
    tile=infoHtml(nah,'Dnešná lekcia','Začať ▶',skolaVolbaPredmetuHtml(nah))
      +(zmeskane.length?`<p class="muted small zmeskane">Zmeškané: <b>${zmeskane.slice(0,3).map(skolaDenKratko).join(', ')}</b>${zmeskane.length>3?` a ${zmeskane.length-3} ${pl(zmeskane.length-3,'ďalší','ďalšie','ďalších')}`:''} — ${zmeskane.length>1?'dorobíš ich':'dorobíš ho'} v týždni nižšie, stačí ťuknúť na deň.</p>`:'');
  } else {
    const b=hotDnes.body!=null?hotDnes.body:null, vopred=skolaLekciaKedy(hotDnes)==='vopred';
    tile=`<div class="dnes hotovo"><div><div class="eyebrow">Dnešná lekcia</div><h2>Hotovo ✓${b!=null?` +${b} b`:''}</h2>
      <p class="muted small">${vopred?'Urobená vopred — dnes už netreba nič. ':''}${hotDnes.koniec||b!=null?'Môžeš pridať lekciu navyše alebo trénovať voľne.':'Body pripíšeme, keď bude internet.'}</p></div><div class="sovicka">${sova('happy','mascot')}</div></div>`;
    /* lekcia navyše: najnovší zmeškaný deň späť, alebo najbližší voľný deň dopredu */
    const spat=skolaVolnyDen(ph,dnes,'spat',lok.hotove), dopr=skolaVolnyDen(ph,dnes,'dopredu',lok.hotove);
    let obsah;
    if(lok.hotove.length) obsah=`<p class="muted small">Lekcia navyše pôjde, keď sa odošle posledná lekcia — treba internet.</p>`;
    else if(!spat&&!dopr) obsah=`<p class="muted small">Všetky dni ${skolaOkno(ph).dopredu} dní dopredu máš hotové. 🎉</p>`;
    else {
      const info=skolaNahladDna(pid,dnes,d,spat||dopr,volba), c=skolaCelok(info.celok), predm=SKOLA_PREDMETY.find(x=>x.id===info.predmet);
      obsah=`${skolaVolbaPredmetuHtml(info)}<p class="small">${info.predmet===info.naRade?'Ďalšia v poradí':'Ďalšia lekcia'}: <b>${predm?predm.ikona+' '+predm.nazov:''}${c?' · '+esc(c.nazov)+` (lekcia ${info.poradie} z ${c.lekcii})`:''}</b></p>
        <p class="muted small">Dorobená lekcia zazelená zmeškaný deň. Lekcia dopredu sa počíta na ďalší deň — vtedy už netreba nič.</p>
        <div class="row">${spat?`<button class="btn" type="button" data-navyse="spat">↩ Dorobiť ${skolaDenKratko(spat)}</button>`:''}${dopr?`<button class="btn ghost" type="button" data-navyse="dopredu">⏩ Dopredu na ${skolaDenKratko(dopr)}</button>`:''}</div>`;
    }
    navyse=`<section class="card" id="navyse"><div class="ctitle"><span class="badge">➕</span><h3>Lekcia navyše</h3></div>${obsah}</section>`;
  }
  const tyzdenKarta=skolaTyzdenHtml({pid,ph,dnes,d,lok,roz,volba});
  const u=ph.uroven||{}, pct=u.dalsia_od?Math.round((ph.body-u.od)/(u.dalsia_od-u.od)*100):100;
  const odz=(ph.odznaky||[]).slice(-4).reverse();
  const sobota=skolaDenTyzdna(dnes)===6;
  const prij=sobota?((ph.prijimacky||[]).length&&ph.prijimacky[ph.prijimacky.length-1].predmet==='mat'?'sjl':'mat'):null;
  const pushKarta=d.offline||U.nahlad?'':skolaPushKartaDietata(p);
  app.innerHTML=`<section class="card pop ahoj"><span class="av">${avatar(p.avatar)}</span><div><h2>Ahoj, ${esc(p.meno)}!</h2><p class="muted small">${d.offline?'Bez internetu — odpovede sa uložia a odošlú neskôr.':skolaPozdrav(ph)}</p>${skolaSviatok(dnes)?`<p class="small sviatok">${skolaSviatok(dnes)}</p>`:''}</div></section>
  <section class="card">${tile}</section>
  ${navyse}
  ${pushKarta}
  ${prij?`<section class="card"><div class="ctitle"><span class="badge">⏱️</span><h3>Sobotná cvičná prijímačka</h3></div><p class="muted small">Voliteľná — nie je to dnešná lekcia. ${prij==='mat'?'Matematika 20 úloh, 60 min':'Slovenčina 35 úloh, 60 min'}, body sa rátajú raz za týždeň.</p><div class="row"><button class="btn ghost" type="button" id="prijimacka" data-p="${prij}">Spustiť (${prij==='mat'?'matematika':'slovenčina'})</button></div></section>`:''}
  <section class="card" id="tyzdenKarta">${tyzdenKarta}
    ${ph.seria?`<p class="small">🔥 Séria: <b>${ph.seria}</b> ${pl(ph.seria,'týždeň','týždne','týždňov')} so splneným cieľom</p>`:''}</section>
  <section class="card"><div class="uroven"><div><div class="eyebrow">Úroveň ${u.cislo||1}</div><h3>${esc(u.nazov||'Vajíčko')}</h3><p class="small"><b>${ph.body}</b> bodov${u.dalsia?` · do „${esc(u.dalsia)}“ chýba ${u.dalsia_od-ph.body}`:''}</p>
    <div class="bar"><i style="width:${Math.max(3,Math.min(100,pct))}%"></i></div></div></div>
    ${odz.length?`<div class="odznaky">${odz.map(o=>`<span class="odznak">${esc(skolaOdznakNazov(o.kod))}</span>`).join('')}</div>`:''}</section>
  <details class="card"><summary>Mapa celkov</summary>${skolaMapaCelkov(ph,true)}</details>
  <details class="card"><summary>🎯 Precvičovanie podľa výberu, látka a prijímačky</summary><p class="muted small">Bez bodov za lekciu — odpovede sa ale rátajú do slabých miest.</p>
    <div class="predmety">${SKOLA_PREDMETY.map(x=>`<a class="predmet" href="#${x.id}" data-p="${x.id}"><span class="ic">${x.ikona}</span><b>${x.nazov}</b><small>${x.popis}</small></a>`).join('')}</div></details>
  ${skolaStavFrontyHtml()}
  ${U.nahlad?'':skolaDomovPata(!pushKarta&&!d.offline&&!U.offline&&!skolaPushZapnuteMu(p))}`;
  const z=$('#zacni'); if(z) z.onclick=()=>skolaLekciaZacni(undefined,volba);
  app.querySelectorAll('[data-navyse]').forEach(b=>b.onclick=()=>skolaLekciaZacni(b.dataset.navyse,volba));
  app.querySelectorAll('[data-volba]').forEach(b=>b.onclick=()=>{ const y=window.scrollY; U.volba={pid,predmet:b.dataset.volba}; renderDomov(); window.scrollTo(0,y); });
  app.querySelectorAll('[data-den]').forEach(b=>b.onclick=()=>{ const y=window.scrollY; U.den={pid,datum:b.dataset.den}; renderDomov(); window.scrollTo(0,y); });
  app.querySelectorAll('[data-tyzden]').forEach(b=>b.onclick=()=>{ const y=window.scrollY; U.tyzden={pid,posun:+b.dataset.tyzden}; U.den=null; renderDomov(); window.scrollTo(0,y); });
  app.querySelectorAll('[data-den-zacni]').forEach(b=>b.onclick=()=>b.dataset.denZacni==='roz'?skolaLekciaZacni():skolaLekciaZacni(undefined,volba,b.dataset.denZacni));
  skolaPushKartaZapoj(p);
  const pj=$('#prijimacka'); if(pj) pj.onclick=async()=>{ P=await skolaNacitajPredmet(pj.dataset.p); nastavHlavicku(); startExam(); };
  app.querySelectorAll('[data-celok]').forEach(b=>b.onclick=()=>skolaLatkaCelku(b.dataset.celok));
  skolaDomovPataZapoj();
  window.scrollTo(0,0);
}
/* rozrobená lekcia: koľko úloh plánu už má odpoveď (server + fronta) */
function skolaRozStav(roz,d){
  const ul=(roz.plan&&roz.plan.ulohy)||[], kl=[...(d.casy&&d.casy.roz&&roz.id&&d.casy.roz.id===roz.id?d.casy.roz.kluce:[]),
    ...skolaFronta().pokusy.filter(z=>(roz.id&&z.lekcia_id===roz.id)||(roz.klient&&z.lekcia_klient===roz.klient)).map(z=>z.kluc)];
  return {n:ul.length,hot:ul.length-skolaChybajuceUlohy(ul,kl).length};
}
/* Týždeň ako výber dňa: ťuk na deň ukáže jeho lekciu — hotovú, nedokončenú, alebo ju dá
   začať (dorobiť späť / urobiť vopred) v okne servera (skola_okno: 14 dní späť, 7 dopredu).
   Lekcia na zvolený deň je ďalšia v poradí (podľa voľby predmetu), deň len určuje, ktorý
   deň v týždni sa ňou splní. */
function skolaTyzdenHtml(o){
  const {pid,ph,dnes,d,lok,roz,volba}=o;
  const pond0=skolaPondelok(dnes), od=skolaOknoOd(ph,dnes), doD=skolaDatumPosun(dnes,skolaOkno(ph).dopredu);
  let minP=0, maxP=0;
  while(minP>-8&&skolaDatumPosun(pond0,7*(minP-1)+6)>=od) minP--;
  while(maxP<8&&skolaDatumPosun(pond0,7*(maxP+1))<=doD) maxP++;
  const posun=Math.max(minP,Math.min(maxP,U.tyzden&&U.tyzden.pid===pid?U.tyzden.posun:0)), pondT=skolaDatumPosun(pond0,7*posun);
  const hotL=new Map((ph.lekcie||[]).filter(l=>l.stav==='hotova').map(l=>[l.datum,l])), lokHot=new Set(lok.hotove);
  const tyzdenDni=Array.from({length:7},(_,i)=>skolaDatumPosun(pondT,i));
  const sel=U.den&&U.den.pid===pid&&tyzdenDni.includes(U.den.datum)?U.den.datum:null;
  const kr=x=>(+x.slice(8))+'. '+(+x.slice(5,7))+'.', velke=x=>x.charAt(0).toUpperCase()+x.slice(1);
  let hotovych=0;
  const dni=tyzdenDni.map((dd,i)=>{
    const l=hotL.get(dd), hot=!!l||lokHot.has(dd), rz=!!roz&&roz.datum===dd, v=dd>=od&&dd<=doD, k=l?skolaLekciaKedy(l):null;
    if(hot) hotovych++;
    const t=skolaDatumText(dd)+(hot?(k==='dorobena'?' · dorobená':k==='vopred'?' · urobená vopred':' · hotová'):rz?' · nedokončená':v?(dd<dnes?' · dá sa dorobiť':dd>dnes?' · dá sa urobiť vopred':' · dnes'):' · mimo okna');
    return `<button type="button" class="den${hot?' ok':''}${rz?' roz':''}${!hot&&!rz&&v&&dd<dnes?' volny':''}${dd===dnes?' dnes':''}${dd===sel?' sel':''}" data-den="${dd}" aria-pressed="${dd===sel}" title="${t}" aria-label="${SKOLA_DNI[i]} ${t}"${hot||rz||v?'':' disabled'}><b>${SKOLA_DNI[i]}</b><small>${+dd.slice(8)}.</small></button>`;
  }).join('');
  const nadpis=posun===0?'Tento týždeň':posun===1?'Budúci týždeň':posun===-1?'Minulý týždeň':'Týždeň';
  let panel;
  if(!sel) panel=`<p class="muted small tip">Ťukni na deň — hotovú lekciu si pozrieš, zmeškanú dorobíš a môžeš ísť aj dopredu (najďalej na ${skolaDenKratko(doD)}).</p>`;
  else {
    const l=hotL.get(sel), meno=velke(skolaDenKratko(sel));
    if(l||lokHot.has(sel)){
      const pr=l&&SKOLA_PREDMETY.find(x=>x.id===l.predmet), c=l&&skolaCelok(l.celok);
      panel=`<div class="denpanel"><b>${meno}: hotovo ✓</b>${l?`<p class="small">${pr?pr.ikona+' '+pr.nazov:''}${c?' · '+esc(c.nazov):''}${l.spolu?` · ${l.spravne} / ${l.spolu} správne`:''}${l.body!=null?` · +${l.body} b`:''}</p>`:'<p class="small muted">Body pripíšeme, keď sa lekcia odošle.</p>'}</div>`;
    } else if(roz&&roz.datum===sel){
      const rs=skolaRozStav(roz,d);
      panel=`<div class="denpanel"><b>${meno}: nedokončená</b><p class="small nedokoncena">Hotové ${rs.hot} z ${rs.n} úloh — započíta sa, keď dokončíš všetky.</p><button class="btn hot" type="button" data-den-zacni="roz">Dokončiť ▶</button></div>`;
    } else if(sel<od){
      const z=ph.profil&&ph.profil.zalozene?skolaDen(new Date(ph.profil.zalozene)):null;
      panel=`<div class="denpanel"><b>${meno}</b><p class="small muted">${z&&sel<z?'Vtedy ešte eŠkola nebola založená.':`Tento deň sa už nedá dorobiť — dorábať sa dá najviac ${skolaOkno(ph).spat} dní späť.`}</p></div>`;
    } else if(sel>doD){
      panel=`<div class="denpanel"><b>${meno}</b><p class="small muted">Vopred sa dá ísť najďalej na ${skolaDenKratko(doD)}.</p></div>`;
    } else if(roz){
      panel=`<div class="denpanel"><b>${meno}</b><p class="small">Najprv dokonči nedokončenú lekciu za ${skolaDenKratko(roz.datum)} — potom môžeš urobiť aj tento deň.</p><button class="btn hot" type="button" data-den-zacni="roz">Dokončiť ▶</button></div>`;
    } else if(lok.hotove.length&&sel!==dnes){
      panel=`<div class="denpanel"><b>${meno}</b><p class="small muted">Ďalšia lekcia pôjde, keď sa odošle posledná — treba internet.</p></div>`;
    } else {
      const info=skolaNahladDna(pid,dnes,d,sel,volba), c=skolaCelok(info.celok), pr=SKOLA_PREDMETY.find(x=>x.id===info.predmet);
      const stara=(ph.lekcie||[]).some(l=>l.datum===sel&&l.stav==='zacata');
      panel=`<div class="denpanel"><b>${sel===dnes?'Dnešná lekcia':sel<dnes?'Dorobiť za '+skolaDenKratko(sel):'Vopred na '+skolaDenKratko(sel)}</b>${skolaVolbaPredmetuHtml(info,'Vyber si:')}
        <p class="small">${pr?pr.ikona+' '+pr.nazov:''}${c?' · '+esc(c.nazov)+` (lekcia ${info.poradie} z ${c.lekcii})`:''} · ${info.n} úloh</p>
        ${sel>dnes?'<p class="small muted">Lekcia vopred splní ten deň — vtedy už netreba nič.</p>':''}${stara?'<p class="small muted">Nedokončená lekcia z toho dňa sa začne odznova.</p>':''}
        <button class="btn hot" type="button" data-den-zacni="${sel}">${sel===dnes?'Začať ▶':sel<dnes?'↩ Dorobiť ▶':'⏩ Urobiť vopred ▶'}</button></div>`;
    }
  }
  return `<div class="ctitle"><span class="badge">📅</span><h3>${nadpis} ${hotovych} / 6</h3></div>
    <div class="tnav"><button class="btn ghost sm" type="button" data-tyzden="${posun-1}" aria-label="Predchádzajúci týždeň"${posun<=minP?' disabled':''}>‹</button><span class="small muted">${kr(pondT)} – ${kr(tyzdenDni[6])}</span><button class="btn ghost sm" type="button" data-tyzden="${posun+1}" aria-label="Ďalší týždeň"${posun>=maxP?' disabled':''}>›</button></div>
    <div class="tyzden">${dni}</div>${panel}`;
}
function skolaPozdrav(ph){
  const n=(ph.tyzden.dni||[]).length;
  if(n>=6) return 'Týždenný cieľ je splnený. Si super! 🎉';
  return `Do cieľa týždňa ${6-n} ${pl(6-n,'lekcia','lekcie','lekcií')}.`;
}
/* náhľad na dlaždicu (bez zápisu) — ten istý plánovač ako pri štarte */
function skolaNahladDna(pid,dnes,d,datum,predmet){
  const gen=SKOLA.predmety.mat&&SKOLA.predmety.sjl?skolaGeneratory():[];
  const pl_=skolaPlanDna({profil:pid,dnes,datum,prehlad:d.prehlad,casy:d.casy,gen,predmet});
  const moze=x=>!!(pl_.skuska&&pl_.skuska.zaverecne)||!(pl_.stopy[x]&&pl_.stopy[x].hotova);
  return {predmet:pl_.predmet,naRade:pl_.naRade,moze:{mat:moze('mat'),sjl:moze('sjl')},celok:pl_.celok,poradie:pl_.poradie,druh:pl_.druh,n:gen.length?pl_.plan.ulohy.length:skolaPocetUloh(pl_.predmet,d.casy)};
}
/* voľba predmetu lekcie: „na rade“ je podľa striedania, dieťa si môže vziať aj druhý predmet
   (jeho ďalšiu lekciu v poradí) — keď sa mu na matiku dnes nechce */
function skolaVolbaPredmetuHtml(nah,popis){
  if(!nah.moze.mat||!nah.moze.sjl) return '';
  return `<div class="volba" role="group" aria-label="Predmet lekcie"><span class="small muted">${popis||'Dnes si vyber:'}</span>${SKOLA_PREDMETY.map(x=>
    `<button class="chip" type="button" data-volba="${x.id}" aria-pressed="${nah.predmet===x.id}">${x.ikona} ${x.nazov}${nah.naRade===x.id?' <small>· na rade</small>':''}</button>`).join('')}</div>`;
}
/* push: tlačidlo, keď karta pripomienky na domove nie je (odmietnutá, zdieľané zariadenie) */
function skolaDomovPata(push){
  const zdiel=U.zar&&U.zar.rezim==='zdielane';
  return `<div class="row pata-uctu">${push?`<button class="btn ghost sm" type="button" id="pushUkaz">🔔 Pripomienka</button>`:''}${zdiel?`<button class="btn ghost sm" type="button" id="inyProfil">👤 Iný profil</button>`:''}<button class="btn ghost sm" type="button" id="naRodic">🔑 Rodič</button></div>`;
}
function skolaDomovPataZapoj(){
  const r=$('#naRodic'); if(r) r.onclick=()=>skolaNaRodica();
  const i=$('#inyProfil'); if(i) i.onclick=()=>{ U.profil=null; renderDomov(); };
  const pu=$('#pushUkaz'); if(pu) pu.onclick=()=>{
    const pid=U.profil&&U.profil.id; if(!pid) return;
    const ls=skolaLsCitaj('skola_push'); if(ls&&ls.skryte===pid) skolaLsUloz('skola_push',{...ls,skryte:null});
    U.pushUkaz=pid; U.pushPosun=true; renderDomov();
  };
}
function skolaMapaCelkov(ph,klik){
  const stav={}; for(const c of ph.celky||[]) stav[c.celok]=c;
  const ak={mat:skolaStopa('mat',ph,90),sjl:skolaStopa('sjl',ph,90)};
  return `<div class="mapa">${SKOLA_PREDMETY.map(pr=>`<div><h4>${pr.ikona} ${pr.nazov}</h4><ol>${skolaCelkyPredmetu(pr.id).map(c=>{
    const s=stav[c.id], z=s&&s.stav==='zvladnuty', o=s&&s.stav==='odlozeny', a=ak[pr.id].celok&&ak[pr.id].celok.id===c.id;
    const zn=z?'✓':o?'⏸':a?'●':'○';
    const pct=s&&s.previerka_pct!=null?` <small>${s.previerka_pct} %</small>`:'';
    return `<li class="${z?'z':o?'o':a?'a':''}">${klik?`<button type="button" class="celok" data-celok="${c.id}">`:'<span class="celok">'}<i>${zn}</i> ${esc(c.nazov)}${pct}${klik?'</button>':'</span>'}</li>`;
  }).join('')}</ol></div>`).join('')}</div>`;
}
async function skolaLatkaCelku(id){
  const c=skolaCelok(id); if(!c) return;
  try{ P=await skolaNacitajPredmet(c.predmet); nastavHlavicku(); openLesson(c.temy[0]); }
  catch(e){ console.error(e); }
}

/* ================= denná lekcia (§3.4) ================= */
/* smer: bez neho dnešná (alebo rozrobená); 'spat' = dorobiť zmeškaný deň; 'dopredu' = na ďalší voľný deň */
async function skolaLekciaZacni(smer,predmet,den){
  const p=U.profil, pid=p.id;
  app.innerHTML=`<section class="card"><p class="muted">Pripravujem lekciu…</p></section>`;
  try{ await Promise.all(SKOLA_PREDMETY.map(x=>skolaNacitajPredmet(x.id))); }
  catch(e){ app.innerHTML=`<section class="card"><h2>Lekcia sa nenačítala</h2><p class="muted">Skontroluj pripojenie a skús znova.</p><div class="row"><button class="btn" type="button" id="dom">Domov</button></div></section>`; $('#dom').onclick=()=>renderDomov(); return; }
  if(SKOLA.sb&&U.sesia&&navigator.onLine!==false) await skolaSynchronizuj({ucet:U.uid});
  const d=await skolaProfilNacitaj(pid);
  if(!d.prehlad){ renderDomov(); return; }
  const dnes=d.offline?skolaDnes():d.prehlad.dnes;
  const lok=skolaLokalne(pid), roz=skolaRozrobena(d.prehlad);
  let L=null;
  /* rozrobená ide vždy prvá (bez siete začatá v zariadení, inak zo servera) */
  if(lok.otvorena) L={klient:lok.otvorena.klient,id:lok.otvorena.id||null,...lok.otvorena.zacni,datum:lok.otvorena.datum};
  else if(roz) L={id:roz.id,predmet:roz.predmet,celok:roz.celok,poradie:roz.poradie,druh:roz.druh,plan:roz.plan,datum:roz.datum};
  else {
    /* lekcia navyše až po odoslaní dokončených — plán stojí na stave zo servera */
    const navyse=smer==='spat'||smer==='dopredu'||(!!den&&den!==dnes);
    let datum;
    if(den){
      /* deň vybraný v týždni: v okne servera a ešte bez lekcie */
      const obs=skolaObsadeneDni(d.prehlad,lok.hotove), od=skolaOknoOd(d.prehlad,dnes), doD=skolaDatumPosun(dnes,skolaOkno(d.prehlad).dopredu);
      datum=(navyse&&lok.hotove.length)||obs.has(den)||den<od||den>doD?null:den;
    } else datum=navyse&&lok.hotove.length?null:skolaVolnyDen(d.prehlad,dnes,navyse?smer:'dnes',lok.hotove);
    if(!datum){ renderDomov(); return; }
    const pl_=skolaPlanDna({profil:pid,dnes,datum,prehlad:d.prehlad,casy:d.casy,gen:skolaGeneratory(),predmet});
    U.volba=null;   /* voľba platí pre túto lekciu; ďalšia je opäť podľa striedania */
    const zacni={datum,predmet:pl_.predmet,celok:pl_.celok,poradie:pl_.poradie,druh:pl_.druh,plan:pl_.plan};
    const r=U.nahlad?null:d.offline?{siet:true}:await skolaRpc('skola_lekcia_zacni',{p_profil:pid,p:zacni});
    if(!r) L={...zacni};   /* náhľad rodiča: ukážka lekcie, na serveri sa nezačína */
    else if(r.siet){ const klient=skolaUid(); skolaLekciaDoFronty({klient,profil:pid,datum,zacni}); L={klient,...zacni}; }
    else if(r.chyba){ app.innerHTML=`<section class="card"><h2>Lekcia sa nezačala</h2><p class="muted">${esc(r.chyba)}</p><div class="row"><button class="btn" type="button" id="dom">Domov</button></div></section>`; $('#dom').onclick=()=>renderDomov(); return; }
    else if(r.data.stav==='hotova'){ delete U.data[pid]; renderDomov(); return; }   /* deň medzitým dokončilo iné zariadenie */
    else { const x=r.data; L={id:x.id,predmet:x.predmet,celok:x.celok,poradie:x.poradie,druh:x.druh,plan:x.plan,datum:x.datum||datum}; }
  }
  /* ktoré úlohy plánu už majú odpoveď (aj z iného zariadenia) — ponúknu sa len chýbajúce.
     Páruje sa podľa kľúča v poradí plánu, nie podľa počtu: úloha preskočená
     (pred 2026.12.10-AI išlo „Ďalej“ aj bez odpovede) sa tak ponúkne znova. */
  const kluce=[];
  if(L.id&&SKOLA.sb&&!d.offline&&!skolaBezSiete()){ const q=await SKOLA.sb.from('skola_pokusy').select('kluc').eq('lekcia_id',L.id); if(!q.error) for(const x of q.data) kluce.push(x.kluc); }
  for(const z of skolaFronta().pokusy) if((L.id&&z.lekcia_id===L.id)||(L.klient&&z.lekcia_klient===L.klient)) kluce.push(z.kluc);
  const ulohy=(L.plan&&L.plan.ulohy)||[];
  const chyba=skolaChybajuceUlohy(ulohy,kluce);
  if(!chyba.length){ skolaLekciaKoniec(L,[]); return; }
  const list=chyba.map(k=>{ const u=ulohy[k];
    let g=skolaGen(u.kluc);
    if(!g){ const tema=u.kluc.split('.').slice(0,2).join('.'); g=[...SKOLA.gen.values()].find(x=>x.predmet+'.'+x.t===tema)||[...SKOLA.gen.values()][0]; }
    return {...makeQ(g,undefined,u.seed),opakovanie:!!u.opakovanie,ukazka:!!u.ukazka};
  });
  const uz=ulohy.length-chyba.length;
  const spusti=()=>{
    S={mode:'lekcia',list,i:0,uz,pts:0,max:list.reduce((n,q)=>n+q.pts,0),res:[],done:false,zdroj:'lekcia',zmiesane:true,lekcia:L,
      spat:()=>skolaLekciaOdist(S.uz+S.list.length,S.uz+S.res.length,()=>{ S=null; P=null; renderDomov(); }),
      naKonci:()=>{ const res=S.res; skolaLekciaKoniec(L,res); }};
    renderQ(); window.scrollTo(0,0);
  };
  if(L.plan&&L.plan.latka&&uz===0){
    const [pr,tid]=L.plan.latka.split('.');
    P=SKOLA.predmety[pr]; nastavHlavicku();
    if(P&&P.L[tid]){
      app.innerHTML=`<section class="card pop"><div class="qtop"><span class="tag hot">Objav · najprv látka, potom ${ulohy.length} ${pl(ulohy.length,'úloha','úlohy','úloh')}</span><span class="sp"></span><button class="x" type="button" id="home" aria-label="Domov">✕</button></div>${lessonHTML(tid)}
        <div class="row"><button class="btn hot" type="button" id="naUlohy">Začať úlohy ▶</button></div></section>`;
      wireLesson(app,tid); const tb=app.querySelector('[data-train]'); if(tb) tb.remove();
      $('#naUlohy').onclick=spusti; $('#home').onclick=()=>skolaLekciaOdist(ulohy.length,0,()=>{ P=null; renderDomov(); });
      window.scrollTo(0,0); return;
    }
  }
  spusti();
}
/* odchod z nedokončenej lekcie (✕): deti ju často zatvorili v domnienke, že je hotová —
   povedať, koľko ešte chýba. Okno je nad úlohou (ov), takže rozrobená úloha ostane, ako bola. */
function skolaLekciaOdist(spolu,hotovo,odist){
  const zost=spolu-hotovo;
  if(zost<=0||U.nahlad){ odist(); return; }
  ovReturn=document.activeElement; ov.hidden=false; document.body.style.overflow='hidden';
  ov.innerHTML=`<div class="wrap"><section class="card pop" id="odist" role="dialog" aria-modal="true" aria-labelledby="odH"><div class="res-top">${sova('oops','mascot')}<div>
    <h2 id="odH">Lekcia ešte nie je hotová</h2>
    <p>Hotové <b>${hotovo} z ${spolu}</b> úloh — ${zost===1?'ostáva ešte <b>1 úloha</b>':`ostávajú ešte <b>${zost} ${pl(zost,'úloha','úlohy','úloh')}</b>`}.</p>
    <p class="muted small">Započíta sa, až keď urobíš všetky úlohy. Ak odídeš, dokončíš ju neskôr tlačidlom <b>Dokončiť</b> na domove.</p></div></div>
    <div class="row"><button class="btn hot" type="button" id="odDalej">▶ Pokračovať v lekcii</button><button class="btn ghost sm" type="button" id="odPrec">Odísť, dokončím neskôr</button></div></section></div>`;
  $('#odDalej').onclick=closeLesson;
  $('#odPrec').onclick=()=>{ closeLesson(); odist(); };
  ov.scrollTop=0; $('#odDalej').focus();
}
async function skolaLekciaKoniec(L,res){
  const p=U.profil, pid=p.id;
  if(S) S.done=true;
  if(U.nahlad){
    /* náhľad rodiča: nič sa neposiela ani nedokončuje */
    P=null; nastavHlavicku();
    const spr=res.filter(r=>r.ok).length, pom=res.filter(r=>r.pomoc).length;
    app.innerHTML=`<section class="card pop" id="suhrn"><div class="res-top">${sova('happy','mascot')}<div><h2>Koniec ukážky lekcie</h2>
      ${res.length?`<div class="big">${spr} / ${res.length}</div><div class="muted">správne${pom?` · ${pom} s postupom`:''}</div>`:''}</div></div>
      <p class="muted">Toto bol náhľad rodiča — nič sa nezapísalo. Lekcia a body dieťaťa ostali tak, ako boli.</p>
      <div class="row"><button class="btn" type="button" id="dom">Domov</button></div></section>`;
    $('#dom').onclick=()=>{ S=null; renderDomov(); };
    window.scrollTo(0,0); return;
  }
  skolaLekciaDoFronty(L.klient?{klient:L.klient,profil:pid,datum:L.datum,dokoncit:true}:{id:L.id,profil:pid,datum:L.datum,dokoncit:true});
  P=null; nastavHlavicku();
  const spr=res.filter(r=>r.ok).length, pom=res.filter(r=>r.pomoc).length, dnes=skolaDnes(), online=!!(SKOLA.sb&&U.sesia&&navigator.onLine!==false);
  const nadpis=L.datum<dnes?'Dorobené za '+skolaDenKratko(L.datum)+'!':L.datum>dnes?'Hotovo vopred na '+skolaDenKratko(L.datum)+'!':'Lekcia hotová!';
  /* „hotová“ sa ukáže, až keď to potvrdí server — inak by dieťa odišlo s pocitom, že je hotovo */
  app.innerHTML=`<section class="card pop" id="suhrn"><div class="res-top">${sova(!res.length||spr/res.length>=.6?'happy':'oops','mascot')}<div><h2 id="suhrnH">${online?'Ukladám lekciu…':nadpis}</h2>
    ${res.length?`<div class="big">${spr} / ${res.length}</div><div class="muted">správne${pom?` · ${pom} s postupom`:''}</div>`:''}</div></div><div id="rozpis"><p class="muted">Zapisujem body…</p></div>
    <div class="row" id="suhrnTl"><button class="btn" type="button" id="dom">Domov</button></div></section>`;
  $('#dom').onclick=()=>{ S=null; renderDomov(); };
  let v=null;
  if(online) v=await skolaSynchronizuj({ucet:U.uid});
  const ja=x=>(L.id&&x.id===L.id)||(L.klient&&x.klient===L.klient);
  const hot=v&&v.dokoncene.find(ja), ned=v&&v.nedokoncene.find(ja);
  delete U.data[pid];
  const box=$('#rozpis'), h=$('#suhrnH'); if(!box) return;
  if(ned){
    const m=/(\d+) z (\d+)/.exec(ned.chyba||''), chyb=m?(+m[2])-(+m[1]):0;
    h.textContent='Ešte to nie je celé';
    box.innerHTML=`<p>${m?`Hotové sú <b>${m[1]} z ${m[2]}</b> úloh — ${chyb===1?'chýba ešte <b>1 úloha</b>':`chýbajú ešte <b>${chyb} ${pl(chyb,'úloha','úlohy','úloh')}</b>`}.`:'Niektoré úlohy ešte chýbajú.'} Lekcia sa započíta, keď budú hotové všetky.</p>`;
    $('#suhrnTl').insertAdjacentHTML('afterbegin',`<button class="btn hot" type="button" id="doroben">▶ Dokončiť lekciu</button>`);
    $('#doroben').onclick=()=>{ S=null; skolaLekciaZacni(); };
    return;
  }
  h.textContent=nadpis;
  if(!hot){ box.innerHTML=`<p>Lekcia je uložená v zariadení. <b>Body pripíšeme, keď bude internet.</b></p>`; return; }
  box.innerHTML=skolaRozpisHtml(hot.rozpis);
  if((hot.rozpis.odznaky||[]).length||hot.rozpis.pct>=90) confetti();
}
function skolaRozpisHtml(r){
  const riadky=(r.body||[]).filter(b=>b.body>0).map(b=>`<li><span>${SKOLA_BODY_DOVOD[b.dovod]||b.dovod}${b.kluc?` <small class="muted">(${esc(skolaTemaNazov(b.kluc.split('.')[0],b.kluc.split('.')[1]))})</small>`:''}</span><b>+${b.body}</b></li>`).join('');
  const u=r.uroven||{};
  return `<p class="muted">${r.pct} % správne · týždeň ${Math.min(r.tyzden,7)} / 6</p><ul class="rozpis">${riadky}<li class="spolu"><span>Spolu</span><b>+${r.spolu} b</b></li></ul>
    ${(r.odznaky||[]).length?`<h3>Nový odznak</h3><div class="odznaky">${r.odznaky.map(o=>`<span class="odznak nove">${esc(skolaOdznakNazov(o))}</span>`).join('')}</div>`:''}
    <p class="small">Body spolu <b>${r.celkom}</b> · úroveň <b>${esc(u.nazov||'')}</b></p>`;
}

/* ================= náhľad rodiča: profil dieťaťa jeho obrazovkami ================= */
/* Rodič vidí presne to, čo dieťa (domov, lekcia, precvičovanie, látka), ale nič sa nezapisuje:
   lekcia sa na serveri nezačne ani nedokončí, odpovede nejdú do fronty ani do miestnej štatistiky.
   U.nahlad žije len v pamäti stránky — po obnovení stránky je zariadenie v bežnom režime. */
function skolaNahladZacni(pid){
  const p=skolaProfily().find(x=>x.id===pid); if(!p) return;
  U.nahlad={pid,profil:U.profil||null}; SKOLA.nahlad=true;
  U.rodic=false; U.profil=p; U.volba=null; U.den=null; U.tyzden=null; U.pushUkaz=null;
  renderDomov();
}
function skolaNahladZrus(){ const n=U.nahlad; U.nahlad=null; SKOLA.nahlad=false; return n; }
function skolaNahladSkonci(){
  const n=skolaNahladZrus(); if(!n) return;
  U.profil=n.profil; U.rodic=true; U.rodicProfil=n.pid; U.volba=null; U.den=null; U.tyzden=null;
  /* z predmetu (#mat) späť na domov bez ďalšieho smerovania */
  if(location.hash) try{ history.replaceState(null,'',location.pathname+location.search); }catch(e){}
  renderDomov();
}
function skolaNahladPas(){
  let el=document.getElementById('nahladPas');
  if(!U.nahlad){ if(el) el.remove(); document.body.classList.remove('nahlad'); return; }
  const p=skolaProfily().find(x=>x.id===U.nahlad.pid);
  if(!el){ el=document.createElement('div'); el.id='nahladPas'; el.className='nahladpas'; el.setAttribute('role','status'); document.body.appendChild(el); }
  el.innerHTML=`<span>👁 Náhľad: <b>${esc(p?p.meno:'')}</b> · nič sa nezapisuje</span><button class="btn sm" type="button" id="nahladVon" aria-label="Späť na prehľad rodiča">← Späť</button>`;
  el.querySelector('#nahladVon').onclick=skolaNahladSkonci;
  document.body.classList.add('nahlad');
}

/* ================= rodičovský režim (§2.3) ================= */
async function skolaRodic(){
  const prof=skolaProfily();
  if(!prof.length){ skolaRodicBezProfilu(); return; }
  if(!U.rodicProfil||!prof.some(p=>p.id===U.rodicProfil)) U.rodicProfil=(U.profil&&U.profil.id)||prof[0].id;
  const pid=U.rodicProfil, prf=prof.find(p=>p.id===pid);
  const taby=[['prehlad','Prehľad'],['chyby','Chyby'],['nedari','Kde sa nedarí'],['celky','Celky'],['prijimacky','Prijímačky'],['nastavenia','Nastavenia']];
  const hlav=`<section class="card"><div class="qtop"><span class="tag">🔑 Rodič · ${esc(U.email)}</span><span class="sp"></span>${U.zar&&U.zar.rezim==='rodic'?'':`<button class="x" type="button" id="rodicVon" aria-label="Zavrieť rodičovský režim">✕</button>`}</div>
    ${prof.length>1?`<div class="chips">${prof.map(p=>`<button class="chip" type="button" data-rp="${p.id}" aria-pressed="${p.id===pid}">${avatar(p.avatar)} ${esc(p.meno)}</button>`).join('')}</div>`:''}
    <div class="row"><button class="btn ghost sm" type="button" id="nahladOtvor" title="Uvidíš tie isté obrazovky ako dieťa; nič sa nezapíše.">👁 Otvoriť profil: ${avatar(prf.avatar)} ${esc(prf.meno)}</button></div>
    <div class="chips taby">${taby.map(([k,n])=>`<button class="chip" type="button" data-tab="${k}" aria-pressed="${U.rodicTab===k}">${n}</button>`).join('')}</div></section>`;
  app.innerHTML=hlav+`<div id="rodicObsah"><section class="card"><p class="muted">Načítavam…</p></section></div>`;
  const zapojHlavu=()=>{
    const v=$('#rodicVon'); if(v) v.onclick=()=>{ U.rodic=false; renderDomov(); };
    const no=$('#nahladOtvor'); if(no) no.onclick=()=>skolaNahladZacni(pid);
    app.querySelectorAll('[data-rp]').forEach(b=>b.onclick=()=>{ U.rodicProfil=b.dataset.rp; renderDomov(); });
    app.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{ U.rodicTab=b.dataset.tab; renderDomov(); });
  };
  zapojHlavu();
  if(U.rodicTab==='nastavenia'){ skolaNastavenia(); return; }
  try{ await Promise.all(SKOLA_PREDMETY.map(x=>skolaNacitajPredmet(x.id))); }catch(e){ console.error(e); }
  const d=U.data[pid]||await skolaProfilNacitaj(pid);
  if(!U.rodic||U.rodicProfil!==pid) return;
  const box=$('#rodicObsah'); if(!box) return;
  if(!d.prehlad){ box.innerHTML=`<section class="card"><p class="muted">${esc(d.chyba||'Stav profilu sa nenačítal.')}</p></section>`; return; }
  const ph=d.prehlad;
  if(U.rodicTab==='chyby'){ window.scrollTo(0,0); await skolaRodicChyby(box,prf); return; }
  if(U.rodicTab==='prehlad') box.innerHTML=skolaRodicPrehlad(prf,ph,d);
  else if(U.rodicTab==='nedari'){ box.innerHTML=skolaRodicNedari(ph); skolaNedariZapoj(ph); }
  else if(U.rodicTab==='celky') box.innerHTML=`<section class="card"><div class="ctitle"><span class="badge">🗺️</span><h2>Celky</h2></div><p class="muted small">✓ zvládnutý (previerka ≥ 80 %) · ● aktuálny · ⏸ odložený — slabé miesta sa vracajú v lekciách · % = posledná previerka</p>${skolaMapaCelkov(ph,false)}</section>`;
  else if(U.rodicTab==='prijimacky') box.innerHTML=skolaRodicPrijimacky(ph);
  box.insertAdjacentHTML('beforeend',skolaStavFrontyHtml());
  window.scrollTo(0,0);
}
function skolaRodicBezProfilu(){
  app.innerHTML=`<section class="card pop"><div class="ctitle"><span class="badge">👋</span><h2>Vitaj v eŠkole</h2></div>
    <p>Účet <b>${esc(U.email)}</b> je schválený. Založ profil dieťaťa — stačí krstné meno (alebo prezývka) a obrázok.</p></section>
    ${skolaProfilFormular(null)}
    <div class="row"><button class="btn ghost sm" type="button" id="odhl">Odhlásiť sa</button></div>`;
  skolaProfilFormularZapoj(null); $('#odhl').onclick=skolaOdhlasit;
}
function skolaRodicPrehlad(prf,ph,d){
  const dnes=ph.dnes, sk=skolaPlanSkusky(ph,dnes,{mat:skolaStopa('mat',ph,90),sjl:skolaStopa('sjl',ph,90)});
  const hot=new Map((ph.lekcie||[]).map(l=>[l.datum,l]));
  const pond=skolaPondelok(dnes), tyzdne=[];
  for(let w=7;w>=0;w--){
    const od=skolaDatumPosun(pond,-7*w);
    const dni=SKOLA_DNI.map((_,i)=>{ const dd=skolaDatumPosun(od,i), l=hot.get(dd); return {dd,l}; });
    tyzdne.push({od,dni,n:dni.filter(x=>x.l&&x.l.stav==='hotova').length});
  }
  const od=pond+'T00:00:00', min=Math.round(((d.casy&&d.casy.pokusy)||[]).filter(x=>x.k>=od).reduce((s,x)=>s+Math.min(x.s||0,300),0)/60);
  const u=ph.uroven||{};
  const rozdiel=sk.rozdiel;
  return `<section class="card"><div class="ahoj"><span class="av">${avatar(prf.avatar)}</span><div><h2>${esc(prf.meno)}</h2>
    <p class="small"><b>${ph.body}</b> b · ${esc(u.nazov||'')}${ph.seria?` · 🔥 séria ${ph.seria}`:''} · tento týždeň ${min} min</p></div></div></section>
  <section class="card"><div class="ctitle"><span class="badge">🎯</span><h3>Plán do skúšky</h3></div>
    <p>Prijímačky <b>${skolaDatumText(sk.datum)}</b>${sk.predbezne?' <span class="tag hot">predbežne</span> <span class="muted small">— presný dátum zadáte v Nastaveniach</span>':''}</p>
    <p>Celok <b>${sk.celokCislo} z ${sk.celkov}</b> · ${rozdiel>0?`náskok <b class="good">+${rozdiel}</b> ${pl(rozdiel,'lekcia','lekcie','lekcií')}`:rozdiel<0?`sklz <b class="bad">${rozdiel}</b> ${pl(-rozdiel,'lekcia','lekcie','lekcií')}`:'presne podľa plánu'}</p>
    <p class="muted small">Do ${skolaDatumText(skolaDatumPosun(sk.datum,-14))} zostáva ${sk.tyzdne} ${pl(sk.tyzdne,'týždeň','týždne','týždňov')} × 6 lekcií = ${sk.dostupne}; zvyšné lekcie celkov: ${sk.potrebne}. Posledné 2 týždne sú záverečné opakovanie.</p>
    ${sk.skracovanie?`<p class="note">Sklz je väčší ako 6 lekcií, preto appka skracuje celky: druhá lekcia celku sa preskočí už pri 80 % v prvej. Sama viac ako jednu lekciu denne nepridá — lekcie navyše (dorobiť zmeškaný deň, ísť dopredu) sú na dieťati.</p>`:''}
    ${sk.zaverecne?`<p class="note">Beží záverečné opakovanie: lekcie sú zo slabých miest a zo skúškových úloh.</p>`:''}</section>
  <section class="card"><div class="ctitle"><span class="badge">📅</span><h3>Splnené dni</h3></div>
    <table class="kal"><thead><tr><th></th>${SKOLA_DNI.map(x=>`<th>${x}</th>`).join('')}<th></th></tr></thead><tbody>
    ${tyzdne.map(t=>`<tr><th>${(+t.od.slice(8))+'.'+(+t.od.slice(5,7))+'.'}</th>${t.dni.map(x=>{ const ok=x.l&&x.l.stav==='hotova', k=ok?skolaLekciaKedy(x.l):'vcas';
      return `<td class="${ok?'ok':x.l?'roz':''}${k!=='vcas'?' posun':''}${x.dd===dnes?' dnes':''}" title="${skolaDatumText(x.dd)}${x.l?' · '+(x.l.predmet==='mat'?'matematika':'slovenčina')+(x.l.spolu?' '+x.l.spravne+'/'+x.l.spolu:''):''}${k==='dorobena'?' · dorobená '+skolaDatumText(skolaDen(new Date(x.l.koniec))):k==='vopred'?' · urobená vopred '+skolaDatumText(skolaDen(new Date(x.l.koniec))):''}">${ok?(x.l.predmet==='mat'?'M':'S'):''}</td>`; }).join('')}<td class="${t.n>=6?'good':''}">${t.n}/6</td></tr>`).join('')}
    </tbody></table><p class="muted small">M = matematika, S = slovenčina; podčiarknuté = dorobená neskôr alebo urobená vopred; svetlé = lekcia začatá, nedokončená.</p></section>`;
}
function skolaRodicNedari(ph){
  const n=ph.nedari||[];
  if(!n.length) return `<section class="card"><div class="ctitle"><span class="badge">✅</span><h2>Kde sa nedarí</h2></div><p class="muted">Zatiaľ nič — žiadna zručnosť nemá posledné pokusy pod 60 % ani dve chyby za sebou.</p></section>`;
  return `<section class="card"><div class="ctitle"><span class="badge">🧩</span><h2>Kde sa nedarí</h2></div>
    <p class="muted small">Zručnosť sa sem dostane pri úspešnosti posledných 5 pokusov pod 60 % alebo pri dvoch chybách za sebou v rôznych dňoch. Lekcie sa k nej samy vracajú.</p>
    ${n.map((z,i)=>{ const ok=(z.posledne||[]).filter(Boolean).length, sp=(z.posledne||[]).length;
      return `<div class="mist" data-nedari="${i}"><div class="h"><span class="tag">${esc(skolaTemaNazov(z.predmet,z.tema))}</span><b>${esc(skolaTypUlohy(z.kluc))}</b><span class="sp"></span><button class="btn sm lat" type="button" data-latka="${esc(z.predmet+'.'+z.tema)}">📖 Látka</button></div>
        <div class="small muted">posledné pokusy: ${ok} z ${sp} správne · krabička ${z.box} z 5</div>
        <ul class="chyby">${(z.chyby||[]).map((c,j)=>`<li><span class="muted small">${skolaDatumText(String(c.kedy).slice(0,10))}</span> odpoveď: <b>${esc(c.odpoved||'–')}</b><span class="spr" data-spr="${i}-${j}"></span></li>`).join('')}</ul></div>`; }).join('')}</section>`;
}
function skolaNedariZapoj(ph){
  app.querySelectorAll('[data-latka]').forEach(b=>b.onclick=async()=>{ const [pr,tid]=b.dataset.latka.split('.'); P=await skolaNacitajPredmet(pr); openLesson(tid); });
  skolaSpravneOdpovede(ph).catch(e=>console.error('škola: správne odpovede',e));
}
/* Správne riešenie k zlej odpovedi: pokus z lekcie má v pláne lekcie kľúč a seed
   (poradie pokusov v lekcii = poradie úloh). Pokus z voľného tréningu seed na
   serveri nemá (návrh admin_111) — vtedy sa správne riešenie neukáže. */
async function skolaSpravneOdpovede(ph){
  const n=ph.nedari||[]; if(!n.length||!SKOLA.sb||skolaBezSiete()) return;
  const kluce=n.map(z=>z.kluc);
  const zle=await SKOLA.sb.from('skola_pokusy').select('kluc,kedy,lekcia_id,odpoved').eq('profil_id',U.rodicProfil).eq('spravne',false).in('kluc',kluce).order('kedy',{ascending:false}).limit(60);
  if(zle.error) throw zle.error;
  const lekcie=[...new Set(zle.data.map(x=>x.lekcia_id).filter(Boolean))];
  if(!lekcie.length) return;
  const [pl_,po]=await Promise.all([
    SKOLA.sb.from('skola_lekcie').select('id,plan').in('id',lekcie),
    SKOLA.sb.from('skola_pokusy').select('lekcia_id,kluc,kedy').in('lekcia_id',lekcie).order('kedy',{ascending:true}).limit(1000)]);
  if(pl_.error||po.error) throw pl_.error||po.error;
  const plany=new Map(pl_.data.map(x=>[x.id,x.plan]));
  /* čas porovnávať ako čas: jsonb aj PostgREST píšu zlomky sekundy bez koncových núl, JS ich dopĺňa */
  const ms=x=>new Date(x).getTime();
  n.forEach((z,i)=>(z.chyby||[]).forEach((c,j)=>{
    const x=zle.data.find(y=>y.kluc===z.kluc&&ms(y.kedy)===ms(c.kedy)&&y.lekcia_id); if(!x) return;
    const poradie=po.data.filter(y=>y.lekcia_id===x.lekcia_id), idx=poradie.findIndex(y=>ms(y.kedy)===ms(x.kedy)&&y.kluc===x.kluc);
    const ul=(plany.get(x.lekcia_id)||{}).ulohy||[];
    const u=ul[idx]&&ul[idx].kluc===x.kluc?ul[idx]:(ul.filter(y=>y.kluc===x.kluc).length===1?ul.find(y=>y.kluc===x.kluc):null);
    if(!u||!skolaGen(u.kluc)) return;
    const Q=skolaUloha(u.kluc,u.seed), el=app.querySelector(`[data-spr="${i}-${j}"]`);
    if(el) el.innerHTML=` · správne: <b class="good">${ansShow(Q)}</b>`;
  }));
}
/* ================= univerzálna tlač: samostatný dokument → PDF cez prehliadač ================= */
/* Zostaví samostatný HTML dokument (vlastné štýly, nič z appky) a vytlačí ho cez
   skrytý iframe — na PC aj mobile dá dialóg „Uložiť ako PDF“. Farby sa tlačia
   (print-color-adjust). telo = hotové HTML, styl = CSS špecifické pre dokument. */
const SKOLA_TLAC_CSS='@page{size:A4;margin:14mm 12mm}*{box-sizing:border-box}html,body{margin:0;padding:0}'
  +'body{font:15px/1.5 -apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:#1b1630;-webkit-print-color-adjust:exact;print-color-adjust:exact}';
function skolaTlacDokument(titul,telo,styl){
  const doc='<!DOCTYPE html><html lang="sk"><head><meta charset="utf-8">'
    +'<meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(titul||'eŠkola')+'</title>'
    +'<style>'+SKOLA_TLAC_CSS+(styl||'')+'</style></head><body>'+telo+'</body></html>';
  const ifr=document.createElement('iframe');
  ifr.setAttribute('aria-hidden','true'); ifr.tabIndex=-1;
  ifr.style.cssText='position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
  let hotovo=false; const uprac=()=>{ if(hotovo) return; hotovo=true; setTimeout(()=>{ try{ ifr.remove(); }catch(e){} },800); };
  ifr.onload=()=>{ const w=ifr.contentWindow; if(!w){ uprac(); return; }
    try{ w.onafterprint=uprac; w.focus();
      setTimeout(()=>{ try{ w.print(); }catch(e){ console.error('škola: tlač',e); uprac(); } },150);
      setTimeout(uprac,120000);
    }catch(e){ console.error('škola: tlač',e); uprac(); } };
  document.body.appendChild(ifr); ifr.srcdoc=doc;
}

/* ================= rodič: nesprávne úlohy s postupom riešenia ================= */
/* Zadanie sa obnoví z kľúča a seedu úlohy. Nové pokusy nesú seed (admin_114); staršie pokusy
   z lekcie ho majú v pláne lekcie (n-tý pokus s kľúčom = n-tá úloha plánu s tým kľúčom).
   Staršie voľné precvičovanie seed nemá — tam ostane len odpoveď. Obnovená úloha sa overí
   proti uloženej odpovedi: keby sa generátor medzitým zmenil, zadanie sa radšej neukáže. */
const SKOLA_ZDROJ_NAZOV={lekcia:'lekcia',trening:'precvičovanie',prijimacka:'cvičná prijímačka'};
function skolaChybaUloha(x,seed){
  const g=skolaGen(x.kluc); if(seed==null||!g) return null;
  let Q; try{ Q=makeQ(g,x.druh==='mc'&&g.k==='open'?'mc':undefined,seed); }catch(e){ return null; }
  if(x.druh&&Q.kind!==x.druh) return null;
  const pomoc=/^s postupom: /.test(x.odpoved||''), txt=String(x.odpoved||'').replace(/^s postupom: /,'');
  let a;
  if(Q.kind==='open') a=txt;
  else {
    const casti=Q.kind==='mc'?[txt]:txt.split(' · '), idx=casti.map(c=>LET.indexOf(c.charAt(0)));
    if(idx.some(i=>i<0||i>=Q.opts.length)) return null;
    if(!Q.optFigs){ const cak=idx.map(i=>LET[i]+') '+bezHtml(Q.opts[i])).join(' · '); if(cak.slice(0,txt.length)!==txt) return null; }
    a=Q.kind==='mc'?idx[0]:idx;
  }
  const dobre=grade(Q,a);
  /* zapísaná chyba, ktorú by obnovená úloha uznala: pri možnostiach to nie je tá istá úloha;
     pri písanej odpovedi sa medzitým zmiernila kontrola zápisu (napr. „1500,2499“) */
  if(dobre&&!pomoc&&Q.kind!=='open') return null;
  return {Q,a,pomoc,dobre,neuznana:dobre&&!pomoc};
}
async function skolaChybyNacitaj(pid){
  const q=await SKOLA.sb.from('skola_pokusy').select('id,kluc,kedy,lekcia_id,odpoved,druh,zdroj,seed').eq('profil_id',pid).eq('spravne',false).order('kedy',{ascending:false}).limit(60);
  if(q.error) throw q.error;
  const lekcie=[...new Set(q.data.filter(x=>x.seed==null&&x.lekcia_id).map(x=>x.lekcia_id))];
  const plany=new Map(); let por=[];
  if(lekcie.length){
    const [pl_,po]=await Promise.all([
      SKOLA.sb.from('skola_lekcie').select('id,plan').in('id',lekcie),
      SKOLA.sb.from('skola_pokusy').select('id,lekcia_id,kluc,kedy').in('lekcia_id',lekcie).order('kedy',{ascending:true}).order('id',{ascending:true}).limit(1000)]);
    if(pl_.error||po.error) throw pl_.error||po.error;
    for(const x of pl_.data) plany.set(x.id,x.plan); por=po.data;
  }
  return q.data.map(x=>{
    let seed=x.seed;
    if(seed==null&&x.lekcia_id){
      const n=por.filter(y=>y.lekcia_id===x.lekcia_id&&y.kluc===x.kluc).findIndex(y=>y.id===x.id);
      const ul=((plany.get(x.lekcia_id)||{}).ulohy||[]).filter(u=>u.kluc===x.kluc);
      /* úloha, ktorá je v pláne raz, mohla dostať viac odpovedí (lekcia pred 2026.12.10-AI sa po prerušení opakovala) */
      const uloha=ul.length===1?ul[0]:n>=0?ul[n]:null;
      if(uloha) seed=uloha.seed;
    }
    return {...x,u:skolaChybaUloha(x,seed)};
  });
}
function skolaChybaHtml(x){
  const [pr,tema]=String(x.kluc).split('.'), u=x.u, Q=u&&u.Q;
  const pomoc=/^s postupom: /.test(x.odpoved||''), txt=String(x.odpoved||'').replace(/^s postupom: /,'')||'–';
  const kedy=new Date(x.kedy), cas=String(kedy.getHours()).padStart(2,'0')+':'+String(kedy.getMinutes()).padStart(2,'0');
  const stav=pomoc?(u&&u.dobre?'<span class="tag g">🪜 správne, ale s postupom</span>':'<span class="tag hot">🪜 s postupom, nesprávne</span>')
    :u&&u.neuznana?'<span class="tag g">✓ správna odpoveď, vtedy neuznaná</span>':'';
  let telo;
  if(Q){
    const moznosti=Q.kind==='open'?'':`<ul class="moznosti${Q.optFigs?' figs':''}">${Q.opts.map((o,i)=>{ const spr=Q.kind==='mc'?i===Q.a:Q.ok[i], zvol=Q.kind==='mc'?u.a===i:u.a.includes(i);
      return `<li class="${spr?'spr':''}${zvol?' zvol':''}"><b>${LET[i]}</b> ${Q.optFigs?o:`<span>${o}</span>`}${spr?' <span class="good">✓ správne</span>':''}${zvol?` <span class="${spr?'good':'bad'}">← odpoveď dieťaťa</span>`:''}${Q.kind==='multi'&&Q.why&&Q.why[i]?` <span class="muted small">(${Q.why[i]})</span>`:''}</li>`; }).join('')}</ul>`;
    telo=`${passHTML(Q,false)}<div class="qtext">${Q.q}</div>${Q.fig?`<div class="fig">${Q.fig}</div>`:''}${moznosti}
      <div class="small">Odpoveď dieťaťa: <b class="${u.dobre?'good':'bad'}">${esc(txt)}</b> · Správne: <b class="good">${ansShow(Q)}</b></div>
      ${u.neuznana?'<p class="small muted">Táto odpoveď je správna — appka ju vtedy neuznala pre spôsob zápisu. Kontrola je odvtedy opravená.</p>':''}
      <details class="postup" open><summary>🪜 Postup riešenia</summary><ol class="steps">${Q.ex.map(s=>`<li>${s}</li>`).join('')}</ol></details>`;
  } else {
    telo=`<div class="small">Odpoveď dieťaťa: <b class="bad">${esc(txt)}</b></div>
      <p class="muted small">Presné zadanie tejto úlohy sa neuložilo${x.zdroj==='lekcia'?'':' (staršie voľné precvičovanie)'} — postup k tomuto typu úloh je v látke.</p>`;
  }
  return `<div class="mist chyba"><div class="h"><span class="tag">${esc(skolaTemaNazov(pr,tema))}</span><b>${esc(skolaTypUlohy(x.kluc))}</b>${stav}<span class="sp"></span><button class="btn sm lat" type="button" data-latka="${esc(pr+'.'+tema)}">📖 Látka</button></div>
    <div class="small muted">${cas} · ${SKOLA_ZDROJ_NAZOV[x.zdroj]||esc(x.zdroj||'')}</div>${telo}</div>`;
}
async function skolaRodicChyby(box,prf){
  const pid=prf.id;
  if(!SKOLA.sb||skolaBezSiete()){ box.innerHTML=`<section class="card"><div class="ctitle"><span class="badge">🧮</span><h2>Chyby a postup riešenia</h2></div><p class="muted">Treba internet — nesprávne úlohy sa načítajú zo servera.</p></section>`; return; }
  box.innerHTML=`<section class="card"><p class="muted">Načítavam nesprávne úlohy…</p></section>`;
  let z;
  try{ z=await skolaChybyNacitaj(pid); }
  catch(e){ console.error('škola: chyby',e); if($('#rodicObsah')===box&&U.rodicTab==='chyby') box.innerHTML=`<section class="card"><p class="muted">Nesprávne úlohy sa nenačítali — skús to o chvíľu.</p></section>`; return; }
  if($('#rodicObsah')!==box||U.rodicTab!=='chyby'||U.rodicProfil!==pid||!U.rodic) return;
  const hlava=`<div class="ctitle"><span class="badge">🧮</span><h2>Chyby a postup riešenia</h2></div>`;
  if(!z.length){ box.innerHTML=`<section class="card">${hlava}<p class="muted">Zatiaľ žiadna nesprávna odpoveď. 🎉</p></section>`; return; }
  const KROK=15; let vidno=KROK;
  const kresli=()=>{
    const dni=[]; for(const x of z.slice(0,vidno)){ const dd=skolaDen(new Date(x.kedy)); if(!dni.length||dni[dni.length-1].dd!==dd) dni.push({dd,x:[]}); dni[dni.length-1].x.push(x); }
    box.innerHTML=`<section class="card">${hlava}
      <p class="muted small">Úlohy, pri ktorých odpoveď nebola správna — zadanie, odpoveď dieťaťa, správny výsledok a postup krok za krokom. Sú tu aj úlohy vyriešené s tlačidlom 🪜 Postup (rátajú sa ako nesprávne, aby sa vrátili).</p>
      <div class="row"><button class="btn" type="button" id="chybyPdf">🖨️ Pracovný list na tlač (PDF)</button></div>
      <p class="muted small">Ku každému typu chyby vzor s postupom a cvičná úloha s novými číslami; kľúč so správnymi výsledkami je na konci (zakry si ho).</p>
      ${dni.map(d=>`<h3 class="chyby-den">${skolaDenKratko(d.dd)} <small class="muted">· ${d.x.length} ${pl(d.x.length,'úloha','úlohy','úloh')}</small></h3>${d.x.map(skolaChybaHtml).join('')}`).join('')}
      ${z.length>vidno?`<div class="row"><button class="btn ghost" type="button" id="chybyViac">Zobraziť staršie (${z.length-vidno})</button></div>`:z.length>=60?'<p class="muted small">Zobrazuje sa posledných 60 nesprávnych odpovedí.</p>':''}</section>`;
    box.querySelectorAll('[data-latka]').forEach(b=>b.onclick=async()=>{ const [pr,tid]=b.dataset.latka.split('.'); P=await skolaNacitajPredmet(pr); openLesson(tid); });
    const v=$('#chybyViac'); if(v) v.onclick=()=>{ const y=window.scrollY; vidno+=KROK; kresli(); window.scrollTo(0,y); };
    const pb=$('#chybyPdf'); if(pb) pb.onclick=()=>{
      const model=skolaPracovnyListModel(z);
      if(!model.polozky.length){ alert('Pracovný list sa nedá zostaviť — pri týchto chybách sa neuložilo presné zadanie úlohy (staršie voľné precvičovanie).'); return; }
      const h=skolaPracovnyListHtml(model,{meno:prf.meno,datum:new Date().toLocaleDateString('sk-SK')});
      skolaTlacDokument(h.titul,h.telo,h.styl);
    };
  };
  kresli();
  box.insertAdjacentHTML('beforeend',skolaStavFrontyHtml());
}
function skolaRodicPrijimacky(ph){
  const pr=ph.prijimacky||[];
  const graf=id=>{ const x=pr.filter(p=>p.predmet===id); if(!x.length) return '<p class="muted small">Zatiaľ žiadna.</p>';
    const W=300,H=90, b=x.map((p,i)=>({x:x.length===1?W/2:10+i*(W-20)/(x.length-1),y:H-8-(p.body/p.max)*(H-16),p}));
    return `<svg class="graf" viewBox="0 0 ${W} ${H}" role="img" aria-label="Vývoj skóre"><line x1="0" x2="${W}" y1="${H-8-.7*(H-16)}" y2="${H-8-.7*(H-16)}" class="ciara70"/>
      <polyline points="${b.map(q=>q.x+','+q.y).join(' ')}" class="krivka"/>${b.map(q=>`<circle cx="${q.x}" cy="${q.y}" r="4"><title>${skolaDatumText(String(q.p.kedy).slice(0,10))}: ${q.p.body}/${q.p.max}</title></circle>`).join('')}</svg>
      <ul class="rozpis">${x.slice(-5).reverse().map(p=>`<li><span>${skolaDatumText(String(p.kedy).slice(0,10))}</span><b>${p.body} / ${p.max}</b></li>`).join('')}</ul>`; };
  return `<section class="card"><div class="ctitle"><span class="badge">⏱️</span><h2>Cvičné prijímačky</h2></div><p class="muted small">Voliteľné, v sobotu ich appka ponúkne. Čiarkovaná čiara = 70 %.</p>
    <h3>🔢 Matematika (/47)</h3>${graf('mat')}<h3>📖 Slovenčina (/80)</h3>${graf('sjl')}</section>`;
}

/* ================= push pripomienky (S3, admin_113) ================= */
/* Odber patrí prehliadaču (jeden endpoint na zariadenie): buď dieťaťu (profil), alebo
   rodičovi (null = večerný prehľad). Pravdu má server (skola_push_odbery, RLS); appka
   si v 'skola_push' pamätá len endpoint a komu patrí (obnova, keď ho prehliadač vymení).
   iPhone/iPad: len appka pridaná na plochu (iOS 16.4+). Zapína sa vždy kliknutím —
   povolenie upozornení prehliadač dá len na priamu akciu človeka. */
function skolaPushPodpora(){ return 'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window; }
function skolaJeIos(){ return /iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1); }
function skolaNaPloche(){ return !!(window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone===true; }
function skolaZB64u(s){ const t=s.replace(/-/g,'+').replace(/_/g,'/'); return Uint8Array.from(atob(t+'==='.slice((t.length+3)%4)),c=>c.charCodeAt(0)); }
function skolaB64u(buf){ return btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''); }
const skolaCas=t=>String(t||'').slice(0,5);
function skolaZariadenieNazov(){
  const ua=navigator.userAgent;
  const os=/iPhone/.test(ua)?'iPhone':/iPad/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)?'iPad':/Android/.test(ua)?'Android':/Mac/.test(ua)?'Mac':/Windows/.test(ua)?'Windows':/Linux/.test(ua)?'Linux':'zariadenie';
  const br=/Edg\//.test(ua)?'Edge':/Firefox\//.test(ua)?'Firefox':/CriOS|Chrome\//.test(ua)?'Chrome':/Safari\//.test(ua)?'Safari':'';
  return (os+(br?' · '+br:'')).slice(0,80);
}
/* kde sa povoľujú upozornenia stránky — Samsung Internet ich má inde ako Chrome */
function skolaPushKdePovolit(){
  const ua=navigator.userAgent, plocha=skolaNaPloche();
  if(/SamsungBrowser/.test(ua)) return (plocha
      ?'Otvor Samsung Internet → Menu ☰ → Nastavenia → Lokality a sťahovanie → Oznámenia a povoľ ezivnostnik.eu.'
      :'Ťukni na ikonu vľavo od adresy (zámok) → Oznámenia → Povoliť, alebo Menu ☰ → Nastavenia → Lokality a sťahovanie → Oznámenia.')
    +' Skontroluj aj Nastavenia telefónu → Aplikácie → Samsung Internet (aj eŠkola, ak je tam) → Upozornenia.';
  if(/Android/.test(ua)) return (plocha
      ?'Podrž ikonu eŠkoly na ploche → Informácie o aplikácii → Upozornenia → Povoliť.'
      :'Ťukni na ikonu vľavo od adresy (zámok) → Povolenia → Upozornenia → Povoliť.')
    +' Skontroluj aj Nastavenia telefónu → Aplikácie → prehliadač → Upozornenia.';
  return 'Klikni na ikonu vľavo od adresy (zámok) → Upozornenia → Povoliť.';
}
/* Samsung Internet, eŠkola pridaná na plochu (WebAPK): na Samsung Internete 31 (One UI 9 / Android 17)
   sa okno povolenia neukáže a requestPermission() sa nikdy nevyrieši; nepomôže ani ručné povolenie
   v nastaveniach — upozornenie sa do appky nedoručí (SamsungInternet/support#123). V Chrome na tom
   istom telefóne to ide, preto tu čakáme len krátko a pošleme do Chrome. */
function skolaSamsungAppka(){ return /SamsungBrowser/.test(navigator.userAgent)&&skolaNaPloche(); }
function skolaChromeOdkaz(){ return 'intent://'+location.host+location.pathname+'#Intent;scheme=https;package=com.android.chrome;end'; }
const SKOLA_PUSH_SAMSUNG='V eŠkole pridanej na plochu zo Samsung Internetu pripomienky nejdú — okno s povolením sa neukáže. Je to chyba Samsung Internetu, nastavením sa nedá opraviť. V Chrome fungujú: otvor eŠkolu v Chrome, prihlás sa a zapni pripomienku tam. Potom si ju z Chrome pridaj na plochu (Menu ⋮ → Pridať na plochu) a starú ikonu odstráň.';
function skolaPushChromeTlacidlo(hl,ano){
  const st=document.getElementById('pushChrome'); if(st) st.remove();
  if(!ano||!hl) return;
  hl.insertAdjacentHTML('afterend',`<div id="pushChrome"><div class="row"><a class="btn sm" href="${skolaChromeOdkaz()}">Otvoriť eŠkolu v Chrome</a></div><p class="muted small">Ak sa Chrome neotvorí, spusti ho ručne a zadaj adresu <b>${esc(location.host+location.pathname.replace(/index\.html$/,''))}</b>.</p></div>`);
}
const SKOLA_PUSH_PREKAZKA={
  ios:'Na iPhone a iPade chodia pripomienky len appke na ploche: v Safari ťukni na Zdieľať → Pridať na plochu, otvor eŠkolu z plochy a zapni ich tam (iOS 16.4 a novší).',
  nepodporuje:'Tento prehliadač pripomienky (upozornenia) nepodporuje.',
  get zakazane(){ return skolaSamsungAppka()?SKOLA_PUSH_SAMSUNG:'Upozornenia sú pre eŠkolu v prehliadači zakázané. '+skolaPushKdePovolit()+' Potom skús znova.'; }};
/* čakanie v prehliadači: okno povolenia sa niekde neukáže (tichý režim, Samsung) a sľub
   by visel navždy — tlačidlo by len zbledlo. Časy sú v objekte kvôli testom. */
const SKOLA_PUSH_CAS={povolenie:60000,samsung:8000,sw:10000,odber:30000};
const skolaPushStrop=(pr,ms,co)=>{ let t; return Promise.race([pr,new Promise((_,zle)=>{ t=setTimeout(()=>zle(Object.assign(new Error(co),{strop:true})),ms); })]).finally(()=>clearTimeout(t)); };
function skolaPushPovolenie(ms){
  if(Notification.permission!=='default') return Promise.resolve(Notification.permission);
  return new Promise(res=>{
    let hotovo=false, t=null, s=null;
    const koniec=v=>{ if(hotovo) return; hotovo=true; clearInterval(t); clearTimeout(s); res(v||Notification.permission); };
    /* starší Safari: callback; nové: Promise; niektoré sľub nevyriešia, len zmenia permission */
    try{ const pr=Notification.requestPermission(v=>koniec(v)); if(pr&&pr.then) pr.then(koniec,()=>koniec(Notification.permission)); }
    catch(e){ koniec(Notification.permission); }
    t=setInterval(()=>{ if(Notification.permission!=='default') koniec(Notification.permission); },700);
    s=setTimeout(()=>koniec(Notification.permission==='default'?'bez_okna':Notification.permission),ms||SKOLA_PUSH_CAS.povolenie);
  });
}
/* prečo sa tu pripomienky zapnúť nedajú ('' = dajú) */
function skolaPushPrekazka(){
  if(skolaJeIos()&&!skolaNaPloche()) return 'ios';
  if(!skolaPushPodpora()) return 'nepodporuje';
  if(Notification.permission==='denied') return 'zakazane';
  return '';
}
async function skolaPushRegistracia(){
  if(!skolaPushPodpora()) return null;
  try{ return await navigator.serviceWorker.getRegistration()||null; }catch(e){ return null; }
}
async function skolaPushOdber(){ const reg=await skolaPushRegistracia(); try{ return reg?await reg.pushManager.getSubscription():null; }catch(e){ return null; } }
/* zapnúť na tomto zariadení pre profil (uuid) alebo rodiča (null); priebeh(text) = čo sa práve deje */
async function skolaPushZapni(profil,priebeh){
  const krok=t=>{ try{ if(priebeh) priebeh(t); }catch(_){} };
  const sams=skolaSamsungAppka();
  const pr=skolaPushPrekazka(); if(pr) return {chyba:SKOLA_PUSH_PREKAZKA[pr],chrome:sams&&pr==='zakazane'};
  if(!SKOLA.sb||!U.sesia||navigator.onLine===false) return {chyba:'Treba internet — skús to, keď bude pripojenie.'};
  if(Notification.permission==='default') krok('Prehliadač sa pýta na povolenie upozornení — ťukni na Povoliť.');
  const pov=await skolaPushPovolenie(sams?SKOLA_PUSH_CAS.samsung:0);
  if(pov==='bez_okna') return sams?{chyba:SKOLA_PUSH_SAMSUNG,chrome:true}:{chyba:'Okno s povolením upozornení sa neukázalo. '+skolaPushKdePovolit()+' Potom skús znova.'};
  if(pov!=='granted') return {chyba:pov==='denied'?SKOLA_PUSH_PREKAZKA.zakazane:'Bez povolenia upozornení pripomienky nepôjdu — skús znova a ťukni na Povoliť.',chrome:sams&&pov==='denied'};
  krok('Zapínam pripomienku…');
  let reg=await skolaPushRegistracia();
  try{ if(!reg||!reg.active) reg=await skolaPushStrop(navigator.serviceWorker.ready,SKOLA_PUSH_CAS.sw,'service worker nie je pripravený'); }
  catch(e){ reg=null; }
  if(!reg) return {chyba:'Appka sa ešte neuložila do zariadenia — obnov stránku a skús znova.'};
  let sub;
  try{
    sub=await skolaPushStrop(reg.pushManager.getSubscription(),SKOLA_PUSH_CAS.odber,'prehliadač neodpovedal');
    const k=sub&&sub.options&&sub.options.applicationServerKey;
    if(sub&&k&&skolaB64u(k)!==SKOLA_VAPID){ await sub.unsubscribe(); sub=null; }
    if(!sub) sub=await skolaPushStrop(reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:skolaZB64u(SKOLA_VAPID)}),SKOLA_PUSH_CAS.odber,'prehliadač neodpovedal');
  }catch(e){
    console.error('škola: push odber',e);
    const samsI=/SamsungBrowser/.test(navigator.userAgent);
    return {chyba:'Prehliadač pripomienku nezapol ('+(e&&e.message||e)+').'+(e&&e.strop?' Skús to ešte raz'+(samsI?'; ak to nepôjde, otvor eŠkolu v Chrome a zapni ju tam.':'.'):''),chrome:samsI};
  }
  krok('Ukladám…');
  return skolaPushUlozOdber(sub,profil);
}
async function skolaPushUlozOdber(sub,profil){
  const j=sub.toJSON(), k=j.keys||{};
  const r=await skolaRpc('skola_push_uloz',{p_profil:profil||null,p:{endpoint:j.endpoint,p256dh:k.p256dh,auth:k.auth,zariadenie:skolaZariadenieNazov()}});
  if(r.chyba) return {chyba:r.siet?'Bez internetu — skús to, keď bude pripojenie.':'Neuložilo sa: '+r.chyba};
  skolaLsUloz('skola_push',{endpoint:j.endpoint,pre:profil||null,ucet:U.uid});
  return {ok:true};
}
async function skolaPushVypni(){
  const sub=await skolaPushOdber(), ls=skolaLsCitaj('skola_push');
  const e=sub?sub.endpoint:ls&&ls.endpoint;
  if(e&&SKOLA.sb&&U.sesia) await skolaRpc('skola_push_zmaz',{p_endpoint:e});
  if(sub){ try{ await sub.unsubscribe(); }catch(_){} }
  skolaLsUloz('skola_push',null);
}
/* prehliadač mohol odber vymeniť alebo zahodiť — pri štarte ho potichu obnoviť */
async function skolaPushSkontroluj(){
  const ls=skolaLsCitaj('skola_push');
  if(!ls||!ls.endpoint||ls.ucet!==U.uid||skolaPushPrekazka()||Notification.permission!=='granted'||navigator.onLine===false) return;
  try{
    const reg=await skolaPushRegistracia(); if(!reg) return;
    let sub=await reg.pushManager.getSubscription();
    if(sub&&sub.endpoint===ls.endpoint) return;
    if(!sub) sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:skolaZB64u(SKOLA_VAPID)});
    await skolaRpc('skola_push_zmaz',{p_endpoint:ls.endpoint});
    await skolaPushUlozOdber(sub,ls.pre);
  }catch(e){ console.error('škola: obnova pripomienok',e); }
}
async function skolaPushSkuska(){
  const sub=await skolaPushOdber(); if(!sub) return {chyba:'Toto zariadenie nemá zapnuté pripomienky.'};
  if(!SKOLA.sb||!U.sesia||navigator.onLine===false) return {chyba:'Treba internet.'};
  let tok; try{ tok=(await SKOLA.sb.auth.getSession()).data.session.access_token; }catch(e){ return {chyba:'Prihlásenie vypršalo — obnov stránku.'}; }
  try{
    const r=await fetch(SKOLA_PUSH_FN,{method:'POST',headers:{'Content-Type':'application/json',apikey:SKOLA_SB_KEY,Authorization:'Bearer '+tok},body:JSON.stringify({akcia:'skuska',endpoint:sub.endpoint})});
    const j=await r.json().catch(()=>({}));
    if(r.ok) return {ok:true};
    if(j.kod==='prepadol') skolaLsUloz('skola_push',null);
    return {chyba:j.error||('Chyba servera '+r.status+'.')};
  }catch(e){ return {chyba:'Server neodpovedá — skús o chvíľu.'}; }
}
/* karta na domove dieťaťa: len na zariadení, ktoré mu patrí, kým pripomienku nezapne alebo neodmietne */
function skolaPushZapnuteMu(p){ const ls=skolaLsCitaj('skola_push')||{}; return ls.ucet===U.uid&&ls.pre===p.id; }
function skolaPushKartaDietata(p){
  if(U.offline||skolaPushZapnuteMu(p)) return '';
  const pr=skolaPushPrekazka(), ls=skolaLsCitaj('skola_push')||{};
  /* sama sa ukáže len na zariadení dieťaťa; inak (aj po „Nie, ďakujem“) cez 🔔 Pripomienka v päte */
  if(U.pushUkaz!==p.id&&(!U.zar||U.zar.profil!==p.id||pr==='nepodporuje'||(ls.ucet===U.uid&&ls.skryte===p.id))) return '';
  return `<section class="card" id="pushKarta"><div class="ctitle"><span class="badge">🔔</span><h3>Pripomienka lekcie</h3></div>
    <p class="small">Pripomeniem ti o <b>${skolaCas(p.cas_pripomienky)||'17:00'}</b>, ak ešte nebudeš mať dnešnú lekciu hotovú.</p>
    ${pr?`<p class="muted small">${SKOLA_PUSH_PREKAZKA[pr]}</p>`:''}
    <div class="row">${pr==='ios'||pr==='nepodporuje'?'':`<button class="btn" type="button" id="pushZapni">🔔 Zapnúť pripomienku</button>`}<button class="btn ghost sm" type="button" id="pushNie">Nie, ďakujem</button></div>
    <p class="hlaska" id="pushHl" role="status"></p></section>`;
}
function skolaPushKartaZapoj(p){
  const k=$('#pushKarta'); if(!k) return;
  if(U.pushPosun){ U.pushPosun=false; setTimeout(()=>{ try{ k.scrollIntoView({block:'center',behavior:RM()?'auto':'smooth'}); }catch(e){} },0); }
  const z=$('#pushZapni'), hl=$('#pushHl');
  if(z) z.onclick=async()=>{
    z.disabled=true; hl.className='hlaska info'; hl.textContent='Zapínam…'; skolaPushChromeTlacidlo();
    const r=await skolaPushZapni(p.id,t=>{ hl.className='hlaska info'; hl.textContent=t; });
    if(r.ok) k.innerHTML=`<div class="ctitle"><span class="badge">🔔</span><h3>Pripomienka je zapnutá ✓</h3></div><p class="muted small">Čas pripomienky môže zmeniť rodič v Nastaveniach.</p>`;
    else { hl.className='hlaska'; hl.textContent=r.chyba; z.disabled=false; z.textContent='🔔 Skúsiť znova'; skolaPushChromeTlacidlo(hl,r.chrome); }
  };
  $('#pushNie').onclick=()=>{ skolaLsUloz('skola_push',{...(skolaLsCitaj('skola_push')||{}),skryte:p.id,ucet:U.uid}); U.pushUkaz=null; k.remove();
    const pata=app.querySelector('.pata-uctu'); if(pata&&!$('#pushUkaz')){ pata.outerHTML=skolaDomovPata(true); skolaDomovPataZapoj(); } };
}
/* nastavenia rodiča: časy a komu idú pripomienky z tohto zariadenia */
function skolaPushNastaveniaHtml(prof){
  const n=U.stav.nastavenia||{}, rez=n.vecer_rezim||'ohrozenie';
  return `<section class="card" id="pushNast"><div class="ctitle"><span class="badge">🔔</span><h3>Pripomienky</h3></div>
    <p class="muted small">Prídu ako upozornenie na zariadenie, kde sú zapnuté (môžu meškať pár minút). Dieťaťu len vtedy, keď dnešnú lekciu ešte nemá — urobená vopred stačí.</p>
    <form id="fPush" class="formular" novalidate>
      ${prof.map(p=>`<label>${esc(p.meno)} — pripomienka o<input type="time" data-cas="${p.id}" value="${skolaCas(p.cas_pripomienky)||'17:00'}" required></label>`).join('')}
      <label>Rodičovi večer<select id="vRezim">${[['ohrozenie','len keď dnešná lekcia chýba'],['kazdy_den','každý deň krátky súhrn'],['vypnute','neposielať']].map(([k,t])=>`<option value="${k}"${k===rez?' selected':''}>${t}</option>`).join('')}</select></label>
      <label>Večer o<input type="time" id="vCas" value="${skolaCas(n.vecer_cas)||'20:00'}" required></label>
      <div class="row"><button class="btn sm" type="submit">Uložiť časy</button></div><p class="hlaska" id="pushNastHl" role="status"></p></form>
    <h4>Na tomto zariadení</h4><div id="pushZar"><p class="muted small">Zisťujem…</p></div></section>`;
}
function skolaPushNastaveniaZapoj(prof){
  const f=$('#fPush'); if(!f) return;
  f.onsubmit=async e=>{
    e.preventDefault();
    const hl=$('#pushNastHl'); hl.classList.remove('ok'); hl.textContent='';
    const re=/^([01][0-9]|2[0-3]):[0-5][0-9]$/;
    const casy=[...f.querySelectorAll('[data-cas]')].map(i=>({id:i.dataset.cas,cas:i.value.slice(0,5)}));
    const vCas=$('#vCas').value.slice(0,5), vRez=$('#vRezim').value;
    if(casy.some(c=>!re.test(c.cas))||!re.test(vCas)){ hl.textContent='Zadaj čas v tvare hh:mm.'; return; }
    const teraz=skolaProfily();
    for(const c of casy){
      const p=teraz.find(x=>x.id===c.id); if(p&&skolaCas(p.cas_pripomienky||'17:00')===c.cas) continue;
      const r=await skolaRpc('skola_profil_uloz',{p_id:c.id,p:{cas_pripomienky:c.cas}});
      if(r.chyba){ hl.textContent=r.siet?'Bez internetu — ulož, keď bude pripojenie.':'Neuložilo sa: '+r.chyba; return; }
    }
    const n=U.stav.nastavenia||{};
    if(skolaCas(n.vecer_cas||'20:00')!==vCas||(n.vecer_rezim||'ohrozenie')!==vRez){
      const r=await skolaRpc('skola_nastavenia_uloz',{p:{vecer_cas:vCas,vecer_rezim:vRez}});
      if(r.chyba){ hl.textContent=r.siet?'Bez internetu — ulož, keď bude pripojenie.':'Neuložilo sa: '+r.chyba; return; }
    }
    await skolaStavNacitaj();
    hl.classList.add('ok'); hl.textContent='Uložené ✓';
  };
  skolaPushZariadenie(prof);
}
async function skolaPushZariadenie(prof){
  const box=$('#pushZar'); if(!box) return;
  const pr=skolaPushPrekazka();
  if(pr==='ios'||pr==='nepodporuje'){ box.innerHTML=`<p class="muted small">${SKOLA_PUSH_PREKAZKA[pr]}</p>`; return; }
  const sub=await skolaPushOdber();
  let kto;   /* undefined = nedostáva, null = rodič, uuid = profil */
  if(sub&&SKOLA.sb&&U.sesia){
    try{ const {data,error}=await SKOLA.sb.from('skola_push_odbery').select('profil_id').eq('endpoint',sub.endpoint).maybeSingle(); if(!error&&data) kto=data.profil_id; }
    catch(e){ console.error('škola: odber zariadenia',e); }
  }
  if($('#pushZar')!==box) return;
  const kp=kto?prof.find(p=>p.id===kto):null;
  const meno=kto===null?'rodič (večerný prehľad)':kto?(kp?avatar(kp.avatar)+' '+esc(kp.meno):'iný profil'):'';
  const pov={granted:'povolené',denied:'zakázané',default:'zatiaľ nepovolené'}[Notification.permission]||Notification.permission;
  box.innerHTML=`<p class="small">${kto===undefined?'Pripomienky sem nechodia.':`Pripomienky tu dostáva: <b>${meno}</b>`}</p>
    <p class="muted small">Upozornenia v prehliadači: ${pov}</p>
    ${pr?`<p class="muted small">${SKOLA_PUSH_PREKAZKA[pr]}</p>`:''}
    <p class="small muted">${kto===undefined?'Zapnúť pre:':'Prepnúť na:'}</p>
    <div class="row">${kto!==null?`<button class="btn sm${kto===undefined?'':' ghost'}" type="button" data-push="">🔑 Rodič (ja)</button>`:''}${prof.filter(p=>p.id!==kto).map(p=>`<button class="btn sm ghost" type="button" data-push="${p.id}">${avatar(p.avatar)} ${esc(p.meno)}</button>`).join('')}</div>
    ${kto!==undefined?`<div class="row"><button class="btn sm ghost" type="button" id="pushSkuska">Poslať skúšobnú</button><button class="btn sm ghost" type="button" id="pushVyp">Vypnúť tu</button></div>`:''}
    <p class="muted small">Jedno zariadenie dostáva pripomienky pre jedného. Dieťa si ich na svojom telefóne či tablete zapne na domovskej obrazovke („Pripomienka lekcie“).</p>
    <p class="hlaska" id="pushHl" role="status"></p>`;
  const hl=$('#pushHl'), ok=t=>{ hl.classList.add('ok'); hl.textContent=t; }, zle=t=>{ hl.classList.remove('ok'); hl.textContent=t; };
  box.querySelectorAll('[data-push]').forEach(b=>b.onclick=async()=>{
    b.disabled=true; hl.className='hlaska info'; hl.textContent='Zapínam…';
    const r=await skolaPushZapni(b.dataset.push||null,t=>{ hl.className='hlaska info'; hl.textContent=t; });
    if(r.chyba){ zle(r.chyba); skolaPushChromeTlacidlo(hl,r.chrome); b.disabled=false; return; }
    await skolaPushZariadenie(prof); const h=$('#pushHl'); if(h){ h.classList.add('ok'); h.textContent='Zapnuté ✓ — skúšobnou si to over.'; }
  });
  const sk=$('#pushSkuska'); if(sk) sk.onclick=async()=>{ sk.disabled=true; const r=await skolaPushSkuska(); sk.disabled=false; if(r.ok) ok('Skúšobná odoslaná — o pár sekúnd by mala prísť.'); else zle(r.chyba); };
  const vy=$('#pushVyp'); if(vy) vy.onclick=async()=>{ vy.disabled=true; await skolaPushVypni(); await skolaPushZariadenie(prof); };
}

/* ================= nastavenia rodiča ================= */
function skolaProfilFormular(p){
  const av=p?p.avatar:'sova';
  return `<section class="card" id="profForm"><h3>${p?'Upraviť profil':'Nový profil dieťaťa'}</h3>
    <form id="fProf" class="formular" novalidate>
      <label>Meno (krstné alebo prezývka)<input id="pMeno" maxlength="30" required value="${esc(p?p.meno:'')}"></label>
      <fieldset class="avatary"><legend>Obrázok</legend>${Object.entries(SKOLA_AVATARY).map(([k,e])=>`<button type="button" class="avt" data-av="${k}" aria-pressed="${k===av}" aria-label="${k}">${e}</button>`).join('')}</fieldset>
      <label>Dátum prijímačiek <small class="muted">(nepovinné — inak 2. májový týždeň)</small><input id="pDatum" type="date" value="${esc(p&&p.datum_skusky||'')}"></label>
      <div class="row"><button class="btn" type="submit">${p?'Uložiť':'Založiť profil'}</button>${p?`<button class="btn ghost" type="button" id="pZrus">Zrušiť</button>`:''}</div>
      <p class="hlaska" id="pHlaska" role="status"></p></form></section>`;
}
function skolaProfilFormularZapoj(p){
  let av=p?p.avatar:'sova';
  app.querySelectorAll('[data-av]').forEach(b=>b.onclick=()=>{ av=b.dataset.av; app.querySelectorAll('[data-av]').forEach(x=>x.setAttribute('aria-pressed',x===b)); });
  const z=$('#pZrus'); if(z) z.onclick=()=>skolaNastavenia();
  $('#fProf').onsubmit=async e=>{
    e.preventDefault();
    const meno=$('#pMeno').value.trim(), datum=$('#pDatum').value||null, hl=$('#pHlaska');
    if(!meno){ hl.textContent='Zadaj meno.'; return; }
    const r=await skolaRpc('skola_profil_uloz',{p_id:p?p.id:null,p:{meno,avatar:av,datum_skusky:datum}});
    if(r.siet){ hl.textContent='Bez internetu — profil sa dá uložiť, keď bude pripojenie.'; return; }
    if(r.chyba){ hl.textContent='Neuložilo sa: '+r.chyba; return; }
    if(p) delete U.data[p.id];
    await skolaStavNacitaj(); U.rodicTab=p?'nastavenia':'prehlad'; if(!p) U.rodicProfil=r.data;
    if(!p&&U.zar==null&&skolaProfily().length===1){ U.rodic=false; }
    renderDomov();
  };
}
function skolaNastavenia(){
  const prof=skolaProfily(), f=skolaFronta(), box=$('#rodicObsah');
  const zar=U.zar||{};
  box.innerHTML=`<section class="card"><div class="ctitle"><span class="badge">👧</span><h2>Profily</h2></div>
    ${prof.map(p=>`<div class="mist"><div class="h"><span class="av sm">${avatar(p.avatar)}</span><b>${esc(p.meno)}</b><span class="sp"></span>
      <button class="btn sm ghost" type="button" data-upr="${p.id}">Upraviť</button></div>
      <div class="small muted">Prijímačky: ${p.datum_skusky?skolaDatumText(p.datum_skusky):'predbežne 2. májový týždeň'} · PIN: ${p.pin?'áno':'nie'}</div>
      <div class="row"><button class="btn sm ghost" type="button" data-pin="${p.id}">${p.pin?'Zmeniť PIN':'Nastaviť PIN'}</button>${p.pin?`<button class="btn sm ghost" type="button" data-pinzrus="${p.id}">Zrušiť PIN</button>`:''}
        <button class="btn sm ghost" type="button" data-zmaz="${p.id}">Zmazať profil</button></div></div>`).join('')}
    ${prof.length<6?`<div class="row"><button class="btn sm" type="button" id="novyProf">+ Pridať profil</button></div>`:''}</section>
  <section class="card"><div class="ctitle"><span class="badge">🔑</span><h3>Rodičovský PIN</h3></div>
    <p class="small">${U.stav.rodic_pin?'Nastavený — pýta sa pri prechode do rodičovského režimu.':'Nenastavený — rodičovský režim sa otvorí bez PIN-u.'}</p>
    <p class="muted small">PIN len oddeľuje profily a rodičovský režim na spoločnom zariadení. Nie je to heslo k údajom — tie chráni prihlásenie účtu.</p>
    <div class="row"><button class="btn sm ghost" type="button" data-pin="">${U.stav.rodic_pin?'Zmeniť':'Nastaviť'}</button>${U.stav.rodic_pin?`<button class="btn sm ghost" type="button" data-pinzrus="">Zrušiť</button>`:''}</div></section>
  <section class="card"><div class="ctitle"><span class="badge">📱</span><h3>Toto zariadenie</h3></div>
    <div class="chips">${prof.map(p=>`<button class="chip" type="button" data-zar="${p.id}" aria-pressed="${zar.profil===p.id}">Patrí: ${esc(p.meno)}</button>`).join('')}
      <button class="chip" type="button" data-zar="zdielane" aria-pressed="${zar.rezim==='zdielane'}">Zdieľané</button><button class="chip" type="button" data-zar="rodic" aria-pressed="${zar.rezim==='rodic'}">Rodič</button></div></section>
  ${skolaPushNastaveniaHtml(prof)}
  ${f.odmietnute.length||f.hlasenia.length?`<section class="card"><div class="ctitle"><span class="badge">⚠️</span><h3>Neprijaté záznamy</h3></div>
    ${f.odmietnute.length?`<p class="small">${f.odmietnute.length} ${pl(f.odmietnute.length,'odpoveď','odpovede','odpovedí')} server odmietol:</p><ul class="small">${f.odmietnute.slice(0,20).map(z=>`<li>${skolaDatumText(z.kedy.slice(0,10))} · ${esc(skolaTypUlohy(z.kluc))} — ${esc(z.dovod)}</li>`).join('')}</ul>`:''}
    ${f.hlasenia.map(h=>`<p class="note small">${esc(h.text)}</p>`).join('')}
    <div class="row"><button class="btn sm ghost" type="button" id="zahod">Rozumiem, odstrániť zo zariadenia</button></div></section>`:''}
  <section class="card"><div class="row"><span class="muted small">Prihlásený: ${esc(U.email)}${f.pokusy.length?` · čaká ${f.pokusy.length} ${pl(f.pokusy.length,'odpoveď','odpovede','odpovedí')}`:''}</span><span class="sp"></span><button class="btn sm ghost" type="button" id="odhl">Odhlásiť sa</button></div></section>`;
  box.querySelectorAll('[data-upr]').forEach(b=>b.onclick=()=>{ const p=prof.find(x=>x.id===b.dataset.upr); box.innerHTML=skolaProfilFormular(p); skolaProfilFormularZapoj(p); });
  const np=$('#novyProf'); if(np) np.onclick=()=>{ box.innerHTML=skolaProfilFormular(null); skolaProfilFormularZapoj(null); };
  box.querySelectorAll('[data-pin]').forEach(b=>b.onclick=()=>skolaPinNastav(b.dataset.pin||null));
  box.querySelectorAll('[data-pinzrus]').forEach(b=>b.onclick=async()=>{ const r=await skolaRpc('skola_pin_nastav',{p_profil:b.dataset.pinzrus||null,p_pin:''}); if(r.chyba){ alert(r.siet?'Bez internetu.':r.chyba); return; } skolaLsUloz('skola_pin_'+(b.dataset.pinzrus||'rodic'),null); await skolaStavNacitaj(); renderDomov(); });
  box.querySelectorAll('[data-zmaz]').forEach(b=>b.onclick=()=>skolaProfilZmaz(prof.find(x=>x.id===b.dataset.zmaz)));
  box.querySelectorAll('[data-zar]').forEach(b=>b.onclick=()=>{ const v=b.dataset.zar; skolaZariadenieUloz(v==='zdielane'||v==='rodic'?{rezim:v}:{profil:v}); U.profil=null; renderDomov(); });
  const zh=$('#zahod'); if(zh) zh.onclick=()=>{ f.odmietnute=[]; f.hlasenia=[]; skolaFrontaUloz(); renderDomov(); };
  $('#odhl').onclick=skolaOdhlasit;
  skolaPushNastaveniaZapoj(prof);
}
function skolaPinNastav(profil){
  const p=profil?skolaProfily().find(x=>x.id===profil):null, box=$('#rodicObsah');
  box.innerHTML=`<section class="card pop"><h3>${p?'PIN pre '+esc(p.meno):'Rodičovský PIN'}</h3>
    <p class="muted small">4 číslice. PIN len oddeľuje profily na spoločnom zariadení, nie je to heslo k údajom.</p>
    <form id="fNovyPin" class="row" novalidate><input id="np1" class="pin" type="password" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="Nový PIN">
      <input id="np2" class="pin" type="password" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="Zopakuj PIN">
      <button class="btn" type="submit">Uložiť</button><button class="btn ghost" type="button" id="npSpat">Späť</button></form><p class="hlaska" id="npHl" role="status"></p></section>`;
  $('#npSpat').onclick=()=>skolaNastavenia();
  $('#fNovyPin').onsubmit=async e=>{
    e.preventDefault(); const a=$('#np1').value, b=$('#np2').value, hl=$('#npHl');
    if(!/^[0-9]{4}$/.test(a)){ hl.textContent='PIN má 4 číslice.'; return; }
    if(a!==b){ hl.textContent='PIN-y sa nezhodujú.'; return; }
    const r=await skolaRpc('skola_pin_nastav',{p_profil:profil,p_pin:a});
    if(r.chyba){ hl.textContent=r.siet?'Bez internetu — PIN sa dá nastaviť, keď bude pripojenie.':'Neuložilo sa: '+r.chyba; return; }
    const sol=skolaUid(); skolaLsUloz('skola_pin_'+(profil||'rodic'),{sol,hash:await skolaPinHash(sol,a)});
    await skolaStavNacitaj(); renderDomov();
  };
}
function skolaProfilZmaz(p){
  const box=$('#rodicObsah');
  box.innerHTML=`<section class="card pop"><h3>Zmazať profil ${esc(p.meno)}?</h3>
    <p>Zmažú sa <b>všetky</b> lekcie, odpovede, body, odznaky a prijímačky profilu. Vrátiť sa to nedá.</p>
    <label class="formular">Na potvrdenie napíš meno profilu<input id="zmMeno" autocomplete="off"></label>
    <div class="row"><button class="btn hot" type="button" id="zmOk" disabled>Zmazať navždy</button><button class="btn ghost" type="button" id="zmSpat">Späť</button></div><p class="hlaska" id="zmHl"></p></section>`;
  const vst=$('#zmMeno'), ok=$('#zmOk');
  vst.oninput=()=>{ ok.disabled=vst.value.trim()!==p.meno; };
  $('#zmSpat').onclick=()=>skolaNastavenia();
  ok.onclick=async()=>{
    const r=await skolaRpc('skola_profil_zmaz',{p_id:p.id});
    if(r.chyba){ $('#zmHl').textContent=r.siet?'Bez internetu.':'Nezmazalo sa: '+r.chyba; return; }
    skolaLsUloz('skola_kopia_'+p.id,null); skolaLsUloz('skola_pin_'+p.id,null); delete U.data[p.id];
    if(U.zar&&U.zar.profil===p.id) skolaZariadenieUloz(null);
    if(U.profil&&U.profil.id===p.id) U.profil=null;
    await skolaStavNacitaj(); U.rodicProfil=null; renderDomov();
  };
}
