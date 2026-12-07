/* Škola so Sofiou — obsah predmetu: Slovenčina (NAVRH_SKOLA §9.1, §10).
   Generátory úloh so stabilnými kľúčmi, látka (pravidlá, hračky) a zloženie
   cvičnej prijímačky. Prenesené z trenažéra Slovenčina na prijímačky (dev/skola/zdroj/,
   dev/skola/prenos_s0.js); odteraz sa upravuje tu.

   Pravidlá (stráži dev/test/test_skola_obsah.js):
   - náhoda len cez rnd()/ri()/pick()/shuffle() z jadra, nikdy náhoda prehliadača —
     ten istý seed musí dať tú istú úlohu;
   - kľúč generátora sa nemení ani nemaže (história pokusov); vyradený kľúč
     ide do "vyradene" v dev/test/vzorky/skola_kluce.json;
   - pomôcky (fmt, esc, numOpts, sova …) a runner úlohy sú v obsah_spolocne.js. */
'use strict';
skolaPredmet('sjl', function(J){
'use strict';
/* ================= text ================= */
/* "b{y}strý" → {full:"bystrý", gap:"b_strý" (HTML), ch:"y"} */
function gapW(w,mark){ const m=w.match(/^(.*?)\{(.+?)\}(.*)$/); if(!m) return {full:w,gap:esc(w),ch:''};
  return {full:m[1]+m[2]+m[3],gap:esc(m[1])+`<span class="bl">${mark||'_'}</span>`+esc(m[3]),ch:m[2],pre:m[1],post:m[3]}; }
const hiW=w=>{ const g=gapW(w); return esc(g.pre)+`<mark>${esc(g.ch)}</mark>`+esc(g.post); };
const swapIY=c=>({i:'y',y:'i','í':'ý','ý':'í',I:'Y',Y:'I'}[c]||c);
/* 4 možnosti: správna + rušivé (bez duplicít) */
function opts4(right,wrong,n=4){ const w=uniq(wrong.filter(x=>x!==right)); const o=shuffle([right,...shuffle(w).slice(0,n-1)]); return {opts:o,a:o.indexOf(right)}; }
const cap1=s=>s.charAt(0).toUpperCase()+s.slice(1);
const qt=s=>`„${s}“`;
const dot=s=>/[.!?…:]$/.test(String(s).replace(/<[^>]+>/g,'').trim())?s:s+'.';


/* ================= témy ================= */
const TOPICS=[
 {id:'vybrane',ic:'🐝',n:'Vybrané slová',d:'i / y po b, m, p, r, s, v, z a po l'},
 {id:'koncovky',ic:'🔚',n:'I / Y v koncovkách',d:'chlapi – duby, pekný – cudzí, rytmické krátenie'},
 {id:'spodob',ic:'👂',n:'Píšeme inak, ako počujeme',d:'spodobovanie, v ako [f] a [u\u032f], de-te-ne-le, s / z'},
 {id:'velke',ic:'🔠',n:'Veľké písmená',d:'mená, mestá, hory, rieky, sviatky, list'},
 {id:'hlasky',ic:'🔤',n:'Hlásky, slabiky, abeceda',d:'dvojhlásky, tvrdé – mäkké – obojaké, slabiky'},
 {id:'druhy',ic:'🧩',n:'Slovné druhy',d:'desať druhov, ohybné a neohybné'},
 {id:'podst',ic:'🏠',n:'Podstatné mená',d:'rod, pád, vzory, pomnožné'},
 {id:'prid',ic:'🎨',n:'Prídavné mená',d:'stupňovanie, vzory pekný a cudzí'},
 {id:'zamcis',ic:'👉',n:'Zámená a číslovky',d:'mi – mne, ho – jeho, dvaja – dve, piaty'},
 {id:'slovesa',ic:'🏃',n:'Slovesá',d:'osoba, číslo, čas, neurčitok, rozkaz'},
 {id:'zasoba',ic:'📚',n:'Slovná zásoba',d:'synonymá, antonymá, zdrobneniny, rodina slov'},
 {id:'fraz',ic:'🐟',n:'Frazeologizmy a príslovia',d:'význam, príslovie, porekadlo, pranostika'},
 {id:'vety',ic:'❓',n:'Vety a priama reč',d:'druhy viet, melódia, oslovenie, úvodzovky'},
 {id:'sloh',ic:'✉️',n:'Sloh',d:'list, oznámenie, pozvánka, inzerát, osnova'},
 {id:'lit',ic:'📜',n:'Literatúra',d:'ľudová slovesnosť, bájka, povesť, básnické prostriedky'},
 {id:'citanie',ic:'📖',n:'Čítanie s porozumením',d:'téma, hlavná myšlienka, čo vyplýva z textu'},
];
const TI=Object.fromEntries(TOPICS.map((t,i)=>[t.id,i]));

/* ================= konštruktory úloh ================= */
const G=J.G, reg=J.reg; /* register so stabilnými kľúčmi (skola_jadro.js) */
const OPENW=(q,acc,ex,o={})=>({kind:'open',q,ans:{type:'word',acc:[].concat(acc),cs:!!o.cs},A:o.A||[].concat(acc)[0],distStr:o.distStr,ex,ph:o.ph,passage:o.passage,fig:o.fig});
const OPENN=(q,v,ex,o={})=>({kind:'open',q,ans:{type:'num',v},A:o.A||String(v),dist:o.dist||[],ex,ph:o.ph||'napíš číslo',passage:o.passage,fig:o.fig});
const OPENL=(q,v,ex,o={})=>({kind:'open',q,ans:{type:'letters',v},A:o.A||v.split('').join(', '),distStr:o.distStr,ex,ph:o.ph||'napr. y, í, y',passage:o.passage,fig:o.fig});
const MC=(q,opts,a,ex,o={})=>({kind:'mc',q,opts,a,ex:ex.filter(Boolean),fig:o.fig,passage:o.passage});
const MCx=(q,right,wrong,ex,o={})=>{ const r=opts4(right,wrong); return MC(q,r.opts,r.a,ex,o); };
const MULTI=(q,items,ex,o={})=>({kind:'multi',q,opts:items.map(x=>x[0]),ok:items.map(x=>!!x[1]),why:items.map(x=>x[2]||''),ex:ex.filter(Boolean),fig:o.fig,passage:o.passage});
/* k správnych z T, zvyšok z F (spolu 4), k = 1 až 3 (príp. až 4) */
function mix4(T,F,kmin=1,kmax=3){ const k=ri(Math.max(kmin,4-F.length),Math.min(kmax,T.length)); return shuffle([...pickN(T,k),...pickN(F,4-k)]); }
const IY=['i','í','y','ý'];
const letterQ=(ch)=>({opts:IY.map(x=>`<b style="font-size:20px">${x}</b>`),a:IY.indexOf(ch)});
function toMC(Q){
  if(Q.kind!=='open') return Q;
  if(Q.ans.type==='num'){ const r=numOpts(Q.ans.v,Q.dist,v=>String(v)); return {...Q,kind:'mc',opts:r.opts,a:r.a}; }
  const d=uniq((Q.distStr||[]).filter(x=>x!==Q.A)); if(d.length<3) return Q;
  const all=shuffle([Q.A,...shuffle(d).slice(0,3)]); return {...Q,kind:'mc',opts:all.map(esc),a:all.indexOf(Q.A)};
}
/* varianty písmen i/y (rušivé odpovede) */
function iyVariants(v){ const out=new Set(); for(let i=0;i<v.length;i++){ out.add(v.slice(0,i)+swapIY(v[i])+v.slice(i+1)); const len={i:'í',í:'i',y:'ý',ý:'y'}[v[i]]; if(len) out.add(v.slice(0,i)+len+v.slice(i+1)); } out.delete(v); return [...out].map(x=>x.split('').join(', ')); }

/* ================= 1 VYBRANÉ SLOVÁ ================= */
const VYB={
 b:['b{y}ť','b{y}dlisko','b{ý}vať','b{y}t','náb{y}tok','ob{y}vateľ','b{y}tosť','ob{y}čaj','ob{y}čajný','b{y}strý','b{y}lina','b{ý}k','kob{y}la','dob{y}tok','príb{y}tok','zab{ý}vať sa','ab{y}'],
 m:['m{y}','m{y}dlo','m{y}ť','um{ý}vať','um{ý}vadlo','m{y}slieť','m{y}šlienka','m{y}š','m{ý}liť sa','om{y}l','hm{y}z','m{ý}to','priesm{y}k','m{y}kať','žm{ý}kať','šm{ý}kať sa','zm{y}sel'],
 p:['p{ý}cha','p{y}šný','p{ý}tať sa','op{ý}tať sa','p{y}tliak','kop{y}to','p{y}sk','p{y}kať','prep{y}ch','slep{ý}š','p{ý}r'],
 r:['r{y}ba','r{y}bár','r{y}bník','r{ý}chly','r{ý}chlik','r{y}ť','r{ý}pať','r{y}tier','r{y}ža','r{y}s','r{y}šavý','kr{y}ť','skr{ý}ša','prikr{ý}vka','hr{ý}zť','str{ý}ko','kor{y}to','kor{y}tnačka','br{y}ndza','r{y}čať'],
 s:['s{y}n','s{y}r','s{ý}ty','s{y}pať','s{y}čať','s{y}seľ','s{ý}korka','s{y}chravý','nas{ý}tiť'],
 v:['v{y}','v{y}soký','v{ý}ška','v{ý}r','v{y}dra','v{y}ť','v{ý}skať','zv{y}k','zv{y}čajne','v{y}hňa','v{ý}sada','v{ý}let','v{y}hrať','v{y}skočiť'],
 z:['jaz{y}k','naz{ý}vať sa','oz{ý}vať sa','poz{ý}vať','prez{ý}vka','vyz{ý}vať'],
 l:['l{y}že','l{y}žica','l{y}žovať','l{y}ko','l{y}sý','l{ý}tko','ml{y}n','ml{y}nár','pl{y}n','pl{y}núť','pl{y}tký','pl{y}tvať','pl{y}š','vzl{y}kať','zl{y}hať','bl{ý}skať sa'],
};
const VYB_Y=Object.entries(VYB).flatMap(([c,ws])=>ws.map(w=>({w,c})));
const VYB_I=['b{i}cykel','b{i}č','b{i}ť','b{i}tka','ob{i}lie','m{i}','m{i}lý','m{i}lovať','m{i}sa','m{i}núta','m{i}nca','m{i}hať','p{í}sať','p{i}la','p{i}rát','p{i}chať','p{i}vnica','p{í}smeno','p{i}ť','r{í}bezle','kr{í}dlo','kr{i}čať','kr{i}vý','pr{i}','pr{í}sť','pr{í}roda','kr{i}žovatka','s{i}la','s{i}lný','s{i}to','s{i}rup','s{i}vý','s{í}dlisko','v{í}la','v{i}dieť','v{i}dlička','v{i}sieť','v{í}r','v{i}šňa','v{í}no','v{í}ťaz','z{i}ma','z{i}ps','z{i}sk','z{í}vať','z{i}stiť','z{í}skať','l{i}pa','l{i}st','l{í}stok','l{í}ška','l{í}zať','sl{i}mák','bl{í}zko','l{i}nka'].map(w=>({w,c:gapW(w).pre.slice(-1)}));
const GAPX=['m{y}','m{i}','b{y}ť','b{i}ť','v{ý}r','v{í}r','b{y}t','r{y}ť','v{y}ť','s{i}to','l{y}že'];
const VYB_YG=VYB_Y.filter(o=>!GAPX.includes(o.w)), VYB_IG=VYB_I.filter(o=>!GAPX.includes(o.w));
const TRAP={'kr{í}dlo':'Pozor, krídlo nie je príbuzné s kryť!','kr{i}vý':'Krivý (nie rovný) nemá nič spoločné s kryť.','s{í}dlisko':'Sídlisko je od sídliť, nie od byť.','z{í}vať':'Zívať (od únavy) nie je nazývať.','bl{í}zko':'Blízko (nie ďaleko) nie je blýskať sa.','v{i}sieť':'Visieť nemá nič spoločné s vysoký.','v{í}r':'Vír je točiaca sa voda. Výr je sova.','ob{i}lie':'Obilie nie je vybrané slovo.','s{i}vý':'Sivý (farba) nie je sychravý.','b{i}ť':'Biť = udierať. Byť = existovať, nachádzať sa.','m{i}hať':'Mihať nie je vybrané slovo.','b{i}tka':'Bitka je od biť (udierať), nie od byť.','m{i}':'Mi = mne (Daj mi). My = zámeno (My ideme).','l{í}zať':'Lízať (jazykom) nie sú lyže.'};
const vybWhy=o=>{ const g=gapW(o.w); if(/[yý]/.test(g.ch)) return `<b>${esc(g.full)}</b> je vybrané slovo po <b>${o.c}</b> (alebo slovo z rodiny vybraného slova) → <b>${g.ch}</b>`; return `<b>${esc(g.full)}</b> nie je vybrané slovo → mäkké <b>${g.ch}</b>${TRAP[o.w]?'. '+TRAP[o.w]:''}`; };
const lenWhy=ch=>/[íý]/.test(ch)?'Počujeme <b>dlhú</b> hlásku, preto píšeme dĺžeň.':'Počujeme <b>krátku</b> hlásku, preto bez dĺžňa.';
reg('vybrane',1,'mc','sjl.vybrane.pismeno',()=>{ const o=rnd()<.55?pick(VYB_YG):pick(VYB_IG), g=gapW(o.w), L=letterQ(g.ch);
  return MC(`Ktoré písmeno doplníš do slova? <div class="q-word" style="margin-top:6px">${g.gap}</div>`,L.opts,L.a,[o.c==='l'?'Pred písmenom je spoluhláska <b>l</b> – aj po nej máme vybrané slová, preto rozhoduje, či ide o vybrané slovo.':`Pred písmenom je obojaká spoluhláska <b>${o.c}</b>, preto rozhoduje, či ide o vybrané slovo.`,dot(vybWhy(o)),lenWhy(g.ch)]); });
reg('vybrane',1,'multi','sjl.vybrane.slova_s_y',()=>{ const it=mix4(VYB_YG,VYB_IG,1,3);
  return MULTI('V ktorých slovách doplníš <b>y</b> alebo <b>ý</b>?',it.map(o=>{ const g=gapW(o.w); return [`<span class="q-word" style="font-size:19px">${g.gap}</span>`,/[yý]/.test(g.ch),`${esc(g.full)}: ${/[yý]/.test(g.ch)?'vybrané slovo':'nie je vybrané'}`]; }),
   ['Pri každom slove sa spýtaj: je to vybrané slovo (alebo slovo z jeho rodiny)?','Ak áno, píšeme <b>y/ý</b>. Ak nie, píšeme <b>i/í</b>.']); });
reg('vybrane',2,'mc','sjl.vybrane.chyba_v_slove',()=>{ const ws=[...pickN(VYB_YG,2),...pickN(VYB_IG,2)], bad=ri(0,3);
  const shown=ws.map((o,i)=>{ const g=gapW(o.w); return i===bad?g.pre+swapIY(g.ch)+g.post:g.full; });
  const g=gapW(ws[bad].w), all=shuffle(shown.map((s,i)=>({s,i})));
  return MC('V ktorom slove je <b>chyba</b>?',all.map(x=>`<span style="font-size:19px">${esc(x.s)}</span>`),all.findIndex(x=>x.i===bad),[`Správne je <b>${esc(g.full)}</b>.`,dot(vybWhy(ws[bad])),'Ostatné slová sú napísané dobre.']); });
reg('vybrane',2,'open','sjl.vybrane.doplnit_pismena',()=>{ let ws; do{ ws=[pick(VYB_YG),pick(VYB_IG),pick(rnd()<.5?VYB_YG:VYB_IG)]; ws=shuffle(ws); }while(uniq(ws.map(o=>o.w)).length<3);
  const gs=ws.map(o=>gapW(o.w)), v=gs.map(g=>g.ch).join('');
  return OPENL(`Doplň chýbajúce písmená (i, í, y, ý). Napíš ich za sebou v poradí, oddelené čiarkou.<div class="q-word" style="margin-top:6px">${gs.map(g=>g.gap).join(' &nbsp;·&nbsp; ')}</div>`,v,ws.map(o=>dot(vybWhy(o))),{distStr:iyVariants(v)}); });
const FAM=[
 ['byť',['bydlisko','bývať','obyvateľ','nábytok','byt'],['bitka','bicykel','bič']],
 ['myť',['umývať','umývadlo','mydlo','umytý'],['mihať','milý','minca']],
 ['ryba',['rybár','rybník','rybička','rybárka'],['ríbezle','krivý','kričať']],
 ['kryť',['skrýša','prikrývka','úkryt','zakrytý'],['krídlo','krivý','kričať']],
 ['vysoký',['výška','vysočina','zvýšiť','vyššie'],['visieť','víla','vidieť']],
 ['jazyk',['jazykový','jazýček','jazykolam'],['zima','zips','zívať']],
 ['lyže',['lyžiar','lyžovať','lyžiarsky'],['lízať','líška','lipa']],
 ['pýtať sa',['opýtať sa','vypytovať sa','opytovací'],['písať','pila','pichať']],
 ['sypať',['nasypať','presypať','posypaný'],['sila','sito','sivý']],
 ['myslieť',['myšlienka','rozmyslieť si','zmysel','pomyslieť'],['milý','minúta','mihať']],
 ['rýchly',['rýchlik','rýchlosť','zrýchliť','rýchlo'],['ríbezle','krídlo','prísť']],
 ['syr',['syrový','syrár','syrárňa'],['sirup','sila','sídlisko']],
];
reg('vybrane',2,'multi','sjl.vybrane.rodina_slova',()=>{ const [base,T,F]=pick(FAM), it=mix4(T.map(w=>[w,1]),F.map(w=>[w,0]),1,3);
  return MULTI(`Ktoré slová patria do rodiny vybraného slova <b>${base}</b> (a preto ich píšeme s y/ý)?`,it.map(([w,t])=>[esc(w),t,t?`príbuzné s „${base}“`:'iné slovo s mäkkým i']),
   [`Príbuzné slová majú spoločný základ s vybraným slovom <b>${base}</b> a súvisia s ním aj významom.`,'Slová, ktoré len podobne znejú, ale znamenajú niečo iné, píšeme s <b>i</b>.']); });
const PAIRS=[
 ['Chcem b{y}ť lekárkou.','y','byť = existovať, stať sa niekým (vybrané slovo)'],
 ['Nesmieš b{i}ť zvieratá.','i','biť = udierať (nie je vybrané)'],
 ['M{y} sme sa vrátili domov.','y','my = zámeno (my, vy, oni)'],
 ['Podaj m{i} pero, prosím.','i','mi = mne (komu? mne)'],
 ['V lese v noci húka v{ý}r.','ý','výr = sova (vybrané slovo po v)'],
 ['Loďku strhol vodný v{í}r.','í','vír = točiaca sa voda (nie je vybrané)'],
 ['Mačka l{í}že mlieko.','í','líže = od lízať (jazykom)'],
 ['Pripla som si l{y}že a išla na svah.','y','lyže = na lyžovanie (vybrané slovo po l)'],
 ['Pri ceste stojí vysoký s{i}vý múr.','i','sivý = farba (nie je vybrané)'],
 ['Na jeseň býva s{y}chravé počasie.','y','sychravý = vlhký a studený (vybrané slovo po s)'],
 ['Na raňajky som jedla chlieb so s{y}rom.','y','syr = jedlo z mlieka (vybrané slovo po s)'],
 ['Do čaju si dám s{i}rup.','i','sirup = sladká šťava (nie je vybrané)'],
];
reg('vybrane',3,'mc','sjl.vybrane.pismeno_vo_vete',()=>{ const [s,ch,why]=pick(PAIRS), g=gapW(s), L=letterQ(ch);
  return MC(`Ktoré písmeno patrí do vety?<div class="q-word" style="margin-top:6px;font-size:20px">${g.gap}</div>`,L.opts,L.a,[`Rozhoduje <b>význam</b> slova vo vete.`,`${why} → <b>${ch}</b>.`,'Takéto dvojice sa oplatí naučiť naspamäť: byť/biť, my/mi, výr/vír, lyže/líže.']); });
const SENT_IY=[
 'M{y} sme v{i}deli v r{y}bníku veľkú r{y}bu.',
 'Str{ý}ko b{ý}va v meste na s{í}dlisku.',
 'S{y}seľ sa r{ý}chlo skr{y}l pred v{ý}rom.',
 'Na l{y}žiach sa šm{ý}kame dolu kopcom v z{i}me.',
 'Pod l{i}pou sedel m{i}lý dedko a pozoroval hm{y}z.',
 'V{y}dra pláva pri ml{y}ne a lov{í} r{y}by.',
 'Kob{y}la a b{ý}k sa pásli pri v{i}nici.',
 'Po obede si um{y}jem ruky m{y}dlom.',
 'Na jar sme z{í}skali od str{ý}ka b{i}cykel.',
 'V{ý}let na v{y}soký vrch sme zvládli r{ý}chlo.',
 'Mačka l{í}že mlieko z m{i}sky.',
 'Na p{i}kniku sme jedli s{y}r a p{i}li s{i}rup.',
 'Sestra sa p{ý}tala, kde sa skr{ý}va l{í}ška.',
 'Zuzka m{y}slela, že v{i}dela slep{ý}ša.',
];
const fillAll=s=>s.replace(/\{(.+?)\}/g,'$1');
const gapAll=s=>esc(s).replace(/\{(.+?)\}/g,'<span class="bl">_</span>');
reg('vybrane',3,'open','sjl.vybrane.kolko_y_vo_vete',()=>{ const s=pick(SENT_IY), chs=[...s.matchAll(/\{(.+?)\}/g)].map(m=>m[1]), n=chs.filter(c=>/[yý]/.test(c)).length;
  return OPENN(`Doplň do vety i/í/y/ý. <b>Koľkokrát</b> napíšeš <b>y alebo ý</b>?<div style="margin-top:6px;font-size:19px;font-weight:800">${gapAll(s)}</div>`,n,[`Doplnená veta: <i>${esc(fillAll(s))}</i>`,`Písmená v poradí: ${chs.join(', ')}.`,`y alebo ý je <b>${n}</b>-krát.`],{dist:[n+1,n-1,chs.length]}); });
reg('vybrane',3,'multi','sjl.vybrane.chyba_vo_vetach',()=>{ const ss=pickN(SENT_IY,4), k=ri(1,3), bad=pickN([0,1,2,3],k);
  return MULTI('V ktorých vetách je <b>chyba</b> v písaní i/y?',ss.map((s,i)=>{ if(!bad.includes(i)) return [esc(fillAll(s)),0,'bez chyby'];
    const ms=[...s.matchAll(/\{(.+?)\}/g)], m=pick(ms); const wr=s.slice(0,m.index)+swapIY(m[1])+s.slice(m.index+m[0].length);
    return [esc(fillAll(wr)),1,`chyba: správne je „${esc(fillAll(s).split(' ').find((w,j)=>fillAll(wr).split(' ')[j]!==w).replace(/[.,]/g,''))}“`]; }),
   ['Prečítaj každé slovo s i/y a spýtaj sa: je to vybrané slovo?','Pozor na podobné slová: krídlo, sídlisko, blízko, visieť píšeme s i.']); });

/* ================= 2 I/Y V KONCOVKÁCH ================= */
const NOUN_END=[
 ['Na ihrisku hrali futbal kamarát{i}.','i','kamaráti: mužský rod, osoby (vzor chlap) → v množnom čísle <b>-i</b>'],
 ['Do triedy prišli noví žiac{i}.','i','žiaci: mužský rod, osoby → <b>-i</b> (a po c vždy i)'],
 ['Rybár{i} sedeli pri jazere.','i','rybári: mužský rod, osoby (vzor chlap) → <b>-i</b>'],
 ['Hokejist{i} vyhrali zápas.','i','hokejisti: mužský rod, osoby → <b>-i</b>'],
 ['Lekár{i} pomáhajú chorým.','i','lekári: mužský rod, osoby → <b>-i</b>'],
 ['Turist{i} vystúpili až na vrchol.','i','turisti: mužský rod, osoby → <b>-i</b>'],
 ['Naši susedia a ich kamarát{i} prišli na oslavu.','i','kamaráti: mužský rod, osoby → <b>-i</b>'],
 ['V lese rástli vysoké strom{y}.','y','stromy: mužský rod, veci (vzor dub) → <b>-y</b>'],
 ['Na kopcoch stoja staré hrad{y}.','y','hrady: mužský rod, veci (vzor dub) → <b>-y</b>'],
 ['Cez rieku vedú dva most{y}.','y','mosty: mužský rod, veci (vzor dub) → <b>-y</b>'],
 ['Do tašky som si zbalila zošit{y}.','y','zošity: mužský rod, veci (vzor dub) → <b>-y</b>'],
 ['Na stanici stáli dlhé vlak{y}.','y','vlaky: mužský rod, veci (vzor dub) → <b>-y</b>'],
 ['Mamine ruk{y} sú teplé.','y','ruky: ženský rod, vzor žena → <b>-y</b>'],
 ['Moje sestr{y} chodia do školy.','y','sestry: ženský rod, vzor žena → <b>-y</b>'],
 ['Na poličke stoja knih{y}.','y','knihy: ženský rod, vzor žena → <b>-y</b>'],
 ['Doma máme dve mačk{y}.','y','mačky: ženský rod, vzor žena → <b>-y</b>'],
 ['V zime sú dlhé noc{i}.','i','noci: ženský rod, vzor kosť → <b>-i</b>'],
 ['Tie vec{i} patria mne.','i','veci: ženský rod, vzor kosť → <b>-i</b>'],
 ['Myš{i} sa schovali do diery.','i','myši: vzor kosť, po š vždy <b>i</b>'],
 ['Pes ohrýzal kost{i}.','i','kosti: ženský rod, vzor kosť → <b>-i</b>'],
];
const PRID_END=[
 ['vesel{í} chlapci','í','chlapci sú osoby mužského rodu v množnom čísle → <b>-í</b>'],
 ['mal{í} žiaci','í','žiaci = osoby mužského rodu, množné číslo → <b>-í</b>'],
 ['nov{í} spolužiaci','í','spolužiaci = osoby mužského rodu, množné číslo → <b>-í</b>'],
 ['star{í} rybári','í','rybári = osoby mužského rodu, množné číslo → <b>-í</b>'],
 ['mlad{í} športovci','í','športovci = osoby mužského rodu, množné číslo → <b>-í</b>'],
 ['múdr{i} ľudia','i','osoby v množnom čísle → i; po dlhej slabike <b>mú-</b> sa koncovka skracuje (rytmické krátenie) → <b>-i</b>'],
 ['krásn{i} princovia','i','osoby v množnom čísle; po dlhej slabike <b>krá-</b> krátime → <b>-i</b>'],
 ['vesel{ý} chlapec','ý','jeden chlapec, vzor pekný → <b>-ý</b>'],
 ['zelen{ý} strom','ý','vzor pekný → <b>-ý</b>'],
 ['vysok{ý} komín','ý','vzor pekný → <b>-ý</b>'],
 ['krásn{y} deň','y','vzor pekný, ale po dlhej slabike <b>krá-</b> krátime (rytmické krátenie) → <b>-y</b>'],
 ['múdr{y} pes','y','po dlhej slabike <b>mú-</b> krátime → <b>-y</b>'],
 ['biel{y} sneh','y','<b>ie</b> je dvojhláska (dlhá), preto krátime → <b>-y</b>'],
 ['rýchl{y} vlak','y','po dlhej slabike <b>rý-</b> krátime → <b>-y</b>'],
 ['cudz{í} pes','í','vzor cudzí → <b>-í</b>'],
 ['páv{í} chvost','í','vzor cudzí (páví, rybí, psí) → <b>-í</b>'],
 ['ryb{í} chvost','í','vzor cudzí → <b>-í</b>'],
 ['ps{í} život','í','vzor cudzí → <b>-í</b>'],
 ['koz{í} syr','í','vzor cudzí → <b>-í</b>'],
 ['včerajš{í} deň','í','vzor cudzí → <b>-í</b>'],
 ['domác{i} miláčik','i','vzor cudzí, ale po dlhej slabike <b>má-</b> krátime → <b>-i</b>'],
 ['s vesel{ý}mi deťmi','ý','vzor pekný: s peknými → <b>-ými</b>'],
 ['o star{ý}ch hradoch','ý','vzor pekný: o pekných → <b>-ých</b>'],
];
reg('koncovky',1,'mc','sjl.koncovky.podstatne_meno',()=>{ const [s,ch,why]=pick(NOUN_END), g=gapW(s), L=letterQ(ch);
  return MC(`Ktoré písmeno doplníš na koniec slova?<div class="q-word" style="margin-top:6px;font-size:20px">${g.gap}</div>`,L.opts,L.a,['Urči rod podstatného mena a či ide o osoby, veci alebo zvieratá.',why+'.','Pomôcka: <b>chlapi – duby – ženy – kosti</b> (i – y – y – i).']); });
reg('koncovky',1,'mc','sjl.koncovky.pridavne_meno',()=>{ const [s,ch,why]=pick(PRID_END), g=gapW(s), L=letterQ(ch);
  return MC(`Ktoré písmeno doplníš do prídavného mena?<div class="q-word" style="margin-top:6px;font-size:20px">${g.gap}</div>`,L.opts,L.a,[why+'.','Pekný → -ý (tvrdé), cudzí → -í (mäkké). Osoby mužského rodu v množnom čísle → -í (pekní chlapci).']); });
reg('koncovky',2,'multi','sjl.koncovky.vety_s_y',()=>{ const it=mix4(NOUN_END.filter(x=>x[1]==='y'),NOUN_END.filter(x=>x[1]==='i'),1,3);
  return MULTI('V ktorých vetách doplníš na koniec podstatného mena <b>y</b>?',it.map(([s,ch,why])=>[gapW(s).gap,ch==='y',why.replace(/<\/?b>/g,'')]),['Mužský rod: osoby (chlapi) → i, veci (duby) → y.','Ženský rod: ženy → y, kosti → i.']); });
reg('koncovky',2,'mc','sjl.koncovky.nespravne_spojenie',()=>{ const c=pickN(PRID_END,4), bad=ri(0,3);
  const all=c.map(([s,ch],i)=>{ const g=gapW(s); return i===bad?g.pre+(ch==='í'?'ý':ch==='ý'?'í':ch==='i'?'y':'i')+g.post:g.full; });
  const g=gapW(c[bad][0]);
  return MC('Ktoré spojenie je napísané <b>nesprávne</b>?',all.map(s=>esc(s)),bad,[`Správne je <b>${esc(g.full)}</b>.`,c[bad][2]+'.']); });
reg('koncovky',2,'mc','sjl.koncovky.po_ktorych_spoluhlaskach',()=>{ const T=[['ž, š, č, c, j','mäkké','píšeme vždy <b>i/í</b>'],['h, ch, k, g, d, t, n, l','tvrdé','píšeme <b>y/ý</b> (okrem slabík di, ti, ni, li)'],['b, m, p, r, s, v, z, f','obojaké','píšeme i aj y – rozhodujú vybrané slová']], [k,n,w]=pick(T);
  return MCx(`Po ktorých spoluhláskach ${w.replace(/<\/?b>/g,'')}?`,k,T.filter(x=>x[0]!==k).map(x=>x[0]).concat(['a, e, i, o, u']),[`Spoluhlásky <b>${k}</b> sú <b>${n}</b>.`,`Po nich ${w}.`]); });
reg('koncovky',3,'open','sjl.koncovky.doplnit_koncovky',()=>{ let it; do{ it=shuffle([pick(NOUN_END),pick(PRID_END),pick(rnd()<.5?NOUN_END:PRID_END)]); }while(uniq(it.map(x=>x[0])).length<3);
  const v=it.map(x=>x[1]).join('');
  return OPENL(`Doplň písmená do koncoviek a napíš ich za sebou, oddelené čiarkou.<div style="margin-top:6px;font-size:19px;font-weight:800;display:flex;flex-direction:column;gap:4px">${it.map((x,i)=>`<span>${i+1}. ${gapW(x[0]).gap}</span>`).join('')}</div>`,v,it.map(x=>`${x[2]} (<i>${esc(gapW(x[0]).full.replace(/\.$/,''))}</i>).`),{distStr:iyVariants(v)}); });
const PRID_PL=[['veselý','chlapci','veselí'],['malý','žiaci','malí'],['múdry','ľudia','múdri'],['starý','rybári','starí'],['nový','spolužiaci','noví'],['krásny','princovia','krásni'],['mladý','hokejisti','mladí'],['dobrý','kamaráti','dobrí'],['silný','muži','silní'],['tichý','susedia','tichí'],['šikovný','žiaci','šikovní']];
reg('koncovky',3,'open','sjl.koncovky.tvar_pridavneho_mena',()=>{ const [a,n,r]=pick(PRID_PL), sh=r.endsWith('i');
  return OPENW(`Napíš prídavné meno <b>${a}</b> v správnom tvare:<div class="q-word" style="margin-top:6px">______ ${n}</div>`,r,[`${cap1(n)} sú <b>osoby mužského rodu</b> v množnom čísle → koncovka <b>-í</b>.`,sh?`Po dlhej slabike sa koncovka skracuje (rytmické krátenie) → <b>-i</b>.`:'Slabika pred koncovkou je krátka, preto ostáva dlhé <b>-í</b>.',`Správne: <b>${r} ${n}</b>.`],{distStr:[a,r.slice(0,-1)+(sh?'í':'i'),r.slice(0,-1)+'é',a.slice(0,-1)+'y'],ph:'napíš slovo'}); });
reg('koncovky',3,'multi','sjl.koncovky.vety_bez_chyby',()=>{ const pool=NOUN_END.map(x=>x[0]), ss=pickN(pool,4), k=ri(1,3), bad=pickN([0,1,2,3],k);
  return MULTI('Ktoré vety sú napísané <b>bez chyby</b>?',ss.map((s,i)=>{ const g=gapW(s); if(!bad.includes(i)) return [esc(g.full),1,'správne'];
    return [esc(g.pre+swapIY(g.ch)+g.post),0,`chyba – správne: ${esc((g.pre+g.ch).split(' ').pop())}`]; }),['Pri každom podstatnom mene v množnom čísle urči rod a vzor.','chlapi (osoby) -i, duby (veci) -y, ženy -y, kosti -i.']); });

/* ================= 3 PÍŠEME INAK, AKO POČUJEME ================= */
const SPOD=[['hri{b}','hriby','b','p'],['du{b}','duby','b','p'],['zu{b}','zuby','b','p'],['chlie{b}','chleba','b','p'],['stro{p}','stropy','p','b'],['plo{t}','ploty','t','d'],['ha{d}','hady','d','t'],['hra{d}','hrady','d','t'],['ľa{d}','ľadu','d','t'],['me{d}','medu','d','t'],['obe{d}','obedy','d','t'],['mrá{z}','mrazy','z','s'],['vo{z}','vozy','z','s'],['nô{ž}','nože','ž','š'],['sne{h}','snehu','h','ch'],['bre{h}','brehy','h','ch'],['kru{h}','kruhy','h','ch'],['ro{h}','rohy','h','ch'],['hu{s}','husi','s','z'],['le{s}','lesy','s','z'],['ku{s}','kusy','s','z'],['dáž{ď}','dažde','ď','ť'],['lo{ď}','lode','ď','ť'],['labu{ť}','labute','ť','ď']];
const OTHERS=['b','p','d','t','z','s','ž','š','h','ch','ď','ť','g','k'];
reg('spodob',1,'mc','sjl.spodob.spoluhlaska_na_konci',()=>{ const [w,long,ch,pair]=pick(SPOD), g=gapW(w);
  return MCx(`Ktorú spoluhlásku napíšeš na koniec slova?<div class="q-word" style="margin-top:6px">${g.gap}</div>`,`<b style="font-size:19px">${ch}</b>`,[pair,...pickN(OTHERS.filter(x=>x!==ch&&x!==pair),2)].map(x=>`<b style="font-size:19px">${x}</b>`),[`Na konci slova sa spoluhláska vyslovuje inak (spodobovanie).`,`Slovo <b>predĺžime</b>: <b>${long}</b> – teraz jasne počujeme <b>${ch}</b>.`,`Správne: <b>${g.full}</b>.`]); });
const SAY=[['dub','[dup]',['[dub]','[tup]','[tub]']],['hrad','[hrat]',['[hrad]','[chrat]','[hrát]']],['mráz','[mrás]',['[mráz]','[mraz]','[mrás:]']],['nôž','[nôš]',['[nôž]','[noš]','[nuž]']],['vták','[fták]',['[vták]','[vtág]','[fdák]']],['lev','[leu\u032f]',['[lef]','[lev]','[ľeu\u032f]']],['domov','[domou\u032f]',['[domof]','[domov]','[dómou\u032f]']],['deti','[ďeťi]',['[deti]','[ďeti]','[deťi]']],['teta','[ťeta]',['[teta]','[ťeťa]','[tetá]']],['nikto','[ňikto]',['[nikto]','[ňigdo]','[nigto]']],['lipa','[ľipa]',['[lipa]','[lypa]','[ľypa]']],['včela','[fčela]',['[včela]','[fšela]','[u\u032fčela]']],['dedina','[ďeďina]',['[dedina]','[ďedina]','[deďina]']]];
reg('spodob',1,'mc','sjl.spodob.vyslovnost',()=>{ const [w,r,f]=pick(SAY);
  const why=w==='lev'||w==='domov'?'Písmeno <b>v</b> na konci slova (aj slabiky) vyslovujeme ako krátke <b>[u\u032f]</b>.':/^(vták|včela)$/.test(w)?'Písmeno <b>v</b> pred neznelou spoluhláskou (t, č, š, k, ch…) vyslovujeme ako <b>[f]</b>.':/^(deti|teta|nikto|lipa|dedina)$/.test(w)?'V slabikách <b>de, te, ne, le, di, ti, ni, li</b> píšeme bez mäkčeňa, ale vyslovujeme mäkko: [ďe, ťe, ňe, ľe…].':'Znelú spoluhlásku na konci slova vyslovujeme ako jej <b>neznelú</b> dvojicu (b→p, d→t, z→s, ž→š, h→ch).';
  return MCx(`Ako správne <b>vyslovíme</b> slovo <b>${w}</b>?`,r,f,[why,`Správna výslovnosť: <b>${r}</b>. Píšeme však <b>${w}</b>.`]); });
const VF_T=['vták','včela','všetko','vstať','vchod','vtip','vpravo','vtáčik','všade'], VF_F=['voda','vlak','lev','krava','slovo','kov','vlasy','vrana','domov'];
reg('spodob',2,'multi','sjl.spodob.v_ako_f',()=>{ const it=mix4(VF_T.map(w=>[w,1]),VF_F.map(w=>[w,0]),1,3);
  return MULTI('V ktorých slovách vyslovujeme na mieste písmena <b>v</b> hlásku <b>[f]</b>?',it.map(([w,t])=>[`<b>${w}</b>`,t,t?'v pred neznelou spoluhláskou → [f]':(/v$/.test(w)?'v na konci → [u\u032f]':'v pred samohláskou alebo l, r → [v]')]),['<b>v</b> pred neznelou spoluhláskou (t, č, š, s, ch, p, k) → <b>[f]</b>: vták [fták].','<b>v</b> na konci slova → <b>[u\u032f]</b>: lev [leu\u032f].','<b>v</b> pred samohláskou, l, r → <b>[v]</b>: voda, vlak, vrana.']); });
const PARY=['b – p','d – t','ď – ť','z – s','ž – š','h – ch','g – k','v – f','dz – c','dž – č'], NEPARY=['m – n','l – r','j – ň','k – h','n – ň','m – b','r – ŕ','c – č'];
reg('spodob',2,'mc','sjl.spodob.parova_dvojica',()=>{ const right=pick(PARY);
  return MCx('Ktorá dvojica je <b>párová</b> (znelá – neznelá spoluhláska)?',right,pickN(NEPARY,3),['Párové spoluhlásky sa líšia len tým, či pri nich znejú hlasivky.',`Dvojica <b>${right}</b> je párová.`,'Páry: b–p, d–t, ď–ť, dz–c, dž–č, z–s, ž–š, g–k, h–ch, v–f.']); });
reg('spodob',2,'open','sjl.spodob.napis_spoluhlasku',()=>{ const [w,long,ch,pair]=pick(SPOD), g=gapW(w);
  return OPENW(`Napíš spoluhlásku, ktorá chýba na konci slova:<div class="q-word" style="margin-top:6px">${g.gap}</div>`,ch,[`Predĺž slovo: <b>${long}</b>.`,`Počujeme <b>${ch}</b>, preto píšeme <b>${g.full}</b>.`],{distStr:[pair,...pickN(OTHERS.filter(x=>x!==ch&&x!==pair),3)],ph:'jedno písmeno'}); });
const SZ=[['Vrátili sme sa ___ výletu.','z','z čoho? (2. pád) → z'],['Išla som do kina ___ mamou.','s','s kým? (7. pád) → s'],['Jablko spadlo ___ stromu.','zo','z čoho? → z; pred s- píšeme zo'],['Pijem čaj ___ citrónom.','s','s čím? (7. pád) → s'],['Kniha spadla ___ stola.','zo','z čoho? → z; pred s- píšeme zo'],['Hrali sme sa ___ psom.','so','s kým? → s; pred ps- píšeme so'],['Vystúpila ___ autobusu.','z','z čoho? (odkiaľ) → z'],['Rozprával som sa ___ sestrou.','so','s kým? → s; pred s- píšeme so'],['Ponáhľal sa ___ školy domov.','zo','odkiaľ? z čoho? → z; pred š- píšeme zo'],['Chlieb natrieme ___ maslom.','s','s čím? (7. pád) → s'],['Mama prišla ___ práce.','z','odkiaľ? z čoho? → z'],['Na výlet idem ___ starkou.','so','s kým? → s; pred s- píšeme so']];
reg('spodob',3,'mc','sjl.spodob.predlozka_s_z',()=>{ const [s,a,why]=pick(SZ), O=['s','so','z','zo'];
  return MC(`Ktorú predložku doplníš?<div style="margin-top:6px;font-size:19px;font-weight:800">${esc(s).replace('___','<span class="bl">___</span>')}</div>`,O.map(x=>`<b style="font-size:19px">${x}</b>`),O.indexOf(a),['<b>s / so</b> + 7. pád: <b>s kým? s čím?</b> (spolu s niekým).','<b>z / zo</b> + 2. pád: <b>z čoho? odkiaľ?</b> (smer zvnútra von, zhora dole).',`Tu: ${why}.`,'<b>so / zo</b> píšeme pred s, z, š, ž a pred skupinami spoluhlások (so psom, zo stola).']); });
const DIFF_T=[['hrad','počujeme [t]'],['vták','počujeme [f]'],['dážď','počujeme [ť] (dášť)'],['nôž','počujeme [š]'],['sneh','počujeme [ch]'],['dub','počujeme [p]'],['mráz','počujeme [s]'],['lev','počujeme [u\u032f]'],['deti','počujeme [ďeťi]']], DIFF_F=[['mama','píšeme, ako počujeme'],['lopta','píšeme, ako počujeme'],['ruka','píšeme, ako počujeme'],['plot','na konci t aj počujeme'],['kus','na konci s aj počujeme'],['sova','píšeme, ako počujeme'],['kráľ','píšeme, ako počujeme'],['luk','na konci k aj počujeme']];
reg('spodob',3,'multi','sjl.spodob.inak_ako_piseme',()=>{ const it=mix4(DIFF_T,DIFF_F,1,3);
  return MULTI('V ktorých slovách <b>vyslovujeme</b> niektorú hlásku <b>inak</b>, ako ju píšeme?',it.map(([w,why])=>[`<b>${w}</b>`,DIFF_T.some(x=>x[0]===w),why]),['Znelé spoluhlásky na konci slova vyslovujeme neznelo (hrad [hrat]).','v pred neznelou → [f], v na konci → [u\u032f].','de, te, ne, le, di, ti, ni, li vyslovujeme mäkko.']); });

/* ================= 4 VEĽKÉ PÍSMENÁ ================= */
const VEL_OK=[['Vysoké Tatry','obe slová sú súčasťou mena pohoria'],['Nízke Tatry','obe slová sú súčasťou mena pohoria'],['Malé Karpaty','obe slová sú súčasťou mena pohoria'],['Banská Bystrica','v názvoch miest píšeme veľké písmeno v každom slove'],['Spišská Nová Ves','v názvoch miest a obcí má veľké písmeno každé slovo'],['Štrbské pleso','pleso je všeobecné slovo, preto malé'],['Lomnický štít','štít je všeobecné slovo, preto malé'],['Gerlachovský štít','štít je všeobecné slovo, preto malé'],['Slovenský raj','raj tu nie je meno, preto malé'],['Tichý oceán','oceán je všeobecné slovo, preto malé'],['Stredozemné more','more je všeobecné slovo, preto malé'],['Slovenská republika','v názve štátu má veľké písmeno len prvé slovo'],['Vianoce','názvy sviatkov píšeme s veľkým písmenom'],['Veľká noc','v názve sviatku má veľké písmeno prvé slovo'],['Štedrý deň','v názve sviatku má veľké písmeno prvé slovo'],['Hlavná ulica','v názve ulice má veľké písmeno prvé slovo'],['Malý princ','v názve knihy má veľké písmeno prvé slovo'],['Kniha džunglí','v názve knihy má veľké písmeno prvé slovo']];
const velWrong=s=>{ const w=s.split(' '), out=[]; if(w.length>1){ out.push(w.map((x,i)=>i===1?(x[0]===x[0].toUpperCase()?x[0].toLowerCase()+x.slice(1):cap1(x)):x).join(' ')); out.push([w[0].toLowerCase(),...w.slice(1)].join(' ')); } else out.push(s.toLowerCase()); return out; };
const SMALL=[['pondelok','dni v týždni píšeme s malým písmenom'],['január','mesiace píšeme s malým písmenom'],['slovenčina','názvy jazykov píšeme s malým písmenom'],['slovenský','prídavné meno od názvu krajiny píšeme s malým'],['bratislavský','prídavné meno od názvu mesta píšeme s malým'],['jar','ročné obdobia píšeme s malým písmenom'],['vianočný','prídavné meno od sviatku píšeme s malým'],['rieka','všeobecné podstatné meno'],['hrad','všeobecné podstatné meno'],['angličtina','názvy jazykov píšeme s malým písmenom']];
const PROPER=[['Dunaj','názov rieky'],['Slovák','obyvateľ krajiny'],['Bratislavčan','obyvateľ mesta'],['Vianoce','názov sviatku'],['Dunčo','meno psa'],['Senec','názov mesta'],['Morava','názov rieky'],['Kriváň','názov štítu (vrchu)'],['Žilina','názov mesta']];
reg('velke',1,'mc','sjl.velke.ktore_slovo',()=>{ const [p,why]=pick(PROPER), sm=pickN(SMALL,3);
  return MCx('Ktoré slovo píšeme s <b>veľkým</b> začiatočným písmenom?',`<b>${p.toLowerCase()}</b>`,sm.map(x=>`<b>${x[0]}</b>`),[`<b>${p}</b> je ${why}, preto ho píšeme s veľkým písmenom.`,...sm.map(x=>`${x[0]}: ${x[1]}.`)]); });
reg('velke',1,'mc','sjl.velke.napisane_spravne',()=>{ if(rnd()<.5){ const [s,why]=pick(SMALL), wr=pickN(PROPER,3);
    return MCx('Ktoré slovo je napísané <b>správne</b>?',`<b>${s}</b>`,wr.map(x=>`<b>${x[0].toLowerCase()}</b>`),[`<b>${s}</b> – ${why}.`,`Ostatné sú vlastné mená, mali by mať veľké písmeno: ${wr.map(x=>x[0]).join(', ')}.`]); }
  const [p,why]=pick(PROPER), wr=pickN(SMALL,3);
  return MCx('Ktoré slovo je napísané <b>správne</b>?',`<b>${p}</b>`,wr.map(x=>`<b>${cap1(x[0])}</b>`),[`<b>${p}</b> je ${why}, preto veľké písmeno.`,`Ostatné by mali byť s malým: ${wr.map(x=>x[0]+' ('+x[1]+')').join('; ')}.`]); });
reg('velke',2,'multi','sjl.velke.nazvy_spravne',()=>{ const T=pickN(VEL_OK,4), k=ri(1,3);
  return MULTI('Ktoré názvy sú napísané <b>správne</b>?',shuffle(T.map(([s,why],i)=>i<k?[esc(s),1,why]:[esc(pick(velWrong(s))),0,`správne: ${s} – ${why}`])),['V zemepisných názvoch píšeme veľké písmeno v slovách, ktoré sú súčasťou mena.','Všeobecné slová (pleso, štít, oceán, more, ulica) píšeme s malým písmenom.']); });
const VEL_S=[['V lete pôjdeme s bratom Petrom k babke do Trenčína.',3],['Na Vianoce sme boli v Nízkych Tatrách.',4],['Náš pes Dunčo rád pláva v Dunaji.',3],['V utorok prečítala Zuzka knihu Malý princ.',3],['Slováci oslavujú Veľkú noc na jar.',2],['Z Bratislavy do Košíc ide rýchlik každý deň.',3],['Pri Štrbskom plese sme videli Lomnický štít.',3],['Okolo Slnka obieha Zem aj Mars.',4],['Moja kamarátka Eva býva na Hlavnej ulici v Senci.',4],['V januári sme sa lyžovali v Jasnej pod Chopkom.',3]];
reg('velke',2,'open','sjl.velke.kolko_vo_vete',()=>{ const [s,n]=pick(VEL_S), low=s.toLowerCase();
  return OPENN(`<b>Koľko slov</b> v tejto vete treba napísať s veľkým začiatočným písmenom?<div style="margin-top:6px;font-size:19px;font-weight:800">${esc(low)}</div>`,n,[`Správne: <i>${esc(s)}</i>`,`Veľké písmeno má ${s.split(' ').filter(w=>/^[A-ZÁČĎÉÍĽĹŇÓÔŔŠŤÚÝŽ]/.test(w)).map(w=>'<b>'+w.replace(/[.,]/g,'')+'</b>').join(', ')} → spolu <b>${n}</b>.`,'Nezabudni na prvé slovo vety!'],{dist:[n+1,n-1,n+2]}); });
reg('velke',3,'open','sjl.velke.napis_nazov',()=>{ const [s,why]=pick(VEL_OK.filter(x=>x[0].includes(' ')));
  return OPENW(`Napíš názov so správnymi veľkými a malými písmenami:<div class="q-word" style="margin-top:6px">${esc(s.toLowerCase())}</div>`,s,[`Správne: <b>${esc(s)}</b>.`,cap1(why)+'.'],{cs:true,distStr:velWrong(s).concat([s.toLowerCase(),s.split(' ').map(cap1).join(' ')]),ph:'napíš celý názov'}); });
const VEL_ERR=[['V januári sme boli na Štrbskom plese.','V Januári sme boli na Štrbskom plese.'],['Babka býva v Žiline pri Váhu.','Babka býva v žiline pri Váhu.'],['Z angličtiny mám jednotku.','Z Angličtiny mám jednotku.'],['Na Štedrý deň sme zdobili stromček.','Na štedrý deň sme zdobili stromček.'],['Môj brat sa volá Martin.','Môj Brat sa volá Martin.'],['Cez leto pôjdeme k moru do Chorvátska.','Cez Leto pôjdeme k moru do Chorvátska.'],['Rieka Hron tečie cez Banskú Bystricu.','Rieka Hron tečie cez Banskú bystricu.'],['Slovenské hory sú krásne.','Slovenské Hory sú krásne.'],['Bratislavský hrad stojí nad Dunajom.','Bratislavský hrad stojí nad dunajom.'],['Milá Janka, ďakujem Ti za list.','Milá janka, ďakujem Ti za list.']];
reg('velke',3,'mc','sjl.velke.chyba_vo_vete',()=>{ const c=pickN(VEL_ERR,4), bad=ri(0,3);
  return MC('V ktorej vete je <b>chyba</b> vo veľkom alebo malom písmene?',c.map((x,i)=>esc(i===bad?x[1]:x[0])),bad,[`Správne: <i>${esc(c[bad][0])}</i>`,'Mesiace, ročné obdobia, jazyky a všeobecné slová píšeme s malým písmenom; mená osôb, miest, riek a sviatkov s veľkým.']); });
reg('velke',3,'multi','sjl.velke.vety_spravne',()=>{ const T=[['Ďakujem Ti za pekný darček. (v liste kamarátke)',1,'v liste píšeme Ty, Tebe, Tvoj s veľkým písmenom z úcty'],['Teším sa na Teba. (v liste babke)',1,'Teba v liste s veľkým písmenom'],['Okolo Slnka obieha Zem. (v článku o vesmíre)',1,'Slnko a Zem ako názvy nebeských telies – veľké písmeno'],['Bývame v senci.',0,'Senec je mesto → v Senci (veľké písmeno)'],['Na slovenčine sme čítali bájku.',1,'názov predmetu/jazyka: malé písmeno'],['V Pondelok idem k zubárovi.',0,'dni v týždni s malým písmenom: v pondelok'],['Navštívili sme Tatranskú Lomnicu.',1,'názov obce: každé slovo veľkým'],['Vo Vysokých tatrách sme videli kamzíky.',0,'správne: Vysokých Tatrách'],['Na stožiari viala Slovenská vlajka.',0,'prídavné meno slovenský píšeme s malým: slovenská vlajka'],['Moja sesternica je Bratislavčanka.',1,'obyvateľka mesta – veľké písmeno']];
  const it=mix4(T.filter(x=>x[1]),T.filter(x=>!x[1]),1,3);
  return MULTI('Ktoré vety sú napísané <b>správne</b>?',it.map(x=>[esc(x[0]),x[1],x[2]]),['Veľké písmeno: mená, obyvatelia, mestá, rieky, pohoria, sviatky, v liste Ty/Tebe.','Malé písmeno: dni, mesiace, ročné obdobia, jazyky a prídavné mená od mien (slovenský).']); });


/* ================= 5 HLÁSKY, SLABIKY, ABECEDA ================= */
const SPOL={tvrdé:['d','t','n','l','h','ch','k','g'],mäkké:['ď','ť','ň','ľ','ž','š','č','c','dz','dž','j'],obojaké:['b','m','p','r','s','v','z','f']};
reg('hlasky',1,'multi','sjl.hlasky.dvojhlasky',()=>{ const it=mix4([['ia',1],['ie',1],['iu',1],['ô',1]],[['ou',0],['au',0],['ei',0],['ä',0],['ai',0],['eu',0]],1,3);
  return MULTI('Ktoré z nich sú <b>dvojhlásky</b>?',it.map(([d,t])=>[`<b style="font-size:19px">${d}</b>`,t,t?'slovenská dvojhláska':(d==='ä'?'ä je samohláska':'v slovenčine to nie je dvojhláska')]),['Slovenské dvojhlásky sú len štyri: <b>ia, ie, iu, ô</b>.','Príklady: p<b>ia</b>tok, ml<b>ie</b>ko, cudz<b>iu</b>, k<b>ô</b>ň.']); });
reg('hlasky',1,'mc','sjl.hlasky.druh_spoluhlasky',()=>{ const k=pick(Object.keys(SPOL)), r=pick(SPOL[k]), oth=Object.keys(SPOL).filter(x=>x!==k).flatMap(x=>SPOL[x]);
  return MCx(`Ktorá spoluhláska je <b>${k.slice(0,-1)}á</b>?`,`<b style="font-size:19px">${r}</b>`,pickN(oth,3).map(x=>`<b style="font-size:19px">${x}</b>`),[`Tvrdé: ${SPOL.tvrdé.join(', ')}.`,`Mäkké: ${SPOL.mäkké.join(', ')}.`,`Obojaké: ${SPOL.obojaké.join(', ')}.`,`Správne: <b>${r}</b>.`]); });
const SYL=[['vlk',1,'vlk – l tvorí slabiku'],['prst',1,'prst – r tvorí slabiku'],['zmrzlina',3,'zmrz-li-na'],['vrch',1,'vrch – r tvorí slabiku'],['kĺb',1,'kĺb – ĺ tvorí slabiku'],['vŕba',2,'vŕ-ba'],['slnko',2,'sln-ko'],['krk',1,'krk'],['štvrtok',2,'štvr-tok'],['mlieko',2,'mlie-ko (ie je jedna dvojhláska)'],['pôjdeme',3,'pôj-de-me'],['Bratislava',4,'Bra-ti-sla-va'],['trh',1,'trh'],['hrdlo',2,'hr-dlo'],['žltý',2,'žl-tý'],['dievča',2,'die-vča'],['priateľ',2,'pria-teľ'],['chlapec',2,'chla-pec'],['čokoláda',4,'čo-ko-lá-da'],['srnka',2,'sr-nka'],['vietor',2,'vie-tor'],['krtko',2,'kr-tko'],['zmrzlinár',3,'zmrz-li-nár'],['prvý',2,'pr-vý'],['sliepka',2,'slie-pka'],['mrkva',2,'mr-kva'],['bicykel',3,'bi-cy-kel']];
reg('hlasky',2,'open','sjl.hlasky.pocet_slabik',()=>{ const [w,n,how]=pick(SYL);
  return OPENN(`Koľko <b>slabík</b> má slovo <b>${w}</b>?`,n,[`Slabík je toľko, koľko je v slove samohlások, dvojhlások a slabikotvorných <b>r, ŕ, l, ĺ</b>.`,`<b>${how}</b> → ${n} ${pl(n,'slabika','slabiky','slabík')}.`],{dist:[n+1,n-1,w.length>6?n+2:n+1]}); });
const ABC='a á ä b c č d ď dz dž e é f g h ch i í j k l ĺ ľ m n ň o ó ô p q r ŕ s š t ť u ú v w x y ý z ž'.split(' ');
const first=w=>{ for(const d of ['dž','dz','ch']) if(w.startsWith(d)) return d; return w[0]; };
const ABW=['auto','bager','cesta','čaj','dom','ďateľ','guma','hora','chlieb','ihla','jahoda','kniha','lopta','ľad','mak','nos','ovca','pero','ruka','sova','šaty','tanier','ťava','ucho','vlak','zima','žaba','džem'];
reg('hlasky',2,'mc','sjl.hlasky.abeceda',()=>{ let ws; do{ ws=pickN(ABW,4); }while(uniq(ws.map(first)).length<4||!ws.some(w=>/^(c|č|h|ch|s|š|z|ž|d|dž|ď|t|ť|l|ľ)/.test(w)));
  const key=w=>ABC.indexOf(first(w)), ok_=[...ws].sort((a,b)=>key(a)-key(b)); const variants=new Set([ok_.join(', ')]); const opts=[ok_];
  while(opts.length<4){ const p=shuffle(ok_); const s=p.join(', '); if(!variants.has(s)){ variants.add(s); opts.push(p); } }
  const sh=shuffle(opts);
  return MC('Ktorý rad slov je zoradený podľa <b>abecedy</b>?',sh.map(o=>o.join(', ')),sh.indexOf(opts[0]),['Rozhoduje prvé písmeno. <b>ch</b> je v abecede až za <b>h</b>; <b>č</b> za c, <b>š</b> za s, <b>ž</b> za z, <b>ď</b> za d.',`Správne poradie: <b>${ok_.join(', ')}</b>.`]); });
const SLR_T=[['vlk','l'],['prst','r'],['srnka','r'],['vŕba','ŕ'],['kĺb','ĺ'],['slnko','l'],['krk','r'],['hrdlo','r'],['žltý','l'],['mrkva','r'],['štvrtok','r']], SLR_F=[['lopta','l je pri samohláske o'],['ruka','r je pri samohláske u'],['mlieko','l stojí pred dvojhláskou ie'],['kráľ','r stojí pred á'],['lúka','l stojí pred ú'],['trieda','r stojí pred ie'],['les','l stojí pred e'],['rak','r stojí pred a']];
reg('hlasky',2,'multi','sjl.hlasky.slabikotvorne',()=>{ const it=mix4(SLR_T.map(x=>[x[0],1,`${x[1]} je medzi spoluhláskami alebo na konci → tvorí slabiku`]),SLR_F.map(x=>[x[0],0,x[1]]),1,3);
  return MULTI('V ktorých slovách je <b>slabikotvorné r, ŕ, l alebo ĺ</b>?',it.map(x=>[`<b>${x[0]}</b>`,x[1],x[2]]),['Slabikotvorné r, l stojí medzi spoluhláskami alebo na konci slova po spoluhláske a správa sa ako samohláska.','Príklady: v<b>l</b>k, p<b>r</b>st, v<b>ŕ</b>ba, k<b>ĺ</b>b.']); });
const RYT=[['krásny','krásný'],['múdry','múdrý'],['biely','bielý'],['píšu','píšú'],['rýchly','rýchlý'],['krásne','krásné'],['čítame','čítáme'],['múdre','múdré'],['vážny','vážný'],['dlhý','dlhy']];
reg('hlasky',3,'mc','sjl.hlasky.rytmicke_kratenie',()=>{ const [r,w]=pick(RYT), extra=pickN(RYT.filter(x=>x[0]!==r).map(x=>x[1]),2);
  const right=`<b>${r}</b>`; const mk=x=>`<b>${x}</b>`;
  return MCx('Ktoré slovo je napísané <b>správne</b>?',right,[mk(w),...extra.map(mk)],['<b>Rytmické krátenie:</b> v slovenčine nemôžu ísť dve dlhé slabiky za sebou – druhá sa skráti.',r==='dlhý'?'V slove dlhý je prvá slabika krátka (dl-), preto koncovka ostáva dlhá: <b>dlhý</b>.':`<b>${r}</b>: prvá slabika je dlhá, preto ďalšia je krátka.`]); });
const HL=[['chlieb','ch-l-ie-b',4,6],['dievča','d-ie-v-č-a',5,6],['chodník','ch-o-d-n-í-k',6,7],['mlieko','m-l-ie-k-o',5,6],['kôň','k-ô-ň',3,3],['džús','dž-ú-s',3,4],['medzi','m-e-dz-i',4,5],['piatok','p-ia-t-o-k',5,6],['chata','ch-a-t-a',4,5],['hrach','h-r-a-ch',4,5],['dážď','d-á-ž-ď',4,4],['sviečka','s-v-ie-č-k-a',6,7]];
reg('hlasky',3,'open','sjl.hlasky.pocet_hlasok_pismen',()=>{ const [w,sp,h,p]=pick(HL), askH=rnd()<.6, n=askH?h:p;
  return OPENN(`Koľko ${askH?'<b>hlások</b>':'<b>písmen</b>'} má slovo <b>${w}</b>?`,n,[askH?'Hláska je zvuk. <b>ch, dz, dž</b> sú jedna hláska (aj keď dve písmená), dvojhlásky <b>ia, ie, iu, ô</b> sú tiež jedna hláska.':'Písmená sú znaky, ktoré píšeme. <b>ch</b> sú dve písmená, <b>ie</b> tiež dve písmená, ô je jedno písmeno.',askH?`Hlásky: <b>${sp}</b> → ${h}.`:`Písmená: <b>${w.split('').join('-')}</b> → ${p}.`],{dist:[askH?p:h,n+1,n-1]}); });
const HLT=[['Hlásku ch píšeme dvoma písmenami.',1,'c + h'],['Dvojhlásku ô píšeme dvoma písmenami.',0,'ô je jedno písmeno'],['Slovo vlk má jednu slabiku.',1,'l tvorí slabiku'],['ä je samohláska.',1,'široké e'],['Spoluhláska c je tvrdá.',0,'c je mäkká'],['Spoluhláska k je tvrdá.',1,'po k píšeme y: ruky'],['r a l môžu tvoriť slabiku.',1,'vlk, prst'],['Písmeno y je spoluhláska.',0,'y je samohláska'],['Slovo mlieko má tri slabiky.',0,'mlie-ko = 2'],['Spoluhláska j je mäkká.',1,'po j píšeme i'],['Spoluhláska v je obojaká.',1,'po v píšeme i aj y'],['V slove kôň je dvojhláska.',1,'ô']];
reg('hlasky',3,'multi','sjl.hlasky.tvrdenia',()=>{ const it=mix4(HLT.filter(x=>x[1]),HLT.filter(x=>!x[1]),1,3);
  return MULTI('Ktoré tvrdenia sú <b>pravdivé</b>?',it.map(x=>[esc(x[0]),x[1],x[2]]),['Samohlásky: a, á, ä, e, é, i, í, o, ó, u, ú, y, ý. Dvojhlásky: ia, ie, iu, ô.','Tvrdé: d, t, n, l, h, ch, k, g. Mäkké: ď, ť, ň, ľ, ž, š, č, c, dz, dž, j. Obojaké: b, m, p, r, s, v, z, f.']); });

/* ================= 6 SLOVNÉ DRUHY ================= */
const DN={P:'podstatné meno',PR:'prídavné meno',Z:'zámeno',C:'číslovka',S:'sloveso',PRI:'príslovka',PRE:'predložka',SP:'spojka',CA:'častica',CI:'citoslovce'};
const DNgen={P:'podstatných mien',PR:'prídavných mien',S:'slovies'};
const DNpl={P:'podstatné mená',PR:'prídavné mená',Z:'zámená',C:'číslovky',S:'slovesá',PRI:'príslovky',PRE:'predložky',SP:'spojky',CA:'častice',CI:'citoslovcia'};
const DQ={P:'pýtame sa kto? čo?',PR:'pýtame sa aký? ktorý? čí?',Z:'zastupuje alebo ukazuje na podstatné meno',C:'pýtame sa koľko? koľký?',S:'pýtame sa čo robí? čo sa deje?',PRI:'pýtame sa kde? kedy? ako?',PRE:'stojí pred podstatným menom alebo zámenom',SP:'spája slová alebo vety',CA:'vyjadruje postoj hovoriaceho (asi, kiežby, áno, nie)',CI:'vyjadruje cit alebo napodobňuje zvuk'};
const OHYB=['P','PR','Z','C','S'], NEOH=['PRI','PRE','SP','CA','CI'];
const DS=['Malý/PR Peter/P rýchlo/PRI bežal/S do/PRE školy/P.','Naša/Z mačka/P spí/S na/PRE teplej/PR peci/P.','Včera/PRI videli/S deti/P tri/C srny/P pri/PRE lese/P.','Ach/CI, aké/Z krásne/PR kvety/P rastú/S v/PRE záhrade/P!','Janka/P a/SP Zuzka/P spievali/S veselú/PR pieseň/P.','Starý/PR pes/P leží/S pod/PRE stolom/P a/SP spí/S.','Mamička/P mi/Z upiekla/S päť/C koláčov/P.','Hej/CI, poď/S sem/PRI rýchlo/PRI!','Ostaneme/S doma/PRI, lebo/SP vonku/PRI prší/S.','Kiežby/CA boli/S prázdniny/P!','Druhý/C vlak/P prišiel/S neskoro/PRI.','On/Z nám/Z ukázal/S svoj/Z nový/PR bicykel/P.','Bum/CI! Lopta/P spadla/S zo/PRE skrine/P.','Dedko/P čítal/S noviny/P a/SP babka/P varila/S obed/P.','Na/PRE lúke/P kvitnú/S žlté/PR púpavy/P.','Tvoj/Z brat/P hrá/S výborne/PRI na/PRE gitare/P.','Asi/CA zajtra/PRI pôjdeme/S k/PRE babke/P.','Štyria/C chlapci/P hrali/S futbal/P za/PRE školou/P.','Vtáčik/P veselo/PRI čvirikal/S na/PRE strome/P.','Mačiatko/P pilo/S mlieko/P z/PRE misky/P.','Oteckovo/PR auto/P je/S červené/PR.','Hurá/CI, dnes/PRI nejdeme/S do/PRE školy/P!','Prvá/C lekcia/P bola/S veľmi/PRI zaujímavá/PR.','Žiaci/P písali/S úlohu/P, ale/SP učiteľka/P ich/Z vyrušila/S.','Áno/CA, prídem/S zajtra/PRI ráno/PRI.','Jeho/Z sestra/P nakreslila/S dva/C obrázky/P.'];
const parseDS=s=>{ const toks=[...s.matchAll(/([^\s\/]+)\/([A-Z]+)/g)].map(m=>({w:m[1].replace(/^[„]/,''),t:m[2]})); const plain=s.replace(/\/[A-Z]+/g,''); return {toks,plain}; };
const DSP=DS.map(parseDS);
const markIn=(plain,w)=>esc(plain).replace(new RegExp(`(^|[\\s„])(${w})(?=[\\s,.!?])`),'$1<mark>$2</mark>');
reg('druhy',1,'mc','sjl.druhy.zvyraznene_slovo',()=>{ let s,t; do{ s=pick(DSP); t=pick(s.toks); }while(!['P','PR','S','PRI','C','Z','PRE'].includes(t.t)||s.toks.filter(x=>x.w===t.w).length>1);
  return MCx(`Aký slovný druh je zvýraznené slovo?<div style="margin-top:6px;font-size:19px">${markIn(s.plain,t.w)}</div>`,DN[t.t],shuffle(['P','PR','S','PRI','C','Z','PRE'].filter(x=>x!==t.t)).slice(0,3).map(x=>DN[x]),[`<b>${t.w}</b> – ${dot(DQ[t.t])}`,`Je to <b>${DN[t.t]}</b>.`]); });
reg('druhy',1,'multi','sjl.druhy.slova_vo_vete',()=>{ let s,tag,c; do{ s=pick(DSP); tag=pick(['P','S','PR','PRI']); c=s.toks.filter(x=>x.t===tag); }while(!c.length||uniq(s.toks.map(x=>x.w)).length<5);
  const T=uniq(c.map(x=>x.w)), F=uniq(s.toks.filter(x=>x.t!==tag).map(x=>x.w)); const it=mix4(T.map(w=>[w,1]),F.map(w=>[w,0]),1,3);
  return MULTI(`Ktoré slová vo vete sú <b>${DNpl[tag]}</b>?<div style="margin-top:6px;font-size:19px">${esc(s.plain)}</div>`,it.map(([w,t])=>[`<b>${esc(w)}</b>`,t,DN[s.toks.find(x=>x.w===w).t]]),[`${cap1(DNpl[tag])}: ${dot(DQ[tag])}`,`Vo vete: ${s.toks.map(x=>`${esc(x.w)} (${DN[x.t]})`).join(', ')}.`]); });
reg('druhy',2,'open','sjl.druhy.pocet_vo_vete',()=>{ const s=pick(DSP), tag=pick(['P','S','PR']), n=s.toks.filter(x=>x.t===tag).length;
  return OPENN(`Koľko je vo vete <b>${DNgen[tag]}</b>?<div style="margin-top:6px;font-size:19px">${esc(s.plain)}</div>`,n,[`${cap1(DNpl[tag])}: ${dot(DQ[tag])}`,n?`Sú to: ${s.toks.filter(x=>x.t===tag).map(x=>'<b>'+esc(x.w)+'</b>').join(', ')} → ${n}.`:'Vo vete nie je ani jedno → 0.'],{dist:[n+1,n-1,n+2]}); });
reg('druhy',2,'mc','sjl.druhy.najdi_druh',()=>{ let s,t,F; do{ s=pick(DSP); t=pick(s.toks); F=uniq(s.toks.filter(x=>x.t!==t.t).map(x=>x.w)); }while(!NEOH.includes(t.t)||s.toks.filter(x=>x.t===t.t).length>1||F.length<3);
  return MCx(`Ktoré slovo vo vete je <b>${DN[t.t]}</b>?<div style="margin-top:6px;font-size:19px">${esc(s.plain)}</div>`,`<b>${esc(t.w)}</b>`,pickN(F,3).map(w=>`<b>${esc(w)}</b>`),[`${cap1(DN[t.t])}: ${dot(DQ[t.t])}`,`Vo vete je to <b>${esc(t.w)}</b>.`]); });
reg('druhy',2,'multi','sjl.druhy.neohybne',()=>{ const it=mix4(NEOH.map(x=>[x,1]),OHYB.map(x=>[x,0]),1,3);
  return MULTI('Ktoré slovné druhy sú <b>neohybné</b> (nemenia svoj tvar)?',it.map(([x,t])=>[DNpl[x],t,t?'nemenia tvar':'skloňujeme alebo časujeme']),['Ohybné: podstatné mená, prídavné mená, zámená, číslovky, slovesá.','Neohybné: príslovky, predložky, spojky, častice, citoslovcia.']); });
reg('druhy',3,'mc','sjl.druhy.poradie_vo_vete',()=>{ let s; do{ s=pick(DSP); }while(s.toks.length<4||s.toks.length>6);
  const seq=s.toks.map(x=>x.t), right=seq.map(x=>DN[x]).join(' – '), wrong=new Set();
  while(wrong.size<3){ const c=[...seq]; const i=ri(0,c.length-1); c[i]=pick(Object.keys(DN).filter(x=>x!==c[i]&&x!=='CA')); const v=c.map(x=>DN[x]).join(' – '); if(v!==right) wrong.add(v); }
  return MCx(`V akom poradí idú slovné druhy vo vete?<div style="margin-top:6px;font-size:19px">${esc(s.plain)}</div>`,right,[...wrong],s.toks.map(x=>`<b>${esc(x.w)}</b> – ${DN[x.t]} (${DQ[x.t]})`)); });
reg('druhy',3,'open','sjl.druhy.vypis_slovo',()=>{ let s,tag; do{ s=pick(DSP); tag=pick(['PRE','SP','PRI','C','Z','CI']); }while(!s.toks.some(x=>x.t===tag));
  const acc=uniq(s.toks.filter(x=>x.t===tag).map(x=>x.w));
  return OPENW(`Vypíš z vety slovo, ktoré je <b>${DN[tag]}</b>.<div style="margin-top:6px;font-size:19px">${esc(s.plain)}</div>`,acc,[`${cap1(DN[tag])}: ${dot(DQ[tag])}`,`Správne: <b>${acc.join(' alebo ')}</b>.`],{distStr:s.toks.filter(x=>x.t!==tag).map(x=>x.w),A:acc.join(' / '),ph:'napíš jedno slovo'}); });
reg('druhy',3,'multi','sjl.druhy.vety_s_druhom',()=>{ const tag=pick(['Z','C','SP','CI']), T=DSP.filter(s=>s.toks.some(x=>x.t===tag)), F=DSP.filter(s=>!s.toks.some(x=>x.t===tag)); const it=mix4(T.map(s=>[s,1]),F.map(s=>[s,0]),1,3);
  return MULTI(`V ktorých vetách je aspoň jedno slovo, ktoré je <b>${DN[tag]}</b>?`,it.map(([s,t])=>[esc(s.plain),t,t?`${s.toks.filter(x=>x.t===tag).map(x=>x.w).join(', ')}`:`nie je tu ${DN[tag]}`]),[`${cap1(DN[tag])}: ${dot(DQ[tag])}`]); });

/* ================= 7 PODSTATNÉ MENÁ ================= */
const ROD={m:'mužského',ž:'ženského',s:'stredného'}, ROD2={m:'mužský',ž:'ženský',s:'stredný'}, TEN={m:'ten',ž:'tá',s:'to'};
const VZORY={m:['chlap','hrdina','dub','stroj'],ž:['žena','ulica','dlaň','kosť'],s:['mesto','srdce','vysvedčenie','dievča']};
const NOUNS=[['chlapec','m','chlap'],['učiteľ','m','chlap'],['kamarát','m','chlap'],['žiak','m','chlap'],['hokejista','m','hrdina'],['futbalista','m','hrdina'],['sudca','m','hrdina'],['turista','m','hrdina'],['dedko','m','hrdina'],['dub','m','dub'],['strom','m','dub'],['hrad','m','dub'],['stôl','m','dub'],['les','m','dub'],['zošit','m','dub'],['stroj','m','stroj'],['kôš','m','stroj'],['kľúč','m','stroj'],['počítač','m','stroj'],['čaj','m','stroj'],['nôž','m','stroj'],['žena','ž','žena'],['mačka','ž','žena'],['škola','ž','žena'],['ruka','ž','žena'],['kniha','ž','žena'],['ulica','ž','ulica'],['ruža','ž','ulica'],['stanica','ž','ulica'],['košeľa','ž','ulica'],['kuchyňa','ž','ulica'],['dlaň','ž','dlaň'],['pieseň','ž','dlaň'],['jedáleň','ž','dlaň'],['posteľ','ž','dlaň'],['lekáreň','ž','dlaň'],['kosť','ž','kosť'],['radosť','ž','kosť'],['noc','ž','kosť'],['vec','ž','kosť'],['myš','ž','kosť'],['reč','ž','kosť'],['mesto','s','mesto'],['auto','s','mesto'],['jablko','s','mesto'],['okno','s','mesto'],['pero','s','mesto'],['srdce','s','srdce'],['more','s','srdce'],['pole','s','srdce'],['vajce','s','srdce'],['vysvedčenie','s','vysvedčenie'],['námestie','s','vysvedčenie'],['zdravie','s','vysvedčenie'],['lístie','s','vysvedčenie'],['prekvapenie','s','vysvedčenie'],['dievča','s','dievča'],['mláďa','s','dievča'],['kura','s','dievča'],['žriebä','s','dievča'],['šteňa','s','dievča']];
const VZWHY={chlap:'mužský rod, osoba (životné), končí na spoluhlásku',hrdina:'mužský rod, osoba (životné), končí na -a alebo -o',dub:'mužský rod, vec (neživotné), končí na tvrdú alebo obojakú spoluhlásku',stroj:'mužský rod, vec (neživotné), končí na mäkkú spoluhlásku',žena:'ženský rod, končí na -a po tvrdej alebo obojakej spoluhláske',ulica:'ženský rod, končí na -a po mäkkej spoluhláske',dlaň:'ženský rod, končí najčastejšie na -ň alebo -ľ (pieseň, posteľ)',kosť:'ženský rod, končí najčastejšie na -sť, -c, -š, -č (radosť, noc, myš, reč)',mesto:'stredný rod, končí na -o',srdce:'stredný rod, končí na -e',vysvedčenie:'stredný rod, končí na -ie',dievča:'stredný rod, končí na -a alebo -ä (mláďatá)'};
reg('podst',1,'mc','sjl.podst.rod',()=>{ const [w,r]=pick(NOUNS), O=['mužského rodu','ženského rodu','stredného rodu'];
  return MC(`Akého rodu je podstatné meno <b>${w}</b>?`,O,O.indexOf(ROD[r]+' rodu'),[`Pomôcka: pred slovo daj <b>ten / tá / to</b>.`,`<b>${TEN[r]} ${w}</b> → ${ROD2[r]} rod.`]); });
reg('podst',1,'multi','sjl.podst.rod_viac',()=>{ const r=pick(['m','ž','s']), it=mix4(NOUNS.filter(x=>x[1]===r),NOUNS.filter(x=>x[1]!==r),1,3);
  return MULTI(`Ktoré podstatné mená sú <b>${ROD[r]} rodu</b>?`,it.map(([w,rr])=>[`<b>${w}</b>`,rr===r,`${TEN[rr]} ${w}`]),['Pomôcka: ten (mužský), tá (ženský), to (stredný).']); });
const PADN=['','1. pád (nominatív)','2. pád (genitív)','3. pád (datív)','4. pád (akuzatív)','','6. pád (lokál)','7. pád (inštrumentál)'];
const PADL=['','1. páde (nominatíve)','2. páde (genitíve)','3. páde (datíve)','4. páde (akuzatíve)','','6. páde (lokáli)','7. páde (inštrumentáli)'];
const PADQ=['','kto? čo?','(bez) koho? čoho?','(k) komu? čomu?','(vidím) koho? čo?','','(o) kom? čom?','(s) kým? čím?'];
const PADY=[['Bez {mamy} nikam nepôjdem.',2,'bez koho? bez čoho?'],['Išli sme k {babke}.',3,'ku komu? k čomu?'],['Vidím {vlak}.',4,'vidím koho? čo?'],['Rozprávali sme sa o {výlete}.',6,'o kom? o čom?'],['Prišiel s {kamarátom}.',7,'s kým? s čím?'],['{Sestra} číta knihu.',1,'kto? čo? číta'],['Kúpila som darček pre {brata}.',4,'pre koho? pre čo?'],['Pri {dome} rastie lipa.',6,'pri kom? pri čom?'],['Za {domom} je záhrada.',7,'za kým? za čím?'],['Napísala som list {starkej}.',3,'komu? čomu?'],['Z {lesa} vyšiel jeleň.',2,'z koho? z čoho?'],['Pozerali sme na {hviezdy}.',4,'na koho? na čo?'],['Kniha leží na {stole}.',6,'na kom? na čom?'],['Pod {mostom} tečie rieka.',7,'pod kým? pod čím?'],['Do {školy} chodím pešo.',2,'do koho? do čoho?'],['Daj kosť {psovi}.',3,'komu? čomu?'],['Bojím sa {tmy}.',2,'koho? čoho? sa bojím'],['Stretla som {Janku}.',4,'koho? čo? som stretla'],['Hrali sme sa s {loptou}.',7,'s kým? s čím?'],['{Slnko} svieti.',1,'kto? čo? svieti'],['Myslím na {prázdniny}.',4,'na koho? na čo?'],['Rozprávka o {drakovi} bola strašidelná.',6,'o kom? o čom?']];
const padHtml=s=>esc(s).replace(/\{(.+?)\}/,'<mark>$1</mark>');
reg('podst',2,'mc','sjl.podst.pad',()=>{ const [s,p,q]=pick(PADY);
  return MCx(`V ktorom páde je zvýraznené podstatné meno?<div style="margin-top:6px;font-size:19px">${padHtml(s)}</div>`,PADN[p],[1,2,3,4,6,7].filter(x=>x!==p).map(x=>PADN[x]),[`Opýtame sa: <b>${q}</b>`,`To je otázka ${p}. pádu → <b>${PADN[p]}</b>.`,'Pády: 1. kto? čo?, 2. koho? čoho?, 3. komu? čomu?, 4. koho? čo?, 6. o kom? o čom?, 7. s kým? s čím?']); });
reg('podst',2,'mc','sjl.podst.vzor',()=>{ const [w,r,v]=pick(NOUNS);
  return MC(`Podľa ktorého <b>vzoru</b> skloňujeme podstatné meno <b>${w}</b>?`,VZORY[r].map(x=>`<b>${x}</b>`),VZORY[r].indexOf(v),[`<b>${TEN[r]} ${w}</b> → ${ROD2[r]} rod.`,`${cap1(VZWHY[v])} → vzor <b>${v}</b>.`]); });
const ABS_T=['radosť','láska','strach','priateľstvo','smútok','odvaha','múdrosť','nuda','zvedavosť','šťastie'], ABS_F=['stôl','pes','lopta','mlieko','učiteľka','strom','stolička','jablko','auto','ceruzka'];
reg('podst',2,'multi','sjl.podst.abstraktne',()=>{ const it=mix4(ABS_T.map(w=>[w,1]),ABS_F.map(w=>[w,0]),1,3);
  return MULTI('Ktoré podstatné mená sú <b>abstraktné</b> (nemôžeme ich vidieť ani chytiť)?',it.map(([w,t])=>[`<b>${w}</b>`,t,t?'pocit, vlastnosť – abstraktné':'vec alebo bytosť – konkrétne']),['<b>Konkrétne</b> podstatné mená označujú osoby, zvieratá a veci, ktoré môžeme vidieť alebo chytiť.','<b>Abstraktné</b> označujú pocity, vlastnosti a myšlienky (radosť, odvaha).']); });
reg('podst',3,'open','sjl.podst.cislo_padu',()=>{ const [s,p,q]=pick(PADY);
  return OPENN(`V ktorom páde je zvýraznené podstatné meno? Napíš <b>číslo pádu</b>.<div style="margin-top:6px;font-size:19px">${padHtml(s)}</div>`,p,[`Pýtame sa: <b>${q}</b>`,`→ <b>${PADN[p]}</b>.`,'Pozor: pády číslujeme 1, 2, 3, 4, 6, 7 (5. pád sa už nepoužíva).'],{dist:[1,2,3,4,6,7].filter(x=>x!==p),ph:'napr. 3'}); });
const POMN_T=['nožnice','nohavice','okuliare','dvere','prázdniny','Vianoce','husle','sane','raňajky','narodeniny'], POMN_F=['topánky','ruky','knihy','stromy','ceruzky','ponožky','zošity','lopty','jablká','okná'];
reg('podst',3,'multi','sjl.podst.pomnozne',()=>{ const it=mix4(POMN_T.map(w=>[w,1]),POMN_F.map(w=>[w,0]),1,3);
  return MULTI('Ktoré podstatné mená sú <b>pomnožné</b> (majú len množné číslo)?',it.map(([w,t])=>[`<b>${w}</b>`,t,t?'nemá jednotné číslo':`má aj jednotné číslo: ${{topánky:'jedna topánka',ruky:'jedna ruka',knihy:'jedna kniha',stromy:'jeden strom',ceruzky:'jedna ceruzka',ponožky:'jedna ponožka',zošity:'jeden zošit',lopty:'jedna lopta',jablká:'jedno jablko',okná:'jedno okno'}[w]}`]),['Pomnožné podstatné mená majú len tvar množného čísla: <b>jedny nožnice, jedny dvere</b>.','Skús povedať „jedna/jeden/jedno…“ – ak to nejde, je pomnožné.']); });
reg('podst',3,'mc','sjl.podst.veta_s_padom',()=>{ const p=pick([1,2,3,4,6,7]), right=pick(PADY.filter(x=>x[1]===p)), wr=pickN(PADY.filter(x=>x[1]!==p),3);
  return MCx(`V ktorej vete je zvýraznené podstatné meno v <b>${PADL[p]}</b>?`,padHtml(right[0]),wr.map(x=>padHtml(x[0])),[`${PADN[p]}: <b>${PADQ[p]}</b>`,`Správne: ${padHtml(right[0])} – ${right[2]}`,...wr.map(x=>`${padHtml(x[0])} – ${PADN[x[1]]}`)]); });

/* ================= 8 PRÍDAVNÉ MENÁ ================= */
const STUP=[['dobrý','lepší','najlepší',1],['zlý','horší','najhorší',1],['veľký','väčší','najväčší',1],['malý','menší','najmenší',1],['pekný','krajší','najkrajší',1],['mladý','mladší','najmladší',0],['starý','starší','najstarší',0],['veselý','veselší','najveselší',0],['múdry','múdrejší','najmúdrejší',0],['tichý','tichší','najtichší',0],['rýchly','rýchlejší','najrýchlejší',0],['teplý','teplejší','najteplejší',0],['silný','silnejší','najsilnejší',0],['čistý','čistejší','najčistejší',0],['slabý','slabší','najslabší',0],['drahý','drahší','najdrahší',0],['lacný','lacnejší','najlacnejší',0],['nový','novší','najnovší',0],['smutný','smutnejší','najsmutnejší',0],['vysoký','vyšší','najvyšší',2],['nízky','nižší','najnižší',2],['krátky','kratší','najkratší',2],['široký','širší','najširší',2],['hlboký','hlbší','najhlbší',2],['ťažký','ťažší','najťažší',2],['dlhý','dlhší','najdlhší',0]];
const wrongComp=e=>['naj'+e[0]];
reg('prid',1,'mc','sjl.prid.druhy_stupen',()=>{ const e=pick(STUP), [b,c,s]=e;
  return MCx(`Ktorý tvar je <b>2. stupeň</b> prídavného mena <b>${b}</b>?`,`<b>${c}</b>`,[s,b,...wrongComp(e)].slice(0,4).map(x=>`<b>${x}</b>`),['Stupne: <b>1. stupeň</b> (základný) – <b>2. stupeň</b> (-ší, -ejší) – <b>3. stupeň</b> (naj- … -ší).',`${b} – <b>${c}</b> – ${s}.`,e[3]===1?'Toto prídavné meno sa stupňuje <b>nepravidelne</b> – treba sa ho naučiť.':'']); });
const NOTADJ=[['stôl','podstatné meno'],['radosť','podstatné meno'],['beží','sloveso'],['píše','sloveso'],['rýchlo','príslovka'],['včera','príslovka'],['päť','číslovka'],['môj','zámeno'],['pod','predložka'],['a','spojka'],['mesto','podstatné meno']];
const ADJ=['zelený','veselý','drevený','múdry','vysoká','malé','otcov','mamin','cudzí','jarný','teplý','slovenský'];
reg('prid',1,'mc','sjl.prid.ktore_slovo',()=>{ const a=pick(ADJ), o=pickN(NOTADJ,3);
  return MCx('Ktoré slovo je <b>prídavné meno</b>?',`<b>${a}</b>`,o.map(x=>`<b>${x[0]}</b>`),['Prídavné meno vyjadruje vlastnosť: <b>aký? ktorý? čí?</b>',`<b>${a}</b> – odpovedá na otázku ${/ov$|in$/.test(a)?'čí?':'aký?'}`,...o.map(x=>`${x[0]} – ${x[1]}`)]); });
reg('prid',2,'open','sjl.prid.napis_stupen',()=>{ const e=pick(STUP), [b,c,s]=e;
  return OPENW(`Napíš <b>3. stupeň</b> prídavného mena <b>${b}</b>.`,s,[`3. stupeň tvoríme z 2. stupňa pridaním <b>naj-</b>.`,`${b} → ${c} → <b>${s}</b>.`],{distStr:[c,'naj'+b,b],ph:'napíš slovo'}); });
reg('prid',2,'mc','sjl.prid.urci_stupen',()=>{ const e=pick(STUP), k=ri(0,2), w=e[k], O=['1. stupeň','2. stupeň','3. stupeň'];
  return MC(`V akom <b>stupni</b> je prídavné meno <b>${w}</b>?`,O,k,[`${e[0]} (1.) – ${e[1]} (2.) – ${e[2]} (3.).`,k===2?'Predpona <b>naj-</b> prezrádza 3. stupeň.':k===1?'2. stupeň používame pri porovnávaní dvoch vecí: „je ' +e[1]+' ako…“':'Je to základný tvar.']); });
reg('prid',2,'multi','sjl.prid.nepravidelne',()=>{ const it=mix4(STUP.filter(x=>x[3]===1),STUP.filter(x=>x[3]===0),1,3);
  return MULTI('Ktoré prídavné mená sa stupňujú <b>nepravidelne</b>?',it.map(e=>[`<b>${e[0]}</b>`,e[3]===1,`${e[0]} – ${e[1]} – ${e[2]}`]),['Nepravidelne (inak, než by sme čakali): <b>dobrý – lepší, zlý – horší, veľký – väčší, malý – menší, pekný – krajší</b>.','Pravidelne pridávame -ší alebo -ejší: mladý – mladší, múdry – múdrejší.']); });
const NOSTUP=[['drevený','z dreva – nemôže byť drevenejší'],['kamenný','z kameňa'],['slovenský','vzťah ku Slovensku'],['otcov','privlastňovacie – čí?'],['mamin','privlastňovacie – čí?'],['železný','zo železa'],['školský','vzťah ku škole'],['včerajší','vzťah k času'],['jarný','vzťah k jari'],['vlnený','z vlny']];
reg('prid',3,'multi','sjl.prid.nestupnovane',()=>{ const it=mix4(NOSTUP.map(x=>[x[0],1,x[1]]),STUP.map(e=>[e[0],0,`${e[0]} – ${e[1]} – ${e[2]}`]),1,3);
  return MULTI('Ktoré prídavné mená <b>nemôžeme stupňovať</b>?',it.map(x=>[`<b>${x[0]}</b>`,x[1],x[2]]),['Stupňovať môžeme len vlastnosti, ktorých môže byť viac alebo menej (veselý – veselší).','Prídavné mená, ktoré vyjadrujú materiál (drevený), vzťah (slovenský) alebo vlastníka (otcov), nestupňujeme.']); });
reg('prid',3,'open','sjl.prid.tvar_vo_vete',()=>{ const e=pick(STUP), [b,c,s]=e;
  return OPENW(`Doplň prídavné meno <b>${b}</b> v správnom tvare:<div style="margin-top:6px;font-size:19px;font-weight:800">Tento ${pick(['vrch','strom','dom','pes'])} je ______ ako ten druhý.</div>`,c,['Porovnávame dve veci (… ako …) → <b>2. stupeň</b>.',`${b} → <b>${c}</b>.`],{distStr:[s,b,...wrongComp(e)],ph:'napíš slovo'}); });
const ZHODA=[['vysokú horu','ž'],['malé dieťa','s'],['starého psa','m'],['tichou ulicou','ž'],['zeleným lesom','m'],['krásne mesto','s'],['múdrej sove','ž'],['veselému chlapcovi','m'],['teplého mlieka','s'],['veľkú radosť','ž'],['nového zošita','m'],['malému mačiatku','s']];
reg('prid',2,'mc','sjl.prid.rod',()=>{ const [ph,r]=pick(ZHODA), O=['mužského rodu','ženského rodu','stredného rodu'];
  return MC(`Akého rodu je prídavné meno v spojení <b>${ph}</b>?`,O,O.indexOf(ROD[r]+' rodu'),['Prídavné meno má <b>rovnaký rod, číslo a pád</b> ako podstatné meno, ku ktorému patrí.',`Podstatné meno je ${ROD[r]} rodu (${TEN[r]} ${{'vysokú horu':'hora','malé dieťa':'dieťa','starého psa':'pes','tichou ulicou':'ulica','zeleným lesom':'les','krásne mesto':'mesto','múdrej sove':'sova','veselému chlapcovi':'chlapec','teplého mlieka':'mlieko','veľkú radosť':'radosť','nového zošita':'zošit','malému mačiatku':'mačiatko'}[ph]}) → aj prídavné meno je <b>${ROD[r]} rodu</b>.`]); });


/* ================= 9 ZÁMENÁ A ČÍSLOVKY ================= */
const OSOB=['ja','ty','on','ona','ono','my','vy','oni','ony'], NEOSOB=[['môj','privlastňovacie zámeno'],['tvoj','privlastňovacie zámeno'],['náš','privlastňovacie zámeno'],['pes','podstatné meno'],['rýchlo','príslovka'],['päť','číslovka'],['beží','sloveso'],['dom','podstatné meno'],['veselý','prídavné meno']];
reg('zamcis',1,'mc','sjl.zamcis.osobne_zameno',()=>{ const r=pick(OSOB), o=pickN(NEOSOB,3);
  return MCx('Ktoré slovo je <b>osobné zámeno</b>?',`<b>${r}</b>`,o.map(x=>`<b>${x[0]}</b>`),['Osobné zámená: <b>ja, ty, on, ona, ono, my, vy, oni, ony</b>.',...o.map(x=>`${x[0]} – ${x[1]}`)]); });
const NAHR=[['mama','ona'],['otec','on'],['dievča','ono'],['šteňa','ono'],['chlapci','oni'],['dievčatá','ony'],['knihy','ony'],['Peter a Janka','oni'],['mačky','ony'],['strom','on'],['deti','ony'],['sestry','ony'],['žiaci','oni'],['ja a brat','my'],['ty a tvoja sestra','vy'],['kniha','ona'],['auto','ono']];
reg('zamcis',1,'mc','sjl.zamcis.nahrad_zamenom',()=>{ const [n,z]=pick(NAHR);
  return MCx(`Ktorým osobným zámenom nahradíš ${/ a /.test(n)?'slová':'slovo'} <b>${n}</b>?`,`<b>${z}</b>`,shuffle(['on','ona','ono','oni','ony','my','vy'].filter(x=>x!==z)).slice(0,3).map(x=>`<b>${x}</b>`),[`<b>${n}</b> → <b>${z}</b>.`,'oni = skupina, v ktorej je aspoň jeden muž alebo chlapec; ony = len ženy, deti, zvieratá alebo veci.']); });
const KR=[['___ sa to nepáči.','Mne','Mi','Na začiatku vety stojí <b>dlhý</b> tvar.'],['Daj ___ pokoj, prosím.','mi','mne','Bez dôrazu použijeme <b>krátky</b> tvar.'],['Tento darček je pre ___.','teba','ťa','Po predložke stojí <b>dlhý</b> tvar.'],['Včera som ___ videla v parku.','ťa','teba','Bez dôrazu a bez predložky → <b>krátky</b> tvar.'],['Pomôž ___ s úlohou.','mi','mne','Bez dôrazu → <b>krátky</b> tvar.'],['Kúpim ___ zmrzlinu.','ti','tebe','Bez dôrazu → <b>krátky</b> tvar.'],['___ som to nepovedala, ale jemu.','Tebe','Ti','Na začiatku vety a pri dôraze (tebe – jemu) → <b>dlhý</b> tvar.'],['Čakali sme na ___ pred školou.','neho','ho','Po predložke → <b>dlhý</b> tvar (na neho).'],['Zavolaj ___ večer.','mu','jemu','Bez dôrazu → <b>krátky</b> tvar.'],['Dali sme ___ darček.','mu','jemu','Bez dôrazu → <b>krátky</b> tvar.'],['Pozvi aj ___, nielen mňa.','jeho','ho','Pri dôraze (jeho – mňa) → <b>dlhý</b> tvar.'],['Ideme k ___ na návštevu.','nemu','mu','Po predložke → <b>dlhý</b> tvar.']];
const krS=(s,w)=>esc(s).replace('___',`<b>${w}</b>`);
reg('zamcis',2,'mc','sjl.zamcis.kratky_dlhy_tvar',()=>{ const [s,r,w,why]=pick(KR), o=shuffle([r,w]);
  return MC(`Ktorý tvar zámena doplníš?<div style="margin-top:6px;font-size:19px;font-weight:800">${esc(s).replace('___','<span class="bl">___</span>')}</div>`,o.map(x=>`<b style="font-size:19px">${x}</b>`),o.indexOf(r),[why,`Správne: ${krS(s,r)}`,'Krátke tvary (mi, ti, mu, ho, ťa) sú bez dôrazu. Dlhé (mne, tebe, jemu, jeho, teba) sú na začiatku vety, pri dôraze a po predložke.']); });
const PRIV_T=['môj','tvoj','náš','váš','svoj','moja','naše','tvoje','vaša'], PRIV_F=[['ja','osobné zámeno'],['ty','osobné zámeno'],['on','osobné zámeno'],['my','osobné zámeno'],['mi','osobné zámeno (krátky tvar)'],['mamin','privlastňovacie prídavné meno'],['otcov','privlastňovacie prídavné meno'],['pes','podstatné meno']];
reg('zamcis',2,'multi','sjl.zamcis.privlastnovacie',()=>{ const it=mix4(PRIV_T.map(w=>[w,1,'privlastňovacie zámeno – čí?']),PRIV_F.map(x=>[x[0],0,x[1]]),1,3);
  return MULTI('Ktoré slová sú <b>privlastňovacie zámená</b>?',it.map(x=>[`<b>${x[0]}</b>`,x[1],x[2]]),['Privlastňovacie zámená vyjadrujú, komu niečo patrí: <b>môj, tvoj, jeho, jej, náš, váš, ich, svoj</b>.','Pozor: <b>mamin, otcov</b> sú privlastňovacie <b>prídavné mená</b> (sú utvorené od podstatného mena).']); });
const RAD=['prvý','druhý','tretí','štvrtý','piaty','desiaty','stý','dvadsiaty'], ZAKL=['jeden','dva','tri','štyri','päť','desať','sto','dvaja','traja'];
reg('zamcis',2,'mc','sjl.zamcis.radova_cislovka',()=>{ const r=pick(RAD);
  return MCx('Ktorá číslovka je <b>radová</b>?',`<b>${r}</b>`,pickN(ZAKL,3).map(x=>`<b>${x}</b>`),['<b>Základné</b> číslovky vyjadrujú počet: koľko? (päť jabĺk).','<b>Radové</b> vyjadrujú poradie: koľký? (piaty v rade). Číslom ich píšeme s bodkou: 5. = piaty.',`<b>${r}</b> je radová číslovka.`]); });
const CISL=[['Bývame na <b>3.</b> poschodí.','treťom','3. = radová číslovka, na ktorom? → na treťom'],['Do triedy prišli <b>(2)</b> noví žiaci.','dvaja','žiaci sú osoby mužského rodu → dvaja'],['V záhrade rastú <b>(2)</b> jablone.','dve','jablone sú ženského rodu → dve'],['Na stole ležia <b>(2)</b> zošity.','dva','zošity sú veci mužského rodu → dva'],['Na ihrisku sa hrali <b>(3)</b> chlapci.','traja','chlapci sú osoby mužského rodu → traja'],['Kúpila som <b>(4)</b> rožky.','štyri','rožky sú veci → štyri'],['Do súťaže sa prihlásili <b>(4)</b> žiaci.','štyria','žiaci sú osoby mužského rodu → štyria'],['V súťaži skončila na <b>5.</b> mieste.','piatom','5. = radová číslovka, na ktorom mieste? → na piatom'],['V triede sú <b>(2)</b> nové dievčatá.','dve','dievčatá sú stredného rodu → dve'],['Je to už jeho <b>1.</b> gól.','prvý','1. = radová číslovka → prvý'],['Na stole sú <b>(2)</b> jablká.','dve','jablká sú stredného rodu → dve']];
reg('zamcis',3,'open','sjl.zamcis.cislovka_slovom',()=>{ const [s,a,why]=pick(CISL);
  return OPENW(`Napíš číslovku <b>slovom</b> v správnom tvare:<div style="margin-top:6px;font-size:19px">${s}</div>`,a,[why+'.','Dvaja, traja, štyria – len pre osoby mužského rodu (dvaja chlapci). Dva, tri, štyri – pre veci a zvieratá mužského rodu. Dve – pre ženský a stredný rod.'],{ph:'napíš slovo',distStr:{dvaja:['dva','dve','dvoch'],dve:['dva','dvaja','dvoje'],dva:['dve','dvaja','dvoch'],traja:['tri','troch','tretí'],štyri:['štyria','štvrtý','štyroch'],štyria:['štyri','štvrtý','štyroch'],treťom:['tri','tretí','troch'],piatom:['päť','piaty','piatich'],prvý:['jeden','prvom','jedna']}[a]}); });
const CIST=[['Prišli dvaja kamaráti.',1,'osoby mužského rodu → dvaja'],['Mám dve sestry.',1,'ženský rod → dve'],['Na stole sú dva hrnčeky.',1,'veci mužského rodu → dva'],['Traja hasiči hasili požiar.',1,'osoby mužského rodu → traja'],['V izbe sú dve okná.',1,'stredný rod → dve'],['Prišli dva kamaráti.',0,'osoby → dvaja kamaráti'],['Mám dva sestry.',0,'ženský rod → dve sestry'],['Na stole sú dve hrnčeky.',0,'veci mužského rodu → dva hrnčeky'],['Videla som traja autá.',0,'správne: tri autá'],['Pri ceste rastú dvaja stromy.',0,'veci → dva stromy']];
reg('zamcis',3,'multi','sjl.zamcis.cislovka_spravne',()=>{ const it=mix4(CIST.filter(x=>x[1]),CIST.filter(x=>!x[1]),1,3);
  return MULTI('V ktorých vetách je číslovka použitá <b>správne</b>?',it.map(x=>[esc(x[0]),x[1],x[2]]),['<b>dvaja, traja, štyria</b> + osoby mužského rodu (dvaja chlapci).','<b>dva, tri, štyri</b> + veci a zvieratá mužského rodu (dva stromy).','<b>dve</b> + ženský a stredný rod (dve sestry, dve okná).']); });
const KR_STRICT=[0,2,6,7,10,11];
reg('zamcis',3,'mc','sjl.zamcis.veta_spravne',()=>{ const gi=ri(0,KR.length-1), wr=pickN(KR_STRICT.filter(i=>i!==gi),3), c=[KR[gi],...wr.map(i=>KR[i])], good=0; const ord=shuffle([0,1,2,3]);
  return MC('Ktorá veta je napísaná <b>správne</b>?',ord.map(i=>krS(c[i][0],i===good?c[i][1]:c[i][2])),ord.indexOf(good),[`Správne: ${krS(c[good][0],c[good][1])} – ${c[good][3].replace(/<\/?b>/g,'')}`,...c.filter((x,i)=>i!==good).map(x=>`Má byť: ${krS(x[0],x[1])}`)]); });

/* ================= 10 SLOVESÁ ================= */
const VERB_T=['beží','píše','čítame','spieval','pôjdeme','skáče','kreslí','varila','plávajú','smeje sa'], VERB_F=[['beh','podstatné meno'],['rýchlo','príslovka'],['písanie','podstatné meno'],['čitateľ','podstatné meno'],['spevák','podstatné meno'],['kresba','podstatné meno'],['plavecký','prídavné meno'],['veselo','príslovka'],['smiech','podstatné meno']];
reg('slovesa',1,'mc','sjl.slovesa.ktore_slovo',()=>{ const r=pick(VERB_T), o=pickN(VERB_F,3);
  return MCx('Ktoré slovo je <b>sloveso</b>?',`<b>${r}</b>`,o.map(x=>`<b>${x[0]}</b>`),['Sloveso vyjadruje činnosť alebo dej: <b>čo robí? čo sa deje?</b>',`<b>${r}</b> – vyjadruje činnosť.`,...o.map(x=>`${x[0]} – ${x[1]}`)]); });
const CAS=[['píšem','prítomný'],['písala','minulý'],['budem písať','budúci'],['pôjdeme','budúci'],['išiel','minulý'],['ide','prítomný'],['čítali','minulý'],['čítajú','prítomný'],['budú čítať','budúci'],['spievame','prítomný'],['spievali sme','minulý'],['budeme spievať','budúci'],['bol','minulý'],['bude','budúci'],['sme','prítomný'],['pôjdu','budúci']];
reg('slovesa',1,'mc','sjl.slovesa.cas',()=>{ const [f,c]=pick(CAS), O=['minulý čas','prítomný čas','budúci čas'];
  return MC(`V akom <b>čase</b> je sloveso <b>${f}</b>?`,O,O.indexOf(c+' čas'),['Minulý čas: niečo sa už stalo (včera som písala).','Prítomný čas: deje sa to teraz (teraz píšem).','Budúci čas: stane sa to (zajtra budem písať, pôjdem).',`<b>${f}</b> → ${c} čas.`]); });
const OSC=[['čítame',1,'mn'],['píšeš',2,'j'],['beží',3,'j'],['spievate',2,'mn'],['kreslím',1,'j'],['hrajú',3,'mn'],['skáčeme',1,'mn'],['varí',3,'j'],['počúvaš',2,'j'],['idete',2,'mn'],['nesú',3,'mn'],['robím',1,'j']];
const OSN=(o,c)=>`${o}. osoba, ${c==='j'?'jednotné':'množné'} číslo`, ZAM={1:{j:'ja',mn:'my'},2:{j:'ty',mn:'vy'},3:{j:'on, ona, ono',mn:'oni, ony'}};
reg('slovesa',2,'mc','sjl.slovesa.osoba_cislo',()=>{ const [f,o,c]=pick(OSC); const all=[1,2,3].flatMap(x=>['j','mn'].map(y=>OSN(x,y)));
  return MCx(`Urči <b>osobu a číslo</b> slovesa <b>${f}</b>.`,OSN(o,c),all.filter(x=>x!==OSN(o,c)),[`Pred sloveso daj osobné zámeno: <b>${ZAM[o][c].split(',')[0]} ${f}</b>.`,`${ZAM[o][c]} → <b>${OSN(o,c)}</b>.`,'ja/my = 1. osoba, ty/vy = 2. osoba, on, ona, ono / oni, ony = 3. osoba.']); });
const NEUR=[['píšem','písať'],['idem','ísť'],['beží','bežať'],['čítali','čítať'],['spieva','spievať'],['robím','robiť'],['plávame','plávať'],['varila','variť'],['nesie','niesť'],['môžem','môcť'],['jem','jesť'],['pijem','piť'],['chcem','chcieť'],['berie','brať'],['piekla','piecť'],['kreslím','kresliť'],['sedí','sedieť'],['vidí','vidieť'],['hovorí','hovoriť'],['spím','spať'],['leží','ležať'],['skáču','skákať']];
reg('slovesa',2,'open','sjl.slovesa.neurcitok',()=>{ const [f,n]=pick(NEUR);
  return OPENW(`Napíš <b>neurčitok</b> slovesa <b>${f}</b>.`,n,['Neurčitok je základný tvar slovesa. Končí na <b>-ť</b> (robiť, písať, ísť) alebo na <b>-cť</b> (môcť, piecť).',`${f} → <b>${n}</b>.`],{ph:'napíš slovo'}); });
const ZVR_T=['učiť sa','smiať sa','báť sa','umývať sa','páčiť sa','tešiť sa','obliecť sa','zahrať si','kúpiť si','sadnúť si'], ZVR_F=['bežať','spať','písať','čítať','skákať','kresliť','spievať','variť'];
reg('slovesa',2,'multi','sjl.slovesa.zvratne',()=>{ const it=mix4(ZVR_T.map(w=>[w,1]),ZVR_F.map(w=>[w,0]),1,3);
  return MULTI('Ktoré slovesá sú <b>zvratné</b>?',it.map(([w,t])=>[`<b>${w}</b>`,t,t?'má zvratné zámeno sa / si':'nemá sa ani si']),['Zvratné slovesá majú pri sebe <b>sa</b> alebo <b>si</b>: učiť sa, smiať sa, kúpiť si.']); });
const ROZK=[['čítať','čítaj','čítajte'],['písať','píš','píšte'],['robiť','rob','robte'],['ísť','choď','choďte'],['spievať','spievaj','spievajte'],['sedieť','seď','seďte'],['pomôcť','pomôž','pomôžte'],['kresliť','kresli','kreslite'],['bežať','bež','bežte'],['hovoriť','hovor','hovorte'],['piť','pi','pite'],['jesť','jedz','jedzte'],['vstať','vstaň','vstaňte'],['pozerať','pozeraj','pozerajte'],['niesť','nes','neste']];
reg('slovesa',3,'open','sjl.slovesa.rozkazovaci',()=>{ const [n,j,m]=pick(ROZK), pl_=rnd()<.5;
  return OPENW(`Napíš <b>rozkazovací spôsob</b> slovesa <b>${n}</b> pre <b>2. osobu ${pl_?'množného':'jednotného'} čísla</b> (keď prikazuješ ${pl_?'viacerým':'jednému kamarátovi'}).`,pl_?m:j,['Rozkazovací spôsob vyjadruje príkaz alebo prosbu.',`${n}: ty → <b>${j}!</b>, vy → <b>${m}!</b>`],{ph:'napíš slovo'}); });
const PRED_T=[['zjesť','z-'],['vbehnúť','v-'],['sfúknuť','s-'],['zbehnúť','z-'],['zmiznúť','z-'],['vstúpiť','v-']], PRED_F=[['vyskočiť','vy-'],['napísať','na-'],['rozbiť','roz-'],['odísť','od-'],['prísť','prí-'],['zabudnúť','za-'],['prečítať','pre-'],['odbehnúť','od-']];
reg('slovesa',3,'multi','sjl.slovesa.neslabicna_predpona',()=>{ const it=mix4(PRED_T.map(x=>[x[0],1,`predpona ${x[1]} nemá samohlásku → neslabičná`]),PRED_F.map(x=>[x[0],0,`predpona ${x[1]} má samohlásku → slabičná`]),1,3);
  return MULTI('V ktorých slovesách je <b>neslabičná predpona</b>?',it.map(x=>[`<b>${x[0]}</b>`,x[1],x[2]]),['Neslabičné predpony sú <b>s-, z-, v-</b>: netvoria slabiku (zjesť, vbehnúť).','Slabičné predpony majú samohlásku: vy-, na-, za-, od-, roz-, pre-, pri-…']); });
const NIE=[['Ja nie som unavená.','Ja niesom unavená.'],['On nie je doma.','On nieje doma.'],['Dnes nejdem von.','Dnes nie idem von.'],['Nemám čas.','Nie mám čas.'],['Ešte nie sme hotoví.','Ešte niesme hotoví.'],['Nebol som tam.','Nie bol som tam.'],['Nie si hladná?','Niesi hladná?'],['Nechcem spať.','Nie chcem spať.']];
reg('slovesa',3,'mc','sjl.slovesa.zapor',()=>{ const c=pickN(NIE,4), good=ri(0,3);
  return MC('Ktorá veta je napísaná <b>správne</b>?',c.map((x,i)=>esc(i===good?x[0]:x[1])),good,['Zápor <b>ne-</b> píšeme so slovesom <b>spolu</b>: nemám, nejdem, nebol, nechcem.','Výnimka: tvary slovesa <b>byť</b> v prítomnom čase píšeme <b>oddelene</b>: nie som, nie si, nie je, nie sme, nie ste, nie sú.',`Správne: <i>${esc(c[good][0])}</i>`]); });

/* ================= 11 SLOVNÁ ZÁSOBA ================= */
const SYN=[['veľký','obrovský'],['pekný','krásny'],['hovoriť','rozprávať'],['rýchlo','chytro'],['smutný','zarmútený'],['ísť','kráčať'],['malý','drobný'],['lekár','doktor'],['múdry','rozumný'],['odvážny','statočný'],['koniec','záver'],['pozerať','hľadieť'],['plakať','nariekať'],['hlučný','hlasný'],['dom','príbytok'],['bojazlivý','ustráchaný'],['usilovný','pracovitý'],['nahnevaný','zlostný']];
const ANT=[['veľký','malý'],['deň','noc'],['svetlo','tma'],['rýchly','pomalý'],['teplý','studený'],['vysoký','nízky'],['plný','prázdny'],['kúpiť','predať'],['smiať sa','plakať'],['začiatok','koniec'],['dobrý','zlý'],['tvrdý','mäkký'],['otvoriť','zatvoriť'],['prísť','odísť'],['hore','dole'],['skoro','neskoro'],['ťažký','ľahký'],['široký','úzky'],['hlboký','plytký'],['suchý','mokrý'],['priateľ','nepriateľ'],['pravda','lož'],['vpredu','vzadu'],['zapnúť','vypnúť']];
reg('zasoba',1,'mc','sjl.zasoba.synonymum_antonymum',()=>{ const ant=rnd()<.5, B=ant?ANT:SYN, p=pick(B), k=ri(0,1), w=p[k], r=p[1-k];
  const other=ant?SYN.find(x=>x.includes(w)):ANT.find(x=>x.includes(w));
  const wr=pickN(B.filter(x=>x!==p).flat(),3); if(other) wr[0]=other.find(x=>x!==w);
  return MCx(`Ktoré slovo je <b>${ant?'opačného významu (antonymum)':'rovnakého alebo podobného významu (synonymum)'}</b> k slovu <b>${w}</b>?`,`<b>${r}</b>`,uniq(wr.filter(x=>x!==r&&x!==w)).map(x=>`<b>${x}</b>`),[ant?'<b>Antonymá</b> sú slová s opačným významom (veľký – malý).':'<b>Synonymá</b> sú slová s rovnakým alebo podobným významom (pekný – krásny).',`${w} – <b>${r}</b>.`]); });
reg('zasoba',2,'multi','sjl.zasoba.dvojice_synonym',()=>{ const ant=rnd()<.5, it=mix4((ant?ANT:SYN).map(p=>[p,1]),(ant?SYN:ANT).map(p=>[p,0]),1,3);
  return MULTI(`Ktoré dvojice sú <b>${ant?'antonymá (opačný význam)':'synonymá (podobný význam)'}</b>?`,it.map(([p,t])=>[`<b>${p[0]} – ${p[1]}</b>`,t,t?(ant?'opačný význam':'podobný význam'):(ant?'synonymá – podobný význam':'antonymá – opačný význam')]),['Synonymá: rovnaký alebo podobný význam (lekár – doktor).','Antonymá: opačný význam (deň – noc).']); });
const DIM=[['pes','psík'],['mačka','mačička'],['dom','domček'],['ruka','rúčka'],['kniha','knižka'],['strom','stromček'],['slnko','slniečko'],['oko','očko'],['noha','nôžka'],['lopta','loptička'],['vták','vtáčik'],['sestra','sestrička'],['voda','vodička'],['chlieb','chlebík'],['hlava','hlávka'],['kvet','kvietok'],['zajac','zajačik'],['lyžica','lyžička'],['taška','taštička']];
reg('zasoba',2,'mc','sjl.zasoba.zdrobnenina',()=>{ const [w,d]=pick(DIM);
  return MCx(`Ktoré slovo je <b>zdrobnenina</b> slova <b>${w}</b>?`,`<b>${d}</b>`,pickN(DIM.filter(x=>x[0]!==w),3).map(x=>`<b>${x[1]}</b>`),['Zdrobnenina vyjadruje, že je niečo malé alebo milé. Tvoríme ju príponami -ík, -ček, -ka, -ička…',`${w} → <b>${d}</b>.`]); });
const DIMALT={pes:['psíček'],kniha:['knižôčka'],oko:['očičko'],noha:['nožička'],chlieb:['chlebíček'],hlava:['hlavička'],kvet:['kvietoček'],zajac:['zajko']};
reg('zasoba',3,'open','sjl.zasoba.napis_zdrobneninu',()=>{ const [w,d]=pick(DIM);
  return OPENW(`Napíš <b>zdrobneninu</b> slova <b>${w}</b>.`,[d,...(DIMALT[w]||[])],['Zdrobnenina označuje niečo malé alebo milé.',`Napríklad: ${w} → <b>${d}</b>.`],{ph:'napíš slovo'}); });
const FAMS=[[['les','lesník','lesný','lesík'],'lesk','lesk (žiarenie) nesúvisí s lesom'],[['škola','školský','školák','školáčka'],'skala','skala je kameň, nie škola'],[['pes','psík','psí','psisko'],'pás','pás nesúvisí so psom'],[['sneh','snehuliak','snežiť','snehový'],'snívať','snívať súvisí so snom, nie so snehom'],[['ryba','rybár','rybník','rybička'],'ríbezle','ríbezle nesúvisia s rybou'],[['hora','horský','horár','horolezec'],'horieť','horieť (oheň) nesúvisí s horou'],[['kniha','knižka','knižnica','knihovníčka'],'knedľa','knedľa nesúvisí s knihou'],[['voz','vozík','vozidlo','vozíček'],'vosk','vosk nesúvisí s vozom'],[['chlieb','chlebík','chlebník','chlebový'],'chlad','chlad nesúvisí s chlebom']];
reg('zasoba',2,'mc','sjl.zasoba.rodina_slov',()=>{ const [fam,intr,why]=pick(FAMS), sh=pickN(fam,3);
  return MCx(`Ktoré slovo <b>nepatrí</b> do rodiny slov?`,`<b>${intr}</b>`,sh.map(x=>`<b>${x}</b>`),['Príbuzné slová (rodina slov) majú spoločný základ aj súvisiaci význam.',`${sh.join(', ')} – patria k slovu <b>${fam[0]}</b>.`,why+'.']); });
const VIAC_T=['koruna','list','zámok','myš','krídlo','kohútik','oko','hlava','päta','čelo'], VIAC_F=['mlieko','jahoda','ponožka','kapusta','radosť','učiteľka','pondelok','slon','paradajka','zubár'];
reg('zasoba',3,'multi','sjl.zasoba.viacvyznamove',()=>{ const it=mix4(VIAC_T.map(w=>[w,1]),VIAC_F.map(w=>[w,0]),1,3), M={koruna:'kráľa / stromu',list:'stromu / papiera / správa',zámok:'budova / na dverách',myš:'zviera / pri počítači',krídlo:'vtáka / lietadla',kohútik:'malý kohút / na vodu',oko:'na tvári / v polievke',hlava:'časť tela / hlava rodiny',päta:'nohy / pätka ponožky',čelo:'hlavy / čelo sprievodu'};
  return MULTI('Ktoré slová sú <b>viacvýznamové</b>?',it.map(([w,t])=>[`<b>${w}</b>`,t,t?M[w]:'má len jeden význam']),['Viacvýznamové slovo má viac významov, ktoré spolu súvisia (koruna kráľa – koruna stromu – obe sú navrchu).']); });
const VSEN={list:[['Zo stromu spadol žltý list.','časť rastliny'],['Babka mi poslala list.','písaná správa'],['Vytrhla som si list zo zošita.','kus papiera']],koruna:[['Kráľ mal na hlave zlatú korunu.','ozdoba na hlave kráľa'],['Koruna stromu bola plná vtákov.','vrchná časť stromu']],zámok:[['Na kopci stojí starý zámok.','budova, v ktorej bývali šľachtici'],['Kľúč nepasoval do zámku.','zariadenie na zamykanie']],myš:[['Mačka chytila myš.','zviera'],['Klikni myšou na obrázok.','zariadenie k počítaču']],krídlo:[['Vtáčik mal zranené krídlo.','časť tela vtáka'],['Lietadlo malo na krídle nápis.','časť lietadla']],kohútik:[['Zatvor vodovodný kohútik.','zariadenie na púšťanie vody'],['Na dvore sa prechádzal malý kohútik.','mladý kohút']]};
reg('zasoba',3,'mc','sjl.zasoba.vyznam_vo_vete',()=>{ const w=pick(Object.keys(VSEN)), ss=VSEN[w], k=ri(0,ss.length-1);
  return MC(`V ktorej vete znamená slovo <b>${w}</b>: <i>${ss[k][1]}</i>?`,ss.map(x=>esc(x[0])),k,ss.map(x=>`${esc(x[0])} → ${x[1]}`).concat(['Význam viacvýznamového slova spoznáme podľa vety, v ktorej je.'])); });
const NADR=[['ovocie',['jablko','hruška','slivka','čerešňa']],['zelenina',['mrkva','paprika','uhorka','cibuľa']],['nábytok',['stôl','stolička','skriňa','posteľ']],['vtáky',['vrabec','sýkorka','ďateľ','straka']],['oblečenie',['sveter','nohavice','sukňa','tričko']],['hudobné nástroje',['husle','gitara','klavír','bubon']],['riad',['hrniec','tanier','pohár','misa']],['dopravné prostriedky',['auto','vlak','autobus','električka']],['stromy',['dub','buk','smrek','lipa']]];
reg('zasoba',1,'mc','sjl.zasoba.nadradene',()=>{ const [n,ws]=pick(NADR), sh=pickN(ws,3);
  return MCx(`Ktoré slovo je <b>nadradené</b> slovám: <b>${sh.join(', ')}</b>?`,`<b>${n}</b>`,pickN(NADR.filter(x=>x[0]!==n).map(x=>x[0]),3).map(x=>`<b>${x}</b>`),['Nadradené slovo pomenúva celú skupinu. Podradené slová sú jej členovia.',`${sh.join(', ')} – to všetko je <b>${n}</b>.`]); });
const ANTALT={koniec:['záver'],studený:['chladný'],mokrý:['vlhký'],dole:['dolu'],lož:['klamstvo'],malý:['drobný'],zatvoriť:['zavrieť']};
reg('zasoba',3,'open','sjl.zasoba.napis_antonymum',()=>{ const p=pick(ANT), k=ri(0,1), w=p[k], r=p[1-k];
  return OPENW(`Napíš <b>antonymum</b> (slovo s opačným významom) k slovu <b>${w}</b>.`,[r,...(ANTALT[r]||[])],[`Antonymum vyjadruje <b>opak</b>.`,`${w} – <b>${r}</b>.`],{ph:'napíš slovo'}); });

/* ================= 12 FRAZEOLOGIZMY A PRÍSLOVIA ================= */
const FRAZ=[['mať {maslo} na hlave','mať niečo zlé na svedomí','🧈'],['hádzať {hrach} na stenu','zbytočne niekoho presviedčať, hovoriť do vetra','🫛'],['byť ako {ryba} vo vode','cítiť sa veľmi dobre, byť vo svojom živle','🐟'],['chodiť okolo horúcej {kaše}','vyhýbať sa tomu podstatnému, báť sa to povedať','🥣'],['mať zajačie {úmysly}','chcieť ujsť','🐇'],['robiť z muchy {slona}','zveličovať, robiť z maličkosti veľkú vec','🐘'],['mať hlavu v {oblakoch}','byť zasnený, nevnímať, čo sa deje okolo','☁️'],['kúpiť {mačku} vo vreci','kúpiť niečo bez toho, aby sme to poriadne videli','🐱'],['nosiť {drevo} do lesa','robiť niečo zbytočné','🪵'],['zabiť dve {muchy} jednou ranou','vybaviť dve veci naraz','🪰'],['mať zlaté {ruky}','byť veľmi zručný','🙌'],['vziať {nohy} na plecia','rýchlo utiecť','🏃'],['hrať prvé {husle}','byť najdôležitejší, rozhodovať','🎻'],['byť v siedmom {nebi}','byť nesmierne šťastný','😇'],['mať srdce na {dlani}','byť dobrý a ochotný pomôcť','❤️'],['visieť na {vlásku}','byť vo veľkom nebezpečenstve','🧵'],['mať {slamu} v hlave','byť hlúpy, nič nevedieť','🌾'],['chytiť druhý {dych}','nabrať nové sily','💨']];
const fz=s=>fillAll(s);
reg('fraz',1,'mc','sjl.fraz.vyznam',()=>{ const f=pick(FRAZ);
  return MCx(`Čo znamená frazeologizmus <b>${fz(f[0])}</b>?`,f[1],pickN(FRAZ.filter(x=>x!==f).map(x=>x[1]),3),['Frazeologizmus je ustálené spojenie slov s <b>preneseným</b> významom – neberieme ho doslova.',`<b>${fz(f[0])}</b> ${f[2]} = ${f[1]}.`]); });
reg('fraz',2,'mc','sjl.fraz.ktory_frazeologizmus',()=>{ const f=pick(FRAZ);
  return MCx(`Ktorý frazeologizmus znamená: <i>${f[1]}</i>?`,`<b>${fz(f[0])}</b>`,pickN(FRAZ.filter(x=>x!==f),3).map(x=>`<b>${fz(x[0])}</b>`),[`<b>${fz(f[0])}</b> ${f[2]} – ${f[1]}.`]); });
const PRIS=[['Bez práce nie sú {koláče}.','Kto chce niečo mať, musí pre to pracovať.'],['Kto druhému jamu kope, sám do nej {padne}.','Kto chce ublížiť iným, často ublíži sám sebe.'],['Ráno {múdrejšie} večera.','Ťažké rozhodnutie je lepšie urobiť ráno, keď sa vyspíme.'],['Lepší {vrabec} v hrsti ako holub na streche.','Lepšie je mať niečo malé a isté ako čakať na veľké a neisté.'],['Darovanému koňovi na {zuby} nepozeraj.','Darček neposudzujeme a nekritizujeme.'],['Komu sa nelení, tomu sa {zelení}.','Usilovnosť prináša úspech.'],['Opakovanie je matka {múdrosti}.','Keď učivo opakujeme, lepšie si ho zapamätáme.'],['Trpezlivosť ruže {prináša}.','Kto vie počkať, dočká sa dobrého výsledku.'],['Sýty hladnému {neverí}.','Kto sa má dobre, nerozumie tomu, komu je zle.']];
const PORE=['Je zdravý ako buk.','Je chudý ako trieska.','Mlčí ako ryba.','Je hladný ako vlk.','Je pracovitá ako včielka.','Je pomalý ako slimák.'];
const PRAN=['Medardova kvapka – štyridsať dní kvapká.','Katarína na blate – Vianoce na ľade.','Studený máj – v stodole raj.','Martin prichádza na bielom koni.'];
reg('fraz',2,'multi','sjl.fraz.pranostiky',()=>{ const it=mix4(PRAN.map(x=>[x,1,'hovorí o počasí a ročných obdobiach']),[...PRIS.map(x=>[fz(x[0]),0,'príslovie – ponaučenie']),...PORE.map(x=>[x,0,'porekadlo (prirovnanie)'])],1,3);
  return MULTI('Ktoré z viet sú <b>pranostiky</b>?',it.map(x=>[esc(x[0]),x[1],x[2]]),['<b>Pranostika</b> je ľudová múdrosť o počasí, často spojená s menom (Medard, Katarína) alebo mesiacom.','<b>Príslovie</b> dáva ponaučenie. <b>Porekadlo</b> len niečo konštatuje alebo prirovnáva.']); });
reg('fraz',2,'mc','sjl.fraz.co_uci_prislovie',()=>{ const p=pick(PRIS);
  return MCx(`Čo nás učí príslovie <b>„${fz(p[0]).replace(/\.$/,'')}“</b>?`,p[1],pickN(PRIS.filter(x=>x!==p).map(x=>x[1]),3),['Príslovie je krátka ľudová múdrosť, ktorá dáva <b>ponaučenie</b>.',`<b>${fz(p[0])}</b> – ${p[1]}`]); });
reg('fraz',3,'mc','sjl.fraz.ktora_je_prislovie',()=>{ const p=pick(PRIS), o=[...pickN(PORE,2),pick(PRAN)];
  return MCx('Ktorá veta je <b>príslovie</b> (dáva ponaučenie)?',esc(fz(p[0])),o.map(esc),[`<b>${fz(p[0])}</b> – ${p[1]}`,'Porekadlá (Mlčí ako ryba) len prirovnávajú, pranostiky hovoria o počasí.']); });
reg('fraz',3,'open','sjl.fraz.doplnit_prislovie',()=>{ const isF=rnd()<.6, x=isF?pick(FRAZ):pick(PRIS), g=gapW(x[0]);
  return OPENW(`Doplň chýbajúce slovo do ${isF?'frazeologizmu':'príslovia'}:<div style="margin-top:6px;font-size:19px;font-weight:800">${esc(g.pre)}<span class="bl">______</span>${esc(g.post)}</div>`,g.ch,[`Celé znenie: <b>${esc(g.full)}</b>`,`Význam: ${dot(x[1])}`],{ph:'napíš slovo'}); });
const DOSL=[['mať maslo v chladničke','doslovný význam'],['hádzať loptu na stenu','doslovný význam'],['nosiť drevo do pece','doslovný význam'],['umyť si ruky mydlom','doslovný význam'],['kúpiť mačke granule','doslovný význam'],['mať čiapku na hlave','doslovný význam']];
reg('fraz',3,'multi','sjl.fraz.frazeologizmy',()=>{ const it=mix4(FRAZ.map(f=>[fz(f[0]),1,f[1]]),DOSL.map(x=>[x[0],0,x[1]]),1,3);
  return MULTI('Ktoré spojenia sú <b>frazeologizmy</b> (majú prenesený význam)?',it.map(x=>[`<b>${x[0]}</b>`,x[1],x[2]]),['Frazeologizmus neberieme doslova: „mať maslo na hlave“ neznamená, že máme na hlave maslo.','Ak spojenie znamená presne to, čo hovorí, nie je to frazeologizmus.']); });


/* ================= 13 VETY A PRIAMA REČ ================= */
const VT={ozn:'oznamovacia',opz:'opytovacia (zisťovacia)',opd:'opytovacia (doplňovacia)',roz:'rozkazovacia',zel:'želacia',zvo:'zvolacia'};
const VTW={ozn:'oznamuje niečo, končí bodkou',opz:'pýta sa, odpoveď je áno alebo nie',opd:'pýta sa opytovacím slovom (kto, kde, kedy, prečo…), odpoveď doplní informáciu',roz:'prikazuje alebo prosí, končí výkričníkom alebo bodkou',zel:'vyjadruje želanie (kiežby, nech, keby), končí výkričníkom',zvo:'vyjadruje silný cit (údiv, radosť, bolesť), končí výkričníkom'};
const VETY={ozn:['Zajtra ideme na výlet.','Mačka spí na gauči.','V lete bolo veľmi teplo.','Babka upiekla koláč.','Vonku prší.'],opz:['Pôjdeš zajtra so mnou?','Máš rád zmrzlinu?','Je mama doma?','Napísala si už úlohu?','Prídeš na oslavu?'],opd:['Kedy začína film?','Kde bývaš?','Prečo plačeš?','Kto zjedol posledný koláč?','Koľko máš rokov?'],roz:['Zatvor okno!','Podaj mi soľ, prosím.','Choďte rýchlo domov!','Nehovor tak nahlas.','Umy si ruky!'],zel:['Kiežby už bolo leto!','Nech sa ti darí!','Keby som tak mala psíka!','Kiežby sme vyhrali!'],zvo:['Aký krásny západ slnka!','To je ale prekvapenie!','Ach, to bolí!','Ako rýchlo to ubehlo!']};
const VTN=t=>t==='opz'||t==='opd'?'opytovacia':VT[t];
reg('vety',1,'mc','sjl.vety.druh_vety',()=>{ const t=pick(Object.keys(VETY)), s=pick(VETY[t]), O=['oznamovacia','opytovacia','rozkazovacia','želacia','zvolacia'];
  return MCx(`Aká je to veta podľa obsahu?<div style="margin-top:6px;font-size:19px;font-weight:800">${esc(s)}</div>`,VTN(t),O.filter(x=>x!==VTN(t)),[`Veta ${VTW[t]}.`,`→ <b>${VTN(t)}</b> veta.`]); });
reg('vety',1,'mc','sjl.vety.znamienko',()=>{ const t=pick(['ozn','opz','opd','zel','zvo']), s=pick(VETY[t]), body=s.slice(0,-1), end=s.slice(-1), O=['.','?','!',','];
  return MC(`Ktoré znamienko patrí na koniec vety?<div style="margin-top:6px;font-size:19px;font-weight:800">${esc(body)} <span class="bl">_</span></div>`,O.map(x=>`<b style="font-size:22px">${x}</b>`),O.indexOf(end),[`Je to ${VTN(t)} veta – ${VTW[t]}.`,`Na koniec patrí <b>${({'.':'bodka','?':'otáznik','!':'výkričník'})[end]} ${end}</b>`]); });
reg('vety',2,'mc','sjl.vety.doplnovacia',()=>{ const zis=rnd()<.5, r=pick(VETY[zis?'opz':'opd']), o=pickN(VETY[zis?'opd':'opz'],3);
  return MCx(`Ktorá opytovacia veta je <b>${zis?'zisťovacia':'doplňovacia'}</b>?`,esc(r),o.map(esc),['<b>Zisťovacia</b> otázka: odpovieme áno alebo nie (Prídeš?). Melódia je <b>stúpavá</b>.','<b>Doplňovacia</b> otázka sa začína opytovacím slovom (kto, čo, kde, kedy, prečo) a odpoveď doplní informáciu. Melódia je <b>klesavá</b>.']); });
const PRR=[{ok:'„Prídem zajtra,“ povedal Jano.',bad:['„Prídem zajtra.“ povedal Jano.','„Prídem zajtra,“ Povedal Jano.','„Prídem zajtra“ povedal Jano.']},{ok:'Mama povedala: „Umy si ruky.“',bad:['Mama povedala „Umy si ruky.“','Mama povedala: „umy si ruky.“','Mama povedala, „Umy si ruky.“']},{ok:'„Kedy prídeš?“ spýtala sa babka.',bad:['„Kedy prídeš?“, spýtala sa babka.','„Kedy prídeš,“ spýtala sa babka.','„Kedy prídeš?“ Spýtala sa babka.']},{ok:'„Pozor, vlak!“ skríkol Peter.',bad:['„Pozor, vlak!“, skríkol Peter.','„Pozor, vlak,“ skríkol Peter!','„Pozor, vlak!“ Skríkol Peter.']},{ok:'Učiteľka sa spýtala: „Kto chýba?“',bad:['Učiteľka sa spýtala: „kto chýba?“','Učiteľka sa spýtala „Kto chýba?“','Učiteľka sa spýtala: „Kto chýba.“']},{ok:'„Dnes je krásne,“ povedala Zuzka.',bad:['„Dnes je krásne.“ povedala Zuzka.','„Dnes je krásne,“ Povedala Zuzka.','„Dnes je krásne“ povedala Zuzka.']}];
reg('vety',2,'mc','sjl.vety.priama_rec',()=>{ const x=pick(PRR);
  return MCx('Ktorá veta s priamou rečou je napísaná <b>správne</b>?',esc(x.ok),x.bad.map(esc),['Priamu reč dávame do úvodzoviek <b>„ “</b> a začíname veľkým písmenom.','Ak je <b>uvádzacia veta pred</b> priamou rečou, píšeme za ňu <b>dvojbodku</b>.','Ak je <b>uvádzacia veta za</b> priamou rečou, oznamovaciu priamu reč ukončíme <b>čiarkou</b> a uvádzaciu vetu píšeme <b>malým</b> písmenom. Otázka alebo zvolanie si nechá ? alebo ! a čiarka sa nepíše.',`Správne: ${esc(x.ok)}`]); });
const OSL=[['Mami, poď sa pozrieť!',['Mami']],['Poď sem, Peter.',['Peter']],['Milá babka, ďakujem za darček.',['Milá babka','babka']],['Deti, upracte si hračky.',['Deti']],['Pán učiteľ, môžem ísť von?',['Pán učiteľ','učiteľ']],['Viete, chlapci, kde je lopta?',['chlapci']],['Ahoj, Zuzka!',['Zuzka']]];
reg('vety',2,'open','sjl.vety.vypis_oslovenie',()=>{ const [s,acc]=pick(OSL);
  return OPENW(`Vypíš z vety <b>oslovenie</b>.<div style="margin-top:6px;font-size:19px;font-weight:800">${esc(s)}</div>`,acc,['Oslovenie je meno alebo pomenovanie osoby, ktorej hovoríme. Oddeľujeme ho <b>čiarkou</b>.',`Oslovenie: <b>${acc[0]}</b>.`],{ph:'napíš oslovenie'}); });
reg('vety',3,'multi','sjl.vety.melodia',()=>{ const it=mix4(VETY.opz.map(s=>[s,1]),[...VETY.ozn,...VETY.opd,...VETY.roz].map(s=>[s,0]),1,3);
  return MULTI('Ktoré vety vyslovujeme so <b>stúpavou</b> melódiou (hlas na konci stúpa)?',it.map(([s,t])=>[esc(s),t,t?'zisťovacia otázka – stúpavá':(VETY.opd.includes(s)?'doplňovacia otázka – klesavá':'klesavá melódia')]),['Stúpavú melódiu majú <b>zisťovacie</b> otázky (áno/nie).','Oznamovacie, rozkazovacie aj doplňovacie otázky majú melódiu <b>klesavú</b>.']); });
const OSLT=[['Mami, poď sa pozrieť!',1],['Poď sem, Peter.',1],['Viete, chlapci, kde je lopta?',1],['Ahoj, Zuzka!',1],['Deti, upracte si hračky.',1],['Mami poď sa pozrieť!',0],['Poď sem Peter.',0],['Viete chlapci, kde je lopta?',0],['Ahoj Zuzka!',0],['Deti upracte si hračky.',0]];
reg('vety',3,'multi','sjl.vety.oslovenie_ciarka',()=>{ const it=mix4(OSLT.filter(x=>x[1]),OSLT.filter(x=>!x[1]),1,3);
  return MULTI('V ktorých vetách je <b>oslovenie správne oddelené</b> čiarkou?',it.map(x=>[esc(x[0]),x[1],x[1]?'správne':'chýba čiarka pri oslovení']),['Oslovenie vždy oddeľujeme čiarkou. Ak je v strede vety, dávame čiarku pred aj za neho (Viete, chlapci, kde je lopta?).']); });
const UVV=[['„Dobrú chuť,“ zaželala nám kuchárka.','zaželala nám kuchárka','Dobrú chuť'],['Brat zakričal: „Vyhrali sme!“','Brat zakričal','Vyhrali sme'],['„Kde je môj zošit?“ hľadal Tomáš.','hľadal Tomáš','Kde je môj zošit'],['Pani učiteľka povedala: „Otvorte si knihy.“','Pani učiteľka povedala','Otvorte si knihy'],['„Zajtra bude pršať,“ povedal dedko.','povedal dedko','Zajtra bude pršať']];
reg('vety',3,'open','sjl.vety.uvadzacia_veta',()=>{ const [s,u,pr]=pick(UVV);
  return OPENW(`Vypíš z vety <b>uvádzaciu vetu</b>.<div style="margin-top:6px;font-size:19px;font-weight:800">${esc(s)}</div>`,u,['Uvádzacia veta prezrádza, <b>kto</b> hovorí (a ako). Priama reč je to, čo povedal – je v úvodzovkách.',`Priama reč: „${esc(pr)}“. Uvádzacia veta: <b>${esc(u)}</b>.`],{ph:'napíš uvádzaciu vetu',distStr:[pr]}); });

/* ================= 14 SLOH ================= */
const SLT=[['oznámenie','<b>OZNÁMENIE</b><br>V piatok 14. marca o 10.00 h sa v telocvični uskutoční súťaž v prednese poézie. Prihlásiť sa môžete u pani učiteľky Novej do stredy.','oznamuje, čo sa bude diať, kde a kedy'],['pozvánka','<b>POZVÁNKA</b><br>Milá Ema, pozývam Ťa na moju narodeninovú oslavu v sobotu 8. júna o 15.00 h k nám domov na Lipovú ulicu 12. Teším sa! Lucka','pozýva konkrétneho človeka na akciu'],['inzerát','Predám detský bicykel, modrý, zachovalý, vhodný pre 8 – 10 rokov. Cena 60 €. Tel.: 0900 123 456.','krátky text na kúpu, predaj alebo hľadanie, s kontaktom'],['reklama','Super Šťavka – najchutnejšia šťava pod slnkom! Plná vitamínov pre malých aj veľkých. Ochutnaj a uvidíš!','chce nás presvedčiť, aby sme si niečo kúpili'],['vizitka','<b>MVDr. Peter Malý</b><br>veterinárny lekár<br>Zelená 5, Senec<br>tel.: 0911 222 333','krátke údaje o človeku: meno, povolanie, adresa, kontakt'],['súkromný list','Senec 3. 2. 2026<br>Milá babka,<br>ďakujem Ti za krásny sveter. Nosím ho každý deň a v škole sa všetkým páči. Kedy k nám zase prídeš?<br>Veľa pozdravov posiela Tvoja Janka','má miesto a dátum, oslovenie, text, pozdrav a podpis'],['opis predmetu','Moja peračka je modrá a podlhovastá. Je vyrobená z mäkkej látky. Má dva zipsy a vnútri gumičky na ceruzky. Na boku má našitú malú žltú hviezdičku.','opisuje vlastnosti predmetu: farbu, tvar, materiál, časti'],['rozprávanie','Minulú sobotu sme sa vybrali na hrad. Najprv sme dlho stúpali do kopca. Potom začalo pršať a schovali sme sa pod veľký buk. Nakoniec vyšlo slnko a z hradieb sme videli dúhu.','rozpráva príbeh – dej, ktorý ide v čase za sebou']];
reg('sloh',1,'mc','sjl.sloh.utvar_textu',()=>{ const [t,txt,why]=pick(SLT);
  return MCx(`Aký slohový útvar je tento text?<div class="note" style="margin-top:8px;font-size:16px">${txt}</div>`,t,pickN(SLT.filter(x=>x[0]!==t).map(x=>x[0]),3),[`<b>${cap1(t)}</b>: ${why}.`]); });
const OBAL=[['Kde na obálke píšeme adresu <b>adresáta</b> (komu list posielame)?','vpravo dole',['vľavo hore','vpravo hore','v strede hore'],'Adresát vpravo dole, odosielateľ vľavo hore, známka vpravo hore.'],['Kde na obálke píšeme adresu <b>odosielateľa</b> (kto list posiela)?','vľavo hore',['vpravo dole','vpravo hore','v strede dole'],'Odosielateľ vľavo hore, adresát vpravo dole, známka vpravo hore.'],['Kto je <b>adresát</b>?','ten, komu list posielame',['ten, kto list píše','poštár, ktorý list nesie','ten, kto predáva známky'],'Adresát = príjemca listu.'],['Kto je <b>odosielateľ</b>?','ten, kto list posiela',['ten, komu list posielame','poštár','sused adresáta'],'Odosielateľ = pisateľ, ktorý list posiela.'],['Čo píšeme v súkromnom liste úplne na začiatok (vpravo hore)?','miesto a dátum',['podpis','pozdrav','oslovenie'],'Miesto a dátum píšeme vpravo hore.'],['Ako sa volá časť listu <b>Milá babka,</b>?','oslovenie',['pozdrav','podpis','úvod'],'Oslovením list začíname a oddeľujeme ho čiarkou.']];
reg('sloh',1,'mc','sjl.sloh.list_obalka',()=>{ const [q,r,w,why]=pick(OBAL);
  return MCx(q,r,w,[why]); });
const LIST_ORD=['miesto a dátum','oslovenie','text listu','pozdrav','podpis'];
reg('sloh',2,'mc','sjl.sloh.casti_listu',()=>{ const r=LIST_ORD.join(' – '), wr=new Set(); while(wr.size<3){ const p=shuffle(LIST_ORD).join(' – '); if(p!==r) wr.add(p); }
  return MCx('V akom <b>poradí</b> idú časti súkromného listu?',r,[...wr],['Súkromný list: <b>miesto a dátum</b> (vpravo hore) → <b>oslovenie</b> (Milá babka,) → <b>text</b> (úvod, jadro, záver) → <b>pozdrav</b> → <b>podpis</b>.']); });
const NALEZ={pozvánka:{T:['koho pozývame','na akú udalosť','kde sa koná','kedy sa koná','kto pozýva'],F:['cena tovaru','recept na koláč','opis počasia','vtip na záver']},oznámenie:{T:['čo sa bude konať','kde sa to bude konať','kedy sa to bude konať'],F:['oslovenie Milá babka,','podpis Tvoja vnučka','príbeh s dejom','rýmy a verše']},inzerát:{T:['čo predávam, kupujem alebo hľadám','kontakt (telefón, e-mail)','cena'],F:['oslovenie a pozdrav','príbeh o tom, ako som vec dostal','rýmy a verše','miesto a dátum ako v liste']}};
reg('sloh',2,'multi','sjl.sloh.oznamenie_pozvanka',()=>{ const k=pick(Object.keys(NALEZ)), it=mix4(NALEZ[k].T.map(x=>[x,1]),NALEZ[k].F.map(x=>[x,0]),1,3);
  return MULTI(`Čo patrí do <b>${({pozvánka:'pozvánky',oznámenie:'oznámenia',inzerát:'inzerátu'})[k]}</b>?`,it.map(([x,t])=>[esc(x),t,t?'patrí tam':'tam nepatrí']),[`${cap1(k)} musí obsahovať: ${NALEZ[k].T.join(', ')}.`,'Píšeme stručne a vecne.']); });
const INTV_T=['Ako ste sa stali hasičom?','Čo vás na vašej práci najviac baví?','Kedy ste začali hrať futbal?','Prečo máte rada zvieratá?','Kde ste sa naučili variť?'], INTV_F=['Bojíte sa ohňa?','Máte rád svoju prácu?','Hráte aj dnes?','Bol to ťažký zápas?','Varíte aj doma?'];
reg('sloh',2,'mc','sjl.sloh.otvorena_otazka',()=>{ const r=pick(INTV_T);
  return MCx('Ktorá otázka do rozhovoru (interview) je <b>otvorená</b> – nedá sa na ňu odpovedať len áno alebo nie?',esc(r),pickN(INTV_F,3).map(esc),['Otvorené otázky začínajú slovami ako, prečo, kedy, kde, čo – odpoveď je dlhšia a zaujímavejšia.','Na zatvorené (zisťovacie) otázky stačí odpovedať áno alebo nie.']); });
const OSNOVY=[{t:'Janka našla v parku malé mačiatko. Bolo mokré a triaslo sa od zimy. Zobrala ho domov a zabalila do deky. Mama súhlasila, že si ho môžu nechať, a Janka ho pomenovala Micka.',b:['Janka nájde mačiatko','Mačiatko sa trasie od zimy','Janka ho zahreje doma','Mačiatko dostane meno']},{t:'Ráno sme vyrazili na výlet. Cestou nás prekvapila búrka, a tak sme sa schovali v starej chate. Keď prestalo pršať, pokračovali sme až na vrchol. Odtiaľ sme videli celé údolie.',b:['Odchod na výlet','Búrka a úkryt v chate','Cesta na vrchol','Výhľad na údolie']},{t:'Peter sa na súťaž v behu poctivo pripravoval. V deň pretekov mu na štarte rozviazala šnúrka. Kým si ju zaviazal, ostatní ho predbehli. Nevzdal sa, dobehol ich a skončil druhý.',b:['Príprava na preteky','Rozviazaná šnúrka na štarte','Peter dobieha súperov','Druhé miesto']}];
reg('sloh',3,'mc','sjl.sloh.osnova',()=>{ const o=pick(OSNOVY), lab=shuffle([0,1,2,3]), L4=['A','B','C','D'];
  const shown=lab.map((idx,i)=>`<b>${L4[i]}</b> ${o.b[idx]}`).join('<br>'), right=[0,1,2,3].map(k=>L4[lab.indexOf(k)]).join(' – '); const wr=new Set(); while(wr.size<3){ const p=shuffle(L4).join(' – '); if(p!==right) wr.add(p); }
  return MCx(`Prečítaj si text a usporiadaj body osnovy podľa deja.<div class="note" style="margin-top:8px;font-size:16px">${o.t}</div><div style="margin-top:8px">${shown}</div>`,right,[...wr],['Osnova má body v takom poradí, ako sa dej odohráva.',`Správne: ${[0,1,2,3].map(k=>o.b[k]).join(' → ')}.`]); });
reg('sloh',3,'open','sjl.sloh.zistovacie_otazky',()=>{ const n=ri(1,4), qs=shuffle([...pickN(INTV_F,n),...pickN(INTV_T,5-n)]);
  return OPENN(`Novinárka si pripravila otázky na rozhovor. <b>Koľko</b> z nich sú <b>zisťovacie</b> otázky (odpoveď áno/nie)?<ol style="margin:6px 0 0;padding-left:22px">${qs.map(q=>`<li>${esc(q)}</li>`).join('')}</ol>`,n,['Zisťovacia otázka: odpoveď je áno alebo nie.',`Zisťovacie sú: ${qs.filter(q=>INTV_F.includes(q)).map(esc).join(' · ')} → <b>${n}</b>.`],{dist:[5-n,n+1,n-1]}); });
const OPIS=[['opisujeme vlastnosti predmetu (farba, tvar, veľkosť, materiál)',1],['postupujeme od celku k častiam',1],['používame veľa prídavných mien',1],['musí mať dej, zápletku a rozuzlenie',0],['píšeme ho vždy vo veršoch',0],['začína sa oslovením a končí podpisom',0]];
const REG=[['Na čo slúži <b>register</b> na konci encyklopédie?','abecedný zoznam hesiel a strán, kde ich nájdeme',['zoznam autorov a ich adries','obsah kapitol v poradí, ako idú za sebou','zoznam chýb v knihe']],['Čo sú <b>kľúčové slová</b> textu?','najdôležitejšie slová, ktoré vystihujú obsah textu',['slová, ktoré sú napísané s chybou','všetky slovesá v texte','slová na začiatku každej vety']],['Na čo slúžia <b>poznámky</b>?','zapisujeme si stručne to najdôležitejšie, aby sme si to zapamätali',['píšeme ich ako list kamarátovi','sú to verše básne','opisujeme v nich počasie']],['Čo je <b>osnova</b>?','plán textu – hlavné body v správnom poradí',['zoznam slov podľa abecedy','posledná veta príbehu','nadpis textu']]];
reg('sloh',3,'multi','sjl.sloh.opis',()=>{ const it=mix4(OPIS.filter(x=>x[1]),OPIS.filter(x=>!x[1]),1,3);
  return MULTI('Čo platí o <b>opise predmetu</b>?',it.map(x=>[esc(x[0]),x[1],x[1]?'áno':'to platí o iných útvaroch']),['Opis predmetu hovorí, <b>aký</b> predmet je: farba, tvar, veľkosť, materiál, časti. Postupujeme od celku k častiam.','Dej a zápletku má rozprávanie, nie opis.']); });
reg('sloh',2,'mc','sjl.sloh.poznamky',()=>{ const [q,r,w]=pick(REG);
  return MCx(q,r,w,[`Správne: <b>${r}</b>.`]); });

/* ================= 15 LITERATÚRA ================= */
const GEN=[['riekanka','Hojdana, hojdana,<br>kde je naša Danka?<br>V záhrade pod hruškou<br>hrá sa s malou Zuzkou.','krátka hravá veršovačka s rytmom a rýmom'],['vyčítanka','Ene, bene, kocúr Fene,<br>kto je prvý, ten sa skryje,<br>raz, dva, tri – von si ty!','podľa nej sa vyberá, kto pôjde von alebo kto bude hľadať'],['hádanka','Štyri nohy má, a predsa nechodí,<br>na chrbte nosí taniere aj misky.<br>Čo je to?','opisuje vec tak, aby sme ju uhádli'],['pranostika','Studený máj – v stodole raj.','ľudová múdrosť o počasí'],['príslovie','Komu sa nelení, tomu sa zelení.','krátka ľudová múdrosť s ponaučením'],['uspávanka','Hajaj, búvaj, dieťa malé,<br>zatvor očká, spinkaj stále,<br>mamička ťa kolíše,<br>vetrík spieva potíše.','pieseň, ktorou mama uspáva dieťa'],['koleda','Prišli sme k vám, gazdovia,<br>nesieme vám novinu:<br>narodil sa Ježiško,<br>radujte sa, rodina!','vianočná pieseň, ktorou koledníci prinášajú radostnú zvesť'],['bájka','Zajac sa vysmieval korytnačke, aká je pomalá. „Poďme pretekať,“ navrhla korytnačka. Zajac utekal, ale pod stromom si ľahol a zaspal. Korytnačka išla pomaly, no stále – a vyhrala. Kto sa vysmieva iným, môže sám prehrať.','zvieratá konajú ako ľudia a na konci je ponaučenie'],['povesť','Nad dedinou stoja zrúcaniny starého hradu. Ľudia hovoria, že kedysi na ňom žil krutý pán, ktorý trápil poddaných. Raz v noci udrel do hradu blesk a hrad vyhorel. Vraj odvtedy sa na hradbách v búrlivých nociach zjavuje svetlo.','viaže sa na skutočné miesto (hrad, dedina) a má reálny základ'],['ľudová rozprávka','Za siedmimi horami a siedmimi dolinami žil raz chudobný mládenec Janko. Raz v lese pomohol starenke a ona mu za odmenu darovala čarovnú píšťalku. Keď na nej zapískal, prišli mu na pomoc všetky zvieratá z lesa.','vystupujú v nej čarovné predmety a bytosti, dobro víťazí nad zlom']];
reg('lit',1,'mc','sjl.lit.ludovy_utvar',()=>{ const [t,txt,why]=pick(GEN);
  return MCx(`Čo je to za útvar?<div class="note" style="margin-top:8px;font-size:16px">${txt}</div>`,t,pickN(GEN.filter(x=>x[0]!==t).map(x=>x[0]),3),[`<b>${cap1(t)}</b>: ${why}.`]); });
const LDEF=[['bájka','krátky príbeh, v ktorom zvieratá konajú ako ľudia; končí sa ponaučením'],['povesť','príbeh viazaný na skutočné miesto alebo osobu, má reálny základ'],['ľudová rozprávka','príbeh neznámeho autora, v ktorom dobro zvíťazí nad zlom a vystupujú čarovné bytosti'],['autorská rozprávka','rozprávka, ktorú napísal konkrétny, známy autor'],['riekanka','krátka rytmická veršovačka pre malé deti'],['hádanka','opis veci, ktorej názov treba uhádnuť'],['pranostika','ľudová múdrosť o počasí a ročných obdobiach'],['verš','jeden riadok básne'],['strofa','skupina veršov, ktoré tvoria celok (odsek básne)'],['rým','zvuková zhoda na konci veršov'],['refrén','verše, ktoré sa v básni alebo piesni opakujú'],['personifikácia','zosobnenie – veci, rastliny alebo zvieratá konajú ako ľudia'],['prirovnanie','porovnanie dvoch vecí pomocou slov ako, sťa, akoby'],['režisér','vedie hercov a rozhoduje, ako bude predstavenie vyzerať'],['herec','hrá postavu na javisku alebo vo filme'],['maňuška','bábka, ktorú si navlečieme na ruku'],['marioneta','bábka ovládaná zhora pomocou nití'],['javajka','bábka ovládaná zospodu pomocou tyčiek'],['ilustrátor','kreslí obrázky do kníh'],['próza','text písaný vo vetách a odsekoch, nie vo veršoch'],['poézia','text písaný vo veršoch, často s rýmom']];
reg('lit',1,'mc','sjl.lit.pojmy',()=>{ const [t,d]=pick(LDEF);
  return MCx(`${['režisér','herec','ilustrátor'].includes(t)?'Kto':'Čo'} je <b>${t}</b>?`,d,pickN(LDEF.filter(x=>x[0]!==t).map(x=>x[1]),3),[`<b>${t}</b> – ${d}.`]); });
reg('lit',2,'mc','sjl.lit.ako_nazyvame',()=>{ const [t,d]=pick(LDEF);
  return MCx(`Ako nazývame: <i>${d}</i>?`,`<b>${t}</b>`,pickN(LDEF.filter(x=>x[0]!==t).map(x=>x[0]),3).map(x=>`<b>${x}</b>`),[`<b>${t}</b> – ${d}.`]); });
const BP={personifikácia:['Slnko sa usmieva na lúku.','Vietor si pospevuje v korunách stromov.','Les ešte spí pod snehom.','Potôčik sa smeje a skáče cez kamene.','Mesiac sa díva do okna.'],prirovnanie:['Sneh bol biely ako cukor.','Bežal rýchlo ako vietor.','Oči mala modré ako nebo.','Je silný ako medveď.','Hviezdy svietili sťa lampášiky.'],epiteton:['zlaté slnko','strieborný mesiac','zamatová noc','perlová rosa']};
const BPW={personifikácia:'neživá vec alebo príroda koná ako človek',prirovnanie:'porovnávame pomocou slova ako / sťa',epiteton:'básnický prívlastok – umelecky zdôrazní vlastnosť'};
reg('lit',2,'mc','sjl.lit.basnicky_prostriedok',()=>{ const k=pick(Object.keys(BP)), s=pick(BP[k]), O=['personifikácia','prirovnanie','epiteton (básnický prívlastok)','refrén'];
  return MC(`Aký básnický prostriedok je v ukážke?<div style="margin-top:6px;font-size:19px;font-weight:800">${esc(s)}</div>`,O,O.findIndex(x=>x.startsWith(k)),[`${cap1(k)}: ${BPW[k]}.`]); });
reg('lit',2,'multi','sjl.lit.personifikacia',()=>{ const it=mix4(BP.personifikácia.map(s=>[s,1,'vec/príroda koná ako človek']),[...BP.prirovnanie.map(s=>[s,0,'prirovnanie (ako)']),['Na lúke rastú žlté kvety.',0,'obyčajná oznamovacia veta'],['V zime padá sneh.',0,'obyčajná oznamovacia veta']],1,3);
  return MULTI('V ktorých vetách je <b>personifikácia</b> (zosobnenie)?',it.map(x=>[esc(x[0]),x[1],x[2]]),['Personifikácia: veci, rastliny, zvieratá alebo príroda robia to, čo ľudia (slnko sa usmieva, les spí).']); });
const POEMS=[{n:'Jeseň',t:'Vietor fúka, lístie padá,\njeseň má to veľmi rada.\nLístky žlté, lístky hnedé\nvietor do tanca si vedie.\n\nSlnko skoro spať si líha,\nhmla sa nad potokom dvíha.\nLastovičky odlietajú,\nkrídelkami nám mávajú.\n\nVietor fúka, lístie padá,\njeseň má to veľmi rada.',s:3,v:10,r:[['padá','rada'],['hnedé','vedie'],['líha','dvíha'],['odlietajú','mávajú']]},{n:'Zimné ráno',t:'Ráno ticho sneh sa sype\nna lavičky, plot aj lipy.\nMráz na okná kreslí hviezdy,\nsánky čakajú na jazdy.\n\nDeti bežia na kopec,\nsmiech im letí ako vrabec.\nSnehuliak sa usmieva,\nzima si pesničku spieva.',s:2,v:8,r:[['sype','lipy'],['hviezdy','jazdy'],['kopec','vrabec'],['usmieva','spieva']]},{n:'Lienka',t:'Lienka, lienka, kde máš dom?\nNa lístočku pod stromom.\nSedem bodiek na kabátku,\nletí, letí cez záhradku.',s:1,v:4,r:[['dom','stromom'],['kabátku','záhradku']]}];
const poemHtml=p=>`<div class="note" style="margin-top:8px;font-size:16px"><b>${p.n}</b><div class="verse" style="white-space:pre-line;margin-top:4px">${esc(p.t)}</div></div>`;
reg('lit',2,'open','sjl.lit.pocet_versov',()=>{ const p=pick(POEMS), askS=rnd()<.5, n=askS?p.s:p.v;
  return OPENN(`Koľko ${askS?'<b>strof</b>':'<b>veršov</b>'} má báseň?${poemHtml(p)}`,n,[askS?'Strofa je skupina veršov oddelená od ďalšej prázdnym riadkom.':'Verš je jeden riadok básne (nadpis nepočítame).',`Báseň má ${p.s} ${pl(p.s,'strofu','strofy','strof')} a ${p.v} ${pl(p.v,'verš','verše','veršov')}.`],{dist:[askS?p.v:p.s,n+1,n-1]}); });
reg('lit',3,'open','sjl.lit.rym',()=>{ const p=pick(POEMS), [a,b]=pick(p.r), rev=rnd()<.5;
  return OPENW(`Napíš slovo z básne, ktoré sa <b>rýmuje</b> so slovom <b>${rev?b:a}</b>.${poemHtml(p)}`,rev?a:b,['Rým je zvuková zhoda na konci veršov.',`${rev?b:a} – <b>${rev?a:b}</b>.`],{ph:'napíš slovo'}); });
const ZANR={bájka:{T:['vystupujú v nej zvieratá, ktoré konajú ako ľudia','na konci je ponaučenie','je krátka'],F:['viaže sa na skutočný hrad alebo dedinu','vždy sa začína „Kde bolo, tam bolo“','je napísaná vo veršoch s refrénom']},povesť:{T:['viaže sa na skutočné miesto alebo osobu','má reálny základ, ale aj vymyslené prvky','rozpráva sa o vzniku hradu, jazera či názvu obce'],F:['hlavnými postavami sú vždy zvieratá','vždy sa končí ponaučením v jednej vete','je to krátka veršovačka na hry']},'ľudová rozprávka':{T:['autor je neznámy, šírila sa ústne','dobro víťazí nad zlom','vystupujú v nej čarovné bytosti a predmety'],F:['opisuje skutočnú udalosť z histórie','je to pieseň na uspávanie','napísal ju známy autor']}};
reg('lit',3,'multi','sjl.lit.utvar_tvrdenia',()=>{ const k=pick(Object.keys(ZANR)), it=mix4(ZANR[k].T.map(x=>[x,1]),ZANR[k].F.map(x=>[x,0]),1,3);
  return MULTI(`Čo platí o útvare <b>${k}</b>?`,it.map(([x,t])=>[esc(x),t,t?'áno':'to platí o inom útvare']),LDEF.filter(x=>x[0]===k).map(x=>`<b>${x[0]}</b> – ${x[1]}.`)); });
reg('lit',3,'mc','sjl.lit.prostriedok_vo_verse',()=>{ const p=pick(POEMS.filter(x=>x.s>1)), O=['refrén','rým','prirovnanie','strofa'];
  if(p.n==='Jeseň') return MC(`Ako sa nazývajú verše, ktoré sa v básni <b>opakujú</b> (prvé dva verše a posledné dva verše)?${poemHtml(p)}`,O,0,['Verše, ktoré sa v básni opakujú, sú <b>refrén</b>.']);
  return MC(`Aký básnický prostriedok je vo verši <b>smiech im letí ako vrabec</b>?${poemHtml(p)}`,O,2,['Porovnávame smiech s vrabcom pomocou slova <b>ako</b> → <b>prirovnanie</b>.']); });


/* ================= 16 ČÍTANIE S POROZUMENÍM (vlastné ukážky) ================= */
const P_=s=>s.split('\n').map(x=>`<p>${x}</p>`).join('');
const PASS=[];
const pass=(id,typ,title,html,qs)=>PASS.push({id,typ,title,html,qs});
const qq=(lv,k,f)=>({lv,k,f});

pass('lucia','umelecký text (próza)','Nová spolužiačka',P_(`V pondelok ráno vošla do triedy nová žiačka. Mala dlhý hrdzavý vrkoč a pod pazuchou zvierala veľký skicár. Pani učiteľka ju posadila vedľa Emy.
„Volám sa Lucia,“ zašepkala dievčina a sklopila oči.
Ema si všimla, že Lucii sa trasú ruky. Spomenula si, ako sa sama cítila minulý rok v novej škole. Vtedy jej nikto ani len nepovedal ahoj.
Cez prestávku sa ostatní rozbehli na chodbu, no Lucia ostala sedieť v lavici. Otvorila skicár a začala kresliť. Ema sa naklonila bližšie. Na papieri sa objavila líška s huňatým chvostom, taká živá, že by človek prisahal, že sa o chvíľu pohne.
„To je nádhera! Kde si sa tak naučila kresliť?“ vyhŕkla Ema.
Lucia sa prvýkrát usmiala. „Od dedka. Bol ilustrátor kníh.“
V ten deň sa domov vracali spolu. A keď sa o mesiac konala školská výstava, na čestnom mieste visel obraz dvoch dievčat, ktoré sa držia za ruky.`),[
 qq(1,'mc',()=>MCx('Čo nakreslila Lucia cez prestávku?','líšku s huňatým chvostom',['dve dievčatá, ktoré sa držia za ruky','sovu na konári','svoju novú triedu'],['V texte: „Na papieri sa objavila líška s huňatým chvostom.“','Obraz dvoch dievčat visel na výstave až o mesiac neskôr.'])),
 qq(1,'mc',()=>MCx('Kto naučil Luciu kresliť?','jej dedko',['pani učiteľka','Ema','jej mama'],['Lucia odpovedá: „Od dedka. Bol ilustrátor kníh.“'])),
 qq(2,'mc',()=>MCx('Ako sa Lucia cítila, keď prišla do triedy?','hanblivo a nervózne',['nahnevane','veselo a sebavedome','ospalo a znudene'],['Prezrádza to text: zašepkala, sklopila oči, trasú sa jej ruky.'])),
 qq(2,'mc',()=>MCx('Prečo Ema dobre rozumela, ako sa Lucia cíti?','Sama bola minulý rok nová v škole.',['Lucia jej to povedala.','Pani učiteľka ju o to poprosila.','Ema tiež vie dobre kresliť.'],['„Spomenula si, ako sa sama cítila minulý rok v novej škole.“'])),
 qq(2,'multi',()=>MULTI('Čo <b>vyplýva</b> z textu?',mix4([['Ema bola minulý rok v novej škole.',1,'áno, spomína si na to'],['Lucia vie veľmi dobre kresliť.',1,'líška vyzerala ako živá'],['Dievčatá sa skamarátili.',1,'vracali sa spolu, obraz dvoch dievčat']],[['Lucia sa prisťahovala z iného mesta.',0,'to text nehovorí'],['Luciin dedko bol učiteľ.',0,'bol ilustrátor kníh'],['Ema nemá rada kreslenie.',0,'to text nehovorí']],1,3),['Vyplýva = je to v texte napísané alebo sa to dá z textu s istotou odvodiť.','Ak to text nehovorí, nevyplýva to z neho.'])),
 qq(2,'mc',()=>MCx('Kto <b>rozpráva</b> tento príbeh?','rozprávač, ktorý nie je postavou príbehu (rozpráva v 3. osobe)',['Ema – rozpráva o sebe v 1. osobe (ja)','Lucia – rozpráva o sebe v 1. osobe (ja)','pani učiteľka'],['Text hovorí „Ema si všimla…“, „Lucia sa usmiala…“ – rozprávač stojí mimo deja a rozpráva v 3. osobe.'])),
 qq(2,'open',()=>OPENN('Koľko <b>priamych rečí</b> (častí textu v úvodzovkách) je v ukážke?',3,['Priama reč je v úvodzovkách „ “.','1. „Volám sa Lucia,“ 2. „To je nádhera! Kde si sa tak naučila kresliť?“ 3. „Od dedka. Bol ilustrátor kníh.“ → <b>3</b>.'],{dist:[2,4,5]})),
 qq(3,'mc',()=>MCx('Čo pravdepodobne zobrazoval obraz na výstave?','Luciu a Emu ako kamarátky',['líšku z prvého dňa','pani učiteľku s triedou','Luciinho dedka'],['Obraz dvoch dievčat, ktoré sa držia za ruky, nakreslila asi Lucia – a tie dievčatá sú ona a Ema, ktoré sa skamarátili.'])),
 qq(3,'mc',()=>MCx('Čo znamená slovo <b>vyhŕkla</b> vo vete „To je nádhera!“ vyhŕkla Ema?','rýchlo a nečakane povedala',['potichu zašepkala','rozplakala sa','pomaly prečítala'],['Ema bola nadšená a slová jej rýchlo „vyleteli“ z úst.'])),
 qq(3,'open',()=>OPENW('Vypíš <b>uvádzaciu vetu</b>, ktorá patrí k prvej priamej reči v texte.',['zašepkala dievčina a sklopila oči','zašepkala dievčina'],['Priama reč: „Volám sa Lucia,“','Uvádzacia veta: <b>zašepkala dievčina a sklopila oči</b>.'],{ph:'napíš uvádzaciu vetu'})),
 qq(3,'multi',()=>{ const it=mix4([['hrdzavý',1],['huňatým',1],['čestnom',1],['veľký',1]],[['skicár',0],['zašepkala',0],['bližšie',0],['spolu',0]],1,3);
   return MULTI('Ktoré slová z textu sú <b>prídavné mená</b>?',it.map(([w,t])=>[`<b>${w}</b>`,t,t?'aký?':({skicár:'podstatné meno',zašepkala:'sloveso',bližšie:'príslovka',spolu:'príslovka'})[w]]),['Prídavné meno odpovedá na otázku aký? ktorý? čí?']); }),
 qq(3,'mc',()=>MCx('Ktorá veta najlepšie vystihuje <b>hlavnú myšlienku</b> textu?','Láskavé slovo môže pomôcť novému kamarátovi.',['Kresliť sa najlepšie naučíš od dedka.','Cez prestávky treba chodiť na chodbu.','Líšky majú huňaté chvosty.'],['<b>Téma</b> = o čom text je (prvý deň novej žiačky). <b>Hlavná myšlienka</b> = čo nám chce text povedať, čo si z neho máme zobrať.'])),
]);

pass('sovy','náučný text','Sovy – tiché lovkyne noci',P_(`Sovy patria medzi dravé vtáky, ktoré lovia najmä v noci. Aj na Slovensku žije niekoľko druhov sov. Najväčšia z nich je výr skalný, ktorý má rozpätie krídel až okolo 180 centimetrov. Najmenší je kuvičok vrabčí – nie je oveľa väčší ako vrabec.
Sovy majú veľké oči nasmerované dopredu. Vidia preto výborne aj pri slabom svetle. Očami však pohnúť nevedia, a tak musia otáčať celou hlavou. Hlavu dokážu otočiť až o 270 stupňov.
Ešte dôležitejší ako zrak je pre sovy sluch. Mnohé sovy majú uši na každej strane hlavy v trochu inej výške, takže presne zistia, odkiaľ prichádza šuchot myši. Perie na krídlach majú mäkké a na okrajoch jemne strapaté. Vďaka tomu letia takmer nehlučne a korisť ich nepočuje.
Sovy často prehltnú korisť celú. Kosti a srsť, ktoré nestrávia, potom vyvrhnú v podobe malých guľôčok – vývržkov. Vedci podľa nich zisťujú, čím sa sovy živia.`),[
 qq(1,'mc',()=>MCx('Ktorá sova je podľa textu <b>najväčšia</b>?','výr skalný',['kuvičok vrabčí','plamienka driemavá','sova lesná'],['„Najväčšia z nich je výr skalný.“'])),
 qq(1,'mc',()=>MCx('Prečo sovy otáčajú celou hlavou?','Nevedia pohnúť očami.',['Majú slabý sluch.','Chcú vyzerať strašidelne.','Nemajú krk.'],['„Očami však pohnúť nevedia, a tak musia otáčať celou hlavou.“'])),
 qq(2,'multi',()=>MULTI('Čo sa dozvieme z textu?',mix4([['Sovy lovia najmä v noci.',1,'prvá veta'],['Sovy vyvrhujú nestrávené kosti a srsť.',1,'posledný odsek'],['Sovy letia takmer nehlučne.',1,'tretí odsek'],['Pre sovy je sluch dôležitejší ako zrak.',1,'tretí odsek']],[['Sovy žijú len v lesoch.',0,'to text nehovorí'],['Sovy jedia iba hmyz.',0,'lovia napr. myši'],['Kuvičok vrabčí je väčší ako výr.',0,'je najmenší']],1,3),['Správne sú len tvrdenia, ktoré sú v texte alebo z neho s istotou vyplývajú.'])),
 qq(2,'mc',()=>MCx('Prečo korisť sovu <b>nepočuje</b>?','Sova má mäkké perie so strapatými okrajmi a letí takmer nehlučne.',['Sova loví len cez deň.','Korisť v noci spí.','Sova má veľké oči.'],['„Perie na krídlach majú mäkké a na okrajoch jemne strapaté. Vďaka tomu letia takmer nehlučne.“'])),
 qq(2,'mc',()=>MCx('Aký je to text?','náučný – podáva pravdivé informácie',['rozprávka – vystupujú v nej čarovné bytosti','bájka – zvieratá konajú ako ľudia','báseň – je písaná vo veršoch'],['Text vysvetľuje skutočné fakty o sovách, používa čísla a odborné slová (vývržky) → <b>náučný text</b>.'])),
 qq(2,'open',()=>OPENN('O koľko stupňov dokáže sova otočiť hlavu?',270,['„Hlavu dokážu otočiť až o 270 stupňov.“'],{dist:[180,360,90],ph:'napíš číslo'})),
 qq(3,'mc',()=>MCx('Ktorý nadpis by sa najlepšie hodil k <b>tretiemu odseku</b>?','Sluch a tichý let',['Najväčšia a najmenšia sova','Ako sovy vidia','Čo zostane po obede'],['Tretí odsek hovorí o sluchu a o mäkkom perí, vďaka ktorému sova letí nehlučne.'])),
 qq(3,'mc',()=>MCx('Na čo slúžia vedcom <b>vývržky</b>?','Zisťujú podľa nich, čím sa sovy živia.',['Kŕmia nimi mláďatá sov.','Sovy si z nich stavajú hniezda.','Merajú podľa nich vek sovy.'],['„Vedci podľa nich zisťujú, čím sa sovy živia.“'])),
 qq(3,'open',()=>OPENW('Vypíš z textu slovo, ktoré je <b>vybrané slovo po m</b> (alebo je s ním príbuzné).',['myši','myš'],['Vybrané slovo po m v texte: „šuchot <b>myši</b>“ (myš).'],{ph:'napíš slovo'})),
 qq(3,'multi',()=>{ const it=mix4([['výr',1,'vybrané slovo po v'],['výborne',1,'predpona vý-/vy-'],['vyvrhnú',1,'predpona vy-'],['myši',1,'vybrané slovo po m']],[['vidia',0,'vidieť – nie je vybrané'],['lovia',0,'koncovka -ia'],['srsť',0,'bez i/y'],['živia',0,'po ž vždy i']],1,3);
   return MULTI('Ktoré slová z textu píšeme s <b>y/ý</b>, pretože sú vybrané (alebo príbuzné) slová?',it.map(x=>[`<b>${x[0]}</b>`,x[1],x[2]]),['výr – vybrané slovo, vy-/vý- je predpona (vyvrhnúť, výborne), myš – vybrané slovo po m.']); }),
]);

pass('jesen','báseň','Jeseň',`<div class="verse">${esc(POEMS[0].t)}</div>`,[
 qq(1,'mc',()=>MCx('O čom je báseň?','o jeseni v prírode',['o zimných radovánkach','o letnom kúpaní','o jarnom daždi'],['Báseň opisuje padajúce lístie, hmlu a odlet lastovičiek – to je jeseň.'])),
 qq(2,'mc',()=>MCx('Ktoré verše tvoria <b>refrén</b>?','Vietor fúka, lístie padá, / jeseň má to veľmi rada.',['Slnko skoro spať si líha, / hmla sa nad potokom dvíha.','Lastovičky odlietajú, / krídelkami nám mávajú.','Lístky žlté, lístky hnedé / vietor do tanca si vedie.'],['Refrén sú verše, ktoré sa opakujú – tu na začiatku a na konci básne.'])),
 qq(2,'open',()=>OPENN('Koľko <b>strof</b> má báseň?',3,['Strofy oddeľuje prázdny riadok.','Báseň má <b>3</b> strofy (4 + 4 + 2 verše).'],{dist:[2,4,10]})),
 qq(3,'multi',()=>MULTI('V ktorých veršoch je <b>personifikácia</b>?',mix4([['jeseň má to veľmi rada',1,'jeseň „má rada“ ako človek'],['vietor do tanca si vedie',1,'vietor vedie do tanca ako človek'],['Slnko skoro spať si líha',1,'slnko „ide spať“ ako človek']],[['Vietor fúka, lístie padá',0,'skutočný dej v prírode'],['Lastovičky odlietajú',0,'skutočný dej – vtáky odlietajú'],['hmla sa nad potokom dvíha',0,'skutočný dej v prírode']],1,3),['Personifikácia: neživá vec alebo príroda robí niečo, čo robia ľudia.'])),
 qq(3,'open',()=>OPENW('Vypíš z básne jednu <b>zdrobneninu</b>.',['lastovičky','krídelkami','lístky','lastovička','krídelko','lístok'],['Zdrobneniny v básni: <b>lístky</b> (list), <b>lastovičky</b> (lastovica), <b>krídelkami</b> (krídlo).'],{ph:'napíš slovo'})),
 qq(3,'mc',()=>MCx('Ktoré slová sa v básni <b>rýmujú</b>?','líha – dvíha',['vietor – lístie','jeseň – rada','slnko – hmla'],['Rým je zvuková zhoda na konci veršov: padá – rada, hnedé – vedie, líha – dvíha, odlietajú – mávajú.'])),
]);

pass('kniznica','vecný text','Letná čitateľská výzva',`<h4>Mestská knižnica vyhlasuje LETNÚ ČITATEĽSKÚ VÝZVU</h4>${P_(`<b>Kto môže súťažiť:</b> deti od 8 do 12 rokov, ktoré sú čitateľmi knižnice.
<b>Ako na to:</b> Od 1. júla do 31. augusta prečítaj aspoň päť kníh. O každej knihe napíš do čitateľského denníčka tri vety a nakresli k nej obrázok.
<b>Denníček odovzdaj</b> najneskôr 5. septembra v detskom oddelení.
<b>Odmena:</b> Každý, kto výzvu splní, dostane diplom a záložku. Spomedzi všetkých súťažiacich vyžrebujeme troch výhercov, ktorí získajú knihu podľa vlastného výberu.
<b>Otváracie hodiny detského oddelenia:</b> utorok – piatok 10.00 – 17.00 h, sobota 9.00 – 12.00 h. V pondelok a v nedeľu je zatvorené.
Viac informácií vám radi povedia knihovníčky v detskom oddelení.`)}`,[
 qq(1,'mc',()=>MCx('Koľko kníh treba prečítať?','aspoň päť',['presne tri','aspoň desať','jednu každý týždeň'],['„prečítaj aspoň päť kníh“'])),
 qq(1,'mc',()=>MCx('Dokedy treba odovzdať čitateľský denníček?','najneskôr 5. septembra',['do 31. augusta','do 1. júla','kedykoľvek počas roka'],['„Denníček odovzdaj najneskôr 5. septembra.“'])),
 qq(2,'mc',()=>MCx('V ktorý deň <b>nemôžeš</b> odovzdať denníček?','v pondelok',['v utorok','v piatok','v sobotu'],['„V pondelok a v nedeľu je zatvorené.“'])),
 qq(2,'multi',()=>MULTI('Čo dostane <b>každý</b>, kto splní výzvu?',mix4([['diplom',1,'áno'],['záložku',1,'áno']],[['knihu podľa vlastného výberu',0,'tú dostanú len traja vyžrebovaní'],['čitateľský preukaz',0,'nespomína sa'],['tričko',0,'nespomína sa']],1,2),['„Každý, kto výzvu splní, dostane diplom a záložku.“ Knihu dostanú len traja vyžrebovaní.'])),
 qq(2,'multi',()=>MULTI('Ktoré tvrdenia sú podľa textu <b>pravdivé</b>?',mix4([['Súťažiť môže aj desaťročné dieťa.',1,'8 až 12 rokov'],['O každej knihe treba napísať tri vety.',1,'áno'],['V sobotu je detské oddelenie otvorené tri hodiny.',1,'9.00 – 12.00']],[['Výzva trvá celý rok.',0,'len 1. júla – 31. augusta'],['Súťažiť môže aj šesťročné dieťa.',0,'od 8 rokov'],['Všetci súťažiaci dostanú knihu.',0,'len traja vyžrebovaní']],1,3),['Každé tvrdenie over v texte.'])),
 qq(2,'open',()=>OPENN('Koľko výhercov kníh vyžrebujú?',3,['„vyžrebujeme troch výhercov“ → <b>3</b>.'],{dist:[1,5,2]})),
 qq(3,'open',()=>OPENN('Koľko <b>hodín</b> je detské oddelenie otvorené v stredu?',7,['Utorok – piatok (aj streda) 10.00 – 17.00 h.','Od 10 do 17 je <b>7</b> hodín.'],{dist:[17,10,8]})),
 qq(3,'mc',()=>MCx('Ema má 9 rokov, ale <b>nie je čitateľkou</b> knižnice. Môže súťažiť?','Nie, súťažiť môžu len čitatelia knižnice.',['Áno, má viac ako 8 rokov.','Áno, ak prečíta aspoň desať kníh.','Nie, pretože je príliš malá.'],['Podmienky sú dve: vek 8 – 12 rokov <b>a</b> byť čitateľom knižnice. Ema spĺňa len prvú.'])),
 qq(3,'mc',()=>MCx('Aký slohový útvar je tento text?','oznámenie',['súkromný list','reklama','rozprávanie'],['Text oznamuje, čo sa bude diať, kto sa môže zapojiť, kde a dokedy – je to <b>oznámenie</b> (vecný text).'])),
]);

pass('listie','náučný text','Prečo lístie na jeseň mení farbu?',P_(`Na jar a v lete sú listy stromov zelené. Farbu im dáva zelené farbivo – chlorofyl. Pomocou neho si rastlina zo slnečného svetla, vody a vzduchu vyrába potravu.
Keď sa na jeseň skracujú dni a ochladí sa, strom sa pripravuje na zimu. Chlorofyl sa v listoch postupne rozkladá a zelená farba mizne. Vtedy sa ukážu farbivá, ktoré boli v liste ukryté celý čas – žlté a oranžové. Niektoré stromy, napríklad javory, si na jeseň vytvárajú aj červené farbivo.
Napokon sa na mieste, kde je list pripojený k vetvičke, vytvorí tenká vrstvička. List sa uvoľní a stačí slabý vietor, aby spadol. Strom tak cez zimu šetrí vodu a energiu. Spadnuté lístie sa rozloží a stane sa výživou pre pôdu.`),[
 qq(1,'mc',()=>MCx('Ako sa volá zelené farbivo v listoch?','chlorofyl',['javor','vrstvička','výživa'],['„Farbu im dáva zelené farbivo – chlorofyl.“'])),
 qq(1,'mc',()=>MCx('Kedy sa lístie začína sfarbovať?','keď sa na jeseň skracujú dni a ochladí sa',['keď v lete veľa prší','keď na jar vyjde slnko','keď sa listy zlomia od vetra'],['„Keď sa na jeseň skracujú dni a ochladí sa, strom sa pripravuje na zimu.“'])),
 qq(2,'multi',()=>MULTI('Čo sa dozvieme z textu?',mix4([['Žlté farbivá sú v liste aj v lete.',1,'boli tam ukryté celý čas'],['Javory si na jeseň vytvárajú aj červené farbivo.',1,'áno'],['Spadnuté lístie pomáha pôde.',1,'stane sa výživou pre pôdu']],[['Všetky stromy majú v lete červené listy.',0,'v lete sú zelené'],['Listy padajú, lebo ich zožerie hmyz.',0,'to text nehovorí'],['Chlorofyl je červené farbivo.',0,'je zelené']],1,3),['Over každé tvrdenie v texte.'])),
 qq(2,'mc',()=>MCx('Prečo strom na jeseň zhadzuje listy?','aby cez zimu šetril vodu a energiu',['aby mal viac svetla','pretože listy zožerú vtáky','aby rýchlejšie rástol'],['„Strom tak cez zimu šetrí vodu a energiu.“'])),
 qq(2,'mc',()=>MCx('Ktorý odsek vysvetľuje, <b>prečo list spadne</b>?','tretí',['prvý','druhý','žiadny'],['Tretí odsek: vytvorí sa tenká vrstvička, list sa uvoľní a spadne.'])),
 qq(3,'mc',()=>MCx('Ktoré slovo v texte znamená to isté ako <b>nakoniec</b>?','napokon',['postupne','vtedy','napríklad'],['Napokon = nakoniec (synonymá).'])),
 qq(3,'multi',()=>{ const it=mix4([['skracujú',1],['rozkladá',1],['spadol',1],['šetrí',1]],[['listy',0],['žlté',0],['postupne',0],['napríklad',0]],1,3);
   return MULTI('Ktoré slová z textu sú <b>slovesá</b>?',it.map(([w,t])=>[`<b>${w}</b>`,t,t?'čo robí? čo sa deje?':({listy:'podstatné meno',žlté:'prídavné meno',postupne:'príslovka',napríklad:'častica'})[w]]),['Sloveso vyjadruje dej: čo robí? čo sa deje?']); }),
 qq(3,'open',()=>OPENW('Vypíš z <b>prvej vety</b> textu prídavné meno.',['zelené'],['Prvá veta: „Na jar a v lete sú listy stromov zelené.“','Aké sú listy? → <b>zelené</b>.'],{ph:'napíš slovo'})),
]);

pass('jazierko','umelecký text (povesť)','O Čiernom jazierku',P_(`Kedysi dávno stál v doline pod Jedľovým vrchom bohatý majer. Jeho gazda bol lakomý a nikdy nikomu nič nedal. Raz v zime zaklopala na jeho dvere ubolená starenka a prosila o kúsok chleba.
„Choď si žobrať inam!“ okríkol ju gazda a zabuchol dvere.
Starenka sa iba smutne pozrela na dom a odišla. V noci sa strhla strašná búrka. Z vrchu sa valila voda a ráno už nebolo po majeri ani stopy. Na jeho mieste sa ligotalo tmavé jazierko.
Ľudia z okolia vravia, že keď je jazierko pokojné, na jeho dne vidno strechu starého domu. Odvtedy ho volajú Čierne jazierko a deťom pripomínajú: Kto nepomôže v núdzi, môže sám o všetko prísť.`),[
 qq(1,'mc',()=>MCx('Aký bol gazda?','lakomý',['štedrý','veselý','chorý'],['„Jeho gazda bol lakomý a nikdy nikomu nič nedal.“'])),
 qq(1,'mc',()=>MCx('O čo prosila starenka?','o kúsok chleba',['o nocľah','o peniaze','o teplý kabát'],['„…prosila o kúsok chleba.“'])),
 qq(2,'mc',()=>MCx('Aký literárny útvar je tento text?','povesť',['bájka','riekanka','náučný text'],['Príbeh vysvetľuje, ako vzniklo konkrétne jazierko a jeho názov – je to <b>povesť</b>.'])),
 qq(2,'multi',()=>MULTI('Čo <b>vyplýva</b> z textu?',mix4([['Jazierko vzniklo na mieste majera.',1,'„Na jeho mieste sa ligotalo tmavé jazierko.“'],['Gazda starenke nepomohol.',1,'okríkol ju a zabuchol dvere'],['Príbeh sa odohral v zime.',1,'„Raz v zime…“']],[['Starenka bola gazdova sestra.',0,'to text nehovorí'],['Gazda sa pred búrkou zachránil.',0,'to text nehovorí'],['Jazierko je plné rýb.',0,'to text nehovorí']],1,3),['Vyplýva len to, čo je v texte alebo sa to z neho dá s istotou odvodiť.'])),
 qq(2,'open',()=>OPENW('Vypíš z priamej reči <b>sloveso v rozkazovacom spôsobe</b>.',['choď'],['Priama reč: „Choď si žobrať inam!“','Gazda prikazuje → rozkazovací spôsob: <b>Choď</b>.'],{ph:'napíš slovo'})),
 qq(3,'mc',()=>MCx('Ktorá veta vyjadruje <b>ponaučenie</b> povesti?','Kto nepomôže v núdzi, môže sám o všetko prísť.',['Starenka sa iba smutne pozrela na dom a odišla.','V noci sa strhla strašná búrka.','Na jeho mieste sa ligotalo tmavé jazierko.'],['Ponaučenie je na konci: „Kto nepomôže v núdzi, môže sám o všetko prísť.“'])),
 qq(3,'mc',()=>MCx('Čo znamená slovo <b>majer</b>?','hospodársky dvor s domom, maštaľami a poľami',['malá rieka v doline','starý hrad na kopci','lesná chata pre poľovníkov'],['Majer je statok – gazdovstvo s domom, hospodárskymi budovami a poľami.'])),
 qq(3,'multi',()=>MULTI('Ktoré slová z textu sú napísané s veľkým písmenom, pretože sú <b>súčasťou mena</b> (nie preto, že stoja na začiatku vety)?',mix4([['Jedľovým (vrchom)',1,'názov vrchu'],['Čierne (jazierko)',1,'názov jazierka']],[['Kedysi',0,'začiatok vety'],['Starenka',0,'začiatok vety'],['Ľudia',0,'začiatok vety'],['Choď',0,'začiatok priamej reči']],1,2),['Vlastné mená (názvy vrchov, jazier) píšeme s veľkým písmenom vždy. Ostatné slová len na začiatku vety.'])),
]);

pass('zima','báseň','Zimné ráno',`<div class="verse">${esc(POEMS[1].t)}</div>`,[
 qq(1,'mc',()=>MCx('Čo kreslí mráz na okná?','hviezdy',['kvety','snehuliaka','vrabce'],['„Mráz na okná kreslí hviezdy.“'])),
 qq(2,'mc',()=>MCx('S čím je v básni prirovnaný smiech detí?','s vrabcom',['so snehom','s hviezdami','so sánkami'],['„smiech im letí ako vrabec“ – prirovnanie so slovom ako.'])),
 qq(2,'open',()=>OPENN('Koľko <b>veršov</b> má báseň?',8,['Verš je jeden riadok básne.','Dve strofy po 4 verše → <b>8</b>.'],{dist:[2,4,10]})),
 qq(3,'multi',()=>MULTI('Čo v básni robí niečo, čo inak robia len ľudia (personifikácia)?',mix4([['mráz – kreslí',1,'kreslí ako človek'],['sánky – čakajú',1,'čakajú ako človek'],['zima – spieva pesničku',1,'spieva ako človek']],[['deti – bežia na kopec',0,'deti sú ľudia, to nie je personifikácia'],['sneh – sype sa',0,'skutočný dej v prírode']],1,3),['Personifikácia: vec alebo príroda koná ako človek.'])),
 qq(3,'open',()=>OPENW('Napíš slovo z básne, ktoré sa rýmuje so slovom <b>kopec</b>.',['vrabec'],['kopec – <b>vrabec</b>.'],{ph:'napíš slovo'})),
]);

/* generátory: úroveň × typ, náhodná ukážka */
const CIT_COMBOS=uniq(PASS.flatMap(p=>p.qs.map(q=>q.lv+'|'+q.k)));
const withPass=(p,Q)=>({...Q,passage:{id:p.id,typ:p.typ,title:p.title,html:p.html}});
CIT_COMBOS.forEach(c=>{ const [lv,k]=c.split('|'); reg('citanie',+lv,k,'sjl.citanie.u'+lv+'_'+k,()=>{ const p=pick(PASS.filter(p=>p.qs.some(q=>q.lv==lv&&q.k===k))), q=pick(p.qs.filter(q=>q.lv==lv&&q.k===k)); return withPass(p,q.f()); }); });
/* zostava úloh k jednej ukážke (pre tréning a prijímačku) */
function passageSet(p,kinds){ const out=[], used=new Set(); for(const k of kinds){ const c=p.qs.map((q,i)=>({q,i})).filter(x=>x.q.k===k&&!used.has(x.i)); if(!c.length) continue; const x=pick(c); used.add(x.i); out.push({...withPass(p,x.q.f()),lv:x.q.lv}); } return out; }


/* ================= LÁTKA ================= */
const W={}; const L={};
const wbox=(t,inner)=>`<div class="wid"><div class="wt">🎮 ${t}</div>${inner}</div>`;
const q1=(root,s)=>root.querySelector(s);
const chipsHTML=(items,attr,cur)=>`<div class="chips">${items.map(([v,l])=>`<button class="chip" type="button" data-${attr}="${v}" aria-pressed="${v===cur}">${l}</button>`).join('')}</div>`;
function wireChips(root,attr,cb){ root.querySelectorAll(`[data-${attr}]`).forEach(b=>b.onclick=()=>{ root.querySelectorAll(`[data-${attr}]`).forEach(x=>x.setAttribute('aria-pressed',x===b)); cb(b.dataset[attr]); }); }
/* jednoduchá hra „vyber správnu odpoveď“ so sériou */
function quickGame(root,ids,next,btns){ let streak=0, best=0, cur=null;
  const draw=()=>{ const card=q1(root,'#'+ids.card); if(!card||!card.isConnected) return; cur=next(); card.innerHTML=cur.html; replay(q1(root,'#'+ids.card),'pop'); q1(root,'#'+ids.btns).innerHTML=(cur.btns||btns).map((b,i)=>`<button class="btn ghost" type="button" data-qg="${i}" style="min-width:64px">${b}</button>`).join(''); q1(root,'#'+ids.out).innerHTML=`Séria: <span class="em">${streak}</span> · najlepšia: ${best}`;
    root.querySelectorAll(`#${ids.btns} [data-qg]`).forEach(b=>b.onclick=()=>{ const i=+b.dataset.qg, ok_=i===cur.a; if(ok_){ streak++; best=Math.max(best,streak); } else streak=0;
      q1(root,'#'+ids.out).innerHTML=`${ok_?'✅ '+pick(PRAISE):'❌ Správne: <b>'+(cur.btns||btns)[cur.a]+'</b>'} ${cur.why?'– '+cur.why:''}<br>Séria: <span class="em">${streak}</span> · najlepšia: ${best}`; replay(q1(root,'#'+ids.out),ok_?'pop':'shake');
      root.querySelectorAll(`#${ids.btns} [data-qg]`).forEach(x=>x.disabled=true); setTimeout(draw,ok_?900:2200); }); };
  draw(); }

/* 1 vybrané slová */
L.vybrane={rules:`
 <div class="rule">Po <b>obojakých spoluhláskach b, m, p, r, s, v, z</b> (a tiež po <b>l</b>) píšeme <b>y/ý</b> len vo <b>vybraných slovách</b> a v slovách s nimi <b>príbuzných</b>. Inak píšeme <b>i/í</b>.</div>
 <div class="rule g"><b>Príbuzné slovo</b> má rovnaký základ <i>aj</i> súvisiaci význam: byť → b<b>y</b>dlisko, b<b>ý</b>vať, ob<b>y</b>vateľ, náb<b>y</b>tok.</div>
 <div class="rule hot"><b>Pozor na pasce</b> – znejú podobne, ale nie sú vybrané:</div>
 <div class="trap"><div><b>kr<u>í</u>dlo</b> ≠ kryť</div><div><b>s<u>í</u>dlisko</b> ≠ bydlisko</div><div><b>bl<u>í</u>zko</b> ≠ blýskať sa</div><div><b>v<u>i</u>sieť</b> ≠ vysoký</div><div><b>z<u>í</u>vať</b> ≠ nazývať</div><div><b>b<u>i</u>ť</b> (udierať) ≠ b<u>y</u>ť</div><div><b>m<u>i</u></b> (mne) ≠ m<u>y</u></div><div><b>v<u>í</u>r</b> (vody) ≠ v<u>ý</u>r (sova)</div></div>
 <div class="note">Predpona <b>vy-/vý-</b> je vždy s y: <b>vy</b>skočiť, <b>vý</b>let, <b>vy</b>hrať.</div>`,w:'vyb'};
W.vyb={html:()=>wbox('Vybrané slová',`<p class="small">Vyber spoluhlásku a pozri si jej vybrané slová. Potom si zahraj na chytanie ypsilonov.</p>${chipsHTML(Object.keys(VYB).map(c=>[c,c.toUpperCase()]),'vc','b')}<div class="wtiles" id="vList"></div>
  <div class="out" style="text-align:center"><span class="small muted">Doplň i/í alebo y/ý:</span><div id="vCard" class="wordbig" style="margin-top:4px"></div></div><div class="wctrl" id="vBtns"></div><div class="out" id="vOut"></div>`),
 wire:root=>{ const show=c=>{ q1(root,'#vList').innerHTML=VYB[c].map(w=>`<button class="wt-b" type="button" data-w="${esc(w)}">${hiW(w)}</button>`).join(''); root.querySelectorAll('#vList [data-w]').forEach(b=>b.onclick=()=>replay(b,'pop')); };
  wireChips(root,'vc',show); show('b');
  quickGame(root,{card:'vCard',btns:'vBtns',out:'vOut'},()=>{ const o=rnd()<.5?pick(VYB_YG):pick(VYB_IG), g=gapW(o.w); return {html:g.gap,a:IY.indexOf(g.ch),why:esc(g.full)+(TRAP[o.w]?' ('+TRAP[o.w]+')':'')}; },IY); }};

/* 2 koncovky */
L.koncovky={rules:`
 <div class="rule">Po <b>tvrdých</b> spoluhláskach (d, t, n, l, h, ch, k, g) píšeme v koncovkách <b>y</b>, po <b>mäkkých</b> (ž, š, č, c, dz, dž, j, ď, ť, ň, ľ) vždy <b>i</b>.</div>
 <div class="tbx"><table class="ptab"><tr><th>vzor</th><th>jeden</th><th>viac (1. pád)</th></tr><tr><td>chlap (osoby)</td><td>kamarát</td><td>kamarát<b class="em">i</b></td></tr><tr><td>dub (veci)</td><td>strom</td><td>strom<b class="em">y</b></td></tr><tr><td>žena</td><td>kniha</td><td>knih<b class="em">y</b></td></tr><tr><td>kosť</td><td>noc</td><td>noc<b class="em">i</b></td></tr></table></div>
 <div class="rule g"><b>Prídavné mená:</b> pekn<b>ý</b> (tvrdé) – cudz<b>í</b> (mäkké). Osoby mužského rodu v množnom čísle majú vždy <b>-í</b>: vesel<b>í</b> chlapci, ale vesel<b>é</b> stromy.</div>
 <div class="rule hot"><b>Rytmické krátenie:</b> po dlhej slabike nasleduje krátka: kr<b>á</b>sn<b>y</b>, m<b>ú</b>dr<b>y</b>, b<b>ie</b>l<b>y</b>, dom<b>á</b>c<b>i</b>.</div>
 <div class="note">Pomôcka: <b>chlapi – duby – ženy – kosti</b> (i – y – y – i).</div>`,w:'konc'};
W.konc={html:()=>wbox('Chlapi, duby, ženy, kosti',`${chipsHTML([['n','podstatné mená'],['p','prídavné mená']],'km','n')}<div class="bins" id="kBins"></div><div class="out" style="text-align:center"><div id="kCard" class="wordbig" style="font-size:24px"></div></div><div class="wctrl" id="kBtns"></div><div class="out" id="kOut"></div>`),
 wire:root=>{ let mode='n';
  const bins=()=>{ q1(root,'#kBins').innerHTML=(mode==='n'?[['chlap','chlapi','i'],['dub','duby','y'],['žena','ženy','y'],['kosť','kosti','i']]:[['pekný','pekný chlapec','ý'],['cudzí','cudzí pes','í'],['osoby (mn. č.)','pekní chlapci','í'],['krátenie','krásny deň','y']]).map(([n,e,c])=>`<div class="bin" data-bin="${n}"><b>${n}</b><span style="font-weight:800">${e}</span></div>`).join(''); };
  const vz=s=>{ const m=s.match(/vzor (chlap|dub|žena|kosť)/); if(m) return m[1]; if(/osoby/.test(s)) return 'chlap'; if(/veci/.test(s)) return 'dub'; return null; };
  const start=()=>{ bins(); quickGame(root,{card:'kCard',btns:'kBtns',out:'kOut'},()=>{ const it=pick(mode==='n'?NOUN_END:PRID_END), g=gapW(it[0]); setTimeout(()=>{ root.querySelectorAll('.bin').forEach(b=>b.classList.remove('act')); },10);
      const why=it[2].replace(/<\/?b>/g,''); const bn=mode==='n'?vz(why):(/osoby/.test(why)?'osoby (mn. č.)':/krátime|krátenie|dvojhláska/.test(why)?'krátenie':/cudzí/.test(why)?'cudzí':'pekný');
      setTimeout(()=>{ const el=root.querySelector(`.bin[data-bin="${bn}"]`); if(el) el.classList.add('act'); },400);
      return {html:g.gap,a:IY.indexOf(it[1]),why}; },IY); };
  wireChips(root,'km',m=>{ mode=m; start(); }); start(); }};

/* 3 spodobovanie */
L.spodob={rules:`
 <div class="rule"><b>Párové spoluhlásky</b> (znelá – neznelá): b–p, d–t, ď–ť, dz–c, dž–č, z–s, ž–š, g–k, h–ch, v–f.</div>
 <div class="rule g">Na konci slova vyslovujeme znelú spoluhlásku <b>neznelo</b>: dub [dup], hrad [hrat], mráz [mrás]. Ako ju napísať? <b>Predĺž slovo</b>: duby, hrady, mrazy.</div>
 <div class="rule hot"><b>v</b> pred neznelou spoluhláskou vyslovujeme ako <b>[f]</b> (vták [fták]), na konci slova ako <b>[u\u032f]</b> (lev [leu\u032f]).</div>
 <div class="note"><b>de, te, ne, le, di, ti, ni, li</b> píšeme bez mäkčeňa, ale vyslovujeme mäkko: deti [ďeťi], lipa [ľipa].</div>
 <div class="rule"><b>s / so</b> + 7. pád (s kým? s čím?): so sestrou. <b>z / zo</b> + 2. pád (z čoho? odkiaľ?): zo stola, z výletu.</div>`,w:'spod'};
W.spod={html:()=>wbox('Predĺž slovo!',`<p class="small">Na konci slova nepočuješ jasne. Ťukni na <b>Predĺž</b> a uvidíš, ktoré písmeno tam patrí.</p><div class="out" style="text-align:center"><div class="wordbig" id="sW"></div><div class="say" id="sSay"></div></div><div class="wctrl"><button class="btn sm" type="button" id="sLong">🔍 Predĺž</button><span id="sPick"></span><button class="btn sm ghost" type="button" id="sNew">Iné slovo</button></div><div class="out" id="sOut">Najprv si slovo predĺž, potom vyber písmeno.</div>`),
 wire:root=>{ let it;
  const fresh=()=>{ it=pick(SPOD); const g=gapW(it[0]); q1(root,'#sW').innerHTML=esc(g.pre)+'<span class="x1">?</span>'; q1(root,'#sSay').textContent=''; q1(root,'#sOut').textContent='Najprv si slovo predĺž, potom vyber písmeno.';
    const o=shuffle([it[2],it[3]]); q1(root,'#sPick').innerHTML=o.map(x=>`<button class="btn sm ghost" type="button" data-sp="${x}" style="min-width:48px">${x}</button>`).join(' ');
    root.querySelectorAll('[data-sp]').forEach(b=>b.onclick=()=>{ const ok_=b.dataset.sp===it[2]; q1(root,'#sOut').innerHTML=ok_?`✅ Áno! Píšeme <b>${g.full}</b>, lebo <b>${it[1]}</b>.`:`❌ Predĺž si slovo: <b>${it[1]}</b> – počuješ <b>${it[2]}</b>.`; replay(q1(root,'#sOut'),ok_?'pop':'shake'); if(ok_){ q1(root,'#sW').innerHTML=esc(g.pre)+`<span class="x1">${it[2]}</span>`; replay(q1(root,'#sW'),'pop'); } }); };
  q1(root,'#sLong').onclick=()=>{ q1(root,'#sSay').innerHTML=`predĺžime: <b>${it[1]}</b>`; replay(q1(root,'#sSay'),'pop'); };
  q1(root,'#sNew').onclick=fresh; fresh(); }};

/* 4 veľké písmená */
L.velke={rules:`
 <div class="rule"><b>Veľké písmeno</b> píšeme: na začiatku vety, v menách ľudí a zvierat (Peter, Dunčo), v názvoch miest a obcí (Banská Bystrica), riek (Dunaj), pohorí (Vysoké Tatry), štátov (Slovensko), sviatkov (Vianoce, Veľká noc), pri obyvateľoch (Slovák, Bratislavčan).</div>
 <div class="rule hot"><b>Malé písmeno:</b> dni (pondelok), mesiace (január), ročné obdobia (jar), jazyky (slovenčina) a prídavné mená od mien (slovenský, bratislavský).</div>
 <div class="rule g">V zemepisných názvoch je všeobecné slovo s malým: Štrbské <b>p</b>leso, Lomnický <b>š</b>tít, Tichý <b>o</b>ceán, Hlavná <b>u</b>lica.</div>
 <div class="note">V liste píšeme z úcty <b>Ty, Tebe, Tvoj</b> s veľkým písmenom. <b>Slnko, Zem, Mesiac</b> ako nebeské telesá tiež s veľkým (v textoch o vesmíre).</div>`,w:'vel'};
W.vel={html:()=>wbox('Oprav vetu',`<p class="small">Ťukni na slová, ktoré majú mať <b>veľké</b> začiatočné písmeno. Potom skontroluj.</p><div class="wtiles" id="eS" style="font-size:18px"></div><div class="wctrl"><button class="btn sm" type="button" id="eChk">Skontrolovať</button><button class="btn sm ghost" type="button" id="eNew">Iná veta</button></div><div class="out" id="eOut"></div>`),
 wire:root=>{ let s, up;
  const fresh=()=>{ s=pick(VEL_S)[0]; const ws=s.split(' '); up=ws.map(()=>false);
    const draw=()=>{ q1(root,'#eS').innerHTML=ws.map((w,i)=>{ const low=w.toLowerCase(); return `<button class="wt-b" type="button" data-e="${i}" aria-pressed="${up[i]}">${esc(up[i]?cap1(low):low)}</button>`; }).join('');
      root.querySelectorAll('#eS [data-e]').forEach(b=>b.onclick=()=>{ up[+b.dataset.e]=!up[+b.dataset.e]; draw(); q1(root,'#eOut').textContent=''; }); };
    draw(); q1(root,'#eOut').textContent='';
    q1(root,'#eChk').onclick=()=>{ let bad=0; root.querySelectorAll('#eS [data-e]').forEach(b=>{ const i=+b.dataset.e, need=/^[A-ZÁČĎÉÍĽĹŇÓÔŔŠŤÚÝŽ]/.test(ws[i]); b.classList.add(need===up[i]?'ok':'no'); if(need!==up[i]) bad++; });
      q1(root,'#eOut').innerHTML=bad?`❌ ${bad} ${pl(bad,'chyba','chyby','chýb')}. Správne: <i>${esc(s)}</i>`:'✅ Bez chyby! Nezabudla si ani na začiatok vety.'; replay(q1(root,'#eOut'),bad?'shake':'pop'); }; };
  q1(root,'#eNew').onclick=fresh; fresh(); }};

/* 5 hlásky */
L.hlasky={rules:`
 <div class="rule"><b>Samohlásky:</b> a, á, ä, e, é, i, í, o, ó, u, ú, y, ý. <b>Dvojhlásky:</b> ia, ie, iu, ô (piatok, mlieko, cudziu, kôň).</div>
 <div class="tbx"><table class="ptab"><tr><th>tvrdé</th><th>mäkké</th><th>obojaké</th></tr><tr><td>d, t, n, l, h, ch, k, g</td><td>ď, ť, ň, ľ, ž, š, č, c, dz, dž, j</td><td>b, m, p, r, s, v, z, f</td></tr><tr><td>po nich <b>y</b></td><td>po nich <b>i</b></td><td>i aj y – vybrané slová</td></tr></table></div>
 <div class="rule g"><b>Slabika</b> má jadro: samohlásku, dvojhlásku alebo slabikotvorné <b>r, ŕ, l, ĺ</b> (v<b>l</b>k, p<b>r</b>st, v<b>ŕ</b>ba). Slabík je toľko, koľko jadier.</div>
 <div class="rule hot"><b>Hláska</b> je zvuk, <b>písmeno</b> je znak. ch, dz, dž = 1 hláska, 2 písmená. V abecede je <b>ch za h</b>.</div>`,w:'hl'};
W.hl={html:()=>wbox('Triedička spoluhlások a tlieskanie slabík',`${chipsHTML([['s','spoluhlásky'],['y','slabiky']],'hm','s')}<div id="hBox"></div>`),
 wire:root=>{ const box=q1(root,'#hBox');
  const spol=()=>{ box.innerHTML=`<div class="bins" id="hBins">${Object.keys(SPOL).map(k=>`<div class="bin" data-hb="${k}"><b>${k}</b><div class="wtiles"></div></div>`).join('')}</div><div class="out" style="text-align:center"><span class="big-letter" id="hL"></span></div><div class="wctrl" id="hBtns"></div><div class="out" id="hOut"></div>`;
    quickGame(box,{card:'hL',btns:'hBtns',out:'hOut'},()=>{ const k=pick(Object.keys(SPOL)), l=pick(SPOL[k]); const add=()=>{ const b=box.querySelector(`[data-hb="${k}"] .wtiles`); if(b&&!b.textContent.includes(l)) b.insertAdjacentHTML('beforeend',`<span class="wt-b ok pop" style="padding:2px 8px">${l}</span>`); }; setTimeout(add,950);
      return {html:l,a:Object.keys(SPOL).indexOf(k),why:k==='tvrdé'?'po nej píšeme y':k==='mäkké'?'po nej píšeme i':'píšeme i aj y'}; },Object.keys(SPOL)); };
  const syl=()=>{ box.innerHTML=`<p class="small">Ťukaj 👏 toľkokrát, koľko má slovo slabík. Potom skontroluj.</p><div class="out" style="text-align:center"><div class="wordbig" id="yW"></div><div class="say" id="yS"></div></div><div class="wctrl"><button class="btn" type="button" id="yClap">👏 <span id="yN">0</span></button><button class="btn sm" type="button" id="yChk">Skontrolovať</button><button class="btn sm ghost" type="button" id="yNew">Iné slovo</button></div><div class="out" id="yOut"></div>`;
    let it,n; const fresh=()=>{ it=pick(SYL); n=0; q1(box,'#yW').textContent=it[0]; q1(box,'#yS').textContent=''; q1(box,'#yN').textContent=0; q1(box,'#yOut').textContent=''; };
    q1(box,'#yClap').onclick=()=>{ n++; q1(box,'#yN').textContent=n; replay(q1(box,'#yClap'),'pop'); };
    q1(box,'#yChk').onclick=()=>{ const ok_=n===it[1]; q1(box,'#yS').innerHTML=`<b>${it[2]}</b>`; q1(box,'#yOut').innerHTML=ok_?`✅ Áno, ${it[1]} ${pl(it[1],'slabika','slabiky','slabík')}!`:`❌ Slovo má ${it[1]} ${pl(it[1],'slabiku','slabiky','slabík')}. Tlieskla si ${n}-krát.`; replay(q1(box,'#yOut'),ok_?'pop':'shake'); setTimeout(()=>{ n=0; q1(box,'#yN').textContent=0; },300); };
    q1(box,'#yNew').onclick=fresh; fresh(); };
  wireChips(root,'hm',m=>m==='s'?spol():syl()); spol(); }};

/* 6 slovné druhy */
L.druhy={rules:`
 <div class="rule"><b>Ohybné</b> (menia tvar): <b>podstatné mená</b> (kto? čo?), <b>prídavné mená</b> (aký? ktorý? čí?), <b>zámená</b> (zastupujú: ja, on, môj), <b>číslovky</b> (koľko? koľký?), <b>slovesá</b> (čo robí?).</div>
 <div class="rule g"><b>Neohybné:</b> <b>príslovky</b> (kde? kedy? ako? – doma, včera, rýchlo), <b>predložky</b> (na, do, pod, s), <b>spojky</b> (a, ale, lebo, že), <b>častice</b> (asi, kiežby, áno, nie), <b>citoslovcia</b> (ach, hurá, bum).</div>
 <div class="note">Tip: príslovka patrí k slovesu (beží <b>rýchlo</b>), prídavné meno k podstatnému menu (<b>rýchly</b> pes).</div>`,w:'dr'};
const DCOL={P:'#cfe3ff',PR:'#ffe0c2',Z:'#e7d9ff',C:'#ffd6e2',S:'#c9f0d6',PRI:'#fff0a8',PRE:'#d9e6ee',SP:'#f0dccb',CA:'#e3e3e3',CI:'#ffcdbf'};
W.dr={html:()=>wbox('Vyfarbi slovné druhy',`<p class="small">Ťukaj na slovo, kým sa pod ním neukáže správny slovný druh. Potom skontroluj.</p><div class="wtiles" id="dS"></div><div class="wctrl"><button class="btn sm" type="button" id="dChk">Skontrolovať</button><button class="btn sm ghost" type="button" id="dNew">Iná veta</button></div><div class="out" id="dOut"></div><div class="legend">${Object.keys(DN).map(k=>`<span style="background:${DCOL[k]};color:#1d2333">${DN[k]}</span>`).join('')}</div>`),
 wire:root=>{ const ORD=Object.keys(DN); let s,cur;
  const draw=()=>{ q1(root,'#dS').innerHTML=s.toks.map((t,i)=>`<button class="sd" type="button" data-d="${i}" style="${cur[i]>=0?`background:${DCOL[ORD[cur[i]]]};color:#1d2333`:''}">${esc(t.w)}<small>${cur[i]>=0?DN[ORD[cur[i]]]:'?'}</small></button>`).join('');
    root.querySelectorAll('#dS [data-d]').forEach(b=>b.onclick=()=>{ const i=+b.dataset.d; cur[i]=(cur[i]+1)%ORD.length; draw(); q1(root,'#dOut').textContent=''; }); };
  const fresh=()=>{ s=pick(DSP); cur=s.toks.map(()=>-1); draw(); q1(root,'#dOut').textContent=''; };
  q1(root,'#dChk').onclick=()=>{ let bad=0; root.querySelectorAll('#dS [data-d]').forEach(b=>{ const i=+b.dataset.d, ok_=ORD[cur[i]]===s.toks[i].t; b.classList.add(ok_?'ok':'no'); if(!ok_) bad++; });
    q1(root,'#dOut').innerHTML=bad?`❌ ${bad} ${pl(bad,'slovo','slová','slov')} ešte nesedí. Správne: ${s.toks.map(t=>`${esc(t.w)} – <b>${DN[t.t]}</b>`).join(', ')}.`:'✅ Všetko správne! 🎉'; replay(q1(root,'#dOut'),bad?'shake':'pop'); };
  q1(root,'#dNew').onclick=fresh; fresh(); }};

/* 7 podstatné mená */
const DECL={chlap:{r:'m',j:['chlap','chlapa','chlapovi','chlapa','chlapovi','chlapom'],m:['chlapi','chlapov','chlapom','chlapov','chlapoch','chlapmi']},hrdina:{r:'m',j:['hrdina','hrdinu','hrdinovi','hrdinu','hrdinovi','hrdinom'],m:['hrdinovia','hrdinov','hrdinom','hrdinov','hrdinoch','hrdinami']},dub:{r:'m',j:['dub','duba','dubu','dub','dube','dubom'],m:['duby','dubov','dubom','duby','duboch','dubmi']},stroj:{r:'m',j:['stroj','stroja','stroju','stroj','stroji','strojom'],m:['stroje','strojov','strojom','stroje','strojoch','strojmi']},žena:{r:'ž',j:['žena','ženy','žene','ženu','žene','ženou'],m:['ženy','žien','ženám','ženy','ženách','ženami']},ulica:{r:'ž',j:['ulica','ulice','ulici','ulicu','ulici','ulicou'],m:['ulice','ulíc','uliciam','ulice','uliciach','ulicami']},dlaň:{r:'ž',j:['dlaň','dlane','dlani','dlaň','dlani','dlaňou'],m:['dlane','dlaní','dlaniam','dlane','dlaniach','dlaňami']},kosť:{r:'ž',j:['kosť','kosti','kosti','kosť','kosti','kosťou'],m:['kosti','kostí','kostiam','kosti','kostiach','kosťami']},mesto:{r:'s',j:['mesto','mesta','mestu','mesto','meste','mestom'],m:['mestá','miest','mestám','mestá','mestách','mestami']},srdce:{r:'s',j:['srdce','srdca','srdcu','srdce','srdci','srdcom'],m:['srdcia','sŕdc','srdciam','srdcia','srdciach','srdcami']},vysvedčenie:{r:'s',j:['vysvedčenie','vysvedčenia','vysvedčeniu','vysvedčenie','vysvedčení','vysvedčením'],m:['vysvedčenia','vysvedčení','vysvedčeniam','vysvedčenia','vysvedčeniach','vysvedčeniami']},dievča:{r:'s',j:['dievča','dievčaťa','dievčaťu','dievča','dievčati','dievčaťom'],m:['dievčatá','dievčat','dievčatám','dievčatá','dievčatách','dievčatami']}};
L.podst={rules:`
 <div class="rule"><b>Rod</b> zistíme slovíčkom: <b>ten</b> (mužský) – <b>tá</b> (ženský) – <b>to</b> (stredný).</div>
 <div class="tbx"><table class="ptab"><tr><th>pád</th><th>otázka</th></tr><tr><td>1. nominatív</td><td>kto? čo?</td></tr><tr><td>2. genitív</td><td>(bez) koho? čoho?</td></tr><tr><td>3. datív</td><td>(k) komu? čomu?</td></tr><tr><td>4. akuzatív</td><td>(vidím) koho? čo?</td></tr><tr><td>6. lokál</td><td>(o) kom? čom?</td></tr><tr><td>7. inštrumentál</td><td>(s) kým? čím?</td></tr></table></div>
 <div class="rule g"><b>Vzory</b> – mužský: chlap, hrdina (osoby), dub, stroj (veci); ženský: žena, ulica, dlaň, kosť; stredný: mesto, srdce, vysvedčenie, dievča.</div>
 <div class="note"><b>Pomnožné</b> podstatné mená majú len množné číslo: nožnice, dvere, okuliare, prázdniny. <b>Abstraktné</b> nevidíme ani nechytíme: radosť, strach.</div>`,w:'pad'};
W.pad={html:()=>wbox('Pádový výťah',`<p class="small">Vyber vzor a číslo. Ťukni na riadok a výťah sa zastaví na tom páde.</p>${chipsHTML(Object.keys(DECL).map(v=>[v,v]),'pv','chlap')}${chipsHTML([['j','jednotné číslo'],['m','množné číslo']],'pc','j')}<div class="tbx" id="pT"></div><div class="out" id="pOut">Ťukni na niektorý pád.</div>`),
 wire:root=>{ let v='chlap', c='j', sel=-1; const PN=[1,2,3,4,6,7];
  const draw=()=>{ const D=DECL[v]; q1(root,'#pT').innerHTML=`<table class="ptab"><tr><th>pád</th><th>otázka</th><th>${v} (${ROD[D.r]} rod)</th></tr>${PN.map((p,i)=>`<tr data-pr="${i}" style="cursor:pointer"><td>${p}.</td><td>${PADQ[p]}</td><td class="${i===sel?'hl':''}"><b>${D[c][i]}</b></td></tr>`).join('')}</table>`;
    root.querySelectorAll('[data-pr]').forEach(r=>r.onclick=()=>{ sel=+r.dataset.pr; draw(); const p=PN[sel]; q1(root,'#pOut').innerHTML=`🛗 ${PADN[p]}: <b>${PADQ[p]}</b> → <span class="em">${DECL[v][c][sel]}</span>`; replay(q1(root,'#pOut'),'pop'); }); };
  wireChips(root,'pv',x=>{ v=x; draw(); }); wireChips(root,'pc',x=>{ c=x; draw(); }); draw(); }};

/* 8 prídavné mená */
L.prid={rules:`
 <div class="rule">Prídavné meno vyjadruje vlastnosť: <b>aký? ktorý? čí?</b> Má rovnaký rod, číslo a pád ako podstatné meno (vysok<b>ú</b> hor<b>u</b>).</div>
 <div class="rule g"><b>Stupňovanie:</b> 1. stupeň (mladý) – 2. stupeň (mlad<b>ší</b>, múdr<b>ejší</b>) – 3. stupeň (<b>naj</b>mladší).</div>
 <div class="rule hot"><b>Nepravidelné:</b> dobrý – lepší – najlepší, zlý – horší, veľký – väčší, malý – menší, pekný – krajší.</div>
 <div class="note">Nestupňujeme prídavné mená, ktoré vyjadrujú materiál (drevený), vzťah (slovenský, školský) alebo vlastníka (otcov, mamin).</div>`,w:'stup'};
W.stup={html:()=>wbox('Stupienky víťazov',`${chipsHTML(STUP.filter((e,i)=>i<12).map(e=>[e[0],e[0]]),'st','dobrý')}<div class="podium" id="stP"></div><div class="out" id="stOut"></div>`),
 wire:root=>{ const draw=b=>{ const e=STUP.find(x=>x[0]===b); q1(root,'#stP').innerHTML=[[e[1],'2.',90],[e[2],'3.',130],[e[0],'1.',55]].map(([w,n,h])=>`<div><b>${w}</b><i style="height:0px" data-h="${h}"></i><span class="small muted">${n} stupeň</span></div>`).join('');
    requestAnimationFrame(()=>requestAnimationFrame(()=>root.querySelectorAll('#stP i').forEach(i=>i.style.height=i.dataset.h+'px')));
    q1(root,'#stOut').innerHTML=`${e[0]} → ${e[1]} → <span class="em">${e[2]}</span>${e[3]===1?' · ⚠️ nepravidelné stupňovanie – nauč sa naspamäť!':''}`; };
  wireChips(root,'st',draw); draw('dobrý'); }};


/* 9 zámená a číslovky */
L.zamcis={rules:`
 <div class="rule"><b>Osobné zámená:</b> ja, ty, on, ona, ono, my, vy, oni, ony. <b>Privlastňovacie:</b> môj, tvoj, jeho, jej, náš, váš, ich, svoj.</div>
 <div class="rule g"><b>Krátky tvar</b> (mi, ti, mu, ho, ťa, ma) použijeme bez dôrazu: Daj <b>mi</b> to. <b>Dlhý tvar</b> (mne, tebe, jemu, jeho, teba, mňa) na začiatku vety, pri dôraze a po predložke: <b>Mne</b> sa to páči. Je to pre <b>teba</b>.</div>
 <div class="rule hot"><b>Číslovky:</b> základné – koľko? (päť), radové – koľký? (piaty, píšeme aj 5.).</div>
 <div class="tbx"><table class="ptab"><tr><th>osoby mužského rodu</th><th>veci a zvieratá mužského rodu</th><th>ženský a stredný rod</th></tr><tr><td><b>dvaja, traja, štyria</b> chlapci</td><td><b>dva, tri, štyri</b> stromy</td><td><b>dve</b> sestry, <b>dve</b> okná</td></tr></table></div>`,w:'zc'};
const ZCG=[['chlapci','👦','dvaja','traja','štyria'],['stromy','🌳','dva','tri','štyri'],['sestry','👧','dve','tri','štyri'],['okná','🪟','dve','tri','štyri'],['psy','🐶','dva','tri','štyri'],['hasiči','🧑‍🚒','dvaja','traja','štyria']];
W.zc={html:()=>wbox('Krátky či dlhý? A koľko ich je?',`<div class="out" style="text-align:center"><div id="zcS" style="font:800 20px var(--display)"></div></div><div class="wctrl" id="zcB"></div><div class="out" id="zcO"></div>
  <hr style="border:0;border-top:2px dashed var(--line);width:100%"><p class="small">Vyber, čo počítaš, a koľko ich je:</p>${chipsHTML(ZCG.map((g,i)=>[String(i),g[1]+' '+g[0]]),'zg','0')}${chipsHTML([['2','2'],['3','3'],['4','4']],'zn','2')}<div class="out" id="zcN" style="font-size:20px"></div>`),
 wire:root=>{ quickGame(root,{card:'zcS',btns:'zcB',out:'zcO'},()=>{ const [s,r,w,why]=pick(KR), o=shuffle([r,w]); return {html:esc(s).replace('___','<span class="bl">___</span>'),btns:o,a:o.indexOf(r),why:why.replace(/<\/?b>/g,'')}; });
  let g=0,n=2; const draw=()=>{ const G_=ZCG[g]; q1(root,'#zcN').innerHTML=`${G_[1].repeat(n)}<br><span class="em">${G_[n]}</span> ${G_[0]}${g===4?' <span class="small muted">(pri zvieratách aj „dvaja psi“)</span>':''}`; replay(q1(root,'#zcN'),'pop'); };
  wireChips(root,'zg',x=>{ g=+x; draw(); }); wireChips(root,'zn',x=>{ n=+x; draw(); }); draw(); }};

/* 10 slovesá */
L.slovesa={rules:`
 <div class="rule">Sloveso vyjadruje činnosť alebo dej: <b>čo robí? čo sa deje?</b> Určujeme <b>osobu</b> (1. ja/my, 2. ty/vy, 3. on/oni), <b>číslo</b> (jednotné/množné) a <b>čas</b> (minulý, prítomný, budúci).</div>
 <div class="rule g"><b>Neurčitok</b> je základný tvar: robiť, písať, ísť, môcť. <b>Rozkazovací spôsob:</b> píš! píšte! choď! choďte!</div>
 <div class="rule hot"><b>Zápor ne-</b> píšeme so slovesom spolu: nemám, nejdem. Výnimka: <b>nie som, nie si, nie je, nie sme, nie ste, nie sú</b>.</div>
 <div class="note"><b>Zvratné slovesá</b> majú sa/si: učiť sa, smiať sa, kúpiť si. <b>Neslabičné predpony</b> s-, z-, v- netvoria slabiku: zjesť, vbehnúť, sfúknuť.</div>`,w:'cas'};
const CONJ={čítať:{pr:['čítam','čítaš','číta','čítame','čítate','čítajú'],mi:['čítal(a) som','čítal(a) si','čítal / čítala','čítali sme','čítali ste','čítali'],bu:['budem čítať','budeš čítať','bude čítať','budeme čítať','budete čítať','budú čítať']},písať:{pr:['píšem','píšeš','píše','píšeme','píšete','píšu'],mi:['písal(a) som','písal(a) si','písal / písala','písali sme','písali ste','písali'],bu:['budem písať','budeš písať','bude písať','budeme písať','budete písať','budú písať']},ísť:{pr:['idem','ideš','ide','ideme','idete','idú'],mi:['išiel (išla) som','išiel (išla) si','išiel / išla','išli sme','išli ste','išli'],bu:['pôjdem','pôjdeš','pôjde','pôjdeme','pôjdete','pôjdu']}};
W.cas={html:()=>wbox('Stroj na čas',`${chipsHTML(Object.keys(CONJ).map(v=>[v,v]),'cv','čítať')}${chipsHTML([['mi','⏪ minulý'],['pr','⏺ prítomný'],['bu','⏩ budúci']],'ct','pr')}${chipsHTML([['0','ja'],['1','ty'],['2','on/ona'],['3','my'],['4','vy'],['5','oni']],'co','0')}
  <div class="mel"><svg viewBox="0 0 320 70" width="320"><line x1="20" y1="40" x2="300" y2="40" stroke="#1d2333" stroke-width="2"/><path d="M300 40 l-10 -5 v10z" fill="#1d2333"/><text x="40" y="64" font-size="12" text-anchor="middle" fill="#1d2333">včera</text><text x="160" y="64" font-size="12" text-anchor="middle" fill="#1d2333">teraz</text><text x="280" y="64" font-size="12" text-anchor="middle" fill="#1d2333">zajtra</text><g id="cMark" style="transition:transform .5s"><circle cx="0" cy="40" r="11" fill="#d9650f"/><text x="0" y="45" font-size="13" text-anchor="middle" fill="#fff">⏱</text></g></svg></div>
  <div class="out" id="cOut" style="font-size:20px;text-align:center"></div>`),
 wire:root=>{ let v='čítať',t='pr',o=0; const ZN=['ja','ty','on/ona','my','vy','oni'], OS=['1. osoba, jednotné číslo','2. osoba, jednotné číslo','3. osoba, jednotné číslo','1. osoba, množné číslo','2. osoba, množné číslo','3. osoba, množné číslo'];
  const draw=()=>{ q1(root,'#cMark').style.transform=`translateX(${({mi:40,pr:160,bu:280})[t]}px)`; q1(root,'#cOut').innerHTML=`${ZN[o]} <span class="em">${CONJ[v][t][o]}</span><div class="small muted">${OS[o]} · ${({mi:'minulý',pr:'prítomný',bu:'budúci'})[t]} čas</div>`; replay(q1(root,'#cOut'),'pop'); };
  wireChips(root,'cv',x=>{ v=x; draw(); }); wireChips(root,'ct',x=>{ t=x; draw(); }); wireChips(root,'co',x=>{ o=+x; draw(); }); draw(); }};

/* 11 slovná zásoba */
L.zasoba={rules:`
 <div class="rule"><b>Synonymá</b> – rovnaký alebo podobný význam: pekný – krásny, lekár – doktor. <b>Antonymá</b> – opačný význam: deň – noc, kúpiť – predať.</div>
 <div class="rule g"><b>Viacvýznamové slová</b> majú viac súvisiacich významov: koruna (kráľa / stromu), list (stromu / papiera / správa).</div>
 <div class="rule hot"><b>Zdrobneniny</b> vyjadrujú niečo malé alebo milé: pes → psík, dom → domček, ruka → rúčka. <b>Rodina slov</b> = príbuzné slová so spoločným základom: les, lesník, lesný (ale nie lesk!).</div>
 <div class="note"><b>Nadradené slovo</b> pomenúva celú skupinu: ovocie → jablko, hruška, slivka.</div>`,w:'zas'};
W.zas={html:()=>wbox('Hojdačka slov',`<p class="small">Majú slová <b>podobný</b> význam (hojdačka je v rovnováhe), alebo <b>opačný</b> (hojdačka sa preváži)?</p>
  <div class="mel"><svg viewBox="0 0 320 120" width="320"><polygon points="160,112 145,82 175,82" fill="#8b6f47"/><g id="zBeam" style="transition:transform .6s;transform-origin:160px 80px"><rect x="20" y="76" width="280" height="8" rx="4" fill="#1f5fae"/><rect x="22" y="44" width="110" height="30" rx="8" fill="#e2ecf9" stroke="#1f5fae" stroke-width="2"/><rect x="188" y="44" width="110" height="30" rx="8" fill="#fde8d6" stroke="#d9650f" stroke-width="2"/><text id="zA" x="77" y="64" font-size="15" font-weight="800" text-anchor="middle" fill="#1d2333"></text><text id="zB" x="243" y="64" font-size="15" font-weight="800" text-anchor="middle" fill="#1d2333"></text></g></svg></div>
  <div class="wctrl"><button class="btn sm" type="button" data-zz="s">= synonymá</button><button class="btn sm hot" type="button" data-zz="a">↔ antonymá</button><button class="btn sm ghost" type="button" id="zNext">Ďalšia dvojica</button></div><div class="out" id="zOut"></div>
  <hr style="border:0;border-top:2px dashed var(--line);width:100%"><p class="small">Zmenšovací stroj: ťukni na slovo a zmenší sa na zdrobneninu.</p><div class="wtiles" id="zDim"></div>`),
 wire:root=>{ let p,isA,done;
  const fresh=()=>{ isA=rnd()<.5; p=pick(isA?ANT:SYN); done=false; q1(root,'#zA').textContent=p[0]; q1(root,'#zB').textContent=p[1]; q1(root,'#zBeam').style.transform='rotate(0deg)'; q1(root,'#zOut').textContent=''; };
  root.querySelectorAll('[data-zz]').forEach(b=>b.onclick=()=>{ if(done) return; done=true; const ans=b.dataset.zz==='a', ok_=ans===isA; q1(root,'#zBeam').style.transform=isA?'rotate(-9deg)':'rotate(0deg)'; q1(root,'#zOut').innerHTML=`${ok_?'✅ '+pick(PRAISE):'❌ Nie celkom.'} <b>${p[0]} – ${p[1]}</b> sú ${isA?'antonymá (opačný význam)':'synonymá (podobný význam)'}.`; replay(q1(root,'#zOut'),ok_?'pop':'shake'); });
  q1(root,'#zNext').onclick=fresh; fresh();
  const dims=pickN(DIM,6); q1(root,'#zDim').innerHTML=dims.map(([w,d],i)=>`<button class="wt-b" type="button" data-dm="${i}">${w}</button>`).join('');
  root.querySelectorAll('[data-dm]').forEach(b=>b.onclick=()=>{ const [w,d]=dims[+b.dataset.dm]; const sm=b.dataset.s==='1'; b.dataset.s=sm?'0':'1'; b.textContent=sm?w:d; b.style.fontSize=sm?'':'13px'; b.setAttribute('aria-pressed',!sm); replay(b,'pop'); }); }};

/* 12 frazeologizmy */
L.fraz={rules:`
 <div class="rule"><b>Frazeologizmus</b> je ustálené spojenie slov s <b>preneseným</b> významom: <i>mať maslo na hlave</i> = mať niečo zlé na svedomí. Neberieme ho doslova!</div>
 <div class="rule g"><b>Príslovie</b> dáva ponaučenie: <i>Bez práce nie sú koláče.</i> <b>Porekadlo</b> len konštatuje alebo prirovnáva: <i>Mlčí ako ryba.</i></div>
 <div class="rule hot"><b>Pranostika</b> je ľudová múdrosť o počasí: <i>Medardova kvapka – štyridsať dní kvapká.</i> <i>Studený máj – v stodole raj.</i></div>`,w:'fr'};
W.fr={html:()=>wbox('Karty s frazeologizmami',`<p class="small">Ťukni na kartu a otoč ju. Vieš význam skôr, než ju otočíš?</p><div class="bins" id="fC" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))"></div><div class="wctrl"><button class="btn sm ghost" type="button" id="fNew">Ďalšie karty</button></div>
  <hr style="border:0;border-top:2px dashed var(--line);width:100%"><p class="small">Príslovie, porekadlo alebo pranostika?</p><div class="out" style="text-align:center"><div id="fS" style="font:800 18px var(--display)"></div></div><div class="wctrl" id="fB"></div><div class="out" id="fO"></div>`),
 wire:root=>{ const deal=()=>{ q1(root,'#fC').innerHTML=pickN(FRAZ,4).map(f=>`<button class="flipc" type="button"><div class="in"><div class="fa"><span class="em">${f[2]}</span><b>${fz(f[0])}</b></div><div class="fb2"><b style="font-size:15px">${f[1]}</b></div></div></button>`).join(''); root.querySelectorAll('.flipc').forEach(c=>c.onclick=()=>c.classList.toggle('on')); };
  q1(root,'#fNew').onclick=deal; deal();
  const T=['príslovie','porekadlo','pranostika'];
  quickGame(root,{card:'fS',btns:'fB',out:'fO'},()=>{ const k=ri(0,2), s=k===0?fz(pick(PRIS)[0]):k===1?pick(PORE):pick(PRAN); return {html:esc(s),a:k,why:k===0?'dáva ponaučenie':k===1?'len prirovnáva':'hovorí o počasí'}; },T); }};

/* 13 vety */
L.vety={rules:`
 <div class="rule"><b>Druhy viet podľa obsahu:</b> oznamovacia (.), opytovacia (?), rozkazovacia (! alebo .), želacia (Kiežby…!), zvolacia (Aký krásny deň!).</div>
 <div class="rule g"><b>Opytovacia zisťovacia</b> – odpoveď áno/nie, melódia <b>stúpavá</b> ↗ (Prídeš?). <b>Doplňovacia</b> – začína kto, čo, kde, kedy, prečo, melódia <b>klesavá</b> ↘ (Kedy prídeš?). Oznamovacia a rozkazovacia veta má melódiu klesavú.</div>
 <div class="rule hot"><b>Oslovenie</b> oddeľujeme čiarkou: <i>Mami, poď sem! Poď sem, Peter.</i></div>
 <div class="note"><b>Priama reč:</b> Mama povedala<b>:</b> <b>„U</b>my si ruky.“ · „Prídem zajtra<b>,“ p</b>ovedal Jano. · „Kedy prídeš<b>?“ s</b>pýtala sa babka.</div>`,w:'vt'};
const melSvg=dir=>{ const end=dir==='up'?12:68, mid=40; return `<svg viewBox="0 0 320 80" width="320"><path d="M14 ${mid} C 90 ${mid-6}, 170 ${mid+6}, 230 ${mid} S 300 ${end}, 306 ${end}" fill="none" stroke="#1f5fae" stroke-width="5" stroke-linecap="round" stroke-dasharray="420" stroke-dashoffset="420"><animate attributeName="stroke-dashoffset" from="420" to="0" dur="0.9s" fill="freeze"/></path><text x="300" y="${dir==='up'?28:56}" font-size="20" text-anchor="end">${dir==='up'?'↗':'↘'}</text></svg>`; };
W.vt={html:()=>wbox('Znamienko a melódia vety',`<p class="small">Vyber znamienko na koniec vety a pozri sa, ako sa mení hlas.</p><div class="out" style="text-align:center"><div id="vS" style="font:800 20px var(--display)"></div></div><div class="wctrl"><button class="btn" type="button" data-vp=".">.</button><button class="btn" type="button" data-vp="?">?</button><button class="btn" type="button" data-vp="!">!</button><button class="btn sm ghost" type="button" id="vNew">Iná veta</button></div><div class="mel" id="vMel"></div><div class="out" id="vOut"></div>`),
 wire:root=>{ let t,s;
  const fresh=()=>{ t=pick(['ozn','opz','opd','zel','zvo']); s=pick(VETY[t]); q1(root,'#vS').innerHTML=esc(s.slice(0,-1))+' <span class="bl">_</span>'; q1(root,'#vMel').innerHTML=''; q1(root,'#vOut').textContent=''; };
  root.querySelectorAll('[data-vp]').forEach(b=>b.onclick=()=>{ const ok_=b.dataset.vp===s.slice(-1); q1(root,'#vS').innerHTML=esc(s.slice(0,-1))+`<span class="em">${s.slice(-1)}</span>`;
    q1(root,'#vMel').innerHTML=melSvg(t==='opz'?'up':'down'); q1(root,'#vOut').innerHTML=`${ok_?'✅':'❌ Patrí sem <b>'+s.slice(-1)+'</b>.'} Je to <b>${VT[t]}</b> veta – ${VTW[t]}. Melódia: <b>${t==='opz'?'stúpavá ↗':'klesavá ↘'}</b>.`; replay(q1(root,'#vOut'),ok_?'pop':'shake'); });
  q1(root,'#vNew').onclick=fresh; fresh(); }};

/* 14 sloh */
L.sloh={rules:`
 <div class="rule"><b>Súkromný list:</b> miesto a dátum (vpravo hore) → oslovenie (Milá babka,) → text (úvod, jadro, záver) → pozdrav → podpis.</div>
 <div class="rule g"><b>Obálka:</b> odosielateľ vľavo hore, známka vpravo hore, <b>adresát vpravo dole</b>.</div>
 <div class="rule hot"><b>Oznámenie:</b> čo, kde, kedy. <b>Pozvánka:</b> koho, na čo, kde, kedy, kto pozýva. <b>Inzerát:</b> čo predávam/hľadám, cena, kontakt. <b>Reklama</b> presviedča. <b>Vizitka:</b> meno, povolanie, kontakt.</div>
 <div class="note"><b>Opis</b> hovorí, aký je predmet (od celku k častiam). <b>Rozprávanie</b> má dej a <b>osnovu</b> (úvod, jadro, záver). V <b>interview</b> sú najlepšie otvorené otázky (ako? prečo?).</div>`,w:'sl'};
W.sl={html:()=>wbox('Poskladaj list a adresuj obálku',`<p class="small">Ťukaj na časti listu v správnom poradí.</p><div class="lt" id="slP"></div><div class="note" id="slL" style="min-height:60px;font-size:15px"></div><div class="out" id="slO"></div>
  <hr style="border:0;border-top:2px dashed var(--line);width:100%"><p class="small" id="slQ"></p><div class="env"><div class="slot" data-env="o" style="left:8px;top:8px;min-width:40%;min-height:26%">?</div><div class="slot" data-env="z" style="right:8px;top:8px;min-width:14%;min-height:24%">?</div><div class="slot" data-env="a" style="right:10px;bottom:10px">?</div></div><div class="out" id="slE"></div>`),
 wire:root=>{ const PARTS=[['miesto a dátum','Senec 3. 2. 2026'],['oslovenie','Milá babka,'],['text listu','ďakujem Ti za sveter. Nosím ho každý deň…'],['pozdrav','Veľa pozdravov posiela'],['podpis','Tvoja Janka']]; let k=0;
  const reset=()=>{ k=0; const sh=shuffle(PARTS.map((p,i)=>i)); q1(root,'#slP').innerHTML=sh.map(i=>`<button type="button" data-lp="${i}">${PARTS[i][0]}</button>`).join(''); q1(root,'#slL').innerHTML='<span class="muted small">Tu sa poskladá tvoj list…</span>'; q1(root,'#slO').textContent='';
    root.querySelectorAll('[data-lp]').forEach(b=>b.onclick=()=>{ const i=+b.dataset.lp; if(b.classList.contains('f')) return; if(i===k){ b.classList.add('f'); if(k===0) q1(root,'#slL').innerHTML=''; q1(root,'#slL').insertAdjacentHTML('beforeend',`<div class="pop" style="text-align:${i===0?'right':'left'}">${PARTS[i][1]}</div>`); k++; if(k===5){ q1(root,'#slO').innerHTML='✅ List je hotový! <button class="btn sm ghost" type="button" id="slR">Znova</button>'; q1(root,'#slR').onclick=reset; } } else { replay(b,'shake'); q1(root,'#slO').innerHTML=`❌ Teraz príde <b>${PARTS[k][0]}</b>.`; } }); };
  reset();
  const ENV={o:['odosielateľ','Janka Malá, Zelená 5, Senec'],z:['známka','📮'],a:['adresát','Anna Malá, Lipová 12, Trnava']}; let ask;
  const nextAsk=()=>{ const left=Object.keys(ENV).filter(x=>!root.querySelector(`[data-env="${x}"]`).classList.contains('f')); if(!left.length){ q1(root,'#slQ').innerHTML='✅ Obálka je hotová!'; return; } ask=pick(left); q1(root,'#slQ').innerHTML=`Ťukni, kam napíšeš: <b>${ENV[ask][0]}</b>`; };
  root.querySelectorAll('[data-env]').forEach(s=>s.onclick=()=>{ if(s.classList.contains('f')) return; if(s.dataset.env===ask){ s.classList.add('f'); s.textContent=ENV[ask][1]; q1(root,'#slE').innerHTML=`✅ ${cap1(ENV[ask][0])} – správne!`; nextAsk(); } else { replay(s,'shake'); q1(root,'#slE').innerHTML='❌ Skús iné miesto. Adresát je vpravo dole, odosielateľ vľavo hore.'; } });
  nextAsk(); }};

/* 15 literatúra */
L.lit={rules:`
 <div class="rule"><b>Ľudová slovesnosť</b> (autor neznámy, šírila sa ústne): riekanka, vyčítanka, hádanka, príslovie, porekadlo, pranostika, ľudové piesne (uspávanka, koleda), ľudová rozprávka, povesť.</div>
 <div class="rule g"><b>Bájka</b> – zvieratá konajú ako ľudia, na konci ponaučenie. <b>Povesť</b> – viaže sa na skutočné miesto, má reálny základ. <b>Rozprávka</b> – čarovné bytosti, dobro víťazí.</div>
 <div class="rule hot"><b>Poézia</b> – verše, strofy, rým, refrén. <b>Próza</b> – vety a odseky. <b>Personifikácia</b> (slnko sa usmieva), <b>prirovnanie</b> (biely ako sneh), <b>epiteton</b> (zlaté slnko).</div>
 <div class="note"><b>Bábky:</b> maňuška – na ruke, marioneta – na nitiach zhora, javajka – na tyčkách zospodu. <b>Režisér</b> vedie hercov, <b>ilustrátor</b> kreslí obrázky do kníh.</div>`,w:'lit'};
W.lit={html:()=>wbox('Detektív útvarov',`<p class="small">Prečítaj si ukážku a uhádni, čo je to za útvar.</p><div class="note" id="lT" style="font-size:16px"></div><div class="wctrl" id="lB"></div><div class="out" id="lO"></div>
  <hr style="border:0;border-top:2px dashed var(--line);width:100%"><p class="small">Bábkové divadlo – ťukni na kartu:</p><div class="bins" style="grid-template-columns:repeat(auto-fit,minmax(140px,1fr))">${[['🧤','maňuška','navlečie sa na ruku'],['🎎','marioneta','ovláda sa zhora na nitiach'],['🥢','javajka','ovláda sa zospodu tyčkami']].map(b=>`<button class="flipc" type="button"><div class="in"><div class="fa"><span class="em">${b[0]}</span><b>${b[1]}</b></div><div class="fb2"><b>${b[2]}</b></div></div></button>`).join('')}</div>`),
 wire:root=>{ root.querySelectorAll('.flipc').forEach(c=>c.onclick=()=>c.classList.toggle('on'));
  let it,opts; const fresh=()=>{ it=pick(GEN); opts=shuffle([it[0],...pickN(GEN.filter(x=>x!==it).map(x=>x[0]),3)]); q1(root,'#lT').innerHTML=it[1]; q1(root,'#lO').textContent='';
    q1(root,'#lB').innerHTML=opts.map((o,i)=>`<button class="btn sm ghost" type="button" data-lo="${i}">${o}</button>`).join('');
    root.querySelectorAll('[data-lo]').forEach(b=>b.onclick=()=>{ const ok_=opts[+b.dataset.lo]===it[0]; q1(root,'#lO').innerHTML=`${ok_?'✅ '+pick(PRAISE):'❌ Je to <b>'+it[0]+'</b>.'} Prečo? ${cap1(it[2])}. <button class="btn sm ghost" type="button" id="lN">Ďalšia ukážka</button>`; replay(q1(root,'#lO'),ok_?'pop':'shake'); q1(root,'#lN').onclick=fresh; }); };
  fresh(); }};

/* 16 čítanie s porozumením */
L.citanie={rules:`
 <div class="rule"><b>Ako čítať ukážku:</b> 1. prečítaj otázky, 2. prečítaj text, 3. pri každej odpovedi nájdi v texte <b>vetu, ktorá to dokazuje</b>.</div>
 <div class="rule g"><b>Téma</b> = o čom text je (prvý deň novej žiačky). <b>Hlavná myšlienka</b> = čo nám text chce povedať (láskavé slovo pomáha).</div>
 <div class="rule hot"><b>„Vyplýva z textu“</b> = je to tam napísané alebo sa to dá <b>s istotou</b> odvodiť. Ak to text nehovorí, odpoveď je nesprávna – aj keď by to mohla byť pravda.</div>
 <div class="note"><b>Kľúčové slová</b> sú najdôležitejšie slová, ktoré vystihujú obsah. <b>Umelecký text</b> (príbeh, báseň) chce zaujať a vyvolať pocity, <b>náučný a vecný text</b> podáva informácie.</div>`,w:'cit'};
const MINI=[{t:'Mravec celé leto nosil do mraveniska zrnká. Cvrček sa mu smial a celé dni hral na husličkách. Keď prišla zima, cvrček nemal čo jesť a prosil mravca o pomoc.',k:['mravec','leto','zrnká','cvrček','zima'],tema:'mravec a cvrček v lete a v zime',hm:'Kto pracuje včas, nebude v núdzi.',wt:['zvieratá v lese','hudba na husličkách'],wm:['Zima je studená.','Cvrčky vedia hrať na husličkách.']},{t:'Včely žijú v úľoch vo veľkých rodinách. Každá včela má svoju úlohu: niektoré zbierajú nektár, iné stavajú plásty a strážia úľ. Z nektáru vyrábajú med, ktorý im slúži ako potrava na zimu.',k:['včely','úľoch','nektár','med','zimu'],tema:'život včiel v úli',hm:'Včely spolupracujú a každá má svoju úlohu.',wt:['zima v prírode','výroba sladkostí'],wm:['Med je sladký.','Úle sú drevené.']}];
W.cit={html:()=>wbox('Lovec kľúčových slov',`<p class="small">1. Ťukni na 5 slov, ktoré sú pre text najdôležitejšie. 2. Vyber tému a hlavnú myšlienku.</p><div class="wtiles" id="cT" style="font-size:16px;line-height:1.9"></div><div class="wctrl"><button class="btn sm" type="button" id="cChk">Skontrolovať slová</button></div><div class="out" id="cO"></div><div id="cQ"></div>`),
 wire:root=>{ let m=pick(MINI), sel=new Set();
  const clean=w=>w.toLowerCase().replace(/[.,:]/g,'');
  const draw=()=>{ q1(root,'#cT').innerHTML=m.t.split(' ').map((w,i)=>`<button class="wt-b" type="button" data-cw="${i}" aria-pressed="${sel.has(i)}" style="padding:3px 7px;font-weight:700">${esc(w)}</button>`).join('');
    root.querySelectorAll('[data-cw]').forEach(b=>b.onclick=()=>{ const i=+b.dataset.cw; sel.has(i)?sel.delete(i):sel.add(i); b.setAttribute('aria-pressed',sel.has(i)); }); };
  q1(root,'#cChk').onclick=()=>{ const ws=m.t.split(' '); let hit=0; root.querySelectorAll('[data-cw]').forEach(b=>{ const i=+b.dataset.cw, key=m.k.includes(clean(ws[i])); if(key) b.classList.add('ok'); else if(sel.has(i)) b.classList.add('no'); if(key&&sel.has(i)) hit++; });
    q1(root,'#cO').innerHTML=`Trafila si <span class="em">${hit} z 5</span> kľúčových slov (zelené). ${hit>=4?'✅ Výborne!':'Kľúčové slová povedia, o čom text je.'}`; replay(q1(root,'#cO'),'pop');
    const tOpts=shuffle([m.tema,...m.wt]), hOpts=shuffle([m.hm,...m.wm]);
    q1(root,'#cQ').innerHTML=`<p class="small"><b>Téma</b> – o čom je text?</p><div class="lt">${tOpts.map(o=>`<button type="button" data-ct="${esc(o)}">${esc(o)}</button>`).join('')}</div><p class="small" style="margin-top:8px"><b>Hlavná myšlienka</b> – čo nám text chce povedať?</p><div class="lt">${hOpts.map(o=>`<button type="button" data-ch="${esc(o)}">${esc(o)}</button>`).join('')}</div><div class="wctrl" style="margin-top:8px"><button class="btn sm ghost" type="button" id="cNew">Iný text</button></div>`;
    root.querySelectorAll('[data-ct]').forEach(b=>b.onclick=()=>{ b.classList.add(b.dataset.ct===m.tema?'f':'no'); });
    root.querySelectorAll('[data-ch]').forEach(b=>b.onclick=()=>{ b.classList.add(b.dataset.ch===m.hm?'f':'no'); });
    q1(root,'#cNew').onclick=()=>{ m=MINI[(MINI.indexOf(m)+1)%MINI.length]; sel=new Set(); q1(root,'#cO').textContent=''; q1(root,'#cQ').innerHTML=''; draw(); }; };
  draw(); }};


/* ================= predmet: texty, čítanie a cvičná prijímačka ================= */
/* úlohy k ukážke dostanú kľúč generátora čítania s tou istou úrovňou a typom */
const citGen=Q=>G.find(g=>g.t==='citanie'&&g.lv===Q.lv&&g.k===Q.kind)||G.find(g=>g.t==='citanie'&&g.k===Q.kind);
const finCit=Q=>({...Q,kluc:citGen(Q).kluc,predmet:'sjl',topic:'citanie',pts:PTS[Q.kind],seed:null});
/* tréning témy Čítanie: dve ukážky po štyri úlohy */
function zoznamTemy(tid){ if(tid!=='citanie') return null; const [p1,p2]=pickN(PASS,2);
  return [...passageSet(p1,['mc','mc','multi','open']).sort((a,b)=>a.lv-b.lv),...passageSet(p2,['mc','multi','mc','open']).sort((a,b)=>a.lv-b.lv)].map(finCit); }
/* 35 úloh / 80 b: dve ukážky + úlohy z ostatných tém (prevzaté z f-engine.js) */
function examList(){ const usedT=[], [p1,p2]=pickN(PASS,2);
  const A=passageSet(p1,['mc','mc','multi','open']).map(finCit), B=passageSet(p2,['mc','mc','multi','open']).map(finCit);
  const take=(k,n)=>{ const out=[]; for(let i=0;i<n;i++){ let c=G.filter(g=>g.k===k&&g.t!=='citanie'&&!usedT.includes(g.t)); if(!c.length) c=G.filter(g=>g.k===k&&g.t!=='citanie'); const g=pick(c); usedT.push(g.t); if(usedT.length>11) usedT.shift(); out.push(makeQ(g)); } return out; };
  const sec=(k,na,nb,o1,o2)=>{ const a=A.filter(q=>q.kind===k).slice(0,na), b=B.filter(q=>q.kind===k).slice(0,nb); const x1=take(k,o1+(na-a.length)), x2=take(k,o2+(nb-b.length)); return [...a,...x1,...b,...x2]; };
  return [...sec('mc',2,2,5,6),...sec('multi',1,1,4,4),...sec('open',1,1,4,4)]; }

return {
  nazov:'Slovenčina',
  hlavicka:{
    eyebrow:'Prijímačky na 8-ročné gymnázium · Slovenský jazyk',
    nadpis:'Slovenčina na <span>prijímačky</span>',
    popis:'Pravopis, gramatika, sloh, literatúra a čítanie s porozumením – všetky typy úloh z testov z minulých rokov. Pri každej úlohe je tlačidlo <b>Látka</b> s vysvetlením a hračkou so Sovou Sofiou. Potom sa vrátiš späť k úlohe.'},
  uvod:`<section class="card pop">
    <div class="ctitle"><span class="badge">!</span><h2>Ako vyzerá prijímačka zo slovenčiny</h2></div>
    <div class="facts"><div><b>60 min</b><span>na celý test</span></div><div><b>35 úloh</b><span>15 + 10 + 10</span></div><div><b>80 bodov</b><span>za chybu 0, mínusy nie sú</span></div></div>
    <ul class="tips">
      <li>Test má <b>4 ukážky</b> (príbeh, náučný text, báseň, vecný text). K nim sú otázky na porozumenie aj na gramatiku a pravopis.</li>
      <li><b>Úlohy 1 – 15</b> (2 b): jedna správna odpoveď z ponúknutých.</li>
      <li><b>Úlohy 16 – 25</b> (3 b): správnych môže byť 1 až 4. Body sú len za <b>úplne</b> správne označenie.</li>
      <li><b>Úlohy 26 – 35</b> (2 b): na skutočnej skúške <b>bez možností</b> – odpoveď píšeš sama a musí byť napísaná <b>bez chyby</b>.</li>
      <li>Najčastejšie: vybrané slová a i/y, veľké písmená, slovné druhy, pády a vzory, frazeologizmy, druhy viet, sloh, literárne útvary a čítanie s porozumením.</li>
    </ul>
  </section>`,
  texty:{
    otvorena:'Napíš odpoveď sama – pozor na pravopis, dĺžne a mäkčene · 2 body',
    postup:'Vysvetlenie:',
    opakuj:'Precvičiť chyby na nových príkladoch',
    prijimacka:'35 úloh, 80 bodov, 60 minút. S ukážkami textov. Výsledky a vysvetlenia na konci.',
    latka:'Ku každej téme: pravidlá, hračka na vyskúšanie a úloha, ktorú so Sofiou vyriešiš krok za krokom. Zelený pásik ukazuje, koľko úloh z témy už máš správne.'},
  konfety:['#1f5fae','#d9650f','#f0b429','#1d8f53','#86b6ff'],
  TOPICS, L, W, toMC, zoznamTemy,
  prijimacka:{minut:60, zoznam:examList},
};

});
